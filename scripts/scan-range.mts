/** 扫一遍所有 <input ... /> 块，找出「数值型但缺 min/max」的框。 */
import fs from "node:fs";
import path from "node:path";

const dir = "src/ui";
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".tsx"));
const rows: string[] = [];
for (const f of files) {
  const src = fs.readFileSync(path.join(dir, f), "utf8");
  const re = /<input\b[\s\S]*?\/>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    const block = m[0];
    const numeric =
      /type="number"/.test(block) ||
      /data-scrub/.test(block) ||
      /inputMode="decimal"/.test(block);
    if (!numeric) continue;
    if (/min=/.test(block) && /max=/.test(block)) continue;
    const line = src.slice(0, m.index).split("\n").length;
    rows.push(`${f}:${line}  ${block.replace(/\s+/g, " ").slice(0, 150)}`);
  }
}
console.log(rows.length ? rows.join("\n") : "ALL COVERED");
