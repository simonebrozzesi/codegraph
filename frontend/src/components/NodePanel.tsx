import { useState } from "react";
import type { GraphNodeData } from "../types";

interface Props {
  node: GraphNodeData;
  onDescribe: (nodeId: string) => void;
  onNodeSelect: (nodeId: string) => void;
  aiLoading: boolean;
  aiAnswer: string | null;
}

const TYPE_COLORS: Record<string, string> = {
  folder: "#f59e0b",
  file: "#3b82f6",
  class: "#8b5cf6",
  function: "#10b981",
  method: "#06b6d4",
  module: "#6b7280",
};

export function NodePanel({ node, onDescribe, onNodeSelect, aiLoading, aiAnswer }: Props) {
  const [showAllParams, setShowAllParams] = useState(false);
  const color = TYPE_COLORS[node.type] ?? "#6b7280";
  const params = node.parameters ?? [];
  const visibleParams = showAllParams ? params : params.slice(0, 3);

  return (
    <div style={s.container}>
      {/* Header */}
      <div style={s.header}>
        <span style={{ ...s.badge, background: color + "22", color }}>{node.type}</span>
        <h2 style={s.name}>{node.name}</h2>
        {node.path && <div style={s.path}>{node.path.split("/").slice(-3).join("/")}</div>}
        {node.lineStart && (
          <div style={s.lines}>lines {node.lineStart}–{node.lineEnd ?? node.lineStart}</div>
        )}
      </div>

      {/* Docstring */}
      {node.docstring && (
        <section style={s.section}>
          <div style={s.sectionTitle}>Docstring</div>
          <div style={s.docstring}>{node.docstring}</div>
        </section>
      )}

      {/* Parameters */}
      {params.length > 0 && (
        <section style={s.section}>
          <div style={s.sectionTitle}>Parameters</div>
          <div style={s.paramList}>
            {visibleParams.map((p, i) => (
              <div key={i} style={s.param}>
                <span style={s.paramName}>{p.name}</span>
                {p.type && <span style={s.paramType}>{p.type}</span>}
                {p.default != null && <span style={s.paramDefault}>= {p.default}</span>}
              </div>
            ))}
          </div>
          {params.length > 3 && (
            <button style={s.toggleBtn} onClick={() => setShowAllParams((v) => !v)}>
              {showAllParams ? "Nascondi" : `Mostra tutti (${params.length})`}
            </button>
          )}
        </section>
      )}

      {/* Return type */}
      {node.returnType && (
        <section style={s.section}>
          <div style={s.sectionTitle}>Returns</div>
          <code style={s.code}>{node.returnType}</code>
        </section>
      )}

      {/* Base classes */}
      {node.baseClasses && node.baseClasses.length > 0 && (
        <section style={s.section}>
          <div style={s.sectionTitle}>Inherits from</div>
          <div style={s.tagList}>
            {node.baseClasses.map((b) => (
              <span key={b} style={s.tag}>{b}</span>
            ))}
          </div>
        </section>
      )}

      {/* Callers — clickable chips */}
      {node.callers && node.callers.length > 0 && (
        <section style={s.section}>
          <div style={s.sectionTitle}>↙ Chiamato da</div>
          <div style={s.chipList}>
            {node.callers.map((c) => (
              <button
                key={c.id}
                style={s.chipCaller}
                onClick={() => onNodeSelect(c.id)}
                title={`Vai a ${c.name}`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Callees — clickable chips */}
      {node.callees && node.callees.length > 0 && (
        <section style={s.section}>
          <div style={s.sectionTitle}>↗ Chiama</div>
          <div style={s.chipList}>
            {node.callees.map((c) => (
              <button
                key={c.id}
                style={s.chipCallee}
                onClick={() => onNodeSelect(c.id)}
                title={`Vai a ${c.name}`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Imports */}
      {node.imports && node.imports.length > 0 && (
        <section style={s.section}>
          <div style={s.sectionTitle}>Imports</div>
          <div style={s.tagList}>
            {node.imports.slice(0, 10).map((imp) => (
              <span key={imp} style={s.tag}>{imp}</span>
            ))}
            {node.imports.length > 10 && (
              <span style={s.tag}>+{node.imports.length - 10} more</span>
            )}
          </div>
        </section>
      )}

      {/* AI Description */}
      <section style={s.section}>
        <div style={s.sectionTitle}>AI Analysis</div>
        {node.aiDescription && !aiAnswer && (
          <div style={s.aiBox}>{node.aiDescription}</div>
        )}
        {aiAnswer && <div style={s.aiBox}>{aiAnswer}</div>}
        {aiLoading && <div style={s.aiLoading}>Asking Claude…</div>}
        {!aiLoading && (
          <button style={s.aiBtn} onClick={() => onDescribe(node.id)}>
            ✨ {node.aiDescription ? "Re-analyze with AI" : "Analyze with AI"}
          </button>
        )}
      </section>
    </div>
  );
}

const s: Record<string, React.CSSProperties> = {
  container: { padding: "1rem", overflowY: "auto", height: "100%" },
  header: { marginBottom: "1rem", paddingBottom: "1rem", borderBottom: "1px solid #1e2535" },
  badge: {
    display: "inline-block", padding: "0.2rem 0.6rem",
    borderRadius: 999, fontSize: "0.7rem", fontWeight: 700,
    textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: "0.5rem",
  },
  name: { fontSize: "1.2rem", fontWeight: 700, color: "#e2e8f0", wordBreak: "break-all" },
  path: { fontSize: "0.75rem", color: "#64748b", marginTop: "0.25rem", wordBreak: "break-all" },
  lines: { fontSize: "0.7rem", color: "#4b5563", marginTop: "0.15rem" },
  section: { marginBottom: "1rem" },
  sectionTitle: {
    fontSize: "0.68rem", color: "#64748b", textTransform: "uppercase",
    letterSpacing: "0.1em", marginBottom: "0.4rem", fontWeight: 600,
  },
  docstring: {
    fontSize: "0.82rem", color: "#94a3b8", fontStyle: "italic",
    background: "#0f1117", borderRadius: 6, padding: "0.5rem 0.75rem",
    lineHeight: 1.5, whiteSpace: "pre-wrap",
  },
  paramList: { display: "flex", flexDirection: "column", gap: "0.25rem" },
  param: { display: "flex", alignItems: "baseline", gap: "0.4rem", flexWrap: "wrap" },
  paramName: { color: "#e2e8f0", fontWeight: 600, fontSize: "0.85rem", fontFamily: "monospace" },
  paramType: { color: "#6366f1", fontSize: "0.78rem", fontFamily: "monospace" },
  paramDefault: { color: "#64748b", fontSize: "0.78rem", fontFamily: "monospace" },
  code: {
    fontFamily: "monospace", background: "#0f1117",
    padding: "0.25rem 0.5rem", borderRadius: 4,
    color: "#10b981", fontSize: "0.85rem",
  },
  tagList: { display: "flex", flexWrap: "wrap", gap: "0.3rem" },
  tag: {
    background: "#1e2535", border: "1px solid #2d3a52",
    borderRadius: 4, padding: "0.15rem 0.5rem",
    fontSize: "0.75rem", color: "#94a3b8", fontFamily: "monospace",
  },
  tagCaller: { borderColor: "#f59e0b44", color: "#f59e0b" },
  tagCallee: { borderColor: "#10b98144", color: "#10b981" },
  aiBox: {
    fontSize: "0.82rem", color: "#e2e8f0", background: "#0f1117",
    border: "1px solid #2d3a52", borderRadius: 8,
    padding: "0.75rem", lineHeight: 1.6, whiteSpace: "pre-wrap",
    marginBottom: "0.5rem",
  },
  aiLoading: { color: "#64748b", fontSize: "0.82rem", fontStyle: "italic" },
  aiBtn: {
    background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
    border: "none", borderRadius: 6,
    padding: "0.5rem 1rem", color: "#fff",
    fontWeight: 600, fontSize: "0.8rem",
    cursor: "pointer", marginTop: "0.25rem",
  },
  chipList: { display: "flex", flexWrap: "wrap", gap: "0.3rem" },
  chipCaller: {
    background: "#10b98118", border: "1px solid #10b98130",
    borderRadius: 99, padding: "2px 8px",
    fontSize: "0.68rem", color: "#10b981", cursor: "pointer", fontWeight: 500,
    fontFamily: "inherit", outline: "none",
  },
  chipCallee: {
    background: "#6366f118", border: "1px solid #6366f130",
    borderRadius: 99, padding: "2px 8px",
    fontSize: "0.68rem", color: "#6366f1", cursor: "pointer", fontWeight: 500,
    fontFamily: "inherit", outline: "none",
  },
  toggleBtn: {
    background: "transparent", border: "none", cursor: "pointer",
    color: "#4b5563", fontSize: "0.68rem", marginTop: 4, padding: 0,
    textDecoration: "underline", fontFamily: "inherit",
  },
};
