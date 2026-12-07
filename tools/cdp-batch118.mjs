// 第一百一十八批验收：效果 > 风格化（外发光 / 内发光 参数、像素、菜单「当前：」、撤销）
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9929';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 发光效果验收超时'); process.exit(2); }, 260000);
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
  const itemTexts = () => evaluate(`(() => [...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item .menu-item-label')].map((x)=>x.textContent.trim()))()`);
  const setInput = async (sel, text) => {
    const okSet = await evaluate(`(() => { const el=document.querySelector('${sel}'); if(!el) return false; const desc=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value'); desc.set.call(el, '${text}'); el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); return true; })()`);
    await sleep(220);
    return okSet;
  };
  /** 读画布上某个 CSS 坐标的像素（自动换算 dpr）。 */
  const pixel = (cx, cy) => evaluate(`(() => {
    const cv = document.querySelector('.cv-canvas');
    const r = cv.getBoundingClientRect();
    const k = cv.getContext('2d').getTransform().a || 1;
    const x = Math.round((${cx} - r.x) * k), y = Math.round((${cy} - r.y) * k);
    const d = cv.getContext('2d').getImageData(x, y, 1, 1).data;
    return [d[0], d[1], d[2], d[3]];
  })()`);

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 25000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 25000);
  await sleep(900);

  const bd = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })()`);
  const px = (ux, uy) => [Math.round(bd.x + bd.w * ux), Math.round(bd.y + bd.h * uy)];

  await key('m', 77, 'KeyM');
  await drag(...px(0.3, 0.34), ...px(0.55, 0.6));
  await key('v', 86, 'KeyV');
  await sleep(400);
  /** 全画布统计：红色光晕像素数 + 蓝色填充区的平均亮度（不用屏幕坐标，避开布局换算）。 */
  const stats = () => evaluate(`(() => {
    const cv = document.querySelector('.cv-canvas');
    const c = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    const d = c.getImageData(0, 0, w, h).data;
    let red = 0, bn = 0, br = 0, bg = 0, bb = 0;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      if (r > 200 && r - g > 25 && r - b > 25) red++;
      if (r < 90 && g < 160 && b > 170) { bn++; br += r; bg += g; bb += b; }
    }
    return bn ? { red, bn, avg: [Math.round(br / bn), Math.round(bg / bn), Math.round(bb / bn)] } : { red, bn, avg: [0, 0, 0] };
  })()`);
  const sig = (s) => `${s.avg.join(',')}`;

  const base = await stats();
  check(base.bn > 500, `画布上有蓝色填充（${base.bn} 像素，均色 ${sig(base)}）`);
  check(base.red < 80, `加效果前没有红晕（红像素 ${base.red}）`);

  // 菜单：效果 > 风格化 子菜单
  await openMenu('效果');
  const labels = await itemTexts();
  check(labels.some((t) => t === '风格化'), `效果菜单里有「风格化」（${labels.filter((t) => t.includes('样式') || t.includes('风格')).join('/')}）`);
  check((await clickItem('风格化')) === 'ok', '打开风格化子菜单');
  await sleep(320);
  const sub = await evaluate(`(() => [...document.querySelectorAll('.menu-sub .menu-item .menu-item-label')].map((x)=>x.textContent.trim()))()`);
  check(sub.includes('外发光…') && sub.includes('内发光…'), `子菜单两项（${sub.join('/')}）`);
  check((await clickItem('外发光', '.menu-sub .menu-item')) === 'ok', '点「外发光…」');
  await waitFor(`document.querySelectorAll('.glow-win').length > 0`, 8000);
  await sleep(400);
  check((await evaluate(`document.querySelector('.glow-win .win-title')?.textContent.trim()`)) === '风格化', '弹窗标题「风格化」');
  check((await evaluate(`document.querySelectorAll('.glow-win .glow-tab').length`)) === 2, '两个标签（外发光 / 内发光）');
  check((await evaluate(`document.querySelector('.glow-win .glow-tab.is-on')?.textContent.trim()`)) === '外发光', '默认停在外发光');
  check((await evaluate(`document.querySelector('#gl-blur-num')?.value`)) === '10', '模糊默认 10');
  check((await evaluate(`document.querySelector('#gl-hex')?.value`)) === '#ffd400', '颜色默认 #ffd400');
  check((await evaluate(`document.querySelector('#gl-opacity-num')?.value`)) === '75', '不透明度默认 75');
  check((await evaluate(`!!document.querySelector('#gl-preview .glow-preview-box')`)), '有预览方块');
  check((await evaluate(`document.querySelectorAll('.modal-mask').length`)) === 0, '没有灰罩');

  await setInput('#gl-hex', '#ff2d2d');
  check((await evaluate(`document.querySelector('#gl-color')?.value`)) === '#ff2d2d', '十六进制同步到取色器');
  await setInput('#gl-blur-num', '26');
  check((await evaluate(`document.querySelector('#gl-blur')?.value`)) === '26', '模糊数值同步到滑块');
  await setInput('#gl-opacity-num', '100');
  const foot = await evaluate(`document.querySelector('.glow-win .glow-foot-note')?.textContent.trim()`);
  check(foot === '外发光 26px · #FF2D2D · 100%', `页脚实时预览（${foot}）`);

  await shot('b118-glow-dialog.png');

  await evaluate(`document.querySelector('.glow-win .btn-primary').click()`);
  await sleep(900);
  const toast = await evaluate(`document.querySelector('.toast')?.textContent || ''`);
  check(toast.includes('外发光') && toast.includes('1 个对象'), `应用提示（${toast}）`);
  check((await evaluate(`document.querySelectorAll('.glow-win').length`)) === 0, '确定后关窗');

  const afterOuter = await stats();
  check(afterOuter.red > base.red + 200, `轮廓外出现红晕（红像素 ${base.red} → ${afterOuter.red}）`);
  check(Math.abs(afterOuter.avg[2] - base.avg[2]) < 8, `外发光不吃填充内部（蓝 ${base.avg[2]} → ${afterOuter.avg[2]}）`);

  // 菜单里出现「当前：」回显
  await openMenu('效果');
  await clickItem('风格化');
  await sleep(320);
  const nowLine = await evaluate(`(() => [...document.querySelectorAll('.menu-sub .menu-item .menu-item-label')].map((x)=>x.textContent.trim()).find((t)=>t.startsWith('当前：')) || '')()`);
  check(nowLine.includes('外发光') && nowLine.includes('#FF2D2D'), `菜单回显当前效果（${nowLine}）`);
  await evaluate(`document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
  await sleep(220);
  await shot('b118-glow-outer.png');

  // 内发光：白色贴在轮廓里侧
  await openMenu('效果');
  await clickItem('风格化');
  await sleep(300);
  check((await clickItem('内发光', '.menu-sub .menu-item')) === 'ok', '点「内发光…」');
  await waitFor(`document.querySelectorAll('.glow-win').length > 0`, 8000);
  await sleep(300);
  check((await evaluate(`document.querySelector('.glow-win .glow-tab.is-on')?.textContent.trim()`)) === '内发光', '直接停在「内发光」标签');
  check((await evaluate(`document.querySelector('#gl-hex')?.value`)) === '#ffffff', '内发光默认白色');
  await setInput('#gl-blur-num', '18');
  await evaluate(`document.querySelector('.glow-win .btn-primary').click()`);
  await sleep(900);
  const toast2 = await evaluate(`document.querySelector('.toast')?.textContent || ''`);
  check(toast2.includes('内发光'), `内发光提示（${toast2}）`);

  const afterInner = await stats();
  check(afterInner.avg[0] > afterOuter.avg[0] + 1, `内发光让填充变亮（R ${afterOuter.avg[0]} → ${afterInner.avg[0]}）`);
  check(afterInner.red > base.red + 200, `外发光仍在（红像素 ${afterInner.red}）`);

  // 清空效果后回到初始
  await openMenu('效果');
  check((await clickItem('清除效果')) === 'ok', '点「清除效果」');
  await sleep(800);
  const cleared = await stats();
  check(cleared.red < base.red + 80, `清除后红晕消失（红像素 ${cleared.red}）`);
  check(Math.abs(cleared.avg[0] - base.avg[0]) < 5 && Math.abs(cleared.avg[2] - base.avg[2]) < 6, `清除后填充复原（${sig(cleared)}）`);

  // 撤销回到效果状态
  await key('z', 90, 'KeyZ', 2);
  await sleep(800);
  const back = await stats();
  check(back.red > base.red + 200, `撤销后外发光回来（红像素 ${back.red}）`);
  await shot('b118-glow-inner.png');

  check((await evaluate(`document.querySelectorAll('.win').length`)) === 0, '收尾 0 浮窗');
  check(errors.length === 0, `无运行时异常（${errors.length}）`);

  console.log(fails === 0 ? 'ALL PASS' : `FAILED ${fails}`);
  ws.close();
  clearTimeout(watchdog);
  process.exit(fails === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
