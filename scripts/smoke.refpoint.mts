/** 参考点缩放与轮廓模式冒烟：九宫格不动点、等比锁定、轮廓模式开关语义。 */
import { createDoc, rectPath } from "../src/core/docOps";
import { nodeBox } from "../src/core/geom";
import { REF_FRACTIONS, refPointOf, scaleNodes } from "../src/core/vectorOps";
import type { PathNode, VexaDoc } from "../src/core/types";

let failed = 0;
const check = (name: string, actual: unknown, expected: unknown) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} ${name}: ${JSON.stringify(actual)}`);
  if (!ok) failed++;
};
const ok = (name: string, cond: boolean) => check(name, cond, true);
const near = (a: number, b: number, tol = 0.01) => Math.abs(a - b) <= tol;

/** 100×80 的矩形，左上角在 (50,40) */
const rect = (): PathNode => rectPath("r1", "矩形", 50, 40, 100, 80);

const docOf = (n: PathNode): VexaDoc => {
  const d = createDoc("参考点", 300, 300);
  d.nodes = { r1: n };
  d.root = ["r1"];
  return d;
};

const boxOf = (d: VexaDoc) => nodeBox(d.nodes.r1);

/* ---- 九宫格坐标 ---- */
{
  const b = { x: 0, y: 0, w: 100, h: 80 };
  check("左上参考点", refPointOf(b, "tl"), { x: 0, y: 0 });
  check("中心参考点", refPointOf(b, "mc"), { x: 50, y: 40 });
  check("右下参考点", refPointOf(b, "br"), { x: 100, y: 80 });
  check("右中参考点", refPointOf(b, "mr"), { x: 100, y: 40 });
  check("上中参考点", refPointOf(b, "tc"), { x: 50, y: 0 });
  check("九宫格共 9 个", Object.keys(REF_FRACTIONS).length, 9);
}

/* ---- 以各参考点等比放大 2 倍，参考点必须原地不动 ---- */
for (const ref of Object.keys(REF_FRACTIONS) as Array<keyof typeof REF_FRACTIONS>) {
  const d = docOf(rect());
  const before = boxOf(d);
  const anchor = refPointOf(before, ref);
  scaleNodes(d, ["r1"], before, 2, 2, anchor);
  const after = boxOf(d);
  const moved = Math.hypot(refPointOf(after, ref).x - anchor.x, refPointOf(after, ref).y - anchor.y);
  ok(`${ref} 缩放后参考点不动`, moved < 0.01);
  ok(`${ref} 尺寸翻倍`, near(after.w, 200, 0.5) && near(after.h, 160, 0.5));
}

/* ---- 中心参考点：四边对称外扩 ---- */
{
  const d = docOf(rect());
  const before = boxOf(d);
  scaleNodes(d, ["r1"], before, 2, 2, refPointOf(before, "mc"));
  const after = boxOf(d);
  check("中心放大后左上角", [Math.round(after.x), Math.round(after.y)], [0, 0]);
  check("中心放大后右下角", [Math.round(after.x + after.w), Math.round(after.y + after.h)], [200, 160]);
}

/* ---- 等比锁定：W 改成 200 时 H 跟着走 ---- */
{
  const d = docOf(rect());
  const before = boxOf(d);
  const s = 200 / before.w;
  scaleNodes(d, ["r1"], before, s, s, refPointOf(before, "mc"));
  const after = boxOf(d);
  ok("锁定比例后宽度 200", near(after.w, 200, 0.5));
  ok("锁定比例后高度同比 160", near(after.h, 160, 0.5));
}

/* ---- 不锁定时只改宽 ---- */
{
  const d = docOf(rect());
  const before = boxOf(d);
  scaleNodes(d, ["r1"], before, 2, 1, refPointOf(before, "mc"));
  const after = boxOf(d);
  ok("只改宽：宽 200", near(after.w, 200, 0.5));
  ok("只改宽：高仍 80", near(after.h, 80, 0.5));
}

/* ---- 负缩放（翻转）也保持参考点 ---- */
{
  const d = docOf(rect());
  const before = boxOf(d);
  const anchor = refPointOf(before, "br");
  scaleNodes(d, ["r1"], before, -1, -1, anchor);
  const after = boxOf(d);
  // 绕右下角镜像后图形翻到另一侧，原来的右下角变成新框的左上角
  check("翻转后参考点仍在角上", [Math.round(refPointOf(after, "tl").x), Math.round(refPointOf(after, "tl").y)], [150, 120]);
  ok("翻转后尺寸不变", near(after.w, 100, 0.5) && near(after.h, 80, 0.5));
}

/* ---- 轮廓模式只是渲染开关：不写进文档 ---- */
{
  const d = docOf(rect());
  const json = JSON.stringify(d);
  ok("文档里没有轮廓开关字段", !json.includes("outline"));
}

console.log(failed ? `\n${failed} FAILED` : "\nALL PASS");
process.exit(failed ? 1 : 0);
