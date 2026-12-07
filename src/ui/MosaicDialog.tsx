import { useEffect, useMemo, useRef, useState } from "react";
import FloatingWindow from "./FloatingWindow";
import { MOSAIC_MAX, defaultMosaic, mosaicPreview, normalizeMosaic, type MosaicEffect } from "../core/mosaic";
import "./MosaicDialog.css";

interface Props {
  initial?: MosaicEffect | null;
  count: number;
  onApply: (fx: MosaicEffect) => void;
  onClose: () => void;
}

/** 效果 > 像素化 > 马赛克：单元格越大块越粗。 */
export default function MosaicDialog({ initial, count, onApply, onClose }: Props) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const start = normalizeMosaic(initial ?? defaultMosaic());
  const [cell, setCell] = useState(start.cell);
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

  const current = normalizeMosaic({ kind: "mosaic", cell });
  const submit = () => {
    onApply(current);
    closeRef.current();
  };
  submitRef.current = submit;

  // 预览：按单元格大小决定格子数，斜向渐变上色，块感随半径变化
  const n = useMemo(() => Math.max(7, Math.min(15, Math.round(160 / Math.max(2, cell)))), [cell]);
  // 只在圆内上色，方形预览也能看出「曲线被量化成方块」
  const cells = useMemo(() => {
    const out: Array<string | null> = [];
    const mid = n / 2;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const dx = x + 0.5 - mid;
        const dy = y + 0.5 - mid;
        if (dx * dx + dy * dy > mid * mid) {
          out.push(null);
          continue;
        }
        const t = (x + y) / (2 * (n - 1));
        const r = Math.round(45 + t * 120);
        const g = Math.round(108 + t * 60);
        const b = Math.round(255 - t * 40);
        out.push(`rgb(${r},${g},${b})`);
      }
    }
    return out;
  }, [n]);

  return (
    <FloatingWindow
      title="马赛克"
      subtitle={`应用到 ${count} 个对象`}
      className="mosaic-win"
      width={420}
      minWidth={360}
      onClose={onClose}
      footer={
        <>
          <span className="mosaic-foot-note">{mosaicPreview(current)}</span>
          <button type="button" className="btn btn-ghost" onClick={onClose}>取消</button>
          <button type="button" className="btn btn-primary" onClick={submit}>确定</button>
        </>
      }
    >
      <div className="mosaic-body">
        <label className="mosaic-field">
          <span>单元格大小</span>
          <span className="mosaic-num-row">
            <input
              id="ms-cell"
              type="range"
              min={1}
              max={60}
              step={0.5}
              value={cell}
              onChange={(e) => setCell(Number(e.target.value))}
            />
            <input
              id="ms-cell-num"
              className="num"
              type="number"
              min={1}
              max={MOSAIC_MAX}
              step={0.5}
              value={cell}
              onChange={(e) => setCell(Number(e.target.value))}
            />
          </span>
        </label>

        <div className="mosaic-preview-wrap">
          <span className="mosaic-preview-label">预览</span>
          <div className="mosaic-preview" id="ms-preview">
            <span className="mosaic-grid" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
              {cells.map((c, i) => (
                <i key={i} style={c ? { background: c } : { background: "transparent" }} />
              ))}
            </span>
          </div>
          <p className="mosaic-note">
            按单元格网格取平均色再放大成硬边色块；单元格越大越像低分辨率图。SVG / PDF 是矢量格式，导出保留原图。
          </p>
        </div>
      </div>
    </FloatingWindow>
  );
}
