// 第一百一十二批验收：选择 > 查找…（按类型 / 名称 / 颜色 / 尺寸筛，点结果选中）
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9914';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 查找验收超时'); process.exit(2); }, 260000);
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
  const clickItem = async (prefix) => {
    const hit = await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item')].find((x)=>(x.querySelector('.menu-item-label')?.textContent||'').trim().startsWith('${prefix}')); if(!it) return 'none'; const dis=it.disabled; it.click(); return dis ? 'disabled' : 'ok'; })()`);
    await sleep(420);
    return hit;
  };
  const win = () => evaluate(`(() => { const w=document.querySelector('.find-win'); if(!w) return null; const r=w.getBoundingClientRect(); const list=w.querySelector('.fd-list'); const form=w.querySelector('.fd-form'); return { w:Math.round(r.width), wins:document.querySelectorAll('.win').length, masks:document.querySelectorAll('.modal-mask').length, title:(w.querySelector('.win-title')?.textContent||'').trim(), sub:(w.querySelector('.win-sub')?.textContent||'').trim(), rows:w.querySelectorAll('.fd-row').length, listOv: list ? list.scrollWidth - list.clientWidth : -1, formOv: form ? form.scrollWidth - form.clientWidth : -1, empty:(w.querySelector('#fd-empty')?.textContent||'').trim(), foot:(w.querySelector('.fd-foot')?.textContent||'').trim() }; })()`);
  const setText = async (sel, v) => evaluate(`(() => { const el=document.querySelector('${sel}'); if(!el) return false; const set=Object.getOwnPropertyDescriptor(el.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype,'value').set; set.call(el,'${v}'); el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true})); return true; })()`);
  const rows = () => evaluate(`[...document.querySelectorAll('.find-win .fd-row')].map((x)=>({ id:x.dataset.id, text:x.textContent.trim() }))`);
  const status = () => evaluate(`(document.querySelector('.status-count')?.textContent || document.body.innerText.match(/已选[^\n]*/)?.[0] || '').trim()`);
  const selectedCount = () => evaluate(`(() => { const m = document.body.innerText.match(/已选\\s*(\\d+)/); return m ? Number(m[1]) : -1; })()`);

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 25000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 25000);
  await sleep(900);

  const bd = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })()`);
  const px = (ux, uy) => [Math.round(bd.x + bd.w * ux), Math.round(bd.y + bd.h * uy)];
  await key('m', 77, 'KeyM');
  await drag(...px(0.28, 0.3), ...px(0.44, 0.46));
  await key('l', 76, 'KeyL');
  await drag(...px(0.55, 0.32), ...px(0.66, 0.42));
  await key('v', 86, 'KeyV');
  await sleep(300);

  // 菜单入口
  check(await openMenu('选择'), '选择菜单可开');
  check((await evaluate(`[...document.querySelectorAll('.menu-pop .menu-item-label')].some((x)=>x.textContent.trim()==='查找…')`)), '有「查找…」');
  check((await clickItem('查找…')) === 'ok', '点开查找');
  await sleep(600);

  const w0 = await win();
  check(!!w0, '浮窗出现');
  check(w0.w === 440, `宽 440（${w0?.w}）`);
  check(w0.masks === 0 && w0.wins === 1, '无遮罩、单窗');
  check(w0.title === '查找对象', `标题（${w0?.title}）`);
  check(w0.rows === 2, `默认列出 2 个对象（${w0?.rows}）`);
  check(w0.listOv <= 0 && w0.formOv <= 0, `无横向溢出（${w0?.listOv}/${w0?.formOv}）`);
  check(w0.foot.includes('跳过隐藏'), '页脚写条件摘要');

  const r0 = await rows();
  check(r0.every((r) => /矩形|椭圆/.test(r.text)), `行里是矩形与椭圆（${r0.map((r) => r.text).join(' / ')}）`);

  // 按名称
  check(await setText('#fd-name', '椭圆'), '输入名称「椭圆」');
  await sleep(320);
  const w1 = await win();
  check(w1.rows === 1, `名称过滤剩 1 条（${w1?.rows}）`);
  check(w1.sub === '1 个匹配', `副标题 1 个匹配（${w1?.sub}）`);
  check((await rows())[0].text.includes('椭圆'), '留下的是椭圆');

  // 按类型
  await setText('#fd-name', '');
  check(await setText('#fd-kind', 'text'), '类型切到文字');
  await sleep(320);
  const w2 = await win();
  check(w2.rows === 0, `文字类型 0 条（${w2?.rows}）`);
  check(w2.empty === '没有符合条件的对象', `空态文案（${w2?.empty}）`);
  check(await setText('#fd-kind', 'any'), '类型切回任意');
  await sleep(280);
  await shot('b112-find-dialog.png');

  // 按尺寸
  check(await setText('#fd-minw', '500'), '宽 ≥ 500');
  await sleep(320);
  const w3 = await win();
  check(w3.rows === 0, `大宽过滤 0 条（${w3?.rows}）`);
  check(await setText('#fd-minw', ''), '清掉宽度条件');
  await sleep(300);

  // 全部选中
  const w4 = await win();
  check(w4.rows === 2, '回到 2 条');
  await evaluate(`[...document.querySelectorAll('.find-win .btn-primary')][0].click()`);
  await sleep(450);
  check((await selectedCount()) === 2, `全部选中 2 个（${await selectedCount()}）`);
  check((await evaluate(`document.querySelector('.toast')?.textContent || ''`)).includes('已选中'), '有选中提示');

  // 点单条
  await evaluate(`document.querySelector('.find-win .fd-row')?.click()`);
  await sleep(400);
  check((await selectedCount()) === 1, `点一行选中 1 个（${await selectedCount()}）`);

  // 重置
  await setText('#fd-name', '矩形');
  await sleep(250);
  await evaluate(`[...document.querySelectorAll('.find-win .btn')].find((b)=>b.textContent.trim()==='重置')?.click()`);
  await sleep(320);
  const w5 = await win();
  check(w5.rows === 2 && w5.sub === '2 个匹配', `重置回 2 条（${w5?.rows}/${w5?.sub}）`);
  check((await evaluate(`document.querySelector('#fd-name')?.value`)) === '', '名称框已清空');

  // 关闭
  await key('Escape', 27, 'Escape');
  await sleep(400);
  check(!(await win()), 'Esc 关窗');
  check((await evaluate(`document.querySelectorAll('.win').length`)) === 0, '收尾 0 浮窗');
  check(errors.length === 0, `无运行时异常（${errors.length}）`);

  console.log(fails === 0 ? 'ALL PASS' : `FAILED ${fails}`);
  ws.close();
  clearTimeout(watchdog);
  process.exit(fails === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
