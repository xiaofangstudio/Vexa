import fs from 'node:fs';

const port = process.env.CDP_PORT || '9368';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 84 验收超时'); process.exit(2); }, 240000);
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
    await sleep(320);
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
  /** 打开「对象」菜单，若有子菜单则点开同名分组，再点目标项；返回是否点到。 */
  const menuRun = async (group, path) => {
    const clicked = await evaluate(`(() => {
      const btns=[...document.querySelectorAll('.menubtn')];
      const b=btns.find((x)=>x.textContent.trim()==='${group}');
      if(!b) return 'no-group';
      b.click();
      return 'ok';
    })()`);
    if (clicked !== 'ok') throw new Error(`没有「${group}」菜单`);
    await sleep(220);
    for (let i = 0; i < path.length - 1; i++) {
      const opened = await evaluate(`(() => {
        const items=[...document.querySelectorAll('.menu-pop .menu-item')];
        const it=items.find((x)=>x.querySelector('.menu-item-label')?.textContent.trim()==='${path[i]}');
        if(!it) return 'no-item';
        it.dispatchEvent(new MouseEvent('mouseenter',{bubbles:true}));
        it.click();
        return 'ok';
      })()`);
      if (opened !== 'ok') throw new Error(`没有菜单项「${path[i]}」`);
      await sleep(260);
    }
    const last = path[path.length - 1];
    const scope = path.length > 1 ? '.menu-sub' : '.menu-pop';
    const done = await evaluate(`(() => {
      const items=[...document.querySelectorAll('${scope} .menu-item')];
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
  const layerCount = async () => evaluate(`(() => {
    const t=document.querySelector('.status-count')?.textContent ?? '';
    const m=t.match(/(\\d+)\\s*个对象/);
    return m ? Number(m[1]) : -1;
  })()`);
  const menuLabels = async (group) => {
    await evaluate(`(() => {
      const b=[...document.querySelectorAll('.menubtn')].find((x)=>x.textContent.trim()==='${group}');
      b.click();
      return true;
    })()`);
    await sleep(300);
    return evaluate(`[...document.querySelectorAll('.menu-pop .menu-item .menu-item-label')].map((e)=>e.textContent.trim())`);
  };

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 20000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 20000);
  await sleep(900);
  const geom = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; })()`);

  /* ---- 菜单清单：对象 > 路径 新增项都在 ---- */
  const labels = await menuLabels('对象');
  console.log('对象菜单项', JSON.stringify(labels));
  for (const need of ['添加锚点', '简化', '移除多余锚点', '平均', '清理（孤立点 / 空物件 / 空文本）']) {
    assert(labels.includes(need), `对象菜单出现「${need}」`);
  }
  await key('Escape', 27, 'Escape');
  await sleep(200);

  /* ---- M 键切矩形：先用 M 画一个矩形（不再用 R） ---- */
  const before = await layerCount();
  await key('m', 77, 'KeyM');
  const activeTool = await evaluate(`document.querySelector('.tool-btn.is-on')?.getAttribute('aria-label') ?? ''`);
  console.log('当前工具', activeTool);
  assert(activeTool.startsWith('矩形'), `M 键切到矩形工具（${activeTool}）`);
  await drag(geom.x + geom.w * 0.3, geom.y + geom.h * 0.3, geom.x + geom.w * 0.62, geom.y + geom.h * 0.62, 12);
  await key('v', 86, 'KeyV');
  await sleep(400);
  assert((await layerCount()) === before + 1, '用 M 画的矩形落到图层里');

  /* ---- 添加锚点：矩形 4 → 8 ---- */
  await menuRun('对象', ['添加锚点']);
  const t1 = await toast();
  console.log('toast', t1);
  assert(t1 === '已添加 4 个锚点', `添加锚点提示正确（${t1}）`);

  // 直接选择下看锚点：8 个锚点应出现在四条边上
  await key('a', 65, 'KeyA');
  await sleep(500);
  await shot('b84-anchors.png');
  await key('v', 86, 'KeyV');
  await sleep(300);

  /* ---- 简化 5px：8 点矩形回到 4 个角 ---- */
  await menuRun('对象', ['简化', '简化 5px']);
  const t2 = await toast();
  console.log('toast', t2);
  assert(t2 === '简化完成，删掉 4 个锚点', `简化删掉 4 个锚点（${t2}）`);

  /* ---- 移除多余锚点：此时已无多余点 ---- */
  await menuRun('对象', ['移除多余锚点']);
  const t3 = await toast();
  console.log('toast', t3);
  assert(t3 === '没有多余锚点', `移除多余锚点空跑提示（${t3}）`);

  /* ---- 清理：文档里没有可清的东西 ---- */
  await menuRun('对象', ['清理（孤立点 / 空物件 / 空文本）']);
  const t4 = await toast();
  console.log('toast', t4);
  assert(t4 === '没有需要清理的物件', `清理空跑提示（${t4}）`);

  /* ---- 平均：只选 1 个对象时菜单项禁用 ---- */
  await evaluate(`(() => {
    const b=[...document.querySelectorAll('.menubtn')].find((x)=>x.textContent.trim()==='对象');
    b.click();
    return true;
  })()`);
  await sleep(300);
  const avgDisabled = await evaluate(`(() => {
    const it=[...document.querySelectorAll('.menu-pop .menu-item')].find((x)=>x.querySelector('.menu-item-label')?.textContent.trim()==='平均');
    return !it || it.disabled;
  })()`);
  await key('Escape', 27, 'Escape');
  assert(avgDisabled, '没有选锚点时「平均」置灰（不会假装能用）');

  /* ---- 快捷键 Alt+Ctrl+J / K 有响应（无锚点走提示，不报错） ---- */
  await key('j', 74, 'KeyJ', 1 | 2);
  const t5 = await toast();
  console.log('toast', t5);
  assert(t5 === '请先选中至少两个锚点', `Alt+Ctrl+J 触发平均流程（${t5}）`);
  await key('k', 75, 'KeyK', 1 | 2);
  const t6 = await toast();
  console.log('toast', t6);
  assert(t6 === '没有需要清理的物件', `Alt+Ctrl+K 触发清理流程（${t6}）`);
  await shot('b84-menu.png');

  /* ---- 窄宽 1200 不溢出 ---- */
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(800);
  const narrow = await evaluate(`(() => [...document.querySelectorAll('.dock, .dock-body, .dock-sec, .menu-pop')].filter((el)=>el.scrollWidth-el.clientWidth>1).map((el)=>el.className+':'+(el.scrollWidth-el.clientWidth)))()`);
  assert(narrow.length === 0, `1200 宽下无横向溢出 ${JSON.stringify(narrow)}`);
  await shot('b84-1200.png');
  await send('Emulation.clearDeviceMetricsOverride');
  await sleep(500);

  assert(errors.length === 0, `无运行时异常 ${errors.slice(0, 2).join(' | ')}`);
  await shot('b84-final.png');
  clearTimeout(watchdog);
  ws.close();
}

main().catch((e) => { console.error('CDP 84 失败：', e.message); process.exit(1); });
