/** 屏幕模式冒烟：F 键四档循环与中文标签。 */
import { nextScreenMode, screenModeLabel, SCREEN_MODE_ORDER, type ScreenMode } from "../src/core/screenMode";

let failed = 0;
const check = (name: string, actual: unknown, expected: unknown) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? "PASS" : "FAIL"} ${name}: ${JSON.stringify(actual)}`);
  if (!ok) failed++;
};

check("四档顺序", SCREEN_MODE_ORDER, ["normal", "menu", "full", "present"]);
let mode: ScreenMode = "normal";
const seen: ScreenMode[] = [mode];
for (let i = 0; i < 4; i++) { mode = nextScreenMode(mode); seen.push(mode); }
check("F 循环回到正常", seen, ["normal", "menu", "full", "present", "normal"]);
check("带菜单栏全屏标签", screenModeLabel("menu"), "带菜单栏全屏");
check("全屏标签", screenModeLabel("full"), "全屏");
check("演示标签", screenModeLabel("present"), "演示");

console.log(`fail ${failed}`);
process.exit(failed ? 1 : 0);
