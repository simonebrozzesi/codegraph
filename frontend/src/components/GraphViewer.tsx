import { useEffect, useRef, useCallback } from "react";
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
  onNodeClick: (nodeId: string) => void;
}

export function GraphViewer({ graphData, level, searchQuery, onNodeClick }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cyRef = useRef<cytoscape.Core | null>(null);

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
      selector: "node.highlighted",
      style: {
        "border-color": "#fbbf24",
        "border-width": 3,
      },
    },
    {
      selector: "node.dimmed",
      style: { opacity: 0.25 },
    },
    {
      selector: "edge",
      style: {
        width: 1.5,
        "line-color": (ele: cytoscape.EdgeSingular) =>
          EDGE_COLORS[ele.data("type")] ?? "#334155",
        "target-arrow-color": (ele: cytoscape.EdgeSingular) =>
          EDGE_COLORS[ele.data("type")] ?? "#334155",
        "target-arrow-shape": "triangle" as cytoscape.Css.ArrowShape,
        "curve-style": "bezier" as cytoscape.Css.LineStyle,
        opacity: 0.6,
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

    cyRef.current = cy;
    return () => { cy.destroy(); cyRef.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Update elements when graph data changes
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;

    cy.batch(() => {
      cy.elements().remove();
      cy.add(graphData.nodes as cytoscape.ElementDefinition[]);
      cy.add(graphData.edges as cytoscape.ElementDefinition[]);
    });

    cy.style(buildStylesheet());
    const layout = cy.layout(getLayout(graphData.nodes.length));
    layout.run();
  }, [graphData, buildStylesheet, getLayout]);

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
