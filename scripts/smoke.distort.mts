/** 第一百零四批冒烟：效果 > 扭曲和变换（收缩和膨胀 / 粗糙化 / 锯齿 / 扭转 / 自由扭曲）。 */
import assert from "node:assert/strict";
import { createDoc, rectPath } from "../src/core/docOps";
import { nodeBox } from "../src/core/geom";
import { defaultDistort, describeDistort, distortNodeGeometry, distortPoint, isIdentityDistort, normalizeDistort, type DistortOptions } from "../src/core/distort";
import { defaultDistortEffect, describeEffect, distortEffectOf, normalizeEffects, warpedGeometry, type NodeEffect } from "../src/core/effects";
import type { PathNode, VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  assert.ok(cond, name);
  pass++;
};
const near = (a: number, b: number, tol = 0.01) => Math.abs(a - b) <= tol;

function rect(): PathNode {
  return rectPath("a", "矩形 A", 0, 0, 100, 60);
}

function docWith(node: PathNode): VexaDoc {
  const d = createDoc("t", 800, 600);
  d.nodes[node.id] = node;
  d.root.push(node.id);
  return d;
}

const opt = (patch: Partial<DistortOptions>): DistortOptions => normalizeDistort({ ...defaultDistort(), ...patch });

// —— 参数归一
ok("收缩量夹 ±200", normalizeDistort(opt({ amount: 999 })).amount === 200);
ok("扭转角夹 ±360", normalizeDistort(opt({ angle: -999 })).angle === -360);
ok("大小夹 0–100", normalizeDistort(opt({ size: 300 })).size === 100);
ok("细节 NaN 回落 40", normalizeDistort(opt({ detail: Number.NaN })).detail === 40);
ok("隆起取整并夹 1–100", normalizeDistort(opt({ ridges: 999 })).ridges === 100 && normalizeDistort(opt({ ridges: 0 })).ridges === 1);
ok("四角不足补零", normalizeDistort(opt({ corners: [{ x: 5, y: 5 }] as never })).corners.length === 4);
ok("未知样式回落收缩和膨胀", normalizeDistort(opt({ style: "zzz" as never })).style === "pucker");
ok("五种样式默认值各自正确", defaultDistort("twirl").style === "twirl" && defaultDistort("free").style === "free");

// —— 恒等判定
ok("收缩 0 是恒等", isIdentityDistort(opt({ style: "pucker", amount: 0 })));
ok("扭转 0 是恒等", isIdentityDistort(opt({ style: "twirl", angle: 0 })));
ok("粗糙大小 0 是恒等", isIdentityDistort(opt({ style: "roughen", size: 0 })));
ok("自由扭曲全零是恒等", isIdentityDistort(opt({ style: "free", corners: [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }] })));

// —— 收缩和膨胀：内部点向外 / 向内，盒边不动
{
  const box = { x: 0, y: 0, w: 100, h: 60 };
  const inner = { x: 60, y: 30 };
  const out = distortPoint(inner, box, opt({ style: "pucker", amount: 80 }));
  const inn = distortPoint(inner, box, opt({ style: "pucker", amount: -80 }));
  ok("膨胀把内部点向外推", out.x > inner.x && near(out.y, 30), `${out.x.toFixed(2)}`);
  ok("收缩把内部点向内拉", inn.x < inner.x, `${inn.x.toFixed(2)}`);
  const corner = distortPoint({ x: 0, y: 0 }, box, opt({ style: "pucker", amount: 80 }));
  ok("盒角点不动", near(corner.x, 0, 0.001) && near(corner.y, 0, 0.001));
  ok("中心点不动", near(distortPoint({ x: 50, y: 30 }, box, opt({ style: "pucker", amount: 80 })).x, 50));
}

// —— 扭转：中心不动，右侧点转 90° 向下
{
  const box = { x: 0, y: 0, w: 100, h: 60 };
  const c = distortPoint({ x: 50, y: 30 }, box, opt({ style: "twirl", angle: 90 }));
  ok("扭转中心不动", near(c.x, 50) && near(c.y, 30));
  const p = distortPoint({ x: 70, y: 30 }, box, opt({ style: "twirl", angle: 90 }));
  ok("扭转 90° 右侧点向下", p.y > 40, `${p.x.toFixed(2)},${p.y.toFixed(2)}`);
  const none = distortPoint({ x: 90, y: 30 }, box, opt({ style: "twirl", angle: 0 }));
  ok("扭转 0 不动", near(none.x, 90) && near(none.y, 30));
}

// —— 自由扭曲：四角偏移按百分比
{
  const box = { x: 0, y: 0, w: 100, h: 60 };
  const tl = distortPoint({ x: 0, y: 0 }, box, opt({ style: "free", corners: [{ x: 10, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }] }));
  ok("自由扭曲左上角按 10% 宽位移", near(tl.x, 10) && near(tl.y, 0), `${tl.x},${tl.y}`);
  const br = distortPoint({ x: 100, y: 60 }, box, opt({ style: "free", corners: [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: -10 }, { x: 0, y: 0 }] }));
  ok("自由扭曲右下角按 10% 高上移", near(br.x, 100) && near(br.y, 54), `${br.x},${br.y}`);
  const center = distortPoint({ x: 50, y: 30 }, box, opt({ style: "free", corners: [{ x: 10, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }] }));
  ok("自由扭曲中心取四角平均", near(center.x, 52.5), `${center.x}`);
}

