/**
 * 第一百三十九批真机验收：数值框 100% 可擦（投影偏移 / 缩放百分比 / 查找区间）。
 * 端口 9970。
 */
import fs from "node:fs";
import path from "node:path";

const PORT = Number(process.env.CDP_PORT || 9970);
const outDir = path.resolve("docs/shots");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  const page = list.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
  if (!page) throw new Error("没找到可调试页面");
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let seq = 0;
  const pending = new Map();
  const errors = [];
  const watchdog = setTimeout(() => { console.error("FATAL 超时"); process.exit(1); }, 150000);

  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    if (msg.method === "Runtime.exceptionThrown") errors.push(msg.params.exceptionDetails.text);
    if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") {
      errors.push(msg.params.args.map((a) => a.value ?? a.description).join(" "));
    }
  };
  const send = (method, params = {}) => new Promise((resolve) => {
    const id = ++seq;
    pending.set(id, (m) => resolve(m.result ?? {}));
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expr) => {
    const res = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
    return res.result?.value;
  };
  const waitFor = async (expr, timeout = 20000) => {
    const end = Date.now() + timeout;
    while (Date.now() < end) { if (await evaluate(expr)) return true; await sleep(220); }
    throw new Error("等待超时: " + expr);
  };
  const shot = async (name) => {
    const res = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
    fs.mkdirSync(outDir, { recursive: true });
    const file = path.join(outDir, name);
    fs.writeFileSync(file, Buffer.from(res.data, "base64"));
    console.log("screenshot", file, fs.statSync(file).size);
  };
  let fails = 0;
  const check = (cond, msg, extra = "") => {
    if (cond) console.log("PASS", msg);
    else { fails++; console.log("FAIL", msg, extra); }
  };
  const mouse = async (type, x, y, buttons = 0) => {
    await send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons, clickCount: 1 });
    await sleep(45);
  };
  const key = async (keyName, vk, code) => {
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    await sleep(160);
  };
  const boxOf = (id) => evaluate(`(() => { const i=document.getElementById('${id}'); if(!i) return null; const r=i.getBoundingClientRect(); return { x: Math.round(r.x+r.width/2), y: Math.round(r.y+r.height/2) }; })()`);
  const valOf = (id) => evaluate(`(() => { const i=document.getElementById('${id}'); return i ? i.value : null; })()`);
  const cursorOf = (id) => evaluate(`(() => { const i=document.getElementById('${id}'); if(!i) return ''; return getComputedStyle(i).cursor; })()`);

  await send("Runtime.enable");
  await waitFor("document.querySelectorAll('.create-actions .btn-primary').length > 0", 25000);
  await evaluate("document.querySelector('.create-actions .btn-primary').click()");
  await waitFor("document.querySelectorAll('.editor .cv-canvas').length > 0", 25000);
  await sleep(700);
  check((await evaluate("document.querySelector('.status-ver')?.textContent.trim()")) === "Vexa 1.3.9", "状态栏版本 1.3.9");

  const bd = await evaluate("(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y) }; })()");
  const view = await evaluate("JSON.parse(document.querySelector('.cv-wrap').dataset.view || '{\"zoom\":1,\"panX\":0,\"panY\":0}')");
  const scr = (x, y) => [Math.round(bd.x + x * view.zoom + view.panX), Math.round(bd.y + y * view.zoom + view.panY)];
  await key("m", 77, "KeyM");
  await mouse("mouseMoved", ...scr(400, 300), 0);
  await mouse("mousePressed", ...scr(400, 300), 1);
  for (let i = 1; i <= 8; i++) await mouse("mouseMoved", ...scr(400 + 48 * i, 300 + 30 * i), 1);
  await mouse("mouseReleased", ...scr(784, 540), 0);
  await sleep(400);

  // 效果 > 风格化 > 投影
  await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find(x=>x.textContent.trim()==='效果'); b && b.click(); })()`);
  await sleep(300);
  await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item')].find(x=>x.textContent.includes('投影')); it && it.click(); })()`);
  await waitFor("!!document.getElementById('fx-dx')", 10000);
  await sleep(350);

  check((await cursorOf("fx-dx")) === "ew-resize", "投影水平偏移光标是 ew-resize", await cursorOf("fx-dx"));
  const start = Number(await valOf("fx-dx"));
  let b = await boxOf("fx-dx");
  await mouse("mouseMoved", b.x, b.y, 0);
  await mouse("mousePressed", b.x, b.y, 1);
  for (let i = 1; i <= 6; i++) await mouse("mouseMoved", b.x + 6 * i, b.y, 1);
  await mouse("mouseReleased", b.x + 36, b.y, 0);
  await sleep(300);
  check(Math.abs(Number(await valOf("fx-dx")) - (start + 90)) <= 3, "投影水平偏移拖动 36px 走 90（800 跨度 → 2.5/px）", `${start}→${await valOf("fx-dx")}`);

  // 垂直偏移 Tab 过去也能拖
  await evaluate(`(() => { const i=document.getElementById('fx-dx'); i && i.blur(); })()`);
  b = await boxOf("fx-dy");
  const startY = Number(await valOf("fx-dy"));
  await mouse("mouseMoved", b.x, b.y, 0);
  await mouse("mousePressed", b.x, b.y, 1);
  for (let i = 1; i <= 5; i++) await mouse("mouseMoved", b.x + 5 * i, b.y, 1);
  await mouse("mouseReleased", b.x + 25, b.y, 0);
  await sleep(300);
  check(Math.abs(Number(await valOf("fx-dy")) - (startY + 62)) <= 4, "投影垂直偏移也能拖 62", `${startY}→${await valOf("fx-dy")}`);
  await shot("b139-fx-scrub.png");

  await evaluate("document.querySelector('.win-close')?.click()");
  await waitFor("document.querySelectorAll('.win').length === 0", 8000);
  await sleep(300);

  // 查找窗的宽/高区间现在也有界
  await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find(x=>x.textContent.trim()==='选择'); b && b.click(); })()`);
  await sleep(300);
  await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop .menu-item')].find(x=>x.textContent.includes('查找')); it && it.click(); })()`);
  await sleep(600);
  const hasFind = await evaluate("!!document.getElementById('fd-minw')");
  check(hasFind, "查找窗宽区间框存在");
  if (hasFind) {
    check((await cursorOf("fd-minw")) === "ew-resize", "查找宽下限可擦", await cursorOf("fd-minw"));
    b = await boxOf("fd-minw");
    await mouse("mouseMoved", b.x, b.y, 0);
    await mouse("mousePressed", b.x, b.y, 1);
    for (let i = 1; i <= 5; i++) await mouse("mouseMoved", b.x + 5 * i, b.y, 1);
    await mouse("mouseReleased", b.x + 25, b.y, 0);
    await sleep(280);
    check(Number(await valOf("fd-minw")) >= 2, "查找宽下限拖动有值", await valOf("fd-minw"));
    await shot("b139-find-scrub.png");
    await evaluate("document.querySelector('.win-close')?.click()");
    await waitFor("document.querySelectorAll('.win').length === 0", 8000);
    await sleep(300);
  }

  check(errors.length === 0, "无运行时异常", errors.slice(0, 2).join(" | "));
  await shot("b139-final.png");

  console.log(`\nFAILED=${fails}`);
  clearTimeout(watchdog);
  ws.close();
  process.exit(fails === 0 ? 0 : 1);
}

main().catch((e) => { console.error("FATAL", e); process.exit(1); });
