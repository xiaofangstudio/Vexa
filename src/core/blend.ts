/** 对象 > 混合：在两个形状之间插值生成过渡对象。
 *
 * 结构相同的两条路径（子路径数、每条锚点数、闭合性都一致）直接按锚点插值，曲线原样保留；
 * 结构不同则各自按等弧长重采样成折线再插值，所以「矩形 → 圆」这类也能混。
 * 混合结果是编组：两个原对象留在组内首尾，中间夹着过渡对象；「释放混合」只删过渡、把原对象放回原层级。
 */
import { newId } from "./docOps";
import { flatten } from "./geom";
import { groupNodes } from "./vectorOps";
import { anchorAt, type Anchor, type Node as DocNode, type Paint, type PathNode, type Pt, type Stroke, type SubPath, type VexaDoc } from "./types";

export const DEFAULT_BLEND_STEPS = 12;
export const MIN_BLEND_STEPS = 1;
export const MAX_BLEND_STEPS = 200;
/** 「指定的距离」默认间距（文档单位 px），与 Illustrator 一样由用户改。 */
export const DEFAULT_BLEND_DISTANCE = 40;
export const MIN_BLEND_DISTANCE = 1;
export const MAX_BLEND_DISTANCE = 2000;

export const clampBlendSteps = (v: number): number => {
  if (!Number.isFinite(v)) return DEFAULT_BLEND_STEPS;
  return Math.max(MIN_BLEND_STEPS, Math.min(MAX_BLEND_STEPS, Math.round(v)));
};

export const clampBlendDistance = (v: number | undefined): number => {
  if (v === undefined || !Number.isFinite(v) || v <= 0) return DEFAULT_BLEND_DISTANCE;
  return Math.max(MIN_BLEND_DISTANCE, Math.min(MAX_BLEND_DISTANCE, Math.round(v)));
};

/* ---------------- 颜色 ---------------- */

interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

/** 认 #rgb / #rrggbb / rgb() / rgba()；认不出的返回 null（调用方退回「取近端」。 */
export function parseColor(raw: string): Rgba | null {
  const s = (raw || "").trim().toLowerCase();
  if (!s) return null;
  if (s.startsWith("#")) {
    const hex = s.slice(1);
    if (hex.length === 3) {
      const r = parseInt(hex[0] + hex[0], 16);
      const g = parseInt(hex[1] + hex[1], 16);
      const b = parseInt(hex[2] + hex[2], 16);
      return Number.isNaN(r + g + b) ? null : { r, g, b, a: 1 };
    }
    if (hex.length === 6 || hex.length === 8) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
      return Number.isNaN(r + g + b + a) ? null : { r, g, b, a };
    }
    return null;
  }
  const m = s.match(/^rgba?\(([^)]+)\)$/);
  if (!m) return null;
  const parts = m[1].split(",").map((p) => p.trim());
  if (parts.length < 3) return null;
  const nums = parts.map((p) => parseFloat(p));
  if (nums.slice(0, 3).some((n) => Number.isNaN(n))) return null;
  return { r: nums[0], g: nums[1], b: nums[2], a: Number.isNaN(nums[3]) || parts.length < 4 ? 1 : nums[3] };
}

const hex2 = (n: number): string => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");

export function formatColor(c: Rgba): string {
  const base = `#${hex2(c.r)}${hex2(c.g)}${hex2(c.b)}`;
  return c.a >= 0.999 ? base : `${base}${hex2(c.a * 255)}`;
}

export function mixColor(a: Rgba, b: Rgba, t: number): Rgba {
  return {
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
    a: a.a + (b.a - a.a) * t,
  };
}

