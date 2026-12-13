/** 第一百六十三批冒烟：清掉解释性废话。 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
let pass = 0, fail = 0;
const atLeast = (v: string, base: string) => { const a = v.split(".").map(Number); const b = base.split(".").map(Number); for (let i = 0; i < 3; i++) { if ((a[i] ?? 0) > (b[i] ?? 0)) return true; if ((a[i] ?? 0) < (b[i] ?? 0)) return false; } return true; };
const ok = (n: string, c: boolean, extra: unknown = "") => { if (c) { pass++; console.log(`PASS ${n}`); } else { fail++; console.log(`FAIL ${n}`, extra); } };
const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
const ui = readdirSync("src/ui").filter((f) => f.endsWith(".tsx")).map((f) => readFileSync(join("src/ui", f), "utf8")).join("\n");
const shell = readFileSync("src/ui/EditorShell.tsx", "utf8");
const zh = readFileSync("src/i18n/zh.tsx", "utf8");

const gone = [
  "cutout-note", "feather-note", "warp-note", "effect-note", "scale-ref-note", "xform-note",
  "halftone-note", "mosaic-note", "pixelate-note", "radial-note", "scribble-note", "glow-note",
  "art-note", "doc-note", "view-dlg-note", "grid-note", "recolor-hint", "nav-hint", "sd-hint",
];
const left = gone.filter((c) => ui.includes('className="' + c + '"'));

ok("版本已到 1.6.2 以上", atLeast(pkg.version, "1.6.2"));
ok("弹窗说明段已清空", left.length === 0, left.join(","));
ok("画板不再显示快捷键提示", /emptyHint=\{null\}/.test(shell));
ok("选项栏不再挂说明文字", !/className="opt-hint"/.test(shell));
ok("设置项不再带说明副标题", !/<Row label="[^"]*" note=/.test(ui));
ok("属性坞不再有解释行", !/dock-note|dock-multi-note|layer-tag-hint|dock-empty-hint/.test(shell));
ok("导出格式说明压成短句", /svgNote: "曲线原样保留"/.test(zh));
console.log(`\nPASS=${pass} FAIL=${fail}`);
process.exit(fail === 0 ? 0 : 1);
