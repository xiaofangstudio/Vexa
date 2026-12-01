import type { Anchor, GroupNode, PathNode, Pt, VexaDoc } from "./types";
import type { AnchorRef } from "./types";

const mid = (a: Pt, b: Pt): Pt => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const pt = (a: { x: number; y: number }): Pt => ({ x: a.x, y: a.y });

/**
 * 在每两个相邻锚点的中点插入一个锚点（Illustrator 的 对象 > 路径 > 添加锚点）。
 * 用 de Casteljau 对半分割，插入点后曲线形状不变。
 */
export function addAnchorPoints(node: PathNode): number {
  let added = 0;
  for (const sub of node.subpaths) {
    const src = sub.anchors;
    if (src.length < 2) continue;
    const out: Anchor[] = [];
    const count = sub.closed ? src.length : src.length - 1;
    for (let i = 0; i < count; i++) {
      const a = src[i];
      const b = src[(i + 1) % src.length];
      out.push(a);
      const hasCurve = !!a.hOut || !!b.hIn;
      if (!hasCurve) {
        const m = mid(pt(a), pt(b));
        out.push({ x: m.x, y: m.y, hIn: null, hOut: null, smooth: false });
      } else {
        const p0 = pt(a);
        const p1 = a.hOut ? pt(a.hOut) : p0;
        const p3 = pt(b);
        const p2 = b.hIn ? pt(b.hIn) : p3;
        const p01 = mid(p0, p1);
        const p12 = mid(p1, p2);
        const p23 = mid(p2, p3);
        const p012 = mid(p01, p12);
        const p123 = mid(p12, p23);
        const m = mid(p012, p123);
        if (a.hOut) a.hOut = { x: p01.x, y: p01.y };
        if (b.hIn) b.hIn = { x: p23.x, y: p23.y };
        out.push({ x: m.x, y: m.y, hIn: { x: p012.x, y: p012.y }, hOut: { x: p123.x, y: p123.y }, smooth: true });
      }
      added++;
    }
    if (!sub.closed) out.push(src[src.length - 1]);
    sub.anchors = out;
  }
  return added;
}

/** 平均锚点：把选中的锚点按轴平均（对象 > 路径 > 平均）。手柄跟着锚点整体平移。 */
export function averageAnchors(doc: VexaDoc, refs: AnchorRef[], axis: "both" | "h" | "v"): number {
  const picked: Array<{ a: Anchor; nodeId: string }> = [];
  for (const r of refs) {
    const n = doc.nodes[r.nodeId];
    if (!n || n.kind !== "path" || n.locked) continue;
    const a = n.subpaths[r.si]?.anchors[r.ai];
    if (a) picked.push({ a, nodeId: r.nodeId });
  }
  if (picked.length < 2) return 0;
  const ax = picked.reduce((s, p) => s + p.a.x, 0) / picked.length;
  const ay = picked.reduce((s, p) => s + p.a.y, 0) / picked.length;
  let moved = 0;
  for (const { a } of picked) {
    // h=水平方向平均（y 相同），v=垂直方向平均（x 相同）
    const nx = axis === "h" ? a.x : ax;
    const ny = axis === "v" ? a.y : ay;
    if (Math.abs(nx - a.x) < 1e-6 && Math.abs(ny - a.y) < 1e-6) continue;
    if (a.hIn) { a.hIn.x += nx - a.x; a.hIn.y += ny - a.y; }
    if (a.hOut) { a.hOut.x += nx - a.x; a.hOut.y += ny - a.y; }
    a.x = nx;
    a.y = ny;
    moved++;
  }
  return moved;
}

export interface CleanUpResult {
  stray: number;
  unpainted: number;
  emptyText: number;
  removed: string[];
  removedIds: string[];
}

/** 判断节点是不是既没有填充也没有描边、没有外观效果的“空物件”。 */
export function isUnpainted(node: PathNode): boolean {
  const filled = node.fill && node.fill.kind !== "none";
  const stroked = node.stroke && node.stroke.kind !== "none" && node.stroke.width > 0;
  const effects = (node.appearance ?? []).length > 0;
  return !filled && !stroked && !effects;
}

/**
 * 清理文档（对象 > 路径 > 清理）：
 * - 孤立单点路径（stray）
 * - 既无填充也无描边、无外观效果的路径（unpainted）
 * - 文本为空的文字对象（emptyText）
 */
