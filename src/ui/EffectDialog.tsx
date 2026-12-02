import { useEffect, useRef, useState } from "react";
import { EFFECT_LABELS, defaultDropShadow, defaultBlur, type NodeEffect } from "../core/effects";
import "./EffectDialog.css";

interface Props {
  kind: NodeEffect["kind"];
  /** 选区里已有的效果，用来回填表单 */
  initial?: NodeEffect | null;
  /** 受影响的节点数 */
  count: number;
  onApply: (fx: NodeEffect) => void;
  onClose: () => void;
}

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

export default function EffectDialog({ kind, initial, count, onApply, onClose }: Props) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const [tab, setTab] = useState<NodeEffect["kind"]>(kind);
  const startShadow = initial?.kind === "dropShadow" ? initial : defaultDropShadow();
  const startBlur = initial?.kind === "blur" ? initial : defaultBlur();
  const [dx, setDx] = useState(startShadow.dx);
  const [dy, setDy] = useState(startShadow.dy);
  const [blur, setBlur] = useState(startShadow.blur);
  const [color, setColor] = useState(startShadow.color);
  const [opacity, setOpacity] = useState(Math.round(startShadow.opacity * 100));
  const [radius, setRadius] = useState(startBlur.radius);
  const submitRef = useRef<() => void>(() => {});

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

  const build = (): NodeEffect =>
    tab === "blur"
      ? { kind: "blur", radius: clamp(radius, 0, 250) }
      : {
          kind: "dropShadow",
          dx: clamp(dx, -500, 500),
          dy: clamp(dy, -500, 500),
          blur: clamp(blur, 0, 250),
          color: /^#[0-9a-f]{6}$/i.test(color) ? color.toLowerCase() : "#000000",
          opacity: clamp(opacity, 0, 100) / 100,
        };

  const submit = () => {
    onApply(build());
    closeRef.current();
  };
  submitRef.current = submit;

  return (
    <div className="modal-mask" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal effect-modal" role="dialog" aria-modal aria-labelledby="effect-title">
        <div className="modal-head">
          <h3 id="effect-title">效果</h3>
          <span className="effect-sub">应用到 {count} 个对象</span>
        </div>
        <div className="modal-body effect-body">
          <div className="effect-tabs" role="tablist">
            {EFFECT_LABELS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                className={"chip" + (tab === id ? " is-on" : "")}
                onClick={() => setTab(id)}
              >{label}</button>
            ))}
          </div>

          {tab === "dropShadow" ? (
            <>
              <div className="effect-row">
                <label className="effect-field">
                  <span>水平偏移</span>
                  <input id="fx-dx" className="num" type="number" step={1} value={dx}
                    onChange={(e) => setDx(Number(e.target.value))} />
                </label>
                <label className="effect-field">
                  <span>垂直偏移</span>
                  <input id="fx-dy" className="num" type="number" step={1} value={dy}
                    onChange={(e) => setDy(Number(e.target.value))} />
                </label>
              </div>
              <div className="effect-row">
                <label className="effect-field">
                  <span>模糊</span>
                  <input id="fx-blur" className="num" type="number" min={0} max={250} step={0.5} value={blur}
                    onChange={(e) => setBlur(Number(e.target.value))} />
                </label>
                <label className="effect-field">
                  <span>颜色</span>
                  <span className="effect-color-row">
                    <input id="fx-color" className="effect-color" type="color" value={color}
                      onChange={(e) => setColor(e.target.value)} />
                    <input id="fx-hex" className="effect-hex num" type="text" value={color} spellCheck={false}
                      onChange={(e) => setColor(e.target.value)} />
                  </span>
                </label>
              </div>
              <label className="effect-field effect-field-wide">
                <span>不透明度 {opacity}%</span>
                <input id="fx-opacity" type="range" min={0} max={100} step={1} value={opacity}
                  onChange={(e) => setOpacity(Number(e.target.value))} />
              </label>
              <p className="effect-note">阴影取对象合并后的轮廓，填充与描边不会各投一层。</p>
            </>
          ) : (
            <>
              <label className="effect-field effect-field-wide">
                <span>半径 {radius}</span>
                <input id="fx-radius" type="range" min={0} max={40} step={0.5} value={radius}
                  onChange={(e) => setRadius(Number(e.target.value))} />
              </label>
              <div className="effect-row">
                <label className="effect-field">
                  <span>精确数值</span>
                  <input id="fx-radius-num" className="num" type="number" min={0} max={250} step={0.5} value={radius}
                    onChange={(e) => setRadius(Number(e.target.value))} />
                </label>
              </div>
              <p className="effect-note">高斯模糊只影响显示与导出，路径与锚点保持不变，可随时清除。</p>
            </>
          )}
        </div>
        <div className="modal-foot">
          <span className="effect-preview">{tab === "blur" ? `模糊 ${radius}` : `位移 ${dx}/${dy} · 模糊 ${blur}`}</span>
          <button type="button" className="btn btn-ghost" onClick={onClose}>取消</button>
          <button type="button" className="btn btn-primary" onClick={submit}>确定</button>
        </div>
      </div>
    </div>
  );
}
