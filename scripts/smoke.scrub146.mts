/** 第一百四十六批冒烟：数值框悬停提示（可拖 / 可输 / 可算）。 */
import { readFileSync } from "node:fs";

let pass = 0;
let fail = 0;
const atLeast = (v: string, base: string) => {
  const a = v.split(".").map(Number);
  const b = base.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    if ((a[i] ?? 0) > (b[i] ?? 0)) return true;
    if ((a[i] ?? 0) < (b[i] ?? 0)) return false;
  }
  return true;
};
const ok = (name: string, cond: boolean) => {
  if (cond) { pass++; console.log(`PASS ${name}`); }
  else { fail++; console.log(`FAIL ${name}`); }
};

const src = readFileSync("src/ui/scrub.ts", "utf8");
const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
const css = readFileSync("src/styles/global.css", "utf8");

ok("版本已到 1.4.6 以上", atLeast(pkg.version, "1.4.6"));
ok("有悬停计时器", /let hoverTimer = 0;/.test(src));
ok("悬停延迟 480ms", /480\)/.test(src));
ok("聚焦中不弹提示", /if \(!el \|\| active \|\| el === document\.activeElement\) return;/.test(src));
ok("移出不与拖动抢提示", /if \(!active\) hideTip\(\);/.test(src));
ok("提示文案讲清三种操作", /拖动改值 · 单击输入 · 支持 60\*2 这类算式/.test(src));
ok("提示复用 scrub-tip", /showTip\(el, el\.value, r\.min, r\.max, r\.step\);/.test(src));
ok("pointerover 已挂", /addEventListener\("pointerover", onHoverIn, true\)/.test(src));
ok("pointerout 已挂", /addEventListener\("pointerout", onHoverOut, true\)/.test(src));
ok("卸载时解绑", /removeEventListener\("pointerout", onHoverOut, true\)/.test(src));
ok("气泡样式仍存在", /\.scrub-tip/.test(css));
ok("状态栏版本同步", readFileSync("src/ui/EditorShell.tsx", "utf8").includes(JSON.parse(readFileSync("package.json", "utf8")).version));
ok("Cargo 版本同步", readFileSync("src-tauri/Cargo.toml", "utf8").includes('version = "' + JSON.parse(readFileSync("package.json", "utf8")).version + '"'));

console.log(`\nPASS=${pass} FAIL=${fail}`);
process.exit(fail === 0 ? 0 : 1);
