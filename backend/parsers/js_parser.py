"""
JavaScript / TypeScript parser using tree-sitter.
Falls back to regex-based extraction if tree-sitter is not installed.
"""
import os
import re
from pathlib import Path
from typing import Optional

from ..models import Graph, GraphNode, GraphEdge, NodeType, EdgeType

# --- helpers shared with python parser ---

def _node_id(path: str, *parts: str) -> str:
    base = path.replace(os.sep, "/").replace("/", "__").replace(".", "_")
    if parts:
        return base + "::" + "::".join(str(p) for p in parts)
    return base


# Try to import tree-sitter; if unavailable fall back to regex parser
try:
    from tree_sitter import Language, Parser as TSParser
    import tree_sitter_javascript as tjs
    import tree_sitter_typescript as tts

    JS_LANG = Language(tjs.language())
    TS_LANG = Language(tts.language_typescript())
    TSX_LANG = Language(tts.language_tsx())
    _TREE_SITTER_OK = True
except ImportError:
    _TREE_SITTER_OK = False


# ─────────────────────────────────────────────
# Regex fallback (no external dependencies)
# ─────────────────────────────────────────────

_RE_IMPORT = re.compile(
    r"""(?:import\s+.*?\s+from\s+['"](.+?)['"]|require\s*\(\s*['"](.+?)['"]\s*\))""",
    re.MULTILINE,
)
_RE_CLASS = re.compile(
    r"""class\s+(\w+)(?:\s+extends\s+(\w+))?""",
)
_RE_FUNC = re.compile(
    r"""(?:function\s+(\w+)\s*\(([^)]*)\)|(?:const|let|var)\s+(\w+)\s*=\s*(?:async\s*)?\(([^)]*)\)\s*=>|(\w+)\s*\(([^)]*)\)\s*\{)""",
)
_RE_CALL = re.compile(r"""(\w+)\s*\(""")


def _regex_parse(source: str, file_id: str, fpath: str, graph: Graph):
    """Minimal regex-based extraction for JS/TS files."""
    # imports
    imports = []
    for m in _RE_IMPORT.finditer(source):
        mod = m.group(1) or m.group(2)
        if mod:
            imports.append(mod)

    # Update file node with imports
    if file_id in graph.nodes:
        graph.nodes[file_id].imports = imports

    all_funcs: dict[str, str] = {}

    # classes
    for m in _RE_CLASS.finditer(source):
        name = m.group(1)
        base = m.group(2)
        class_id = _node_id(fpath, name)
        graph.add_node(GraphNode(
            id=class_id,
            type=NodeType.CLASS,
            name=name,
            path=fpath,
            label=name,
            language="javascript",
            base_classes=[base] if base else [],
        ))
        graph.add_edge(GraphEdge(source=file_id, target=class_id, type=EdgeType.CONTAINS))

    # functions / arrows
    for m in _RE_FUNC.finditer(source):
        name = m.group(1) or m.group(3) or m.group(5)
        if not name or name in ("if", "for", "while", "switch", "catch"):
            continue
        func_id = _node_id(fpath, file_id, name)
        raw_params = m.group(2) or m.group(4) or m.group(6) or ""
        params = [
            {"name": p.strip().split(":")[0].strip(), "type": None, "default": None}
            for p in raw_params.split(",") if p.strip()
        ]
        graph.add_node(GraphNode(
            id=func_id,
            type=NodeType.FUNCTION,
            name=name,
            path=fpath,
            label=name,
            language="javascript",
            parameters=params,
        ))
        graph.add_edge(GraphEdge(source=file_id, target=func_id, type=EdgeType.CONTAINS))
        all_funcs[name] = func_id

    # calls (best-effort)
    called = {m.group(1) for m in _RE_CALL.finditer(source)}
    for func_name, func_id in all_funcs.items():
        for called_name in called:
            if called_name in all_funcs and called_name != func_name:
                graph.add_edge(GraphEdge(
                    source=func_id,
                    target=all_funcs[called_name],
                    type=EdgeType.CALLS,
                    label=f"calls {called_name}",
                ))


# ─────────────────────────────────────────────
# Tree-sitter based parser
# ─────────────────────────────────────────────

def _ts_find_all(node, types):
    """Yield all descendant nodes matching any of the given types."""
    if node.type in types:
        yield node
    for child in node.children:
        yield from _ts_find_all(child, types)


def _ts_get_text(node, source_bytes: bytes) -> str:
    return source_bytes[node.start_byte:node.end_byte].decode("utf-8", errors="replace")


def _ts_find_first(node, *types):
    for child in node.children:
        if child.type in types:
            return child
    return None


