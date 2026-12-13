/**
 * 第一百六十一批真机验收：数值框右键菜单可用键盘。端口 9990。
 */
import fs from "node:fs";
import path from "node:path";

const PORT = Number(process.env.CDP_PORT || 9990);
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
  await evaluate("document.querySelector('.create-actions .btn-primary').click()");
  await waitFor("document.querySelectorAll('.editor .cv-canvas').length > 0", 25000);
  await sleep(700);
  check((await evaluate("document.querySelector('.status-ver')?.textContent.trim()")) === "Vexa 1.6.1", "状态栏版本 1.6.1");

  const bd = await evaluate("(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y) }; })()");
  const view = await evaluate("JSON.parse(document.querySelector('.cv-wrap').dataset.view || '{\"zoom\":1,\"panX\":0,\"panY\":0}')");
  const scr = (x, y) => [Math.round(bd.x + x * view.zoom + view.panX), Math.round(bd.y + y * view.zoom + view.panY)];
  await key("m", 77, "KeyM");
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: scr(400, 300)[0], y: scr(400, 300)[1], button: "none" });
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: scr(400, 300)[0], y: scr(400, 300)[1], button: "left", buttons: 1, clickCount: 1 });
  for (let i = 1; i <= 8; i++) {
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: scr(400 + 38 * i, 300 + 30 * i)[0], y: scr(400 + 38 * i, 300 + 30 * i)[1], button: "left", buttons: 1 });
    await sleep(30);
  }
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: scr(704, 540)[0], y: scr(704, 540)[1], button: "left", buttons: 0, clickCount: 1 });
  await sleep(500);
  check(((await evaluate("document.body.innerText")) || "").includes("已选 1"), "画布上有一个矩形");

  // 切到「对象」页，拿 X / Y 这两个框做验收
  await evaluate("(() => { const b=[...document.querySelectorAll('.dock-tabs button')].find(x=>x.textContent.trim()==='对象'); b && b.click(); })()");
  await sleep(400);

  // 找到右侧「位置」里的 X 数值框
  const box = await evaluate(`(() => {
    const all = [...document.querySelectorAll('.dock-body input[data-scrub]')];
    const el = all.find((i) => Number(i.getAttribute('min')) <= -1000) || all[0];
    const f = el;
    if (!f) return null;
    f.scrollIntoView({ block: 'center' });
    const r = f.getBoundingClientRect();
    return { id: f.id || '', min: f.getAttribute('min'), x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), value: f.value };
  })()`);
  check(!!box, "找到属性坞数值框", JSON.stringify(box));

  // 先验擦洗：按住往右拖 40px，值要跟着涨、松手留得住
  const before = await evaluate("Number(document.querySelector('.dock-body input[data-scrub]').value)");
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: box.x, y: box.y, button: "none" });
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: box.x, y: box.y, button: "left", buttons: 1, clickCount: 1 });
  for (let i = 1; i <= 8; i++) {
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: box.x + i * 5, y: box.y, button: "left", buttons: 1 });
    await sleep(40);
  }
  await shot("b161-scrub.png");
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: box.x + 40, y: box.y, button: "left", buttons: 0, clickCount: 1 });
  await sleep(300);
  const dragged = await evaluate("Number(document.querySelector('.dock-body input[data-scrub]').value)");
  check(dragged > before, "属性坞数值框能拖着改", `${before} → ${dragged}`);

  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: box.x, y: box.y, button: "none" });
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: box.x, y: box.y, button: "right", buttons: 2, clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: box.x, y: box.y, button: "right", buttons: 0, clickCount: 1 });
  await sleep(300);
  check((await evaluate("!!document.querySelector('.scrub-menu')")) === true, "右键菜单出来了");
  check((await evaluate("document.activeElement?.className || ''")).includes("scrub-menu"), "菜单自己拿到焦点");
  await key("ArrowDown", 40, "ArrowDown");
  const focused1 = await evaluate("document.activeElement?.dataset.act || ''");
  check(focused1 === "min", "↓ 落到第一项", focused1);
  await shot("b161-menu.png");
  await key("ArrowDown", 40, "ArrowDown");
  const focused2 = await evaluate("document.activeElement?.dataset.act || ''");
  check(focused2 === "max", "再 ↓ 到第二项", focused2);
  await key("ArrowUp", 38, "ArrowUp");
  check((await evaluate("document.activeElement?.dataset.act || ''")) === "min", "↑ 回到第一项");
  await key("Enter", 13, "Enter");
  await sleep(300);
  const after = await evaluate("(() => { const m = document.querySelector('.scrub-menu'); const a = document.activeElement; return { menu: !!m, focus: a?.tagName + ':' + (a?.getAttribute('min') ?? '') }; })()");
  check(after.menu === false, "Enter 执行后菜单关闭", JSON.stringify(after));
  check((await evaluate("document.activeElement?.tagName")) === "INPUT", "焦点回到字段", JSON.stringify(after));
  const lo = await evaluate("Number((document.activeElement || {}).min)");
  const nowVal = await evaluate("Number(document.activeElement?.value)");
  check(nowVal === lo, "执行的是「设为最小」", `${nowVal} vs ${lo}`);

  // Esc 关掉不再改值
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: box.x, y: box.y, button: "right", buttons: 2, clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: box.x, y: box.y, button: "right", buttons: 0, clickCount: 1 });
  await sleep(300);
  await key("Escape", 27, "Escape");
  await sleep(200);
  check((await evaluate("!!document.querySelector('.scrub-menu')")) === false, "Esc 关掉菜单");
  check((await evaluate("document.activeElement?.tagName")) === "INPUT", "Esc 后焦点还回字段");

  await evaluate("document.querySelector('.win-close')?.click()");
  await waitFor("document.querySelectorAll('.win').length === 0", 8000);
  await sleep(300);
  check(errors.length === 0, "无运行时异常", errors.slice(0, 2).join(" | "));
  await shot("b161-final.png");
  console.log(`\nFAILED=${fails}`);
  clearTimeout(watchdog);
  ws.close();
  process.exit(fails === 0 ? 0 : 1);
}

main().catch((e) => { console.error("FATAL", e); process.exit(1); });
