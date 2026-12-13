/** 第一百六十四批：`.chip` 类名被重置对话框抢占，预设卡片塌成一条。 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

let fail = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  if (cond) console.log(`PASS ${name}`);
  else { console.log(`FAIL ${name} ${extra}`); fail++; }
};

const uiDir = join(process.cwd(), "src", "ui");
const files = readdirSync(uiDir).filter((f) => f.endsWith(".css"));
const holders: string[] = [];
for (const f of files) {
  const css = readFileSync(join(uiDir, f), "utf8");
  if (/(^|\n)\s*\.chip\s*\{/.test(css)) holders.push(f);
}
ok("只有 StartPage.css 定义 .chip", holders.length === 1 && holders[0] === "StartPage.css", holders.join(","));

const recolorCss = readFileSync(join(uiDir, "RecolorDialog.css"), "utf8");
ok("重置对话框改用 .recolor-chip", /(^|\n)\s*\.recolor-chip\s*\{/.test(recolorCss));
ok("重置对话框不再写 .chip", !/(^|\n)\s*\.chip[\s.:{]/.test(recolorCss));

const recolorTsx = readFileSync(join(uiDir, "RecolorDialog.tsx"), "utf8");
ok("重置对话框标记同步", /className=\{"recolor-chip"/.test(recolorTsx));

const startCss = readFileSync(join(uiDir, "StartPage.css"), "utf8");
ok("预设卡片仍为纵向布局", /\.chip\s*\{[^}]*flex-direction:\s*column/.test(startCss));
ok("预设卡片带内边距", /\.chip\s*\{[^}]*padding:\s*10px/.test(startCss));

const startTsx = readFileSync(join(uiDir, "StartPage.tsx"), "utf8");
ok("预设卡片保留图形与说明", /chip-glyph/.test(startTsx) && /chip-note/.test(startTsx));

console.log(fail === 0 ? "ALL PASS" : `FAIL COUNT ${fail}`);
process.exit(fail === 0 ? 0 : 1);
