/** 第一百一十三批冒烟：对象 > 路径 > 简化…（精度 / 角度两把尺子、计数、应用）。 */
import {
  MAX_ANGLE,
  MAX_TOLERANCE,
  applySimplify,
  countsLabel,
  defaultSimplify,
  deflectionDeg,
  describeSimplify,
  keepByAngle,
  normalizeSimplify,
  precisionToTolerance,
  simplifyCounts,
  simplifySubpath,
  toleranceToPrecision,
} from "../src/core/simplify";
import type { Anchor, PathNode } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  if (cond) pass++;
  else process.exitCode = 1;
};

const A = (x: number, y: number, h?: { in?: [number, number]; out?: [number, number] }): Anchor => ({
  x,
  y,
  hIn: h?.in ? { x: h.in[0], y: h.in[1] } : null,
  hOut: h?.out ? { x: h.out[0], y: h.out[1] } : null,
  smooth: false,
} as Anchor);

const pathNode = (subpaths: { anchors: Anchor[]; closed: boolean }[]): PathNode =>
  ({
    kind: "path",
    id: "p",
    name: "路径",
    x: 0,
    y: 0,
    opacity: 1,
    visible: true,
    locked: false,
    subpaths,
  }) as unknown as PathNode;

// 默认与收敛
const d = defaultSimplify();
ok("默认精度 1.5px", d.tolerance === 1.5);
ok("默认不按角度", d.angle === 0);
ok("容差上限 20", normalizeSimplify({ tolerance: 99 }).tolerance === MAX_TOLERANCE);
ok("容差下限 0", normalizeSimplify({ tolerance: -3 }).tolerance === 0);
ok("角度上限 180", normalizeSimplify({ angle: 400 }).angle === MAX_ANGLE);
ok("角度取整", normalizeSimplify({ angle: 30.7 }).angle === 31);
ok("非法值回退默认", normalizeSimplify({ tolerance: NaN }).tolerance === 1.5);

// 精度百分比映射
ok("0% → 0.2px", precisionToTolerance(0) === 0.2);
ok("100% → 20px", precisionToTolerance(100) === 20);
ok("50% → 10.1px", precisionToTolerance(50) === 10.1, String(precisionToTolerance(50)));
ok("越界夹取", precisionToTolerance(-10) === 0.2 && precisionToTolerance(200) === 20);
ok("百分比往返（50）", toleranceToPrecision(precisionToTolerance(50)) === 50);
ok("百分比往返（0）", toleranceToPrecision(0.2) === 0);

// 偏转角
ok("直线偏转 0°", deflectionDeg({ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 10, y: 0 }) === 0);
ok("直角偏转 90°", Math.round(deflectionDeg({ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 5, y: 5 })) === 90);
ok("掉头偏转 180°", Math.round(deflectionDeg({ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 0, y: 0 })) === 180);
ok("退化段当 180°", deflectionDeg({ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 5, y: 0 }) === 180);

// 角度筛
const line = [A(0, 0), A(10, 0), A(20, 0)];
const k0 = keepByAngle(line, false, 0);
ok("0° 不看角度，全保留", k0.every(Boolean));
const k30 = keepByAngle(line, false, 30);
ok("30° 去掉中间直点", k30[0] && !k30[1] && k30[2]);
const kend = keepByAngle(line, false, 180);
ok("端点永远保留", kend[0] && kend[2]);
const withHandle = [A(0, 0), A(10, 0, { out: [12, 0] }), A(20, 0)];
ok("带手柄的点不按角度删", keepByAngle(withHandle, false, 60)[1]);

// 容差筛
const collinear = [A(0, 0), A(5, 0.1), A(10, 0)];
ok("0.1px 偏差在 1px 容差内被丢", simplifySubpath(collinear, false, { tolerance: 1, angle: 0 }).length === 2);
ok("收紧到 0.01px 就保留", simplifySubpath(collinear, false, { tolerance: 0.01, angle: 0 }).length === 3);
const zigzag = [A(0, 0), A(5, 5), A(10, 0), A(15, 5), A(20, 0)];
ok("锯齿在 1px 容差下保留 5 点", simplifySubpath(zigzag, false, { tolerance: 1, angle: 0 }).length === 5);
ok("锯齿在 8px 容差下压到 2 点", simplifySubpath(zigzag, false, { tolerance: 8, angle: 0 }).length === 2);
const tri = [A(0, 0), A(10, 0), A(5, 8)];
ok("闭合三角形最少留 3 点", simplifySubpath(tri, true, { tolerance: 19, angle: 170 }).length === 3);
ok("开放路径最少留 2 点", simplifySubpath(line, false, { tolerance: 19, angle: 179 }).length === 2);
// 矩形：每条边 8 个点（共 32），角度阈值不能把角点也削掉
const corners: [number, number][] = [[0, 0], [100, 0], [100, 100], [0, 100]];
const rect: Anchor[] = [];
for (let e = 0; e < 4; e++) {
  const a = corners[e];
  const b = corners[(e + 1) % 4];
  for (let k = 0; k < 8; k++) {
    const u = k / 8;
    rect.push(A(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u));
  }
}
ok("矩形插满直点后 32 个", rect.length === 32);
ok("角度 120° 不会削掉角点", simplifySubpath(rect, true, { tolerance: 20, angle: 120 }).length === 4);
ok("角度 0° 只按容差", simplifySubpath(rect, true, { tolerance: 20, angle: 0 }).length === 4);
const src = [A(0, 0), A(5, 0.1), A(10, 0)];
const copy = JSON.stringify(src);
simplifySubpath(src, false, { tolerance: 2, angle: 0 });
ok("不改传入数组", JSON.stringify(src) === copy);

// 计数与应用
const node = pathNode([
  { anchors: [A(0, 0), A(5, 0.05), A(10, 0), A(15, 0.05), A(20, 0)], closed: false },
  { anchors: [A(0, 10), A(10, 10), A(10, 20)], closed: true },
]);
const c = simplifyCounts(node, { tolerance: 1, angle: 0 });
ok("计数 before = 8", c.before === 8, String(c.before));
ok("计数 after = 5", c.after === 5, String(c.after));
ok("逐子路径计数", c.subs.length === 2 && c.subs[0].after === 2 && c.subs[1].after === 3);
ok("applySimplify 返回删掉数", applySimplify(node, { tolerance: 1, angle: 0 }) === 3);
ok("写回后锚点变少", node.subpaths[0].anchors.length === 2);
ok("再简化不再变化", applySimplify(node, { tolerance: 1, angle: 0 }) === 0);

// 文案
ok("默认文案是精度百分比", describeSimplify(defaultSimplify()).startsWith("精度 "));
ok("带角度时写角度", describeSimplify({ tolerance: 10.1, angle: 30 }) === "精度 50% · 角度 30°");
ok("计数文案", countsLabel({ before: 48, after: 19 }) === "锚点 48 → 19");

console.log(`\n${pass} 项通过`);