def _ts_parse(source: str, file_id: str, fpath: str, graph: Graph, lang):
    parser = TSParser(lang)
    source_bytes = source.encode("utf-8")
    tree = parser.parse(source_bytes)
    root = tree.root_node

    # Imports
    imports = []
    for imp_node in _ts_find_all(root, {"import_statement", "import_declaration"}):
        src = _ts_find_first(imp_node, "string", "string_fragment")
        if src:
            val = _ts_get_text(src, source_bytes).strip("'\"` ")
            imports.append(val)
    if file_id in graph.nodes:
        graph.nodes[file_id].imports = imports

    all_funcs: dict[str, str] = {}

    # Classes
    for cls_node in _ts_find_all(root, {"class_declaration", "class"}):
        name_node = _ts_find_first(cls_node, "type_identifier", "identifier")
        if not name_node:
            continue
        name = _ts_get_text(name_node, source_bytes)
        bases = []
        heritage = _ts_find_first(cls_node, "class_heritage")
        if heritage:
            for id_node in _ts_find_all(heritage, {"identifier", "type_identifier"}):
                bases.append(_ts_get_text(id_node, source_bytes))

        class_id = _node_id(fpath, name)
        graph.add_node(GraphNode(
            id=class_id,
            type=NodeType.CLASS,
            name=name,
            path=fpath,
            label=name,
            language="typescript" if fpath.endswith(".ts") or fpath.endswith(".tsx") else "javascript",
            line_start=cls_node.start_point[0] + 1,
            line_end=cls_node.end_point[0] + 1,
            base_classes=bases,
        ))
        graph.add_edge(GraphEdge(source=file_id, target=class_id, type=EdgeType.CONTAINS))

    # Functions
    func_types = {
        "function_declaration", "function", "arrow_function",
        "method_definition", "generator_function_declaration",
    }
    for func_node in _ts_find_all(root, func_types):
        name_node = _ts_find_first(func_node, "identifier", "property_identifier")
        if not name_node:
            # arrow function might be in a variable_declarator
            continue
        name = _ts_get_text(name_node, source_bytes)

        params = []
        params_node = _ts_find_first(func_node, "formal_parameters")
        if params_node:
            for p in _ts_find_all(params_node, {"identifier", "required_parameter", "optional_parameter"}):
                pname = _ts_get_text(p, source_bytes).split(":")[0].strip()
                if pname and pname not in ("(", ")", ","):
                    params.append({"name": pname, "type": None, "default": None})

        func_id = _node_id(fpath, file_id, name)
        graph.add_node(GraphNode(
            id=func_id,
            type=NodeType.FUNCTION,
            name=name,
            path=fpath,
            label=name,
            language="typescript" if fpath.endswith((".ts", ".tsx")) else "javascript",
            line_start=func_node.start_point[0] + 1,
            line_end=func_node.end_point[0] + 1,
            parameters=params,
        ))
        graph.add_edge(GraphEdge(source=file_id, target=func_id, type=EdgeType.CONTAINS))
        all_funcs[name] = func_id

    # Call edges
    for call in _ts_find_all(root, {"call_expression"}):
        func_part = call.children[0] if call.children else None
        if func_part and func_part.type in {"identifier", "member_expression"}:
            called = _ts_get_text(func_part, source_bytes).split(".")[-1]
            if called in all_funcs:
                # find enclosing function
                pass  # skip for now — cross-function call resolution would need parent tracking


class JsParser:
    EXTENSIONS = {".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs"}

    def __init__(self, root: str):
        self.root = str(Path(root).resolve())

    def parse_into(self, graph: Graph):
        for dirpath, dirnames, filenames in os.walk(self.root):
            dirnames[:] = [
                d for d in dirnames
                if not d.startswith(".") and d not in ("node_modules", "__pycache__", ".git", "dist", "build")
            ]
            for fname in filenames:
                if Path(fname).suffix in self.EXTENSIONS:
                    fpath = os.path.join(dirpath, fname)
                    self._parse_file(fpath, graph)

    def _parse_file(self, fpath: str, graph: Graph):
        rel = os.path.relpath(fpath, self.root)
        try:
            source = Path(fpath).read_text(encoding="utf-8", errors="replace")
        except OSError:
            return

        file_id = _node_id(fpath)
        folder_id = _node_id(os.path.dirname(fpath))

        graph.add_node(GraphNode(
            id=file_id,
            type=NodeType.FILE,
            name=os.path.basename(fpath),
            path=fpath,
            label=rel,
            language="typescript" if fpath.endswith((".ts", ".tsx")) else "javascript",
        ))
        if folder_id in graph.nodes:
            graph.add_edge(GraphEdge(source=folder_id, target=file_id, type=EdgeType.CONTAINS))

        ext = Path(fpath).suffix
        if _TREE_SITTER_OK:
            lang = TS_LANG if ext in (".ts",) else TSX_LANG if ext == ".tsx" else JS_LANG
            try:
                _ts_parse(source, file_id, fpath, graph, lang)
                return
            except Exception:
                pass  # fall through to regex

        _regex_parse(source, file_id, fpath, graph)
