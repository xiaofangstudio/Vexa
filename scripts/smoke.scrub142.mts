/** 第一百四十二批冒烟：数值框键盘长按加速、Home/End 跳阈值、PageUp/PageDown 大跳。 */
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

ok("版本已到 1.4.2 以上", atLeast(pkg.version, "1.4.2"));
ok("Home/End 有独立分支", /e\.key === "Home" \|\| e\.key === "End"/.test(src));
ok("Home 跳最小值", /writeValue\(el, e\.key === "Home" \? r\.min : r\.max, r\.step\)/.test(src));
ok("无界字段 Home/End 放行", /if \(!Number\.isFinite\(r\.min\) \|\| !Number\.isFinite\(r\.max\)\) return;/.test(src));
ok("PageUp/PageDown 接入步进分支", /e\.key === "PageUp" \|\| e\.key === "PageDown"/.test(src));
ok("Page 键步进 ×10", /\? 10 : 1\) \* accel/.test(src));
ok("连击状态有阈值", /keyStreak >= 40 \? 20 : keyStreak >= 24 \? 10 : keyStreak >= 12 \? 4 : keyStreak >= 6 \? 2 : 1/.test(src));
ok("连击超时重置", /now - keyAt < 600/.test(src));
ok("只对同方向累计", /e\.repeat && keyDir === dir/.test(src));
ok("加速后仍走 scrubWheel 量化", /nudge\(el, r, dir, \(page \? 10 : 1\) \* accel, \{ shift: e\.shiftKey, fine: e\.altKey \}\)/.test(src));
ok("落值后刷新记忆值", /writeValue\(el, v, r\.step\);\s*\r?\n\s*remember\(el\);/.test(src));
ok("状态栏版本同步", readFileSync("src/ui/EditorShell.tsx", "utf8").includes(JSON.parse(readFileSync("package.json", "utf8")).version));
ok("Cargo 版本同步", readFileSync("src-tauri/Cargo.toml", "utf8").includes('version = "' + JSON.parse(readFileSync("package.json", "utf8")).version + '"'));

console.log(`\nPASS=${pass} FAIL=${fail}`);
process.exit(fail === 0 ? 0 : 1);
