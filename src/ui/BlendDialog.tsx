import { useEffect, useRef, useState } from "react";
import { DEFAULT_BLEND_STEPS, MAX_BLEND_STEPS, MIN_BLEND_STEPS, clampBlendSteps } from "../core/blend";
import "./WarpDialog.css";

interface Props {
  /** make = 在两个对象之间新建混合；edit = 改已有混合的步数 */
  mode: "make" | "edit";
  /** make 时是参与混合的对象数，edit 时是过渡对象数 */
  count: number;
  initial: number;
  onApply: (steps: number) => void;
  onClose: () => void;
}

/** 对象 > 混合 > 建立混合 / 混合选项：只管步数，过渡形状由两个原对象插值而来。 */
export default function BlendDialog({ mode, count, initial, onApply, onClose }: Props) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const [steps, setSteps] = useState<number>(clampBlendSteps(initial || DEFAULT_BLEND_STEPS));
  const submitRef = useRef<() => void>(() => {});
  const submit = () => {
    onApply(clampBlendSteps(steps));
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

  const title = mode === "edit" ? "混合选项" : "建立混合";

  return (
    <div className="modal-mask" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal warp-modal" role="dialog" aria-modal aria-labelledby="blend-title">
        <div className="modal-head">
          <h3 id="blend-title">{title}</h3>
          <span className="warp-sub">
            {mode === "edit" ? `对象 · 当前 ${count} 个过渡对象` : `对象 · 在 ${count} 个形状之间插值`}
          </span>
        </div>
        <div className="modal-body warp-body">
          <label className="warp-slider">
            <span className="warp-label">步数</span>
            <input id="blend-steps" type="range" min={MIN_BLEND_STEPS} max={MAX_BLEND_STEPS} step={1} value={steps}
              onChange={(e) => setSteps(Number(e.target.value))} />
            <input id="blend-steps-num" className="warp-num num" type="number" min={MIN_BLEND_STEPS} max={MAX_BLEND_STEPS} value={steps}
              onChange={(e) => setSteps(Number(e.target.value))} />
          </label>
          <p className="warp-note">
            两个形状结构一致时按锚点直接插值，曲线原样保留；结构不同则各自按等弧长重采样后插值（过渡体是折线）。
            步数只影响中间生成几层，两端原对象不被改写。
          </p>
        </div>
        <div className="modal-foot">
          <span className="warp-preview">{steps} 个过渡对象</span>
          <button type="button" className="btn btn-ghost" onClick={onClose}>取消</button>
          <button type="button" className="btn btn-primary" onClick={submit}>确定</button>
        </div>
      </div>
    </div>
  );
}
