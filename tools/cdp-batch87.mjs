import fs from 'node:fs';

const port = process.env.CDP_PORT || '9380';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 87 验收超时'); process.exit(2); }, 240000);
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
  const clickTab = async (title) => {
    await evaluate(`(() => { const t=[...document.querySelectorAll('.dock-tab')].find((b)=>b.title==='${title}'); t?.click(); return !!t; })()`);
    await sleep(260);
  };
  const readOneFill = () => evaluate(`(() => {
    const sec=[...document.querySelectorAll('.dock-sec')].find((s)=>s.querySelector('.dock-sec-head')?.textContent.trim()==='填充');
    const inp=sec?.querySelector('input[type=color]');
    return inp ? inp.value.toLowerCase() : null;
  })()`);
  /** 逐个选中图层里的对象，从属性面板读回填充色。 */
  const readFills = async () => {
    const out = [];
    await clickTab('图层');
    const ids = await evaluate(`(() => [...document.querySelectorAll('.layer-row')].map((r)=>r.getAttribute('data-id')))()`);
    for (const id of ids) {
      await evaluate(`(() => { document.querySelector('.layer-row[data-id="${id}"] .layer-name')?.click(); return true; })()`);
      await sleep(200);
      await clickTab('属性');

      out.push(await readOneFill());
      await clickTab('图层');
    }
    return out;
  };

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 20000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 20000);
  await sleep(900);
  const geom = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; })()`);
  const at = (fx, fy) => [geom.x + geom.w * fx, geom.y + geom.h * fy];

  /* ---- 三个不同颜色的方块 ---- */
  const boxes = [
    { name: '红', color: '#d94f3d', a: [0.14, 0.18], b: [0.32, 0.4] },
    { name: '蓝', color: '#3d7bd9', a: [0.38, 0.18], b: [0.56, 0.4] },
    { name: '绿', color: '#4fb84f', a: [0.62, 0.18], b: [0.8, 0.4] },
  ];
  for (const box of boxes) {
    await key('m', 77, 'KeyM');
    await drag(...at(box.a[0], box.a[1]), ...at(box.b[0], box.b[1]), 8);
    const painted = await evaluate(`(() => {
      const sec=[...document.querySelectorAll('.dock-sec')].find((s)=>s.querySelector('.dock-sec-head')?.textContent.trim()==='填充');
      const inp=sec?.querySelector('input[type=color]');
      if(!inp) return null;
      const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
      inp.focus(); setter.call(inp, '${box.color}');
      inp.dispatchEvent(new Event('input',{bubbles:true}));
      inp.blur();
      return inp.value.toLowerCase();
    })()`);
    assert(painted === box.color, `${box.name}块填充已设为 ${box.color}（${painted}）`);
  }

  /* ---- 框选三个方块，从编辑菜单打开重新着色 ---- */
  await key('v', 86, 'KeyV');
  await drag(...at(0.07, 0.08), ...at(0.87, 0.46), 10);
  const selCount = Number(await evaluate(`document.querySelector('.opt-sel-count')?.textContent ?? '0'`));
  console.log('选中数', selCount);
  assert(selCount === 3, `框选三个方块（已选 ${selCount}）`);
  await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find((x)=>x.textContent.trim()==='编辑'); b.click(); return true; })()`);
  await sleep(300);
  const editLabels = await evaluate(`(() => [...document.querySelectorAll('.menu-pop .menu-item .menu-item-label')].map((x)=>x.textContent.trim()))()`);
  console.log('编辑菜单', JSON.stringify(editLabels));
  assert(editLabels.includes('重新着色图稿…'), '编辑菜单里有“重新着色图稿…”');

  await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop .menu-item')].find((x)=>x.textContent.includes('重新着色图稿')); it.click(); return true; })()`);
  await waitFor(`document.querySelectorAll('.recolor-modal').length > 0`, 8000);
  await sleep(600);

  const dialog = await evaluate(`(() => {
    const m=document.querySelector('.recolor-modal');
    const wheel=m.querySelector('#recolor-wheel');
    const rows=[...m.querySelectorAll('.recolor-row')];
    const chips=[...m.querySelectorAll('.recolor-harmony .chip')].map((c)=>c.textContent.trim());
    const r=m.getBoundingClientRect();
    return {
      title: m.querySelector('#recolor-title')?.textContent.trim(),
      wheel: wheel ? { w: Math.round(wheel.getBoundingClientRect().width), h: Math.round(wheel.getBoundingClientRect().height) } : null,
      rowCount: rows.length,
      chips,
      swatches: rows.map((row)=>[...row.querySelectorAll('.recolor-swatch')].map((s)=>s.style.background)),
      counts: rows.map((row)=>row.querySelector('.recolor-count')?.textContent.trim()),
      box: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
      overflow: m.scrollWidth - m.clientWidth,
      vw: window.innerWidth, vh: window.innerHeight,
    };
  })()`);
  console.log('弹窗', JSON.stringify(dialog));
  assert(dialog.title === '重新着色图稿', '弹窗标题正确');
  assert(dialog.wheel && dialog.wheel.w === 236 && dialog.wheel.h === 236, `色轮尺寸 236×236（${dialog.wheel?.w}×${dialog.wheel?.h}）`);
  assert(dialog.rowCount === 3, `颜色清单列出 3 种颜色（${dialog.rowCount}）`);
  assert(dialog.chips.length === 7 && dialog.chips[0] === '不对齐', `和谐规则 7 个（${dialog.chips.join('/')}）`);
  assert(dialog.counts.every((c) => /^×\d+$/.test(c ?? '')), `每种颜色都标了使用次数 ${JSON.stringify(dialog.counts)}`);
  assert(dialog.overflow <= 1, '弹窗内部无横向溢出');
  assert(dialog.box.y >= 0 && dialog.box.y + dialog.box.h <= dialog.vh, `弹窗完整落在窗口内（top ${dialog.box.y}，高 ${dialog.box.h}，视口高 ${dialog.vh}）`);
  await shot('b87-dialog.png');

  /* ---- 整体色相 +120：每个颜色都要变 ---- */
  const before = dialog.swatches.map((s) => s[1]);
  await evaluate(`(() => {
    const inp=document.querySelector('#recolor-hue');
    const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
    inp.focus(); setter.call(inp,'120');
    inp.dispatchEvent(new Event('input',{bubbles:true}));
    inp.blur();
    return inp.value;
  })()`);
  await sleep(500);
  const afterHue = await evaluate(`(() => [...document.querySelectorAll('.recolor-row')].map((row)=>row.querySelectorAll('.recolor-swatch')[1].style.background))()`);
  console.log('色相+120 后', JSON.stringify(afterHue));
  assert(afterHue.every((c, i) => c !== before[i]), `色相 +120 后三种颜色都变了 ${JSON.stringify(afterHue)}`);

  /* ---- 和谐规则：点“三角”后色相按 120° 吸附 ---- */
  await evaluate(`(() => { const chips=[...document.querySelectorAll('.recolor-harmony .chip')]; chips.find((c)=>c.textContent.trim()==='三角').click(); return true; })()`);
  await sleep(400);
  const triad = await evaluate(`(() => ({
    on: [...document.querySelectorAll('.recolor-harmony .chip')].map((c)=>c.classList.contains('is-on')),
    codes: [...document.querySelectorAll('.recolor-row')].map((row)=>row.querySelector('.recolor-code')?.textContent.trim()),
  }))()`);
  console.log('三角和谐', JSON.stringify(triad));
  assert(triad.on.filter(Boolean).length === 1 && triad.on[3] === true, '只有“三角”处于选中态');
  assert(triad.codes.every((c) => /^#[0-9A-F]{6}$/.test(c ?? '')), `改后色值都是 6 位十六进制 ${JSON.stringify(triad.codes)}`);

  /* ---- 色轮拖动：改选中色的色相 / 饱和度 ---- */
  const wheelBox = await evaluate(`(() => { const r=document.querySelector('#recolor-wheel').getBoundingClientRect(); return { x:r.x, y:r.y, w:r.width, h:r.height }; })()`);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: wheelBox.x + wheelBox.w * 0.5, y: wheelBox.y + wheelBox.h * 0.12, button: 'left', buttons: 1, clickCount: 1 });
  await sleep(120);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: wheelBox.x + wheelBox.w * 0.5, y: wheelBox.y + wheelBox.h * 0.2, button: 'left', buttons: 1 });
  await sleep(140);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: wheelBox.x + wheelBox.w * 0.5, y: wheelBox.y + wheelBox.h * 0.2, button: 'left', buttons: 0, clickCount: 1 });
  await sleep(520);
  const wheelResult = await evaluate(`(() => {
    const rows=[...document.querySelectorAll('.recolor-row')];
    const sel=rows.find((r)=>r.classList.contains('is-sel'));
    return {
      selCode: sel?.querySelector('.recolor-code')?.textContent.trim(),
      selSwatch: sel?.querySelectorAll('.recolor-swatch')[1]?.style.background,
      footDisabled: [...document.querySelectorAll('.recolor-right-foot .btn')].map((b)=>b.disabled),
    };
  })()`);
  console.log('色轮结果', JSON.stringify(wheelResult));
  assert(!!wheelResult.selCode, `色轮拖动后有选中色（${wheelResult.selCode}）`);
  assert(wheelResult.footDisabled?.[0] === false, '“设为基色”可用');
  await shot('b87-wheel.png');

  /* ---- 应用：颜色写入图稿 ---- */
  await evaluate(`(() => { const b=[...document.querySelectorAll('.recolor-modal .modal-foot .btn')].find((x)=>x.textContent.trim()==='重新着色'); b.click(); return true; })()`);
  await waitFor(`document.querySelectorAll('.recolor-modal').length === 0`, 6000);
  await sleep(800);
  const toast = await evaluate(`document.querySelector('.toast, .status-toast')?.textContent ?? ''`);
  console.log('应用提示', toast);
  const appliedFills = await readFills();
  console.log('应用后填充', JSON.stringify(appliedFills));
  assert(appliedFills.length === 3 && appliedFills.every((c) => /^#[0-9a-f]{6}$/.test(c ?? '')), `三个对象都能读回填充色 ${JSON.stringify(appliedFills)}`);
  const originals = ['#d94f3d', '#3d7bd9', '#4fb84f'];
  assert(appliedFills.filter((c) => !originals.includes(c)).length >= 2, `至少两个颜色被改写 ${JSON.stringify(appliedFills)}`);
  await shot('b87-applied.png');

  /* ---- 撤销 / 重做 ---- */
  await key('z', 90, 'KeyZ', 2);
  await sleep(700);
  const undoFills = await readFills();
  console.log('撤销后填充', JSON.stringify(undoFills));
  assert(undoFills.slice().sort().join(',') === originals.slice().sort().join(','), `撤销后三个颜色回到原值 ${JSON.stringify(undoFills)}`);
  await key('z', 90, 'KeyZ', 10);
  await sleep(700);
  const redoFills = await readFills();
  console.log('重做后填充', JSON.stringify(redoFills));
  assert(redoFills.slice().sort().join(',') === appliedFills.slice().sort().join(','), `重做后回到改后颜色 ${JSON.stringify(redoFills)}`);

  await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find((x)=>x.textContent.trim()==='编辑'); b.click(); return true; })()`);
  await sleep(250);
  const undoEnabled = await evaluate(`(() => { const items=[...document.querySelectorAll('.menu-pop .menu-item')]; const u=items.find((x)=>x.textContent.includes('撤销')); return u ? !u.disabled : null; })()`);
  await key('Escape', 27, 'Escape');
  assert(undoEnabled !== false, '菜单里撤销可用');

  /* ---- 1200 窄宽 ---- */
  await key('a', 65, 'KeyA', 2);
  await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find((x)=>x.textContent.trim()==='编辑'); b.click(); return true; })()`);
  await sleep(200);
  const resample = await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop .menu-item')].find((x)=>x.textContent.includes('重新着色图稿')); return it ? !it.disabled : false; })()`);
  if (!resample) {
    await key('Escape', 27, 'Escape');
    await key('v', 86, 'KeyV');
    await drag(...at(0.07, 0.08), ...at(0.87, 0.46), 10);
    await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find((x)=>x.textContent.trim()==='编辑'); b.click(); return true; })()`);
    await sleep(250);
  }
  await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop .menu-item')].find((x)=>x.textContent.includes('重新着色图稿')); it.click(); return true; })()`);
  await waitFor(`document.querySelectorAll('.recolor-modal').length > 0`, 6000);
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(800);
  const narrow = await evaluate(`(() => {
    const m=document.querySelector('.recolor-modal');
    const body=m.querySelector('.recolor-body');
    return {
      modal: m.scrollWidth - m.clientWidth,
      body: body.scrollWidth - body.clientWidth,
      page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      width: Math.round(m.getBoundingClientRect().width),
      cols: getComputedStyle(body).gridTemplateColumns,
    };
  })()`);
  console.log('1200 窄宽', JSON.stringify(narrow));
  assert(narrow.modal <= 1 && narrow.page <= 1, `1200 宽下弹窗不横向溢出 ${JSON.stringify(narrow)}`);
  assert(narrow.width <= 1168, `1200 宽下弹窗收窄到 ${narrow.width}px`);
  await shot('b87-1200.png');
  await send('Emulation.clearDeviceMetricsOverride');
  await sleep(400);
  await key('Escape', 27, 'Escape');
  await waitFor(`document.querySelectorAll('.recolor-modal').length === 0`, 5000);
  await sleep(300);
  const focusBack = await evaluate(`(() => { const el=document.activeElement; return el ? (el.className || el.tagName) : null; })()`);
  console.log('Esc 后焦点', focusBack);

  assert(errors.length === 0, `无运行时异常 ${errors.slice(0, 2).join(' | ')}`);
  await shot('b87-final.png');
  clearTimeout(watchdog);
  ws.close();
}

main().catch((e) => { console.error('CDP 87 失败：', e.message); process.exit(1); });
