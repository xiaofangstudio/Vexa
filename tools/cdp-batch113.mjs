// 第一百一十三批验收：对象 > 路径 > 简化…（精度/角度滑杆、实时计数、应用）
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9916';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 简化验收超时'); process.exit(2); }, 260000);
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
  const mouse = async (type, x, y, buttons = 0) => {
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1 });
    await sleep(45);
  };
  const drag = async (x1, y1, x2, y2, steps = 12) => {
    await mouse('mouseMoved', x1, y1, 0);
    await mouse('mousePressed', x1, y1, 1);
    for (let i = 1; i <= steps; i++) await mouse('mouseMoved', x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps, 1);
    await mouse('mouseReleased', x2, y2, 0);
    await sleep(320);
  };
  const key = async (keyName, vk, code, modifiers = 0) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await sleep(90);
  };
  const openMenu = async (label) => {
    await evaluate(`document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
    await sleep(160);
    const hit = await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find((x)=>x.textContent.trim()==='${label}'); if(!b) return false; b.click(); return true; })()`);
    await sleep(280);
    return hit && (await evaluate(`document.querySelectorAll('.menu-pop').length > 0`));
  };
  const clickItem = async (prefix, scope = '.menu-pop:not(.menu-sub) .menu-item') => {
    const hit = await evaluate(`(() => { const it=[...document.querySelectorAll('${scope}')].find((x)=>(x.querySelector('.menu-item-label')?.textContent||'').trim().startsWith('${prefix}')); if(!it) return 'none'; const dis=it.disabled; it.click(); return dis ? 'disabled' : 'ok'; })()`);
    await sleep(420);
    return hit;
  };
  const dlg = () => evaluate(`(() => { const w=document.querySelector('.simplify-win'); if(!w) return null; const r=w.getBoundingClientRect(); return { w:Math.round(r.width), wins:document.querySelectorAll('.win').length, masks:document.querySelectorAll('.modal-mask').length, title:(w.querySelector('.win-title')?.textContent||'').trim(), sub:(w.querySelector('.win-sub')?.textContent||'').trim(), count:(w.querySelector('#sd-count')?.textContent||'').trim(), prec:(w.querySelector('#sd-precision-val')?.textContent||'').trim(), ang:(w.querySelector('#sd-angle-val')?.textContent||'').trim(), applyDisabled: !!w.querySelector('.sd-foot-btns .btn-primary')?.disabled, note:(w.querySelector('#sd-note')?.textContent||'').trim() }; })()`);
  const setRange = async (sel, v) => evaluate(`(() => { const el=document.querySelector('${sel}'); if(!el) return false; const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(el,'${v}'); el.dispatchEvent(new Event('input',{bubbles:true})); return true; })()`);
  const anchorsOfSelected = () => evaluate(`(() => { const m = document.body.innerText.match(/锚点\\s*(\\d+)/); return m ? Number(m[1]) : -1; })()`);

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 25000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 25000);
  await sleep(900);

  const bd = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })()`);
  const px = (ux, uy) => [Math.round(bd.x + bd.w * ux), Math.round(bd.y + bd.h * uy)];
  await key('m', 77, 'KeyM');
  await drag(...px(0.34, 0.34), ...px(0.52, 0.52));
  await key('v', 86, 'KeyV');
  await sleep(300);

  // 用「添加锚点」把 4 个锚点翻三次到 32
  for (let i = 0; i < 3; i++) {
    await openMenu('对象');
    check((await clickItem('添加锚点')) === 'ok', `第 ${i + 1} 次添加锚点`);
    await sleep(160);
  }

  // 打开 简化…
  await openMenu('对象');
  check((await clickItem('简化')) === 'ok', '打开「简化」子菜单');
  await sleep(320);
  check(await evaluate(`document.querySelectorAll('.menu-sub .menu-item').length >= 4`), '子菜单有简化预设与「简化…」');
  check((await clickItem('简化…', '.menu-sub .menu-item')) === 'ok', '点「简化…」');
  await sleep(550);

  const d0 = await dlg();
  check(!!d0, '浮窗出现');
  check(d0.w === 380, `宽 380（${d0?.w}）`);
  check(d0.masks === 0 && d0.wins === 1, '无遮罩、单窗');
  check(d0.title === '简化路径', `标题（${d0?.title}）`);
  check(d0.sub === '1 条路径', `副标题（${d0?.sub}）`);
  check(d0.count === '锚点 32 → 4，省 28 个', `实时计数（${d0?.count}）`);
  check(d0.prec === '7%', `默认精度 7%（${d0?.prec}）`);
  check(d0.ang === '0°', '默认角度 0°');
  check(!d0.applyDisabled, '有可省锚点时按钮可用');
  check(d0.note.includes('只处理选中的路径'), '注释说明范围');
  await shot('b113-simplify-dialog.png');

  // 精度拉满 → 仍然只到 4（矩形角点是必需的）
  check(await setRange('#sd-precision', '100'), '精度拉到 100%');
  await sleep(300);
  const d1 = await dlg();
  check(d1.count.startsWith('锚点 32 → 4'), `拉满后仍保留 4 个角点（${d1?.count}）`);
  check(d1.prec === '100%', `精度读数（${d1?.prec}）`);

  // 角度阈值
  check(await setRange('#sd-angle', '120'), '角度阈值拉到 120°');
  await sleep(300);
  const d2 = await dlg();
  check(d2.ang === '120°', `角度读数（${d2?.ang}）`);
  check(d2.count.startsWith('锚点 32 → 4'), `角度条件不再多丢（${d2?.count}）`);
  check(d2.note.includes('角度 120°'), '注释里写出角度');

  // 应用
  await evaluate(`document.querySelector('.simplify-win .sd-foot-btns .btn-primary')?.click()`);
  await sleep(700);
  check(!(await dlg()), '应用后浮窗关闭');
  const toast = await evaluate(`document.querySelector('.toast')?.textContent || ''`);
  check(toast.includes('已简化'), `提示「${toast}」`);
  check(await evaluate(`/\u5df2\u9009\\s*1/.test(document.body.innerText)`), '对象仍处于选中');

  // 再开：已经很精简
  await openMenu('对象');
  await clickItem('简化');
  await sleep(300);
  await clickItem('简化…', '.menu-sub .menu-item');
  await sleep(500);
  const d3 = await dlg();
  check(d3.count === '锚点 4 → 4，已经很精简', `再开时提示已精简（${d3?.count}）`);
  check(d3.applyDisabled, '没有可省锚点时按钮禁用');
  await key('Escape', 27, 'Escape');
  await sleep(400);
  check(!(await dlg()), 'Esc 关窗');
  check((await evaluate(`document.querySelectorAll('.win').length`)) === 0, '收尾 0 浮窗');
  check(errors.length === 0, `无运行时异常（${errors.length}）`);

  console.log(fails === 0 ? 'ALL PASS' : `FAILED ${fails}`);
  ws.close();
  clearTimeout(watchdog);
  process.exit(fails === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
