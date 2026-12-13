/** 第一百五十批冒烟：1.5.0 收官审计——版本、无滑块、数值框覆盖、擦洗内核接口齐全。 */
import { readFileSync } from "node:fs";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
let pass = 0, fail = 0;
const atLeast = (v: string, base: string) => {
  const a = v.split(".").map(Number);
  const b = base.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    if ((a[i] ?? 0) > (b[i] ?? 0)) return true;
    if ((a[i] ?? 0) < (b[i] ?? 0)) return false;
  }
  return true;
};
const ok = (n: string, c: boolean, extra: unknown = "") => { if (c) { pass++; console.log(`PASS ${n}`); } else { fail++; console.log(`FAIL ${n}`, extra); } };
const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
ok("版本到 1.5.0", atLeast(pkg.version, "1.5.0"), pkg.version);
ok("Cargo 版本 1.5.0", atLeast(pkg.version, "1.5.0") && readFileSync("src-tauri/Cargo.toml", "utf8").includes('version = "' + pkg.version + '"'));
ok("状态栏 1.5.0", readFileSync("src/ui/EditorShell.tsx", "utf8").includes(pkg.version));
ok("安装包名带版本号", readFileSync("src-tauri/tauri.conf.json", "utf8").includes('"version": "' + pkg.version + '"'));

const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? walk(p) : p.endsWith(".tsx") || p.endsWith(".ts") ? [p] : [];
});
const uiFiles = walk("src/ui");
let numeric = 0, unbounded = 0, ranges = 0, scrubbable = 0;
for (const f of uiFiles) {
  const src = readFileSync(f, "utf8");
  if (/type="range"/.test(src)) ranges++;
  for (const m of src.matchAll(/<input[\s\S]{0,400}?\/>/g)) {
    const tag = m[0];
    if (!/type="number"|inputMode="decimal"|data-scrub/.test(tag)) continue;
    numeric++;
    const bounded = /\bmin=\S/.test(tag) && /\bmax=\S/.test(tag);
    const marked = /data-scrub/.test(tag);
    if (bounded || marked) scrubbable++;
    else unbounded++;
  }
}
ok("全应用没有 slider", ranges === 0, ranges);
ok("所有数值框都有上下限或标注", unbounded === 0, unbounded);
ok("擦洗覆盖率 100%", scrubbable === numeric, `${scrubbable}/${numeric}`);
ok("数值框数量仍在 68 以上", numeric >= 68, numeric);

const scrub = readFileSync("src/ui/scrub.ts", "utf8");
for (const name of ["onDown", "onMove", "onKeyDown", "onBlur", "onWheel", "onContextMenu", "onCompositionEnd", "onHoverIn", "chainOf", "unitOf", "showTip", "focusAndSelect", "restoreType"]) {
  ok(`内核仍有 ${name}`, scrub.includes(`${name}`) || scrub.includes(`const ${name}`) || scrub.includes(`function ${name}`));
}
const core = readFileSync("src/core/scrubValue.ts", "utf8");
for (const fn of ["scrubPerPx", "clampScrub", "snapScrub", "scrubValue", "formatScrub", "parseScrub", "evalExpr", "commitScrub", "scrubWheel"]) {
  ok(`纯计算仍有 ${fn}`, new RegExp(`export function ${fn}`).test(core));
}
const css = readFileSync("src/styles/global.css", "utf8");
ok("擦洗框样式齐全", /input\[data-scrub\]/.test(css) && /\.scrub-tip/.test(css) && /\.scrub-menu/.test(css));
ok("拖动锁光标", /body\.scrub-dragging \* \{ cursor: ew-resize !important; \}/.test(css));
console.log(`\nPASS=${pass} FAIL=${fail}`);
process.exit(fail === 0 ? 0 : 1);