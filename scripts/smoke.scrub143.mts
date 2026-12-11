/** 第一百四十三批冒烟：输入法组合期保护 + 组合结束全角清洗。 */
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

ok("版本已到 1.4.3 以上", atLeast(pkg.version, "1.4.3"));
ok("组合期直接放行按键", /if \(e\.isComposing \|\| e\.keyCode === 229\) return;/.test(src));
ok("组合期放行 beforeinput", /if \(e\.isComposing\) return;/.test(src));
ok("有 compositionend 处理器", /const onCompositionEnd = \(e: CompositionEvent\)/.test(src));
ok("组合结束转半角数字", /\\uFF10-\\uFF19/.test(src));
ok("组合结束转中文减号", /\\uFF0D\\u2212/.test(src));
ok("组合结束过滤非法字符", /replace\(\/\[\^0-9eE\+\\-\.\]\/g, ""\)/.test(src));
ok("组合结束不回写 number 框", /el\.type === "number"\) return;/.test(src));
ok("监听已挂载", /addEventListener\("compositionend", onCompositionEnd as EventListener, true\)/.test(src));
ok("卸载已解绑", /removeEventListener\("compositionend", onCompositionEnd as EventListener, true\)/.test(src));
ok("组合结束派发 input/change", /el\.dispatchEvent\(new Event\("input", \{ bubbles: true \}\)\);/.test(src));
ok("状态栏版本同步", readFileSync("src/ui/EditorShell.tsx", "utf8").includes(JSON.parse(readFileSync("package.json", "utf8")).version));
ok("Cargo 版本同步", readFileSync("src-tauri/Cargo.toml", "utf8").includes('version = "' + JSON.parse(readFileSync("package.json", "utf8")).version + '"'));

console.log(`\nPASS=${pass} FAIL=${fail}`);
process.exit(fail === 0 ? 0 : 1);
