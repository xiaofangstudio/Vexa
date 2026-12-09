// 第一百二十六批验收：效果 > 艺术效果 > 水彩 / 干画笔 / 海报边缘
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9955';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 艺术效果二验收超时'); process.exit(2); }, 340000);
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

  /** 扫对象区域：墨色、白纸、抽样色、包围盒、横向连续段、中心像素、边缘暗像素。 */
  const stats = () => evaluate(`(() => {
    const cv = document.querySelector('.cv-canvas');
    const c = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    const x0 = Math.round(w * 0.325), x1 = Math.round(w * 0.557), y0 = Math.round(h * 0.335), y1 = Math.round(h * 0.557);
    const d = c.getImageData(x0, y0, x1 - x0, y1 - y0).data;
    const W = x1 - x0, H = y1 - y0;
    let ink = 0, white = 0, dark = 0;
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
          if (r + g + b < 240) dark++;
        } else white++;
        if ((i / 4) % 7 === 0) colors.add(r + ',' + g + ',' + b);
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
    return { ink, white, dark, colors: colors.size, bw: maxX - minX, bh: maxY - minY, runsRow: runRow(), center: [d[ci], d[ci + 1], d[ci + 2]] };
  })()`);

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

  const base = await stats();
  check(base.ink > 9000, `矩形已画出（${base.ink} px）`);
  check(base.colors < 20, `实心只有填充色（${base.colors} 种抽样色）`);

  // ── 水彩
  await key('a', 65, 'KeyA', 2);
  await sleep(340);
  check(await openFx('艺术效果', '水彩'), '艺术效果 > 水彩… 能打开');
  await waitFor(`document.querySelectorAll('.art-watercolor').length > 0`, 8000);
  await sleep(500);
  const wc = await dialogProbe('art-watercolor', '#art-watercolor-preview canvas');
  check(wc.title === '水彩', `弹窗标题「水彩」（${wc.title}）`);
  check(wc.sub === '应用到 1 个对象', `副标题写对象数（${wc.sub}）`);
  check((await evaluate(`document.querySelector('#art-watercolor-detail-num')?.value`)) === '5', '细节默认 5');
  check((await evaluate(`document.querySelector('#art-watercolor-shadow-num')?.value`)) === '4', '阴影默认 4');
  check((await evaluate(`document.querySelector('#art-watercolor-texture-num')?.value`)) === '2', '纹理默认 2');
  check((await evaluate(`document.querySelectorAll('.modal-mask').length`)) === 0, '没有灰罩');
  check(wc.overflowX === 0 && wc.overflowY <= 0, `水彩弹窗无横向/纵向溢出（${wc.overflowX}/${wc.overflowY}）`);
  check(wc.pixels > 1300, `水彩预览有图形（${wc.pixels} px）`);
  check(wc.colors > 40, `水彩预览已经被晕开（${wc.colors} 种色）`);
  await setInput('#art-watercolor-detail-num', '1');
  check((await evaluate(`document.querySelector('#art-watercolor-detail')?.value`)) === '1', '细节数值同步到滑块');
  await setInput('#art-watercolor-shadow-num', '10');
  const wcFoot = await evaluate(`document.querySelector('.art-watercolor .art-foot-note')?.textContent.trim()`);
  check(wcFoot === '水彩 细节 1 · 阴影 10', `页脚「水彩 细节 1 · 阴影 10」（${wcFoot}）`);
  await shot('b126-watercolor-dialog.png');
  await evaluate(`document.querySelector('.art-watercolor .btn-primary').click()`);
  await sleep(1700);
  check((await evaluate(`document.querySelector('.toast')?.textContent || ''`)).includes('水彩 细节 1'), '水彩应用提示带参数');
  await key('Escape', 27, 'Escape');
  await sleep(520);
  const wet = await stats();
  check(wet.colors > base.colors + 6, `水彩把单色晕成多色（${base.colors} → ${wet.colors} 种）`);
  check(wet.bw >= base.bw - 3 && wet.bh >= base.bh - 3, `水彩没啃掉外轮廓（${base.bw}×${base.bh} → ${wet.bw}×${wet.bh}）`);
  check(wet.center.some((v, i) => Math.abs(v - base.center[i]) > 2), `水彩把底色微微偏开（${base.center.join(',')} → ${wet.center.join(',')}）`);
  await shot('b126-watercolor-canvas.png');

  // 水彩菜单回显（此时栈里只有水彩）
  await key('a', 65, 'KeyA', 2);
  await sleep(340);
  await openMenu('效果');
  await clickItem('艺术效果');
  await sleep(360);
  const wcLabels = await evaluate(`(() => [...document.querySelectorAll('.menu-sub .menu-item .menu-item-label')].map((x)=>x.textContent.trim()))()`);
  const wcLine = wcLabels.find((t) => t.startsWith('水彩 细节')) || '';
  check(wcLine === '水彩 细节 1 阴影 10 纹理 2', `水彩菜单回显（${wcLine}）`);
  check(wcLabels.some((t) => t === '木刻…') && wcLabels.some((t) => t === '水彩…') && wcLabels.some((t) => t === '干画笔…') && wcLabels.some((t) => t === '海报边缘…'), '艺术效果子菜单四个入口都在');
  await evaluate(`document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
  await sleep(260);

  // ── 干画笔
  await clearFx();
  await key('a', 65, 'KeyA', 2);
  await sleep(340);
  check(await openFx('艺术效果', '干画笔'), '艺术效果 > 干画笔… 能打开');
  await waitFor(`document.querySelectorAll('.art-dryBrush').length > 0`, 8000);
  await sleep(500);
  const db = await dialogProbe('art-dryBrush', '#art-dryBrush-preview canvas');
  check(db.title === '干画笔', `弹窗标题「干画笔」（${db.title}）`);
  check((await evaluate(`document.querySelector('#art-dryBrush-detail-num')?.value`)) === '8', '干画笔细节默认 8');
  check((await evaluate(`document.querySelector('#art-dryBrush-length-num')?.value`)) === '4', '长度默认 4');
  check((await evaluate(`document.querySelector('#art-dryBrush-texture-num')?.value`)) === '2', '纹理默认 2');
  check(db.overflowX === 0 && db.overflowY <= 0, `干画笔弹窗无横向/纵向溢出（${db.overflowX}/${db.overflowY}）`);
  check(db.pixels > 1300, `干画笔预览有图形（${db.pixels} px）`);
  await setInput('#art-dryBrush-length-num', '10');
  await setInput('#art-dryBrush-texture-num', '3');
  const dbFoot = await evaluate(`document.querySelector('.art-dryBrush .art-foot-note')?.textContent.trim()`);
  check(dbFoot === '干画笔 长度 10 · 纹理 3', `页脚「干画笔 长度 10 · 纹理 3」（${dbFoot}）`);
  await shot('b126-drybrush-dialog.png');
  await evaluate(`document.querySelector('.art-dryBrush .btn-primary').click()`);
  await sleep(1700);
  check((await evaluate(`document.querySelector('.toast')?.textContent || ''`)).includes('干画笔 细节 8 长度 10'), '干画笔应用提示带参数');
  await key('Escape', 27, 'Escape');
  await sleep(520);
  const dry = await stats();
  check(dry.white > base.white + 2500, `干画笔在实心里拉出干缝（${base.white} → ${dry.white} px）`);
  check(dry.ink < base.ink * 0.95, `干画笔吃掉一部分墨（${base.ink} → ${dry.ink} px）`);
  check(dry.runsRow >= 3, `干缝让横向扫描出现多段（${dry.runsRow} 段）`);
  check(dry.colors <= 700, `干画笔压阶没爆色（${dry.colors} 种）`);
  await shot('b126-drybrush-canvas.png');

  // ── 海报边缘
  await clearFx();
  await key('a', 65, 'KeyA', 2);
  await sleep(340);
  check(await openFx('艺术效果', '海报边缘'), '艺术效果 > 海报边缘… 能打开');
  await waitFor(`document.querySelectorAll('.art-posterEdges').length > 0`, 8000);
  await sleep(500);
  const pe = await dialogProbe('art-posterEdges', '#art-posterEdges-preview canvas');
  check(pe.title === '海报边缘', `弹窗标题「海报边缘」（${pe.title}）`);
  check((await evaluate(`document.querySelector('#art-posterEdges-thickness-num')?.value`)) === '3', '边缘厚度默认 3');
  check((await evaluate(`document.querySelector('#art-posterEdges-intensity-num')?.value`)) === '3', '边缘强度默认 3');
  check((await evaluate(`document.querySelector('#art-posterEdges-posterize-num')?.value`)) === '5', '色调分离默认 5');
  check(pe.overflowX === 0 && pe.overflowY <= 0, `海报边缘弹窗无横向/纵向溢出（${pe.overflowX}/${pe.overflowY}）`);
  check(pe.pixels > 1300, `海报边缘预览有图形（${pe.pixels} px）`);
  check(pe.colors < 900, `预览已被压色阶（${pe.colors} 种色）`);
  await setInput('#art-posterEdges-thickness-num', '10');
  await setInput('#art-posterEdges-intensity-num', '6');
  await setInput('#art-posterEdges-posterize-num', '0');
  const peFoot = await evaluate(`document.querySelector('.art-posterEdges .art-foot-note')?.textContent.trim()`);
  check(peFoot === '海报边缘 厚 10 · 2 色阶', `页脚「海报边缘 厚 10 · 2 色阶」（${peFoot}）`);
  await shot('b126-poster-dialog.png');
  await evaluate(`document.querySelector('.art-posterEdges .btn-primary').click()`);
  await sleep(1700);
  check((await evaluate(`document.querySelector('.toast')?.textContent || ''`)).includes('海报边缘 厚度 10'), '海报边缘应用提示带参数');
  await key('Escape', 27, 'Escape');
  await sleep(520);
  const poster = await stats();
  check(poster.colors <= base.colors + 2, `海报边缘把颜色压到极少数档（${poster.colors} 种）`);
  check(poster.dark > base.dark + 400, `边缘被描深（${base.dark} → ${poster.dark} px）`);
  check(poster.ink >= base.ink - 2, `外轮廓还在（${poster.ink} px）`);
  await shot('b126-poster-canvas.png');

  // ── 菜单回显（三行同时在「艺术效果」子菜单里）
  await key('a', 65, 'KeyA', 2);
  await sleep(340);
  await openMenu('效果');
  await clickItem('艺术效果');
  await sleep(360);
  const artLabels = await evaluate(`(() => [...document.querySelectorAll('.menu-sub .menu-item .menu-item-label')].map((x)=>x.textContent.trim()))()`);
  console.log('art submenu:', JSON.stringify(artLabels));
  const peEcho = artLabels.find((t) => t.startsWith('海报边缘 厚度')) || '';
  check(peEcho === '海报边缘 厚度 10 强度 6 色调分离 0', `海报边缘菜单回显（${peEcho}）`);
  check(!artLabels.some((t) => t.startsWith('水彩 细节')) && !artLabels.some((t) => t.startsWith('干画笔 长度')), '水彩/干画笔已被清掉、不回显');
  await evaluate(`document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
  await sleep(240);

  // ── 清除与撤销（回到上一状态：海报边缘）
  check((await clearFx()) !== 'none', '清除效果');
  const cleared = await stats();
  check(cleared.colors < 20 && Math.abs(cleared.ink - base.ink) < base.ink * 0.05, `清除后回到实心（${cleared.ink} px / ${cleared.colors} 种）`);
  await key('z', 90, 'KeyZ', 2);
  await sleep(1100);
  const undo = await stats();
  check(undo.dark >= poster.dark, `撤销让海报边缘回来（${undo.dark} px）`);

  check((await evaluate(`document.querySelectorAll('.win').length`)) === 0, '收尾 0 浮窗');
  check((await evaluate(`document.querySelectorAll('.modal-mask').length`)) === 0, '收尾 0 灰罩');
  check(errors.length === 0, `无运行时异常（${errors.length}）`);

  console.log(fails === 0 ? 'ALL PASS' : `FAILED ${fails}`);
  ws.close();
  clearTimeout(watchdog);
  process.exit(fails === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
