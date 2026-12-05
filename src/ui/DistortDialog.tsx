import { useEffect, useRef, useState } from "react";
import type { DistortEffect } from "../core/effects";
import { DISTORT_LABELS, defaultDistort, describeDistort, normalizeDistort, type DistortStyle } from "../core/distort";
import FloatingWindow from "./FloatingWindow";
import "./WarpDialog.css";

interface Props {
  /** 选区里会被应用的对象数 */
  count: number;
  /** 打开时选中的样式 */
  style: DistortStyle;
  /** 已有扭曲效果时回填 */
  initial: DistortEffect | null;
  onApply: (fx: DistortEffect) => void;
  onClose: () => void;
}

const CORNER_LABELS = ["左上", "右上", "右下", "左下"];

/** 效果 > 扭曲和变换：五项共用一只浮窗，参数随样式切换。 */
export default function DistortDialog({ count, style, initial, onApply, onClose }: Props) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const [opt, setOpt] = useState<DistortEffect>(() => {
    if (initial) return { ...initial };
    const d = defaultDistort(style);
    return { kind: "distort", ...d };
  });
  const submitRef = useRef<() => void>(() => {});
  const submit = () => {
    const o = normalizeDistort(opt);
    onApply({ kind: "distort", ...o });
    closeRef.current();
  };
  submitRef.current = submit;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return;
      if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement) && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        submitRef.current();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  const set = (patch: Partial<DistortEffect>) => setOpt((prev) => ({ ...prev, ...patch }));
  const setCorner = (i: number, key: "x" | "y", value: number) => {
    const next = opt.corners.map((c, idx) => (idx === i ? { ...c, [key]: value } : c));
    setOpt((prev) => ({ ...prev, corners: next as DistortEffect["corners"] }));
  };

  const name = DISTORT_LABELS.find(([id]) => id === opt.style)?.[1] ?? opt.style;

  return (
    <FloatingWindow
      title={name}
      subtitle={`效果 > 扭曲和变换 · 应用于 ${count} 个对象`}
      className="warp-modal"
      width={520}
      onClose={onClose}
      footer={
        <>
          <span className="warp-preview">{describeDistort(opt)}</span>
          <button type="button" className="btn btn-ghost" onClick={onClose}>取消</button>
          <button type="button" className="btn btn-primary" onClick={submit}>确定</button>
        </>
      }
    >
      <div className="warp-body">
        <div className="warp-field">
          <span className="warp-label">样式</span>
          <div className="warp-styles dis-five">
            {DISTORT_LABELS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                id={`dis-style-${id}`}
                className={"chip" + (opt.style === id ? " is-on" : "")}
                onClick={() => set({ style: id as DistortStyle })}
              >{label}</button>
            ))}
          </div>
        </div>

        {opt.style === "pucker" && (
          <label className="warp-slider">
            <span className="warp-label">数量</span>
            <input id="dis-amount" type="range" min={-200} max={200} step={1} value={opt.amount}
              onChange={(e) => set({ amount: Number(e.target.value) })} />
            <input id="dis-amount-num" className="warp-num num" type="number" min={-200} max={200} value={opt.amount}
              onChange={(e) => set({ amount: Number(e.target.value) })} />
          </label>
        )}

        {opt.style === "twirl" && (
          <label className="warp-slider">
            <span className="warp-label">角度</span>
            <input id="dis-angle" type="range" min={-360} max={360} step={1} value={opt.angle}
              onChange={(e) => set({ angle: Number(e.target.value) })} />
            <input id="dis-angle-num" className="warp-num num" type="number" min={-360} max={360} value={opt.angle}
              onChange={(e) => set({ angle: Number(e.target.value) })} />
          </label>
        )}

        {(opt.style === "roughen" || opt.style === "zigzag") && (
          <>
            <label className="warp-slider">
              <span className="warp-label">大小</span>
              <input id="dis-size" type="range" min={0} max={100} step={1} value={opt.size}
                onChange={(e) => set({ size: Number(e.target.value) })} />
              <input id="dis-size-num" className="warp-num num" type="number" min={0} max={100} value={opt.size}
                onChange={(e) => set({ size: Number(e.target.value) })} />
            </label>
            {opt.style === "roughen" && (
              <label className="warp-slider">
                <span className="warp-label">细节</span>
                <input id="dis-detail" type="range" min={0} max={100} step={1} value={opt.detail}
                  onChange={(e) => set({ detail: Number(e.target.value) })} />
                <input id="dis-detail-num" className="warp-num num" type="number" min={0} max={100} value={opt.detail}
                  onChange={(e) => set({ detail: Number(e.target.value) })} />
              </label>
            )}
            {opt.style === "zigzag" && (
              <label className="warp-slider">
                <span className="warp-label">隆起</span>
                <input id="dis-ridges" type="range" min={1} max={100} step={1} value={opt.ridges}
                  onChange={(e) => set({ ridges: Number(e.target.value) })} />
                <input id="dis-ridges-num" className="warp-num num" type="number" min={1} max={100} value={opt.ridges}
                  onChange={(e) => set({ ridges: Number(e.target.value) })} />
              </label>
            )}
            <div className="warp-field">
              <span className="warp-label">点</span>
              <div className="warp-styles">
                <button type="button" id="dis-smooth" className={"chip" + (opt.smooth ? " is-on" : "")}
                  onClick={() => set({ smooth: true })}>平滑</button>
                <button type="button" id="dis-sharp" className={"chip" + (!opt.smooth ? " is-on" : "")}
                  onClick={() => set({ smooth: false })}>尖锐</button>
              </div>
            </div>
          </>
        )}

        {opt.style === "free" && (
          <div className="warp-field">
            <span className="warp-label">四角偏移（% 宽高）</span>
            <div className="dis-corners">
              {CORNER_LABELS.map((label, i) => (
                <div className="dis-corner" key={label}>
                  <span className="dis-corner-label">{label}</span>
                  <input id={`dis-c${i}x`} className="num" type="number" min={-200} max={200} value={opt.corners[i].x}
                    onChange={(e) => setCorner(i, "x", Number(e.target.value))} />
                  <input id={`dis-c${i}y`} className="num" type="number" min={-200} max={200} value={opt.corners[i].y}
                    onChange={(e) => setCorner(i, "y", Number(e.target.value))} />
                </div>
              ))}
            </div>
          </div>
        )}

        <p className="warp-note">非破坏：只改显示与导出，原路径的锚点不动；改完可再次打开本弹窗调整，或「清除效果」还原。</p>
      </div>
    </FloatingWindow>
  );
}
