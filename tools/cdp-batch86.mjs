import fs from 'node:fs';

const port = process.env.CDP_PORT || '9376';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 86 验收超时'); process.exit(2); }, 240000);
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
  const mouse = async (type, x, y, buttons = 0) => {
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1 });
    await sleep(45);
  };
  const drag = async (x1, y1, x2, y2, steps = 10) => {
    await mouse('mouseMoved', x1, y1);
    await mouse('mousePressed', x1, y1, 1);
    for (let i = 1; i <= steps; i++) await mouse('mouseMoved', x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps, 1);
    await mouse('mouseReleased', x2, y2);
    await sleep(500);
  };
  const setFieldValue = (sel, value, proto = 'HTMLInputElement') => `(() => {
    const inp=document.querySelector('${sel}');
    if(!inp) return false;
    const setter=Object.getOwnPropertyDescriptor(window.${proto}.prototype,'value').set;
    inp.focus(); setter.call(inp, String(${value}));
    inp.dispatchEvent(new Event('input',{bubbles:true}));
    inp.blur();
    return inp.value;
  })()`;

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 20000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 20000);
  await sleep(900);
  const geom = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; })()`);
  const at = (fx, fy) => [geom.x + geom.w * fx, geom.y + geom.h * fy];

  /* ---- 建一块区域文字 ---- */
  await key('t', 84, 'KeyT');
  await drag(...at(0.22, 0.2), ...at(0.56, 0.52), 12);
  await waitFor(`document.querySelectorAll('.dock-textarea').length > 0`, 6000);
  const body = '两端对齐会把整行文字摊到左右两边，除了段落最后一行以外每一行都要拉满。Justify stretches every line but the last one.';
  await evaluate(setFieldValue('.dock-textarea', JSON.stringify(body), 'HTMLTextAreaElement'));
  await sleep(500);
  const textInfo = await evaluate(`(() => {
    const t=document.querySelector('.dock-textarea');
    return { len: t?.value.length ?? -1, lines: (t?.value ?? '').split('\\n').length };
  })()`);
  assert(textInfo.len === body.length, `区域文字已写入面板内容（${textInfo.len} 字）`);

  /* ---- 七种对齐按钮在位 ---- */
  const alignBtns = await evaluate(`(() => {
    const row=document.querySelector('.char-align-row');
    if(!row) return null;
    return [...row.querySelectorAll('.align-btn')].map((b)=>({ title:b.title, on:b.classList.contains('is-on') }));
  })()`);
  console.log('对齐按钮', JSON.stringify(alignBtns));
  assert(Array.isArray(alignBtns) && alignBtns.length === 7, `段落面板有 7 个对齐按钮（${alignBtns?.length}）`);
  assert(alignBtns[0].on === true, '默认左对齐处于选中态');
  assert(
    alignBtns.map((b) => b.title).join('|') === '左对齐|居中对齐|右对齐|两端对齐，末行左对齐|两端对齐，末行居中|两端对齐，末行右对齐|全部两端对齐',
    `七个标题与 Illustrator 七种对齐一致：${alignBtns.map((b) => b.title).join('/')}`,
  );

  const clickAlign = async (i) => {
    await evaluate(`document.querySelectorAll('.char-align-row .align-btn')[${i}].click()`);
    await sleep(320);
  };
  // 把段落行滚进可视区，截图要能看见新控件本身
  await evaluate(`(() => {
    const row=document.querySelector('.char-align-row');
    row?.scrollIntoView({ block: 'center' });
    return !!row;
  })()`);
  await sleep(400);
  await clickAlign(3);
  let state = await evaluate(`(() => [...document.querySelectorAll('.char-align-row .align-btn')].map((b)=>b.classList.contains('is-on')))()`);
  assert(state[3] === true && state.filter(Boolean).length === 1, '点第四项：只有“两端对齐，末行左对齐”亮');
  await shot('b86-justify.png');
  await evaluate(`(() => { document.querySelector('#kern-pair')?.scrollIntoView({ block: 'center' }); return true; })()`);
  await sleep(350);
  await shot('b86-panel.png');

  await clickAlign(6);
  state = await evaluate(`(() => [...document.querySelectorAll('.char-align-row .align-btn')].map((b)=>b.classList.contains('is-on')))()`);
  assert(state[6] === true, '点第七项：全部两端对齐亮');
  await shot('b86-justifyall.png');

  await clickAlign(4);
  state = await evaluate(`(() => [...document.querySelectorAll('.char-align-row .align-btn')].map((b)=>b.classList.contains('is-on')))()`);
  assert(state[4] === true, '点第五项：两端对齐+末行居中亮');

  /* ---- 字符字偶距：AV 收紧 12px ---- */
  const kernInfo = await evaluate(`(() => {
    const p=document.querySelector('#kern-pair');
    if(!p) return null;
    const num=p.closest('.char-row')?.querySelector('.field-input.num');
    const clear=[...p.closest('.char-row').querySelectorAll('.char-btn')].find((b)=>b.textContent.trim()==='清除');
    return { pair:p.value, hasNum:!!num, hasClear:!!clear, clearDisabled: clear?.disabled, clearH: Math.round(clear?.getBoundingClientRect().height ?? 0) };
  })()`);
  console.log('字偶距控件', JSON.stringify(kernInfo));
  assert(kernInfo && kernInfo.pair === 'AV', `字偶距默认字对 AV（${kernInfo?.pair}）`);
  assert(kernInfo.hasNum, '字偶距有数值输入框');
  assert(kernInfo.hasClear && kernInfo.clearDisabled === true, '未设置时“清除”按钮禁用');
  assert(kernInfo.clearH > 0 && kernInfo.clearH <= 28, `“清除”按钮单行不换行（高 ${kernInfo.clearH}px）`);

  await evaluate(setFieldValue('#kern-pair', JSON.stringify('AV')));
  await sleep(200);
  const numSel = `#kern-pair`;
  await evaluate(`(() => {
    const p=document.querySelector('${numSel}');
    const num=p.closest('.char-row').querySelector('.field-input.num');
    const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
    num.focus(); setter.call(num,'-12');
    num.dispatchEvent(new Event('input',{bubbles:true}));
    num.blur();
    return num.value;
  })()`);
  await sleep(450);
  const kernApplied = await evaluate(`(() => {
    const p=document.querySelector('#kern-pair');
    const num=p.closest('.char-row').querySelector('.field-input.num');
    const clear=[...p.closest('.char-row').querySelectorAll('.char-btn')].find((b)=>b.textContent.trim()==='清除');
    return { value:num.value, clearDisabled:clear?.disabled };
  })()`);
  console.log('字偶距写回', JSON.stringify(kernApplied));
  assert(Number(kernApplied.value) === -12, `字偶距写回 -12（${kernApplied.value}）`);
  assert(kernApplied.clearDisabled === false, '设置后“清除”可用');
  await shot('b86-kern.png');

  // 换字对后数值应回到 0（说明是按字对存的，不是全局字距）
  await evaluate(setFieldValue('#kern-pair', JSON.stringify('Te')));
  await sleep(350);
  const otherPair = await evaluate(`(() => {
    const p=document.querySelector('#kern-pair');
    return p.closest('.char-row').querySelector('.field-input.num').value;
  })()`);
  assert(Number(otherPair) === 0, `换到未设置的字对 Te 值为 0（${otherPair}）`);

  // 清除
  await evaluate(setFieldValue('#kern-pair', JSON.stringify('AV')));
  await sleep(250);
  await evaluate(`(() => {
    const p=document.querySelector('#kern-pair');
    [...p.closest('.char-row').querySelectorAll('.char-btn')].find((b)=>b.textContent.trim()==='清除').click();
    return true;
  })()`);
  await sleep(400);
  const cleared = await evaluate(`(() => {
    const p=document.querySelector('#kern-pair');
    return { num:p.closest('.char-row').querySelector('.field-input.num').value, clearDisabled:[...p.closest('.char-row').querySelectorAll('.char-btn')].find((b)=>b.textContent.trim()==='清除').disabled };
  })()`);
  assert(Number(cleared.num) === 0 && cleared.clearDisabled === true, `清除后归零并禁用（${cleared.num}）`);

  /* ---- 菜单里的七种对齐 ---- */
  await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find((x)=>x.textContent.trim()==='文字'); b.click(); return true; })()`);
  await sleep(300);
  const menuLabels = await evaluate(`(() => [...document.querySelectorAll('.menu-pop .menu-item .menu-item-label')].map((x)=>x.textContent.trim()))()`);
  console.log('文字菜单', JSON.stringify(menuLabels));
  assert(menuLabels.includes('两端对齐，末行左对齐') && menuLabels.includes('全部两端对齐'), '文字菜单里也有七种对齐');

  /* ---- 1200 窄宽：段落行与字偶距行不溢出 ---- */
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(700);
  const narrow = await evaluate(`(() => [...document.querySelectorAll('.char-row, .char-align-row, .dock, .dock-body')].filter((el)=>el.scrollWidth-el.clientWidth>1).map((el)=>el.className+':'+(el.scrollWidth-el.clientWidth)))()`);
  assert(narrow.length === 0, `1200 宽下段落/字偶距行无横向溢出 ${JSON.stringify(narrow)}`);
  await shot('b86-1200.png');
  await send('Emulation.clearDeviceMetricsOverride');
  await sleep(500);

  assert(errors.length === 0, `无运行时异常 ${errors.slice(0, 2).join(' | ')}`);
  await shot('b86-final.png');
  clearTimeout(watchdog);
  ws.close();
}

main().catch((e) => { console.error('CDP 86 失败：', e.message); process.exit(1); });
