/** 第一百二十批冒烟：对象 > 查找扩展（字体 / 字号 / 效果 / 描边宽 / 不透明度 / 可见性 / 排序 / 清单）。 */
import {
  collectFindItems,
  defaultFind,
  effectsLabel,
  findFonts,
  findListText,
  findMatches,
  findSummary,
  normalizeFind,
  type FindFilter,
} from "../src/core/findObjects";
import type { VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  if (cond) pass++;
  else process.exitCode = 1;
};

const solid = (color: string) => ({ kind: "solid", color, opacity: 1 });
const stroke = (width: number, color = "#111111") => ({ kind: "solid", color, opacity: 1, width, dash: [] });

const doc = {
  nodes: {
    bg: { id: "bg", kind: "path", name: "底色", subpaths: [], fill: solid("#EEEEEE"), stroke: stroke(0), opacity: 1, visible: true, locked: false },
    t1: { id: "t1", kind: "text", name: "标题", x: 0, y: 0, text: "标题", size: 42, font: "思源黑体", opacity: 1, visible: true, locked: false },
    t2: { id: "t2", kind: "text", name: "说明", x: 0, y: 60, text: "说明", size: 12, font: "PingFang SC", opacity: 0.5, visible: true, locked: false },
    t3: { id: "t3", kind: "text", name: "隐藏字", x: 0, y: 90, text: "隐藏", size: 20, font: "思源黑体", opacity: 1, visible: false, locked: false },
    cube: {
      id: "cube", kind: "path", name: "方块", subpaths: [], fill: solid("#2D6CFF"), stroke: stroke(6),
      opacity: 1, visible: true, locked: false,
      effects: [{ kind: "dropShadow", dx: 2, dy: 2, blur: 4, color: "#000000", opacity: 0.4 }, { kind: "feather", radius: 8 }],
    },
    faint: { id: "faint", kind: "path", name: "淡块", subpaths: [], fill: solid("#2D6CFF"), stroke: stroke(1), opacity: 0.3, visible: true, locked: false },
    g: { id: "g", kind: "group", name: "组", children: ["cube", "faint"], opacity: 1, visible: true, locked: false },
  },
  root: ["bg", "t1", "t2", "t3", "g"],
  artboards: [],
  swatches: [],
  guides: [],
} as unknown as VexaDoc;

const items = collectFindItems(doc);
ok("收集 7 条（含组的两个子对象）", items.length === 7, `${items.length}`);
const byName = (n: string) => items.find((it) => it.name === n)!;
ok("文字条目带字体与字号", byName("标题").font === "思源黑体" && byName("标题").size === 42);
ok("路径条目不冒充字体", byName("底色").font === null && byName("底色").size === null);
ok("描边宽度进条目", byName("方块").strokeW === 6 && byName("淡块").strokeW === 1);
ok("不透明度转百分比", byName("淡块").opacityPct === 30 && byName("标题").opacityPct === 100);
ok("效果种类进条目", byName("方块").effects.join(",") === "dropShadow,feather", byName("方块").effects.join(","));
ok("组本身没有填充/描边宽", byName("组").strokeW === 0 && byName("组").fill === null);

const run = (p: Partial<FindFilter>) => findMatches(items, { ...defaultFind(), ...p }).map((it) => it.name);

