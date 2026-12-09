import { useEffect, useMemo, useRef, useState } from "react";
import FloatingWindow from "./FloatingWindow";
import { defaultWatercolor, describeWatercolor, normalizeWatercolor, watercolorCanvas, watercolorPreview, type WatercolorEffect } from "../core/watercolor";
import { defaultDryBrush, describeDryBrush, dryBrushCanvas, dryBrushPreview, normalizeDryBrush, type DryBrushEffect } from "../core/dryBrush";
import { defaultPosterEdges, describePosterEdges, normalizePosterEdges, posterEdgesCanvas, posterEdgesPreview, type PosterEdgesEffect } from "../core/posterEdges";
import { defaultPlasticWrap, describePlasticWrap, normalizePlasticWrap, plasticWrapCanvas, plasticWrapPreview, type PlasticWrapEffect } from "../core/plasticWrap";
import { defaultFilmGrain, describeFilmGrain, filmGrainCanvas, filmGrainPreview, normalizeFilmGrain, type FilmGrainEffect } from "../core/filmGrain";
import { defaultFresco, describeFresco, frescoCanvas, frescoPreview, normalizeFresco, type FrescoEffect } from "../core/fresco";
import { defaultRoughPastels, describeRoughPastels, normalizeRoughPastels, roughPastelsCanvas, roughPastelsPreview, type RoughPastelsEffect } from "../core/roughPastels";
import { defaultSponge, describeSponge, normalizeSponge, spongeCanvas, spongePreview, type SpongeEffect } from "../core/sponge";
import { defaultColoredPencil, coloredPencilCanvas, coloredPencilPreview, describeColoredPencil, normalizeColoredPencil, type ColoredPencilEffect } from "../core/coloredPencil";
import { defaultTexturizer, describeTexturizer, normalizeTexturizer, texturizerCanvas, texturizerPreview, type TexturizerEffect } from "../core/texturizer";
import { defaultSmudgeStick, describeSmudgeStick, normalizeSmudgeStick, smudgeStickCanvas, smudgeStickPreview, type SmudgeStickEffect } from "../core/smudgeStick";
import { defaultNeonGlow, describeNeonGlow, neonGlowCanvas, neonGlowPreview, normalizeNeonGlow, type NeonGlowEffect } from "../core/neonGlow";
import { defaultPaletteKnife, describePaletteKnife, normalizePaletteKnife, paletteKnifeCanvas, paletteKnifePreview, type PaletteKnifeEffect } from "../core/paletteKnife";
import "./ArtEffectDialog.css";

