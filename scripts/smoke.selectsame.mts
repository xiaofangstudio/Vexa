/** 第八十八批冒烟：选择 > 相同（填色 / 描边 / 粗细 / 透明度 / 混合 / 字体 / 字号 / 样式 / 符号）与反选。 */
import assert from "node:assert/strict";
import { createDoc, rectPath } from "../src/core/docOps";
import { invertSelection, selectSame, SAME_LABELS } from "../src/core/selectSame";
import { noPaint, noStroke, solid, type GroupNode, type SymbolNode, type TextNode, type VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  assert.ok(cond, name);
  pass++;
};
const sorted = (ids: string[]) => ids.slice().sort().join(",");

const doc: VexaDoc = createDoc("相同选择", 800, 600);

const paint = (hex: string, width: number, strokeHex = "#00ff00") => {
  const n = rectPath(hex, hex, 0, 0, 40, 40);
  n.fill = solid(hex);
  n.stroke = width > 0 ? { ...noStroke(), kind: "solid", color: strokeHex, width } : noStroke();
  return n;
};

const a = paint("#ff0000", 2);
a.id = "a";
const b = paint("#ff0000", 2);
b.id = "b";
const c = paint("#ff0000", 4, "#0000ff");
c.id = "c";
const d = paint("#0000ff", 2);
d.id = "d";
d.opacity = 0.5;
const hidden = paint("#ff0000", 2);
hidden.id = "hidden";
hidden.visible = false;
const locked = paint("#ff0000", 2);
locked.id = "locked";
locked.locked = true;

const group: GroupNode = {
  kind: "group", id: "g", name: "组", children: ["h"],
  opacity: 1, visible: true, locked: false,
};
const h = paint("#ff0000", 2);
h.id = "h";

const text = (id: string, font: string, size: number): TextNode => ({
  kind: "text", id, name: id, x: 10, y: 10, text: "Aa", size, font,
  fill: solid("#111111"), opacity: 1, visible: true, locked: false,
});
const t1 = text("t1", "Arial", 16);
const t2 = text("t2", "Arial", 24);
const t3 = text("t3", "Georgia", 16);

const sym = (id: string, symbolId: string): SymbolNode => ({
  kind: "symbol", id, name: id, symbolId, x: 0, y: 0, w: 20, h: 20,
  opacity: 1, visible: true, locked: false,
});
const s1 = sym("s1", "sym-1");
const s2 = sym("s2", "sym-1");
const s3 = sym("s3", "sym-2");

for (const n of [a, b, c, d, hidden, locked, h, t1, t2, t3, s1, s2, s3, group]) doc.nodes[n.id] = n;
doc.root = ["a", "b", "c", "d", "hidden", "locked", "g", "t1", "t2", "t3", "s1", "s2", "s3"];

/* ---------- 1. 标签 ---------- */
ok("十种相同条件", SAME_LABELS.length === 10, SAME_LABELS.map((x) => x[1]).join("/"));
ok("第一项为填色和描边", SAME_LABELS[0][1] === "填色和描边");

/* ---------- 2. 填充颜色 ---------- */
const fillRes = selectSame(doc, ["a"], "fill");
ok("填充：命中红块 a/b/c 与组内 h", sorted(fillRes.ids) === sorted(["a", "b", "c", "h"]), JSON.stringify(fillRes.ids));
ok("填充：隐藏与锁定不参与", !fillRes.ids.includes("hidden") && !fillRes.ids.includes("locked"));
ok("填充：组本身不算命中", !fillRes.ids.includes("g"));
ok("填充：蓝块与文字符号不命中", !fillRes.ids.includes("d") && !fillRes.ids.includes("t1") && !fillRes.ids.includes("s1"));
ok("填充：扫描数不含隐藏/锁定", fillRes.scanned === 11, `${fillRes.scanned}`);

/* ---------- 3. 填色和描边 ---------- */
const bothRes = selectSame(doc, ["a"], "fillStroke");
ok("填色+描边：只命中 a/b/h",
  sorted(bothRes.ids) === sorted(["a", "b", "h"]), JSON.stringify(bothRes.ids));
ok("填色+描边：蓝描边的 c 不命中", !bothRes.ids.includes("c"));

/* ---------- 4. 描边颜色 / 粗细 ---------- */
const strokeRes = selectSame(doc, ["a"], "stroke");
ok("描边颜色：绿描边命中 a/b/d/h",
  sorted(strokeRes.ids) === sorted(["a", "b", "d", "h"]), JSON.stringify(strokeRes.ids));
ok("描边颜色：蓝描边 c 不命中", !strokeRes.ids.includes("c"));

