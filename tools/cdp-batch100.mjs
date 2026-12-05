import fs from 'node:fs';

const port = process.env.CDP_PORT || '9801';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 浮动窗口验收超时'); process.exit(2); }, 240000);
  const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const page = targets.find((t) => t.type === 'page');
  if (!page) throw new Error('没有找到 Vexa 页面');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let seq = 0; const pending = new Map(); const errors = [];
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params?.exceptionDetails?.exception?.description ?? 'exception');
    if (!msg.id) return;
    const slot = pending.get(msg.id); if (!slot) return;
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
  const waitFor = async (expression, timeout = 20000) => {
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
  const mouse = async (type, x, y, buttons = 0, modifiers = 0) => {
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1, modifiers });
    await sleep(50);
  };
  const drag = async (x1, y1, x2, y2, steps = 12) => {
    await mouse('mouseMoved', x1, y1);
    await mouse('mousePressed', x1, y1, 1);
    for (let i = 1; i <= steps; i++) await mouse('mouseMoved', x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps, 1);
    await mouse('mouseReleased', x2, y2);
    await sleep(320);
  };
  const key = async (keyName, vk, code, modifiers = 0) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers, text: keyName.length === 1 && !modifiers ? keyName : undefined });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await sleep(320);
  };
  const winInfo = () => evaluate(`[...document.querySelectorAll('.win')].map((w) => { const r=w.getBoundingClientRect(); return { title: w.getAttribute('data-win'), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), z: Number(getComputedStyle(w).zIndex) || 0 }; })`);
  const clickText = async (selector, text) => evaluate(`(() => { const el=[...document.querySelectorAll('${selector}')].find((x)=>(x.textContent||'').trim().startsWith('${text}')); if(!el) return false; el.click(); return true; })()`);
  const openMenu = async (label) => {
    const hit = await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find((x)=>x.textContent.trim()==='${label}'); if(!b) return false; b.click(); return true; })()`);
    await sleep(300);
    return hit;
  };

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 25000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 25000);
  await sleep(900);

  // A) 一进来就确认没有任何灰屏遮罩
  const masks0 = await evaluate(`document.querySelectorAll('.modal-mask, .preset-mask').length`);
  assert(masks0 === 0, `初始无灰屏遮罩（${masks0}）`);
  assert(await evaluate(`document.querySelectorAll('.win').length`) === 0, '初始无浮动窗口');

  // B) 文档设置：独立窗口，不是遮罩
  assert(await openMenu('文件'), '展开「文件」菜单');
  assert(await clickText('.menu-pop:not(.menu-sub) .menu-item', '文档设置'), '点「文档设置…」');
  await sleep(600);
  let wins = await winInfo();
  assert(wins.length === 1, `打开一个浮动窗口（${wins.length}）`);
  assert(wins[0].title === '文档设置', `窗口标题是「${wins[0].title}」`);
  assert(await evaluate(`document.querySelectorAll('.modal-mask').length`) === 0, '没有灰屏遮罩');
  const corner = await evaluate(`(() => { const el=document.elementFromPoint(20, window.innerHeight - 20); return el ? (el.className || el.tagName) + '' : 'none'; })()`);
  assert(!String(corner).includes('mask'), `窗口外还能点到界面（${corner}）`);
  const dim = await evaluate(`(() => { const cs=getComputedStyle(document.body); return cs.backgroundColor + '|' + (getComputedStyle(document.documentElement).filter||'none'); })()`);
  assert(!dim.startsWith('rgba(0, 0, 0, 0.4'), `背景没有被压暗（${dim}）`);

  // C) 拖标题栏
  const head = await evaluate(`(() => { const h=document.querySelector('.win .win-head'); const r=h.getBoundingClientRect(); return { x: Math.round(r.x + r.width/2), y: Math.round(r.y + r.height/2) }; })()`);
  const before = (await winInfo())[0];
  await drag(head.x, head.y, head.x + 150, head.y + 96);
  const after = (await winInfo())[0];
  assert(Math.abs(after.x - before.x - 150) <= 3 && Math.abs(after.y - before.y - 96) <= 3, `拖动生效（Δ ${after.x - before.x}, ${after.y - before.y}）`);

  // D) 再开导出：两个窗口并存，后开的在上
  assert(await openMenu('文件'), '窗口开着还能展开「文件」菜单');
  assert(await clickText('.menu-pop:not(.menu-sub) .menu-item', '导出'), '点「导出 SVG / PNG / PDF」');
  await sleep(700);
  wins = await winInfo();
  assert(wins.length === 2, `两窗并存（${wins.length}：${wins.map((w) => w.title).join(' / ')}）`);
  let docWin = wins.find((w) => w.title === '文档设置');
  let expWin = wins.find((w) => w.title !== '文档设置');
  assert(expWin.z > docWin.z, `后开的「${expWin.title}」在上（${expWin.z} > ${docWin.z}）`);
  assert(await evaluate(`document.querySelectorAll('.modal-mask').length`) === 0, '两窗同时开着也没有遮罩');

  // E) 点下层标题栏 → 提上来
  const docHeadNow = await evaluate(`(() => { const w=[...document.querySelectorAll('.win')].find((x)=>x.getAttribute('data-win')==='文档设置'); const r=w.querySelector('.win-head').getBoundingClientRect(); return { x: Math.round(r.x + r.width/2), y: Math.round(r.y + r.height/2) }; })()`);
  await mouse('mouseMoved', docHeadNow.x, docHeadNow.y);
  await mouse('mousePressed', docHeadNow.x, docHeadNow.y, 1);
  await mouse('mouseReleased', docHeadNow.x, docHeadNow.y);
  await sleep(260);
  wins = await winInfo();
  docWin = wins.find((w) => w.title === '文档设置');
  expWin = wins.find((w) => w.title !== '文档设置');
  assert(docWin.z > expWin.z, `点哪层哪层到前（${docWin.z} > ${expWin.z}）`);

  // F) 拖到窗口外也要被夹回来
  const expHead = await evaluate(`(() => { const w=[...document.querySelectorAll('.win')].find((x)=>x.getAttribute('data-win')!=='文档设置'); const r=w.querySelector('.win-head').getBoundingClientRect(); return { x: Math.round(r.x + r.width/2), y: Math.round(r.y + r.height/2) }; })()`);
  await drag(expHead.x, expHead.y, expHead.x + 2400, expHead.y + 1800, 8);
  wins = await winInfo();
  const moved = wins.find((w) => w.title !== '文档设置');
  const vp = await evaluate(`({ w: window.innerWidth, h: window.innerHeight })`);
  assert(moved.x < vp.w - 100 && moved.y < vp.h - 60 && moved.x > -moved.w, `拖出边界被夹回（x ${moved.x} / y ${moved.y} / ${vp.w}×${vp.h}）`);
  await shot('win-1600-two.png');

  // G) Esc 只关最上面那层
  await evaluate(`(() => { window.__keys = 0; window.addEventListener('keydown', () => { window.__keys++; }); return true; })()`);
  await key('Escape', 27, 'Escape');
  console.log('     keydown 收到', await evaluate(`window.__keys`));
  const closedByKey = await evaluate(`document.querySelectorAll('.win').length`);
  if (closedByKey !== 1) {
    console.log('     CDP 合成键没关窗，改用页面内 KeyboardEvent 再试一次');
    await evaluate(`(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return true; })()`);
    await sleep(400);
    console.log('     页面内事件后剩', await evaluate(`document.querySelectorAll('.win').length`));
  }
  await sleep(420);
  wins = await winInfo();
  assert(wins.length === 1, `Esc 只关一层（剩 ${wins.length}）`);
  await shot('win-1600-one.png');

  // H) 缩小到 1024，窗口不出屏
  await send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 820, deviceScaleFactor: 1, mobile: false });
  await sleep(500);
  const small = (await winInfo())[0];
  const vp2 = await evaluate(`({ w: window.innerWidth, h: window.innerHeight })`);
  assert(small.x >= -small.w + 140 && small.x + small.w <= vp2.w + 1, `1024 宽窗口仍在屏内（${small.x} + ${small.w} <= ${vp2.w}）`);
  assert(small.h <= vp2.h + 1 || small.y + small.h <= vp2.h + 1, `1024 高窗口不溢出（y ${small.y} + h ${small.h} <= ${vp2.h}）`);
  await shot('win-1024.png');
  await send('Emulation.clearDeviceMetricsOverride');
  await sleep(400);

  // I) 关掉最后一个窗口，界面恢复
  await evaluate(`(() => { const b=document.querySelector('.win .win-close'); if(!b) return false; b.click(); return true; })()`);
  await sleep(400);
  assert(await evaluate(`document.querySelectorAll('.win').length`) === 0, '关掉后没有残留窗口');
  assert(await evaluate(`document.querySelectorAll('.modal-mask').length`) === 0, '关掉后没有遮罩');

  // J) 设置窗口（整块 bare 布局）+ 关于，确认多开不打架
  await evaluate(`(() => { const b=[...document.querySelectorAll('.ed-top button, .ed-top .icon-btn')].find((x)=>/设置/.test(x.getAttribute('title')||x.getAttribute('aria-label')||'')); if(!b) return false; b.click(); return true; })()`);
  await sleep(600);
  wins = await winInfo();
  assert(wins.length === 1 && wins[0].title === '设置', `设置窗口打开（${wins.map((w) => w.title).join('/')}）`);
  const setHeights = await evaluate(`(() => { const w=document.querySelector('.win'); const b=w.querySelector('.win-body'); return { win: Math.round(w.getBoundingClientRect().height), body: Math.round(b.getBoundingClientRect().height), scroll: b.scrollHeight, client: b.clientHeight }; })()`);
  assert(setHeights.win > 380 && setHeights.body > 240, `设置窗口内容撑开（${JSON.stringify(setHeights)}）`);
  await shot('win-settings.png');
  await key('Escape', 27, 'Escape');
  await sleep(350);
  assert(await evaluate(`document.querySelectorAll('.win').length`) === 0, 'Esc 关掉设置窗口');

  const meta = { errors: errors.slice(0, 5), wins: await winInfo() };
  console.log('运行期异常', meta.errors.length ? JSON.stringify(meta.errors) : '无');
  assert(errors.length === 0, '无运行时异常');
  ws.close(); clearTimeout(watchdog);
  console.log('\n浮动窗口验收完成');
}

main().catch((e) => { console.error(e); process.exit(1); });
