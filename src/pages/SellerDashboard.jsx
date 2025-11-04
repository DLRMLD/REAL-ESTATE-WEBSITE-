// src/pages/SellerDashboard.jsx
import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { getAuth, onAuthStateChanged, signOut } from "firebase/auth";
import { rtdb as db } from "../firebase";
import {
  ref as dbRef,
  push,
  set,
  onValue,
  query,
  orderByChild,
  equalTo,
  update,
  remove
} from "firebase/database";
import "./SellerDashboard.css";

const PY_CLASSIFY_URL = "http://localhost:8000/classify";

const AMENITIES = [
  { id: "railway", label: "Railway Station", icon: "🚂" },
  { id: "bus_stop", label: "Bus Stop", icon: "🚌" },
  { id: "airport", label: "Airport", icon: "✈️" },
  { id: "hospital", label: "Hospital", icon: "🏥" },
  { id: "school", label: "School", icon: "🏫" },
  { id: "shopping", label: "Shopping Mall", icon: "🛒" },
  { id: "park", label: "Park", icon: "🌳" },
  { id: "gym", label: "Gym/Fitness", icon: "💪" },
  { id: "restaurant", label: "Restaurants", icon: "🍽️" },
  { id: "bank", label: "Bank/ATM", icon: "🏦" },
  { id: "metro", label: "Metro Station", icon: "🚇" },
  { id: "market", label: "Local Market", icon: "🏪" },
];
const amenityLabel = (id) => AMENITIES.find(a => a.id === id)?.label || id;
const amenityIcon  = (id) => AMENITIES.find(a => a.id === id)?.icon  || "•";

async function moderateDirectToPython(file) {
  const form = new FormData();
  form.append("image", file, file.name || "image.jpg");
  const resp = await fetch(PY_CLASSIFY_URL, { method: "POST", body: form });
  if (!resp.ok) {
    const text = await resp.text().catch(() => "");
    throw new Error(`Detector HTTP ${resp.status} ${text}`);
  }
  const data = await resp.json();
  const isAI = !!data.is_ai;
  return {
    status: isAI ? "REVIEW" : "OK",
    isAI,
    details: { provider: "local-python", ...data },
  };
}

async function checkMultipleFilesForAI(files) {
  const details = [];
  for (let i = 0; i < files.length; i++) {
    try {
      const one = await moderateDirectToPython(files[i]);
      details.push(one.details || {});
      if (one.status === "REVIEW" || one.isAI) {
        return { aiLikely: true, details };
      }
    } catch (err) {
      console.warn("[AI Check] one image failed:", err);
      details.push({ error: String(err) });
    }
  }
  return { aiLikely: false, details };
}

function fileToDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

