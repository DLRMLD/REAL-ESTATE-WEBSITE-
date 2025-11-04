// src/components/PropertyCard.jsx
import React from "react";

/** Base presentational card (kept compatible with existing props) */
const BasePropertyCard = ({ price = 0, address = "", beds = 0, baths = 0, cars = 0, image = "", amenities = [] }) => {
  const fmtPrice = (n) => {
    return Number(n || 0).toLocaleString('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    });
  };
  return (
    <div className="property-card">
      {image ? <img src={image} alt="Property" /> : <div className="noimg" />}
      <div className="property-info">
        <h3>{fmtPrice(price)}</h3>
        <p>{address || "-"}</p>
        <div className="property-details">
          <span>{beds} bed</span>
          <span>{baths} bath</span>
          <span>{cars} car</span>
        </div>
        
        {/* Amenities section */}
        {Array.isArray(amenities) && amenities.length > 0 && (
          <div className="amenities-wrap">
            <div className="amenities-tags">
              {amenities.slice(0, 3).map((a) => (
                <span key={a} className="amenity-tag">{a}</span>
              ))}
              {amenities.length > 3 && (
                <span className="amenity-more">+{amenities.length - 3} more</span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/** Compare helpers saved in localStorage */
function getCompare() { try { return JSON.parse(localStorage.getItem("compareProps") || "[]"); } catch { return []; } }
function saveCompare(arr) { localStorage.setItem("compareProps", JSON.stringify(arr)); }

/** * Wrapper that adds an "Add to Compare" toggle.
 * Accepts either `id` directly, or `property.id`, or `props.property` shape.
 */
export default function PropertyCard(props) {
  // normalize common prop shapes
  const property = props.property || props; // support callers passing {property:{...}} or flat props
  const propId = property?.id ?? props?.id ?? null;

  const [selected, setSelected] = React.useState(() => (propId ? getCompare().includes(propId) : false));

  const toggleCompare = () => {
    if (!propId) return; // nothing to toggle without a stable id
    let arr = getCompare();
    if (selected) {
      arr = arr.filter((id) => id !== propId);
      setSelected(false);
    } else {
      if (!arr.includes(propId)) arr.push(propId);
      arr = arr.slice(-4); // keep max 4
      setSelected(true);
    }
    saveCompare(arr);
    // notify others (Header badge)
    try {
      window.dispatchEvent(new StorageEvent("storage", { key: "compareProps", newValue: JSON.stringify(arr) }));
    } catch { }
  };

  return (
    <div className="property-card-wrapper">
      {/* Render the original/base card using normalized props */}
      <BasePropertyCard
        price={property?.price}
        address={property?.address}
        beds={property?.beds}
        baths={property?.baths}
        cars={property?.cars}
        image={(property?.imagesArr?.[0]) || (property?.images ? Object.values(property.images)[0] : props?.image)}
        amenities={property?.amenities || props?.amenities}
      />

      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
   <button
  onClick={(e) => {
    e.stopPropagation(); // Prevents event from bubbling up to parent elements
    toggleCompare();
  }}
  className={`btn ${selected ? 'selected' : ''}`}
  disabled={!propId}
  title={!propId ? "No ID to compare" : ""}
>
  {selected ? "✓ Added to Compare" : "Add to Compare"}
</button>
      </div>

      <style>{`
        /* --- General Button Style --- */
        .btn {
          padding: 6px 12px;
          border-radius: 8px;
          background: #d32f2f; /* Primary red color */
          color: #fff;
          border: 1px solid transparent;
          cursor: pointer;
          font-weight: 500;
          transition: all 0.2s ease-in-out;
        }
        
        /* --- Hover State --- */
        .btn:hover {
          background: #b71c1c; /* Darker red */
        }
        
        /* --- Selected State (when item is in compare list) --- */
        .btn.selected {
          background: #ffebee; /* Light red background */
          color: #b71c1c;      /* Dark red text */
          border-color: #d32f2f;
        }

        .btn.selected:hover {
           background: #ffcdd2; /* Slightly darker light red */
        }

        /* --- Disabled State --- */
        .btn[disabled] {
          opacity: .6;
          cursor: not-allowed;
          background-color: #9e9e9e;
        }

        .property-card-wrapper .noimg { 
          width: 100%; 
          height: 160px; 
          background: #e0e0e0; 
          border-radius: 8px; 
        }

        /* --- Amenities Styles --- */
        .amenities-wrap {
          margin-top: 12px;
          padding-top: 12px;
          border-top: 1px solid #e0e0e0;
        }

        .amenities-tags {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
        }

        .amenity-tag {
          font-size: 11px;
          background: #f5f5f5;
          color: #616161;
          padding: 4px 8px;
          border-radius: 4px;
          font-weight: 500;
        }

        .amenity-more {
          font-size: 11px;
          color: #757575;
          padding: 4px 8px;
          font-weight: 500;
        }
      `}</style>
    </div>
  );
}