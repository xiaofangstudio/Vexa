/**
 * 选择 > 相同（Select > Same）：按填充、描边、透明度、混合模式、字体、字号、
 * 图形样式或符号实例，把画板上与参考对象同类的对象一并选中。
 *
 * 口径对齐 Illustrator：
 * - 参考对象可以是组，组内叶子参与比较；
 * - 隐藏与锁定的对象不参与（它们本来也选不中）；
 * - 组本身不参与比较，命中的是组内对象；
 * - 没有任何可比较属性时返回空，由界面提示。
 */
import { normalizeHex } from "./recolor";
import type { Node, Paint, Stroke, VexaDoc } from "./types";

export type SameKey =
  | "fillStroke"
  | "fill"
  | "stroke"
  | "strokeWidth"
  | "opacity"
  | "blend"
  | "fontFamily"
  | "fontSize"
  | "graphicStyle"
  | "symbol";

export const SAME_LABELS: Array<[SameKey, string]> = [
  ["fillStroke", "填色和描边"],
  ["fill", "填充颜色"],
  ["stroke", "描边颜色"],
  ["strokeWidth", "描边粗细"],
  ["opacity", "不透明度"],
  ["blend", "混合模式"],
  ["fontFamily", "字体系列"],
  ["fontSize", "字号"],
  ["graphicStyle", "图形样式"],
  ["symbol", "符号实例"],
];

const hexOf = (c: string): string => normalizeHex(c) ?? c.trim().toLowerCase();

/** 把填充 / 渐变压成可比较的字符串。 */
export function paintKey(p: Paint | undefined | null, kindFallback?: string): string {
  if (!p) return "none";
  const kind = p.kind ?? kindFallback ?? "none";
  if (kind === "none") return "none";
  if (kind === "pattern") return `pattern:${p.patternId ?? ""}`;
  if (kind === "solid") return `solid:${hexOf(p.color)}`;
  const angle = Math.round(p.grad?.angle ?? 0);
  const stops = (p.grad?.stops ?? [])
    .map((s) => `${hexOf(s.color)}@${Math.round(s.offset * 1000)}`)
    .join(",");
  return `${kind}:${angle}:${stops}`;
}

export function strokeKey(s: Stroke | undefined | null): string {
  if (!s) return "none";
  return paintKey(s as unknown as Paint, s.kind);
}

function keyOf(n: Node, key: SameKey): string | null {
  switch (key) {
    case "fill":
      return "fill" in n ? paintKey(n.fill) : null;
    case "fillStroke":
      if (!("fill" in n)) return null;
      return `${paintKey(n.fill)}|${"stroke" in n ? strokeKey(n.stroke) : "none"}`;
    case "stroke":
      return "stroke" in n && n.stroke ? strokeKey(n.stroke) : null;
    case "strokeWidth": {
      if (!("stroke" in n) || !n.stroke || n.stroke.kind === "none") return null;
      return n.stroke.width.toFixed(2);
    }
    case "opacity":
      return n.opacity.toFixed(3);
    case "blend":
      return n.blend ?? "normal";
    case "fontFamily":
      return n.kind === "text" ? `${n.font}|${n.bold ? "b" : ""}${n.italic ? "i" : ""}` : null;
    case "fontSize":
      return n.kind === "text" ? n.size.toFixed(2) : null;
    case "graphicStyle":
      return "graphicStyle" in n && n.graphicStyle ? n.graphicStyle : null;
    case "symbol":
      return n.kind === "symbol" ? n.symbolId : null;
    default:
      return null;
  }
}

/** 收集参考对象（组递归到叶子）。 */
function flatten(doc: VexaDoc, ids: string[]): Node[] {
  const out: Node[] = [];
  const seen = new Set<string>();
  const walk = (id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    const n = doc.nodes[id];
    if (!n) return;
    if (n.kind === "group") {
      for (const c of n.children) walk(c);
      return;
    }
    out.push(n);
  };
  for (const id of ids) walk(id);
  return out;
}

export interface SameResult {
  /** 命中的对象 id（含参考对象自身），按画板绘制顺序 */
  ids: string[];
  /** 参与比较的对象总数 */
  scanned: number;
  /** 参考对象里可用于该条件的属性数 */
  refs: number;
}

export function selectSame(doc: VexaDoc, ids: string[], key: SameKey): SameResult {
  const refKeys = new Set<string>();
  for (const n of flatten(doc, ids)) {
    const k = keyOf(n, key);
    if (k != null) refKeys.add(k);
  }
  if (!refKeys.size) return { ids: [], scanned: 0, refs: 0 };

  const out: string[] = [];
  let scanned = 0;
  const seen = new Set<string>();
  const walk = (id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    const n = doc.nodes[id];
    if (!n) return;
    if (n.kind === "group") {
      for (const c of n.children) walk(c);
      return;
    }
    if (!n.visible || n.locked) return;
    scanned++;
    const k = keyOf(n, key);
    if (k != null && refKeys.has(k)) out.push(n.id);
  };
  for (const id of doc.root) walk(id);
  return { ids: out, scanned, refs: refKeys.size };
}

/** 反选：画板根层里当前未选中的对象（组按整组算，与 Illustrator 的反向选择一致）。 */
export function invertSelection(doc: VexaDoc, ids: string[]): string[] {
  const set = new Set(ids);
  return doc.root.filter((id) => {
    const n = doc.nodes[id];
    if (!n) return false;
    return !set.has(id);
  });
}
