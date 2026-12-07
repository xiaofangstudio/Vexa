// 第一百二十三批验收：效果 > 像素化 > 彩色半调（弹窗、四印版网点、白纸间隙、半径与角度、菜单回显、清除与撤销）
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9952';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 彩色半调验收超时'); process.exit(2); }, 300000);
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
  await key('Escape', 27, 'Escape');
  await sleep(400);

  /** 只扫椭圆正中一块：白纸占比（网点之间的空隙）、中线墨段数、抽样颜色数、青 / 洋红 / 黄 / 黑墨点。 */
  const stats = () => evaluate(`(() => {
    const cv = document.querySelector('.cv-canvas');
    const c = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    const x0 = Math.round(w * 0.33), x1 = Math.round(w * 0.55), y0 = Math.round(h * 0.38), y1 = Math.round(h * 0.56);
    const d = c.getImageData(x0, y0, x1 - x0, y1 - y0).data;
    const W = x1 - x0, H = y1 - y0;
    let paper = 0, ink = 0, cyan = 0, magenta = 0, yellow = 0, dark = 0;
    const colors = new Set();
    let midRuns = 0;
    const midY = Math.floor(H / 2);
    for (let y = 0; y < H; y++) {
      let inRun = false;
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const r = d[i], g = d[i + 1], b = d[i + 2];
        const isPaper = r > 232 && g > 232 && b > 232;
        if (isPaper) { paper++; inRun = false; }
        else {
          ink++;
          if (r < 90 && g > 150 && b > 150) cyan++;
          else if (r > 150 && g < 90 && b > 150) magenta++;
          else if (r > 200 && g > 190 && b < 100) yellow++;
          else if (r < 70 && g < 70 && b < 70) dark++;
          if (!inRun) { if (y === midY) midRuns++; inRun = true; }
        }
        if ((i / 4) % 7 === 0) colors.add(r + ',' + g + ',' + b);
      }
    }
    return { paper, ink, paperRatio: paper / (paper + ink), cyan, magenta, yellow, dark, colors: colors.size, midRuns, w: W, h: H };
  })()`);

  const base = await stats();
  check(base.ink > 4000, `椭圆正中是实心填充（${base.ink} px）`);
  check(base.paperRatio < 0.02, `实心没有白纸空隙（${(base.paperRatio * 100).toFixed(1)}%）`);
  check(base.colors < 20, `实心只有填充色（${base.colors} 种抽样色）`);

  await key('a', 65, 'KeyA', 2);
  await sleep(350);
  await openMenu('效果');
  check((await clickItem('像素化')) === 'ok', '打开「像素化」子菜单');
  await sleep(320);
  const sub = await evaluate(`(() => [...document.querySelectorAll('.menu-sub .menu-item .menu-item-label')].map((x)=>x.textContent.trim()))()`);
  check(sub.includes('彩色半调…'), `子菜单有「彩色半调…」（${sub.join('/')}）`);
  check((await clickItem('彩色半调', '.menu-sub .menu-item')) === 'ok', '点「彩色半调…」');
  await waitFor(`document.querySelectorAll('.halftone-win').length > 0`, 8000);
  await sleep(420);

  check((await evaluate(`document.querySelector('.halftone-win .win-title')?.textContent.trim()`)) === '彩色半调', '弹窗标题「彩色半调」');
  check((await evaluate(`document.querySelector('.halftone-win .win-sub')?.textContent.trim()`)) === '应用到 1 个对象', '副标题写对象数');
  check((await evaluate(`document.querySelector('#ht-radius-num')?.value`)) === '12', '最大半径默认 12');
  const angles = await evaluate(`(() => [0,1,2,3].map((i)=>document.querySelector('#ht-a'+i)?.value))()`);
  check(String(angles) === '15,75,0,45', `四块印版默认角度 15/75/0/45（${angles.join('/')}）`);
  check((await evaluate(`document.querySelectorAll('#ht-preview .ht-plate').length`)) === 4, '预览有四层印版');
  check((await evaluate(`(() => [...document.querySelectorAll('#ht-preview .ht-plate')].every((el)=>getComputedStyle(el).mixBlendMode==='multiply'))()`)), '预览印版是乘算叠色');
  check((await evaluate(`document.querySelectorAll('.modal-mask').length`)) === 0, '没有灰罩');
  const ov = await evaluate(`(() => { const b=document.querySelector('.halftone-win .win-body'); return b ? b.scrollWidth - b.clientWidth : -1; })()`);
  check(ov === 0, `弹窗无横向溢出（${ov}）`);

  await setInput('#ht-radius-num', '28');
  check((await evaluate(`document.querySelector('#ht-radius')?.value`)) === '28', '半径数值同步到滑块');
  check((await evaluate(`document.querySelector('.halftone-win .halftone-foot-note')?.textContent.trim()`)) === '彩色半调 28px', '页脚「彩色半调 28px」');
  await setInput('#ht-a0', '60');
  check((await evaluate(`document.querySelector('.halftone-win .halftone-foot-note')?.textContent.trim()`)) === '彩色半调 28px', '改角度不改半径文案');
  check((await evaluate(`(() => { const el=document.querySelector('#ht-preview .ht-plate'); return el ? el.style.transform : ''; })()`)).includes('60'), '预览第一块印版跟着转到 60°');
  await setInput('#ht-a0', '15');
  await shot('b123-halftone-dialog.png');

  await evaluate(`document.querySelector('.halftone-win .btn-primary').click()`);
  await sleep(1400);
  const toast = await evaluate(`document.querySelector('.toast')?.textContent || ''`);
  check(toast.includes('彩色半调') && toast.includes('28'), `应用提示（${toast}）`);
  await key('Escape', 27, 'Escape');
  await sleep(500);

  const after = await stats();
  check(after.paperRatio > 0.1, `网点之间露白纸（${(after.paperRatio * 100).toFixed(1)}%）`);
  check(after.cyan > 500, `青版有墨点（${after.cyan} px）`);
  check(after.magenta > 500, `洋红版有墨点（${after.magenta} px）`);
  check(after.colors > base.colors * 5, `网点边缘多出过渡色（${base.colors} → ${after.colors}）`);
  check(after.midRuns >= 3, `中线是一串网点（${after.midRuns} 段）`);

  // 半径改小：网点更密，中线上的网点段数变多
  await key('a', 65, 'KeyA', 2);
  await sleep(300);
  await openMenu('效果');
  await clickItem('像素化');
  await sleep(320);
  await clickItem('彩色半调', '.menu-sub .menu-item');
  await waitFor(`document.querySelectorAll('.halftone-win').length > 0`, 8000);
  check((await evaluate(`document.querySelector('#ht-radius-num')?.value`)) === '28', '重开回填 28');
  await setInput('#ht-radius-num', '7');
  await evaluate(`document.querySelector('.halftone-win .btn-primary').click()`);
  await sleep(1400);
  await key('Escape', 27, 'Escape');
  await sleep(400);
  const dense = await stats();
  check(dense.midRuns > after.midRuns * 1.5, `半径越小网点越密（${after.midRuns} → ${dense.midRuns} 段）`);
  check(dense.cyan > 200, `细网点仍有青墨（${dense.cyan} px）`);
  await shot('b123-halftone-canvas.png');

  // 菜单回显
  await key('a', 65, 'KeyA', 2);
  await sleep(300);
  await openMenu('效果');
  await clickItem('像素化');
  await sleep(320);
  const nowLine = await evaluate(`(() => [...document.querySelectorAll('.menu-sub .menu-item .menu-item-label')].map((x)=>x.textContent.trim()).find((t)=>t.startsWith('彩色半调 半径')) || '')()`);
  check(nowLine.startsWith('彩色半调 半径 7 角度 15/75/0/45'), `菜单回显当前参数（${nowLine}）`);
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
  check(cleared.paperRatio < 0.02 && cleared.midRuns === 1, `清除后回到实心（白纸 ${(cleared.paperRatio * 100).toFixed(1)}%，${cleared.midRuns} 段）`);
  await key('z', 90, 'KeyZ', 2);
  await sleep(900);
  const back = await stats();
  check(back.paperRatio > cleared.paperRatio + 0.02 && back.midRuns > 2, `撤销后网点回来（白纸 ${(cleared.paperRatio * 100).toFixed(1)}% → ${(back.paperRatio * 100).toFixed(1)}%，${back.midRuns} 段）`);

  check((await evaluate(`document.querySelectorAll('.win').length`)) === 0, '收尾 0 浮窗');
  check(errors.length === 0, `无运行时异常（${errors.length}）`);

  console.log(fails === 0 ? 'ALL PASS' : `FAILED ${fails}`);
  ws.close();
  clearTimeout(watchdog);
  process.exit(fails === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
