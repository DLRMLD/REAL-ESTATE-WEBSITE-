// src/components/CompareFab.jsx
import React from "react";
import { Link } from "react-router-dom";

function getCompare() {
  try {
    return JSON.parse(localStorage.getItem("compareProps") || "[]");
  } catch {
    return [];
  }
}

export default function CompareFab() {
  const [count, setCount] = React.useState(0);
  React.useEffect(() => {
    const load = () => setCount(getCompare().length);
    load();
    const onStorage = (e) => { if (!e || e.key === "compareProps") load(); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  if (count === 0) return null;

  return (
    <Link to="/compare" className="cmp-fab" title="Compare selected properties">
      Compare ({count})
      <style>{`
        .cmp-fab {
          position: fixed;
          right: 16px;
          bottom: 16px;
          /* --- UPDATED --- */
          background: #d32f2f; /* A strong red color */
          color: #fff;
          padding: 10px 16px;
          border-radius: 999px;
          box-shadow: 0 6px 16px rgba(0,0,0,.25);
          text-decoration: none;
          font-weight: 600;
          transition: background-color 0.2s ease-in-out; /* Smooth transition */
        }
        
        .cmp-fab:hover {
          background: #b71c1c; /* A darker red on hover */
        }
      `}</style>
    </Link>
  );
}