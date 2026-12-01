/** 第八十六批冒烟：段落七种对齐（含两端拉升）+ 字符字偶距（kerning）。 */
import assert from "node:assert/strict";
import fs from "node:fs";
import { AREA_INSET, pairSpacing, textBox, textLayout, textLineWidth } from "../src/core/geom";
import { createDoc } from "../src/core/docOps";
import { docToSVG } from "../src/core/svg";
import { exportPDF } from "../src/core/pdf";
import { isJustifyAlign, lastLineAlign, solid, type TextAlign, type TextNode, type VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  assert.ok(cond, name);
  pass++;
};

/* ---------- 1. 七种对齐的类型判定 ---------- */
const ALL: TextAlign[] = ["left", "center", "right", "justify", "justifyCenter", "justifyRight", "justifyAll"];
ok("七种对齐数量", ALL.length === 7);
ok(
  "isJustifyAlign 只对四种两端成立",
  ALL.filter((a) => isJustifyAlign(a)).join(",") === "justify,justifyCenter,justifyRight,justifyAll",
);
ok("lastLineAlign 左", lastLineAlign("justify") === "left");
ok("lastLineAlign 中", lastLineAlign("justifyCenter") === "center");
ok("lastLineAlign 右", lastLineAlign("justifyRight") === "right");
ok("lastLineAlign 不受 left 影响", lastLineAlign("left") === "left");

/* ---------- 2. 区域文字基座 ---------- */
const base: TextNode = {
  kind: "text",
  id: "t1",
  name: "段落",
  x: 100,
  y: 80,
  text: "两端对齐要把这一整行拉满，换行之后第二行也一样要拉满，最后一行单独处理。",
  size: 16,
  font: "Microsoft YaHei",
  textMode: "area",
  boxW: 150,
  boxH: 140,
  fill: solid("#111111"),
  opacity: 1,
  visible: true,
  locked: false,
};
const innerW = base.boxW! - AREA_INSET * 2;
const lay = (n: TextNode) => textLayout(n);
const left = lay({ ...base, align: "left" });
ok("左对齐时无额外字距", left.lines.every((l) => !l.extra), `lines=${left.lines.length}`);
ok("多行（才能验两端）", left.lines.length >= 3, `lines=${left.lines.length}`);

const j = lay({ ...base, align: "justify" });
j.lines.slice(0, -1).forEach((l, i) => {
  ok(`justify 第 ${i + 1} 行有额外字距`, (l.extra ?? 0) > 0, `extra=${l.extra?.toFixed(2)}`);
  const chars = Array.from(l.text).length;
  const stretched = (l.width + (l.extra ?? 0) * (chars - 1)) * 1;
  ok(
    `justify 第 ${i + 1} 行拉满到 ${innerW.toFixed(1)}`,
    Math.abs(stretched - innerW) < 0.01,
    `stretched=${stretched.toFixed(2)}`,
  );
});
ok("justify 最后一行不拉伸", (j.lines[j.lines.length - 1].extra ?? 0) === 0);
ok(
  "justify 最后一行左起",
  Math.abs(j.lines[j.lines.length - 1].x - (left.lines[left.lines.length - 1].x)) < 1e-6,
);

const jc = lay({ ...base, align: "justifyCenter" });
const jcLast = jc.lines[jc.lines.length - 1];
const jcLeft = left.lines[left.lines.length - 1];
ok("justifyCenter 最后一行居中", jcLast.x > jcLeft.x + 1, `x=${jcLast.x.toFixed(1)} vs ${jcLeft.x.toFixed(1)}`);

const jr = lay({ ...base, align: "justifyRight" });
const jrLast = jr.lines[jr.lines.length - 1];
const rightEdge = base.x + AREA_INSET + innerW;
ok(
  "justifyRight 最后一行右贴边",
  Math.abs(jrLast.x + jrLast.width - rightEdge) < 0.51,
  `右缘=${(jrLast.x + jrLast.width).toFixed(1)} 期望=${rightEdge.toFixed(1)}`,
);

const ja = lay({ ...base, align: "justifyAll" });
ja.lines.forEach((l, i) => {
  const chars = Array.from(l.text).length;
  const stretched = l.width + (l.extra ?? 0) * (chars - 1);
  ok(`justifyAll 第 ${i + 1} 行拉满`, Math.abs(stretched - innerW) < 0.01, `stretched=${stretched.toFixed(2)}`);
});

/* ---------- 3. 两端对齐不改变行数 / 框尺寸 ---------- */
ok("两端对齐不改变行数", j.lines.length === left.lines.length);
ok("两端对齐不改变文本框", JSON.stringify(textBox({ ...base, align: "justify" })) === JSON.stringify(textBox(base)));
ok("左起点仍在框左边", Math.abs(j.lines[0].x - left.lines[0].x) < 1e-6);