const widthRes = selectSame(doc, ["a"], "strokeWidth");
ok("描边粗细：2px 命中 a/b/d/h",
  sorted(widthRes.ids) === sorted(["a", "b", "d", "h"]), JSON.stringify(widthRes.ids));
ok("描边粗细：4px 的 c 不命中", !widthRes.ids.includes("c"));

const width4 = selectSame(doc, ["c"], "strokeWidth");
ok("描边粗细：从 c 出发只命中自己", sorted(width4.ids) === "c", JSON.stringify(width4.ids));

/* ---------- 5. 不透明度 / 混合模式 ---------- */
const opacityRes = selectSame(doc, ["d"], "opacity");
ok("不透明度：只有 50% 的 d 命中", sorted(opacityRes.ids) === "d", JSON.stringify(opacityRes.ids));
const opacity100 = selectSame(doc, ["a"], "opacity");
ok("不透明度：100% 命中其余 10 个", opacity100.ids.length === 10, `${opacity100.ids.length}`);

b.blend = "multiply";
const blendRes = selectSame(doc, ["b"], "blend");
ok("混合模式：只有正片叠底的 b", sorted(blendRes.ids) === "b", JSON.stringify(blendRes.ids));
const normalBlend = selectSame(doc, ["a"], "blend");
ok("混合模式：普通模式 10 个", normalBlend.ids.length === 10, `${normalBlend.ids.length}`);
delete b.blend;

/* ---------- 6. 字体 / 字号 ---------- */
const fontRes = selectSame(doc, ["t1"], "fontFamily");
ok("字体系列：Arial 的 t1/t2", sorted(fontRes.ids) === sorted(["t1", "t2"]), JSON.stringify(fontRes.ids));
const sizeRes = selectSame(doc, ["t1"], "fontSize");
ok("字号：16 号的 t1/t3", sorted(sizeRes.ids) === sorted(["t1", "t3"]), JSON.stringify(sizeRes.ids));
const fontOnPath = selectSame(doc, ["a"], "fontFamily");
ok("字体系列：参考对象不是文字时返回空", fontOnPath.ids.length === 0 && fontOnPath.refs === 0);

/* ---------- 7. 图形样式 / 符号 ---------- */
a.graphicStyle = "gs-1";
b.graphicStyle = "gs-1";
const styleRes = selectSame(doc, ["a"], "graphicStyle");
ok("图形样式：同一样式只命中 a/b", sorted(styleRes.ids) === "a,b", JSON.stringify(styleRes.ids));
b.graphicStyle = "gs-2";
const styleRes2 = selectSame(doc, ["a"], "graphicStyle");
ok("图形样式：换成另一样式后只命中 a", sorted(styleRes2.ids) === "a", JSON.stringify(styleRes2.ids));
delete a.graphicStyle;
delete b.graphicStyle;

const symRes = selectSame(doc, ["s1"], "symbol");
ok("符号实例：同一定义命中 s1/s2", sorted(symRes.ids) === "s1,s2", JSON.stringify(symRes.ids));
ok("符号实例：另一个定义不命中", !symRes.ids.includes("s3"));

/* ---------- 8. 组参考与多参考 ---------- */
const groupRes = selectSame(doc, ["g"], "fill");
ok("参考组：组内 h 的填充参与比较", sorted(groupRes.ids) === sorted(["a", "b", "c", "h"]), JSON.stringify(groupRes.ids));
const multiRes = selectSame(doc, ["t1", "s1"], "fill");
ok("多参考：文字与符号的填充都参与", multiRes.ids.includes("t1") && multiRes.ids.includes("t2"), JSON.stringify(multiRes.ids));

/* ---------- 9. 边界 ---------- */
const emptyRes = selectSame(doc, [], "fill");
ok("空选区返回空", emptyRes.ids.length === 0 && emptyRes.scanned === 0);
const missingRes = selectSame(doc, ["nope"], "fill");
ok("不存在的 id 返回空", missingRes.ids.length === 0);
const noStrokeRef = selectSame(doc, ["t1"], "stroke");
ok("没有描边的文字在描边条件里为空", noStrokeRef.ids.length === 0);

/* ---------- 10. 反选 ---------- */
const inv = invertSelection(doc, ["a", "t1"]);
ok("反选：根层 13 个里去掉 2 个", inv.length === 11, `${inv.length}`);
ok("反选：已选对象被排除", !inv.includes("a") && !inv.includes("t1"));
ok("反选：组按整组保留", inv.includes("g"));
ok("反选：全选后为空", invertSelection(doc, doc.root.slice()).length === 0);
ok("反选：空选时为全部", invertSelection(doc, []).length === doc.root.length);

console.log(`选择相同冒烟通过：${pass} 项`);
