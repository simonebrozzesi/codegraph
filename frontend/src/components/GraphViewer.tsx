import React, { useEffect, useRef, useCallback } from "react";
import cytoscape from "cytoscape";
// @ts-ignore
import dagre from "cytoscape-dagre";
import type { CytoscapeGraph, Level } from "../types";

// Register dagre layout (call once)
if (!(cytoscape as any)._dagreRegistered) {
  cytoscape.use(dagre);
  (cytoscape as any)._dagreRegistered = true;
}

const NODE_COLORS: Record<string, string> = {
  folder: "#f59e0b",
  file: "#3b82f6",
  class: "#8b5cf6",
  function: "#10b981",
  method: "#06b6d4",
  module: "#6b7280",
};

const EDGE_COLORS: Record<string, string> = {
  contains: "#1e2535",
  imports: "#3b82f6",
  calls: "#10b981",
  inherits: "#8b5cf6",
  instantiates: "#f59e0b",
  returns: "#ef4444",
};

interface Props {
  graphData: CytoscapeGraph;
  level: Level;
  searchQuery: string;
  showContains: boolean;
  onNodeClick: (nodeId: string) => void;
  externalCyRef?: React.MutableRefObject<cytoscape.Core | null>;
  selectedNodeId?: string | null;
}

export function GraphViewer({ graphData, level, searchQuery, showContains, onNodeClick, externalCyRef, selectedNodeId }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cyRef = useRef<cytoscape.Core | null>(null);

  const buildStylesheet = useCallback((): any[] => [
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
      } as unknown as cytoscape.Css.Node,
    },
    {
      selector: "node[type='module']",
      style: {
        "background-opacity": 0.3,
        "border-style": "dashed" as unknown as cytoscape.Css.Node["border-style"],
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
        "border-style": "dashed" as unknown as cytoscape.Css.Node["border-style"],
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
        "border-style": "dashed" as unknown as cytoscape.Css.Node["border-style"],
        "border-color": (ele: cytoscape.NodeSingular) =>
          NODE_COLORS[ele.data("type")] ?? "#334155",
        "border-opacity": 0.4,
        "text-valign": "top",
        "text-halign": "center",
        "font-size": 10,
        "padding": "20px",
        "z-index": 1,
      } as unknown as cytoscape.Css.Node,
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
        "target-arrow-shape": "triangle" as unknown as cytoscape.Css.Edge["target-arrow-shape"],
        "curve-style": "bezier" as unknown as cytoscape.Css.Edge["curve-style"],
        opacity: 0.85,
        "font-size": 9,
        color: "#64748b",
      } as unknown as cytoscape.Css.Edge,
    },
    {
      selector: "edge[type='contains']",
      style: {
        "line-style": "dashed" as unknown as cytoscape.Css.Edge["line-style"],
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

  const getLayout = useCallback((nodeCount: number): cytoscape.LayoutOptions => {
    if (nodeCount < 30) {
      return {
        name: "dagre",
        rankDir: "TB",
        nodeSep: 60,
        rankSep: 80,
        padding: 40,
        animate: true,
        animationDuration: 400,
      } as cytoscape.LayoutOptions;
    }
    return {
      name: "cose",
      animate: true,
      animationDuration: 500,
      nodeRepulsion: () => 8000,
      idealEdgeLength: () => 80,
      edgeElasticity: () => 0.45,
      padding: 30,
      randomize: false,
    } as cytoscape.LayoutOptions;
  }, []);

  // Initialize Cytoscape
  useEffect(() => {
    if (!containerRef.current) return;

    const cy = cytoscape({
      container: containerRef.current,
      style: buildStylesheet(),
      wheelSensitivity: 0.3,
      boxSelectionEnabled: false,
      autounselectify: false,
    });

    // Node click
    cy.on("tap", "node", (e) => {
      const node = e.target;
      onNodeClick(node.id());
    });

    // Background click → deselect
    cy.on("tap", (e) => {
      if (e.target === cy) {
        cy.elements().removeClass("dimmed highlighted");
      }
    });

    // Hover highlight
    cy.on("mouseover", "node", (e) => {
      const node = e.target;
      const connected = node.neighborhood().add(node);
      cy.elements().not(connected).addClass("dimmed");
      connected.removeClass("dimmed");
    });

    cy.on("mouseout", "node", () => {
      cy.elements().removeClass("dimmed");
    });

    // Edge hover — highlight edge and endpoints, dim everything else
    cy.on("mouseover", "edge", (e) => {
      const edge = e.target as cytoscape.EdgeSingular;
      const connected = edge.union(edge.connectedNodes());
      cy.elements().not(connected).addClass("dimmed");
      connected.removeClass("dimmed");
    });

    cy.on("mouseout", "edge", () => {
      cy.elements().removeClass("dimmed");
    });

    cyRef.current = cy;
    if (externalCyRef) externalCyRef.current = cy;
    return () => {
      cy.destroy();
      cyRef.current = null;
      if (externalCyRef) externalCyRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Update elements when graph data changes
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;

    cy.batch(() => {
      cy.elements().remove();
      cy.add(graphData.nodes as cytoscape.ElementDefinition[]);
      const edges = showContains
        ? graphData.edges
        : graphData.edges.filter((e) => (e.data as any)?.type !== "contains");
      cy.add(edges as cytoscape.ElementDefinition[]);
    });

    cy.style(buildStylesheet());
    const layout = cy.layout(getLayout(graphData.nodes.length));
    layout.run();
  }, [graphData, showContains, buildStylesheet, getLayout]);

  // Search highlight
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.elements().removeClass("highlighted dimmed");
    if (!searchQuery) return;

    const q = searchQuery.toLowerCase();
    const matched = cy.nodes().filter((n) => n.data("name").toLowerCase().includes(q));
    const unmatched = cy.nodes().not(matched);
    matched.addClass("highlighted");
    unmatched.addClass("dimmed");

    if (matched.length > 0) {
      cy.animate({ fit: { eles: matched, padding: 80 }, duration: 400 });
    }
  }, [searchQuery]);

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

  return (
    <div style={s.wrapper}>
      <div ref={containerRef} style={s.canvas} />
      <div style={s.hint}>
        Scroll to zoom · Drag to pan · Click node for details · Hover to highlight
      </div>
    </div>
  );
}

const s: Record<string, React.CSSProperties> = {
  wrapper: { position: "relative", flex: 1, height: "100%" },
  canvas: { width: "100%", height: "100%", background: "#0a0d14" },
  hint: {
    position: "absolute", bottom: 12, left: "50%", transform: "translateX(-50%)",
    fontSize: "0.7rem", color: "#334155", pointerEvents: "none",
    background: "#0f1117aa", borderRadius: 99, padding: "0.25rem 0.75rem",
    backdropFilter: "blur(4px)",
  },
};
