import fs from 'node:fs';

const port = process.env.CDP_PORT || '9761';
const outDir = 'D:\\20533\\deskbox\\fangwork\\Vexa\\docs\\shots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const watchdog = setTimeout(() => { console.error('CDP 溢出巡检超时'); process.exit(2); }, 240000);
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


  /* ---------- 溢出巡检 ---------- */
  const scan = async () => evaluate(`(() => {
    const roots = ['.ed-top', '.ed-tabs', '.ed-optbar', '.ed-status', '.ed-dock', '.ed-rail'];
    const issues = [];
    const nameOf = (el) => {
      const c = typeof el.className === 'string' && el.className.trim() ? el.className.trim().split(/\\s+/).slice(0, 2).join('.') : el.tagName.toLowerCase();
      const t = (el.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 12);
      return c + (t ? '「' + t + '」' : '');
    };
    for (const s of roots) {
      for (const root of document.querySelectorAll(s)) {
        if (root.scrollWidth > root.clientWidth + 1) {
          issues.push({ kind: 'container-overflow', where: s, el: nameOf(root), sw: root.scrollWidth, cw: root.clientWidth });
        }
        const rb = root.getBoundingClientRect();
        for (const el of root.querySelectorAll('*')) {
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden' || cs.position === 'fixed') continue;
          const r = el.getBoundingClientRect();
          if (r.width < 1 || r.height < 1) continue;
          if (r.right > rb.right + 1) { issues.push({ kind: 'past-right', where: s, el: nameOf(el), over: Math.round(r.right - rb.right) }); continue; }
          if (r.left < rb.left - 1) { issues.push({ kind: 'past-left', where: s, el: nameOf(el), over: Math.round(rb.left - r.left) }); continue; }
          if (cs.overflow !== 'visible' && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1 && cs.textOverflow !== 'ellipsis') {
            issues.push({ kind: 'text-clipped', where: s, el: nameOf(el), sw: el.scrollWidth, cw: el.clientWidth });
          }
        }
      }
    }
    const seen = new Set(); const out = [];
    for (const i of issues) { const k = [i.kind, i.where, i.el, i.sw, i.cw, i.over].join('|'); if (seen.has(k)) continue; seen.add(k); out.push(i); }
    return { width: window.innerWidth, issues: out.slice(0, 40) };
  })()`);

  const setW = async (w) => {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: false });
    await sleep(420);
  };
  let findings = 0;
  const report = async (tag) => {
    const r = await scan();
    if (!r.issues.length) return;
    findings += r.issues.length;
    console.log(`FAIL ${tag} @${r.width}（${r.issues.length}）`);
    for (const i of r.issues) console.log('     ', JSON.stringify(i));
  };
  const widths = [1600, 1366, 1200, 1100, 1024];
  const checkAll = async (tag) => { for (const w of widths) { await setW(w); await report(tag); } };

  // A) 空选
  await key('v', 86, 'KeyV');
  await mouse('mouseMoved', ...at(0.9, 0.9));
  await mouse('mousePressed', ...at(0.9, 0.9), 1);
  await mouse('mouseReleased', ...at(0.9, 0.9));
  await sleep(400);
  await checkAll('空选');
  console.log('A 空选 扫描完');

  // B) 单选一个矩形
  await key('m', 77, 'KeyM');
  await drag(...at(0.40, 0.36), ...at(0.48, 0.46), 8);
  await key('v', 86, 'KeyV');
  await openLayers();
  await clickLayerRow('矩形');
  await sleep(300);
  await checkAll('单选');
  console.log('B 单选 扫描完');

  // C) 编组后选中组（出现「取消编组」）
  await key('m', 77, 'KeyM');
  await drag(...at(0.56, 0.36), ...at(0.64, 0.46), 8);
  await key('v', 86, 'KeyV');
  await key('a', 65, 'KeyA', 2);
  await sleep(400);
  assert(await selCount() === 2, `全选两个形状（${await selCount()}）`);
  assert(await ensureMenu('对象'), '展开「对象」菜单');
  assert(await clickMenuItem('编组'), '点「编组」');
  await sleep(800);
  await checkAll('组选中');
  console.log('C 组选中 扫描完');

  // D) 逐个工具扫一遍（每个工具的选项栏内容都不一样）
  const toolCount = await evaluate(`document.querySelectorAll('.rail-groups .tool-btn').length`);
  console.log('工具数', toolCount);
  for (let i = 0; i < toolCount; i++) {
    const name = await evaluate(`(() => { const b=document.querySelectorAll('.rail-groups .tool-btn')[${i}]; if(!b) return ''; return b.getAttribute('aria-label') || b.getAttribute('data-tip') || String(${i}); })()`);
    await evaluate(`(() => { const b=document.querySelectorAll('.rail-groups .tool-btn')[${i}]; if(b) b.click(); return true; })()`);
    await sleep(260);
    for (const w of [1366, 1100, 1024]) {
      await setW(w);
      await report(`工具:${name}`);
    }
  }
  console.log('D 工具扫描完');

  await setW(1024);
  await sleep(300);
  // E) 工具轨悬停提示：不能被子元素的横向 overflow 切掉
  await evaluate(`(() => { const b=document.querySelectorAll('.rail-groups .tool-btn')[4]; if(b) b.scrollIntoView({block:'center'}); return true; })()`);
  const tipBox = await evaluate(`(() => { const b=document.querySelectorAll('.rail-groups .tool-btn')[4]; if(!b) return null; const r=b.getBoundingClientRect(); return { x: Math.round(r.x + r.width/2), y: Math.round(r.y + r.height/2) }; })()`);
  assert(!!tipBox, '找到工具轨按钮');
  await mouse('mouseMoved', tipBox.x, tipBox.y);
  await sleep(500);
  const tip = await evaluate(`(() => {
    const t = document.querySelector('.hover-tip');
    if (!t) return null;
    const r = t.getBoundingClientRect();
    const rail = document.querySelector('.ed-rail').getBoundingClientRect();
    return { text: (t.textContent||'').trim(), left: Math.round(r.left), right: Math.round(r.right), inside: r.right <= window.innerWidth + 0.5 && r.left >= 0, pastRail: r.left >= rail.right - 1 };
  })()`);
  assert(!!tip, `悬停出现提示（${tip ? tip.text : '没有'}）`);
  assert(tip.text.length > 0, '提示有文字');
  assert(tip.inside, `提示完整在窗口内（${tip.left}–${tip.right} / ${1024}）`);
  assert(tip.pastRail, `提示没被工具轨裁掉（左边 ${tip.left} ≥ 轨右缘）`);
  await shot('audit-tip.png');

  // F) 浮层（菜单 / 子菜单 / 弹窗）不能被窗口裁掉
  const overlayScan = async (sel, tag) => {
    const issues = await evaluate(`(() => {
      const out = [];
      for (const root of document.querySelectorAll('${sel}')) {
        const rb = root.getBoundingClientRect();
        if (rb.width < 1 || rb.height < 1) continue;
        if (rb.right > window.innerWidth + 1) out.push({ kind: 'past-window-right', over: Math.round(rb.right - window.innerWidth) });
        if (rb.left < -1) out.push({ kind: 'past-window-left', over: Math.round(-rb.left) });
        if (rb.bottom > window.innerHeight + 1) out.push({ kind: 'past-window-bottom', over: Math.round(rb.bottom - window.innerHeight) });
        const ox = getComputedStyle(root).overflowX;
        if (root.scrollWidth > root.clientWidth + 1 && ox !== 'auto' && ox !== 'scroll') out.push({ kind: 'container-overflow', sw: root.scrollWidth, cw: root.clientWidth });
        for (const el of root.querySelectorAll('*')) {
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden') continue;
          const r = el.getBoundingClientRect();
          if (r.width < 1 || r.height < 1) continue;
          const name = (typeof el.className === 'string' ? el.className : el.tagName).trim().split(/\\s+/).slice(0, 2).join('.');
          const txt = (el.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 12);
          if (r.right > rb.right + 1) { out.push({ kind: 'past-right', el: name, txt, over: Math.round(r.right - rb.right) }); continue; }
          if (cs.overflow !== 'visible' && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1 && cs.textOverflow !== 'ellipsis') out.push({ kind: 'text-clipped', el: name, txt });
        }
      }
      return out.slice(0, 20);
    })()`);
    const width = await evaluate('window.innerWidth');
    const roots = await evaluate(`document.querySelectorAll('${sel}').length`);
    if (issues.length) { findings += issues.length; console.log(`FAIL ${tag} @${width}（${issues.length}）`); for (const i of issues) console.log('     ', JSON.stringify(i)); }
    return roots;
  };
  const esc = async () => {
    for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 });
    await sleep(280);
  };
  // 关掉当前最上层弹窗：优先点「取消」，其次点遮罩
  const closeModal = async () => {
    const hit = await evaluate(`(() => {
      const mods=[...document.querySelectorAll('.modal')]; const m=mods[mods.length-1];
      if (!m) return 'none';
      const btn=[...m.querySelectorAll('button')].find((b)=>(b.textContent||'').trim()==='取消');
      if (btn) { btn.click(); return 'cancel'; }
      const mask=m.closest('.modal-mask');
      if (mask) { mask.dispatchEvent(new MouseEvent('mousedown',{ bubbles:true })); return 'mask'; }
      return 'none';
    })()`);
    await sleep(420);
    return hit;
  };
  const menuLabels = await evaluate(`[...document.querySelectorAll('.menubtn')].map((x)=>x.textContent.trim())`);
  for (const w of [1600, 1200, 1024]) {
    await setW(w);
    for (const label of menuLabels) {
      await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find((x)=>x.textContent.trim()==='${label}'); if(b) b.click(); return true; })()`);
      await sleep(280);
      const menuRoots = await overlayScan('.menu-pop:not(.menu-sub)', `菜单:${label}`);
      if (label === '对象' || label === '文件') assert(menuRoots > 0, `「${label}」菜单确实展开（${w}）`);
      const subPoint = await evaluate(`(() => {
        const it=[...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item')].find((x)=>x.querySelector('.menu-sub') || x.getAttribute('aria-haspopup')==='true');
        if (!it) return null; const r=it.getBoundingClientRect(); return { x: Math.round(r.x+r.width/2), y: Math.round(r.y+r.height/2) };
      })()`);
      if (subPoint) {
        await mouse('mouseMoved', subPoint.x, subPoint.y);
        await sleep(420);
        await overlayScan('.menu-sub', `子菜单:${label}`);
      }
      await esc();
    }
  }
  for (const w of [1200, 1024]) {
    await setW(w);
    await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find((x)=>x.textContent.trim()==='文件'); if(b) b.click(); return true; })()`);
    await sleep(320);
    await clickMenuItem('文档设置');
    await sleep(500);
    const docRoots = await overlayScan('.modal', '文档设置弹窗');
    assert(docRoots > 0, `文档设置弹窗打开（${w}）`);
    await closeModal();
    await key('e', 69, 'KeyE', 2);
    await sleep(550);
    const expRoots = await overlayScan('.modal', '导出弹窗');
    assert(expRoots > 0, `导出弹窗打开（${w}）`);
    await closeModal();
  }
  console.log('F 浮层扫描完');

  // G) 最长的菜单文案（混合子菜单带步数）与混合弹窗，在 1024 下不裁字
  await setW(1024);
  await key('v', 86, 'KeyV');
  await openLayers();
  assert(await clickLayerRow('编组'), '重新选中「编组」');
  await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find((x)=>x.textContent.trim()==='对象'); if(b) b.click(); return true; })()`);
  await sleep(300);
  assert(await clickMenuItem('取消编组'), '取消编组');
  await sleep(500);
  await openLayers();
  console.log('     G 图层名', JSON.stringify(await evaluate(`[...document.querySelectorAll('.layer-name')].map((x)=>(x.textContent||'').trim())`)));
  assert(await clickLayerRow('矩形'), '点图层「矩形」');
  const second = await evaluate(`(() => { const rows=[...document.querySelectorAll('.layer-row')].filter((x)=>(x.querySelector('.layer-name')?.textContent||'').trim()==='矩形'); if(rows.length<2) return false; rows[1].querySelector('.layer-name').dispatchEvent(new MouseEvent('click',{ bubbles:true, shiftKey:true })); return true; })()`);
  await sleep(450);
  assert(second, 'Shift 加选第二个矩形');
  console.log('     G 选区数量', await selCount());
  assert(await openSubMenu('混合'), '展开「混合」子菜单');
  await clickSubItem('建立');
  await sleep(600);
  const confirm = await evaluate(`(() => { const m=[...document.querySelectorAll('.modal')].pop(); if(!m) return 'no-modal'; const b=[...m.querySelectorAll('button')].find((x)=>(x.textContent||'').trim()==='确定'); if(!b) return 'no-ok'; b.click(); return 'ok'; })()`);
  assert(confirm === 'ok', `确定建立混合（${confirm}）`);
  await sleep(900);
  console.log('     G 混合后图层名', JSON.stringify(await evaluate(`[...document.querySelectorAll('.layer-name')].map((x)=>(x.textContent||'').trim())`)));
  const groupName = await evaluate(`(() => { const n=[...document.querySelectorAll('.layer-name')].map((x)=>(x.textContent||'').trim()).find((t)=>t==='混合'||t==='编组'); return n || ''; })()`);
  assert(!!groupName, `找到混合组行（${groupName}）`);
  assert(await clickLayerRow(groupName), '点混合组行');
  await expandBlendRow();
  assert((await stepRows()) >= 2, `混合已建立（过渡 ${await stepRows()} 行）`);
  assert(await openSubMenu('混合'), '再次展开「混合」子菜单');
  await overlayScan('.menu-sub', '混合子菜单');
  const subLabels = await evaluate(`[...document.querySelectorAll('.menu-sub .menu-item-label')].map((x)=>(x.textContent||'').trim())`);
  console.log('     混合子菜单项', JSON.stringify(subLabels));
  assert(subLabels.some((l) => l.startsWith('混合选项')), '子菜单里有带步数的混合选项');
  await clickSubItem('混合选项');
  await sleep(600);
  const blendRoots = await overlayScan('.modal', '混合弹窗');
  assert(blendRoots > 0, '混合弹窗打开');
  const modalStack = await evaluate(`document.querySelectorAll('.modal').length`);
  assert(modalStack === 1, `同一时刻只有一个弹窗（实际 ${modalStack}）`);
  const maskCount = await evaluate(`document.querySelectorAll('.modal-mask').length`);
  assert(maskCount === 1, `遮罩只有一层（实际 ${maskCount}）`);
  await shot('audit-blend-modal.png');
  await closeModal();
  await sleep(400);
  console.log('G 长文案核查完');

  await setW(1600);
  await sleep(400);
  await shot('audit-1600.png');
  await evaluate(`(() => { const t=[...document.querySelectorAll('.dock-tab')].find((x)=>(x.getAttribute('aria-label')||'')==='图层'); if(t&&!t.classList.contains('is-on')) t.click(); return true; })()`);
  await sleep(400);
  await evaluate(`(() => { const b=document.querySelectorAll('.rail-groups .tool-btn')[0]; if(b) b.click(); return true; })()`);
  await sleep(300);
  await shot('audit-1600-ok.png');
  await setW(1024);
  await sleep(450);
  await shot('audit-1024.png');
  await send('Emulation.clearDeviceMetricsOverride');
  await sleep(400);

  console.log(`\n巡检完成：${findings} 处问题`);
  if (findings > 0) process.exitCode = 3;
  ws.close();
  clearTimeout(watchdog);
}

main().catch((e) => { console.error(e); process.exit(1); });