import { useEffect, useRef, useState } from "react";
import { WARP_LABELS, type WarpOptions, type WarpStyle } from "../core/warp";
import type { WarpEffect } from "../core/effects";
import "./WarpDialog.css";

interface Props {
  /** 选区里可变形（路径/组内路径）的对象数 */
  count: number;
  /** 已有变形效果时回填，用于「编辑变形」 */
  initial: WarpEffect | null;
  onApply: (fx: WarpEffect) => void;
  onClose: () => void;
}

/** 效果 > 变形：非破坏版本。参数存在对象上，画布/导出时才折几何，可随时改回来。 */
export default function WarpEffectDialog({ count, initial, onApply, onClose }: Props) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const [opt, setOpt] = useState<WarpEffect>(
    initial ?? { kind: "warp", style: "arc", bend: 50, distH: 0, distV: 0 },
  );
  const submitRef = useRef<() => void>(() => {});
  const submit = () => {
    onApply({ ...opt, kind: "warp", bend: clamp(opt.bend), distH: clamp(opt.distH), distV: clamp(opt.distV) });
    closeRef.current();
  };
  submitRef.current = submit;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeRef.current();
      } else if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        submitRef.current();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  const set = (patch: Partial<WarpOptions>) => setOpt((prev) => ({ ...prev, ...patch }));

  return (
    <div className="modal-mask" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal warp-modal" role="dialog" aria-modal aria-labelledby="warpeffect-title">
        <div className="modal-head">
          <h3 id="warpeffect-title">变形</h3>
          <span className="warp-sub">效果 · 应用于 {count} 个对象</span>
        </div>
        <div className="modal-body warp-body">
          <div className="warp-field">
            <span className="warp-label">样式</span>
            <div className="warp-styles">
              {WARP_LABELS.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  id={`warpef-${id}`}
                  className={"chip" + (opt.style === id ? " is-on" : "")}
                  onClick={() => set({ style: id as WarpStyle })}
                >{label}</button>
              ))}
            </div>
          </div>

          <label className="warp-slider">
            <span className="warp-label">弯曲</span>
            <input id="warpef-bend" type="range" min={-100} max={100} step={1} value={opt.bend}
              onChange={(e) => set({ bend: Number(e.target.value) })} />
            <input id="warpef-bend-num" className="warp-num num" type="number" min={-100} max={100} value={opt.bend}
              onChange={(e) => set({ bend: Number(e.target.value) })} />
          </label>
          <label className="warp-slider">
            <span className="warp-label">水平扭曲</span>
            <input id="warpef-disth" type="range" min={-100} max={100} step={1} value={opt.distH}
              onChange={(e) => set({ distH: Number(e.target.value) })} />
            <input id="warpef-disth-num" className="warp-num num" type="number" min={-100} max={100} value={opt.distH}
              onChange={(e) => set({ distH: Number(e.target.value) })} />
          </label>
          <label className="warp-slider">
            <span className="warp-label">垂直扭曲</span>
            <input id="warpef-distv" type="range" min={-100} max={100} step={1} value={opt.distV}
              onChange={(e) => set({ distV: Number(e.target.value) })} />
            <input id="warpef-distv-num" className="warp-num num" type="number" min={-100} max={100} value={opt.distV}
              onChange={(e) => set({ distV: Number(e.target.value) })} />
          </label>

          <p className="warp-note">非破坏：只改显示与导出，原路径的锚点不动；改完可再次打开本弹窗调整，或「清除效果」还原。</p>
        </div>
        <div className="modal-foot">
          <span className="warp-preview">
            {WARP_LABELS.find(([id]) => id === opt.style)?.[1]} · 弯曲 {opt.bend} · 扭曲 {opt.distH}/{opt.distV}
          </span>
          <button type="button" className="btn btn-ghost" onClick={onClose}>取消</button>
          <button type="button" className="btn btn-primary" onClick={submit}>确定</button>
        </div>
      </div>
    </div>
  );
}

function clamp(n: number): number {
  const v = Number.isFinite(n) ? n : 0;
  return Math.min(100, Math.max(-100, v));
}
