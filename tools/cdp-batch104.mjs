// 第一百零四批验收：效果 > 扭曲和变换（收缩和膨胀 / 粗糙化 / 锯齿 / 扭转 / 自由扭曲）
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9861';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 扭曲验收超时'); process.exit(2); }, 260000);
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
    await sleep(320);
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
  const size = () => evaluate(`(() => { const t=document.querySelector('.opt-size')?.textContent||''; const m=t.match(/([\\d.]+)\\s*×\\s*([\\d.]+)/); return m ? { w: Number(m[1]), h: Number(m[2]) } : null; })()`);
  const setNum = async (id, v) => evaluate(`(() => { const el=document.getElementById('${id}'); if(!el) return false; const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(el, '${v}'); el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); return true; })()`);
  const wins = () => evaluate(`[...document.querySelectorAll('.win')].map((w)=>w.getAttribute('data-win'))`);
  const summary = () => evaluate(`document.querySelector('.warp-preview')?.textContent?.trim() ?? ''`);
  const blueInk = () => evaluate(`(() => { const c=document.querySelector('.cv-canvas'); if(!c) return -1; const g=c.getContext('2d'); const d=g.getImageData(0,0,c.width,c.height).data; let n=0; for(let i=0;i<d.length;i+=4*9){ if(d[i+2]>d[i]+25 && d[i+3]>10) n++; } return n; })()`);
  const confirm = async () => { await evaluate(`[...document.querySelectorAll('.win .btn-primary')].pop().click()`); await sleep(650); };
  const cancelWin = async () => { await evaluate(`[...document.querySelectorAll('.win .btn-ghost')].pop()?.click()`); await sleep(400); };
  const closeMenus = async () => { await evaluate(`document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`); await sleep(200); };
  const selectAll = async () => { await openMenu('编辑'); await clickItem('全选'); await sleep(300); };
  /** 打开 效果 > 扭曲和变换 子菜单；菜单层级偶尔会被上一次 Esc 吃掉，失败就重开一次。 */
  const openDistortSub = async () => {
    for (let i = 0; i < 3; i++) {
      const opened = await openMenu('效果');
      const parent = await clickItem('扭曲和变换');
      const hasSub = await evaluate(`document.querySelectorAll('.menu-pop.menu-sub .menu-item').length >= 5`);
      if (opened && parent === 'ok' && hasSub) return true;
      console.log('DBG 重试子菜单', { i, opened, parent, hasSub, labels: await menuLabels() });
      await key('Escape', 27, 'Escape');
      await sleep(250);
    }
    return false;
  };

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 25000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 25000);
  await sleep(900);

  // 画一块矩形并选中
  await evaluate(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'m',bubbles:true}))`);
  await sleep(220);
  const bd = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })()`);
  const px = (ux, uy) => [Math.round(bd.x + bd.w * ux), Math.round(bd.y + bd.h * uy)];
  const [x1, y1] = px(0.28, 0.30), [x2, y2] = px(0.44, 0.42);
  await drag(x1, y1, x2, y2);
  await evaluate(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'v',bubbles:true}))`);
  await sleep(200);
  await openMenu('编辑');
  await clickItem('全选');
  await sleep(300);
  const base = await size();
  const ink0 = await blueInk();
  check(!!base, `矩形画好并选中（${base ? base.w + '×' + base.h : '无尺寸'}）`);
  check(ink0 > 500, `画布上有蓝色像素（${ink0}）`);

  // 菜单结构
  await openMenu('效果');
  const labels = await menuLabels();
  check(labels.includes('扭曲和变换'), `效果菜单有「扭曲和变换」（${labels.join(' / ')}）`);
  const r0 = await clickItem('扭曲和变换');
  check(r0 === 'ok', `展开「扭曲和变换」（${r0}）`);
  const subs = await subLabels();
  check(
    ['收缩和膨胀…', '粗糙化…', '锯齿…', '扭转…', '自由扭曲…'].every((s) => subs.includes(s)),
    `五个子项齐全（${subs.join(' / ')}）`,
  );

  // 收缩和膨胀 -120
  const r1 = await clickSub('收缩和膨胀');
  check(r1 === 'ok', `点「收缩和膨胀…」（${r1}）`);
  check((await wins()).join('/') === '收缩和膨胀', `浮窗标题（${(await wins()).join('/')}）`);
  check((await evaluate(`document.querySelectorAll('.modal-mask').length`)) === 0, '浮窗没有灰屏遮罩');
  await setNum('dis-amount-num', -120);
  await sleep(200);
  check((await summary()).includes('-120%'), `摘要回显（${await summary()}）`);
  await confirm();
  const t1 = await toast();
  check(t1.includes('收缩和膨胀') && t1.includes('-120%') && t1.includes('1 个对象'), `收缩提示（${t1}）`);
  const s1 = await size();
  const ink1 = await blueInk();
  check(!!s1 && ink1 < ink0 * 0.92, `收缩后蓝面变小（${ink0} → ${ink1}，盒 ${s1 ? s1.w + '×' + s1.h : '?'} 因四角钉住不变）`);
  await shot('b104-pucker.png');

  // 再次打开回填
  await openMenu('效果');
  await clickItem('扭曲和变换');
  await clickSub('收缩和膨胀');
  const back = await evaluate(`document.getElementById('dis-amount-num')?.value ?? ''`);
  check(String(back) === '-120', `再次打开回填 -120（${back}）`);
  await cancelWin();
  await selectAll();
  // 应用上次效果
  await openMenu('效果');
  const lastLabel = (await menuLabels()).find((l) => l.startsWith('应用上次效果'));
  check(!!lastLabel && lastLabel.includes('收缩和膨胀'), `应用上次效果显示参数（${lastLabel}）`);
  await closeMenus();

  // 粗糙化 12 / 细节 70 / 尖锐
  const sub2 = await openDistortSub();
  check(sub2, `重开子菜单（${sub2}）`);
  const r2 = await clickSub('粗糙化');
  check(r2 === 'ok', `点「粗糙化…」（${r2}）`);
  await setNum('dis-size-num', 12);
  await setNum('dis-detail-num', 70);
  await evaluate(`document.getElementById('dis-sharp').click()`);
  await sleep(200);
  check((await summary()).includes('尖锐'), `粗糙化可切尖锐（${await summary()}）`);
  await confirm();
  const t2 = await toast();
  check(t2.includes('粗糙化') && t2.includes('细节 70'), `粗糙化提示（${t2}）`);
  const s2 = await size();
  check(!!s2 && (s2.w > base.w + 1 || s2.h > base.h + 1), `粗糙化把外轮廓抖大（${s2 ? s2.w + '×' + s2.h : '?'}）`);
  await shot('b104-rough.png');

  // 锯齿 10 / 隆起 14
  await openDistortSub();
  const r3 = await clickSub('锯齿');
  check(r3 === 'ok', `点「锯齿…」（${r3}）`);
  await setNum('dis-size-num', 10);
  await setNum('dis-ridges-num', 14);
  await sleep(200);
  check((await summary()).includes('隆起 14'), `锯齿摘要（${await summary()}）`);
  await confirm();
  const t3 = await toast();
  check(t3.includes('锯齿') && t3.includes('隆起 14'), `锯齿提示（${t3}）`);
  await shot('b104-zigzag.png');

  // 扭转 180°
  await openDistortSub();
  const r4 = await clickSub('扭转');
  check(r4 === 'ok', `点「扭转…」（${r4}）`);
  await setNum('dis-angle-num', 180);
  await sleep(200);
  check((await summary()).includes('180'), `扭转摘要（${await summary()}）`);
  await confirm();
  const t4 = await toast();
  check(t4.includes('扭转') && t4.includes('180°'), `扭转提示（${t4}）`);
  await shot('b104-twirl.png');

  // 自由扭曲：左上 +30%、右下 -30%
  await openDistortSub();
  const r5 = await clickSub('自由扭曲');
  check(r5 === 'ok', `点「自由扭曲…」（${r5}）`);
  await setNum('dis-c0x', 30);
  await setNum('dis-c2x', -30);
  await sleep(200);
  check((await summary()).includes('2 个角'), `自由扭曲摘要（${await summary()}）`);
  await confirm();
  const t5 = await toast();
  check(t5.includes('自由扭曲') && t5.includes('2 个角'), `自由扭曲提示（${t5}）`);
  await shot('b104-free.png');

  // 清除效果：着色层回到原样（尺寸接近原始）
  await openMenu('效果');
  const inkFree = await blueInk();
  const sFree = await size();
  const r6 = await clickItem('清除效果');
  check(r6 === 'ok', `点「清除效果」（${r6}）`);
  await sleep(500);
  const t6 = await toast();
  check(t6.includes('已清除'), `清除提示（${t6}）`);
  const s6 = await size();
  check(!!s6 && Math.abs(s6.w - base.w) <= 2 && Math.abs(s6.h - base.h) <= 2, `清除后回到原始尺寸（${s6 ? s6.w + '×' + s6.h : '?'}）`);

  // 撤销恢复自由扭曲
  await key('z', 90, 'KeyZ', 2);
  await sleep(500);
  const inkUndo = await blueInk();
  const s7 = await size();
  check(
    !!s7 && Math.abs(inkUndo - inkFree) <= Math.max(8, inkFree * 0.02),
    `Ctrl+Z 恢复扭曲（${sFree ? sFree.w + '×' + sFree.h : '?'} → ${s7 ? s7.w + '×' + s7.h : '?'}，ink ${inkFree} → ${inkUndo}）`,
  );

  check((await evaluate(`document.querySelectorAll('.modal-mask').length`)) === 0, '全程没有灰屏遮罩');
  check(errors.length === 0, `无运行时异常${errors.length ? '：' + errors[0].slice(0, 160) : ''}`);
  clearTimeout(watchdog);
  ws.close();
  console.log(fails === 0 ? '\n扭曲和变换验收通过' : `\n扭曲和变换验收 ${fails} 处失败`);
  process.exit(fails === 0 ? 0 : 1);
}

main().catch((err) => { console.error(err.message); process.exit(1); });
