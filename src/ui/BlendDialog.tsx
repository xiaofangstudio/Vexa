import { useEffect, useRef, useState } from "react";
import {
  DEFAULT_BLEND_DISTANCE,
  DEFAULT_BLEND_STEPS,
  MAX_BLEND_DISTANCE,
  MAX_BLEND_STEPS,
  MIN_BLEND_DISTANCE,
  MIN_BLEND_STEPS,
  clampBlendDistance,
  clampBlendSteps,
  type BlendSpacing,
} from "../core/blend";
import "./WarpDialog.css";

export interface BlendSettings {
  steps: number;
  spacing: BlendSpacing;
  distance: number;
}

interface Props {
  /** make = 在两个对象之间新建混合；edit = 改已有混合的间距 */
  mode: "make" | "edit";
  /** make 时是参与混合的对象数，edit 时是过渡对象数 */
  count: number;
  initial: BlendSettings;
  /** 「距离 / 平滑颜色」由两端现状折算出的过渡数量，交给属性面板外的核心算 */
  preview: (spacing: BlendSpacing, distance: number) => number;
  onApply: (v: BlendSettings) => void;
  onClose: () => void;
}

const SPACINGS: { id: BlendSpacing; label: string }[] = [
  { id: "smooth", label: "平滑颜色" },
  { id: "steps", label: "指定的步数" },
  { id: "distance", label: "指定的距离" },
];

/** 对象 > 混合 > 建立混合 / 混合选项：间距方式（平滑颜色 / 指定步数 / 指定距离）与对应参数。 */
export default function BlendDialog({ mode, count, initial, preview, onApply, onClose }: Props) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const [spacing, setSpacing] = useState<BlendSpacing>(initial.spacing);
  const [steps, setSteps] = useState<number>(clampBlendSteps(initial.steps || DEFAULT_BLEND_STEPS));
  const [distance, setDistance] = useState<number>(clampBlendDistance(initial.distance || DEFAULT_BLEND_DISTANCE));

  const effective = spacing === "steps" ? clampBlendSteps(steps) : preview(spacing, distance);
  const submitRef = useRef<() => void>(() => {});
  const submit = () => {
    onApply({ spacing, steps: clampBlendSteps(steps), distance: clampBlendDistance(distance) });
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
          <div className="warp-field">
            <span className="warp-label">间距</span>
            <div className="warp-styles" id="blend-spacing">
              {SPACINGS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={"chip" + (spacing === opt.id ? " is-on" : "")}
                  data-spacing={opt.id}
                  onClick={() => setSpacing(opt.id)}
                >{opt.label}</button>
              ))}
            </div>
          </div>
          <label className="warp-slider">
            <span className="warp-label">步数</span>
            <input id="blend-steps" type="range" min={MIN_BLEND_STEPS} max={MAX_BLEND_STEPS} step={1} value={steps}
              disabled={spacing !== "steps"}
              onChange={(e) => setSteps(Number(e.target.value))} />
            <input id="blend-steps-num" className="warp-num num" type="number" min={MIN_BLEND_STEPS} max={MAX_BLEND_STEPS} value={steps}
              disabled={spacing !== "steps"}
              onChange={(e) => setSteps(Number(e.target.value))} />
          </label>
          <label className="warp-slider">
            <span className="warp-label">间距大小</span>
            <input id="blend-distance" type="range" min={MIN_BLEND_DISTANCE} max={400} step={1} value={distance}
              disabled={spacing !== "distance"}
              onChange={(e) => setDistance(Number(e.target.value))} />
            <input id="blend-distance-num" className="warp-num num" type="number" min={MIN_BLEND_DISTANCE} max={MAX_BLEND_DISTANCE} value={distance}
              disabled={spacing !== "distance"}
              onChange={(e) => setDistance(Number(e.target.value))} />
          </label>
          <p className="warp-note">
            平滑颜色按两端颜色差自动算步数（每步颜色差不超过 6 级）；指定的距离把对应锚点的平均位移除以间距，自动折出过渡数量。
            两个形状结构一致时按锚点直接插值、曲线保留，结构不同则各自等弧长重采样后插值。两端原对象不被改写。
          </p>
        </div>
        <div className="modal-foot">
          <span className="warp-preview">{spacing === "steps" ? effective : `自动 ${effective}`} 个过渡对象</span>
          <button type="button" className="btn btn-ghost" onClick={onClose}>取消</button>
          <button type="button" className="btn btn-primary" onClick={submit}>确定</button>
        </div>
      </div>
    </div>
  );
}
