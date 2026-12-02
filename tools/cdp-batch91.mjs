import fs from 'node:fs';

const port = process.env.CDP_PORT || '9410';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 91 验收超时'); process.exit(2); }, 240000);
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
    const hit = await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop .menu-item')].find((x)=>{ const l=x.querySelector('.menu-item-label'); return l && l.textContent.trim().startsWith('${prefix}'); }); if(!it) return false; it.click(); return true; })()`);
    await sleep(420);
    return hit;
  };
  const menuLabels = () => evaluate(`(() => [...document.querySelectorAll('.menu-pop .menu-item .menu-item-label')].map((x)=>x.textContent.trim()))()`);
  /** 确保视图菜单是展开的：已经开着就不要再点一次（再点会收起） */
  const ensureViewMenu = async () => {
    for (let i = 0; i < 3; i++) {
      const n = await evaluate(`document.querySelectorAll('.menu-pop .menu-item').length`);
      if (n > 0) return true;
      await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find((x)=>x.textContent.trim()==='视图'); b.click(); return true; })()`);
      await sleep(320);
    }
    return (await evaluate(`document.querySelectorAll('.menu-pop .menu-item').length`)) > 0;
  };
  const canvasHash = () => evaluate(`(() => {
    const cv=document.querySelector('.cv-canvas'); if(!cv) return '';
    const d=cv.toDataURL(); let h=0;
    for(let i=0;i<d.length;i+=97) h=(h*31+d.charCodeAt(i))|0;
    return String(h)+':'+d.length;
  })()`);
  /** 扫画布中下部，找一块粘贴板区域，返回主色与杂色数（修剪视图会把垫板收成纸白） */
  const matProbe = () => evaluate(`(() => {
    const cv=document.querySelector('.cv-canvas');
    const ctx=cv.getContext('2d');
    const w=120, h=26;
    for (let y=cv.height-h-6; y>8; y-=14) {
      const x=Math.round(cv.width/2 - w/2);
      const d=ctx.getImageData(x, y, w, h).data;
      const cnt={};
      for(let i=0;i<d.length;i+=4){ const k=d[i]+','+d[i+1]+','+d[i+2]; cnt[k]=(cnt[k]||0)+1; }
      const top=Object.entries(cnt).sort((a,b)=>b[1]-a[1]);
      const [key, hits]=top[0];
      const total=d.length/4;
      if (/^(23[0-9]|24[0-9]|25[0-9]),/.test(key) === false) continue;
      return { dom: key, ratio: Math.round(hits/total*100), colors: top.length, y };
    }
    return { dom: '', ratio: 0, colors: 0, y: -1 };
  })()`);
  const zoomLabel = () => evaluate(`document.querySelector('.zoom-label')?.textContent?.trim() ?? ''`);

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 20000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 20000);
  await sleep(900);
  const geom = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; })()`);
  const at = (fx, fy) => [geom.x + geom.w * fx, geom.y + geom.h * fy];

  // 新建文档的画板比视口还大，先缩到 900×600：后面才有粘贴板可看（点阵 40% 以上才画）
  await key(',', 188, 'Comma', 3); // Ctrl+Alt+, 文档设置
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

  /* ---- 画红、蓝两块矩形 ---- */
  await key('m', 77, 'KeyM');
  await drag(...at(0.16, 0.28), ...at(0.42, 0.5), 8);
  assert(await setFill('#d94f3d') === '#d94f3d', '红矩形填色');
  await key('m', 77, 'KeyM');
  await drag(...at(0.46, 0.4), ...at(0.72, 0.62), 8);
  assert(await setFill('#2f6fd0') === '#2f6fd0', '蓝矩形填色');
  await key('l', 76, 'KeyL'); // 椭圆：像素预览要看斜边锯齿
  await drag(...at(0.54, 0.24), ...at(0.7, 0.38), 10);
  assert(await setFill('#e0a020') === '#e0a020', '圆填色');
  await key('v', 86, 'KeyV');
  await evaluate(`document.querySelector('.cv-canvas').click()`);
  await sleep(400);
  const normal = await canvasHash();

  /* ---- 视图菜单里有三个新模式 ---- */
  await openMenu('视图');
  const viewMenu = await menuLabels();
  assert(viewMenu.includes('像素预览'), `视图菜单有像素预览（${viewMenu.length} 项）`);
  assert(viewMenu.includes('修剪视图'), '视图菜单有修剪视图');
  assert(viewMenu.some((x) => x.startsWith('单层轮廓')), '视图菜单有单层轮廓项');
  await shot('b91-menu.png');

  /* ---- 像素预览：Ctrl+Alt+Y，画布重绘且放大后是方块 ---- */
  await key('Escape', 27, 'Escape');
  await sleep(200);
  await key('y', 89, 'KeyY', 3); // ctrl+alt
  await sleep(700);
  const pixel = await canvasHash();
  assert(pixel !== normal, `像素预览改变了渲染（${normal} → ${pixel}）`);
  // 滚轮放大到能看到像素，取黄色圆的左边缘当焦点（斜边才看得出方块）
  const cx = geom.x + geom.w * 0.54, cy = geom.y + geom.h * 0.31;
  for (let i = 0; i < 6; i++) {
    await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: cx, y: cy, deltaX: 0, deltaY: -240, modifiers: 2 });
    await sleep(200);
  }
  await sleep(700);
  const zoomed = await zoomLabel();
  console.log('放大后缩放', zoomed);
  assert(parseInt(zoomed, 10) >= 200, `放大到 200% 以上（${zoomed}）`);
  const pixelZoom = await canvasHash();
  await shot('b91-pixel.png');
  await key('y', 89, 'KeyY', 3);
  await sleep(600);
  assert(await canvasHash() !== pixelZoom, '再按一次退回普通预览');
  await key('0', 48, 'Digit0', 2); // Ctrl+0 适合画板，回到能看见粘贴板的比例
  await sleep(600);

  /* ---- 修剪视图：粘贴板点阵消失 ---- */
  await key('0', 48, 'Digit0', 2);
  await sleep(700);
  const speckleNormal = await matProbe();
  console.log('普通点阵', await zoomLabel(), JSON.stringify(speckleNormal));
  assert(/^23[0-9]/.test(speckleNormal.dom) && speckleNormal.ratio > 80, `普通视图是灰色粘贴板（${speckleNormal.dom} ${speckleNormal.ratio}%）`);
  await ensureViewMenu();
  assert(await clickMenuItem('修剪视图'), '菜单可点修剪视图');
  await sleep(700);
  const hashTrim = await canvasHash();
  const trimProbe = await matProbe();
  assert(/^25[0-9]/.test(trimProbe.dom) && trimProbe.ratio > 80, `修剪视图把粘贴板收成纸白（${trimProbe.dom} ${trimProbe.ratio}%）`);

  await ensureViewMenu();
  const checked = await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop .menu-item')].find((x)=>x.querySelector('.menu-item-label')?.textContent.trim()==='修剪视图'); return it ? (it.getAttribute('aria-checked') + '|' + it.querySelector('.menu-item-check')?.textContent) : ''; })()`);
  assert(/^true\|✓$/.test(checked.trim()), `修剪视图菜单项处于勾选态（${checked}）`);
  await key('Escape', 27, 'Escape');
  await sleep(300);
  await shot('b91-trim.png');
  // 关掉修剪视图，粘贴板要回到灰底
  const menuOk = await ensureViewMenu();
  const labelsNow = await menuLabels();
  const closed = await clickMenuItem('修剪视图');
  assert(closed, `修剪视图可再次点击关闭（menu=${menuOk} 项=${labelsNow.length}）`);
  await sleep(600);
  const afterTrimOff = await matProbe();
  assert(/^23[0-9]/.test(afterTrimOff.dom), `关闭修剪视图后粘贴板回到灰色（${afterTrimOff.dom}）`);

  /* ---- 单层轮廓：Ctrl 点图层面板眼睛 ---- */
  await evaluate(`(() => { const t=[...document.querySelectorAll('.dock-tab')].find((x)=>x.getAttribute('title')?.includes('图层') || x.getAttribute('aria-label')?.includes('图层')); t.click(); return true; })()`);
  await sleep(400);
  await waitFor(`document.querySelectorAll('.layer-row').length >= 2`, 8000);
  const rows = await evaluate(`(() => [...document.querySelectorAll('.layer-row')].map((r)=>({ id:r.dataset.layerId, name:r.querySelector('.layer-name')?.textContent, eye:r.querySelector('.layer-eye')?.getBoundingClientRect().toJSON() })))()`);
  console.log('图层行', JSON.stringify(rows.map((r)=>r.name)));
  assert(rows.length >= 2, `图层面板有两层（${rows.length}）`);
  const target = rows[0];
  const beforeOutline = await canvasHash();
  await mouse('mouseMoved', target.eye.x + target.eye.width / 2, target.eye.y + target.eye.height / 2, 0, 2);
  await mouse('mousePressed', target.eye.x + target.eye.width / 2, target.eye.y + target.eye.height / 2, 1, 2);
  await mouse('mouseReleased', target.eye.x + target.eye.width / 2, target.eye.y + target.eye.height / 2, 0, 2);
  await sleep(700);
  const outlined = await evaluate(`(() => {
    const row=document.querySelector('.layer-row.is-outline');
    return row ? { name: row.querySelector('.layer-name')?.textContent, badge: getComputedStyle(row,'::after').content } : null;
  })()`);
  console.log('单层轮廓', JSON.stringify(outlined));
  assert(!!outlined, '该行进入轮廓状态');
  assert(outlined && /轮廓/.test(outlined.badge ?? ''), `行尾挂轮廓标签（${outlined?.badge}）`);
  assert(await canvasHash() !== beforeOutline, '画布只有一个层变线稿，其余仍是预览');
  await shot('b91-outline.png');
  // 再点一次恢复
  await mouse('mousePressed', target.eye.x + target.eye.width / 2, target.eye.y + target.eye.height / 2, 1, 2);
  await mouse('mouseReleased', target.eye.x + target.eye.width / 2, target.eye.y + target.eye.height / 2, 0, 2);
  await sleep(600);
  assert(!(await evaluate(`!!document.querySelector('.layer-row.is-outline')`)), '再 Ctrl 点一次恢复预览');
  assert(await canvasHash() === beforeOutline, '恢复后画布回到原样');

  /* ---- 1200 宽：视图菜单不溢出 ---- */
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false });
  await sleep(800);
  await openMenu('视图');
  const fit = await evaluate(`(() => {
    const pop=document.querySelector('.menu-pop');
    const r=pop.getBoundingClientRect();
    return { right: Math.round(r.right), vw: window.innerWidth, over: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth) };
  })()`);
  console.log('窄宽菜单', JSON.stringify(fit));
  assert(fit.right <= fit.vw, `1200 宽菜单不出屏（${fit.right} <= ${fit.vw}）`);
  assert(fit.over === 0, `无横向溢出（${fit.over}）`);
  await shot('b91-1200.png');
  await key('Escape', 27, 'Escape');
  await send('Emulation.clearDeviceMetricsOverride');
  await sleep(600);

  assert(errors.length === 0, `无运行时异常（${errors.length}）`);
  await shot('b91-final.png');
  clearTimeout(watchdog);
  ws.close();
  console.log('\n全部通过');
}

main().catch((e) => { console.error(e); process.exit(1); });
