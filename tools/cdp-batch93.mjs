import fs from 'node:fs';

const port = process.env.CDP_PORT || '9410';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 93 验收超时'); process.exit(2); }, 240000);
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

  // 一块矩形，选中后走「效果 > 变形…」
  await key('m', 77, 'KeyM');
  await drag(...at(0.2, 0.3), ...at(0.62, 0.62), 10);
  assert(await setFill('#2f6fd0') === '#2f6fd0', '矩形填色');
  await key('v', 86, 'KeyV');
  await evaluate(`document.querySelector('.cv-canvas').click()`);
  await sleep(300);
  const before = await canvasHash();

  await ensureMenu('效果');
  const labels = await evaluate(`(() => [...document.querySelectorAll('.menu-pop .menu-item .menu-item-label')].map((x)=>x.textContent.trim()))()`);
  assert(labels.includes('变形…'), `效果菜单有变形…（${labels.join(' / ')}）`);
  assert(await clickMenuItem('变形…'), '能打开变形弹窗');
  await sleep(600);
  const dlg = await evaluate(`(() => {
    const m=document.querySelector('.warp-modal');
    if(!m) return null;
    return {
      title: m.querySelector('.modal-head h3')?.textContent,
      chips: m.querySelectorAll('.warp-styles .chip').length,
      on: m.querySelector('.warp-styles .chip.is-on')?.textContent,
      bend: m.querySelector('#warpef-bend-num')?.value,
      ok: m.querySelector('.btn-primary')?.textContent,
    };
  })()`);
  console.log('弹窗', JSON.stringify(dlg));
  assert(dlg && dlg.title === '变形', `弹窗标题是变形（${dlg?.title}）`);
  assert(dlg.chips === 12, `12 种样式（${dlg?.chips}）`);
  assert(dlg.on === '弧形' && dlg.bend === '50', `默认弧形 50（${dlg?.on} ${dlg?.bend}）`);
  await shot('b93-dialog.png');

  await setNum('#warpef-bend-num', 65);
  await sleep(200);
  await evaluate(`document.querySelector('.warp-modal .btn-primary').click()`);
  await sleep(900);
  const toast = await evaluate(`document.querySelector('.toast')?.textContent ?? ''`);
  console.log('提示', toast);
  assert(/变形/.test(toast) && /65/.test(toast), `提示写明变形 65（${toast}）`);
  const after = await canvasHash();
  assert(after !== before, `画布已按变形重画（${before} → ${after}）`);
  await shot('b93-warp.png');

  // 再打开是「编辑」：回填 65；也可以从菜单里换样式
  await ensureMenu('效果');
  assert(await clickMenuItem('变形…'), '能再次打开变形弹窗');
  await sleep(600);
  const again = await evaluate(`document.querySelector('#warpef-bend-num')?.value`);
  assert(again === '65', `弹窗回填上次的弯曲（${again}）`);
  await evaluate(`document.querySelector('#warpef-flag')?.click()`);
  await sleep(200);
  await evaluate(`document.querySelector('.warp-modal .btn-primary').click()`);
  await sleep(900);
  const hash2 = await canvasHash();
  assert(hash2 !== after, '换旗形后画布再变（同一条效果被替换而不是叠加）');
  await shot('b93-flag.png');

  // 清除效果 → 回到最初
  await ensureMenu('效果');
  assert(await clickMenuItem('清除效果'), '清除效果可点');
  await sleep(800);
  assert(await canvasHash() === before, '清除后画布像素精确回到最初（非破坏，原锚点还在）');

  // 1200 宽：弹窗不溢出
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false });
  await sleep(700);
  await ensureMenu('效果');
  await clickMenuItem('变形…');
  await sleep(600);
  const fit = await evaluate(`(() => {
    const m=document.querySelector('.warp-modal');
    if(!m) return null;
    const r=m.getBoundingClientRect();
    return { right: Math.round(r.right), vw: window.innerWidth, over: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth) };
  })()`);
  console.log('窄宽弹窗', JSON.stringify(fit));
  assert(fit && fit.right <= fit.vw, `1200 宽弹窗不出屏（${fit?.right} <= ${fit?.vw}）`);
  assert(fit.over === 0, `无横向溢出（${fit?.over}）`);
  await shot('b93-1200.png');
  await key('Escape', 27, 'Escape');
  await send('Emulation.clearDeviceMetricsOverride');
  await sleep(500);

  assert(errors.length === 0, `无运行时异常（${errors.length}）`);
  await shot('b93-final.png');
  clearTimeout(watchdog);
  ws.close();
  console.log('\n全部通过');
}

main().catch((e) => { console.error(e); process.exit(1); });
