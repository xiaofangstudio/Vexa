import fs from 'node:fs';

const port = process.env.CDP_PORT || '9334';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 屏幕模式验收超时'); process.exit(2); }, 240000);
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
    await sleep(300);
  };
  const mouse = async (type, x, y, buttons = 0) => {
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: type === 'mousePressed' || type === 'mouseReleased' ? 1 : 0 });
    await sleep(70);
  };
  const tool = async (label) => {
    const ok = await evaluate(`(() => { const el=[...document.querySelectorAll('.tool-btn')].find((b)=>(b.getAttribute('aria-label')??'').startsWith(${JSON.stringify(label)})); if(!el)return false; el.click(); return true; })()`);
    assert(ok, `切换到${label}工具`);
    await sleep(250);
  };
  const state = () => evaluate(`(() => {
    const ed=document.querySelector('.editor');
    const vis=(sel)=>{ const el=document.querySelector(sel); if(!el)return false; const s=getComputedStyle(el); return s.display!=='none' && s.visibility!=='hidden'; };
    return {
      cls:ed?.className,
      brand:vis('.ed-brand'), top:vis('.ed-top'), tabs:vis('.ed-tabs'), rail:vis('.ed-rail'),
      optbar:vis('.ed-optbar'), dock:vis('.ed-dock'), status:vis('.ed-status'),
      restore:vis('.screen-restore'), mode:document.querySelector('.status-mode')?.innerText ?? '',
      menuItems:[...document.querySelectorAll('.menubtn')].map((b)=>b.innerText.trim()),
    };
  })()`);

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 20000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 20000);
  await sleep(900);

  const geom = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; })()`);
  await tool('矩形');
  const x1 = geom.x + geom.w * 0.34, y1 = geom.y + geom.h * 0.36;
  const x2 = geom.x + geom.w * 0.66, y2 = geom.y + geom.h * 0.62;
  await mouse('mouseMoved', x1, y1); await mouse('mousePressed', x1, y1, 1);
  await mouse('mouseMoved', x2, y2, 1); await mouse('mouseReleased', x2, y2);
  await sleep(500);
  await key('v', 86, 'KeyV');
  await key('Escape', 27, 'Escape');

  let d = await state();
  assert((d.cls ?? '').includes('is-screen-normal') && d.brand && d.tabs && d.rail && d.dock, '正常模式显示全部外壳');
  assert(d.menuItems.includes('视图'), '视图菜单存在');

  await key('f', 70, 'KeyF');
  d = await state();
  assert((d.cls ?? '').includes('is-screen-menu'), 'F 切到带菜单栏全屏');
  assert(!d.brand && !d.tabs && d.top && d.rail && d.dock, '仅隐藏品牌与文档标签，菜单和面板保留');
  assert(d.mode.includes('带菜单栏全屏'), '状态栏回显带菜单栏全屏');

  await key('f', 70, 'KeyF');
  d = await state();
  assert((d.cls ?? '').includes('is-screen-full'), 'F 切到全屏模式');
  assert(!d.top && !d.tabs && !d.status && d.rail && d.dock, '全屏隐藏菜单栏与状态栏，工具面板保留');

  await key('f', 70, 'KeyF');
  d = await state();
  assert((d.cls ?? '').includes('is-screen-present'), 'F 切到演示模式');
  assert(!d.top && !d.rail && !d.optbar && !d.dock && !d.status, '演示模式只留画布');
  assert(d.restore, '演示模式显示 Esc 返回浮标');
  await shot('screen-present.png');

  await key('Escape', 27, 'Escape');
  d = await state();
  assert((d.cls ?? '').includes('is-screen-normal') && d.top && d.rail && d.dock, 'Esc 回到正常模式');

  await key('Tab', 9, 'Tab');
  d = await state();
  assert((d.cls ?? '').includes('is-chrome-hidden'), 'Tab 隐藏工具栏和面板');
  assert(!d.rail && !d.optbar && !d.dock && d.top && d.status, 'Tab 只隐藏工具栏/选项栏/面板，菜单与状态栏保留');
  await shot('screen-tab.png');

  await key('Tab', 9, 'Tab');
  d = await state();
  assert(!(d.cls ?? '').includes('is-chrome-hidden') && d.rail && d.dock, '再按 Tab 恢复面板');
  assert(d.mode === '', '正常模式不显示模式标签');
  assert(errors.length === 0, '无运行时异常');
  clearTimeout(watchdog);
  ws.close();
}

main().catch((err) => { console.error('Error:', err.message); process.exit(1); });
