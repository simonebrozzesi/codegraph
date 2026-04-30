import React, { useEffect, useRef } from "react";
import cytoscape from "cytoscape";

const NODE_COLORS: Record<string, string> = {
  folder: "#f59e0b",
  file: "#3b82f6",
  class: "#8b5cf6",
  function: "#10b981",
  method: "#06b6d4",
  module: "#6b7280",
};

const MAP_W = 76;
const MAP_H = 44;

interface Props {
  cyRef: React.RefObject<cytoscape.Core | null>;
}

export function Minimap({ cyRef }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    let rafId: number | null = null;
    const ns = "http://www.w3.org/2000/svg";

    const render = () => {
      const cy = cyRef.current;
      if (!cy || !svg) return;

      const ext = cy.extent();
      if (ext.w === 0 || ext.h === 0) return;

      while (svg.firstChild) svg.removeChild(svg.firstChild);

      cy.nodes().forEach((n) => {
        const pos = n.position();
        const cx = ((pos.x - ext.x1) / ext.w) * MAP_W;
        const cy_coord = ((pos.y - ext.y1) / ext.h) * MAP_H;
        const circle = document.createElementNS(ns, "circle");
        circle.setAttribute("cx", String(Math.round(cx)));
        circle.setAttribute("cy", String(Math.round(cy_coord)));
        circle.setAttribute("r", "2");
        circle.setAttribute("fill", NODE_COLORS[n.data("type")] ?? "#6b7280");
        circle.setAttribute("opacity", "0.8");
        svg.appendChild(circle);
      });

      const pan = cy.pan();
      const zoom = cy.zoom();
      const container = cy.container();
      const cw = container ? container.clientWidth : 800;
      const ch = container ? container.clientHeight : 600;

      const vx = ((-pan.x / zoom - ext.x1) / ext.w) * MAP_W;
      const vy = ((-pan.y / zoom - ext.y1) / ext.h) * MAP_H;
      const vw = Math.min(MAP_W, (cw / zoom / ext.w) * MAP_W);
      const vh = Math.min(MAP_H, (ch / zoom / ext.h) * MAP_H);

      const rect = document.createElementNS(ns, "rect");
      rect.setAttribute("x", String(Math.max(0, Math.round(vx))));
      rect.setAttribute("y", String(Math.max(0, Math.round(vy))));
      rect.setAttribute("width", String(Math.round(vw)));
      rect.setAttribute("height", String(Math.round(vh)));
      rect.setAttribute("fill", "rgba(99,102,241,0.08)");
      rect.setAttribute("stroke", "rgba(99,102,241,0.6)");
      rect.setAttribute("stroke-width", "1");
      rect.setAttribute("rx", "2");
      svg.appendChild(rect);
    };

    const throttledRender = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        render();
        rafId = null;
      });
    };

    const interval = setInterval(() => {
      const cy = cyRef.current;
      if (!cy) return;
      clearInterval(interval);
      cy.on("render", throttledRender);
      throttledRender();
    }, 100);

    return () => {
      clearInterval(interval);
      if (rafId !== null) cancelAnimationFrame(rafId);
      const cy = cyRef.current;
      if (cy) cy.off("render", throttledRender);
    };
  }, [cyRef]);

  const handleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const cy = cyRef.current;
    if (!cy) return;
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const rect = svgEl.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    const ext = cy.extent();
    const gx = (clickX / MAP_W) * ext.w + ext.x1;
    const gy = (clickY / MAP_H) * ext.h + ext.y1;
    const zoom = cy.zoom();
    const container = cy.container();
    const cw = container ? container.clientWidth : 800;
    const ch = container ? container.clientHeight : 600;

    cy.animate({
      pan: { x: -gx * zoom + cw / 2, y: -gy * zoom + ch / 2 },
      duration: 200,
    } as cytoscape.AnimateOptions);
  };

  return (
    <div style={s.wrapper}>
      <div style={s.label}>mappa</div>
      <svg
        ref={svgRef}
        width={MAP_W}
        height={MAP_H}
        viewBox={`0 0 ${MAP_W} ${MAP_H}`}
        style={s.svg}
        onClick={handleClick}
      />
    </div>
  );
}

const s: Record<string, React.CSSProperties> = {
  wrapper: {
    position: "absolute", bottom: 10, right: 10,
    background: "rgba(20,24,38,0.9)", border: "1px solid #2d3a52",
    borderRadius: 5, overflow: "hidden", backdropFilter: "blur(4px)",
    zIndex: 50,
  },
  label: { fontSize: "0.5rem", color: "#4b5563", padding: "2px 5px" },
  svg: { display: "block", cursor: "crosshair" },
};
