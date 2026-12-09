/**
 * 效果（Effect）：Illustrator「效果」菜单里非破坏性的外观效果。
 * 数据挂到节点上，画布、SVG 都按同一份参数渲染；原路径与填充描边不被改写。
 */
import type { Node, PathNode, VexaDoc } from "./types";
import { nodeBox } from "./geom";
import { WARP_LABELS, normalizeWarp, warpNodeGeometry, type WarpOptions, type WarpStyle } from "./warp";
import { defaultWarp } from "./warp";
import { defaultDistort, describeDistort, distortNodeGeometry, normalizeDistort, type DistortOptions, type DistortStyle } from "./distort";
import { convertShapeSubpaths, defaultConvertShape, describeConvertShape, normalizeConvertShape, type ConvertShapeKind, type ConvertShapeOptions } from "./convertShape";
import { DEFAULT_TRANSFORM_EFFECT, describeTransformEffect, normalizeTransformEffect, transformEffectGeometry, type TransformEffectOptions } from "./transformEffect";
import { defaultGlow, describeGlow, glowCss, glowSvgMarkup, isGlow, normalizeGlow, type GlowEffect, type GlowKind } from "./glow";
import { defaultFeather, describeFeather, featherSvgMarkup, normalizeFeather, type FeatherEffect } from "./feather";
import { defaultMosaic, describeMosaic, normalizeMosaic, type MosaicEffect } from "./mosaic";
import { defaultCrystallize, defaultPointillize, describeCrystallize, describePointillize, normalizeCrystallize, normalizePointillize, type CrystallizeEffect, type PointillizeEffect } from "./pixelate";
import { defaultHalftone, describeHalftone, normalizeHalftone, type HalftoneEffect } from "./halftone";
import { defaultScribble, describeScribble, normalizeScribble, type ScribbleEffect } from "./scribble";
import { defaultCutout, describeCutout, normalizeCutout, type CutoutEffect } from "./cutout";
import { defaultPlasticWrap, describePlasticWrap, normalizePlasticWrap, type PlasticWrapEffect } from "./plasticWrap";
import { defaultFilmGrain, describeFilmGrain, normalizeFilmGrain, type FilmGrainEffect } from "./filmGrain";
import { defaultFresco, describeFresco, normalizeFresco, type FrescoEffect } from "./fresco";
import { defaultRoughPastels, describeRoughPastels, normalizeRoughPastels, type RoughPastelsEffect } from "./roughPastels";
import { defaultSponge, describeSponge, normalizeSponge, type SpongeEffect } from "./sponge";
import { defaultColoredPencil, describeColoredPencil, normalizeColoredPencil, type ColoredPencilEffect } from "./coloredPencil";
import { defaultTexturizer, describeTexturizer, normalizeTexturizer, type TexturizerEffect } from "./texturizer";
import { defaultSmudgeStick, describeSmudgeStick, normalizeSmudgeStick, type SmudgeStickEffect } from "./smudgeStick";
import { defaultNeonGlow, describeNeonGlow, normalizeNeonGlow, type NeonGlowEffect } from "./neonGlow";
import { defaultPaletteKnife, describePaletteKnife, normalizePaletteKnife, type PaletteKnifeEffect } from "./paletteKnife";
import { defaultWatercolor, describeWatercolor, normalizeWatercolor, type WatercolorEffect } from "./watercolor";
import { defaultDryBrush, describeDryBrush, normalizeDryBrush, type DryBrushEffect } from "./dryBrush";
import { defaultPosterEdges, describePosterEdges, normalizePosterEdges, type PosterEdgesEffect } from "./posterEdges";
import { defaultRadialBlur, describeRadialBlur, normalizeRadialBlur, type RadialBlurEffect } from "./radialBlur";

export interface DropShadowEffect {
  kind: "dropShadow";
  /** 水平偏移，文档单位 */
  dx: number;
  /** 垂直偏移，文档单位 */
  dy: number;
  /** 模糊半径，文档单位 */
  blur: number;
  /** 阴影颜色 #rrggbb */
  color: string;
  /** 阴影不透明度 0..1 */
  opacity: number;
}

export interface BlurEffect {
  kind: "blur";
  /** 高斯模糊半径，文档单位 */
  radius: number;
}

/** 效果 > 变形：非破坏的封套变形，参数挂在对象上，随时可改、可清除。 */
export interface WarpEffect {
  kind: "warp";
  style: WarpStyle;
  /** 弯曲 -100..100 */
  bend: number;
  /** 水平扭曲 -100..100 */
  distH: number;
  /** 垂直扭曲 -100..100 */
  distV: number;
}

/** 效果 > 扭曲和变换：收缩和膨胀 / 粗糙化 / 锯齿 / 扭转 / 自由扭曲。 */
export interface DistortEffect extends DistortOptions {
  kind: "distort";
}

/** 效果 > 转换为形状：矩形 / 圆角矩形 / 椭圆，非破坏替换几何。 */
export interface ConvertShapeEffect {
  kind: "shape";
  shape: ConvertShapeOptions;
}

export interface TransformEffectShell {
  kind: "transform";
  opts: TransformEffectOptions;
}

