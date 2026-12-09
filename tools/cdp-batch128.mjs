// 第一百二十八批验收：效果 > 艺术效果 > 粗糙蜡笔 / 海绵 / 彩色铅笔
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9957';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 艺术效果四验收超时'); process.exit(2); }, 340000);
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
  const clearFx = async () => {
    await key('a', 65, 'KeyA', 2);
    await sleep(300);
    await openMenu('效果');
    const r = await clickItem('清除效果');
    await sleep(900);
    await key('Escape', 27, 'Escape');
    await sleep(420);
    return r;
  };
  const dialogProbe = (cls, sel) => evaluate(`(() => {
    const win = document.querySelector('.${cls}');
    const body = win ? win.querySelector('.win-body') : null;
    const cv = document.querySelector('${sel}');
    let pixels = -1, colors = -1;
    if (cv) {
      const c = cv.getContext('2d'); const d = c.getImageData(0, 0, cv.width, cv.height).data;
      let n = 0; const s = new Set();
      for (let i = 0; i < d.length; i += 4) { if (d[i + 3] > 10) { n++; s.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]); } }
      pixels = n; colors = s.size;
    }
    return {
      title: win ? win.querySelector('.win-title')?.textContent.trim() : '',
      sub: win ? win.querySelector('.win-sub')?.textContent.trim() : '',
      foot: win ? win.querySelector('.art-foot-note')?.textContent.trim() : '',
      overflowX: body ? body.scrollWidth - body.clientWidth : -1,
      overflowY: body ? body.scrollHeight - body.clientHeight : -1,
      pixels, colors,
    };
  })()`);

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
  await sleep(420);

  const stats = () => evaluate(`(() => {
    const cv = document.querySelector('.cv-canvas');
    const c = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    const x0 = Math.round(w * 0.325), x1 = Math.round(w * 0.557), y0 = Math.round(h * 0.335), y1 = Math.round(h * 0.557);
    const d = c.getImageData(x0, y0, x1 - x0, y1 - y0).data;
    const W = x1 - x0, H = y1 - y0;
    let ink = 0, white = 0, bright = 0;
    let minX = 1e9, maxX = -1, minY = 1e9, maxY = -1;
    const colors = new Set();
    let sumR = 0, sumG = 0, sumB = 0, cnt = 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const r = d[i], g = d[i + 1], b = d[i + 2];
        if (r < 238 || g < 238 || b < 238) {
          ink++;
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
          sumR += r; sumG += g; sumB += b; cnt++;
        } else white++;
        if ((i / 4) % 7 === 0) colors.add(r + ',' + g + ',' + b);
      }
    }
    const ref = window.__baseCenter || [sumR / Math.max(1, cnt), sumG / Math.max(1, cnt), sumB / Math.max(1, cnt)];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        if (d[i + 3] < 6) continue;
        if (d[i] < 238 || d[i + 1] < 238 || d[i + 2] < 238) {
          if (d[i] > ref[0] + 14 && d[i + 1] > ref[1] + 14 && d[i + 2] > ref[2] + 14) bright++;
        }
      }
    }
    const ci = (Math.round((minY + maxY) / 2) * W + Math.round((minX + maxX) / 2)) * 4;
    return { ink, white, bright, colors: colors.size, bw: maxX - minX, bh: maxY - minY, center: [d[ci], d[ci + 1], d[ci + 2]], avg: [Math.round(sumR / Math.max(1, cnt)), Math.round(sumG / Math.max(1, cnt)), Math.round(sumB / Math.max(1, cnt))] };
  })()`);

  const base = await stats();
  check(base.ink > 9000, `矩形已画出（${base.ink} px）`);
  check(base.colors < 20, `实心只有填充色（${base.colors} 种抽样色）`);
  await evaluate(`window.__baseCenter = ${JSON.stringify(base.center)}`);

  // ── 粗糙蜡笔
  await key('a', 65, 'KeyA', 2);
  await sleep(340);
  check(await openFx('艺术效果', '粗糙蜡笔'), '艺术效果 > 粗糙蜡笔… 能打开');
  await waitFor(`document.querySelectorAll('.art-roughPastels').length > 0`, 8000);
  await sleep(500);
  const rp = await dialogProbe('art-roughPastels', '#art-roughPastels-preview canvas');
  check(rp.title === '粗糙蜡笔', `弹窗标题（${rp.title}）`);
  check(rp.sub === '应用到 1 个对象', `副标题写对象数（${rp.sub}）`);
  check((await evaluate(`document.querySelector('#art-roughPastels-strokeLength-num')?.value`)) === '6', '笔触长度默认 6');
  check((await evaluate(`document.querySelector('#art-roughPastels-strokeDetail-num')?.value`)) === '8', '笔触细节默认 8');
  check((await evaluate(`document.querySelector('#art-roughPastels-texture-num')?.value`)) === '2', '纹理默认 2');
  check(rp.overflowX === 0 && rp.overflowY <= 0, `弹窗无横向/纵向溢出（${rp.overflowX}/${rp.overflowY}）`);
  check(rp.pixels > 1300 && rp.colors > 60, `预览有图形且被拖出笔触（${rp.pixels} px / ${rp.colors} 种）`);
  await setInput('#art-roughPastels-strokeLength-num', '15');
  await setInput('#art-roughPastels-strokeDetail-num', '15');
  await setInput('#art-roughPastels-texture-num', '3');
  const rpFoot = await evaluate(`document.querySelector('.art-roughPastels .art-foot-note')?.textContent.trim()`);
  check(rpFoot === '粗糙蜡笔 15 长度 · 细节 15', `页脚（${rpFoot}）`);
  await shot('b128-rough-dialog.png');
  await evaluate(`document.querySelector('.art-roughPastels .btn-primary').click()`);
  await sleep(900);
  const rpToast = await evaluate(`(() => { const t=document.querySelector('.toast'); return t ? t.textContent.trim() : null; })()`);
  check(!!rpToast && rpToast.includes('粗糙蜡笔 长度 15'), `应用提示带参数（${rpToast}）`);
  await key('Escape', 27, 'Escape');
  await sleep(520);
  const rough = await stats();
  check(rough.colors > base.colors + 20, `粗糙蜡笔把色数打散（${base.colors} → ${rough.colors} 种）`);
  check(rough.bright > base.bright + 200, `纸纹凸起处漏白提亮（${base.bright} → ${rough.bright} px）`);
  check(Math.abs(rough.ink - base.ink) < base.ink * 0.05, `粗糙蜡笔没啃轮廓（${rough.ink} px）`);
  await shot('b128-rough-canvas.png');

  // ── 海绵
  check((await clearFx()) !== 'none', '清除粗糙蜡笔');
  await key('a', 65, 'KeyA', 2);
  await sleep(340);
  check(await openFx('艺术效果', '海绵'), '艺术效果 > 海绵… 能打开');
  await waitFor(`document.querySelectorAll('.art-sponge').length > 0`, 8000);
  await sleep(500);
  const sp = await dialogProbe('art-sponge', '#art-sponge-preview canvas');
  check(sp.title === '海绵', `弹窗标题（${sp.title}）`);
  check((await evaluate(`document.querySelector('#art-sponge-brushSize-num')?.value`)) === '4', '画笔大小默认 4');
  check((await evaluate(`document.querySelector('#art-sponge-definition-num')?.value`)) === '8', '定义默认 8');
  check((await evaluate(`document.querySelector('#art-sponge-smoothness-num')?.value`)) === '6', '平滑默认 6');
  check(sp.overflowX === 0 && sp.overflowY <= 0, `弹窗无横向/纵向溢出（${sp.overflowX}/${sp.overflowY}）`);
  check(sp.pixels > 900 && sp.pixels < 168 * 112, `预览已经被咬出孔（${sp.pixels} px）`);
  await setInput('#art-sponge-brushSize-num', '10');
  await setInput('#art-sponge-definition-num', '15');
  await setInput('#art-sponge-smoothness-num', '15');
  const spFoot = await evaluate(`document.querySelector('.art-sponge .art-foot-note')?.textContent.trim()`);
  check(spFoot === '海绵 10 大小 · 定义 15', `页脚（${spFoot}）`);
  await shot('b128-sponge-dialog.png');
  await evaluate(`document.querySelector('.art-sponge .btn-primary').click()`);
  await sleep(900);
  await key('Escape', 27, 'Escape');
  await sleep(520);
  const sponge = await stats();
  check(sponge.white > base.white + 600, `海绵咬出透白孔（${base.white} → ${sponge.white} px）`);
  check(sponge.ink < base.ink, `海绵吃掉部分覆盖（${base.ink} → ${sponge.ink} px）`);
  await shot('b128-sponge-canvas.png');

  // ── 彩色铅笔
  check((await clearFx()) !== 'none', '清除海绵');
  await key('a', 65, 'KeyA', 2);
  await sleep(340);
  check(await openFx('艺术效果', '彩色铅笔'), '艺术效果 > 彩色铅笔… 能打开');
  await waitFor(`document.querySelectorAll('.art-coloredPencil').length > 0`, 8000);
  await sleep(500);
  const cp = await dialogProbe('art-coloredPencil', '#art-coloredPencil-preview canvas');
  check(cp.title === '彩色铅笔', `弹窗标题（${cp.title}）`);
  check((await evaluate(`document.querySelector('#art-coloredPencil-width-num')?.value`)) === '5', '铅笔宽度默认 5');
  check((await evaluate(`document.querySelector('#art-coloredPencil-pressure-num')?.value`)) === '6', '描边压力默认 6');
  check((await evaluate(`document.querySelector('#art-coloredPencil-paperBrightness-num')?.value`)) === '15', '纸张亮度默认 15');
  check(cp.overflowX === 0 && cp.overflowY <= 0, `弹窗无横向/纵向溢出（${cp.overflowX}/${cp.overflowY}）`);
  check(cp.colors > 80, `预览已经出排线（${cp.colors} 种色）`);
  await setInput('#art-coloredPencil-width-num', '15');
  await setInput('#art-coloredPencil-pressure-num', '10');
  await setInput('#art-coloredPencil-paperBrightness-num', '50');
  const cpFoot = await evaluate(`document.querySelector('.art-coloredPencil .art-foot-note')?.textContent.trim()`);
  check(cpFoot === '彩色铅笔 15 宽度 · 压力 10', `页脚（${cpFoot}）`);
  await shot('b128-pencil-dialog.png');
  await evaluate(`document.querySelector('.art-coloredPencil .btn-primary').click()`);
  await sleep(900);
  await key('Escape', 27, 'Escape');
  await sleep(520);
  const pencil = await stats();
  const sumBase = base.avg[0] + base.avg[1] + base.avg[2];
  const sumPencil = pencil.avg[0] + pencil.avg[1] + pencil.avg[2];
  check(sumPencil > sumBase + 20, `彩色铅笔把颜色往纸白提（${sumBase} → ${sumPencil}）`);
  check(pencil.colors > base.colors + 30, `排线把色数打散（${base.colors} → ${pencil.colors} 种）`);
  check(Math.abs(pencil.ink - base.ink) < base.ink * 0.06, `彩色铅笔没啃轮廓（${pencil.ink} px）`);
  await shot('b128-pencil-canvas.png');

  // ── 菜单回显
  await key('a', 65, 'KeyA', 2);
  await sleep(340);
  await openMenu('效果');
  await clickItem('艺术效果');
  await sleep(360);
  const labels = await evaluate(`(() => [...document.querySelectorAll('.menu-sub .menu-item .menu-item-label')].map((x)=>x.textContent.trim()))()`);
  console.log('art submenu:', JSON.stringify(labels));
  check(labels.some((t) => t === '粗糙蜡笔…') && labels.some((t) => t === '海绵…') && labels.some((t) => t === '彩色铅笔…'), '三支入口都在');
  const cpEcho = labels.find((t) => t.startsWith('彩色铅笔 宽度')) || '';
  check(cpEcho === '彩色铅笔 宽度 15 压力 10 亮度 50', `彩色铅笔回显（${cpEcho}）`);
  await evaluate(`document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
  await sleep(240);

  // ── 清除与撤销
  check((await clearFx()) !== 'none', '清除彩色铅笔');
  const cleared = await stats();
  check(cleared.colors < 20 && Math.abs(cleared.ink - base.ink) < base.ink * 0.05, `清除后回实心（${cleared.ink} px / ${cleared.colors} 种）`);
  await key('z', 90, 'KeyZ', 2);
  await sleep(1100);
  const undo = await stats();
  check(undo.colors > base.colors + 20, `撤销让彩色铅笔回来（${undo.colors} 种）`);

  check((await evaluate(`document.querySelectorAll('.win').length`)) === 0, '收尾 0 浮窗');
  check((await evaluate(`document.querySelectorAll('.modal-mask').length`)) === 0, '收尾 0 灰罩');
  check(errors.length === 0, `无运行时异常（${errors.length}）`);

  console.log(fails === 0 ? 'ALL PASS' : `FAILED ${fails}`);
  ws.close();
  clearTimeout(watchdog);
  process.exit(fails === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
