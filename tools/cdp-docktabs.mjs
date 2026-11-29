import fs from 'node:fs';

const port = process.env.CDP_PORT || '9332';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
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
  const read = () => evaluate(`(() => {
    const tabs=[...document.querySelectorAll('.dock-tab')];
    const bar=document.querySelector('.dock-tabs');
    return {
      count: tabs.length,
      labels: tabs.map((b)=>b.textContent.trim()),
      titles: tabs.map((b)=>b.getAttribute('title')),
      aria: tabs.map((b)=>b.getAttribute('aria-label')),
      icons: tabs.map((b)=>b.querySelectorAll('svg').length),
      active: tabs.filter((b)=>b.classList.contains('is-on')).length,
    };
  })()`);
  const layout = () => evaluate(`(() => {
    const tabs=document.querySelector('.dock-tabs');
    return {
      overflow: tabs ? tabs.scrollWidth > tabs.clientWidth + 1 : false,
      tabOverflow: [...document.querySelectorAll('.dock-tab')].some((b)=>b.scrollWidth > b.clientWidth + 1),
      bodyOverflow: document.querySelector('.dock-body') ? document.querySelector('.dock-body').scrollWidth > document.querySelector('.dock-body').clientWidth + 1 : false,
    };
  })()`);

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 20000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 20000);
  await sleep(900);

  let d = await read();
  assert(d.count === 7, '面板标签仍为七个');
  assert(d.labels.every((t) => t === ''), '标签内不再显示文字');
  assert(d.titles.every((t) => !!t) && d.aria.every((t) => !!t), '图标保留悬停提示与无障碍名称');
  assert(d.icons.every((n) => n === 1), '每个标签保留一个图标');
  assert(d.active === 1, '仅当前页高亮');
  let l = await layout();
  assert(!l.overflow && !l.tabOverflow && !l.bodyOverflow, '1600 宽标签与面板无横向溢出');

  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(800);
  d = await read();
  l = await layout();
  assert(d.count === 7 && d.labels.every((t) => t === ''), '1200 宽仍只显示图标');
  assert(!l.overflow && !l.tabOverflow && !l.bodyOverflow, '1200 宽标签与面板无横向溢出');
  await send('Emulation.clearDeviceMetricsOverride');
  await sleep(800);

  assert(errors.length === 0, '无运行时异常');
  await shot('dock-tabs-icon.png');
  ws.close();
}

main().catch((err) => { console.error('Error:', err.message); process.exit(1); });
