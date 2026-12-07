import { useEffect, useRef, useState } from "react";
import FloatingWindow from "./FloatingWindow";
import { FEATHER_MAX, defaultFeather, featherPreview, normalizeFeather, type FeatherEffect } from "../core/feather";
import "./FeatherDialog.css";

interface Props {
  initial?: FeatherEffect | null;
  count: number;
  onApply: (fx: FeatherEffect) => void;
  onClose: () => void;
}

/** 效果 > 风格化 > 羽化：只柔化轮廓，内部保持实心。 */
export default function FeatherDialog({ initial, count, onApply, onClose }: Props) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const start = normalizeFeather(initial ?? defaultFeather());
  const [radius, setRadius] = useState(start.radius);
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

  const current = normalizeFeather({ kind: "feather", radius });
  const submit = () => {
    onApply(current);
    closeRef.current();
  };
  submitRef.current = submit;
  // 预览块只有 70px，模糊按半径一半会被糊成一团；封顶 14px 让「方框 + 软边」始终看得出来
  const soft = Math.min(14, Math.round((radius / 2) * 10) / 10);

  return (
    <FloatingWindow
      title="羽化"
      subtitle={`应用到 ${count} 个对象`}
      className="feather-win"
      width={440}
      minWidth={380}
      onClose={onClose}
      footer={
        <>
          <span className="feather-foot-note">{featherPreview(current)}</span>
          <button type="button" className="btn btn-ghost" onClick={onClose}>取消</button>
          <button type="button" className="btn btn-primary" onClick={submit}>确定</button>
        </>
      }
    >
      <div className="feather-body">
        <label className="feather-field">
          <span>羽化半径</span>
          <span className="feather-num-row">
            <input
              id="ft-radius"
              type="range"
              min={0}
              max={80}
              step={0.5}
              value={radius}
              onChange={(e) => setRadius(Number(e.target.value))}
            />
            <input
              id="ft-radius-num"
              className="num"
              type="number"
              min={0}
              max={FEATHER_MAX}
              step={0.5}
              value={radius}
              onChange={(e) => setRadius(Number(e.target.value))}
            />
          </span>
        </label>

        <div className="feather-preview-wrap">
          <span className="feather-preview-label">预览</span>
          <div className="feather-preview" id="ft-preview">
            <span className="feather-preview-box" style={{ filter: `blur(${soft}px)` }} />
          </div>
          <p className="feather-note">
            羽化按对象合并后的轮廓向内收，边缘渐变到透明；半径越大越软，内部保持不透明。
          </p>
        </div>
      </div>
    </FloatingWindow>
  );
}