export type NodeEffect = DropShadowEffect | BlurEffect | WarpEffect | DistortEffect | ConvertShapeEffect | TransformEffectShell | GlowEffect | FeatherEffect | MosaicEffect | CrystallizeEffect | PointillizeEffect | HalftoneEffect | RadialBlurEffect | ScribbleEffect | CutoutEffect | WatercolorEffect | DryBrushEffect | PosterEdgesEffect | PlasticWrapEffect | FilmGrainEffect | FrescoEffect | RoughPastelsEffect | SpongeEffect | ColoredPencilEffect | TexturizerEffect | SmudgeStickEffect | NeonGlowEffect
  | PaletteKnifeEffect;

export const EFFECT_LABELS: [NodeEffect["kind"], string][] = [
  ["dropShadow", "投影"],
  ["blur", "高斯模糊"],
  ["warp", "变形"],
  ["distort", "扭曲和变换"],
  ["shape", "转换为形状"],
  ["transform", "变换"],
];

/** 一个节点最多挂两条效果，与外观栈上限一致。 */
export const MAX_EFFECTS = 2;

export function defaultDropShadow(): DropShadowEffect {
  return { kind: "dropShadow", dx: 6, dy: 6, blur: 4, color: "#000000", opacity: 0.45 };
}

export function defaultBlur(): BlurEffect {
  return { kind: "blur", radius: 4 };
}

export function defaultEffect(kind: NodeEffect["kind"]): NodeEffect {
  if (kind === "blur") return defaultBlur();
  if (kind === "warp") return defaultWarpEffect();
  if (kind === "distort") return defaultDistortEffect("pucker");
  if (kind === "shape") return defaultConvertShapeEffect("rect");
  if (kind === "transform") return defaultTransformEffect();
  return defaultDropShadow();
}

export function defaultConvertShapeEffect(kind: ConvertShapeKind = "rect"): ConvertShapeEffect {
  return { kind: "shape", shape: defaultConvertShape(kind) };
}

export function defaultTransformEffect(): TransformEffectShell {
  return { kind: "transform", opts: { ...DEFAULT_TRANSFORM_EFFECT } };
}

export function isTransformEffect(fx: NodeEffect): fx is TransformEffectShell {
  return fx.kind === "transform";
}

export function isFeatherEffect(fx: NodeEffect): fx is FeatherEffect {
  return fx.kind === "feather";
}

/** 取节点上的羽化效果（最多一条）。 */
export function featherEffectOf(node: { effects?: NodeEffect[] }): FeatherEffect | null {
  const hit = (node.effects ?? []).find(isFeatherEffect);
  return hit ? normalizeFeather(hit) : null;
}

/** 渲染层要知道羽化半径：它要在离屏层里削边缘，不能走 CSS 滤镜。 */
export function featherOf(list: NodeEffect[]): FeatherEffect | null {
  const hit = list.find(isFeatherEffect);
  return hit ? normalizeFeather(hit) : null;
}

export function defaultFeatherEffect(): FeatherEffect {
  return defaultFeather();
}

export function isMosaicEffect(fx: NodeEffect): fx is MosaicEffect {
  return fx.kind === "mosaic";
}

/** 取节点上的马赛克效果（最多一条）。 */
export function mosaicEffectOf(node: { effects?: NodeEffect[] }): MosaicEffect | null {
  const hit = (node.effects ?? []).find(isMosaicEffect);
  return hit ? normalizeMosaic(hit) : null;
}

export function mosaicOf(list: NodeEffect[]): MosaicEffect | null {
  const hit = list.find(isMosaicEffect);
  return hit ? normalizeMosaic(hit) : null;
}

export function defaultMosaicEffect(): MosaicEffect {
  return defaultMosaic();
}

export function isCrystallizeEffect(fx: NodeEffect): fx is CrystallizeEffect {
  return fx.kind === "crystallize";
}

export function crystallizeEffectOf(node: { effects?: NodeEffect[] }): CrystallizeEffect | null {
  const hit = (node.effects ?? []).find(isCrystallizeEffect);
  return hit ? normalizeCrystallize(hit) : null;
}

export function crystallizeOf(list: NodeEffect[]): CrystallizeEffect | null {
  const hit = list.find(isCrystallizeEffect);
  return hit ? normalizeCrystallize(hit) : null;
}

export function defaultCrystallizeEffect(): CrystallizeEffect {
  return defaultCrystallize();
}

export function isPointillizeEffect(fx: NodeEffect): fx is PointillizeEffect {
  return fx.kind === "pointillize";
}

export function pointillizeEffectOf(node: { effects?: NodeEffect[] }): PointillizeEffect | null {
  const hit = (node.effects ?? []).find(isPointillizeEffect);
  return hit ? normalizePointillize(hit) : null;
}

export function pointillizeOf(list: NodeEffect[]): PointillizeEffect | null {
  const hit = list.find(isPointillizeEffect);
  return hit ? normalizePointillize(hit) : null;
}

export function defaultPointillizeEffect(): PointillizeEffect {
  return defaultPointillize();
}

