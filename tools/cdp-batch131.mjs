// 第一百三十一批验收：钢笔长度手柄 / Shift 45° / Backspace 回退 / 查找按标记·锁定 / 版本 1.3.1
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9960';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 第一百三十一批验收超时'); process.exit(2); }, 340000);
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
    await sleep(220);
  };
  const drag = async (x1, y1, x2, y2, steps = 14) => {
    await mouse('mouseMoved', x1, y1, 0);
    await mouse('mousePressed', x1, y1, 1);
    for (let i = 1; i <= steps; i++) await mouse('mouseMoved', x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps, 1);
    await mouse('mouseReleased', x2, y2, 0);
    await sleep(320);
  };
  const key = async (keyName, vk, code, modifiers = 0) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await sleep(160);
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
  const setInput = async (sel, text) => {
    const okSet = await evaluate(`(() => { const el=document.querySelector('${sel}'); if(!el) return false; const desc=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value'); desc.set.call(el, '${text}'); el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); return true; })()`);
    await sleep(260);
    return okSet;
  };
  const setSelect = async (sel, value) => {
    const okSet = await evaluate(`(() => { const el=document.querySelector('${sel}'); if(!el) return false; const desc=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value'); desc.set.call(el, '${value}'); el.dispatchEvent(new Event('change',{bubbles:true})); return true; })()`);
    await sleep(260);
    return okSet;
  };

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 25000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 25000);
  await sleep(900);
  await evaluate(`(() => { const b=document.querySelector('.dock-tab[aria-label="图层"]'); if(!b) return false; b.click(); return true; })()`);
  await sleep(400);

  check((await evaluate(`document.querySelector('.status-ver')?.textContent.trim()`)) === 'Vexa 1.3.1', '状态栏版本 1.3.1');

  const bd = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })()`);
  const px = (ux, uy) => [Math.round(bd.x + bd.w * ux), Math.round(bd.y + bd.h * uy)];

  const inkBox = () => evaluate(`(() => {
    const cv = document.querySelector('.cv-canvas');
    const c = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    const x0 = Math.round(w * 0.12), x1 = Math.round(w * 0.92), y0 = Math.round(h * 0.12), y1 = Math.round(h * 0.92);
    const d = c.getImageData(x0, y0, x1 - x0, y1 - y0).data;
    const W = x1 - x0, H = y1 - y0;
    let ink = 0, minX = 1e9, maxX = -1, minY = 1e9, maxY = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4; const r = d[i], g = d[i+1], b = d[i+2];
      if (r < 200 || g < 200 || b < 200) { ink++; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
    }
    return { ink, w: maxX - minX, h: maxY - minY, minX: x0 + minX, maxX: x0 + maxX, minY: y0 + minY, maxY: y0 + maxY, cw: w, ch: h };
  })()`);

  // ── 钢笔长度手柄
  await key('p', 80, 'KeyP');
  await sleep(300);
  const A = px(0.30, 0.30), B = px(0.44, 0.32), C = px(0.56, 0.44);
  await click(...A); await click(...B); await click(...C);
  await sleep(400);
  const before = await inkBox();
  check(before.ink > 200, `钢笔三点点出预览（${before.ink} px）`);
  const penState = async () => evaluate(`(() => { const w=document.querySelector('[data-pen]'); if(!w) return null; return JSON.parse(w.dataset.pen); })()`);
  const p0 = await penState();
  check(!!p0 && p0.n === 3, `草稿里有 3 个锚点（${p0 ? p0.n : 'null'}）`);
  await shot('b131-pen-handles.png');

  // 尾端手柄：按渲染上报的屏幕坐标精确点击
  const endTip = p0.tips.find((t) => t.side === 'end');
  check(!!endTip, `尾端手柄已画出（${endTip ? `${endTip.x},${endTip.y}` : 'none'}）`);
  const u = { x: C[0] - B[0], y: C[1] - B[1] };
  const ul = Math.hypot(u.x, u.y); u.x /= ul; u.y /= ul;
  await drag(bd.x + endTip.x, bd.y + endTip.y, Math.round(bd.x + endTip.x + u.x * 90), Math.round(bd.y + endTip.y + u.y * 90));
  await sleep(400);
  const p1 = await penState();
  check(!!p1 && p1.n === 3, `拖手柄没有多加锚点（${p1 ? p1.n : 'null'}）`);
  const moved = Math.hypot(p1.pts[2].x - p0.pts[2].x, p1.pts[2].y - p0.pts[2].y);
  const firstMoved = Math.hypot(p1.pts[0].x - p0.pts[0].x, p1.pts[0].y - p0.pts[0].y);
  check(moved > 60 && firstMoved < 2, `拖尾手柄把端点拉长 ${Math.round(moved)} 单位、首端不动（${Math.round(firstMoved)}）`);
  await shot('b131-pen-stretched.png');

  await key('Enter', 13, 'Enter');
  await sleep(700);
  const afterEnter = await penState();
  const countText = await evaluate(`document.querySelector('.status-count')?.textContent.trim()`);
  check(afterEnter === null && /1 个对象/.test(countText || ''), `回车把草稿落成路径（${countText}）`);

  // ── Backspace 回退锚点
  await key('p', 80, 'KeyP');
  await sleep(260);
  const D = px(0.30, 0.62), E = px(0.44, 0.62), F = px(0.56, 0.68);
  await click(...D); await click(...E); await click(...F);
  await sleep(360);
  const three = await penState();
  await key('Backspace', 8, 'Backspace');
  await sleep(400);
  const two = await penState();
  check(!!three && three.n === 3 && !!two && two.n === 2, `Backspace 退掉最后一个锚点（${three ? three.n : 'null'} → ${two ? two.n : 'null'}）`);
  await key('Escape', 27, 'Escape');
  await sleep(420);

  // ── Shift 45° 约束
  await key('p', 80, 'KeyP');
  await sleep(260);
  const G = px(0.66, 0.24);
  await click(...G);
  const Hx = G[0] + 90, Hy = G[1] + 34;
  await click(Hx, Hy, 8);
  await sleep(400);
  const shiftBox = await inkBox();
  check(Math.abs(shiftBox.w - shiftBox.h) < 8, `Shift 落在 45° 档（${shiftBox.w} × ${shiftBox.h}）`);
  await key('Escape', 27, 'Escape');
  await sleep(420);

  // ── 查找：标记 / 锁定 / 排序
  await key('m', 77, 'KeyM');
  await drag(...px(0.30, 0.35), ...px(0.45, 0.50));
  await key('l', 76, 'KeyL');
  await drag(...px(0.55, 0.35), ...px(0.68, 0.46));
  await key('v', 86, 'KeyV');
  await sleep(400);

  await key('Escape', 27, 'Escape');
  await sleep(300);
  await evaluate(`(() => { const b=document.querySelector('.dock-tab[aria-label="属性"]'); if(!b) return false; b.click(); return true; })()`);
  await sleep(360);
  await click(...px(0.375, 0.425));
  await sleep(420);
  const selOk = await evaluate(`(() => { const el=document.querySelector('.layer-tag-choice[data-tag="red"]'); if(!el) return 'none'; el.click(); return 'ok'; })()`);
  await sleep(500);
  check(selOk === 'ok', `选中矩形后能点红色标记（${selOk}）`);

  await evaluate(`(() => { const b=document.querySelector('.dock-tab[aria-label="图层"]'); if(!b) return false; b.click(); return true; })()`);
  await sleep(360);
  const rowOk = await evaluate(`(() => { const row=[...document.querySelectorAll('.layer-row')].find((r)=>r.textContent.includes('椭圆')); if(!row) return 'none'; row.click(); return 'ok'; })()`);
  await sleep(340);
  const lockOk = await evaluate(`(() => { const row=[...document.querySelectorAll('.layer-row')].find((r)=>r.textContent.includes('椭圆')); const btn=row?.querySelector('.layer-lock'); if(!btn) return 'none'; btn.click(); return 'ok'; })()`);
  await sleep(500);
  check(rowOk === 'ok' && lockOk === 'ok', `选中椭圆后能锁定（${rowOk} / ${lockOk}）`);

  await openMenu('选择');
  const findOpen = await clickItem('查找');
  check(findOpen === 'ok', '选择 > 查找… 能打开');
  await sleep(600);
  check((await evaluate(`!!document.querySelector('#fd-tag') && !!document.querySelector('#fd-lock')`)), '标记与锁定两个条件在');
  check((await evaluate(`document.querySelectorAll('#fd-tag option').length`)) === 8, '标记下拉八个选项');
  check((await evaluate(`document.querySelectorAll('#fd-sort option').length`)) === 5, '排序下拉新增按图层（5 项）');

  await setSelect('#fd-tag', 'red');
  await sleep(420);
  const tagRows = await evaluate(`document.querySelectorAll('.find-win .fd-row').length`);
  const tagDots = await evaluate(`document.querySelectorAll('.find-win .fd-tag').length`);
  const tagSub = await evaluate(`document.querySelector('.find-win .win-sub')?.textContent.trim()`);
  check(tagRows >= 1 && tagDots >= 1, `按红色标记筛到带色点的结果（${tagRows} 行 / ${tagDots} 个点）`);
  check(!!tagSub && /个匹配/.test(tagSub), `副标题给匹配数（${tagSub}）`);
  const tagSummary = await evaluate(`document.querySelector('.find-win .fd-foot')?.textContent.trim()`);
  check(!!tagSummary && tagSummary.includes('标记 红'), `摘要带标记条件（${tagSummary}）`);
  await shot('b131-find-tag.png');

  await evaluate(`(() => { const b=[...document.querySelectorAll('.find-win .btn')].find((x)=>x.textContent.trim()==='重置'); if(!b) return false; b.click(); return true; })()`);
  await sleep(360);
  await setSelect('#fd-lock', 'locked');
  await sleep(420);
  const lockRows = await evaluate(`document.querySelectorAll('.find-win .fd-row').length`);
  const lockFlags = await evaluate(`document.querySelectorAll('.find-win .fd-flag').length`);
  const lockSummary = await evaluate(`document.querySelector('.find-win .fd-foot')?.textContent.trim()`);
  check(lockRows >= 1 && lockFlags >= 1, `只看锁定筛到锁定对象（${lockRows} 行 / ${lockFlags} 个标记）`);
  check(!!lockSummary && lockSummary.includes('只看锁定'), `摘要带锁定条件（${lockSummary}）`);
  await shot('b131-find-lock.png');

  await evaluate(`document.querySelector('.find-win .win-close')?.click()`);
  await sleep(500);
  check((await evaluate(`(() => { const w=document.querySelector('.find-win'); return !w || !(w.offsetWidth||w.offsetHeight||w.getClientRects().length); })()`)), '关掉查找窗');
  check((await evaluate(`document.querySelectorAll('.modal-mask').length`)) === 0, '收尾 0 灰罩');
  check(errors.length === 0, `无运行时异常（${errors.length}）`);
  await shot('b131-final.png');

  console.log(fails === 0 ? 'ALL PASS' : `FAILED ${fails}`);
  ws.close();
  clearTimeout(watchdog);
  process.exit(fails === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
