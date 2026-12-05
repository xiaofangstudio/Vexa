/** 第一百零八批冒烟：窗口 > 文档信息面板（对象构成 / 锚点 / 字体 / 颜色 / 效果统计）。 */
import assert from "node:assert/strict";
import { createDoc, rectPath } from "../src/core/docOps";
import { describeDocStats, docStats, normColor } from "../src/core/docInfo";
import type { GroupNode, ImageNode, PathNode, TextNode, VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  assert.ok(cond, name);
  pass++;
};

const d: VexaDoc = createDoc("统计样本", 800, 600);
const a: PathNode = rectPath("a", "红块", 0, 0, 100, 60);
const b: PathNode = rectPath("b", "星形", 200, 100, 80, 80);
const t: TextNode = {
  kind: "text",
  id: "t",
  name: "标题",
  x: 20,
  y: 200,
  text: "Vexa",
  size: 32,
  font: "Source Han Sans",
  fill: { kind: "solid", color: "#17171c", opacity: 1 },
  stroke: { kind: "solid", color: "#e5484d", opacity: 1, width: 2, dash: [] } as TextNode["stroke"],
  opacity: 1,
  visible: true,
  locked: false,
};
const t2: TextNode = { ...t, id: "t2", name: "副标题", font: "Inter", visible: false, locked: true, fill: { kind: "solid", color: "#f5f5f7", opacity: 1 }, stroke: undefined };
const img: ImageNode = {
  kind: "image",
  id: "img",
  name: "图片",
  src: "data:image/png;base64,",
  x: 0,
  y: 300,
  w: 120,
  h: 80,
  opacity: 1,
  visible: true,
  locked: false,
};
const g: GroupNode = { kind: "group", id: "g", name: "组", children: ["a", "t"], opacity: 1, visible: true, locked: false };

a.fill = { kind: "solid", color: "#e5484d", opacity: 1 };
a.stroke = { ...a.stroke, kind: "solid", color: "#17171c", opacity: 1, width: 4, dash: [4, 2] };
b.fill = { kind: "linear", color: "#000000", opacity: 1, grad: { angle: 0, stops: [{ offset: 0, color: "#e5484d" }, { offset: 1, color: "#2f6fed" }] } };
b.stroke = { ...b.stroke, kind: "pattern", color: "#000000", opacity: 1, width: 0 } as PathNode["stroke"];
b.effects = [{ kind: "dropShadow", dx: 4, dy: 4, blur: 2, color: "#000000", opacity: 0.4 }, { kind: "blur", radius: 3 }];
for (const n of [a, b, t, t2, img, g]) d.nodes[n.id] = n;
d.root.push("g", "b", "t2", "img");

const s = docStats(d);

// —— 计数
ok("画板数", s.artboards === 1);
ok("路径数 2", s.paths === 2, String(s.paths));
ok("文字数 2", s.texts === 2);
ok("图片数 1", s.images === 1);
ok("组数 1", s.groups === 1);
ok("符号数 0", s.symbols === 0);
ok("对象合计取节点表", s.total === 6, String(s.total));
ok("隐藏 1 / 锁定 1", s.hidden === 1 && s.locked === 1, `${s.hidden}/${s.locked}`);

// —— 几何
ok("锚点按子路径累加", s.anchors === a.subpaths[0].anchors.length + b.subpaths[0].anchors.length, String(s.anchors));
ok("闭合子路径 2", s.closedPaths === 2);
ok("虚线描边 1", s.dashed === 1);
ok("渐变 1（线性填充）", s.gradients === 1);
ok("图案 1（描边图案）", s.patterns === 1);
ok("描边宽度只收 >0 且去重升序", s.strokeWidths.length === 2 && s.strokeWidths[0] === 2 && s.strokeWidths[1] === 4, s.strokeWidths.join("/"));

// —— 效果
ok("带效果对象 1", s.effectNodes === 1);
ok("效果条目 2", s.effectItems === 2);

// —— 字体
ok("字体去重并按名称排序", s.fonts.length === 2 && s.fonts[0] === "Inter" && s.fonts[1] === "Source Han Sans", s.fonts.join(","));

// —— 颜色
ok("颜色归一为大写并去重", s.colors.every((c) => /^#[0-9A-F]{6}$/.test(c)));
ok("出现次数多的颜色排前面", s.colors[0] === "#E5484D", s.colors.join(","));
ok("渐变两色都计入", s.colors.includes("#2F6FED") && s.colors.includes("#E5484D"));
ok("无填充不计色", !s.colors.includes("#000000"));
ok("非法颜色返回 null", normColor("#12") === null && normColor("red") === null);
ok("三位缩写不当成合法色", normColor("#fff") === null);
ok("带不带 # 都归一", normColor("e5484d") === "#E5484D");

// —— 空文档
const empty = docStats(createDoc("空", 400, 400));
ok("空文档对象 0", empty.total === 0 && empty.paths === 0 && empty.texts === 0);
ok("空文档字体颜色为空", empty.fonts.length === 0 && empty.colors.length === 0);
ok("空文档锚点 0", empty.anchors === 0 && empty.effectItems === 0);

// —— 摘要
const line = describeDocStats(s);
ok("摘要含画板/对象/字体/颜色", line.includes("画板 1") && line.includes("对象 6") && line.includes("字体 2") && line.includes("颜色 4"), line);

console.log(`\nTOTAL=${pass} FAILED=0`);
