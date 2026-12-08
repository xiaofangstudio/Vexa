import { useEffect, useRef, useState } from "react";
import FloatingWindow from "./FloatingWindow";
import {
  RADIAL_METHODS,
  RADIAL_QUALITIES,
  defaultRadialBlur,
  normalizeRadialBlur,
  radialBlurCanvas,
  radialPreview,
  type RadialBlurEffect,
  type RadialMethod,
  type RadialQuality,
} from "../core/radialBlur";
import "./RadialBlurDialog.css";

interface Props {
  initial?: RadialBlurEffect | null;
  count: number;
  onApply: (fx: RadialBlurEffect) => void;
  onClose: () => void;
}

/** 效果 > 模糊 > 径向模糊：数量 + 旋转 / 缩放 + 品质，预览直接跑同一套采样。 */
export default function RadialBlurDialog({ initial, count, onApply, onClose }: Props) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const start = normalizeRadialBlur(initial ?? defaultRadialBlur());
  const [amount, setAmount] = useState(start.amount);
  const [method, setMethod] = useState<RadialMethod>(start.method);
  const [quality, setQuality] = useState<RadialQuality>(start.quality);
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

  const current = normalizeRadialBlur({ kind: "radialBlur", amount, method, quality });
  const submit = () => {
    onApply(current);
    closeRef.current();
  };
  submitRef.current = submit;

  // 预览：画一个圆加一块方块，再用同一套径向模糊采样拉一遍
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
    c.arc(w / 2, h / 2 + 4, 34, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#ffd400";
    // 一圈短桨叶：旋转时能看出圆弧扇面，缩放时能看出往外蹿的射线
    for (let k = 0; k < 4; k++) {
      c.save();
      c.translate(w / 2, h / 2 + 4);
      c.rotate((k * Math.PI) / 2);
      c.beginPath();
      c.roundRect(32, -4, 26, 8, 4);
      c.fill();
      c.restore();
    }
    radialBlurCanvas(base, out, { x: w / 2, y: h / 2 + 4 }, current);
  }, [current]);

  return (
    <FloatingWindow
      title="径向模糊"
      subtitle={`应用到 ${count} 个对象`}
      className="radial-win"
      width={420}
      minWidth={360}
      onClose={onClose}
      footer={
        <>
          <span className="radial-foot-note">{radialPreview(current)}</span>
          <button type="button" className="btn btn-ghost" onClick={onClose}>取消</button>
          <button type="button" className="btn btn-primary" onClick={submit}>确定</button>
        </>
      }
    >
      <div className="radial-body">
        <label className="radial-field">
          <span>数量</span>
          <span className="radial-num-row">
            <input
              id="rb-amount"
              type="range"
              min={0}
              max={100}
              step={1}
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
            />
            <input
              id="rb-amount-num"
              className="num"
              type="number"
              min={0}
              max={100}
              step={1}
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
            />
          </span>
        </label>

        <div className="radial-field">
          <span>模糊方法</span>
          <div className="radial-methods" role="group" aria-label="模糊方法">
            {RADIAL_METHODS.map(([id, label]) => (
              <button
                key={id}
                id={`rb-m-${id}`}
                type="button"
                className={`radial-method${method === id ? " is-on" : ""}`}
                aria-pressed={method === id}
                onClick={() => setMethod(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <label className="radial-field">
          <span>品质</span>
          <select id="rb-quality" className="radial-select" value={quality} onChange={(e) => setQuality(e.target.value as RadialQuality)}>
            {RADIAL_QUALITIES.map(([id, label]) => (
              <option key={id} value={id}>{label}</option>
            ))}
          </select>
        </label>

        <div className="radial-preview-wrap">
          <span className="radial-preview-label">预览</span>
          <div className="radial-preview" id="rb-preview">
            <canvas ref={canvasRef} width={168} height={112} />
          </div>
          <p className="radial-note">
            绕对象包围盒中心：旋转把像素沿圆弧拉出拖影，缩放沿射线往外拖。品质越高采样越密、越慢。
            SVG / PDF 是矢量格式，导出保留原图。
          </p>
        </div>
      </div>
    </FloatingWindow>
  );
}
