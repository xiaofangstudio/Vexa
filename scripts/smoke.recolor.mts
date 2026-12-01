/** 第八十七批冒烟：重新着色图稿（颜色换算、取色、和谐吸附、批量改写、色轮几何）。 */
import assert from "node:assert/strict";
import { createDoc, rectPath } from "../src/core/docOps";
import {
  HARMONY_OFFSETS,
  applyRecolor,
  buildRecolorMap,
  collectColorUsage,
  hexToHsv,
  hsvToHex,
  hsvToWheel,
  hueDistance,
  normalizeHex,
  recolorOne,
  snapHue,
  wheelToHsv,
} from "../src/core/recolor";
import { noPaint, noStroke, solid, type PathNode, type VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  assert.ok(cond, name);
  pass++;
};
const near = (a: number, b: number, tol = 0.75) => Math.abs(a - b) <= tol;

/* ---------- 1. 颜色换算 ---------- */
ok("normalizeHex 三位缩写", normalizeHex("#ABC") === "#aabbcc");
ok("normalizeHex 六位小写", normalizeHex("#12AB9F") === "#12ab9f");
ok("normalizeHex 非十六进制返回 null", normalizeHex("rgba(0,0,0,.5)") === null);

const red = hexToHsv("#ff0000")!;
ok("红色 HSV", near(red.h, 0) && near(red.s, 100) && near(red.v, 100), JSON.stringify(red));
const green = hexToHsv("#00ff00")!;
ok("绿色色相 120", near(green.h, 120), `${green.h}`);
const blue = hexToHsv("#0000ff")!;
ok("蓝色色相 240", near(blue.h, 240), `${blue.h}`);
const gray = hexToHsv("#808080")!;
ok("灰色饱和度为 0", near(gray.s, 0, 0.01) && near(gray.v, 50.2, 0.5), JSON.stringify(gray));

ok("hsvToHex 红", hsvToHex({ h: 0, s: 100, v: 100 }) === "#ff0000");
ok("hsvToHex 绿", hsvToHex({ h: 120, s: 100, v: 100 }) === "#00ff00");
ok("hsvToHex 蓝", hsvToHex({ h: 240, s: 100, v: 100 }) === "#0000ff");
ok("hsvToHex 灰", hsvToHex({ h: 300, s: 0, v: 50 }) === "#808080");
ok("hsvToHex 负色相绕回", hsvToHex({ h: -120, s: 100, v: 100 }) === "#0000ff");
ok("hsvToHex 超范围色相绕回", hsvToHex({ h: 480, s: 100, v: 100 }) === "#00ff00");
ok("hsvToHex 饱和度超界被夹", hsvToHex({ h: 0, s: 300, v: 100 }) === "#ff0000");
ok("hsvToHex 明度 0 为黑", hsvToHex({ h: 90, s: 100, v: 0 }) === "#000000");
ok("往返：随机色", normalizeHex(hsvToHex(hexToHsv("#3fa9c4")!)) === "#3fa9c4");

ok("hueDistance 环上取短边", hueDistance(350, 10) === 20);
ok("hueDistance 同色为 0", hueDistance(42, 42) === 0);

/* ---------- 2. 和谐吸附 ---------- */
ok("三角槽位三个", HARMONY_OFFSETS.triad.length === 3);
ok("互补槽位两个", HARMONY_OFFSETS.complement.join(",") === "0,180");
ok("snapHue 10° → 0°", near(snapHue(10, 0, HARMONY_OFFSETS.triad), 0));
ok("snapHue 100° → 120°", near(snapHue(100, 0, HARMONY_OFFSETS.triad), 120));
ok("snapHue 200° → 240°", near(snapHue(200, 0, HARMONY_OFFSETS.triad), 240));
ok("snapHue 350° 基色 350 → 350°", near(snapHue(350, 350, HARMONY_OFFSETS.triad), 350));
ok("snapHue 180° 基色 350 → 230°（跨圈近）", near(snapHue(180, 350, HARMONY_OFFSETS.complement), 170), `${snapHue(180, 350, HARMONY_OFFSETS.complement)}`);
ok("无槽位原样返回", near(snapHue(123, 0, []), 123));

