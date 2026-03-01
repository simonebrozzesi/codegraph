import type { Level, Stats } from "../types";

interface Props {
  level: Level;
  onChange: (level: Level) => void;
  stats: Stats | null;
}

const LEVELS: { id: Level; icon: string; label: string; desc: string }[] = [
  { id: "folder", icon: "📁", label: "Folders", desc: "Directory hierarchy" },
  { id: "file", icon: "📄", label: "Files", desc: "Import & dependency graph" },
  { id: "class", icon: "🔷", label: "Classes", desc: "Inheritance & composition" },
  { id: "function", icon: "⚡", label: "Functions", desc: "Call graph & data flow" },
];

export function LevelSelector({ level, onChange, stats }: Props) {
  return (
    <div style={s.container}>
      <div style={s.label}>Visualization Level</div>
      <div style={s.levels}>
        {LEVELS.map((lv) => (
          <button
            key={lv.id}
            style={{ ...s.btn, ...(level === lv.id ? s.btnActive : {}) }}
            onClick={() => onChange(lv.id)}
            title={lv.desc}
          >
            <span style={s.icon}>{lv.icon}</span>
            <span style={s.text}>
              <span style={s.name}>{lv.label}</span>
              <span style={s.desc}>{lv.desc}</span>
            </span>
          </button>
        ))}
      </div>
      {stats && (
        <div style={s.stats}>
          <div style={s.statItem}><span style={s.statNum}>{stats.total_nodes}</span><span style={s.statLbl}>nodes</span></div>
          <div style={s.statDiv} />
          <div style={s.statItem}><span style={s.statNum}>{stats.total_edges}</span><span style={s.statLbl}>edges</span></div>
          {Object.entries(stats.by_type).map(([type, count]) => (
            <div key={type} style={s.statItem}>
              <span style={s.statNum}>{count as number}</span>
              <span style={s.statLbl}>{type}s</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const s: Record<string, React.CSSProperties> = {
  container: { padding: "1rem", borderBottom: "1px solid #1e2535" },
  label: { fontSize: "0.7rem", color: "#64748b", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: "0.5rem" },
  levels: { display: "flex", flexDirection: "column", gap: "0.25rem" },
  btn: {
    display: "flex", alignItems: "center", gap: "0.75rem",
    background: "transparent", border: "1px solid transparent",
    borderRadius: 8, padding: "0.5rem 0.75rem",
    cursor: "pointer", textAlign: "left", transition: "all 0.15s", color: "#94a3b8",
  },
  btnActive: { background: "#1e2535", border: "1px solid #2d3a52", color: "#e2e8f0" },
  icon: { fontSize: "1.1rem", flexShrink: 0 },
  text: { display: "flex", flexDirection: "column", gap: 1 },
  name: { fontSize: "0.875rem", fontWeight: 600 },
  desc: { fontSize: "0.7rem", color: "#64748b" },
  stats: {
    display: "flex", flexWrap: "wrap", gap: "0.5rem",
    marginTop: "0.75rem", padding: "0.5rem 0.5rem",
    background: "#0f1117", borderRadius: 8,
  },
  statItem: { display: "flex", flexDirection: "column", alignItems: "center", gap: 1, flex: 1, minWidth: 40 },
  statNum: { fontSize: "1rem", fontWeight: 700, color: "#6366f1" },
  statLbl: { fontSize: "0.65rem", color: "#64748b" },
  statDiv: { width: 1, background: "#1e2535", alignSelf: "stretch" },
};
