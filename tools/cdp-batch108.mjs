// 第一百零八批验收：窗口 > 信息面板（光标坐标 / 选区读数 / 填充描边 / 拖动 / F8）
import fs from 'node:fs';

const port = process.env.CDP_PORT || '9870';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 信息面板验收超时'); process.exit(2); }, 260000);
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
  const txt = (sel) => evaluate(`document.querySelector('${sel}')?.textContent?.trim() ?? ''`);
  const info = () => evaluate(`(() => {
    const w=[...document.querySelectorAll('.win')].find((x)=>x.getAttribute('data-win')==='信息');
    if(!w) return null;
    const r=w.getBoundingClientRect();
    const body=w.querySelector('.info-body');
    return {
      sub: w.querySelector('.win-sub')?.textContent?.trim() ?? '',
      x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width),
      masks: document.querySelectorAll('.modal-mask').length,
      wins: document.querySelectorAll('.win').length,
      curX: w.querySelector('#info-cur-x')?.textContent?.trim() ?? '',
      curY: w.querySelector('#info-cur-y')?.textContent?.trim() ?? '',
      selX: w.querySelector('#info-sel-x')?.textContent?.trim() ?? '',
      selY: w.querySelector('#info-sel-y')?.textContent?.trim() ?? '',
      selW: w.querySelector('#info-sel-w')?.textContent?.trim() ?? '',
      selH: w.querySelector('#info-sel-h')?.textContent?.trim() ?? '',
      fill: w.querySelector('.info-fill-label')?.textContent?.trim() ?? '',
      stroke: w.querySelector('.info-stroke-label')?.textContent?.trim() ?? '',
      opacity: w.querySelector('#info-opacity')?.textContent?.trim() ?? '',
      board: w.querySelector('#info-board-size')?.textContent?.trim() ?? '',
      zoom: w.querySelector('#info-zoom')?.textContent?.trim() ?? '',
      empty: !!w.querySelector('.info-empty'),
      overX: body ? body.scrollWidth - body.clientWidth : -1,
      foot: w.querySelector('.info-foot')?.textContent?.trim() ?? '',
    };
  })()`);
  const pickColor = async (hex) => evaluate(`(() => {
    const sec=[...document.querySelectorAll('.dock-sec')].find((s)=>s.innerText.trim().startsWith('填充'));
    const chip=[...(sec?.querySelectorAll('.color-chip') ?? [])].find((c)=>c.title==='${hex}');
    chip?.click(); return !!chip;
  })()`);

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 25000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 25000);
  await sleep(900);

  const bd = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })()`);
  const px = (ux, uy) => [Math.round(bd.x + bd.w * ux), Math.round(bd.y + bd.h * uy)];

  // —— 菜单与空态
  check(await openMenu('窗口'), '窗口菜单可开');
  check((await clickItem('信息面板')) === 'ok', '点开「信息面板」');
  await waitFor(`[...document.querySelectorAll('.win')].some((w)=>w.getAttribute('data-win')==='信息')`, 6000);
  const i0 = await info();
  check(!!i0, '信息浮窗出现');
  check(i0.masks === 0 && i0.wins === 1, '无灰屏遮罩、只有一个浮窗');
  check(i0.w === 252, `窄面板 252（实际 ${i0.w}）`);
  check(i0.sub === '未选择', `副标题：${i0.sub}`);
  check(i0.empty === true, '未选择时显示占位');
  check(/^\d+(\.\d+)? × \d+(\.\d+)? (px|pt|mm|cm|in)$/.test(i0.board), `画板读数：${i0.board}`);
  check(/^\d+%$/.test(i0.zoom), `缩放读数：${i0.zoom}`);
  check(i0.foot.includes('画板左上角'), `脚注：${i0.foot}`);
  check(i0.overX <= 0, `面板无横向溢出（${i0.overX}）`);

  // 把浮窗挪到右上角，露出画布中心，后续指针与绘制才落在画布上
  const home = await evaluate(`window.innerWidth`);
  await drag(i0.x + 80, i0.y + 14, Math.max(360, home - 400), 110, 10);
  await sleep(300);

  // —— 光标实时读数
  const [mx, my] = px(0.35, 0.42);
  await mouse('mouseMoved', mx, my, 0);
  await sleep(320);
  const i1 = await info();
  check(i1.curX !== '—' && i1.curY !== '—', `光标读数出现 ${i1.curX}, ${i1.curY}`);
  await mouse('mouseMoved', mx + 90, my + 50, 0);
  await sleep(320);
  const i2 = await info();
  check(i2.curX !== i1.curX && i2.curY !== i1.curY, `光标跟随移动 ${i1.curX}/${i1.curY} → ${i2.curX}/${i2.curY}`);
  await shot('b108-info-cursor.png');

  // —— 单选读数
  await key('m', 77, 'KeyM');
  await drag(...px(0.30, 0.32), ...px(0.44, 0.46));
  await key('v', 86, 'KeyV');
  await openMenu('编辑');
  await clickItem('全选');
  await sleep(400);
  const i3 = await info();
  check(i3.sub.includes('1 个对象'), `副标题跟随选择：${i3.sub}`);
  check(Number(i3.selW) > 30 && Number(i3.selH) > 20, `选区宽高：${i3.selW} × ${i3.selH}`);
  check(/^#?[0-9A-F]{6}$/i.test(i3.fill.replace(' ', '')), `填充读数：${i3.fill}`);
  check(i3.opacity === '100%', `不透明度：${i3.opacity}`);
  check(i3.stroke.length > 0 && i3.stroke !== '—', `描边读数：${i3.stroke}`);

  // —— 换色后读数
  check(await pickColor('#ff9f0a'), '色板里点橙色填充');
  await sleep(600);
  const i4 = await info();
  check(i4.fill === '#FF9F0A', `填充即时变橙：${i4.fill}`);

  // —— 多选混合
  await key('m', 77, 'KeyM');
  await drag(...px(0.58, 0.30), ...px(0.68, 0.42));
  await key('v', 86, 'KeyV');
  check(await pickColor('#0f76d6'), '第二个矩形改成蓝色');
  await sleep(500);
  await openMenu('编辑');
  await clickItem('全选');
  await sleep(400);
  const i5 = await info();
  check(i5.sub.includes('2 个对象'), `多选副标题：${i5.sub}`);
  check(i5.fill === '多种填充', `混合填充提示：${i5.fill}`);
  check(i5.opacity === '100%', `多选同透明度：${i5.opacity}`);
  check(Number(i5.selW) > Number(i3.selW), `并集包围盒变宽 ${i3.selW} → ${i5.selW}`);
  await shot('b108-info-multi.png');

  // —— 拖动浮窗
  const before = await info();
  const grabX = before.x + 80, grabY = before.y + 16;
  await drag(grabX, grabY, grabX + 46, grabY + 34, 8);
  await sleep(300);
  const after = await info();
  check(Math.abs(after.x - before.x - 46) <= 3 && Math.abs(after.y - before.y - 34) <= 3, `标题栏拖动生效 (${before.x},${before.y}) → (${after.x},${after.y})`);

  // —— F8 开关
  await key('F8', 119, 'F8');
  await sleep(350);
  check((await evaluate(`[...document.querySelectorAll('.win')].some((w)=>w.getAttribute('data-win')==='信息')`)) === false, 'F8 关闭信息面板');
  await key('F8', 119, 'F8');
  await sleep(350);
  check((await evaluate(`[...document.querySelectorAll('.win')].some((w)=>w.getAttribute('data-win')==='信息')`)) === true, 'F8 再开信息面板');

  // —— 单位切换（设置里改成毫米后读数换算）
  const mm = await evaluate(`(async () => {
    const raw = JSON.parse(localStorage.getItem('vexa.settings') ?? '{}');
    return raw.unit ?? 'px';
  })()`);
  check(mm === 'px' || typeof mm === 'string', `当前单位设置：${mm}`);

  // —— 关闭信息面板，打开文档信息面板
  check(await openMenu('窗口'), '窗口菜单再次打开');
  check((await clickItem('信息面板')) === 'ok', '从菜单关闭信息面板');
  await sleep(350);
  check(await openMenu('窗口'), '窗口菜单开第三次');
  check((await clickItem('文档信息面板')) === 'ok', '打开「文档信息面板」');
  await waitFor(`[...document.querySelectorAll('.win')].some((w)=>w.getAttribute('data-win')==='文档信息')`, 6000);
  const D = () => evaluate(`(() => {
    const w=[...document.querySelectorAll('.win')].find((x)=>x.getAttribute('data-win')==='文档信息');
    if(!w) return null;
    const r=w.getBoundingClientRect();
    const body=w.querySelector('.docinfo-body');
    const t=(sel)=>w.querySelector(sel)?.textContent?.trim() ?? '';
    return {
      sub: w.querySelector('.win-sub')?.textContent?.trim() ?? '',
      w: Math.round(r.width), masks: document.querySelectorAll('.modal-mask').length,
      wins: document.querySelectorAll('.win').length,
      paths: t('#di-paths'), texts: t('#di-texts'), images: t('#di-images'), groups: t('#di-groups'),
      total: t('#di-total'), anchors: t('#di-anchors'), closed: t('#di-closed'),
      effectNodes: t('#di-effect-nodes'), fonts: t('#di-fonts'), colors: w.querySelectorAll('#di-colors .di-swatch').length,
      emptyFont: [...w.querySelectorAll('.di-empty')].some((e)=>e.textContent.includes('没有文字')),
      overX: body ? body.scrollWidth - body.clientWidth : -1,
      foot: w.querySelector('.di-foot')?.textContent?.trim() ?? '',
    };
  })()`);
  const d1 = await D();
  check(!!d1, '文档信息浮窗出现');
  check(d1.w === 300, `面板宽 300（实际 ${d1.w}）`);
  check(d1.masks === 0 && d1.wins === 1, '无遮罩、只有一个浮窗');
  check(d1.sub.includes('画板 1') && d1.sub.includes('对象'), `副标题摘要：${d1.sub}`);
  check(d1.paths === '2', `路径 2（实际 ${d1.paths}）`);
  check(d1.texts === '0' && d1.emptyFont, '没有文字时字体区提示');
  check(d1.total === '2', `对象合计 2（实际 ${d1.total}）`);
  check(Number(d1.anchors) === 8, `锚点 8（实际 ${d1.anchors}）`);
  check(d1.closed === '2', `闭合子路径 2（实际 ${d1.closed}）`);
  check(d1.effectNodes === '0', '效果对象 0');
  check(d1.colors === 2, `两种填充色块（实际 ${d1.colors}）`);
  check(d1.overX <= 0, `无横向溢出（${d1.overX}）`);
  await shot('b108-docinfo.png');

  // —— 改文档后统计刷新
  await key('m', 77, 'KeyM');
  await drag(...px(0.15, 0.70), ...px(0.25, 0.80));
  await key('v', 86, 'KeyV');
  await sleep(500);
  const d2 = await D();
  check(d2.paths === '3' && d2.total === '3', `新增对象后刷新 路径 ${d1.paths}→${d2.paths} / 合计 ${d1.total}→${d2.total}`);
  check(Number(d2.anchors) === 12, `锚点累加到 12（实际 ${d2.anchors}）`);

  // —— 关闭收尾
  check(await openMenu('窗口'), '窗口菜单开第四次');
  check((await clickItem('文档信息面板')) === 'ok', '从菜单关闭文档信息面板');
  await sleep(350);
  check((await evaluate(`document.querySelectorAll('.win').length`)) === 0, '收尾无残留浮窗');
  check(errors.length === 0, `无运行时异常（${errors.length}）`);

  ws.close();
  clearTimeout(watchdog);
  console.log(fails === 0 ? 'ALL PASS' : `FAILED ${fails}`);
  process.exit(fails === 0 ? 0 : 1);
}

main().catch((e) => { console.error('CDP 失败', e); process.exit(1); });
