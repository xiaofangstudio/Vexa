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

export const clampBlendSteps = (v: number): number => {
  if (!Number.isFinite(v)) return DEFAULT_BLEND_STEPS;
  return Math.max(MIN_BLEND_STEPS, Math.min(MAX_BLEND_STEPS, Math.round(v)));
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

/* ---------------- 混合的建立 / 重建 / 释放 ---------------- */

export interface BlendOptions {
  steps: number;
}

export interface BlendOutcome {
  /** 新建（或重建后的）混合组 id；失败时为 null。 */
  group: string | null;
  /** 这一轮新建的过渡对象。 */
  created: string[];
  steps: number;
  error?: string;
}

const isPath = (n: DocNode | undefined): n is PathNode => !!n && n.kind === "path";

function makeStepNode(doc: VexaDoc, a: PathNode, b: PathNode, t: number, label: string): PathNode {
  return {
    kind: "path",
    id: newId(doc, "b"),
    name: label,
    subpaths: blendSubpaths(a, b, t),
    fill: lerpPaint(a.fill, b.fill, t),
    stroke: lerpStroke(a.stroke, b.stroke, t),
    opacity: a.opacity + (b.opacity - a.opacity) * t,
    visible: true,
    locked: false,
  };
}

/** 在两个对象之间建立混合；成功返回混合组 id 与过渡对象 id 列表。 */
export function makeBlend(doc: VexaDoc, ids: string[], opts?: Partial<BlendOptions>): BlendOutcome {
  const steps = clampBlendSteps(opts?.steps ?? DEFAULT_BLEND_STEPS);
  if (ids.length !== 2) return { group: null, created: [], steps, error: "混合需要正好两个对象（请先选中两个形状）" };
  const a = doc.nodes[ids[0]];
  const b = doc.nodes[ids[1]];
  if (!a || !b) return { group: null, created: [], steps, error: "选中的对象已不存在" };
  if (!isPath(a) || !isPath(b)) return { group: null, created: [], steps, error: "混合目前只支持路径对象（文字、位图、编组不参与）" };
  if (a.locked || b.locked) return { group: null, created: [], steps, error: "选中的对象被锁定" };
  if (a.subpaths.length !== b.subpaths.length) {
    return { group: null, created: [], steps, error: `两条路径的子路径数量不一致（${a.subpaths.length} vs ${b.subpaths.length}），先统一结构再混合` };
  }
  const layer = groupNodes(doc, ids);
  if (!layer) return { group: null, created: [], steps, error: "两个对象必须在同一层级" };

  const created = buildSteps(doc, a, b, steps);
  const g = doc.nodes[layer];
  if (g && g.kind === "group") {
    g.name = "混合";
    g.blendSteps = steps;
    g.children = [a.id, ...created, b.id];
  }
  return { group: layer, created, steps };
}

function buildSteps(doc: VexaDoc, a: PathNode, b: PathNode, steps: number): string[] {
  const created: string[] = [];
  for (let i = 1; i <= steps; i++) {
    const node = makeStepNode(doc, a, b, i / (steps + 1), `混合 ${i}`);
    // 过渡对象只挂在混合组的 children 里，不进根层（addNode 会往 root 里加一份）
    doc.nodes[node.id] = node;
    created.push(node.id);
  }
  return created;
}

/** 重设已有混合组的步数：删掉旧过渡，按新步数在原对象之间重新生成。 */
export function rebuildBlend(doc: VexaDoc, groupId: string, steps: number): BlendOutcome {
  const g = doc.nodes[groupId];
  const next = clampBlendSteps(steps);
  if (!g || g.kind !== "group" || !g.blendSteps) return { group: null, created: [], steps: next, error: "选中的不是混合对象" };
  const head = doc.nodes[g.children[0]];
  const tail = doc.nodes[g.children[g.children.length - 1]];
  if (!isPath(head) || !isPath(tail)) return { group: null, created: [], steps: next, error: "混合的两个原对象已丢失" };
  for (const id of g.children.slice(1, -1)) delete doc.nodes[id];
  const created = buildSteps(doc, head, tail, next);
  g.children = [head.id, ...created, tail.id];
  g.blendSteps = next;
  return { group: groupId, created, steps: next };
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

/** 混合组的步数与原对象数量。 */
export function blendInfoOf(n: DocNode | undefined): { steps: number; objects: number } | null {
  if (!n || n.kind !== "group" || !isBlendGroup(n)) return null;
  return { steps: n.blendSteps ?? 0, objects: 2 };
}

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
    const mids = ids.slice(1, -1).map((id) => doc.nodes[id]).filter(isPath);
    // 原对象结构被改到「锚点数对不上」时，步数不变但需要重采样；数量不一致就整体重建
    if (mids.length !== steps) {
      for (const old of mids) delete doc.nodes[old.id];
      const created = buildSteps(doc, head, tail, steps);
      n.children = [head.id, ...created, tail.id];
      updated += created.length;
      continue;
    }
    for (let i = 0; i < mids.length; i++) {
      const t = (i + 1) / (steps + 1);
      const node = mids[i];
      node.subpaths = blendSubpaths(head, tail, t);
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