export type ArtKind = "watercolor" | "dryBrush" | "posterEdges" | "plasticWrap" | "filmGrain" | "fresco" | "roughPastels" | "sponge" | "coloredPencil" | "texturizer" | "smudgeStick" | "neonGlow" | "paletteKnife";
type ArtEffect = WatercolorEffect | DryBrushEffect | PosterEdgesEffect | PlasticWrapEffect | FilmGrainEffect | FrescoEffect | RoughPastelsEffect | SpongeEffect | ColoredPencilEffect | TexturizerEffect | SmudgeStickEffect | NeonGlowEffect | PaletteKnifeEffect;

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
  plasticWrap: {
    title: "塑料包装",
    note: "沿轮廓与大块噪声的梯度提亮，做出膜的脊线；「高光强度」定亮度、「细节」定碎度、「平滑度」定过渡软硬。SVG / PDF 导出保留原图。",
  },
  filmGrain: {
    title: "胶片颗粒",
    note: "给整层撒单色颗粒，「颗粒」定大小、「强度」定浓淡；「高光区域」越大，亮部越不吃颗粒。SVG / PDF 导出保留原图。",
  },
  fresco: {
    title: "壁画",
    note: "按「画笔大小」取错位的块平均色压成短笔触，再撒灰泥颗粒；「细节」定块边抖动、「纹理」定墙面颗粒。SVG / PDF 导出保留原图。",
  },
  roughPastels: {
    title: "粗糙蜡笔",
    note: "沿斜向把颜色拖成短笔触，再用纸纹咬出蜡笔的干涩边；「笔触长度」定拖多远、「笔触细节」定抖动、「纹理」定纸的粗细。SVG / PDF 导出保留原图。",
  },
  sponge: {
    title: "海绵",
    note: "用值噪声在整层上咬出海绵孔、孔边压深；「画笔大小」定孔的疏密、「定义」定孔量、「平滑」定孔边圆钝还是碎。SVG / PDF 导出保留原图。",
  },
  coloredPencil: {
    title: "彩色铅笔",
    note: "斜向排线叠纸纹，颜色往纸白提；「铅笔宽度」定线距、「描边压力」定压得多实、「纸张亮度」定纸白透出多少。SVG / PDF 导出保留原图。",
  },
  texturizer: {
    title: "底纹化",
    note: "铺一层程序化纹理再按「浮雕」压明暗；纹理可选砖、粗麻、帆布、砂岩，「缩放」定纹理疏密。SVG / PDF 导出保留原图。",
  },
  smudgeStick: {
    title: "涂抹棒",
    note: "沿斜向反复拖色，笔触被拉长、颜色压脏；「高光区域」越大亮部越不被拖，「强度」定拖得多狠。SVG / PDF 导出保留原图。",
  },
  neonGlow: {
    title: "霓虹灯光",
    note: "按对象轮廓拉一圈彩色辉光，再把原图压在上面；「发光大小」定扩散、「发光亮度」定浓淡、「色相」定光的颜色。SVG / PDF 导出保留原图。",
  },
  paletteKnife: {
    title: "调色刀",
    note: "把画面切成斜向刀带，每段整体拖色压平、刀口留一道浅脊光；「描边大小」定刀宽、「描边细节」定刀段抖动、「软化度」定过渡糊不糊。SVG / PDF 导出保留原图。",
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
  plasticWrap: [
    { key: "highlight", label: "高光强度", min: 0, max: 20, step: 1 },
    { key: "detail", label: "细节", min: 1, max: 15, step: 1 },
    { key: "smoothness", label: "平滑度", min: 1, max: 15, step: 1 },
  ],
  filmGrain: [
    { key: "grain", label: "颗粒", min: 0, max: 20, step: 1 },
    { key: "highlight", label: "高光区域", min: 0, max: 10, step: 1 },
    { key: "intensity", label: "强度", min: 0, max: 10, step: 1 },
  ],
  fresco: [
    { key: "brushSize", label: "画笔大小", min: 1, max: 10, step: 1 },
    { key: "detail", label: "细节", min: 1, max: 15, step: 1 },
    { key: "texture", label: "纹理", min: 1, max: 3, step: 1 },
  ],
  roughPastels: [
    { key: "strokeLength", label: "笔触长度", min: 1, max: 15, step: 1 },
    { key: "strokeDetail", label: "笔触细节", min: 1, max: 15, step: 1 },
    { key: "texture", label: "纹理", min: 1, max: 3, step: 1 },
  ],
  sponge: [
    { key: "brushSize", label: "画笔大小", min: 0, max: 10, step: 1 },
    { key: "definition", label: "定义", min: 1, max: 15, step: 1 },
    { key: "smoothness", label: "平滑", min: 1, max: 15, step: 1 },
  ],
  coloredPencil: [
    { key: "width", label: "铅笔宽度", min: 1, max: 15, step: 1 },
    { key: "pressure", label: "描边压力", min: 0, max: 10, step: 1 },
    { key: "paperBrightness", label: "纸张亮度", min: 0, max: 50, step: 1 },
  ],
  texturizer: [
    { key: "texture", label: "纹理（1 砖 / 2 麻 / 3 布 / 4 砂）", min: 1, max: 4, step: 1 },
    { key: "scaling", label: "缩放", min: 1, max: 10, step: 1 },
    { key: "relief", label: "浮雕", min: 0, max: 10, step: 1 },
  ],
  smudgeStick: [
    { key: "strokeLength", label: "笔触长度", min: 1, max: 15, step: 1 },
    { key: "highlight", label: "高光区域", min: 0, max: 10, step: 1 },
    { key: "intensity", label: "强度", min: 0, max: 10, step: 1 },
  ],
  neonGlow: [
    { key: "glowSize", label: "发光大小", min: 1, max: 20, step: 1 },
    { key: "glowBright", label: "发光亮度", min: 0, max: 10, step: 1 },
    { key: "hue", label: "色相", min: 0, max: 360, step: 1 },
  ],
  paletteKnife: [
    { key: "strokeSize", label: "描边大小", min: 1, max: 50, step: 1 },
    { key: "strokeDetail", label: "描边细节（1–3）", min: 1, max: 3, step: 1 },
    { key: "softness", label: "软化度", min: 0, max: 15, step: 1 },
  ],
};

function defaultsOf(kind: ArtKind): ArtEffect {
  if (kind === "watercolor") return defaultWatercolor();
  if (kind === "dryBrush") return defaultDryBrush();
  if (kind === "posterEdges") return defaultPosterEdges();
  if (kind === "plasticWrap") return defaultPlasticWrap();
  if (kind === "filmGrain") return defaultFilmGrain();
  if (kind === "fresco") return defaultFresco();
  if (kind === "roughPastels") return defaultRoughPastels();
  if (kind === "sponge") return defaultSponge();
  if (kind === "coloredPencil") return defaultColoredPencil();
  if (kind === "texturizer") return defaultTexturizer();
  if (kind === "smudgeStick") return defaultSmudgeStick();
  if (kind === "paletteKnife") return defaultPaletteKnife();
  return defaultNeonGlow();
}