const SellerDashboard = () => {
  const navigate = useNavigate();
  const auth = getAuth();
  const [user, setUser] = useState(null);

  const [activeTab, setActiveTab] = useState("dashboard");
  const [showAddPropertyModal, setShowAddPropertyModal] = useState(false);
  const [properties, setProperties] = useState([]);
  const [imagePreviews, setImagePreviews] = useState([]);
  const [imageFiles, setImageFiles] = useState([]);
  const [saving, setSaving] = useState(false);

  // Appointments (for this seller)
  const [appointments, setAppointments] = useState([]); // list for Appointments tab
  const [unreadCount, setUnreadCount] = useState(0);    // for bell

  const [newProperty, setNewProperty] = useState({
    title: "", description: "", price: "", address: "",
    beds: "", baths: "", cars: "", area: "", type: "House",
    amenities: [], isActive: true,
  });

  const propsById = useMemo(
    () => Object.fromEntries(properties.map(p => [p.id, p])),
    [properties]
  );

  const formatPrice = (price) =>
    new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 })
      .format(Number(price) || 0);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      if (!u) { navigate("/login"); return; }
      setUser(u);

      // Properties owned by seller
      const qProps = query(dbRef(db, "properties"), orderByChild("sellerId"), equalTo(u.uid));
      const offProps = onValue(qProps, (snap) => {
        const val = snap.val() || {};
        const list = Object.entries(val)
          .map(([id, p]) => ({ id, ...p }))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setProperties(list);
      });

      // Appointments inbox for seller
      const inboxRef = dbRef(db, `appointmentsBySeller/${u.uid}`);
      const offAppts = onValue(inboxRef, (snap) => {
        const v = snap.val() || {};
        const list = Object.entries(v)
          .map(([id, a]) => ({
            id,
            ...a,
            // normalize timestamp (serverTimestamp returns number at rest)
            createdAt: typeof a?.createdAt === "number" ? a.createdAt : 0
          }))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setAppointments(list);
        setUnreadCount(list.filter(x => !x.read).length);
      });

      return () => {
        offProps();
        offAppts();
      };
    });
    return () => unsub();
  }, [auth, navigate]);

  // --- NEW: Accept / Decline helpers ---------------------------------
  const updateAppointmentStatus = async (apptId, propertyId, newStatus) => {
    if (!user) return;
    try {
      const updates = {
        [`appointmentsBySeller/${user.uid}/${apptId}/status`]: newStatus,
        [`appointmentsBySeller/${user.uid}/${apptId}/read`]: true,
      };
      if (propertyId) {
        updates[`appointmentsByProperty/${propertyId}/${apptId}/status`] = newStatus;
        updates[`appointmentsByProperty/${propertyId}/${apptId}/read`] = true;
      }
      await update(dbRef(db), updates);
    } catch (e) {
      console.error("[appointments] status update failed:", e);
      alert("Failed to update appointment status.");
    }
  };

  const acceptAppt = (a) => updateAppointmentStatus(a.id, a.propertyId, "accepted");
  const declineAppt = (a) => updateAppointmentStatus(a.id, a.propertyId, "declined");
  // --------------------------------------------------------------------

  const handleAmenityToggle = (id) => {
    setNewProperty((prev) => {
      const s = new Set(prev.amenities);
      s.has(id) ? s.delete(id) : s.add(id);
      return { ...prev, amenities: [...s] };
    });
  };

  const handlePickImages = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, 6);
    if (!files.length) return;

    const previews = [];
    for (const file of files) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        previews.push(ev.target.result);
        if (previews.length === files.length) {
          setImagePreviews((prev) => [...prev, ...previews]);
        }
      };
      reader.readAsDataURL(file);
    }
    setImageFiles((prev) => [...prev, ...files]);
    e.target.value = "";
  };

  const removeImageAt = (idx) => {
    setImagePreviews((prev) => prev.filter((_, i) => i !== idx));
    setImageFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const toNum = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };

  const handleAddProperty = async () => {
    if (!user) return;

    const req = ["title", "description", "price", "address"];
    for (const k of req) {
      if (!newProperty[k]) {
        alert("Please fill in Title, Description, Price, and Address.");
        return;
      }
    }
    if (imageFiles.length === 0) {
      alert("Please add at least one image.");
      return;
    }

    let stage = "start";
    try {
      setSaving(true);

      // 1) AI check
      stage = "ai_check";
      let aiLikely = false;
      let aiDetails = [];
      try {
        const result = await checkMultipleFilesForAI(imageFiles);
        aiLikely = result.aiLikely;
        aiDetails = result.details;
        console.log("[AI Check] details:", aiDetails);
      } catch (err) {
        console.error("[AI Check] batch error:", err);
        aiLikely = true;
        aiDetails = [{ error: String(err) }];
      }

      // 2) Convert files → dataURLs
      stage = "encode_raw_dataurls";
      const dataUrls = await Promise.all(imageFiles.map(fileToDataURL));
      const imagesObj = Object.fromEntries(dataUrls.map((img, i) => [String(i), img]));

      // 3) Payload
      stage = "build_payload";
      const payload = {
        sellerId: user.uid,
        title: (newProperty.title || "").trim(),
        description: (newProperty.description || "").trim(),
        price: toNum(newProperty.price),
        address: (newProperty.address || "").trim(),
        beds: toNum(newProperty.beds),
        baths: toNum(newProperty.baths),
        cars: toNum(newProperty.cars),
        area: newProperty.area ? String(newProperty.area) : "",
        type: newProperty.type || "House",
        images: imagesObj,
        amenities: newProperty.amenities || [],
        aiGate: !aiLikely,
        approvalStatus: aiLikely ? "pending" : "approved",
        isActive: aiLikely ? false : true,
        createdAt: Date.now(),
        aiTrace: aiDetails
      };

      // 4) Size guard
      stage = "payload_guard";
      const approxBytes = JSON.stringify({ id: "x", ...payload }).length;
      if (approxBytes > 12_000_000) {
        alert("Total upload is very large. Please upload fewer/smaller images.");
        setSaving(false);
        return;
      }

      // 5) DB write
      stage = "db_write";
      try {
        const newRef = push(dbRef(db, "properties"));
        await set(newRef, { id: newRef.key, ...payload });
      } catch (e) {
        console.error("[RTDB write] error:", e);
        const code = e?.code || "";
        const msg = e?.message || String(e);
        if (code === "PERMISSION_DENIED") {
          alert("Failed to add property.\nReason: Permission denied by database rules.");
        } else if (code === "RESOURCE_EXHAUSTED" || msg.toLowerCase().includes("quota") || msg.toLowerCase().includes("payload")) {
          alert("Failed to add property.\nReason: Data too large or quota exceeded.");
        } else {
          alert(`Failed to add property.\n${code ? `Code: ${code}\n` : ""}${msg}`);
        }
        setSaving(false);
        return;
      }

      // 6) Reset
      stage = "reset_form";
      setShowAddPropertyModal(false);
      setNewProperty({
        title: "", description: "", price: "", address: "",
        beds: "", baths: "", cars: "", area: "", type: "House",
        amenities: [], isActive: true
      });
      setImagePreviews([]);
      setImageFiles([]);

      alert(aiLikely
        ? "Submitted for admin review (AI-suspect)."
        : "Property added and listed!");
    } catch (e) {
      console.error(`[add_property] stage=${stage}`, e);
      const code = e?.code || "";
      const msg = e?.message || String(e);
      alert(`Failed to add property at stage: ${stage}.\n${code ? `Code: ${code}\n` : ""}${msg}`);
    } finally {
      setSaving(false);
    }
  };

  // Seller can toggle only if approved
  const handleDeactivate = async (propId, nextActive) => {
    try {
      const p = properties.find(x => x.id === propId);
      const status = p?.approvalStatus;

      if (status === "rejected") {
        alert("This property was rejected by admin and cannot be activated.");
        return;
      }
      if (status !== "approved") {
        alert("This property is pending admin approval. You can toggle it after approval.");
        return;
      }
      await update(dbRef(db, `properties/${propId}`), { isActive: nextActive });
    } catch (e) {
      console.error(e);
      alert("Failed to update status.");
    }
  };

  const handleDelete = async (propId) => {
    if (!window.confirm("Delete this property permanently? This cannot be undone.")) return;
    try {
      await remove(dbRef(db, `properties/${propId}`));
      alert("Property deleted successfully.");
    } catch (e) {
      console.error(e);
      alert("Failed to delete property.");
    }
  };

  // Mark single appointment as read
  const markApptRead = async (apptId) => {
    if (!user) return;
    try {
      await update(dbRef(db, `appointmentsBySeller/${user.uid}/${apptId}`), { read: true });
    } catch (e) {
      console.error(e);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    navigate("/login");
  };

  if (!user) return <div className="loading-screen">Loading Dashboard…</div>;

  // small helper for action buttons style
  const btnStyle = (bg) => ({
    background: bg, color: "#fff", border: "none",
    padding: "8px 12px", borderRadius: 6, cursor: "pointer"
  });

  return (
    <div className="seller-dashboard">
      <header className="dashboard-header">
        <div className="container">
          <div className="header-left">
            <div className="logo"><h1>PROPINTEL</h1></div>
          </div>
          <div className="header-right">
            {/* 🔔 Bell with unread bubble */}
            <button
              className="notif-bell"
              aria-label={`Notifications (${unreadCount} unread)`}
              title="Appointments"
              onClick={() => setActiveTab("appointments")}
            >
              🔔
              {unreadCount > 0 && (
                <span style={{
                  position: "absolute", top: -6, right: -2,
                  background: "#dc2626", color: "#fff",
                  borderRadius: 9999, padding: "0 6px",
                  fontSize: 12, fontWeight: 700, lineHeight: "18px",
                  border: "2px solid #fff"
                }}>{unreadCount}</span>
              )}
            </button>

            <div className="user-hello">
              <div className="user-avatar">
                <span>{(user.displayName || user.email).charAt(0).toUpperCase()}</span>
              </div>
              <div className="user-details">
                <span className="user-name">Hello, {user.displayName || user.email}</span>
                <span className="user-status">✓ Verified Seller</span>
              </div>
              <button className="sign-out" onClick={handleSignOut}>Sign Out</button>
            </div>
          </div>
        </div>
      </header>

      <nav className="dashboard-nav">
        <div className="container">
          <div className="nav-tabs">
            <button className={`nav-tab ${activeTab === "dashboard" ? "active" : ""}`} onClick={() => setActiveTab("dashboard")}>Dashboard</button>
            <button className={`nav-tab ${activeTab === "properties" ? "active" : ""}`} onClick={() => setActiveTab("properties")}>My Properties</button>
            <button className={`nav-tab ${activeTab === "appointments" ? "active" : ""}`} onClick={() => setActiveTab("appointments")}>Appointments</button>
            <button className={`nav-tab ${activeTab === "profile" ? "active" : ""}`} onClick={() => setActiveTab("profile")}>Profile</button>
          </div>
        </div>
      </nav>

      <main className="dashboard-main">
        <div className="container">
          {activeTab === "dashboard" && (
            <div className="dashboard-content">
              <section className="welcome-section">
                <div className="welcome-card">
                  <div className="welcome-text">
                    <h2>Welcome to your Seller Dashboard</h2>
                    <p>Manage your property listings and track your performance.</p>
                  </div>
                  <button className="add-property-btn" onClick={() => setShowAddPropertyModal(true)}>
                    <span className="btn-icon">+</span> Add New Property
                  </button>
                </div>
              </section>

              {/* Recent Appointments (top 5) */}
              <section className="recent-appointments" style={{ marginTop: 24 }}>
                <div className="section-header">
                  <h3>Recent Appointments</h3>
                  <p>{unreadCount} unread</p>
                </div>
                {appointments.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-icon">📅</div>
                    <h3>No appointments yet</h3>
                    <p>When buyers request viewings, they’ll show up here.</p>
                  </div>
                ) : (
                  <div className="appointments-list">
                    {appointments.slice(0, 5).map((a) => {
                      const title = propsById[a.propertyId]?.title || a.propertyTitle || "(Unknown property)";
                      return (
                        <div key={a.id} className="appointment-row">
                          <div className="appointment-main">
                            <div className="appt-title">
                              <strong>{a.name}</strong> — {a.email} — {a.phone}
                            </div>
                            <div className="appt-sub">
                              <span>🏠 <strong>{title}</strong></span>
                              <span>🗓️ {a.date} {a.time}</span>
                              <span>Status:&nbsp;
                                <span className={`badge ${
                                  a.status === "accepted" ? "badge-accepted"
                                  : a.status === "declined" ? "badge-declined"
                                  : "badge-pending"
                                }`}>{a.status || "pending"}</span>
                                {!a.read && <span className="badge badge-new" style={{ marginLeft: 8 }}>new</span>}
                              </span>
                            </div>
                            {a.message && <div className="appt-msg">{a.message}</div>}
                          </div>

                          {/* NEW: Accept / Decline / Mark Read */}
                          <div className="appointment-meta" style={{ display: "flex", gap: 8 }}>
                            {a.status === "pending" && (
                              <>
                                <button onClick={() => acceptAppt(a)} className="action-btn" style={btnStyle("#16a34a")}>
                                  Accept
                                </button>
                                <button onClick={() => declineAppt(a)} className="action-btn" style={btnStyle("#dc2626")}>
                                  Decline
                                </button>
                              </>
                            )}
                            {!a.read && (
                              <button className="action-btn" onClick={() => markApptRead(a.id)}>
                                Mark read
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Your Properties */}
              <section className="recent-properties" style={{ marginTop: 24 }}>
                <div className="section-header">
                  <h3>Your Properties</h3>
                  <p>Manage and view your property listings</p>
                </div>
                {properties.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-icon">🏠</div>
                    <h3>No properties yet</h3>
                    <p>Add your first property to begin selling.</p>
                    <button className="add-property-btn" onClick={() => setShowAddPropertyModal(true)}>Add Property</button>
                  </div>
                ) : (
                  <div className="properties-grid">
                    {properties.map((p) => {
                      const imagesArr = p.images ? Object.values(p.images) : [];
                      const status = p.approvalStatus || "pending";
                      return (
                        <div key={p.id} className="property-card">
                          <div className="property-image">
                            <img src={imagesArr[0] || "https://via.placeholder.com/400x250?text=No+Image"} alt={p.title} />
                            <span className={`property-status ${p.isActive ? "status-active" : "status-inactive"}`}>
                              {p.isActive ? "Active" : "Inactive"} · {status}
                            </span>
                          </div>
                          <div className="property-content">
                            <h4>{p.title}</h4>
                            <p className="property-location">📍 {p.address}</p>
                            <p className="property-description">{p.description}</p>
                            <div className="property-specs">
                              <span>🛏️ {p.beds} bed</span>
                              <span>🚿 {p.baths} bath</span>
                              <span>🚘 {p.cars} car</span>
                              <span>📐 {p.area}</span>
                              <span>🏷️ {p.type}</span>
                            </div>

                            {p.amenities?.length > 0 && (
                              <div className="property-amenities">
                                <h5>Amenities</h5>
                                <div className="amenities-list">
                                  {p.amenities.slice(0, 6).map((a) => (
                                    <span key={a} className="amenity-tag">
                                      {amenityIcon(a)} {amenityLabel(a)}
                                    </span>
                                  ))}
                                  {p.amenities.length > 6 && (
                                    <span className="amenity-more">+{p.amenities.length - 6} more</span>
                                  )}
                                </div>
                              </div>
                            )}

                            <div className="property-footer">
                              <div className="property-price">{formatPrice(p.price)}</div>
                              <div className="property-actions">
                                <button className="action-btn" onClick={() => handleDeactivate(p.id, !p.isActive)}>
                                  {p.isActive ? "Deactivate" : "Activate"}
                                </button>
                                <button className="action-btn danger" onClick={() => handleDelete(p.id)}>
                                  Delete
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {activeTab === "properties" && (
            <div className="properties-content">
              <div className="section-header">
                <div>
                  <h3>All Properties ({properties.length})</h3>
                  <p>Manage your entire property portfolio</p>
                </div>
                <button className="add-property-btn" onClick={() => setShowAddPropertyModal(true)}>
                  <span className="btn-icon">+</span> Add Property
                </button>
              </div>
              <div className="properties-list">
                {properties.map((p) => {
                  const imagesArr = p.images ? Object.values(p.images) : [];
                  const status = p.approvalStatus || "pending";
                  return (
                    <div key={p.id} className="property-row">
                      <div className="property-image-small">
                        <img src={imagesArr[0] || "https://via.placeholder.com/120x80"} alt={p.title} />
                      </div>
                      <div className="property-info">
                        <div className="property-header">
                          <h4>{p.title}</h4>
                          <span className={`property-status ${p.isActive ? "status-active" : "status-inactive"}`}>
                            {p.isActive ? "Active" : "Inactive"} · {status}
                          </span>
                        </div>
                        <p className="property-description">{p.description}</p>
                        <div className="property-details">
                          <span>📍 {p.address}</span>
                          <span>🛏️ {p.beds} bed</span>
                          <span>🚿 {p.baths} bath</span>
                          <span>🚘 {p.cars} car</span>
                          <span>📐 {p.area}</span>
                          <span>🏷️ {p.type}</span>
                        </div>
                        {p.amenities?.length > 0 && (
                          <div className="property-amenities-inline">
                            <span className="amenities-label">Amenities: </span>
                            {p.amenities.slice(0, 4).map((a, i) => (
                              <span key={a} className="amenity-inline">
                                {amenityIcon(a)} {amenityLabel(a)}{i < Math.min(p.amenities.length, 4) - 1 ? ", " : ""}
                              </span>
                            ))}
                            {p.amenities.length > 4 && <span className="amenity-more-inline"> +{p.amenities.length - 4} more</span>}
                          </div>
                        )}
                      </div>
                      <div className="property-actions">
                        <button className="action-btn" onClick={() => handleDeactivate(p.id, !p.isActive)}>
                          {p.isActive ? "Deactivate" : "Activate"}
                        </button>
                        <button className="action-btn danger" onClick={() => handleDelete(p.id)}>
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === "appointments" && (
            <div className="appointments-content">
              <div className="section-header">
                <h3>All Appointments ({appointments.length})</h3>
                <p>{unreadCount} unread</p>
              </div>
              {appointments.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">📅</div>
                  <h3>No appointments yet</h3>
                  <p>When buyers request viewings, they’ll show up here.</p>
                </div>
              ) : (
                <div className="appointments-list">
                  {appointments.map((a) => {
                    const title = propsById[a.propertyId]?.title || a.propertyTitle || "(Unknown property)";
                    return (
                      <div key={a.id} className="appointment-row">
                        <div className="appointment-main">
                          <div className="appt-title">
                            <strong>{a.name}</strong> — {a.email} — {a.phone}
                          </div>
                          <div className="appt-sub">
                            <span>🏠 <strong>{title}</strong></span>
                            <span>🗓️ {a.date} {a.time}</span>
                            <span>Status:&nbsp;
                              <span className={`badge ${
                                a.status === "accepted" ? "badge-accepted"
                                : a.status === "declined" ? "badge-declined"
                                : "badge-pending"
                              }`}>{a.status || "pending"}</span>
                              {!a.read && <span className="badge badge-new" style={{ marginLeft: 8 }}>new</span>}
                            </span>
                          </div>
                          {a.message && <div className="appt-msg">{a.message}</div>}
                        </div>

                        {/* NEW: Accept / Decline / Mark Read */}
                        <div className="appointment-actions" style={{ display: "flex", gap: 8 }}>
                          {a.status === "pending" && (
                            <>
                              <button onClick={() => acceptAppt(a)} className="action-btn" style={btnStyle("#16a34a")}>
                                Accept
                              </button>
                              <button onClick={() => declineAppt(a)} className="action-btn" style={btnStyle("#dc2626")}>
                                Decline
                              </button>
                            </>
                          )}
                          {!a.read && (
                            <button className="action-btn" onClick={() => markApptRead(a.id)}>
                              Mark read
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === "profile" && (
            <div className="profile-content">
              <div className="profile-card">
                <h3>Profile Information</h3>
                <div className="profile-form">
                  <div className="form-row">
                    <div className="form-group">
                      <label>Display Name</label>
                      <input type="text" value={user.displayName || "Not set"} readOnly />
                    </div>
                    <div className="form-group">
                      <label>Email Address</label>
                      <input type="email" value={user.email || ""} readOnly />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {showAddPropertyModal && (
        <div className="modal-overlay" onClick={() => setShowAddPropertyModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Add New Property</h3>
              <button className="modal-close" onClick={() => setShowAddPropertyModal(false)}>×</button>
            </div>

            <div className="modal-body">
              <div className="image-upload-section" style={{ marginBottom: '24px' }}>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '500', color: '#1a1a1a' }}>
                  Property Images *
                </label>
                <div
                  className="image-upload-area"
                  style={{
                    position: 'relative',
                    border: '2px dashed #e0e0e0',
                    borderRadius: '12px',
                    padding: '24px',
                    background: imagePreviews.length > 0 ? '#fff' : '#fef5f5',
                    cursor: 'pointer',
                    transition: 'all 0.3s ease'
                  }}
                  onClick={() => document.getElementById('image-upload-input').click()}
                >
                  {imagePreviews.length > 0 ? (
                    <div
                      className="multi-previews"
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
                        gap: '12px'
                      }}
                    >
                      {imagePreviews.map((src, i) => (
                        <div
                          key={i}
                          className="preview-tile"
                          style={{
                            position: 'relative',
                            borderRadius: '8px',
                            overflow: 'hidden',
                            aspectRatio: '4/3',
                            border: '1px solid #e0e0e0'
                          }}
                        >
                          <img
                            src={src}
                            alt={`Preview ${i + 1}`}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                          <button
                            className="preview-remove"
                            onClick={(e) => { e.stopPropagation(); removeImageAt(i); }}
                            style={{
                              position: 'absolute', top: '6px', right: '6px', background: 'rgba(0, 0, 0, 0.7)',
                              color: '#fff', border: 'none', borderRadius: '50%', width: '28px', height: '28px',
                              fontSize: '18px', cursor: 'pointer', display: 'flex', alignItems: 'center',
                              justifyContent: 'center', transition: 'all 0.2s ease'
                            }}
                            title="Remove"
                          >×</button>
                        </div>
                      ))}
                      <div
                        style={{
                          border: '2px dashed #d0d0d0', borderRadius: '8px', display: 'flex', flexDirection: 'column',
                          alignItems: 'center', justifyContent: 'center', aspectRatio: '4/3', background: '#f9f9f9', cursor: 'pointer'
                        }}
                      >
                        <span style={{ fontSize: '36px', marginBottom: '8px' }}>📷</span>
                        <span style={{ fontSize: '13px', color: '#666' }}>Add more</span>
                      </div>
                    </div>
                  ) : (
                    <div className="upload-placeholder" style={{ textAlign: 'center', padding: '40px 20px' }}>
                      <span className="upload-icon" style={{ fontSize: '64px', display: 'block', marginBottom: '12px' }}>📷</span>
                      <p style={{ margin: 0, fontSize: '16px', color: '#666', fontWeight: '500' }}>Click to upload images</p>
                      <p style={{ margin: '8px 0 0 0', fontSize: '13px', color: '#999' }}>Upload up to 6 images</p>
                    </div>
                  )}
                  <input id="image-upload-input" type="file" accept="image/*" multiple onChange={handlePickImages} style={{ display: 'none' }} />
                </div>
                <small style={{ display: 'block', marginTop: '8px', color: '#666', fontSize: '13px' }}>
                  {imagePreviews.length} image(s) selected
                </small>
              </div>

              <div className="form-grid">
                <div className="form-group"><label>Property Title *</label><input type="text" value={newProperty.title} onChange={(e) => setNewProperty({ ...newProperty, title: e.target.value })} /></div>
                <div className="form-group"><label>Type</label><select value={newProperty.type} onChange={(e) => setNewProperty({ ...newProperty, type: e.target.value })}><option>House</option><option>Apartment</option><option>Villa</option><option>Penthouse</option><option>Townhouse</option><option>Loft</option></select></div>
                <div className="form-group"><label>Address *</label><input type="text" value={newProperty.address} onChange={(e) => setNewProperty({ ...newProperty, address: e.target.value })} /></div>
                <div className="form-group"><label>Price (₹) *</label><input type="number" value={newProperty.price} onChange={(e) => setNewProperty({ ...newProperty, price: e.target.value })} /></div>
                <div className="form-group"><label>Bedrooms</label><input type="number" value={newProperty.beds} onChange={(e) => setNewProperty({ ...newProperty, beds: e.target.value })} min="0" /></div>
                <div className="form-group"><label>Bathrooms</label><input type="number" value={newProperty.baths} onChange={(e) => setNewProperty({ ...newProperty, baths: e.target.value })} min="0" /></div>
                <div className="form-group"><label>Car Spaces</label><input type="number" value={newProperty.cars} onChange={(e) => setNewProperty({ ...newProperty, cars: e.target.value })} min="0" /></div>
                <div className="form-group"><label>Area (e.g., "2400 sq ft")</label><input type="text" value={newProperty.area} onChange={(e) => setNewProperty({ ...newProperty, area: e.target.value })} /></div>
                <div className="form-group full-width"><label>Description *</label><textarea rows="4" value={newProperty.description} onChange={(e) => setNewProperty({ ...newProperty, description: e.target.value })} /></div>
                <div className="form-group"><label>Status</label><select value={newProperty.isActive ? "active" : "inactive"} onChange={(e) => setNewProperty({ ...newProperty, isActive: e.target.value === "active" })}><option value="active">Active (show to buyers)</option><option value="inactive">Inactive (hidden)</option></select></div>
              </div>

              <div className="amenities-section">
                <label className="section-title">Amenities</label>
                <div className="amenities-grid">
                  {AMENITIES.map((a) => (
                    <label key={a.id} className="amenity-checkbox">
                      <input className="amenity-input" type="checkbox" checked={newProperty.amenities.includes(a.id)} onChange={() => handleAmenityToggle(a.id)} />
                      <span className="amenity-label"><span className="amenity-icon">{a.icon}</span> <span className="amenity-text">{a.label}</span></span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button className="btn secondary" onClick={() => setShowAddPropertyModal(false)} disabled={saving}>Cancel</button>
              <button className="btn primary" onClick={handleAddProperty} disabled={saving}>
                {saving ? "Saving…" : "Add Property"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SellerDashboard;
