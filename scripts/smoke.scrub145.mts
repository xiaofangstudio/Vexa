/** 第一百四十五批冒烟：数值框支持四则表达式（120/2、30+5、括号、除零与非法拒绝）。 */
import { readFileSync } from "node:fs";
import { commitScrub, evalExpr } from "../src/core/scrubValue";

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
const ok = (name: string, cond: boolean, extra: unknown = "") => {
  if (cond) { pass++; console.log(`PASS ${name}`); }
  else { fail++; console.log(`FAIL ${name}`, extra); }
};

const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
const src = readFileSync("src/core/scrubValue.ts", "utf8");

ok("版本已到 1.4.5 以上", atLeast(pkg.version, "1.4.5"));
ok("表达式不走 eval", !/\beval\s*\(/.test(src));
ok("120/2 = 60", evalExpr("120/2") === 60);
ok("30+5 = 35", evalExpr("30+5") === 35);
ok("括号优先 (2+3)*4 = 20", evalExpr("(2+3)*4") === 20);
ok("一元负号 -8+3 = -5", evalExpr("-8+3") === -5);
ok("全角数字 １２*２ = 24", evalExpr("１２*２") === 24);
ok("中文乘号 6×7 = 42", evalExpr("6×7") === 42);
ok("中文除号 84÷4 = 21", evalExpr("84÷4") === 21);
ok("空格容错 1 0 + 5 = 15", evalExpr("1 0 + 5") === 15);
ok("除零拒绝", evalExpr("10/0") === null);
ok("括号不闭合拒绝", evalExpr("(2+3") === null);
ok("纯数字不当作表达式", evalExpr("42") === null);
ok("非法字符拒绝", evalExpr("2+abc") === null);
ok("commitScrub 走表达式", commitScrub("120/2", { min: -400, max: 400, step: 1 }) === 60);
ok("commitScrub 仍夹紧", commitScrub("500*2", { min: -400, max: 400, step: 1 }) === 400);
ok("commitScrub 纯数字照旧", commitScrub("45", { min: 0, max: 180, step: 1 }) === 45);
ok("状态栏版本同步", readFileSync("src/ui/EditorShell.tsx", "utf8").includes(JSON.parse(readFileSync("package.json", "utf8")).version));

console.log(`\nPASS=${pass} FAIL=${fail}`);
process.exit(fail === 0 ? 0 : 1);
