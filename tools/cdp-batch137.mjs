/**
 * 第一百三十七批真机验收：擦洗气泡单位后缀 + 拖动中 Esc 回滚。
 * 端口 9968。
 */
import fs from "node:fs";
import path from "node:path";

const PORT = Number(process.env.CDP_PORT || 9968);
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
    await sleep(40);
  };
  const key = async (keyName, vk, code, modifiers = 0) => {
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await sleep(160);
  };
  const F = "document.getElementById('sc-angle-num')";
  const fv = () => evaluate(`(() => { const i=${F}; return i ? i.value : null; })()`);
  const fbox = () => evaluate(`(() => { const i=${F}; if(!i) return null; const r=i.getBoundingClientRect(); return { x: Math.round(r.x+r.width/2), y: Math.round(r.y+r.height/2) }; })()`);
  const tipText = () => evaluate("(() => { const t=document.querySelector('.scrub-tip'); return t && t.classList.contains('is-on') ? t.textContent.trim() : ''; })()");

  await send("Runtime.enable");
  await waitFor("document.querySelectorAll('.create-actions .btn-primary').length > 0", 25000);
  await evaluate("document.querySelector('.create-actions .btn-primary').click()");
  await waitFor("document.querySelectorAll('.editor .cv-canvas').length > 0", 25000);
  await sleep(700);
  check((await evaluate("document.querySelector('.status-ver')?.textContent.trim()")) === "Vexa 1.3.7", "状态栏版本 1.3.7");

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
  await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item')].find(x=>x.textContent.includes('风格化')); it && it.dispatchEvent(new MouseEvent('mouseenter',{bubbles:true})); it && it.click(); })()`);
  await sleep(400);
  await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-sub .menu-item')].find(x=>x.textContent.includes('涂抹')); it && it.click(); })()`);
  await waitFor(`!!${F}`, 10000);
  await sleep(350);

  const start = Number(await fv());
  const b = await fbox();

  // 1. 拖动中出现气泡且带 °
  await mouse("mouseMoved", b.x, b.y, 0);
  await mouse("mousePressed", b.x, b.y, 1);
  for (let i = 1; i <= 8; i++) await mouse("mouseMoved", b.x + 8 * i, b.y, 1);
  await sleep(220);
  const tipOnDrag = await tipText();
  check(/°/.test(tipOnDrag), "气泡主行带角度单位 °", tipOnDrag);
  check(/范围\s*-?\d*\.?\d*\s*–\s*180/.test(tipOnDrag), "气泡副行仍是范围", tipOnDrag);
  const midVal = Number(await fv());
  check(midVal > start, "拖动中数值已在涨", `${start}→${midVal}`);
  await shot("b137-unit-tip.png");

  // 2. 拖动中 Esc 回滚
  await key("Escape", 27, "Escape");
  await sleep(200);
  const afterEsc = Number(await fv());
  check(afterEsc === start, "拖动中 Esc 回滚到起始值", `${midVal}→${afterEsc}（起始 ${start}）`);
  check((await tipText()) === "", "回滚后气泡收起");
  await mouse("mouseReleased", b.x + 64, b.y, 0);
  await sleep(200);
  check(Number(await fv()) === start, "松手后也没有把拖动值落下去", await fv());
  check((await evaluate("document.body.classList.contains('scrub-dragging')")) === false, "整页拖动光标已复位");
  await shot("b137-esc-rollback.png");

  // 3. 正常拖动不受影响
  await mouse("mouseMoved", b.x, b.y, 0);
  await mouse("mousePressed", b.x, b.y, 1);
  for (let i = 1; i <= 6; i++) await mouse("mouseMoved", b.x + 6 * i, b.y, 1);
  await mouse("mouseReleased", b.x + 36, b.y, 0);
  await sleep(300);
  check(Number(await fv()) === start + 36, "普通拖动仍走满 36", `${start}→${await fv()}`);

  await evaluate("document.querySelector('.win-close')?.click()");
  await waitFor("document.querySelectorAll('.win').length === 0", 8000);
  await sleep(400);
  check(errors.length === 0, "无运行时异常", errors.slice(0, 2).join(" | "));
  await shot("b137-final.png");

  console.log(`\nFAILED=${fails}`);
  clearTimeout(watchdog);
  ws.close();
  process.exit(fails === 0 ? 0 : 1);
}

main().catch((e) => { console.error("FATAL", e); process.exit(1); });
