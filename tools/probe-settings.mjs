/** 探针：设置窗口为什么留白。 */
const PORT = Number(process.env.CDP_PORT || 9993);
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
  await sleep(500);
  await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find(x=>x.textContent.trim()==='帮助'); b && b.click(); })()`);
  await sleep(250);
  await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-item')].find(x=>x.textContent.includes('偏好')||x.textContent.includes('设置')); it && it.click(); })()`);
  await sleep(600);
  const info = await evaluate(`(() => {
    const win = document.querySelector('.settings-modal');
    const body = win.querySelector('.win-body');
    const rows = win.querySelector('.settings-body');
    const f = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { h: Math.round(r.height), bh: cs.height, minH: cs.minHeight, flex: cs.flex, maxH: cs.maxHeight, pad: cs.paddingTop + '/' + cs.paddingBottom }; };
    return { win: f(win), body: f(body), rows: f(rows), rowCount: win.querySelectorAll('.settings-row').length, text: rows.innerText.slice(0, 60) };
  })()`);
  const shot = await send("Page.captureScreenshot", { format: "png" });\n  (await import("node:fs")).writeFileSync("docs/shots/probe-settings.png", Buffer.from(shot.data, "base64"));\n  console.log(JSON.stringify(info, null, 2));
  process.exit(0);
}

main().catch((e) => { console.error("FATAL", e); process.exit(1); });
