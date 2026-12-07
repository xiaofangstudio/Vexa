// 第一百二十二批验收：效果 > 像素化 > 晶格化 / 点状化（弹窗、晶面、圆点、菜单回显、清除与撤销）
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9951';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 像素化验验收超时'); process.exit(2); }, 280000);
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
    await sleep(260);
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
  await key('Escape', 27, 'Escape');
  await sleep(400);

  /** 只扫椭圆区域：左边缘 x 种数（曲线是否被切成阶梯）、中线横向连续段数（是否撒成了点）、墨色面积与颜色数。 */
  const stats = () => evaluate(`(() => {
    const cv = document.querySelector('.cv-canvas');
    const c = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    const x0 = Math.round(w * 0.24), x1 = Math.round(w * 0.66), y0 = Math.round(h * 0.26), y1 = Math.round(h * 0.68);
    const d = c.getImageData(x0, y0, x1 - x0, y1 - y0).data;
    const W = x1 - x0, H = y1 - y0;
    const ink = (i) => { const r = d[i], g = d[i + 1], b = d[i + 2]; return r < 130 && g < 210 && b > 150 && b - r > 30; };
    let count = 0; const colors = new Set(); const lefts = [];
    let midRuns = 0; let rowRuns = 0;
    const midY = Math.floor(H / 2);
    for (let y = 0; y < H; y++) {
      let left = -1; let runs = 0; let inRun = false;
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        if (ink(i)) { if (left < 0) left = x; count++; if (!inRun) { runs++; inRun = true; } }
        else inRun = false;
        if ((i / 4) % 13 === 0) colors.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]);
      }
      if (left >= 0) lefts.push(left);
      if (y === midY) midRuns = runs;
      if (runs > rowRuns) rowRuns = runs;
    }
    const uniqLefts = [...new Set(lefts)].sort((a, b) => a - b);
    const gaps = uniqLefts.slice(1).map((v, i) => v - uniqLefts[i]).filter((g) => g > 0);
    const sorted = gaps.slice().sort((a, b) => a - b);
    const gapMedian = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
    return { count, colors: colors.size, leftSteps: uniqLefts.length, gapMedian, midRuns, rowRuns, box: [uniqLefts[0], uniqLefts[uniqLefts.length - 1]] };
  })()`);

  const base = await stats();
  check(base.count > 20000, `椭圆已画出（墨色 ${base.count} px）`);
  check(base.leftSteps > 40, `左边缘是连续曲线（${base.leftSteps} 种 x 值，步距 ${base.gapMedian}px）`);
  check(base.midRuns === 1, `中线是一整段（${base.midRuns} 段）`);

  await key('a', 65, 'KeyA', 2);
  await sleep(350);
  await openMenu('效果');
  check((await clickItem('像素化')) === 'ok', '打开「像素化」子菜单');
  await sleep(320);
  const sub = await evaluate(`(() => [...document.querySelectorAll('.menu-sub .menu-item .menu-item-label')].map((x)=>x.textContent.trim()))()`);
  check(sub.includes('晶格化…'), `子菜单有「晶格化…」（${sub.join('/')}）`);
  check(sub.includes('点状化…'), `子菜单有「点状化…」`);
  check((await clickItem('晶格化', '.menu-sub .menu-item')) === 'ok', '点「晶格化…」');
  await waitFor(`document.querySelectorAll('.pixelate-win').length > 0`, 8000);
  await sleep(400);

  check((await evaluate(`document.querySelector('.pixelate-win .win-title')?.textContent.trim()`)) === '晶格化', '弹窗标题「晶格化」');
  check((await evaluate(`document.querySelector('.pixelate-win .win-sub')?.textContent.trim()`)) === '应用到 1 个对象', '副标题写对象数');
  check((await evaluate(`document.querySelector('#px-cell-num')?.value`)) === '10', '单元格默认 10');
  check((await evaluate(`document.querySelectorAll('.pixelate-win input[type=range]').length`)) === 1, '只有一个单元格滑块');
  check((await evaluate(`document.querySelectorAll('#px-preview .px-facets > i').length > 0`)), '预览是晶面拼的');
  check((await evaluate(`document.querySelectorAll('.modal-mask').length`)) === 0, '没有灰罩');
  const ov = await evaluate(`(() => { const b=document.querySelector('.pixelate-win .win-body'); return b ? b.scrollWidth - b.clientWidth : -1; })()`);
  check(ov === 0, `弹窗无横向溢出（${ov}）`);

  await setInput('#px-cell-num', '40');
  check((await evaluate(`document.querySelector('#px-cell')?.value`)) === '40', '数值同步到滑块');
  check((await evaluate(`document.querySelector('.pixelate-win .pixelate-foot-note')?.textContent.trim()`)) === '晶格化 40px', '页脚实时预览「晶格化 40px」');
  const facets40 = await evaluate(`document.querySelectorAll('#px-preview .px-facets > i').length`);
  await setInput('#px-cell-num', '6');
  const facets6 = await evaluate(`document.querySelectorAll('#px-preview .px-facets > i').length`);
  check(facets6 > facets40, `单元格越小晶面越密（40px→${facets40} 片，6px→${facets6} 片）`);
  await setInput('#px-cell-num', '40');
  await shot('b122-crystal-dialog.png');

  await evaluate(`document.querySelector('.pixelate-win .btn-primary').click()`);
  await sleep(1100);
  const toast = await evaluate(`document.querySelector('.toast')?.textContent || ''`);
  check(toast.includes('晶格化') && toast.includes('40') && toast.includes('1 个对象'), `应用提示（${toast}）`);
  check((await evaluate(`document.querySelectorAll('.pixelate-win').length`)) === 0, '确定后关窗');
  await key('Escape', 27, 'Escape');
  await sleep(400);

  const crystal = await stats();
  check(crystal.leftSteps < base.leftSteps * 0.5, `晶体化后左边缘变成阶梯（${base.leftSteps} → ${crystal.leftSteps} 种 x 值）`);
  check(crystal.gapMedian >= 10, `阶梯步距约一格（${crystal.gapMedian}px）`);
  check(Math.abs(crystal.count - base.count) / base.count < 0.2, `面积基本不变（${base.count} → ${crystal.count}）`);

  // 点状化：在同一条椭圆上叠加（晶格化 + 点状化，上限 2 条）
  await key('a', 65, 'KeyA', 2);
  await sleep(300);
  await openMenu('效果');
  await clickItem('像素化');
  await sleep(320);
  check((await clickItem('点状化', '.menu-sub .menu-item')) === 'ok', '点「点状化…」');
  await waitFor(`document.querySelectorAll('.pixelate-win').length > 0`, 8000);
  await sleep(400);
  check((await evaluate(`document.querySelector('.pixelate-win .win-title')?.textContent.trim()`)) === '点状化', '同一浮窗换成「点状化」');
  check((await evaluate(`document.querySelectorAll('#px-preview .px-dots > i').length > 0`)), '预览是散点');
  check((await evaluate(`document.querySelector('.pixelate-win .win-body')?.scrollWidth - document.querySelector('.pixelate-win .win-body')?.clientWidth`)) === 0, '点状化弹窗无溢出');
  await setInput('#px-cell-num', '26');
  check((await evaluate(`document.querySelector('.pixelate-win .pixelate-foot-note')?.textContent.trim()`)) === '点状化 26px', '页脚「点状化 26px」');
  await shot('b122-pointillize-dialog.png');
  await evaluate(`document.querySelector('.pixelate-win .btn-primary').click()`);
  await sleep(1200);
  const toast2 = await evaluate(`document.querySelector('.toast')?.textContent || ''`);
  check(toast2.includes('点状化') && toast2.includes('26'), `点状化提示（${toast2}）`);
  await key('Escape', 27, 'Escape');
  await sleep(450);

  const dots = await stats();
  check(dots.midRuns > 8, `中线被撒成一串点（${base.midRuns} → ${dots.midRuns} 段）`);
  check(dots.count < crystal.count * 0.8, `圆点之间留空，墨色变少（${crystal.count} → ${dots.count}）`);
  check(dots.colors > base.colors, `点边缘多出过渡色（${base.colors} → ${dots.colors} 种抽样色）`);

  // 菜单回显
  await key('a', 65, 'KeyA', 2);
  await sleep(300);
  await openMenu('效果');
  await clickItem('像素化');
  await sleep(320);
  const nowLines = await evaluate(`(() => [...document.querySelectorAll('.menu-sub .menu-item .menu-item-label')].map((x)=>x.textContent.trim()).filter((t)=>t.startsWith('晶格化')||t.startsWith('点状化')))()`);
  check(nowLines.includes('晶格化 单元格 40'), `菜单回显晶格化（${nowLines.join('/')}）`);
  check(nowLines.includes('点状化 单元格 26'), `菜单回显点状化`);
  await evaluate(`document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
  await sleep(240);
  await shot('b122-pixelate-canvas.png');

  // 清除与撤销
  await key('a', 65, 'KeyA', 2);
  await sleep(300);
  await openMenu('效果');
  check((await clickItem('清除效果')) === 'ok', '点「清除效果」');
  await sleep(900);
  await key('Escape', 27, 'Escape');
  await sleep(400);
  const cleared = await stats();
  check(cleared.midRuns === 1 && cleared.leftSteps > base.leftSteps * 0.8, `清除后回到整块（${cleared.midRuns} 段，${cleared.leftSteps} 种 x 值）`);
  await key('z', 90, 'KeyZ', 2);
  await sleep(900);
  const back = await stats();
  check(back.midRuns > 8, `撤销后点状化回来（${back.midRuns} 段）`);

  check((await evaluate(`document.querySelectorAll('.win').length`)) === 0, '收尾 0 浮窗');
  check(errors.length === 0, `无运行时异常（${errors.length}）`);

  console.log(fails === 0 ? 'ALL PASS' : `FAILED ${fails}`);
  ws.close();
  clearTimeout(watchdog);
  process.exit(fails === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
