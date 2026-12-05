/** 第一百零三批冒烟：对象 > 变换 的移动 / 旋转 / 镜像（参考点、极坐标、副本链）。 */
import assert from "node:assert/strict";
import { createDoc, rectPath } from "../src/core/docOps";
import { nodeBox } from "../src/core/geom";
import {
  MOVE_DEFAULTS,
  REFLECT_DEFAULTS,
  ROTATE_DEFAULTS,
  describeMove,
  describeReflect,
  describeRotate,
  moveSelection,
  moveVector,
  normalizeMove,
  normalizeReflect,
  normalizeRotate,
  reflectSelection,
  rotateSelection,
} from "../src/core/transformOps";
import type { VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  assert.ok(cond, name);
  pass++;
};
const near = (a: number, b: number, tol = 0.01) => Math.abs(a - b) <= tol;
const boxOf = (d: VexaDoc, id: string) => nodeBox(d.nodes[id]);

function doc(): VexaDoc {
  const d = createDoc("t", 800, 600);
  const a = rectPath("a", "矩形 A", 0, 0, 100, 60);
  d.nodes[a.id] = a;
  d.root.push(a.id);
  return d;
}

// —— 参数归一
ok("移动默认不位移", normalizeMove(MOVE_DEFAULTS).dx === 0);
ok("移动 NaN 回落 0", normalizeMove({ dx: Number.NaN }).dx === 0);
ok("移动副本夹 50", normalizeMove({ copies: 99 }).copies === 50);
ok("模式回落 offset", normalizeMove({ mode: "zzz" as never }).mode === "offset");
ok("旋转 NaN 回落 0", normalizeRotate({ angle: Number.NaN }).angle === 0);
ok("旋转夹 ±3600", normalizeRotate({ angle: 99999 }).angle === 3600);
ok("镜像轴回落 v", normalizeReflect({ axis: "x" as never }).axis === "v");
ok("镜像轴角度夹 180", normalizeReflect({ angle: 300 }).angle === 180);

// —— 极坐标换算：0° 向右、90° 向下
{
  const v0 = moveVector(normalizeMove({ mode: "polar", distance: 100, angle: 0 }));
  const v90 = moveVector(normalizeMove({ mode: "polar", distance: 100, angle: 90 }));
  ok("极坐标 0° 向右", near(v0.x, 100) && near(v0.y, 0), `${v0.x},${v0.y}`);
  ok("极坐标 90° 向下", near(v90.x, 0) && near(v90.y, 100), `${v90.x},${v90.y}`);
}

// —— 位移
{
  const d = doc();
  const r = moveSelection(d, ["a"], { dx: 40, dy: -20 });
  const b = boxOf(d, "a");
  ok("移动对象数", r.affected === 1 && r.copies === 0);
  ok("位移量", near(b.x, 40) && near(b.y, -20), `${b.x},${b.y}`);
}

// —— 副本阵列：3 份按 50 步长排开
{
  const d = doc();
  const r = moveSelection(d, ["a"], { dx: 50, dy: 0, copies: 3 });
  ok("阵列副本数", r.copies === 3 && r.lastIds.length === 4);
  const xs = r.lastIds.map((id) => Math.round(boxOf(d, id).x));
  ok("阵列等距 50/100/150/200", xs.join(",") === "50,100,150,200", xs.join(","));
}

// —— 极坐标移动
{
  const d = doc();
  moveSelection(d, ["a"], { mode: "polar", distance: 80, angle: 180 });
  const b = boxOf(d, "a");
  ok("极坐标 180° 向左", near(b.x, -80) && near(b.y, 0), `${b.x},${b.y}`);
}

// —— 旋转 90°：宽高互换、中心不动
{
  const d = doc();
  const before = boxOf(d, "a");
  rotateSelection(d, ["a"], { angle: 90, ref: "center" });
  const b = boxOf(d, "a");
  ok("旋转 90° 宽高互换", near(b.w, 60) && near(b.h, 100), `${b.w}×${b.h}`);
  ok("旋转中心不动", near(b.x + b.w / 2, before.x + before.w / 2) && near(b.y + b.h / 2, before.y + before.h / 2));
}