/** 两个实色之间插值；非实色（渐变 / 图案 / 无）按 t 取近端，保证过渡形状不会凭空变色。 */
export function lerpPaint(a: Paint, b: Paint, t: number): Paint {
  if (a.kind === "solid" && b.kind === "solid") {
    const ca = parseColor(a.color);
    const cb = parseColor(b.color);
    if (ca && cb) {
      return { kind: "solid", color: formatColor(mixColor(ca, cb, t)), opacity: a.opacity + (b.opacity - a.opacity) * t };
    }
  }
  if (a.kind === "none" && b.kind === "none") return { ...a };
  const near = t < 0.5 ? a : b;
  return { ...near };
}

export function lerpStroke(a: Stroke, b: Stroke, t: number): Stroke {
  const width = a.width + (b.width - a.width) * t;
  if (a.kind === "solid" && b.kind === "solid") {
    const ca = parseColor(a.color);
    const cb = parseColor(b.color);
    if (ca && cb) {
      return { ...a, color: formatColor(mixColor(ca, cb, t)), opacity: a.opacity + (b.opacity - a.opacity) * t, width };
    }
  }
  return { ...(t < 0.5 ? a : b), width };
}

/* ---------------- 几何 ---------------- */

const dist = (a: Pt, b: Pt): number => Math.hypot(b.x - a.x, b.y - a.y);

/** 按等弧长把一条子路径重采样成 count 个角点的折线（闭合环首尾不重复）。 */
export function resampleSubpath(sub: SubPath, count: number): Anchor[] {
  const n = Math.max(2, Math.round(count));
  const poly = flatten(sub, 20);
  if (poly.length < 2) return sub.anchors.map((a) => anchorAt(a.x, a.y));
  const ring = sub.closed && poly.length > 2 && dist(poly[0], poly[poly.length - 1]) < 1e-9 ? poly.slice(0, -1) : poly;
  if (ring.length < 2) return sub.anchors.map((a) => anchorAt(a.x, a.y));
  const segs = sub.closed ? ring.length : ring.length - 1;
  const lens: number[] = [0];
  for (let i = 0; i < segs; i++) {
    const p = ring[i];
    const q = ring[(i + 1) % ring.length];
    lens.push(lens[i] + dist(p, q));
  }
  const total = lens[segs];
  const out: Anchor[] = [];
  if (total < 1e-9) {
    for (let i = 0; i < n; i++) out.push(anchorAt(ring[0].x, ring[0].y));
    return out;
  }
  let k = 0;
  for (let i = 0; i < n; i++) {
    const target = sub.closed ? (total * i) / n : (total * i) / (n - 1);
    while (k < segs - 1 && lens[k + 1] < target) k++;
    const segLen = lens[k + 1] - lens[k];
    const t = segLen > 1e-9 ? Math.max(0, Math.min(1, (target - lens[k]) / segLen)) : 0;
    const p = ring[k];
    const q = ring[(k + 1) % ring.length];
    out.push(anchorAt(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t));
  }
  return out;
}

const lerpPt = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** 手柄插值：两端都没手柄就保持直线，任一侧有手柄则按「该端点自身」补齐再插值。 */
function lerpHook(ha: Pt | null, hb: Pt | null, pa: Pt, pb: Pt, t: number): Pt | null {
  if (!ha && !hb) return null;
  return lerpPt(ha ?? pa, hb ?? pb, t);
}

export function lerpAnchors(a: Anchor[], b: Anchor[], t: number): Anchor[] {
  const out: Anchor[] = [];
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    const p = a[i];
    const q = b[i];
    const pos = lerpPt(p, q, t);
    out.push({
      x: pos.x,
      y: pos.y,
      hIn: lerpHook(p.hIn, q.hIn, p, q, t),
      hOut: lerpHook(p.hOut, q.hOut, p, q, t),
      smooth: p.smooth && q.smooth,
    });
  }
  return out;
}

/** 两条结构相同的路径可以按锚点直接插值（曲线不被打成折线）。 */
export function sameStructure(a: PathNode, b: PathNode): boolean {
  if (a.subpaths.length !== b.subpaths.length) return false;
  return a.subpaths.every((s, i) => {
    const t = b.subpaths[i];
    return !!t && s.closed === t.closed && s.anchors.length === t.anchors.length;
  });
}