ok("字体筛选只命中该字体", run({ font: "思源黑体", skipHidden: false }).join(",") === "标题,隐藏字", run({ font: "思源黑体", skipHidden: false }).join(","));
ok("字体大小写不敏感", run({ font: "pingfang" }).join(",") === "说明");
ok("设了字号就不是文字的全排除", run({ minSize: 10 }).every((n) => ["标题", "说明", "隐藏字"].includes(n)));
ok("字号下限", run({ minSize: 20 }).join(",") === "标题", run({ minSize: 20 }).join(","));
ok("字号区间", run({ minSize: 10, maxSize: 20, skipHidden: false }).join(",") === "说明,隐藏字", run({ minSize: 10, maxSize: 20, skipHidden: false }).join(","));
ok("上下限填反自动交换", normalizeFind({ minSize: 40, maxSize: 10 }).minSize === 10);
ok("效果=羽化只命中挂了羽化的", run({ effect: "feather" }).join(",") === "方块", run({ effect: "feather" }).join(","));
ok("效果=投影", run({ effect: "dropShadow" }).join(",") === "方块");
ok("效果=无效果排除有特效的", !run({ effect: "none" }).includes("方块") && run({ effect: "none" }).includes("底色"));
ok("描边宽度下限", run({ minStroke: 3 }).join(",") === "方块", run({ minStroke: 3 }).join(","));
ok("描边宽度上限", run({ maxStroke: 1 }).includes("淡块") && !run({ maxStroke: 1 }).includes("方块"));
ok("不透明度上限 50% 命中半透明", run({ maxOpacity: 50 }).join(",") === "说明,淡块", run({ maxOpacity: 50 }).join(","));
ok("不透明度下限 90%", run({ minOpacity: 90 }).join(",") === "底色,标题,组,方块", run({ minOpacity: 90 }).join(","));
ok("只看隐藏", run({ hiddenOnly: true }).join(",") === "隐藏字", run({ hiddenOnly: true }).join(","));
ok("只看隐藏优先于跳过隐藏", run({ hiddenOnly: true, skipHidden: true }).join(",") === "隐藏字");
ok("可见性=全部包含隐藏", run({ skipHidden: false }).includes("隐藏字"));
ok("默认跳过隐藏", !run({}).includes("隐藏字"));

ok("排序：名称 A→Z", (() => {
  const names = run({ skipHidden: false, sort: "name" });
  return names.length === 7 && names.every((n, i) => i === 0 || names[i - 1].localeCompare(n, "zh-Hans-CN") <= 0);
})(), run({ skipHidden: false, sort: "name" }).join(","));
ok("排序：面积从大到小", (() => {
  const a = run({ sort: "area" });
  const w = (n: string) => byName(n).box.w * byName(n).box.h;
  return a.every((n, i) => i === 0 || w(a[i - 1]) >= w(n));
})());
ok("排序：层级从深到浅", run({ sort: "depth" })[0] === "方块", run({ sort: "depth" }).join(","));
ok("文档顺序是默认", normalizeFind({}).sort === "doc");

ok("字体下拉去重排序", findFonts(items).join(",") === "思源黑体,PingFang SC", findFonts(items).join(","));
ok("效果摘要用中文", effectsLabel(byName("方块")) === "投影 + 羽化", effectsLabel(byName("方块")));
ok("无效果写破折号", effectsLabel(byName("底色")) === "—");

ok("摘要含字体/字号/效果/描边/不透明度", (() => {
  const s = findSummary(normalizeFind({ font: "思源", minSize: 10, maxSize: 30, effect: "feather", minStroke: 1, minOpacity: 10, sort: "area" }));
  return s.includes("字体含「思源」") && s.includes("字号 10–30") && s.includes("效果 羽化") && s.includes("描边宽 1") && s.includes("不透明度 10–100%") && s.includes("面积从大到小");
})(), findSummary(normalizeFind({ font: "思源", minSize: 10, maxSize: 30, effect: "feather", minStroke: 1, minOpacity: 10, sort: "area" })));
ok("摘要区分只看隐藏", findSummary(normalizeFind({ hiddenOnly: true })).includes("只看隐藏"));

ok("非法效果退回 any", normalizeFind({ effect: "nope" }).effect === "any");
ok("非法排序退回 doc", normalizeFind({ sort: "nope" as never }).sort === "doc");
ok("不透明度夹到 0–100", normalizeFind({ minOpacity: 300, maxOpacity: 999 }).minOpacity === 100 && normalizeFind({ minOpacity: 300, maxOpacity: 999 }).maxOpacity === 100);

const text = findListText(findMatches(items, { ...defaultFind(), font: "思源黑体", skipHidden: false }), { ...defaultFind(), font: "思源黑体", skipHidden: false });
ok("清单头写条数与条件", text.startsWith("Vexa 查找清单 · 2 个对象 · 字体含「思源黑体」"), text.split("\n")[0]);
ok("清单行带字体与字号", text.includes("标题 · 文字") && text.includes("思源黑体 42px"));
ok("清单行带不透明度", text.includes("不透明度 100%"));
ok("清单行带效果", findListText([byName("方块")], defaultFind()).includes("效果 投影 + 羽化"));

console.log(`\n第一百二十批 查找扩展：${pass} 项通过`);
