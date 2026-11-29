/** 起点箭头冒烟：SVG 双 marker、PDF、.vex 清洗、图形样式与闭合路径回退。 */
import { createDoc } from "../src/core/docOps";
import { addGraphicStyle, applyGraphicStyle } from "../src/core/graphicStyles";
import { exportPDF } from "../src/core/pdf";
import { docToSVG } from "../src/core/svg";
import { solid, type PathNode } from "../src/core/types";
import { parseVex, serializeVex } from "../src/core/vex";

let failed = 0;
const check = (name: string, actual: unknown, expected: unknown) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} ${name}: ${JSON.stringify(actual)}`);
  if (!ok) failed++;
};
const ok = (name: string, actual: boolean) => check(name, actual, true);

const line = (): PathNode => ({
  kind: "path",
  id: "l1",
  name: "起点箭头",
  subpaths: [{ closed: false, anchors: [
    { x: 20, y: 100, hIn: null, hOut: null, smooth: false },
    { x: 220, y: 100, hIn: null, hOut: null, smooth: false },
  ] }],
  fill: solid("#ffffff"),
  stroke: { kind: "solid", color: "#0f76d6", opacity: 1, width: 8, dash: [], arrow: "none", arrowStart: "none" },
  opacity: 1,
  visible: true,
  locked: false,
});

const svgOf = (node: PathNode) => docToSVG({ ...createDoc("起点箭头", 260, 200), nodes: { l1: node }, root: ["l1"] });

{
  const n = line();
  n.stroke.arrow = "triangle";
  const end = svgOf(n);
  ok("仅终点输出 marker-end", end.includes('marker-end="url(#a') && !end.includes('marker-start='));

  n.stroke.arrowStart = "triangle";
  const both = svgOf(n);
  ok("两端都输出 marker", both.includes('marker-end="url(#a') && both.includes('marker-start="url(#a'));
  ok("起点 marker 单独定义", (both.match(/<marker /g) ?? []).length === 2 && both.includes('refX="1.5"')); 
  ok("起点三角形镜像且锚在尖端", both.includes('M9 1 L1 5 L9 9 Z') && both.includes('refX="1.5"'));
}

{
  const n = line();
  n.stroke.arrowStart = "open";
  const svg = svgOf(n);
  ok("空心起点箭头输出", svg.includes('marker-start="url(#a') && svg.includes('M8.5 1.5 L1.5 5 L8.5 8.5'));
  ok("未设终点时不输出 marker-end", !svg.includes('marker-end='));
}

{
  const n = line();
  n.subpaths[0].closed = true;
  n.subpaths[0].anchors.push({ x: 220, y: 180, hIn: null, hOut: null, smooth: false });
  n.stroke.arrow = "triangle";
  n.stroke.arrowStart = "diamond";
  const svg = svgOf(n);
  ok("闭合路径不输出两端箭头", !svg.includes('marker-start=') && !svg.includes('marker-end='));
}

{
  const doc = createDoc("PDF 起点箭头", 260, 200);
  const n = line();
  n.stroke.arrowStart = "triangle";
  n.stroke.arrow = "diamond";
  doc.nodes.l1 = n;
  doc.root = ["l1"];
  const pdf = await exportPDF(doc, { fontLoader: () => null, images: false });
  check("PDF 无警告", pdf.warnings.length, 0);
  ok("PDF 输出", pdf.bytes.length > 500);
}

{
  const doc = createDoc("往返", 260, 200);
  const n = line();
  n.stroke.arrowStart = "open";
  doc.nodes.l1 = n;
  doc.root = ["l1"];
  const back = parseVex(JSON.parse(JSON.stringify(serializeVex(doc))) as string);
  const s = (back.nodes.l1 as PathNode).stroke;
  check(".vex 往返保留起点箭头", s.arrowStart, "open");
  check(".vex 无箭头仍补 none", s.arrow, "none");

  const badDoc = createDoc("脏值", 260, 200);
  const bad = line();
  (bad.stroke as unknown as { arrowStart: string }).arrowStart = "stub";
  badDoc.nodes.l1 = bad;
  badDoc.root = ["l1"];
  const cleaned = parseVex(JSON.parse(JSON.stringify(serializeVex(badDoc))) as string);
  check(".vex 清洗非法起点箭头", (cleaned.nodes.l1 as PathNode).stroke.arrowStart, "none");
}

{
  const doc = createDoc("样式", 260, 200);
  const n = line();
  n.stroke.arrowStart = "diamond";
  doc.nodes.l1 = n;
  doc.root = ["l1"];
  addGraphicStyle(doc, n, "起点箭头");
  const style = doc.styles?.[0];
  check("图形样式捕获起点箭头", style?.stroke?.arrowStart, "diamond");
  const target = line();
  target.id = "l2";
  target.stroke = { kind: "solid", color: "#e5484d", opacity: 1, width: 4, dash: [], arrow: "none", arrowStart: "none" };
  doc.nodes.l2 = target;
  doc.root.push("l2");
  applyGraphicStyle(doc, ["l2"], style!.id);
  check("套用样式恢复起点箭头", (doc.nodes.l2 as PathNode).stroke.arrowStart, "diamond");
}

console.log(`fail ${failed}`);
process.exit(failed ? 1 : 0);
