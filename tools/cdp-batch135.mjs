// 第一百三十五批验收：键入落值（乱码 / 清空回退、越界夹紧、带单位、全角、Esc 撤销）+ Alt 精调 + 版本 1.3.5
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9966';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 135 超时'); process.exit(2); }, 300000);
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
    while (Date.now() < end) { if (await evaluate(expression)) return true; await sleep(220); }
    throw new Error('等待超时: ' + expression);
  };
  const shot = async (name) => {
    const res = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    fs.mkdirSync(outDir, { recursive: true });
    const path = outDir + '\\' + name; fs.writeFileSync(path, Buffer.from(res.data, 'base64'));
    console.log('screenshot', path, fs.statSync(path).size);
  };
  let fails = 0;
  const check = (cond, msg, extra = '') => { if (cond) console.log('PASS', msg); else { fails++; console.log('FAIL', msg, extra); } };
  const mouse = async (type, x, y, buttons = 0, modifiers = 0) => {
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1, modifiers });
    await sleep(45);
  };
  const click = async (x, y) => {
    await mouse('mouseMoved', x, y, 0);
    await mouse('mousePressed', x, y, 1);
    await mouse('mouseReleased', x, y, 0);
    await sleep(200);
  };
  const drag = async (x1, y1, x2, y2, steps = 12, modifiers = 0) => {
    await mouse('mouseMoved', x1, y1, 0, modifiers);
    await mouse('mousePressed', x1, y1, 1, modifiers);
    for (let i = 1; i <= steps; i++) await mouse('mouseMoved', x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps, 1, modifiers);
    await mouse('mouseReleased', x2, y2, 0, modifiers);
    await sleep(280);
  };
  const key = async (keyName, vk, code, modifiers = 0) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await sleep(160);
  };
  const view = () => evaluate("JSON.parse(document.querySelector('.cv-wrap').dataset.view || '{\"zoom\":1,\"panX\":0,\"panY\":0}')");
  const F = `document.getElementById('sc-angle-num')`;
  const fv = () => evaluate(`(() => { const i=${F}; return i ? i.value : ''; })()`);
  const fbox = () => evaluate(`(() => { const i=${F}; if(!i) return null; const r=i.getBoundingClientRect(); return { x: Math.round(r.x+r.width/2), y: Math.round(r.y+r.height/2), w: Math.round(r.width) }; })()`);
  const typeInto = async (text) => { await send('Input.insertText', { text }); await sleep(170); };
  const refocus = async () => {
    const b = await fbox();
    await click(b.x, b.y);
    return b;
  };

  await send('Runtime.enable');
  await waitFor("document.querySelectorAll('.create-actions .btn-primary').length > 0", 25000);
  await evaluate("document.querySelector('.create-actions .btn-primary').click()");
  await waitFor("document.querySelectorAll('.editor .cv-canvas').length > 0", 25000);
  await sleep(700);
  check((await evaluate("document.querySelector('.status-ver')?.textContent.trim()")) === 'Vexa 1.3.5', '状态栏版本 1.3.5');

  const bd = await evaluate("(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })()");
  const scr = (v, x, y) => [Math.round(bd.x + x * v.zoom + v.panX), Math.round(bd.y + y * v.zoom + v.panY)];
  await key('m', 77, 'KeyM');
  const p = await view();
  await drag(...scr(p, 400, 300), ...scr(p, 880, 600));
  await key('v', 86, 'KeyV');
  check((await evaluate("document.querySelector('.status-count')?.textContent || ''")).includes('已选 1'), '矩形已选中');

  // 打开 效果 > 风格化 > 涂抹
  await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find(x=>x.textContent.trim()==='效果'); b.click(); })()`);
  await waitFor("document.querySelectorAll('.menu-pop').length > 0", 8000);
  await sleep(260);
  for (let i = 0; i < 3; i++) {
    await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item')].find(x=>x.querySelector('.menu-item-label')?.textContent.trim()==='风格化'); if(it) it.click(); })()`);
    await sleep(300);
    if ((await evaluate("document.querySelectorAll('.menu-sub .menu-item').length")) > 0) break;
  }
  await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-sub .menu-item')].find(x=>x.querySelector('.menu-item-label')?.textContent.trim().startsWith('涂抹')); if(it) it.click(); })()`);
  await waitFor(`${F} !== null`, 12000);
  await sleep(420);

  // 1 键入 45 回车
  let b = await refocus();
  await typeInto('45');
  await key('Tab', 9, 'Tab');
  check((await fv()) === '45', '键入 45 离焦落值 ' + (await fv()));
  await shot('b135-typed.png');

  // 2 乱码拦下 + 回车回退
  await refocus();
  await typeInto('abc');
  check((await fv()) === '' || (await fv()) === '45', '乱码字符被拦下 ' + JSON.stringify(await fv()));
  await key('Tab', 9, 'Tab');
  check((await fv()) === '45', '乱码离焦回退到 45 ' + (await fv()));

  // 3 清空回退
  await refocus();
  await key('Delete', 46, 'Delete');
  await sleep(120);
  await key('Tab', 9, 'Tab');
  check((await fv()) === '45', '清空后回退到 45 ' + (await fv()));

  // 4 越界夹紧
  await refocus();
  await typeInto('999');
  await key('Tab', 9, 'Tab');
  check((await fv()) === '180', '999 夹到上界 180 ' + (await fv()));

  // 5 带单位
  await refocus();
  await typeInto('30°');
  await key('Tab', 9, 'Tab');
  check((await fv()) === '30', '带单位 30° 解析为 30 ' + (await fv()));

  // 6 全角数字
  await refocus();
  await typeInto('１２');
  await key('Tab', 9, 'Tab');
  check((await fv()) === '12', '全角 １２ 解析为 12 ' + (await fv()));

  // 7 Esc 撤销键入
  await refocus();
  await typeInto('66');
  await key('Escape', 27, 'Escape');
  check((await fv()) === '12', 'Esc 撤销键入回到 12 ' + (await fv()));

  // 8 Alt 精调：40px 只走约 4
  await evaluate(`(() => { const i=${F}; i.blur(); })()`);
  const beforeAlt = Number(await fv());
  b = await fbox();
  await drag(b.x, b.y, b.x + 40, b.y, 10, 1);
  const afterAlt = Number(await fv());
  check(afterAlt - beforeAlt >= 2 && afterAlt - beforeAlt <= 6, 'Alt 拖 40px 只走约 4 ' + beforeAlt + '→' + afterAlt);
  await shot('b135-alt-fine.png');

  // 9 普通拖动 40px 走 40
  await evaluate(`(() => { const i=${F}; i.blur(); })()`);
  const beforePlain = Number(await fv());
  b = await fbox();
  await drag(b.x - 30, b.y, b.x + 10, b.y, 10, 0);
  const afterPlain = Number(await fv());
  check(Math.abs((afterPlain - beforePlain) - 40) <= 3, '普通右拖 40px 走 40 ' + beforePlain + '→' + afterPlain);

  // 10 关闭弹窗
  await evaluate("document.querySelector('.win-close')?.click()");
  await waitFor("document.querySelectorAll('.win').length === 0", 8000);
  await sleep(350);
  check(true, '弹窗可关闭');
  check(errors.length === 0, '无运行时异常', errors.slice(0, 2).join(' | '));
  await shot('b135-final.png');
  console.log(`\nFAILED=${fails}`);
  clearTimeout(watchdog);
  ws.close();
  process.exit(fails === 0 ? 0 : 1);
}

main().catch((e) => { console.error('FATAL', e); process.exit(1); });
