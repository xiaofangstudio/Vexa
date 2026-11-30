/** 画板标尺冒烟：步长随缩放、刻度位置与主刻度、画板原点偏移。 */
import { rulerStep, rulerTicks } from "../src/core/rulers";

let failed = 0;
const check = (name: string, actual: unknown, expected: unknown) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} ${name}: ${JSON.stringify(actual)}`);
  if (!ok) failed++;
};

check("100% 取 100px 步长", rulerStep(1, 60), 100);
check("200% 取 50px 步长", rulerStep(2, 60), 50);
check("50% 取 200px 步长", rulerStep(0.5, 60), 200);

const ticks = rulerTicks(100, 0, 500, 50, 1);
check("刻度从画板 0 点向右展开", ticks.filter((t) => t.major).map((t) => t.label), ["0", "250"]);
check("主刻度位置", ticks.find((t) => t.label === "0")?.pos, 100);
check("每 5 个小刻度一个主刻度", ticks.filter((t) => t.major).length, 2);
check("大步长每个刻度都标数", rulerTicks(100, 0, 1000, 200, 1).map((t) => t.label), ["0", "200", "400", "600", "800"]);

const negative = rulerTicks(300, 0, 300, 100, 1);
check("画板在右侧时刻度为负", negative[0]?.label, "-300");
check("刻度不越出视口", negative.every((t) => t.pos >= -1 && t.pos <= 301), true);

console.log(`fail ${failed}`);
process.exit(failed ? 1 : 0);
