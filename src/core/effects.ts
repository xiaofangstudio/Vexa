/**
 * 效果（Effect）：Illustrator「效果」菜单里非破坏性的外观效果。
 * 数据挂到节点上，画布、SVG 都按同一份参数渲染；原路径与填充描边不被改写。
 */
import type { Node, PathNode, VexaDoc } from "./types";
import { WARP_LABELS, warpNodeGeometry, type WarpOptions, type WarpStyle } from "./warp";
import { defaultWarp } from "./warp";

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

export type NodeEffect = DropShadowEffect | BlurEffect | WarpEffect;

export const EFFECT_LABELS: [NodeEffect["kind"], string][] = [
  ["dropShadow", "投影"],
  ["blur", "高斯模糊"],
  ["warp", "变形"],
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
  return defaultDropShadow();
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

/** 画布 / 导出共用的几何：有变形效果就返回折好的副本，否则原节点。 */
export function warpedGeometry<T extends Node>(node: T): T {
  if (node.kind !== "path") return node;
  const fx = warpEffectOf(node);
  if (!fx) return node;
  return warpNodeGeometry(node as unknown as PathNode, fx as unknown as WarpOptions) as unknown as T;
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
    if (fx.kind === "blur") {
      const r = clampNum(fx.radius, 0, 400, 4);
      if (r > 0) parts.push(`blur(${round(r * s)}px)`);
    } else {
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
  for (const fx of list) {
    if (fx.kind === "warp") continue; // 几何变形，不是滤镜
    if (fx.kind === "blur") {
      const r = clampNum(fx.radius, 0, 400, 4);
      if (r <= 0) continue;
      body += `<feGaussianBlur stdDeviation="${round(r / 2)}"/>`;
    } else {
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
  if (fx.kind === "blur") return `高斯模糊 半径 ${round(fx.radius)}`;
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
