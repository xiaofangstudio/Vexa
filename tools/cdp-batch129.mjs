// 第一百二十九批验收：效果 > 艺术效果 > 底纹化 / 涂抹棒 / 霓虹灯光
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9958';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 艺术效果五验收超时'); process.exit(2); }, 340000);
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

  // ── 底纹化
  await key('a', 65, 'KeyA', 2);
  await sleep(340);
  check(await openFx('艺术效果', '底纹化'), '艺术效果 > 底纹化… 能打开');
  await waitFor(`document.querySelectorAll('.art-texturizer').length > 0`, 8000);
  await sleep(500);
  const tx = await dialogProbe('art-texturizer', '#art-texturizer-preview canvas');
  check(tx.title === '底纹化', `弹窗标题（${tx.title}）`);
  check(tx.sub === '应用到 1 个对象', `副标题写对象数（${tx.sub}）`);
  check((await evaluate(`document.querySelector('#art-texturizer-texture-num')?.value`)) === '2', '纹理默认 2');
  check((await evaluate(`document.querySelector('#art-texturizer-scaling-num')?.value`)) === '4', '缩放默认 4');
  check((await evaluate(`document.querySelector('#art-texturizer-relief-num')?.value`)) === '5', '浮雕默认 5');
  check(tx.overflowX === 0 && tx.overflowY <= 0, `弹窗无横向/纵向溢出（${tx.overflowX}/${tx.overflowY}）`);
  check(tx.pixels > 1300 && tx.colors > 60, `预览已经出纹理（${tx.pixels} px / ${tx.colors} 种）`);
  await setInput('#art-texturizer-texture-num', '4');
  await setInput('#art-texturizer-scaling-num', '10');
  await setInput('#art-texturizer-relief-num', '10');
  const txFoot = await evaluate(`document.querySelector('.art-texturizer .art-foot-note')?.textContent.trim()`);
  check(txFoot === '底纹化 砂岩 · 缩放 10', `页脚（${txFoot}）`);
  await shot('b129-texture-dialog.png');
  await evaluate(`document.querySelector('.art-texturizer .btn-primary').click()`);
  await sleep(900);
  const txToast = await evaluate(`(() => { const t=document.querySelector('.toast'); return t ? t.textContent.trim() : null; })()`);
  check(!!txToast && txToast.includes('底纹化 纹理 砂岩'), `应用提示带参数（${txToast}）`);
  await key('Escape', 27, 'Escape');
  await sleep(520);
  const roughTex = await stats();
  const sumBase = base.avg[0] + base.avg[1] + base.avg[2];
  const sumTex = roughTex.avg[0] + roughTex.avg[1] + roughTex.avg[2];
  check(roughTex.colors > base.colors + 50, `底纹化把色数打散（${base.colors} → ${roughTex.colors} 种）`);
  check(Math.abs(sumTex - sumBase) > 15, `浮雕把明暗压出来（${sumBase} → ${sumTex}）`);
  check(Math.abs(roughTex.ink - base.ink) < base.ink * 0.05, `底纹化没啃轮廓（${roughTex.ink} px）`);
  await shot('b129-texture-canvas.png');

  // ── 涂抹棒
  check((await clearFx()) !== 'none', '清除底纹化');
  await key('a', 65, 'KeyA', 2);
  await sleep(340);
  check(await openFx('艺术效果', '涂抹棒'), '艺术效果 > 涂抹棒… 能打开');
  await waitFor(`document.querySelectorAll('.art-smudgeStick').length > 0`, 8000);
  await sleep(500);
  const sm = await dialogProbe('art-smudgeStick', '#art-smudgeStick-preview canvas');
  check(sm.title === '涂抹棒', `弹窗标题（${sm.title}）`);
  check((await evaluate(`document.querySelector('#art-smudgeStick-strokeLength-num')?.value`)) === '6', '长度默认 6');
  check((await evaluate(`document.querySelector('#art-smudgeStick-highlight-num')?.value`)) === '4', '高光默认 4');
  check((await evaluate(`document.querySelector('#art-smudgeStick-intensity-num')?.value`)) === '6', '强度默认 6');
  check(sm.overflowX === 0 && sm.overflowY <= 0, `弹窗无横向/纵向溢出（${sm.overflowX}/${sm.overflowY}）`);
  check(sm.colors > 80, `预览已经拖出层次（${sm.colors} 种色）`);
  await setInput('#art-smudgeStick-strokeLength-num', '15');
  await setInput('#art-smudgeStick-highlight-num', '0');
  await setInput('#art-smudgeStick-intensity-num', '10');
  const smFoot = await evaluate(`document.querySelector('.art-smudgeStick .art-foot-note')?.textContent.trim()`);
  check(smFoot === '涂抹棒 15 长度 · 强度 10', `页脚（${smFoot}）`);
  await shot('b129-smudge-dialog.png');
  await evaluate(`document.querySelector('.art-smudgeStick .btn-primary').click()`);
  await sleep(900);
  await key('Escape', 27, 'Escape');
  await sleep(520);
  const smudge = await stats();
  check(smudge.colors > base.colors + 20, `涂抹棒把色数拖散（${base.colors} → ${smudge.colors} 种）`);
  check(smudge.center.join(',') !== base.center.join(','), `中心像素被拖动（${base.center.join(',')} → ${smudge.center.join(',')}）`);
  check(Math.abs(smudge.ink - base.ink) < base.ink * 0.05, `涂抹棒没啃轮廓（${smudge.ink} px）`);
  await shot('b129-smudge-canvas.png');

  // ── 霓虹灯光
  check((await clearFx()) !== 'none', '清除涂抹棒');
  await key('a', 65, 'KeyA', 2);
  await sleep(340);
  check(await openFx('艺术效果', '霓虹灯光'), '艺术效果 > 霓虹灯光… 能打开');
  await waitFor(`document.querySelectorAll('.art-neonGlow').length > 0`, 8000);
  await sleep(500);
  const ng = await dialogProbe('art-neonGlow', '#art-neonGlow-preview canvas');
  check(ng.title === '霓虹灯光', `弹窗标题（${ng.title}）`);
  check((await evaluate(`document.querySelector('#art-neonGlow-glowSize-num')?.value`)) === '8', '发光大小默认 8');
  check((await evaluate(`document.querySelector('#art-neonGlow-glowBright-num')?.value`)) === '6', '发光亮度默认 6');
  check((await evaluate(`document.querySelector('#art-neonGlow-hue-num')?.value`)) === '190', '色相默认 190');
  check(ng.overflowX === 0 && ng.overflowY <= 0, `弹窗无横向/纵向溢出（${ng.overflowX}/${ng.overflowY}）`);
  check(ng.colors > 100, `预览已经出辉光（${ng.colors} 种色）`);
  await setInput('#art-neonGlow-glowSize-num', '20');
  await setInput('#art-neonGlow-glowBright-num', '10');
  await setInput('#art-neonGlow-hue-num', '300');
  const ngFoot = await evaluate(`document.querySelector('.art-neonGlow .art-foot-note')?.textContent.trim()`);
  check(ngFoot === '霓虹灯光 20 大小 · 品红 300°', `页脚（${ngFoot}）`);
  await shot('b129-neon-dialog.png');
  await evaluate(`document.querySelector('.art-neonGlow .btn-primary').click()`);
  await sleep(900);
  await key('Escape', 27, 'Escape');
  await sleep(520);
  const neon = await stats();
  check(neon.ink > base.ink * 1.02, `辉光扩到轮廓外（${base.ink} → ${neon.ink} px）`);
  check(neon.colors > base.colors + 10, `辉光带进新颜色（${base.colors} → ${neon.colors} 种）`);
  await shot('b129-neon-canvas.png');

  // ── 菜单回显
  await key('a', 65, 'KeyA', 2);
  await sleep(340);
  await openMenu('效果');
  await clickItem('艺术效果');
  await sleep(360);
  const labels = await evaluate(`(() => [...document.querySelectorAll('.menu-sub .menu-item .menu-item-label')].map((x)=>x.textContent.trim()))()`);
  console.log('art submenu:', JSON.stringify(labels));
  check(labels.some((t) => t === '底纹化…') && labels.some((t) => t === '涂抹棒…') && labels.some((t) => t === '霓虹灯光…'), '三支入口都在');
  const ngEcho = labels.find((t) => t.startsWith('霓虹灯光 大小')) || '';
  check(ngEcho === '霓虹灯光 大小 20 亮度 10 品红 300°', `霓虹灯光回显（${ngEcho}）`);
  await evaluate(`document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
  await sleep(240);

  // ── 清除与撤销
  check((await clearFx()) !== 'none', '清除霓虹灯光');
  const cleared = await stats();
  check(cleared.colors < 20 && Math.abs(cleared.ink - base.ink) < base.ink * 0.05, `清除后回实心（${cleared.ink} px / ${cleared.colors} 种）`);
  await key('z', 90, 'KeyZ', 2);
  await sleep(1100);
  const undo = await stats();
  check(undo.ink > base.ink * 1.02, `撤销让辉光回来（${undo.ink} px）`);

  check((await evaluate(`document.querySelectorAll('.win').length`)) === 0, '收尾 0 浮窗');
  check((await evaluate(`document.querySelectorAll('.modal-mask').length`)) === 0, '收尾 0 灰罩');
  check(errors.length === 0, `无运行时异常（${errors.length}）`);

  console.log(fails === 0 ? 'ALL PASS' : `FAILED ${fails}`);
  ws.close();
  clearTimeout(watchdog);
  process.exit(fails === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
