import fs from 'node:fs';

const port = process.env.CDP_PORT || '9402';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 90 验收超时'); process.exit(2); }, 240000);
  const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const page = targets.find((t) => t.type === 'page');
  if (!page) throw new Error('没有找到 Vexa 页面');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let seq = 0;
  const pending = new Map();
  const errors = [];
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params?.exceptionDetails?.exception?.description ?? 'exception');
    if (!msg.id) return;
    const slot = pending.get(msg.id);
    if (!slot) return;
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
  const waitFor = async (expression, timeout = 15000) => {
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
  const assert = (cond, msg) => { if (!cond) throw new Error(`断言失败：${msg}`); console.log('PASS', msg); };
  const key = async (keyName, vk, code, modifiers = 0) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers, text: keyName.length === 1 && !modifiers ? keyName : undefined });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await sleep(280);
  };
  const mouse = async (type, x, y, buttons = 0) => {
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1 });
    await sleep(45);
  };
  const drag = async (x1, y1, x2, y2, steps = 10) => {
    await mouse('mouseMoved', x1, y1);
    await mouse('mousePressed', x1, y1, 1);
    for (let i = 1; i <= steps; i++) await mouse('mouseMoved', x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps, 1);
    await mouse('mouseReleased', x2, y2);
    await sleep(420);
  };
  const selCount = () => evaluate(`Number(document.querySelector('.opt-sel-count')?.textContent ?? '0')`);
  const setFill = (hex) => evaluate(`(() => {
    const sec=[...document.querySelectorAll('.dock-sec')].find((s)=>s.querySelector('.dock-sec-head')?.textContent.trim()==='填充');
    const inp=sec?.querySelector('input[type=color]');
    if(!inp) return null;
    const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
    inp.focus(); setter.call(inp, '${hex}');
    inp.dispatchEvent(new Event('input',{bubbles:true}));
    inp.blur();
    return inp.value.toLowerCase();
  })()`);
  const openMenu = async (label) => {
    await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find((x)=>x.textContent.trim()==='${label}'); b.click(); return true; })()`);
    await sleep(280);
  };
  const clickMenuItem = async (prefix) => {
    const hit = await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop .menu-item')].find((x)=>x.textContent.trim().startsWith('${prefix}')); if(!it) return false; it.click(); return true; })()`);
    await sleep(400);
    return hit;
  };
  const canvasHash = () => evaluate(`(() => {
    const cv=document.querySelector('.cv-canvas'); if(!cv) return '';
    const d=cv.toDataURL(); let h=0;
    for(let i=0;i<d.length;i+=97) h=(h*31+d.charCodeAt(i))|0;
    return String(h)+':'+d.length;
  })()`);

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 20000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 20000);
  await sleep(900);
  const geom = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; })()`);
  const at = (fx, fy) => [geom.x + geom.w * fx, geom.y + geom.h * fy];

  /* ---- 画一块矩形并选中 ---- */
  await key('m', 77, 'KeyM');
  await drag(...at(0.18, 0.3), ...at(0.52, 0.56), 8);
  const fill = await setFill('#d94f3d');
  assert(fill === '#d94f3d', `矩形填充 ${fill}`);
  await key('v', 86, 'KeyV');
  await drag(...at(0.14, 0.26), ...at(0.56, 0.6), 10);
  assert(await selCount() === 1, `框选矩形（已选 ${await selCount()}）`);
  const before = await canvasHash();

  /* ---- 对象 > 封套扭曲 > 用变形建立 ---- */
  await openMenu('对象');
  const objMenu = await evaluate(`(() => [...document.querySelectorAll('.menu-pop .menu-item .menu-item-label')].map((x)=>x.textContent.trim()))()`);
  assert(objMenu.includes('封套扭曲'), `对象菜单有封套扭曲（${objMenu.length} 项）`);
  const opened = await clickMenuItem('封套扭曲');
  assert(opened, '封套扭曲子菜单可展开');
  const sub = await evaluate(`(() => [...document.querySelectorAll('.menu-sub .menu-item .menu-item-label')].map((x)=>x.textContent.trim()))()`);
  console.log('封套子菜单', JSON.stringify(sub));
  assert(sub.some((s) => s.startsWith('用变形建立')), `子菜单有「用变形建立…」（${sub.join('/')}）`);
  await shot('b90-menu.png');
  await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-sub .menu-item')].find((x)=>x.textContent.trim().startsWith('用变形建立')); it.click(); return true; })()`);
  await waitFor(`!!document.querySelector('.warp-modal')`, 8000);

  const dlg = await evaluate(`(() => ({
    title: document.querySelector('#warp-title')?.textContent,
    chips: [...document.querySelectorAll('.warp-styles .chip')].map((b)=>b.textContent.trim()),
    on: document.querySelector('.warp-styles .chip.is-on')?.textContent.trim(),
    bend: document.querySelector('#warp-bend-num')?.value,
    disth: document.querySelector('#warp-disth-num')?.value,
  }))()`);
  console.log('变形弹窗', JSON.stringify(dlg));
  assert(dlg.title === '用变形建立', `弹窗标题（${dlg.title}）`);
  assert(dlg.chips.length === 12, `十二种样式（${dlg.chips.length}）`);
  assert(dlg.chips[0] === '弧形' && dlg.chips[11] === '扭转', `样式顺序与 Illustrator 一致（${dlg.chips.join('/')}）`);
  assert(dlg.on === '弧形' && dlg.bend === '50' && dlg.disth === '0', `默认弧形 弯曲 50（${dlg.on}/${dlg.bend}/${dlg.disth}）`);
  await sleep(500);
  await shot('b90-dialog.png');

  /* ---- 弯曲改 90 并应用 ---- */
  await evaluate(`(() => {
    const el=document.querySelector('#warp-bend-num');
    const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
    el.focus(); setter.call(el, '65');
    el.dispatchEvent(new Event('input',{bubbles:true}));
    el.blur();
    return el.value;
  })()`);
  await sleep(250);
  await evaluate(`document.querySelector('.warp-modal .btn-primary').click()`);
  await sleep(800);
  const toast = await evaluate(`document.querySelector('.toast, .status-toast')?.textContent ?? ''`);
  console.log('应用提示', toast);
  assert(/封套扭曲：1 条路径/.test(toast), `提示写入路径与锚点（${toast}）`);
  assert(/个锚点/.test(toast), '提示里带锚点数');
  assert(!(await evaluate(`!!document.querySelector('.warp-modal')`)), '确定后弹窗关闭');
  const warped = await canvasHash();
  assert(warped !== before, `画布发生变形（${before} → ${warped}）`);
  await shot('b90-arc.png');

  /* ---- 撤销 / 重做 ---- */
  await key('z', 90, 'KeyZ', 2);
  assert(await canvasHash() === before, '撤销回到未变形');
  await key('z', 90, 'KeyZ', 10);
  assert(await canvasHash() === warped, '重做恢复变形');

  /* ---- 旗形叠加到已变形的路径上 ---- */
  await openMenu('对象');
  await clickMenuItem('封套扭曲');
  await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-sub .menu-item')].find((x)=>x.textContent.trim().startsWith('用变形建立')); it.click(); return true; })()`);
  await waitFor(`!!document.querySelector('.warp-modal')`, 8000);
  await evaluate(`document.querySelector('#warp-flag').click()`);
  await sleep(200);
  const flagOn = await evaluate(`document.querySelector('.warp-styles .chip.is-on')?.textContent.trim()`);
  assert(flagOn === '旗形', `切换样式为旗形（${flagOn}）`);
  await evaluate(`document.querySelector('.warp-modal .btn-primary').click()`);
  await sleep(800);
  const flagHash = await canvasHash();
  assert(flagHash !== warped, `旗形再次改变形状（${flagHash}）`);
  await shot('b90-flag.png');

  /* ---- 1200 窄宽弹窗 ---- */
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(600);
  await openMenu('对象');
  await clickMenuItem('封套扭曲');
  await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-sub .menu-item')].find((x)=>x.textContent.trim().startsWith('用变形建立')); it.click(); return true; })()`);
  await waitFor(`!!document.querySelector('.warp-modal')`, 8000);
  const narrow = await evaluate(`(() => {
    const m=document.querySelector('.warp-modal'); const b=document.querySelector('.warp-body');
    const r=m.getBoundingClientRect();
    const chips=[...document.querySelectorAll('.warp-styles .chip')];
    const rows=new Set(chips.map((c)=>Math.round(c.getBoundingClientRect().top))).size;
    return { l:Math.round(r.left), r:Math.round(r.right), w:Math.round(r.width), vw:window.innerWidth,
      bh: Math.round(r.height), vh: window.innerHeight, over: b.scrollWidth-b.clientWidth, rows };
  })()`);
  console.log('1200 窄宽变形弹窗', JSON.stringify(narrow));
  assert(narrow.r <= narrow.vw + 1 && narrow.l >= -1, `弹窗横向在窗口内 ${JSON.stringify(narrow)}`);
  assert(narrow.bh <= narrow.vh, `弹窗不高于视口（${narrow.bh} / ${narrow.vh}）`);
  assert(narrow.over <= 1, `正文无横向溢出（${narrow.over}）`);
  await shot('b90-1200.png');
  await send('Emulation.clearDeviceMetricsOverride');
  await sleep(400);
  await key('Escape', 27, 'Escape');
  await sleep(300);

  assert(errors.length === 0, `无运行时异常 ${errors.slice(0, 2).join(' | ')}`);
  await shot('b90-final.png');
  clearTimeout(watchdog);
  ws.close();
}

main().catch((e) => { console.error('CDP 90 失败：', e.message); process.exit(1); });
