"""
Orchestrates parsing of a codebase directory and builds the Graph model.
"""
import os
from pathlib import Path

from .models import Graph
from .parsers.python_parser import PythonParser
from .parsers.js_parser import JsParser


# File extensions that each parser handles
PYTHON_EXTS = {".py"}
JS_EXTS = {".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs"}


def build_graph(root: str) -> Graph:
    """
    Parse a directory and return a populated Graph.

    Args:
        root: Absolute path to the codebase root directory.
    """
    root = str(Path(root).resolve())
    graph = Graph()

    # Determine which parsers to run based on what's in the directory
    has_python = _has_ext(root, PYTHON_EXTS)
    has_js = _has_ext(root, JS_EXTS)

    if has_python:
        PythonParser(root).parse_into(graph)

    if has_js:
        JsParser(root).parse_into(graph)

    # If neither detected, try Python as default
    if not has_python and not has_js:
        PythonParser(root).parse_into(graph)

    return graph


def _has_ext(root: str, extensions: set) -> bool:
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [
            d for d in dirnames
            if not d.startswith(".") and d not in ("node_modules", "__pycache__", ".git", "dist", "build")
        ]
        for fname in filenames:
            if Path(fname).suffix in extensions:
                return True
    return False
