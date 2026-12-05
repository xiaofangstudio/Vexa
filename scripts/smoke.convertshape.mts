/** 第一百零六批冒烟：效果 > 转换为形状（矩形 / 圆角矩形 / 椭圆，相对 / 绝对）。 */
import assert from "node:assert/strict";
import { createDoc, rectPath } from "../src/core/docOps";
import { starPath } from "../src/core/shapes";
import { nodeBox } from "../src/core/geom";
import {
  CONVERT_SHAPE_LABELS,
  convertShapeSubpaths,
  defaultConvertShape,
  describeConvertShape,
  isIdentityConvertShape,
  normalizeConvertShape,
} from "../src/core/convertShape";
import { defaultConvertShapeEffect, describeEffect, normalizeEffects, warpedGeometry } from "../src/core/effects";
import type { PathNode, VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  assert.ok(cond, name);
  pass++;
};
const near = (a: number, b: number, tol = 0.05) => Math.abs(a - b) <= tol;

function docWith(node: PathNode): VexaDoc {
  const d = createDoc("t", 800, 600);
  d.nodes[node.id] = node;
  d.root.push(node.id);
  return d;
}

const box = { x: 50, y: 40, w: 100, h: 60 };

// —— 参数归一
ok("默认矩形·相对", defaultConvertShape().kind === "rect" && !defaultConvertShape().absolute);
ok("未知形状回落矩形", normalizeConvertShape({ kind: "zzz" as never }).kind === "rect");
ok("宽 NaN 回落 100", normalizeConvertShape({ width: Number.NaN }).width === 100);
ok("宽 0 夹到 0.01", normalizeConvertShape({ width: 0 }).width === 0.01);
ok("高超限夹 100000", normalizeConvertShape({ height: 9e9 }).height === 100000);
ok("圆角负数归 0", normalizeConvertShape({ radius: -5 }).radius === 0);
ok("absolute 归一成布尔", normalizeConvertShape({ absolute: 1 as never }).absolute === true);
ok("三种形状文案", CONVERT_SHAPE_LABELS.length === 3 && CONVERT_SHAPE_LABELS[1][1] === "圆角矩形");
ok("相对视为恒等（外形不变）", isIdentityConvertShape(normalizeConvertShape({ absolute: false })));
ok("绝对不是恒等", !isIdentityConvertShape(normalizeConvertShape({ absolute: true })));

// —— 矩形
const rel = convertShapeSubpaths(box, defaultConvertShape("rect"));
ok("矩形一组子路径", rel.length === 1 && rel[0].closed);
ok("矩形四个锚点", rel[0].anchors.length === 4);
ok("矩形贴住原包围盒", near(rel[0].anchors[0].x, 50) && near(rel[0].anchors[0].y, 40) && near(rel[0].anchors[2].x, 150) && near(rel[0].anchors[2].y, 100));
ok("矩形无手柄", rel[0].anchors.every((a) => a.hIn === null && a.hOut === null));

// —— 绝对尺寸
const abs = convertShapeSubpaths(box, { kind: "rect", absolute: true, width: 200, height: 120, radius: 0 });
ok("绝对尺寸绕中心放大", near(abs[0].anchors[0].x, 0) && near(abs[0].anchors[0].y, 10) && near(abs[0].anchors[2].x, 200) && near(abs[0].anchors[2].y, 130));
const absSmall = convertShapeSubpaths(box, { kind: "rect", absolute: true, width: 40, height: 20, radius: 0 });
ok("绝对尺寸缩小仍居中", near(absSmall[0].anchors[0].x, 80) && near(absSmall[0].anchors[0].y, 60));

// —— 圆角矩形
const rr = convertShapeSubpaths(box, { kind: "roundrect", absolute: false, width: 0, height: 0, radius: 12 });
ok("圆角矩形八锚点", rr[0].anchors.length === 8);
ok("圆角起点内缩", near(rr[0].anchors[0].x, 62) && near(rr[0].anchors[0].y, 40));
ok("圆角半径按短边一半截断", (() => {
  const big = convertShapeSubpaths(box, { kind: "roundrect", absolute: false, width: 0, height: 0, radius: 999 });
  return near(big[0].anchors[0].x, 80) && near(big[0].anchors[0].y, 40);
})());
ok("圆角 0 退化为四锚点矩形", convertShapeSubpaths(box, { kind: "roundrect", absolute: false, width: 0, height: 0, radius: 0 })[0].anchors.length === 4);

