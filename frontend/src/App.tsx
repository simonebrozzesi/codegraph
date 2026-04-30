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
              onNodeSelect={(id) => { setAiAnswer(null); selectNode(id); }}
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
          {EDGE_LEGEND.filter(({ label }) => label !== "contains" || showContains).map(({ color, label, ...rest }) => { const dashed = "dashed" in rest ? rest.dashed : false; return (
            <div key={label} style={s.legendRow}>
              <div
                style={{
                  ...s.legendLine,
                  background: dashed ? undefined : color,
                  borderTop: dashed ? `2px dashed ${color}` : undefined,
                  height: dashed ? 0 : 2,
                }}
              />
              <span style={s.legendLabel}>{label}</span>
            </div>
          ); })}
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
              onNodeClick={(id) => { setAiAnswer(null); selectNode(id); }}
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
    fontFamily: "inherit", outline: "none",
  },
};
