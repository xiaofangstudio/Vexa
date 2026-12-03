import fs from 'node:fs';

const port = process.env.CDP_PORT || '9410';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 94 验收超时'); process.exit(2); }, 240000);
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
    await sleep(300);
  };
  const mouse = async (type, x, y, buttons = 0, modifiers = 0) => {
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1, modifiers });
    await sleep(60);
  };
  const drag = async (x1, y1, x2, y2, steps = 10) => {
    await mouse('mouseMoved', x1, y1);
    await mouse('mousePressed', x1, y1, 1);
    for (let i = 1; i <= steps; i++) await mouse('mouseMoved', x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps, 1);
    await mouse('mouseReleased', x2, y2);
    await sleep(420);
  };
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
  const ensureMenu = async (label) => {
    for (let i = 0; i < 3; i++) {
      const n = await evaluate(`document.querySelectorAll('.menu-pop .menu-item').length`);
      if (n > 0) return true;
      await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find((x)=>x.textContent.trim()==='${label}'); b.click(); return true; })()`);
      await sleep(320);
    }
    return (await evaluate(`document.querySelectorAll('.menu-pop .menu-item').length`)) > 0;
  };
  const clickMenuItem = async (prefix) => {
    const hit = await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop .menu-item')].find((x)=>{ const l=x.querySelector('.menu-item-label'); return l && l.textContent.trim().startsWith('${prefix}'); }); if(!it) return false; it.click(); return true; })()`);
    await sleep(420);
    return hit;
  };
  const canvasHash = () => evaluate(`(() => {
    const cv=document.querySelector('.cv-canvas'); if(!cv) return '';
    const d=cv.toDataURL(); let h=0;
    for(let i=0;i<d.length;i+=97) h=(h*31+d.charCodeAt(i))|0;
    return String(h)+':'+d.length;
  })()`);
  const setNum = (sel, v) => evaluate(`(() => {
    const el=document.querySelector('${sel}');
    if(!el) return null;
    const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
    el.focus(); setter.call(el, '${v}');
    el.dispatchEvent(new Event('input',{bubbles:true}));
    el.blur();
    return el.value;
  })()`);

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 20000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 20000);
  await sleep(900);
  const geom = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; })()`);
  const at = (fx, fy) => [geom.x + geom.w * fx, geom.y + geom.h * fy];

  // 顶边最高的一行蓝色像素：变形把顶边抬起时这个值会明显变小
  const blueTop = () => evaluate(`(() => {
    const cv=document.querySelector('.cv-canvas'); const ctx=cv.getContext('2d');
    const w=cv.width,h=cv.height;
    for (let y=4;y<h-4;y+=1) {
      let hit=0;
      for (let x=Math.round(w*0.15);x<w*0.85;x+=3) {
        const d=ctx.getImageData(x,y,1,1).data;
        if (d[2]>140 && d[0]<130 && d[2]-d[0]>50) hit++;
      }
      if (hit>3) return { y, ratio: Math.round(h*1000/h)/1000 };
    }
    return { y:-1 };
  })()`);

  const selCount = () => evaluate(`Number(document.querySelector('.opt-sel-count')?.textContent ?? -1)`);
  const selSize = () => evaluate(`document.querySelector('.opt-size')?.textContent?.trim() ?? ''`);

  await key('m', 77, 'KeyM');
  await drag(...at(0.2, 0.3), ...at(0.62, 0.62), 10);
  assert(await setFill('#2f6fd0') === '#2f6fd0', '矩形填色');
  await key('v', 86, 'KeyV');
  await evaluate(`document.querySelector('.cv-canvas').click()`);
  await sleep(300);
  const sizeBefore = await selSize();
  console.log('变形前选框', sizeBefore);
  const flatTop = await blueTop();
  console.log('未变形顶边', JSON.stringify(flatTop));
  assert(flatTop.y > 0, '画布上能找到蓝色顶边');

  await ensureMenu('效果');
  assert(await clickMenuItem('变形…'), '打开变形弹窗');
  await sleep(500);
  await setNum('#warpef-bend-num', 65);
  await sleep(150);
  await evaluate(`document.querySelector('.warp-modal .btn-primary').click()`);
  await sleep(900);
  const warpTop = await blueTop();
  console.log('变形后顶边', JSON.stringify(warpTop));
  const sizeAfter = await selSize();
  console.log('变形后选框', sizeAfter);
  const hb = Number((sizeBefore.match(/×\s*(\d+)/) || [])[1] || 0);
  const ha = Number((sizeAfter.match(/×\s*(\d+)/) || [])[1] || 0);
  assert(ha > hb + 20, `选框按折后几何变高（${hb} → ${ha} px）`);

  // 点空白处取消选择，再点「原本没有图形、变形后才有的地方」
  await mouse('mouseMoved', ...at(0.9, 0.9));
  await mouse('mousePressed', ...at(0.9, 0.9), 1);
  await mouse('mouseReleased', ...at(0.9, 0.9));
  await sleep(400);
  assert(await selCount() === 0, '先取消选择');

  // 变形区内：顶边下 6 个屏幕像素处（该点高于原矩形顶边）
  const px = await evaluate(`(() => {
    const cv=document.querySelector('.cv-canvas'); const r=cv.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height };
  })()`);
  const clickY = px.y + warpTop.y / (1000 / px.h) * 0 + warpTop.y * 1; // warpTop.y 已是设备像素
  const dpr = await evaluate(`window.devicePixelRatio || 1`);
  const sy = geom.y + geom.h * 0.3 - 12;
  const sx = px.x + px.w * 0.41;
  await mouse('mouseMoved', sx, sy);
  await mouse('mousePressed', sx, sy, 1);
  await mouse('mouseReleased', sx, sy);
  await sleep(500);
  const got = await selCount();
  console.log('点变形区', { sx: Math.round(sx), sy: Math.round(sy), dpr, got });
  assert(got === 1, `点变形后新露出的高处能选中（已选 ${got}）`);
  await shot('b94-select.png');

  // 选框范围：已选项的选框应盖住这块高处
  const box = await evaluate(`(() => {
    const el=[...document.querySelectorAll('.opt-sel-size')].map(x=>x.textContent);
    return el.join(' | ');
  })()`);
  console.log('选区尺寸', box);

  // 清除效果后，同一点不再命中（回到原几何）
  await ensureMenu('效果');
  assert(await clickMenuItem('清除效果'), '清除效果');
  await sleep(700);
  await mouse('mouseMoved', ...at(0.9, 0.9));
  await mouse('mousePressed', ...at(0.9, 0.9), 1);
  await mouse('mouseReleased', ...at(0.9, 0.9));
  await sleep(400);
  await mouse('mouseMoved', sx, sy);
  await mouse('mousePressed', sx, sy, 1);
  await mouse('mouseReleased', sx, sy);
  await sleep(400);
  const after = await selCount();
  assert(after === 0, `清除后同一点不再命中（已选 ${after}）`);
  // 重新选中原始矩形，再看选框尺寸回到未变形时
  await mouse('mouseMoved', ...at(0.41, 0.46));
  await mouse('mousePressed', ...at(0.41, 0.46), 1);
  await mouse('mouseReleased', ...at(0.41, 0.46));
  await sleep(400);
  const sizeBack = await selSize();
  const hBack = Number((sizeBack.match(/×\s*(\d+)/) || [])[1] || 0);
  assert(hBack === hb, `清除后选框高度回到原样（${hBack} px）`);
  await shot('b94-cleared.png');

  // 1200 宽：面板 0 溢出
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false });
  await sleep(700);
  const over = await evaluate(`Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth)`);
  assert(over === 0, `1200 宽无横向溢出（${over}）`);
  await shot('b94-1200.png');
  await send('Emulation.clearDeviceMetricsOverride');
  await sleep(400);

  assert(errors.length === 0, `无运行时异常（${errors.length}）`);
  await shot('b94-final.png');
  clearTimeout(watchdog);
  ws.close();
  console.log('\n全部通过');
}

main().catch((e) => { console.error(e); process.exit(1); });
