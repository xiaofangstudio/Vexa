import fs from 'node:fs';

const port = process.env.CDP_PORT || '9366';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 82 验收超时'); process.exit(2); }, 240000);
  const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const page = targets.find((t) => t.type === 'page' && /tauri|localhost|127\.0\.0\.1/.test(t.url)) ?? targets.find((t) => t.type === 'page');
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
  const key = async (keyName, vk, code) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, text: keyName.length === 1 ? keyName : undefined });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    await sleep(320);
  };
  const mouse = async (type, x, y, buttons = 0) => {
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: type === 'mousePressed' || type === 'mouseReleased' ? 1 : 0 });
    await sleep(50);
  };
  const drag = async (x1, y1, x2, y2, steps = 10) => {
    await mouse('mouseMoved', x1, y1);
    await mouse('mousePressed', x1, y1, 1);
    for (let i = 1; i <= steps; i++) await mouse('mouseMoved', x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps, 1);
    await mouse('mouseReleased', x2, y2);
    await sleep(400);
  };

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 20000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 20000);
  await sleep(900);
  const geom = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; })()`);

  // 用钢笔拉一条斜向开放线（箭头只画在开放子路径上）
  await key('\\', 220, 'Backslash');
  await drag(geom.x + geom.w * 0.26, geom.y + geom.h * 0.56, geom.x + geom.w * 0.72, geom.y + geom.h * 0.38, 14);
  await key('v', 86, 'KeyV');
  await sleep(500);

  // 描边切成实色，给 8px 粗细，选“虚线”预设
  await evaluate(`(() => {
    const sec=[...document.querySelectorAll('.dock-sec')].find((s)=>(s.querySelector('.dock-sec-head')?.innerText||'').includes('描边'));
    const btn=[...(sec?.querySelectorAll('button') ?? [])].find((b)=>b.innerText.trim()==='实色');
    btn?.click();
    return !!btn;
  })()`);
  await sleep(500);
  await evaluate(`(() => {
    const rows=[...document.querySelectorAll('.num-inline')];
    const inp=rows.find((r)=>(r.querySelector('.faint')?.innerText||'').trim()==='粗细')?.querySelector('input');
    if(!inp) return false;
    const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
    inp.focus(); setter.call(inp,'8');
    inp.dispatchEvent(new Event('input',{bubbles:true}));
    inp.dispatchEvent(new Event('keydown',{key:'Enter',bubbles:true}));
    inp.blur();
    return inp.value;
  })()`);
  await sleep(500);
  const picked = await evaluate(`(() => { const b=[...document.querySelectorAll('.dash-chip')].find((x)=>x.innerText.includes('虚线')); b?.click(); return !!b; })()`);
  assert(picked, '描边区可点“虚线”预设');
  await sleep(600);

  const row = await evaluate(`(() => {
    const row=document.querySelector('.dash-align-row');
    if(!row) return { has:false };
    return { has:true, label: row.querySelector('.faint')?.innerText.trim(), icons:[...row.querySelectorAll('.icon-chip')].map((b)=>({on:b.classList.contains('is-on'), title:b.title})) };
  })()`);
  console.log('虚线段行', JSON.stringify(row));
  assert(row.has && row.icons.length === 2, `虚线出现“${row.label ?? ''}”两个对齐按钮`);
  assert(row.icons[0].title.includes('拐角'), '第一个按钮是“按拐角与端点对齐”');
  assert(row.icons[1].on === true, '默认高亮“保持精确段长”（Illustrator 默认）');
  await evaluate(`(() => { document.querySelectorAll('.dash-align-row')[0].scrollIntoView({block:'center'}); return true; })()`);
  await sleep(300);
  await shot('b82-dash-exact.png');

  // 切到“按拐角与端点对齐”，高亮应当互换
  await evaluate(`(() => { const row=document.querySelectorAll('.dash-align-row')[0]; row.querySelectorAll('.icon-chip')[0].click(); return true; })()`);
  await sleep(700);
  const afterAlign = await evaluate(`(() => [...document.querySelectorAll('.dash-align-row')[0].querySelectorAll('.icon-chip')].map((b)=>b.classList.contains('is-on')))()`);
  assert(afterAlign[0] === true && afterAlign[1] === false, '点第一个按钮后高亮切到“按拐角与端点对齐”');
  await shot('b82-dash-align.png');

  // 终点箭头：实心三角
  await evaluate(`(() => {
    const rows=[...document.querySelectorAll('.arrow-row')];
    const row=rows.find((r)=>(r.querySelector('.faint')?.innerText||'').trim()==='终点');
    const b=[...(row?.querySelectorAll('button') ?? [])].find((x)=>x.innerText.trim()==='实心');
    b?.click();
    return !!b;
  })()`);
  await sleep(600);

  const arrowRow = await evaluate(`(() => {
    const rows=[...document.querySelectorAll('.dash-align-row')];
    const row=rows[rows.length-1];
    return { label: row?.querySelector('.faint')?.innerText.trim(), icons:[...row.querySelectorAll('.icon-chip')].map((b)=>({on:b.classList.contains('is-on'), title:b.title})) };
  })()`);
  console.log('箭头对齐行', JSON.stringify(arrowRow));
  assert(arrowRow.label === '箭头对齐' && arrowRow.icons.length === 2, '出现“箭头对齐”两个按钮');
  assert(arrowRow.icons[0].on === true, '默认尖端落在端点');
  await evaluate(`(() => { const rows=[...document.querySelectorAll('.dash-align-row')]; rows[rows.length-1].scrollIntoView({block:'center'}); return true; })()`);
  await sleep(300);
  await shot('b82-arrow-tip.png');

  await evaluate(`(() => { const rows=[...document.querySelectorAll('.dash-align-row')]; rows[rows.length-1].querySelectorAll('.icon-chip')[1].click(); return true; })()`);
  await sleep(700);
  const arrowAfter = await evaluate(`(() => { const rows=[...document.querySelectorAll('.dash-align-row')]; return [...rows[rows.length-1].querySelectorAll('.icon-chip')].map((b)=>b.classList.contains('is-on')); })()`);
  assert(arrowAfter[1] === true && arrowAfter[0] === false, '点第二个按钮后高亮切到“尖端伸出端点”');
  await shot('b82-arrow-extend.png');

  // 放大看箭头本体是否真的伸出端点
  for (let i = 0; i < 4; i++) {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: '+', code: 'Equal', windowsVirtualKeyCode: 187, modifiers: 2 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: '+', code: 'Equal', windowsVirtualKeyCode: 187, modifiers: 2 });
    await sleep(220);
  }
  await shot('b82-arrow-zoom.png');
  await sleep(200);

  // 窄宽 1200 不溢出
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(800);
  const narrow = await evaluate(`(() => [...document.querySelectorAll('.dock, .dock-body, .dock-sec, .dash-align-row, .icon-chip')].filter((el)=>el.scrollWidth-el.clientWidth>1).map((el)=>el.className+':'+(el.scrollWidth-el.clientWidth)))()`);
  assert(narrow.length === 0, `1200 宽下面板无横向溢出 ${JSON.stringify(narrow)}`);
  await shot('b82-1200.png');
  await send('Emulation.clearDeviceMetricsOverride');
  await sleep(500);

  assert(errors.length === 0, `无运行时异常 ${errors.slice(0, 2).join(' | ')}`);
  await shot('b82-final.png');
  clearTimeout(watchdog);
  ws.close();
}

main().catch((e) => { console.error('CDP 82 失败：', e.message); process.exit(1); });
