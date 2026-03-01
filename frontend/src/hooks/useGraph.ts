import { useState, useCallback } from "react";
import type { CytoscapeGraph, GraphNodeData, Level, Stats } from "../types";

const BASE = "/api";

export function useGraph() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [graphData, setGraphData] = useState<CytoscapeGraph | null>(null);
  const [level, setLevel] = useState<Level>("file");
  const [selectedNode, setSelectedNode] = useState<GraphNodeData | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiAnswer, setAiAnswer] = useState<string | null>(null);

  const fetchGraph = useCallback(async (lvl: Level) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${BASE}/graph/${lvl}`);
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || "Failed to fetch graph");
      }
      const data: CytoscapeGraph = await res.json();
      setGraphData(data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  const changeLevel = useCallback(async (lvl: Level) => {
    setLevel(lvl);
    await fetchGraph(lvl);
  }, [fetchGraph]);

  const uploadZip = useCallback(async (file: File) => {
    setLoading(true);
    setError(null);
    setStats(null);
    setGraphData(null);
    setSelectedNode(null);
    setAiAnswer(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(`${BASE}/upload`, { method: "POST", body: form });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || "Upload failed");
      }
      const data = await res.json();
      setStats(data.stats);
      await fetchGraph(level);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [fetchGraph, level]);

  const analyzeGit = useCallback(async (url: string, branch?: string) => {
    setLoading(true);
    setError(null);
    setStats(null);
    setGraphData(null);
    setSelectedNode(null);
    setAiAnswer(null);
    try {
      const res = await fetch(`${BASE}/analyze-git`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, branch }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || "Git analysis failed");
      }
      const data = await res.json();
      setStats(data.stats);
      await fetchGraph(level);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [fetchGraph, level]);

  const analyzeLocal = useCallback(async (path: string) => {
    setLoading(true);
    setError(null);
    setStats(null);
    setGraphData(null);
    setSelectedNode(null);
    setAiAnswer(null);
    try {
      const res = await fetch(`${BASE}/analyze-local`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || "Local analysis failed");
      }
      const data = await res.json();
      setStats(data.stats);
      await fetchGraph(level);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [fetchGraph, level]);

  const selectNode = useCallback(async (nodeId: string) => {
    try {
      const res = await fetch(`${BASE}/node/${encodeURIComponent(nodeId)}`);
      if (!res.ok) return;
      const data: GraphNodeData = await res.json();
      setSelectedNode(data);
    } catch {
      // non-critical
    }
  }, []);

  const describeNode = useCallback(async (nodeId: string) => {
    setAiLoading(true);
    setAiAnswer(null);
    try {
      const res = await fetch(`${BASE}/ai/describe/${encodeURIComponent(nodeId)}`, {
        method: "POST",
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail);
      }
      const data = await res.json();
      setAiAnswer(data.description);
      // Update the selected node with the description
      setSelectedNode((prev) =>
        prev ? { ...prev, aiDescription: data.description } : prev
      );
    } catch (e: unknown) {
      setAiAnswer(`Error: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setAiLoading(false);
    }
  }, []);

  const askQuestion = useCallback(async (question: string) => {
    setAiLoading(true);
    setAiAnswer(null);
    try {
      const res = await fetch(`${BASE}/ai/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail);
      }
      const data = await res.json();
      setAiAnswer(data.answer);
    } catch (e: unknown) {
      setAiAnswer(`Error: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setAiLoading(false);
    }
  }, []);

  return {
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
  };
}
