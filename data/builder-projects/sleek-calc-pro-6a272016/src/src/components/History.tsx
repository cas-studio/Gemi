import React from "react";
import { X } from "lucide-react";

export type HistoryEntry = {
  /** Expression entered by the user, e.g. \"12+7\" */
  expression: string;
  /** Result of the evaluation, already formatted for display */
  result: string;
  /** Unix timestamp (ms) when the entry was created */
  timestamp: number;
};

interface HistoryProps {
  /** All stored history entries, newest first */
  entries: HistoryEntry[];
  /** Whether the history panel should be visible */
  open: boolean;
  /** Called when the user clicks the close (X) button */
  onClose: () => void;
  /** Called when the user clicks the “clear all” button */
  onClear: () => void;
  /** Called when the user selects an entry to reuse its expression */
  onReuse: (value: string) => void;
}

/**
 * Simple sliding panel that shows the calculation history.
 * It is deliberately lightweight – styling is handled in `styles.css`.
 */
export default function History({
  entries,
  open,
  onClose,
  onClear,
  onReuse,
}: HistoryProps) {
  // Close on Escape key for accessibility
  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (open) window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="history-panel" role="dialog" aria-modal="true">
      <header className="history-header">
        <h2>History</h2>
        <button
          className="icon-btn"
          onClick={onClose}
          aria-label="Close history"
          title="Close"
        >
          <X size={18} />
        </button>
      </header>

      <section className="history-list">
        {entries.length === 0 ? (
          <p className="empty-msg">No calculations yet.</p>
        ) : (
          entries.map((entry) => (
            <button
              key={entry.timestamp}
              className="history-item"
              onClick={() => onReuse(entry.expression)}
            >
              <div className="expr">{entry.expression}</div>
              <div className="result">{entry.result}</div>
            </button>
          ))
        )}
      </section>

      {entries.length > 0 && (
        <footer className="history-footer">
          <button className="clear-btn" onClick={onClear}>
            Clear all
          </button>
        </footer>
      )}
    </div>
  );
}
