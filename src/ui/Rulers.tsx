import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import type { Artboard } from "../core/types";
import type { View } from "../engine/view";
import { rulerStep, rulerTicks } from "../core/rulers";
import { fmtUnit, unitToPx, type Unit } from "../core/units";

/** 标尺条厚度（CSS px）：CanvasView 用它判断参考线是否被拖回标尺。 */
export const RULER_SIZE = 18;

interface Props {
  view: View;
  board: Artboard;
  /** 标尺条厚度（CSS px）。 */
  size?: number;
  /** 从标尺拖出参考线：松手时给出文档坐标。 */
  onCreateGuide?: (axis: "x" | "y", pos: number) => void;
  /** 文档单位：标尺刻度与数字随单位换算。 */
  unit?: Unit;
}

/** 覆盖在画布上的画板标尺；0 点取当前画板左上角。 */
export default function Rulers({ view, board, size = RULER_SIZE, onCreateGuide, unit = "px" }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [drag, setDrag] = useState<{ axis: "x" | "y"; pos: number } | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setBox((prev) => (Math.abs(prev.w - r.width) < 0.5 && Math.abs(prev.h - r.height) < 0.5 ? prev : { w: r.width, h: r.height }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv || box.w <= 0 || box.h <= 0) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.width = Math.round(box.w * dpr);
    cv.height = Math.round(box.h * dpr);
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, box.w, box.h);

    const css = getComputedStyle(cv);
    const surface = css.getPropertyValue("--surface").trim() || "#ffffff";
    const ink = css.getPropertyValue("--muted").trim() || "#6b7280";
    const line = css.getPropertyValue("--border").trim() || "#dcdfe4";

    ctx.fillStyle = surface;
    ctx.fillRect(0, 0, box.w, size);
    ctx.fillRect(0, size, size, box.h - size);

    ctx.strokeStyle = line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, size + 0.5); ctx.lineTo(box.w, size + 0.5);
    ctx.moveTo(size + 0.5, 0); ctx.lineTo(size + 0.5, box.h);
    ctx.stroke();

    const ppx = unitToPx(unit);
    const step = rulerStep(view.zoom, 60, ppx);
    const font = `9.5px ui-sans-serif, "Segoe UI", system-ui, sans-serif`;
    ctx.font = font;
    ctx.fillStyle = ink;
    ctx.strokeStyle = ink;

    const originX = board.x * view.zoom + view.panX;
    const originY = board.y * view.zoom + view.panY;

    const ticksX = rulerTicks(originX, size, box.w, step, view.zoom, ppx, unit);
    for (const t of ticksX) {
      const len = t.major ? size : 5;
      ctx.globalAlpha = t.major ? 0.9 : 0.55;
      ctx.beginPath();
      ctx.moveTo(Math.round(t.pos) + 0.5, size - len);
      ctx.lineTo(Math.round(t.pos) + 0.5, size);
      ctx.stroke();
      if (t.major && t.pos >= size + 8) {
        ctx.globalAlpha = 0.85;
        ctx.fillText(t.label, Math.round(t.pos) + 3, 10);
      }
    }

    const ticksY = rulerTicks(originY, size, box.h, step, view.zoom, ppx, unit);
    for (const t of ticksY) {
      const len = t.major ? size : 5;
      ctx.globalAlpha = t.major ? 0.9 : 0.55;
      ctx.beginPath();
      ctx.moveTo(size - len, Math.round(t.pos) + 0.5);
      ctx.lineTo(size, Math.round(t.pos) + 0.5);
      ctx.stroke();
      if (t.major && t.pos >= size + 10) {
        ctx.globalAlpha = 0.85;
        ctx.save();
        ctx.translate(3, Math.round(t.pos) - 3);
        ctx.fillText(t.label, 0, 0);
        ctx.restore();
      }
    }

    ctx.globalAlpha = 1;
    ctx.fillStyle = surface;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = line;
    ctx.strokeRect(0.5, 0.5, size, size);
    ctx.fillStyle = ink;
    ctx.font = `9px ui-sans-serif, system-ui, sans-serif`;
    ctx.fillText(unit, 4, 12);
  }, [view, board.x, board.y, box.w, box.h, size, unit]);

  const beginDrag = (axis: "x" | "y") => (e: RPointerEvent<HTMLDivElement>) => {
    if (!onCreateGuide) return;
    const box = wrapRef.current?.getBoundingClientRect();
    if (!box) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDrag({ axis, pos: axis === "x" ? e.clientX - box.left : e.clientY - box.top });
  };
  const moveDrag = (e: RPointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    const box = wrapRef.current?.getBoundingClientRect();
    if (!box) return;
    setDrag({ ...drag, pos: drag.axis === "x" ? e.clientX - box.left : e.clientY - box.top });
  };
  const endDrag = (e: RPointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    const box = wrapRef.current?.getBoundingClientRect();
    const st = drag;
    setDrag(null);
    if (!box || !onCreateGuide) return;
    const raw = st.axis === "x" ? e.clientX - box.left : e.clientY - box.top;
    const docPos = st.axis === "x" ? (raw - view.panX) / view.zoom : (raw - view.panY) / view.zoom;
    if (Number.isFinite(docPos)) onCreateGuide(st.axis, docPos);
  };

  return (
    <div ref={wrapRef} className={"cv-rulers" + (drag ? " is-dragging" : "")} aria-hidden>
      <div
        className="cv-ruler-bar is-top"
        style={{ height: size }}
        title="从这里拖出水平参考线"
        onPointerDown={beginDrag("y")}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={() => setDrag(null)}
      />
      <div
        className="cv-ruler-bar is-left"
        style={{ width: size, top: size }}
        title="从这里拖出垂直参考线"
        onPointerDown={beginDrag("x")}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={() => setDrag(null)}
      />
      <canvas ref={canvasRef} style={{ width: box.w || "100%", height: box.h || "100%" }} />
      {drag && (
        <span
          className="cv-ruler-tip num"
          style={drag.axis === "x" ? { left: drag.pos, top: size + 4 } : { top: drag.pos, left: size + 4 }}
        >
          {fmtUnit(drag.axis === "x" ? (drag.pos - view.panX) / view.zoom : (drag.pos - view.panY) / view.zoom, unit)}
        </span>
      )}
    </div>
  );
}
