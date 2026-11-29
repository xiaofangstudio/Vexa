/** 自定义虚线冒烟：SVG dasharray/dashoffset、PDF 相位、.vex 往返清洗、图形样式。 */
import { createDoc } from "../src/core/docOps";
import { addGraphicStyle } from "../src/core/graphicStyles";
import { exportPDF, pdfDashOp } from "../src/core/pdf";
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
  name: "自定义虚线",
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

const svgOf = (node: PathNode) => docToSVG({ ...createDoc("虚线", 260, 200), nodes: { l1: node }, root: ["l1"] });

{
  const n = line();
  n.stroke.dash = [9, 5];
  n.stroke.dashPhase = 4;
  const svg = svgOf(n);
  ok("SVG 写自定义划与隙", svg.includes('stroke-dasharray="9 5"'));
  ok("SVG 写虚线相位", svg.includes('stroke-dashoffset="4"'));

  n.stroke.dash = [];
  n.stroke.dashPhase = 4;
  ok("实线不写相位", !svgOf(n).includes("stroke-dashoffset"));
}

{
  const doc = createDoc("PDF 虚线", 260, 200);
  const n = line();
  n.stroke.dash = [9, 5];
  n.stroke.dashPhase = 4;
  doc.nodes.l1 = n;
  doc.root = ["l1"];
  const pdf = await exportPDF(doc, { fontLoader: () => null, images: false });
  check("PDF 无警告", pdf.warnings.length, 0);
  check("PDF 写相位虚线", pdfDashOp(n.stroke.dash, n.stroke.dashPhase), "[9 5] 4 d");
  check("PDF 实线无相位", pdfDashOp([], 9), "[] 0 d");
}

{
  const doc = createDoc("往返", 260, 200);
  const n = line();
  n.stroke.dash = [7, 3];
  n.stroke.dashPhase = 2;
  doc.nodes.l1 = n;
  doc.root = ["l1"];
  const back = parseVex(JSON.parse(JSON.stringify(serializeVex(doc))) as string);
  const s = (back.nodes.l1 as PathNode).stroke;
  check(".vex 往返保留划与隙", s.dash, [7, 3]);
  check(".vex 往返保留相位", s.dashPhase, 2);

  const badDoc = createDoc("脏值", 260, 200);
  const bad = line();
  bad.stroke.dash = [6, 4];
  (bad.stroke as unknown as { dashPhase: number }).dashPhase = 99999;
  badDoc.nodes.l1 = bad;
  badDoc.root = ["l1"];
  const cleaned = parseVex(JSON.parse(JSON.stringify(serializeVex(badDoc))) as string);
  check(".vex 清洗越界相位", (cleaned.nodes.l1 as PathNode).stroke.dashPhase, undefined);
}

{
  const doc = createDoc("样式", 260, 200);
  const n = line();
  n.stroke.dash = [8, 2];
  n.stroke.dashPhase = 3;
  doc.nodes.l1 = n;
  doc.root = ["l1"];
  addGraphicStyle(doc, n, "自定义虚线");
  const style = doc.styles?.[0];
  check("图形样式捕获相位", style?.stroke?.dashPhase, 3);
  check("图形样式捕获划与隙", style?.stroke?.dash, [8, 2]);
}

console.log(`fail ${failed}`);
process.exit(failed ? 1 : 0);
