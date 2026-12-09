// 第一百三十批验收：调色刀、彩色半调网点形状、查找按图层 / 符号 / 链接源、版本 1.3.0
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9959';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 第一百三十批验收超时'); process.exit(2); }, 340000);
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
  const setSelect = async (sel, value) => {
    const okSet = await evaluate(`(() => { const el=document.querySelector('${sel}'); if(!el) return false; const desc=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value'); desc.set.call(el, '${value}'); el.dispatchEvent(new Event('change',{bubbles:true})); return true; })()`);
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

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 25000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 25000);
  await sleep(900);

  check((await evaluate(`document.querySelector('.status-ver')?.textContent.trim()`)) === 'Vexa 1.3.0', '状态栏版本 1.3.0');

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
    let ink = 0, white = 0;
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
    const ci = (Math.round((minY + maxY) / 2) * W + Math.round((minX + maxX) / 2)) * 4;
    return { ink, white, colors: colors.size, bw: maxX - minX, bh: maxY - minY, center: [d[ci], d[ci + 1], d[ci + 2]], avg: [Math.round(sumR / Math.max(1, cnt)), Math.round(sumG / Math.max(1, cnt)), Math.round(sumB / Math.max(1, cnt))] };
  })()`);

  const base = await stats();
  check(base.ink > 9000, `矩形已画出（${base.ink} px）`);
  check(base.colors < 20, `实心只有填充色（${base.colors} 种抽样色）`);

  // ── 调色刀
  await key('a', 65, 'KeyA', 2);
  await sleep(340);
  check(await openFx('艺术效果', '调色刀'), '艺术效果 > 调色刀… 能打开');
  await waitFor(`document.querySelectorAll('.art-paletteKnife').length > 0`, 8000);
  await sleep(500);
  const pkWin = await evaluate(`(() => {
    const win = document.querySelector('.art-paletteKnife');
    const body = win ? win.querySelector('.win-body') : null;
    const cv = document.querySelector('#art-paletteKnife-preview canvas');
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
  check(pkWin.title === '调色刀', `弹窗标题（${pkWin.title}）`);
  check(pkWin.sub === '应用到 1 个对象', `副标题写对象数（${pkWin.sub}）`);
  check((await evaluate(`document.querySelector('#art-paletteKnife-strokeSize-num')?.value`)) === '8', '描边大小默认 8');
  check((await evaluate(`document.querySelector('#art-paletteKnife-strokeDetail-num')?.value`)) === '2', '描边细节默认 2');
  check((await evaluate(`document.querySelector('#art-paletteKnife-softness-num')?.value`)) === '5', '软化度默认 5');
  check(pkWin.overflowX === 0 && pkWin.overflowY <= 0, `弹窗无横向/纵向溢出（${pkWin.overflowX}/${pkWin.overflowY}）`);
  check(pkWin.pixels > 1300 && pkWin.colors > 60, `预览已经出刀带（${pkWin.pixels} px / ${pkWin.colors} 种）`);
  await setInput('#art-paletteKnife-strokeSize-num', '50');
  await setInput('#art-paletteKnife-strokeDetail-num', '3');
  await setInput('#art-paletteKnife-softness-num', '0');
  const pkFoot = await evaluate(`document.querySelector('.art-paletteKnife .art-foot-note')?.textContent.trim()`);
  check(pkFoot === '调色刀 50 大小 · 软化 0', `页脚（${pkFoot}）`);
  await shot('b130-knife-dialog.png');
  await evaluate(`document.querySelector('.art-paletteKnife .btn-primary').click()`);
  await sleep(1100);
  const pkToast = await evaluate(`(() => { const t=document.querySelector('.toast'); return t ? t.textContent.trim() : null; })()`);
  check(!!pkToast && pkToast.includes('调色刀 描边大小 50'), `应用提示带参数（${pkToast}）`);
  await key('Escape', 27, 'Escape');
  await sleep(620);
  const knife = await stats();
  check(knife.colors > base.colors + 40, `调色刀把色数切开（${base.colors} → ${knife.colors} 种）`);
  check(Math.abs(knife.ink - base.ink) < base.ink * 0.05, `调色刀没啃轮廓（${knife.ink} px）`);
  await shot('b130-knife-canvas.png');

  // ── 彩色半调网点形状
  check((await clearFx()) !== 'none', '清除调色刀');
  await key('a', 65, 'KeyA', 2);
  await sleep(340);
  check(await openFx('像素化', '彩色半调'), '像素化 > 彩色半调… 能打开');
  await waitFor(`document.querySelectorAll('.halftone-win').length > 0`, 8000);
  await sleep(500);
  check((await evaluate(`document.querySelector('#ht-shape')?.value`)) === 'round', '网点形状默认圆点');
  check((await evaluate(`document.querySelectorAll('#ht-shape option').length`)) === 4, '四种形状都在下拉里');
  await setInput('#ht-radius-num', '6');
  check(await setSelect('#ht-shape', 'diamond'), '能选菱形');
  const htFoot = await evaluate(`document.querySelector('.halftone-foot-note')?.textContent.trim()`);
  check(htFoot === '彩色半调 6px · 菱形', `页脚带形状（${htFoot}）`);
  const htOverflow = await evaluate(`(() => { const b=document.querySelector('.halftone-win .win-body'); const l=document.querySelector('.halftone-angles'); return [b?b.scrollWidth-b.clientWidth:-1, b?b.scrollHeight-b.clientHeight:-1, l?l.scrollWidth-l.clientWidth:-1]; })()`);
  check(htOverflow[0] === 0 && htOverflow[1] <= 0 && htOverflow[2] === 0, `弹窗与角度行不溢出（${htOverflow.join('/')}）`);
  const resetHit = await evaluate(`(() => { const el=document.querySelector('#ht-angle-reset'); if(!el) return 'none'; el.click(); return 'ok'; })()`);
  check(resetHit === 'ok', '重置角度按钮在');
  await shot('b130-halftone-dialog.png');
  await evaluate(`document.querySelector('.halftone-win .btn-primary').click()`);
  await sleep(900);
  await key('Escape', 27, 'Escape');
  await sleep(620);
  const half = await stats();
  check(half.colors > 20, `菱形网点把整片打散（${base.colors} → ${half.colors} 种）`);
  check(half.ink > base.ink * 0.7, `网点仍铺满对象（${half.ink} px / 底 ${base.ink}）`);
  await shot('b130-halftone-canvas.png');

  // ── 查找：图层 / 符号 / 链接源
  check((await clearFx()) !== 'none', '清除彩色半调');
  await key('a', 65, 'KeyA', 2);
  await sleep(300);
  await key('l', 76, 'KeyL');
  await drag(...px(0.60, 0.34), ...px(0.74, 0.45));
  await key('v', 86, 'KeyV');
  await sleep(400);
  await key('a', 65, 'KeyA', 2);
  await sleep(300);
  await key('g', 71, 'KeyG', 2);
  await sleep(900);

  await openMenu('选择');
  const findOpen = await clickItem('查找');
  check(findOpen === 'ok', '选择 > 查找… 能打开');
  await sleep(600);
  check((await evaluate(`!!document.querySelector('#fd-layer') && !!document.querySelector('#fd-symbol') && !!document.querySelector('#fd-link')`)), '三个新条件输入框都在');
  const fdOverflow = await evaluate(`(() => { const b=document.querySelector('.find-win .win-body'); const w=document.querySelector('.find-win'); return [b?b.scrollWidth-b.clientWidth:-1, b?b.scrollHeight-b.clientHeight:-1, w?w.getBoundingClientRect().width:0]; })()`);
  check(fdOverflow[0] === 0 && fdOverflow[2] >= 400 && fdOverflow[2] <= 460, `查找窗不横向溢出（${fdOverflow[0]} / 宽 ${fdOverflow[2]})`);
  await setInput('#fd-layer', '组');
  await sleep(400);
  const layerRows = await evaluate(`document.querySelectorAll('.find-win .fd-row').length`);
  const layerSub = await evaluate(`document.querySelector('.find-win .win-sub')?.textContent.trim()`);
  check(layerRows === 2 && /2 个匹配/.test(layerSub || ''), `按图层名筛到 2 个子对象（${layerSub}）`);

  await shot('b130-find-layer.png');
  await evaluate(`(() => { const b=[...document.querySelectorAll('.find-win .btn')].find((x)=>x.textContent.trim()==='重置'); if(!b) return false; b.click(); return true; })()`);
  await sleep(360);
  await setInput('#fd-symbol', '符号');
  await sleep(360);
  const symRows = await evaluate(`document.querySelectorAll('.find-win .fd-row').length`);
  check(symRows === 0, `没有符号实例时按符号名筛出 0 条（${symRows}）`);
  await evaluate(`(() => { const b=[...document.querySelectorAll('.find-win .btn')].find((x)=>x.textContent.trim()==='重置'); if(!b) return false; b.click(); return true; })()`);
  await sleep(320);
  await setInput('#fd-link', '嵌入');
  await sleep(360);
  const linkRows = await evaluate(`document.querySelectorAll('.find-win .fd-row').length`);
  check(linkRows === 0, `没有图像时按链接源筛出 0 条（${linkRows}）`);
  const fdSummary = await evaluate(`document.querySelector('.find-win .fd-foot')?.textContent.trim()`);
  check(!!fdSummary && fdSummary.includes('链接源含「嵌入」'), `页脚摘要带链接源条件（${fdSummary}）`);
  await evaluate(`document.querySelector('.find-win .win-close')?.click()`);
  await sleep(500);
  check((await evaluate(`document.querySelectorAll('.find-win').length`)) === 0, '关掉查找窗');

  // ── 半调回显与清除
  await key('a', 65, 'KeyA', 2);
  await sleep(340);
  check(await openFx('像素化', '彩色半调'), '再次打开彩色半调');
  await waitFor(`document.querySelectorAll('.halftone-win').length > 0`, 8000);
  await sleep(420);
  const cancelHit = await evaluate(`(() => { const b=[...document.querySelectorAll('.halftone-win .btn-ghost')].find((x)=>x.textContent.trim()==='取消'); if(!b) return 'none'; b.click(); return 'ok'; })()`);
  await sleep(1000);
  const cancelVisible = await evaluate(`(() => { const w=document.querySelector('.halftone-win'); return !!w && !!(w.offsetWidth || w.offsetHeight || w.getClientRects().length); })()`);
  check(cancelHit === 'ok' && !cancelVisible, `取消后半调窗已关（${cancelHit} / 可见=${cancelVisible}）`);
  check((await evaluate(`document.querySelectorAll('.modal-mask').length`)) === 0, '收尾 0 灰罩');
  check(errors.length === 0, `无运行时异常（${errors.length}）`);

  const finalVer = await evaluate(`document.querySelector('.status-ver')?.textContent.trim()`);
  check(finalVer === 'Vexa 1.3.0', `末尾状态栏仍是 1.3.0（${finalVer}）`);

  console.log(fails === 0 ? 'ALL PASS' : `FAILED ${fails}`);
  ws.close();
  clearTimeout(watchdog);
  process.exit(fails === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
