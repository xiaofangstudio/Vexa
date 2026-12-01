/** 宽度配置文件冒烟：四个配置 + 均匀 + 两个翻转 + 识别 + 导出。 */
import { createDoc } from "../src/core/docOps";
import { docToSVG } from "../src/core/svg";
import { solid, type PathNode } from "../src/core/types";
import { WIDTH_PROFILES, applyWidthProfile, detectProfile, flipProfileEnds, flipProfileSides, profileLabel } from "../src/core/widthProfiles";

let failed = 0;
const check = (name: string, actual: unknown, expected: unknown) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} ${name}: ${JSON.stringify(actual)}`);
  if (!ok) failed++;
};
const ok = (name: string, actual: boolean) => check(name, actual, true);

const line = (): PathNode => ({
  kind: "path",
  id: "w1",
  name: "宽度",
  subpaths: [{ closed: false, anchors: [
    { x: 40, y: 100, hIn: null, hOut: null, smooth: false },
    { x: 160, y: 100, hIn: null, hOut: null, smooth: false },
  ] }],
  fill: solid("#ffffff"),
  stroke: { kind: "solid", color: "#0f76d6", opacity: 1, width: 16, dash: [], join: "miter", arrow: "none", arrowStart: "none" },
  opacity: 1,
  visible: true,
  locked: false,
});

const s = line().stroke;

/* ---- 配置表 ---- */
check("五个配置项（均匀 + 1–4）", WIDTH_PROFILES.map((p) => p.id), ["uniform", "p1", "p2", "p3", "p4"]);
check("均匀无宽度点", WIDTH_PROFILES[0].points.length, 0);
check("标签", profileLabel("p2"), "宽度配置文件 2");
check("自定义标签", profileLabel("custom"), "自定义");

/* ---- 应用 p1 ---- */
ok("p1 生效", applyWidthProfile(s, "p1"));
check("p1 三个宽度点", s.widthPoints?.length, 3);
check("p1 两端尖中间粗", s.widthPoints?.map((p) => p.left), [0.12, 1, 0.12]);
check("p1 识别回 p1", detectProfile(s), "p1");

/* ---- 均匀清空 ---- */
ok("uniform 清空", applyWidthProfile(s, "uniform"));
check("清空后无宽度点", s.widthPoints ?? [], []);
check("空描边识别为均匀", detectProfile(s), "uniform");
ok("再清一次返回 false", !applyWidthProfile(s, "uniform"));

/* ---- p2 / p3 不对称 ---- */
ok("应用 p2", applyWidthProfile(s, "p2"));
const p2 = s.widthPoints!.map((p) => p.left);
ok("p2 起点细末端粗", p2[0] < p2[2]);

/* ---- 左右翻转 ---- */
s.widthPoints = [{ t: 0, left: 0.2, right: 1 }, { t: 1, left: 0.5, right: 0.5 }];
ok("左右翻转生效", flipProfileSides(s));
check("左右互换", s.widthPoints!.map((p) => [p.left, p.right]), [[1, 0.2], [0.5, 0.5]]);

/* ---- 前后翻转 ---- */
s.widthPoints = [{ t: 0, left: 0.12, right: 0.12 }, { t: 0.5, left: 1, right: 1 }, { t: 1, left: 0.4, right: 0.4 }];
ok("前后翻转生效", flipProfileEnds(s));
check("t 镜像并保持升序", s.widthPoints!.map((p) => p.t), [0, 0.5, 1]);
check("镜像后两端宽度", s.widthPoints!.map((p) => p.left), [0.4, 1, 0.12]);

/* ---- 无宽度点时翻转不动 ---- */
{
  const plain = line().stroke;
  ok("均匀描边不能左右翻转", !flipProfileSides(plain));
  ok("均匀描边不能前后翻转", !flipProfileEnds(plain));
}

/* ---- 导出：宽度点写成轮廓路径 ---- */
{
  const d = createDoc("配置文件", 200, 200);
  const n = line();
  applyWidthProfile(n.stroke, "p1");
  d.nodes = { w1: n };
  d.root = ["w1"];
  const svg = docToSVG(d);
  ok("SVG 生成闭合轮廓", svg.includes("<path") && svg.includes("Z"));
  ok("SVG 不再用 stroke-width 直接描这条线", !/stroke-width="16"/.test(svg));
}

console.log(failed ? `\n${failed} FAILED` : "\nALL PASS");
process.exit(failed ? 1 : 0);
