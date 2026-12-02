import fs from 'node:fs';

const port = process.env.CDP_PORT || '9410';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 92 验收超时'); process.exit(2); }, 240000);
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
  const menuLabels = () => evaluate(`(() => [...document.querySelectorAll('.menu-pop .menu-item .menu-item-label')].map((x)=>x.textContent.trim()))()`);
  const ensureViewMenu = async () => {
    for (let i = 0; i < 3; i++) {
      const n = await evaluate(`document.querySelectorAll('.menu-pop .menu-item').length`);
      if (n > 0) return true;
      await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find((x)=>x.textContent.trim()==='视图'); b.click(); return true; })()`);
      await sleep(320);
    }
    return (await evaluate(`document.querySelectorAll('.menu-pop .menu-item').length`)) > 0;
  };
  const clickMenuItem = async (prefix) => {
    const hit = await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop .menu-item')].find((x)=>{ const l=x.querySelector('.menu-item-label'); return l && l.textContent.trim().startsWith('${prefix}'); }); if(!it) return false; it.click(); return true; })()`);
    await sleep(420);
    return hit;
  };
  const menuChecked = (label) => evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop .menu-item')].find((x)=>x.querySelector('.menu-item-label')?.textContent.trim()==='${label}'); return it ? (it.getAttribute('aria-checked') + '|' + it.querySelector('.menu-item-check')?.textContent) : ''; })()`);
  const zoomLabel = () => evaluate(`document.querySelector('.zoom-label')?.textContent?.trim() ?? ''`);
  /** 在红色块里取一条水平扫描线：数主色、杂色与“格线”条数（像素网格会切出一串等距淡线） */
  const gridProbe = () => evaluate(`(() => {
    const cv=document.querySelector('.cv-canvas'); const ctx=cv.getContext('2d');
    const w=cv.width, h=cv.height;
    const isRed=(r,g,b)=>r>140 && g<140 && b<130 && r-g>40;
    for (let y=Math.round(h*0.18); y<h*0.86; y+=6) {
      for (let x0=Math.round(w*0.12); x0<w*0.6; x0+=40) {
        const n=200, row=[];
        for (let i=0;i<n;i++) { const d=ctx.getImageData(x0+i,y,1,1).data; row.push([d[0],d[1],d[2]]); }
        if (!row.every(([r,g,b])=>isRed(r,g,b))) continue;
        const cnt={}; row.forEach(([r,g,b])=>{const k=r+','+g+','+b; cnt[k]=(cnt[k]||0)+1;});
        const top=Object.entries(cnt).sort((a,b)=>b[1]-a[1])[0];
        const [dom,hits]=top;
        const [dr,dg,db]=dom.split(',').map(Number);
        let lines=0, inside=false;
        for (const [r,g,b] of row) {
          const diff=Math.abs(r-dr)+Math.abs(g-dg)+Math.abs(b-db);
          const on=diff>14 && r<dr;   // 格线是压在红色上的暗线
          if (on && !inside) lines++;
          inside=on;
        }
        return { dom, ratio: Math.round(hits/n*100), colors: Object.keys(cnt).length, lines, x0, y };
      }
    }
    return { dom:'', ratio:0, colors:0, lines:-1, x0:-1, y:-1 };
  })()`);

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 20000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 20000);
  await sleep(900);
  const geom = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; })()`);
  const at = (fx, fy) => [geom.x + geom.w * fx, geom.y + geom.h * fy];

  // 画板收到 900×600，方便放大后仍能落在色块里
  await key(',', 188, 'Comma', 3); // Ctrl+Alt+,
  await sleep(600);
  const setNum = (sel, v) => evaluate(`(() => {
    const el=document.querySelector('${sel}');
    if(!el) return null;
    const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
    el.focus(); setter.call(el, '${v}');
    el.dispatchEvent(new Event('input',{bubbles:true}));
    el.blur();
    return el.value;
  })()`);
  await setNum('#doc-width', 900);
  await setNum('#doc-height', 600);
  await evaluate(`document.querySelector('.modal .btn-primary')?.click()`);
  await sleep(800);
  await key('0', 48, 'Digit0', 2);
  await sleep(700);

  // 一块大红矩形当像素网格的观察面
  await key('m', 77, 'KeyM');
  await drag(...at(0.14, 0.22), ...at(0.56, 0.66), 10);
  assert(await setFill('#d94f3d') === '#d94f3d', '红矩形填色');
  await key('v', 86, 'KeyV');
  await evaluate(`document.querySelector('.cv-canvas').click()`);
  await sleep(400);

  // 放大到 500% 以上（以矩形中心为焦点）
  const cx = geom.x + geom.w * 0.35, cy = geom.y + geom.h * 0.44;
  for (let i = 0; i < 7; i++) {
    await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: cx, y: cy, deltaX: 0, deltaY: -240, modifiers: 2 });
    await sleep(180);
  }
  await sleep(800);
  const zoomed = await zoomLabel();
  console.log('放大后缩放', zoomed);
  assert(parseInt(zoomed, 10) >= 500, `放大到 500% 以上（${zoomed}）`);

  const before = await gridProbe();
  console.log('未开网格', JSON.stringify(before));
  assert(before.lines >= 0, `红色块里取到扫描线（${before.dom} ${before.ratio}%）`);
  assert(before.lines <= 1, `没开像素网格时是一条纯色（格线 ${before.lines} 条）`);

  // 视图菜单里有「显示像素网格」
  await ensureViewMenu();
  const labels = await menuLabels();
  assert(labels.includes('显示像素网格'), `视图菜单有显示像素网格（${labels.length} 项）`);

  const opened = await clickMenuItem('显示像素网格');
  assert(opened, '菜单可点显示像素网格');
  await sleep(800);
  const after = await gridProbe();
  console.log('开网格后', JSON.stringify(after));
  assert(after.lines >= 8, `放大后出现等距像素格线（${after.lines} 条）`);
  assert(after.colors >= 2, `扫描线不再是纯色（${after.colors} 种颜色）`);
  await shot('b92-grid.png');

  // 菜单勾选态
  await ensureViewMenu();
  const checked = await menuChecked('显示像素网格');
  assert(/^true\|✓$/.test(checked.trim()), `显示像素网格处于勾选态（${checked}）`);
  await shot('b92-menu.png');
  await key('Escape', 27, 'Escape');
  await sleep(250);

  // Ctrl+Alt+' 快捷键关掉
  await key("'", 222, 'Quote', 3);
  await sleep(700);
  const off = await gridProbe();
  console.log('快捷键关闭后', JSON.stringify(off));
  assert(off.lines <= 1, `Ctrl+Alt+' 关掉后回到纯色（${off.lines}）`);

  // 再开一次，缩到 59%：格线自动隐藏
  await key("'", 222, 'Quote', 3);
  await sleep(600);
  await key('0', 48, 'Digit0', 2);
  await sleep(800);
  const fitZoom = parseInt(await zoomLabel(), 10);
  const small = await gridProbe();
  console.log('缩到', fitZoom, JSON.stringify(small));
  assert(fitZoom < 500, `适合画板后低于 500%（${fitZoom}%）`);
  assert(small.lines <= 1, `低于 500% 不画像素格（${small.lines}）`);

  // 1200 宽：菜单不出屏、无横向溢出
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false });
  await sleep(800);
  await ensureViewMenu();
  const fit = await evaluate(`(() => {
    const pop=document.querySelector('.menu-pop');
    const r=pop.getBoundingClientRect();
    return { right: Math.round(r.right), vw: window.innerWidth, over: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth) };
  })()`);
  console.log('窄宽菜单', JSON.stringify(fit));
  assert(fit.right <= fit.vw, `1200 宽菜单不出屏（${fit.right} <= ${fit.vw}）`);
  assert(fit.over === 0, `无横向溢出（${fit.over}）`);
  await shot('b92-1200.png');
  await key('Escape', 27, 'Escape');
  await send('Emulation.clearDeviceMetricsOverride');
  await sleep(600);

  assert(errors.length === 0, `无运行时异常（${errors.length}）`);
  await shot('b92-final.png');
  clearTimeout(watchdog);
  ws.close();
  console.log('\n全部通过');
}

main().catch((e) => { console.error(e); process.exit(1); });
