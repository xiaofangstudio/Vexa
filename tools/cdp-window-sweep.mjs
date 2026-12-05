// 第 100 批补充验收：把每一个原本弹灰屏对话框的入口都点一遍，确认全都是独立浮动窗口
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9811';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 浮动窗口巡检超时'); process.exit(2); }, 300000);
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
  let failures = 0;
  const check = (cond, msg) => { if (cond) console.log('PASS', msg); else { failures++; console.log('FAIL', msg); } };
  const mouse = async (type, x, y, buttons = 0) => {
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1 });
    await sleep(45);
  };
  const drag = async (x1, y1, x2, y2, steps = 10) => {
    await mouse('mouseMoved', x1, y1);
    await mouse('mousePressed', x1, y1, 1);
    for (let i = 1; i <= steps; i++) await mouse('mouseMoved', x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps, 1);
    await mouse('mouseReleased', x2, y2);
    await sleep(260);
  };
  const winCount = () => evaluate(`document.querySelectorAll('.win').length`);
  const maskCount = () => evaluate(`document.querySelectorAll('.modal-mask, .preset-mask').length`);
  const winTitles = () => evaluate(`[...document.querySelectorAll('.win')].map((w)=>w.getAttribute('data-win')||'')`);
  const closeTop = async () => {
    const ok = await evaluate(`(() => { const a=[...document.querySelectorAll('.win')]; if(!a.length) return false; a.sort((p,q)=>(Number(getComputedStyle(p).zIndex)||0)-(Number(getComputedStyle(q).zIndex)||0)); a[a.length-1].querySelector('.win-close').click(); return true; })()`);
    await sleep(320);
    return ok;
  };
  const openMenu = async (label) => {
    const hit = await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find((x)=>x.textContent.trim()==='${label}'); if(!b) return false; b.click(); return true; })()`);
    await sleep(280);
    return hit;
  };
  const clickItem = async (prefix) => {
    const hit = await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item')].find((x)=>(x.querySelector('.menu-item-label')?.textContent||'').trim().startsWith('${prefix}')); if(!it) return false; it.click(); return true; })()`);
    await sleep(300);
    return hit;
  };
  const openSub = async (parent) => {
    const hit = await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item')].find((x)=>(x.querySelector('.menu-item-label')?.textContent||'').trim()==='${parent}'); if(!it) return false; it.click(); return true; })()`);
    await sleep(340);
    return (await evaluate(`document.querySelectorAll('.menu-sub .menu-item').length`)) > 0;
  };
  const clickSub = async (prefix) => {
    const hit = await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-sub .menu-item')].find((x)=>(x.querySelector('.menu-item-label')?.textContent||'').trim().startsWith('${prefix}')); if(!it) return false; it.click(); return true; })()`);
    await sleep(300);
    return hit;
  };
  const dismissMenus = async () => { await evaluate(`document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))`); await sleep(150); await evaluate(`document.querySelector('.cv-canvas')?.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 600, clientY: 700 }))`); await sleep(150); };

  const cases = [
    { name: '文档设置', open: async () => (await openMenu('文件')) && (await clickItem('文档设置')) },
    { name: '导出', open: async () => (await openMenu('文件')) && (await clickItem('导出')) },
    { name: '图像描摹', open: async () => (await openMenu('文件')) && (await clickItem('图像描摹')) },
    { name: '重新着色图稿', open: async () => (await openMenu('编辑')) && (await clickItem('重新着色图稿')) },
    { name: '建立混合', open: async () => (await openMenu('对象')) && (await openSub('混合')) && (await clickSub('建立混合')) },
    { name: '用变形建立', open: async () => (await openMenu('对象')) && (await openSub('封套扭曲')) && (await clickSub('用变形建立')) },
    { name: '分割为网格', open: async () => (await openMenu('对象')) && (await clickItem('分割为网格')) },
    { name: '投影', open: async () => (await openMenu('效果')) && (await clickItem('投影')) },
    { name: '高斯模糊', open: async () => (await openMenu('效果')) && (await clickItem('高斯模糊')) },
    { name: '变形', open: async () => (await openMenu('效果')) && (await clickItem('变形')) },
    { name: '文档色板', open: async () => (await openMenu('窗口')) && (await clickItem('文档色板')) },
    {
      name: '设置',
      open: async () => evaluate(`(() => { const b=[...document.querySelectorAll('button')].find((x)=>x.getAttribute('title')==='设置'); if(!b) return false; b.click(); return true; })()`),
    },
  ];

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 25000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 25000);
  await sleep(900);

  // 画两个矩形，再用「编辑 > 全选」确保选区是真的
  await evaluate(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'r',bubbles:true}))`);
  await sleep(250);
  const boardPt = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })()`);
  const px = (ux, uy) => [Math.round(boardPt.x + boardPt.w * ux), Math.round(boardPt.y + boardPt.h * uy)];
  const [a1, b1] = px(0.34, 0.3); const [a2, b2] = px(0.44, 0.4);
  const [c1, d1] = px(0.52, 0.3); const [c2, d2] = px(0.62, 0.4);
  await drag(a1, b1, a2, b2);
  await drag(c1, d1, c2, d2);
  await evaluate(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'v',bubbles:true}))`);
  await sleep(200);
  const ensureAll = async () => {
    await dismissMenus();
    await openMenu('编辑');
    await clickItem('全选');
    await sleep(280);
    return evaluate(`document.querySelector('.opt-sel-count')?.textContent?.trim() ?? ''`);
  };
  console.log('     画完并全选后：', await ensureAll());

  const needsSel = new Set(['重新着色图稿', '建立混合', '用变形建立', '分割为网格', '投影', '高斯模糊', '变形']);
  for (const c of cases) {
    await dismissMenus();
    if (needsSel.has(c.name)) console.log('     选区：', await ensureAll());
    const prev = await winCount();
    if (prev > 0) { while ((await winCount()) > 0) await closeTop(); }
    const opened = await c.open();
    await sleep(650);
    const n = await winCount();
    const titles = await winTitles();
    check(opened, `入口可点：${c.name}`);
    check(n === 1, `${c.name} 打开为单个浮动窗口（${n}：${titles.join('/')}）`);
    check((await maskCount()) === 0, `${c.name} 没有灰屏遮罩`);
    const head = await evaluate(`(() => { const w=document.querySelector('.win'); if(!w) return null; const r=w.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })()`);
    const vp = await evaluate(`({ w: window.innerWidth, h: window.innerHeight })`);
    check(!!head && head.x + 120 <= vp.w && head.y + 60 <= vp.h, `${c.name} 窗口在视口内（${head ? `${head.x},${head.y} ${head.w}×${head.h}` : 'none'} @ ${vp.w}×${vp.h}）`);
    if (n === 1) {
      const before = head;
      const hd = await evaluate(`(() => { const r=document.querySelector('.win .win-head').getBoundingClientRect(); return { x: Math.round(r.x + r.width/2), y: Math.round(r.y + r.height/2) }; })()`);
      await drag(hd.x, hd.y, hd.x - 90, hd.y + 50, 8);
      const after = await evaluate(`(() => { const r=document.querySelector('.win').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y) }; })()`);
      check(Math.abs(after.x - before.x + 90) <= 4 && Math.abs(after.y - before.y - 50) <= 4, `${c.name} 可拖动（Δ ${after.x - before.x}, ${after.y - before.y}）`);
      if (c.name === '重新着色图稿' || c.name === '文档色板' || c.name === '投影') {
        // 留几扇窗并存，最后统一截图
      } else {
        await closeTop();
        check((await winCount()) === 0, `${c.name} 关闭干净`);
      }
    }
  }

  // 多窗并存
  await dismissMenus();
  while ((await winCount()) > 0) await closeTop();
  await evaluate(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'v',bubbles:true}))`);
  await sleep(150);
  await evaluate(`(() => { const b=[...document.querySelectorAll('button')].find((x)=>x.textContent.trim()==='全选'); b?.click(); })()`);
  await sleep(250);
  await openMenu('编辑'); await clickItem('重新着色图稿'); await sleep(500);
  await openMenu('窗口'); await clickItem('文档色板'); await sleep(500);
  await openMenu('效果'); await clickItem('投影'); await sleep(600);
  const live = await winTitles();
  check(live.length >= 2, `多窗并存不打架（${live.join(' / ')}）`);
  check((await maskCount()) === 0, '多窗并存仍无遮罩');
  await shot('win-multi.png');
  while ((await winCount()) > 0) await closeTop();

  // 混合对话框单独一张（选区还在）
  await openMenu('对象'); await clickItem('建立混合'); await sleep(700);
  if ((await winCount()) === 1) await shot('win-blend.png');
  while ((await winCount()) > 0) await closeTop();

  check((await winCount()) === 0, '收尾无残留窗口');
  check((await maskCount()) === 0, '收尾无残留遮罩');
  check(errors.length === 0, `无运行时异常${errors.length ? '：' + errors[0].slice(0, 160) : ''}`);
  clearTimeout(watchdog);
  ws.close();
  console.log(failures === 0 ? '\n浮动窗口全量巡检通过' : `\n浮动窗口全量巡检 ${failures} 处失败`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => { console.error(err.message); process.exit(1); });
