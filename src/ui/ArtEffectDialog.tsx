import { useEffect, useMemo, useRef, useState } from "react";
import FloatingWindow from "./FloatingWindow";
import { defaultWatercolor, describeWatercolor, normalizeWatercolor, watercolorCanvas, watercolorPreview, type WatercolorEffect } from "../core/watercolor";
import { defaultDryBrush, describeDryBrush, dryBrushCanvas, dryBrushPreview, normalizeDryBrush, type DryBrushEffect } from "../core/dryBrush";
import { defaultPosterEdges, describePosterEdges, normalizePosterEdges, posterEdgesCanvas, posterEdgesPreview, type PosterEdgesEffect } from "../core/posterEdges";
import "./ArtEffectDialog.css";

export type ArtKind = "watercolor" | "dryBrush" | "posterEdges";
type ArtEffect = WatercolorEffect | DryBrushEffect | PosterEdgesEffect;

interface Field {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
}

const TITLES: Record<ArtKind, { title: string; note: string }> = {
  watercolor: {
    title: "水彩",
    note: "先按「画笔细节」糊一遍，再提饱和、压色阶、加纸纹；「阴影强度」决定色块交界压得多深。SVG / PDF 是矢量格式，导出保留原图。",
  },
  dryBrush: {
    title: "干画笔",
    note: "把像素沿同一方向拉成短笔触，「画笔长度」定笔触长度、「纹理」定干颗粒；细节越大笔触越短越利。SVG / PDF 导出保留原图。",
  },
  posterEdges: {
    title: "海报边缘",
    note: "先把颜色压到「色调分离」对应的几档，再按亮度梯度描一圈深色边；「边缘厚度」加粗、「边缘强度」加深。SVG / PDF 导出保留原图。",
  },
};

const FIELDS: Record<ArtKind, Field[]> = {
  watercolor: [
    { key: "detail", label: "画笔细节", min: 1, max: 15, step: 1 },
    { key: "shadow", label: "阴影强度", min: 0, max: 10, step: 1 },
    { key: "texture", label: "纹理", min: 1, max: 3, step: 1 },
  ],
  dryBrush: [
    { key: "detail", label: "画笔细节", min: 1, max: 15, step: 1 },
    { key: "length", label: "画笔长度", min: 0, max: 10, step: 1 },
    { key: "texture", label: "纹理", min: 1, max: 3, step: 1 },
  ],
  posterEdges: [
    { key: "thickness", label: "边缘厚度", min: 0, max: 10, step: 1 },
    { key: "intensity", label: "边缘强度", min: 0, max: 6, step: 1 },
    { key: "posterize", label: "色调分离", min: 0, max: 10, step: 1 },
  ],
};

function defaultsOf(kind: ArtKind): ArtEffect {
  if (kind === "watercolor") return defaultWatercolor();
  if (kind === "dryBrush") return defaultDryBrush();
  return defaultPosterEdges();
}

function normalizeOf(kind: ArtKind, fx: ArtEffect): ArtEffect {
  if (kind === "watercolor") return normalizeWatercolor(fx as WatercolorEffect);
  if (kind === "dryBrush") return normalizeDryBrush(fx as DryBrushEffect);
  return normalizePosterEdges(fx as PosterEdgesEffect);
}

function describeOf(kind: ArtKind, fx: ArtEffect): string {
  if (kind === "watercolor") return describeWatercolor(fx as WatercolorEffect);
  if (kind === "dryBrush") return describeDryBrush(fx as DryBrushEffect);
  return describePosterEdges(fx as PosterEdgesEffect);
}

function previewOf(kind: ArtKind, fx: ArtEffect): string {
  if (kind === "watercolor") return watercolorPreview(fx as WatercolorEffect);
  if (kind === "dryBrush") return dryBrushPreview(fx as DryBrushEffect);
  return posterEdgesPreview(fx as PosterEdgesEffect);
}

