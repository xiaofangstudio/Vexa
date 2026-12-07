import { useEffect, useRef, useState } from "react";
import FloatingWindow from "./FloatingWindow";
import { GLOW_LABELS, defaultGlow, glowColor, glowPreview, normalizeGlow, type GlowEffect, type GlowKind } from "../core/glow";
import "./GlowDialog.css";

interface Props {
  kind: GlowKind;
  initial?: GlowEffect | null;
  count: number;
  onApply: (fx: GlowEffect) => void;
  onClose: () => void;
}

/** 效果 > 风格化 > 外发光 / 内发光：参数实时预览，确定才写回（可撤销）。 */
export default function GlowDialog({ kind, initial, count, onApply, onClose }: Props) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const start = normalizeGlow(initial && initial.kind === kind ? initial : defaultGlow(kind));
  const [tab, setTab] = useState<GlowKind>(start.kind);
  const [color, setColor] = useState(start.color);
  const [opacity, setOpacity] = useState(Math.round(start.opacity * 100));
  const [blur, setBlur] = useState(start.blur);
  const submitRef = useRef<() => void>(() => {});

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

  const current: GlowEffect = normalizeGlow({ kind: tab, color, opacity: opacity / 100, blur });
  const submit = () => {
    onApply(current);
    closeRef.current();
  };
  submitRef.current = submit;

  return (
    <FloatingWindow
      title="风格化"
      subtitle={`${tab === "innerGlow" ? "内发光" : "外发光"} · 应用到 ${count} 个对象`}
      className="glow-win"
      width={480}
      minWidth={420}
      onClose={onClose}
      footer={
        <>
          <span className="glow-foot-note">{glowPreview(current)}</span>
          <button type="button" className="btn btn-ghost" onClick={onClose}>取消</button>
          <button type="button" className="btn btn-primary" onClick={submit}>确定</button>
        </>
      }
    >
      <div className="glow-body">
        <div className="glow-tabs" id="gl-tabs" role="tablist">
          {GLOW_LABELS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={"chip glow-tab" + (tab === id ? " is-on" : "")}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="glow-grid">
          <label className="glow-field">
            <span>颜色</span>
            <span className="glow-color-row">
              <input
                id="gl-color"
                className="glow-color"
                type="color"
                value={current.color}
                onChange={(e) => setColor(e.target.value)}
              />
              <input
                id="gl-hex"
                className="glow-hex num"
                type="text"
                spellCheck={false}
                value={color}
                onChange={(e) => setColor(e.target.value)}
              />
            </span>
          </label>
          <label className="glow-field">
            <span>模糊</span>
            <span className="glow-num-row">
              <input
                id="gl-blur"
                type="range"
                min={0}
                max={80}
                step={0.5}
                value={blur}
                onChange={(e) => setBlur(Number(e.target.value))}
              />
              <input
                id="gl-blur-num"
                className="num"
                type="number"
                min={0}
                max={250}
                step={0.5}
                value={blur}
                onChange={(e) => setBlur(Number(e.target.value))}
              />
            </span>
          </label>
          <label className="glow-field glow-field-wide">
            <span>不透明度 {opacity}%</span>
            <span className="glow-num-row">
              <input
                id="gl-opacity"
                type="range"
                min={0}
                max={100}
                step={1}
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
              />
              <input
                id="gl-opacity-num"
                className="num"
                type="number"
                min={0}
                max={100}
                step={1}
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
              />
            </span>
          </label>
        </div>

        <div className="glow-preview-wrap">
          <span className="glow-preview-label">预览</span>
          <div className="glow-preview" id="gl-preview">
            <span
              className="glow-preview-box"
              style={
                tab === "outerGlow"
                  ? { background: "#2a2f3a", boxShadow: `0 0 ${Math.max(0, blur)}px ${glowColor(current)}` }
                  : {
                      background: current.color,
                      boxShadow: `inset 0 0 ${Math.max(0, blur)}px ${Math.round(blur * 1.1)}px ${glowColor(current)}`,
                    }
              }
            />
          </div>
          <p className="glow-note">
            {tab === "outerGlow"
              ? "光晕画在轮廓外，取对象合并后的轮廓，不会填充与描边各发一层。"
              : "光晕贴在轮廓内侧，越靠边越亮；导出 SVG 用 Flood + Composite 保持矢量。"}
          </p>
        </div>
      </div>
    </FloatingWindow>
  );
}