function normalizeOf(kind: ArtKind, fx: ArtEffect): ArtEffect {
  if (kind === "watercolor") return normalizeWatercolor(fx as WatercolorEffect);
  if (kind === "dryBrush") return normalizeDryBrush(fx as DryBrushEffect);
  if (kind === "posterEdges") return normalizePosterEdges(fx as PosterEdgesEffect);
  if (kind === "plasticWrap") return normalizePlasticWrap(fx as PlasticWrapEffect);
  if (kind === "filmGrain") return normalizeFilmGrain(fx as FilmGrainEffect);
  if (kind === "fresco") return normalizeFresco(fx as FrescoEffect);
  if (kind === "roughPastels") return normalizeRoughPastels(fx as RoughPastelsEffect);
  if (kind === "sponge") return normalizeSponge(fx as SpongeEffect);
  if (kind === "coloredPencil") return normalizeColoredPencil(fx as ColoredPencilEffect);
  if (kind === "texturizer") return normalizeTexturizer(fx as TexturizerEffect);
  if (kind === "smudgeStick") return normalizeSmudgeStick(fx as SmudgeStickEffect);
  if (kind === "paletteKnife") return normalizePaletteKnife(fx as PaletteKnifeEffect);
  return normalizeNeonGlow(fx as NeonGlowEffect);
}

function describeOf(kind: ArtKind, fx: ArtEffect): string {
  if (kind === "watercolor") return describeWatercolor(fx as WatercolorEffect);
  if (kind === "dryBrush") return describeDryBrush(fx as DryBrushEffect);
  if (kind === "posterEdges") return describePosterEdges(fx as PosterEdgesEffect);
  if (kind === "plasticWrap") return describePlasticWrap(fx as PlasticWrapEffect);
  if (kind === "filmGrain") return describeFilmGrain(fx as FilmGrainEffect);
  if (kind === "fresco") return describeFresco(fx as FrescoEffect);
  if (kind === "roughPastels") return describeRoughPastels(fx as RoughPastelsEffect);
  if (kind === "sponge") return describeSponge(fx as SpongeEffect);
  if (kind === "coloredPencil") return describeColoredPencil(fx as ColoredPencilEffect);
  if (kind === "texturizer") return describeTexturizer(fx as TexturizerEffect);
  if (kind === "smudgeStick") return describeSmudgeStick(fx as SmudgeStickEffect);
  if (kind === "paletteKnife") return describePaletteKnife(fx as PaletteKnifeEffect);
  return describeNeonGlow(fx as NeonGlowEffect);
}

function previewOf(kind: ArtKind, fx: ArtEffect): string {
  if (kind === "watercolor") return watercolorPreview(fx as WatercolorEffect);
  if (kind === "dryBrush") return dryBrushPreview(fx as DryBrushEffect);
  if (kind === "posterEdges") return posterEdgesPreview(fx as PosterEdgesEffect);
  if (kind === "plasticWrap") return plasticWrapPreview(fx as PlasticWrapEffect);
  if (kind === "filmGrain") return filmGrainPreview(fx as FilmGrainEffect);
  if (kind === "fresco") return frescoPreview(fx as FrescoEffect);
  if (kind === "roughPastels") return roughPastelsPreview(fx as RoughPastelsEffect);
  if (kind === "sponge") return spongePreview(fx as SpongeEffect);
  if (kind === "coloredPencil") return coloredPencilPreview(fx as ColoredPencilEffect);
  if (kind === "texturizer") return texturizerPreview(fx as TexturizerEffect);
  if (kind === "smudgeStick") return smudgeStickPreview(fx as SmudgeStickEffect);
  if (kind === "paletteKnife") return paletteKnifePreview(fx as PaletteKnifeEffect);
  return neonGlowPreview(fx as NeonGlowEffect);
}

function runCanvas(kind: ArtKind, base: HTMLCanvasElement, out: HTMLCanvasElement, fx: ArtEffect, scale: number): void {
  if (kind === "watercolor") watercolorCanvas(base, out, fx as WatercolorEffect, scale);
  else if (kind === "dryBrush") dryBrushCanvas(base, out, fx as DryBrushEffect, scale);
  else if (kind === "posterEdges") posterEdgesCanvas(base, out, fx as PosterEdgesEffect, scale);
  else if (kind === "plasticWrap") plasticWrapCanvas(base, out, fx as PlasticWrapEffect, scale);
  else if (kind === "filmGrain") filmGrainCanvas(base, out, fx as FilmGrainEffect, scale);
  else if (kind === "fresco") frescoCanvas(base, out, fx as FrescoEffect, scale);
  else if (kind === "roughPastels") roughPastelsCanvas(base, out, fx as RoughPastelsEffect, scale);
  else if (kind === "sponge") spongeCanvas(base, out, fx as SpongeEffect, scale);
  else if (kind === "coloredPencil") coloredPencilCanvas(base, out, fx as ColoredPencilEffect, scale);
  else if (kind === "texturizer") texturizerCanvas(base, out, fx as TexturizerEffect, scale);
  else if (kind === "smudgeStick") smudgeStickCanvas(base, out, fx as SmudgeStickEffect, scale);
  else if (kind === "paletteKnife") paletteKnifeCanvas(base, out, fx as PaletteKnifeEffect, scale);
  else neonGlowCanvas(base, out, fx as NeonGlowEffect, scale);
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
