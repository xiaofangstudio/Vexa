/** 箭头比例冒烟：SVG marker 尺寸、.vex 往返清洗、图形样式捕获。 */
import { createDoc } from "../src/core/docOps";
import { addGraphicStyle } from "../src/core/graphicStyles";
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
  name: "箭头比例",
  subpaths: [{ closed: false, anchors: [
    { x: 20, y: 100, hIn: null, hOut: null, smooth: false },
    { x: 220, y: 100, hIn: null, hOut: null, smooth: false },
  ] }],
  fill: solid("#ffffff"),
  stroke: { kind: "solid", color: "#0f76d6", opacity: 1, width: 8, dash: [], arrow: "triangle", arrowStart: "none" },
  opacity: 1,
  visible: true,
  locked: false,
});

const svgOf = (node: PathNode) => docToSVG({ ...createDoc("比例", 260, 200), nodes: { l1: node }, root: ["l1"] });

{
  const n = line();
  ok("默认箭头 marker 宽 2.2", svgOf(n).includes('markerWidth="2.2"'));
  n.stroke.arrowScale = 200;
  ok("200% 箭头 marker 翻倍", svgOf(n).includes('markerWidth="4.4"'));
  n.stroke.arrowScale = 10;
  ok("10% 箭头 marker 缩到 0.22", svgOf(n).includes('markerWidth="0.22"'));
}

{
  const doc = createDoc("PDF", 260, 200);
  const n = line();
  n.stroke.arrowScale = 300;
  doc.nodes.l1 = n;
  doc.root = ["l1"];
  const pdf = await exportPDF(doc, { fontLoader: () => null, images: false });
  check("PDF 无警告", pdf.warnings.length, 0);
  ok("PDF 输出", pdf.bytes.length > 500);
}

{
  const doc = createDoc("往返", 260, 200);
  const n = line();
  n.stroke.arrowScale = 250;
  doc.nodes.l1 = n;
  doc.root = ["l1"];
  const back = parseVex(JSON.parse(JSON.stringify(serializeVex(doc))) as string);
  check(".vex 往返保留箭头比例", (back.nodes.l1 as PathNode).stroke.arrowScale, 250);

  const badDoc = createDoc("脏值", 260, 200);
  const bad = line();
  (bad.stroke as unknown as { arrowScale: number }).arrowScale = 5;
  badDoc.nodes.l1 = bad;
  badDoc.root = ["l1"];
  const cleaned = parseVex(JSON.parse(JSON.stringify(serializeVex(badDoc))) as string);
  check(".vex 清洗越界比例", (cleaned.nodes.l1 as PathNode).stroke.arrowScale, undefined);
}

{
  const doc = createDoc("样式", 260, 200);
  const n = line();
  n.stroke.arrowScale = 160;
  doc.nodes.l1 = n;
  doc.root = ["l1"];
  addGraphicStyle(doc, n, "箭头 160");
  check("图形样式捕获箭头比例", doc.styles?.[0]?.stroke?.arrowScale, 160);

  const n2 = line();
  n2.id = "l2";
  n2.stroke.arrowScale = 100;
  doc.nodes.l2 = n2;
  doc.root.push("l2");
  addGraphicStyle(doc, n2, "箭头 100");
  check("默认比例不写字段", doc.styles?.[1]?.stroke?.arrowScale, undefined);
}

console.log(`fail ${failed}`);
process.exit(failed ? 1 : 0);
