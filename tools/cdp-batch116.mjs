// 第一百一十六批验收：对象 > 混合 > 扩展（过渡定住、菜单禁用、撤销恢复）
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9920';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 混合扩展验收超时'); process.exit(2); }, 240000);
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
  const click = async (x, y, modifiers = 0) => {
    await mouse('mouseMoved', x, y, 0, modifiers);
    await mouse('mousePressed', x, y, 1, modifiers);
    await mouse('mouseReleased', x, y, 0, modifiers);
    await sleep(300);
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
    await sleep(150);
  };
  const openMenu = async (label) => {
    await evaluate(`document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
    await sleep(160);
    const hit = await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find((x)=>x.textContent.trim()==='${label}'); if(!b) return false; b.click(); return true; })()`);
    await sleep(280);
    return hit && (await evaluate(`document.querySelectorAll('.menu-pop').length > 0`));
  };
  const clickItem = async (prefix, scope = '.menu-pop:not(.menu-sub) .menu-item') => {
    const hit = await evaluate(`(() => { const it=[...document.querySelectorAll('${scope}')].find((x)=>(x.querySelector('.menu-item-label')?.textContent||'').trim().startsWith('${prefix}')); if(!it) return 'none'; const dis=!!it.disabled; it.click(); return dis?'disabled':'ok'; })()`);
    await sleep(420);
    return hit;
  };
  const itemState = (label) => evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop .menu-item')].find((x)=>(x.querySelector('.menu-item-label')?.textContent||'').trim().startsWith('${label}')); if(!it) return null; return { dis:!!it.disabled, label:(it.querySelector('.menu-item-label')?.textContent||'').trim() }; })()`);
  const childrenCount = () => evaluate(`(() => { const rows=[...document.querySelectorAll('.layer-row, .lyr-row, .layer-item')]; return rows.length; })()`);
  const layerNames = () => evaluate(`(() => [...document.querySelectorAll('.layer-name')].map((r)=>r.textContent.trim()).slice(0,40))()`);

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 25000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 25000);
  await sleep(900);

  const bd = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })()`);
  const px = (ux, uy) => [Math.round(bd.x + bd.w * ux), Math.round(bd.y + bd.h * uy)];

  await key('m', 77, 'KeyM');
  await drag(...px(0.28, 0.32), ...px(0.38, 0.42));
  await drag(...px(0.58, 0.5), ...px(0.68, 0.6));
  await key('v', 86, 'KeyV');
  await sleep(320);
  await click(...px(0.33, 0.37));
  await click(...px(0.63, 0.55), 8);
  const sel = await evaluate(`(() => { const m=document.body.innerText.match(/已选\\s*(\\d+)/); return m?Number(m[1]):-1; })()`);
  check(sel === 2, `两个矩形已选中（已选 ${sel}）`);

  // 建立混合
  await openMenu('对象');
  const blendMenu = await itemState('混合');
  check(!!blendMenu && !blendMenu.dis, '对象 > 混合 可用');
  check((await clickItem('混合')) === 'ok', '打开混合子菜单');
  await sleep(320);
  check((await clickItem('建立混合', '.menu-sub .menu-item')) === 'ok', '点「建立混合…」');
  await waitFor(`document.querySelectorAll('#blend-steps').length > 0`, 8000);
  await evaluate(`(() => { const el=document.querySelector('#blend-steps'); const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(el,'4'); el.dispatchEvent(new Event('input',{bubbles:true})); return true; })()`);
  await sleep(200);
  check(await evaluate(`document.querySelector('#blend-steps-num')?.value === '4'`), '步数改为 4');
  await evaluate(`(() => { const b=[...document.querySelectorAll('.btn-primary')].find((x)=>x.textContent.trim()==='确定'); if(!b) return false; b.click(); return true; })()`);
  await sleep(700);

  const toast1 = await evaluate(`document.querySelector('.toast')?.textContent || ''`);
  check(toast1.includes('已建立混合'), `建立提示（${toast1}）`);

  await openMenu('对象');
  await clickItem('混合');
  await sleep(300);
  const opt = await itemState('混合选项');
  check(!!opt && !opt.dis, `混合选项可用（${opt?.label}）`);
  const exp = await itemState('扩展（过渡定住）');
  check(!!exp && !exp.dis, '「扩展（过渡定住）」可用');

  await openMenu('窗口');
  check((await clickItem('打开图层面板')) === 'ok', '打开图层面板');
  await sleep(420);
  const before = await layerNames();
  check(before.length >= 1, `图层列表有 ${before.length} 行`);
  await shot('b116-blend-before.png');

  await openMenu('对象');
  await clickItem('混合');
  await sleep(300);
  check((await clickItem('扩展（过渡定住）', '.menu-sub .menu-item')) === 'ok', '点「扩展（过渡定住）」');
  await sleep(700);
  const toast2 = await evaluate(`document.querySelector('.toast')?.textContent || ''`);
  check(toast2.includes('已扩展 1 个混合'), `扩展提示（${toast2}）`);
  check(toast2.includes('4 个过渡'), '提示写定住的过渡数');

  const after = await layerNames();
  check(after.some((t) => t.includes('混合（扩展）')), `图层名加（扩展）（${after.filter((t) => t.includes('混合')).join(' / ')}）`);
  check(after.length === before.length, `图层行数不变（${before.length} → ${after.length}）`);

  await openMenu('对象');
  const parent2 = await itemState('混合');
  check(!!parent2 && parent2.dis, '扩展后「混合」整个子菜单禁用（组已不是混合）');
  await evaluate(`document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
  await sleep(200);
  await shot('b116-blend-expanded.png');

  // 撤销恢复混合
  await key('z', 90, 'KeyZ', 2);
  await sleep(650);
  const names3 = await layerNames();
  check(!names3.some((t) => t.includes('（扩展）')), `撤销后名字复原（${names3.filter((t) => t.includes('混合')).join(' / ')}）`);
  await openMenu('对象');
  const parent3 = await itemState('混合');
  check(!!parent3 && !parent3.dis, '撤销后「混合」子菜单又可用');
  await evaluate(`document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
  await sleep(200);

  check((await evaluate(`document.querySelectorAll('.win').length`)) === 0, '收尾 0 浮窗');
  check(errors.length === 0, `无运行时异常（${errors.length}）`);

  console.log(fails === 0 ? 'ALL PASS' : `FAILED ${fails}`);
  ws.close();
  clearTimeout(watchdog);
  process.exit(fails === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
