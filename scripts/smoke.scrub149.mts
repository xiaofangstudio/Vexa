/** 第一百四十九批冒烟：擦洗全程锁定左右箭头光标。 */
import { readFileSync } from "node:fs";
let pass = 0, fail = 0;
const atLeast = (v: string, base: string) => { const a = v.split(".").map(Number); const b = base.split(".").map(Number); for (let i = 0; i < 3; i++) { if ((a[i] ?? 0) > (b[i] ?? 0)) return true; if ((a[i] ?? 0) < (b[i] ?? 0)) return false; } return true; };
const ok = (n: string, c: boolean) => { if (c) { pass++; console.log(`PASS ${n}`); } else { fail++; console.log(`FAIL ${n}`); } };
const css = readFileSync("src/styles/global.css", "utf8");
const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
ok("版本已到 1.4.9 以上", atLeast(pkg.version, "1.4.9"));
ok("拖动态锁光标", /body\.scrub-dragging \* \{ cursor: ew-resize !important; \}/.test(css));
ok("拖动态 body 也锁", /body\.scrub-dragging,/.test(css));
ok("字段自身仍是 ew-resize", /input\[data-scrub\]\.is-scrubbing \{[^}]*cursor: ew-resize/.test(css));
ok("状态栏版本同步", readFileSync("src/ui/EditorShell.tsx", "utf8").includes(JSON.parse(readFileSync("package.json", "utf8")).version));
ok("Cargo 版本同步", readFileSync("src-tauri/Cargo.toml", "utf8").includes('version = "' + JSON.parse(readFileSync("package.json", "utf8")).version + '"'));
console.log(`\nPASS=${pass} FAIL=${fail}`);
process.exit(fail === 0 ? 0 : 1);