/**
 * 第一百三十六批真机验收：Tab 链式编辑数值框。
 * 端口 9967。窗口 1600×1000，走「效果 > 风格化 > 涂抹」弹窗里的四个数值框。
 */
import fs from "node:fs";
import path from "node:path";

const PORT = Number(process.env.CDP_PORT || 9967);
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
  const watchdog = setTimeout(() => {
    console.error("FATAL 超时");
    process.exit(1);
  }, 150000);

  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
    if (msg.method === "Runtime.exceptionThrown") errors.push(msg.params.exceptionDetails.text);
    if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") {
      errors.push(msg.params.args.map((a) => a.value ?? a.description).join(" "));
    }
  };
  const send = (method, params = {}) =>
    new Promise((resolve) => {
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
  const click = async (x, y) => {
    await mouse("mouseMoved", x, y, 0);
    await mouse("mousePressed", x, y, 1);
    await mouse("mouseReleased", x, y, 0);
    await sleep(200);
  };
  const key = async (keyName, vk, code, modifiers = 0) => {
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await sleep(170);
  };
  const typeInto = async (text) => { await send("Input.insertText", { text }); await sleep(170); };

  const IDS = ["sc-angle-num", "sc-overlap-num", "sc-variation-num", "sc-width-num"];
  const activeId = () => evaluate("document.activeElement && document.activeElement.id || ''");
  const val = (id) => evaluate(`(() => { const i=document.getElementById('${id}'); return i ? i.value : null; })()`);
  const boxOf = (id) => evaluate(`(() => { const i=document.getElementById('${id}'); if(!i) return null; const r=i.getBoundingClientRect(); return { x: Math.round(r.x+r.width/2), y: Math.round(r.y+r.height/2) }; })()`);

  await send("Runtime.enable");
  await waitFor("document.querySelectorAll('.create-actions .btn-primary').length > 0", 25000);
  await evaluate("document.querySelector('.create-actions .btn-primary').click()");
  await waitFor("document.querySelectorAll('.editor .cv-canvas').length > 0", 25000);
  await sleep(700);
  check((await evaluate("document.querySelector('.status-ver')?.textContent.trim()")) === "Vexa 1.3.6", "状态栏版本 1.3.6");

  // 画个矩形让效果有对象
  const bd = await evaluate("(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y) }; })()");
  const view = await evaluate("JSON.parse(document.querySelector('.cv-wrap').dataset.view || '{\"zoom\":1,\"panX\":0,\"panY\":0}')");
  const scr = (x, y) => [Math.round(bd.x + x * view.zoom + view.panX), Math.round(bd.y + y * view.zoom + view.panY)];
  await key("m", 77, "KeyM");
  await mouse("mouseMoved", ...scr(400, 300), 0);
  await mouse("mousePressed", ...scr(400, 300), 1);
  for (let i = 1; i <= 8; i++) await mouse("mouseMoved", ...scr(400 + 48 * i, 300 + 30 * i), 1);
  await mouse("mouseReleased", ...scr(784, 540), 0);
  await sleep(400);

  // 打开「效果 > 风格化 > 涂抹」
  await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find(x=>x.textContent.trim()==='效果'); b && b.click(); })()`);
  await sleep(300);
  await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item')].find(x=>x.textContent.includes('风格化')); it && it.dispatchEvent(new MouseEvent('mouseenter',{bubbles:true})); it && it.click(); })()`);
  await sleep(400);
  await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-sub .menu-item')].find(x=>x.textContent.includes('涂抹')); it && it.click(); })()`);
  await waitFor("!!document.getElementById('sc-angle-num')", 10000);
  await sleep(350);

  const present = await evaluate(`(() => ${JSON.stringify(IDS)}.filter((id) => !!document.getElementById(id)).length)()`);
  check(present === 4, "涂抹弹窗四个数值框都在", String(present));

  // 1. 点角度格 → 键入 45 → Tab：落值 45，焦点进重叠格
  let b = await boxOf("sc-angle-num");
  await click(b.x, b.y);
  check((await activeId()) === "sc-angle-num", "单击角度框即聚焦", await activeId());
  await typeInto("45");
  await key("Tab", 9, "Tab");
  check((await val("sc-angle-num")) === "45", "Tab 前把 45 落值", await val("sc-angle-num"));
  check((await activeId()) === "sc-overlap-num", "Tab 推进到路径重叠", await activeId());

  // 2. Tab 继续推进到变化、Shift+Tab 回退
  await key("Tab", 9, "Tab");
  check((await activeId()) === "sc-variation-num", "再 Tab 到变化", await activeId());
  await key("Tab", 9, "Tab");
  check((await activeId()) === "sc-width-num", "再 Tab 到描边宽度", await activeId());
  await key("Tab", 9, "Tab");
  check((await activeId()) === "sc-angle-num", "Tab 到底回环到角度", await activeId());
  await key("Tab", 9, "Tab", 8);
  check((await activeId()) === "sc-width-num", "Shift+Tab 反向回退", await activeId());

  // 3. 焦点格可直接键入、Tab 落值（截图留证据）
  await click((await boxOf("sc-width-num")).x, (await boxOf("sc-width-num")).y);
  await typeInto("3");
  await shot("b136-tab-chain.png");
  await key("Tab", 9, "Tab");
  check((await val("sc-width-num")) === "3", "键入 3 后 Tab 落值 3", await val("sc-width-num"));

  // 4. 越界键入在 Tab 时被夹紧
  await click((await boxOf("sc-angle-num")).x, (await boxOf("sc-angle-num")).y);
  await typeInto("999");
  await key("Tab", 9, "Tab");
  check((await val("sc-angle-num")) === "180", "Tab 离焦把 999 夹到 180", await val("sc-angle-num"));

  // 5. Esc 撤销不关窗
  await click((await boxOf("sc-angle-num")).x, (await boxOf("sc-angle-num")).y);
  await typeInto("66");
  await key("Escape", 27, "Escape");
  check((await val("sc-angle-num")) === "180", "Esc 撤销回 180", await val("sc-angle-num"));
  check(await evaluate("document.querySelectorAll('.win').length > 0"), "Esc 未关弹窗");
  await shot("b136-esc-stay.png");

  // 6. 弹窗里 Enter 仍是「确定」：落值并关窗
  await click((await boxOf("sc-angle-num")).x, (await boxOf("sc-angle-num")).y);
  await typeInto("24");
  await key("Enter", 13, "Enter");
  await sleep(500);
  check((await evaluate("document.querySelectorAll('.win').length")) === 0, "弹窗里 Enter 仍是确定并关窗");
  await sleep(400);
  check(errors.length === 0, "无运行时异常", errors.slice(0, 2).join(" | "));
  await shot("b136-final.png");

  console.log(`\nFAILED=${fails}`);
  clearTimeout(watchdog);
  ws.close();
  process.exit(fails === 0 ? 0 : 1);
}

main().catch((e) => { console.error("FATAL", e); process.exit(1); });
