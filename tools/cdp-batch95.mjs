import fs from 'node:fs';

const port = process.env.CDP_PORT || '9510';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 95 验收超时'); process.exit(2); }, 240000);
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
  // 横切两个形状之间那条缝：ink = 非白像素数，runs = 有多少段连续的图形（一段就是一个过渡体）
  const gapScan = () => evaluate(`(() => {
    const cv=document.querySelector('.cv-canvas'); const ctx=cv.getContext('2d');
    const w=cv.width,h=cv.height;
    const y=Math.round(h*0.42);
    let ink=0, runs=0, on=false;
    const tones=new Set();
    for (let x=Math.round(w*0.40); x<Math.round(w*0.58); x+=2) {
      const d=ctx.getImageData(x,y,1,1).data;
      const solid = d[0]<248 || d[1]<248 || d[2]<248;
      if (solid) { ink++; tones.add(Math.round(d[0]/16)+'-'+Math.round(d[1]/16)+'-'+Math.round(d[2]/16)); }
      if (solid && !on) runs++;
      on = solid;
    }
    return { ink, runs, tones: tones.size };
  })()`);

  const openLayers = async () => {
    const hit = await evaluate(`(() => {
      const t=[...document.querySelectorAll('.dock-tab')].find((x)=>/图层/.test(x.textContent||'')||/图层/.test(x.getAttribute('aria-label')||''));
      if(!t) return false;
      if(!t.classList.contains('is-on')) t.click();
      return true;
    })()`);
    await sleep(450);
    return hit;
  };
  const expandBlendRow = async () => {
    const hit = await evaluate(`(() => {
      const c=document.querySelector('.layer-row.is-on .layer-caret');
      if(!c) return false;
      if(c.getAttribute('aria-expanded')!=='true') c.click();
      return true;
    })()`);
    await sleep(400);
    return hit;
  };
  const stepRows = () => evaluate(`[...document.querySelectorAll('.layer-name')].filter((x)=>(x.textContent||'').trim().startsWith('混合 ')).length`);

  const openSubMenu = async (parentLabel) => {    for (let i = 0; i < 3; i++) {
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

  // 1) 画左矩形（蓝）和右椭圆（红），先量一次干净的画布
  await key('m', 77, 'KeyM');
  await drag(...at(0.18, 0.30), ...at(0.36, 0.55), 10);
  assert(await setFill('#2f6fd0') === '#2f6fd0', '矩形填蓝');
  await key('v', 86, 'KeyV');
  await mouse('mouseMoved', ...at(0.9, 0.9));
  await mouse('mousePressed', ...at(0.9, 0.9), 1);
  await mouse('mouseReleased', ...at(0.9, 0.9));
  await sleep(400);

  await key('l', 76, 'KeyL');
  await drag(...at(0.62, 0.32), ...at(0.80, 0.52), 10);
  assert(await setFill('#e0453f') === '#e0453f', '椭圆填红');
  await key('v', 86, 'KeyV');
  await mouse('mouseMoved', ...at(0.9, 0.9));
  await mouse('mousePressed', ...at(0.9, 0.9), 1);
  await mouse('mouseReleased', ...at(0.9, 0.9));
  await sleep(400);

  const hashBefore = await canvasHash();
  const before = await gapScan();
  console.log('混合前', { hashBefore, before });
  assert(before.ink <= 2, `两形状之间是空的（非白像素 ${before.ink}）`);

  // 2) 选中两个对象（矩形点一下 + Shift 点椭圆）
  await mouse('mouseMoved', ...at(0.27, 0.42));
  await mouse('mousePressed', ...at(0.27, 0.42), 1);
  await mouse('mouseReleased', ...at(0.27, 0.42));
  await sleep(350);
  await mouse('mouseMoved', ...at(0.71, 0.42), 0, 8);
  await mouse('mousePressed', ...at(0.71, 0.42), 1, 8);
  await mouse('mouseReleased', ...at(0.71, 0.42), 0, 8);
  await sleep(400);
  assert(await selCount() === 2, `两个对象都选中（已选 ${await selCount()}）`);

  // 3) 对象 > 混合 > 建立混合…
  assert(await openSubMenu('混合'), '对象菜单里能展开「混合」子菜单');
  assert(await clickSubItem('建立混合'), '点开「建立混合…」');
  await sleep(500);
  const dlgTitle = await evaluate(`document.querySelector('.warp-modal h3')?.textContent?.trim() ?? ''`);
  assert(dlgTitle === '建立混合', `弹窗标题是「建立混合」（实际「${dlgTitle}」）`);
  await shot('b95-dialog.png');
  await setNum('#blend-steps-num', 8);
  await sleep(150);
  await evaluate(`document.querySelector('.warp-modal .btn-primary').click()`);
  await sleep(900);

  const toast1 = await toast();
  console.log('建立后提示', toast1);
  assert(toast1.includes('已建立混合：8 个过渡'), `提示写明 8 个过渡（${toast1}）`);
  assert(await selCount() === 1, `建立后选中的是混合组（已选 ${await selCount()}）`);
  const hashBlend = await canvasHash();
  assert(hashBlend !== hashBefore, `画布重画（${hashBefore} → ${hashBlend}）`);
  const blendScan = await gapScan();
  console.log('混合后空隙', blendScan);
  assert(blendScan.ink > 30, `过渡形状真的画到了两形状之间（非白像素 ${before.ink} → ${blendScan.ink}）`);
  // 图层面板里混合组展开后应该正好有 8 行「混合 n」
  await openLayers();
  await expandBlendRow();
  const rows8 = await stepRows();
  assert(rows8 === 8, `图层里混合组下挂着 8 个过渡对象（${rows8}）`);
  await shot('b95-blend.png');

  // 4) 混合选项：把步数改成 3
  assert(await openSubMenu('混合'), '再次展开「混合」');
  assert(await clickSubItem('混合选项'), '点开「混合选项…」');
  await sleep(500);
  const editTitle = await evaluate(`document.querySelector('.warp-modal h3')?.textContent?.trim() ?? ''`);
  assert(editTitle === '混合选项', `弹窗标题是「混合选项」（实际「${editTitle}」）`);
  const refill = await evaluate(`document.querySelector('#blend-steps-num')?.value ?? ''`);
  assert(refill === '8', `步数回填当前值（${refill}）`);
  await setNum('#blend-steps-num', 3);
  await sleep(150);
  await evaluate(`document.querySelector('.warp-modal .btn-primary').click()`);
  await sleep(800);
  const toast2 = await toast();
  console.log('改步数提示', toast2);
  assert(toast2.includes('混合步数改为 3 个过渡'), `提示写明改成 3 个过渡（${toast2}）`);
  await expandBlendRow();
  const rows3 = await stepRows();
  assert(rows3 === 3, `图层里只剩 3 个过渡对象（${rows3}）`);
  const fewScan = await gapScan();
  console.log('改步数后空隙', fewScan);
  assert(fewScan.ink > 0, `改步数后过渡仍可见（非白像素 ${fewScan.ink}）`);
  const hashFew = await canvasHash();
  assert(hashFew !== hashBlend, `改步数后画布重画（${hashBlend} → ${hashFew}）`);
  await shot('b95-options.png');

  // 5) 释放混合：回到两个原对象
  assert(await openSubMenu('混合'), '释放前再展开「混合」');
  assert(await clickSubItem('释放混合'), '点「释放混合」');
  await sleep(800);
  const toast3 = await toast();
  console.log('释放提示', toast3);
  assert(toast3.includes('已释放混合：移除 3 个过渡对象，恢复 2 个原对象'), `释放提示正确（${toast3}）`);
  assert(await selCount() === 2, `释放后选中两个原对象（已选 ${await selCount()}）`);
  await mouse('mouseMoved', ...at(0.9, 0.9));
  await mouse('mousePressed', ...at(0.9, 0.9), 1);
  await mouse('mouseReleased', ...at(0.9, 0.9));
  await sleep(500);
  const afterScan = await gapScan();
  const hashAfter = await canvasHash();
  assert(afterScan.ink === before.ink, `释放后空隙回到空白（${afterScan.ink}）`);
  const rows0 = await stepRows();
  assert(rows0 === 0, `释放后图层里不再有「混合 n」（${rows0}）`);
  assert(hashAfter === hashBefore, `释放后画布回到建立前（${hashBefore} → ${hashAfter}）`);
  await shot('b95-release.png');

  // 6) 1200 宽：面板 0 溢出（顺便再开一次弹窗确认窄宽下完整可见）
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false });
  await sleep(700);
  const over = await evaluate(`Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth)`);
  assert(over === 0, `1200 宽无横向溢出（${over}）`);
  await shot('b95-1200.png');
  await send('Emulation.clearDeviceMetricsOverride');
  await sleep(400);

  assert(errors.length === 0, `无运行时异常（${errors.length}）`);
  await shot('b95-final.png');
  clearTimeout(watchdog);
  ws.close();
  console.log('\n全部通过');
}

main().catch((e) => { console.error(e); process.exit(1); });
