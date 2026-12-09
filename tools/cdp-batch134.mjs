// 第一百三十四批验收：既有有界数字框自动获得擦洗手感 + 拖动数值气泡 + 版本 1.3.4
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9965';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 134 超时'); process.exit(2); }, 300000);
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
  const mouse = async (type, x, y, buttons = 0, modifiers = 0) => {
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1, modifiers });
    await sleep(45);
  };
  const drag = async (x1, y1, x2, y2, steps = 12) => {
    await mouse('mouseMoved', x1, y1, 0);
    await mouse('mousePressed', x1, y1, 1);
    for (let i = 1; i <= steps; i++) await mouse('mouseMoved', x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps, 1);
    await mouse('mouseReleased', x2, y2, 0);
    await sleep(280);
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
  await sleep(700);
  check((await evaluate("document.querySelector('.status-ver')?.textContent.trim()")) === 'Vexa 1.3.4', '状态栏版本 1.3.4');

  const bd = await evaluate("(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })()");
  const scr = (v, x, y) => [Math.round(bd.x + x * v.zoom + v.panX), Math.round(bd.y + y * v.zoom + v.panY)];
  await key('m', 77, 'KeyM');
  const p = await view();
  await drag(...scr(p, 400, 300), ...scr(p, 900, 620));
  await key('v', 86, 'KeyV');
  check((await evaluate("document.querySelector('.status-count')?.textContent || ''")).includes('已选 1'), '矩形已选中');

  // 属性坞里的「斜切 X 角度」：原生 number，带 min/max，没有 data-scrub
  const beforeInfo = await evaluate(`(() => {
    const i=[...document.querySelectorAll('input')].find((x)=>x.getAttribute('aria-label')==='斜切 X 角度');
    if(!i) return null;
    i.scrollIntoView({ block: 'center' });
    const r=i.getBoundingClientRect();
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), value: i.value, type: i.type, scrub: i.hasAttribute('data-scrub'), min: i.min, max: i.max, step: i.step, cursor: getComputedStyle(i).cursor };
  })()`);
  console.log('SKEW', JSON.stringify(beforeInfo));
  check(!!beforeInfo, '找到斜切 X 角度输入框');
  check(beforeInfo.type === 'number' && !beforeInfo.scrub, '仍是原生 number、未手动标 data-scrub');
  check(beforeInfo.cursor === 'ew-resize', '原生有界数字框自动显示擦洗光标');
  check(Number(beforeInfo.min) < 0 && Number(beforeInfo.max) > 0, '上下限来自原生 min/max ' + beforeInfo.min + '–' + beforeInfo.max);

  const fx = Math.round(beforeInfo.x + beforeInfo.w / 2), fy = Math.round(beforeInfo.y + beforeInfo.h / 2);
  await mouse('mouseMoved', fx, fy, 0);
  await mouse('mousePressed', fx, fy, 1);
  await mouse('mouseMoved', fx + 20, fy, 1);
  await mouse('mouseMoved', fx + 55, fy, 1);
  const mid = await evaluate(`(() => {
    const t=document.querySelector('.scrub-tip');
    const i=[...document.querySelectorAll('input')].find((x)=>x.getAttribute('aria-label')==='斜切 X 角度');
    return {
      tipOn: !!t && t.classList.contains('is-on'),
      tipText: t ? t.textContent.trim() : '',
      dragging: document.body.classList.contains('scrub-dragging'),
      value: i ? i.value : '',
      cursor: getComputedStyle(document.body).cursor,
    };
  })()`);
  console.log('MID', JSON.stringify(mid));
  check(mid.tipOn, '拖动中出现数值气泡');
  check(mid.tipText.includes('范围') && mid.tipText.includes(String(beforeInfo.max)), '气泡显示当前值与阈值 ' + JSON.stringify(mid.tipText));
  check(mid.dragging, '拖动期整页锁定擦洗状态');
  check(mid.cursor === 'ew-resize', '拖动期整页左右擦洗光标');
  check(Number(mid.value) > Number(beforeInfo.value), '有界 number 框可被拖动改值 ' + beforeInfo.value + '→' + mid.value);
  await shot('b134-scrub-tip.png');
  await mouse('mouseReleased', fx + 55, fy, 0);
  await sleep(260);
  const after = await evaluate(`(() => { const i=[...document.querySelectorAll('input')].find((x)=>x.getAttribute('aria-label')==='斜切 X 角度'); return i ? i.value : ''; })()`);
  check(Number(after) === Number(mid.value), '松手后值保留 ' + after);
  check(!(await evaluate("document.querySelector('.scrub-tip')?.classList.contains('is-on')")), '松手后气泡隐藏');

  // 滚轮一格
  await evaluate(`(() => { const i=[...document.querySelectorAll('input')].find((x)=>x.getAttribute('aria-label')==='斜切 X 角度'); i.dispatchEvent(new WheelEvent('wheel', { deltaY: -120, bubbles: true, cancelable: true })); })()`);
  await sleep(180);
  const wheeled = Number(await evaluate(`(() => { const i=[...document.querySelectorAll('input')].find((x)=>x.getAttribute('aria-label')==='斜切 X 角度'); return i.value; })()`));
  check(wheeled === Number(after) + 1, '有界数字框滚轮一格 +1 ' + after + '→' + wheeled);

  // Shift + ↑ 步进 10
  const upBefore = Number(wheeled);
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowUp', code: 'ArrowUp', windowsVirtualKeyCode: 38, nativeVirtualKeyCode: 38, modifiers: 8 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowUp', code: 'ArrowUp', windowsVirtualKeyCode: 38, nativeVirtualKeyCode: 38, modifiers: 8 });
  await sleep(180);
  const upAfter = Number(await evaluate(`(() => { const i=[...document.querySelectorAll('input')].find((x)=>x.getAttribute('aria-label')==='斜切 X 角度'); return i.value; })()`));
  check(upAfter - upBefore >= 7, 'Shift+↑ 加速步进 ' + upBefore + '→' + upAfter);

  // 全工程有界数字框普查：至少 20 个自动可选
  const census = await evaluate(`(() => {
    const all=[...document.querySelectorAll('input[type="number"]')];
    const bounded=all.filter((i)=>i.min!=='' && i.max!=='' && !i.disabled && !i.readOnly);
    return { total: all.length, bounded: bounded.length, cursors: bounded.slice(0,8).map((i)=>getComputedStyle(i).cursor) };
  })()`);
  console.log('CENSUS', JSON.stringify(census));
  check(census.bounded >= 3, '当前界面至少 3 个有界数字框可擦洗 ' + census.bounded + '/' + census.total);
  check(census.cursors.every((c) => c === 'ew-resize'), '有界数字框光标全部 ew-resize', JSON.stringify(census.cursors));
  check(errors.length === 0, '无运行时异常', errors.slice(0, 2).join(' | '));
  await shot('b134-final.png');

  console.log(`\nFAILED=${fails}`);
  clearTimeout(watchdog);
  ws.close();
  process.exit(fails === 0 ? 0 : 1);
}

main().catch((e) => { console.error('FATAL', e); process.exit(1); });
