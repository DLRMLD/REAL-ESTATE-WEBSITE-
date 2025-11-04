import React, { useState } from "react";
import "./MortgageCalculator.css";

const MortgageCalculator = () => {
  const [propertyPrice, setPropertyPrice] = useState(8600000); // ₹86 lakhs
  const [downPayment, setDownPayment] = useState(1824200);     // ₹18.24 lakhs
  const [interestRate, setInterestRate] = useState(8.5);        // 8.5% typical in India
  const [loanTerm, setLoanTerm] = useState(20);                 // 20 years

  const loanAmount = propertyPrice - downPayment;
  const monthlyRate = interestRate / 12 / 100;                  // Convert annual % to monthly decimal
  const totalMonths = loanTerm * 12;

  // EMI formula for Indian loans
  const monthlyPayment =
    monthlyRate > 0
      ? (
          loanAmount *
          monthlyRate *
          Math.pow(1 + monthlyRate, totalMonths) /
          (Math.pow(1 + monthlyRate, totalMonths) - 1)
        ).toFixed(2)
      : 0;

  return (
    <div className="calculator-container">
      {/* Left Panel */}
      <div className="calculator-info">
        <h1>Mortgage Calculator (India)</h1>
        <p>
          Use this calculator to estimate your EMI (Equated Monthly Installment) based on your home loan amount,
          interest rate, and loan tenure. Tailored for Indian home buyers.
        </p>
      </div>

      {/* Right Panel */}
      <div className="calculator-box">
        <div className="calc-row">
          <label>Estimated Property Price (₹)</label>
          <input
            type="number"
            value={propertyPrice}
            onChange={(e) => setPropertyPrice(+e.target.value)}
          />
        </div>

        <div className="calc-row">
          <label>Down Payment (₹)</label>
          <input
            type="number"
            value={downPayment}
            onChange={(e) => setDownPayment(+e.target.value)}
          />
        </div>

        <div className="calc-row">
          <label>Interest Rate (% per annum)</label>
          <input
            type="number"
            step="0.01"
            value={interestRate}
            onChange={(e) => setInterestRate(+e.target.value)}
          />
        </div>

        <div className="calc-row">
          <label>Loan Term (years)</label>
          <input
            type="number"
            value={loanTerm}
            onChange={(e) => setLoanTerm(+e.target.value)}
          />
        </div>

        <div className="result-row">
          <h3>Estimated Monthly EMI:</h3>
          <span>₹{monthlyPayment}</span>
        </div>
      </div>
    </div>
  );
};

export default MortgageCalculator;
