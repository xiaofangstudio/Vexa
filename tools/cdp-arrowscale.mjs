import fs from 'node:fs';

const port = process.env.CDP_PORT || '9334';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 箭头比例验收超时'); process.exit(2); }, 240000);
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
  const key = async (keyName, vk, code, modifiers = 0) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await sleep(180);
  };
  const mouse = async (type, x, y, buttons = 0) => {
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: type === 'mousePressed' || type === 'mouseReleased' ? 1 : 0 });
    await sleep(70);
  };
  const tool = async (label) => {
    const ok = await evaluate(`(() => { const el=[...document.querySelectorAll('.tool-btn')].find((b)=>(b.getAttribute('aria-label')??'').startsWith(${JSON.stringify(label)})); if(!el)return false; el.click(); return true; })()`);
    assert(ok, `切换到${label}工具`);
    await sleep(250);
  };
  const tabNamed = async (name) => {
    const ok = await evaluate(`(() => { const b=[...document.querySelectorAll('.dock-tab')].find((x)=>x.getAttribute('aria-label')===${JSON.stringify(name)}); if(!b)return false; b.click(); return true; })()`);
    assert(ok, `切换到${name}标签`);
    await sleep(350);
  };
  const section = (name) => `[...document.querySelectorAll('.dock-body .dock-sec')].find((s)=>s.querySelector('.dock-sec-head span')?.innerText.trim()===${JSON.stringify(name)})`;
  const setFillNone = async () => {
    const ok = await evaluate(`(() => { const sec=${section('填充')}; if(!sec)return false; sec.scrollIntoView({block:'center'}); const b=[...sec.querySelectorAll('.paint-mode')].find((x)=>x.innerText.trim()==='无'); if(!b)return false; b.click(); return true; })()`);
    assert(ok, '填充设为无');
    await sleep(400);
  };
  const setStroke = async (color, width) => {
    const ok = await evaluate(`(() => {
      const sec=${section('描边')}; if(!sec)return false; sec.scrollIntoView({block:'center'});
      const el=sec.querySelector('.paint-row .paint-swatch input[type="color"]'); if(!el)return false;
      const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
      set.call(el,${JSON.stringify(color)}); el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true}));
      const w=sec.querySelector('.paint-row input.field-input.num'); if(!w)return false;
      set.call(w,${JSON.stringify(String(width))}); w.dispatchEvent(new Event('input',{bubbles:true})); w.focus(); w.dispatchEvent(new Event('change',{bubbles:true})); w.blur(); return true;
    })()`);
    assert(ok, `描边设为 ${color} / ${width}px`);
    await sleep(650);
  };
  const setArrow = async (rowIndex, chipIndex, label) => {
    const ok = await evaluate(`(() => { const sec=${section('描边')}; const rows=[...sec.querySelectorAll('.arrow-row')]; const b=[...rows[${rowIndex}].querySelectorAll('.dash-chip')][${chipIndex}]; if(!b)return false; b.scrollIntoView({block:'center'}); b.click(); return true; })()`);
    assert(ok, `${rowIndex === 2 ? '起点' : '终点'}设为${label}`);
    await sleep(500);
  };
  const read = () => evaluate(`(() => {
    const cv=document.querySelector('.cv-canvas'); if(!cv)return null;
    const k=Object.keys(cv).find((x)=>x.includes('reactFiber')); let f=k?cv[k]:null; let shell=f;
    while(shell && !(shell.memoizedProps && shell.memoizedProps.initialDoc)) shell=shell.return;
    const d=shell?.memoizedState?.memoizedState?.current;
    const path=Object.values(d.nodes).find((n)=>n.kind==='path');
    const sec=[...document.querySelectorAll('.dock-body .dock-sec')].find((s)=>s.querySelector('.dock-sec-head span')?.innerText.trim()==='描边');
    const body=document.querySelector('.dock-body'); const tabs=document.querySelector('.dock-tabs');
    const rows=sec?[...sec.querySelectorAll('.arrow-row')]:[];
    return {
      arrowStart:path?.stroke?.arrowStart, arrow:path?.stroke?.arrow, width:path?.stroke?.width,
      arrowScale:path?.stroke?.arrowScale,
      scaleInput:sec?.querySelector('.arrow-scale-input')?.value,
      anchors:path?.subpaths?.[0]?.anchors?.map((a)=>({x:a.x,y:a.y})),
      startChips:rows[2]?[...rows[2].querySelectorAll('.dash-chip')].map((b)=>({label:b.innerText.trim(),on:b.classList.contains('is-on')})):[],
      endChips:rows[3]?[...rows[3].querySelectorAll('.dash-chip')].map((b)=>({label:b.innerText.trim(),on:b.classList.contains('is-on')})):[],
      bodyOverflow:body?body.scrollWidth>body.clientWidth+1:false,
      secOverflow:sec?sec.scrollWidth>sec.clientWidth+1:false,
      tabsOverflow:tabs?tabs.scrollWidth>tabs.clientWidth+1:false,
      rowsOverflow:rows.some((r)=>r.scrollWidth>r.clientWidth+1),
    };
  })()`);

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 20000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 20000);
  await sleep(900);
  await key('1', 49, 'Digit1', 2);

  const geom = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; })()`);
  const x1 = geom.x + geom.w * 0.3, y1 = geom.y + geom.h * 0.66;
  const x2 = geom.x + geom.w * 0.7, y2 = geom.y + geom.h * 0.46;

  await tool('直线');
  await mouse('mouseMoved', x1, y1); await mouse('mousePressed', x1, y1, 1);
  await mouse('mouseMoved', x2, y2, 1); await mouse('mouseReleased', x2, y2);
  await sleep(700);
  await tool('选择'); await key('V', 86, 'KeyV'); await sleep(350);
  await tabNamed('属性');
  await setFillNone();
  await setStroke('#0f76d6', 16);
  await setArrow(2, 3, '菱形');
  await setArrow(3, 1, '实心');

  const setScale = async (v) => {
    const ok = await evaluate(`(() => { const sec=${section('描边')}; const el=sec?.querySelector('.arrow-scale-input'); if(!el)return false; el.scrollIntoView({block:'center'}); const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(el,${JSON.stringify(String(v))}); el.dispatchEvent(new Event('input',{bubbles:true})); el.focus(); el.dispatchEvent(new Event('change',{bubbles:true})); el.blur(); return true; })()`);
    assert(ok, `箭头比例设为 ${v}%`);
    await sleep(600);
  };
  await setScale(160);

  let d = await read();
  assert(d?.anchors?.length === 2, '直线为两个锚点的开放路径');
  assert(d.arrowStart === 'diamond' && d.arrow === 'triangle', '起点菱形、终点实心已写入');
  assert(d.width === 16, '描边宽度保持 16px');
  assert(d.startChips.find((c) => c.on)?.label === '菱形', '起点行回显菱形');
  assert(d.endChips.find((c) => c.on)?.label === '实心', '终点行回显实心');
  assert(d.startChips.length === 4 && d.endChips.length === 4, '起点与终点各四项箭头');
  assert(d.arrowScale === 160 && d.scaleInput === '160', '箭头比例 160% 写入并回显');
  assert(!d.bodyOverflow && !d.secOverflow && !d.tabsOverflow && !d.rowsOverflow, '1600 宽箭头行无溢出');

  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(700);
  await tabNamed('属性');
  d = await read();
  assert(!d.bodyOverflow && !d.secOverflow && !d.tabsOverflow && !d.rowsOverflow, '1200 宽箭头行无溢出');
  await send('Emulation.clearDeviceMetricsOverride');
  await sleep(700);

  await tabNamed('属性');
  d = await read();
  assert(d.arrowStart === 'diamond' && d.arrow === 'triangle', '最终两端箭头仍在');
  assert(d.arrowScale === 160, '最终箭头比例仍为 160%');
  assert(errors.length === 0, '无运行时异常');
  await shot('arrow-scale.png');
  ws.close(); clearTimeout(watchdog);
}

main().catch((err) => { console.error('Error:', err.message); process.exit(1); });
