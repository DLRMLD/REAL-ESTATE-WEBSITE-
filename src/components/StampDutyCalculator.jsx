import React, { useState } from "react";
import "../components/StampDutyCalculator.css";

const StampDutyCalculator = () => {
  const [value, setValue] = useState(920100);
  const [location, setLocation] = useState("Andheri");
  const [propertyType, setPropertyType] = useState("Primary Residence");
  const [buyerType, setBuyerType] = useState("Male");
  const [stampDuty, setStampDuty] = useState(null);

  const calculateStampDuty = () => {
    let baseRate;

    // Maharashtra stamp duty rules (2024–25 simplified)
    switch (buyerType) {
      case "Male":
        baseRate = 0.05;
        break;
      case "Female":
        baseRate = 0.04;
        break;
      case "Joint":
        baseRate = 0.06;
        break;
      default:
        baseRate = 0.05;
    }

    // Optional: area-based adjustment
    const areaDiscounts = {
      Malad: -0.005,
      Kandivali: -0.002,
      Goregaon: -0.003,
    };

    const areaModifier = areaDiscounts[location] || 0;
    const finalRate = baseRate + areaModifier;

    const duty = value * finalRate;
    setStampDuty(duty.toFixed(2));
  };

  return (
    <div className="stamp-duty-wrapper">
      {/* Left Section */}
      <div className="description">
        <h2>Mumbai Stamp Duty Calculator</h2>
        <p>
          Stamp duty is a government tax paid during property registration. Maharashtra stamp duty typically ranges from 4% to 6% based on gender and ownership.
        </p>
        <p>
          This tool helps estimate stamp duty for properties across Mumbai including Andheri, Malad, Kandivali, Goregaon, and more.
        </p>
      </div>

      {/* Right Calculator Section */}
      <div className="calculator">
        {/* Location */}
        <div>
          <label>Location in Mumbai</label>
          <select value={location} onChange={(e) => setLocation(e.target.value)}>
            <option value="Andheri">Andheri</option>
            <option value="Borivali">Borivali</option>
            <option value="Dadar">Dadar</option>
            <option value="Kurla">Kurla</option>
            <option value="Colaba">Colaba</option>
            <option value="Malad">Malad</option>
            <option value="Kandivali">Kandivali</option>
            <option value="Goregaon">Goregaon</option>
          </select>
        </div>

        {/* Buyer Type */}
        <div>
          <label>Buyer Type</label>
          <div className="toggle-group">
            <button className={buyerType === "Male" ? "active" : ""} onClick={() => setBuyerType("Male")}>Male</button>
            <button className={buyerType === "Female" ? "active" : ""} onClick={() => setBuyerType("Female")}>Female</button>
            <button className={buyerType === "Joint" ? "active" : ""} onClick={() => setBuyerType("Joint")}>Joint</button>
          </div>
        </div>

        {/* Property Value */}
        <div>
          <label>Property Value (INR)</label>
          <input type="number" value={value} onChange={(e) => setValue(Number(e.target.value))} />
          <input type="range" min="50000" max="20000000" step="10000" value={value} onChange={(e) => setValue(Number(e.target.value))} />
        </div>

        {/* Property Type */}
        <div>
          <label>Property Type</label>
          <div className="toggle-group">
            <button className={propertyType === "Primary Residence" ? "active" : ""} onClick={() => setPropertyType("Primary Residence")}>Primary Residence</button>
            <button className={propertyType === "Investment Property" ? "active" : ""} onClick={() => setPropertyType("Investment Property")}>Investment Property</button>
          </div>
        </div>

        {/* Calculate Button */}
        <button className="calculate-btn" onClick={calculateStampDuty}>
  Calculate
</button>

        {/* Output */}
        {stampDuty && (
          <div className="fee-breakdown">
            <h4>Estimated Fees</h4>
            <div className="fee-row">
              <span>Stamp Duty</span>
              <span>₹{stampDuty}</span>
            </div>
            <div className="fee-total">
              <span>Total</span>
              <span>₹{stampDuty}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default StampDutyCalculator;