// —— 几何折叠
{
  const node = rect();
  const before = node.subpaths[0].anchors.map((a) => ({ x: a.x, y: a.y }));
  const out = distortNodeGeometry(node, opt({ style: "roughen", size: 6, detail: 60 }));
  ok("粗糙化不改原节点", node.subpaths[0].anchors.length === 4 && near(node.subpaths[0].anchors[0].x, before[0].x));
  ok("粗糙化增加锚点", out.subpaths[0].anchors.length > 8, `${out.subpaths[0].anchors.length}`);
  const again = distortNodeGeometry(node, opt({ style: "roughen", size: 6, detail: 60 }));
  ok(
    "粗糙化确定性（同参数同形状）",
    again.subpaths[0].anchors.every((a, i) => near(a.x, out.subpaths[0].anchors[i].x)),
  );
  const box = nodeBox(out);
  ok("粗糙化振幅不超过大小", box.w <= 100 + 12.01 + 0.01 && box.h <= 60 + 12.01 + 0.01, `${box.w.toFixed(1)}x${box.h.toFixed(1)}`);
  ok("粗糙化大小 0 返回原对象", distortNodeGeometry(node, opt({ style: "roughen", size: 0 })) === node);
}

{
  const node = rect();
  const z = distortNodeGeometry(node, opt({ style: "zigzag", size: 8, ridges: 5 }));
  ok("锯齿每段 2×隆起个采样点", z.subpaths[0].anchors.length === 4 * 10, `${z.subpaths[0].anchors.length}`);
  const z2 = distortNodeGeometry(node, opt({ style: "zigzag", size: 8, ridges: 5, smooth: false }));
  ok("锯齿平滑与尖锐形状不同", z.subpaths[0].anchors.some((a, i) => !near(a.x, z2.subpaths[0].anchors[i].x)));
  const box = nodeBox(z);
  ok("锯齿不越包围盒太多", box.w <= 100 + 16.01 + 0.01, `${box.w.toFixed(1)}`);
}

{
  const node = rect();
  const p = distortNodeGeometry(node, opt({ style: "pucker", amount: -100 }));
  ok("收缩折叠前先加密锚点", p.subpaths[0].anchors.length > 4, `${p.subpaths[0].anchors.length}`);
  const box = nodeBox(p);
  ok("收缩后仍在原盒内", box.w <= 100.01 && box.h <= 60.01, `${box.w.toFixed(1)}x${box.h.toFixed(1)}`);
}

// —— 效果栈
{
  const node = rect();
  node.effects = [{ kind: "distort", ...opt({ style: "twirl", angle: 60 }) }];
  const g = warpedGeometry(node);
  ok("warpedGeometry 折出扭曲几何", g !== node && g.kind === "path");
  const box = nodeBox(g);
  ok("扭转后包围盒变化", Math.abs(box.w - 100) > 0.5 || Math.abs(box.h - 60) > 0.5, `${box.w.toFixed(1)}x${box.h.toFixed(1)}`);

  const both = rect();
  both.effects = [
    { kind: "warp", style: "arc", bend: 50, distH: 0, distV: 0 },
    { kind: "distort", ...opt({ style: "roughen", size: 5 }) },
  ];
  const gb = warpedGeometry(both);
  const onlyWarp = rect();
  onlyWarp.effects = [{ kind: "warp", style: "arc", bend: 50, distH: 0, distV: 0 }];
  const gw = warpedGeometry(onlyWarp);
  ok("变形 + 扭曲串起来（点更多）", gb.subpaths[0].anchors.length > gw.subpaths[0].anchors.length);
}

// —— 说明文字与默认值
{
  const fx = defaultDistortEffect("twirl");
  ok("默认扭曲效果 kind=distort", fx.kind === "distort" && fx.style === "twirl");
  ok("describeEffect 走 describeDistort", describeEffect(fx) === describeDistort(fx));
  ok("收缩说明带百分号", describeDistort(opt({ style: "pucker", amount: 60 })).includes("60%"));
  ok("扭转说明带角度", describeDistort(opt({ style: "twirl", angle: -90 })).includes("-90°"));
  ok("粗糙说明带细节", describeDistort(opt({ style: "roughen", size: 5, detail: 30 })).includes("细节 30"));
  ok("锯齿说明带隆起", describeDistort(opt({ style: "zigzag", size: 5, ridges: 7 })).includes("隆起 7"));
  ok("自由扭曲说明带角数", describeDistort(opt({ style: "free", corners: [{ x: 3, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }] })).includes("1 个角"));
}

// —— .vex 清洗
{
  const d = docWith(rect());
  const node = d.nodes.a as PathNode;
  node.effects = [
    { kind: "nope" } as unknown as NodeEffect,
    { kind: "distort", ...opt({ style: "pucker", amount: 999 }) },
  ];
  normalizeEffects(d);
  const list = node.effects ?? [];
  ok("清洗掉未知效果", list.length === 1 && list[0].kind === "distort");
  ok("清洗时夹参数", list[0].kind === "distort" && list[0].amount === 200);
  ok("distortEffectOf 取到扭曲", distortEffectOf(node)?.kind === "distort");

  node.effects = [
    { kind: "blur", radius: 4 },
    { kind: "blur", radius: 9 },
    { kind: "distort", ...opt({ style: "zigzag" }) },
  ];
  normalizeEffects(d);
  ok("同类只留最后一条", (node.effects ?? []).filter((fx) => fx.kind === "blur").length === 1);
  ok("效果上限 2 条", (node.effects ?? []).length === 2);
}

console.log(`\nTOTAL ${pass} PASS`);