export function isRadialBlurEffect(fx: NodeEffect): fx is RadialBlurEffect {
  return fx.kind === "radialBlur";
}

export function radialBlurEffectOf(node: { effects?: NodeEffect[] }): RadialBlurEffect | null {
  const hit = (node.effects ?? []).find(isRadialBlurEffect);
  return hit ? normalizeRadialBlur(hit) : null;
}

export function radialBlurOf(list: NodeEffect[]): RadialBlurEffect | null {
  const hit = list.find(isRadialBlurEffect);
  return hit ? normalizeRadialBlur(hit) : null;
}

export function defaultRadialBlurEffect(): RadialBlurEffect {
  return defaultRadialBlur();
}

export function isHalftoneEffect(fx: NodeEffect): fx is HalftoneEffect {
  return fx.kind === "halftone";
}

export function halftoneEffectOf(node: { effects?: NodeEffect[] }): HalftoneEffect | null {
  const hit = (node.effects ?? []).find(isHalftoneEffect);
  return hit ? normalizeHalftone(hit) : null;
}

export function halftoneOf(list: NodeEffect[]): HalftoneEffect | null {
  const hit = list.find(isHalftoneEffect);
  return hit ? normalizeHalftone(hit) : null;
}

export function defaultHalftoneEffect(): HalftoneEffect {
  return defaultHalftone();
}

export function defaultWatercolorEffect(): WatercolorEffect {
  return defaultWatercolor();
}

export function defaultDryBrushEffect(): DryBrushEffect {
  return defaultDryBrush();
}

export function defaultPosterEdgesEffect(): PosterEdgesEffect {
  return defaultPosterEdges();
}

export function isScribbleEffect(fx: NodeEffect): fx is ScribbleEffect {
  return fx.kind === "scribble";
}

export function scribbleEffectOf(node: { effects?: NodeEffect[] }): ScribbleEffect | null {
  const hit = (node.effects ?? []).find(isScribbleEffect);
  return hit ? normalizeScribble(hit) : null;
}

export function scribbleOf(list: NodeEffect[]): ScribbleEffect | null {
  const hit = list.find(isScribbleEffect);
  return hit ? normalizeScribble(hit) : null;
}

export function defaultScribbleEffect(): ScribbleEffect {
  return defaultScribble();
}

export function isCutoutEffect(fx: NodeEffect): fx is CutoutEffect {
  return fx.kind === "cutout";
}

export function cutoutEffectOf(node: { effects?: NodeEffect[] }): CutoutEffect | null {
  const hit = (node.effects ?? []).find(isCutoutEffect);
  return hit ? normalizeCutout(hit) : null;
}

export function cutoutOf(list: NodeEffect[]): CutoutEffect | null {
  const hit = list.find(isCutoutEffect);
  return hit ? normalizeCutout(hit) : null;
}

export function isPlasticWrapEffect(fx: NodeEffect): fx is PlasticWrapEffect {
  return fx.kind === "plasticWrap";
}

export function plasticWrapEffectOf(node: { effects?: NodeEffect[] }): PlasticWrapEffect | null {
  const hit = (node.effects ?? []).find(isPlasticWrapEffect);
  return hit ? normalizePlasticWrap(hit) : null;
}

export function plasticWrapOf(list: NodeEffect[]): PlasticWrapEffect | null {
  const hit = list.find(isPlasticWrapEffect);
  return hit ? normalizePlasticWrap(hit) : null;
}

export function isFilmGrainEffect(fx: NodeEffect): fx is FilmGrainEffect {
  return fx.kind === "filmGrain";
}

export function filmGrainEffectOf(node: { effects?: NodeEffect[] }): FilmGrainEffect | null {
  const hit = (node.effects ?? []).find(isFilmGrainEffect);
  return hit ? normalizeFilmGrain(hit) : null;
}

export function filmGrainOf(list: NodeEffect[]): FilmGrainEffect | null {
  const hit = list.find(isFilmGrainEffect);
  return hit ? normalizeFilmGrain(hit) : null;
}

export function isFrescoEffect(fx: NodeEffect): fx is FrescoEffect {
  return fx.kind === "fresco";
}

export function frescoEffectOf(node: { effects?: NodeEffect[] }): FrescoEffect | null {
  const hit = (node.effects ?? []).find(isFrescoEffect);
  return hit ? normalizeFresco(hit) : null;
}

export function frescoOf(list: NodeEffect[]): FrescoEffect | null {
  const hit = list.find(isFrescoEffect);
  return hit ? normalizeFresco(hit) : null;
}

export function isRoughPastelsEffect(fx: NodeEffect): fx is RoughPastelsEffect {
  return fx.kind === "roughPastels";
}

export function roughPastelsEffectOf(node: { effects?: NodeEffect[] }): RoughPastelsEffect | null {
  const hit = (node.effects ?? []).find(isRoughPastelsEffect);
  return hit ? normalizeRoughPastels(hit) : null;
}

export function roughPastelsOf(list: NodeEffect[]): RoughPastelsEffect | null {
  const hit = list.find(isRoughPastelsEffect);
  return hit ? normalizeRoughPastels(hit) : null;
}

