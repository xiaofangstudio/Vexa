// 第一百二十五批验收：效果 > 风格化 > 涂抹、效果 > 艺术效果 > 木刻
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9954';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 涂抹/木刻验收超时'); process.exit(2); }, 320000);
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
  const openFx = async (sub, item) => {
    await openMenu('效果');
    const a = await clickItem(sub);
    await sleep(320);
    const b = await clickItem(item, '.menu-sub .menu-item');
    await sleep(300);
    return a === 'ok' && b === 'ok';
  };

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 25000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 25000);
  await sleep(900);

  const bd = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })()`);
  const px = (ux, uy) => [Math.round(bd.x + bd.w * ux), Math.round(bd.y + bd.h * uy)];

  await key('m', 77, 'KeyM');
  await drag(...px(0.33, 0.34), ...px(0.55, 0.55));
  await key('v', 86, 'KeyV');
  await sleep(300);
  await key('Escape', 27, 'Escape');
  await sleep(400);

  /** 扫对象区域：墨色、白纸、抽样色、包围盒、中线横向/纵向连续段，外加中心像素。 */
  const stats = () => evaluate(`(() => {
    const cv = document.querySelector('.cv-canvas');
    const c = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    const x0 = Math.round(w * 0.35), x1 = Math.round(w * 0.54), y0 = Math.round(h * 0.36), y1 = Math.round(h * 0.54);
    const d = c.getImageData(x0, y0, x1 - x0, y1 - y0).data;
    const W = x1 - x0, H = y1 - y0;
    let ink = 0, white = 0;
    let minX = 1e9, maxX = -1, minY = 1e9, maxY = -1;
    const colors = new Set();
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const r = d[i], g = d[i + 1], b = d[i + 2];
        if (r < 238 || g < 238 || b < 238) {
          ink++;
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        } else white++;
        if ((i / 4) % 9 === 0) colors.add(r + ',' + g + ',' + b);
      }
    }
    const runRow = () => {
      let runs = 0, prev = -1;
      const yy = Math.round((minY + maxY) / 2);
      for (let k = 0; k < W; k++) {
        const i = (yy * W + k) * 4;
        const v = (d[i] < 238 || d[i + 1] < 238 || d[i + 2] < 238) ? 1 : 0;
        if (v !== prev) { runs++; prev = v; }
      }
      return runs;
    };
    const ci = (Math.round((minY + maxY) / 2) * W + Math.round((minX + maxX) / 2)) * 4;
    return { ink, white, colors: colors.size, bw: maxX - minX, bh: maxY - minY, runsRow: runRow(), center: [d[ci], d[ci + 1], d[ci + 2]] };
  })()`);

  const base = await stats();
  check(base.ink > 9000, `矩形已画出（${base.ink} px）`);
  check(base.white < 3000, `实心没有露白（${base.white} px）`);
  check(base.colors < 16, `实心只有填充色（${base.colors} 种抽样色）`);
  check(base.runsRow <= 3, `实心中线横向 1 段（${base.runsRow}）`);
  check(base.center.some((v) => v > 20 && v < 235), `底色是实色而不是纯 0/255（${base.center.join(',')}）`);

  // ── 木刻：先在实心上验压色阶（2 档应压到纯蓝，8 档应基本还原）
  await key('a', 65, 'KeyA', 2);
  await sleep(340);
  check(await openFx('艺术效果', '木刻'), '艺术效果 > 木刻… 能打开');
  await waitFor(`document.querySelectorAll('.cutout-win').length > 0`, 8000);
  await sleep(420);
  check((await evaluate(`document.querySelector('.cutout-win .win-title')?.textContent.trim()`)) === '木刻', '弹窗标题「木刻」');
  check((await evaluate(`document.querySelector('.cutout-win .win-sub')?.textContent.trim()`)) === '应用到 1 个对象', '副标题写对象数');
  check((await evaluate(`document.querySelector('#co-levels-num')?.value`)) === '4', '色阶默认 4');
  check((await evaluate(`document.querySelector('#co-simplify-num')?.value`)) === '3', '边缘简化默认 3');
  check((await evaluate(`document.querySelectorAll('.modal-mask').length`)) === 0, '没有灰罩');
  const ov2 = await evaluate(`(() => { const b=document.querySelector('.cutout-win .win-body'); return b ? b.scrollWidth - b.clientWidth : -1; })()`);
  check(ov2 === 0, `木刻弹窗无横向溢出（${ov2}）`);
  const pv2 = await evaluate(`(() => { const cv=document.querySelector('#co-preview canvas'); if(!cv) return -1; const c=cv.getContext('2d'); const d=c.getImageData(0,0,cv.width,cv.height).data; let n=0; const s=new Set(); for(let i=0;i<d.length;i+=4){ if(d[i+3]>10){ n++; s.add(d[i]+','+d[i+1]+','+d[i+2]); } } return { n, colors: s.size }; })()`);
  check(pv2.n > 1500, `木刻预览有图形（${pv2.n} px）`);
  check(pv2.colors < 400, `预览色数被压到成百以内（${pv2.colors} 种）`);
  await setInput('#co-levels-num', '2');
  check((await evaluate(`document.querySelector('#co-levels')?.value`)) === '2', '色阶数值同步到滑块');
  check((await evaluate(`document.querySelector('.cutout-win .cutout-foot-note')?.textContent.trim()`)) === '木刻 2 色阶 · 简化 3', '页脚「木刻 2 色阶 · 简化 3」');
  await shot('b125-cutout-dialog.png');
  await evaluate(`document.querySelector('.cutout-win .btn-primary').click()`);
  await sleep(1600);
  check((await evaluate(`document.querySelector('.toast')?.textContent || ''`)).includes('木刻 色阶 2'), '木刻应用提示带参数');
  await key('Escape', 27, 'Escape');
  await sleep(500);
  const two = await stats();
  check(two.center.every((v) => v < 26 || v > 229), `2 色阶把底色压到通道两端（${two.center.join(',')}）`);
  check(two.colors < 16, `2 色阶后仍是有限的色（${two.colors} 种）`);

  // 8 档：几乎还原原色
  await key('a', 65, 'KeyA', 2);
  await sleep(300);
  await openFx('艺术效果', '木刻');
  await waitFor(`document.querySelectorAll('.cutout-win').length > 0`, 8000);
  check((await evaluate(`document.querySelector('#co-levels-num')?.value`)) === '2', '重开回填色阶 2');
  await setInput('#co-levels-num', '8');
  await evaluate(`document.querySelector('.cutout-win .btn-primary').click()`);
  await sleep(1600);
  await key('Escape', 27, 'Escape');
  await sleep(500);
  const eight = await stats();
  check(eight.center.every((v, i) => Math.abs(v - base.center[i]) < 24), `8 档基本还原原色（${eight.center.join(',')} vs ${base.center.join(',')}）`);

  // 清掉木刻，回到实心，再测涂抹
  await key('a', 65, 'KeyA', 2);
  await sleep(300);
  await openMenu('效果');
  check((await clickItem('清除效果')) === 'ok', '清除木刻');
  await sleep(900);
  await key('Escape', 27, 'Escape');
  await sleep(400);

  await key('a', 65, 'KeyA', 2);
  await sleep(300);
  check(await openFx('风格化', '涂抹'), '风格化 > 涂抹… 能打开');
  await waitFor(`document.querySelectorAll('.scribble-win').length > 0`, 8000);
  await sleep(420);
  check((await evaluate(`document.querySelector('.scribble-win .win-title')?.textContent.trim()`)) === '涂抹', '弹窗标题「涂抹」');
  check((await evaluate(`document.querySelector('.scribble-win .win-sub')?.textContent.trim()`)) === '应用到 1 个对象', '副标题写对象数');
  check((await evaluate(`document.querySelector('#sc-angle-num')?.value`)) === '45', '角度默认 45');
  check((await evaluate(`document.querySelector('#sc-overlap-num')?.value`)) === '0', '路径重叠默认 0');
  check((await evaluate(`document.querySelector('#sc-variation-num')?.value`)) === '5', '变化默认 5');
  check((await evaluate(`document.querySelector('#sc-width-num')?.value`)) === '2', '宽度默认 2');
  check((await evaluate(`document.querySelector('#sc-d-outward')?.getAttribute('aria-pressed')`)) === 'true', '曲线方向默认向外');
  const ov1 = await evaluate(`(() => { const b=document.querySelector('.scribble-win .win-body'); return b ? b.scrollWidth - b.clientWidth : -1; })()`);
  check(ov1 === 0, `涂抹弹窗无横向溢出（${ov1}）`);
  const pv1 = await evaluate(`(() => { const cv=document.querySelector('#sc-preview canvas'); if(!cv) return -1; const c=cv.getContext('2d'); const d=c.getImageData(0,0,cv.width,cv.height).data; let n=0; for(let i=0;i<d.length;i+=4){ if(d[i+3]>10) n++; } return n; })()`);
  check(pv1 > 1500, `预览画出了乱线（${pv1} px）`);
  await setInput('#sc-angle-num', '0');
  check((await evaluate(`document.querySelector('#sc-angle')?.value`)) === '0', '角度数值同步到滑块');
  check((await evaluate(`document.querySelector('.scribble-win .scribble-foot-note')?.textContent.trim()`)) === '涂抹 0° 宽 2', '页脚「涂抹 0° 宽 2」');
  await evaluate(`document.querySelector('#sc-d-inward').click()`);
  await sleep(260);
  check((await evaluate(`document.querySelector('#sc-d-inward')?.getAttribute('aria-pressed')`)) === 'true', '切到向内后按钮选中');
  await evaluate(`document.querySelector('#sc-d-outward').click()`);
  await sleep(260);
  await shot('b125-scribble-dialog.png');
  await evaluate(`document.querySelector('.scribble-win .btn-primary').click()`);
  await sleep(1600);
  check((await evaluate(`document.querySelector('.toast')?.textContent || ''`)).includes('涂抹 角度 0'), '涂抹应用提示带参数');
  await key('Escape', 27, 'Escape');
  await sleep(500);

  const flat = await stats();
  check(flat.ink < base.ink * 0.92, `涂抹后墨色变少（${base.ink} → ${flat.ink} px）`);
  check(flat.white > base.white + 3000, `轮廓里透出白纸（${base.white} → ${flat.white} px）`);
  check(flat.runsRow >= 2, `0° 横线时横向扫描就有条纹（${flat.runsRow} 段）`);

  // 角度 90°：横向扫描应当穿更多线
  await key('a', 65, 'KeyA', 2);
  await sleep(300);
  await openFx('风格化', '涂抹');
  await waitFor(`document.querySelectorAll('.scribble-win').length > 0`, 8000);
  check((await evaluate(`document.querySelector('#sc-angle-num')?.value`)) === '0', '重开回填角度 0');
  await setInput('#sc-angle-num', '90');
  await evaluate(`document.querySelector('.scribble-win .btn-primary').click()`);
  await sleep(1600);
  await key('Escape', 27, 'Escape');
  await sleep(500);
  const cross = await stats();
  check(cross.runsRow > flat.runsRow + 6, `转 90° 后横向穿线明显变多（${flat.runsRow} → ${cross.runsRow} 段）`);
  check(cross.white > base.white + 3000, `竖线同样透白（${cross.white} px）`);
  await shot('b125-scribble-canvas.png');

  // 涂抹 + 木刻 同栈：乱线被压成两档
  await key('a', 65, 'KeyA', 2);
  await sleep(300);
  await openFx('艺术效果', '木刻');
  await waitFor(`document.querySelectorAll('.cutout-win').length > 0`, 8000);
  await setInput('#co-levels-num', '2');
  await evaluate(`document.querySelector('.cutout-win .btn-primary').click()`);
  await sleep(1600);
  await key('Escape', 27, 'Escape');
  await sleep(500);
  const stack = await stats();
  check(stack.ink > flat.ink && stack.colors < 400, `叠木刻把乱线压实（${flat.ink} → ${stack.ink} px / ${stack.colors} 种色）`);
  check(stack.colors < 400, `叠木刻后色数没爆（${stack.colors} 种）`);
  await shot('b125-cutout-canvas.png');

  // 菜单回显
  await key('a', 65, 'KeyA', 2);
  await sleep(300);
  await openMenu('效果');
  await clickItem('艺术效果');
  await sleep(320);
  const artLine = await evaluate(`(() => [...document.querySelectorAll('.menu-sub .menu-item .menu-item-label')].map((x)=>x.textContent.trim()).find((t)=>t.startsWith('木刻 色阶')) || '')()`);
  check(artLine === '木刻 色阶 2 简化 3', `木刻菜单回显（${artLine}）`);
  await evaluate(`document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
  await sleep(240);
  await key('a', 65, 'KeyA', 2);
  await sleep(300);
  await openMenu('效果');
  await clickItem('风格化');
  await sleep(320);
  const scLabels = await evaluate(`(() => [...document.querySelectorAll('.menu-sub .menu-item .menu-item-label')].map((x)=>x.textContent.trim()))()`);
  const scLine = scLabels.find((t) => t.includes('角度 90')) || '';
  console.log('style submenu:', JSON.stringify(scLabels));
  check(scLine === '涂抹 角度 90 变化 5 宽度 2', `涂抹菜单回显（${scLine}）`);
  await evaluate(`document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
  await sleep(240);

  // 清除与撤销
  await key('a', 65, 'KeyA', 2);
  await sleep(300);
  await openMenu('效果');
  check((await clickItem('清除效果')) === 'ok', '点「清除效果」');
  await sleep(900);
  await key('Escape', 27, 'Escape');
  await sleep(400);
  const cleared = await stats();
  check(cleared.colors < 16 && Math.abs(cleared.ink - base.ink) < base.ink * 0.12, `清除后回到实心（${cleared.ink} px / ${cleared.colors} 种）`);
  await key('z', 90, 'KeyZ', 2);
  await sleep(1000);
  const undo = await stats();
  check(undo.colors < 400 && undo.ink > flat.ink, `撤销后乱线与木刻一起回来（${undo.ink} px / ${undo.colors} 种）`);

  check((await evaluate(`document.querySelectorAll('.win').length`)) === 0, '收尾 0 浮窗');
  check(errors.length === 0, `无运行时异常（${errors.length}）`);

  console.log(fails === 0 ? 'ALL PASS' : `FAILED ${fails}`);
  ws.close();
  clearTimeout(watchdog);
  process.exit(fails === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
