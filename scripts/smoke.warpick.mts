/** 第九十四批冒烟：变形之后，命中与选框都按折后的几何算。 */
import assert from "node:assert/strict";
import { addNode, createDoc, rectPath } from "../src/core/docOps";
import { applyEffects, defaultWarpEffect, warpedGeometry } from "../src/core/effects";
import { nodeBox } from "../src/core/geom";
import { boxSelect, pickTop } from "../src/engine/pick";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  assert.ok(cond, name);
  pass++;
};

const doc = createDoc("命中板", 900, 700);
const n = rectPath("r1", "矩形", 100, 200, 300, 200);
addNode(doc, n);
const src = doc.nodes["r1"] as typeof n;
const plain = nodeBox(src)!;

ok("未变形时上方空点不命中", pickTop(doc, { x: 250, y: 160 }) === null);

applyEffects(doc, ["r1"], [{ ...defaultWarpEffect(), bend: 65 }]);
const warped = nodeBox(warpedGeometry(src))!;
console.log("原盒", JSON.stringify(plain), "折后盒", JSON.stringify(warped));
ok("折后包围盒更高（弧形把上边抬起）", warped.h > plain.h + 40);
ok("折后上边缘高出原盒", warped.y < plain.y - 40);
ok("折后框仍覆盖原盒", warped.x <= plain.x + 0.01 && warped.x + warped.w >= plain.x + plain.w - 0.01);

ok("折后高处能点中（旧几何点不中）", pickTop(doc, { x: 250, y: 160 }) === "r1");
ok("折后框选能选中", boxSelect(doc, { x: 120, y: 120, w: 40, h: 40 }).includes("r1"));
ok("折后原盒内当然也能点中", pickTop(doc, { x: 250, y: 300 }) === "r1");

// 清掉效果：回到原几何
delete (doc.nodes["r1"] as { effects?: unknown }).effects;
const back = nodeBox(warpedGeometry(doc.nodes["r1"] as typeof n))!;
ok("清除后盒回到原样", Math.abs(back.h - plain.h) < 0.01 && Math.abs(back.y - plain.y) < 0.01);
ok("清除后高处不再命中", pickTop(doc, { x: 250, y: 160 }) === null);

console.log(`\n${pass} 项全部通过`);
