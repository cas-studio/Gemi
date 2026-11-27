import React, { useCallback, useEffect, useState } from "react";
import {
  Divide,
  Multiply,
  Minus,
  Plus,
  Equals,
  Eraser,
  Delete,
  Percent,
  SquareRoot,
} from "lucide-react";
import type { HistoryEntry } from "./History";

type Op = "+" | "-" | "*" | "/" | "%";

interface CalcState {
  display: string;
  prev: number | null;
  op: Op | null;
  waitingForOperand: boolean;
  error: string | null;
}

const initialState: CalcState = {
  display: "0",
  prev: null,
  op: null,
  waitingForOperand: false,
  error: null,
};

function formatNumber(n: number): string {
  if (!isFinite(n) || Number.isNaN(n)) return "Error";
  if (n === 0) return "0";
  const abs = Math.abs(n);
  if (abs >= 1e15 || abs < 1e-9) return n.toExponential(6).replace(/\.?0+e/, "e");
  let s = String(n);
  if (s.includes("e")) return s;
  const [int, dec] = s.split(".");
  const intFormatted = Number(int).toLocaleString("en-US");
  return dec ? `${intFormatted}.${dec}` : intFormatted;
}

function compute(a: number, b: number, op: Op): number {
  switch (op) {
    case "+": return a + b;
    case "-": return a - b;
    case "*": return a * b;
    case "/": return b === 0 ? NaN : a / b;
    case "%": return a * (b / 100);
    default: return b;
  }
}

function opSymbol(op: Op | null): string {
  switch (op) {
    case "+": return "+";
    case "-": return "−";
    case "*": return "×";
    case "/": return "÷";
    case "%": return "%";
    default: return "";
  }
}

interface CalculatorProps {
  onAddHistory: (entry: HistoryEntry) => void;
}

export default function Calculator({ onAddHistory }: CalculatorProps) {
  const [state, setState] = useState<CalcState>(initialState);

  const clearAll = useCallback(() => setState(initialState), []);
  
  const deleteLast = useCallback(() => {
    setState((prev) => {
      if (prev.error) return { ...initialState };
      if (prev.waitingForOperand) return prev;
      const newDisp = prev.display.length > 1 ? prev.display.slice(0, -1) : "0";
      return { ...prev, display: newDisp };
    });
  }, []);

  const inputDigit = useCallback((digit: string) => {
    setState((prev) => {
      if (prev.error) return { ...initialState, display: digit };
      if (prev.waitingForOperand) return { ...prev, display: digit, waitingForOperand: false };
      if (prev.display === "0" && digit !== ".") return { ...prev, display: digit };
      if (digit === "." && prev.display.includes(".")) return prev;
      return { ...prev, display: prev.display + digit };
    });
  }, []);

  const handleOperator = useCallback((op: Op) => {
    setState((prev) => {
      const curVal = parseFloat(prev.display);
      if (prev.prev !== null && prev.op && !prev.waitingForOperand) {
        const result = compute(prev.prev, curVal, prev.op);
        return { ...prev, prev: result, display: formatNumber(result), op, waitingForOperand: true };
      }
      return { ...prev, prev: curVal, op, waitingForOperand: true };
    });
  }, []);

  const calculateResult = useCallback(() => {
    setState((prev) => {
      const curVal = parseFloat(prev.display);
      let result: number;
      if (prev.op && prev.prev !== null) {
        result = compute(prev.prev, curVal, prev.op);
        onAddHistory({
          expression: `${formatNumber(prev.prev)} ${opSymbol(prev.op)} ${formatNumber(curVal)}`,
          result: formatNumber(result),
          timestamp: Date.now(),
        });
      } else {
        result = curVal;
      }
      return { ...initialState, display: formatNumber(result) };
    });
  }, [onAddHistory]);

  const handleSpecial = useCallback((type: "percent" | "sqrt" | "power") => {
    setState((prev) => {
      const cur = parseFloat(prev.display);
      let result = cur;
      if (type === "percent") result = cur / 100;
      if (type === "sqrt") result = Math.sqrt(cur);
      if (type === "power") result = Math.pow(cur, 2);
      return { ...prev, display: formatNumber(result), waitingForOperand: true };
    });
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) return;
      const { key } = e;
      if (/\d/.test(key)) inputDigit(key);
      else if (key === ".") inputDigit(".");
      else if (key === "+") handleOperator("+");
      else if (key === "-") handleOperator("-");
      else if (key === "*" || key === "x") handleOperator("*");
      else if (key === "/") handleOperator("/");
      else if (key === "Enter") calculateResult();
      else if (key === "Backspace") deleteLast();
      else if (key === "Escape") clearAll();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [inputDigit, handleOperator, calculateResult, deleteLast, clearAll]);

  return (
    <div className="calculator">
      <div className="calc-display">
        <div className="calc-prev">{state.prev !== null ? `${formatNumber(state.prev)} ${opSymbol(state.op)}` : ""}</div>
        <div className="calc-curr">{state.error || state.display}</div>
      </div>
      <div className="calc-grid">
        <button className="btn" onClick={clearAll}><Eraser size={20} /></button>
        <button className="btn" onClick={() => handleSpecial("percent")}><Percent size={20} /></button>
        <button className="btn" onClick={() => handleSpecial("sqrt")}><SquareRoot size={20} /></button>
        <button className="btn op" onClick={() => handleOperator("/")}><Divide size={20} /></button>
        {[7, 8, 9].map(n => <button key={n} className="btn" onClick={() => inputDigit(String(n))}>{n}</button>)}
        <button className="btn op" onClick={() => handleOperator("*")}><Multiply size={20} /></button>
        {[4, 5, 6].map(n => <button key={n} className="btn" onClick={() => inputDigit(String(n))}>{n}</button>)}
        <button className="btn op" onClick={() => handleOperator("-")}><Minus size={20} /></button>
        {[1, 2, 3].map(n => <button key={n} className="btn" onClick={() => inputDigit(String(n))}>{n}</button>)}
        <button className="btn op" onClick={() => handleOperator("+")}><Plus size={20} /></button>
        <button className="btn" onClick={() => inputDigit("0")}>0</button>
        <button className="btn" onClick={() => inputDigit(".")}>.</button>
        <button className="btn" onClick={deleteLast}><Delete size={20} /></button>
        <button className="btn op" onClick={calculateResult}><Equals size={20} /></button>
      </div>
    </div>
  );
}
