import { useEffect, useRef, useState } from "react";
import type { ConvertShapeEffect } from "../core/effects";
import { CONVERT_SHAPE_LABELS, defaultConvertShape, describeConvertShape, normalizeConvertShape, type ConvertShapeKind } from "../core/convertShape";
import FloatingWindow from "./FloatingWindow";
import "./WarpDialog.css";
import "./ConvertShapeDialog.css";

interface Props {
  count: number;
  kind: ConvertShapeKind;
  initial: ConvertShapeEffect | null;
  /** 选中对象的包围盒尺寸，仅用于「相对」时提示 */
  box: { w: number; h: number } | null;
  onApply: (fx: ConvertShapeEffect) => void;
  onClose: () => void;
}

/** 效果 > 转换为形状：矩形 / 圆角矩形 / 椭圆共用一个浮窗。 */
export default function ConvertShapeDialog({ count, kind, initial, box, onApply, onClose }: Props) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const [opt, setOpt] = useState(() => ({
    ...normalizeConvertShape(initial ? initial.shape : { ...defaultConvertShape(kind), width: box?.w ?? 100, height: box?.h ?? 100 }),
    kind,
  }));
  const submitRef = useRef<() => void>(() => {});
  const submit = () => {
    onApply({ kind: "shape", shape: normalizeConvertShape(opt) });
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

  const set = (patch: Partial<typeof opt>) => setOpt((prev) => ({ ...prev, ...patch }));
  const name = CONVERT_SHAPE_LABELS.find(([id]) => id === opt.kind)?.[1] ?? opt.kind;
  const relative = !opt.absolute;

  return (
    <FloatingWindow
      title={name}
      subtitle={`效果 > 转换为形状 · 应用于 ${count} 个对象`}
      className="warp-modal shape-modal"
      width={420}
      onClose={onClose}
      footer={
        <>
          <span className="warp-preview">{describeConvertShape(opt)}</span>
          <button type="button" className="btn btn-ghost" onClick={onClose}>取消</button>
          <button type="button" className="btn btn-primary" onClick={submit}>确定</button>
        </>
      }
    >
      <div className="warp-body">
        <div className="warp-field">
          <span className="warp-label">形状</span>
          <div className="warp-styles cs-three">
            {CONVERT_SHAPE_LABELS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                id={`cs-kind-${id}`}
                className={"chip" + (opt.kind === id ? " is-on" : "")}
                onClick={() => set({ kind: id })}
              >{label}</button>
            ))}
          </div>
        </div>

        <div className="warp-field">
          <span className="warp-label">尺寸</span>
          <div className="cs-size">
            <button
              type="button"
              id="cs-relative"
              className={"chip" + (relative ? " is-on" : "")}
              onClick={() => set({ absolute: false })}
            >相对</button>
            <button
              type="button"
              id="cs-absolute"
              className={"chip" + (!relative ? " is-on" : "")}
              onClick={() => set({ absolute: true })}
            >绝对</button>
          </div>
        </div>

        <div className="warp-field">
          <span className="warp-label">宽 / 高</span>
          <div className="cs-nums">
            <input
              id="cs-width-num"
              className="warp-num"
              type="number"
              min={0.01}
              max={100000}
              value={Math.round(opt.width * 100) / 100}
              disabled={relative}
              onChange={(e) => set({ width: Number(e.target.value) })}
            />
            <input
              id="cs-height-num"
              className="warp-num"
              type="number"
              min={0.01}
              max={100000}
              value={Math.round(opt.height * 100) / 100}
              disabled={relative}
              onChange={(e) => set({ height: Number(e.target.value) })}
            />
            <span className="cs-unit">px</span>
          </div>
        </div>

        <div className="warp-field">
          <span className="warp-label">圆角</span>
          <div className="cs-nums">
            <input
              id="cs-radius-num"
              className="warp-num"
              type="number"
              min={0}
              max={10000}
              value={Math.round(opt.radius * 100) / 100}
              disabled={opt.kind !== "roundrect"}
              onChange={(e) => set({ radius: Number(e.target.value) })}
            />
            <span className="cs-unit">px</span>
          </div>
        </div>

        <p className="warp-note">
          {relative
            ? `沿用对象自身包围盒${box ? `（${Math.round(box.w)} × ${Math.round(box.h)}）` : ""}，只换外形。`
            : "按输入的宽高重画，绕原包围盒中心缩放；圆角按短边一半截断。"}
          原路径锚点不改，效果可随时重开调整或清除。
        </p>
      </div>
    </FloatingWindow>
  );
}
