// 第一百三十二批验收：Alt 从中心建形 / Alt 对称缩放 / 双击空白取消 / Esc 取消拖拽 / 方向键合并撤销 / 橡皮悬停笔刷圈 / 版本 1.3.2
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9962';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 132 超时'); process.exit(2); }, 340000);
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
    throw new Error('等待超时');
  };
  const shot = async (name) => {
    const res = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    fs.mkdirSync(outDir, { recursive: true });
    const path = outDir + '\\' + name; fs.writeFileSync(path, Buffer.from(res.data, 'base64'));
    console.log('screenshot', path, fs.statSync(path).size);
  };
  let fails = 0;
  const check = (cond, msg) => { if (cond) console.log('PASS', msg); else { fails++; console.log('FAIL', msg); } };
  const mouse = async (type, x, y, buttons = 0, modifiers = 0, clickCount = 1) => {
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount, modifiers });
    await sleep(45);
  };
  const click = async (x, y) => {
    await mouse('mouseMoved', x, y, 0);
    await mouse('mousePressed', x, y, 1);
    await mouse('mouseReleased', x, y, 0);
    await sleep(220);
  };
  const dblclick = async (x, y) => {
    await mouse('mouseMoved', x, y, 0);
    await mouse('mousePressed', x, y, 1, 0, 1);
    await mouse('mouseReleased', x, y, 0, 0, 1);
    await mouse('mousePressed', x, y, 1, 0, 2);
    await mouse('mouseReleased', x, y, 0, 0, 2);
    await sleep(320);
  };
  const drag = async (x1, y1, x2, y2, steps = 14, modifiers = 0) => {
    await mouse('mouseMoved', x1, y1, 0, modifiers);
    await mouse('mousePressed', x1, y1, 1, modifiers);
    for (let i = 1; i <= steps; i++) await mouse('mouseMoved', x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps, 1, modifiers);
    await mouse('mouseReleased', x2, y2, 0, modifiers);
    await sleep(340);
  };
  const key = async (keyName, vk, code, modifiers = 0) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await sleep(170);
  };
  const countText = () => evaluate("document.querySelector('.status-count')?.textContent.trim() ?? ''");
  const xf = () => evaluate("(() => { const s=document.querySelector('.cv-wrap').dataset.sel; return s?JSON.parse(s):{x:0,y:0,w:0,h:0}; })()");
  const view = () => evaluate("JSON.parse(document.querySelector('.cv-wrap').dataset.view || '{\"zoom\":1,\"panX\":0,\"panY\":0}')");

  await send('Runtime.enable');
  await waitFor("document.querySelectorAll('.create-actions .btn-primary').length > 0", 25000);
  await evaluate("document.querySelector('.create-actions .btn-primary').click()");
  await waitFor("document.querySelectorAll('.editor .cv-canvas').length > 0", 25000);
  await sleep(900);

  check((await evaluate("document.querySelector('.status-ver')?.textContent.trim()")) === 'Vexa 1.3.2', '状态栏版本 1.3.2');

  const bd = await evaluate("(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })()");
  const scr = (v, x, y) => [Math.round(bd.x + x * v.zoom + v.panX), Math.round(bd.y + y * v.zoom + v.panY)];
  const centerScr = async () => { const v = await view(); const b = await xf(); return scr(v, b.x + b.w / 2, b.y + b.h / 2); };
  const clearAll = async () => { await key('a', 65, 'KeyA', 2); await key('Delete', 46, 'Delete'); await sleep(300); };

  // ── 1. Alt 从中心建矩形：同起点对比，尺寸翻倍、中心左移半距
  const cpt = scr(await view(), 800, 800);
  await key('m', 77, 'KeyM');
  await drag(cpt[0], cpt[1], cpt[0] + 90, cpt[1] + 60, 12, 0);
  const nb = await xf(); console.log('VIEW', JSON.stringify(await view()), 'NB', JSON.stringify(nb));
  await clearAll();
  await key('m', 77, 'KeyM');
  await drag(cpt[0], cpt[1], cpt[0] + 90, cpt[1] + 60, 12, 1);
  const ab = await xf(); console.log('AB', JSON.stringify(ab));
  check(ab.w > nb.w * 1.8, 'Alt 矩形宽翻倍 ' + Math.round(nb.w) + '→' + Math.round(ab.w));
  check(ab.h > nb.h * 1.8, 'Alt 矩形高翻倍 ' + Math.round(nb.h) + '→' + Math.round(ab.h));
  check(Math.abs((ab.x + ab.w / 2) - (nb.x + nb.w / 2 - nb.w / 2)) <= 8, 'Alt 中心落在按下点');
  await shot('b132-alt-center.png');

  // ── 2. 双击空白：取消选择
  await clearAll();
  await key('m', 77, 'KeyM');
  const p1 = await view();
  await drag(...scr(p1, 300, 300), ...scr(p1, 500, 450));
  const drawn = await countText();
  check(drawn.includes('已选 1'), '矩形建后已选 1');
  await key('v', 86, 'KeyV');
  const blank = scr(await view(), 1200, 1000);
  await dblclick(blank[0], blank[1]);
  const st2 = await countText();
  check(!st2.includes('已选 1'), '双击空白取消选择 (' + st2 + ')');

  // ── 3. Esc 取消拖拽：位置回滚
  await click(...scr(await view(), 400, 375));
  check((await countText()).includes('已选 1'), '点选矩形');
  const beforeEsc = await xf();
  const start = await centerScr();
  await mouse('mouseMoved', start[0], start[1], 0);
  await mouse('mousePressed', start[0], start[1], 1);
  for (let i = 1; i <= 10; i++) await mouse('mouseMoved', start[0] + i * 7, start[1] + i * 5, 1);
  await key('Escape', 27, 'Escape');
  await mouse('mouseReleased', start[0] + 70, start[1] + 50, 0);
  await sleep(420);
  const afterEsc = await xf();
  check(Math.abs(afterEsc.x - beforeEsc.x) <= 1 && Math.abs(afterEsc.y - beforeEsc.y) <= 1, 'Esc 回滚位置 ' + Math.round(afterEsc.x - beforeEsc.x) + ',' + Math.round(afterEsc.y - beforeEsc.y));

  // ── 4. 方向键连按合并成一步撤销
  const beforeNudge = await xf();
  for (let i = 0; i < 8; i++) await key('ArrowRight', 39, 'ArrowRight');
  const nudged = await xf();
  check(nudged.x >= beforeNudge.x + 6, '方向键右移 ' + Math.round(nudged.x - beforeNudge.x) + ' 文档单位');
  await key('z', 90, 'KeyZ', 2);
  const undone = await xf(); console.log('NUDGE', beforeNudge.x, nudged.x, undone.x);
  check(Math.abs(undone.x - beforeNudge.x) <= 1, '连按后一次 Ctrl+Z 回到起点');

  // ── 5. Alt 对称缩放：绕中心双向展开
  await click(...scr(await view(), 400, 375));
  const beforeAlt = await xf();
  const v5 = await view();
  const c5x = beforeAlt.x + beforeAlt.w / 2, c5y = beforeAlt.y + beforeAlt.h / 2;
  const corner = scr(v5, beforeAlt.x + beforeAlt.w, beforeAlt.y + beforeAlt.h);
  const target = scr(v5, beforeAlt.x + beforeAlt.w * 0.8, beforeAlt.y + beforeAlt.h * 0.8);
  await drag(corner[0], corner[1], target[0], target[1], 10, 1);
  const afterAlt = await xf();
  check(Math.abs((afterAlt.x + afterAlt.w / 2) - c5x) <= 2 && Math.abs((afterAlt.y + afterAlt.h / 2) - c5y) <= 2, 'Alt 缩放中心不变');
  check(afterAlt.w < beforeAlt.w - 4 && afterAlt.h < beforeAlt.h - 4, 'Alt 四周同时收 ' + Math.round(beforeAlt.w) + '→' + Math.round(afterAlt.w));
  await shot('b132-alt-resize.png');

  // ── 6. 双击空白再次清空
  const blank2 = scr(await view(), 1250, 1050);
  await dblclick(blank2[0], blank2[1]);
  const st6 = await countText();
  check(!st6.includes('已选 1'), '双击空白再次清空选择');

  // ── 7. 橡皮悬停笔刷圈
  await key('e', 69, 'KeyE');
  await sleep(240);
  const hover = scr(await view(), 760, 900);
  await mouse('mouseMoved', hover[0], hover[1], 0);
  await sleep(260);
  await shot('b132-eraser-hover.png');
  const cursor = await evaluate("document.querySelector('.cv-wrap')?.style.cursor ?? ''");
  check(cursor.length > 0, '橡皮光标 ' + cursor);
  await key('v', 86, 'KeyV');

  // ── 8. 收尾
  await click(...scr(await view(), 400, 375));
  await shot('b132-final.png');
  check(errors.length === 0, '0 异常 ' + errors.slice(0, 2).join(' | '));
  const modal = await evaluate("document.querySelectorAll('.modal-mask').length");
  check(modal === 0, '0 灰罩弹窗');

  console.log(fails ? 'FAILED=' + fails : 'ALL PASS');
  if (fails) process.exitCode = 1;
  ws.close();
  clearTimeout(watchdog);
}
main().catch((e) => { console.error('ERR', e); process.exit(3); });
