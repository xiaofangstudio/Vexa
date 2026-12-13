/** 只找 UI 文案：先剥掉注释，再抓 JSX 文本与 note/desc 一类的字符串字段。 */
import fs from "node:fs";
import path from "node:path";

const dir = "src/ui";
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".tsx"));

for (const f of files) {
  let src = fs.readFileSync(path.join(dir, f), "utf8");
  src = src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
  src = src.replace(/(^|[^:])\/\/[^\n]*/g, (m, p1) => p1 + " ".repeat(m.length - p1.length));
  const lines = src.split("\n");
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    if (/^[<>{}()[\],;:.=]/.test(line)) return;
    const isNoteField = /^(note|desc|hint|help|tip)\s*:/.test(line);
    const jsxText = /^[^<>{}]*[\u4e00-\u9fa5][^<>{}]*$/.test(line) && line.length >= 8;
    if (!isNoteField && !jsxText) return;
    if (/[。；]/.test(line) || isNoteField) console.log(`${f}:${i + 1}  ${line.slice(0, 120)}`);
  });
}
