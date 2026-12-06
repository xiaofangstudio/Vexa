// 第一百一十批验收：视图 > 新建视图 / 编辑视图（保存、跳回、勾选、重命名、上限提示、持久化）
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9910';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 视图验收超时'); process.exit(2); }, 260000);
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
    await sleep(80);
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
  const items = () => evaluate(`[...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item')].map((x)=>({ label:(x.querySelector('.menu-item-label')?.textContent||'').trim(), key:(x.querySelector('.menu-item-key')?.textContent||'').trim(), checked:((x.querySelector('.menu-item-check')?.textContent||'').trim()==='✓'), disabled:x.disabled }))`);
  const dialog = () => evaluate(`(() => { const w=document.querySelector('.view-dlg'); if(!w) return null; const r=w.getBoundingClientRect(); const inp=w.querySelector('#view-name'); return { w:Math.round(r.width), masks:document.querySelectorAll('.modal-mask').length, wins:document.querySelectorAll('.win').length, title:(w.querySelector('.win-title')?.textContent||'').trim(), sub:(w.querySelector('.win-sub')?.textContent||'').trim(), value:inp?inp.value:'', focused: document.activeElement===inp }; })()`);
  const setInput = async (v) => evaluate(`(() => { const el=document.querySelector('#view-name'); if(!el) return false; const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(el,'${v}'); el.dispatchEvent(new Event('input',{bubbles:true})); return true; })()`);
  const clickSel = async (sel) => evaluate(`(() => { const el=document.querySelector('${sel}'); if(!el) return false; el.click(); return true; })()`);
  const statusZoom = () => evaluate(`document.querySelector('.status-zoom-label')?.textContent?.trim() || ''`);

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 25000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 25000);
  await sleep(900);
  // 先清掉上一轮遗留的视图，保证起始是空列表
  await evaluate(`localStorage.removeItem('vexa.views.v1')`);

  const bd = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })()`);
  const px = (ux, uy) => [Math.round(bd.x + bd.w * ux), Math.round(bd.y + bd.h * uy)];
  await key('m', 77, 'KeyM');
  await drag(...px(0.34, 0.34), ...px(0.5, 0.5));
  await key('v', 86, 'KeyV');

  // 空列表
  check(await openMenu('视图'), '视图菜单可开');
  const empty = await items();
  check(empty.some((x) => x.label === '新建视图…'), '有「新建视图…」');
  check(empty.some((x) => x.label === '还没有保存视图' && x.disabled), '空列表提示且禁用');
  check(empty.some((x) => x.label === '编辑视图' && x.disabled), '无视图时「编辑视图」禁用');

  // 新建
  check((await clickItem('新建视图…')) === 'ok', '点开「新建视图…」');
  await sleep(400);
  const d0 = await dialog();
  check(!!d0 && d0.w === 360, `浮窗 360（${d0?.w}）`);
  check(d0.masks === 0 && d0.wins === 1, '无遮罩、单窗');
  check(d0.title === '新建视图', `标题「新建视图」（${d0?.title}）`);
  check(/^\d+% · /.test(d0.sub), `副标题带缩放与画板（${d0?.sub}）`);
  check(d0.value === '视图 1' && d0.focused, `默认名「视图 1」且聚焦（${d0?.value}）`);
  check(await setInput('左上'), '改名输入可用');
  await shot('b110-views-dialog.png');
  check((await clickSel('.view-dlg .btn-primary')) === true, '点「保存视图」');
  await sleep(500);

  // 菜单里出现
  check(await openMenu('视图'), '再开视图菜单');
  const m1 = await items();
  const v1 = m1.find((x) => x.label === '1. 左上');
  check(!!v1, '菜单出现「1. 左上」');
  check(v1?.key === '33%', `条目右侧显示 33%（${v1?.key}）`);
  check(v1?.checked === true, '当前视图打勾');
  check((await evaluate(`localStorage.getItem('vexa.views.v1')`))?.includes('左上'), '已写入 localStorage');

  // 放大后勾选消失，再跳回
  check((await clickItem('放大')) === 'ok', '菜单放大');
  await sleep(500);
  const z1 = await statusZoom();
  check(z1 !== '33%', `放大到 ${z1}`);
  await openMenu('视图');
  const m2 = await items();
  const v1b = m2.find((x) => x.label === '1. 左上');
  check(v1b && !v1b.checked, '离开视图后不再打勾');
  check((await clickItem('1. 左上')) === 'ok', '点视图条目');
  await sleep(500);
  check((await statusZoom()) === '33%', `跳回 33%（${await statusZoom()}）`);
  const toast = await evaluate(`document.querySelector('.toast')?.textContent || ''`);
  check(toast.includes('左上'), `提示「${toast}」`);

  // 同名再建 → (2)
  await openMenu('视图');
  await clickItem('新建视图…');
  await sleep(350);
  await setInput('左上');
  await clickSel('.view-dlg .btn-primary');
  await sleep(500);
  await openMenu('视图');
  await sleep(250);
  await shot('b110-views-menu.png');
  const m3 = await items();
  check(m3.some((x) => x.label === '2. 左上 (2)'), '同名自动成「2. 左上 (2)」');
  const viewChecks = m3.filter((x) => /^\d+\. /.test(x.label) && x.checked);
  check(viewChecks.length === 1, '同状态只勾选第一条（实际 ' + viewChecks.length + '）');

  // 重命名
  check((await clickItem('编辑视图')) === 'ok', '打开「编辑视图」子菜单');
  await sleep(350);
  check(await evaluate(`document.querySelectorAll('.menu-sub .menu-item').length >= 3`), '子菜单有重命名项');
  const ren = await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-sub .menu-item')].find((x)=>(x.querySelector('.menu-item-label')?.textContent||'').startsWith('重命名')); if(!it) return 'none'; it.click(); return 'ok'; })()`);
  check(ren === 'ok', '点重命名');
  await sleep(420);
  const d1 = await dialog();
  check(d1?.title === '重命名视图', `标题「重命名视图」（${d1?.title}）`);
  check(d1?.value === '左上', `回填旧名（${d1?.value}）`);
  await setInput('画面 A');
  await clickSel('.view-dlg .btn-primary');
  await sleep(500);
  await openMenu('视图');
  const m4 = await items();
  check(m4.some((x) => x.label === '1. 画面 A'), '菜单显示新名「1. 画面 A」');

  // 本机持久化内容
  const raw = await evaluate(`localStorage.getItem('vexa.views.v1') || ''`);
  check(raw.includes('画面 A') && raw.includes('boardId'), 'localStorage 里有名字与画板');

  // 单条删除
  check((await clickItem('编辑视图')) === 'ok', '开「编辑视图」删单条');
  await sleep(320);
  const delOne = await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-sub .menu-item')].find((x)=>(x.querySelector('.menu-item-label')?.textContent||'').trim()==='删除「左上 (2)」'); if(!it) return 'none'; it.click(); return 'ok'; })()`);
  check(delOne === 'ok', '点「删除「左上 (2)」」');
  await sleep(450);
  await openMenu('视图');
  const m4b = await items();
  check(!m4b.some((x) => x.label.includes('左上 (2)')), '单条已删除');
  check(m4b.some((x) => x.label === '1. 画面 A'), '其余视图仍在');

  // 删除全部
  check((await clickItem('编辑视图')) === 'ok', '再开「编辑视图」');
  await sleep(300);
  const del = await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-sub .menu-item')].find((x)=>(x.querySelector('.menu-item-label')?.textContent||'').trim()==='删除全部视图'); if(!it) return 'none'; it.click(); return 'ok'; })()`);
  check(del === 'ok', '点「删除全部视图」');
  await sleep(450);
  await openMenu('视图');
  const m5 = await items();
  check(m5.some((x) => x.label === '还没有保存视图' && x.disabled), '删除后回到空态');
  check(!m5.some((x) => x.label.startsWith('1. ')), '没有残留视图条目');
  check((await evaluate(`localStorage.getItem('vexa.views.v1')`)) === '[]', 'localStorage 清空');

  // 关闭菜单、无残留弹窗
  await evaluate(`document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
  await sleep(300);
  check((await evaluate(`document.querySelectorAll('.win').length`)) === 0, '收尾 0 浮窗');
  check(errors.length === 0, `无运行时异常（${errors.length}）`);

  console.log(fails === 0 ? 'ALL PASS' : `FAILED ${fails}`);
  ws.close();
  clearTimeout(watchdog);
  process.exit(fails === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
