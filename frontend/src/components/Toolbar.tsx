import { useState } from "react";

interface Props {
  onSearch: (q: string) => void;
  onAsk: (q: string) => void;
  onReset: () => void;
  aiLoading: boolean;
  aiAnswer: string | null;
  onClearAi: () => void;
}

export function Toolbar({ onSearch, onAsk, onReset, aiLoading, aiAnswer, onClearAi }: Props) {
  const [search, setSearch] = useState("");
  const [question, setQuestion] = useState("");
  const [showAsk, setShowAsk] = useState(false);

  return (
    <div style={s.container}>
      <div style={s.searchRow}>
        <input
          style={s.searchInput}
          type="text"
          placeholder="Cerca nodi…"
          value={search}
          onChange={(e) => { setSearch(e.target.value); onSearch(e.target.value); }}
        />
        <button style={s.iconBtn} onClick={() => setShowAsk(!showAsk)} title="Chiedi all'AI">
          ✨
        </button>
        <button style={s.iconBtn} onClick={onReset} title="Carica nuovo codebase">
          ↩
        </button>
      </div>

      {showAsk && (
        <div style={s.askPanel}>
          <div style={s.askRow}>
            <input
              style={s.searchInput}
              type="text"
              placeholder="Chiedi sul codebase… (es. 'Quali funzioni gestiscono l'auth?')"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && question.trim()) {
                  onAsk(question.trim());
                  setQuestion("");
                }
              }}
            />
            <button
              style={{ ...s.askBtn, ...(aiLoading ? s.btnDisabled : {}) }}
              disabled={aiLoading || !question.trim()}
              onClick={() => { onAsk(question.trim()); setQuestion(""); }}
            >
              Chiedi
            </button>
          </div>
          {aiLoading && <div style={s.loading}>Thinking…</div>}
          {aiAnswer && (
            <div style={s.answer}>
              <div style={s.answerText}>{aiAnswer}</div>
              <button style={s.clearBtn} onClick={onClearAi}>✕</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const s: Record<string, React.CSSProperties> = {
  container: {
    padding: "0.5rem 0.75rem",
    borderBottom: "1px solid #1e2535",
    display: "flex", flexDirection: "column", gap: "0.5rem",
  },
  searchRow: { display: "flex", gap: "0.4rem", alignItems: "center" },
  searchInput: {
    flex: 1, background: "#1e2535", border: "1px solid #2d3a52",
    borderRadius: 6, padding: "0.4rem 0.75rem",
    color: "#e2e8f0", fontSize: "0.85rem", outline: "none",
    fontFamily: "inherit",
  },
  iconBtn: {
    background: "#1e2535", border: "1px solid #2d3a52", borderRadius: 6,
    padding: "0.4rem 0.6rem", cursor: "pointer", fontSize: "0.9rem", color: "#94a3b8",
    fontFamily: "inherit", outline: "none",
  },
  askPanel: { display: "flex", flexDirection: "column", gap: "0.4rem" },
  askRow: { display: "flex", gap: "0.4rem" },
  askBtn: {
    background: "#6366f1", border: "none", borderRadius: 6,
    padding: "0.4rem 0.75rem", color: "#fff", fontWeight: 600,
    fontSize: "0.8rem", cursor: "pointer",
    fontFamily: "inherit", outline: "none",
  },
  btnDisabled: { background: "#374151", cursor: "not-allowed" },
  loading: { color: "#64748b", fontSize: "0.8rem", fontStyle: "italic" },
  answer: {
    background: "#0f1117", border: "1px solid #2d3a52", borderRadius: 6,
    padding: "0.5rem 0.75rem", display: "flex", gap: "0.5rem", alignItems: "flex-start",
  },
  answerText: {
    flex: 1, fontSize: "0.8rem", color: "#e2e8f0", lineHeight: 1.5, whiteSpace: "pre-wrap",
  },
  clearBtn: {
    background: "transparent", border: "none", cursor: "pointer",
    color: "#64748b", padding: "0.1rem", fontSize: "0.8rem", flexShrink: 0,
    fontFamily: "inherit", outline: "none",
  },
};
