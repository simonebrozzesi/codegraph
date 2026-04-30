# CodeGraph UX Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign the CodeGraph frontend to make the graph immediately understandable — adding a legend, clickable caller/callee chips, navigation controls, minimap, and better edge visibility.

**Architecture:** Six focused component rewrites/additions, all in `frontend/src/`. The shared `cytoscape.Core` instance flows from `App.tsx` down to `GraphViewer` (which owns it) and `Minimap` (which reads it). No backend changes.

**Tech Stack:** React 18, TypeScript, Cytoscape.js 3.x, Vite

---

## File Map

| File | Status | Responsibility |
|---|---|---|
| `frontend/src/components/LevelSelector.tsx` | Rewrite | Level pills with color dots + stats |
| `frontend/src/components/NodePanel.tsx` | Modify | Clickable caller/callee chips, collapsible params |
| `frontend/src/components/Toolbar.tsx` | Modify | Remove showContains button |
| `frontend/src/components/GraphViewer.tsx` | Modify | Arrow fix, edge opacity, selected-node ring, pan-on-select, cyRef prop, edge hover |
| `frontend/src/components/Minimap.tsx` | Create | SVG minimap with viewport rect and click-to-pan |
| `frontend/src/App.tsx` | Modify | Wire cyRef, nav overlay, sidebar legend, showContains checkbox |

**Verification command (after every task):**
```bash
cd frontend && npx tsc --noEmit
```

---

## Task 1: LevelSelector — Pill Redesign

**Files:**
- Rewrite: `frontend/src/components/LevelSelector.tsx`

- [ ] **Step 1: Replace LevelSelector.tsx with pill-based implementation**

```tsx
// frontend/src/components/LevelSelector.tsx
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
  },
  pillActive: { background: "#6366f1", borderColor: "#6366f1", color: "#fff" },
  dot: { width: 7, height: 7, flexShrink: 0, display: "inline-block" },
  stats: { marginTop: 7, fontSize: "0.65rem", color: "#4b5563" },
};
```

- [ ] **Step 2: Verify types**

```bash
cd frontend && npx tsc --noEmit
```
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/LevelSelector.tsx
git commit -m "feat(ui): rewrite LevelSelector as color-dot pills with inline stats"
```

---

## Task 2: NodePanel — Clickable Chips + Collapsible Params

**Files:**
- Modify: `frontend/src/components/NodePanel.tsx`

- [ ] **Step 1: Update Props interface — add onNodeSelect**

Replace the top of the file (lines 1–17):

```tsx
// frontend/src/components/NodePanel.tsx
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
```

- [ ] **Step 2: Replace the component body — chips + collapsible params**

Replace `export function NodePanel(...)` through the closing `}` before the `const s` block:

```tsx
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
```

- [ ] **Step 3: Add new styles to the `const s` block**

Append these entries to the existing `const s` object (before the closing `}`):

```tsx
  chipList: { display: "flex", flexWrap: "wrap", gap: "0.3rem" },
  chipCaller: {
    background: "#10b98118", border: "1px solid #10b98130",
    borderRadius: 99, padding: "2px 8px",
    fontSize: "0.68rem", color: "#10b981", cursor: "pointer", fontWeight: 500,
  },
  chipCallee: {
    background: "#6366f118", border: "1px solid #6366f130",
    borderRadius: 99, padding: "2px 8px",
    fontSize: "0.68rem", color: "#6366f1", cursor: "pointer", fontWeight: 500,
  },
  toggleBtn: {
    background: "transparent", border: "none", cursor: "pointer",
    color: "#4b5563", fontSize: "0.68rem", marginTop: 4, padding: 0,
    textDecoration: "underline",
  },
```

- [ ] **Step 4: Verify types**

```bash
cd frontend && npx tsc --noEmit
```
Expected: error on `App.tsx` — `onNodeSelect` prop missing. That's expected; fixed in Task 6.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/NodePanel.tsx
git commit -m "feat(ui): add clickable caller/callee chips and collapsible params to NodePanel"
```

---

## Task 3: Toolbar — Remove showContains

**Files:**
- Modify: `frontend/src/components/Toolbar.tsx`

- [ ] **Step 1: Remove showContains from Props and JSX**

Replace the entire file:

