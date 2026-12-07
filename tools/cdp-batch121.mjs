// 第一百二十一批验收：效果 > 像素化 > 马赛克（弹窗、像素块、边缘量化、菜单回显、撤销）
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9945';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 马赛克验收超时'); process.exit(2); }, 260000);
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
  const drag = async (x1, y1, x2, y2, steps = 14) => {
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
    await sleep(240);
    return okSet;
  };

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 25000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 25000);
  await sleep(900);

  const bd = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })()`);
  const px = (ux, uy) => [Math.round(bd.x + bd.w * ux), Math.round(bd.y + bd.h * uy)];

  await key('l', 76, 'KeyL');
  await drag(...px(0.28, 0.28), ...px(0.62, 0.64));
  await key('v', 86, 'KeyV');
  await sleep(300);
  // 先取消选中，避免蓝色选框混进像素统计
  await key('Escape', 27, 'Escape');
  await sleep(400);

  /** 只扫中间 80%：抗锯齿像素、抽样颜色数、上边缘 y 值种数（马赛克会把曲线量化成阶梯）。 */
  const stats = () => evaluate(`(() => {
    const cv = document.querySelector('.cv-canvas');
    const c = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    // 只扫椭圆所在区域，避开画板蓝边与选框
    const x0 = Math.round(w * 0.24), x1 = Math.round(w * 0.66), y0 = Math.round(h * 0.26), y1 = Math.round(h * 0.68);
    const d = c.getImageData(x0, y0, x1 - x0, y1 - y0).data;
    const W = x1 - x0, H = y1 - y0;
    let solid = 0, aa = 0; const colors = new Set();
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      if (r < 90 && g < 160 && b > 170) solid++;
      else if (b > 150 && b - r > 18) aa++;
      if ((i / 4) % 11 === 0) colors.add(r + ',' + g + ',' + b);
    }
    const tops = []; let minX = 1e9, maxX = -1, minY = 1e9, maxY = -1;
    for (let x = 4; x < W - 4; x += 2) {
      for (let y = 0; y < H; y++) {
        const i = (y * W + x) * 4;
        const r = d[i], g = d[i + 1], b = d[i + 2];
        if (r < 90 && g < 160 && b > 170) {
          tops.push(y);
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
          break;
        }
      }
    }
    const uniqTops = [...new Set(tops)].sort((a, b) => a - b);
    return { solid, aa, colors: colors.size, tops: tops.length, edgeSteps: uniqTops.length, uniqTops, box: [maxX - minX, maxY - minY] };
  })()`);

  const base = await stats();
  check(base.solid > 20000, `椭圆已画出（实心蓝 ${base.solid} px）`);
  check(base.aa > 300, `边缘有抗锯齿（${base.aa} px）`);
  check(base.colors >= 3, `抽样颜色数 ${base.colors}`);
  check(base.edgeSteps > 30, `曲线边缘 y 值很碎（${base.edgeSteps} 种）`);
  const medianGap = (arr) => {
    const gaps = arr.slice(1).map((v, i) => v - arr[i]).filter((g) => g > 0);
    const sorted = gaps.slice().sort((a, b) => a - b);
    return sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
  };
  const gapStable = (arr) => {
    const gaps = arr.slice(1).map((v, i) => v - arr[i]).filter((g) => g > 0);
    const med = medianGap(arr);
    return gaps.length > 2 && gaps.filter((g) => Math.abs(g - med) <= 1).length >= gaps.length * 0.6;
  };

  await key('a', 65, 'KeyA', 2);
  await sleep(350);
  await openMenu('效果');
  check((await clickItem('像素化')) === 'ok', '打开「像素化」子菜单');
  await sleep(320);
  const sub = await evaluate(`(() => [...document.querySelectorAll('.menu-sub .menu-item .menu-item-label')].map((x)=>x.textContent.trim()))()`);
  check(sub.includes('马赛克…'), `子菜单有「马赛克…」（${sub.join('/')}）`);
  check((await clickItem('马赛克', '.menu-sub .menu-item')) === 'ok', '点「马赛克…」');
  await waitFor(`document.querySelectorAll('.mosaic-win').length > 0`, 8000);
  await sleep(400);

  check((await evaluate(`document.querySelector('.mosaic-win .win-title')?.textContent.trim()`)) === '马赛克', '弹窗标题「马赛克」');
  check((await evaluate(`document.querySelector('.mosaic-win .win-sub')?.textContent.trim()`)) === '应用到 1 个对象', '副标题写对象数');
  check((await evaluate(`document.querySelector('#ms-cell-num')?.value`)) === '8', '单元格默认 8');
  check((await evaluate(`document.querySelectorAll('.mosaic-win input[type=range]').length`)) === 1, '只有一个单元格滑块');
  check((await evaluate(`document.querySelectorAll('#ms-preview .mosaic-grid > i').length > 0`)), '预览是格子拼的');
  check((await evaluate(`document.querySelectorAll('.modal-mask').length`)) === 0, '没有灰罩');
  const ov = await evaluate(`(() => { const b=document.querySelector('.mosaic-win .win-body'); return b ? b.scrollWidth - b.clientWidth : -1; })()`);
  check(ov === 0, `弹窗无横向溢出（${ov}）`);

  await setInput('#ms-cell-num', '24');
  check((await evaluate(`document.querySelector('#ms-cell')?.value`)) === '24', '数值同步到滑块');
  check((await evaluate(`document.querySelector('.mosaic-win .mosaic-foot-note')?.textContent.trim()`)) === '马赛克 24px', '页脚实时预览「马赛克 24px」');
  const cells24 = await evaluate(`document.querySelectorAll('#ms-preview .mosaic-grid > i').length`);
  await setInput('#ms-cell-num', '4');
  const cells4 = await evaluate(`document.querySelectorAll('#ms-preview .mosaic-grid > i').length`);
  check(cells4 > cells24, `单元格越小预览格子越多（24px→${cells24} 格，4px→${cells4} 格）`);
  await setInput('#ms-cell-num', '24');
  await shot('b121-mosaic-dialog.png');

  await evaluate(`document.querySelector('.mosaic-win .btn-primary').click()`);
  await sleep(1100);
  const toast = await evaluate(`document.querySelector('.toast')?.textContent || ''`);
  check(toast.includes('马赛克') && toast.includes('24') && toast.includes('1 个对象'), `应用提示（${toast}）`);
  check((await evaluate(`document.querySelectorAll('.mosaic-win').length`)) === 0, '确定后关窗');
  await key('Escape', 27, 'Escape');
  await sleep(400);

  const after = await stats();
  check(after.edgeSteps < base.edgeSteps * 0.35, `曲线边缘被量化成阶梯（${base.edgeSteps} → ${after.edgeSteps} 种 y 值）`);
  check(gapStable(after.uniqTops), `阶梯步距一致（中位 ${medianGap(after.uniqTops)}px）`);
  check(after.solid !== base.solid, `实心面积随网格吸附变化（${base.solid} → ${after.solid}）`);

  await key('a', 65, 'KeyA', 2);
  await sleep(300);
  await openMenu('效果');
  await clickItem('像素化');
  await sleep(320);
  const nowLine = await evaluate(`(() => [...document.querySelectorAll('.menu-sub .menu-item .menu-item-label')].map((x)=>x.textContent.trim()).find((t)=>t.startsWith('当前：')) || '')()`);
  check(nowLine === '当前：马赛克 单元格 24', `菜单回显当前马赛克（${nowLine}）`);
  await evaluate(`document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
  await sleep(240);
  await shot('b121-mosaic-canvas.png');

  // 改大单元格再对比
  await key('a', 65, 'KeyA', 2);
  await sleep(300);
  await openMenu('效果');
  await clickItem('像素化');
  await sleep(300);
  await clickItem('马赛克', '.menu-sub .menu-item');
  await waitFor(`document.querySelectorAll('.mosaic-win').length > 0`, 8000);
  check((await evaluate(`document.querySelector('#ms-cell-num')?.value`)) === '24', '重开回填 24');
  await setInput('#ms-cell-num', '56');
  await evaluate(`document.querySelector('.mosaic-win .btn-primary').click()`);
  await sleep(1100);
  const coarser = await stats();
  check(coarser.edgeSteps <= after.edgeSteps, `单元格更大阶梯更粗（${after.edgeSteps} → ${coarser.edgeSteps} 种 y 值）`);
  check(medianGap(coarser.uniqTops) > medianGap(after.uniqTops) * 1.5, `步距随单元格变大（${medianGap(after.uniqTops)}px → ${medianGap(coarser.uniqTops)}px）`);

  // 清除与撤销
  await key('a', 65, 'KeyA', 2);
  await sleep(300);
  await openMenu('效果');
  check((await clickItem('清除效果')) === 'ok', '点「清除效果」');
  await sleep(900);
  await key('Escape', 27, 'Escape');
  await sleep(400);
  const cleared = await stats();
  check(cleared.edgeSteps > base.edgeSteps * 0.6, `清除后曲线边缘回来（${cleared.edgeSteps} vs ${base.edgeSteps} 种 y 值）`);
  await key('z', 90, 'KeyZ', 2);
  await sleep(900);
  const back = await stats();
  check(back.edgeSteps < base.edgeSteps * 0.35, `撤销后马赛克回来（${back.edgeSteps} 种 y 值）`);

  check((await evaluate(`document.querySelectorAll('.win').length`)) === 0, '收尾 0 浮窗');
  check(errors.length === 0, `无运行时异常（${errors.length}）`);

  console.log(fails === 0 ? 'ALL PASS' : `FAILED ${fails}`);
  ws.close();
  clearTimeout(watchdog);
  process.exit(fails === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