function runCanvas(kind: ArtKind, base: HTMLCanvasElement, out: HTMLCanvasElement, fx: ArtEffect, scale: number): void {
  if (kind === "watercolor") watercolorCanvas(base, out, fx as WatercolorEffect, scale);
  else if (kind === "dryBrush") dryBrushCanvas(base, out, fx as DryBrushEffect, scale);
  else posterEdgesCanvas(base, out, fx as PosterEdgesEffect, scale);
}

interface Props {
  kind: ArtKind;
  initial?: ArtEffect | null;
  count: number;
  onApply: (fx: ArtEffect) => void;
  onClose: () => void;
}

/** 艺术效果共用一个 420px 浮窗：滑杆按 kind 换，预览跑同一套栅格处理。 */
export default function ArtEffectDialog({ kind, initial, count, onApply, onClose }: Props) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const start = normalizeOf(kind, initial ?? defaultsOf(kind)) as Record<string, number> & ArtEffect;
  const [vals, setVals] = useState<Record<string, number>>(() => {
    const o: Record<string, number> = {};
    for (const f of FIELDS[kind]) o[f.key] = (start as unknown as Record<string, number>)[f.key];
    return o;
  });
  const submitRef = useRef<() => void>(() => {});
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fields = FIELDS[kind];

  const current = useMemo(
    () => normalizeOf(kind, { kind, ...vals } as ArtEffect),
    [kind, vals],
  );
  const key = JSON.stringify(current);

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

  const submit = () => {
    onApply(current);
    closeRef.current();
  };
  submitRef.current = submit;

  useEffect(() => {
    const out = canvasRef.current;
    if (!out) return;
    const w = out.width;
    const h = out.height;
    const base = document.createElement("canvas");
    base.width = w;
    base.height = h;
    const c = base.getContext("2d");
    if (!c) return;
    const grd = c.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, "#2d6cff");
    grd.addColorStop(0.6, "#79c8ff");
    grd.addColorStop(1, "#ffd400");
    c.fillStyle = grd;
    c.beginPath();
    c.roundRect(w * 0.16, h * 0.2, w * 0.72, h * 0.62, 16);
    c.fill();
    c.fillStyle = "#ff8a3d";
    c.beginPath();
    c.arc(w * 0.72, h * 0.62, 20, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#1d2540";
    c.beginPath();
    c.roundRect(w * 0.26, h * 0.3, 34, 26, 6);
    c.fill();
    runCanvas(kind, base, out, current, 2.2);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return (
    <FloatingWindow
      title={TITLES[kind].title}
      subtitle={`应用到 ${count} 个对象`}
      className={`art-win art-${kind}`}
      width={420}
      minWidth={360}
      onClose={onClose}
      footer={
        <>
          <span className="art-foot-note">{previewOf(kind, current)}</span>
          <button type="button" className="btn btn-ghost" onClick={onClose}>取消</button>
          <button type="button" className="btn btn-primary" onClick={submit}>确定</button>
        </>
      }
    >
      <div className="art-body">
        {fields.map((f) => (
          <label className="art-field" key={f.key}>
            <span>{f.label}</span>
            <span className="art-num-row">
              <input
                id={`art-${kind}-${f.key}`}
                type="range"
                min={f.min}
                max={f.max}
                step={f.step}
                value={vals[f.key] ?? f.min}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setVals((prev) => ({ ...prev, [f.key]: v }));
                }}
              />
              <input
                id={`art-${kind}-${f.key}-num`}
                className="num"
                type="number"
                min={f.min}
                max={f.max}
                step={f.step}
                value={vals[f.key] ?? f.min}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setVals((prev) => ({ ...prev, [f.key]: v }));
                }}
              />
            </span>
          </label>
        ))}
        <div className="art-preview-wrap">
          <span className="art-preview-label">预览</span>
          <div className="art-preview" id={`art-${kind}-preview`}>
            <canvas ref={canvasRef} width={168} height={112} />
          </div>
          <p className="art-note">{TITLES[kind].note}</p>
        </div>
      </div>
    </FloatingWindow>
  );
}

export { describeOf as describeArtEffect };
