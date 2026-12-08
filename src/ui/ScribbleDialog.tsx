import { useEffect, useRef, useState } from "react";
import FloatingWindow from "./FloatingWindow";
import {
  SCRIBBLE_DIRECTIONS,
  defaultScribble,
  normalizeScribble,
  scribbleCanvas,
  scribblePreview,
  type ScribbleDirection,
  type ScribbleEffect,
} from "../core/scribble";
import "./ScribbleDialog.css";

interface Props {
  initial?: ScribbleEffect | null;
  count: number;
  onApply: (fx: ScribbleEffect) => void;
  onClose: () => void;
}

/** 效果 > 风格化 > 涂抹：角度、路径重叠、变化、描边宽度、曲线方向，预览跑同一套画线。 */
export default function ScribbleDialog({ initial, count, onApply, onClose }: Props) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const start = normalizeScribble(initial ?? defaultScribble());
  const [angle, setAngle] = useState(start.angle);
  const [overlap, setOverlap] = useState(start.overlap);
  const [variation, setVariation] = useState(start.variation);
  const [width, setWidth] = useState(start.width);
  const [direction, setDirection] = useState<ScribbleDirection>(start.direction);
  const submitRef = useRef<() => void>(() => {});
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        submitRef.current();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  const current = normalizeScribble({ kind: "scribble", angle, overlap, variation, width, direction });
  const submit = () => {
    onApply(current);
    closeRef.current();
  };
  submitRef.current = submit;

  useEffect(() => {
    const out = canvasRef.current;
    if (!out) return;
    const w = out.width;
    const h = out.height;
    const base = document.createElement("canvas");
    base.width = w;
    base.height = h;
    const c = base.getContext("2d");
    if (!c) return;
    const grd = c.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, "#2d6cff");
    grd.addColorStop(1, "#7fb2ff");
    c.fillStyle = grd;
    c.beginPath();
    c.roundRect(w / 2 - 52, h / 2 - 40, 104, 80, 18);
    c.fill();
    scribbleCanvas(base, out, current, 2.2);
  }, [current]);

  return (
    <FloatingWindow
      title="涂抹"
      subtitle={`应用到 ${count} 个对象`}
      className="scribble-win"
      width={430}
      minWidth={370}
      onClose={onClose}
      footer={
        <>
          <span className="scribble-foot-note">{scribblePreview(current)}</span>
          <button type="button" className="btn btn-ghost" onClick={onClose}>取消</button>
          <button type="button" className="btn btn-primary" onClick={submit}>确定</button>
        </>
      }
    >
      <div className="scribble-body">
        <label className="scribble-field">
          <span>角度</span>
          <span className="scribble-num-row">
            <input id="sc-angle" type="range" min={0} max={180} step={1} value={angle} onChange={(e) => setAngle(Number(e.target.value))} />
            <input id="sc-angle-num" className="num" type="number" min={0} max={180} step={1} value={angle} onChange={(e) => setAngle(Number(e.target.value))} />
          </span>
        </label>

        <label className="scribble-field">
          <span>路径重叠</span>
          <span className="scribble-num-row">
            <input id="sc-overlap" type="range" min={-50} max={50} step={1} value={overlap} onChange={(e) => setOverlap(Number(e.target.value))} />
            <input id="sc-overlap-num" className="num" type="number" min={-50} max={50} step={1} value={overlap} onChange={(e) => setOverlap(Number(e.target.value))} />
          </span>
        </label>

        <label className="scribble-field">
          <span>变化</span>
          <span className="scribble-num-row">
            <input id="sc-variation" type="range" min={1} max={15} step={1} value={variation} onChange={(e) => setVariation(Number(e.target.value))} />
            <input id="sc-variation-num" className="num" type="number" min={1} max={15} step={1} value={variation} onChange={(e) => setVariation(Number(e.target.value))} />
          </span>
        </label>

        <label className="scribble-field">
          <span>描边宽度</span>
          <span className="scribble-num-row">
            <input id="sc-width" type="range" min={0.5} max={10} step={0.5} value={width} onChange={(e) => setWidth(Number(e.target.value))} />
            <input id="sc-width-num" className="num" type="number" min={0.5} max={10} step={0.5} value={width} onChange={(e) => setWidth(Number(e.target.value))} />
          </span>
        </label>

        <div className="scribble-field">
          <span>曲线方向</span>
          <div className="scribble-dirs" role="group" aria-label="曲线方向">
            {SCRIBBLE_DIRECTIONS.map(([id, label]) => (
              <button
                key={id}
                id={`sc-d-${id}`}
                type="button"
                className={`scribble-dir${direction === id ? " is-on" : ""}`}
                aria-pressed={direction === id}
                onClick={() => setDirection(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="scribble-preview-wrap">
          <span className="scribble-preview-label">预览</span>
          <div className="scribble-preview" id="sc-preview">
            <canvas ref={canvasRef} width={150} height={84} />
          </div>
          <p className="scribble-note">
            填充换成手绘乱线：角度转方向、变化放大抖动、宽度定笔粗；路径重叠取负值时线会冒出轮廓。SVG / PDF 导出保留原图。
          </p>
        </div>
      </div>
    </FloatingWindow>
  );
}
