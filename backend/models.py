from dataclasses import dataclass, field, asdict
from typing import Optional
from enum import Enum


class NodeType(str, Enum):
    FOLDER = "folder"
    FILE = "file"
    CLASS = "class"
    FUNCTION = "function"
    METHOD = "method"
    MODULE = "module"  # external imported module


class EdgeType(str, Enum):
    CONTAINS = "contains"       # folder→file, file→class, class→method
    IMPORTS = "imports"         # file→file or file→module
    CALLS = "calls"             # function→function
    INHERITS = "inherits"       # class→class
    INSTANTIATES = "instantiates"  # function→class
    RETURNS = "returns"         # function→type


@dataclass
class GraphNode:
    id: str
    type: NodeType
    name: str
    path: str
    label: str = ""
    # metadata
    language: Optional[str] = None
    line_start: Optional[int] = None
    line_end: Optional[int] = None
    docstring: Optional[str] = None
    ai_description: Optional[str] = None
    # function-specific
    parameters: list = field(default_factory=list)  # [{name, type, default}]
    return_type: Optional[str] = None
    # class-specific
    base_classes: list = field(default_factory=list)
    # file-specific
    imports: list = field(default_factory=list)
    # computed (filled by graph builder)
    children_ids: list = field(default_factory=list)
    caller_ids: list = field(default_factory=list)
    callee_ids: list = field(default_factory=list)

    def to_dict(self):
        return {
            "id": self.id,
            "type": self.type,
            "name": self.name,
            "path": self.path,
            "label": self.label or self.name,
            "language": self.language,
            "lineStart": self.line_start,
            "lineEnd": self.line_end,
            "docstring": self.docstring,
            "aiDescription": self.ai_description,
            "parameters": self.parameters,
            "returnType": self.return_type,
            "baseClasses": self.base_classes,
            "imports": self.imports,
            "childrenIds": self.children_ids,
            "callerIds": self.caller_ids,
            "calleeIds": self.callee_ids,
        }


@dataclass
class GraphEdge:
    source: str
    target: str
    type: EdgeType
    label: str = ""

    def to_dict(self):
        return {
            "source": self.source,
            "target": self.target,
            "type": self.type,
            "label": self.label or self.type,
        }


@dataclass
class Graph:
    nodes: dict = field(default_factory=dict)   # id → GraphNode
    edges: list = field(default_factory=list)   # list of GraphEdge

    def add_node(self, node: GraphNode):
        self.nodes[node.id] = node

    def add_edge(self, edge: GraphEdge):
        # avoid duplicates
        key = (edge.source, edge.target, edge.type)
        if not any((e.source, e.target, e.type) == key for e in self.edges):
            self.edges.append(edge)
            # update caller/callee on function nodes
            if edge.type == EdgeType.CALLS:
                if edge.source in self.nodes:
                    self.nodes[edge.source].callee_ids.append(edge.target)
                if edge.target in self.nodes:
                    self.nodes[edge.target].caller_ids.append(edge.source)
            if edge.type == EdgeType.CONTAINS:
                if edge.source in self.nodes:
                    self.nodes[edge.source].children_ids.append(edge.target)

    def to_cytoscape(self, level: str = "file") -> dict:
        """
        Returns graph in Cytoscape.js format filtered by level.
        Levels: folder, file, class, function
        """
        level_types = {
            "folder": {NodeType.FOLDER},
            "file": {NodeType.FOLDER, NodeType.FILE},
            "class": {NodeType.FOLDER, NodeType.FILE, NodeType.CLASS},
            "function": {NodeType.FOLDER, NodeType.FILE, NodeType.CLASS,
                         NodeType.FUNCTION, NodeType.METHOD},
        }
        allowed = level_types.get(level, {NodeType.FILE})

        visible_ids = {nid for nid, n in self.nodes.items() if n.type in allowed}

        cy_nodes = []
        for nid in visible_ids:
            n = self.nodes[nid]
            parent = self._find_parent(nid, visible_ids)
            cy_nodes.append({
                "data": {
                    **n.to_dict(),
                    "parent": parent,
                }
            })

        cy_edges = []
        edge_types_by_level = {
            "folder": {EdgeType.CONTAINS},
            "file": {EdgeType.CONTAINS, EdgeType.IMPORTS},
            "class": {EdgeType.CONTAINS, EdgeType.IMPORTS, EdgeType.INHERITS,
                      EdgeType.INSTANTIATES},
            "function": {EdgeType.CONTAINS, EdgeType.IMPORTS, EdgeType.INHERITS,
                         EdgeType.CALLS, EdgeType.INSTANTIATES, EdgeType.RETURNS},
        }
        allowed_edges = edge_types_by_level.get(level, {EdgeType.IMPORTS})
        for e in self.edges:
            if e.type in allowed_edges and e.source in visible_ids and e.target in visible_ids:
                cy_edges.append({"data": e.to_dict()})

        return {"nodes": cy_nodes, "edges": cy_edges}

    def _find_parent(self, node_id: str, visible_ids: set) -> Optional[str]:
        """Find closest visible ancestor node."""
        for e in self.edges:
            if e.type == EdgeType.CONTAINS and e.target == node_id:
                if e.source in visible_ids:
                    return e.source
        return None

    def get_stats(self) -> dict:
        counts = {}
        for n in self.nodes.values():
            counts[n.type] = counts.get(n.type, 0) + 1
        return {
            "total_nodes": len(self.nodes),
            "total_edges": len(self.edges),
            "by_type": counts,
        }
