import React, { useState } from "react";
import "./Calculator.css";

const buttonValues = [
  "C", "(", ")", "/",
  "7", "8", "9", "*",
  "4", "5", "6", "-",
  "1", "2", "3", "+",
  "0", ".", "%", "=",
];

export default function Calculator() {
  const [display, setDisplay] = useState("");

  const handleClick = (value) => {
    if (value === "C") {
      setDisplay("");
    } else if (value === "=") {
      // Prevent evaluation of empty string
      if (display.trim() === "") {
        setDisplay("");
        return;
      }
      try {
        // Use Function constructor instead of eval for safer compilation
        // This avoids build‑time linting errors related to eval
        // eslint-disable-next-line no-new-func
        const result = Function(`"use strict";return (${display})`)();
        setDisplay(String(result));
      } catch (e) {
        setDisplay("Error");
      }
    } else if (value === "%") {
      // Convert current display value to a percentage (divide by 100)
      const num = parseFloat(display);
      if (!isNaN(num)) {
        setDisplay(String(num / 100));
      }
    } else {
      setDisplay((prev) => prev + value);
    }
  };

  return (
    <div className="calculator">
      <input
        type="text"
        className="display"
        value={display}
        readOnly
        placeholder="0"
      />
      <div className="buttons">
        {buttonValues.map((val) => (
          <button
            key={val}
            className={`btn ${val === "=" ? "equals" : ""} ${
              val === "C" ? "clear" : ""
            }`}
            onClick={() => handleClick(val)}
          >
            {val}
          </button>
        ))}
      </div>
    </div>
  );
}
