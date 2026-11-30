import fs from 'node:fs';

const port = process.env.CDP_PORT || '9353';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 参考线验收超时'); process.exit(2); }, 240000);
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
  const clickBtn = async (title) => {
    const hit = await evaluate(`(() => { const el=document.querySelector('.doc-icon[title^="${title}"]'); if(!el) return false; el.click(); return true; })()`);
    await sleep(280);
    return hit;
  };
  const guideInfo = () => evaluate(`(() => {
    const lines=[...document.querySelectorAll('.cv-guide')].map((l)=>({x1:l.getAttribute('x1'),y1:l.getAttribute('y1')}));
    const sec=document.querySelector('.doc-sec');
    const clear=document.querySelector('.doc-icon[title^="清除全部参考线"]');
    return { lines, clear: clear ? !clear.disabled : null, over: sec ? sec.scrollWidth - sec.clientWidth : null };
  })()`);

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 20000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 20000);
  await sleep(900);

  const geom = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; })()`);

  // 文档区存在
  const sec = await evaluate(`(() => {
    const s=document.querySelector('.doc-sec');
    const heads=[...s.querySelectorAll('.doc-group-label')].map((x)=>x.innerText);
    return { has: !!s, heads, unit: s.querySelector('.doc-select')?.value };
  })()`);
  assert(sec.has, '属性面板出现“文档”区');
  assert(sec.heads.join('/').includes('标尺与网格') && sec.heads.join('/').includes('参考线') && sec.heads.join('/').includes('吸附选项') && sec.heads.join('/').includes('首选项'), `文档区分组 ${sec.heads.join(' / ')}`);
  // 上次运行会留下单位/锁定态：先归一化
  if (sec.unit !== 'px') {
    await evaluate(`(() => { const s=document.querySelector('.doc-sec .doc-select'); s.value='px'; s.dispatchEvent(new Event('change',{bubbles:true})); return s.value; })()`);
    await sleep(300);
    console.log('NOTE 上次留下单位', sec.unit, '，已切回 px');
  }
  assert((await evaluate(`document.querySelector('.doc-sec .doc-select').value`)) === 'px', '起始单位为 px');

  // 上次运行可能把「锁定参考线」留在开启态：先归一化为未锁定
  const lockedNow = await evaluate(`document.querySelector('.doc-icon[title^="锁定参考线"]').classList.contains('is-on')`);
  if (lockedNow) {
    await clickBtn('锁定参考线');
    console.log('NOTE 上次留下锁定态，已解锁');
  }
  const lockedAfterInit = await evaluate(`document.querySelector('.doc-icon[title^="锁定参考线"]').classList.contains('is-on')`);
  assert(!lockedAfterInit, '起始为未锁定');

  // 打开标尺
  await evaluate(`(() => { const el=[...document.querySelectorAll('.opt-toggle')].find((b)=>b.innerText.includes('标尺')); if(el && !el.classList.contains('is-on')) el.click(); return true; })()`);
  await sleep(300);
  const hasRuler = await evaluate(`!!document.querySelector('.cv-rulers')`);
  assert(hasRuler, '标尺覆盖层已显示');

  // 从顶部标尺拖出水平参考线
  const rulerTop = await evaluate(`(() => { const b=document.querySelector('.cv-ruler-bar.is-top').getBoundingClientRect(); return {x:b.x,y:b.y,w:b.width,h:b.height}; })()`);
  const targetY = geom.y + geom.h * 0.4;
  await drag(rulerTop.x + geom.w * 0.5, rulerTop.y + 8, geom.x + geom.w * 0.5, targetY);
  let g = await guideInfo();
  assert(g.lines.length === 1, `拖出 1 条水平参考线 ${JSON.stringify(g.lines)}`);
  assert(Math.abs(Number(g.lines[0].y1) - (targetY - geom.y)) < 6, `参考线落在松手位置 y=${g.lines[0].y1}`);
  assert(g.clear === true, '清除按钮随参考线出现变为可用');

  // 从左侧标尺拖出垂直参考线
  const rulerLeft = await evaluate(`(() => { const b=document.querySelector('.cv-ruler-bar.is-left').getBoundingClientRect(); return {x:b.x,y:b.y,w:b.width,h:b.height}; })()`);
  const targetX = geom.x + geom.w * 0.62;
  await drag(rulerLeft.x + 8, rulerLeft.y + geom.h * 0.5, targetX, geom.y + geom.h * 0.5);
  g = await guideInfo();
  assert(g.lines.length === 2, `拖出第 2 条（垂直）参考线 ${g.lines.length}`);
  await shot('guides-canvas.png');

  // 拖动已有参考线
  const before = g.lines.map((l) => Number(l.x1 ?? 0) || Number(l.y1 ?? 0));
  await drag(geom.x + geom.w * 0.62, geom.y + geom.h * 0.5, geom.x + geom.w * 0.78, geom.y + geom.h * 0.5);
  g = await guideInfo();
  const after = g.lines.map((l) => Number(l.x1 ?? 0) || Number(l.y1 ?? 0));
  assert(g.lines.length === 2 && after.some((v, i) => Math.abs(v - before[i]) > 20), `参考线被拖动 ${JSON.stringify(before)} → ${JSON.stringify(after)}`);

  // 解锁/锁定：锁定后拖不动
  await clickBtn('锁定参考线');
  const lockOn = await evaluate(`document.querySelector('.doc-icon[title^="锁定参考线"]').classList.contains('is-on')`);
  assert(lockOn, '锁定参考线按钮点亮');
  const lockedBefore = (await guideInfo()).lines;
  await drag(geom.x + geom.w * 0.78, geom.y + geom.h * 0.5, geom.x + geom.w * 0.3, geom.y + geom.h * 0.5);
  const lockedAfter = (await guideInfo()).lines;
  assert(JSON.stringify(lockedBefore) === JSON.stringify(lockedAfter), '锁定后拖动无效');
  await clickBtn('锁定参考线');

  // 隐藏 / 显示参考线
  await clickBtn('显示参考线');
  const hidden = await evaluate(`document.querySelectorAll('.cv-guide').length`);
  assert(hidden === 0, '关闭显示后参考线不画');
  await clickBtn('显示参考线');
  assert((await guideInfo()).lines.length === 2, '重新显示参考线');

  // 透明网格
  const paperColors = () => evaluate(`(() => {
    const cv=document.querySelector('.cv-canvas'); const ctx=cv.getContext('2d');
    const r=cv.getBoundingClientRect(); const dpr=Math.min(3, devicePixelRatio||1);
    const cx=Math.round((r.width*0.5)*dpr), cy=Math.round((r.height*0.45)*dpr);
    const d=ctx.getImageData(cx-10, cy, 20, 1).data; const set=new Set();
    for(let i=0;i<d.length;i+=4) set.add(d[i]+','+d[i+1]+','+d[i+2]);
    return set.size;
  })()`);
  const flatColors = await paperColors();
  await clickBtn('透明网格');
  await sleep(500);
  await shot('guides-grid.png');
  const gridOn = await evaluate(`document.querySelector('.doc-icon[title^="透明网格"]').classList.contains('is-on')`);
  assert(gridOn, '透明网格按钮点亮');
  const gridColors = await paperColors();
  assert(gridColors > flatColors, `画板纸面变成棋盘格（色数 ${flatColors} → ${gridColors}）`);
  await clickBtn('透明网格');

  // 单位切 pt
  await evaluate(`(() => { const s=document.querySelector('.doc-sec .doc-select'); s.value='pt'; s.dispatchEvent(new Event('change',{bubbles:true})); return s.value; })()`);
  await sleep(400);
  const unitNow = await evaluate(`document.querySelector('.doc-sec .doc-select').value`);
  assert(unitNow === 'pt', '单位切到 pt');
  await shot('guides-unit-pt.png');

  // 清除全部
  await clickBtn('清除全部参考线');
  g = await guideInfo();
  assert(g.lines.length === 0 && g.clear === false, '清除全部参考线后画布无参考线、按钮回到禁用');

  // 窄宽检查
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(600);
  const narrow = await evaluate(`(() => {
    const s=document.querySelector('.doc-sec');
    const dock=document.querySelector('.dock-body');
    return { sec: s.scrollWidth - s.clientWidth, dock: dock ? dock.scrollWidth - dock.clientWidth : 0 };
  })()`);
  assert(narrow.sec <= 0 && narrow.dock <= 0, `1200 宽下文档区不横向溢出 ${JSON.stringify(narrow)}`);
  await shot('guides-1200.png');
  await send('Emulation.clearDeviceMetricsOverride');

  await key('Escape', 27, 'Escape');
  assert(errors.length === 0, '无运行时异常');
  clearTimeout(watchdog);
  ws.close();
}

main().catch((err) => { console.error('Error:', err.message); process.exit(1); });