```tsx
// frontend/src/components/Toolbar.tsx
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
  },
  iconBtn: {
    background: "#1e2535", border: "1px solid #2d3a52", borderRadius: 6,
    padding: "0.4rem 0.6rem", cursor: "pointer", fontSize: "0.9rem", color: "#94a3b8",
  },
  askPanel: { display: "flex", flexDirection: "column", gap: "0.4rem" },
  askRow: { display: "flex", gap: "0.4rem" },
  askBtn: {
    background: "#6366f1", border: "none", borderRadius: 6,
    padding: "0.4rem 0.75rem", color: "#fff", fontWeight: 600,
    fontSize: "0.8rem", cursor: "pointer",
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
  },
};
```

- [ ] **Step 2: Verify types**

```bash
cd frontend && npx tsc --noEmit
```
Expected: error on `App.tsx` for old Toolbar props. Fixed in Task 6.

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/Toolbar.tsx
git commit -m "feat(ui): simplify Toolbar — remove showContains toggle (moved to sidebar)"
```

---

## Task 4: GraphViewer — Edge & Navigation Improvements

**Files:**
- Modify: `frontend/src/components/GraphViewer.tsx`

- [ ] **Step 1: Update Props interface**

Replace the `interface Props` block (lines 31–37):

```tsx
interface Props {
  graphData: CytoscapeGraph;
  level: Level;
  searchQuery: string;
  showContains: boolean;
  onNodeClick: (nodeId: string) => void;
  externalCyRef?: React.RefObject<cytoscape.Core | null>;
  selectedNodeId?: string | null;
}
```

Update the function signature:

```tsx
export function GraphViewer({
  graphData,
  level,
  searchQuery,
  showContains,
  onNodeClick,
  externalCyRef,
  selectedNodeId,
}: Props) {
```

- [ ] **Step 2: Update buildStylesheet — remove arrow threshold, increase opacity and stroke**

Replace the entire `buildStylesheet` useCallback:

```tsx
const buildStylesheet = useCallback((): cytoscape.Stylesheet[] => [
  {
    selector: "node",
    style: {
      "background-color": (ele: cytoscape.NodeSingular) =>
        NODE_COLORS[ele.data("type")] ?? "#6b7280",
      label: "data(name)",
      color: "#e2e8f0",
      "font-size": level === "function" ? 8 : level === "class" ? 10 : 12,
      "text-valign": "bottom",
      "text-margin-y": 4,
      "text-outline-color": "#0f1117",
      "text-outline-width": 2,
      width: (ele: cytoscape.NodeSingular) => {
        const t = ele.data("type");
        return t === "folder" ? 48 : t === "file" ? 38 : t === "class" ? 34 : 28;
      },
      height: (ele: cytoscape.NodeSingular) => {
        const t = ele.data("type");
        return t === "folder" ? 48 : t === "file" ? 38 : t === "class" ? 34 : 28;
      },
      shape: (ele: cytoscape.NodeSingular) => {
        const t = ele.data("type");
        return t === "folder" ? "hexagon"
          : t === "file" ? "rectangle"
          : t === "class" ? "ellipse"
          : "round-rectangle";
      },
      "border-width": 2,
      "border-color": (ele: cytoscape.NodeSingular) =>
        NODE_COLORS[ele.data("type")] ?? "#6b7280",
      "border-opacity": 0.6,
      "background-opacity": 0.85,
      "overlay-padding": 4,
      "z-index": 10,
    } as cytoscape.NodeStyle,
  },
  {
    selector: "node[type='module']",
    style: {
      "background-opacity": 0.3,
      "border-style": "dashed" as cytoscape.Css.BorderStyle,
    },
  },
  {
    selector: "node:selected",
    style: {
      "border-width": 3,
      "border-color": "#ffffff",
      "background-opacity": 1,
    },
  },
  {
    selector: "node.node-selected",
    style: {
      "border-width": 3,
      "border-color": "#6366f1",
      "border-style": "dashed" as cytoscape.Css.BorderStyle,
      "background-opacity": 1,
    },
  },
  {
    selector: "node:parent",
    style: {
      "background-color": (ele: cytoscape.NodeSingular) =>
        NODE_COLORS[ele.data("type")] ?? "#1e2535",
      "background-opacity": 0.08,
      "border-width": 1.5,
      "border-style": "dashed" as cytoscape.Css.BorderStyle,
      "border-color": (ele: cytoscape.NodeSingular) =>
        NODE_COLORS[ele.data("type")] ?? "#334155",
      "border-opacity": 0.4,
      "text-valign": "top",
      "text-halign": "center",
      "font-size": 10,
      "padding": "20px",
      "z-index": 1,
    } as cytoscape.NodeStyle,
  },
  {
    selector: "node.highlighted",
    style: { "border-color": "#fbbf24", "border-width": 3 },
  },
  {
    selector: "node.dimmed",
    style: { opacity: 0.15 },
  },
  {
    selector: "edge",
    style: {
      width: 2,
      "line-color": (ele: cytoscape.EdgeSingular) =>
        EDGE_COLORS[ele.data("type")] ?? "#334155",
      "target-arrow-color": (ele: cytoscape.EdgeSingular) =>
        EDGE_COLORS[ele.data("type")] ?? "#334155",
      "target-arrow-shape": "triangle" as cytoscape.Css.ArrowShape,
      "curve-style": "bezier" as cytoscape.Css.LineStyle,
      opacity: 0.85,
      "font-size": 9,
      color: "#64748b",
    } as cytoscape.EdgeStyle,
  },
  {
    selector: "edge[type='contains']",
    style: {
      "line-style": "dashed" as cytoscape.Css.LineStyle,
      opacity: 0.3,
      width: 1,
    },
  },
  {
    selector: "edge.dimmed",
    style: { opacity: 0.1 },
  },
  {
    selector: "edge:selected",
    style: { opacity: 1, width: 2.5, label: "data(label)" },
  },
], [level]);
```

- [ ] **Step 3: Update getLayout — remove nodeCount dependency on stylesheet**

Replace the `getLayout` useCallback call sites. `buildStylesheet` no longer takes a `nodeCount` argument. Update the two places it was called:

In the init useEffect (line ~186):
```tsx
style: buildStylesheet(),
```

In the graph data useEffect:
```tsx
cy.style(buildStylesheet());
```

- [ ] **Step 4: Expose cyRef to parent in init useEffect**

In the init `useEffect`, after `cyRef.current = cy;` (before `return`), add:

```tsx
if (externalCyRef) externalCyRef.current = cy;
```

In the cleanup `return`:
```tsx
return () => {
  cy.destroy();
  cyRef.current = null;
  if (externalCyRef) externalCyRef.current = null;
};
```

- [ ] **Step 5: Add edge hover + edge mouseout to the init useEffect event handlers**

After the existing `cy.on("mouseout", "node", ...)` handler, add:

```tsx
// Edge hover — highlight edge and its two endpoints, dim everything else
cy.on("mouseover", "edge", (e) => {
  const edge = e.target as cytoscape.EdgeSingular;
  const connected = edge.union(edge.connectedNodes());
  cy.elements().not(connected).addClass("dimmed");
  connected.removeClass("dimmed");
});

cy.on("mouseout", "edge", () => {
  cy.elements().removeClass("dimmed");
});
```

- [ ] **Step 6: Add selectedNodeId useEffect — pan to node on selection**

After the existing `showContains` useEffect, add:

```tsx
useEffect(() => {
  const cy = cyRef.current;
  if (!cy) return;
  cy.nodes().removeClass("node-selected");
  if (!selectedNodeId) return;
  const node = cy.$id(selectedNodeId);
  if (node.length === 0) return;
  node.addClass("node-selected");
  cy.animate({ center: { eles: node }, duration: 300 } as cytoscape.AnimateOptions);
}, [selectedNodeId]);
```

- [ ] **Step 7: Verify types**

```bash
cd frontend && npx tsc --noEmit
```
Expected: errors only in `App.tsx` (new props not wired yet). No errors in `GraphViewer.tsx` itself.

- [ ] **Step 8: Commit**

```bash
git add frontend/src/components/GraphViewer.tsx
git commit -m "feat(ui): always show edge arrows, dashed selected-node ring, edge hover, cyRef prop"
```

---

## Task 5: Minimap — New Component

**Files:**
- Create: `frontend/src/components/Minimap.tsx`

- [ ] **Step 1: Create Minimap.tsx**

```tsx
// frontend/src/components/Minimap.tsx
import { useEffect, useRef } from "react";
import cytoscape from "cytoscape";

const NODE_COLORS: Record<string, string> = {
  folder: "#f59e0b",
  file: "#3b82f6",
  class: "#8b5cf6",
  function: "#10b981",
  method: "#06b6d4",
  module: "#6b7280",
};

const MAP_W = 76;
const MAP_H = 44;

interface Props {
  cyRef: React.RefObject<cytoscape.Core | null>;
}

export function Minimap({ cyRef }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    let rafId: number | null = null;
    const ns = "http://www.w3.org/2000/svg";

    const render = () => {
      const cy = cyRef.current;
      if (!cy || !svg) return;

      const ext = cy.extent();
      if (ext.w === 0 || ext.h === 0) return;

      // Clear previous render
      while (svg.firstChild) svg.removeChild(svg.firstChild);

      // Draw one dot per node
      cy.nodes().forEach((n) => {
        const pos = n.position();
        const cx = ((pos.x - ext.x1) / ext.w) * MAP_W;
        const cy_coord = ((pos.y - ext.y1) / ext.h) * MAP_H;
        const circle = document.createElementNS(ns, "circle");
        circle.setAttribute("cx", String(Math.round(cx)));
        circle.setAttribute("cy", String(Math.round(cy_coord)));
        circle.setAttribute("r", "2");
        circle.setAttribute("fill", NODE_COLORS[n.data("type")] ?? "#6b7280");
        circle.setAttribute("opacity", "0.8");
        svg.appendChild(circle);
      });

      // Draw viewport rectangle
      const pan = cy.pan();
      const zoom = cy.zoom();
      const container = cy.container();
      const cw = container ? container.clientWidth : 800;
      const ch = container ? container.clientHeight : 600;

      const vx = ((-pan.x / zoom - ext.x1) / ext.w) * MAP_W;
      const vy = ((-pan.y / zoom - ext.y1) / ext.h) * MAP_H;
      const vw = Math.min(MAP_W, (cw / zoom / ext.w) * MAP_W);
      const vh = Math.min(MAP_H, (ch / zoom / ext.h) * MAP_H);

      const rect = document.createElementNS(ns, "rect");
      rect.setAttribute("x", String(Math.max(0, Math.round(vx))));
      rect.setAttribute("y", String(Math.max(0, Math.round(vy))));
      rect.setAttribute("width", String(Math.round(vw)));
      rect.setAttribute("height", String(Math.round(vh)));
      rect.setAttribute("fill", "rgba(99,102,241,0.08)");
      rect.setAttribute("stroke", "rgba(99,102,241,0.6)");
      rect.setAttribute("stroke-width", "1");
      rect.setAttribute("rx", "2");
      svg.appendChild(rect);
    };

    const throttledRender = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        render();
        rafId = null;
      });
    };

    // Attach once cy is available (GraphViewer initializes it asynchronously)
    const interval = setInterval(() => {
      const cy = cyRef.current;
      if (!cy) return;
      clearInterval(interval);
      cy.on("render", throttledRender);
      throttledRender();
    }, 100);

    return () => {
      clearInterval(interval);
      if (rafId !== null) cancelAnimationFrame(rafId);
      const cy = cyRef.current;
      if (cy) cy.off("render", throttledRender);
    };
  }, [cyRef]);

  const handleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const cy = cyRef.current;
    if (!cy) return;
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const rect = svgEl.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    const ext = cy.extent();
    const gx = (clickX / MAP_W) * ext.w + ext.x1;
    const gy = (clickY / MAP_H) * ext.h + ext.y1;
    const zoom = cy.zoom();
    const container = cy.container();
    const cw = container ? container.clientWidth : 800;
    const ch = container ? container.clientHeight : 600;

    cy.animate({
      pan: { x: -gx * zoom + cw / 2, y: -gy * zoom + ch / 2 },
      duration: 200,
    } as cytoscape.AnimateOptions);
  };

  return (
    <div style={s.wrapper}>
      <div style={s.label}>mappa</div>
      <svg
        ref={svgRef}
        width={MAP_W}
        height={MAP_H}
        viewBox={`0 0 ${MAP_W} ${MAP_H}`}
        style={s.svg}
        onClick={handleClick}
      />
    </div>
  );
}

