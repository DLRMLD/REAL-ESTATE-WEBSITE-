// src/pages/Compare.jsx
import React, { useEffect, useMemo, useState } from "react";
import { rtdb as db } from "../firebase";
import { ref as dbRef, onValue } from "firebase/database";
import { useLocation, Link } from "react-router-dom";

// Custom hook to parse URL query parameters
function useQuery() {
  const { search } = useLocation();
  return useMemo(() => new URLSearchParams(search), [search]);
}

// Function to get stored property IDs from localStorage
function getLocalIds() {
  try {
    return JSON.parse(localStorage.getItem("compareProps") || "[]");
  } catch {
    return [];
  }
}

// Configuration for the fields to display in the comparison table
const FIELDS = [
  ["Price", "price", true], // Field name, data key, highlight?
  ["Address", "address"],
  ["Type", "type"],
  ["Beds", "beds"],
  ["Baths", "baths"],
  ["Garage", "cars"],
  ["Area (sqft)", "area"],
  ["Amenities", "amenities"],
  ["AI Suspect", "aiSuspect"],
  ["Spam", "isSpam"],
  ["Active", "isActive"],
];

// --- Helper Functions for Rendering ---

// ✨ Formats a number as an Indian Rupee (INR) currency string
const formatPrice = (n) => {
  const num = Number(n);
  if (Number.isFinite(num)) {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(num);
  }
  if (typeof n === "string" && n.trim()) return n;
  return "—"; // Use em dash for empty values
};

// Renders different data types for the table cells
const renderValue = (property, key) => {
  const value = property?.[key];

  switch (key) {
    case "price":
      return formatPrice(value);
    case "amenities":
      if (Array.isArray(value)) return value.length ? value.join(", ") : "—";
      return value || "—";
    case "aiSuspect":
    case "isSpam":
    case "isActive":
      return value ? (
        <span className="badge yes">Yes</span>
      ) : (
        <span className="badge no">No</span>
      );
    default:
      if (value === null || value === undefined || value === "") return "—";
      return String(value);
  }
};

// --- Main Component ---