// —— 椭圆
const el = convertShapeSubpaths(box, defaultConvertShape("ellipse"));
ok("椭圆四个平滑锚点", el[0].anchors.length === 4 && el[0].anchors.every((a) => a.smooth));
ok("椭圆贴包围盒", near(el[0].anchors[0].y, 40) && near(el[0].anchors[1].x, 150) && near(el[0].anchors[2].y, 100) && near(el[0].anchors[3].x, 50));
ok("椭圆手柄指向切线", near(el[0].anchors[0].hOut.x, 100 + 50 * 0.5522847498));

// —— 退化
ok("零宽相对盒不出形状", convertShapeSubpaths({ x: 0, y: 0, w: 0, h: 60 }, defaultConvertShape("rect")).length === 0);
ok("零宽但绝对尺寸仍可画", convertShapeSubpaths({ x: 0, y: 0, w: 0, h: 60 }, { kind: "rect", absolute: true, width: 80, height: 40, radius: 0 })[0].anchors.length === 4);

// —— 说明文字
ok("相对文案", describeConvertShape(defaultConvertShape("ellipse")).includes("相对"));
ok("绝对文案带尺寸与圆角", describeConvertShape({ kind: "roundrect", absolute: true, width: 240, height: 120, radius: 16 }).includes("240 × 120 圆角 16"));

// —— 挂到效果栈
const star = starPath("s", "星形", 400, 300, 80, 5);
ok("星形原本 10 个锚点", star.subpaths[0].anchors.length === 10);
star.effects = [defaultConvertShapeEffect("rect")];
const d1 = docWith(star);
const warped = warpedGeometry(d1.nodes["s"] as PathNode);
ok("效果把星形换成矩形", warped.subpaths[0].anchors.length === 4);
ok("几何按原包围盒", near(nodeBox(warped)!.w, nodeBox(star)!.w) && near(nodeBox(warped)!.x, nodeBox(star)!.x));
ok("原节点锚点不被改写", star.subpaths[0].anchors.length === 10);
ok("填充与 id 保留", warped.id === "s" && !!warped.fill);
ok("效果说明", describeEffect(star.effects[0]).startsWith("转换为形状"));

const el2 = starPath("s2", "星形", 400, 300, 80, 5);
el2.effects = [{ kind: "shape", shape: { kind: "ellipse", absolute: true, width: 200, height: 100, radius: 0 } }];
const d2 = docWith(el2);
const we = warpedGeometry(d2.nodes["s2"] as PathNode);
ok("绝对椭圆 200×100 居中", near(nodeBox(we)!.w, 200) && near(nodeBox(we)!.h, 100) && near(nodeBox(we)!.x, 300));

const rr2 = starPath("s3", "星形", 400, 300, 80, 5);
rr2.effects = [{ kind: "shape", shape: { kind: "roundrect", absolute: false, width: 0, height: 0, radius: 10 } }];
const d3 = docWith(rr2);
ok("圆角矩形效果 8 锚点", warpedGeometry(d3.nodes["s3"] as PathNode).subpaths[0].anchors.length === 8);

// —— .vex 清洗
const d4 = docWith(starPath("s4", "星形", 400, 300, 50, 3));
d4.nodes["s4"].effects = [{ kind: "shape", shape: { kind: "nope" as never, absolute: false, width: Number.NaN, height: -3, radius: 5 } }];
normalizeEffects(d4);
const fx = d4.nodes["s4"].effects![0];
ok("清洗后仍是 shape", fx.kind === "shape");
ok("清洗后形状回落矩形", fx.kind === "shape" && fx.shape.kind === "rect");
ok("清洗后宽回落 100、高夹 0.01", fx.kind === "shape" && fx.shape.width === 100 && fx.shape.height === 0.01);

console.log(`\n转换为形状：${pass} 项全部通过`);
