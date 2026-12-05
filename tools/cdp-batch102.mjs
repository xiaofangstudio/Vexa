// 第一百零二批验收：缩放工具 S（Alt 参考点 / Shift 等比）+ 对象 > 变换 > 缩放…
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9831';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 缩放验收超时'); process.exit(2); }, 240000);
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
    await sleep(320);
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

  // 画一块矩形
  await evaluate(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'r',bubbles:true}))`);
  await sleep(220);
  const bd = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })()`);
  const px = (ux, uy) => [Math.round(bd.x + bd.w * ux), Math.round(bd.y + bd.h * uy)];
  const [x1, y1] = px(0.26, 0.26), [x2, y2] = px(0.38, 0.38);
  await drag(x1, y1, x2, y2);
  await evaluate(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'v',bubbles:true}))`);
  await sleep(200);
  await openMenu('编辑');
  await clickItem('全选');
  await sleep(300);
  const base = await size();
  check(!!base, `矩形画好并选中（${base ? base.w + '×' + base.h : '无尺寸'}）`);

  // 快捷键：S = 缩放工具，星形挪到 ⇧S
  await key('s', 83, 'KeyS');
  const cur = await evaluate(`document.querySelector('.rail-current')?.textContent?.trim() ?? ''`);
  check(cur.includes('缩放') && cur.includes('S'), `S 切到缩放工具（${cur}）`);
  const starTip = await evaluate(`document.querySelector('[data-tip^="星形"]')?.getAttribute('data-tip') ?? ''`);
  check(starTip.includes('⇧S'), `星形改挂 ⇧S（${starTip}）`);
  check((await evaluate(`document.querySelector('.cv-wrap')?.style.cursor ?? ''`)) === 'nwse-resize', '缩放工具设了缩放光标');
  await shot('b102-tool.png');

  // 拖右侧中点向右：绕中心横向放大，纵向不变
  const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
  const halfW = (x2 - x1) / 2;
  await drag(Math.round(x2), Math.round(cy), Math.round(x2 + halfW), Math.round(cy));
  const wide = await size();
  check(!!wide && wide.w > base.w * 1.6, `拖拽横向放大（${base.w} → ${wide ? wide.w : '?'}）`);
  check(!!wide && Math.abs(wide.h - base.h) <= 2, `高度保持（${wide ? wide.h : '?'}）`);
  await shot('b102-drag.png');

  // Shift 等比：从右侧中点斜拖，宽高比不变
  const b2 = await size();
  await drag(Math.round(bd.x + bd.w * 0.38), Math.round(cy), Math.round(bd.x + bd.w * 0.44), Math.round(cy + 40), 12, 8);
  const uni = await size();
  const r2 = b2 ? b2.w / b2.h : 0;
  const ru = uni ? uni.w / uni.h : 0;
  check(!!uni && Math.abs(ru - r2) < 0.02 && uni.w !== b2.w, `Shift 等比：宽高比不变（${b2.w}×${b2.h} → ${uni ? uni.w + '×' + uni.h : '?'}）`);

  // 撤销两次回到基态，再验 Alt 设参考点
  await key('z', 90, 'KeyZ', 2);
  await key('z', 90, 'KeyZ', 2);
  const back = await size();
  check(!!back && Math.abs(back.w - base.w) <= 2 && Math.abs(back.h - base.h) <= 2, `撤销回到基态（${back ? back.w + '×' + back.h : '?'}）`);

  await mouse('mouseMoved', Math.round(x1), Math.round(cy), 0, 1);
  await mouse('mousePressed', Math.round(x1), Math.round(cy), 1, 1);
  await mouse('mouseReleased', Math.round(x1), Math.round(cy), 0, 1);
  await sleep(320);
  const afterAlt = await size();
  check(!!afterAlt && afterAlt.w === back.w, 'Alt 点按只设参考点，不改几何');
  // 参考点在左边中点：从中心往右拖同样的半宽，宽翻倍（若参考点仍在中心则不会变）
  await drag(Math.round((x1 + x2) / 2), Math.round(cy), Math.round(x2), Math.round(cy));
  const anchored = await size();
  check(!!anchored && anchored.w > back.w * 1.8, `绕新参考点放大（${back.w} → ${anchored ? anchored.w : '?'}）`);
  await shot('b102-alt.png');

  // 撤销这一刀，回基态
  await key('z', 90, 'KeyZ', 2);

  // 菜单：对象 > 变换 > 缩放…
  await key('v', 86, 'KeyV');
  await sleep(200);
  await openMenu('编辑');
  await clickItem('全选');
  await sleep(300);
  await openMenu('对象');
  const labels = await menuLabels();
  check(labels.includes('缩放…'), '对象菜单有「缩放…」');
  const res1 = await clickItem('缩放');
  check(res1 === 'ok', `点「缩放…」（${res1}）`);
  await sleep(500);
  const w = await wins();
  check(w.length === 1 && w[0] === '缩放', `缩放浮窗打开（${w.join('/')}）`);
  check((await evaluate(`document.querySelectorAll('.modal-mask').length`)) === 0, '缩放窗没有灰屏遮罩');
  await shot('b102-dialog.png');

  // 等比 200% + 左上参考点 + 2 个副本
  await evaluate(`document.getElementById('scale-ref-nw').click()`);
  await setNum('scale-x', 70);
  await setNum('scale-copies', 2);
  await sleep(220);
  const summary = await evaluate(`document.querySelector('.xform-summary')?.textContent?.trim() ?? ''`);
  check(summary.includes('等比 70%') && summary.includes('左上') && summary.includes('2 个副本'), `预览摘要（${summary}）`);
  const n0 = await objCount();
  await evaluate(`[...document.querySelectorAll('.win .btn-primary')].pop().click()`);
  await sleep(700);
  const t1 = await toast();
  check(t1.includes('缩放：') && t1.includes('1 个对象') && t1.includes('3 个副本') === false && t1.includes('2 个副本'), `应用提示（${t1}）`);
  const n1 = await objCount();
  check(n1 === n0 + 2, `对象数 ${n0} → ${n1}（加 2 个副本）`);
  check((await evaluate(`document.querySelector('.opt-sel-count')?.textContent?.trim() ?? ''`)).includes('3'), '缩放后选中原对象与副本');
  await shot('b102-applied.png');

  // Ctrl+D 再次变换：同一参数再做一遍
  await key('d', 68, 'KeyD', 2);
  await sleep(700);
  const t2 = await toast();
  const n2 = await objCount();
  check(t2.includes('缩放'), `Ctrl+D 再次变换（${t2}）`);
  check(n2 === n1 + 6, `再次变换每份再生 2 副本（${n1} → ${n2}）`);
  await shot('b102-final.png');

  check((await evaluate(`document.querySelectorAll('.modal-mask').length`)) === 0, '全程没有灰屏遮罩');
  check(errors.length === 0, `无运行时异常${errors.length ? '：' + errors[0].slice(0, 160) : ''}`);
  clearTimeout(watchdog);
  ws.close();
  console.log(fails === 0 ? '\n缩放工具验收通过' : `\n缩放工具验收 ${fails} 处失败`);
  process.exit(fails === 0 ? 0 : 1);
}

main().catch((err) => { console.error(err.message); process.exit(1); });
