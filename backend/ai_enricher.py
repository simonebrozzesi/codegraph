"""
AI enrichment using the Anthropic API.
Generates human-readable descriptions for nodes and answers questions about the graph.
"""
import os
from pathlib import Path
from typing import Optional

try:
    import anthropic
    _ANTHROPIC_OK = True
except ImportError:
    _ANTHROPIC_OK = False

from .models import Graph, GraphNode


def _get_client():
    if not _ANTHROPIC_OK:
        raise RuntimeError("anthropic package not installed. Run: pip install anthropic")
    api_key = os.environ.get("ANTHROPIC_API_KEY")
    if not api_key:
        raise RuntimeError("ANTHROPIC_API_KEY environment variable not set")
    return anthropic.Anthropic(api_key=api_key)


def _read_source_snippet(node: GraphNode, max_lines: int = 60) -> str:
    """Read the source lines for a node."""
    if not node.path or not Path(node.path).exists():
        return ""
    try:
        lines = Path(node.path).read_text(encoding="utf-8", errors="replace").splitlines()
        start = max(0, (node.line_start or 1) - 1)
        end = min(len(lines), (node.line_end or len(lines)))
        snippet = "\n".join(lines[start:end])
        if len(snippet) > 3000:
            snippet = snippet[:3000] + "\n... (truncated)"
        return snippet
    except OSError:
        return ""


def describe_node(node: GraphNode, graph: Graph) -> str:
    """
    Generate an AI description for a node (function, class, or file).
    Returns the description string.
    """
    client = _get_client()

    snippet = _read_source_snippet(node)
    callers = [graph.nodes[cid].name for cid in node.caller_ids if cid in graph.nodes]
    callees = [graph.nodes[cid].name for cid in node.callee_ids if cid in graph.nodes]

    prompt_parts = [
        f"You are analyzing a codebase. Describe the following {node.type} concisely (2-4 sentences).",
        f"\nName: {node.name}",
        f"File: {node.path}",
    ]
    if node.parameters:
        param_str = ", ".join(
            f"{p['name']}" + (f": {p['type']}" if p.get('type') else "")
            for p in node.parameters
        )
        prompt_parts.append(f"Parameters: ({param_str})")
    if node.return_type:
        prompt_parts.append(f"Returns: {node.return_type}")
    if node.base_classes:
        prompt_parts.append(f"Extends: {', '.join(node.base_classes)}")
    if callers:
        prompt_parts.append(f"Called by: {', '.join(callers[:5])}")
    if callees:
        prompt_parts.append(f"Calls: {', '.join(callees[:5])}")
    if node.docstring:
        prompt_parts.append(f"Docstring: {node.docstring}")
    if snippet:
        prompt_parts.append(f"\nSource code:\n```\n{snippet}\n```")

    prompt_parts.append(
        "\nProvide a clear, developer-friendly description. "
        "Focus on: what it does, what it takes as input, what it returns, "
        "and its role in the system."
    )

    message = client.messages.create(
        model="claude-opus-4-6",
        max_tokens=300,
        messages=[{"role": "user", "content": "\n".join(prompt_parts)}],
    )
    return message.content[0].text.strip()


def answer_question(question: str, graph: Graph) -> str:
    """
    Answer a natural language question about the codebase graph.
    """
    client = _get_client()

    # Build a compact summary of the graph
    stats = graph.get_stats()
    node_summaries = []
    for node in list(graph.nodes.values())[:100]:  # cap to avoid token overflow
        summary = f"- [{node.type}] {node.name}"
        if node.path:
            rel = node.path
            summary += f" ({Path(rel).name})"
        if node.parameters:
            params = ", ".join(p["name"] for p in node.parameters[:5])
            summary += f" params=({params})"
        if node.return_type:
            summary += f" → {node.return_type}"
        node_summaries.append(summary)

    graph_summary = "\n".join(node_summaries)

    prompt = f"""You are an expert code analyst. A developer has asked a question about their codebase.
Here is a summary of the codebase structure:

Stats: {stats['total_nodes']} nodes, {stats['total_edges']} edges
Node types: {stats['by_type']}

Nodes (first 100):
{graph_summary}

Developer's question: {question}

Answer concisely and helpfully. If you reference specific functions or classes, mention their file location."""

    message = client.messages.create(
        model="claude-opus-4-6",
        max_tokens=500,
        messages=[{"role": "user", "content": prompt}],
    )
    return message.content[0].text.strip()