export function isSpongeEffect(fx: NodeEffect): fx is SpongeEffect {
  return fx.kind === "sponge";
}

export function spongeEffectOf(node: { effects?: NodeEffect[] }): SpongeEffect | null {
  const hit = (node.effects ?? []).find(isSpongeEffect);
  return hit ? normalizeSponge(hit) : null;
}

export function spongeOf(list: NodeEffect[]): SpongeEffect | null {
  const hit = list.find(isSpongeEffect);
  return hit ? normalizeSponge(hit) : null;
}

export function isColoredPencilEffect(fx: NodeEffect): fx is ColoredPencilEffect {
  return fx.kind === "coloredPencil";
}

export function coloredPencilEffectOf(node: { effects?: NodeEffect[] }): ColoredPencilEffect | null {
  const hit = (node.effects ?? []).find(isColoredPencilEffect);
  return hit ? normalizeColoredPencil(hit) : null;
}

export function coloredPencilOf(list: NodeEffect[]): ColoredPencilEffect | null {
  const hit = list.find(isColoredPencilEffect);
  return hit ? normalizeColoredPencil(hit) : null;
}

export function defaultRoughPastelsEffect(): RoughPastelsEffect {
  return defaultRoughPastels();
}

export function defaultSpongeEffect(): SpongeEffect {
  return defaultSponge();
}

export function defaultColoredPencilEffect(): ColoredPencilEffect {
  return defaultColoredPencil();
}

export function isTexturizerEffect(fx: NodeEffect): fx is TexturizerEffect {
  return fx.kind === "texturizer";
}

export function texturizerEffectOf(node: { effects?: NodeEffect[] }): TexturizerEffect | null {
  const hit = (node.effects ?? []).find(isTexturizerEffect);
  return hit ? normalizeTexturizer(hit) : null;
}

export function texturizerOf(list: NodeEffect[]): TexturizerEffect | null {
  const hit = list.find(isTexturizerEffect);
  return hit ? normalizeTexturizer(hit) : null;
}

export function isSmudgeStickEffect(fx: NodeEffect): fx is SmudgeStickEffect {
  return fx.kind === "smudgeStick";
}

export function smudgeStickEffectOf(node: { effects?: NodeEffect[] }): SmudgeStickEffect | null {
  const hit = (node.effects ?? []).find(isSmudgeStickEffect);
  return hit ? normalizeSmudgeStick(hit) : null;
}

export function smudgeStickOf(list: NodeEffect[]): SmudgeStickEffect | null {
  const hit = list.find(isSmudgeStickEffect);
  return hit ? normalizeSmudgeStick(hit) : null;
}

export function isNeonGlowEffect(fx: NodeEffect): fx is NeonGlowEffect {
  return fx.kind === "neonGlow";
}

export function neonGlowEffectOf(node: { effects?: NodeEffect[] }): NeonGlowEffect | null {
  const hit = (node.effects ?? []).find(isNeonGlowEffect);
  return hit ? normalizeNeonGlow(hit) : null;
}

export function neonGlowOf(list: NodeEffect[]): NeonGlowEffect | null {
  const hit = list.find(isNeonGlowEffect);
  return hit ? normalizeNeonGlow(hit) : null;
}

export function isPaletteKnifeEffect(fx: NodeEffect): fx is PaletteKnifeEffect {
  return fx.kind === "paletteKnife";
}

export function paletteKnifeEffectOf(node: { effects?: NodeEffect[] }): PaletteKnifeEffect | null {
  const hit = (node.effects ?? []).find(isPaletteKnifeEffect);
  return hit ? normalizePaletteKnife(hit) : null;
}

export function paletteKnifeOf(list: NodeEffect[]): PaletteKnifeEffect | null {
  const hit = list.find(isPaletteKnifeEffect);
  return hit ? normalizePaletteKnife(hit) : null;
}

export function defaultPaletteKnifeEffect(): PaletteKnifeEffect {
  return defaultPaletteKnife();
}

export function defaultTexturizerEffect(): TexturizerEffect {
  return defaultTexturizer();
}

export function defaultSmudgeStickEffect(): SmudgeStickEffect {
  return defaultSmudgeStick();
}

export function defaultNeonGlowEffect(): NeonGlowEffect {
  return defaultNeonGlow();
}

export function defaultPlasticWrapEffect(): PlasticWrapEffect {
  return defaultPlasticWrap();
}

export function defaultFilmGrainEffect(): FilmGrainEffect {
  return defaultFilmGrain();
}

export function defaultFrescoEffect(): FrescoEffect {
  return defaultFresco();
}

export function defaultCutoutEffect(): CutoutEffect {
  return defaultCutout();
}

export function isWatercolorEffect(fx: NodeEffect): fx is WatercolorEffect {
  return fx.kind === "watercolor";
}

export function watercolorEffectOf(node: { effects?: NodeEffect[] }): WatercolorEffect | null {
  const hit = (node.effects ?? []).find(isWatercolorEffect);
  return hit ? normalizeWatercolor(hit) : null;
}

export function watercolorOf(list: NodeEffect[]): WatercolorEffect | null {
  const hit = list.find(isWatercolorEffect);
  return hit ? normalizeWatercolor(hit) : null;
}

