// 第一百一十九批验收：效果 > 风格化 > 羽化（弹窗参数、软边像素、菜单回显、清除/撤销）
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9930';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 羽化验收超时'); process.exit(2); }, 260000);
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
    while (Date.now() < end) { if (await evaluate(expression)) return true; await sleep(250); }
    throw new Error(`等待超时：${expression}`);
  };
  const shot = async (name) => {
    const res = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    fs.mkdirSync(outDir, { recursive: true });
    const path = `${outDir}\\${name}`; fs.writeFileSync(path, Buffer.from(res.data, 'base64'));
    console.log('screenshot', path, fs.statSync(path).size);
  };
  let fails = 0;
  const check = (cond, msg) => { if (cond) console.log('PASS', msg); else { fails++; console.log('FAIL', msg); } };
  const mouse = async (type, x, y, buttons = 0, modifiers = 0) => {
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1, modifiers });
    await sleep(45);
  };
  const drag = async (x1, y1, x2, y2, steps = 12) => {
    await mouse('mouseMoved', x1, y1, 0);
    await mouse('mousePressed', x1, y1, 1);
    for (let i = 1; i <= steps; i++) await mouse('mouseMoved', x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps, 1);
    await mouse('mouseReleased', x2, y2, 0);
    await sleep(320);
  };
  const key = async (keyName, vk, code, modifiers = 0) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await sleep(160);
  };
  const openMenu = async (label) => {
    await evaluate(`document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
    await sleep(160);
    const hit = await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find((x)=>x.textContent.trim()==='${label}'); if(!b) return false; b.click(); return true; })()`);
    await sleep(280);
    return hit && (await evaluate(`document.querySelectorAll('.menu-pop').length > 0`));
  };
  const clickItem = async (prefix, scope = '.menu-pop:not(.menu-sub) .menu-item') => {
    const hit = await evaluate(`(() => { const it=[...document.querySelectorAll('${scope}')].find((x)=>(x.querySelector('.menu-item-label')?.textContent||'').trim().startsWith('${prefix}')); if(!it) return 'none'; const dis=!!it.disabled; it.click(); return dis?'disabled':'ok'; })()`);
    await sleep(420);
    return hit;
  };
  const setInput = async (sel, text) => {
    const okSet = await evaluate(`(() => { const el=document.querySelector('${sel}'); if(!el) return false; const desc=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value'); desc.set.call(el, '${text}'); el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); return true; })()`);
    await sleep(220);
    return okSet;
  };

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 25000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 25000);
  await sleep(900);

  const bd = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })()`);
  const px = (ux, uy) => [Math.round(bd.x + bd.w * ux), Math.round(bd.y + bd.h * uy)];

  await key('m', 77, 'KeyM');
  await drag(...px(0.3, 0.34), ...px(0.58, 0.62));
  await key('v', 86, 'KeyV');
  await sleep(400);

  /** 全画布统计：实心蓝、浅蓝软边（羽化后边缘被画板白底稀释）、混合像素总数。 */
  const stats = () => evaluate(`(() => {
    const cv = document.querySelector('.cv-canvas');
    const c = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    // 只扫画布中间 80%，避开画板边框与网格的蓝色，别把装饰算成软边
    const x0 = Math.round(w * 0.1), x1 = Math.round(w * 0.9), y0 = Math.round(h * 0.1), y1 = Math.round(h * 0.9);
    const d = c.getImageData(x0, y0, x1 - x0, y1 - y0).data;
    let solid = 0, soft = 0, mixed = 0, br = 0, bg = 0, bb = 0;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      if (r < 90 && g < 160 && b > 170) { solid++; br += r; bg += g; bb += b; }
      else if (b > 190 && b - r > 30 && r > 95) { soft++; mixed++; }
    }
    return { solid, soft, mixed, avg: solid ? [Math.round(br / solid), Math.round(bg / solid), Math.round(bb / solid)] : [0, 0, 0] };
  })()`);
  const sig = (s) => `${s.avg.join(',')}`;

  const base = await stats();
  check(base.solid > 500, `画布上有实心蓝矩形（${base.solid} px，均色 ${sig(base)}）`);
  check(base.soft < 4200, `羽化前只有抗锯齿边，没有软边过渡（${base.soft}）`);

  await openMenu('效果');
  check((await clickItem('风格化')) === 'ok', '打开「风格化」子菜单');
  await sleep(320);
  const sub = await evaluate(`(() => [...document.querySelectorAll('.menu-sub .menu-item .menu-item-label')].map((x)=>x.textContent.trim()))()`);
  check(sub.includes('羽化…'), `子菜单有「羽化…」（${sub.join('/')}）`);
  check(sub.indexOf('羽化…') > sub.indexOf('内发光…'), '羽化排在内发光之后');
  check((await clickItem('羽化', '.menu-sub .menu-item')) === 'ok', '点「羽化…」');
  await waitFor(`document.querySelectorAll('.feather-win').length > 0`, 8000);
  await sleep(400);

  check((await evaluate(`document.querySelector('.feather-win .win-title')?.textContent.trim()`)) === '羽化', '弹窗标题「羽化」');
  check((await evaluate(`document.querySelector('.feather-win .win-sub')?.textContent.trim()`)) === '应用到 1 个对象', '副标题写对象数');
  check((await evaluate(`document.querySelector('#ft-radius-num')?.value`)) === '6', '半径默认 6');
  check((await evaluate(`document.querySelectorAll('.feather-win input[type=range]').length`)) === 1, '只有一个半径滑块（无多余控件）');
  check((await evaluate(`!!document.querySelector('#ft-preview .feather-preview-box')`)), '有预览方块');
  check((await evaluate(`document.querySelectorAll('.modal-mask').length`)) === 0, '没有灰罩');
  const overflow = await evaluate(`(() => { const b=document.querySelector('.feather-win .win-body') || document.querySelector('.feather-win'); return b ? b.scrollWidth - b.clientWidth : -1; })()`);
  check(overflow === 0, `弹窗内容无横向溢出（${overflow}）`);

  await setInput('#ft-radius-num', '60');
  check((await evaluate(`document.querySelector('#ft-radius')?.value`)) === '60', '数值同步到滑块');
  const foot = await evaluate(`document.querySelector('.feather-win .feather-foot-note')?.textContent.trim()`);
  check(foot === '羽化 60px', `页脚实时预览（${foot}）`);
  const filt = await evaluate(`document.querySelector('#ft-preview .feather-preview-box')?.style.filter || ''`);
  check(filt.includes('blur(14px)'), `预览按半径柔化（封顶 14px，${filt}）`);
  await shot('b119-feather-dialog.png');

  await evaluate(`document.querySelector('.feather-win .btn-primary').click()`);
  await sleep(1000);
  const toast = await evaluate(`document.querySelector('.toast')?.textContent || ''`);
  check(toast.includes('羽化') && toast.includes('60') && toast.includes('1 个对象'), `应用提示（${toast}）`);
  check((await evaluate(`document.querySelectorAll('.feather-win').length`)) === 0, '确定后关窗');

  const after = await stats();
  check(after.soft > base.soft * 3 && after.soft > base.soft + 400, `轮廓外出现软边过渡（浅蓝 ${base.soft} → ${after.soft}）`);
  check(after.solid < base.solid, `实心区被羽化收窄（${base.solid} → ${after.solid}）`);
  check(Math.abs(after.avg[2] - base.avg[2]) < 8, `内部填充颜色不变（蓝 ${base.avg[2]} → ${after.avg[2]}）`);

  await openMenu('效果');
  await clickItem('风格化');
  await sleep(320);
  const nowLine = await evaluate(`(() => [...document.querySelectorAll('.menu-sub .menu-item .menu-item-label')].map((x)=>x.textContent.trim()).find((t)=>t.startsWith('羽化：')) || '')()`);
  check(nowLine === '羽化：羽化 半径 60', `菜单回显当前羽化（${nowLine}）`);
  await evaluate(`document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
  await sleep(240);
  await shot('b119-feather-canvas.png');

  // 再开弹窗应回填 60
  await openMenu('效果');
  await clickItem('风格化');
  await sleep(300);
  await clickItem('羽化', '.menu-sub .menu-item');
  await waitFor(`document.querySelectorAll('.feather-win').length > 0`, 8000);
  await sleep(300);
  check((await evaluate(`document.querySelector('#ft-radius-num')?.value`)) === '60', '重开回填 60');

  await setInput('#ft-radius-num', '120');
  await evaluate(`document.querySelector('.feather-win .btn-primary').click()`);
  await sleep(1000);
  const bigger = await stats();
  check(bigger.soft > after.soft + 200, `半径加大软边更宽（${after.soft} → ${bigger.soft}）`);

  // 取消 / Esc 不写回
  await openMenu('效果');
  await clickItem('风格化');
  await sleep(300);
  await clickItem('羽化', '.menu-sub .menu-item');
  await waitFor(`document.querySelectorAll('.feather-win').length > 0`, 8000);
  await setInput('#ft-radius-num', '5');
  await evaluate(`document.querySelector('.feather-win .btn-ghost').click()`);
  await sleep(500);
  check((await evaluate(`document.querySelectorAll('.feather-win').length`)) === 0, '取消关窗');
  const afterCancel = await stats();
  check(Math.abs(afterCancel.soft - bigger.soft) < 200, `取消不改变画布（${afterCancel.soft} vs ${bigger.soft}）`);

  // 清除效果
  await openMenu('效果');
  check((await clickItem('清除效果')) === 'ok', '点「清除效果」');
  await sleep(900);
  const cleared = await stats();
  check(cleared.soft < base.soft + 200, `清除后软边消失（${cleared.soft}）`);
  check(cleared.solid > base.solid - 100, `清除后实心恢复（${cleared.solid}）`);

  await key('z', 90, 'KeyZ', 2);
  await sleep(900);
  const back = await stats();
  check(back.soft > base.soft + 300, `撤销后羽化回来（${back.soft}）`);

  check((await evaluate(`document.querySelectorAll('.win').length`)) === 0, '收尾 0 浮窗');
  check(errors.length === 0, `无运行时异常（${errors.length}）`);

  console.log(fails === 0 ? 'ALL PASS' : `FAILED ${fails}`);
  ws.close();
  clearTimeout(watchdog);
  process.exit(fails === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
