/**
 * 第一百三十八批真机验收：数值框右键菜单。端口 9969。
 */
import fs from "node:fs";
import path from "node:path";

const PORT = Number(process.env.CDP_PORT || 9969);
const outDir = path.resolve("docs/shots");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  const page = list.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
  if (!page) throw new Error("没找到可调试页面");
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let seq = 0;
  const pending = new Map();
  const errors = [];
  const watchdog = setTimeout(() => { console.error("FATAL 超时"); process.exit(1); }, 150000);

  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    if (msg.method === "Runtime.exceptionThrown") errors.push(msg.params.exceptionDetails.text);
    if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") {
      errors.push(msg.params.args.map((a) => a.value ?? a.description).join(" "));
    }
  };
  const send = (method, params = {}) => new Promise((resolve) => {
    const id = ++seq;
    pending.set(id, (m) => resolve(m.result ?? {}));
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expr) => {
    const res = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
    return res.result?.value;
  };
  const waitFor = async (expr, timeout = 20000) => {
    const end = Date.now() + timeout;
    while (Date.now() < end) { if (await evaluate(expr)) return true; await sleep(220); }
    throw new Error("等待超时: " + expr);
  };
  const shot = async (name) => {
    const res = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
    fs.mkdirSync(outDir, { recursive: true });
    const file = path.join(outDir, name);
    fs.writeFileSync(file, Buffer.from(res.data, "base64"));
    console.log("screenshot", file, fs.statSync(file).size);
  };
  let fails = 0;
  const check = (cond, msg, extra = "") => {
    if (cond) console.log("PASS", msg);
    else { fails++; console.log("FAIL", msg, extra); }
  };
  const mouse = async (type, x, y, buttons = 0, button = "left") => {
    await send("Input.dispatchMouseEvent", { type, x, y, button, buttons, clickCount: 1 });
    await sleep(45);
  };
  const click = async (x, y) => {
    await mouse("mouseMoved", x, y, 0);
    await mouse("mousePressed", x, y, 1);
    await mouse("mouseReleased", x, y, 0);
    await sleep(220);
  };
  const rightClick = async (x, y) => {
    await mouse("mouseMoved", x, y, 0);
    await mouse("mousePressed", x, y, 2, "right");
    await mouse("mouseReleased", x, y, 0, "right");
    await sleep(300);
  };
  const key = async (keyName, vk, code) => {
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    await sleep(160);
  };
  const F = "document.getElementById('sc-angle-num')";
  const fv = () => evaluate(`(() => { const i=${F}; return i ? i.value : null; })()`);
  const fbox = () => evaluate(`(() => { const i=${F}; if(!i) return null; const r=i.getBoundingClientRect(); return { x: Math.round(r.x+r.width/2), y: Math.round(r.y+r.height/2) }; })()`);
  const menuItems = () => evaluate("(() => { const m=document.querySelector('.scrub-menu'); return m ? [...m.querySelectorAll('.scrub-menu-item')].map(b=>({act:b.dataset.act,label:b.textContent})) : []; })()");
  const clickItem = (act) => evaluate(`(() => { const b=document.querySelector('.scrub-menu-item[data-act="${act}"]'); if(!b) return false; b.click(); return true; })()`);

  await send("Runtime.enable");
  await waitFor("document.querySelectorAll('.create-actions .btn-primary').length > 0", 25000);
  await evaluate("document.querySelector('.create-actions .btn-primary').click()");
  await waitFor("document.querySelectorAll('.editor .cv-canvas').length > 0", 25000);
  await sleep(700);
  check((await evaluate("document.querySelector('.status-ver')?.textContent.trim()")) === "Vexa 1.3.8", "状态栏版本 1.3.8");

  const bd = await evaluate("(() => { const r=document.querySelector('.cv-canvas').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y) }; })()");
  const view = await evaluate("JSON.parse(document.querySelector('.cv-wrap').dataset.view || '{\"zoom\":1,\"panX\":0,\"panY\":0}')");
  const scr = (x, y) => [Math.round(bd.x + x * view.zoom + view.panX), Math.round(bd.y + y * view.zoom + view.panY)];
  await key("m", 77, "KeyM");
  await mouse("mouseMoved", ...scr(400, 300), 0);
  await mouse("mousePressed", ...scr(400, 300), 1);
  for (let i = 1; i <= 8; i++) await mouse("mouseMoved", ...scr(400 + 48 * i, 300 + 30 * i), 1);
  await mouse("mouseReleased", ...scr(784, 540), 0);
  await sleep(400);

  await evaluate(`(() => { const b=[...document.querySelectorAll('.menubtn')].find(x=>x.textContent.trim()==='效果'); b && b.click(); })()`);
  await sleep(300);
  await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-pop:not(.menu-sub) .menu-item')].find(x=>x.textContent.includes('风格化')); it && it.dispatchEvent(new MouseEvent('mouseenter',{bubbles:true})); it && it.click(); })()`);
  await sleep(400);
  await evaluate(`(() => { const it=[...document.querySelectorAll('.menu-sub .menu-item')].find(x=>x.textContent.includes('涂抹')); it && it.click(); })()`);
  await waitFor(`!!${F}`, 10000);
  await sleep(350);

  const b = await fbox();

  // 1. 右键弹出菜单
  await rightClick(b.x, b.y);
  const items = await menuItems();
  check(items.length >= 4, "右键弹出菜单且条目齐全", JSON.stringify(items));
  check(items.some((i) => i.act === "min"), "有设为最小");
  check(items.some((i) => i.act === "max"), "有设为最大");
  check(items.some((i) => i.act === "zero"), "有归零");
  check(items.some((i) => i.act === "copy"), "有复制数值");
  await shot("b138-menu.png");

  // 2. 点「设为最大」→ 180，菜单关闭
  await clickItem("max");
  await sleep(250);
  check((await fv()) === "180", "点设为最大落到 180", await fv());
  check((await menuItems()).length === 0, "选完菜单自动关闭");

  // 3. 右键 → 归零 → 0
  await rightClick(b.x, b.y);
  await clickItem("zero");
  await sleep(250);
  check((await fv()) === "0", "归零落到 0", await fv());

  // 4. 点菜单外部关闭
  await rightClick(b.x, b.y);
  check((await menuItems()).length > 0, "再次右键仍能弹出");
  await click(b.x - 120, b.y + 80);
  check((await menuItems()).length === 0, "点外部关闭菜单");

  // 5. 菜单不挡普通左键擦洗
  await mouse("mouseMoved", b.x, b.y, 0);
  await mouse("mousePressed", b.x, b.y, 1);
  for (let i = 1; i <= 5; i++) await mouse("mouseMoved", b.x + 6 * i, b.y, 1);
  await mouse("mouseReleased", b.x + 30, b.y, 0);
  await sleep(280);
  check(Number(await fv()) === 30, "普通左拖仍走满 30", await fv());
  await shot("b138-final.png");

  await evaluate("document.querySelector('.win-close')?.click()");
  await waitFor("document.querySelectorAll('.win').length === 0", 8000);
  await sleep(300);
  check(errors.length === 0, "无运行时异常", errors.slice(0, 2).join(" | "));

  console.log(`\nFAILED=${fails}`);
  clearTimeout(watchdog);
  ws.close();
  process.exit(fails === 0 ? 0 : 1);
}

main().catch((e) => { console.error("FATAL", e); process.exit(1); });
