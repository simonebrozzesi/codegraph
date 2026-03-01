"""
CodeGraph FastAPI backend.

Endpoints:
  POST /api/upload          - Upload a zip file of a codebase
  POST /api/analyze-git     - Analyze a public git repository URL
  POST /api/analyze-local   - Analyze a local path (only available when running locally)
  GET  /api/graph/{level}   - Get graph at a specific level
  GET  /api/node/{node_id}  - Get full details for one node
  POST /api/ai/describe/{node_id} - AI description of a node
  POST /api/ai/ask          - Natural language Q&A about the codebase
  GET  /api/search          - Search nodes by name
  GET  /api/stats           - Graph statistics
"""
import os
import shutil
import subprocess
import tempfile
import zipfile
from pathlib import Path
from typing import Literal, Optional

from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from .graph_builder import build_graph
from .models import Graph

app = FastAPI(title="CodeGraph API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── In-memory session storage ──
# For production use a proper session store; for MVP a dict is fine.
_sessions: dict[str, Graph] = {}
_current_session = "default"


# ─────────────────────────────────────────────
# Request / Response models
# ─────────────────────────────────────────────

class GitRequest(BaseModel):
    url: str
    branch: Optional[str] = None


class LocalRequest(BaseModel):
    path: str


class AskRequest(BaseModel):
    question: str


class AiDescribeResponse(BaseModel):
    node_id: str
    description: str


# ─────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────

def _get_graph() -> Graph:
    if _current_session not in _sessions:
        raise HTTPException(status_code=404, detail="No codebase loaded. Please upload or analyze one first.")
    return _sessions[_current_session]


def _store_graph(graph: Graph):
    _sessions[_current_session] = graph


# ─────────────────────────────────────────────
# Routes
# ─────────────────────────────────────────────

@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.post("/api/upload")
async def upload_codebase(file: UploadFile = File(...)):
    """Accept a .zip file, extract it, parse it, and return stats."""
    if not file.filename or not file.filename.endswith(".zip"):
        raise HTTPException(status_code=400, detail="Please upload a .zip file")

    tmp_dir = tempfile.mkdtemp(prefix="codegraph_")
    try:
        zip_path = os.path.join(tmp_dir, "upload.zip")
        content = await file.read()
        with open(zip_path, "wb") as f:
            f.write(content)

        extract_dir = os.path.join(tmp_dir, "extracted")
        os.makedirs(extract_dir)
        with zipfile.ZipFile(zip_path, "r") as zf:
            zf.extractall(extract_dir)

        # Find the actual root (handle zip with a single top-level folder)
        root = _find_code_root(extract_dir)
        graph = build_graph(root)
        _store_graph(graph)

        return {"status": "ok", "stats": graph.get_stats()}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        # We keep the extracted dir alive for as long as the session is active
        # (graph node paths reference it). Clean up old sessions separately.
        pass


@app.post("/api/analyze-git")
def analyze_git(req: GitRequest):
    """Clone a public git repo and analyze it."""
    tmp_dir = tempfile.mkdtemp(prefix="codegraph_git_")
    try:
        cmd = ["git", "clone", "--depth=1"]
        if req.branch:
            cmd += ["-b", req.branch]
        cmd += [req.url, tmp_dir]
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
        if result.returncode != 0:
            raise HTTPException(
                status_code=400,
                detail=f"Git clone failed: {result.stderr[:500]}",
            )
        graph = build_graph(tmp_dir)
        _store_graph(graph)
        return {"status": "ok", "stats": graph.get_stats()}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/analyze-local")
def analyze_local(req: LocalRequest):
    """Analyze a local directory path (only safe in local mode)."""
    path = Path(req.path).resolve()
    if not path.exists() or not path.is_dir():
        raise HTTPException(status_code=400, detail=f"Path not found: {path}")
    try:
        graph = build_graph(str(path))
        _store_graph(graph)
        return {"status": "ok", "stats": graph.get_stats()}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/graph/{level}")
def get_graph(level: Literal["folder", "file", "class", "function"] = "file"):
    """Return graph nodes/edges filtered to the requested level."""
    graph = _get_graph()
    return graph.to_cytoscape(level)


@app.get("/api/node/{node_id:path}")
def get_node(node_id: str):
    """Return full details for a single node."""
    graph = _get_graph()
    node = graph.nodes.get(node_id)
    if not node:
        raise HTTPException(status_code=404, detail=f"Node '{node_id}' not found")

    # Enrich with neighbour names
    data = node.to_dict()
    data["callers"] = [
        {"id": cid, "name": graph.nodes[cid].name}
        for cid in node.caller_ids if cid in graph.nodes
    ]
    data["callees"] = [
        {"id": cid, "name": graph.nodes[cid].name}
        for cid in node.callee_ids if cid in graph.nodes
    ]
    return data


@app.post("/api/ai/describe/{node_id:path}", response_model=AiDescribeResponse)
def ai_describe(node_id: str):
    """Generate an AI description for a node."""
    graph = _get_graph()
    node = graph.nodes.get(node_id)
    if not node:
        raise HTTPException(status_code=404, detail=f"Node '{node_id}' not found")

    # Return cached description if available
    if node.ai_description:
        return AiDescribeResponse(node_id=node_id, description=node.ai_description)

    try:
        from .ai_enricher import describe_node
        description = describe_node(node, graph)
        node.ai_description = description
        return AiDescribeResponse(node_id=node_id, description=description)
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))


@app.post("/api/ai/ask")
def ai_ask(req: AskRequest):
    """Answer a natural language question about the codebase."""
    graph = _get_graph()
    try:
        from .ai_enricher import answer_question
        answer = answer_question(req.question, graph)
        return {"question": req.question, "answer": answer}
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))


@app.get("/api/search")
def search_nodes(q: str = Query(..., min_length=1)):
    """Search nodes by name (case-insensitive substring match)."""
    graph = _get_graph()
    q_lower = q.lower()
    results = [
        node.to_dict()
        for node in graph.nodes.values()
        if q_lower in node.name.lower()
    ]
    return {"results": results[:50]}


@app.get("/api/stats")
def get_stats():
    graph = _get_graph()
    return graph.get_stats()


# ─────────────────────────────────────────────
# Static frontend (built React app)
# ─────────────────────────────────────────────

FRONTEND_DIST = Path(__file__).parent.parent / "frontend" / "dist"

if FRONTEND_DIST.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIST), html=True), name="static")
else:
    @app.get("/")
    def root():
        return {"message": "CodeGraph API is running. Frontend not built yet."}


# ─────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────

def _find_code_root(extract_dir: str) -> str:
    """
    If the zip contained a single top-level directory, use that as root.
    Otherwise use the extract dir itself.
    """
    entries = [e for e in os.listdir(extract_dir) if not e.startswith(".")]
    if len(entries) == 1:
        candidate = os.path.join(extract_dir, entries[0])
        if os.path.isdir(candidate):
            return candidate
    return extract_dir
