// 第一百零七批验收：效果 > 扭曲和变换 > 变换（缩放 / 移动 / 旋转 + 副本）
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9869';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 变换效果验收超时'); process.exit(2); }, 260000);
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
  const clickItem = async (prefix) => {
    const hit = await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item')].find((x)=>(x.querySelector('.menu-item-label')?.textContent||'').trim().startsWith('${prefix}')); if(!it) return 'none'; const dis=it.disabled; it.click(); return dis ? 'disabled' : 'ok'; })()`);
    await sleep(380);
    return hit;
  };
  const clickSub = async (prefix) => {
    const hit = await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop.menu-sub .menu-item')].find((x)=>(x.querySelector('.menu-item-label')?.textContent||'').trim().startsWith('${prefix}')); if(!it) return 'none'; const dis=it.disabled; it.click(); return dis ? 'disabled' : 'ok'; })()`);
    await sleep(450);
    return hit;
  };
  const subLabels = () => evaluate(`[...document.querySelectorAll('.menu-pop.menu-sub .menu-item-label')].map((x)=>(x.textContent||'').trim())`);
  const toast = () => evaluate(`document.querySelector('.toast')?.textContent?.trim() ?? ''`);
  const size = () => evaluate(`(() => { const t=document.querySelector('.opt-size')?.textContent||''; const m=t.match(/([\\d.]+)\\s*×\\s*([\\d.]+)/); return m ? { w: Math.round(Number(m[1])), h: Math.round(Number(m[2])) } : null; })()`);
  const setNum = async (id, v) => evaluate(`(() => { const el=document.getElementById('${id}'); if(!el) return false; const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(el, '${v}'); el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); return true; })()`);
  const val = (id) => evaluate(`(() => { const el=document.getElementById('${id}'); return el ? el.value : null; })()`);
  const win = () => evaluate(`(() => { const ws=[...document.querySelectorAll('.win')]; if(!ws.length) return null; const w=ws[ws.length-1]; return { title: w.getAttribute('data-win'), sub: w.querySelector('.win-sub')?.textContent?.trim() ?? '', masks: document.querySelectorAll('.modal-mask').length, count: ws.length, foot: w.querySelector('.xform-summary')?.textContent?.trim() ?? '', w: Math.round(w.getBoundingClientRect().width) }; })()`);
  const confirm = async () => { await evaluate(`[...document.querySelectorAll('.win .btn-primary')].pop().click()`); await sleep(700); };
  const openXfSub = async () => {
    for (let i = 0; i < 3; i++) {
      const opened = await openMenu('效果');
      const parent = await clickItem('扭曲和变换');
      const hasSub = await evaluate(`document.querySelectorAll('.menu-pop.menu-sub .menu-item').length >= 5`);
      if (opened && parent === 'ok' && hasSub) return true;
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

  await key('m', 77, 'KeyM');
  await drag(...px(0.28, 0.30), ...px(0.40, 0.42));
  await key('v', 86, 'KeyV');
  await selectAll();
  const s0 = await size();
  check(!!s0 && s0.w > 40, `起始矩形 ${s0?.w}×${s0?.h}`);

  check(await openXfSub(), '效果 > 扭曲和变换 子菜单可开');
  const subs = await subLabels();
  check(subs.some((x) => x.startsWith('变换（副本）')), `子菜单有「变换（副本）…」：${subs.join(' / ')}`);
  check((await clickSub('变换（副本）')) === 'ok', '点开变换浮窗');
  await waitFor(`document.querySelectorAll('.win').length > 0`, 5000);
  const w1 = await win();
  check(w1 && w1.title === '变换', `浮窗标题：${w1?.title}`);
  check(w1.masks === 0 && w1.count === 1, '单窗、无灰屏遮罩');
  check(w1.sub.includes('效果 > 扭曲和变换'), `副标题：${w1?.sub}`);
  check(w1.w === 470, `浮窗宽 470（实际 ${w1.w}）`);
  check((await val('tf-scale')) === '100' && (await val('tf-copies')) === '2', '默认缩放 100、副本 2');
  check(w1.foot.includes('移动 40, 0') && w1.foot.includes('2 个副本'), `底栏摘要：${w1.foot}`);

  await setNum('tf-dx', 60);
  await setNum('tf-copies', 3);
  await setNum('tf-rot', 15);
  const w2 = await win();
  check(w2.foot.includes('移动 60, 0') && w2.foot.includes('旋转 15°') && w2.foot.includes('3 个副本'), `摘要跟随：${w2.foot}`);
  await confirm();
  const t1 = await toast();
  check(t1.includes('已应用变换') && t1.includes('3 个副本'), `应用反馈：${t1}`);
  const s1 = await size();
  check(!!s1 && s1.w > s0.w + 100, `副本撑宽包围盒 ${s0?.w} → ${s1?.w}`);
  await shot('b107-transform.png');

  // 回填
  check(await openXfSub(), '再次打开子菜单');
  check((await clickSub('变换（副本）')) === 'ok', '再次打开变换');
  await waitFor(`document.querySelectorAll('.win').length > 0`, 5000);
  check((await val('tf-copies')) === '3' && (await val('tf-dx')) === '60', '回填副本 3 / 位移 60');
  await evaluate(`[...document.querySelectorAll('.win .btn-ghost')].pop().click()`);
  await sleep(400);

  // 缩放副本
  check(await openXfSub(), '第三次开子菜单');
  check((await clickSub('变换（副本）')) === 'ok', '第三次开变换');
  await waitFor(`document.querySelectorAll('.win').length > 0`, 5000);
  await setNum('tf-scale', 60);
  await setNum('tf-dx', 0);
  await setNum('tf-rot', 0);
  await setNum('tf-copies', 3);
  await confirm();
  const s2 = await size();
  check(!!s2 && s2.w <= s0.w + 1, `缩放副本不撑宽（${s2?.w}）`);
  await shot('b107-scale.png');

  // 清除
  check(await openMenu('效果'), '效果菜单可开');
  check((await clickItem('清除效果')) === 'ok', '清除效果');
  const s3 = await size();
  check(!!s3 && s3.w === s0.w && s3.h === s0.h, `清除后回到 ${s3?.w}×${s3?.h}`);
  await key('z', 90, 'KeyZ', 2);
  const s4 = await size();
  check(!!s4 && s4.w <= s0.w + 1, `Ctrl+Z 恢复缩放副本（${s4?.w}）`);

  check((await evaluate(`document.querySelectorAll('.win').length`)) === 0, '收尾无残留窗口');
  check(errors.length === 0, `无运行时异常（${errors.length}）`);
  if (errors.length) console.log(errors.slice(0, 3));

  clearTimeout(watchdog);
  ws.close();
  console.log(fails === 0 ? '\n变换（副本）：全部 PASS' : `\n变换（副本）：${fails} 项 FAIL`);
  process.exit(fails === 0 ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(2); });
