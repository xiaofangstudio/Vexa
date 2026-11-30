import fs from 'node:fs';

const port = process.env.CDP_PORT || '9344';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 标尺验收超时'); process.exit(2); }, 240000);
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
    const ed=document.querySelector('.editor');
    const r=document.querySelector('.cv-rulers');
    const cv=r?.querySelector('canvas');
    let rect=null, data=null;
    if(cv){ const b=cv.getBoundingClientRect(); rect={w:Math.round(b.width),h:Math.round(b.height)}; const ctx=cv.getContext('2d'); data=ctx?[...ctx.getImageData(10,9,1,1).data]:null; }
    return {
      rulers: !!r,
      rect,
      pixel:data,
      btn:[...document.querySelectorAll('.opt-toggle')].find((b)=>b.innerText.includes('标尺'))?.className ?? '',
      menu:[...document.querySelectorAll('.menubtn')].some((b)=>b.innerText.includes('视图')),
    };
  })()`);

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 20000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 20000);
  await sleep(900);

  const geom = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; })()`);
  const toolBtn = await evaluate(`(() => { const el=[...document.querySelectorAll('.tool-btn')].find((b)=>(b.getAttribute('aria-label')??'').startsWith('矩形')); if(!el)return false; el.click(); return true; })()`);
  assert(toolBtn, '切换到矩形工具');
  const x1 = geom.x + geom.w * 0.34, y1 = geom.y + geom.h * 0.36;
  const x2 = geom.x + geom.w * 0.66, y2 = geom.y + geom.h * 0.62;
  await mouse('mouseMoved', x1, y1); await mouse('mousePressed', x1, y1, 1);
  await mouse('mouseMoved', x2, y2, 1); await mouse('mouseReleased', x2, y2);
  await sleep(500);
  await key('v', 86, 'KeyV');
  await key('Escape', 27, 'Escape');

  await evaluate(`(() => { const el=[...document.querySelectorAll('.opt-toggle')].find((b)=>b.innerText.includes('标尺')); if(el && el.classList.contains('is-on')) el.click(); return true; })()`);
  await sleep(300);
  let d = await state();
  assert(!d.rulers && !d.btn.includes('is-on'), '起始关闭标尺');

  await key('r', 82, 'KeyR', 2);
  d = await state();
  assert(d.rulers, 'Ctrl+R 显示画板标尺');
  assert(d.btn.includes('is-on'), '选项栏标尺按钮呈开启态');
  assert(d.rect && d.rect.w > 300 && d.rect.h > 300, `标尺画布铺满画布区 ${JSON.stringify(d.rect)}`);
  assert(Array.isArray(d.pixel) && d.pixel[3] > 0, `标尺已绘制像素 ${JSON.stringify(d.pixel)}`);
  await shot('rulers.png');

  await evaluate(`(() => { const el=[...document.querySelectorAll('.opt-toggle')].find((b)=>b.innerText.includes('标尺')); el.click(); return true; })()`);
  await sleep(400);
  d = await state();
  assert(!d.rulers && !d.btn.includes('is-on'), '点击选项栏按钮关闭标尺');

  await key('r', 82, 'KeyR', 2);
  d = await state();
  assert(d.rulers, 'Ctrl+R 再次打开标尺');
  await shot('rulers-again.png');

  await key('Escape', 27, 'Escape');
  assert(errors.length === 0, '无运行时异常');
  clearTimeout(watchdog);
  ws.close();
}

main().catch((err) => { console.error('Error:', err.message); process.exit(1); });
