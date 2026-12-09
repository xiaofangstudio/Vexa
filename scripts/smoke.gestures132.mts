/** 132 手感补全冒烟：Alt 从中心建形、Alt 对称缩放、方向键连按合并（纯函数）。 */
import { cornersFromDrag, ellipseFromDrag, isNudgeBurst, rectFromDrag, resizeFromCenter } from "../src/core/gestures";

let pass = 0;
let fail = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  if (cond) {
    pass += 1;
    console.log(`PASS ${name}`);
  } else {
    fail += 1;
    console.log(`FAIL ${name} ${extra}`);
  }
};
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;

// 1 普通矩形：两角
{
  const r = rectFromDrag({ x: 10, y: 20 }, { x: 60, y: 70 });
  ok("普通矩形 x", r.x === 10);
  ok("普通矩形 y", r.y === 20);
  ok("普通矩形 w", r.w === 50);
  ok("普通矩形 h", r.h === 50);
}
// 2 反向拖拽：起点变右下角
{
  const r = rectFromDrag({ x: 100, y: 100 }, { x: 40, y: 30 });
  ok("反向矩形 x", r.x === 40);
  ok("反向矩形 y", r.y === 30);
  ok("反向矩形 w", r.w === 60);
}
// 3 Alt 从中心：按下点为中心
{
  const r = rectFromDrag({ x: 100, y: 100 }, { x: 140, y: 120 }, true);
  ok("Alt 矩形 x", r.x === 60);
  ok("Alt 矩形 y", r.y === 80);
  ok("Alt 矩形 w", r.w === 80);
  ok("Alt 矩形 h", r.h === 40);
  ok("Alt 矩形中心不变", near(r.x + r.w / 2, 100) && near(r.y + r.h / 2, 100));
}
// 4 Alt + Shift：正方形且中心不变
{
  const r = rectFromDrag({ x: 0, y: 0 }, { x: 30, y: 10 }, true, true);
  ok("Alt+Shift 正方形", near(r.w, r.h));
  ok("Alt+Shift 边 60", near(r.w, 60));
  ok("Alt+Shift 中心", near(r.x + r.w / 2, 0) && near(r.y + r.h / 2, 0));
}
// 5 椭圆普通 / Alt
{
  const a = ellipseFromDrag({ x: 0, y: 0 }, { x: 40, y: 20 });
  ok("椭圆普通 cx", a.cx === 20);
  ok("椭圆普通 rx", a.rx === 20);
  ok("椭圆普通 ry", a.ry === 10);
  const b = ellipseFromDrag({ x: 100, y: 100 }, { x: 130, y: 90 }, true);
  ok("椭圆 Alt cx", b.cx === 100);
  ok("椭圆 Alt rx", b.rx === 30);
  ok("椭圆 Alt ry", b.ry === 10);
  const c = ellipseFromDrag({ x: 0, y: 0 }, { x: 20, y: 50 }, true, true);
  ok("椭圆 Alt+Shift 正圆", near(c.rx, c.ry) && near(c.rx, 50));
}
// 6 圆角/多边形/星形
{
  const a = cornersFromDrag({ x: 10, y: 10 }, { x: 50, y: 30 });
  ok("形状普通 x1", a.x1 === 10 && a.x2 === 50);
  const b = cornersFromDrag({ x: 10, y: 10 }, { x: 50, y: 30 }, true);
  ok("形状 Alt 对称 x", b.x1 === -30 && b.x2 === 50);
  ok("形状 Alt 对称 y", b.y1 === -10 && b.y2 === 30);
  const c = cornersFromDrag({ x: 0, y: 0 }, { x: 20, y: 60 }, true, true);
  ok("形状 Alt+Shift 边长一致", near(Math.abs(c.x2 - c.x1), Math.abs(c.y2 - c.y1)));
}
// 7 Alt 对称缩放
{
  const box = { x: 0, y: 0, w: 100, h: 50 };
  const e = resizeFromCenter(box, { x: 80, y: 50 }, "e");
  ok("Alt 缩放 东侧宽 60", e.w === 60);
  ok("Alt 缩放 东侧高不变", e.h === 50);
  const corner = resizeFromCenter(box, { x: 70, y: 40 }, "se");
  ok("Alt 缩放 角宽 40", corner.w === 40);
  ok("Alt 缩放 角高 30", corner.h === 30);
  const keep = resizeFromCenter(box, { x: 70, y: 40 }, "se", true);
  ok("Alt+Shift 保持比例", near(keep.w / keep.h, 2));
  const west = resizeFromCenter(box, { x: 10, y: 25 }, "w");
  ok("Alt 西侧对称", west.w === 80 && west.h === 50);
  const tiny = resizeFromCenter(box, { x: 50, y: 25 }, "e");
  ok("Alt 缩放最小 1", tiny.w === 1);
}
// 8 方向键连按合并
{
  ok("首次不合并", isNudgeBurst(0, 1000, "1,0", "1,0") === false);
  ok("700ms 内同向合并", isNudgeBurst(1000, 1600, "1,0", "1,0") === true);
  ok("700ms 边界合并", isNudgeBurst(1000, 1700, "1,0", "1,0") === true);
  ok("超时不合", isNudgeBurst(1000, 1800, "1,0", "1,0") === false);
  ok("换方向不合", isNudgeBurst(1000, 1200, "1,0", "0,1") === false);
}
console.log(`SUMMARY gestures132 pass ${pass} fail ${fail}`);
if (fail) process.exitCode = 1;
