// 第一百零九批验收：窗口 > 导航器面板（缩略图 / 红框视口 / 点按平移 / 滑杆与档位缩放）
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9874';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 导航器验收超时'); process.exit(2); }, 260000);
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
    await sleep(340);
  };
  const key = async (keyName, vk, code, modifiers = 0) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await sleep(300);
  };
  const openMenu = async (label) => {
    await evaluate(`document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
    await sleep(160);
    const hit = await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find((x)=>x.textContent.trim()==='${label}'); if(!b) return false; b.click(); return true; })()`);
    await sleep(280);
    return hit && (await evaluate(`document.querySelectorAll('.menu-pop').length > 0`));
  };
  const clickItem = async (prefix) => {
    const hit = await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item')].find((x)=>(x.querySelector('.menu-item-label')?.textContent||'').trim().startsWith('${prefix}')); if(!it) return 'none'; const dis=it.disabled; it.click(); return dis ? 'disabled' : 'ok'; })()`);
    await sleep(380);
    return hit;
  };
  const N = () => evaluate(`(() => {
    const w=[...document.querySelectorAll('.win')].find((x)=>x.getAttribute('data-win')==='导航器');
    if(!w) return null;
    const r=w.getBoundingClientRect();
    const th=w.querySelector('.nav-thumb')?.getBoundingClientRect();
    const bx=w.querySelector('#nav-box')?.getBoundingClientRect();
    const cv=w.querySelector('.nav-canvas');
    let ink=0, sigNum=0;
    if(cv){ const c=cv.getContext('2d'); const d=c.getImageData(0,0,cv.width,cv.height).data; for(let i=3;i<d.length;i+=4){ if(d[i]>0) ink++; sigNum=(sigNum + (d[i-3]+d[i-2]+d[i-1]+d[i])*((i%997)+1)) % 1000000007; } }
    return {
      w: Math.round(r.width), wins: document.querySelectorAll('.win').length, masks: document.querySelectorAll('.modal-mask').length,
      thumb: th ? { x: Math.round(th.x), y: Math.round(th.y), w: Math.round(th.width), h: Math.round(th.height) } : null,
      box: bx ? { x: +(bx.x-(th?.x??0)).toFixed(1), y: +(bx.y-(th?.y??0)).toFixed(1), w: +bx.width.toFixed(1), h: +bx.height.toFixed(1) } : null,
      pct: w.querySelector('#nav-pct')?.textContent?.trim() ?? '',
      sub: w.querySelector('.win-sub')?.textContent?.trim() ?? '',
      status: document.querySelector('.status-zoom-label')?.textContent?.trim() ?? '',
      slider: (()=>{ const el=w.querySelector('#nav-slider'); return el ? Number(el.value) : -1; })(),
      ink,
      sigNum,
    };
  })()`);
  const setSlider = async (v) => evaluate(`(() => { const el=document.querySelector('#nav-slider'); if(!el) return false; const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(el,'${v}'); el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); return true; })()`);
  const clickSel = async (sel) => evaluate(`(() => { const el=document.querySelector('${sel}'); if(!el) return false; el.click(); return true; })()`);

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 25000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 25000);
  await sleep(900);

  // 先画两个对象，缩略图才有内容
  const bd = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })()`);
  const px = (ux, uy) => [Math.round(bd.x + bd.w * ux), Math.round(bd.y + bd.h * uy)];
  await key('m', 77, 'KeyM');
  await drag(...px(0.30, 0.30), ...px(0.44, 0.44));
  await key('v', 86, 'KeyV');

  check(await openMenu('窗口'), '窗口菜单可开');
  check((await clickItem('导航器面板')) === 'ok', '点开「导航器面板」');
  await waitFor(`[...document.querySelectorAll('.win')].some((w)=>w.getAttribute('data-win')==='导航器')`, 6000);
  await sleep(700);
  const n0 = await N();
  // 双击标题栏把导航器吸到顶部居中，避免浮窗压住画布落点
  await evaluate(`(() => { const w=[...document.querySelectorAll('.win')].find((x)=>x.getAttribute('data-win')==='导航器'); w.querySelector('.win-head').dispatchEvent(new MouseEvent('dblclick',{bubbles:true})); return true; })()`);
  await sleep(350);
  const n0b = await N();
  check(n0b.thumb.y < 130, `导航器吸顶（y=${n0b.thumb.y}）`);
  check(!!n0, '导航器浮窗出现');
  check(n0.w === 260, `面板宽 260（实际 ${n0.w}）`);
  check(n0.masks === 0 && n0.wins === 1, '无遮罩、只有一个浮窗');
  check(!!n0.thumb && n0.thumb.w === 236 && n0.thumb.h === 170, `缩略图 236×170（${n0.thumb?.w}×${n0.thumb?.h}）`);
  check(n0.ink > 40, `缩略图有画面（采样像素 ${n0.ink}）`);
  check(n0.pct === n0.status, `面板与状态栏缩放一致 ${n0.pct} / ${n0.status}`);
  check(!!n0.box && n0.box.w > 20 && n0.box.h > 20, `红框视口出现 ${n0.box?.w}×${n0.box?.h}`);
  await shot('b109-nav-open.png');

  // 点缩略图右下 → 视口框右下移，缩放不变
  const cx = n0b.thumb.x + n0b.thumb.w * 0.86;
  const cy = n0b.thumb.y + n0b.thumb.h * 0.82;
  await mouse('mouseMoved', cx, cy, 0);
  await mouse('mousePressed', cx, cy, 1);
  await mouse('mouseReleased', cx, cy, 0);
  await sleep(500);
  const n1 = await N();
  check(n1.box.x > n0.box.x && n1.box.y > n0.box.y, `点按后视口框移到右下 (${n0.box.x},${n0.box.y}) → (${n1.box.x},${n1.box.y})`);
  check(n1.pct === n0.pct, `点按平移不改缩放（${n1.pct}）`);

  // 拖缩略图 → 视口框继续跟
  const dx0 = n1.thumb.x + n1.thumb.w * 0.85;
  const dy0 = n1.thumb.y + n1.thumb.h * 0.8;
  await drag(dx0, dy0, n1.thumb.x + n1.thumb.w * 0.15, n1.thumb.y + n1.thumb.h * 0.22, 10);
  const n2 = await N();
  check(n2.box.x < n1.box.x && n2.box.y < n1.box.y, `拖动缩略图后视口框回到左上 (${n1.box.x},${n1.box.y}) → (${n2.box.x},${n2.box.y})`);

  // 滑杆放大 → 百分比上升、红框变小
  check(await setSlider(820), '滑杆可写值');
  await sleep(500);
  const n3 = await N();
  check(parseInt(n3.pct) > parseInt(n2.pct), `滑杆放大 ${n2.pct} → ${n3.pct}`);
  check(n3.status === n3.pct, `状态栏同步 ${n3.status}`);
  check(n3.box.w < n2.box.w, `放大后红框变窄 ${n2.box.w} → ${n3.box.w}`);


  // ＋ / －
  check(await clickSel('#nav-out'), '点缩小按钮');
  await sleep(400);
  const n4 = await N();
  check(parseInt(n4.pct) < parseInt(n3.pct), `缩小按钮生效 ${n3.pct} → ${n4.pct}`);
  check(await clickSel('#nav-in'), '点放大按钮');
  await sleep(400);
  const n5 = await N();
  check(parseInt(n5.pct) > parseInt(n4.pct), `放大按钮生效 ${n4.pct} → ${n5.pct}`);

  // 档位
  check(await clickSel('.nav-preset-btn'), '点「档位」');
  await sleep(400);
  const n6 = await N();
  check(['5%', '6%', '13%', '25%', '50%', '67%', '100%', '150%', '200%', '300%', '400%', '600%', '800%', '1200%', '1600%', '2400%', '3200%', '4800%', '6400%'].includes(n6.pct), `对齐到常用档位 ${n6.pct}`);

  // 适合画板
  check(await clickSel('#nav-fit'), '点「适合」');
  await sleep(500);
  const n7 = await N();
  check(n7.pct === n0.pct, `适合画板回到 ${n0.pct}（实际 ${n7.pct}）`);
  check(Math.abs(n7.box.w - n0.box.w) <= 1, `红框回到初始宽度 ${n7.box.w}`);

  // 适合之后居中放大：画布应仍是画板纸白，红框缩到很小（这一步顺带截验收图）
  check(await setSlider(820), '居中放大：滑杆可写值');
  await sleep(700);
  const mid = await evaluate(`(() => { const c=document.querySelector('.cv-canvas'); const g=c.getContext('2d'); let ok=0; for (const [u,v] of [[0.30,0.30],[0.50,0.30],[0.70,0.30],[0.30,0.50],[0.50,0.50],[0.70,0.50],[0.30,0.70],[0.50,0.70],[0.70,0.70]]) { const d=g.getImageData(Math.round(c.width*u), Math.round(c.height*v), 1, 1).data; if (d[0]>250 && d[1]>250 && d[2]>250) ok++; } return ok; })()`);
  check(mid >= 6, `居中放大后画布仍是纸白（${mid}/9）`);
  await shot('b109-nav-zoom.png');
  check(await clickSel('#nav-fit'), '放大后回到适合');
  await sleep(400);

  // 缩略图随文档更新
  await key('m', 77, 'KeyM');
  await drag(...px(0.40, 0.55), ...px(0.52, 0.66));
  await key('v', 86, 'KeyV');
  await sleep(600);
  const n8 = await N();
  check(n8.sigNum !== n0.sigNum, `画新对象后缩略图重绘（像素校验 ${n0.sigNum} → ${n8.sigNum}）`);

  // F8 不干扰、关闭收尾
  check(await openMenu('窗口'), '窗口菜单再开');
  check((await clickItem('导航器面板')) === 'ok', '从菜单关闭导航器');
  await sleep(350);
  check((await evaluate(`document.querySelectorAll('.win').length`)) === 0, '收尾无残留浮窗');
  check(errors.length === 0, `无运行时异常（${errors.length}）`);

  ws.close();
  clearTimeout(watchdog);
  console.log(fails === 0 ? 'ALL PASS' : `FAILED ${fails}`);
  process.exit(fails === 0 ? 0 : 1);
}

main().catch((e) => { console.error('CDP 失败', e); process.exit(1); });
