/** 第一百零七批冒烟：效果 > 扭曲和变换 > 变换（缩放 / 移动 / 旋转 + 副本）。 */
import assert from "node:assert/strict";
import { createDoc, rectPath } from "../src/core/docOps";
import { nodeBox } from "../src/core/geom";
import {
  DEFAULT_TRANSFORM_EFFECT,
  describeTransformEffect,
  isIdentityTransformEffect,
  normalizeTransformEffect,
  stepMatrix,
  transformEffectGeometry,
  type TransformEffectOptions,
} from "../src/core/transformEffect";
import { defaultTransformEffect, normalizeEffects, warpedGeometry } from "../src/core/effects";
import type { PathNode, VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  assert.ok(cond, name);
  pass++;
};
const near = (a: number, b: number, tol = 0.05) => Math.abs(a - b) <= tol;

const box = { x: 0, y: 0, w: 100, h: 60 };
const base = (patch: Partial<TransformEffectOptions> = {}): TransformEffectOptions =>
  normalizeTransformEffect({ ...DEFAULT_TRANSFORM_EFFECT, copies: 2, dx: 40, dy: 0, scale: 100, rotate: 0, ...patch });

function docWith(node: PathNode): VexaDoc {
  const d = createDoc("t", 800, 600);
  d.nodes[node.id] = node;
  d.root.push(node.id);
  return d;
}

// —— 参数归一
ok("默认 2 个副本", DEFAULT_TRANSFORM_EFFECT.copies === 2);
ok("副本夹 0–50 并取整", normalizeTransformEffect({ copies: 99 }).copies === 50 && normalizeTransformEffect({ copies: 3.7 }).copies === 4);
ok("副本负数归 0", normalizeTransformEffect({ copies: -4 }).copies === 0);
ok("缩放夹 ±1000", normalizeTransformEffect({ scale: 5000 }).scale === 1000);
ok("角度夹 ±1080", normalizeTransformEffect({ rotate: -9999 }).rotate === -1080);
ok("NaN 回落默认", normalizeTransformEffect({ scale: Number.NaN }).scale === 100 && normalizeTransformEffect({ dx: Number.NaN }).dx === 40);
ok("零副本是恒等", isIdentityTransformEffect(base({ copies: 0 })));
ok("位移旋转全零也是恒等", isIdentityTransformEffect(base({ copies: 3, dx: 0, dy: 0 })));
ok("只有副本不算恒等", !isIdentityTransformEffect(base()));

// —— 矩阵
const mTranslate = stepMatrix(box, base({ dx: 40, dy: 10 }));
const ptT = { x: mTranslate[0] * 0 + mTranslate[2] * 0 + mTranslate[4], y: mTranslate[1] * 0 + mTranslate[3] * 0 + mTranslate[5] };
ok("纯位移：原点平移到 (40,10)", near(ptT.x, 40) && near(ptT.y, 10));
const mRot = stepMatrix(box, base({ dx: 0, dy: 0, rotate: 90 }));
const right = { x: 50 + 50, y: 30 };
const ptR = { x: mRot[0] * right.x + mRot[2] * right.y + mRot[4], y: mRot[1] * right.x + mRot[3] * right.y + mRot[5] };
ok("绕中心 90°：右边中点转到 (50,80)", near(ptR.x, 50) && near(ptR.y, 80));
const mScale = stepMatrix(box, base({ dx: 0, dy: 0, scale: 50 }));
const corner = { x: 0, y: 0 };
const ptS = { x: mScale[0] * corner.x + mScale[2] * corner.y + mScale[4], y: mScale[1] * corner.x + mScale[3] * corner.y + mScale[5] };
ok("绕中心 50%：左上角收到 (25,15)", near(ptS.x, 25) && near(ptS.y, 15));

// —— 几何副本
const rect = rectPath("r", "矩形", 0, 0, 100, 60);
const two = transformEffectGeometry(rect, box, base());
ok("2 个副本 => 3 组子路径", two.subpaths.length === 3);
ok("第 2 份右移 40", near(two.subpaths[1].anchors[0].x, 40));
ok("第 3 份右移 80", near(two.subpaths[2].anchors[0].x, 80));
ok("原对象锚点不被改写", rect.subpaths.length === 1);
ok("填充描边沿用", two.id === "r" && !!two.fill);

const shrunk = transformEffectGeometry(rect, box, base({ dx: 0, dy: 0, scale: 50 }));
ok("50% 两份：第三份 25 宽", near(nodeBox({ ...shrunk, subpaths: [shrunk.subpaths[2]] })!.w, 25));
ok("缩放副本仍居中", (() => {
  const b = nodeBox({ ...shrunk, subpaths: [shrunk.subpaths[1]] })!;
  return near(b.x + b.w / 2, 50) && near(b.y + b.h / 2, 30);
})());

const fan = transformEffectGeometry(rect, box, base({ dx: 0, dy: 0, rotate: 30 }));
ok("旋转副本包围盒变大", nodeBox(fan)!.w > 100 && nodeBox(fan)!.h > 60);

const none = transformEffectGeometry(rect, box, base({ copies: 0 }));
ok("零副本返回原对象", none === rect);

// —— 挂到效果栈
const r2 = rectPath("r2", "矩形", 0, 0, 100, 60);
r2.effects = [defaultTransformEffect()];
const d1 = docWith(r2);
const warped = warpedGeometry(d1.nodes["r2"] as PathNode);
ok("效果渲染出 3 组子路径", warped.subpaths.length === 3);
ok("包围盒扩到 180 宽", near(nodeBox(warped)!.w, 180));

const r3 = rectPath("r3", "矩形", 0, 0, 100, 60);
r3.effects = [defaultTransformEffect(), { kind: "shape", shape: { kind: "ellipse", absolute: false, width: 0, height: 0, radius: 0 } }];
const d2 = docWith(r3);
ok("先转椭圆再变换：副本也是椭圆", warpedGeometry(d2.nodes["r3"] as PathNode).subpaths.length === 3);

// —— 清洗与文案
const d3 = docWith(rectPath("r4", "矩形", 0, 0, 100, 60));
d3.nodes["r4"].effects = [{ kind: "transform", opts: { scale: 9000, dx: Number.NaN, dy: 0, rotate: 30, copies: 99 } }];
normalizeEffects(d3);
const fx = d3.nodes["r4"].effects![0];
ok("清洗保留 transform 并夹参数", fx.kind === "transform" && fx.opts.scale === 1000 && fx.opts.copies === 50 && fx.opts.dx === 40);

ok("文案含缩放与副本", describeTransformEffect(base({ scale: 50 })).includes("缩放 50%") && describeTransformEffect(base()).includes("2 个副本"));
ok("无变换文案", describeTransformEffect(base({ dx: 0, dy: 0, copies: 3 })).includes("无变换"));

console.log(`\n变换（副本）：${pass} 项全部通过`);