/** 结构不同时的重采样密度：取两边锚点数的较大值的两倍，夹在 24–96 之间。 */
function resampleCount(a: PathNode, b: PathNode): number {
  let most = 1;
  for (const sub of [...a.subpaths, ...b.subpaths]) most = Math.max(most, sub.anchors.length);
  return Math.max(24, Math.min(96, most * 2));
}

/** 在 t（0–1）处取两个路径的过渡几何。 */
export function blendSubpaths(a: PathNode, b: PathNode, t: number): SubPath[] {
  if (sameStructure(a, b)) {
    return a.subpaths.map((s, i) => ({
      anchors: lerpAnchors(s.anchors, b.subpaths[i].anchors, t),
      closed: s.closed,
    }));
  }
  const count = resampleCount(a, b);
  return a.subpaths.map((s, i) => {
    const other = b.subpaths[i];
    return {
      // 闭合性不一致时以第一条为准：过渡体保持 a 的拓扑，避免出现半开半闭的怪形状
      closed: s.closed,
      anchors: lerpAnchors(resampleSubpath(s, count), resampleSubpath(other, count), t),
    };
  });
}

/* ---------------- 混合轴（替换混合轴） ---------------- */

/** 子路径集合的锚点质心；过渡沿轴摆放时用它算位移。 */
function centroidOf(subs: SubPath[]): Pt {
  let sx = 0;
  let sy = 0;
  let n = 0;
  for (const s of subs) {
    for (const a of s.anchors) {
      sx += a.x;
      sy += a.y;
      n++;
    }
  }
  return n ? { x: sx / n, y: sy / n } : { x: 0, y: 0 };
}

/** 轴路径折线采样：按子路径顺序拼接，闭合子路径补回起点。 */
function spineSamples(spine: SubPath[]): { pts: Pt[]; total: number } {
  const pts: Pt[] = [];
  for (const s of spine) {
    const poly = flatten(s, 24);
    if (poly.length < 2) continue;
    for (const p of poly) {
      const last = pts[pts.length - 1];
      if (!last || dist(last, p) > 1e-9) pts.push(p);
    }
    if (s.closed) {
      const first = poly[0];
      const last = pts[pts.length - 1];
      if (dist(last, first) > 1e-9) pts.push(first);
    }
  }
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += dist(pts[i - 1], pts[i]);
  return { pts, total };
}

/** 混合轴长度（没有自定义轴时为 0）。 */
export function blendSpineLength(spine: SubPath[] | undefined): number {
  return spine && spine.length ? spineSamples(spine).total : 0;
}

/** 取混合轴上弧长比例 t（0–1）处的点。 */
export function spinePointAt(spine: SubPath[], t: number): Pt | null {
  const { pts, total } = spineSamples(spine);
  if (!pts.length) return null;
  if (pts.length === 1 || total < 1e-9) return pts[0];
  const target = Math.max(0, Math.min(1, t)) * total;
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const seg = dist(pts[i - 1], pts[i]);
    if (acc + seg >= target) {
      const k = seg > 1e-9 ? (target - acc) / seg : 0;
      return lerpPt(pts[i - 1], pts[i], k);
    }
    acc += seg;
  }
  return pts[pts.length - 1];
}

/** 整体平移一组子路径（过渡沿轴摆放用，形状与朝向不变）。 */
export function translateSubpaths(subs: SubPath[], dx: number, dy: number): SubPath[] {
  if (!dx && !dy) return subs;
  return subs.map((s) => ({
    ...s,
    anchors: s.anchors.map((a) => ({
      ...a,
      x: a.x + dx,
      y: a.y + dy,
      hIn: a.hIn ? { x: a.hIn.x + dx, y: a.hIn.y + dy } : a.hIn,
      hOut: a.hOut ? { x: a.hOut.x + dx, y: a.hOut.y + dy } : a.hOut,
    })),
  }));
}

