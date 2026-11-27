import { useEffect, useState } from "react";
import Calculator from "./components/Calculator";
import History from "./components/History";
import { Calculator as CalcIcon, History as HistoryIcon, Sun, Moon } from "lucide-react";
import type { HistoryEntry } from "./components/History";

export default function App() {
  const [history, setHistory] = useState<HistoryEntry[]>(() => {
    try {
      const raw = localStorage.getItem("sleek-calc-history");
      return raw ? (JSON.parse(raw) as HistoryEntry[]) : [];
    } catch {
      return [];
    }
  });
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    try {
      const saved = localStorage.getItem("sleek-calc-theme");
      if (saved === "light" || saved === "dark") return saved;
    } catch {
      /* ignore */
    }
    return "dark";
  });
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem("sleek-calc-history", JSON.stringify(history));
    } catch {
      /* ignore */
    }
  }, [history]);

  useEffect(() => {
    try {
      localStorage.setItem("sleek-calc-theme", theme);
    } catch {
      /* ignore */
    }
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  const addEntry = (entry: HistoryEntry) => {
    setHistory((prev) => [entry, ...prev].slice(0, 100));
  };

  const clearHistory = () => setHistory([]);

  const reuseValue = (value: string) => {
    setShowHistory(false);
    window.dispatchEvent(new CustomEvent("calc:reuse", { detail: value }));
  };

  return (
    <div className="app-shell">
      <div className="bg-orb orb-1" aria-hidden="true" />
      <div className="bg-orb orb-2" aria-hidden="true" />
      <div className="bg-orb orb-3" aria-hidden="true" />

      <div className="app-layout">
        <header className="app-header">
          <div className="brand">
            <span className="brand-badge">
              <CalcIcon size={20} strokeWidth={2.4} />
            </span>
            <div className="brand-text">
              <h1>Sleek Calc Pro</h1>
              <p>Fast, clean & keyboard-ready</p>
            </div>
          </div>
          <div className="header-actions">
            <button
              className="icon-btn"
              onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
              aria-label="Toggle theme"
              title="Toggle theme"
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button
              className={`icon-btn history-toggle ${showHistory ? "active" : ""}`}
              onClick={() => setShowHistory((s) => !s)}
              aria-label="Toggle history"
              title="Toggle history"
            >
              <HistoryIcon size={18} />
              {history.length > 0 && (
                <span className="history-count">{history.length}</span>
              )}
            </button>
          </div>
        </header>

        <main className="app-main">
          <Calculator onAddHistory={addEntry} />
          <History
            entries={history}
            open={showHistory}
            onClose={() => setShowHistory(false)}
            onClear={clearHistory}
            onReuse={reuseValue}
          />
        </main>

        <footer className="app-footer">
          <span>Tip: use your keyboard — digits, + − × ÷, Enter, Backspace, Esc</span>
        </footer>
      </div>
    </div>
  );
}
