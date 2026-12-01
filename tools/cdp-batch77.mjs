import fs from 'node:fs';

const port = process.env.CDP_PORT || '9361';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 77 验收超时'); process.exit(2); }, 240000);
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
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers, text: keyName.length === 1 && !modifiers ? keyName : undefined });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await sleep(320);
  };
  const mouse = async (type, x, y, buttons = 0) => {
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: type === 'mousePressed' || type === 'mouseReleased' ? 1 : 0 });
    await sleep(60);
  };
  const drag = async (x1, y1, x2, y2, steps = 8) => {
    await mouse('mouseMoved', x1, y1);
    await mouse('mousePressed', x1, y1, 1);
    for (let i = 1; i <= steps; i++) {
      await mouse('mouseMoved', x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps, 1);
    }
    await mouse('mouseReleased', x2, y2);
    await sleep(400);
  };

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 20000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 20000);
  await sleep(900);

  const geom = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; })()`);

  // 画一个矩形并选中
  await key('r', 82, 'KeyR');
  await drag(geom.x + geom.w * 0.3, geom.y + geom.h * 0.3, geom.x + geom.w * 0.55, geom.y + geom.h * 0.55);
  await key('v', 86, 'KeyV');
  await mouse('mouseMoved', geom.x + geom.w * 0.42, geom.y + geom.h * 0.42);
  await mouse('mousePressed', geom.x + geom.w * 0.42, geom.y + geom.h * 0.42, 1);
  await mouse('mouseReleased', geom.x + geom.w * 0.42, geom.y + geom.h * 0.42);
  await sleep(600);

  const sel = await evaluate(`(() => {
    const head=[...document.querySelectorAll('.dock-sec-head')].map((h)=>h.innerText.trim());
    return { heads: head, kind: document.body.innerText.includes('路径') };
  })()`);
  assert(sel.heads.some((h) => h.includes('快速操作')), `属性面板出现「快速操作」区）`);

  // 快速操作：四按钮 + 六个排序图标
  const quick = await evaluate(`(() => {
    const sec=[...document.querySelectorAll('.dock-sec')].find((s)=>s.querySelector('.dock-sec-head')?.innerText.includes('快速操作'));
    const btns=[...sec.querySelectorAll('.panel-btn')].map((b)=>({t:b.innerText.trim(), d:b.disabled}));
    const icons=[...sec.querySelectorAll('.quick-arrange .doc-icon')].map((b)=>b.title);
    return { btns, icons, over: sec.scrollWidth - sec.clientWidth };
  })()`);
  assert(quick.btns.length === 4, `快速操作四个按钮 ${quick.btns.map((b) => b.t).join(' / ')}`);
  assert(quick.icons.length === 6, `排序图标六个：${quick.icons.length}`);
  assert(quick.over <= 0, `快速操作区不横向溢出 ${quick.over}`);
  const enabled = quick.btns.filter((b) => !b.d).length;
  assert(enabled >= 2, `路径对象下可用按钮 ${enabled} 个`);

  // 对齐像素网格：位移为 0 时给提示，不报错
  const toast = await evaluate(`(() => {
    const sec=[...document.querySelectorAll('.dock-sec')].find((s)=>s.querySelector('.dock-sec-head')?.innerText.includes('快速操作'));
    const b=[...sec.querySelectorAll('.panel-btn')].find((x)=>x.innerText.includes('对齐像素网格'));
    if(!b) return 'no-button';
    b.click(); return 'clicked';
  })()`);
  assert(toast === 'clicked', '点「对齐像素网格」有响应');
  await sleep(500);

  // 描边：斜接限制
  const miter = await evaluate(`(() => {
    const inp=document.querySelector('input[title^="斜接限制"]');
    const chips=[...document.querySelectorAll('.dash-chip')].map((c)=>c.innerText.trim());
    return { has: !!inp, val: inp?.value, chips };
  })()`);
  assert(miter.has, '尖角连接下出现「限制 ×」输入');
  assert(miter.val === '10', `限制默认 10，实际 ${miter.val}`);

  await evaluate(`(() => { const inp=document.querySelector('input[title^="斜接限制"]'); inp.value='3'; inp.dispatchEvent(new Event('input',{bubbles:true})); inp.dispatchEvent(new Event('change',{bubbles:true})); return inp.value; })()`);
  await sleep(400);
  const miterAfter = await evaluate(`document.querySelector('input[title^="斜接限制"]')?.value`);
  assert(miterAfter === '3', `限制改为 3，实际 ${miterAfter}`);

  // 切圆角：限制行隐藏
  await evaluate(`(() => { const b=[...document.querySelectorAll('.dash-chip')].find((c)=>c.innerText.trim()==='圆角'); if(!b) return false; b.click(); return true; })()`);
  await sleep(400);
  const roundHidden = await evaluate(`!document.querySelector('input[title^="斜接限制"]')`);
  assert(roundHidden, '切到圆角后限制行隐藏');
  await evaluate(`(() => { const b=[...document.querySelectorAll('.dash-chip')].find((c)=>c.innerText.trim()==='尖角'); b.click(); return true; })()`);
  await sleep(400);

  // 箭头交换
  await evaluate(`(() => {
    const pick=(label)=>{ const row=[...document.querySelectorAll('.dash-row')].find((r)=>r.querySelector('.faint')?.innerText.trim()===label); return row; };
    const start=pick('起点'); const end=pick('终点');
    [...start.querySelectorAll('.dash-chip')].find((c)=>c.innerText.trim()==='菱形')?.click();
    [...end.querySelectorAll('.dash-chip')].find((c)=>c.innerText.trim()==='实心')?.click();
    return true;
  })()`);
  await sleep(400);
  const beforeSwap = await evaluate(`(() => {
    const pick=(label)=>{ const row=[...document.querySelectorAll('.dash-row')].find((r)=>r.querySelector('.faint')?.innerText.trim()===label); return row; };
    const on=(row)=>[...row.querySelectorAll('.dash-chip')].find((c)=>c.classList.contains('is-on'))?.innerText.trim();
    return { start: on(pick('起点')), end: on(pick('终点')) };
  })()`);
  assert(beforeSwap.start === '菱形' && beforeSwap.end === '实心', `交换前 起点${beforeSwap.start} 终点${beforeSwap.end}`);
  await evaluate(`document.querySelector('.arrow-swap')?.click()`);
  await sleep(400);
  const afterSwap = await evaluate(`(() => {
    const pick=(label)=>{ const row=[...document.querySelectorAll('.dash-row')].find((r)=>r.querySelector('.faint')?.innerText.trim()===label); return row; };
    const on=(row)=>[...row.querySelectorAll('.dash-chip')].find((c)=>c.classList.contains('is-on'))?.innerText.trim();
    return { start: on(pick('起点')), end: on(pick('终点')) };
  })()`);
  assert(afterSwap.start === '实心' && afterSwap.end === '菱形', `点交换两端后 起点${afterSwap.start} 终点${afterSwap.end}`);
  await evaluate(`(() => { document.querySelector('input[title^="斜接限制"]')?.scrollIntoView({ block: 'center' }); return true; })()`);
  await sleep(600);
  await shot('b77-stroke.png');
  await evaluate(`(() => { const sec=[...document.querySelectorAll('.dock-sec')].find((s)=>s.querySelector('.dock-sec-head')?.innerText.includes('快速操作')); sec?.scrollIntoView({ block: 'center' }); return true; })()`);
  await sleep(600);
  await shot('b77-props.png');

  // 撤销能退回
  await key('z', 90, 'KeyZ', 2);
  await sleep(400);
  const undone = await evaluate(`(() => {
    const pick=(label)=>{ const row=[...document.querySelectorAll('.dash-row')].find((r)=>r.querySelector('.faint')?.innerText.trim()===label); return row; };
    const on=(row)=>[...row.querySelectorAll('.dash-chip')].find((c)=>c.classList.contains('is-on'))?.innerText.trim();
    return { start: on(pick('起点')), end: on(pick('终点')) };
  })()`);
  assert(undone.start === '菱形', `撤销后退回交换前 ${undone.start}/${undone.end}`);

  // 窄宽无溢出
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(600);
  const narrow = await evaluate(`(() => {
    const dock=document.querySelector('.dock-body');
    const sec=[...document.querySelectorAll('.dock-sec')].find((s)=>s.querySelector('.dock-sec-head')?.innerText.includes('快速操作'));
    return { dock: dock.scrollWidth-dock.clientWidth, sec: sec ? sec.scrollWidth-sec.clientWidth : 0 };
  })()`);
  assert(narrow.dock <= 0 && narrow.sec <= 0, `1200 宽下不横向溢出 ${JSON.stringify(narrow)}`);
  await shot('b77-1200.png');
  await send('Emulation.clearDeviceMetricsOverride');

  await key('Escape', 27, 'Escape');
  assert(errors.length === 0, '无运行时异常');
  clearTimeout(watchdog);
  ws.close();
}

main().catch((err) => { console.error('Error:', err.message); process.exit(1); });
