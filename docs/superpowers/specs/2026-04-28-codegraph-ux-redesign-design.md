# CodeGraph UX Redesign — Design Spec

**Date:** 2026-04-28  
**Status:** Approved  

---

## Problem

The current graph visualization is hard to understand at a glance:

- No legend — colors and shapes require guessing
- Layout becomes chaotic on large graphs (50+ nodes)
- No navigation aids (no fit-to-screen, no minimap, poor zoom UX)
- Edges unreadable at scale — thin lines, no arrows above 50 nodes, type invisible
- Node detail panel is raw and dense — callers/callees shown as plain text, hard to navigate

---

## Approach

Full UX redesign across all frontend components. No backend changes required. Scope: `App.tsx`, `GraphViewer.tsx`, `NodePanel.tsx`, `Toolbar.tsx`, `LevelSelector.tsx` + one new component `Minimap.tsx`.

---

## Design

### 1. Sidebar — Always-Visible Sections

Replace the current layout (level selector stacked above node panel) with clearly separated, always-visible sections:

**Section: Vista**
- Level selector rendered as compact pills: `Folder | File | Class | Function`
- Each pill has a color dot matching the node color for that type
- Active level highlighted in indigo (`#6366f1`)
- Below pills: live stats — `N nodi · M archi`

**Section: Nodo selezionato**
- Always visible; empty state shows a subtle placeholder ("Clicca un nodo")
- When a node is selected shows:
  - Node name (bold, large)
  - File path + line number as badges
  - **Callers** (green chips, `↙ Chiamato da`) — each chip is clickable and selects that node
  - **Callees** (indigo chips, `↗ Chiama`) — same, clickable
  - Parameters section (name + type, collapsed by default if >3 params)
  - "Descrivi con AI" button at the bottom of the section

**Section: Legenda archi** (always visible at sidebar bottom)
- Compact list: colored line + label for each edge type
  - `#3b82f6` — imports
  - `#10b981` — calls
  - `#8b5cf6` — inherits
  - `#f59e0b` — instantiates
  - dashed `#334155` — contains (structural)

### 2. Graph Canvas — Edge & Node Improvements

**Edges:**
- Always render arrows (`target-arrow-shape: triangle`) regardless of node count — remove the 50-node threshold that disabled arrows
- Increase base stroke width to 2px (was 1.5px)
- Keep existing color palette (`EDGE_COLORS` in `GraphViewer.tsx`) — increase opacity from 0.6 to 0.85
- No text labels on edges (rely on color + sidebar legend)
- Hover on edge → highlight that edge to opacity 1.0, dim all others to 0.1

**Selected node:**
- Add a dashed indigo border ring (`border-color: #6366f1`, `border-style: dashed`, `border-width: 3px`) to visually distinguish selected from just highlighted

**Hover behavior:** unchanged — neighborhood stays bright, rest dims

### 3. Navigation Controls

**Overlay buttons** (bottom-right of canvas, above minimap):
- `⊕ Fit` — calls `cy.fit()` with padding 40
- `+` — `cy.zoom(cy.zoom() * 1.2)` centered on viewport
- `−` — `cy.zoom(cy.zoom() / 1.2)` centered on viewport

Styled as frosted-glass buttons (`background: #141826cc`, `backdrop-filter: blur(4px)`).

**Minimap** (new component `Minimap.tsx`):
- Positioned bottom-right of canvas, 80×54px
- Renders a scaled-down SVG snapshot of all nodes (color-coded dots)
- Shows a viewport rectangle that moves as the user pans
- Click on minimap → pan graph to that position
- Updates on every Cytoscape `render` event (throttled to 16ms)

### 4. Toolbar Simplification

Remove the `showContains` toggle from the toolbar — move it to sidebar (near the legend, as a small checkbox "Mostra archi strutturali").

Toolbar contains only:
- Search input (rounded, full flex-grow)
- AI Q&A button (`✨ Chiedi`)
- Reset button (`↩`)

Fit/zoom moved to canvas overlay (see §3).

### 5. Chip Navigation

When user clicks a caller/callee chip in the node panel:
- Chip `onClick` calls `selectNode(chip.id)` (already in `useGraph`)
- `GraphViewer` watches `selectedNode` prop: when it changes, calls `cy.animate({ center: { eles: cy.$id(id) }, duration: 300 })` to pan the graph to that node
- No new props or refs needed — the existing `selectedNode` prop already flows from `App.tsx → GraphViewer`

---

## Component Map

| File | Change |
|---|---|
| `App.tsx` | Wire sidebar sections; add canvas overlay nav buttons (Fit/+/−); pass callbacks down |
| `LevelSelector.tsx` | Rewrite as pill-based selector with color dots + stats |
| `NodePanel.tsx` | Rewrite: callers/callees as clickable chips, params collapsible (show/hide toggle if >3), AI button inline |
| `Toolbar.tsx` | Simplify: remove fit/zoom/contains toggle; keep search + AI Q&A + reset |
| `GraphViewer.tsx` | Remove 50-node arrow threshold; stroke-width 2px; selected-node dashed ring; pan-to-node on `selectedNode` change; expose `cyRef` for minimap; edge hover highlight |
| `Minimap.tsx` | New: reads `cyRef`, renders SVG dot-map, shows panned viewport rect, click-to-pan |

---

## Out of Scope

- Backend changes
- Layout algorithm change (dagre stays)
- AI streaming responses
- Multi-session support
- Mobile/touch optimization beyond what already works

---

## Success Criteria

1. User can understand node types and edge types without reading docs (legend always visible)
2. Clicking a caller/callee chip navigates to that node in one click
3. "Fit to screen" button always accessible from canvas without scrolling
4. Minimap shows position in large graphs
5. Arrows visible at all graph sizes
