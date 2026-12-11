/** 第一百五十二批冒烟：窗口失焦/指针取消时安全收尾，不留下死拖动状态。 */
import { readFileSync } from "node:fs";
let pass = 0, fail = 0;
const atLeast = (v: string, base: string) => { const a = v.split(".").map(Number); const b = base.split(".").map(Number); for (let i = 0; i < 3; i++) { if ((a[i] ?? 0) > (b[i] ?? 0)) return true; if ((a[i] ?? 0) < (b[i] ?? 0)) return false; } return true; };
const ok = (n: string, c: boolean, extra: unknown = "") => { if (c) { pass++; console.log(`PASS ${n}`); } else { fail++; console.log(`FAIL ${n}`, extra); } };
const src = readFileSync("src/ui/scrub.ts", "utf8");
const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
ok("版本已到 1.5.2 以上", atLeast(pkg.version, "1.5.2"));
ok("存在 onAbort 收尾", /const onAbort = \(\) =>/.test(src));
ok("拖动中提交一步", /if \(a\.dragging\) \{\s*\r?\n\s*end\(true\);/.test(src));
ok("键入中先落值", /const v = commitScrub\(a\.el\.value, \{ min: a\.min, max: a\.max, step: a\.step \}\);/.test(src));
ok("解析失败回起点", /writeValue\(a\.el, v \?\? a\.startVal, a\.step\);/.test(src));
ok("pointercancel 走 onAbort", /addEventListener\("pointercancel", onAbort, true\)/.test(src));
ok("window blur 走 onAbort", /window\.addEventListener\("blur", onAbort\)/.test(src));
ok("两处卸载成对", /removeEventListener\("pointercancel", onAbort, true\)/.test(src) && /window\.removeEventListener\("blur", onAbort\)/.test(src));
ok("注释说明防死状态", /scrub-dragging` 的死状态/.test(src));
ok("状态栏版本同步", readFileSync("src/ui/EditorShell.tsx", "utf8").includes(pkg.version));
console.log(`\nPASS=${pass} FAIL=${fail}`);
process.exit(fail === 0 ? 0 : 1);