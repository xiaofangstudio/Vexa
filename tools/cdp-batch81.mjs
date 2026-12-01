import fs from 'node:fs';

const port = process.env.CDP_PORT || '9365';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 81 验收超时'); process.exit(2); }, 240000);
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

  // 用钢笔拉一条横线，再给它 20px 描边
  await key('r', 82, 'KeyR');
  await drag(geom.x + geom.w * 0.3, geom.y + geom.h * 0.36, geom.x + geom.w * 0.7, geom.y + geom.h * 0.56, 12);
  await key('v', 86, 'KeyV');
  await sleep(500);
  const dump = await evaluate(`(() => ({ inline:[...document.querySelectorAll('.num-inline')].map((r)=>(r.querySelector('.faint')?.innerText||'').trim()), fields:[...document.querySelectorAll('.field-label')].map((r)=>r.innerText.trim()), tabs:[...document.querySelectorAll('.dock-tab.is-on')].map((b)=>b.title) }))()`);
  console.log('描边区探测', JSON.stringify(dump));

  // 先切到实色描边，再设 24px 粗细，最后滚到配置文件行
  await evaluate(`(() => {
    const sec=[...document.querySelectorAll('.dock-sec')].find((s)=>(s.querySelector('.dock-sec-head')?.innerText||'').includes('描边'));
    const btn=[...(sec?.querySelectorAll('button') ?? [])].find((b)=>b.innerText.trim()==='实色');
    if(!btn) return false;
    btn.click();
    return true;
  })()`);
  await sleep(600);
  await evaluate(`(() => {
    const rows=[...document.querySelectorAll('.num-inline')];
    const row=rows.find((r)=>(r.querySelector('.faint')?.innerText||'').trim()==='粗细');
    const inp=row?.querySelector('input');
    if(!inp) return false;
    const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
    inp.focus();
    setter.call(inp,'36');
    inp.dispatchEvent(new Event('input',{bubbles:true}));
    inp.dispatchEvent(new Event('change',{bubbles:true}));
    inp.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
    inp.blur();
    return inp.value;
  })()`);
  await sleep(600);
  await evaluate(`(() => { const el=document.querySelector('.stroke-profile'); if(el) el.scrollIntoView({block:'center'}); return true; })()`);
  await sleep(400);
  const sel = await evaluate(`(() => { const b=document.querySelector('.stroke-profile'); return { has: !!b, opts: b ? [...b.querySelectorAll('option')].map((o)=>o.textContent) : [] }; })()`);
  assert(sel.has, `描边区出现“配置文件”行：${sel.opts.join(' / ')}`);
  assert(sel.opts.length >= 5, '下拉至少五项（均匀 + 1–4）');
  await shot('b81-profile-row.png');

  // 选 1 号配置（两端尖、中间粗），画布上描边应收尖
  await evaluate(`(() => { const s=document.querySelector('.stroke-profile select'); s.value='p1'; s.dispatchEvent(new Event('change',{bubbles:true})); return s.value; })()`);
  await sleep(700);
  const afterPick = await evaluate(`document.querySelector('.stroke-profile select')?.value`);
  assert(afterPick === 'p1', `选中 1 号配置后回显 ${afterPick}`);
  await shot('b81-profile-p1.png');

  // 前后翻转：p2（起点尖、末端粗）镜像后等价 3 号
  await evaluate(`(() => { const s=document.querySelector('.stroke-profile select'); s.value='p2'; s.dispatchEvent(new Event('change',{bubbles:true})); return s.value; })()`);
  await sleep(500);
  await evaluate(`(() => { const b=document.querySelector('.stroke-profile .doc-icon[title^="前后翻转"]'); if(!b) return false; b.click(); return true; })()`);
  await sleep(600);
  const afterFlip = await evaluate(`(() => { const s=document.querySelector('.stroke-profile select'); return { v:s?.value, label:s?.selectedOptions?.[0]?.textContent }; })()`);
  console.log('前后翻转后', JSON.stringify(afterFlip));
  assert(afterFlip.v === 'custom' || afterFlip.v === 'p3', `前后翻转后配置变为 ${afterFlip.v}（自定义或 3 号）`);

  // 左右翻转：均匀描边时应无反应
  await evaluate(`(() => { const s=document.querySelector('.stroke-profile select'); s.value='uniform'; s.dispatchEvent(new Event('change',{bubbles:true})); return s.value; })()`);
  await sleep(500);
  const uniform = await evaluate(`(() => { const s=document.querySelector('.stroke-profile select'); const b=document.querySelector('.stroke-profile .doc-icon[title^="左右翻转"]'); b?.click(); return s?.value; })()`);
  assert(uniform === 'uniform', `均匀描边下左右翻转不改变配置（${uniform}）`);

  // 窄宽布局不溢出
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(700);
  const overDetail = await evaluate(`(() => {
    const secs=[...document.querySelectorAll('.dock-sec')].filter((el)=>el.scrollWidth-el.clientWidth>1);
    return secs.map((s)=>({
      cls: s.className,
      over: s.scrollWidth - s.clientWidth,
      head: [...s.querySelectorAll('.dock-sec-head span, .doc-group-label')].map((x)=>x.innerText.trim()).slice(0,3),
      kids: [...s.querySelectorAll('*')].filter((el)=>el.scrollWidth-el.clientWidth>0).slice(0,4).map((el)=>el.className+':'+(el.scrollWidth-el.clientWidth)),
    }));
  })()`);
  console.log('溢出定位', JSON.stringify(overDetail));
  const culprit = await evaluate(`(() => {
    const s=[...document.querySelectorAll('.dock-sec')].find((el)=>el.scrollWidth-el.clientWidth>1);
    if(!s) return null;
    const box=s.getBoundingClientRect();
    const right=box.left + s.clientWidth;
    const rows=[];
    s.querySelectorAll('*').forEach((el)=>{
      const r=el.getBoundingClientRect();
      if(r.right>right+0.4) rows.push({ cls: el.className, tag: el.tagName, over: Math.round((r.right-right)*10)/10, w: Math.round(r.width) });
    });
    return { secRight: Math.round(right), rows: rows.slice(0,6) };
  })()`);
  console.log('越界元素', JSON.stringify(culprit));
  const narrow = await evaluate(`(() => { const bad=[...document.querySelectorAll('.dock, .dock-body, .dock-sec, .stroke-profile')].filter((el)=>el.scrollWidth-el.clientWidth>1).map((el)=>el.className+':'+(el.scrollWidth-el.clientWidth)); return bad; })()`);
  assert(narrow.length === 0, `1200 宽下面板无横向溢出 ${JSON.stringify(narrow)}`);
  await shot('b81-1200.png');
  await send('Emulation.clearDeviceMetricsOverride');
  await sleep(500);

  assert(errors.length === 0, `无运行时异常 ${errors.slice(0, 2).join(' | ')}`);
  await shot('b81-final.png');
  clearTimeout(watchdog);
  ws.close();
}

main().catch((e) => { console.error('CDP 81 失败：', e.message); process.exit(1); });
