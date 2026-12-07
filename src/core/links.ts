/** 链接面板：列出文档里的位图与符号实例，标出嵌入 / 缺失 / 引用次数。 */
import { nodeBox, type Box } from "./geom";
import type { Node as DocNode, VexaDoc } from "./types";

export type LinkKind = "image" | "symbol";
export type LinkStatus = "embedded" | "missing" | "symbol";

export interface LinkItem {
  id: string;
  name: string;
  kind: LinkKind;
  box: Box;
  status: LinkStatus;
  /** 符号被多少个实例引用；图像恒为 1 */
  usage: number;
  symbolId?: string;
  hidden: boolean;
  locked: boolean;
}

function walk(doc: VexaDoc, ids: string[], out: LinkItem[], depth: number, usage: Map<string, number>): void {
  for (const id of ids) {
    const n: DocNode | undefined = doc.nodes[id];
    if (!n) continue;
    if (n.kind === "group") {
      walk(doc, n.children, out, depth + 1, usage);
      continue;
    }
    if (n.kind === "image") {
      out.push({
        id,
        name: n.name || "图像",
        kind: "image",
        box: { x: n.x, y: n.y, w: n.w, h: n.h },
        status: n.src ? "embedded" : "missing",
        usage: 1,
        hidden: !n.visible,
        locked: n.locked,
      });
      continue;
    }
    if (n.kind === "symbol") {
      out.push({
        id,
        name: n.name || "符号",
        kind: "symbol",
        box: nodeBox(n),
        status: "symbol",
        usage: usage.get(n.symbolId) ?? 1,
        symbolId: n.symbolId,
        hidden: !n.visible,
        locked: n.locked,
      });
    }
  }
}

export function collectLinks(doc: VexaDoc): LinkItem[] {
  const usage = new Map<string, number>();
  for (const id of Object.keys(doc.nodes)) {
    const n = doc.nodes[id];
    if (n && n.kind === "symbol") usage.set(n.symbolId, (usage.get(n.symbolId) ?? 0) + 1);
  }
  const out: LinkItem[] = [];
  walk(doc, doc.root, out, 0, usage);
  return out;
}

export function linkKindLabel(k: LinkKind): string {
  return k === "image" ? "图像" : "符号";
}

export function linkStatusLabel(it: LinkItem): string {
  if (it.status === "missing") return "缺失";
  if (it.status === "symbol") return `符号引用 ${it.usage}`;
  return "嵌入";
}

export function linkRowText(it: LinkItem): string {
  return `${linkKindLabel(it.kind)} · ${it.name} · ${Math.round(it.box.w)} × ${Math.round(it.box.h)} · ${linkStatusLabel(it)}`;
}

export function filterLinks(items: readonly LinkItem[], q: string): LinkItem[] {
  const k = q.trim().toLowerCase();
  if (!k) return items.slice();
  return items.filter((it) => it.name.toLowerCase().includes(k) || linkKindLabel(it.kind).includes(k) || linkStatusLabel(it).includes(k));
}

export function linkCounts(items: readonly LinkItem[]): { images: number; symbols: number; missing: number } {
  let images = 0;
  let symbols = 0;
  let missing = 0;
  for (const it of items) {
    if (it.kind === "image") images++;
    else symbols++;
    if (it.status === "missing") missing++;
  }
  return { images, symbols, missing };
}

export function linkSummary(items: readonly LinkItem[]): string {
  const c = linkCounts(items);
  if (!items.length) return "还没有置入图像或创建符号";
  const parts: string[] = [];
  if (c.images) parts.push(`${c.images} 个图像`);
  if (c.symbols) parts.push(`${c.symbols} 个符号实例`);
  if (c.missing) parts.push(`${c.missing} 个缺失`);
  return parts.join(" · ");
}

export function linkResultLabel(total: number, shown: number): string {
  return total === shown ? `${total} 个链接` : `${shown} / ${total} 个链接`;
}

export function linkEmptyText(total: number): string {
  return total ? "没有匹配的链接" : "置入图像或创建符号后会出现在这里";
}

export function linkAt(doc: VexaDoc, id: string): LinkItem | null {
  return collectLinks(doc).find((it) => it.id === id) ?? null;
}
