import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import FloatingWindow from "./FloatingWindow";
import {
  PIXEL_CELL_MAX,
  defaultPixelate,
  normalizePixelCell,
  pixelateHint,
  pixelateName,
  pixelatePreview,
  type PixelateEffect,
  type PixelateKind,
} from "../core/pixelate";
import "./PixelateDialog.css";

interface Props {
  kind: PixelateKind;
  initial?: PixelateEffect | null;
  count: number;
  onApply: (fx: PixelateEffect) => void;
  onClose: () => void;
}

/** 效果 > 像素化 > 晶格化 / 点状化：共用一个浮窗，只是预览和说明不同。 */
export default function PixelateDialog({ kind, initial, count, onApply, onClose }: Props) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const seed = initial && initial.kind === kind ? initial : defaultPixelate(kind);
  const [cell, setCell] = useState(normalizePixelCell(seed.cell));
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

  const current: PixelateEffect = kind === "pointillize"
    ? { kind: "pointillize", cell: normalizePixelCell(cell) }
    : { kind: "crystallize", cell: normalizePixelCell(cell) };
  const submit = () => {
    onApply(current);
    closeRef.current();
  };
  submitRef.current = submit;

  // 格子数随单元格反向变化：单元格越小，预览里的晶面 / 圆点越密
  const n = useMemo(() => Math.max(5, Math.min(12, Math.round(150 / Math.max(2, cell)))), [cell]);

  const facets = useMemo(() => {
    const out: Array<{ style: CSSProperties } | null> = [];
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const cx = x + 0.5;
        const cy = y + 0.5;
        const dm = Math.hypot(cx - n / 2, cy - n / 2);
        if (dm > n / 2 - 0.15) {
          out.push(null);
          continue;
        }
        const t = (x + y) / (2 * (n - 1));
        const r = Math.round(40 + t * 130);
        const g = Math.round(100 + t * 70);
        const b = Math.round(250 - t * 30);
        // 每片晶面对角切一刀，拼起来就是多边形晶体面
        const k = ((x * 7 + y * 5) % 3) * 8 - 8;
        out.push({
          style: {
            background: `rgb(${r},${g},${b})`,
            clipPath: `polygon(0 0, ${100 - k}% 0, 100% ${100 + k}%, ${k}% 100%)`,
          },
        });
      }
    }
    return out;
  }, [n]);

  const dots = useMemo(() => {
    const out: Array<{ left: number; top: number; size: number; color: string }> = [];
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const cx = (x + 0.5) / n;
        const cy = (y + 0.5) / n;
        if (Math.hypot(cx - 0.5, cy - 0.5) > 0.5 - 0.02) continue;
        const jx = (Math.sin(x * 12.7 + y * 31.1) * 4375.5) % 1;
        const jy = (Math.sin(x * 17.3 + y * 11.9) * 2371.7) % 1;
        const t = (x + y) / (2 * (n - 1));
        const r = Math.round(40 + t * 130);
        const g = Math.round(100 + t * 70);
        const b = Math.round(250 - t * 30);
        const rad = (0.9 / n) * (0.72 + Math.abs((x * 3 + y * 5) % 4) * 0.09);
        out.push({
          left: (cx + jx * 0.12 - 0.5) * 100,
          top: (cy + jy * 0.12 - 0.5) * 100,
          size: rad * 100,
          color: `rgb(${r},${g},${b})`,
        });
      }
    }
    return out;
  }, [n]);

  return (
    <FloatingWindow
      title={pixelateName(kind)}
      subtitle={`应用到 ${count} 个对象`}
      className="pixelate-win"
      width={420}
      minWidth={360}
      onClose={onClose}
      footer={
        <>
          <span className="pixelate-foot-note">{pixelatePreview(current)}</span>
          <button type="button" className="btn btn-ghost" onClick={onClose}>取消</button>
          <button type="button" className="btn btn-primary" onClick={submit}>确定</button>
        </>
      }
    >
      <div className="pixelate-body">
        <label className="pixelate-field">
          <span>单元格大小</span>
          <span className="pixelate-num-row">
            <input
              id="px-cell"
              type="range"
              min={2}
              max={60}
              step={0.5}
              value={cell}
              onChange={(e) => setCell(Number(e.target.value))}
            />
            <input
              id="px-cell-num"
              className="num"
              type="number"
              min={2}
              max={PIXEL_CELL_MAX}
              step={0.5}
              value={cell}
              onChange={(e) => setCell(Number(e.target.value))}
            />
          </span>
        </label>

        <div className="pixelate-preview-wrap">
          <span className="pixelate-preview-label">预览</span>
          <div className="pixelate-preview" id="px-preview">
            {kind === "pointillize" ? (
              <span className="px-dots">
                {dots.map((d, i) => (
                  <i
                    key={i}
                    style={{
                      left: `calc(50% + ${d.left * 0.72}%)`,
                      top: `calc(50% + ${d.top * 0.72}%)`,
                      width: `${d.size}%`,
                      height: `${d.size}%`,
                      background: d.color,
                    }}
                  />
                ))}
              </span>
            ) : (
              <span className="px-facets" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
                {facets.map((f, i) => (
                  <i key={i} style={f ? f.style : { background: "transparent" }} />
                ))}
              </span>
            )}
          </div>
          <p className="pixelate-note">
            {pixelateHint(kind)}SVG / PDF 是矢量格式，导出保留原图。
          </p>
        </div>
      </div>
    </FloatingWindow>
  );
}