/* ---------- 4. 单点文字的 justify 退回单行对齐 ---------- */
const pointBase: TextNode = { ...base, textMode: "point", text: "Justify Point", boxW: undefined, boxH: undefined };
const pLeft = lay({ ...pointBase, align: "left" });
const pJustify = lay({ ...pointBase, align: "justify" });
ok(
  "单点 justify 与左对齐同位",
  Math.abs(pJustify.lines[0].x - pLeft.lines[0].x) < 1e-6,
  `x=${pJustify.lines[0].x.toFixed(2)}`,
);
ok("单点 justify 不产生额外字距", (pJustify.lines[0].extra ?? 0) === 0);
const pRight = lay({ ...pointBase, align: "justifyRight" });
const pPlainRight = lay({ ...pointBase, align: "right" });
ok(
  "单点 justifyRight 与右对齐同位",
  Math.abs(pRight.lines[0].x - pPlainRight.lines[0].x) < 1e-6,
);

/* ---------- 5. 字偶距 ---------- */
const kerned: TextNode = { ...pointBase, text: "AVA", kerning: { AV: -10 }, align: "left" };
const plain: TextNode = { ...pointBase, text: "AVA", align: "left" };
ok("pairSpacing 命中字对", pairSpacing(kerned, "A", "V") === -10);
ok("pairSpacing 未命中为 0", pairSpacing(kerned, "V", "A") === 0);
const wKern = textLineWidth(kerned, "AVA");
const wPlain = textLineWidth(plain, "AVA");
ok("字偶距让整行变窄 10px", Math.abs(wPlain - wKern - 10) < 1e-6, `${wPlain.toFixed(2)} → ${wKern.toFixed(2)}`);
ok("布局行宽同步用字偶距", Math.abs(lay(kerned).lines[0].width - wKern) < 1e-6);
ok("两个 AV 只按出现次数收", Math.abs(textLineWidth({ ...plain, text: "AVAV", kerning: { AV: -4 } }, "AVAV") - textLineWidth({ ...plain, text: "AVAV" }, "AVAV") + 8) < 1e-6);

/* ---------- 6. SVG 导出：字偶距走逐字 dx，两端对齐走行内字距 ---------- */
const mkDoc = (n: TextNode): VexaDoc => {
  const d = createDoc("对齐", 400, 300);
  d.nodes[n.id] = n;
  d.root = [n.id];
  return d;
};
const svgKern = docToSVG(mkDoc(kerned));
ok("SVG 字偶距输出 dx=-10", svgKern.includes('dx="-10"'), svgKern.match(/dx="[^"]*"/g)?.join(",") ?? "无");
ok("SVG 字偶距拆成逐字 tspan", (svgKern.match(/<tspan[^>]*>A<\/tspan>/g) ?? []).length >= 1);
const svgJustify = docToSVG(mkDoc({ ...base, align: "justify" }));
ok("SVG 两端对齐输出行内 letter-spacing", /letter-spacing="[\d.]+"/.test(svgJustify));
const svgPlain = docToSVG(mkDoc({ ...base, align: "left" }));
ok("左对齐不写 letter-spacing", !/letter-spacing=/.test(svgPlain));
ok(
  "SVG 区域文字锚点固定 start",
  svgJustify.includes('text-anchor="start"'),
  (svgJustify.match(/text-anchor="[^"]+"/g) ?? []).join(","),
);

/* ---------- 7. .vex 往返保留 align / kerning ---------- */
const { parseVex, serializeVex } = await import("../src/core/vex");
const round = parseVex(serializeVex(mkDoc(kerned))).nodes["t1"] as TextNode;
ok("往返保留字偶距", JSON.stringify(round.kerning) === JSON.stringify({ AV: -10 }));
const round2 = parseVex(serializeVex(mkDoc({ ...base, align: "justifyAll" }))).nodes["t1"] as TextNode;
ok("往返保留七种对齐", round2.align === "justifyAll");

/* ---------- 8. PDF 导出不崩，且字偶距行能出内容 ---------- */
const pdf = await exportPDF(mkDoc({ ...base, align: "justify", kerning: { "，": -2 } }), {
  fontLoader: () => new Uint8Array(fs.readFileSync("C:/Windows/Fonts/simhei.ttf")),
});
ok("PDF 导出成功", pdf.bytes.length > 2000, `${pdf.bytes.length} 字节`);
ok("PDF 无排版警告", pdf.warnings.length === 0, pdf.warnings.join("; "));

console.log(`段落对齐 + 字偶距冒烟通过：${pass} 项`);
