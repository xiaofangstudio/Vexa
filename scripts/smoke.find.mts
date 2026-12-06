/** 第一百一十二批冒烟：对象 > 查找（类型/名称/颜色/尺寸过滤、归组、文案）。 */
import {
  FIND_KINDS,
  collectFindItems,
  defaultFind,
  findMatches,
  findResultLabel,
  findSummary,
  hexEq,
  isEmptyFilter,
  itemLine,
  matchItem,
  normHex,
  normalizeFind,
  type FindItem,
} from "../src/core/findObjects";
import type { Node, VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  if (cond) pass++;
  else process.exitCode = 1;
};

// ---- 造一份最小文档 ----
const path = (id: string, name: string, color: string, w = 100, h = 60, extra: Partial<Node> = {}): Node =>
  ({
    kind: "path",
    id,
    name,
    x: 0,
    y: 0,
    opacity: 1,
    visible: true,
    locked: false,
    fill: { kind: "solid", color, opacity: 1 },
    stroke: { width: 2, paint: { kind: "solid", color: "#000000", opacity: 1 } },
    subpaths: [{ anchors: [{ x: 0, y: 0, in: { x: 0, y: 0 }, out: { x: 0, y: 0 } }, { x: w, y: h, in: { x: w, y: h }, out: { x: w, y: h } }], closed: true }],
    ...extra,
  }) as unknown as Node;

const textNode = (id: string, name: string, txt: string): Node =>
  ({
    kind: "text",
    id,
    name,
    x: 10,
    y: 10,
    text: txt,
    size: 16,
    font: "Inter",
    opacity: 1,
    visible: true,
    locked: false,
  }) as unknown as Node;

const groupNode = (id: string, name: string, children: string[]): Node =>
  ({ kind: "group", id, name, children, opacity: 1, visible: true, locked: false }) as unknown as Node;

const nodes: Record<string, Node> = {
  g1: groupNode("g1", "编组 A", ["p1", "p2"]),
  p1: path("p1", "矩形 1", "#FF0000", 100, 60),
  p2: path("p2", "矩形 2", "#00FF00", 400, 300, { visible: false }),
  p3: path("p3", "椭圆 3", "#0000ff", 50, 50),
  t1: textNode("t1", "标题文字", "Hello"),
};
const doc = { nodes, root: ["g1", "p3", "t1"], artboards: [], name: "t" } as unknown as VexaDoc;

const items = collectFindItems(doc);

// 归一化
ok("三位缩写补全", normHex("#abc") === "#AABBCC");
ok("小写转大写", normHex("ff8800") === "#FF8800");
ok("带井号保留", normHex(" #123456 ") === "#123456");
ok("非法颜色为空", normHex("红色") === "");
ok("空串为空", normHex("") === "");
ok("hexEq 空条件恒真", hexEq(null, ""));
ok("hexEq 命中", hexEq("#FF0000", "ff0000"));
ok("hexEq 不等", !hexEq("#00FF00", "#FF0000"));
ok("hexEq 无填充不命中", !hexEq(null, "#FF0000"));

// 条件收敛
const d = defaultFind();
ok("默认只跳过隐藏", d.skipHidden && d.kind === "any" && !d.name);
ok("未知类型回退任意", normalizeFind({ kind: "nope" as never }).kind === "any");
ok("尺寸取整两位", normalizeFind({ minW: 12.3456 }).minW === 12.35);
ok("负数尺寸归零", normalizeFind({ maxW: -5 }).maxW === 0);
ok("上下限填反自动交换", normalizeFind({ minW: 300, maxW: 100 }).minW === 100);
ok("名称去空白并截 60", normalizeFind({ name: "   " + "字".repeat(80) + "  " }).name === "字".repeat(60));
ok("名称内部原样", normalizeFind({ name: " 矩形 1 " }).name === "矩形 1");
ok("空条件判定", isEmptyFilter({ ...defaultFind(), skipHidden: false }));
ok("有条件不算空", !isEmptyFilter(defaultFind()));

