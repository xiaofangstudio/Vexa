import fs from 'node:fs';

const port = process.env.CDP_PORT || '9374';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 85 验收超时'); process.exit(2); }, 240000);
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
    await sleep(420);
  };
  const menuRun = async (group, path) => {
    await evaluate(`(() => {
      const b=[...document.querySelectorAll('.menubtn')].find((x)=>x.textContent.trim()==='${group}');
      b.click();
      return true;
    })()`);
    await sleep(240);
    const last = path[path.length - 1];
    const done = await evaluate(`(() => {
      const items=[...document.querySelectorAll('.menu-pop .menu-item')];
      const it=items.find((x)=>x.querySelector('.menu-item-label')?.textContent.trim()==='${last}');
      if(!it) return 'no-item';
      if(it.disabled) return 'disabled';
      it.click();
      return 'ok';
    })()`);
    if (done !== 'ok') throw new Error(`菜单项「${last}」不可点：${done}`);
    await sleep(520);
  };
  const toast = async () => evaluate(`document.querySelector('.toast')?.textContent.trim() ?? ''`);
  const objCount = async () => evaluate(`(() => {
    const t=document.querySelector('.status-count')?.textContent ?? '';
    const m=t.match(/(\\d+)\\s*个对象/);
    return m ? Number(m[1]) : -1;
  })()`);
  const setInput = (sel, value) => `(() => {
    const inp=document.querySelector('${sel}');
    if(!inp) return false;
    const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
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

  /* ---- 下方对象分割：大矩形在下，小矩形在上当刀 ---- */
  await key('m', 77, 'KeyM');
  await drag(...at(0.28, 0.28), ...at(0.62, 0.66), 12);
  await key('m', 77, 'KeyM');
  await drag(...at(0.35, 0.35), ...at(0.5, 0.5), 10);
  await key('v', 86, 'KeyV');
  await sleep(400);
  const beforeDivide = await objCount();
  assert(beforeDivide === 2, `画好两个叠放矩形，对象数 ${beforeDivide}`);

  await menuRun('对象', ['下方对象分割']);
  const tDivide = await toast();
  console.log('toast', tDivide);
  assert(tDivide === '下方对象分割：切开 1 条路径，生成 2 块', `分割下方对象提示正确（${tDivide}）`);
  const afterDivide = await objCount();
  assert(afterDivide === 3, `对象数 2→3（下方被切成两块）：${afterDivide}`);
  await shot('b85-divide.png');

  /* ---- 分割为网格：弹窗 + 校验 + 3×3 间距 6 ---- */
  await key('m', 77, 'KeyM');
  await drag(...at(0.7, 0.3), ...at(0.86, 0.6), 10);
  await key('v', 86, 'KeyV');
  await sleep(350);
  const beforeGrid = await objCount();

  await menuRun('对象', ['分割为网格…']);
  await waitFor(`document.querySelectorAll('.grid-modal').length > 0`, 5000);
  const dialogInfo = await evaluate(`(() => {
    const d=document.querySelector('.grid-modal');
    return {
      title: d.querySelector('#grid-title')?.textContent.trim(),
      hasRows: !!d.querySelector('#grid-rows'),
      hasCols: !!d.querySelector('#grid-cols'),
      hasGutter: !!d.querySelector('#grid-gutter'),
      hasKeep: !!d.querySelector('#grid-keep'),
      rows: d.querySelector('#grid-rows')?.value,
      cols: d.querySelector('#grid-cols')?.value,
    };
  })()`);
  console.log('弹窗', JSON.stringify(dialogInfo));
  assert(dialogInfo.title === '分割为网格', '弹窗标题正确');
  assert(dialogInfo.hasRows && dialogInfo.hasCols && dialogInfo.hasGutter && dialogInfo.hasKeep, '行/列/间距/保留原路径 四个控件都在');
  assert(dialogInfo.rows === '2' && dialogInfo.cols === '2', '默认 2×2');
  await shot('b85-dialog.png');

  // 非法值：0 行 → 报错且不关弹窗
  await evaluate(setInput('#grid-rows', 0));
  await sleep(200);
  await evaluate(`document.querySelector('.grid-modal .btn-primary').click()`);
  await sleep(400);
  const err = await evaluate(`document.querySelector('.grid-error')?.textContent.trim() ?? ''`);
  console.log('错误', err);
  assert(err === '行数需为 1–200 的整数', `0 行被拦下（${err}）`);
  assert(await evaluate(`document.querySelectorAll('.grid-modal').length === 1`), '报错时弹窗不关闭');

  // 改成 3×3、间距 6
  await evaluate(setInput('#grid-rows', 3));
  await evaluate(setInput('#grid-cols', 3));
  await evaluate(setInput('#grid-gutter', 6));
  await sleep(250);
  await evaluate(`document.querySelector('.grid-modal .btn-primary').click()`);
  await sleep(700);
  const tGrid = await toast();
  console.log('toast', tGrid);
  assert(tGrid === '已分割为网格：新建 9 块', `3×3 生成 9 块（${tGrid}）`);
  const afterGrid = await objCount();
  assert(afterGrid === beforeGrid + 8, `对象数 ${beforeGrid}→${afterGrid}（原路径换成 9 块）`);
  assert(await evaluate(`document.querySelectorAll('.grid-modal').length === 0`), '成功后弹窗关闭');
  await shot('b85-grid.png');

  /* ---- 窄宽 1200：弹窗与面板不溢出 ---- */
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(700);
  await menuRun('对象', ['分割为网格…']);
  await waitFor(`document.querySelectorAll('.grid-modal').length > 0`, 5000);
  const narrow = await evaluate(`(() => [...document.querySelectorAll('.grid-modal, .grid-row, .dock, .dock-body')].filter((el)=>el.scrollWidth-el.clientWidth>1).map((el)=>el.className+':'+(el.scrollWidth-el.clientWidth)))()`);
  assert(narrow.length === 0, `1200 宽下弹窗与面板无横向溢出 ${JSON.stringify(narrow)}`);
  await shot('b85-1200.png');
  await key('Escape', 27, 'Escape');
  await send('Emulation.clearDeviceMetricsOverride');
  await sleep(500);

  assert(errors.length === 0, `无运行时异常 ${errors.slice(0, 2).join(' | ')}`);
  await shot('b85-final.png');
  clearTimeout(watchdog);
  ws.close();
}

main().catch((e) => { console.error('CDP 85 失败：', e.message); process.exit(1); });
