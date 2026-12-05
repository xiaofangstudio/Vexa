// 第一百零六批验收：效果 > 转换为形状（矩形 / 圆角矩形 / 椭圆，相对 / 绝对）
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9868';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 转换为形状验收超时'); process.exit(2); }, 260000);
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
  const key = async (keyName, vk, code, modifiers = 0) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await sleep(300);
  };
  const openMenu = async (label) => {
    await evaluate(`document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
    await sleep(160);
    const hit = await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find((x)=>x.textContent.trim()==='${label}'); if(!b) return false; b.click(); return true; })()`);
    await sleep(280);
    return hit && (await evaluate(`document.querySelectorAll('.menu-pop').length > 0`));
  };
  const menuLabels = () => evaluate(`[...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item-label')].map((x)=>(x.textContent||'').trim())`);
  const clickItem = async (prefix) => {
    const hit = await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item')].find((x)=>(x.querySelector('.menu-item-label')?.textContent||'').trim().startsWith('${prefix}')); if(!it) return 'none'; const dis=it.disabled; it.click(); return dis ? 'disabled' : 'ok'; })()`);
    await sleep(380);
    return hit;
  };
  const subLabels = () => evaluate(`[...document.querySelectorAll('.menu-pop.menu-sub .menu-item-label')].map((x)=>(x.textContent||'').trim())`);
  const clickSub = async (prefix) => {
    const hit = await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop.menu-sub .menu-item')].find((x)=>(x.querySelector('.menu-item-label')?.textContent||'').trim().startsWith('${prefix}')); if(!it) return 'none'; const dis=it.disabled; it.click(); return dis ? 'disabled' : 'ok'; })()`);
    await sleep(450);
    return hit;
  };
  const toast = () => evaluate(`document.querySelector('.toast')?.textContent?.trim() ?? ''`);
  const size = () => evaluate(`(() => { const t=document.querySelector('.opt-size')?.textContent||''; const m=t.match(/([\\d.]+)\\s*×\\s*([\\d.]+)/); return m ? { w: Math.round(Number(m[1])), h: Math.round(Number(m[2])) } : null; })()`);
  const setNum = async (id, v) => evaluate(`(() => { const el=document.getElementById('${id}'); if(!el) return false; const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(el, '${v}'); el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); return true; })()`);
  const val = (id) => evaluate(`(() => { const el=document.getElementById('${id}'); return el ? { v: el.value, dis: !!el.disabled } : null; })()`);
  const win = () => evaluate(`(() => { const ws=[...document.querySelectorAll('.win')]; if(!ws.length) return null; const w=ws[ws.length-1]; return { title: w.getAttribute('data-win'), sub: w.querySelector('.win-sub')?.textContent?.trim() ?? '', masks: document.querySelectorAll('.modal-mask').length, count: ws.length, foot: w.querySelector('.warp-preview')?.textContent?.trim() ?? '', w: Math.round(w.getBoundingClientRect().width) }; })()`);
  const clickId = async (id) => { const ok = await evaluate(`(() => { const b=document.getElementById('${id}'); if(!b||b.disabled) return false; b.click(); return true; })()`); await sleep(360); return ok; };
  const confirm = async () => { await evaluate(`[...document.querySelectorAll('.win .btn-primary')].pop().click()`); await sleep(700); };
  const cancelWin = async () => { await evaluate(`[...document.querySelectorAll('.win .btn-ghost')].pop()?.click()`); await sleep(400); };
  const openShapeSub = async () => {
    for (let i = 0; i < 3; i++) {
      const opened = await openMenu('效果');
      const parent = await clickItem('转换为形状');
      const hasSub = await evaluate(`document.querySelectorAll('.menu-pop.menu-sub .menu-item').length >= 3`);
      if (opened && parent === 'ok' && hasSub) return true;
      console.log('DBG 重试子菜单', { i, opened, parent, hasSub, labels: await menuLabels() });
      await key('Escape', 27, 'Escape');
      await sleep(250);
    }
    return false;
  };
  const selectAll = async () => { await openMenu('编辑'); await clickItem('全选'); await sleep(300); };

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 25000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 25000);
  await sleep(900);

  const bd = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })()`);
  const px = (ux, uy) => [Math.round(bd.x + bd.w * ux), Math.round(bd.y + bd.h * uy)];

  // 画一块矩形
  await key('m', 77, 'KeyM');
  await drag(...px(0.30, 0.30), ...px(0.52, 0.48));
  await key('v', 86, 'KeyV');
  await selectAll();
  const s0 = await size();
  check(!!s0 && s0.w > 50, `起始矩形 ${s0?.w}×${s0?.h}`);

  // 菜单入口
  check(await openShapeSub(), '效果 > 转换为形状 子菜单可开');
  const subs = await subLabels();
  check(subs.some((x) => x.startsWith('矩形')) && subs.some((x) => x.startsWith('圆角矩形')) && subs.some((x) => x.startsWith('椭圆')), `子菜单三项：${subs.join(' / ')}`);

  // 椭圆（相对）
  check((await clickSub('椭圆')) === 'ok', '点「椭圆…」');
  await waitFor(`document.querySelectorAll('.win').length > 0`, 5000);
  const w1 = await win();
  check(w1 && w1.title === '椭圆', `浮窗标题：${w1?.title}`);
  check(w1.masks === 0 && w1.count === 1, '单窗、无灰屏遮罩');
  check(w1.sub.includes('效果 > 转换为形状') && w1.sub.includes('1 个对象'), `副标题：${w1?.sub}`);
  check(w1.foot.includes('相对'), `底栏摘要：${w1?.foot}`);
  check((await val('cs-width-num'))?.dis === true, '相对模式宽高禁用');
  check(await clickId('cs-relative'), '「相对」可用');
  await confirm();
  const t1 = await toast();
  check(t1.includes('转换为形状') && t1.includes('椭圆'), `应用反馈：${t1}`);
  const s1 = await size();
  check(!!s1 && Math.abs(s1.w - s0.w) <= 1 && Math.abs(s1.h - s0.h) <= 1, `相对模式尺寸不变 ${s1?.w}×${s1?.h}`);
  await shot('b106-ellipse.png');

  // 绝对尺寸
  check((await openShapeSub()) === true, '再次打开子菜单');
  check((await clickSub('椭圆')) === 'ok', '再次打开椭圆');
  await waitFor(`document.querySelectorAll('.win').length > 0`, 5000);
  const w2 = await win();
  check(w2.foot.includes('相对'), `回填仍是相对：${w2.foot}`);
  check(await clickId('cs-absolute'), '切到「绝对」');
  await setNum('cs-width-num', 260);
  await setNum('cs-height-num', 140);
  const w3 = await win();
  check(w3.foot.includes('260') && w3.foot.includes('140'), `摘要跟随输入：${w3.foot}`);
  check((await val('cs-width-num'))?.dis === false, '绝对模式宽高可编辑');
  await confirm();
  const s2 = await size();
  check(!!s2 && s2.w === 260 && s2.h === 140, `绝对尺寸生效 ${s2?.w}×${s2?.h}`);
  await shot('b106-absolute.png');

  // 圆角矩形
  check((await openShapeSub()) === true, '第三次开子菜单');
  check((await clickSub('圆角矩形')) === 'ok', '点「圆角矩形…」');
  await waitFor(`document.querySelectorAll('.win').length > 0`, 5000);
  check((await win()).title === '圆角矩形', '标题为圆角矩形');
  check(await clickId('cs-absolute'), '圆角矩形切绝对');
  await setNum('cs-width-num', 200);
  await setNum('cs-height-num', 200);
  await setNum('cs-radius-num', 60);
  const w4 = await win();
  check(w4.foot.includes('200 × 200') && w4.foot.includes('圆角 60'), `圆角摘要：${w4.foot}`);
  await confirm();
  const s3 = await size();
  check(!!s3 && s3.w === 200 && s3.h === 200, `圆角矩形 200×200 ${s3?.w}×${s3?.h}`);
  await shot('b106-round.png');

  // 取消不落效果
  check((await openShapeSub()) === true, '再开子菜单');
  check((await clickSub('矩形')) === 'ok', '打开矩形');
  await waitFor(`document.querySelectorAll('.win').length > 0`, 5000);
  await setNum('cs-width-num', 999);
  await cancelWin();
  const s4 = await size();
  check(!!s4 && s4.w === 200, `取消后尺寸不变 ${s4?.w}×${s4?.h}`);

  // 清除效果
  check(await openMenu('效果'), '效果菜单可开');
  check((await clickItem('清除效果')) === 'ok', '清除效果可点');
  const s5 = await size();
  check(!!s5 && s5.w === s0.w && s5.h === s0.h, `清除后回到 ${s5?.w}×${s5?.h}`);

  // 撤销恢复
  await key('z', 90, 'KeyZ', 2);
  const s6 = await size();
  check(!!s6 && s6.w === 200, `Ctrl+Z 恢复圆角矩形 ${s6?.w}×${s6?.h}`);

  await screenshotDone();
  async function screenshotDone() {
    const w = await evaluate(`[...document.querySelectorAll('.win')].length`);
    check(w === 0, '收尾无残留窗口');
  }
  check(errors.length === 0, `无运行时异常（${errors.length}）`);
  if (errors.length) console.log(errors.slice(0, 3));

  clearTimeout(watchdog);
  ws.close();
  console.log(fails === 0 ? '\n转换为形状：全部 PASS' : `\n转换为形状：${fails} 项 FAIL`);
  process.exit(fails === 0 ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(2); });
