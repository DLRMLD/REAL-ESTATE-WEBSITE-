// src/components/Header.jsx
import React, { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { getAuth, onAuthStateChanged, signOut } from "firebase/auth";
import { rtdb as db } from "../firebase";            // <-- make sure this import exists
import { ref as dbRef, onValue, get } from "firebase/database";
import "./Header.css";

const Header = () => {
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [compareCount, setCompareCount] = useState(0);

  const auth = getAuth();
  const navigate = useNavigate();

  // 1) Track auth
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setUser(u || null));
    return unsub;
  }, [auth]);

  // 2) Determine admin: roles/<uid>/isAdmin OR admins/<uid>
  useEffect(() => {
    if (!user?.uid) { setIsAdmin(false); return; }

    const rolesRef  = dbRef(db, `roles/${user.uid}/isAdmin`);
    const adminsRef = dbRef(db, `admins/${user.uid}`);

    // Do a one-time read for immediate UI
    (async () => {
      try {
        const [rSnap, aSnap] = await Promise.all([get(rolesRef), get(adminsRef)]);
        setIsAdmin(!!rSnap.val() || !!aSnap.val());
      } catch (e) {
        console.warn("Admin prefetch failed:", e);
      }
    })();

    // Then subscribe live so toggles in RTDB reflect instantly
    const offRoles  = onValue(rolesRef,  (s) => setIsAdmin((prev) => !!s.val() || prev));
    const offAdmins = onValue(adminsRef, (s) => setIsAdmin((prev) => !!s.val() || prev));

    return () => { offRoles && offRoles(); offAdmins && offAdmins(); };
  }, [user?.uid]);

  // 3) Compare badge
  useEffect(() => {
    const load = () => {
      try {
        const arr = JSON.parse(localStorage.getItem("compareProps") || "[]");
        setCompareCount(Array.isArray(arr) ? arr.length : 0);
      } catch { setCompareCount(0); }
    };
    load();
    const onStorage = (e) => { if (!e || e.key === "compareProps") load(); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const handleSignIn = () => navigate("/login");
  const handleSignOut = async () => { await signOut(auth); navigate("/login"); };

  return (
    <>
      <header className="navbar">
        <div className="navbar-left">
          <Link to="/" className="logo">PROPINTEL</Link>
          <nav className="nav-links">
            <Link to="/">Home</Link>
            <Link to="/buyer" className="buy-link">Buy</Link>
            <Link to="/compare">Compare{compareCount ? ` (${compareCount})` : ""}</Link>

            {user && (
              <Link to="/seller-dashboard" className="seller-dashboard-link">Seller Dashboard</Link>
            )}

            {user && isAdmin && (
              <Link to="/admin" className="admin-link">Admin</Link>
            )}
          </nav>
        </div>

        <div className="navbar-right">
          {user ? (
            <div className="user-hello">
              <span>Hello, {user.displayName || user.email}</span>
              <button className="sign-out" onClick={handleSignOut}>Sign Out</button>
            </div>
          ) : (
            <button className="sign-in" onClick={handleSignIn}>Sign In</button>
          )}
        </div>
      </header>

      <div className="header-title-container">
        <h1 className="main-title">India's Leading Property Portal</h1>
      </div>
    </>
  );
};

export default Header;
