/** 第一百三十八批冒烟：数值框右键菜单（源码合同 + 样式）。 */
import { readFileSync } from "node:fs";

const atLeast = (v: string, base: string) => {
  const a = v.split(".").map(Number);
  const b = base.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    if ((a[i] ?? 0) > (b[i] ?? 0)) return true;
    if ((a[i] ?? 0) < (b[i] ?? 0)) return false;
  }
  return true;
};
let pass = 0;
let fail = 0;
const ok = (name: string, cond: boolean) => {
  if (cond) { pass++; console.log(`PASS ${name}`); }
  else { fail++; console.log(`FAIL ${name}`); }
};

const scrub = readFileSync("src/ui/scrub.ts", "utf8");
const css = readFileSync("src/styles/global.css", "utf8");
const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };

ok("版本已到 1.3.8 以上", atLeast(pkg.version, "1.3.8"));
ok("装了 contextmenu 监听", /addEventListener\("contextmenu", onContextMenu, true\)/.test(scrub));
ok("右键只对擦洗框生效", /const onContextMenu[\s\S]{0,120}scrubInput\(e\.target\)/.test(scrub));
ok("右键阻止系统菜单", /onContextMenu[\s\S]{0,200}e\.preventDefault\(\)/.test(scrub));
ok("菜单有设为最小", /设为最小 \$\{formatScrub\(r\.min, r\.step\)\}/.test(scrub));
ok("菜单有设为最大", /设为最大 \$\{formatScrub\(r\.max, r\.step\)\}/.test(scrub));
ok("归零仅在 0 落在范围内时出现", /r\.min <= 0 && r\.max >= 0/.test(scrub));
ok("复制数值", /"复制数值"/.test(scrub));
ok("粘贴走解析夹紧", /commitScrub\(t, r\)/.test(scrub));
ok("粘贴失败静默", /\.catch\(\(\) => \{\}\)/.test(scrub));
ok("菜单位置夹在窗口内", /Math\.min\(x, window\.innerWidth - w - 8\)/.test(scrub));
ok("点外部关闭", /closest\?\.\("\.scrub-menu"\)\) closeMenu\(\)/.test(scrub));
ok("卸载时移除监听", /removeEventListener\("contextmenu", onContextMenu, true\)/.test(scrub));
ok("卸载时关掉残留菜单", /removeEventListener\("pointerdown", onDocDown, true\);[\s\S]{0,160}closeMenu\(\);/.test(scrub));
ok("CSS 有菜单容器", /\.scrub-menu \{[\s\S]{0,300}z-index: 10001/.test(css));
ok("CSS 有菜单项 hover / 焦点态", /\.scrub-menu-item:focus \{ background: #eef2ff; color: #1d4ed8/.test(css));
ok("菜单项是原生 button", /document\.createElement\("button"\)/.test(scrub));
ok("菜单带 data-act 便于验收", /btn\.dataset\.act = act;/.test(scrub));

console.log(`\nPASS=${pass} FAIL=${fail}`);
process.exit(fail === 0 ? 0 : 1);
