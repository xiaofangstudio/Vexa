import fs from 'node:fs';

const port = process.env.CDP_PORT || '9610';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 96 验收超时'); process.exit(2); }, 240000);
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

  // 1) 画蓝矩形 + 红椭圆，建立 6 步混合
  await key('m', 77, 'KeyM');
  await drag(...at(0.18, 0.30), ...at(0.36, 0.55), 10);
  assert(await setFill('#2f6fd0') === '#2f6fd0', '矩形填蓝');
  await key('v', 86, 'KeyV');
  await mouse('mouseMoved', ...at(0.9, 0.9));
  await mouse('mousePressed', ...at(0.9, 0.9), 1);
  await mouse('mouseReleased', ...at(0.9, 0.9));
  await sleep(350);

  await key('l', 76, 'KeyL');
  await drag(...at(0.62, 0.32), ...at(0.80, 0.52), 10);
  assert(await setFill('#e0453f') === '#e0453f', '椭圆填红');
  await key('v', 86, 'KeyV');
  await mouse('mouseMoved', ...at(0.9, 0.9));
  await mouse('mousePressed', ...at(0.9, 0.9), 1);
  await mouse('mouseReleased', ...at(0.9, 0.9));
  await sleep(350);

  await mouse('mouseMoved', ...at(0.27, 0.42));
  await mouse('mousePressed', ...at(0.27, 0.42), 1);
  await mouse('mouseReleased', ...at(0.27, 0.42));
  await sleep(300);
  await mouse('mouseMoved', ...at(0.71, 0.42), 0, 8);
  await mouse('mousePressed', ...at(0.71, 0.42), 1, 8);
  await mouse('mouseReleased', ...at(0.71, 0.42), 0, 8);
  await sleep(400);
  assert(await selCount() === 2, `两个形状都选中（已选 ${await selCount()}）`);

  assert(await openSubMenu('混合'), '展开「混合」子菜单');
  assert(await clickSubItem('建立混合'), '点开「建立混合…」');
  await sleep(450);
  await setNum('#blend-steps-num', 6);
  await sleep(150);
  await evaluate(`document.querySelector('.warp-modal .btn-primary').click()`);
  await sleep(900);
  assert((await toast()).includes('已建立混合：6 个过渡'), `建立 6 步混合（${await toast()}）`);

  await openLayers();
  await expandBlendRow();
  assert(await stepRows() === 6, `图层里 6 个过渡（${await stepRows()}）`);
  const hashBlend = await canvasHash();
  // 中间过渡的 X：原对象一动，这个数就应该跟着变（过渡是活对象）
  const readStepX = async (label) => {
    await openLayers();
    await expandBlendRow();
    if (!(await clickLayerRow(label))) return null;
    await openDock('属性');
    return readFieldX();
  };
  const stepX0 = await readStepX('混合 1');
  console.log('移动前 混合1 X', stepX0);
  assert(Number.isFinite(stepX0), `读得到过渡对象的 X（${stepX0}）`);
  await shot('b96-before-move.png');

  // 2) 在图层面板选中左矩形，改用属性面板的变换 X 把它推 120px
  await openLayers();
  await expandBlendRow();
  assert(await clickLayerRow('矩形'), '图层里点中左矩形');
  assert(await selCount() === 1, `只选中左矩形（已选 ${await selCount()}）`);
  await openDock('属性');
  const x0 = await readFieldX();
  console.log('矩形 X', x0);
  assert(Number.isFinite(x0), `读得到变换面板的 X（${x0}）`);
  const hashPreMove = await canvasHash();
  await writeFieldX(x0 + 120);
  await sleep(800);

  const x1 = await readFieldX();
  assert(Math.abs(x1 - (x0 + 120)) < 1.5, `X 已改成 ${x0} → ${x1}`);
  const hashMoved = await canvasHash();
  assert(hashMoved !== hashPreMove, `画面重画（${hashPreMove} → ${hashMoved}）`);
  const stepX1 = await readStepX('混合 1');
  console.log('移动后 混合1 X', stepX1);
  const follow = stepX1 - stepX0;
  assert(Math.abs(follow) > 40, `过渡自己挪了 ${follow.toFixed(1)}px（原对象只走 120，过渡跟一半左右）`);
  assert(follow > 0 && follow < 120, `过渡位移落在 0～120 之间（${follow.toFixed(1)}）`);
  await openLayers();
  await expandBlendRow();
  assert(await stepRows() === 6, `过渡数量不变，仍是 6 个（${await stepRows()}）`);
  await shot('b96-moved.png');

  // 3) 撤销：整块回到移动前
  await evaluate(`document.querySelector('.cv-canvas').focus()`);
  await key('z', 90, 'KeyZ', 2);
  await sleep(900);
  const hashUndo = await canvasHash();
  assert(hashUndo !== hashMoved, `画面回到另一个状态（${hashMoved} → ${hashUndo}）`);
  const stepXUndo = await readStepX('混合 1');
  assert(Math.abs(stepXUndo - stepX0) < 1.5, `过渡 X 也回到 ${stepX0}（${stepXUndo}）`);
  await shot('b96-undo.png');

  // 4) 移动到底（把矩形推到右圆右侧）：过渡依然夹在两者之间
  await openLayers();
  await expandBlendRow();
  assert(await clickLayerRow('矩形'), '再次点中左矩形');
  await openDock('属性');
  const xa = await readFieldX();
  await writeFieldX(xa + 520);
  await sleep(900);
  const stepXFar = await readStepX('混合 1');
  console.log('推到最右后 混合1 X', stepXFar);
  assert(stepXFar > stepX0 + 300, `过渡被一起拖到右边（${stepX0} → ${stepXFar}）`);
  const hashFar = await canvasHash();
  assert(hashFar !== hashUndo, `画面随原对象重画（${hashUndo} → ${hashFar}）`);
  await openLayers();  await expandBlendRow();
  assert(await stepRows() === 6, `过渡仍是 6 个（${await stepRows()}）`);
  await shot('b96-far.png');

  // 5) 1200 宽
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false });
  await sleep(700);
  const over = await evaluate(`Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth)`);
  assert(over === 0, `1200 宽无横向溢出（${over}）`);
  await shot('b96-1200.png');
  await send('Emulation.clearDeviceMetricsOverride');
  await sleep(400);

  assert(errors.length === 0, `无运行时异常（${errors.length}）`);
  await shot('b96-final.png');
  clearTimeout(watchdog);
  ws.close();
  console.log('\n全部通过');
}

main().catch((e) => { console.error(e); process.exit(1); });
