import fs from 'node:fs';

const port = process.env.CDP_PORT || '9711';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 98 验收超时'); process.exit(2); }, 240000);
  const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const page = targets.find((t) => t.type === 'page');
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
  const key = async (keyName, vk, code, modifiers = 0) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers, text: keyName.length === 1 && !modifiers ? keyName : undefined });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await sleep(300);
  };
  const mouse = async (type, x, y, buttons = 0, modifiers = 0) => {
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1, modifiers });
    await sleep(60);
  };
  const drag = async (x1, y1, x2, y2, steps = 10) => {
    await mouse('mouseMoved', x1, y1);
    await mouse('mousePressed', x1, y1, 1);
    for (let i = 1; i <= steps; i++) await mouse('mouseMoved', x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps, 1);
    await mouse('mouseReleased', x2, y2);
    await sleep(420);
  };
  const setFill = (hex) => evaluate(`(() => {
    const sec=[...document.querySelectorAll('.dock-sec')].find((s)=>s.querySelector('.dock-sec-head')?.textContent.trim()==='填充');
    const inp=sec?.querySelector('input[type=color]');
    if(!inp) return null;
    const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
    inp.focus(); setter.call(inp, '${hex}');
    inp.dispatchEvent(new Event('input',{bubbles:true}));
    inp.blur();
    return inp.value.toLowerCase();
  })()`);
  const ensureMenu = async (label) => {
    for (let i = 0; i < 3; i++) {
      const n = await evaluate(`document.querySelectorAll('.menu-pop .menu-item').length`);
      if (n > 0) return true;
      await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find((x)=>x.textContent.trim()==='${label}'); b.click(); return true; })()`);
      await sleep(320);
    }
    return (await evaluate(`document.querySelectorAll('.menu-pop .menu-item').length`)) > 0;
  };
  const clickMenuItem = async (prefix) => {
    const hit = await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop .menu-item')].find((x)=>{ const l=x.querySelector('.menu-item-label'); return l && l.textContent.trim().startsWith('${prefix}'); }); if(!it) return false; it.click(); return true; })()`);
    await sleep(420);
    return hit;
  };
  const canvasHash = () => evaluate(`(() => {
    const cv=document.querySelector('.cv-canvas'); if(!cv) return '';
    const d=cv.toDataURL(); let h=0;
    for(let i=0;i<d.length;i+=97) h=(h*31+d.charCodeAt(i))|0;
    return String(h)+':'+d.length;
  })()`);
  const setNum = (sel, v) => evaluate(`(() => {
    const el=document.querySelector('${sel}');
    if(!el) return null;
    const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
    el.focus(); setter.call(el, '${v}');
    el.dispatchEvent(new Event('input',{bubbles:true}));
    el.blur();
    return el.value;
  })()`);

  await send('Runtime.enable');
  await waitFor(`document.querySelectorAll('.create-actions .btn-primary').length > 0`, 20000);
  await evaluate(`document.querySelector('.create-actions .btn-primary').click()`);
  await waitFor(`document.querySelectorAll('.editor .cv-canvas').length > 0`, 20000);
  await sleep(900);
  const geom = await evaluate(`(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; })()`);
  const at = (fx, fy) => [geom.x + geom.w * fx, geom.y + geom.h * fy];

  const selCount = () => evaluate(`Number(document.querySelector('.opt-sel-count')?.textContent ?? -1)`);
  const toast = () => evaluate(`document.querySelector('.toast')?.textContent?.trim() ?? ''`);
  const colorAt = (fx, fy) => evaluate(`(() => {
    const cv=document.querySelector('.cv-canvas'); const ctx=cv.getContext('2d');
    const x=Math.round(cv.width*${fx}), y=Math.round(cv.height*${fy});
    const d=ctx.getImageData(x,y,1,1).data; return [d[0],d[1],d[2]];
  })()`);
  const openDock = async (label) => {
    await evaluate(`(() => {
      const t=[...document.querySelectorAll('.dock-tab')].find((x)=>(x.getAttribute('aria-label')||x.getAttribute('title')||'').trim()==='${label}');
      if(t && !t.classList.contains('is-on')) t.click(); return !!t;
    })()`);
    await sleep(450);
  };
  const openLayers = () => openDock('图层');
  const stepRows = () => evaluate(`[...document.querySelectorAll('.layer-name')].filter((x)=>(x.textContent||'').trim().startsWith('混合 ')).length`);
  const expandBlendRow = async () => {
    await evaluate(`(() => {
      const c=document.querySelector('.layer-row.is-on .layer-caret');
      if(c && c.getAttribute('aria-expanded')!=='true') c.click();
      return true;
    })()`);
    await sleep(400);
  };
  const clickLayerRow = async (name) => {
    const hit = await evaluate(`(() => {
      const b=[...document.querySelectorAll('.layer-name')].find((x)=>(x.textContent||'').trim()==='${name}');
      if(!b) return false; b.click(); return true;
    })()`);
    await sleep(450);
    return hit;
  };

  const openSubMenu = async (parentLabel) => {
    for (let i = 0; i < 3; i++) {
      const n = await evaluate(`document.querySelectorAll('.menu-sub .menu-item').length`);
      if (n > 0) return true;
      await ensureMenu('对象');
      const hit = await evaluate(`(() => {
        const it=[...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item')].find((x)=>x.querySelector('.menu-item-label')?.textContent.trim()==='${parentLabel}');
        if(!it) return false; it.click(); return true;
      })()`);
      if (!hit) return false;
      await sleep(360);
    }
    return (await evaluate(`document.querySelectorAll('.menu-sub .menu-item').length`)) > 0;
  };
  const clickSubItem = async (prefix) => {
    const hit = await evaluate(`(() => {
      const it=[...document.querySelectorAll('.menu-sub .menu-item')].find((x)=>x.querySelector('.menu-item-label')?.textContent.trim().startsWith('${prefix}'));
      if(!it) return false; it.click(); return true;
    })()`);
    await sleep(450);
    return hit;
  };
  // 变换面板里的 X 字段（第一个 label 为 X 的 .field）
  const readFieldX = () => evaluate(`(() => {
    const f=[...document.querySelectorAll('.field')].find((x)=>x.querySelector('.field-label')?.textContent.trim()==='X');
    return f ? Number(f.querySelector('input')?.value) : null;
  })()`);
  const writeFieldX = (v) => evaluate(`(() => {
    const f=[...document.querySelectorAll('.field')].find((x)=>x.querySelector('.field-label')?.textContent.trim()==='X');
    if(!f) return null;
    const el=f.querySelector('input'); if(!el) return null;
    const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
    el.focus(); setter.call(el, String(${v}));
    el.dispatchEvent(new Event('input',{bubbles:true}));
    el.dispatchEvent(new Event('change',{bubbles:true}));
    el.blur();
    return el.value;
  })()`);

  const chips = () => evaluate(`[...document.querySelectorAll('#blend-spacing .chip')].map((x)=>(x.textContent||'').trim())`);
  const chipOn = () => evaluate(`(() => { const c=document.querySelector('#blend-spacing .chip.is-on'); return c?(c.textContent||'').trim():''; })()`);
  const clickChip = async (label) => {
    const hit = await evaluate(`(() => {
      const c=[...document.querySelectorAll('#blend-spacing .chip')].find((x)=>(x.textContent||'').trim()==='${label}');
      if(!c) return false; c.click(); return true;
    })()`);
    await sleep(350);
    return hit;
  };
  const foot = () => evaluate(`document.querySelector('.warp-preview')?.textContent?.trim() ?? ''`);
  const footNum = async () => Number((await foot()).replace(/[^0-9]/g, '')) || 0;
  const subMenuLabels = () => evaluate(`[...document.querySelectorAll('.menu-sub .menu-item-label')].map((x)=>(x.textContent||'').trim())`);


  // 额外 helper：任意属性字段、图层子行名、shift 点行
  const readField = (label) => evaluate(`(() => {
    const f=[...document.querySelectorAll('.field')].find((x)=>x.querySelector('.field-label')?.textContent.trim()==='${label}');
    return f ? Number(f.querySelector('input')?.value) : null;
  })()`);
  const writeField = (label, v) => evaluate(`(() => {
    const f=[...document.querySelectorAll('.field')].find((x)=>x.querySelector('.field-label')?.textContent.trim()==='${label}');
    if(!f) return null;
    const el=f.querySelector('input'); if(!el) return null;
    const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
    el.focus(); setter.call(el, String(${v}));
    el.dispatchEvent(new Event('input',{bubbles:true}));
    el.dispatchEvent(new Event('change',{bubbles:true}));
    el.blur(); return el.value;
  })()`);
  const childNames = () => evaluate(`[...document.querySelectorAll('.layer-name')].map((x)=>(x.textContent||'').trim()).filter((t)=>t!=='')`);
  const clickRowShift = async (name) => {
    const r = await evaluate(`(() => {
      const b=[...document.querySelectorAll('.layer-name')].find((x)=>(x.textContent||'').trim()==='${name}');
      if(!b) return null; const q=b.getBoundingClientRect();
      return { x: Math.round(q.x+q.width/2), y: Math.round(q.y+q.height/2) };
    })()`);
    if (!r) return false;
    await mouse('mouseMoved', r.x, r.y, 0, 8);
    await mouse('mousePressed', r.x, r.y, 1, 8);
    await mouse('mouseReleased', r.x, r.y, 0, 8);
    await sleep(420);
    return true;
  };
  const selectedName = () => evaluate(`(() => {
    const row=document.querySelector('.layer-row.is-on');
    return row ? (row.querySelector('.layer-name')?.textContent||'').trim() : '';
  })()`);

  // 1) 蓝矩形 + 红椭圆
  await key('m', 77, 'KeyM');
  await drag(...at(0.38, 0.36), ...at(0.46, 0.48), 10);
  await openLayers();
  assert(await clickLayerRow('矩形'), '图层里选中矩形');
  await openDock('属性');
  assert(await setFill('#2f6fd0') === '#2f6fd0', '矩形填蓝');

  await key('l', 76, 'KeyL');
  await drag(...at(0.60, 0.36), ...at(0.68, 0.48), 10);
  await openLayers();
  assert(await clickLayerRow('椭圆'), '图层里选中椭圆');
  await openDock('属性');
  assert(await setFill('#e0453f') === '#e0453f', '椭圆填红');
  await key('v', 86, 'KeyV');

  await openLayers();
  assert(await clickLayerRow('矩形'), '回到图层选中矩形');
  assert(await clickRowShift('椭圆'), 'Shift 加选椭圆');
  assert(await selCount() === 2, `两个形状都选中（已选 ${await selCount()}）`);

  // 2) 建立 6 步混合
  assert(await openSubMenu('混合'), '展开「混合」子菜单');
  assert(await clickSubItem('建立混合'), '点开「建立混合…」');
  await sleep(450);
  assert(await setNum('#blend-steps-num', 6) === '6', '步数填 6');
  await evaluate(`document.querySelector('.warp-modal .btn-primary').click()`);
  await sleep(1200);
  assert((await toast()).includes('6 个过渡'), `建立混合提示 6 个过渡（${await toast()}）`);
  await openLayers();
  await expandBlendRow();
  assert(await stepRows() === 6, `图层里 6 个过渡（${await stepRows()}）`);
  await shot('b98-blend.png');

  // 3) 记录直连状态下中间过渡的 Y（属性面板）
  await openDock('属性');
  await openLayers();
  assert(await clickLayerRow('混合 3'), '点中「混合 3」过渡');
  await openDock('属性');
  const yBefore = await readField('Y');
  const xBefore = await readField('X');
  assert(Number.isFinite(yBefore), `读到直连时混合 3 的 Y（${yBefore}）`);

  // 4) 钢笔画出 V 形混合轴（两端对准两个形状中心，中间抬起）
  await key('p', 80, 'KeyP');
  await mouse('mouseMoved', ...at(0.42, 0.42));
  await mouse('mousePressed', ...at(0.42, 0.42), 1);
  await mouse('mouseReleased', ...at(0.42, 0.42));
  await sleep(220);
  await mouse('mousePressed', ...at(0.53, 0.20), 1);
  await mouse('mouseReleased', ...at(0.53, 0.20));
  await sleep(220);
  await mouse('mousePressed', ...at(0.64, 0.42), 1);
  await mouse('mouseReleased', ...at(0.64, 0.42));
  await sleep(220);
  await key('Enter', 13, 'Enter');
  await sleep(700);
  await key('v', 86, 'KeyV');
  await openLayers();
  const namesAfterPen = await childNames();
  assert(namesAfterPen.includes('路径'), `钢笔落成一条「路径」（${namesAfterPen.join('|')}）`);
  await shot('b98-axis-drawn.png');

  // 5) 选「路径 + 混合组」→ 替换混合轴
  assert(await clickLayerRow('路径'), '图层里选中路径');
  assert(await clickRowShift('混合'), 'Shift 加选混合组');
  assert(await selCount() === 2, `路径与混合一起选中（已选 ${await selCount()}）`);
  assert(await openSubMenu('混合'), '展开「混合」子菜单');
  const labels98 = await subMenuLabels();
  assert(labels98.some((l) => l.startsWith('替换混合轴')), `菜单里有「替换混合轴」（${labels98.filter((l) => l.includes('轴')).join('/')}）`);
  assert(labels98.some((l) => l === '反向堆叠'), '菜单里有「反向堆叠」');
  assert(await clickSubItem('替换混合轴'), '点「替换混合轴」');
  await sleep(900);
  const spineToast = await toast();
  assert(spineToast.includes('已替换混合轴'), `提示替换混合轴（${spineToast}）`);
  assert(/轴长 \d+ px/.test(spineToast), `提示里带轴长（${spineToast}）`);
  await openLayers();
  const namesAfterSpine = await childNames();
  assert(!namesAfterSpine.includes('路径'), `路径被混合吸收、图层里不再有它（${namesAfterSpine.join('|')}）`);
  await shot('b98-spine.png');

  // 6) 过渡确实沿轴走：中间过渡的 Y 明显上移
  await openLayers();
  assert(await clickLayerRow('混合 3'), '再点中「混合 3」');
  await openDock('属性');
  const yAfter = await readField('Y');
  const xAfter = await readField('X');
  assert(yAfter < yBefore - 40, `中间过渡被抬到轴上（Y ${yBefore} → ${yAfter}）`);
  assert(xAfter > 300 && xAfter < 950, `中间过渡仍落在两个形状之间（X ${xBefore} → ${xAfter}）`);

  // 7) 反向堆叠：子行顺序整体倒过来
  await openLayers();
  await expandBlendRow();
  const kidsBefore = await childNames();
  assert(await clickLayerRow('混合'), '点回混合组行');
  assert(await openSubMenu('混合'), '展开「混合」子菜单');
  assert(await clickSubItem('反向堆叠'), '点「反向堆叠」');
  await sleep(800);
  assert((await toast()).includes('已反向堆叠'), `提示反向堆叠（${await toast()}）`);
  await openLayers();
  await expandBlendRow();
  const kidsAfter = await childNames();
  assert(kidsBefore.join('|') !== kidsAfter.join('|'), `图层子行顺序变了（${kidsAfter.join('|')}）`);
  assert(kidsAfter.slice(1).join('|') === [...kidsBefore.slice(1)].reverse().join('|'), '组内子行顺序正好整体倒过来');
  await shot('b98-reverse.png');

  // 8) 反向堆叠后几何没变：混合 3 的 Y 还是轴上位置
  await openLayers();
  assert(await clickLayerRow('混合 3'), '反向堆叠后仍点中「混合 3」');
  await openDock('属性');
  const yReversed = await readField('Y');
  assert(Math.abs(yReversed - yAfter) <= 2, `反向堆叠只换前后、不动几何（Y ${yAfter} → ${yReversed}）`);

  // 9) 取消自定义混合轴：回到直连
  await openLayers();
  assert(await clickLayerRow('混合'), '点混合组行');
  assert(await openSubMenu('混合'), '展开「混合」子菜单');
  const labelsClear = await subMenuLabels();
  assert(labelsClear.some((l) => l.startsWith('取消自定义混合轴（')), `菜单写出轴长（${labelsClear.find((l) => l.startsWith('取消自定义混合轴'))}）`);
  assert(await clickSubItem('取消自定义混合轴'), '点「取消自定义混合轴」');
  await sleep(900);
  assert((await toast()).includes('已取消自定义混合轴'), `提示取消混合轴（${await toast()}）`);
  await openLayers();
  assert(await clickLayerRow('混合 3'), '点中「混合 3」');
  await openDock('属性');
  const yCleared = await readField('Y');
  assert(Math.abs(yCleared - yBefore) <= 4, `过渡回到两端直连（Y ${yCleared} ≈ ${yBefore}）`);
  await shot('b98-cleared.png');

  // 10) 窄宽无横向溢出
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false });
  await sleep(700);
  const over98 = await evaluate(`Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth)`);
  assert(over98 === 0, `1200 宽无横向溢出（${over98}）`);
  await shot('b98-1200.png');
  await send('Emulation.clearDeviceMetricsOverride');
  await sleep(400);

  assert(errors.length === 0, `无运行时异常（${errors.length}）`);
  await shot('b98-final.png');
  console.log('\n全部通过');
  ws.close();
  clearTimeout(watchdog);
}

main().catch((e) => { console.error(e); process.exit(1); });
