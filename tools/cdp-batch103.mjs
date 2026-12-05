// 第一百零三批验收：旋转工具 R（Alt 参考点 / Shift 15° / 角度提示）+ 移动 / 旋转 / 镜像对话框
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9851';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 旋转验收超时'); process.exit(2); }, 260000);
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
  const mouse = async (type, x, y, buttons = 0, modifiers = 0) => {
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1, modifiers });
    await sleep(45);
  };
  const drag = async (x1, y1, x2, y2, steps = 12, modifiers = 0) => {
    await mouse('mouseMoved', x1, y1, 0, modifiers);
    await mouse('mousePressed', x1, y1, 1, modifiers);
    for (let i = 1; i <= steps; i++) await mouse('mouseMoved', x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps, 1, modifiers);
    await mouse('mouseReleased', x2, y2, 0, modifiers);
    await sleep(340);
  };
  const key = async (keyName, vk, code, modifiers = 0) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await sleep(320);
  };
  const openMenu = async (label) => {
    const hit = await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find((x)=>x.textContent.trim()==='${label}'); if(!b) return false; b.click(); return true; })()`);
    await sleep(280);
    return hit;
  };
  const menuLabels = () => evaluate(`[...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item-label')].map((x)=>(x.textContent||'').trim())`);
  const clickItem = async (prefix) => {
    const hit = await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item')].find((x)=>(x.querySelector('.menu-item-label')?.textContent||'').trim().startsWith('${prefix}')); if(!it) return 'none'; const dis=it.disabled; it.click(); return dis ? 'disabled' : 'ok'; })()`);
    await sleep(380);
    return hit;
  };
  const toast = () => evaluate(`document.querySelector('.toast')?.textContent?.trim() ?? ''`);
  const objCount = () => evaluate(`(() => { const t=document.querySelector('.ed-status')?.textContent||''; const m=t.match(/(\\d+)\\s*个对象/); return m ? Number(m[1]) : -1; })()`);
  const size = () => evaluate(`(() => { const t=document.querySelector('.opt-size')?.textContent||''; const m=t.match(/([\\d.]+)\\s*×\\s*([\\d.]+)/); return m ? { w: Number(m[1]), h: Number(m[2]) } : null; })()`);
  const setNum = async (id, v) => evaluate(`(() => { const el=document.getElementById('${id}'); if(!el) return false; const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(el, '${v}'); el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); return true; })()`);
  const wins = () => evaluate(`[...document.querySelectorAll('.win')].map((w)=>w.getAttribute('data-win'))`);

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 25000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 25000);
  await sleep(900);

  // 画一块矩形并选中
  await evaluate(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'m',bubbles:true}))`);
  await sleep(220);
  const bd = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })()`);
  const px = (ux, uy) => [Math.round(bd.x + bd.w * ux), Math.round(bd.y + bd.h * uy)];
  const [x1, y1] = px(0.26, 0.26), [x2, y2] = px(0.40, 0.36);
  await drag(x1, y1, x2, y2);
  await evaluate(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'v',bubbles:true}))`);
  await sleep(200);
  await openMenu('编辑');
  await clickItem('全选');
  await sleep(300);
  const base = await size();
  check(!!base, `矩形画好并选中（${base ? base.w + '×' + base.h : '无尺寸'}）`);

  // 工具：R 旋转、矩形仍在 M
  await key('r', 82, 'KeyR');
  const cur = await evaluate(`document.querySelector('.rail-current')?.textContent?.trim() ?? ''`);
  check(cur.includes('旋转') && cur.includes('R'), `R 切到旋转工具（${cur}）`);
  const rectTip = await evaluate(`document.querySelector('[data-tip^="矩形"]')?.getAttribute('data-tip') ?? ''`);
  check(rectTip.includes('M') && !rectTip.includes('R '), `矩形工具留在 M（${rectTip}）`);
  check((await evaluate(`document.querySelector('.cv-wrap')?.style.cursor ?? ''`)) === 'crosshair', '旋转工具用了十字光标');

  // 拖动旋转：从右边中点往下方拖，绕中心转大约 90°
  const cx = Math.round((x1 + x2) / 2), cy = Math.round((y1 + y2) / 2);
  const rx = Math.round(x2), ry = Math.round(cy);
  await mouse('mouseMoved', rx, ry);
  await mouse('mousePressed', rx, ry, 1);
  for (let i = 1; i <= 10; i++) await mouse('mouseMoved', rx - (i * (rx - cx)) / 10, ry + (i * (rx - cx)) / 10, 1);
  await sleep(220);
  await shot('b103-rotate.png');
  check((await evaluate(`document.querySelectorAll('.modal-mask').length`)) === 0, '旋转过程中没有遮罩');
  await mouse('mouseReleased', cx, ry + (rx - cx));
  await sleep(400);
  const turned = await size();
  check(!!turned && Math.abs(turned.w - base.h) <= 4 && Math.abs(turned.h - base.w) <= 6, `转 90° 后宽高互换（${turned ? turned.w + '×' + turned.h : '?'}）`);

  // Shift：吸附 15°，拖一个小角度也落在 15 的倍数上
  await drag(rx, cy, rx + 6, cy + 14, 10, 8);
  const snapped = await size();
  check(!!snapped && snapped.w !== turned.w, `Shift 拖动确实转了（${turned.w}×${turned.h} → ${snapped.w}×${snapped.h}）`);

  // Alt 点按设参考点：不改几何
  const beforeAlt = await size();
  await mouse('mouseMoved', x1, cy, 0, 1);
  await mouse('mousePressed', x1, cy, 1, 1);
  await mouse('mouseReleased', x1, cy, 0, 1);
  await sleep(320);
  const afterAlt = await size();
  check(!!afterAlt && afterAlt.w === beforeAlt.w && afterAlt.h === beforeAlt.h, 'Alt 点按只设参考点，不改几何');
  await shot('b103-alt.png');

  // 撤销两次，回正
  await key('z', 90, 'KeyZ', 2);
  await key('z', 90, 'KeyZ', 2);
  const back = await size();
  check(!!back && Math.abs(back.w - base.w) <= 3 && Math.abs(back.h - base.h) <= 3, `撤销回正（${back ? back.w + '×' + back.h : '?'}）`);

  // 对象 > 变换 > 移动…
  await key('v', 86, 'KeyV');
  await sleep(180);
  await openMenu('编辑');
  await clickItem('全选');
  await sleep(250);
  await openMenu('对象');
  const labels = await menuLabels();
  check(labels.includes('移动…') && labels.includes('旋转…') && labels.includes('镜像…'), '对象菜单有移动 / 旋转 / 镜像');
  const r1 = await clickItem('移动');
  check(r1 === 'ok', `点「移动…」（${r1}）`);
  await sleep(450);
  check((await wins()).join('/') === '移动', `移动浮窗打开（${(await wins()).join('/')}）`);
  await setNum('move-dx', 140);
  await setNum('move-copies', 2);
  await sleep(200);
  const sumMove = await evaluate(`document.querySelector('.xform-summary')?.textContent?.trim() ?? ''`);
  check(sumMove.includes('移动 140') && sumMove.includes('2 个副本'), `移动摘要（${sumMove}）`);
  const n0 = await objCount();
  await evaluate(`[...document.querySelectorAll('.win .btn-primary')].pop().click()`);
  await sleep(650);
  const tMove = await toast();
  check(tMove.includes('移动：') && tMove.includes('2 个副本'), `移动提示（${tMove}）`);
  const n1 = await objCount();
  check(n1 === n0 + 2, `移动带出 2 个副本（${n0} → ${n1}）`);
  await shot('b103-move.png');

  // 全选后 对象 > 变换 > 旋转…（30° + 2 副本）
  await openMenu('编辑');
  await clickItem('全选');
  await sleep(250);
  await openMenu('对象');
  const r2 = await clickItem('旋转');
  check(r2 === 'ok', `点「旋转…」（${r2}）`);
  await sleep(450);
  check((await wins()).join('/') === '旋转', '旋转浮窗打开');
  await setNum('rot-angle', 30);
  await setNum('rot-copies', 2);
  await sleep(200);
  const sumRot = await evaluate(`document.querySelector('.xform-summary')?.textContent?.trim() ?? ''`);
  check(sumRot.includes('旋转 30°') && sumRot.includes('2 个副本'), `旋转摘要（${sumRot}）`);
  const n2 = await objCount();
  await evaluate(`[...document.querySelectorAll('.win .btn-primary')].pop().click()`);
  await sleep(650);
  const tRot = await toast();
  check(tRot.includes('旋转：') && tRot.includes('2 个副本'), `旋转提示（${tRot}）`);
  const n3 = await objCount();
  check(n3 === n2 * 3, `每个对象再带 2 个副本（${n2} → ${n3}）`);
  await shot('b103-rotate-dialog.png');

  // 全选后 对象 > 变换 > 镜像…（上下翻）
  await openMenu('编辑');
  await clickItem('全选');
  await sleep(250);
  await openMenu('对象');
  const r3 = await clickItem('镜像');
  check(r3 === 'ok', `点「镜像…」（${r3}）`);
  await sleep(450);
  check((await wins()).join('/') === '镜像', '镜像浮窗打开（单窗、无遮罩）');
  check((await evaluate(`document.querySelectorAll('.modal-mask').length`)) === 0, '镜像窗没有灰屏遮罩');
  await evaluate(`document.getElementById('reflect-h').click()`);
  await sleep(200);
  const sumRef = await evaluate(`document.querySelector('.xform-summary')?.textContent?.trim() ?? ''`);
  check(sumRef.includes('上下翻转'), `镜像摘要（${sumRef}）`);
  await evaluate(`[...document.querySelectorAll('.win .btn-primary')].pop().click()`);
  await sleep(650);
  const tRef = await toast();
  check(tRef.includes('镜像：') && tRef.includes('上下翻转'), `镜像提示（${tRef}）`);
  await shot('b103-reflect.png');

  // Ctrl+D 再次变换：重复上一次（镜像）再翻回来
  await key('d', 68, 'KeyD', 2);
  await sleep(650);
  const tAgain = await toast();
  check(tAgain.includes('镜像'), `Ctrl+D 重复镜像（${tAgain}）`);

  check((await evaluate(`document.querySelectorAll('.modal-mask').length`)) === 0, '全程没有灰屏遮罩');
  check(errors.length === 0, `无运行时异常${errors.length ? '：' + errors[0].slice(0, 160) : ''}`);
  clearTimeout(watchdog);
  ws.close();
  console.log(fails === 0 ? '\n变换家族验收通过' : `\n变换家族验收 ${fails} 处失败`);
  process.exit(fails === 0 ? 0 : 1);
}

main().catch((err) => { console.error(err.message); process.exit(1); });
