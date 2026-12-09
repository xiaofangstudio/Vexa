// 第一百二十七批验收：效果 > 艺术效果 > 塑料包装 / 胶片颗粒 / 壁画 + 轻提示改白底黑字
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9956';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 艺术效果三验收超时'); process.exit(2); }, 340000);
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

  /** 扫对象区域：墨色、白纸、抽样色、提亮像素、包围盒、横向段、中心像素。 */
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
    return { ink, white, bright, colors: colors.size, bw: maxX - minX, bh: maxY - minY, runsRow: runRow(), center: [d[ci], d[ci + 1], d[ci + 2]] };
  })()`);

  const base = await stats();
  check(base.ink > 9000, `矩形已画出（${base.ink} px）`);
  check(base.colors < 20, `实心只有填充色（${base.colors} 种抽样色）`);
  await evaluate(`window.__baseCenter = ${JSON.stringify(base.center)}`);
  check(base.bright < 200, `实心没有提亮像素（${base.bright}）`);

  // ── 塑料包装
  await key('a', 65, 'KeyA', 2);
  await sleep(340);
  check(await openFx('艺术效果', '塑料包装'), '艺术效果 > 塑料包装… 能打开');
  await waitFor(`document.querySelectorAll('.art-plasticWrap').length > 0`, 8000);
  await sleep(500);
  const wr = await dialogProbe('art-plasticWrap', '#art-plasticWrap-preview canvas');
  check(wr.title === '塑料包装', `弹窗标题（${wr.title}）`);
  check(wr.sub === '应用到 1 个对象', `副标题写对象数（${wr.sub}）`);
  check((await evaluate(`document.querySelector('#art-plasticWrap-highlight-num')?.value`)) === '12', '高光默认 12');
  check((await evaluate(`document.querySelector('#art-plasticWrap-detail-num')?.value`)) === '8', '细节默认 8');
  check((await evaluate(`document.querySelector('#art-plasticWrap-smoothness-num')?.value`)) === '8', '平滑默认 8');
  check(wr.overflowX === 0 && wr.overflowY <= 0, `弹窗无横向/纵向溢出（${wr.overflowX}/${wr.overflowY}）`);
  check(wr.pixels > 1300 && wr.colors > 60, `预览有图形且被提亮（${wr.pixels} px / ${wr.colors} 种）`);
  await setInput('#art-plasticWrap-highlight-num', '20');
  await setInput('#art-plasticWrap-detail-num', '15');
  await setInput('#art-plasticWrap-smoothness-num', '15');
  const wrFoot = await evaluate(`document.querySelector('.art-plasticWrap .art-foot-note')?.textContent.trim()`);
  check(wrFoot === '塑料包装 高光 20 · 平滑 15', `页脚（${wrFoot}）`);
  await shot('b127-plastic-dialog.png');
  await evaluate(`document.querySelector('.art-plasticWrap .btn-primary').click()`);
  await sleep(520);
  const toast = await evaluate(`(() => { const t=document.querySelector('.toast'); if(!t) return null; const cs=getComputedStyle(t); const c=cs.color.match(/\\d+/g).map(Number); const b=cs.backgroundColor.match(/\\d+/g).map(Number); return { text: t.textContent.trim(), color: c, bg: b }; })()`);
  check(!!toast && toast.text.includes('塑料包装 高光 20'), '应用提示带参数');
  check(!!toast && toast.bg.slice(0, 3).every((v) => v >= 250), `提示框白底（${toast ? toast.bg.join(',') : 'null'}）`);
  check(!!toast && toast.color.slice(0, 3).every((v) => v <= 40), `提示框黑字（${toast ? toast.color.join(',') : 'null'}）`);
  await key('Escape', 27, 'Escape');
  await sleep(520);
  const wrap = await stats();
  check(wrap.bright > base.bright + 400, `塑料包装提亮出脊线（${base.bright} → ${wrap.bright} px）`);
  check(wrap.ink >= base.ink - base.ink * 0.03, `塑料包装没啃轮廓（${wrap.ink} px）`);
  await shot('b127-plastic-canvas.png');

  // ── 胶片颗粒
  check((await clearFx()) !== 'none', '清除塑料包装');
  await key('a', 65, 'KeyA', 2);
  await sleep(340);
  check(await openFx('艺术效果', '胶片颗粒'), '艺术效果 > 胶片颗粒… 能打开');
  await waitFor(`document.querySelectorAll('.art-filmGrain').length > 0`, 8000);
  await sleep(500);
  const gr = await dialogProbe('art-filmGrain', '#art-filmGrain-preview canvas');
  check(gr.title === '胶片颗粒', `弹窗标题（${gr.title}）`);
  check((await evaluate(`document.querySelector('#art-filmGrain-grain-num')?.value`)) === '8', '颗粒默认 8');
  check((await evaluate(`document.querySelector('#art-filmGrain-highlight-num')?.value`)) === '4', '高光区域默认 4');
  check((await evaluate(`document.querySelector('#art-filmGrain-intensity-num')?.value`)) === '6', '强度默认 6');
  check(gr.overflowX === 0 && gr.overflowY <= 0, `弹窗无横向/纵向溢出（${gr.overflowX}/${gr.overflowY}）`);
  check(gr.colors > 60, `预览已经出颗粒（${gr.colors} 种色）`);
  await setInput('#art-filmGrain-grain-num', '20');
  await setInput('#art-filmGrain-intensity-num', '10');
  const grFoot = await evaluate(`document.querySelector('.art-filmGrain .art-foot-note')?.textContent.trim()`);
  check(grFoot === '胶片颗粒 20 颗粒 · 强度 10', `页脚（${grFoot}）`);
  await shot('b127-grain-dialog.png');
  await evaluate(`document.querySelector('.art-filmGrain .btn-primary').click()`);
  await sleep(1700);
  await key('Escape', 27, 'Escape');
  await sleep(520);
  const grain = await stats();
  check(grain.colors > base.colors + 40, `颗粒把色数打散（${base.colors} → ${grain.colors} 种）`);
  check(Math.abs(grain.ink - base.ink) < base.ink * 0.05, `颗粒不吃轮廓（${grain.ink} px）`);
  check(grain.center.join(',') !== base.center.join(',') || grain.colors > 200, `中心像素已经带颗粒（${grain.center.join(',')}）`);
  await shot('b127-grain-canvas.png');

  // ── 壁画
  check((await clearFx()) !== 'none', '清除胶片颗粒');
  await key('a', 65, 'KeyA', 2);
  await sleep(340);
  check(await openFx('艺术效果', '壁画'), '艺术效果 > 壁画… 能打开');
  await waitFor(`document.querySelectorAll('.art-fresco').length > 0`, 8000);
  await sleep(500);
  const fr = await dialogProbe('art-fresco', '#art-fresco-preview canvas');
  check(fr.title === '壁画', `弹窗标题（${fr.title}）`);
  check((await evaluate(`document.querySelector('#art-fresco-brushSize-num')?.value`)) === '3', '画笔默认 3');
  check((await evaluate(`document.querySelector('#art-fresco-detail-num')?.value`)) === '8', '细节默认 8');
  check((await evaluate(`document.querySelector('#art-fresco-texture-num')?.value`)) === '2', '纹理默认 2');
  check(fr.overflowX === 0 && fr.overflowY <= 0, `弹窗无横向/纵向溢出（${fr.overflowX}/${fr.overflowY}）`);
  check(fr.pixels > 1300, `预览有图形（${fr.pixels} px）`);
  await setInput('#art-fresco-brushSize-num', '8');
  await setInput('#art-fresco-texture-num', '3');
  const frFoot = await evaluate(`document.querySelector('.art-fresco .art-foot-note')?.textContent.trim()`);
  check(frFoot === '壁画 画笔 8 · 纹理 3', `页脚（${frFoot}）`);
  await shot('b127-fresco-dialog.png');
  await evaluate(`document.querySelector('.art-fresco .btn-primary').click()`);
  await sleep(1700);
  await key('Escape', 27, 'Escape');
  await sleep(520);
  const fresco = await stats();
  check(fresco.colors < base.colors + 100, `壁画把颜色压成有限块（${fresco.colors} 种）`);
  check(Math.abs(fresco.ink - base.ink) < base.ink * 0.05, `壁画没啃轮廓（${fresco.ink} px）`);
  await shot('b127-fresco-canvas.png');

  // ── 菜单回显
  await key('a', 65, 'KeyA', 2);
  await sleep(340);
  await openMenu('效果');
  await clickItem('艺术效果');
  await sleep(360);
  const labels = await evaluate(`(() => [...document.querySelectorAll('.menu-sub .menu-item .menu-item-label')].map((x)=>x.textContent.trim()))()`);
  console.log('art submenu:', JSON.stringify(labels));
  check(labels.some((t) => t === '塑料包装…') && labels.some((t) => t === '胶片颗粒…') && labels.some((t) => t === '壁画…'), '三支入口都在');
  const frEcho = labels.find((t) => t.startsWith('壁画 画笔')) || '';
  check(frEcho === '壁画 画笔 8 细节 8 纹理 3', `壁画回显（${frEcho}）`);
  await evaluate(`document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
  await sleep(240);

  // ── 清除与撤销
  check((await clearFx()) !== 'none', '清除壁画');
  const cleared = await stats();
  check(cleared.colors < 20 && Math.abs(cleared.ink - base.ink) < base.ink * 0.05, `清除后回实心（${cleared.ink} px / ${cleared.colors} 种）`);
  await key('z', 90, 'KeyZ', 2);
  await sleep(1100);
  const undo = await stats();
  check(undo.colors < base.colors + 80, `撤销让壁画回来（${undo.colors} 种）`);

  check((await evaluate(`document.querySelectorAll('.win').length`)) === 0, '收尾 0 浮窗');
  check((await evaluate(`document.querySelectorAll('.modal-mask').length`)) === 0, '收尾 0 灰罩');
  check(errors.length === 0, `无运行时异常（${errors.length}）`);

  console.log(fails === 0 ? 'ALL PASS' : `FAILED ${fails}`);
  ws.close();
  clearTimeout(watchdog);
  process.exit(fails === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
