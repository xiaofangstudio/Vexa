// 第一百一十七批验收：窗口 > 链接面板（符号实例清单、引用计数、搜索、定位、Esc 关闭）
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9928';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 链接面板验收超时'); process.exit(2); }, 240000);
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
  const itemCheck = (label) => evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop .menu-item')].find((x)=>(x.querySelector('.menu-item-label')?.textContent||'').trim().startsWith('${label}')); if(!it) return null; return (it.querySelector('.menu-item-check')?.textContent||'').trim(); })()`);
  const rowCount = () => evaluate(`document.querySelectorAll('.links-win .lk-row').length`);
  const rows = () => evaluate(`(() => [...document.querySelectorAll('.links-win .lk-row')].map((r)=>({ kind:r.querySelector('.lk-kind')?.textContent.trim(), name:r.querySelector('.lk-name')?.textContent.trim(), dim:r.querySelector('.lk-dim')?.textContent.trim(), status:r.querySelector('.lk-status')?.textContent.trim() })))()`);
  const zoomLabel = () => evaluate(`document.querySelector('.status-zoom-label')?.textContent.trim() || ''`);
  const setInput = async (sel, text) => {
    await evaluate(`(() => { const el=document.querySelector('${sel}'); if(!el) return false; const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(el, '${text}'); el.dispatchEvent(new Event('input',{bubbles:true})); return true; })()`);
    await sleep(260);
  };

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 25000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 25000);
  await sleep(900);

  const bd = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })()`);
  const px = (ux, uy) => [Math.round(bd.x + bd.w * ux), Math.round(bd.y + bd.h * uy)];

  // 造数据：矩形 → 建符号 → 置入两个实例
  await key('m', 77, 'KeyM');
  await drag(...px(0.26, 0.3), ...px(0.4, 0.44));
  await key('v', 86, 'KeyV');
  await sleep(320);

  await openMenu('窗口');
  check((await clickItem('打开符号面板')) === 'ok', '打开符号面板');
  await waitFor(`document.querySelectorAll('.sym-panel .gs-btn.gs-primary').length > 0`, 8000);
  await sleep(400);
  const created = await evaluate(`(() => { const b=document.querySelector('.sym-panel .gs-btn.gs-primary'); if(!b||b.disabled) return 'disabled'; b.click(); return 'ok'; })()`);
  check(created === 'ok', `新建符号（${created}）`);
  await sleep(600);
  check((await evaluate(`document.querySelectorAll('.sym-panel .sym-list .sym-thumb').length`)) >= 1, '符号已出现在列表');

  const place = async (n) => {
    const r = await evaluate(`(() => { const b=document.querySelector('.sym-place'); if(!b) return 'none'; b.click(); return 'ok'; })()`);
    await sleep(500);
    return r;
  };
  check((await place()) === 'ok', '置入第 1 个实例');
  check((await place()) === 'ok', '置入第 2 个实例');
  const selN = await evaluate(`(() => { const m=document.body.innerText.match(/已选\\s*(\\d+)/); return m?Number(m[1]):-1; })()`);
  check(selN === 1, `置入后自动选中 1 个（已选 ${selN}）`);

  // 窗口 > 链接
  await openMenu('窗口');
  const linkLabel = await evaluate(`(() => [...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item')].some((x)=>(x.querySelector('.menu-item-label')?.textContent||'').trim()==='链接'))()`);
  check(linkLabel === true, '窗口菜单里有「链接」');
  check((await itemCheck('链接')) === '', '打开前未勾选');
  check((await clickItem('链接')) === 'ok', '点「链接」');
  await waitFor(`document.querySelectorAll('.links-win').length > 0`, 8000);
  await sleep(500);

  check((await rowCount()) === 2, `两个符号实例各一行（${await rowCount()}）`);
  const rs = await rows();
  check(rs.every((r) => r.kind === '符号'), `类型都是符号（${rs.map((r) => r.kind).join('/')}）`);
  check(rs.every((r) => r.status === '符号引用 2'), `状态显示引用次数（${rs.map((r) => r.status).join('/')}）`);
  check(rs.every((r) => /\d+ × \d+/.test(r.dim || '')), `尺寸列有值（${rs.map((r) => r.dim).join('/')}）`);
  const title = await evaluate(`document.querySelector('.links-win .win-title')?.textContent.trim()`);
  check(title === '链接', `窗口标题（${title}）`);
  const sub = await evaluate(`document.querySelector('.links-win .win-sub')?.textContent.trim()`);
  check(sub === '2 个链接', `副标题计数（${sub}）`);
  const foot = await evaluate(`document.querySelector('.links-win .lk-foot')?.innerText.replace(/\\s+/g,' ').trim()`);
  check(foot.includes('2 个符号实例'), `页脚汇总（${foot}）`);
  const sq = await evaluate(`(() => { const el=document.querySelector('.links-win .lk-list'); return { sw: el.scrollWidth, cw: el.clientWidth }; })()`);
  check(sq.sw <= sq.cw + 1, `清单不横向溢出（${sq.sw}/${sq.cw}）`);
  check((await evaluate(`document.querySelectorAll('.modal-mask').length`)) === 0, '没有灰罩');

  await shot('b117-links-list.png');

  // 搜索
  await setInput('#lk-search', '符号');
  check((await rowCount()) === 2, `按类型搜索命中 2（${await rowCount()}）`);
  await setInput('#lk-search', 'zzz');
  check((await rowCount()) === 0, '无命中 0 行');
  const empty = await evaluate(`document.querySelector('#lk-empty')?.textContent.trim()`);
  check(empty === '没有匹配的链接', `空态文案（${empty}）`);
  const sub2 = await evaluate(`document.querySelector('.links-win .win-sub')?.textContent.trim()`);
  check(sub2 === '0 / 2 个链接', `副标题过滤计数（${sub2}）`);
  await setInput('#lk-search', '');
  check((await rowCount()) === 2, '清空搜索恢复 2 行');

  // 定位
  const z0 = await zoomLabel();
  await evaluate(`document.querySelectorAll('.links-win .lk-locate')[1].click()`);
  await sleep(700);
  const z1 = await zoomLabel();
  const toast = await evaluate(`document.querySelector('.toast')?.textContent || ''`);
  check(toast.includes('已定位'), `定位提示（${toast}）`);
  check(z0 !== z1, `定位后缩放变化（${z0} → ${z1}）`);
  check((await evaluate(`document.querySelectorAll('.links-win .lk-row.is-on').length`)) === 1, '定位行高亮 1 行');

  // 双击行也定位
  const rowBox = await evaluate(`(() => { const r=document.querySelectorAll('.links-win .lk-row')[0].getBoundingClientRect(); return { x: Math.round(r.x + r.width/2), y: Math.round(r.y + r.height/2) }; })()`);
  await click(rowBox.x, rowBox.y);
  await click(rowBox.x, rowBox.y);
  await sleep(600);
  const toast2 = await evaluate(`document.querySelector('.toast')?.textContent || ''`);
  check(toast2.includes('已定位'), `双击行也定位（${toast2}）`);

  // 菜单勾选状态
  await openMenu('窗口');
  check((await itemCheck('链接')) === '✓', '打开后菜单打勾');
  await evaluate(`document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
  await sleep(220);

  await shot('b117-links-end.png');

  // Esc 关闭
  await key('Escape', 27, 'Escape');
  await sleep(400);
  check((await evaluate(`document.querySelectorAll('.links-win').length`)) === 0, 'Esc 关闭链接面板');
  await openMenu('窗口');
  check((await itemCheck('链接')) === '', '关闭后菜单取消勾选');
  await evaluate(`document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
  await sleep(220);

  check((await evaluate(`document.querySelectorAll('.win').length`)) === 0, '收尾 0 浮窗');
  check(errors.length === 0, `无运行时异常（${errors.length}）`);

  console.log(fails === 0 ? 'ALL PASS' : `FAILED ${fails}`);
  ws.close();
  clearTimeout(watchdog);
  process.exit(fails === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