/** t 处的过渡几何：有自定义混合轴时把过渡整体挪到轴上（质心落在弧长 t 处）。 */
export function stepGeometry(a: PathNode, b: PathNode, t: number, spine?: SubPath[]): SubPath[] {
  const subs = blendSubpaths(a, b, t);
  if (!spine || !spine.length) return subs;
  const on = spinePointAt(spine, t);
  if (!on) return subs;
  const ca = centroidOf(a.subpaths);
  const cb = centroidOf(b.subpaths);
  const straight = lerpPt(ca, cb, t);
  return translateSubpaths(subs, on.x - straight.x, on.y - straight.y);
}

/** 把一条路径设成混合组的混合轴：路径被吸收（不再单独存在），几何存进组成员的 `blendSpine`。 */
export function setBlendSpine(doc: VexaDoc, groupId: string, pathId: string): { ok: boolean; length?: number; error?: string } {
  const g = doc.nodes[groupId];
  if (!isBlendGroup(g) || g.kind !== "group") return { ok: false, error: "请同时选中一个混合对象和一条路径" };
  const p = doc.nodes[pathId];
  if (!p || p.kind !== "path") return { ok: false, error: "混合轴必须是一条路径" };
  if (p.locked) return { ok: false, error: "作为混合轴的路径被锁定" };
  if (g.children.includes(pathId)) return { ok: false, error: "混合轴不能是混合自身的原对象" };
  const spine = p.subpaths.map((s) => ({ closed: s.closed, anchors: s.anchors.map((a) => ({ ...a })) }));
  if (!blendSpineLength(spine)) return { ok: false, error: "这条路径长度为 0，无法作为混合轴" };
  // 路径被混合吸收：先从它所在的层级里摘掉
  const host = findHostList(doc, pathId);
  if (host) {
    const at = host.indexOf(pathId);
    if (at >= 0) host.splice(at, 1);
  }
  delete doc.nodes[pathId];
  g.blendSpine = spine;
  refreshBlends(doc);
  return { ok: true, length: Math.round(blendSpineLength(spine)) };
}

/** 取消自定义混合轴，回到两端直连。 */
export function clearBlendSpine(doc: VexaDoc, groupId: string): boolean {
  const g = doc.nodes[groupId];
  if (!isBlendGroup(g) || g.kind !== "group" || !g.blendSpine) return false;
  delete g.blendSpine;
  refreshBlends(doc);
  return true;
}

/** 混合轴信息：有没有自定义轴、长度多少。 */
export function blendSpineInfo(n: DocNode | undefined): { custom: boolean; length: number } | null {
  if (!n || n.kind !== "group" || !isBlendGroup(n)) return null;
  const custom = !!n.blendSpine && n.blendSpine.length > 0;
  return { custom, length: custom ? Math.round(blendSpineLength(n.blendSpine)) : 0 };
}

/** 反向堆叠：把混合组的 children 倒序，前后遮挡关系翻转（几何不变）。 */
export function reverseBlendStack(doc: VexaDoc, ids: string[]): number {
  let done = 0;
  for (const id of ids) {
    const g = doc.nodes[id];
    if (!isBlendGroup(g) || g.kind !== "group") continue;
    g.children = [...g.children].reverse();
    done++;
  }
  return done;
}

/* ---------------- 混合的建立 / 重建 / 释放 ---------------- */

/** 过渡的间距方式：指定步数 / 指定距离 / 平滑颜色（自动步数）。 */
export type BlendSpacing = "steps" | "distance" | "smooth";

export interface BlendOptions {
  steps?: number;
  spacing?: BlendSpacing;
  distance?: number;
}