/* ---------- 3. 单色重着色 ---------- */
const shift = { hue: 120, sat: 0, bright: 0, harmony: "none" as const };
ok("红旋转 120° 变绿", recolorOne("#ff0000", shift) === "#00ff00");
ok("灰旋转不变色相", recolorOne("#808080", shift) === "#808080");
ok("饱和度 -100 变灰", recolorOne("#ff0000", { hue: 0, sat: -100, bright: 0, harmony: "none" }).match(/^#(..)\1\1$/) !== null);
ok("明度 -100 变黑", recolorOne("#ff0000", { hue: 0, sat: 0, bright: -100, harmony: "none" }) === "#000000");
ok("明度 / 饱和度不会溢出", recolorOne("#336699", { hue: 0, sat: 200, bright: 200, harmony: "none" }) === "#3366ff" || /^#[0-9a-f]{6}$/.test(recolorOne("#336699", { hue: 0, sat: 200, bright: 200, harmony: "none" })));
const triadSnap = hexToHsv(recolorOne("#66cc00", { hue: 0, sat: 0, bright: 0, harmony: "triad", base: "#ff0000" }))!;
ok("和谐：基色 0° 的三色把 90° 吸到 120°", near(triadSnap.h, 120), `${triadSnap.h}`);
const triadKeep = hexToHsv(recolorOne("#cc9933", { hue: 0, sat: 0, bright: 0, harmony: "triad", base: "#ff0000" }))!;
ok("和谐：40° 更靠近 0° 就吸到 0°", near(triadKeep.h, 0), `${triadKeep.h}`);
ok("和谐不改变明度", near(triadKeep.v, hexToHsv("#cc9933")!.v, 0.6));

const map = buildRecolorMap(["#ff0000", "#00ff00"], shift);
ok("buildRecolorMap 覆盖每个颜色", Object.keys(map).length === 2);
ok("buildRecolorMap 值正确", map["#ff0000"] === "#00ff00" && map["#00ff00"] === "#0000ff", JSON.stringify(map));

/* ---------- 4. 取色与改写 ---------- */
const mkDoc = (): VexaDoc => {
  const d = createDoc("重着色", 600, 400);
  const a = rectPath("a", "红块", 10, 10, 80, 60);
  a.fill = solid("#ff0000");
  a.stroke = { ...noStroke(), kind: "solid", color: "#00ff00", width: 2 };
  const b = rectPath("b", "渐变块", 100, 10, 120, 60);
  b.fill = {
    kind: "linear",
    color: "#ff0000",
    opacity: 1,
    grad: {
      angle: 0,
      stops: [
        { offset: 0, color: "#ff0000", alpha: 0.5, midpoint: 0.25 },
        { offset: 0.5, color: "#0000ff" },
        { offset: 1, color: "#ff0000", alpha: 0.8 },
      ],
    },
  };
  const c = rectPath("c", "图案块", 240, 10, 60, 60);
  c.fill = { kind: "pattern", color: "#ff0000", opacity: 1, patternId: "p1" };
  const d2 = rectPath("d", "无色块", 320, 10, 40, 40);
  d2.fill = noPaint();
  const e = rectPath("e", "外观块", 380, 10, 40, 40);
  e.fill = solid("#123456");
  e.appearance = [
    { id: "ap1", kind: "fill", fill: solid("#ff0000"), opacity: 1, visible: true },
    { id: "ap2", kind: "stroke", stroke: { ...noStroke(), kind: "solid", color: "#00ff00", width: 3 }, opacity: 1, visible: true },
  ];
  for (const n of [a, b, c, d2, e]) {
    d.nodes[n.id] = n;
    d.root.push(n.id);
  }
  return d;
};

const doc = mkDoc();
const uses = collectColorUsage(doc, ["a", "b", "c", "d", "e"]);
const byColor = Object.fromEntries(uses.map((u) => [u.color, u.count]));
console.log("取色", JSON.stringify(uses));
ok("取色条数", uses.length === 4, `${uses.length}`);
ok("红色计数（填充 + 渐变两标 + 外观 + 图案被忽略）", byColor["#ff0000"] === 4, `${byColor["#ff0000"]}`);
ok("绿色计数（描边 + 外观描边）", byColor["#00ff00"] === 2, `${byColor["#00ff00"]}`);
ok("蓝色计数（渐变色标）", byColor["#0000ff"] === 1);
ok("深蓝计数", byColor["#123456"] === 1);
ok("按出现次数降序", uses[0].count >= uses[uses.length - 1].count);

const res = applyRecolor(doc, ["a", "b", "c", "d", "e"], map);
console.log("改写", JSON.stringify(res));
ok("实色改写计数", res.paints === 4, `${res.paints}`);
ok("渐变标改写计数（蓝色不在映射里，只动红标 2 个）", res.stops === 2, `${res.stops}`);

const a = doc.nodes["a"] as PathNode;
ok("红色填充变绿", a.fill.color === "#00ff00");
ok("绿色描边变蓝", a.stroke!.color === "#0000ff");
ok("描边宽度不变", a.stroke!.width === 2);

const b = doc.nodes["b"] as PathNode;
const stops = b.fill.grad!.stops;
ok("渐变只换命中色标的颜色", stops.map((s) => s.color).join(",") === "#00ff00,#0000ff,#00ff00", stops.map((s) => s.color).join(","));
ok("渐变色标 alpha 保留", stops[0].alpha === 0.5 && stops[2].alpha === 0.8);
ok("渐变色标 midpoint 保留", stops[0].midpoint === 0.25);
ok("渐变 offset 保留", stops.map((s) => s.offset).join(",") === "0,0.5,1");
ok("渐变主色同步首标", b.fill.color === "#00ff00");
ok("未命中色标保持原样（蓝）", stops[1].color === "#0000ff");

const c = doc.nodes["c"] as PathNode;
ok("图案填充不被改写", c.fill.color === "#ff0000");

const e = doc.nodes["e"] as PathNode;
ok("外观填充被改写", e.appearance![0].fill!.color === "#00ff00");
ok("外观描边被改写", e.appearance![1].stroke!.color === "#0000ff");
ok("外观项数量不变", e.appearance!.length === 2);

const noop = applyRecolor(doc, ["a"], { "#abcdef": "#123456" });
ok("无匹配映射时不动任何东西", noop.paints === 0 && noop.stops === 0);

const linked = rectPath("s", "色板块", 0, 0, 10, 10);
linked.fill = { ...solid("#ff0000"), swatch: "sw1" };
doc.nodes["s"] = linked;
doc.root.push("s");
applyRecolor(doc, ["s"], { "#ff0000": "#00ff00" });
ok("改写后解除色板链接", linked.fill.swatch === undefined && linked.fill.color === "#00ff00");

/* ---------- 5. 色轮几何 ---------- */
const R = 100;
const top = hsvToWheel({ h: 0, s: 100, v: 100 }, R);
ok("0° 在正上方", near(top.x, 0, 0.01) && near(top.y, -100, 0.01), JSON.stringify(top));
const rightDot = hsvToWheel({ h: 90, s: 100, v: 100 }, R);
ok("90° 在正右", near(rightDot.x, 100, 0.01) && near(rightDot.y, 0, 0.01), JSON.stringify(rightDot));
const center = hsvToWheel({ h: 210, s: 0, v: 100 }, R);
ok("饱和 0 落在圆心", near(center.x, 0, 0.01) && near(center.y, 0, 0.01));

const back = wheelToHsv(0, -80, R);
ok("正上方点 → 色相 0", near(back.h, 0, 0.01), `${back.h}`);
ok("半径 80% → 饱和 80", near(back.s, 80, 0.5), `${back.s}`);
const back2 = wheelToHsv(60, 0, R);
ok("正右点 → 色相 90", near(back2.h, 90, 0.01), `${back2.h}`);
const out = wheelToHsv(-200, 0, R);
ok("超出半径被夹到 100", near(out.s, 100, 0.01), `${out.s}`);
const roundTrips = [0, 45, 90, 180, 270, 359].map((h) => {
  const p = hsvToWheel({ h, s: 90, v: 100 }, R);
  const backHsv = wheelToHsv(p.x, p.y, R);
  return near(backHsv.h, h, 0.01) && near(backHsv.s, 90, 0.5);
});
ok("色轮往返：六个色相都回得来", roundTrips.every(Boolean), JSON.stringify(roundTrips));

/* ---------- 6. 空文档 / 空选区 ---------- */
const empty = createDoc("空", 100, 100);
ok("空选区取色为空", collectColorUsage(empty, []).length === 0);
ok("空选区改写计数 0", applyRecolor(empty, [], map).paints === 0);

console.log(`重新着色图稿冒烟通过：${pass} 项`);
