// 第一百一十四批验收：隔离模式（双击进组、面包屑、Esc/退出、组外点击被挡、组外变淡）
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9918';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 隔离模式验收超时'); process.exit(2); }, 260000);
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
    await sleep(320);
  };
  const dblclick = async (x, y) => {
    await mouse('mouseMoved', x, y);
    for (const count of [1, 2]) {
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: count });
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: count });
      await sleep(60);
    }
    await sleep(480);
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
    await sleep(110);
  };
  const openMenu = async (label) => {
    await evaluate(`document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
    await sleep(160);
    const hit = await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find((x)=>x.textContent.trim()==='${label}'); if(!b) return false; b.click(); return true; })()`);
    await sleep(280);
    return hit && (await evaluate(`document.querySelectorAll('.menu-pop').length > 0`));
  };
  const clickItem = async (prefix) => {
    const hit = await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item')].find((x)=>(x.querySelector('.menu-item-label')?.textContent||'').trim().startsWith('${prefix}')); if(!it) return 'none'; const r={dis:!!it.disabled, key:(it.querySelector('.menu-item-key')?.textContent||'').trim()}; it.click(); return r.dis?'disabled':(it.closest('.menu-pop')?'ok':'ok'); })()`);
    await sleep(380);
    return hit;
  };
  const itemState = async (label) => evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop .menu-item')].find((x)=>(x.querySelector('.menu-item-label')?.textContent||'').trim().startsWith('${label}')); if(!it) return null; return { dis:!!it.disabled, key:(it.querySelector('.menu-item-key')?.textContent||'').trim() }; })()`);
  const bar = () => evaluate(`(() => { const el=document.querySelector('.cv-iso'); if(!el) return null; const r=el.getBoundingClientRect(); const cv=document.querySelector('.cv-canvas').getBoundingClientRect(); return { w:Math.round(r.width), h:Math.round(r.height), top:Math.round(r.top-cv.top), left:Math.round(r.left-cv.left), cvW:Math.round(cv.width), tag:(el.querySelector('.cv-iso-tag')?.textContent||'').trim(), crumbs:[...el.querySelectorAll('.cv-iso-crumb')].map(x=>({t:x.textContent.trim(), cur:x.classList.contains('is-current')})), count:(el.querySelector('.cv-iso-count')?.textContent||'').trim(), exit:!!el.querySelector('.cv-iso-exit'), overflow: el.scrollWidth - el.clientWidth }; })()`);
  const selectedCount = () => evaluate(`(() => { const m=document.body.innerText.match(/已选\\s*(\\d+)/); return m?Number(m[1]):-1; })()`);
  const pixelAt = (x, y) => evaluate(`(() => { const cv=document.querySelector('.cv-canvas'); const r=cv.getBoundingClientRect(); const dpr=cv.width/r.width; const g=cv.getContext('2d'); const d=g.getImageData(Math.round((${x}-r.left)*dpr), Math.round((${y}-r.top)*dpr), 1, 1).data; return [d[0],d[1],d[2],d[3]]; })()`);
  const lum = (p) => Math.round(p[0] * 0.299 + p[1] * 0.587 + p[2] * 0.114);

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 25000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 25000);
  await sleep(900);

  const bd = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })()`);
  const px = (ux, uy) => [Math.round(bd.x + bd.w * ux), Math.round(bd.y + bd.h * uy)];

  // 三个矩形：A、B 编组，C 留在组外
  await key('m', 77, 'KeyM');
  await drag(...px(0.28, 0.3), ...px(0.4, 0.44));
  await drag(...px(0.42, 0.32), ...px(0.54, 0.46));
  await drag(...px(0.62, 0.34), ...px(0.74, 0.48));
  await key('v', 86, 'KeyV');
  await sleep(300);

  const aC = px(0.34, 0.37);
  const bC = px(0.48, 0.39);
  const cC = px(0.68, 0.41);
  await click(...aC);
  check((await selectedCount()) === 1, `先选中 A（已选 ${await selectedCount()}）`);
  await click(...bC, 8); // Shift 加选
  check((await selectedCount()) === 2, `Shift 加选 B（已选 ${await selectedCount()}）`);

  await openMenu('对象');
  const isoBefore = await itemState('隔离选中的组');
  check(!!isoBefore && isoBefore.dis, '只选路径时「隔离选中的组」禁用');
  check((await clickItem('编组')) === 'ok', '编组 A+B');
  await sleep(400);
  check((await selectedCount()) === 1, `编组后已选 1（${await selectedCount()}）`);

  const pre = await pixelAt(...cC);

  // 进入隔离（菜单入口）
  await openMenu('对象');
  const isoItem = await itemState('隔离选中的组');
  check(!!isoItem && !isoItem.dis, '选中组后「隔离选中的组」可用');
  const exitBefore = await itemState('退出隔离模式');
  check(!!exitBefore && exitBefore.dis, '未隔离时「退出隔离模式」禁用');
  check((await clickItem('隔离选中的组')) === 'ok', '菜单进入隔离');
  await sleep(520);

  const b0 = await bar();
  check(!!b0, '隔离横条出现');
  check(b0.tag === '隔离模式', `横条标签（${b0?.tag}）`);
  check(b0.crumbs.length === 2, `面包屑 2 段（${b0?.crumbs.length}）`);
  check(b0.crumbs[1]?.cur === true, '最后一段标为当前层');
  check(b0.crumbs[0]?.t.length > 0, `首段是画板（${b0?.crumbs[0]?.t}）`);
  check(b0.count === '2 个对象', `组内计数（${b0?.count}）`);
  check(b0.exit, '有「退出」按钮');
  check(b0.h === 30 && b0.top === 12 && b0.left === 12, `横条位置与高度（top ${b0?.top} left ${b0?.left} h ${b0?.h}）`);
  check(b0.w <= b0.cvW - 24, `横条不超画布（${b0?.w} / ${b0?.cvW}）`);
  check(b0.overflow <= 0, `横条无横向溢出（${b0?.overflow}）`);
  check((await evaluate(`document.querySelectorAll('.modal-mask').length`)) === 0, '无遮罩');
  check((await selectedCount()) === 2, `进入后选中组内 2 个对象（${await selectedCount()}）`);

  // 组外对象变淡：C 中心亮度变高
  const dim = await pixelAt(...cC);
  check(lum(dim) >= lum(pre) + 10, `组外对象变淡（亮度 ${lum(pre)} → ${lum(dim)}）`);
  await shot('b114-isolate.png');

  // 点组外对象不该选中它
  await click(...cC);
  check(!!(await bar()), '点组外对象后仍在隔离');
  check((await selectedCount()) === 0, `组外对象不会被选中（已选 ${await selectedCount()}）`);

  // Esc 退出
  await key('Escape', 27, 'Escape');
  await sleep(420);
  check(!(await bar()), 'Esc 退出隔离');
  check((await selectedCount()) === 1, `退出后整组被选中（${await selectedCount()}）`);
  const toast = await evaluate(`document.querySelector('.toast')?.textContent || ''`);
  check(toast.includes('已退出隔离模式'), `退出提示（${toast}）`);

  const after = await pixelAt(...cC);
  check(Math.abs(lum(after) - lum(pre)) <= 6, `退出后组外对象恢复（${lum(dim)} → ${lum(after)}，原 ${lum(pre)}）`);

  // 双击进组
  await dblclick(...px(0.34, 0.37));
  check(!!(await bar()), '双击组内对象进入隔离');
  const b1 = await bar();
  check(b1.crumbs.length === 2, `双击后面包屑 2 段（${b1?.crumbs.length}）`);

  // 面包屑点画板退出
  check(await evaluate(`(() => { const b=document.querySelector('.cv-iso-crumb'); if(!b) return false; b.click(); return true; })()`), '点面包屑首段');
  await sleep(450);
  check(!(await bar()), '点画板面包屑退出隔离');

  // 再进一次，用「退出」按钮
  await click(...aC);
  await openMenu('对象');
  await clickItem('隔离选中的组');
  await sleep(420);
  check(!!(await bar()), '再次进入隔离');
  check(await evaluate(`(() => { const b=document.querySelector('.cv-iso-exit'); if(!b) return false; b.click(); return true; })()`), '点「退出」按钮');
  await sleep(450);
  check(!(await bar()), '退出按钮生效');

  check((await evaluate(`document.querySelectorAll('.win').length`)) === 0, '收尾 0 浮窗');
  check(errors.length === 0, `无运行时异常（${errors.length}）`);

  console.log(fails === 0 ? 'ALL PASS' : `FAILED ${fails}`);
  ws.close();
  clearTimeout(watchdog);
  process.exit(fails === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
