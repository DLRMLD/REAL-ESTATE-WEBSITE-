// src/App.jsx
import React from "react";
import { Outlet } from "react-router-dom";
import Header from "./components/Header";
import "./App.css";

// ⬇️ add this import
import Chatbot from "./components/Chatbot";

function App() {
  return (
    <div className="app-wrapper">
      {/* ✅ Common Header */}
      <Header />

      {/* ✅ Main Content Area */}
      <main className="main-content">
        <Outlet />
      </main>

      {/* ✅ Floating chatbot (bottom-right) */}
      <Chatbot />
    </div>
  );
}

export default App;
