/** 第一百一十五批冒烟：叠印预览（正片叠底合成、亮度、重叠压暗量、文案）。 */
import {
  multiplyChannel,
  multiplyColors,
  overprintComposite,
  overprintDrop,
  overprintHint,
  overprintLabel,
  relativeLum,
} from "../src/core/viewmode";

let pass = 0;
const ok = (name: string, cond: boolean, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"} ${name}${extra ? ` (${extra})` : ""}`);
  if (cond) pass++;
  else process.exitCode = 1;
};

// 合成模式
ok("开启返回 multiply", overprintComposite(true) === "multiply");
ok("关闭返回 source-over", overprintComposite(false) === "source-over");

// 单通道
ok("全白不变", multiplyChannel(255, 255) === 255);
ok("遇白不变", multiplyChannel(120, 255) === 120);
ok("遇黑成黑", multiplyChannel(120, 0) === 0);
ok("半强度约 60", multiplyChannel(120, 128) === 60, String(multiplyChannel(120, 128)));
ok("越界上夹", multiplyChannel(400, 255) === 255);
ok("越界下夹", multiplyChannel(-20, 255) === 0);
ok("小数四舍五入", multiplyChannel(10.4, 255) === 10);

// 三通道
ok("同色压暗", multiplyColors([200, 200, 200], [128, 128, 128]).join(",") === "100,100,100");
ok("白底保持", multiplyColors([12, 34, 56], [255, 255, 255]).join(",") === "12,34,56");
ok("黑层归零", multiplyColors([12, 34, 56], [0, 0, 0]).join(",") === "0,0,0");
ok("缺通道按 0", multiplyColors([100], [100]).join(",") === "39,0,0");

// 亮度
ok("白亮度 255", relativeLum([255, 255, 255]) === 255);
ok("黑亮度 0", relativeLum([0, 0, 0]) === 0);
ok("绿的权重最高", relativeLum([0, 255, 0]) > relativeLum([255, 0, 0]));
ok("亮度取整", Number.isInteger(relativeLum([10, 20, 30])));

// 重叠压暗量
const drop = overprintDrop([200, 60, 60], [60, 60, 200]);
ok("重叠确实变暗", drop > 20, String(drop));
ok("与白叠加不暗", overprintDrop([200, 60, 60], [255, 255, 255]) <= 1, String(overprintDrop([200, 60, 60], [255, 255, 255])));
ok("与黑叠加变黑", overprintDrop([200, 60, 60], [0, 0, 0]) > 90, String(overprintDrop([200, 60, 60], [0, 0, 0])));

// 文案
ok("开启文案", overprintLabel(true).includes("叠印"));
ok("关闭文案", overprintLabel(false) === "正常显示");
ok("开启提示写不影响导出", overprintHint(true).includes("不影响导出"));
ok("关闭提示", overprintHint(false) === "已回到正常显示");

console.log(`\n${pass} 项通过`);
