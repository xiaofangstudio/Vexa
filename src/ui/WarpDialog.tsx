import { useEffect, useRef, useState } from "react";
import { WARP_LABELS, defaultWarp, type WarpOptions, type WarpStyle } from "../core/warp";
import "./WarpDialog.css";

interface Props {
  count: number;
  onApply: (opt: WarpOptions) => void;
  onClose: () => void;
}

export default function WarpDialog({ count, onApply, onClose }: Props) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const [opt, setOpt] = useState<WarpOptions>(defaultWarp());
  const submitRef = useRef<() => void>(() => {});
  const submit = () => {
    onApply(opt);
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
      <div className="modal warp-modal" role="dialog" aria-modal aria-labelledby="warp-title">
        <div className="modal-head">
          <h3 id="warp-title">用变形建立</h3>
          <span className="warp-sub">应用到 {count} 个路径</span>
        </div>
        <div className="modal-body warp-body">
          <div className="warp-field">
            <span className="warp-label">样式</span>
            <div className="warp-styles">
              {WARP_LABELS.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  id={`warp-${id}`}
                  className={"chip" + (opt.style === id ? " is-on" : "")}
                  onClick={() => set({ style: id as WarpStyle })}
                >{label}</button>
              ))}
            </div>
          </div>

          <label className="warp-slider">
            <span className="warp-label">弯曲</span>
            <input id="warp-bend" type="range" min={-100} max={100} step={1} value={opt.bend}
              onChange={(e) => set({ bend: Number(e.target.value) })} />
            <input id="warp-bend-num" className="warp-num num" type="number" min={-100} max={100} value={opt.bend}
              onChange={(e) => set({ bend: Number(e.target.value) })} />
          </label>
          <label className="warp-slider">
            <span className="warp-label">水平扭曲</span>
            <input id="warp-disth" type="range" min={-100} max={100} step={1} value={opt.distH}
              onChange={(e) => set({ distH: Number(e.target.value) })} />
            <input id="warp-disth-num" className="warp-num num" type="number" min={-100} max={100} value={opt.distH}
              onChange={(e) => set({ distH: Number(e.target.value) })} />
          </label>
          <label className="warp-slider">
            <span className="warp-label">垂直扭曲</span>
            <input id="warp-distv" type="range" min={-100} max={100} step={1} value={opt.distV}
              onChange={(e) => set({ distV: Number(e.target.value) })} />
            <input id="warp-distv-num" className="warp-num num" type="number" min={-100} max={100} value={opt.distV}
              onChange={(e) => set({ distV: Number(e.target.value) })} />
          </label>

          <p className="warp-note">确定后按选区整体包围盒把锚点与手柄写死；文字、位图、符号会被跳过，可用撤销回退。</p>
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
