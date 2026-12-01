/** 宽度配置文件：把 Illustrator 的 Profile 下拉映射成宽度点；也提供两个翻转。 */
import type { Stroke, WidthPoint } from "./types";

export interface WidthProfileDef {
  id: string;
  label: string;
  hint: string;
  /** 沿路径的 (t, 倍数) 采样，左右对称；uniform 用空数组表示清空宽度点。 */
  points: Array<{ t: number; f: number }>;
}

/** 与 Illustrator 一致的“均匀 + 宽度配置文件 1–4”。 */
export const WIDTH_PROFILES: WidthProfileDef[] = [
  { id: "uniform", label: "均匀", hint: "等宽描边，清空宽度点", points: [] },
  {
    id: "p1",
    label: "宽度配置文件 1",
    hint: "两端尖、中间粗",
    points: [
      { t: 0, f: 0.12 },
      { t: 0.5, f: 1 },
      { t: 1, f: 0.12 },
    ],
  },
  {
    id: "p2",
    label: "宽度配置文件 2",
    hint: "起点尖、末端粗",
    points: [
      { t: 0, f: 0.12 },
      { t: 0.55, f: 0.85 },
      { t: 1, f: 1 },
    ],
  },
  {
    id: "p3",
    label: "宽度配置文件 3",
    hint: "起点粗、末端尖",
    points: [
      { t: 0, f: 1 },
      { t: 0.45, f: 0.85 },
      { t: 1, f: 0.12 },
    ],
  },
  {
    id: "p4",
    label: "宽度配置文件 4",
    hint: "中段鼓、两端略收",
    points: [
      { t: 0, f: 0.55 },
      { t: 0.5, f: 1 },
      { t: 1, f: 0.55 },
    ],
  },
];

export const profileById = (id: string) => WIDTH_PROFILES.find((p) => p.id === id) ?? WIDTH_PROFILES[0];

/** 反查当前描边最接近哪个配置文件；对不上时按自定义处理。 */
export function detectProfile(stroke: Stroke): string {
  const pts = stroke.widthPoints;
  if (!pts || pts.length < 2) return "uniform";
  for (const def of WIDTH_PROFILES) {
    if (!def.points.length) continue;
    if (def.points.length !== pts.length) continue;
    const hit = def.points.every((q, i) => Math.abs(pts[i].t - q.t) < 0.02 && Math.abs(pts[i].left - q.f) < 0.02 && Math.abs(pts[i].right - q.f) < 0.02);
    if (hit) return def.id;
  }
  return "custom";
}

export const profileLabel = (id: string) => (id === "custom" ? "自定义" : profileById(id).label);

/** 应用配置文件；uniform 直接清空宽度点。返回是否改动。 */
export function applyWidthProfile(stroke: Stroke, id: string): boolean {
  const def = profileById(id);
  if (!def.points.length) {
    if (!stroke.widthPoints?.length) return false;
    delete stroke.widthPoints;
    return true;
  }
  stroke.widthPoints = def.points.map<WidthPoint>((q) => ({ t: q.t, left: q.f, right: q.f }));
  return true;
}

/** 左右翻转：交换每个宽度点的 left / right。 */
export function flipProfileSides(stroke: Stroke): boolean {
  const pts = stroke.widthPoints;
  if (!pts || pts.length < 2) return false;
  for (const p of pts) {
    const l = p.left;
    p.left = p.right;
    p.right = l;
  }
  return true;
}

/** 前后翻转：沿路径把 t 镜像（0↔1），并保持数组升序。 */
export function flipProfileEnds(stroke: Stroke): boolean {
  const pts = stroke.widthPoints;
  if (!pts || pts.length < 2) return false;
  stroke.widthPoints = pts
    .map((p) => ({ t: 1 - p.t, left: p.left, right: p.right }))
    .sort((a, b) => a.t - b.t);
  return true;
}
