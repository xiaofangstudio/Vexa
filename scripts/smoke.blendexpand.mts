/** 第一百一十六批冒烟：混合 > 扩展（过渡定住、标记清除、名字后缀、重复扩展、刷新不再改）。 */
import { expandBlend, expandHint, expandLabel, expandableBlendIds, isBlendGroup, makeBlend, refreshBlends, releaseBlend } from "../src/core/blend";
import type { Node, VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  if (cond) pass++;
  else process.exitCode = 1;
};

const pathNode = (id: string, x: number): Node =>
  ({
    kind: "path",
    id,
    name: id,
    opacity: 1,
    visible: true,
    locked: false,
    fill: { kind: "solid", color: "#2266dd", opacity: 1 },
    stroke: { width: 1, paint: { kind: "solid", color: "#000", opacity: 1 } },
    subpaths: [
      {
        anchors: [
          { x, y: 0, in: { x, y: 0 }, out: { x, y: 0 } },
          { x: x + 40, y: 40, in: { x: x + 40, y: 40 }, out: { x: x + 40, y: 40 } },
        ],
        closed: true,
      },
    ],
  }) as unknown as Node;

const doc = {
  nodes: { a: pathNode("a", 0), b: pathNode("b", 200) },
  root: ["a", "b"],
  artboards: [{ id: "b1", name: "画板 1", x: 0, y: 0, w: 800, h: 600 }],
  swatches: [],
  guides: [],
} as unknown as VexaDoc;

// 建立混合
const made = makeBlend(doc, ["a", "b"], { steps: 4 });
ok("混合建立成功", !!made.group && made.steps === 4);
const gid = made.group!;
const children0 = (doc.nodes[gid] as unknown as { children: string[] }).children.slice();
ok("混合组 children = 2 + 4", children0.length === 6, String(children0.length));
ok("混合组可扩展 1 个", expandableBlendIds(doc, [gid]).length === 1);
ok("路径不可扩展", expandableBlendIds(doc, ["a"]).length === 0);
ok("空选不可扩展", expandableBlendIds(doc, []).length === 0);
ok("可扩展提示有数量", expandHint(1).includes("1"));
ok("无混合时提示改口", expandHint(0).includes("选中混合组后"));

// 扩展
const r = expandBlend(doc, [gid]);
ok("扩展 1 个", r.expanded === 1, String(r.expanded));
ok("定住 4 个过渡", r.kept === 4, String(r.kept));
ok("扩展后不再是混合组", !isBlendGroup(doc.nodes[gid]));
ok("名字加（扩展）", (doc.nodes[gid] as unknown as { name: string }).name === "混合（扩展）");
const children1 = (doc.nodes[gid] as unknown as { children: string[] }).children.slice();
ok("过渡对象原地保留", children1.length === 6 && children1.join(",") === children0.join(","));
ok("过渡节点仍在文档里", children1.slice(1, -1).every((id) => !!doc.nodes[id]));
ok("blendSteps 已清", (doc.nodes[gid] as unknown as { blendSteps?: number }).blendSteps === undefined);
ok("blendSpacing 已清", (doc.nodes[gid] as unknown as { blendSpacing?: string }).blendSpacing === undefined);

// 文案
ok("扩展文案写数量", expandLabel(r).includes("4") && expandLabel(r).includes("1"));
ok("空结果文案", expandLabel({ expanded: 0, kept: 0 }) === "选中的不是混合组");

// 重复扩展 / 刷新
ok("再扩展一次为 0", expandBlend(doc, [gid]).expanded === 0);
ok("刷新混合不动已扩展组", refreshBlends(doc) === 0);
ok("刷新后仍不是混合组", !isBlendGroup(doc.nodes[gid]));
ok("名字不再重复加后缀", (doc.nodes[gid] as unknown as { name: string }).name === "混合（扩展）");

// 释放对已扩展组无效
const rel = releaseBlend(doc, [gid]);
ok("已扩展组不能再释放", rel.removed === 0 && rel.freed.length === 0);

console.log(`\n${pass} 项通过`);
