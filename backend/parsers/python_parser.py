"""
Python codebase parser using the built-in `ast` module.
Extracts: modules, classes, functions, imports, calls, inheritance.
"""
import ast
import os
from pathlib import Path
from typing import Optional

from ..models import Graph, GraphNode, GraphEdge, NodeType, EdgeType


def _node_id(path: str, *parts: str) -> str:
    """Generate a stable node ID from path + optional sub-parts."""
    base = path.replace(os.sep, "/").replace("/", "__").replace(".", "_")
    if parts:
        return base + "::" + "::".join(str(p) for p in parts)
    return base


def _get_docstring(node: ast.AST) -> Optional[str]:
    if (
        isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef, ast.Module))
        and node.body
        and isinstance(node.body[0], ast.Expr)
        and isinstance(node.body[0].value, ast.Constant)
        and isinstance(node.body[0].value.value, str)
    ):
        return node.body[0].value.value.strip()
    return None


def _extract_annotation(annotation: Optional[ast.expr]) -> Optional[str]:
    if annotation is None:
        return None
    try:
        return ast.unparse(annotation)
    except Exception:
        return None


def _extract_call_name(call: ast.Call) -> Optional[str]:
    """Extract the name of a function being called."""
    func = call.func
    if isinstance(func, ast.Name):
        return func.id
    elif isinstance(func, ast.Attribute):
        return func.attr
    return None


class CallVisitor(ast.NodeVisitor):
    """Visits a function body and collects all function calls."""
    def __init__(self):
        self.calls: list[str] = []

    def visit_Call(self, node: ast.Call):
        name = _extract_call_name(node)
        if name:
            self.calls.append(name)
        self.generic_visit(node)


