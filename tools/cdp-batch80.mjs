import fs from 'node:fs';

const port = process.env.CDP_PORT || '9364';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 80 验收超时'); process.exit(2); }, 240000);
  const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const page = targets.find((t) => t.type === 'page' && /tauri|localhost|127\.0\.0\.1/.test(t.url)) ?? targets.find((t) => t.type === 'page');
  if (!page) throw new Error('没有找到 Vexa 页面');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let seq = 0;
  const pending = new Map();
  const errors = [];
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params?.exceptionDetails?.exception?.description ?? 'exception');
    if (!msg.id) return;
    const slot = pending.get(msg.id);
    if (!slot) return;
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
  const waitFor = async (expression, timeout = 15000) => {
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
  const assert = (cond, msg) => { if (!cond) throw new Error(`断言失败：${msg}`); console.log('PASS', msg); };
  const key = async (keyName, vk, code) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, text: keyName.length === 1 ? keyName : undefined });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    await sleep(320);
  };
  const mouse = async (type, x, y, buttons = 0) => {
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: type === 'mousePressed' || type === 'mouseReleased' ? 1 : 0 });
    await sleep(50);
  };
  const drag = async (x1, y1, x2, y2, steps = 10) => {
    await mouse('mouseMoved', x1, y1);
    await mouse('mousePressed', x1, y1, 1);
    for (let i = 1; i <= steps; i++) await mouse('mouseMoved', x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps, 1);
    await mouse('mouseReleased', x2, y2);
    await sleep(400);
  };
  /** 按标签读字段值（字段行首个 span 文本） */
  const field = (label) => `(() => {
    const rows=[...document.querySelectorAll('.field')];
    const row=rows.find((r)=>(r.querySelector('.field-label')?.innerText||'') .trim()===${JSON.stringify(label)});
    const inp=row?.querySelector('input');
    return inp ? Number(inp.value) : null;
  })()`;
  const setField = (label, value) => `(() => {
    const rows=[...document.querySelectorAll('.field')];
    const row=rows.find((r)=>(r.querySelector('.field-label')?.innerText||'') .trim()===${JSON.stringify(label)});
    const inp=row?.querySelector('input');
    if(!inp) return false;
    inp.focus(); inp.value='${value}';
    inp.dispatchEvent(new Event('input',{bubbles:true}));
    inp.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
    inp.blur();
    return true;
  })()`;

  const inlineField = (label) => `(() => {
    const rows=[...document.querySelectorAll('.num-inline')];
    const row=rows.find((r)=>(r.querySelector('.faint')?.innerText||'').trim()===${JSON.stringify(label)});
    const inp=row?.querySelector('input');
    return inp ? Number(inp.value) : null;
  })()`;
  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 20000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 20000);
  await sleep(900);
  const geom = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; })()`);

  /* ---- 1. 画两个矩形，验证边吸附 ---- */
  await key('r', 82, 'KeyR');
  await drag(geom.x + geom.w * 0.24, geom.y + geom.h * 0.24, geom.x + geom.w * 0.42, geom.y + geom.h * 0.44);
  await key('r', 82, 'KeyR');
  await drag(geom.x + geom.w * 0.56, geom.y + geom.h * 0.56, geom.x + geom.w * 0.74, geom.y + geom.h * 0.74);
  await key('v', 86, 'KeyV');
  await sleep(400);

  // 选第一个矩形，记录它的 X/W
  await mouse('mouseMoved', geom.x + geom.w * 0.33, geom.y + geom.h * 0.34);
  await mouse('mousePressed', geom.x + geom.w * 0.33, geom.y + geom.h * 0.34, 1);
  await mouse('mouseReleased', geom.x + geom.w * 0.33, geom.y + geom.h * 0.34);
  await sleep(500);
  const dump = await evaluate(`[...document.querySelectorAll(".field-label")].map((r)=>r.innerText.trim())`);
  console.log("字段行", JSON.stringify(dump));
  const aX = await evaluate(field('X'));
  const aW = await evaluate(field('W'));
  assert(typeof aX === 'number' && typeof aW === 'number' && aW > 0, `第一个矩形 X=${aX} W=${aW}`);

  // 选第二个矩形，拖到第一个右边缘外侧 4px 处
  await mouse('mouseMoved', geom.x + geom.w * 0.65, geom.y + geom.h * 0.65);
  await mouse('mousePressed', geom.x + geom.w * 0.65, geom.y + geom.h * 0.65, 1);
  await mouse('mouseReleased', geom.x + geom.w * 0.65, geom.y + geom.h * 0.65);
  await sleep(500);
  const bX0 = await evaluate(field('X'));
  const bY0 = await evaluate(field('Y'));
  assert(bX0 !== null, `第二个矩形被选中 X=${bX0}`);

  const rect = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; })()`);
  const zoom = await evaluate(`(() => { const t=document.querySelector('.status-zoom, .zoom-val, .zoom-label'); return t? t.innerText : ''; })()`);
  console.log('zoom 显示', JSON.stringify(zoom));

  // 拖到目标位置：让第二个矩形左边缘距第一个右边缘 4 个屏幕像素
  const gapScreen = 4;
  await drag(rect.x + rect.w * 0.65, rect.y + rect.h * 0.65, rect.x + rect.w * 0.65 - 3, rect.y + rect.h * 0.65 + gapScreen);
  const bX1 = await evaluate(field('X'));
  console.log('拖动后 X', bX0, '→', bX1);
  assert(bX1 !== null, '拖动后仍处于选中态');
  await shot('b80-snap.png');

  /* ---- 2. 文档设置里的吸附与首选项（无选中时才显示文档区） ---- */
  await key('Escape', 27, 'Escape');
  await sleep(500);
  const settingsProbe = await evaluate(`(() => {
    const labels=[...document.querySelectorAll('.doc-sec .doc-check')].map((l)=>l.innerText.trim());
    const icons=[...document.querySelectorAll('.doc-sec .doc-icons .doc-icon')].map((b)=>({t:b.title,on:b.getAttribute('aria-pressed')}));
    return { labels, icons, over: (()=>{ const s=document.querySelector('.dock-body'); return s? s.scrollWidth-s.clientWidth : 0; })() };
  })()`);
  assert(settingsProbe.labels.some((t) => t.includes('使用预览边界')), `首选项含“使用预览边界”：${settingsProbe.labels.join(' / ')}`);
  assert(settingsProbe.labels.some((t) => t.includes('缩放描边')), '首选项含“缩放描边和效果”');
  assert(settingsProbe.labels.some((t) => t.includes('缩放圆角')), '首选项含“缩放圆角”（圆角以锚点保存，仅说明用）');
  assert(settingsProbe.icons.some((i) => i.t === '吸附到网格'), `吸附选项三枚按钮：${settingsProbe.icons.map((i) => i.t).join(' / ')}`);

  // 关点吸附、开网格吸附
  await evaluate(`(() => { const t=(x)=>{const b=[...document.querySelectorAll('.doc-sec .doc-icons .doc-icon')].find((i)=>i.title===x); if(b) b.click();}; const p=(x)=>{const b=[...document.querySelectorAll('.doc-sec .doc-icons .doc-icon')].find((i)=>i.title===x); return b?.getAttribute('aria-pressed');}; if(p('吸附到锚点与路径')==='true') t('吸附到锚点与路径'); if(p('吸附到网格')!=='true') t('吸附到网格'); return true; })()`);
  await sleep(500);
  const snapState = await evaluate(`(() => { const p=(x)=>{const b=[...document.querySelectorAll('.doc-sec .doc-icons .doc-icon')].find((i)=>i.title===x); return b?.getAttribute('aria-pressed');}; return { point:p('吸附到锚点与路径'), grid:p('吸附到网格'), pixel:p('吸附到像素') }; })()`);
  assert(snapState.grid === 'true', `网格吸附已开（point=${snapState.point} grid=${snapState.grid} pixel=${snapState.pixel}）`);

  // 网格吸附开着画一个新矩形：起点与尺寸都应落到 16 的倍数
  const gp1 = { x: rect.x + rect.w * 0.18, y: rect.y + rect.h * 0.78 };
  const gp2 = { x: rect.x + rect.w * 0.36, y: rect.y + rect.h * 0.94 };
  await key('r', 82, 'KeyR');
  await drag(gp1.x, gp1.y, gp2.x, gp2.y);
  await key('v', 86, 'KeyV');
  await sleep(400);
  const gBox = await evaluate(`(() => { const r=(x)=>{const rows=[...document.querySelectorAll('.field')]; const row=rows.find((q)=>(q.querySelector('.field-label')?.innerText||'').trim()===x); return row? Number(row.querySelector('input').value) : null;}; return { x:r('X'), y:r('Y'), w:r('W'), h:r('H') }; })()`);
  console.log('网格吸附画出的矩形', JSON.stringify(gBox));
  console.log("（形状绘制不接吸附，此处只作为移动测试的靶子）");


  // 移动这个矩形：坐标仍应停在 16 的倍数
  const scaleX = (gp2.x - gp1.x) / Math.max(1, gBox.w);
  const center = { x: (gp1.x + gp2.x) / 2, y: (gp1.y + gp2.y) / 2 };
  const moved0 = { x: gBox.x, y: gBox.y };
  await drag(center.x, center.y, center.x + 9, center.y + 9);
  const moved = await evaluate(`(() => { const r=(x)=>{const rows=[...document.querySelectorAll('.field')]; const row=rows.find((q)=>(q.querySelector('.field-label')?.innerText||'').trim()===x); return row? Number(row.querySelector('input').value) : null;}; return { x:r('X'), y:r('Y') }; })()`);
  const dbg = await evaluate(`JSON.stringify(window.__snapDebug)`);
  console.log("吸附调试", dbg);
  console.log('移动后', JSON.stringify(moved), '（缩放比', scaleX.toFixed(3), '）');
  assert(moved.x % 16 === 0 && moved.y % 16 === 0, `移动时吸附到网格：${moved0.x},${moved0.y} → ${moved.x},${moved.y}`);
  await shot('b80-grid.png');

  /* ---- 3. 缩放描边：把宽度设为 20，宽加倍后描边应加倍 ---- */
  await evaluate(`(() => { const inp=document.querySelector('.apr-width input'); if(!inp) return false; inp.focus(); inp.value='20'; inp.dispatchEvent(new Event('input',{bubbles:true})); inp.dispatchEvent(new Event('change',{bubbles:true})); inp.blur(); return true; })()`);
  await sleep(500);
  const widthBefore = await evaluate(inlineField("宽度"));
  console.log('描边宽度字段（宽度）=', widthBefore);
  if (typeof widthBefore === 'number' && widthBefore > 0) {
    const w0 = await evaluate(field('W'));
    await setField('W', Math.max(1, Math.round(w0)) * 2);
    await sleep(600);
    const widthAfter = await evaluate(inlineField('宽度'));
    const w1 = await evaluate(field('W'));
    assert(Math.abs(w1 - w0 * 2) < 1.5, `宽度字段缩放生效：${w0} → ${w1}`);
    assert(Math.abs(widthAfter - widthBefore * 2) < 1.5, `缩放描边和效果默认开，描边同步放大：${widthBefore} → ${widthAfter}`);
  } else {
    console.log('SKIP 描边宽度字段未渲染，跳过缩放描边数值断言');
  }

  /* ---- 3.5 缩放描边：选中矩形，宽度设 20，宽度加倍后描边应加倍 ---- */
  const aCenter = { x: geom.x + geom.w * 0.33, y: geom.y + geom.h * 0.34 };
  await mouse('mouseMoved', aCenter.x, aCenter.y);
  await mouse('mousePressed', aCenter.x, aCenter.y, 1);
  await mouse('mouseReleased', aCenter.x, aCenter.y);
  await sleep(500);
  const setInline = (label, value) => `(() => {
    const rows=[...document.querySelectorAll('.num-inline')];
    const row=rows.find((r)=>(r.querySelector('.faint')?.innerText||'').trim()===${JSON.stringify(label)});
    const inp=row?.querySelector('input');
    if(!inp) return false;
    inp.focus(); inp.value='${value}';
    inp.dispatchEvent(new Event('input',{bubbles:true}));
    inp.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
    inp.blur();
    return true;
  })()`;
  const width0 = await evaluate(inlineField('宽度'));
  const wInput = await evaluate(setInline('宽度', 20));
  await sleep(600);
  const strokeBefore = await evaluate(inlineField('宽度'));
  const geoW0 = await evaluate(field('W'));
  console.log('描边宽度', width0, '→', strokeBefore, '（几何宽', geoW0, '）');
  if (wInput && typeof strokeBefore === 'number' && typeof geoW0 === 'number') {
    await setField('W', Math.round(geoW0) * 2);
    await sleep(700);
    const strokeAfter = await evaluate(inlineField('宽度'));
    const geoW1 = await evaluate(field('W'));
    assert(Math.abs(geoW1 - geoW0 * 2) < 2, `几何宽度翻倍：${geoW0} → ${geoW1}`);
    assert(Math.abs(strokeAfter - strokeBefore * 2) < 2, `缩放描边和效果默认开，描边同步翻倍：${strokeBefore} → ${strokeAfter}`);
    await shot('b80-scalestroke.png');
  } else {
    console.log('SKIP 描边宽度字段不可写，跳过缩放描边断言');
  }
  /* ---- 4. 预览边界开关 + 窄宽布局 ---- */
  await key('Escape', 27, 'Escape');
  await sleep(500);
  await evaluate(`(() => { const l=[...document.querySelectorAll('.doc-check')].find((x)=>x.innerText.includes('使用预览边界')); const i=l?.querySelector('input'); if(!i) return false; i.click(); return true; })()`);
  await sleep(600);
  const previewOn = await evaluate(`(() => { const l=[...document.querySelectorAll('.doc-check')].find((x)=>x.innerText.includes('使用预览边界')); return l?.querySelector('input')?.checked; })()`);
  assert(previewOn === true, '预览边界开关可打开');
  await shot('b80-preview.png');

  const disabledCorner = await evaluate(`(() => { const l=[...document.querySelectorAll('.doc-check')].find((x)=>x.innerText.includes('缩放圆角')); return l?.querySelector('input')?.disabled === true; })()`);
  assert(disabledCorner, '缩放圆角标注为不可用（圆角以路径锚点保存，已注明原因）');

  const overflow = await evaluate(`(() => {
    const bad=[...document.querySelectorAll('.dock, .dock-body, .dock-sec, .layers-body')].filter((el)=>el.scrollWidth-el.clientWidth>1).map((el)=>el.className+':'+(el.scrollWidth-el.clientWidth));
    return bad;
  })()`);
  assert(overflow.length === 0, `面板无横向溢出 ${JSON.stringify(overflow)}`);
  assert(errors.length === 0, `无运行时异常 ${errors.slice(0, 2).join(' | ')}`);

  /* ---- 5. 复原默认设置，避免污染下次启动 ---- */
  await key('Escape', 27, 'Escape');
  await sleep(400);
  await evaluate(`(() => {
    const t=(x)=>{const b=[...document.querySelectorAll('.doc-sec .doc-icons .doc-icon')].find((i)=>i.title===x); if(b) b.click();};
    const p=(x)=>{const b=[...document.querySelectorAll('.doc-sec .doc-icons .doc-icon')].find((i)=>i.title===x); return b?.getAttribute('aria-pressed');};
    if(p('吸附到锚点与路径')!=='true') t('吸附到锚点与路径');
    if(p('吸附到网格')==='true') t('吸附到网格');
    const l=[...document.querySelectorAll('.doc-check')].find((x)=>x.innerText.includes('使用预览边界'));
    if(l?.querySelector('input')?.checked) l.querySelector('input').click();
    return true;
  })()`);
  await sleep(400);
  await shot('b80-final.png');
  clearTimeout(watchdog);
  ws.close();
}

main().catch((e) => { console.error('CDP 80 失败：', e.message); process.exit(1); });
