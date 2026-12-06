// 第一百一十一批验收：编辑 > 键盘快捷键…（Ctrl+Alt+K）
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9912';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 快捷键验收超时'); process.exit(2); }, 260000);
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
    await sleep(400);
    return hit;
  };
  const items = () => evaluate(`[...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item')].map((x)=>({ label:(x.querySelector('.menu-item-label')?.textContent||'').trim(), key:(x.querySelector('.menu-item-key')?.textContent||'').trim(), disabled:x.disabled }))`);
  const win = () => evaluate(`(() => { const w=document.querySelector('.shortcut-win'); if(!w) return null; const r=w.getBoundingClientRect(); const list=w.querySelector('.sc-list'); return { w:Math.round(r.width), x:Math.round(r.x), y:Math.round(r.y), wins:document.querySelectorAll('.win').length, masks:document.querySelectorAll('.modal-mask').length, title:(w.querySelector('.win-title')?.textContent||'').trim(), sub:(w.querySelector('.win-sub')?.textContent||'').trim(), rows:w.querySelectorAll('.sc-row').length, groups:w.querySelectorAll('.sc-group').length, listOv: list ? list.scrollWidth - list.clientWidth : -1, foot:(w.querySelector('.sc-foot')?.textContent||'').trim(), focused: document.activeElement?.id === 'sc-search' }; })()`);
  const setSearch = async (v) => evaluate(`(() => { const el=document.querySelector('#sc-search'); if(!el) return false; const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(el,'${v}'); el.dispatchEvent(new Event('input',{bubbles:true})); return true; })()`);
  const rowsText = () => evaluate(`[...document.querySelectorAll('.shortcut-win .sc-row')].map((x)=>((x.querySelector('.sc-label')?.textContent||'')+' | '+(x.querySelector('.sc-keys')?.textContent||'')).trim())`);
  const scrollRows = () => evaluate(`(() => { const l=document.querySelector('.shortcut-win .sc-list'); if(!l) return null; l.scrollTop = l.scrollHeight; return Math.round(l.scrollTop); })()`);

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 25000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 25000);
  await sleep(900);

  // 菜单入口
  check(await openMenu('编辑'), '编辑菜单可开');
  const menu = await items();
  const entry = menu.find((x) => x.label === '键盘快捷键…');
  check(!!entry, '有「键盘快捷键…」');
  check(entry?.key === 'Ctrl+Alt+K', `右侧写着 Ctrl+Alt+K（${entry?.key}）`);
  check((await clickItem('键盘快捷键…')) === 'ok', '点开面板');
  await sleep(600);

  const w0 = await win();
  check(!!w0, '浮窗出现');
  check(w0.w === 520, `宽 520（${w0?.w}）`);
  check(w0.masks === 0 && w0.wins === 1, '无遮罩、单窗');
  check(w0.title === '键盘快捷键', `标题（${w0?.title}）`);
  check(w0.sub === '72 条', `副标题 70 条（${w0?.sub}）`);
  check(w0.rows === 72, `列表 70 行（${w0?.rows}）`);
  check(w0.groups === 7, `七个分组（${w0?.groups}）`);
  check(w0.listOv <= 0, `列表无横向溢出（${w0?.listOv}）`);
  check(w0.focused, '搜索框自动聚焦');
  check(w0.foot.includes('Esc 关闭'), '页脚有 Esc 提示');

  const all = await rowsText();
  check(all.some((s) => s.startsWith('编组 | Ctrl+G')), '编组 = Ctrl+G');
  check(all.some((s) => s.startsWith('键盘快捷键… | Ctrl+Alt+K')), '面板自己的组合在表里');
  check(all.some((s) => s.startsWith('路径 > 清理') && s.includes('Ctrl+Alt+Shift+K')), '清理已让出 Ctrl+Alt+K');
  check(all.some((s) => s.startsWith('加粗') && s.includes('Ctrl+Alt+B')), '加粗写明 Ctrl+Alt+B');
  check(all.filter((s) => s.includes('冲突')).length === 0, '表内没有冲突标记');

  // 搜索
  check(await setSearch('编组'), '输入「编组」');
  await sleep(320);
  const w1 = await win();
  check(w1.rows === 2 && w1.groups === 1, `只剩 2 条 1 组（${w1?.rows}/${w1?.groups}）`);
  check(w1.sub === '2 / 72 条', `副标题比例（${w1?.sub}）`);
  await shot('b111-shortcuts-search.png');

  check(await setSearch('ctrl alt'), '输入「ctrl alt」');
  await sleep(320);
  const w2 = await win();
  check(w2.rows >= 3, `Ctrl+Alt 命中 ${w2?.rows} 条`);
  const altRows = await rowsText();
  check(altRows.every((s) => s.toLowerCase().includes('alt')), '命中项都带 Alt');

  check(await setSearch('zzz'), '输入「zzz」');
  await sleep(300);
  check(await evaluate(`!!document.querySelector('#sc-empty')`), '空态出现');
  check((await evaluate(`(document.querySelector('#sc-empty')?.textContent||'').includes('zzz')`)), '空态带搜索词');

  // Esc 先清搜索，再关面板
  await key('Escape', 27, 'Escape');
  await sleep(320);
  check((await evaluate(`document.querySelector('#sc-search')?.value`)) === '', 'Esc 清空搜索');
  check(!!(await win()), '面板还开着');
  await evaluate(`document.querySelector('#sc-search')?.blur()`);
  await key('Escape', 27, 'Escape');
  await sleep(400);
  check(!(await win()), '再 Esc 关面板');
  check((await evaluate(`document.querySelectorAll('.win').length`)) === 0, '收尾 0 浮窗');

  // 快捷键再开
  await key('k', 75, 'KeyK', 3); // 3 = Alt | Ctrl
  await sleep(600);
  const w3 = await win();
  check(!!w3 && w3.rows === 72, `Ctrl+Alt+K 直接打开（${w3?.rows} 行）`);

  // 拖动浮窗标题
  const box = await evaluate(`(() => { const h=document.querySelector('.shortcut-win .win-head'); const r=h.getBoundingClientRect(); return { x: Math.round(r.x + r.width/2), y: Math.round(r.y + r.height/2) }; })()`);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: box.x, y: box.y, button: 'left', buttons: 1, clickCount: 1 });
  await sleep(60);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x + 40, y: box.y + 30, button: 'left', buttons: 1 });
  await sleep(80);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: box.x + 40, y: box.y + 30, button: 'left', buttons: 0 });
  await sleep(300);
  const w4 = await win();
  check(w4.x !== w3.x || w4.y !== w3.y, `标题栏可拖（${w3.x},${w3.y} → ${w4.x},${w4.y}）`);
  check((await scrollRows()) > 0, '列表可滚动到底');

  await shot('b111-shortcuts-list.png');
  await evaluate(`document.querySelector('.shortcut-win .win-close')?.click()`);
  await sleep(350);
  check((await evaluate(`document.querySelectorAll('.win').length`)) === 0, '关闭后无残留');
  check(errors.length === 0, `无运行时异常（${errors.length}）`);

  console.log(fails === 0 ? 'ALL PASS' : `FAILED ${fails}`);
  ws.close();
  clearTimeout(watchdog);
  process.exit(fails === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