/** 按结构配对两组锚点（结构不同就两边一起重采样），供「距离 / 平滑颜色」算间距用。 */
function pairedAnchors(a: PathNode, b: PathNode): { p: Pt; q: Pt }[] {
  const out: { p: Pt; q: Pt }[] = [];
  if (sameStructure(a, b)) {
    a.subpaths.forEach((s, i) => {
      const other = b.subpaths[i];
      s.anchors.forEach((p, k) => out.push({ p, q: other.anchors[k] }));
    });
    return out;
  }
  const count = resampleCount(a, b);
  a.subpaths.forEach((s, i) => {
    const pa = resampleSubpath(s, count);
    const pb = resampleSubpath(b.subpaths[i], count);
    pa.forEach((p, k) => out.push({ p, q: pb[k] }));
  });
  return out;
}

/** 两个原对象对应锚点之间的平均位移，作为「指定距离」的分母。 */
export function blendMeanDistance(a: PathNode, b: PathNode): number {
  const pairs = pairedAnchors(a, b);
  if (!pairs.length) return 0;
  let sum = 0;
  for (const { p, q } of pairs) sum += Math.hypot(q.x - p.x, q.y - p.y);
  return sum / pairs.length;
}

/** 两端在颜色上的最大差异（RGB 各通道 + 透明度），0–255 量级。 */
export function blendColorDistance(a: PathNode, b: PathNode): number {
  let worst = 0;
  const ca = a.fill.kind === "solid" ? parseColor(a.fill.color) : null;
  const cb = b.fill.kind === "solid" ? parseColor(b.fill.color) : null;
  if (ca && cb) {
    worst = Math.max(worst, Math.abs(ca.r - cb.r), Math.abs(ca.g - cb.g), Math.abs(ca.b - cb.b), Math.abs(ca.a - cb.a) * 255);
  }
  const sa = a.stroke.kind === "solid" ? parseColor(a.stroke.color) : null;
  const sb = b.stroke.kind === "solid" ? parseColor(b.stroke.color) : null;
  if (sa && sb) {
    worst = Math.max(worst, Math.abs(sa.r - sb.r), Math.abs(sa.g - sb.g), Math.abs(sa.b - sb.b), Math.abs(sa.a - sb.a) * 255);
  }
  worst = Math.max(worst, Math.abs(a.opacity - b.opacity) * 255);
  return worst;
}

/** 指定距离 → 步数：平均位移除以间距，再减 1（N 个过渡把区间分成 N+1 段）。 */
export function stepsForDistance(a: PathNode, b: PathNode, distance: number): number {
  const gap = clampBlendDistance(distance);
  return clampBlendSteps(Math.round(blendMeanDistance(a, b) / gap) - 1);
}

/** 平滑颜色 → 步数：每步颜色差控制在 6 级以内，至少 2 步、最多 200 步。 */
export function stepsForSmooth(a: PathNode, b: PathNode): number {
  return clampBlendSteps(Math.max(2, Math.round(blendColorDistance(a, b) / 6)));
}

/** 把（间距方式, 步数, 距离）折算成实际要生成的过渡数量。 */
export function resolveBlendSteps(
  a: PathNode,
  b: PathNode,
  opts?: BlendOptions,
): { steps: number; spacing: BlendSpacing; distance?: number } {
  const spacing: BlendSpacing = opts?.spacing ?? "steps";
  if (spacing === "distance") {
    const distance = clampBlendDistance(opts?.distance);
    return { steps: stepsForDistance(a, b, distance), spacing, distance };
  }
  if (spacing === "smooth") return { steps: stepsForSmooth(a, b), spacing };
  return { steps: clampBlendSteps(opts?.steps ?? DEFAULT_BLEND_STEPS), spacing: "steps" };
}

export interface BlendOutcome {
  /** 新建（或重建后的）混合组 id；失败时为 null。 */
  group: string | null;
  /** 这一轮新建的过渡对象。 */
  created: string[];
  steps: number;
  spacing?: BlendSpacing;
  error?: string;
}

const isPath = (n: DocNode | undefined): n is PathNode => !!n && n.kind === "path";

