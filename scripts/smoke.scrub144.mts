/** 第一百四十四批冒烟：擦洗气泡显示步长与倍率。 */
import { readFileSync } from "node:fs";
let pass = 0, fail = 0;
const atLeast = (v: string, base: string) => { const a = v.split(".").map(Number); const b = base.split(".").map(Number); for (let i = 0; i < 3; i++) { if ((a[i] ?? 0) > (b[i] ?? 0)) return true; if ((a[i] ?? 0) < (b[i] ?? 0)) return false; } return true; };
const ok = (n: string, c: boolean) => { if (c) { pass++; console.log(`PASS ${n}`); } else { fail++; console.log(`FAIL ${n}`); } };
const src = readFileSync("src/ui/scrub.ts", "utf8");
const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
ok("版本已到 1.4.4 以上", atLeast(pkg.version, "1.4.4"));
ok("气泡接受倍率参数", /mods\?: \{ shift: boolean; fine: boolean; snap\?: boolean \}/.test(src));
ok("第二行含步长", /· 步长 \$\{stepText\}/.test(src));
ok("Shift 显示 ×10", /mods\?\.shift \? " · Shift ×10"/.test(src));
ok("Alt 显示 ÷10", /mods\?\.fine \? " · Alt ÷10"/.test(src));
ok("拖动时把修饰键传进气泡", /showTip\(a\.el, formatScrub\(v, a\.step\), a\.min, a\.max, a\.step, \{ shift: e\.shiftKey, fine: e\.altKey, snap: e\.ctrlKey \|\| e\.metaKey \}, limit, \{ x: e\.clientX, y: e\.clientY \}\)/.test(src));
ok("步长按自身精度格式化", /const stepText = formatScrub\(step, step\);/.test(src));
ok("状态栏版本同步", readFileSync("src/ui/EditorShell.tsx", "utf8").includes(JSON.parse(readFileSync("package.json", "utf8")).version));
ok("Cargo 版本同步", readFileSync("src-tauri/Cargo.toml", "utf8").includes('version = "' + JSON.parse(readFileSync("package.json", "utf8")).version + '"'));
console.log(`\nPASS=${pass} FAIL=${fail}`);
process.exit(fail === 0 ? 0 : 1);