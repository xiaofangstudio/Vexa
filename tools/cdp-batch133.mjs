// 第一百三十三批验收：全局滑块清除、数值擦洗（单击输入 / 按住拖动 / Shift 加速 / 滚轮 / 鼠标擦洗光标）、版本 1.3.3
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9964';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 133 超时'); process.exit(2); }, 300000);
  const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const page = targets.find((t) => t.type === 'page');
  if (!page) throw new Error('没有找到 Vexa 页面');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let seq = 0; const pending = new Map(); const errors = [];
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params?.exceptionDetails?.exception?.description ?? 'exception');
    if (!msg.id) return;
    const slot = pending.get(msg.id); if (!slot) return;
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
  const waitFor = async (expression, timeout = 20000) => {
    const end = Date.now() + timeout;
    while (Date.now() < end) { if (await evaluate(expression)) return true; await sleep(220); }
    throw new Error('等待超时: ' + expression);
  };
  const shot = async (name) => {
    const res = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    fs.mkdirSync(outDir, { recursive: true });
    const path = outDir + '\\' + name; fs.writeFileSync(path, Buffer.from(res.data, 'base64'));
    console.log('screenshot', path, fs.statSync(path).size);
  };
  let fails = 0;
  const check = (cond, msg, extra = '') => { if (cond) console.log('PASS', msg); else { fails++; console.log('FAIL', msg, extra); } };
  const mouse = async (type, x, y, buttons = 0, modifiers = 0, clickCount = 1) => {
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount, modifiers });
    await sleep(45);
  };
  const click = async (x, y) => {
    await mouse('mouseMoved', x, y, 0);
    await mouse('mousePressed', x, y, 1);
    await mouse('mouseReleased', x, y, 0);
    await sleep(220);
  };
  const drag = async (x1, y1, x2, y2, steps = 12) => {
    await mouse('mouseMoved', x1, y1, 0);
    await mouse('mousePressed', x1, y1, 1);
    for (let i = 1; i <= steps; i++) await mouse('mouseMoved', x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps, 1);
    await mouse('mouseReleased', x2, y2, 0);
    await sleep(300);
  };
  const key = async (keyName, vk, code) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    await sleep(150);
  };
  const view = () => evaluate("JSON.parse(document.querySelector('.cv-wrap').dataset.view || '{\"zoom\":1,\"panX\":0,\"panY\":0}')");

  await send('Runtime.enable');
  await waitFor("document.querySelectorAll('.create-actions .btn-primary').length > 0", 25000);
  await evaluate("document.querySelector('.create-actions .btn-primary').click()");
  await waitFor("document.querySelectorAll('.editor .cv-canvas').length > 0", 25000);
  await sleep(800);

  check((await evaluate("document.querySelector('.status-ver')?.textContent.trim()")) === 'Vexa 1.3.3', '状态栏版本 1.3.3');

  const bd = await evaluate("(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })()");
  const scr = (v, x, y) => [Math.round(bd.x + x * v.zoom + v.panX), Math.round(bd.y + y * v.zoom + v.panY)];

  // 建一个矩形并选中
  await key('m', 77, 'KeyM');
  const p = await view();
  await drag(...scr(p, 520, 420), ...scr(p, 980, 760));
  await key('v', 86, 'KeyV');
  check((await evaluate("document.querySelector('.status-count')?.textContent || ''")).includes('已选 1'), '矩形已选中');

  // 打开 效果 > 风格化 > 涂抹
  const menuBtn = async (label) => {
    const hit = await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find(x=>x.textContent.trim()===${JSON.stringify(label)}); if(!b) return false; b.click(); return true; })()`);
    if (!hit) throw new Error('菜单按钮缺失 ' + label);
    await waitFor("document.querySelectorAll('.menu-pop').length > 0", 8000);
    await sleep(260);
  };
  await menuBtn('效果');
  let subOpen = false;
  for (let i = 0; i < 3 && !subOpen; i++) {
    await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item')].find(x=>x.querySelector('.menu-item-label')?.textContent.trim()==='风格化'); if(!it) return false; it.click(); return true; })()`);
    await sleep(320);
    subOpen = (await evaluate("document.querySelectorAll('.menu-sub .menu-item').length")) > 0;
  }
  check(subOpen, '展开「风格化」子菜单');
  const opened = await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-sub .menu-item')].find(x=>x.querySelector('.menu-item-label')?.textContent.trim().startsWith('涂抹')); if(!it) return false; it.click(); return true; })()`);
  check(opened === true, '点开「涂抹…」弹窗');
  await waitFor("document.querySelector('.win.scr-dialog, .win') && document.querySelectorAll('input[data-scrub]').length >= 4", 12000);
  await sleep(500);

  // 滑块清零 + 擦洗框普查
  const stats = await evaluate(`(() => {
    const all = [...document.querySelectorAll('input')];
    const scrubs = all.filter((i) => i.hasAttribute('data-scrub'));
    const ranges = all.filter((i) => i.type === 'range');
    return {
      ranges: ranges.length,
      scrubs: scrubs.length,
      noThreshold: scrubs.filter((i) => !i.getAttribute('min') || !i.getAttribute('max')).map((i) => i.id || '(no id)'),
      cursors: scrubs.map((i) => getComputedStyle(i).cursor),
      widths: scrubs.map((i) => Math.round(i.getBoundingClientRect().width)),
      heights: scrubs.map((i) => Math.round(i.getBoundingClientRect().height)),
      ids: scrubs.map((i) => i.id || '(no id)'),
      win: (() => { const w=document.querySelector('.win'); return w ? { cw: w.clientWidth, sw: w.scrollWidth } : null; })(),
    };
  })()`);
  console.log('SCRUB', JSON.stringify(stats));
  check(stats.ranges === 0, '弹窗内 0 个 range 滑块');
  check(stats.scrubs >= 4, '涂抹弹窗有 ' + stats.scrubs + ' 个擦洗框');
  check(stats.noThreshold.length === 0, '每个擦洗框都带上下限阈值', stats.noThreshold.join(','));
  check(stats.cursors.every((c) => c === 'ew-resize'), '全部擦洗框显示左右擦洗光标', JSON.stringify(stats.cursors));
  check(stats.widths.every((w) => w >= 80), '擦洗框宽度吃掉原滑条空间 ' + JSON.stringify(stats.widths));
  check(stats.win && stats.win.sw <= stats.win.cw, '弹窗无横向溢出', JSON.stringify(stats.win));

  // 拖动 sc-angle-num：80px 应改变数值，并处于 min/max 内
  const field = await evaluate(`(() => { const i=document.getElementById('sc-angle-num'); if(!i) return null; const r=i.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), min: i.min, max: i.max, step: i.step, value: i.value }; })()`);
  check(!!field, '找到角度擦洗框');
  const before = Number(field.value);
  const fx = Math.round(field.x + field.w / 2), fy = Math.round(field.y + field.h / 2);
  await mouse('mouseMoved', fx, fy, 0);
  await mouse('mousePressed', fx, fy, 1);
  await mouse('mouseMoved', fx + 30, fy, 1);
  await mouse('mouseMoved', fx + 80, fy, 1);
  const draggingClass = await evaluate("document.body.classList.contains('scrub-dragging') && document.getElementById('sc-angle-num').classList.contains('is-scrubbing')");
  check(draggingClass === true, '拖动期进入 scrub-dragging / is-scrubbing 状态');
  await mouse('mouseReleased', fx + 80, fy, 0);
  await sleep(250);
  const after = Number(await evaluate("document.getElementById('sc-angle-num').value"));
  check(after > before, '右拖 80px 数值增大 ' + before + '→' + after);
  check(after <= Number(field.max) && after >= Number(field.min), '拖动值夹在阈值内 ' + after);
  await shot('b133-scrub-dialog.png');

  // 单击未聚焦的框：进入输入并全选
  await evaluate("document.getElementById('sc-angle-num').blur(); document.getElementById('sc-variation-num').focus();");
  const target = await evaluate(`(() => { const i=document.getElementById('sc-angle-num'); const r=i.getBoundingClientRect(); return { x: Math.round(r.x + r.width/2), y: Math.round(r.y + r.height/2) }; })()`);
  await click(target.x, target.y);
  await sleep(120);
  const focusState = await evaluate(`(() => { const i=document.getElementById('sc-angle-num'); return { active: document.activeElement === i, start: i.selectionStart, end: i.selectionEnd, len: i.value.length }; })()`);
  check(focusState.active, '单击进入输入状态');
  check(focusState.start === 0 && focusState.end === focusState.len, '单击后文本全选 ' + JSON.stringify(focusState));

  // 打字直接改值
  await send('Input.insertText', { text: '135' });
  await sleep(200);
  check(Number(await evaluate("document.getElementById('sc-angle-num').value")) === 135, '键入 135 生效');

  // 滚轮微调 +1
  await evaluate("document.getElementById('sc-angle-num').blur()");
  await evaluate("(() => { const i=document.getElementById('sc-angle-num'); i.dispatchEvent(new WheelEvent('wheel', { deltaY: -120, bubbles: true, cancelable: true })); })()");
  await sleep(200);
  check(Number(await evaluate("document.getElementById('sc-angle-num').value")) === 136, '滚轮一格 +1');

  // Shift 拖动加速：同样 20px 位移应走 10 倍
  const beforeShift = Number(await evaluate("document.getElementById('sc-angle-num').value"));
  const pt = await evaluate(`(() => { const i=document.getElementById('sc-angle-num'); const r=i.getBoundingClientRect(); return { x: Math.round(r.x + r.width/2), y: Math.round(r.y + r.height/2) }; })()`);
  await mouse('mouseMoved', pt.x, pt.y, 0, 0);
  await mouse('mousePressed', pt.x, pt.y, 1, 0);
  await mouse('mouseMoved', pt.x + 20, pt.y, 1, 8);
  await mouse('mouseReleased', pt.x + 20, pt.y, 0, 8);
  await sleep(220);
  const afterShift = Number(await evaluate("document.getElementById('sc-angle-num').value"));
  check(afterShift - beforeShift >= 6, 'Shift 加速位移 ' + beforeShift + '→' + afterShift);

  // 关掉弹窗，回到主界面
  await evaluate("document.querySelector('.win-close')?.click()");
  await waitFor("document.querySelectorAll('.win').length === 0", 8000);
  await sleep(400);
  check(true, '弹窗可关闭');
  check((await evaluate("document.querySelector('.modal-mask')?.style.display || 'none'")) !== 'block', '无灰罩残留');
  check(errors.length === 0, '无运行时异常', errors.slice(0, 2).join(' | '));
  await shot('b133-final.png');

  console.log(`\nFAILED=${fails}`);
  clearTimeout(watchdog);
  ws.close();
  process.exit(fails === 0 ? 0 : 1);
}

main().catch((e) => { console.error('FATAL', e); process.exit(1); });