function makeStepNode(doc: VexaDoc, a: PathNode, b: PathNode, t: number, label: string, spine?: SubPath[]): PathNode {
  return {
    kind: "path",
    id: newId(doc, "b"),
    name: label,
    subpaths: stepGeometry(a, b, t, spine),
    fill: lerpPaint(a.fill, b.fill, t),
    stroke: lerpStroke(a.stroke, b.stroke, t),
    opacity: a.opacity + (b.opacity - a.opacity) * t,
    visible: true,
    locked: false,
  };
}

/** 在两个对象之间建立混合；成功返回混合组 id 与过渡对象 id 列表。 */
export function makeBlend(doc: VexaDoc, ids: string[], opts?: BlendOptions): BlendOutcome {
  if (ids.length !== 2) return { group: null, created: [], steps: clampBlendSteps(opts?.steps ?? DEFAULT_BLEND_STEPS), error: "混合需要正好两个对象（请先选中两个形状）" };
  const a = doc.nodes[ids[0]];
  const b = doc.nodes[ids[1]];
  if (!a || !b) return { group: null, created: [], steps: clampBlendSteps(opts?.steps ?? DEFAULT_BLEND_STEPS), error: "选中的对象已不存在" };
  if (!isPath(a) || !isPath(b)) return { group: null, created: [], steps: clampBlendSteps(opts?.steps ?? DEFAULT_BLEND_STEPS), error: "混合目前只支持路径对象（文字、位图、编组不参与）" };
  if (a.locked || b.locked) return { group: null, created: [], steps: clampBlendSteps(opts?.steps ?? DEFAULT_BLEND_STEPS), error: "选中的对象被锁定" };
  if (a.subpaths.length !== b.subpaths.length) {
    return { group: null, created: [], steps: clampBlendSteps(opts?.steps ?? DEFAULT_BLEND_STEPS), error: `两条路径的子路径数量不一致（${a.subpaths.length} vs ${b.subpaths.length}），先统一结构再混合` };
  }
  const resolved = resolveBlendSteps(a, b, opts);
  const steps = resolved.steps;
  const layer = groupNodes(doc, ids);
  if (!layer) return { group: null, created: [], steps, error: "两个对象必须在同一层级" };

  const created = buildSteps(doc, a, b, steps);
  const g = doc.nodes[layer];
  if (g && g.kind === "group") {
    g.name = "混合";
    g.blendSteps = steps;
    g.blendSpacing = resolved.spacing === "steps" ? undefined : resolved.spacing;
    g.blendDistance = resolved.spacing === "distance" ? resolved.distance : undefined;
    g.children = [a.id, ...created, b.id];
  }
  return { group: layer, created, steps, spacing: resolved.spacing };
}

function buildSteps(doc: VexaDoc, a: PathNode, b: PathNode, steps: number, spine?: SubPath[]): string[] {
  const created: string[] = [];
  for (let i = 1; i <= steps; i++) {
    const t = i / (steps + 1);
    const node = makeStepNode(doc, a, b, t, `混合 ${i}`, spine);
    // 过渡对象只挂在混合组的 children 里，不进根层（addNode 会往 root 里加一份）
    doc.nodes[node.id] = node;
    created.push(node.id);
  }
  return created;
}

/** 重设已有混合组的间距：删掉旧过渡，按新的步数 / 距离 / 平滑颜色重新生成。 */
export function rebuildBlend(doc: VexaDoc, groupId: string, opts: BlendOptions = {}): BlendOutcome {
  const g = doc.nodes[groupId];
  if (!g || g.kind !== "group" || !g.blendSteps) return { group: null, created: [], steps: clampBlendSteps(opts.steps ?? DEFAULT_BLEND_STEPS), error: "选中的不是混合对象" };
  const head = doc.nodes[g.children[0]];
  const tail = doc.nodes[g.children[g.children.length - 1]];
  if (!isPath(head) || !isPath(tail)) return { group: null, created: [], steps: clampBlendSteps(opts.steps ?? DEFAULT_BLEND_STEPS), error: "混合的两个原对象已丢失" };
  const resolved = resolveBlendSteps(head, tail, opts);
  const next = resolved.steps;
  for (const id of g.children.slice(1, -1)) delete doc.nodes[id];
  const created = buildSteps(doc, head, tail, next, g.blendSpine);
  g.children = [head.id, ...created, tail.id];
  g.blendSteps = next;
  g.blendSpacing = resolved.spacing === "steps" ? undefined : resolved.spacing;
  g.blendDistance = resolved.spacing === "distance" ? resolved.distance : undefined;
  return { group: groupId, created, steps: next, spacing: resolved.spacing };
}

