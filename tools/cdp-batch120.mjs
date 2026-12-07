// 第一百二十批验收：选择 > 查找…（字体 / 字号 / 效果 / 描边 / 不透明度 / 可见性 / 排序 / 复制清单）
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9940';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 查找扩展验收超时'); process.exit(2); }, 260000);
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
  const mouse = async (type, x, y, buttons = 0, modifiers = 0) => {
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1, modifiers });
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
    await sleep(160);
  };
  const openMenu = async (label) => {
    await evaluate(`document.body.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
    await sleep(160);
    const hit = await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find((x)=>x.textContent.trim()==='${label}'); if(!b) return false; b.click(); return true; })()`);
    await sleep(280);
    return hit && (await evaluate(`document.querySelectorAll('.menu-pop').length > 0`));
  };
  const clickItem = async (prefix, scope = '.menu-pop:not(.menu-sub) .menu-item') => {
    const hit = await evaluate(`(() => { const it=[...document.querySelectorAll('${scope}')].find((x)=>(x.querySelector('.menu-item-label')?.textContent||'').trim().startsWith('${prefix}')); if(!it) return 'none'; const dis=!!it.disabled; it.click(); return dis?'disabled':'ok'; })()`);
    await sleep(420);
    return hit;
  };
  const setField = async (sel, text, proto = 'HTMLInputElement') => {
    const okSet = await evaluate(`(() => { const el=document.querySelector('${sel}'); if(!el) return false; const desc=Object.getOwnPropertyDescriptor(${proto}.prototype,'value'); desc.set.call(el, ${JSON.stringify(text)}); el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); return true; })()`);
    await sleep(260);
    return okSet;
  };
  const sub = () => evaluate(`document.querySelector('.find-win .win-sub')?.textContent.trim() || ''`);
  const count = async () => {
    const s = await sub();
    const m = /(\d+)/.exec(s);
    return m ? Number(m[1]) : -1;
  };
  const reset = async () => { await evaluate(`(() => { const b=[...document.querySelectorAll('.find-win .fd-foot .btn')].find((x)=>x.textContent.trim()==='重置'); b?.click(); })()`); await sleep(320); };

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 25000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 25000);
  await sleep(900);

  const bd = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })()`);
  const px = (ux, uy) => [Math.round(bd.x + bd.w * ux), Math.round(bd.y + bd.h * uy)];

  // 矩形 + 羽化，用来测效果筛选
  await key('m', 77, 'KeyM');
  await drag(...px(0.3, 0.3), ...px(0.55, 0.55));
  await key('v', 86, 'KeyV');
  await sleep(300);
  await openMenu('效果');
  check((await clickItem('风格化')) === 'ok', '打开「风格化」子菜单');
  await sleep(300);
  check((await clickItem('羽化', '.menu-sub .menu-item')) === 'ok', '点「羽化…」');
  await waitFor(`document.querySelectorAll('.feather-win').length > 0`, 8000);
  await setField('#ft-radius-num', '40');
  await evaluate(`document.querySelector('.feather-win .btn-primary').click()`);
  await sleep(900);

  // 区域文字
  await key('t', 84, 'KeyT');
  await drag(...px(0.6, 0.3), ...px(0.85, 0.6));
  await waitFor(`document.querySelectorAll('.dock-textarea').length > 0`, 6000);
  await setField('.dock-textarea', '查找文字样例', 'HTMLTextAreaElement');
  await sleep(400);
  await key('v', 86, 'KeyV');
  await sleep(400);

  await openMenu('选择');
  check((await clickItem('查找')) === 'ok', '选择菜单点「查找…」');
  await waitFor(`document.querySelectorAll('.find-win').length > 0`, 8000);
  await sleep(400);

  check((await evaluate(`document.querySelector('.find-win .win-title')?.textContent.trim()`)) === '查找对象', '弹窗标题「查找对象」');
  check((await count()) === 2, `默认列出 2 个对象（实际 ${await sub()}）`);
  check((await evaluate(`['#fd-kind','#fd-name','#fd-fill','#fd-stroke','#fd-font','#fd-minsize','#fd-maxsize','#fd-effect','#fd-minstroke','#fd-maxstroke','#fd-minopacity','#fd-maxopacity','#fd-vis','#fd-sort'].every((s)=>!!document.querySelector(s))`)), '14 个条件控件齐全');
  check((await evaluate(`document.querySelectorAll('#fd-effect option').length`)) === 11, `效果下拉 11 项（${await evaluate(`[...document.querySelectorAll('#fd-effect option')].map((o)=>o.textContent).join('/')`)}）`);
  check((await evaluate(`document.querySelectorAll('#fd-sort option').length`)) === 4, '排序下拉 4 项');
  check((await evaluate(`document.querySelectorAll('#fd-vis option').length`)) === 3, '可见性下拉 3 项');
  const fontOpts = await evaluate(`[...document.querySelectorAll('#fd-font option')].map((o)=>o.value).filter(Boolean)`);
  check(fontOpts.length >= 1, `字体下拉读到文档字体（${fontOpts.join('/')}）`);
  check((await evaluate(`document.querySelectorAll('.modal-mask').length`)) === 0, '没有灰罩');
  const ov = await evaluate(`(() => { const b=document.querySelector('.find-win .win-body'); return b ? b.scrollWidth - b.clientWidth : -1; })()`);
  check(ov === 0, `弹窗无横向溢出（${ov}）`);

  // 效果筛选
  await setField('#fd-effect', 'feather', 'HTMLSelectElement');
  check((await count()) === 1, `效果=羽化只剩 1 条（${await sub()}）`);
  check((await evaluate(`document.querySelector('.fd-row .fd-fx')?.textContent.trim()`)) === '羽化', '结果行有「羽化」角标');
  await shot('b120-find-effect.png');

  await reset();
  check((await count()) === 2, '重置回到 2 条');

  // 字体筛选
  await setField('#fd-font', fontOpts[0], 'HTMLSelectElement');
  check((await count()) === 1, `字体=${fontOpts[0]} 命中文字 1 条（${await sub()}）`);
  check((await evaluate(`!!document.querySelector('.fd-row .fd-meta')`)), '文字行显示字号角标');
  await reset();

  // 字号区间
  await setField('#fd-minsize', '999');
  check((await count()) === 0, '字号≥999 无匹配');
  check((await evaluate(`document.querySelector('.fd-empty')?.textContent.trim()`)) === '没有符合条件的对象', '空态文案正确');
  await reset();

  // 不透明度
  await setField('#fd-maxopacity', '50');
  check((await count()) === 0, '不透明度≤50% 无匹配');
  await setField('#fd-maxopacity', '');
  await setField('#fd-minopacity', '90');
  check((await count()) === 2, '不透明度≥90% 回到 2 条');
  await reset();

  // 可见性
  await setField('#fd-vis', 'only', 'HTMLSelectElement');
  check((await count()) === 0, '只看隐藏 → 0 条');
  await setField('#fd-vis', 'all', 'HTMLSelectElement');
  check((await count()) === 2, '可见性=全部 → 2 条');

  // 排序
  await setField('#fd-sort', 'area', 'HTMLSelectElement');
  const firstArea = await evaluate(`(() => { const r=document.querySelectorAll('.fd-row')[0]; return r?.querySelector('.fd-dim')?.textContent.trim() || ''; })()`);
  check(!!firstArea && /^\d+ × \d+$/.test(firstArea), `面积排序首行是尺寸（${firstArea}）`);
  const foot = await evaluate(`document.querySelector('.find-win .fd-foot > span')?.textContent.trim() || ''`);
  check(foot.includes('面积从大到小'), `页脚条件摘要带排序（${foot}）`);
  await shot('b120-find-full.png');

  // 复制清单
  await evaluate(`document.querySelector('#fd-copy').click()`);
  await sleep(700);
  const copied = await evaluate(`document.querySelector('.find-win .fd-foot > span')?.textContent.trim() || ''`);
  check(copied === '已复制 2 行', `复制清单提示（${copied}）`);
  await sleep(1500);

  // 全部选中
  const allText = await evaluate(`[...document.querySelectorAll('.find-win .fd-foot .btn')].find((x)=>x.textContent.includes('全部选中'))?.textContent.trim() || ''`);
  check(allText.includes('2'), `全部选中按钮带数量（${allText}）`);
  await evaluate(`[...document.querySelectorAll('.find-win .fd-foot .btn')].find((x)=>x.textContent.includes('全部选中'))?.click()`);
  await sleep(700);

  await key('Escape', 27, 'Escape');
  await sleep(400);
  check((await evaluate(`document.querySelectorAll('.find-win').length`)) === 0, 'Esc 关闭查找窗');
  check((await evaluate(`document.querySelectorAll('.win').length`)) === 0, '收尾 0 浮窗');
  check(errors.length === 0, `无运行时异常（${errors.length}）`);

  console.log(fails === 0 ? 'ALL PASS' : `FAILED ${fails}`);
  ws.close();
  clearTimeout(watchdog);
  process.exit(fails === 0 ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
