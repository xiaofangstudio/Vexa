// 第一百零五批验收：窗口 > 对齐面板（对齐到选区 / 画板 / 关键对象、分布、按间距）
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9866';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 对齐面板验收超时'); process.exit(2); }, 260000);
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
    await sleep(340);
  };
  const click = async (x, y) => { await mouse('mouseMoved', x, y, 0); await mouse('mousePressed', x, y, 1); await mouse('mouseReleased', x, y, 0); await sleep(280); };
  const key = async (keyName, vk, code, modifiers = 0) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await sleep(320);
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
    await sleep(380);
    return hit;
  };
  const toast = () => evaluate(`document.querySelector('.toast')?.textContent?.trim() ?? ''`);
  const size = () => evaluate(`(() => { const t=document.querySelector('.opt-size')?.textContent||''; const m=t.match(/([\\d.]+)\\s*×\\s*([\\d.]+)/); return m ? { w: Number(m[1]), h: Number(m[2]) } : null; })()`);
  const setNum = async (id, v) => evaluate(`(() => { const el=document.getElementById('${id}'); if(!el) return false; const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(el, '${v}'); el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); return true; })()`);
  const panel = () => evaluate(`(() => { const w=[...document.querySelectorAll('.win')].find((x)=>x.getAttribute('data-win')==='对齐'); if(!w) return null; const r=w.getBoundingClientRect(); return { w: Math.round(r.width), sub: w.querySelector('.win-sub')?.textContent?.trim() ?? '', masks: document.querySelectorAll('.modal-mask').length, foot: w.querySelector('.align-note')?.textContent?.trim() ?? '' }; })()`);
  const btn = (id) => evaluate(`(() => { const b=document.getElementById('${id}'); return b ? { ok: true, disabled: !!b.disabled } : { ok: false }; })()`);
  const clickBtn = async (id) => { const ok = await evaluate(`(() => { const b=document.getElementById('${id}'); if(!b||b.disabled) return false; b.click(); return true; })()`); await sleep(420); return ok; };
  const tid = async () => { await key('F7', 118, 'F7'); await sleep(260); };
  const selectAll = async () => { await openMenu('编辑'); await clickItem('全选'); await sleep(300); };

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 25000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 25000);
  await sleep(900);

  const bd = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })()`);
  const px = (ux, uy) => [Math.round(bd.x + bd.w * ux), Math.round(bd.y + bd.h * uy)];

  // 画三块大小不一的矩形
  const rects = [[0.24, 0.26, 0.36, 0.40], [0.42, 0.30, 0.50, 0.38], [0.58, 0.22, 0.66, 0.46]];
  for (const [ax, ay, bx, by] of rects) {
    await evaluate(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'m',bubbles:true}))`);
    await sleep(220);
    await drag(...px(ax, ay), ...px(bx, by));
  }
  await evaluate(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'v',bubbles:true}))`);
  await sleep(200);
  await selectAll();
  check((await evaluate(`document.querySelector('.opt-sel-count')?.textContent || ''`)).includes('3'), '选中 3 个矩形');
  const before = await size();

  // 打开面板
  check(await openMenu('窗口'), '窗口菜单打开');
  check((await clickItem('对齐面板')) === 'ok', '窗口菜单有「对齐面板」');
  await waitFor(`[...document.querySelectorAll('.win')].some((w)=>w.getAttribute('data-win')==='对齐')`, 5000);
  const p1 = await panel();
  check(!!p1, '对齐面板已出现');
  check(p1.masks === 0, '没有灰屏遮罩（独立浮窗）');
  check(p1.w === 268, `面板宽 268（实际 ${p1.w}）`);
  check(p1.sub.includes('对齐到选区') && p1.sub.includes('3'), `标题副文案：${p1.sub}`);
  check(p1.foot.includes('3 个对象'), `底栏计数：${p1.foot}`);
  check((await btn('align-left')).ok && (await btn('align-bottom')).ok, '六个对齐按钮齐全');
  check(!(await btn('align-dist-h')).disabled, '3 个对象时水平分布可用');

  // 对齐到画板
  check(await clickBtn('align-target-board'), '点击「画板」目标');
  const p2 = await panel();
  check(p2.sub === '对齐到画板', `目标切到画板：${p2.sub}`);
  check(await clickBtn('align-left'), '执行画板左对齐');
  const t1 = await toast();
  check(t1.includes('左对齐') && t1.includes('移动了 3 个对象'), `左对齐反馈：${t1}`);
  const after = await size();
  check(!!before && !!after && after.w < before.w, `并集宽度收窄 ${before?.w} → ${after?.w}`);
  check(await clickBtn('align-left'), '再点一次左对齐');
  check((await toast()).includes('已经对齐'), `重复对齐给出提示：${await toast()}`);
  check(await clickBtn('align-top'), '执行画板顶对齐');
  check((await toast()).includes('顶对齐'), '顶对齐反馈');

  // 分布与间距
  check(await clickBtn('align-dist-h'), '水平分布可点');
  check(await clickBtn('align-target-selection'), '目标切回选区');
  check((await panel()).sub.includes('对齐到选区'), '选区副文案恢复');
  await setNum('align-gap', 40);
  check(await clickBtn('align-gap-h'), '按 40px 横向分布');
  const t2 = await toast();
  check(t2.includes('40px'), `间距分布反馈：${t2}`);
  check(await clickBtn('align-gap-v'), '按 40px 纵向分布');
  check((await toast()).includes('纵向'), `纵向间距反馈：${await toast()}`);

  // 关键对象
  check(await clickBtn('align-key-set'), '设关键对象');
  const t3 = await toast();
  check(t3.includes('关键对象'), `关键对象提示：${t3}`);
  check((await panel()).sub.includes('关键对象'), '副文案显示关键对象');
  check(!(await btn('align-key-clear')).disabled, '清除按钮启用');
  check(await clickBtn('align-target-key'), '切到关键对象目标');
  check(await clickBtn('align-right'), '按关键对象右对齐');
  check((await toast()).includes('右对齐'), '关键对象对齐反馈');
  await shot('b105-key.png');

  check(await clickBtn('align-key-clear'), '清除关键对象');
  check((await panel()).sub.includes('对齐到选区'), '清除后回到选区目标');

  // 取消选择时的禁用态
  await key('a', 65, 'KeyA', 10);
  await sleep(320);
  const p3 = await panel();
  check(p3.foot.includes('先选中对象'), `无选区提示：${p3.foot}`);
  check((await btn('align-left')).disabled, '无选区时对齐按钮禁用');
  await selectAll();

  // F7 开合
  await tid(); await sleep(280);
  check((await panel()) === null, 'F7 关闭面板');
  await tid(); await sleep(280);
  check(!!(await panel()), 'F7 重新打开面板');

  await shot('b105-panel.png');
  check(errors.length === 0, `无运行时异常（${errors.length}）`);
  if (errors.length) console.log(errors.slice(0, 3));

  clearTimeout(watchdog);
  ws.close();
  console.log(fails === 0 ? '\n对齐面板：全部 PASS' : `\n对齐面板：${fails} 项 FAIL`);
  process.exit(fails === 0 ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(2); });
