import { useEffect, useRef, useState } from "react";
import FloatingWindow from "./FloatingWindow";
import { CUTOUT_MAX_LEVELS, CUTOUT_MIN_LEVELS, cutoutCanvas, cutoutPreview, defaultCutout, normalizeCutout, type CutoutEffect } from "../core/cutout";
import "./CutoutDialog.css";

interface Props {
  initial?: CutoutEffect | null;
  count: number;
  onApply: (fx: CutoutEffect) => void;
  onClose: () => void;
}

/** 效果 > 艺术效果 > 木刻：色阶数与边缘简化，预览就是同一套压色阶。 */
export default function CutoutDialog({ initial, count, onApply, onClose }: Props) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const start = normalizeCutout(initial ?? defaultCutout());
  const [levels, setLevels] = useState(start.levels);
  const [simplify, setSimplify] = useState(start.simplify);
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

  const current = normalizeCutout({ kind: "cutout", levels, simplify });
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
    grd.addColorStop(0.55, "#79c8ff");
    grd.addColorStop(1, "#ffd400");
    c.fillStyle = grd;
    c.beginPath();
    c.arc(w / 2 - 24, h / 2 + 6, 36, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#ff8a3d";
    c.beginPath();
    c.roundRect(w / 2 + 16, h / 2 - 34, 46, 30, 8);
    c.fill();
    cutoutCanvas(base, out, current, 2.4);
  }, [current]);

  return (
    <FloatingWindow
      title="木刻"
      subtitle={`应用到 ${count} 个对象`}
      className="cutout-win"
      width={420}
      minWidth={360}
      onClose={onClose}
      footer={
        <>
          <span className="cutout-foot-note">{cutoutPreview(current)}</span>
          <button type="button" className="btn btn-ghost" onClick={onClose}>取消</button>
          <button type="button" className="btn btn-primary" onClick={submit}>确定</button>
        </>
      }
    >
      <div className="cutout-body">
        <label className="cutout-field">
          <span>色阶数</span>
          <span className="cutout-num-row">
            <input id="co-levels" type="range" min={CUTOUT_MIN_LEVELS} max={CUTOUT_MAX_LEVELS} step={1} value={levels} onChange={(e) => setLevels(Number(e.target.value))} />
            <input id="co-levels-num" className="num" type="number" min={CUTOUT_MIN_LEVELS} max={CUTOUT_MAX_LEVELS} step={1} value={levels} onChange={(e) => setLevels(Number(e.target.value))} />
          </span>
        </label>

        <label className="cutout-field">
          <span>边缘简化</span>
          <span className="cutout-num-row">
            <input id="co-simplify" type="range" min={0} max={10} step={1} value={simplify} onChange={(e) => setSimplify(Number(e.target.value))} />
            <input id="co-simplify-num" className="num" type="number" min={0} max={10} step={1} value={simplify} onChange={(e) => setSimplify(Number(e.target.value))} />
          </span>
        </label>

        <div className="cutout-preview-wrap">
          <span className="cutout-preview-label">预览</span>
          <div className="cutout-preview" id="co-preview">
            <canvas ref={canvasRef} width={168} height={112} />
          </div>
          <p className="cutout-note">
            边缘简化先把色块交界糊平，再把三个通道各压到指定色阶：色阶越少块面越大越像套色木刻。渐变会变成一圈圈色带。
            SVG / PDF 是矢量格式，导出保留原图。
          </p>
        </div>
      </div>
    </FloatingWindow>
  );
}
