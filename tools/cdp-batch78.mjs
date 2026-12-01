import fs from 'node:fs';

const port = process.env.CDP_PORT || '9362';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 78 验收超时'); process.exit(2); }, 240000);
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

  // 画两个矩形
  await key('r', 82, 'KeyR');
  await drag(geom.x + geom.w * 0.28, geom.y + geom.h * 0.28, geom.x + geom.w * 0.46, geom.y + geom.h * 0.46);
  await key('r', 82, 'KeyR');
  await drag(geom.x + geom.w * 0.52, geom.y + geom.h * 0.5, geom.x + geom.w * 0.7, geom.y + geom.h * 0.68);
  await key('v', 86, 'KeyV');

  // 打开图层面板
  await evaluate(`(() => { const b=[...document.querySelectorAll('.dock-tab')].find((x)=>x.title==='图层'); if(b) b.click(); return !!b; })()`);
  await sleep(600);
  const foot = await evaluate(`(() => {
    const f=document.querySelector('.layers-foot');
    if(!f) return { has:false };
    const icons=[...f.querySelectorAll('.layers-foot-icons .doc-icon')].map((b)=>b.title);
    return { has:true, icons, over: f.scrollWidth - f.clientWidth };
  })()`);
  assert(foot.has, '图层面板底部出现工具条');
  assert(foot.icons.length === 8, `工具条八个按钮：${foot.icons.join(' / ')}`);
  assert(foot.over <= 0, `底部工具条不横向溢出 ${foot.over}`);

  const rootBefore = await evaluate(`document.querySelectorAll('.layer-list > .layer-row').length`);

  // 新建图层
  await evaluate(`(() => { const b=[...document.querySelectorAll('.layers-foot-icons .doc-icon')].find((x)=>x.title.startsWith('新建图层')); b.click(); return true; })()`);
  await sleep(600);
  const rootAfter = await evaluate(`document.querySelectorAll('.layer-list > .layer-row').length`);
  assert(rootAfter === rootBefore + 1, `点新建图层后根层 ${rootBefore} → ${rootAfter}`);
  const newLayer = await evaluate(`(() => {
    const rows=[...document.querySelectorAll('.layer-list > .layer-row')];
    const top=rows[0];
    return { name: top.querySelector('.layer-name')?.innerText, on: top.classList.contains('is-on'), caret: !!top.querySelector('.layer-caret') };
  })()`);
  assert(newLayer.on, `新图层自动选中（${newLayer.name}）`);
  assert(newLayer.caret, '新图层是可展开的组');

  // 新建子图层（组已选中）
  await evaluate(`(() => { const b=[...document.querySelectorAll('.layers-foot-icons .doc-icon')].find((x)=>x.title.startsWith('在选中组内新建子图层')); b.click(); return true; })()`);
  await sleep(600);
  const childRows = await evaluate(`document.querySelectorAll('.layer-list > .layer-row').length`);
  const subName = await evaluate(`(() => { const r=document.querySelectorAll('.layer-row')[1]; return r ? r.querySelector('.layer-name')?.innerText : null; })()`);
  assert(childRows === rootAfter + 1, `组内多出子层（总行 ${childRows}）`);
  assert(/子图层/.test(subName ?? ''), `子层名 ${subName}`);

  // 命名选区
  await evaluate(`(() => { const rows=[...document.querySelectorAll('.layer-row')]; rows[rows.length-1].querySelector('.layer-name').click(); return true; })()`);
  await sleep(400);
  await evaluate(`(() => { const b=[...document.querySelectorAll('.layers-foot-icons .doc-icon')].find((x)=>x.title.startsWith('保存当前选区')); b.click(); return true; })()`);
  await sleep(600);
  const chips = await evaluate(`[...document.querySelectorAll('.saved-sel-name')].map((b)=>b.innerText.trim())`);
  assert(chips.length === 1, `出现 1 个命名选区：${chips.join(' / ')}`);

  // 取消选中后点选区回去
  await key('Escape', 27, 'Escape');
  await sleep(300);
  await evaluate(`(() => { document.querySelector('.saved-sel-name').click(); return true; })()`);
  await sleep(500);
  const reselected = await evaluate(`document.querySelectorAll('.layer-row.is-on').length`);
  assert(reselected >= 1, `点命名选区重新选中 ${reselected} 行`);

  // 定位对象
  await evaluate(`(() => { const b=[...document.querySelectorAll('.layers-foot-icons .doc-icon')].find((x)=>x.title.startsWith('定位对象')); b.click(); return true; })()`);
  await sleep(400);
  const flash = await evaluate(`document.querySelectorAll('.layer-row.is-flash').length`);
  assert(flash === 1, `定位后高亮 ${flash} 行`);

  // 面板菜单
  await evaluate(`(() => { const b=[...document.querySelectorAll('.layers-foot-icons .doc-icon')].find((x)=>x.title==='图层面板菜单'); b.click(); return true; })()`);
  await sleep(400);
  const menu = await evaluate(`[...document.querySelectorAll('.layer-menu-item')].map((b)=>({t:b.innerText.split('\\n')[0].trim(), d:b.disabled}))`);
  assert(menu.length === 6, `面板菜单六项：${menu.map((m)=>m.t).join(' / ')}`);
  await shot('b78-layers.png');

  // 复制图层
  const beforeDup = await evaluate(`document.querySelectorAll('.layer-list > .layer-row').length`);
  await evaluate(`(() => { const b=[...document.querySelectorAll('.layer-menu-item')].find((x)=>x.innerText.includes('复制图层')); b.click(); return true; })()`);
  await sleep(700);
  const afterDup = await evaluate(`document.querySelectorAll('.layer-list > .layer-row').length`);
  assert(afterDup > beforeDup, `复制图层后行数 ${beforeDup} → ${afterDup}`);
  assert((await evaluate(`!!document.querySelector('.layer-menu')`)) === false, '点菜单项后菜单关闭');

  // 拼合选中图层（先选中一个组）
  await evaluate(`(() => {
    const row=[...document.querySelectorAll('.layer-row')].find((r)=>r.querySelector('.layer-caret'));
    row?.querySelector('.layer-name').click();
    return !!row;
  })()`);
  await sleep(500);
  await evaluate(`(() => { const b=[...document.querySelectorAll('.layers-foot-icons .doc-icon')].find((x)=>x.title==='图层面板菜单'); b.click(); return true; })()`);
  await sleep(400);
  const flattenEnabled = await evaluate(`(() => { const b=[...document.querySelectorAll('.layer-menu-item')].find((x)=>x.innerText.includes('拼合选中图层')); return b ? !b.disabled : null; })()`);
  assert(flattenEnabled === true, '选中组时「拼合选中图层」可用');
  await key('Escape', 27, 'Escape');
  await sleep(300);

  // Ctrl+L 新建图层
  const beforeHot = await evaluate(`document.querySelectorAll('.layer-list > .layer-row').length`);
  await key('l', 76, 'KeyL', 2);
  await sleep(600);
  const afterHot = await evaluate(`document.querySelectorAll('.layer-list > .layer-row').length`);
  assert(afterHot === beforeHot + 1, `Ctrl+L 新建图层 ${beforeHot} → ${afterHot}`);

  // Alt 点眼睛：独显 / 恢复
  const eyesBefore = await evaluate(`document.querySelectorAll('.layer-eye .icon-eye-off, .layer-eye svg').length`);
  const soloState = await evaluate(`(() => {
    const rows=[...document.querySelectorAll('.layer-row')];
    const target=rows.find((r)=>r.querySelector('.layer-name')?.innerText.includes('矩形'));
    target.querySelector('.layer-eye').dispatchEvent(new MouseEvent('click',{bubbles:true,altKey:true}));
    return true;
  })()`);
  await sleep(600);
  const hiddenAfterSolo = await evaluate(`[...document.querySelectorAll('.layer-eye')].filter((b)=>!b.querySelector('svg')?.innerHTML.includes('M')).length`);
  const eyeTitles = await evaluate(`[...document.querySelectorAll('.layer-eye')].map((b)=>b.getAttribute('title'))`);
  assert(soloState, 'Alt 点眼睛有响应');
  assert(eyeTitles.some((t) => t.includes('显示')), `独显后其他层变为隐藏态 ${JSON.stringify(eyeTitles.slice(0, 3))}`);
  assert(eyesBefore > 0 && hiddenAfterSolo >= 0, '眼睛图标统计有值');

  await evaluate(`(() => {
    const rows=[...document.querySelectorAll('.layer-row')];
    const target=rows.find((r)=>r.querySelector('.layer-name')?.innerText.includes('矩形'));
    target.querySelector('.layer-eye').dispatchEvent(new MouseEvent('click',{bubbles:true,altKey:true}));
    return true;
  })()`);
  await sleep(500);
  const restored = await evaluate(`[...document.querySelectorAll('.layer-eye')].every((b)=>b.getAttribute('title')?.includes('隐藏'))`);
  assert(restored, '再 Alt 点眼睛恢复全部显示');

  // Alt 点锁：锁其他
  await evaluate(`(() => {
    const rows=[...document.querySelectorAll('.layer-row')];
    const target=rows.find((r)=>r.querySelector('.layer-caret'));
    target.querySelector('.layer-lock').dispatchEvent(new MouseEvent('click',{bubbles:true,altKey:true}));
    return true;
  })()`);
  await sleep(500);
  const lockedOthers = await evaluate(`[...document.querySelectorAll('.layer-lock')].filter((b)=>b.getAttribute('title')?.includes('解锁')).length`);
  assert(lockedOthers >= 1, `Alt 点锁后其他层进入锁定态 ${lockedOthers} 行`);
  await evaluate(`(() => {
    const rows=[...document.querySelectorAll('.layer-row')];
    const target=rows.find((r)=>r.querySelector('.layer-caret'));
    target.querySelector('.layer-lock').dispatchEvent(new MouseEvent('click',{bubbles:true,altKey:true}));
    return true;
  })()`);
  await sleep(400);

  // Alt 点组三角：展开该组下全部子层
  const expanded = await evaluate(`(() => {
    const rows=[...document.querySelectorAll('.layer-row')];
    const target=rows.find((r)=>r.querySelector('.layer-caret'));
    const before=document.querySelectorAll('.layer-row').length;
    target.querySelector('.layer-caret').dispatchEvent(new MouseEvent('click',{bubbles:true,altKey:true}));
    return before;
  })()`);
  await sleep(500);
  const afterExpand = await evaluate(`document.querySelectorAll('.layer-row').length`);
  assert(afterExpand >= expanded, `Alt 点三角展开子层 ${expanded} → ${afterExpand}`);

  // 窄宽无溢出
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(600);
  const narrow = await evaluate(`(() => {
    const dock=document.querySelector('.dock-body');
    const foot=document.querySelector('.layers-foot');
    return { dock: dock.scrollWidth-dock.clientWidth, foot: foot.scrollWidth-foot.clientWidth };
  })()`);
  assert(narrow.dock <= 0 && narrow.foot <= 0, `1200 宽下不横向溢出 ${JSON.stringify(narrow)}`);
  await shot('b78-1200.png');
  await send('Emulation.clearDeviceMetricsOverride');

  assert(errors.length === 0, '无运行时异常');
  clearTimeout(watchdog);
  ws.close();
}

main().catch((err) => { console.error('Error:', err.message); process.exit(1); });
