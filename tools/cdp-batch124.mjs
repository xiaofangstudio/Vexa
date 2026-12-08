// 第一百二十四批验收：效果 > 模糊 > 径向模糊（弹窗、旋转拖影、缩放射线、菜单回显、清除与撤销）
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9953';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 径向模糊验收超时'); process.exit(2); }, 320000);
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

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 25000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 25000);
  await sleep(900);

  const bd = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })()`);
  const px = (ux, uy) => [Math.round(bd.x + bd.w * ux), Math.round(bd.y + bd.h * uy)];

  // 矩形：四个直角在旋转模糊下会被拉成弧，最能看出拖影
  await key('m', 77, 'KeyM');
  await drag(...px(0.33, 0.33), ...px(0.54, 0.55));
  await key('v', 86, 'KeyV');
  await sleep(300);
  await key('Escape', 27, 'Escape');
  await sleep(400);

  /** 只扫对象附近：墨色包围盒（拖影会往外长）、浅蓝过渡像素、抽样颜色数。 */
  const stats = () => evaluate(`(() => {
    const cv = document.querySelector('.cv-canvas');
    const c = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    const x0 = Math.round(w * 0.25), x1 = Math.round(w * 0.70), y0 = Math.round(h * 0.25), y1 = Math.round(h * 0.72);
    const d = c.getImageData(x0, y0, x1 - x0, y1 - y0).data;
    const W = x1 - x0, H = y1 - y0;
    let ink = 0, light = 0;
    let minX = 1e9, maxX = -1, minY = 1e9, maxY = -1;
    const colors = new Set();
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const r = d[i], g = d[i + 1], b = d[i + 2];
        const isInk = r < 238 || g < 238 || b < 238;
        if (isInk) {
          ink++;
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
          if (b > 195 && r > 90) light++;
        }
        if ((i / 4) % 9 === 0) colors.add(r + ',' + g + ',' + b);
      }
    }
    return { ink, light, colors: colors.size, bw: maxX - minX, bh: maxY - minY };
  })()`);

  const base = await stats();
  check(base.ink > 8000, `矩形已画出（${base.ink} px）`);
  check(base.light < 500, `实心没有浅蓝过渡（${base.light} px）`);
  check(base.colors < 16, `实心只有填充色（${base.colors} 种抽样色）`);

  await key('a', 65, 'KeyA', 2);
  await sleep(350);
  await openMenu('效果');
  check((await clickItem('模糊')) === 'ok', '打开「模糊」子菜单');
  await sleep(320);
  const sub = await evaluate(`(() => [...document.querySelectorAll('.menu-sub .menu-item .menu-item-label')].map((x)=>x.textContent.trim()))()`);
  check(sub.includes('高斯模糊…') && sub.includes('径向模糊…'), `模糊子菜单包含高斯与径向（${sub.join('/')}）`);
  check((await clickItem('径向模糊', '.menu-sub .menu-item')) === 'ok', '点「径向模糊…」');
  await waitFor(`document.querySelectorAll('.radial-win').length > 0`, 8000);
  await sleep(420);

  check((await evaluate(`document.querySelector('.radial-win .win-title')?.textContent.trim()`)) === '径向模糊', '弹窗标题「径向模糊」');
  check((await evaluate(`document.querySelector('.radial-win .win-sub')?.textContent.trim()`)) === '应用到 1 个对象', '副标题写对象数');
  check((await evaluate(`document.querySelector('#rb-amount-num')?.value`)) === '30', '数量默认 30');
  check((await evaluate(`document.querySelector('#rb-m-spin')?.getAttribute('aria-pressed')`)) === 'true', '默认方法是旋转');
  check((await evaluate(`document.querySelector('#rb-quality')?.value`)) === 'normal', '品质默认普通');
  check((await evaluate(`document.querySelectorAll('#rb-quality option').length`)) === 4, '品质四档');
  check((await evaluate(`document.querySelectorAll('.modal-mask').length`)) === 0, '没有灰罩');
  const ov = await evaluate(`(() => { const b=document.querySelector('.radial-win .win-body'); return b ? b.scrollWidth - b.clientWidth : -1; })()`);
  check(ov === 0, `弹窗无横向溢出（${ov}）`);
  const pv = await evaluate(`(() => { const cv=document.querySelector('#rb-preview canvas'); if(!cv) return -1; const c=cv.getContext('2d'); const d=c.getImageData(0,0,cv.width,cv.height).data; let n=0; for(let i=0;i<d.length;i+=4){ if(d[i]<230||d[i+2]<230) n++; } return n; })()`);
  check(pv > 2000, `预览画出了模糊后的图形（${pv} px）`);

  await setInput('#rb-amount-num', '60');
  check((await evaluate(`document.querySelector('#rb-amount')?.value`)) === '60', '数量数值同步到滑块');
  check((await evaluate(`document.querySelector('.radial-win .radial-foot-note')?.textContent.trim()`)) === '径向模糊 旋转 60%', '页脚「径向模糊 旋转 60%」');
  await evaluate(`document.querySelector('#rb-m-zoom').click()`);
  await sleep(300);
  check((await evaluate(`document.querySelector('#rb-m-zoom')?.getAttribute('aria-pressed')`)) === 'true', '切到缩放后按钮选中');
  check((await evaluate(`document.querySelector('.radial-win .radial-foot-note')?.textContent.trim()`)) === '径向模糊 缩放 60%', '页脚跟着变缩放');
  await setSelect('#rb-quality', 'good');
  await evaluate(`document.querySelector('#rb-m-spin').click()`);
  await sleep(300);
  await shot('b124-radial-dialog.png');

  await evaluate(`document.querySelector('.radial-win .btn-primary').click()`);
  await sleep(1600);
  const toast = await evaluate(`document.querySelector('.toast')?.textContent || ''`);
  check(toast.includes('径向模糊') && toast.includes('60'), `应用提示（${toast}）`);
  await key('Escape', 27, 'Escape');
  await sleep(500);

  const spin = await stats();
  check(spin.bw > base.bw + 6 || spin.bh > base.bh + 6, `旋转模糊把图形拖出边界（${base.bw}×${base.bh} → ${spin.bw}×${spin.bh}）`);
  check(spin.light > base.light + 1500, `边缘出现浅色拖影（${base.light} → ${spin.light} px）`);
  check(spin.colors > base.colors * 4, `过渡色变多（${base.colors} → ${spin.colors}）`);

  // 缩放：射线往外拖，包围盒再长一截
  await key('a', 65, 'KeyA', 2);
  await sleep(300);
  await openMenu('效果');
  await clickItem('模糊');
  await sleep(320);
  await clickItem('径向模糊', '.menu-sub .menu-item');
  await waitFor(`document.querySelectorAll('.radial-win').length > 0`, 8000);
  check((await evaluate(`document.querySelector('#rb-amount-num')?.value`)) === '60', '重开回填 60');
  check((await evaluate(`document.querySelector('#rb-quality')?.value`)) === 'good', '重开回填品质「好」');
  await setInput('#rb-amount-num', '100');
  await evaluate(`document.querySelector('#rb-m-zoom').click()`);
  await sleep(300);
  await evaluate(`document.querySelector('.radial-win .btn-primary').click()`);
  await sleep(1800);
  await key('Escape', 27, 'Escape');
  await sleep(500);
  const zoom = await stats();
  check(zoom.bw > spin.bw - 4 && zoom.bh >= spin.bh - 4, `缩放模糊边界不小（${spin.bw}×${spin.bh} → ${zoom.bw}×${zoom.bh}）`);
  check(zoom.light > spin.light * 0.8, `缩放保留浅色射线（${spin.light} → ${zoom.light} px）`);
  await shot('b124-radial-canvas.png');

  // 菜单回显
  await key('a', 65, 'KeyA', 2);
  await sleep(300);
  await openMenu('效果');
  await clickItem('模糊');
  await sleep(320);
  const nowLine = await evaluate(`(() => [...document.querySelectorAll('.menu-sub .menu-item .menu-item-label')].map((x)=>x.textContent.trim()).find((t)=>t.startsWith('径向模糊 缩放')||t.startsWith('径向模糊 旋转')) || '')()`);
  check(nowLine === '径向模糊 缩放 数量 100 品质 好', `菜单回显当前参数（${nowLine}）`);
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
  check(Math.abs(cleared.bw - base.bw) <= 6 && Math.abs(cleared.bh - base.bh) <= 6, `清除后回到原边界（${cleared.bw}×${cleared.bh} vs ${base.bw}×${base.bh}）`);
  check(cleared.light < base.light + 500, `清除后没有拖影（${cleared.light} px）`);
  await key('z', 90, 'KeyZ', 2);
  await sleep(1000);
  const back = await stats();
  check(back.light > base.light + 1500, `撤销后拖影回来（${back.light} px）`);

  check((await evaluate(`document.querySelectorAll('.win').length`)) === 0, '收尾 0 浮窗');
  check(errors.length === 0, `无运行时异常（${errors.length}）`);

  console.log(fails === 0 ? 'ALL PASS' : `FAILED ${fails}`);
  ws.close();
  clearTimeout(watchdog);
  process.exit(fails === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
