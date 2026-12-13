/**
 * 第一百六十三批真机验收：界面上的解释性废话已清空。端口 9991。
 */
import fs from "node:fs";
import path from "node:path";

const PORT = Number(process.env.CDP_PORT || 9991);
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
  const watchdog = setTimeout(() => { console.error("FATAL 超时"); process.exit(1); }, 180000);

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
  const keyDown = (keyName, vk, code) => send("Input.dispatchKeyEvent", { type: "keyDown", key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
  const keyUp = (keyName, vk, code) => send("Input.dispatchKeyEvent", { type: "keyUp", key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
  const key = async (keyName, vk, code) => { await keyDown(keyName, vk, code); await keyUp(keyName, vk, code); await sleep(160); };

  await send("Runtime.enable");
  await waitFor("document.querySelectorAll('.create-actions .btn-primary').length > 0", 25000);
  await sleep(300);
  check((await evaluate("document.body.innerText")).includes("还没有最近工程") , "最近工程空态没写操作说明");
  const card = await evaluate(`(() => {
    const c = document.querySelector('.chip');
    if (!c) return null;
    const g = c.querySelector('.chip-glyph');
    const n = c.querySelector('.chip-note');
    const cr = c.getBoundingClientRect();
    const gr = g.getBoundingClientRect();
    return { cardH: Math.round(cr.height), glyphH: Math.round(gr.height), glyphW: Math.round(gr.width), note: n.textContent.trim(), tiny: [...document.querySelectorAll('.chip')].every((x) => x.getBoundingClientRect().height >= 60) };
  })()`);
  check(!!card && card.cardH >= 60 && card.tiny, "新建预设卡片是整块卡（未塌成一条）", card ? String(card.cardH) : "null");
  check(!!card && card.glyphH >= 12 && card.glyphW > 0, "预设卡片有比例图形", card ? card.glyphW + "x" + card.glyphH : "null");
  check(!!card && /×/.test(card.note), "预设卡片保留尺寸说明", card ? card.note : "null");
  await shot("b164-start.png");

  await evaluate("document.querySelector('.create-actions .btn-primary').click()");
  await waitFor("document.querySelectorAll('.editor .cv-canvas').length > 0", 25000);
  await sleep(800);
  check(/^Vexa 1\.\d+\.\d+$/.test((await evaluate("document.querySelector('.status-ver')?.textContent.trim()")) || ""), "状态栏版本");

  const body = await evaluate("document.body.innerText");
  check(!body.includes("拖出形状开始"), "空白画板不再写快捷键说明");
  check((await evaluate("!document.querySelector('.opt-hint')")) === true, "选项栏没有说明文字");
  await shot("b164-editor.png");

  // 投影弹窗：原来那行「阴影取对象合并后的轮廓…」已经没了
  const bd = await evaluate("(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y) }; })()");
  const view = await evaluate("JSON.parse(document.querySelector('.cv-wrap').dataset.view || '{\"zoom\":1,\"panX\":0,\"panY\":0}')");
  const scr = (x, y) => [Math.round(bd.x + x * view.zoom + view.panX), Math.round(bd.y + y * view.zoom + view.panY)];
  await key("m", 77, "KeyM");
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: scr(400, 300)[0], y: scr(400, 300)[1] });
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: scr(400, 300)[0], y: scr(400, 300)[1], button: "left", buttons: 1, clickCount: 1 });
  for (let i = 1; i <= 8; i++) {
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: scr(400 + 38 * i, 300 + 30 * i)[0], y: scr(400 + 38 * i, 300 + 30 * i)[1], button: "left", buttons: 1 });
    await sleep(30);
  }
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: scr(704, 540)[0], y: scr(704, 540)[1], button: "left", buttons: 0, clickCount: 1 });
  await sleep(400);

  await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find(x=>x.textContent.trim()==='效果'); b && b.click(); })()`);
  await sleep(300);
  await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item')].find(x=>x.textContent.includes('投影')); it && it.click(); })()`);
  await waitFor("!!document.getElementById('fx-dy')", 10000);
  await sleep(350);
  const dlg = await evaluate("(() => { const w = document.querySelector('.effect-modal'); return w ? { text: w.innerText, h: w.getBoundingClientRect().height } : null; })()");
  check(!!dlg && !dlg.text.includes("阴影取对象"), "投影弹窗没有解释段", dlg ? dlg.text.slice(0, 40) : "null");
  check(dlg && dlg.h < 620, "弹窗没有被留白撑高", String(dlg?.h));
  await shot("b164-effect.png");
  await evaluate("document.querySelector('.win-close')?.click()");
  await sleep(400);

  // 设置：说明副标题已经去掉
  await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find(x=>x.textContent.trim()==='帮助'); b && b.click(); })()`);
  await sleep(250);
  await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-item')].find(x=>x.textContent.includes('偏好')||x.textContent.includes('设置')); it && it.click(); })()`);
  await sleep(600);
  const setTxt = await evaluate("document.querySelector('.settings-modal, .settings-win')?.innerText || ''");
  check(!setTxt.includes("浅色适合印刷校对"), "设置项没有解释副标题", setTxt.slice(0, 40));
  await shot("b164-settings.png");

  await sleep(200);
  check(errors.length === 0, "无运行时异常", errors.slice(0, 2).join(" | "));
  console.log(`\nFAILED=${fails}`);
  clearTimeout(watchdog);
  ws.close();
  process.exit(fails === 0 ? 0 : 1);
}

main().catch((e) => { console.error("FATAL", e); process.exit(1); });
