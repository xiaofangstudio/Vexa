import fs from 'node:fs';

const port = process.env.CDP_PORT || '9395';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 88 验收超时'); process.exit(2); }, 240000);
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
  const clickAt = async (x, y) => {
    await mouse('mouseMoved', x, y);
    await mouse('mousePressed', x, y, 1);
    await mouse('mouseReleased', x, y);
    await sleep(320);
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

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 20000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 20000);
  await sleep(900);
  const geom = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; })()`);
  const at = (fx, fy) => [geom.x + geom.w * fx, geom.y + geom.h * fy];

  /* ---- 三块矩形：两块同色，一块不同 ---- */
  const boxes = [
    { color: '#d94f3d', a: [0.14, 0.18], b: [0.32, 0.4], center: [0.23, 0.29] },
    { color: '#d94f3d', a: [0.38, 0.18], b: [0.56, 0.4], center: [0.47, 0.29] },
    { color: '#3d7bd9', a: [0.62, 0.18], b: [0.8, 0.4], center: [0.71, 0.29] },
  ];
  for (const box of boxes) {
    await key('m', 77, 'KeyM');
    await drag(...at(box.a[0], box.a[1]), ...at(box.b[0], box.b[1]), 8);
    const fill = await setFill(box.color);
    assert(fill === box.color, `矩形填充 ${box.color}（${fill}）`);
  }

  /* ---- 菜单结构 ---- */
  await key('v', 86, 'KeyV');
  await drag(...at(0.12, 0.14), ...at(0.34, 0.42), 10);
  assert(await selCount() === 1, `框选第一块（已选 ${await selCount()}）`);
  await openMenu('选择');
  const menu = await evaluate(`(() => [...document.querySelectorAll('.menu-pop .menu-item .menu-item-label')].map((x)=>x.textContent.trim()))()`);
  console.log('选择菜单', JSON.stringify(menu));
  assert(menu.includes('全部') && menu.includes('取消选择') && menu.includes('反向') && menu.includes('相同'), `选择菜单四项齐全 ${JSON.stringify(menu)}`);

  await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop .menu-item')].find((x)=>x.textContent.trim().startsWith('相同')); it.click(); return true; })()`);
  await sleep(400);
  const sub = await evaluate(`(() => [...document.querySelectorAll('.menu-sub .menu-item .menu-item-label')].map((x)=>x.textContent.trim()))()`);
  console.log('相同子菜单', JSON.stringify(sub));
  assert(sub.length === 10, `相同子菜单 10 项（${sub.length}）`);
  assert(sub[0] === '填色和描边' && sub[1] === '填充颜色' && sub[9] === '符号实例', `子菜单顺序与 Illustrator 一致 ${sub.join('/')}`);
  await shot('b88-menu.png');

  /* ---- 相同填充颜色 ---- */
  await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-sub .menu-item')].find((x)=>x.textContent.trim().startsWith('填充颜色')); it.click(); return true; })()`);
  await sleep(600);
  const sameCount = await selCount();
  const toast = await evaluate(`document.querySelector('.toast, .status-toast')?.textContent ?? ''`);
  console.log('相同填充后', sameCount, toast);
  assert(sameCount === 2, `相同填充颜色选中 2 块（${sameCount}）`);
  assert(/已选中 2 个相同对象/.test(toast), `提示文案正确（${toast}）`);
  await shot('b88-same.png');

  /* ---- 反向 ---- */
  await openMenu('选择');
  await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop .menu-item')].find((x)=>x.textContent.trim()==='反向'); it.click(); return true; })()`);
  await sleep(600);
  const invCount = await selCount();
  console.log('反向选择', invCount);
  assert(invCount === 1, `反向选中剩下 1 块（${invCount}）`);
  await shot('b88-inverse.png');

  /* ---- 快捷键：Ctrl+Shift+A 取消，Ctrl+A 全选 ---- */
  await evaluate(`(() => { document.querySelector('.cv-canvas')?.dispatchEvent(new MouseEvent('mousedown',{bubbles:true})); return true; })()`);
  await key('a', 65, 'KeyA', 10);
  const cleared = await selCount();
  assert(cleared === 0, `Ctrl+Shift+A 取消选择（已选 ${cleared}）`);
  await key('a', 65, 'KeyA', 2);
  const all = await selCount();
  assert(all === 3, `Ctrl+A 全选 3 个（已选 ${all}）`);

  /* ---- 只选文字/无匹配时的提示 ---- */
  await openMenu('选择');
  const disabled = await evaluate(`(() => {
    const it=[...document.querySelectorAll('.menu-pop .menu-item')].find((x)=>x.textContent.trim().startsWith('取消选择'));
    return it ? it.disabled : null;
  })()`);
  assert(disabled === false, '有选中时“取消选择”可用（divider 之外）');
  await key('Escape', 27, 'Escape');
  await key('a', 65, 'KeyA', 2);

  /* ---- 1200 窄宽：菜单不溢出 ---- */
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(600);
  await openMenu('选择');
  await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop .menu-item')].find((x)=>x.textContent.trim().startsWith('相同')); it.click(); return true; })()`);
  await sleep(400);
  const narrow = await evaluate(`(() => {
    const pops=[...document.querySelectorAll('.menu-pop')];
    return pops.map((p)=>({ l: Math.round(p.getBoundingClientRect().left), r: Math.round(p.getBoundingClientRect().right), vw: window.innerWidth, over: p.scrollWidth-p.clientWidth }));
  })()`);
  console.log('1200 窄宽菜单', JSON.stringify(narrow));
  assert(narrow.length === 2, `主菜单与相同子菜单都展开（${narrow.length} 层）`);
  assert(narrow.every((p) => p.r <= p.vw + 1 && p.over <= 1), `1200 宽下菜单与子菜单都在窗口内 ${JSON.stringify(narrow)}`);
  await shot('b88-1200.png');
  await send('Emulation.clearDeviceMetricsOverride');
  await sleep(400);
  await key('Escape', 27, 'Escape');

  assert(errors.length === 0, `无运行时异常 ${errors.slice(0, 2).join(' | ')}`);
  await shot('b88-final.png');
  clearTimeout(watchdog);
  ws.close();
}

main().catch((e) => { console.error('CDP 88 失败：', e.message); process.exit(1); });
