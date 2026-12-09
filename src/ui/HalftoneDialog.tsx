import { useEffect, useRef, useState } from "react";
import FloatingWindow from "./FloatingWindow";
import {
  HALFTONE_ANGLES,
  HALFTONE_MAX,
  HALFTONE_MIN,
  HALFTONE_PLATES,
  HALFTONE_SHAPES,
  defaultHalftone,
  halftonePreview,
  normalizeHalftone,
  type HalftoneEffect,
  type HalftoneShape,
} from "../core/halftone";
import "./HalftoneDialog.css";

interface Props {
  initial?: HalftoneEffect | null;
  count: number;
  onApply: (fx: HalftoneEffect) => void;
  onClose: () => void;
}

/** 预览里的印版纹样：形状跟着下拉走，圆 / 方 / 菱用 conic 拼，线条用重复条纹。 */
function platePattern(shape: HalftoneShape, color: string, size: number): string {
  if (shape === "square") {
    return `conic-gradient(from 0deg at 50% 50%, ${color} 0 25%, transparent 25% 50%, ${color} 50% 75%, transparent 75% 100%)`;
  }
  if (shape === "diamond") {
    return `conic-gradient(from 45deg at 50% 50%, ${color} 0 25%, transparent 25% 50%, ${color} 50% 75%, transparent 75% 100%)`;
  }
  if (shape === "line") {
    const thick = Math.max(1, size * 0.34);
    return `repeating-linear-gradient(90deg, ${color} 0 ${thick}px, transparent ${thick}px ${size}px)`;
  }
  return `radial-gradient(circle at 50% 50%, ${color} 0 ${size * 0.28}px, transparent ${size * 0.30}px)`;
}

/** 效果 > 像素化 > 彩色半调：最大半径 + 网点形状 + 青 / 洋红 / 黄 / 黑四块印版的网点角度。 */
export default function HalftoneDialog({ initial, count, onApply, onClose }: Props) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const start = normalizeHalftone(initial ?? defaultHalftone());
  const [radius, setRadius] = useState(start.radius);
  const [angles, setAngles] = useState<[number, number, number, number]>([...start.angles] as [number, number, number, number]);
  const [shape, setShape] = useState<HalftoneShape>(start.shape);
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

  const current = normalizeHalftone({ kind: "halftone", radius, angles, shape });
  const submit = () => {
    onApply(current);
    closeRef.current();
  };
  submitRef.current = submit;

  const setAngle = (i: number, v: number) => {
    setAngles((old) => {
      const next = [...old] as [number, number, number, number];
      next[i] = v;
      return next;
    });
  };

  const ink = ["rgb(0,255,255)", "rgb(255,0,255)", "rgb(255,255,0)", "rgb(0,0,0)"];
  const dotSize = Math.max(4, Math.min(11, Math.round(190 / Math.max(4, radius))));

  return (
    <FloatingWindow
      title="彩色半调"
      subtitle={`应用到 ${count} 个对象`}
      className="halftone-win"
      width={440}
      minWidth={380}
      onClose={onClose}
      footer={
        <>
          <span className="halftone-foot-note">{halftonePreview(current)}</span>
          <button type="button" className="btn btn-ghost" onClick={onClose}>取消</button>
          <button type="button" className="btn btn-primary" onClick={submit}>确定</button>
        </>
      }
    >
      <div className="halftone-body">
        <label className="halftone-field">
          <span>最大半径</span>
          <span className="halftone-num-row">
            <input
              id="ht-radius"
              type="range"
              min={HALFTONE_MIN}
              max={60}
              step={0.5}
              value={radius}
              onChange={(e) => setRadius(Number(e.target.value))}
            />
            <input
              id="ht-radius-num"
              className="num"
              type="number"
              min={HALFTONE_MIN}
              max={HALFTONE_MAX}
              step={0.5}
              value={radius}
              onChange={(e) => setRadius(Number(e.target.value))}
            />
          </span>
        </label>

        <label className="halftone-field">
          <span>网点形状</span>
          <select
            id="ht-shape"
            className="halftone-select"
            value={shape}
            onChange={(e) => setShape(e.target.value as HalftoneShape)}
          >
            {HALFTONE_SHAPES.map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <div className="halftone-angles">
          <span className="halftone-angles-label">印版角度</span>
          <button
            type="button"
            className="btn btn-ghost halftone-reset"
            id="ht-angle-reset"
            title="恢复青 15°、洋红 75°、黄 0°、黑 45°"
            onClick={() => setAngles([...HALFTONE_ANGLES] as [number, number, number, number])}
          >
            重置角度
          </button>
          {HALFTONE_PLATES.map(([name, code], i) => (
            <label className="halftone-angle" key={code}>
              <span className={`halftone-plate halftone-plate-${code}`}>{name}</span>
              <input
                id={`ht-a${i}`}
                className="num"
                type="number"
                min={0}
                max={360}
                step={1}
                value={angles[i]}
                onChange={(e) => setAngle(i, Number(e.target.value))}
              />
              <span className="halftone-deg">°</span>
            </label>
          ))}
        </div>

        <div className="halftone-preview-wrap">
          <span className="halftone-preview-label">预览</span>
          <div className="halftone-preview" id="ht-preview">
            <span className="ht-disc">
            {ink.map((color, i) => (
              <i
                key={i}
                className="ht-plate"
                data-shape={shape}
                style={{
                  backgroundImage: platePattern(shape, color, dotSize),
                  backgroundSize: `${dotSize}px ${dotSize}px`,
                  transform: `rotate(${angles[i]}deg)`,
                  mixBlendMode: "multiply",
                }}
              />
            ))}
            </span>
          </div>
          <p className="halftone-note">
            四个通道各自按角度排网点，点的大小取自该处的墨量，乘算叠在白纸上；近看是一圈圈网点，远看回到原色。
            SVG / PDF 是矢量格式，导出保留原图。
          </p>
        </div>
      </div>
    </FloatingWindow>
  );
}
