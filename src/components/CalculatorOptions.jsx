import React from "react";
import "./CalculatorOptions.css";

/**
 * Calculator configuration
 * Toggle `enabled` to control visibility
 */
const calculators = [

];

const CalculatorOptions = ({ onSelectCalculator, activeCalculator }) => {
  return (
    <div className="calculator-grid">
      {calculators.map(({ title, description, id, enabled }) => {
        const isActive = activeCalculator === id;
        const cardClass = [
          "calculator-card",
          !enabled ? "disabled" : "",
          isActive ? "active" : "",
        ]
          .filter(Boolean)
          .join(" ");

        return (
          <article key={id} className={cardClass}>
            <h3>{title}</h3>
            <p>{description}</p>
            <button
              type="button"
              className="get-started"
              onClick={() => enabled && onSelectCalculator(id)}
              disabled={!enabled}
              aria-label={`Start using ${title}`}
            >
              {enabled ? "Get Started" : "Coming Soon"}
            </button>
          </article>
        );
      })}
    </div>
  );
};

export default CalculatorOptions;
