/**
 * 文档信息核心：统计当前文档的对象构成、字体、颜色与效果。
 * 只读文档，不改任何节点；面板与冒烟共用这一份口径。
 */

import type { Node, Paint, VexaDoc } from "./types";

export interface DocStats {
  artboards: number;
  paths: number;
  texts: number;
  images: number;
  groups: number;
  symbols: number;
  /** 所有节点合计（含组）。 */
  total: number;
  hidden: number;
  locked: number;
  anchors: number;
  closedPaths: number;
  /** 带效果的对象数。 */
  effectNodes: number;
  /** 效果条目总数（一个对象最多两条）。 */
  effectItems: number;
  gradients: number;
  patterns: number;
  dashed: number;
  /** 从小到大排序的唯一字体族。 */
  fonts: string[];
  /** 大写十六进制，按出现次数从多到少。 */
  colors: string[];
  /** 唯一描边宽度，升序。 */
  strokeWidths: number[];
}

const HEX = /^#?([0-9a-f]{6})$/i;

export function normColor(c: string): string | null {
  const m = HEX.exec(c.trim());
  return m ? `#${m[1].toUpperCase()}` : null;
}

function paintColors(p: Paint | undefined, into: Map<string, number>): void {
  if (!p || p.kind === "none") return;
  if (p.kind === "solid") {
    const c = normColor(p.color);
    if (c) into.set(c, (into.get(c) ?? 0) + 1);
    return;
  }
  for (const s of p.grad?.stops ?? []) {
    const c = normColor(s.color);
    if (c) into.set(c, (into.get(c) ?? 0) + 1);
  }
}

/** 统计一份文档；画面外的孤立节点也计入，跟 Illustrator 文档信息一致。 */
export function docStats(doc: VexaDoc): DocStats {
  const nodes = Object.values(doc.nodes) as Node[];
  const colors = new Map<string, number>();
  const fonts = new Set<string>();
  const widths = new Set<number>();
  const st: DocStats = {
    artboards: doc.artboards.length,
    paths: 0,
    texts: 0,
    images: 0,
    groups: 0,
    symbols: 0,
    total: nodes.length,
    hidden: 0,
    locked: 0,
    anchors: 0,
    closedPaths: 0,
    effectNodes: 0,
    effectItems: 0,
    gradients: 0,
    patterns: 0,
    dashed: 0,
    fonts: [],
    colors: [],
    strokeWidths: [],
  };
  for (const n of nodes) {
    if (n.kind === "path") st.paths++;
    else if (n.kind === "text") st.texts++;
    else if (n.kind === "image") st.images++;
    else if (n.kind === "group") st.groups++;
    else if (n.kind === "symbol") st.symbols++;
    if (!n.visible) st.hidden++;
    if (n.locked) st.locked++;
    if (n.effects?.length) {
      st.effectNodes++;
      st.effectItems += n.effects.length;
    }
    if (n.kind === "path") {
      for (const sp of n.subpaths) {
        st.anchors += sp.anchors.length;
        if (sp.closed) st.closedPaths++;
      }
      paintColors(n.fill, colors);
      paintColors(n.stroke, colors);
      if (n.fill.kind === "linear" || n.fill.kind === "radial") st.gradients++;
      if (n.stroke.kind === "linear" || n.stroke.kind === "radial") st.gradients++;
      if (n.fill.kind === "pattern") st.patterns++;
      if (n.stroke.kind === "pattern") st.patterns++;
      if (n.stroke.dash.length) st.dashed++;
      if (n.stroke.kind !== "none" && n.stroke.width > 0) widths.add(n.stroke.width);
    } else if (n.kind === "text") {
      fonts.add(n.font);
      paintColors(n.fill, colors);
      paintColors(n.stroke, colors);
      if (n.stroke && n.stroke.kind !== "none") {
        if (n.stroke.dash.length) st.dashed++;
        if (n.stroke.width > 0) widths.add(n.stroke.width);
      }
    }
  }
  st.fonts = [...fonts].sort((a, b) => a.localeCompare(b, "zh-Hans-CN"));
  st.colors = [...colors.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([c]) => c);
  st.strokeWidths = [...widths].sort((a, b) => a - b);
  return st;
}

/** 摘要：给菜单项或状态栏用的一句话。 */
export function describeDocStats(s: DocStats): string {
  return `画板 ${s.artboards} · 对象 ${s.total} · 锚点 ${s.anchors} · 字体 ${s.fonts.length} · 颜色 ${s.colors.length}`;
}
