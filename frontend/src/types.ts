export type NodeType = "folder" | "file" | "class" | "function" | "method" | "module";
export type EdgeType = "contains" | "imports" | "calls" | "inherits" | "instantiates" | "returns";
export type Level = "folder" | "file" | "class" | "function";

export interface Param {
  name: string;
  type: string | null;
  default: string | null;
}

export interface GraphNodeData {
  id: string;
  type: NodeType;
  name: string;
  path: string;
  label: string;
  language: string | null;
  lineStart: number | null;
  lineEnd: number | null;
  docstring: string | null;
  aiDescription: string | null;
  parameters: Param[];
  returnType: string | null;
  baseClasses: string[];
  imports: string[];
  childrenIds: string[];
  callerIds: string[];
  calleeIds: string[];
  // enriched by node detail endpoint
  callers?: { id: string; name: string }[];
  callees?: { id: string; name: string }[];
  parent?: string | null;
}

export interface CyEdgeData {
  source: string;
  target: string;
  type: EdgeType;
  label: string;
}

export interface CytoscapeGraph {
  nodes: { data: GraphNodeData }[];
  edges: { data: CyEdgeData }[];
}

export interface Stats {
  total_nodes: number;
  total_edges: number;
  by_type: Record<NodeType, number>;
}
