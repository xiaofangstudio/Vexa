/** 探针：设置窗口留白，量完直接截图。 */
const PORT = Number(process.env.CDP_PORT || 9993);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fs = await import("node:fs");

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
const evaluate = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result?.value;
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
await sleep(700);

const info = await evaluate(`(() => {
  const win = document.querySelector('.settings-modal');
  const rows = win.querySelector('.settings-body');
  const foot = win.querySelector('.settings-foot') || win.querySelector('.win-foot');
  const kids = [...rows.children].map((el) => ({ cls: el.className, h: Math.round(el.getBoundingClientRect().height), html: el.className.includes('note') || el.className.includes('hint') ? el.innerHTML.slice(0, 40) : '' }));
  const rr = rows.getBoundingClientRect();
  const fr = foot ? foot.getBoundingClientRect() : null;
  return { winH: Math.round(win.getBoundingClientRect().height), rowsH: Math.round(rr.height), rowsScrollH: rows.scrollHeight, rowsBottom: Math.round(rr.bottom), footTop: fr ? Math.round(fr.top) : null, footH: fr ? Math.round(fr.height) : null, kids, winCount: document.querySelectorAll('.settings-modal').length };
})()`);

const shot = await send("Page.captureScreenshot", { format: "png" });
fs.writeFileSync("docs/shots/probe-settings.png", Buffer.from(shot.data, "base64"));
console.log(JSON.stringify(info));
process.exit(0);
