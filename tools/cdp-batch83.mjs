import fs from 'node:fs';

const port = process.env.CDP_PORT || '9367';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 83 验收超时'); process.exit(2); }, 240000);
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
    await sleep(340);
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
  const numField = (label) => `(() => {
    const fields=[...document.querySelectorAll('.dock-body .field')];
    const f=fields.find((r)=>(r.querySelector('.field-label')?.innerText||'').trim()==='${label}');
    const inp=f?.querySelector('input');
    return inp ? Number(inp.value) : null;
  })()`;
  const setNum = (label, value) => `(() => {
    const fields=[...document.querySelectorAll('.dock-body .field')];
    const f=fields.find((r)=>(r.querySelector('.field-label')?.innerText||'').trim()==='${label}');
    const inp=f?.querySelector('input');
    if(!inp) return false;
    const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
    inp.focus(); setter.call(inp, String(${value}));
    inp.dispatchEvent(new Event('input',{bubbles:true}));
    inp.blur();
    return inp.value;
  })()`;

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 20000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 20000);
  await sleep(900);
  const geom = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height,dpr:window.devicePixelRatio||1}; })()`);

  await key('r', 82, 'KeyR');
  await drag(geom.x + geom.w * 0.3, geom.y + geom.h * 0.32, geom.x + geom.w * 0.55, geom.y + geom.h * 0.6, 12);
  await key('v', 86, 'KeyV');
  await sleep(420);

  /* ---- 参考点九宫格 ---- */
  const refInfo = await evaluate(`(() => {
    const grid=document.querySelector('.ref-grid');
    if(!grid) return { has:false };
    return { has:true, count: grid.querySelectorAll('.ref-dot').length, on: [...grid.querySelectorAll('.ref-dot')].findIndex((b)=>b.classList.contains('is-on')), titles: [...grid.querySelectorAll('.ref-dot')].map((b)=>b.getAttribute('aria-label')) };
  })()`);
  console.log('参考点', JSON.stringify(refInfo));
  assert(refInfo.has && refInfo.count === 9, '变换面板出现 3×3 共 9 个参考点');
  assert(refInfo.on === 4, `默认高亮中心参考点（索引 4），实际 ${refInfo.on}`);
  await shot('b83-refpoint.png');

  /* ---- 轮廓模式（先测，趁图形还没被放大） ---- */
  const sample = async () => evaluate(`(() => {
    const cv=document.querySelector('.cv-canvas');
    const ctx=cv.getContext('2d');
    const px=Math.round(cv.width*0.42), py=Math.round(cv.height*0.46);
    const d=ctx.getImageData(px,py,1,1).data;
    return [d[0],d[1],d[2],d[3]];
  })()`);
  const previewPixel = await sample();
  console.log('预览色', previewPixel);
  assert(previewPixel[0] < 60 && previewPixel[2] > 150, `预览模式下矩形内部是蓝色填充 ${previewPixel}`);

  await key('y', 89, 'KeyY', 2);
  await sleep(800);
  const outlinePixel = await sample();
  console.log('轮廓色', outlinePixel);
  assert(outlinePixel[0] > 200 && outlinePixel[1] > 200 && outlinePixel[2] > 200, `轮廓模式下同一位置变纸白 ${outlinePixel}`);
  await shot('b83-outline.png');

  await key('y', 89, 'KeyY', 2);
  await sleep(700);
  const backPixel = await sample();
  assert(backPixel[2] > 150 && backPixel[0] < 60, `再按 Ctrl+Y 恢复彩色预览 ${backPixel}`);

  const before = await evaluate(`({x:${numField("X")},y:${numField("Y")},w:${numField("W")},h:${numField("H")}})`);
  console.log('初始框', JSON.stringify(before));

  // 中心参考点：W 翻倍后左右各扩 1/4，X 减少 (w/2)/2
  await evaluate(setNum('W', Math.round(before.w * 2)));
  await sleep(600);
  const mid = await evaluate(`({x:${numField("X")},y:${numField("Y")},w:${numField("W")},h:${numField("H")}})`);
  console.log('中心放大后', JSON.stringify(mid));
  assert(Math.abs(mid.w - before.w * 2) <= 1, `中心参考点：宽从 ${before.w} 到 ${mid.w}`);
  assert(Math.abs(mid.x - (before.x - before.w / 2)) <= 2, `中心参考点：X 向左扩 ${before.w / 2}（实际 ${mid.x}）`);
  assert(Math.abs(mid.h - before.h) <= 1, '未锁比例时高度不变');

  // 切到左上参考点：W 翻倍后左上角不动
  await evaluate(`document.querySelectorAll('.ref-grid .ref-dot')[0].click()`);
  await sleep(300);
  const beforeTL = await evaluate(`({x:${numField("X")},y:${numField("Y")},w:${numField("W")},h:${numField("H")}})`);
  await evaluate(setNum('W', Math.round(beforeTL.w * 2)));
  await sleep(600);
  const afterTL = await evaluate(`({x:${numField("X")},y:${numField("Y")},w:${numField("W")},h:${numField("H")}})`);
  console.log('左上参考点放大后', JSON.stringify(afterTL));
  assert(Math.abs(afterTL.x - beforeTL.x) <= 1, `左上参考点：X 不动（${beforeTL.x} → ${afterTL.x}）`);
  assert(Math.abs(afterTL.y - beforeTL.y) <= 1, '左上参考点：Y 不动');
  assert(Math.abs(afterTL.w - beforeTL.w * 2) <= 1, '左上参考点：宽度翻倍');

  // 链条锁定：改 W 时 H 同步
  await evaluate(`document.querySelector('.transform-ref .icon-chip').click()`);
  await sleep(300);
  const lockedOn = await evaluate(`document.querySelector('.transform-ref .icon-chip').classList.contains('is-on')`);
  assert(lockedOn, '点链条后进入锁定比例状态');
  const beforeLock = await evaluate(`({w:${numField("W")},h:${numField("H")}})`);
  await evaluate(setNum('W', Math.round(beforeLock.w * 1.5)));
  await sleep(600);
  const afterLock = await evaluate(`({w:${numField("W")},h:${numField("H")}})`);
  console.log('锁定后', JSON.stringify(afterLock), '前', JSON.stringify(beforeLock));
  assert(Math.abs(afterLock.h / beforeLock.h - 1.5) <= 0.05, `锁定比例：高同比放大到 1.5 倍（${beforeLock.h} → ${afterLock.h}）`);

  /* ---- 轮廓模式结果已在上方采集 ---- */

  // 窄宽 1200 不溢出（含参考点九宫格）
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(800);
  const narrow = await evaluate(`(() => [...document.querySelectorAll('.dock, .dock-body, .dock-sec, .transform-ref, .ref-grid')].filter((el)=>el.scrollWidth-el.clientWidth>1).map((el)=>el.className+':'+(el.scrollWidth-el.clientWidth)))()`);
  assert(narrow.length === 0, `1200 宽下无横向溢出 ${JSON.stringify(narrow)}`);
  await shot('b83-1200.png');
  await send('Emulation.clearDeviceMetricsOverride');
  await sleep(500);

  assert(errors.length === 0, `无运行时异常 ${errors.slice(0, 2).join(' | ')}`);
  await shot('b83-final.png');
  clearTimeout(watchdog);
  ws.close();
}

main().catch((e) => { console.error('CDP 83 失败：', e.message); process.exit(1); });