export function cleanUpDoc(doc: VexaDoc): CleanUpResult {
  const result: CleanUpResult = { stray: 0, unpainted: 0, emptyText: 0, removed: [], removedIds: [] };
  const dead = new Set<string>();
  for (const id of Object.keys(doc.nodes)) {
    const n = doc.nodes[id];
    if (!n) continue;
    if (n.kind === "path") {
      const anchors = n.subpaths.reduce((s, sub) => s + sub.anchors.length, 0);
      const isLine = anchors >= 2;
      if (anchors === 1 && !isLine) {
        result.stray++;
        dead.add(id);
        continue;
      }
      if (isUnpainted(n) && !n.stroke?.brushId) {
        result.unpainted++;
        dead.add(id);
      }
    } else if (n.kind === "text" && !n.text.trim()) {
      result.emptyText++;
      dead.add(id);
    }
  }
  if (!dead.size) return result;
  const prune = (list: string[]) => {
    for (let i = list.length - 1; i >= 0; i--) if (dead.has(list[i])) list.splice(i, 1);
  };
  prune(doc.root);
  for (const n of Object.values(doc.nodes)) {
    if (n && n.kind === "group") prune((n as GroupNode).children);
  }
  for (const id of dead) {
    result.removed.push(doc.nodes[id]?.name ?? id);
    result.removedIds.push(id);
    delete doc.nodes[id];
  }
  return result;
}


const distToLine = (p: Pt, a: Pt, b: Pt): number => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-9) return Math.hypot(p.x - a.x, p.y - a.y);
  return Math.abs(dy * (p.x - a.x) - dx * (p.y - a.y)) / len;
};

/** Douglas–Peucker 保留关键锚点（对象 > 路径 > 简化）。 */
function dpKeep(points: Pt[], tol: number): boolean[] {
  const keep = new Array(points.length).fill(false);
  if (points.length <= 2) return points.map(() => true);
  keep[0] = true;
  keep[points.length - 1] = true;
  const stack: Array<[number, number]> = [[0, points.length - 1]];
  while (stack.length) {
    const [i0, i1] = stack.pop()!;
    let best = -1;
    let bestD = tol;
    for (let i = i0 + 1; i < i1; i++) {
      const d = distToLine(points[i], points[i0], points[i1]);
      if (d > bestD) { bestD = d; best = i; }
    }
    if (best >= 0) {
      keep[best] = true;
      stack.push([i0, best], [best, i1]);
    }
  }
  return keep;
}

/** 简化路径：在误差 tol 内丢掉可省的锚点，返回删掉的锚点数。 */
export function simplifyPathNode(node: PathNode, tol = 1.5): number {
  let removed = 0;
  for (const sub of node.subpaths) {
    const n = sub.anchors.length;
    if (n < 3) continue;
    const pts = sub.anchors.map((a) => pt(a));
    // 闭合路径要把收尾那一段也算进去：末尾补一个首锚点副本，再按同一套规则筛
    const seq = sub.closed ? [...pts, pts[0]] : pts;
    const keep = dpKeep(seq, tol);
    // 闭合路径首尾同一点，整体保留首锚点
    if (keep.filter(Boolean).length < (sub.closed ? 3 : 2)) continue;
    const next = sub.anchors.filter((_, i) => keep[i]);
    removed += n - next.length;
    sub.anchors = next;
  }
  return removed;
}

/** 移除多余锚点：只删掉删了也不改变几何的锚点（近似共线且无手柄）。 */
export function removeRedundantAnchors(node: PathNode, tol = 0.4): number {
  let removed = 0;
  for (const sub of node.subpaths) {
    const out: Anchor[] = [];
    const n = sub.anchors.length;
    for (let i = 0; i < n; i++) {
      const a = sub.anchors[i];
      const isEnd = !sub.closed && (i === 0 || i === n - 1);
      if (isEnd || a.hIn || a.hOut) { out.push(a); continue; }
      const prev = out[out.length - 1] ?? (sub.closed ? sub.anchors[n - 1] : null);
      const next = sub.anchors[(i + 1) % n];
      if (!prev || !next || prev === a || next === a) { out.push(a); continue; }
      if (distToLine(pt(a), pt(prev), pt(next)) <= tol) { removed++; continue; }
      out.push(a);
    }
    if (out.length >= (sub.closed ? 3 : 2)) sub.anchors = out;
    else removed -= n - out.length;
  }
  return Math.max(0, removed);
}
