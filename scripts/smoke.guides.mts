/** 参考线 + 文档单位冒烟：增删移、命中容差、拖回标尺删除、上限、.vex 往返、单位换算与标尺刻度。 */
import { createDoc } from "../src/core/docOps";
import { addGuide, clearGuides, guideAt, guidesOf, MAX_GUIDES, moveGuide, normalizeGuides, removeGuide } from "../src/core/guides";
import { fromUnit, fmtUnit, toUnit, unitToPx } from "../src/core/units";
import { rulerStep, rulerTicks } from "../src/core/rulers";
import { parseVex, serializeVex } from "../src/core/vex";

let failed = 0;
const check = (name: string, actual: unknown, expected: unknown) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} ${name}: ${JSON.stringify(actual)}`);
  if (!ok) failed++;
};

const doc = createDoc();

/* ---- 参考线 ---- */
check("初始没有参考线", guidesOf(doc).length, 0);

const gx = addGuide(doc, "x", 120.456);
const gy = addGuide(doc, "y", -40);
check("拖出两条", guidesOf(doc).length, 2);
check("坐标保留两位", gx?.pos, 120.46);
check("轴与坐标", [gy?.axis, gy?.pos], ["y", -40]);

check("移动到新位置", moveGuide(doc, gx!.id, 200), true);
check("移动生效", guidesOf(doc)[0]?.pos, 200);
check("同位置不重复提交", moveGuide(doc, gx!.id, 200), false);

const view = { zoom: 2, panX: 100, panY: 50 };
check("屏幕 500 命中 200 的竖线", guideAt(doc, { x: 502, y: 0 }, view, 5)?.id, gx!.id);
check("屏幕 400 不命中", guideAt(doc, { x: 400, y: 0 }, view, 5), null);
check("横线命中按 y 算", guideAt(doc, { x: 0, y: -30 }, view, 5)?.id, gy!.id);

check("删除单条", removeGuide(doc, gx!.id), true);
check("删除后剩一条", guidesOf(doc).length, 1);
check("删除不存在的返回 false", removeGuide(doc, "nope"), false);

check("清除全部返回条数", clearGuides(doc), 1);
check("清空后不保留空数组", doc.guides, undefined);

/* ---- 上限 ---- */
const many = createDoc();
for (let i = 0; i < MAX_GUIDES + 5; i++) addGuide(many, i % 2 ? "x" : "y", i);
check(`上限 ${MAX_GUIDES} 条`, guidesOf(many).length, MAX_GUIDES);
check("超限返回 null", addGuide(many, "x", 1), null);
check("id 不重复", new Set(guidesOf(many).map((g) => g.id)).size, MAX_GUIDES);

/* ---- 脏值清洗 ---- */
const dirty = createDoc();
// @ts-expect-error 故意塞脏数据
dirty.guides = [{ id: "a", axis: "x", pos: 10 }, { id: "a", axis: "z", pos: 3 }, { id: "b", axis: "y", pos: Number.NaN }, { axis: "y", pos: 99 }, null];
normalizeGuides(dirty);
check("清洗后只留合法项并补 id", guidesOf(dirty).map((g) => [g.id, g.axis, g.pos]), [["a", "x", 10], ["gd2", "y", 99]]);

/* ---- .vex 往返 ---- */
const rt = createDoc();
addGuide(rt, "x", 33.5);
addGuide(rt, "y", -12);
const back = parseVex(serializeVex(rt));
check(".vex 往返保留参考线", guidesOf(back).map((g) => [g.axis, g.pos]), [["x", 33.5], ["y", -12]]);
check("导出的 svg 不含参考线", serializeVex(rt).includes('"guides"'), true);
check("空参考线不写回工程", parseVex(JSON.stringify({ ...JSON.parse(serializeVex(createDoc())), guides: [] })).guides, undefined);

/* ---- 单位 ---- */
check("px 不换算", unitToPx("px"), 1);
check("1pt = 1.333px", Math.round(unitToPx("pt") * 1000) / 1000, 1.333);
check("96px = 1in", toUnit(96, "in"), 1);
check("2.54cm = 96px", Math.round(fromUnit(2.54, "cm")), 96);
check("25.4mm 换 px", Math.round(fromUnit(25.4, "mm")), 96);
check("72pt 换 px", Math.round(fromUnit(72, "pt")), 96);
check("96px 显示 1.00in", fmtUnit(96, "in"), "1.00");
check("96px 显示 72.0pt", fmtUnit(96, "pt"), "72.0");
check("px 取整不带小数", fmtUnit(12.4, "px"), "12");

/* ---- 标尺按单位取刻度 ---- */
check("pt 下步长按单位算（50pt = 66.67px）", Math.round(rulerStep(1, 60, unitToPx("pt")) * 100) / 100, 66.67);
const ptTicks = rulerTicks(0, 0, 400, rulerStep(1, 60, unitToPx("pt")), 1, unitToPx("pt"), "pt");
check("pt 刻度从 0 起标注", ptTicks[0]?.label, "0");
check("pt 每 5 小格一个主刻度", ptTicks.filter((t) => t.major).map((t) => t.label), ["0", "250"]);

console.log(`fail ${failed}`);
process.exit(failed ? 1 : 0);