/** 释放混合：删掉过渡对象，把两个原对象放回原层级；返回被释放的对象 id。 */
export function releaseBlend(doc: VexaDoc, ids: string[]): { freed: string[]; removed: number } {
  const freed: string[] = [];
  let removed = 0;
  const groups: string[] = [];
  for (const id of ids) {
    const n = doc.nodes[id];
    if (n && n.kind === "group" && n.blendSteps) groups.push(id);
  }
  for (const gid of groups) {
    const g = doc.nodes[gid];
    if (!g || g.kind !== "group") continue;
    for (const child of g.children.slice(1, -1)) {
      if (doc.nodes[child]) {
        delete doc.nodes[child];
        removed++;
      }
    }
    g.children = g.children.slice(0, 1).concat(g.children.slice(-1));
    g.blendSteps = undefined;
    const after = ungroupOne(doc, gid);
    freed.push(...after);
  }
  return { freed, removed };
}

/** 把单个组拆回原层级（释放混合专用，避免删掉组内节点后还留着空组）。 */
function ungroupOne(doc: VexaDoc, gid: string): string[] {
  const g = doc.nodes[gid];
  if (!g || g.kind !== "group") return [];
  const children = g.children.filter((c) => !!doc.nodes[c]);
  const host = findHostList(doc, gid);
  if (host) {
    const at = host.indexOf(gid);
    if (at >= 0) host.splice(at, 1, ...children);
  } else {
    doc.root.push(...children);
  }
  delete doc.nodes[gid];
  return children;
}

function findHostList(doc: VexaDoc, id: string): string[] | null {
  if (doc.root.includes(id)) return doc.root;
  for (const n of Object.values(doc.nodes)) {
    if (n.kind === "group" && n.children.includes(id)) return n.children;
  }
  return null;
}

/** 选中对象里是否为混合组（菜单可用性判断）。 */
export function isBlendGroup(n: DocNode | undefined): boolean {
  return !!n && n.kind === "group" && typeof n.blendSteps === "number" && n.blendSteps > 0;
}

/** 混合组的步数与原对象数量（间距方式随结果一起给出）。 */
export function blendInfoOf(n: DocNode | undefined): { steps: number; objects: number; spacing: BlendSpacing; distance: number } | null {
  if (!n || n.kind !== "group" || !isBlendGroup(n)) return null;
  const spacing: BlendSpacing = n.blendSpacing === "distance" || n.blendSpacing === "smooth" ? n.blendSpacing : "steps";
  return { steps: n.blendSteps ?? 0, objects: 2, spacing, distance: clampBlendDistance(n.blendDistance) };
}

/** 间距方式的中文名，菜单与提示共用。 */
export const BLEND_SPACING_LABELS: Record<BlendSpacing, string> = {
  steps: "指定的步数",
  distance: "指定的距离",
  smooth: "平滑颜色",
};

/**
 * 让混合「活」起来：按两个原对象当前的几何与颜色，把中间过渡原地重算一遍。
 *
 * 每次文档变动（拖动、缩放、改锚点、改颜色）后调用；过渡对象沿用原来的 id，
 * 所以选中状态、图层位置、撤销栈都不受影响。返回被重算的过渡对象数量。
 */
