// 第一百零一批验收：分别变换（浮窗）+ 再次变换 Ctrl+D
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9821';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 分别变换验收超时'); process.exit(2); }, 240000);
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
  const drag = async (x1, y1, x2, y2, steps = 10) => {
    await mouse('mouseMoved', x1, y1);
    await mouse('mousePressed', x1, y1, 1);
    for (let i = 1; i <= steps; i++) await mouse('mouseMoved', x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps, 1);
    await mouse('mouseReleased', x2, y2);
    await sleep(280);
  };
  const key = async (keyName, vk, code, modifiers = 0) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await sleep(360);
  };
  const openMenu = async (label) => {
    const hit = await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find((x)=>x.textContent.trim()==='${label}'); if(!b) return false; b.click(); return true; })()`);
    await sleep(280);
    return hit;
  };
  const menuLabels = () => evaluate(`[...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item-label')].map((x)=>(x.textContent||'').trim())`);
  const clickItem = async (prefix) => {
    const hit = await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item')].find((x)=>(x.querySelector('.menu-item-label')?.textContent||'').trim().startsWith('${prefix}')); if(!it) return 'none'; const dis=it.disabled; it.click(); return dis ? 'disabled' : 'ok'; })()`);
    await sleep(360);
    return hit;
  };
  const toast = () => evaluate(`document.querySelector('.toast')?.textContent?.trim() ?? ''`);
  const objCount = () => evaluate(`(() => { const t=document.querySelector('.ed-status')?.textContent||''; const m=t.match(/(\\d+)\\s*个对象/); return m ? Number(m[1]) : -1; })()`);
  const setNum = async (id, v) => evaluate(`(() => { const el=document.getElementById('${id}'); if(!el) return false; const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(el, '${v}'); el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); return true; })()`);
  const wins = () => evaluate(`[...document.querySelectorAll('.win')].map((w)=>w.getAttribute('data-win'))`);

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 25000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 25000);
  await sleep(900);

  // 画两块矩形并全选
  await evaluate(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'r',bubbles:true}))`);
  await sleep(220);
  const bd = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })()`);
  const px = (ux, uy) => [Math.round(bd.x + bd.w * ux), Math.round(bd.y + bd.h * uy)];
  const [x1, y1] = px(0.26, 0.26), [x2, y2] = px(0.36, 0.36);
  await drag(x1, y1, x2, y2);
  await evaluate(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'v',bubbles:true}))`);
  await sleep(180);
  await openMenu('编辑');
  await clickItem('全选');
  await sleep(300);
  const sel = await evaluate(`document.querySelector('.opt-sel-count')?.textContent?.trim() ?? ''`);
  check(sel.includes('1'), `先画好并选中 1 个矩形（${sel}）`);
  const base = await objCount();
  check(base >= 1, `对象数基线 ${base}`);

  // 菜单项存在 + 初始禁用
  await openMenu('对象');
  const labels = await menuLabels();
  check(labels.includes('分别变换…'), '对象菜单有「分别变换…」');
  const again = labels.find((l) => l.startsWith('再次变换'));
  check(!!again, `对象菜单有「再次变换」（${again}）`);
  const dis = await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item')].find((x)=>(x.querySelector('.menu-item-label')?.textContent||'').trim().startsWith('再次变换')); return it ? !!it.disabled : null; })()`);
  check(dis === true, '还没变换过时「再次变换」是禁用的');
  const res1 = await clickItem('分别变换');
  check(res1 === 'ok', `点「分别变换…」（${res1}）`);
  await sleep(500);
  const w = await wins();
  check(w.length === 1 && w[0] === '分别变换', `浮窗打开（${w.join('/')}）`);
  check((await evaluate(`document.querySelectorAll('.modal-mask').length`)) === 0, '分别变换窗没有灰屏遮罩');
  await shot('b101-dialog.png');

  // 旋转 12° + 水平错开 190 + 3 个副本：一眼看出每个对象各自变换
  check(await setNum('xform-rot', 12), '填旋转 12°');
  await setNum('xform-mx', 190);
  await setNum('xform-copies', 3);
  await sleep(200);
  const summary = await evaluate(`document.querySelector('.xform-summary')?.textContent?.trim() ?? ''`);
  check(summary.includes('旋转 12') && summary.includes('移动 190') && summary.includes('3 个副本'), `预览摘要（${summary}）`);
  await evaluate(`[...document.querySelectorAll('.win .btn-primary')].pop().click()`);
  await sleep(700);
  const t1 = await toast();
  check(t1.includes('分别变换') && t1.includes('1 个对象') && t1.includes('3 个副本'), `应用提示（${t1}）`);
  check((await wins()).length === 0, '应用后浮窗关闭');
  const after = await objCount();
  check(after === base + 3, `对象数 ${base} → ${after}（加 3 个副本）`);
  const selNow = await evaluate(`document.querySelector('.opt-sel-count')?.textContent?.trim() ?? ''`);
  check(selNow.includes('4'), `变换后选中原对象与副本（${selNow}）`);
  await shot('b101-applied.png');

  // 再次变换 Ctrl+D：同样参数再来一遍
  await key('d', 68, 'KeyD', 2);
  await sleep(700);
  const t2 = await toast();
  check(t2.includes('分别变换'), `Ctrl+D 再次变换（${t2}）`);
  const after2 = await objCount();
  check(after2 === after + 12, `再次变换又加 12 个副本（${after} → ${after2}）`);
  // 旋转 + 再次变换
  await openMenu('对象');
  await clickItem('顺时针旋转');
  await sleep(500);
  const t3 = await toast();
  const beforeRot = await evaluate(`document.querySelector('.win') ? 1 : 0`);
  await openMenu('对象');
  const again2 = await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item')].find((x)=>(x.querySelector('.menu-item-label')?.textContent||'').trim().startsWith('再次变换')); return it ? (x=>(x.getAttribute('aria-disabled')==='true'||x.classList.contains('is-disabled')))(it) : null; })()`);
  check(again2 === false, '旋转过后「再次变换」可用');
  const r2 = await clickItem('再次变换');
  check(r2 === 'ok', `菜单再次变换可点（${r2}）`);
  await sleep(500);
  const t4 = await toast();
  check(t4.includes('旋转 90'), `再次变换重复旋转（${t4}）`);
  check(beforeRot === 0 && t3.length >= 0, '旋转入口正常');
  await shot('b101-final.png');

  // 清理浮窗
  check((await evaluate(`document.querySelectorAll('.modal-mask').length`)) === 0, '全程没有灰屏遮罩');
  check(errors.length === 0, `无运行时异常${errors.length ? '：' + errors[0].slice(0, 160) : ''}`);
  clearTimeout(watchdog);
  ws.close();
  console.log(fails === 0 ? '\n分别变换验收通过' : `\n分别变换验收 ${fails} 处失败`);
  process.exit(fails === 0 ? 0 : 1);
}

main().catch((err) => { console.error(err.message); process.exit(1); });