export function isDryBrushEffect(fx: NodeEffect): fx is DryBrushEffect {
  return fx.kind === "dryBrush";
}

export function dryBrushEffectOf(node: { effects?: NodeEffect[] }): DryBrushEffect | null {
  const hit = (node.effects ?? []).find(isDryBrushEffect);
  return hit ? normalizeDryBrush(hit) : null;
}

export function dryBrushOf(list: NodeEffect[]): DryBrushEffect | null {
  const hit = list.find(isDryBrushEffect);
  return hit ? normalizeDryBrush(hit) : null;
}

export function isPosterEdgesEffect(fx: NodeEffect): fx is PosterEdgesEffect {
  return fx.kind === "posterEdges";
}

export function posterEdgesEffectOf(node: { effects?: NodeEffect[] }): PosterEdgesEffect | null {
  const hit = (node.effects ?? []).find(isPosterEdgesEffect);
  return hit ? normalizePosterEdges(hit) : null;
}

export function posterEdgesOf(list: NodeEffect[]): PosterEdgesEffect | null {
  const hit = list.find(isPosterEdgesEffect);
  return hit ? normalizePosterEdges(hit) : null;
}

export function isGlowEffect(fx: NodeEffect): fx is GlowEffect {
  return isGlow(fx.kind);
}

/** 取节点上的发光效果（外 / 内各最多一条）。 */
export function glowEffectOf(node: { effects?: NodeEffect[] }, kind?: GlowKind): GlowEffect | null {
  const hit = (node.effects ?? []).find((fx) => isGlowEffect(fx) && (!kind || fx.kind === kind));
  return hit ? (hit as GlowEffect) : null;
}

export function defaultGlowEffect(kind: GlowKind): GlowEffect {
  return defaultGlow(kind);
}

/** 渲染层要知道有没有内发光：它不能走 CSS 滤镜，得单独遮蔽。 */
export function innerGlows(list: NodeEffect[]): GlowEffect[] {
  return list.filter((fx): fx is GlowEffect => fx.kind === "innerGlow").map((fx) => normalizeGlow(fx));
}

export function transformEffectOf(node: { effects?: NodeEffect[] }): TransformEffectShell | null {
  return (node.effects ?? []).find(isTransformEffect) ?? null;
}

export function isConvertShapeEffect(fx: NodeEffect): fx is ConvertShapeEffect {
  return fx.kind === "shape";
}

export function convertShapeEffectOf(node: { effects?: NodeEffect[] }): ConvertShapeEffect | null {
  return (node.effects ?? []).find(isConvertShapeEffect) ?? null;
}

/** 效果 > 扭曲和变换的默认值：每个样式给一组能看出差别的起点。 */
export function defaultDistortEffect(style: DistortStyle = "pucker"): DistortEffect {
  const o = normalizeDistort({ ...defaultDistort(style), style });
  return { kind: "distort", ...o };
}

export function isDistortEffect(fx: NodeEffect): fx is DistortEffect {
  return fx.kind === "distort";
}

/** 取节点上的扭曲和变换效果（最多一条）。 */
export function distortEffectOf(node: { effects?: NodeEffect[] }): DistortEffect | null {
  return (node.effects ?? []).find(isDistortEffect) ?? null;
}

/** 效果 > 变形的默认值：弧形 50%，与 Illustrator 弹窗一致。 */
export function defaultWarpEffect(): WarpEffect {
  const o = defaultWarp();
  return { kind: "warp", style: o.style, bend: o.bend, distH: o.distH, distV: o.distV };
}

export function isWarpEffect(fx: NodeEffect): fx is WarpEffect {
  return fx.kind === "warp";
}

/** 取节点上的变形效果（最多一条）。 */
export function warpEffectOf(node: { effects?: NodeEffect[] }): WarpEffect | null {
  return (node.effects ?? []).find(isWarpEffect) ?? null;
}

/** 画布 / 导出共用的几何：按效果栈顺序先折变形、再折扭曲，返回副本，原节点不动。 */
export function warpedGeometry<T extends Node>(node: T): T {
  if (node.kind !== "path") return node;
  const stack = node.effects ?? [];
  if (!stack.some((fx) => fx.kind === "warp" || fx.kind === "distort" || fx.kind === "shape" || fx.kind === "transform")) return node;
  const base = nodeBox(node as unknown as PathNode);
  let out = node as unknown as PathNode;
  const warp = warpEffectOf(node);
  if (warp) out = warpNodeGeometry(out, warp as unknown as WarpOptions);
  const shape = convertShapeEffectOf(node);
  if (shape) {
    const box = nodeBox(out);
    if (box) {
      const subpaths = convertShapeSubpaths(box, shape.shape);
      if (subpaths.length) out = { ...out, subpaths };
    }
  }
  const distort = distortEffectOf(node);
  if (distort) out = distortNodeGeometry(out, distort, base);
  const xf = transformEffectOf(node);
  if (xf) {
    const box = nodeBox(out);
    if (box) out = transformEffectGeometry(out, box, xf.opts);
  }
  return out as unknown as T;
}

