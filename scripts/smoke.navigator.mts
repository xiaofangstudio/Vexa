/** 第一百零九批冒烟：窗口 > 导航器面板（缩略图取景 / 视口框 / 居中 / 滑杆缩放）。 */
import assert from "node:assert/strict";
import { createDoc } from "../src/core/docOps";
import {
  centerView,
  docToThumb,
  nearestPreset,
  sliderToZoom,
  stepZoom,
  thumbToDoc,
  thumbView,
  viewportBoxOnThumb,
  viewportRect,
  zoomTo,
  zoomToSlider,
} from "../src/core/navigator";
import { MAX_ZOOM, MIN_ZOOM } from "../src/engine/view";
import type { Artboard } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  assert.ok(cond, name);
  pass++;
};
const near = (a: number, b: number, tol = 0.01) => Math.abs(a - b) <= tol;

const doc = createDoc("t", 800, 600);
const board: Artboard = doc.artboards[0];
const SIZE = { w: 236, h: 170 };
const tv = thumbView(board, SIZE);

// —— 缩略图取景
ok("缩略图按短边留 8px 边", near(tv.zoom, Math.min((236 - 16) / board.w, (170 - 16) / board.h)), String(tv.zoom));
ok("画板中心落在缩略图中心", (() => {
  const c = docToThumb({ x: board.x + board.w / 2, y: board.y + board.h / 2 }, tv);
  return near(c.x, 118) && near(c.y, 85);
})());
ok("文档坐标与你缩略图互逆", (() => {
  const a = thumbToDoc(docToThumb({ x: 123, y: 456 }, tv), tv);
  return near(a.x, 123) && near(a.y, 456);
})());

// —— 视口矩形
const vp = { w: 1000, h: 800 };
const r1 = viewportRect({ zoom: 1, panX: 0, panY: 0 }, vp);
ok("1:1 左上角视口就是 0,0", near(r1.x, 0) && near(r1.y, 0));
ok("1:1 视口宽高等于画布", near(r1.w, 1000) && near(r1.h, 800));
const r2 = viewportRect({ zoom: 2, panX: 100, panY: 50 }, vp);
ok("2 倍时视口文档宽减半", near(r2.w, 500) && near(r2.h, 400));
ok("平移后左上角为 −pan/zoom", near(r2.x, -50) && near(r2.y, -25));

// —— 视口框
const b1 = viewportBoxOnThumb({ zoom: 1, panX: 0, panY: 0 }, vp, board, SIZE)!;
ok("视口框按缩略图缩放并被面板裁住", b1.w > 200 && b1.w <= 236 && b1.h > 150 && b1.h <= 170, `${b1.w}×${b1.h}`);
const b2 = viewportBoxOnThumb({ zoom: 1, panX: -2000, panY: 0 }, vp, board, SIZE);
ok("视口完全在画板外返回 null", b2 === null);
const b3 = viewportBoxOnThumb({ zoom: 1, panX: -500, panY: -300 }, vp, board, SIZE)!;
ok("视口框被缩略图裁到边界内", !!b3 && b3.x >= 0 && b3.y >= 0 && b3.x + b3.w <= 236.01 && b3.y + b3.h <= 170.01 && b3.w < b1.w, b3 ? `${b3.x},${b3.y},${b3.w}` : "null");

// —— 居中
const cv = centerView({ zoom: 2, panX: 0, panY: 0 }, vp, { x: 400, y: 300 });
ok("居中后目标点落在视口中心", (() => {
  const sx = 400 * cv.zoom + cv.panX;
  const sy = 300 * cv.zoom + cv.panY;
  return near(sx, 500) && near(sy, 400);
})());
ok("居中不改变缩放", near(cv.zoom, 2));

// —— 缩放锚点
const z1 = zoomTo({ zoom: 1, panX: 0, panY: 0 }, vp, 2);
ok("放大后中心文档点不变", (() => {
  const c = { x: (500 - z1.panX) / z1.zoom, y: (400 - z1.panY) / z1.zoom };
  return near(c.x, 500) && near(c.y, 400);
})());

// —— 滑杆
ok("滑杆 0 = 最小缩放", near(sliderToZoom(0), MIN_ZOOM));
ok("滑杆 1000 = 最大缩放", near(sliderToZoom(1000), MAX_ZOOM));
ok("滑杆中点接近几何中值", near(sliderToZoom(500), Math.sqrt(MIN_ZOOM * MAX_ZOOM), 0.001));
ok("缩放回滑杆再回来不丢档", (() => {
  const z = 3.5;
  return near(sliderToZoom(zoomToSlider(z)), z, 0.02);
})());
ok("超出范围的滑杆输入被夹住", near(sliderToZoom(-100), MIN_ZOOM) && near(sliderToZoom(2000), MAX_ZOOM));

// —— ± 档位
ok("1.0 放大到 1.5", near(stepZoom(1, 1), 1.5));
ok("4 倍时放大到 8", near(stepZoom(4, 1), 8));
ok("16 倍时放大到 64", near(stepZoom(16, 1), 64));
ok("缩小与放大互逆（容忍夹取）", near(stepZoom(stepZoom(1, 1), -1), 1));
ok("最大不再放大", near(stepZoom(MAX_ZOOM, 1), MAX_ZOOM));
ok("最小不再缩小", near(stepZoom(MIN_ZOOM, -1), MIN_ZOOM));

// —— 常用档位
ok("0.97 就近到 100%", near(nearestPreset(0.97), 1));
ok("0.24 就近到 25%", near(nearestPreset(0.24), 0.25));
ok("0.06 就近到 6.25%", near(nearestPreset(0.06), 0.0625));
ok("超大值就近到 64", near(nearestPreset(120), 64));

console.log(`\nTOTAL=${pass} FAILED=0`);
