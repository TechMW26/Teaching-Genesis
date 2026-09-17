"use client";
import { useEffect, useRef, useState } from "react";
type Tool = "pointer" | "pen" | "pencil" | "eraser";
type Stroke = { tool: Tool; points: { x: number; y: number }[] };
export function BoardAnnotations({
  onHold,
  onResume,
}: {
  onHold: () => void;
  onResume: () => void;
}) {
  const [tool, setTool] = useState<Tool>("pointer");
  const canvas = useRef<HTMLCanvasElement>(null),
    strokes = useRef<Stroke[]>([]),
    active = useRef<number | null>(null);
  const redraw = () => {
    const c = canvas.current,
      ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    for (const s of strokes.current) {
      ctx.globalCompositeOperation =
        s.tool === "eraser" ? "destination-out" : "source-over";
      ctx.globalAlpha = s.tool === "pencil" ? 0.55 : 1;
      ctx.strokeStyle = "#fff9dd";
      ctx.lineWidth =
        (s.tool === "eraser" ? 24 : s.tool === "pencil" ? 1.5 : 3) *
        devicePixelRatio;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      s.points.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.x * c.width, p.y * c.height);
        else ctx.lineTo(p.x * c.width, p.y * c.height);
      });
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  };
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const observer = new ResizeObserver(() => {
      c.width = Math.round(c.clientWidth * devicePixelRatio);
      c.height = Math.round(c.clientHeight * devicePixelRatio);
      redraw();
    });
    observer.observe(c);
    return () => observer.disconnect();
  }, []);
  const point = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
      y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)),
    };
  };
  return (
    <>
      <canvas
        ref={canvas}
        className="board-ink"
        aria-label="Manual annotation canvas"
        style={{
          pointerEvents: tool === "pointer" ? "none" : "auto",
          touchAction: "none",
        }}
        onPointerDown={(e) => {
          if (tool === "pointer" || active.current !== null) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          active.current = e.pointerId;
          const p = point(e);
          if (strokes.current.length >= 200) strokes.current.shift();
          strokes.current.push({
            tool,
            points: [p, { x: p.x + 0.0001, y: p.y }],
          });
          redraw();
        }}
        onPointerMove={(e) => {
          if (active.current !== e.pointerId) return;
          const s = strokes.current.at(-1);
          if (s && s.points.length < 2000) {
            s.points.push(point(e));
            redraw();
          }
        }}
        onPointerUp={() => {
          active.current = null;
        }}
        onPointerCancel={() => {
          active.current = null;
        }}
      />
      <nav className="board-tools" aria-label="Annotation tools">
        {(["pen", "pencil", "eraser"] as Tool[]).map((t) => (
          <button
            key={t}
            aria-label={t}
            aria-pressed={tool === t}
            title={
              t === "eraser" ? "Erase manual annotations" : `Annotate with ${t}`
            }
            onClick={() => {
              onHold();
              setTool(t);
            }}
          >
            {t === "pen" ? "✒" : t === "pencil" ? "✎" : "▱"}
            <span>{t}</span>
          </button>
        ))}
        <button
          onClick={() => {
            strokes.current.pop();
            redraw();
          }}
          aria-label="Undo annotation"
        >
          ↶
        </button>
        <button
          onClick={() => {
            strokes.current = [];
            redraw();
          }}
          aria-label="Clear annotations"
        >
          Clear
        </button>
        <button
          aria-pressed={tool === "pointer"}
          onClick={() => {
            active.current = null;
            setTool("pointer");
            onResume();
            strokes.current = [];
            redraw();
          }}
        >
          Resume teacher
        </button>
      </nav>
    </>
  );
}
