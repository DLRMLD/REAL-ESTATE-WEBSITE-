import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import App from "./App";
import Home from "./pages/Home";
import Login from "./pages/Login";

// ✅ Import calculators from components
import MortgageCalculator from "./components/MortgageCalculator";
import StampDutyCalculator from "./components/StampDutyCalculator";
import RoiPredictor from "./components/RoiPredictor";

// ✅ Import Buyer component from components
import Buyer from "./components/Buyer";
import Admin from "./pages/Admin";
import Compare from "./pages/Compare";

// ✅ Import SellerDashboard from pages
import SellerDashboard from "./pages/SellerDashboard";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        {/* Public routes outside App layout */}
        <Route path="/login" element={<Login />} />
        <Route path="/seller-dashboard" element={<SellerDashboard />} />
        
        {/* All the below live inside the App layout */}
        <Route path="/" element={<App />}>
          <Route index element={<Home />} />
          <Route path="home" element={<Home />} />
          <Route path="mortgage-calculator" element={<MortgageCalculator />} />
          <Route path="stamp-duty-calculator" element={<StampDutyCalculator />} />
          <Route path="roi-predictor" element={<RoiPredictor />} />
          
          {/* Updated routes for Buyer - supporting both paths */}
          <Route path="properties" element={<Buyer />} />
          <Route path="buyer" element={<Buyer />} />

<Route path="Buyer" element={<Buyer />} />
<Route path="admin" element={<Admin />} />
<Route path="compare" element={<Compare />} />

        </Route>
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);