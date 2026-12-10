/** 134 有界数字框自动擦洗 + 拖动数值气泡：源码约束与覆盖统计。 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

let pass = 0;
let fail = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  if (cond) {
    pass += 1;
    console.log(`PASS ${name}`);
  } else {
    fail += 1;
    console.log(`FAIL ${name} ${extra}`);
  }
};

const files: string[] = [];
const walk = (dir: string) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(tsx|ts|css)$/.test(e.name)) files.push(p);
  }
};
walk("src");

{
  const scrub = readFileSync("src/ui/scrub.ts", "utf8");
  ok("自动识别带上下限的原生 number", /el\.type === "number"/.test(scrub) && /numberAttr\(el, "min"\) != null/.test(scrub));
  ok("自动框也走同一套擦洗内核", /const el = scrubInput\(e\.target\)/.test(scrub));
  ok("裸 number 也能滚轮步进", /const onWheel[\s\S]*scrubInput\(e\.target\)/.test(scrub));
  ok("拖动数值气泡存在", /classList\.add\("is-on"\)/.test(scrub) && /scrub-tip/.test(scrub));
  ok("气泡带阈值文案", /`范围 \${formatScrub\(min, step\)} – \${formatScrub\(max, step\)}`/.test(scrub));
  ok("擦洗完保留焦点", /el\.focus\(\);\s*el\.select\(\)/s.test(scrub) && /a\.dragging/.test(scrub));
}

{
  const css = readFileSync("src/styles/global.css", "utf8");
  ok("有界 number 显示擦洗光标", /input\[type="number"\]\[min\]\[max\][\s\S]*cursor:\s*ew-resize/.test(css));
  ok("气泡白底黑字", /\.scrub-tip[\s\S]*background:\s*#ffffff/.test(css) && /\.scrub-tip[\s\S]*color:\s*#17171c/.test(css));
  ok("气泡高于所有浮层", /\.scrub-tip[\s\S]*z-index:\s*10000/.test(css));
}

{
  let scrubCount = 0;
  let boundedNumber = 0;
  let unbounded = 0;
  for (const f of files) {
    if (!f.endsWith(".tsx")) continue;
    const src = readFileSync(f, "utf8");
    scrubCount += (src.match(/data-scrub/g) ?? []).length;
    const re = /<input\b([\s\S]*?)\/>/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(src))) {
      const b = m[1];
      if (!/type="number"/.test(b)) continue;
      if (/\bmin=/.test(b) && /\bmax=/.test(b)) boundedNumber += 1;
      else unbounded += 1;
    }
  }
  ok("显式擦洗框仍为 35", scrubCount === 35, `count=${scrubCount}`);
  ok("有界原生数字框至少 20 个可自动擦洗", boundedNumber >= 20, `bounded=${boundedNumber}`);
  ok("无界数字框不误伤（保持普通输入）", unbounded >= 1, `unbounded=${unbounded}`);
}

{
  const all = files.filter((f) => f.endsWith(".tsx")).flatMap((f) => [readFileSync(f, "utf8")]);
  const merged = all.join("\n");
  ok("全局仍无滑块", !/type="range"|input\[type="range"\]/.test(merged));
  ok("版本已到 1.3.4 以上", /"version":\s*"1\.[34]\.\d+"/.test(readFileSync("package.json", "utf8")));
  ok("入口仍安装擦洗内核", /installScrub\(\)/.test(readFileSync("src/main.tsx", "utf8")));
}

console.log(`\nPASS=${pass} FAIL=${fail}`);
if (fail > 0) process.exit(1);
