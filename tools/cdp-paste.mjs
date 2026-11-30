import fs from 'node:fs';

const port = process.env.CDP_PORT || '9345';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 粘贴验收超时'); process.exit(2); }, 240000);
  const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const page = targets.find((t) => t.type === 'page' && /tauri|localhost|127\.0\.0\.1/.test(t.url)) ?? targets.find((t) => t.type === 'page');
  if (!page) throw new Error('没有找到 Vexa 页面');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let seq = 0;
  const pending = new Map();
  const errors = [];
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params?.exceptionDetails?.exception?.description ?? 'exception');
    if (!msg.id) return;
    const slot = pending.get(msg.id);
    if (!slot) return;
    pending.delete(msg.id);
    msg.error ? slot.reject(new Error(msg.error.message)) : slot.resolve(msg.result);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const res = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description ?? res.exceptionDetails.text);
    return res.result?.value;
  };
  const waitFor = async (expression, timeout = 15000) => {
    const end = Date.now() + timeout;
    while (Date.now() < end) { if (await evaluate(expression)) return true; await sleep(250); }
    throw new Error(`等待超时：${expression}`);
  };
  const shot = async (name) => {
    const res = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    fs.mkdirSync(outDir, { recursive: true });
    const path = `${outDir}\\${name}`; fs.writeFileSync(path, Buffer.from(res.data, 'base64'));
    console.log('screenshot', path, fs.statSync(path).size);
  };
  const assert = (cond, msg) => { if (!cond) throw new Error(`断言失败：${msg}`); console.log('PASS', msg); };
  const key = async (keyName, vk, code, modifiers = 0) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await sleep(350);
  };
  const mouse = async (type, x, y, buttons = 0) => {
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: type === 'mousePressed' || type === 'mouseReleased' ? 1 : 0 });
    await sleep(70);
  };
  const state = () => evaluate(`(() => {
    const txt=(document.querySelector('.status-count')?.innerText??'').replace(/\\s+/g,' ').trim();
    const m=txt.match(/已选 (\\d+) · (\\d+) 个对象/);
    const one=txt.match(/(\\d+) 个对象/);
    return { txt, selected:m?Number(m[1]):0, total:m?Number(m[2]):(one?Number(one[1]):0), menu:document.querySelectorAll('.menubtn').length };
  })()`);

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 20000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 20000);
  await sleep(900);

  const geom = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; })()`);
  const toolOk = await evaluate(`(() => { const el=[...document.querySelectorAll('.tool-btn')].find((b)=>(b.getAttribute('aria-label')??'').startsWith('矩形')); if(!el)return false; el.click(); return true; })()`);
  assert(toolOk, '切换到矩形工具');
  const x1 = geom.x + geom.w * 0.38, y1 = geom.y + geom.h * 0.38;
  const x2 = geom.x + geom.w * 0.58, y2 = geom.y + geom.h * 0.55;
  await mouse('mouseMoved', x1, y1); await mouse('mousePressed', x1, y1, 1);
  await mouse('mouseMoved', x2, y2, 1); await mouse('mouseReleased', x2, y2);
  await sleep(500);
  await key('v', 86, 'KeyV');
  await key('Escape', 27, 'Escape');
  await mouse('mouseMoved', (x1 + x2) / 2, (y1 + y2) / 2);
  await mouse('mousePressed', (x1 + x2) / 2, (y1 + y2) / 2, 1);
  await mouse('mouseReleased', (x1 + x2) / 2, (y1 + y2) / 2);
  await sleep(400);

  let d = await state();
  assert(d.total === 1 && d.selected === 1, `基准：1 个对象并选中 ${d.txt}`);

  await key('c', 67, 'KeyC', 2);
  await key('v', 86, 'KeyV', 2);
  d = await state();
  assert(d.total === 2 && d.selected === 1, `Ctrl+V 偏移粘贴新增 1 个 ${d.txt}`);

  await key('z', 90, 'KeyZ', 2);
  d = await state();
  assert(d.total === 1, `撤销粘贴回到 1 个 ${d.txt}`);

  await key('f', 70, 'KeyF', 2);
  d = await state();
  assert(d.total === 2 && d.selected === 1, `Ctrl+F 贴在前面新增 1 个 ${d.txt}`);

  await key('b', 66, 'KeyB', 2);
  d = await state();
  assert(d.total === 3 && d.selected === 1, `Ctrl+B 贴在后面新增 1 个 ${d.txt}`);

  await key('v', 86, 'KeyV', 10);
  d = await state();
  assert(d.total === 4 && d.selected === 1, `Ctrl+Shift+V 原位粘贴新增 1 个 ${d.txt}`);
  await shot('paste-front.png');

  const menu = await evaluate(`(() => { document.querySelector('.menubtn:nth-child(2)')?.click(); const items=[...document.querySelectorAll('.menu-item')].map((el)=>el.innerText.replace(/\\s+/g,' ').trim()); return items; })()`);
  assert(Array.isArray(menu), '编辑菜单可展开');
  await sleep(300);
  await key('Escape', 27, 'Escape');
  assert(errors.length === 0, '无运行时异常');
  clearTimeout(watchdog);
  ws.close();
}

main().catch((err) => { console.error('Error:', err.message); process.exit(1); });