export function effectsOf(node: { effects?: NodeEffect[] }): NodeEffect[] {
  return node.effects ?? [];
}

export function hasEffects(node: { effects?: NodeEffect[] }): boolean {
  return (node.effects?.length ?? 0) > 0;
}

/** #rrggbb + 0..1 → rgba()，画布滤镜用。 */
export function effectColor(hex: string, opacity: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  const h = m ? m[1] : "000000";
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const a = Math.min(1, Math.max(0, Number.isFinite(opacity) ? opacity : 1));
  return `rgba(${r},${g},${b},${round(a)})`;
}

function round(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function clampNum(n: number, min: number, max: number, fallback: number): number {
  const v = Number.isFinite(n) ? n : fallback;
  return Math.min(max, Math.max(min, v));
}

/** 画布 ctx.filter 串；scale = 设备像素 / 文档单位。 */
export function effectCss(list: NodeEffect[], scale = 1): string {
  const s = Number.isFinite(scale) && scale > 0 ? scale : 1;
  const parts: string[] = [];
  for (const fx of list) {
    if (fx.kind === "warp") continue; // 变形改几何，不走滤镜
    if (fx.kind === "distort") continue; // 扭曲和变换也改几何
    if (fx.kind === "shape") continue; // 转换为形状也改几何
    if (fx.kind === "transform") continue; // 变换（副本）也是几何
    if (fx.kind === "blur") {
      const r = clampNum(fx.radius, 0, 400, 4);
      if (r > 0) parts.push(`blur(${round(r * s)}px)`);
    } else if (fx.kind === "outerGlow") {
      const css = glowCss(fx, s);
      if (css) parts.push(css);
    } else if (fx.kind === "innerGlow" || fx.kind === "feather" || fx.kind === "mosaic" || fx.kind === "crystallize" || fx.kind === "pointillize" || fx.kind === "halftone" || fx.kind === "radialBlur" || fx.kind === "scribble" || fx.kind === "cutout" || fx.kind === "watercolor" || fx.kind === "dryBrush" || fx.kind === "posterEdges" || fx.kind === "plasticWrap" || fx.kind === "filmGrain" || fx.kind === "fresco" || fx.kind === "roughPastels" || fx.kind === "sponge" || fx.kind === "coloredPencil" || fx.kind === "texturizer" || fx.kind === "smudgeStick" || fx.kind === "neonGlow" || fx.kind === "paletteKnife") {
      // 内发光贴轮廓内侧、羽化只削边缘，都要在渲染层离屏处理，不用 CSS 滤镜
      continue;
    } else if (fx.kind === "dropShadow") {
      const blur = clampNum(fx.blur, 0, 400, 4);
      const dx = clampNum(fx.dx, -2000, 2000, 0);
      const dy = clampNum(fx.dy, -2000, 2000, 0);
      const color = effectColor(fx.color, clampNum(fx.opacity, 0, 1, 0.45));
      parts.push(`drop-shadow(${round(dx * s)}px ${round(dy * s)}px ${round(blur * s)}px ${color})`);
    }
  }
  return parts.length ? parts.join(" ") : "none";
}

/** SVG <filter> 定义。偏移与模糊都在用户坐标里，随查看缩放。 */
export function svgFilterMarkup(id: string, list: NodeEffect[]): string {
  const pad = 100;
  let body = "";
  let glowIdx = 0;
  for (const fx of list) {
    if (fx.kind === "warp") continue; // 几何变形，不是滤镜
    if (fx.kind === "distort") continue; // 几何变形，不是滤镜
    if (fx.kind === "shape") continue; // 转换为形状也是几何
    if (fx.kind === "transform") continue; // 变换副本是几何
    if (fx.kind === "blur") {
      const r = clampNum(fx.radius, 0, 400, 4);
      if (r <= 0) continue;
      body += `<feGaussianBlur stdDeviation="${round(r / 2)}"/>`;
    } else if (fx.kind === "outerGlow" || fx.kind === "innerGlow") {
      body += glowSvgMarkup(normalizeGlow(fx), glowIdx++);
    } else if (fx.kind === "feather") {
      body += featherSvgMarkup(normalizeFeather(fx), glowIdx++);
    } else if (fx.kind === "dropShadow") {
      const blur = clampNum(fx.blur, 0, 400, 4);
      const dx = clampNum(fx.dx, -2000, 2000, 0);
      const dy = clampNum(fx.dy, -2000, 2000, 0);
      body += `<feDropShadow dx="${round(dx)}" dy="${round(dy)}" stdDeviation="${round(blur / 2)}" flood-color="${normHex(fx.color)}" flood-opacity="${round(clampNum(fx.opacity, 0, 1, 0.45))}"/>`;
    }
  }
  if (!body) return "";
  return `<filter id="${id}" x="-${pad}%" y="-${pad}%" width="200%" height="200%" filterUnits="objectBoundingBox">${body}</filter>`;
}

function normHex(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  return `#${(m ? m[1] : "000000").toLowerCase()}`;
}

/** 一项效果的简短说明，用在菜单与提示里。 */
export function describeEffect(fx: NodeEffect): string {
  if (fx.kind === "warp") {
    const name = WARP_LABELS.find(([s]) => s === fx.style)?.[1] ?? fx.style;
    return `变形 ${name} 弯曲 ${round(fx.bend)}${fx.distH ? ` 水平 ${round(fx.distH)}` : ""}${fx.distV ? ` 垂直 ${round(fx.distV)}` : ""}`;
  }
  if (fx.kind === "distort") return describeDistort(fx);
  if (fx.kind === "shape") return describeConvertShape(fx.shape);
  if (fx.kind === "transform") return describeTransformEffect(fx.opts);
  if (fx.kind === "blur") return `高斯模糊 半径 ${round(fx.radius)}`;
  if (fx.kind === "outerGlow" || fx.kind === "innerGlow") return describeGlow(normalizeGlow(fx));
  if (fx.kind === "feather") return describeFeather(normalizeFeather(fx));
  if (fx.kind === "mosaic") return describeMosaic(normalizeMosaic(fx));
  if (fx.kind === "crystallize") return describeCrystallize(normalizeCrystallize(fx));
  if (fx.kind === "pointillize") return describePointillize(normalizePointillize(fx));
  if (fx.kind === "halftone") return describeHalftone(normalizeHalftone(fx));
    if (fx.kind === "scribble") return describeScribble(normalizeScribble(fx));
    if (fx.kind === "cutout") return describeCutout(normalizeCutout(fx));
  if (fx.kind === "plasticWrap") return describePlasticWrap(normalizePlasticWrap(fx));
  if (fx.kind === "filmGrain") return describeFilmGrain(normalizeFilmGrain(fx));
  if (fx.kind === "fresco") return describeFresco(normalizeFresco(fx));
  if (fx.kind === "roughPastels") return describeRoughPastels(normalizeRoughPastels(fx));
  if (fx.kind === "sponge") return describeSponge(normalizeSponge(fx));
  if (fx.kind === "coloredPencil") return describeColoredPencil(normalizeColoredPencil(fx));
  if (fx.kind === "texturizer") return describeTexturizer(normalizeTexturizer(fx));
  if (fx.kind === "smudgeStick") return describeSmudgeStick(normalizeSmudgeStick(fx));
  if (fx.kind === "neonGlow") return describeNeonGlow(normalizeNeonGlow(fx));
  if (fx.kind === "paletteKnife") return describePaletteKnife(normalizePaletteKnife(fx));
    if (fx.kind === "watercolor") return describeWatercolor(normalizeWatercolor(fx));
    if (fx.kind === "dryBrush") return describeDryBrush(normalizeDryBrush(fx));
    if (fx.kind === "posterEdges") return describePosterEdges(normalizePosterEdges(fx));
  if (fx.kind === "radialBlur") return describeRadialBlur(normalizeRadialBlur(fx));
  if (fx.kind !== "dropShadow") return "效果";
  return `投影 ${round(fx.dx)}/${round(fx.dy)} 模糊 ${round(fx.blur)} ${normHex(fx.color).toUpperCase()} ${Math.round(clampNum(fx.opacity, 0, 1, 0.45) * 100)}%`;
}

export function describeEffects(list: NodeEffect[]): string {
  return list.map(describeEffect).join(" + ");
}

export interface ApplyEffectsResult {
  /** 真正写入的节点数 */
  applied: number;
  /** 被替换掉的旧效果条目数 */
  replaced: number;
}

/** 把一项效果写到指定对象上：同类效果替换，不同类叠加（上限 MAX_EFFECTS）。 */
export function applyEffects(doc: VexaDoc, ids: string[], list: NodeEffect[]): ApplyEffectsResult {
  const valid = list.filter((fx) => (fx.kind === "blur" ? fx.radius > 0 : true));
  // 同一类只保留最后一次传入的那条，再按上限截断
  const dedup: NodeEffect[] = [];
  for (const fx of valid) {
    const at = dedup.findIndex((old) => old.kind === fx.kind);
    if (at >= 0) dedup.splice(at, 1);
    dedup.push(fx);
  }
  const incoming = dedup.slice(-MAX_EFFECTS);
  let applied = 0;
  let replaced = 0;
  for (const id of ids) {
    const n = doc.nodes[id];
    if (!n) continue;
    const kept = (n.effects ?? []).filter((fx) => !incoming.some((add) => add.kind === fx.kind));
    replaced += (n.effects?.length ?? 0) - kept.length;
    const next = [...kept, ...incoming.map((fx) => ({ ...fx }))].slice(-MAX_EFFECTS);
    if (next.length) n.effects = next;
    else delete n.effects;
    applied++;
  }
  return { applied, replaced };
}

export function clearEffects(doc: VexaDoc, ids: string[]): number {
  let n = 0;
  for (const id of ids) {
    const node = doc.nodes[id];
    if (!node || !node.effects?.length) continue;
    delete node.effects;
    n++;
  }
  return n;
}

/** 选区里所有对象的效果清单（用于「清除效果」是否可点、应用上次效果）。 */
export function collectEffects(doc: VexaDoc, ids: string[]): { nodes: number; first: NodeEffect | null } {
  let nodes = 0;
  const seen: string[] = [];
  let first: NodeEffect | null = null;
  for (const id of ids) {
    const node: Node | undefined = doc.nodes[id];
    if (!node) continue;
    const list = node.effects ?? [];
    if (!list.length) continue;
    nodes++;
    for (const fx of list) {
      const key = JSON.stringify(fx);
      if (seen.includes(key)) continue;
      seen.push(key);
      if (!first) first = fx;
    }
  }
  return { nodes, first };
}

function normEffect(fx: NodeEffect): NodeEffect | null {
  if (!fx || typeof fx !== "object") return null;
  if (fx.kind === "blur") {
    return { kind: "blur", radius: clampNum(fx.radius, 0, 400, 4) };
  }
  if (fx.kind === "dropShadow") {
    return {
      kind: "dropShadow",
      dx: clampNum(fx.dx, -2000, 2000, 0),
      dy: clampNum(fx.dy, -2000, 2000, 0),
      blur: clampNum(fx.blur, 0, 400, 4),
      color: normHex(fx.color),
      opacity: clampNum(fx.opacity, 0, 1, 0.45),
    };
  }
  if (fx.kind === "outerGlow" || fx.kind === "innerGlow") {
    return normalizeGlow(fx as GlowEffect);
  }
  if (fx.kind === "feather") {
    return normalizeFeather(fx as FeatherEffect);
  }
  if (fx.kind === "mosaic") {
    return normalizeMosaic(fx as MosaicEffect);
  }
  if (fx.kind === "crystallize") {
    return normalizeCrystallize(fx as CrystallizeEffect);
  }
  if (fx.kind === "pointillize") {
    return normalizePointillize(fx as PointillizeEffect);
  }
  if (fx.kind === "halftone") {
    return normalizeHalftone(fx as HalftoneEffect);
  }
  if (fx.kind === "radialBlur") {
    return normalizeRadialBlur(fx as RadialBlurEffect);
  }
  if (fx.kind === "scribble") {
    return normalizeScribble(fx as ScribbleEffect);
  }
  if (fx.kind === "cutout") {
    return normalizeCutout(fx as CutoutEffect);
  }
  if (fx.kind === "watercolor") {
    return normalizeWatercolor(fx as WatercolorEffect);
  }
  if (fx.kind === "dryBrush") {
    return normalizeDryBrush(fx as DryBrushEffect);
  }
  if (fx.kind === "posterEdges") {
    return normalizePosterEdges(fx as PosterEdgesEffect);
  }
  if (fx.kind === "plasticWrap") {
    return normalizePlasticWrap(fx as PlasticWrapEffect);
  }
  if (fx.kind === "filmGrain") {
    return normalizeFilmGrain(fx as FilmGrainEffect);
  }
  if (fx.kind === "fresco") {
    return normalizeFresco(fx as FrescoEffect);
  }
  if (fx.kind === "roughPastels") {
    return normalizeRoughPastels(fx as RoughPastelsEffect);
  }
  if (fx.kind === "sponge") {
    return normalizeSponge(fx as SpongeEffect);
  }
  if (fx.kind === "coloredPencil") {
    return normalizeColoredPencil(fx as ColoredPencilEffect);
  }
  if (fx.kind === "texturizer") {
    return normalizeTexturizer(fx as TexturizerEffect);
  }
  if (fx.kind === "smudgeStick") {
    return normalizeSmudgeStick(fx as SmudgeStickEffect);
  }
  if (fx.kind === "neonGlow") {
    return normalizeNeonGlow(fx as NeonGlowEffect);
  }
  if (fx.kind === "paletteKnife") {
    return normalizePaletteKnife(fx as PaletteKnifeEffect);
  }
  if (fx.kind === "warp") {
    const o = normalizeWarp(fx as unknown as WarpOptions);
    return { kind: "warp", style: o.style, bend: o.bend, distH: o.distH, distV: o.distV };
  }
  if (fx.kind === "distort") {
    const o = normalizeDistort(fx as unknown as DistortOptions);
    return { kind: "distort", ...o };
  }
  if (fx.kind === "shape") {
    return { kind: "shape", shape: normalizeConvertShape(fx.shape as ConvertShapeOptions) };
  }
  if (fx.kind === "transform") {
    return { kind: "transform", opts: normalizeTransformEffect(fx.opts as TransformEffectOptions) };
  }
  return null;
}

/** .vex 载入时清洗效果栈：丢掉未知类型与坏字段，同类只留最后一条，最多 MAX_EFFECTS 条。 */
export function normalizeEffects(doc: VexaDoc): void {
  for (const node of Object.values(doc.nodes)) {
    if (!node.effects) continue;
    if (!Array.isArray(node.effects)) {
      delete node.effects;
      continue;
    }
    const dedup: NodeEffect[] = [];
    for (const raw of node.effects) {
      const fx = normEffect(raw);
      if (!fx) continue;
      const at = dedup.findIndex((old) => old.kind === fx.kind);
      if (at >= 0) dedup.splice(at, 1);
      dedup.push(fx);
    }
    const next = dedup.slice(-MAX_EFFECTS);
    if (next.length) node.effects = next;
    else delete node.effects;
  }
}
