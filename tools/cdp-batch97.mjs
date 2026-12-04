import fs from 'node:fs';

const port = process.env.CDP_PORT || '9710';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 97 验收超时'); process.exit(2); }, 240000);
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

  // 1) 蓝矩形 + 红椭圆，两个都选中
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

  // 2) 建立混合弹窗：三种间距，默认「指定的步数」
  assert(await openSubMenu('混合'), '展开「混合」子菜单');
  assert(await clickSubItem('建立混合'), '点开「建立混合…」');
  await sleep(450);
  const list = await chips();
  assert(list.length === 3, `弹窗里有三种间距（${list.join('/')}）`);
  assert(list.join('/') === '平滑颜色/指定的步数/指定的距离', `三种间距名称与 Illustrator 一致（${list.join('/')}）`);
  assert(await chipOn() === '指定的步数', `默认停在「指定的步数」（${await chipOn()}）`);
  assert(await footNum() === 12, `默认 12 个过渡（${await foot()}）`);
  await shot('b97-dialog.png');

  // 3) 切到平滑颜色：步数由颜色差自动折算
  assert(await clickChip('平滑颜色'), '点「平滑颜色」');
  const smoothFoot = await foot();
  const smoothN = await footNum();
  assert(smoothFoot.startsWith('自动'), `底栏改口为自动（${smoothFoot}）`);
  assert(smoothN >= 2 && smoothN <= 60, `平滑颜色自动给出 ${smoothN} 个过渡`);
  await shot('b97-smooth.png');
  await evaluate(`document.querySelector('.warp-modal .btn-primary').click()`);
  await sleep(1200);
  const smoothToast = await toast();
  assert(smoothToast.includes(`平滑颜色自动 ${smoothN}`), `提示平滑颜色自动步数（${smoothToast}）`);
  await openLayers();
  await expandBlendRow();
  assert(await stepRows() === smoothN, `图层里 ${smoothN} 个过渡`);
  const hashSmooth = await canvasHash();

  // 4) 菜单里能读回间距方式；改成「指定的距离」
  assert(await openSubMenu('混合'), '再次展开「混合」子菜单');
  const labels = await subMenuLabels();
  assert(labels.some((l) => l.startsWith('混合选项') && l.includes('平滑颜色')), `菜单直接写出间距方式（${labels.find((l) => l.startsWith('混合选项'))}）`);
  assert(await clickSubItem('混合选项'), '点开「混合选项…」');
  await sleep(450);
  assert(await chipOn() === '平滑颜色', `选项弹窗回填「平滑颜色」（${await chipOn()}）`);
  assert(await evaluate(`document.querySelector('#blend-distance-num').disabled`) === true, '距离输入在平滑颜色下置灰');
  assert(await clickChip('指定的距离'), '点「指定的距离」');
  assert(await evaluate(`document.querySelector('#blend-distance-num').disabled`) === false, '距离输入解禁');
  assert(await setNum('#blend-distance-num', 60) === '60', '间距填 60');
  const distFoot = await foot();
  const distN = await footNum();
  assert(distFoot.startsWith('自动'), `距离模式的底栏也是自动（${distFoot}）`);
  assert(distN >= 2 && distN <= 120, `间距 60 折出 ${distN} 个过渡`);
  await shot('b97-distance.png');
  await evaluate(`document.querySelector('.warp-modal .btn-primary').click()`);
  await sleep(1200);
  const distToast = await toast();
  assert(distToast.includes('指定的距离') && distToast.includes(`${distN}`), `提示间距改成指定的距离（${distToast}）`);
  await openLayers();
  await expandBlendRow();
  assert(await stepRows() === distN, `图层里变成 ${distN} 个过渡`);
  const hashDist = await canvasHash();
  assert(hashDist !== hashSmooth, `画面随间距重画（${hashSmooth} → ${hashDist}）`);

  // 5) 把椭圆拉远：距离模式下过渡数量自己变多
  assert(await clickLayerRow('椭圆'), '图层里点中椭圆');
  await openDock('属性');
  const ex0 = await readFieldX();
  assert(Number.isFinite(ex0), `读得到椭圆的 X（${ex0}）`);
  await evaluate(`(() => {
    const f=[...document.querySelectorAll('.field')].find((x)=>x.querySelector('.field-label')?.textContent.trim()==='X');
    const el=f.querySelector('input');
    const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
    el.focus(); setter.call(el, String(${ex0} + 420)); el.dispatchEvent(new Event('input',{bubbles:true})); el.blur();
    return el.value;
  })()`);
  await sleep(1000);
  await openLayers();
  await expandBlendRow();
  const grown = await stepRows();
  assert(grown > distN, `拉远后过渡自动变多（${distN} → ${grown}）`);
  await shot('b97-grown.png');

  // 6) 切回「指定的步数 6」：数量不再自动
  await openLayers();
  await expandBlendRow();
  assert(await clickLayerRow('混合'), '先点回混合组本身');
  assert(await openSubMenu('混合'), '第三次展开「混合」子菜单');
  assert(await clickSubItem('混合选项'), '再次点开「混合选项…」');
  await sleep(450);
  assert(await chipOn() === '指定的距离', `选项弹窗回填「指定的距离」（${await chipOn()}）`);
  assert(await clickChip('指定的步数'), '点回「指定的步数」');
  assert(await setNum('#blend-steps-num', 6) === '6', '步数填 6');
  assert(await footNum() === 6, `底栏显示 6 个过渡（${await foot()}）`);
  await evaluate(`document.querySelector('.warp-modal .btn-primary').click()`);
  await sleep(1200);
  await openLayers();
  await expandBlendRow();
  assert(await stepRows() === 6, `回到 6 个过渡（${await stepRows()}）`);
  await shot('b97-steps.png');

  // 7) 1200 宽：弹窗完整、无横向溢出
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false });
  await sleep(700);
  assert(await openSubMenu('混合'), '1200 宽展开「混合」子菜单');
  assert(await clickSubItem('混合选项'), '1200 宽点开「混合选项…」');
  await sleep(500);
  const over = await evaluate(`Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth)`);
  const modal = await evaluate(`(() => { const r=document.querySelector('.warp-modal').getBoundingClientRect(); return { x: Math.round(r.x), right: Math.round(r.right), w: Math.round(r.width) }; })()`);
  assert(over === 0, `1200 宽无横向溢出（${over}）`);
  assert(modal.x >= 0 && modal.right <= 1200, `弹窗完整在窗口内（${modal.x}–${modal.right}）`);
  await shot('b97-1200.png');
  await evaluate(`document.querySelector('.warp-modal .btn-ghost').click()`);
  await send('Emulation.clearDeviceMetricsOverride');
  await sleep(400);

  assert(errors.length === 0, `无运行时异常（${errors.length}）`);
  await shot('b97-final.png');
  console.log('\n全部通过');
  ws.close();
  clearTimeout(watchdog);
}

main().catch((e) => { console.error(e); process.exit(1); });
