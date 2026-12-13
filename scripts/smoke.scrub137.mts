/** 第一百三十七批冒烟：擦洗气泡单位、拖动中 Esc 回滚、贴顶翻面。 */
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

ok("版本已到 1.3.7 以上", atLeast(pkg.version, "1.3.7"));
ok("单位规则含角度", /\[切割?度\|旋转\|倾斜\|斜切\|方向\/, "°"\]/.test(scrub) || /角度\|旋转\|倾斜\|斜切\|方向/.test(scrub));
ok("单位规则含百分比", /不透明\|透明度\|强度\|缩放\|百分比\|比例/.test(scrub));
ok("优先读 data-unit", /getAttribute\("data-unit"\)/.test(scrub));
ok("aria-label 末尾单位可识别", /match\(\/\(°\|%\|px\)\\s\*\$\/\)/.test(scrub));
ok("字段名兜底用 label 首 span", /closest\("label"\)\?\.querySelector\("span"\)/.test(scrub));
ok("气泡主行拼单位", /b\.textContent = unit \? `\$\{value\}\$\{unit\}` : value;/.test(scrub));
ok("气泡水平夹在窗口内", /Math\.max\(at \? at\.x \+ 14 \+ half : r\.left \+ r\.width \/ 2, half \+ 8\)/.test(scrub));
ok("贴顶时翻到下方", /below \? r\.bottom \+ 12 : r\.top - 10/.test(scrub));
ok("翻面时加 is-below", /classList\.toggle\("is-below", below\)/.test(scrub));
ok("拖动中 Esc 回滚到起始值", /active\?\.dragging && \(e\.key === "Escape"/.test(scrub));
ok("回滚写回 startVal", /writeValue\(a\.el, a\.startVal, a\.step\)/.test(scrub));
ok("回滚释放指针捕获", /a\.el\.releasePointerCapture\?\.\(a\.pointerId\)/.test(scrub));
ok("回滚后焦点回框内", /releasePointerCapture\?\.\(a\.pointerId\);\s*\n\s*focusAndSelect\(a\.el\);/.test(scrub));
ok("回滚清掉拖动光标", /document\.body\.classList\.remove\("scrub-dragging"\)/.test(scrub));
ok("CSS 有 is-below 翻面", /\.scrub-tip\.is-below \{ transform: translate\(-50%, 0\); \}/.test(css));
ok("气泡保持等宽数字", /\.scrub-tip \{[\s\S]{0,400}font-variant-numeric: tabular-nums/.test(css));

console.log(`\nPASS=${pass} FAIL=${fail}`);
process.exit(fail === 0 ? 0 : 1);
