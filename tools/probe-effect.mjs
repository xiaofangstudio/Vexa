/** 临时探针：看投影弹窗里 #fx-opacity 到底被哪个规则撑高。 */
import path from "node:path";

const PORT = Number(process.env.CDP_PORT || 9992);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  const page = list.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let seq = 0;
  const pending = new Map();
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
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
    throw new Error("等待超时");
  };
  await waitFor("document.querySelectorAll('.create-actions .btn-primary').length > 0", 25000);
  await evaluate("document.querySelector('.create-actions .btn-primary').click()");
  await waitFor("document.querySelectorAll('.cv-canvas').length > 0", 25000);
  await sleep(600);
  const bd = await evaluate("(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y) }; })()");
  const view = await evaluate("JSON.parse(document.querySelector('.cv-wrap').dataset.view || '{\"zoom\":1,\"panX\":0,\"panY\":0}')");
  const scr = (x, y) => [Math.round(bd.x + x * view.zoom + view.panX), Math.round(bd.y + y * view.zoom + view.panY)];
  const key = async (k, vk, code) => {
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: k, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: k, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    await sleep(150);
  };
  await key("m", 77, "KeyM");
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: scr(400, 300)[0], y: scr(400, 300)[1] });
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: scr(400, 300)[0], y: scr(400, 300)[1], button: "left", buttons: 1, clickCount: 1 });
  for (let i = 1; i <= 6; i++) {
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: scr(400 + 40 * i, 300 + 30 * i)[0], y: scr(400 + 40 * i, 300 + 30 * i)[1], button: "left", buttons: 1 });
    await sleep(30);
  }
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: scr(640, 480)[0], y: scr(640, 480)[1], button: "left", buttons: 0, clickCount: 1 });
  await sleep(400);
  await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find(x=>x.textContent.trim()==='效果'); b && b.click(); })()`);
  await sleep(250);
  await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item')].find(x=>x.textContent.includes('投影')); it && it.click(); })()`);
  await waitFor("!!document.getElementById('fx-opacity')", 10000);
  await sleep(300);
  const info = await evaluate(`(() => {
    const el = document.getElementById('fx-opacity');
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const lab = el.closest('label');
    const lr = lab.getBoundingClientRect();
    const body = document.querySelector('.effect-body');
    return {
      rect: [Math.round(r.width), Math.round(r.height)],
      labelRect: [Math.round(lr.width), Math.round(lr.height)],
      height: cs.height, flex: cs.flex, alignSelf: cs.alignSelf,
      display: cs.display, border: cs.borderTopWidth, fontSize: cs.fontSize,
      classes: el.className, bodyHeight: Math.round(body.getBoundingClientRect().height),
    };
  })()`);
  console.log(JSON.stringify(info, null, 2));
  process.exit(0);
}

main().catch((e) => { console.error("FATAL", e); process.exit(1); });