// 收集
ok("收集到 5 个对象", items.length === 5, String(items.length));
ok("组排在最前", items[0].id === "g1");
ok("组深度 0，子项深度 1", items[0].depth === 0 && items.find((i) => i.id === "p1")?.depth === 1);
ok("组盒是子对象并集", items[0].box.w === 400 && items[0].box.h === 300);
ok("隐藏对象被标记", items.find((i) => i.id === "p2")?.hidden === true);
ok("文字类型正确", items.find((i) => i.id === "t1")?.kind === "text");
ok("填充归一为大写", items.find((i) => i.id === "p3")?.fill === "#0000FF");
ok("描边归一", items.find((i) => i.id === "p3")?.stroke === "#000000");
ok("组没有填充色", items[0].fill === null);

// 过滤
const f = (p: Partial<ReturnType<typeof defaultFind>>) => normalizeFind({ ...defaultFind(), ...p });
ok("默认跳过隐藏 → 4 条", findMatches(items, defaultFind()).length === 4);
ok("包含隐藏 → 5 条", findMatches(items, f({ skipHidden: false })).length === 5);
ok("按类型 path → 3 条", findMatches(items, f({ kind: "path", skipHidden: false })).length === 3);
ok("按类型 text → 1 条", findMatches(items, f({ kind: "text" })).length === 1);
ok("按类型 group → 1 条", findMatches(items, f({ kind: "group" })).length === 1);
ok("按名称「矩形」→ 2 条", findMatches(items, f({ name: "矩形", skipHidden: false })).length === 2);
ok("名称大小写不敏感", findMatches(items, f({ name: "t1" })).length === 0 && findMatches(items, f({ name: "标题" })).length === 1);
ok("按填充色 → 1 条", findMatches(items, f({ fill: "#ff0000" })).length === 1);
ok("按描边色 → 3 条", findMatches(items, f({ stroke: "#000000", skipHidden: false })).length === 3);
ok("描边条件排除组", !findMatches(items, f({ stroke: "#000000" })).some((i) => i.kind === "group"));
ok("宽 ≥ 200 → 组 1 条", findMatches(items, f({ minW: 200 })).map((i) => i.id).join(",") === "g1");
const narrow = findMatches(items, f({ maxW: 60 })).map((i) => i.id);
ok("宽 ≤ 60 命中椭圆、排除大矩形", narrow.includes("p3") && !narrow.includes("p1"), narrow.join(","));
ok("高 ≥ 100 且宽 ≤ 400", findMatches(items, f({ minH: 100, maxW: 400, skipHidden: false })).length === 2);
ok("组合条件", findMatches(items, f({ kind: "path", name: "矩形", fill: "#00ff00", skipHidden: false })).length === 1);
ok("无匹配为空", findMatches(items, f({ name: "不存在" })).length === 0);

// 单条匹配
const one: FindItem = items.find((i) => i.id === "p3")!;
ok("matchItem 默认命中", matchItem(one, normalizeFind(defaultFind())));
ok("matchItem 类型不符不中", !matchItem(one, normalizeFind({ ...defaultFind(), kind: "text" })));

// 文案
ok("摘要默认写跳过隐藏", findSummary(normalizeFind(defaultFind())) === "跳过隐藏");
const s = findSummary(f({ kind: "path", name: "矩形", fill: "#ff0000", minW: 50, skipHidden: false }));
ok("摘要含类型", s.includes("路径"));
ok("摘要含名称", s.includes("名称含「矩形」"));
ok("摘要含颜色", s.includes("填充 #FF0000"));
ok("摘要含尺寸", s.includes("宽 50–∞"));
ok("摘要不含跳过隐藏", !s.includes("跳过隐藏"));
ok("结果文案有匹配数", findResultLabel(5, 3) === "3 个匹配");
ok("结果文案零匹配", findResultLabel(5, 0) === "0 / 5 个匹配");
ok("结果文案空文档", findResultLabel(0, 0) === "文档里还没有对象");
ok("行文案带尺寸", itemLine(one) === "椭圆 3 · 50 × 50", itemLine(one));

ok("类型表六项", FIND_KINDS.length === 6);
ok("类型表第一项为任意", FIND_KINDS[0][0] === "any");

console.log(`\n${pass} 项通过`);
