import fs from 'node:fs';

const port = process.env.CDP_PORT || '9399';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 89 验收超时'); process.exit(2); }, 240000);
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
  const menuItems = () => evaluate(`(() => [...document.querySelectorAll('.menu-pop .menu-item .menu-item-label')].map((x)=>x.textContent.trim()))()`);
  const clickMenuItem = async (prefix) => {
    await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop .menu-item')].find((x)=>x.textContent.trim().startsWith('${prefix}')); if(!it) return false; it.click(); return true; })()`);
    await sleep(400);
  };
  const setNum = async (sel, value) => {
    const got = await evaluate(`(() => {
      const el=document.querySelector('${sel}');
      if(!el) return null;
      const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
      el.focus(); setter.call(el, '${value}');
      el.dispatchEvent(new Event('input',{bubbles:true}));
      el.blur();
      return el.value;
    })()`);
    await sleep(200);
    return got;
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

  /* ---- 画两块矩形 ---- */
  for (const box of [
    { color: '#d94f3d', a: [0.16, 0.2], b: [0.38, 0.44] },
    { color: '#3d7bd9', a: [0.5, 0.2], b: [0.72, 0.44] },
  ]) {
    await key('m', 77, 'KeyM');
    await drag(...at(box.a[0], box.a[1]), ...at(box.b[0], box.b[1]), 8);
    const fill = await setFill(box.color);
    assert(fill === box.color, `矩形填充 ${box.color}（${fill}）`);
  }

  /* ---- 选中第一块 ---- */
  await key('v', 86, 'KeyV');
  await drag(...at(0.13, 0.16), ...at(0.4, 0.47), 10);
  assert(await selCount() === 1, `框选第一块（已选 ${await selCount()}）`);
  const before = await canvasHash();

  /* ---- 效果菜单结构 ---- */
  await openMenu('效果');
  const menu = await menuItems();
  console.log('效果菜单', JSON.stringify(menu));
  assert(menu.some((m) => m.startsWith('投影')), `效果菜单有投影…（${menu.join('/')}）`);
  assert(menu.some((m) => m.startsWith('高斯模糊')), '效果菜单有高斯模糊…');
  assert(menu.some((m) => m === '清除效果'), '效果菜单有清除效果');
  const lastDisabled = await evaluate(`(() => {
    const it=[...document.querySelectorAll('.menu-pop .menu-item')].find((x)=>x.textContent.trim().startsWith('应用上次效果'));
    return it ? it.disabled : null;
  })()`);
  assert(lastDisabled === true, '首次没有上次效果时该项禁用');
  await shot('b89-menu.png');

  /* ---- 投影弹窗 ---- */
  await clickMenuItem('投影');
  await waitFor(`!!document.querySelector('.effect-modal')`, 8000);
  const fields = await evaluate(`(() => ({
    dx: document.querySelector('#fx-dx')?.value,
    dy: document.querySelector('#fx-dy')?.value,
    blur: document.querySelector('#fx-blur')?.value,
    color: document.querySelector('#fx-color')?.value,
    title: document.querySelector('#effect-title')?.textContent,
    tabs: [...document.querySelectorAll('.effect-tabs .chip')].map((b)=>b.textContent.trim()),
  }))()`);
  console.log('投影弹窗', JSON.stringify(fields));
  assert(fields.title === '效果', `弹窗标题为效果（${fields.title}）`);
  assert(fields.dx === '6' && fields.dy === '6' && fields.blur === '4', `默认位移 6/6、模糊 4（${fields.dx}/${fields.dy}/${fields.blur}）`);
  assert(fields.tabs.join('/') === '投影/高斯模糊', `两个效果标签（${fields.tabs.join('/')}）`);
  const dxSet = await setNum('#fx-dx', 40);
  assert(dxSet === '40', `水平偏移改为 40（${dxSet}）`);
  await shot('b89-dialog.png');
  await evaluate(`document.querySelector('.effect-modal .btn-primary').click()`);
  await sleep(700);
  const toast1 = await evaluate(`document.querySelector('.toast, .status-toast')?.textContent ?? ''`);
  assert(!(await evaluate(`!!document.querySelector('.effect-modal')`)), '确定后弹窗关闭');
  assert(/已应用投影/.test(toast1), `提示应用投影（${toast1}）`);
  const after = await canvasHash();
  assert(after !== before, `画布像素发生变化（${before} → ${after}）`);
  await shot('b89-shadow.png');

  /* ---- 撤销回到无效果 ---- */
  await key('z', 90, 'KeyZ', 2);
  const undoHash = await canvasHash();
  assert(undoHash === before, `撤销后画布回到原样（${undoHash}）`);
  await key('z', 90, 'KeyZ', 10);
  assert(await canvasHash() === after, '重做恢复效果');

  /* ---- 再次打开投影弹窗应回填 16 ---- */
  await openMenu('效果');
  await clickMenuItem('投影');
  await waitFor(`!!document.querySelector('.effect-modal')`, 8000);
  const persisted = await evaluate(`document.querySelector('#fx-dx')?.value`);
  assert(persisted === '40', `再次打开回填上次的偏移（${persisted}）`);
  await key('Escape', 27, 'Escape');
  await sleep(400);
  assert(!(await evaluate(`!!document.querySelector('.effect-modal')`)), 'Esc 关闭效果弹窗');

  /* ---- 高斯模糊叠加 ---- */
  await openMenu('效果');
  await clickMenuItem('高斯模糊');
  await waitFor(`!!document.querySelector('.effect-modal')`, 8000);
  const radiusSet = await setNum('#fx-radius-num', 6);
  assert(radiusSet === '6', `模糊半径设为 6（${radiusSet}）`);
  await evaluate(`document.querySelector('.effect-modal .btn-primary').click()`);
  await sleep(700);
  const blurHash = await canvasHash();
  assert(blurHash !== after, `叠加模糊后画布再次变化（${blurHash}）`);
  await shot('b89-blur.png');

  /* ---- 应用上次效果 / 清除效果 ---- */
  await openMenu('效果');
  const lastName = await evaluate(`(() => {
    const it=[...document.querySelectorAll('.menu-pop .menu-item')].find((x)=>x.textContent.trim().startsWith('应用上次效果'));
    return it ? { text: it.textContent.trim(), disabled: it.disabled } : null;
  })()`);
  console.log('应用上次效果', JSON.stringify(lastName));
  assert(lastName && lastName.disabled === false && /高斯模糊/.test(lastName.text), `上次效果记为高斯模糊（${lastName?.text}）`);
  await clickMenuItem('清除效果');
  const toast2 = await evaluate(`document.querySelector('.toast, .status-toast')?.textContent ?? ''`);
  assert(/已清除 1 个对象的效果/.test(toast2), `清除效果提示（${toast2}）`);
  const clearedHash = await canvasHash();
  assert(clearedHash === before, `清除后画布回到原样（${clearedHash}）`);

  /* ---- 1200 窄宽弹窗 ---- */
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(600);
  await openMenu('效果');
  await clickMenuItem('投影');
  await waitFor(`!!document.querySelector('.effect-modal')`, 8000);
  const narrow = await evaluate(`(() => {
    const m=document.querySelector('.effect-modal'); const b=document.querySelector('.effect-body');
    const r=m.getBoundingClientRect();
    return { l:Math.round(r.left), r:Math.round(r.right), w:Math.round(r.width), vw:window.innerWidth,
      bh: Math.round(r.height), vh: window.innerHeight, over: b.scrollWidth-b.clientWidth };
  })()`);
  console.log('1200 窄宽弹窗', JSON.stringify(narrow));
  assert(narrow.r <= narrow.vw + 1 && narrow.l >= -1, `弹窗横向在窗口内 ${JSON.stringify(narrow)}`);
  assert(narrow.bh <= narrow.vh, `弹窗不高于视口（${narrow.bh} / ${narrow.vh}）`);
  assert(narrow.over <= 1, `弹窗正文无横向溢出（${narrow.over}）`);
  await shot('b89-1200.png');
  await send('Emulation.clearDeviceMetricsOverride');
  await sleep(400);
  await key('Escape', 27, 'Escape');
  await sleep(300);

  assert(errors.length === 0, `无运行时异常 ${errors.slice(0, 2).join(' | ')}`);
  await shot('b89-final.png');
  clearTimeout(watchdog);
  ws.close();
}

main().catch((e) => { console.error('CDP 89 失败：', e.message); process.exit(1); });