export default function Compare() {
  const query = useQuery();
  let ids = (query.get("ids") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (ids.length === 0) {
    ids = getLocalIds();
  }
  ids = ids.slice(0, 4); // Limit to 4 properties

  const [properties, setProperties] = useState([]);

  useEffect(() => {
    if (ids.length === 0) return;

    const propertiesRef = dbRef(db, "properties");
    const unsubscribe = onValue(propertiesRef, (snapshot) => {
      const allProperties = snapshot.val() || {};
      const selectedProperties = ids
        .map((id) => (allProperties[id] ? { id, ...allProperties[id] } : null))
        .filter(Boolean);
      setProperties(selectedProperties);
    });

    return () => unsubscribe();
  }, [ids.join(",")]); // Dependency array ensures this runs only when IDs change

  // State for when not enough properties are selected
  if (ids.length < 2) {
    return (
      <div className="empty-state-container">
        <h2>Select 2–4 Properties to Compare</h2>
        <p>Go to the listings page to choose properties for comparison.</p>
        <Link to="/buyer" className="btn-primary">
          View Listings
        </Link>
      </div>
    );
  }

  // Memoize hero images to prevent re-calculation on every render
  const heroImages = useMemo(() =>
    Object.fromEntries(
      properties.map((p) => {
        const images = p.imagesArr || (p.images ? Object.values(p.images) : []);
        return [p.id, images.length > 0 ? images[0] : null];
      })
    ), [properties]
  );

  return (
    <div className="compare-page">
      <h1 className="page-title">Compare Properties</h1>

      <div className="table-wrapper">
        <table className="compare-table">
          <thead>
            <tr>
              <th className="feature-label-col">Feature</th>
              {properties.map((prop) => (
                <th key={prop.id} className="property-col-header">
                  <Link to={`/property/${prop.id}`} className="property-link">
                    <div className="image-container">
                      {heroImages[prop.id] ? (
                        <img src={heroImages[prop.id]} alt={prop.title} />
                      ) : (
                        <div className="no-image-placeholder">No Image</div>
                      )}
                    </div>
                    <span className="property-title">{prop.title}</span>
                  </Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {FIELDS.map(([label, key, isHighlighted]) => (
              <tr key={key} className={isHighlighted ? "highlighted-row" : ""}>
                <th scope="row">{label}</th>
                {properties.map((prop) => (
                  <td key={prop.id}>{renderValue(prop, key)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <style>{`
        /* --- General Page Styling --- */
        .compare-page {
          padding: 2rem;
          background-color: #f8fafc; /* slate-50 */
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
        }

        .page-title {
          font-size: 2.25rem;
          font-weight: 700;
          color: #1e293b; /* slate-800 */
          margin-bottom: 1.5rem;
        }

        /* --- Empty State (Not enough properties selected) --- */
        .empty-state-container {
          text-align: center;
          padding: 4rem 2rem;
          background-color: #fff;
          border-radius: 12px;
          box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1);
        }
        .empty-state-container h2 {
          font-size: 1.875rem;
          color: #1e293b;
        }
        .empty-state-container p {
          font-size: 1.125rem;
          color: #475569; /* slate-600 */
          margin: 0.5rem 0 1.5rem;
        }
        .btn-primary {
          display: inline-block;
          padding: 0.75rem 1.5rem;
          background-color: #ef4444; /* red-500 */
          color: #fff;
          border-radius: 8px;
          text-decoration: none;
          font-weight: 600;
          transition: background-color 0.2s;
        }
        .btn-primary:hover {
          background-color: #dc2626; /* red-600 */
        }

        /* --- Table Styling --- */
        .table-wrapper {
          overflow-x: auto; /* Enables horizontal scrolling on small screens */
          border: 1px solid #e2e8f0; /* slate-200 */
          border-radius: 12px;
          box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1);
          background-color: #fff;
        }

        .compare-table {
          width: 100%;
          border-collapse: collapse;
          min-width: 800px; /* Ensures table has a minimum width before scrolling */
        }

        .compare-table th, .compare-table td {
          padding: 1rem 1.25rem;
          text-align: left;
          vertical-align: top;
          border-bottom: 1px solid #e2e8f0; /* slate-200 */
        }

        /* Header Styles */
        .compare-table thead th {
          background-color: #f1f5f9; /* slate-100 */
          vertical-align: middle;
          border-bottom-width: 2px;
          border-color: #cbd5e1; /* slate-300 */
        }

        .feature-label-col {
          width: 180px;
          font-size: 1rem;
          font-weight: 600;
          color: #475569; /* slate-600 */
        }

        .property-col-header {
          width: 260px;
        }

        .property-link {
          text-decoration: none;
          color: inherit;
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
        }
        .image-container {
          width: 100%;
          height: 140px;
          border-radius: 8px;
          overflow: hidden;
          margin-bottom: 0.75rem;
          background-color: #e2e8f0;
        }
        .image-container img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform 0.3s ease;
        }
        .property-link:hover img {
          transform: scale(1.05);
        }
        .no-image-placeholder {
          width: 100%;
          height: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #64748b; /* slate-500 */
          font-size: 0.875rem;
        }
        .property-title {
          font-size: 1rem;
          font-weight: 600;
          color: #dc2626; /* red-600 */
        }
        
        /* Body Styles */
        .compare-table tbody tr:last-child th,
        .compare-table tbody tr:last-child td {
          border-bottom: none;
        }
        
        .compare-table tbody th {
          font-weight: 600;
          color: #334155; /* slate-700 */
          background-color: #f8fafc; /* slate-50 */
        }

        .compare-table tbody td {
          color: #475569; /* slate-600 */
        }

        /* Highlighted Row (e.g., for Price) */
        .highlighted-row {
          background-color: #fee2e2; /* red-100 */
        }
        .highlighted-row th, .highlighted-row td {
          font-size: 1.125rem;
          font-weight: 700;
          color: #991b1b; /* red-800 */
        }

        /* Badge for Yes/No values */
        .badge {
          display: inline-block;
          padding: 0.25rem 0.6rem;
          border-radius: 9999px;
          font-size: 0.875rem;
          font-weight: 600;
          text-transform: uppercase;
        }
        .badge.yes {
          background-color: #dcfce7; /* green-100 */
          color: #166534; /* green-800 */
        }
        .badge.no {
          background-color: #fee2e2; /* red-100 */
          color: #991b1b; /* red-800 */
        }
      `}</style>
    </div>
  );
}