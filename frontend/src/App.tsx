import { useState } from "react";
import { useGraph } from "./hooks/useGraph";
import { UploadPanel } from "./components/UploadPanel";
import { GraphViewer } from "./components/GraphViewer";
import { LevelSelector } from "./components/LevelSelector";
import { NodePanel } from "./components/NodePanel";
import { Toolbar } from "./components/Toolbar";
import type { Level } from "./types";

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

  // Show upload panel if no graph is loaded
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

        {/* Level selector */}
        <LevelSelector
          level={level}
          onChange={(l: Level) => changeLevel(l)}
          stats={stats}
        />

        {/* Node panel (if a node is selected) */}
        {selectedNode ? (
          <div style={s.nodePanelWrapper}>
            <NodePanel
              node={selectedNode}
              onDescribe={describeNode}
              aiLoading={aiLoading}
              aiAnswer={aiAnswer}
            />
          </div>
        ) : (
          <div style={s.placeholder}>
            <div style={s.placeholderIcon}>👆</div>
            <div style={s.placeholderText}>Click any node to see its details</div>
          </div>
        )}
      </div>

      {/* Main area */}
      <div style={s.main}>
        {/* Top toolbar */}
        <Toolbar
          onSearch={setSearchQuery}
          onAsk={askQuestion}
          onReset={() => window.location.reload()}
          aiLoading={aiLoading}
          aiAnswer={aiAnswer}
          onClearAi={() => setAiAnswer(null)}
        />

        {/* Graph canvas */}
        {graphData && (
          <div style={s.canvasWrapper}>
            {loading && <div style={s.loadingOverlay}>Refreshing…</div>}
            <GraphViewer
              graphData={graphData}
              level={level}
              searchQuery={searchQuery}
              onNodeClick={selectNode}
            />
          </div>
        )}

        {/* Error */}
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
  },
  logoIcon: { fontSize: "1.25rem" },
  logoText: { fontWeight: 700, fontSize: "1rem", letterSpacing: "-0.02em", color: "#e2e8f0" },
  nodePanelWrapper: { flex: 1, overflowY: "auto" },
  placeholder: {
    flex: 1, display: "flex", flexDirection: "column",
    alignItems: "center", justifyContent: "center",
    gap: "0.5rem", padding: "2rem", color: "#4b5563",
  },
  placeholderIcon: { fontSize: "2rem" },
  placeholderText: { fontSize: "0.82rem", textAlign: "center", lineHeight: 1.5 },
  main: {
    flex: 1, display: "flex", flexDirection: "column",
    overflow: "hidden",
  },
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
    border: "3px solid #1e2535",
    borderTopColor: "#6366f1",
    animation: "spin 0.8s linear infinite",
  },
  loadingText: { fontSize: "1rem", fontWeight: 600, color: "#e2e8f0" },
  loadingSubtext: { fontSize: "0.82rem", color: "#64748b" },
};
