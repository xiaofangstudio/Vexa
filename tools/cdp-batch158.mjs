/**
 * 第一百五十七～一百五十八批真机验收：气泡跟随指针 + Alt 单击回退。端口 9988。
 */
import fs from "node:fs";
import path from "node:path";

const PORT = Number(process.env.CDP_PORT || 9988);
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
  const mouse = async (type, x, y, buttons = 0, modifiers = 0) => {
    await send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons, clickCount: 1, modifiers });
    await sleep(45);
  };
  const key = async (keyName, vk, code) => {
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    await sleep(160);
  };
  const boxOf = (id) => evaluate(`(() => { const i=document.getElementById('${id}'); if(!i) return null; const r=i.getBoundingClientRect(); return { x: Math.round(r.x+r.width/2), y: Math.round(r.y+r.height/2) }; })()`);
  const valOf = (id) => evaluate(`Number((document.getElementById('${id}')||{}).value)`);
  const tipInfo = () => evaluate("(() => { const t=document.querySelector('.scrub-tip'); if(!t) return 'none'; const r=t.getBoundingClientRect(); return JSON.stringify({on:t.classList.contains('is-on'), x:Math.round(r.x+r.width/2), y:Math.round(r.y+r.height/2), text:t.textContent}); })()");

  await send("Runtime.enable");
  await waitFor("document.querySelectorAll('.create-actions .btn-primary').length > 0", 25000);
  await evaluate("document.querySelector('.create-actions .btn-primary').click()");
  await waitFor("document.querySelectorAll('.editor .cv-canvas').length > 0", 25000);
  await sleep(700);
  check((await evaluate("document.querySelector('.status-ver')?.textContent.trim()")) === "Vexa 1.5.8", "状态栏版本 1.5.8");

  const bd = await evaluate("(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y) }; })()");
  const view = await evaluate("JSON.parse(document.querySelector('.cv-wrap').dataset.view || '{\"zoom\":1,\"panX\":0,\"panY\":0}')");
  const scr = (x, y) => [Math.round(bd.x + x * view.zoom + view.panX), Math.round(bd.y + y * view.zoom + view.panY)];
  await key("m", 77, "KeyM");
  await mouse("mouseMoved", ...scr(400, 300), 0);
  await mouse("mousePressed", ...scr(400, 300), 1);
  for (let i = 1; i <= 8; i++) await mouse("mouseMoved", ...scr(400 + 48 * i, 300 + 30 * i), 1);
  await mouse("mouseReleased", ...scr(784, 540), 0);
  await sleep(400);

  await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find(x=>x.textContent.trim()==='效果'); b && b.click(); })()`);
  await sleep(300);
  await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item')].find(x=>x.textContent.includes('投影')); it && it.click(); })()`);
  await waitFor("!!document.getElementById('fx-dy')", 10000);
  await sleep(350);

  const start = await valOf("fx-dy");
  const b = await boxOf("fx-dy");

  // 拖动 60px，看气泡是否贴着指针（而不是贴在字段上方）
  await mouse("mouseMoved", b.x, b.y, 0);
  await mouse("mousePressed", b.x, b.y, 1);
  for (let i = 1; i <= 10; i++) await mouse("mouseMoved", b.x + 6 * i, b.y, 1);
  await sleep(200);
  const mouseAt = { x: b.x + 60, y: b.y };
  const tip = JSON.parse(await tipInfo());
  const dist = Math.hypot(tip.x - mouseAt.x, tip.y - mouseAt.y);
  check(tip.on === true, "拖动中气泡可见");
  check(dist < 140, "气泡跟着指针走", `dist=${Math.round(dist)} tip=${tip.x},${tip.y}`);
  await shot("b158-follow.png");
  await mouse("mouseReleased", b.x + 60, b.y, 0);
  await sleep(300);
  const dragged = await valOf("fx-dy");
  check(dragged !== start, "拖动已改值", `${start} → ${dragged}`);

  // Alt+单击回退
  const b2 = await boxOf("fx-dy");
  await mouse("mouseMoved", b2.x, b2.y, 0, 1);
  await mouse("mousePressed", b2.x, b2.y, 1, 1);
  await mouse("mouseReleased", b2.x, b2.y, 0, 1);
  await sleep(300);
  const restored = await valOf("fx-dy");
  const tip2 = JSON.parse(await tipInfo());
  check(restored === start, "Alt+单击回到上一格", `${dragged} → ${restored}`);
  check(tip2.on === true, "回退后给一句提示", tip2.text);
  await shot("b158-restore.png");

  await sleep(1200);
  const tip3 = JSON.parse(await tipInfo());
  check(tip3.on === false, "1s 后提示收起");

  await evaluate("document.querySelector('.win-close')?.click()");
  await waitFor("document.querySelectorAll('.win').length === 0", 8000);
  await sleep(300);
  check(errors.length === 0, "无运行时异常", errors.slice(0, 2).join(" | "));
  await shot("b158-final.png");
  console.log(`\nFAILED=${fails}`);
  clearTimeout(watchdog);
  ws.close();
  process.exit(fails === 0 ? 0 : 1);
}

main().catch((e) => { console.error("FATAL", e); process.exit(1); });
