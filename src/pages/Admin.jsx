import React, { useEffect, useMemo, useState } from "react";
import { rtdb as db, auth } from "../firebase";
import { ref as dbRef, onValue, update, remove } from "firebase/database";
import { useNavigate } from "react-router-dom";

/** Admin if:
 *  - roles/<uid>/isAdmin === true  OR
 *  - admins/<uid> === true
 */
function useIsAdmin() {
  const [rolesAdmin, setRolesAdmin] = useState(false);
  const [listAdmin, setListAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let offRoles = null, offList = null;
    let gotRoles = false, gotList = false;

    const unsubAuth = auth.onAuthStateChanged((u) => {
      setRolesAdmin(false);
      setListAdmin(false);
      gotRoles = false;
      gotList = false;

      if (!u) {
        setLoading(false);
        if (offRoles) offRoles();
        if (offList) offList();
        return;
      }

      const rolesRef = dbRef(db, `roles/${u.uid}/isAdmin`);
      const listRef  = dbRef(db, `admins/${u.uid}`);

      offRoles = onValue(rolesRef, (snap) => {
        setRolesAdmin(!!snap.val());
        gotRoles = true;
        if (gotRoles && gotList) setLoading(false);
      });

      offList = onValue(listRef, (snap) => {
        setListAdmin(!!snap.val());
        gotList = true;
        if (gotRoles && gotList) setLoading(false);
      });
    });

    return () => {
      unsubAuth?.();
      offRoles?.();
      offList?.();
    };
  }, []);

  return { isAdmin: rolesAdmin || listAdmin, loading };
}

export default function Admin() {
  const navigate = useNavigate();
  const { isAdmin, loading: loadingGate } = useIsAdmin();

  const [properties, setProperties] = useState([]);
  const [queue, setQueue] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isAdmin) return;
    const off1 = onValue(dbRef(db, "properties"), (snap) => {
      const v = snap.val() || {};
      const list = Object.entries(v).map(([id, p]) => ({ id, ...p }));
      setProperties(list);
      setLoading(false);
    });
    const off2 = onValue(dbRef(db, "moderationQueue"), (snap) => {
      setQueue(snap.val() || {});
    });
    return () => { off1(); off2(); };
  }, [isAdmin]);

  // Items that need admin review:
  // - approvalStatus === 'pending'
  // - or present in moderationQueue (legacy affordance)
  const pending = useMemo(() => {
    const ids = new Set(Object.keys(queue || {}));
    return properties.filter((p) => {
      const status = p?.approvalStatus;
      return status === "pending" || ids.has(p.id);
    });
  }, [properties, queue]);

  // ---------- Actions ----------
  const clearQueueEntry = async (propId) => {
    try { await remove(dbRef(db, `moderationQueue/${propId}`)); } catch {}
  };

  const handleReject = async (prop) => {
    const path = `properties/${prop.id}`;
    await update(dbRef(db, path), {
      approvalStatus: "rejected",
      isActive: false,
      rejectedAt: Date.now(),
      rejectedBy: auth.currentUser?.uid || null
    });
    await clearQueueEntry(prop.id);
    alert("Rejected. Listing remains hidden.");
  };

  const handleApproveKeepHidden = async (prop) => {
    const path = `properties/${prop.id}`;
    await update(dbRef(db, path), {
      approvalStatus: "approved",
      isActive: false, // keep hidden
      approvedAt: Date.now(),
      approvedBy: auth.currentUser?.uid || null
    });
    await clearQueueEntry(prop.id);
    alert("Approved but kept hidden.");
  };

  const handleApproveAndList = async (prop) => {
    const path = `properties/${prop.id}`;
    await update(dbRef(db, path), {
      approvalStatus: "approved",
      isActive: true,  // LIST NOW
      approvedAt: Date.now(),
      approvedBy: auth.currentUser?.uid || null
    });
    await clearQueueEntry(prop.id);
    alert("Approved and listed.");
  };

  if (loadingGate) return <div style={{padding:20}}>Checking admin access…</div>;
  if (!isAdmin) {
    return (
      <div className="admin-guard" style={{padding:20}}>
        <h2>Unauthorized</h2>
        <p>You must be an admin to access this page.</p>
        <p>
          <b>Enable:</b> add your UID to <code>admins/&lt;uid&gt; = true</code> or set{" "}
          <code>roles/&lt;uid&gt;/isAdmin = true</code> in Realtime Database.
        </p>
        <button onClick={() => navigate("/login")} className="btn">Go to Login</button>
      </div>
    );
  }

  return (
    <div className="admin-page">
      <h1>Admin Moderation</h1>
      <p>Review properties awaiting approval.</p>
      {loading ? <div>Loading…</div> : (
        <div className="admin-grid">
          {pending.length === 0 ? (
            <div>No items pending review.</div>
          ) : (
            pending.map((p) => {
              const imgs = (p.images ? Object.values(p.images) : []).slice(0,3);
              const status = p?.approvalStatus || "pending";
              return (
                <div key={p.id} className="admin-card">
                  <div className="admin-card-head">
                    <strong>{p.title || "Untitled"}</strong>
                    {p.type ? <span className="badge">{p.type}</span> : null}
                    <span className={`badge ${status === "pending" ? "warn" : status === "rejected" ? "danger" : ""}`}>
                      {status}
                    </span>
                  </div>

                  <div className="admin-card-media">
                    {imgs.map((u, idx) => (
                      <img key={idx} src={u} alt="" style={{width:120, height:90, objectFit:"cover", marginRight:8, borderRadius:8}}/>
                    ))}
                  </div>

                  <div className="admin-card-meta">
                    <div><b>Price:</b> {p.price}</div>
                    <div><b>Address:</b> {p.address}</div>
                    <div><b>Created:</b> {p.createdAt ? new Date(p.createdAt).toLocaleString() : "-"}</div>
                    <div><b>Active:</b> {p.isActive ? "Yes" : "No"}</div>
                  </div>

                  <div className="admin-card-actions">
                    <button className="btn danger" onClick={() => handleReject(p)}>Reject</button>
                    <button className="btn" onClick={() => handleApproveKeepHidden(p)}>Approve (Keep Hidden)</button>
                    <button className="btn success" onClick={() => handleApproveAndList(p)}>Approve & List</button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      <style>{`
        .admin-page { padding: 20px; }
        .admin-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; }
        .admin-card { background:#1f2937; color:#fff; padding:16px; border-radius:12px; box-shadow: 0 4px 16px rgba(0,0,0,.2); }
        .admin-card-head { display:flex; align-items:center; gap:8px; flex-wrap: wrap; margin-bottom: 8px;}
        .badge { background:#374151; padding:4px 8px; border-radius: 999px; font-size: 12px; }
        .badge.warn { background:#a16207; }
        .badge.danger { background:#991b1b; }
        .btn { padding: 8px 12px; border-radius: 8px; background:#374151; color:#fff; border:none; cursor:pointer; }
        .btn:hover { filter: brightness(1.1); }
        .btn.danger { background:#7f1d1d; }
        .btn.success { background:#065f46; }
        .admin-card-actions { display:flex; gap: 8px; margin-top: 10px; flex-wrap: wrap; }
      `}</style>
    </div>
  );
}
