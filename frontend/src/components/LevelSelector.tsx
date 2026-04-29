import type { Level, Stats } from "../types";

const LEVELS: { id: Level; label: string; color: string; radius: string }[] = [
  { id: "folder",   label: "Folder",   color: "#f59e0b", radius: "2px" },
  { id: "file",     label: "File",     color: "#3b82f6", radius: "1px" },
  { id: "class",    label: "Class",    color: "#8b5cf6", radius: "50%" },
  { id: "function", label: "Function", color: "#10b981", radius: "4px" },
];

interface Props {
  level: Level;
  onChange: (level: Level) => void;
  stats: Stats | null;
}

export function LevelSelector({ level, onChange, stats }: Props) {
  return (
    <div style={s.container}>
      <div style={s.label}>Vista</div>
      <div style={s.pills}>
        {LEVELS.map((lv) => (
          <button
            key={lv.id}
            style={{ ...s.pill, ...(level === lv.id ? s.pillActive : {}) }}
            onClick={() => onChange(lv.id)}
          >
            <span
              style={{ ...s.dot, background: lv.color, borderRadius: lv.radius }}
            />
            {lv.label}
          </button>
        ))}
      </div>
      {stats && (
        <div style={s.stats}>
          {stats.total_nodes} nodi · {stats.total_edges} archi
        </div>
      )}
    </div>
  );
}

const s: Record<string, React.CSSProperties> = {
  container: { padding: "10px 12px", borderBottom: "1px solid #1e2535" },
  label: {
    fontSize: "0.62rem", textTransform: "uppercase",
    letterSpacing: ".07em", color: "#4b5563", marginBottom: 7, fontWeight: 600,
  },
  pills: { display: "flex", gap: 4, flexWrap: "wrap" },
  pill: {
    display: "flex", alignItems: "center", gap: 5,
    padding: "4px 10px", borderRadius: 99,
    fontSize: "0.72rem", fontWeight: 500, cursor: "pointer",
    background: "#1e2535", border: "1px solid #2d3a52", color: "#64748b",
    fontFamily: "inherit", outline: "none",
  },
  pillActive: { background: "#6366f1", borderColor: "#6366f1", color: "#fff" },
  dot: { width: 7, height: 7, flexShrink: 0, display: "inline-block" },
  stats: { marginTop: 7, fontSize: "0.65rem", color: "#4b5563" },
};