// —— 旋转绕左上：包围盒整体偏移，但角点钉住
{
  const d = doc();
  rotateSelection(d, ["a"], { angle: 90, ref: "nw" });
  const b = boxOf(d, "a");
  ok("绕左上旋转后包围盒在原点左侧", near(b.x, -60) && near(b.y, 0), `${b.x},${b.y}`);
}

// —— 旋转副本：4 个对象扇面
{
  const d = doc();
  const r = rotateSelection(d, ["a"], { angle: 30, ref: "nw", copies: 3 });
  ok("旋转副本数", r.copies === 3 && r.lastIds.length === 4);
  const angles = r.lastIds.map((id) => {
    const b = boxOf(d, id);
    return Math.atan2(b.y + b.h / 2, b.x + b.w / 2) * 180 / Math.PI;
  });
  const steps = angles.slice(1, 4).map((a, i) => Math.round(a - angles[i]));
  ok("副本角度按 30° 递增", steps.join(",") === "30,30,30", steps.join(","));
}

// —— 锁定跳过
{
  const d = doc();
  d.nodes.a.locked = true;
  const r = rotateSelection(d, ["a"], { angle: 90 });
  ok("锁定不旋转", r.affected === 0 && near(boxOf(d, "a").w, 100));
}

// —— 镜像：左右翻（竖轴）绕左上
{
  const d = doc();
  reflectSelection(d, ["a"], { axis: "v", ref: "nw" });
  const b = boxOf(d, "a");
  ok("左右翻后跑到左边", near(b.x, -100) && near(b.y, 0), `${b.x},${b.y}`);
}

// —— 镜像：上下翻（横轴）绕左上
{
  const d = doc();
  reflectSelection(d, ["a"], { axis: "h", ref: "nw" });
  const b = boxOf(d, "a");
  ok("上下翻后跑到上面", near(b.x, 0) && near(b.y, -60), `${b.x},${b.y}`);
}

// —— 镜像轴斜 45°
{
  const d = doc();
  reflectSelection(d, ["a"], { axis: "v", angle: 45, ref: "center" });
  const before = { x: 50, y: 30 };
  const b = boxOf(d, "a");
  ok("45° 轴镜像后中心仍在原位（对称盒）", near(b.x + b.w / 2, before.x) && near(b.y + b.h / 2, before.y), `${b.x},${b.y}`);
  const d2 = doc();
  reflectSelection(d2, ["a"], { axis: "v", angle: 45, ref: "nw" });
  const b2 = boxOf(d2, "a");
  ok("45° 轴绕原点：长条转到竖着", near(b2.w, 60) && near(b2.h, 100), `${b2.w}×${b2.h}`);
}

// —— 镜像两次回原位
{
  const d = doc();
  reflectSelection(d, ["a"], { axis: "h", ref: "center" });
  reflectSelection(d, ["a"], { axis: "h", ref: "center" });
  const b = boxOf(d, "a");
  ok("镜像两次回到原样", near(b.x, 0) && near(b.y, 0) && near(b.w, 100));
}

// —— 摘要
{
  ok("移动摘要", describeMove({ dx: 10, dy: -5 }).includes("移动 10, -5"));
  ok("移动副本摘要", describeMove({ dx: 10, copies: 2 }).includes("2 个副本"));
  ok("极坐标摘要", describeMove({ mode: "polar", distance: 50, angle: 90 }).includes("距离 50 / 90°"));
  ok("旋转摘要", describeRotate({ angle: 45 }).includes("旋转 45°"));
  ok("镜像摘要", describeReflect({ axis: "v" }).includes("左右翻转"));
  ok("镜像轴角度摘要", describeReflect({ axis: "h", angle: 20 }).includes("轴再转 20°"));
}

console.log(`\n变换家族 ${pass} 项通过`);