const s: Record<string, React.CSSProperties> = {
  wrapper: {
    position: "absolute", bottom: 10, right: 10,
    background: "rgba(20,24,38,0.9)", border: "1px solid #2d3a52",
    borderRadius: 5, overflow: "hidden", backdropFilter: "blur(4px)",
    zIndex: 50,
  },
  label: { fontSize: "0.5rem", color: "#4b5563", padding: "2px 5px" },
  svg: { display: "block", cursor: "crosshair" },
};
```

- [ ] **Step 2: Verify types**

```bash
cd frontend && npx tsc --noEmit
```
Expected: no errors in `Minimap.tsx`. Errors only in `App.tsx` (not yet updated).

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/Minimap.tsx
git commit -m "feat(ui): add SVG minimap with viewport rect and click-to-pan"
```

---

## Task 6: App.tsx — Wire Everything

**Files:**
- Modify: `frontend/src/App.tsx`

- [ ] **Step 1: Replace App.tsx with the fully wired version**

```tsx
// frontend/src/App.tsx
import { useRef, useState } from "react";
import cytoscape from "cytoscape";
import { useGraph } from "./hooks/useGraph";
import { UploadPanel } from "./components/UploadPanel";
import { GraphViewer } from "./components/GraphViewer";
import { LevelSelector } from "./components/LevelSelector";
import { NodePanel } from "./components/NodePanel";
import { Toolbar } from "./components/Toolbar";
import { Minimap } from "./components/Minimap";
import type { Level } from "./types";

const EDGE_LEGEND = [
  { color: "#3b82f6", label: "imports" },
  { color: "#10b981", label: "calls" },
  { color: "#8b5cf6", label: "inherits" },
  { color: "#f59e0b", label: "instantiates" },
  { color: "#334155", label: "contains", dashed: true },
] as const;

export default function App() {
  const {
    loading,
    error,
    stats,
    graphData,
    level,
    selectedNode,
    aiLoading,
    aiAnswer,
    changeLevel,
    uploadZip,
    analyzeGit,
    analyzeLocal,
    selectNode,
    describeNode,
    askQuestion,
    setAiAnswer,
  } = useGraph();

  const [searchQuery, setSearchQuery] = useState("");
  const [showContains, setShowContains] = useState(false);
  const cyRef = useRef<cytoscape.Core | null>(null);

  if (!graphData && !loading) {
    return (
      <div style={s.root}>
        {error && <div style={s.errorBanner}>{error}</div>}
        <UploadPanel
          onUploadZip={uploadZip}
          onAnalyzeGit={analyzeGit}
          onAnalyzeLocal={analyzeLocal}
          loading={loading}
        />
      </div>
    );
  }

  if (loading && !graphData) {
    return (
      <div style={s.root}>
        <div style={s.loadingScreen}>
          <div style={s.spinner} />
          <div style={s.loadingText}>Analyzing codebase…</div>
          <div style={s.loadingSubtext}>Parsing files, building graph nodes and edges</div>
        </div>
      </div>
    );
  }

  return (
    <div style={s.root}>
      {/* Left sidebar */}
      <div style={s.sidebar}>
        {/* Logo */}
        <div style={s.sidebarHeader}>
          <span style={s.logoIcon}>⬡</span>
          <span style={s.logoText}>CodeGraph</span>
        </div>

        {/* Level selector — pills */}
        <LevelSelector
          level={level}
          onChange={(l: Level) => changeLevel(l)}
          stats={stats}
        />

        {/* Node panel — always visible */}
        <div style={s.nodePanelWrapper}>
          {selectedNode ? (
            <NodePanel
              node={selectedNode}
              onDescribe={describeNode}
              onNodeSelect={selectNode}
              aiLoading={aiLoading}
              aiAnswer={aiAnswer}
            />
          ) : (
            <div style={s.placeholder}>
              <div style={s.placeholderIcon}>👆</div>
              <div style={s.placeholderText}>Clicca un nodo per vederne i dettagli</div>
            </div>
          )}
        </div>

        {/* Edge legend + showContains toggle */}
        <div style={s.legend}>
          <div style={s.legendTitle}>Legenda archi</div>
          {EDGE_LEGEND.map(({ color, label, dashed }) => (
            <div key={label} style={s.legendRow}>
              <div
                style={{
                  ...s.legendLine,
                  background: color,
                  borderTop: dashed ? `2px dashed ${color}` : undefined,
                  height: dashed ? 0 : 2,
                }}
              />
              <span style={s.legendLabel}>{label}</span>
            </div>
          ))}
          <label style={s.containsToggle}>
            <input
              type="checkbox"
              checked={showContains}
              onChange={(e) => setShowContains(e.target.checked)}
              style={{ marginRight: 5, cursor: "pointer" }}
            />
            Mostra archi strutturali
          </label>
        </div>
      </div>

      {/* Main area */}
      <div style={s.main}>
        <Toolbar
          onSearch={setSearchQuery}
          onAsk={askQuestion}
          onReset={() => window.location.reload()}
          aiLoading={aiLoading}
          aiAnswer={aiAnswer}
          onClearAi={() => setAiAnswer(null)}
        />

        {graphData && (
          <div style={s.canvasWrapper}>
            {loading && <div style={s.loadingOverlay}>Refreshing…</div>}

            <GraphViewer
              graphData={graphData}
              level={level}
              searchQuery={searchQuery}
              showContains={showContains}
              onNodeClick={selectNode}
              externalCyRef={cyRef}
              selectedNodeId={selectedNode?.id ?? null}
            />

            {/* Navigation overlay */}
            <div style={s.navOverlay}>
              <button
                style={s.navBtn}
                title="Adatta alla schermata"
                onClick={() => cyRef.current?.fit(undefined, 40)}
              >
                ⊕
              </button>
              <button
                style={s.navBtn}
                title="Zoom in"
                onClick={() => {
                  const cy = cyRef.current;
                  if (!cy) return;
                  cy.zoom({
                    level: cy.zoom() * 1.2,
                    renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
                  });
                }}
              >
                +
              </button>
              <button
                style={s.navBtn}
                title="Zoom out"
                onClick={() => {
                  const cy = cyRef.current;
                  if (!cy) return;
                  cy.zoom({
                    level: cy.zoom() / 1.2,
                    renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
                  });
                }}
              >
                −
              </button>
            </div>

            <Minimap cyRef={cyRef} />
          </div>
        )}

        {error && <div style={s.errorBanner}>{error}</div>}
      </div>
    </div>
  );
}

const s: Record<string, React.CSSProperties> = {
  root: {
    display: "flex", height: "100vh", width: "100vw",
    background: "#0f1117", color: "#e2e8f0", overflow: "hidden",
  },
  sidebar: {
    width: 280, minWidth: 280, maxWidth: 280,
    display: "flex", flexDirection: "column",
    background: "#141826", borderRight: "1px solid #1e2535",
    overflowY: "auto",
  },
  sidebarHeader: {
    display: "flex", alignItems: "center", gap: "0.5rem",
    padding: "0.75rem 1rem", borderBottom: "1px solid #1e2535",
    flexShrink: 0,
  },
  logoIcon: { fontSize: "1.25rem" },
  logoText: { fontWeight: 700, fontSize: "1rem", letterSpacing: "-0.02em", color: "#e2e8f0" },
  nodePanelWrapper: { flex: 1, overflowY: "auto", minHeight: 0 },
  placeholder: {
    display: "flex", flexDirection: "column",
    alignItems: "center", justifyContent: "center",
    gap: "0.5rem", padding: "2rem", color: "#4b5563",
    height: "100%",
  },
  placeholderIcon: { fontSize: "2rem" },
  placeholderText: { fontSize: "0.82rem", textAlign: "center", lineHeight: 1.5 },
  legend: {
    padding: "10px 12px",
    borderTop: "1px solid #1e2535",
    flexShrink: 0,
  },
  legendTitle: {
    fontSize: "0.62rem", textTransform: "uppercase",
    letterSpacing: ".07em", color: "#4b5563", marginBottom: 6, fontWeight: 600,
  },
  legendRow: { display: "flex", alignItems: "center", gap: 6, marginBottom: 4 },
  legendLine: { width: 18, flexShrink: 0 },
  legendLabel: { fontSize: "0.65rem", color: "#64748b" },
  containsToggle: {
    display: "flex", alignItems: "center", marginTop: 8,
    fontSize: "0.65rem", color: "#4b5563", cursor: "pointer",
  },
  main: { flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" },
  canvasWrapper: { flex: 1, position: "relative", overflow: "hidden" },
  loadingOverlay: {
    position: "absolute", top: 8, left: "50%", transform: "translateX(-50%)",
    background: "#0f1117cc", borderRadius: 99, padding: "0.25rem 0.75rem",
    fontSize: "0.75rem", color: "#94a3b8", zIndex: 100,
    backdropFilter: "blur(4px)",
  },
  errorBanner: {
    background: "#ef444422", border: "1px solid #ef444444",
    color: "#fca5a5", padding: "0.5rem 1rem",
    fontSize: "0.82rem", textAlign: "center",
  },
  loadingScreen: {
    flex: 1, display: "flex", flexDirection: "column",
    alignItems: "center", justifyContent: "center", gap: "1rem",
  },
  spinner: {
    width: 40, height: 40, borderRadius: "50%",
    border: "3px solid #1e2535", borderTopColor: "#6366f1",
    animation: "spin 0.8s linear infinite",
  },
  loadingText: { fontSize: "1rem", fontWeight: 600, color: "#e2e8f0" },
  loadingSubtext: { fontSize: "0.82rem", color: "#64748b" },
  navOverlay: {
    position: "absolute", bottom: 70, right: 10,
    display: "flex", flexDirection: "column", gap: 4, zIndex: 50,
  },
  navBtn: {
    width: 30, height: 30, borderRadius: 6,
    background: "rgba(20,24,38,0.9)", border: "1px solid #2d3a52",
    color: "#94a3b8", fontSize: "0.9rem", cursor: "pointer",
    display: "flex", alignItems: "center", justifyContent: "center",
    backdropFilter: "blur(4px)",
  },
};
```

