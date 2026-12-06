// 第一百一十五批验收：视图 > 叠印预览（重叠压暗、菜单勾选、快捷键、恢复）
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9919';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 叠印验收超时'); process.exit(2); }, 240000);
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
  let fails = 0;
  const check = (cond, msg) => { if (cond) console.log('PASS', msg); else { fails++; console.log('FAIL', msg); } };
  const mouse = async (type, x, y, buttons = 0) => {
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1 });
    await sleep(45);
  };
  const drag = async (x1, y1, x2, y2, steps = 12) => {
    await mouse('mouseMoved', x1, y1, 0);
    await mouse('mousePressed', x1, y1, 1);
    for (let i = 1; i <= steps; i++) await mouse('mouseMoved', x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps, 1);
    await mouse('mouseReleased', x2, y2, 0);
    await sleep(320);
  };
  const key = async (keyName, vk, code, modifiers = 0) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await sleep(140);
  };
  const openMenu = async (label) => {
    await evaluate(`document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
    await sleep(160);
    const hit = await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find((x)=>x.textContent.trim()==='${label}'); if(!b) return false; b.click(); return true; })()`);
    await sleep(280);
    return hit && (await evaluate(`document.querySelectorAll('.menu-pop').length > 0`));
  };
  const clickItem = async (prefix) => {
    const hit = await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item')].find((x)=>(x.querySelector('.menu-item-label')?.textContent||'').trim().startsWith('${prefix}')); if(!it) return 'none'; const dis=!!it.disabled; it.click(); return dis?'disabled':'ok'; })()`);
    await sleep(420);
    return hit;
  };
  const itemCheck = async (label) => evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop .menu-item')].find((x)=>(x.querySelector('.menu-item-label')?.textContent||'').trim().startsWith('${label}')); if(!it) return null; return { check:(it.querySelector('.menu-item-check')?.textContent||'').trim(), key:(it.querySelector('.menu-item-key')?.textContent||'').trim(), dis:!!it.disabled }; })()`);
  const pixelAt = (x, y) => evaluate(`(() => { const cv=document.querySelector('.cv-canvas'); const r=cv.getBoundingClientRect(); const dpr=cv.width/r.width; const g=cv.getContext('2d'); const d=g.getImageData(Math.round((${x}-r.left)*dpr), Math.round((${y}-r.top)*dpr), 1, 1).data; return [d[0],d[1],d[2],d[3]]; })()`);
  const lum = (p) => Math.round(p[0] * 0.299 + p[1] * 0.587 + p[2] * 0.114);

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 25000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 25000);
  await sleep(900);

  const bd = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })()`);
  const px = (ux, uy) => [Math.round(bd.x + bd.w * ux), Math.round(bd.y + bd.h * uy)];

  // 两个相互重叠的矩形
  await key('m', 77, 'KeyM');
  await drag(...px(0.3, 0.32), ...px(0.48, 0.5));
  await drag(...px(0.42, 0.4), ...px(0.6, 0.58));
  await key('v', 86, 'KeyV');
  await sleep(420);

  const overlap = px(0.45, 0.45); // 两块交集
  const single = px(0.34, 0.36);  // 只在第一块里
  const p0 = await pixelAt(...overlap);
  const s0 = await pixelAt(...single);
  check(lum(p0) < 240, `重叠处原本是实色（亮度 ${lum(p0)}）`);

  // 菜单：默认不勾
  await openMenu('视图');
  const before = await itemCheck('叠印预览');
  check(!!before, '视图菜单有「叠印预览」');
  check(before.check !== '✓', `默认未勾选（${before.check}）`);
  check(before.key === 'Ctrl+Alt+O', `快捷键标注（${before.key}）`);
  check((await clickItem('叠印预览')) === 'ok', '点击「叠印预览」');
  await sleep(500);
  const toast = await evaluate(`document.querySelector('.toast')?.textContent || ''`);

  const p1 = await pixelAt(...overlap);
  const s1 = await pixelAt(...single);
  check(lum(p1) <= lum(p0) - 15, `重叠处变暗（${lum(p0)} → ${lum(p1)}）`);
  check(Math.abs(lum(s1) - lum(s0)) <= 4, `非重叠处不变（${lum(s0)} → ${lum(s1)}）`);
  await shot('b115-overprint.png');

  await openMenu('视图');
  const on = await itemCheck('叠印预览');
  check(on.check === '✓', `已勾选（${on.check}）`);
  check(toast.includes('叠印预览'), `提示（${toast}）`);
  await evaluate(`document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
  await sleep(220);

  // 快捷键关掉
  await key('o', 79, 'KeyO', 1 + 2);
  await sleep(520);
  const p2 = await pixelAt(...overlap);
  check(Math.abs(lum(p2) - lum(p0)) <= 4, `快捷键关掉后恢复（${lum(p2)}）`);
  await openMenu('视图');
  const off = await itemCheck('叠印预览');
  check(off.check !== '✓', `快捷键关掉后不再勾选（${off.check}）`);
  await evaluate(`document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
  await sleep(200);

  // 快捷键再开
  await key('o', 79, 'KeyO', 1 + 2);
  await sleep(500);
  const p3 = await pixelAt(...overlap);
  check(lum(p3) <= lum(p0) - 15, `快捷键再次开启（${lum(p3)}）`);

  check((await evaluate(`document.querySelectorAll('.win').length`)) === 0, '无浮窗残留');
  check(errors.length === 0, `无运行时异常（${errors.length}）`);

  console.log(fails === 0 ? 'ALL PASS' : `FAILED ${fails}`);
  ws.close();
  clearTimeout(watchdog);
  process.exit(fails === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
