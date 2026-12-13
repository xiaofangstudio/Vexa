/** 探针：新建预设卡片塌了。 */
const PORT = Number(process.env.CDP_PORT || 9995);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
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

for (let i = 0; i < 60; i++) { if (await evaluate("document.querySelectorAll('.chip').length > 0")) break; await sleep(300); }
await sleep(600);

const info = await evaluate(`(() => {
  const chip = document.querySelector('.chip');
  const glyph = chip.querySelector('.chip-glyph');
  const label = chip.querySelector('.chip-label');
  const note = chip.querySelector('.chip-note');
  const f = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { w: Math.round(r.width), h: Math.round(r.height), display: cs.display, pos: cs.position, pad: cs.padding, hgt: cs.height, wdt: cs.width, flex: cs.flex, ar: cs.aspectRatio, bg: cs.backgroundImage.slice(0, 40), color: cs.backgroundColor, border: cs.borderTopWidth }; };
  return { chip: f(chip), glyph: f(glyph), label: f(label), note: f(note), glyphHTML: glyph.outerHTML.slice(0, 140) };
})()`);
console.log(JSON.stringify(info));
process.exit(0);
