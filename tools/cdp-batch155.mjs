/**
 * 第一百五十五批真机验收：磁吸零点。端口 9986。
 */
import fs from "node:fs";
import path from "node:path";

const PORT = Number(process.env.CDP_PORT || 9986);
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
  const valOf = (id) => evaluate(`Number((document.getElementById('${id}')||{}).value)`);

  await send("Runtime.enable");
  await waitFor("document.querySelectorAll('.create-actions .btn-primary').length > 0", 25000);
  await evaluate("document.querySelector('.create-actions .btn-primary').click()");
  await waitFor("document.querySelectorAll('.editor .cv-canvas').length > 0", 25000);
  await sleep(700);
  check((await evaluate("document.querySelector('.status-ver')?.textContent.trim()")) === "Vexa 1.5.5", "状态栏版本 1.5.5");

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

  // 先把垂直偏移设成 6，和之前几批一致
  await evaluate(`(() => { const el=document.getElementById('fx-dy'); el.focus(); el.value='6'; el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); el.blur(); return el.value; })()`);
  await sleep(200);
  const b = await boxOf("fx-dy");
  check((await valOf("fx-dy")) === 6, "起点为 6");

  // 慢拖经过 0：每步 1px、间隔 120ms
  await mouse("mouseMoved", b.x, b.y, 0);
  await mouse("mousePressed", b.x, b.y, 1);
  let hitZero = false;
  for (let i = 1; i <= 12; i++) {
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: b.x - i, y: b.y, button: "left", buttons: 1, clickCount: 1 });
    await sleep(120);
    const v = await valOf("fx-dy");
    if (v === 0) {
      hitZero = true;
      await shot("b155-zero.png");
      break;
    }
  }
  check(hitZero, "擦过 0 时精确落在 0");

  const at = await valOf("fx-dy");
  await mouse("mouseReleased", b.x - 12, b.y, 0);
  await sleep(250);
  check(at === 0, "松手后仍是干净的 0", at);

  // 继续往负走，确认磁吸不会粘住
  await mouse("mouseMoved", b.x, b.y, 0);
  await mouse("mousePressed", b.x, b.y, 1);
  for (let i = 1; i <= 10; i++) {
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: b.x - 2 * i, y: b.y, button: "left", buttons: 1, clickCount: 1 });
    await sleep(120);
  }
  await sleep(150);
  const neg = await valOf("fx-dy");
  check(neg < 0, "磁吸不粘手，可继续拖到负值", neg);
  await shot("b155-neg.png");
  await mouse("mouseReleased", b.x - 20, b.y, 0);
  await sleep(250);

  await evaluate("document.querySelector('.win-close')?.click()");
  await waitFor("document.querySelectorAll('.win').length === 0", 8000);
  await sleep(300);
  check(errors.length === 0, "无运行时异常", errors.slice(0, 2).join(" | "));
  await shot("b155-final.png");
  console.log(`\nFAILED=${fails}`);
  clearTimeout(watchdog);
  ws.close();
  process.exit(fails === 0 ? 0 : 1);
}

main().catch((e) => { console.error("FATAL", e); process.exit(1); });
