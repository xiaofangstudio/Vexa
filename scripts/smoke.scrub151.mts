/** 第一百五十一批冒烟：擦洗期间只发 input、松手才发一次 change（撤销一步）。 */
import { readFileSync } from "node:fs";
let pass = 0, fail = 0;
const atLeast = (v: string, base: string) => { const a = v.split(".").map(Number); const b = base.split(".").map(Number); for (let i = 0; i < 3; i++) { if ((a[i] ?? 0) > (b[i] ?? 0)) return true; if ((a[i] ?? 0) < (b[i] ?? 0)) return false; } return true; };
const ok = (n: string, c: boolean, extra: unknown = "") => { if (c) { pass++; console.log(`PASS ${n}`); } else { fail++; console.log(`FAIL ${n}`, extra); } };
const src = readFileSync("src/ui/scrub.ts", "utf8");
const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
ok("版本已到 1.5.1 以上", atLeast(pkg.version, "1.5.1"));
ok("writeValue 支持关 change", /const writeValue = \(el: HTMLInputElement, value: number, step: number, withChange = true\)/.test(src));
ok("input 始终派发", /el\.dispatchEvent\(new Event\("input", \{ bubbles: true \}\)\);\s*\r?\n\s*if \(withChange\)/.test(src));
ok("拖动中传 false", /writeValue\(a\.el, v, a\.step, false\);/.test(src));
ok("松手补一次 change", /a\.el\.dispatchEvent\(new Event\("change", \{ bubbles: true \}\)\);/.test(src));
ok("只在值真变了才补", /if \(a\.el\.value !== formatScrub\(a\.startVal, a\.step\)\)/.test(src));
ok("注释说明撤销一步", /撤销栈里只留一步/.test(src));
ok("状态栏版本同步", readFileSync("src/ui/EditorShell.tsx", "utf8").includes(JSON.parse(readFileSync("package.json", "utf8")).version));
ok("Cargo 版本同步", readFileSync("src-tauri/Cargo.toml", "utf8").includes('version = "' + JSON.parse(readFileSync("package.json", "utf8")).version + '"'));
console.log(`\nPASS=${pass} FAIL=${fail}`);
process.exit(fail === 0 ? 0 : 1);