export function refreshBlends(doc: VexaDoc): number {
  let updated = 0;
  for (const n of Object.values(doc.nodes)) {
    if (n.kind !== "group" || !n.blendSteps || n.blendSteps <= 0) continue;
    const ids = n.children;
    if (ids.length < 3) continue;
    const head = doc.nodes[ids[0]];
    const tail = doc.nodes[ids[ids.length - 1]];
    if (!isPath(head) || !isPath(tail) || head.id === tail.id) continue;
    const steps = n.blendSteps;
    const auto = n.blendSpacing === "distance" || n.blendSpacing === "smooth";
    // 「指定距离 / 平滑颜色」的过渡数量本身取决于两端现状：先按新几何 / 新颜色折算一次
    if (auto) {
      const next = n.blendSpacing === "distance"
        ? stepsForDistance(head, tail, clampBlendDistance(n.blendDistance))
        : stepsForSmooth(head, tail);
      if (next !== steps) {
        for (const id of ids.slice(1, -1)) delete doc.nodes[id];
        const created = buildSteps(doc, head, tail, next, n.blendSpine);
        n.children = [head.id, ...created, tail.id];
        n.blendSteps = next;
        updated += created.length;
        continue;
      }
    }
    const mids = ids.slice(1, -1).map((id) => doc.nodes[id]).filter(isPath);
    // 原对象结构被改到「锚点数对不上」时，步数不变但需要重采样；数量不一致就整体重建
    if (mids.length !== steps) {
      for (const old of mids) delete doc.nodes[old.id];
      const created = buildSteps(doc, head, tail, steps, n.blendSpine);
      n.children = [head.id, ...created, tail.id];
      updated += created.length;
      continue;
    }
    for (let i = 0; i < mids.length; i++) {
      const t = (i + 1) / (steps + 1);
      const node = mids[i];
      node.subpaths = stepGeometry(head, tail, t, n.blendSpine);
      node.fill = lerpPaint(head.fill, tail.fill, t);
      node.stroke = lerpStroke(head.stroke, tail.stroke, t);
      node.opacity = head.opacity + (tail.opacity - head.opacity) * t;
      const visible = head.visible && tail.visible;
      node.visible = visible;
      updated++;
    }
  }
  return updated;
}

/* ---------------- 扩展混合 ---------------- */

/** 能扩展的混合组：带 blendSteps 且还存在的组。 */
export function expandableBlendIds(doc: VexaDoc, ids: readonly string[]): string[] {
  const out: string[] = [];
  for (const id of ids) {
    const n: DocNode | undefined = (doc.nodes as Record<string, DocNode>)[id];
    if (!n || n.kind !== "group" || n.blendSteps === undefined) continue;
    if (out.includes(id)) continue;
    out.push(id);
  }
  return out;
}

/**
 * 扩展混合：去掉「混合组」标记，过渡对象原地保留成普通组。
 * 之后 refreshBlends 不再重算它，端点移动也不会改过渡。
 */
export function expandBlend(doc: VexaDoc, ids: readonly string[]): { expanded: number; kept: number } {
  let expanded = 0;
  let kept = 0;
  for (const id of expandableBlendIds(doc, ids)) {
    const n = (doc.nodes as Record<string, DocNode>)[id];
    if (!n || n.kind !== "group") continue;
    kept += Math.max(0, n.children.length - 2);
    delete n.blendSteps;
    delete n.blendSpacing;
    delete n.blendDistance;
    delete n.blendSpine;
    if (!n.name.endsWith("（扩展）")) n.name = `${n.name}（扩展）`;
    expanded++;
  }
  return { expanded, kept };
}

export function expandLabel(r: { expanded: number; kept: number }): string {
  if (!r.expanded) return "选中的不是混合组";
  return `已扩展 ${r.expanded} 个混合，${r.kept} 个过渡对象定住成普通组`;
}

export function expandHint(total: number): string {
  return total > 0 ? `选中有 ${total} 个混合组可扩展` : "选中混合组后才能扩展";
}