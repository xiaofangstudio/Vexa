/**
 * 第一百四十三批真机验收：输入法组合期保护 + 全角清洗。端口 9974。
 */
import fs from "node:fs";
import path from "node:path";

const PORT = Number(process.env.CDP_PORT || 9974);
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
  const cssOf = (id, prop) => evaluate(`(() => { const i=document.getElementById('${id}'); return i ? getComputedStyle(i)['${prop}'] : ''; })()`);

  await send("Runtime.enable");
  await waitFor("document.querySelectorAll('.create-actions .btn-primary').length > 0", 25000);
  await evaluate("document.querySelector('.create-actions .btn-primary').click()");
  await waitFor("document.querySelectorAll('.editor .cv-canvas').length > 0", 25000);
  await sleep(700);
  check((await evaluate("document.querySelector('.status-ver')?.textContent.trim()")) === "Vexa 1.4.3", "状态栏版本 1.4.3");

  const bd = await evaluate("(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y) }; })()");
  const view = await evaluate("JSON.parse(document.querySelector('.cv-wrap').dataset.view || '{\"zoom\":1,\"panX\":0,\"panY\":0}')");
  const scr = (x, y) => [Math.round(bd.x + x * view.zoom + view.panX), Math.round(bd.y + y * view.zoom + view.panY)];
  await key("m", 77, "KeyM");
  await mouse("mouseMoved", ...scr(400, 300), 0);
  await mouse("mousePressed", ...scr(400, 300), 1);
  for (let i = 1; i <= 8; i++) await mouse("mouseMoved", ...scr(400 + 48 * i, 300 + 30 * i), 1);
  await mouse("mouseReleased", ...scr(784, 540), 0);
  await sleep(400);

  // 效果 > 艺术效果 > 木刻…（内含 type=text 的 co-levels-num 擦洗框）
  await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find(x=>x.textContent.trim()==='效果'); b && b.click(); })()`);
  await sleep(320);
  const artBox = await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item')].find(x=>x.textContent.includes('艺术效果')); if(!it) return null; const r=it.getBoundingClientRect(); return { x: Math.round(r.x+r.width/2), y: Math.round(r.y+r.height/2) }; })()`);
  if (!artBox) throw new Error("找不到艺术效果菜单项");
  await mouse("mouseMoved", artBox.x, artBox.y, 0);
  await sleep(420);
  const woodBox = await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-sub .menu-item')].find(x=>x.textContent.includes('木刻')); if(!it) return null; const r=it.getBoundingClientRect(); return { x: Math.round(r.x+r.width/2), y: Math.round(r.y+r.height/2) }; })()`);
  if (!woodBox) throw new Error("找不到木刻子项");
  await mouse("mouseMoved", woodBox.x, woodBox.y, 0);
  await mouse("mousePressed", woodBox.x, woodBox.y, 1);
  await mouse("mouseReleased", woodBox.x, woodBox.y, 0);
  await waitFor("!!document.getElementById('co-levels-num')", 10000);
  await sleep(350);

  const b = await boxOf("co-levels-num");
  await mouse("mouseMoved", b.x, b.y, 0);
  await mouse("mousePressed", b.x, b.y, 1);
  await mouse("mouseReleased", b.x, b.y, 0);
  await sleep(260);

  const val = () => evaluate("document.getElementById('co-levels-num').value");
  const startVal = await val();
  check(startVal.length > 0, "木刻级别框可聚焦", startVal);

  // 组合期按键不接管：合成 keydown 带 isComposing，值必须不动
  const frozen = await evaluate(`(() => {
    const el = document.getElementById('co-levels-num');
    const before = el.value;
    const ev = new KeyboardEvent('keydown', { key: 'ArrowUp', code: 'ArrowUp', windowsVirtualKeyCode: 38, bubbles: true, cancelable: true });
    Object.defineProperty(ev, 'isComposing', { value: true });
    el.dispatchEvent(ev);
    return { before, after: el.value };
  })()`);
  check(frozen.before === frozen.after, "输入法组合中 ↑ 不改值", `${frozen.before} → ${frozen.after}`);

  // 组合结束清洗：全角「１２」应落成 12
  const cleaned = await evaluate(`(() => {
    const el = document.getElementById('co-levels-num');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(el, '\uFF15');
    el.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '\uFF15' }));
    return el.value;
  })()`);
  check(cleaned === "5", "组合结束把全角 ５ 洗成 5", cleaned);
  await shot("b143-ime.png");

  // 离焦落值：状态与字段一致
  await key("Tab", 9, "Tab");
  await sleep(260);
  const afterBlur = await val();
  check(afterBlur === "5", "离焦后级别稳定在 5", afterBlur);

  await evaluate("document.querySelector('.win-close')?.click()");
  await waitFor("document.querySelectorAll('.win').length === 0", 8000);
  await sleep(300);
  check(errors.length === 0, "无运行时异常", errors.slice(0, 2).join(" | "));
  await shot("b143-final.png");
  console.log(`\nFAILED=${fails}`);
  clearTimeout(watchdog);
  ws.close();
  process.exit(fails === 0 ? 0 : 1);
}

main().catch((e) => { console.error("FATAL", e); process.exit(1); });
