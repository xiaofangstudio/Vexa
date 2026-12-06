/** 第一百一十四批冒烟：隔离模式（子树、祖先链、面包屑、进出条件、可拾取层）。 */
import {
  ancestorChain,
  canIsolate,
  clampIsolation,
  countInside,
  crumbTarget,
  depthOf,
  insideSubtree,
  isAncestor,
  isolationCrumbs,
  isolationHint,
  isolationLabel,
  isolationRootOf,
  kindName,
  parentMap,
  selectableRoots,
  subtreeIds,
} from "../src/core/isolation";
import type { Node, VexaDoc } from "../src/core/types";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  if (cond) pass++;
  else process.exitCode = 1;
};

const pathNode = (id: string, name: string): Node =>
  ({
    kind: "path",
    id,
    name,
    opacity: 1,
    visible: true,
    locked: false,
    fill: { kind: "solid", color: "#3366ff", opacity: 1 },
    stroke: { width: 1, paint: { kind: "solid", color: "#000", opacity: 1 } },
    subpaths: [
      {
        anchors: [
          { x: 0, y: 0, in: { x: 0, y: 0 }, out: { x: 0, y: 0 } },
          { x: 10, y: 10, in: { x: 10, y: 10 }, out: { x: 10, y: 10 } },
        ],
        closed: true,
      },
    ],
  }) as unknown as Node;

const groupNode = (id: string, name: string, children: string[]): Node =>
  ({ kind: "group", id, name, children, opacity: 1, visible: true, locked: false }) as unknown as Node;

// 文档：根 = [g1(外层: p1, g2(p2, p3)), p4]
//              g2 是 g1 的子组，隔离 g2 时 g1 是祖先
const doc: VexaDoc = {
  version: 1,
  nodes: {
    g1: groupNode("g1", "外组", ["p1", "g2"]),
    p1: pathNode("p1", "红方"),
    g2: groupNode("g2", "里组", ["p2", "p3"]),
    p2: pathNode("p2", "圆"),
    p3: pathNode("p3", "星"),
    p4: pathNode("p4", "外部方"),
  },
  root: ["g1", "p4"],
  artboards: [{ id: "b1", name: "画板 1", x: 0, y: 0, w: 800, h: 600 }],
  swatches: [],
  guides: [],
} as unknown as VexaDoc;

// 子树
ok("子树含自身", subtreeIds(doc, "g2")[0] === "g2");
ok("子树含全部后代", subtreeIds(doc, "g2").join(",") === "g2,p2,p3");
ok("叶子子树只有自己", subtreeIds(doc, "p2").join(",") === "p2");
ok("不存在对象返回空", subtreeIds(doc, "nope").length === 0);
ok("整棵文档树 6 个", subtreeIds(doc, "g1").length === 5);

// 父子 / 祖先链
const parents = parentMap(doc);
ok("顶层父为 null", parents.get("g1") === null);
ok("子组父是 g1", parents.get("g2") === "g1");
ok("祖先链从顶到底", ancestorChain(doc, "p2").join(",") === "g1,g2,p2");
ok("顶层对象链只有自己", ancestorChain(doc, "p4").join(",") === "p4");
ok("不在文档里链为空", ancestorChain(doc, "zz").length === 0);
ok("isAncestor 认祖先", isAncestor(doc, "g1", "p2"));
ok("isAncestor 不认自己", !isAncestor(doc, "g2", "g2"));
ok("isAncestor 不认旁支", !isAncestor(doc, "g2", "p4"));
ok("depth 顶层 0", depthOf(doc, "g1") === 0);
ok("depth 里组 1", depthOf(doc, "g2") === 1);
ok("depth 叶子 2", depthOf(doc, "p3") === 2);

// 可隔离 / 可拾取
ok("组可隔离", canIsolate(doc.nodes["g2"]));
ok("空组不可隔离", !canIsolate(groupNode("g9", "空组", [])));
ok("路径不可隔离", !canIsolate(doc.nodes["p2"]));
ok("缺对象不可隔离", !canIsolate(undefined));
ok("可拾取层=子对象", (selectableRoots(doc, "g2") ?? []).join(",") === "p2,p3");
ok("未隔离返回 null", selectableRoots(doc, null) === null);
ok("隔离路径返回空层", (selectableRoots(doc, "p2") ?? ["x"]).length === 0);
ok("clamp 保留有效组", clampIsolation(doc, "g2") === "g2");
ok("clamp 丢路径", clampIsolation(doc, "p2") === null);
ok("clamp 丢不存在", clampIsolation(doc, "nope") === null);
ok("count 数后代", countInside(doc, "g2") === 2);
ok("count 整树不含自身", countInside(doc, "g1") === 4);

// 面包屑
const crumbs = isolationCrumbs(doc, "g2", "画板 1");
ok("面包屑 3 段", crumbs.length === 3);
ok("首段是画板", crumbs[0].id === null && crumbs[0].kind === "board");
ok("中间是外组", crumbs[1].id === "g1" && crumbs[1].name === "外组");
ok("末段是隔离根", crumbs[2].id === "g2" && crumbs[2].name === "里组");
ok("面包屑文字", isolationLabel(crumbs) === "画板 1 › 外组 › 里组");
ok("画板缺名时写画板", isolationCrumbs(doc, "g2")[0].name === "画板");
ok("kindName 组", kindName("group") === "组");
ok("kindName 文字", kindName("text") === "文字");
ok("提示里有组名与 Esc", isolationHint(crumbs).includes("里组") && isolationHint(crumbs).includes("Esc"));
ok("点画板退出", crumbTarget(doc, "g2", null) === null);
ok("点外组退回外组", crumbTarget(doc, "g2", "g1") === "g1");
ok("点当前层保持", crumbTarget(doc, "g2", "g2") === "g2");
ok("点非祖先层忽略", crumbTarget(doc, "g2", "p4") === null);

// 选中里最外层的组
ok("选中组+其子对象取该组", isolationRootOf(doc, ["g2", "p2"]) === "g2");
ok("父子同选取最外层", isolationRootOf(doc, ["g1", "g2"]) === "g1");
ok("只选里组取里组", isolationRootOf(doc, ["g2"]) === "g2");
ok("选路径没有组", isolationRootOf(doc, ["p1", "p4"]) === null);
ok("选组+外部路径取组", isolationRootOf(doc, ["p4", "g2"]) === "g2");

ok("insideSubtree 支持数组", insideSubtree(["a", "b"], "b"));
ok("insideSubtree 支持 Set", insideSubtree(new Set(["a"]), "a"));
ok("insideSubtree 拒绝外部", !insideSubtree(["a"], "z"));

console.log(`\n${pass} 项通过`);