- [ ] **Step 2: Verify types — all errors should be gone**

```bash
cd frontend && npx tsc --noEmit
```
Expected: no errors.

- [ ] **Step 3: Start dev server and visually verify**

```bash
# Terminal 1 — backend
cd backend && python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000

# Terminal 2 — frontend
cd frontend && npm run dev
```

Open http://localhost:5173. Load a codebase (zip or local path). Verify:
- [ ] Level pills show with correct color dots
- [ ] Stats show below pills (e.g. "24 nodi · 61 archi")
- [ ] Node panel shows placeholder "Clicca un nodo" before selection
- [ ] Clicking a node populates the panel with caller/callee chips
- [ ] Clicking a caller/callee chip selects that node and pans the graph to it
- [ ] Selected node has dashed indigo border ring
- [ ] Edge legend visible at sidebar bottom
- [ ] "Mostra archi strutturali" checkbox works
- [ ] Arrows always visible (even with 50+ nodes)
- [ ] Hovering over an edge dims all other elements
- [ ] Fit / + / − buttons in bottom-right overlay work
- [ ] Minimap renders dots and viewport rect; click pans graph

- [ ] **Step 4: Commit**

```bash
git add frontend/src/App.tsx
git commit -m "feat(ui): wire cyRef, minimap, nav overlay, sidebar legend, and chip navigation"
```

---

## Self-Review Checklist

- [x] Legend always visible → sidebar edge legend section (Task 6)
- [x] Clickable callers/callees → chips with `onNodeSelect` (Task 2)
- [x] Fit to screen button → nav overlay (Task 6)
- [x] Minimap → new component wired via `cyRef` (Tasks 5, 6)
- [x] Arrows at all sizes → removed 50-node threshold (Task 4)
- [x] Level pills with dots → LevelSelector rewrite (Task 1)
- [x] Edge opacity 0.85 → updated in stylesheet (Task 4)
- [x] showContains moved to sidebar → legend section (Tasks 3, 6)
- [x] Pan-to-node on chip click → `selectedNodeId` prop + useEffect (Tasks 4, 6)
- [x] Edge hover highlight → new event handlers (Task 4)
- [x] Dashed indigo ring on selected node → `node.node-selected` class (Task 4)
