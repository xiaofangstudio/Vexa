/** 第一百一十七批冒烟：窗口 > 链接面板（收集、层级递归、缺失态、符号引用计数、搜索、汇总、定位）。 */
import { collectLinks, filterLinks, linkAt, linkCounts, linkEmptyText, linkKindLabel, linkResultLabel, linkRowText, linkStatusLabel, linkSummary } from "../src/core/links";
import type { Node, VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  if (cond) pass++;
  else process.exitCode = 1;
};

const img = (id: string, src: string, x = 0, y = 0, w = 100, h = 80, visible = true): Node =>
  ({ kind: "image", id, name: id, src, x, y, w, h, opacity: 1, visible, locked: false }) as unknown as Node;

const sym = (id: string, symbolId: string, x = 0, y = 0, w = 40, h = 40): Node =>
  ({
    kind: "symbol",
    id,
    name: id,
    symbolId,
    x,
    y,
    w,
    h,
    opacity: 1,
    visible: true,
    locked: false,
  }) as unknown as Node;

const grp = (id: string, children: string[]): Node =>
  ({ kind: "group", id, name: id, children, opacity: 1, visible: true, locked: false }) as unknown as Node;

const doc = {
  nodes: {
    g1: grp("g1", ["i1", "s1"]),
    g2: grp("g2", ["g3", "s2"]),
    g3: grp("g3", ["i2"]),
    i1: img("i1", "data:x", 0, 0, 120, 90),
    i2: img("i2", "", 300, 10, 60, 40, false),
    s1: sym("s1", "SYM1", 10, 10, 30, 30),
    s2: sym("s2", "SYM1", 200, 200, 50, 50),
    p1: ({ kind: "path", id: "p1", name: "p1", opacity: 1, visible: true, locked: false } as unknown) as Node,
  },
  root: ["g1", "g2", "p1"],
  artboards: [{ id: "b1", name: "画板 1", x: 0, y: 0, w: 800, h: 600 }],
  swatches: [],
  guides: [],
} as unknown as VexaDoc;

const items = collectLinks(doc);
ok("递归收集位图与符号", items.length === 4, `找到 ${items.length}`);
ok("嵌套组里的图像也收进来", items.some((it) => it.id === "i2"));
ok("只有位图与符号", items.every((it) => it.kind === "image" || it.kind === "symbol"));
ok("路径不进清单", !items.some((it) => it.id === "p1"));

const i1 = items.find((it) => it.id === "i1")!;
ok("有 src 记为嵌入", linkStatusLabel(i1) === "嵌入", linkStatusLabel(i1));
ok("尺寸取 x/y/w/h", i1.box.w === 120 && i1.box.h === 90);
const i2 = items.find((it) => it.id === "i2")!;
ok("空 src 记为缺失", linkStatusLabel(i2) === "缺失", linkStatusLabel(i2));
ok("隐藏状态带回", i2.hidden === true && i1.hidden === false);

const s1 = items.find((it) => it.id === "s1")!;
ok("同一符号两处实例共享引用计数", s1.usage === 2, `usage=${s1.usage}`);
ok("符号状态文字带次数", linkStatusLabel(s1) === "符号引用 2", linkStatusLabel(s1));
ok("异名符号 usage 为 1", (() => {
  const d2 = { ...doc, nodes: { ...doc.nodes, s1: sym("s1", "ONLY") } } as unknown as VexaDoc;
  return collectLinks(d2).find((it) => it.id === "s1")!.usage === 1;
})());

const c = linkCounts(items);
ok("计数：2 图像 / 2 符号 / 1 缺失", c.images === 2 && c.symbols === 2 && c.missing === 1, JSON.stringify(c));
ok("汇总文字", linkSummary(items) === "2 个图像 · 2 个符号实例 · 1 个缺失", linkSummary(items));
ok("空文档汇总", linkSummary([]) === "还没有置入图像或创建符号", linkSummary([]));
ok("结果计数全部显示", linkResultLabel(4, 4) === "4 个链接", linkResultLabel(4, 4));
ok("过滤后显示 x / y", linkResultLabel(4, 2) === "2 / 4 个链接", linkResultLabel(4, 2));
ok("空清单提示", linkEmptyText(0).includes("置入图像"));
ok("过滤无结果提示", linkEmptyText(3) === "没有匹配的链接", linkEmptyText(3));

ok("搜索按名称", filterLinks(items, "i2").length === 1);
ok("搜索按类型（符号）", filterLinks(items, "符号").length === 2, `got ${filterLinks(items, "符号").length}`);
ok("搜索按状态（缺失）", filterLinks(items, "缺失").length === 1);
ok("搜索大小写不敏感", filterLinks(items, "  I1 ").length === 1);
ok("空搜索全返回", filterLinks(items, "   ").length === 4);
ok("搜索无命中为空", filterLinks(items, "zzz").length === 0);

ok("类型标签", linkKindLabel("image") === "图像" && linkKindLabel("symbol") === "符号");
ok("行文本包含四段", linkRowText(i1) === "图像 · i1 · 120 × 90 · 嵌入", linkRowText(i1));
ok("linkAt 按 id 命中", linkAt(doc, "s2")?.usage === 2);
ok("linkAt 未命中返回 null", linkAt(doc, "nope") === null);

console.log(`\n第一百一十七批 链接面板：${pass} 项通过`);