class PythonParser:
    def __init__(self, root: str):
        self.root = str(Path(root).resolve())

    def parse_into(self, graph: Graph):
        """Walk the root directory and parse all .py files."""
        self._add_folder_nodes(graph)
        for dirpath, dirnames, filenames in os.walk(self.root):
            # skip hidden dirs and common noise
            dirnames[:] = [
                d for d in dirnames
                if not d.startswith(".") and d not in ("__pycache__", "node_modules", ".git")
            ]
            for fname in filenames:
                if fname.endswith(".py"):
                    fpath = os.path.join(dirpath, fname)
                    self._parse_file(fpath, graph)

    def _add_folder_nodes(self, graph: Graph):
        root_path = Path(self.root)
        # Add root folder
        root_id = _node_id(str(root_path))
        graph.add_node(GraphNode(
            id=root_id,
            type=NodeType.FOLDER,
            name=root_path.name,
            path=str(root_path),
            label=root_path.name,
        ))
        # Walk and add subfolders
        for dirpath, dirnames, _ in os.walk(self.root):
            dirnames[:] = [
                d for d in dirnames
                if not d.startswith(".") and d not in ("__pycache__", "node_modules", ".git")
            ]
            for dname in dirnames:
                dpath = os.path.join(dirpath, dname)
                did = _node_id(dpath)
                parent_id = _node_id(dirpath)
                graph.add_node(GraphNode(
                    id=did,
                    type=NodeType.FOLDER,
                    name=dname,
                    path=dpath,
                    label=dname,
                ))
                if parent_id in graph.nodes:
                    graph.add_edge(GraphEdge(
                        source=parent_id, target=did, type=EdgeType.CONTAINS
                    ))

    def _parse_file(self, fpath: str, graph: Graph):
        rel = os.path.relpath(fpath, self.root)
        try:
            source = Path(fpath).read_text(encoding="utf-8", errors="replace")
            tree = ast.parse(source, filename=fpath)
        except SyntaxError:
            return

        file_id = _node_id(fpath)
        folder_id = _node_id(os.path.dirname(fpath))

        # ── file node ──
        imports = self._extract_imports(tree)
        graph.add_node(GraphNode(
            id=file_id,
            type=NodeType.FILE,
            name=os.path.basename(fpath),
            path=fpath,
            label=rel,
            language="python",
            docstring=_get_docstring(tree),
            imports=[i["module"] for i in imports],
        ))
        if folder_id in graph.nodes:
            graph.add_edge(GraphEdge(source=folder_id, target=file_id, type=EdgeType.CONTAINS))

        # ── import edges ──
        for imp in imports:
            mod_name = imp["module"]
            # Check if it's an internal module (file in the project)
            target_id = self._resolve_import(mod_name, fpath, graph)
            if target_id:
                graph.add_edge(GraphEdge(
                    source=file_id, target=target_id,
                    type=EdgeType.IMPORTS, label=mod_name,
                ))
            else:
                # External module — create a module node if not already there
                ext_id = f"ext::{mod_name}"
                if ext_id not in graph.nodes:
                    graph.add_node(GraphNode(
                        id=ext_id,
                        type=NodeType.MODULE,
                        name=mod_name,
                        path="",
                        label=mod_name,
                    ))
                graph.add_edge(GraphEdge(
                    source=file_id, target=ext_id,
                    type=EdgeType.IMPORTS, label=mod_name,
                ))

        # ── top-level classes & functions ──
        # We track all function names in the file for call resolution
        all_functions: dict[str, str] = {}  # name → node_id

        for node in ast.walk(tree):
            if isinstance(node, ast.ClassDef):
                self._parse_class(node, file_id, fpath, graph, all_functions, source)
            elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                # Only top-level (direct children of the module)
                if self._is_top_level(node, tree):
                    self._parse_function(node, file_id, fpath, graph, all_functions, source)

        # ── call edges ──
        self._resolve_calls(all_functions, graph)

    def _is_top_level(self, node: ast.AST, tree: ast.Module) -> bool:
        return node in tree.body

    def _parse_class(
        self, node: ast.ClassDef, file_id: str, fpath: str,
        graph: Graph, all_functions: dict, source: str
    ):
        class_id = _node_id(fpath, node.name)
        base_classes = []
        for base in node.bases:
            try:
                base_classes.append(ast.unparse(base))
            except Exception:
                pass

        graph.add_node(GraphNode(
            id=class_id,
            type=NodeType.CLASS,
            name=node.name,
            path=fpath,
            label=node.name,
            language="python",
            line_start=node.lineno,
            line_end=node.end_lineno,
            docstring=_get_docstring(node),
            base_classes=base_classes,
        ))
        graph.add_edge(GraphEdge(source=file_id, target=class_id, type=EdgeType.CONTAINS))

        # inheritance edges
        for base in base_classes:
            base_id = self._find_class_id(base, graph)
            if base_id:
                graph.add_edge(GraphEdge(
                    source=class_id, target=base_id,
                    type=EdgeType.INHERITS, label=f"extends {base}",
                ))

        # methods
        for item in node.body:
            if isinstance(item, (ast.FunctionDef, ast.AsyncFunctionDef)):
                self._parse_function(item, class_id, fpath, graph, all_functions, source,
                                     node_type=NodeType.METHOD)

    def _parse_function(
        self, node, parent_id: str, fpath: str,
        graph: Graph, all_functions: dict, source: str,
        node_type: NodeType = NodeType.FUNCTION
    ):
        func_id = _node_id(fpath, parent_id, node.name)
        params = []
        for arg in node.args.args:
            if arg.arg == "self":
                continue
            params.append({
                "name": arg.arg,
                "type": _extract_annotation(arg.annotation),
                "default": None,
            })
        # defaults (aligned to end of args)
        defaults = node.args.defaults
        offset = len(node.args.args) - len(defaults)
        for i, default in enumerate(defaults):
            idx = offset + i
            # adjust for self being skipped
            adjusted = idx - (1 if node.args.args and node.args.args[0].arg == "self" else 0)
            if 0 <= adjusted < len(params):
                try:
                    params[adjusted]["default"] = ast.unparse(default)
                except Exception:
                    pass

        return_type = _extract_annotation(node.returns)
        visitor = CallVisitor()
        visitor.visit(node)

        func_node = GraphNode(
            id=func_id,
            type=node_type,
            name=node.name,
            path=fpath,
            label=node.name,
            language="python",
            line_start=node.lineno,
            line_end=node.end_lineno,
            docstring=_get_docstring(node),
            parameters=params,
            return_type=return_type,
        )
        # store raw calls for resolution later
        func_node.__dict__["_raw_calls"] = visitor.calls

        graph.add_node(func_node)
        graph.add_edge(GraphEdge(source=parent_id, target=func_id, type=EdgeType.CONTAINS))
        all_functions[node.name] = func_id

    def _resolve_calls(self, all_functions: dict, graph: Graph):
        """Add call edges once all functions in the file are known."""
        for nid, node in graph.nodes.items():
            raw_calls = node.__dict__.get("_raw_calls", [])
            for called_name in raw_calls:
                if called_name in all_functions:
                    target_id = all_functions[called_name]
                    if target_id != nid:
                        graph.add_edge(GraphEdge(
                            source=nid, target=target_id,
                            type=EdgeType.CALLS, label=f"calls {called_name}",
                        ))

    def _extract_imports(self, tree: ast.Module) -> list[dict]:
        imports = []
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                for alias in node.names:
                    imports.append({"module": alias.name, "alias": alias.asname})
            elif isinstance(node, ast.ImportFrom):
                if node.module:
                    imports.append({
                        "module": node.module,
                        "names": [a.name for a in node.names],
                        "level": node.level,
                    })
        return imports

    def _resolve_import(self, module_name: str, from_file: str, graph: Graph) -> Optional[str]:
        """Try to find a graph node for an imported module within the project."""
        # Convert module.name → path/module/name.py
        parts = module_name.split(".")
        candidates = [
            os.path.join(self.root, *parts) + ".py",
            os.path.join(self.root, *parts, "__init__.py"),
        ]
        for c in candidates:
            cid = _node_id(c)
            if cid in graph.nodes:
                return cid
        return None

    def _find_class_id(self, class_name: str, graph: Graph) -> Optional[str]:
        """Find a class node by simple name."""
        for nid, node in graph.nodes.items():
            if node.type == NodeType.CLASS and node.name == class_name:
                return nid
        return None
