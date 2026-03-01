import { useState, useRef, DragEvent } from "react";

interface Props {
  onUploadZip: (file: File) => void;
  onAnalyzeGit: (url: string, branch?: string) => void;
  onAnalyzeLocal: (path: string) => void;
  loading: boolean;
}

export function UploadPanel({ onUploadZip, onAnalyzeGit, onAnalyzeLocal, loading }: Props) {
  const [tab, setTab] = useState<"zip" | "git" | "local">("zip");
  const [gitUrl, setGitUrl] = useState("");
  const [gitBranch, setGitBranch] = useState("");
  const [localPath, setLocalPath] = useState("");
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file?.name.endsWith(".zip")) onUploadZip(file);
  };

  const s = styles;

  return (
    <div style={s.container}>
      <div style={s.logo}>
        <span style={s.logoIcon}>⬡</span>
        <span style={s.logoText}>CodeGraph</span>
      </div>
      <p style={s.subtitle}>Visualize any codebase as an interactive knowledge graph</p>

      {/* Tab bar */}
      <div style={s.tabs}>
        {(["zip", "git", "local"] as const).map((t) => (
          <button key={t} style={{ ...s.tab, ...(tab === t ? s.tabActive : {}) }} onClick={() => setTab(t)}>
            {t === "zip" ? "📦 Upload ZIP" : t === "git" ? "🔗 Git URL" : "📁 Local Path"}
          </button>
        ))}
      </div>

      {/* ZIP tab */}
      {tab === "zip" && (
        <div
          style={{ ...s.dropzone, ...(dragging ? s.dropzoneActive : {}) }}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileRef.current?.click()}
        >
          <input
            ref={fileRef}
            type="file"
            accept=".zip"
            style={{ display: "none" }}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) onUploadZip(f); }}
          />
          <div style={s.dropIcon}>📦</div>
          <div style={s.dropText}>Drop a .zip file here or click to browse</div>
          <div style={s.dropHint}>Zip your project folder and upload it</div>
        </div>
      )}

      {/* Git tab */}
      {tab === "git" && (
        <div style={s.form}>
          <input
            style={s.input}
            type="url"
            placeholder="https://github.com/user/repo.git"
            value={gitUrl}
            onChange={(e) => setGitUrl(e.target.value)}
          />
          <input
            style={s.input}
            type="text"
            placeholder="Branch (optional, e.g. main)"
            value={gitBranch}
            onChange={(e) => setGitBranch(e.target.value)}
          />
          <button
            style={{ ...s.btn, ...(loading ? s.btnDisabled : {}) }}
            disabled={loading || !gitUrl}
            onClick={() => onAnalyzeGit(gitUrl, gitBranch || undefined)}
          >
            {loading ? "Cloning…" : "Analyze Repository"}
          </button>
        </div>
      )}

      {/* Local tab */}
      {tab === "local" && (
        <div style={s.form}>
          <input
            style={s.input}
            type="text"
            placeholder="/absolute/path/to/your/project"
            value={localPath}
            onChange={(e) => setLocalPath(e.target.value)}
          />
          <div style={s.hint}>Only available when running CodeGraph locally</div>
          <button
            style={{ ...s.btn, ...(loading ? s.btnDisabled : {}) }}
            disabled={loading || !localPath}
            onClick={() => onAnalyzeLocal(localPath)}
          >
            {loading ? "Analyzing…" : "Analyze Directory"}
          </button>
        </div>
      )}

      {loading && <div style={s.loadingBar}><div style={s.loadingFill} /></div>}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: "flex", flexDirection: "column", alignItems: "center",
    justifyContent: "center", height: "100%", padding: "2rem", gap: "1.5rem",
  },
  logo: { display: "flex", alignItems: "center", gap: "0.75rem" },
  logoIcon: { fontSize: "2.5rem", lineHeight: 1 },
  logoText: { fontSize: "2rem", fontWeight: 700, letterSpacing: "-0.03em", color: "#e2e8f0" },
  subtitle: { color: "#94a3b8", fontSize: "1rem", textAlign: "center", maxWidth: 400 },
  tabs: { display: "flex", gap: "0.5rem", background: "#1e2535", borderRadius: 10, padding: "0.25rem" },
  tab: {
    background: "transparent", border: "none", padding: "0.5rem 1rem",
    borderRadius: 8, cursor: "pointer", color: "#94a3b8", fontSize: "0.875rem", transition: "all 0.15s",
  },
  tabActive: { background: "#2d3748", color: "#e2e8f0", fontWeight: 600 },
  dropzone: {
    width: "min(480px, 90vw)", border: "2px dashed #2d3a52", borderRadius: 16,
    padding: "3rem 2rem", display: "flex", flexDirection: "column", alignItems: "center",
    gap: "0.75rem", cursor: "pointer", transition: "all 0.2s", background: "#141826",
  },
  dropzoneActive: { borderColor: "#6366f1", background: "#1a1e2e" },
  dropIcon: { fontSize: "3rem" },
  dropText: { color: "#e2e8f0", fontWeight: 600 },
  dropHint: { color: "#64748b", fontSize: "0.875rem" },
  form: {
    display: "flex", flexDirection: "column", gap: "0.75rem",
    width: "min(480px, 90vw)",
  },
  input: {
    background: "#1e2535", border: "1px solid #2d3a52", borderRadius: 8,
    padding: "0.75rem 1rem", color: "#e2e8f0", fontSize: "0.9rem", outline: "none",
  },
  hint: { color: "#64748b", fontSize: "0.8rem" },
  btn: {
    background: "#6366f1", border: "none", borderRadius: 8, padding: "0.8rem 1.5rem",
    color: "#fff", fontWeight: 600, fontSize: "0.95rem", cursor: "pointer",
    transition: "background 0.15s",
  },
  btnDisabled: { background: "#374151", cursor: "not-allowed" },
  loadingBar: { width: "min(480px, 90vw)", height: 4, background: "#1e2535", borderRadius: 2, overflow: "hidden" },
  loadingFill: {
    height: "100%", width: "40%", background: "#6366f1",
    animation: "slide 1.2s ease-in-out infinite",
    borderRadius: 2,
  },
};
