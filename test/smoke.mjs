// Starts the real app, plays with the cat, clicks through every settings page and checks what happened.
import { _electron } from 'playwright-core';
import { createRequire } from 'node:module';
import { mkdtempSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url), win = process.platform === 'win32';
const out = path.resolve('test/out'), data = mkdtempSync(path.join(tmpdir(), 'kitty-')); mkdirSync(out, { recursive: true });
const exe = process.argv[2], wait = (ms) => new Promise((r) => setTimeout(r, ms));
const desktop = (name) => { const f = path.join(out, name + '.png');
  if (win) execFileSync('powershell', ['-NoProfile', '-Command', `Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $i=New-Object System.Drawing.Bitmap $b.Width,$b.Height; [System.Drawing.Graphics]::FromImage($i).CopyFromScreen($b.Location,[System.Drawing.Point]::Empty,$b.Size); $i.Save('${f}')`]); };
const args = exe ? [] : [process.cwd()]; if (!win) args.push('--no-sandbox');
args.push('--enable-unsafe-swiftshader'); if (!win) args.push('--use-angle=swiftshader', '--ignore-gpu-blocklist'); // these machines have no graphics card
const app = await _electron.launch({ executablePath: exe ? path.resolve(exe) : require('electron'), args, env: { ...process.env, TOOLBAR_KITTY_DATA: data } });
const errors = [];
try {
  const find = async (n) => { for (let i = 0; i < 80; i++) { const w = app.windows().find((x) => x.url().includes(n)); if (w) return w; await wait(250); } throw new Error('No window: ' + n); };
  const cat = await find('overlay.html'), set = await find('settings.html');
  for (const w of [cat, set]) { w.on('pageerror', (e) => errors.push(String(e))); w.on('console', (m) => m.type() === 'error' && errors.push(m.text())); }
  await set.waitForSelector('#nav button'); await wait(4000);

  const until = async (js, ms) => { for (const end = Date.now() + ms; Date.now() < end; await wait(150)) if (await cat.evaluate(js)) return; throw new Error('Timed out: ' + js + ' while ' + await cat.evaluate('S.name')); };
  const place = await app.evaluate(({ BrowserWindow, screen }) => { const w = BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().includes('overlay')); return { b: w.getBounds(), a: screen.getPrimaryDisplay().workArea, top: w.isAlwaysOnTop(), shown: w.isVisible() }; });
  console.log('overlay', JSON.stringify(place)); assert.ok(place.shown && place.top);
  assert.equal(place.b.y + 480, place.a.y + place.a.height, 'he stands on the top edge of the taskbar'); assert.equal(place.b.width, place.a.width);
  assert.equal(await cat.evaluate('S.name === "sleep" && !night()'), false, 'he got up to say hi');
  desktop('desktop');

  assert.equal(await set.evaluate('Cat3D.ready(true)'), true); await set.evaluate('draw()');
  for (const id of ['cat', 'home', 'play', 'needs', 'app']) { await set.evaluate((i) => { tab = i; draw(); }, id); await wait(250); await set.screenshot({ path: path.join(out, `settings-${id}.png`) }); assert.equal(await set.evaluate('document.documentElement.scrollWidth <= innerWidth'), true); }
  const send = (p) => set.evaluate((q) => { for (const k in q) change(k, q[k]); }, p);
  // 3D: he turns through facing you, he does not flip
  await cat.evaluate("Cat3D.ready(true)"); assert.equal(await cat.evaluate('solid()'), true, '3D works');
  const cursor = (x, y) => app.evaluate(({ BrowserWindow }, p) => BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('overlay')).webContents.send('cursor', p), { x, y });
  await cat.evaluate("cat.inBed=false;cat.y=0;cat.x=world.w/2;yarn.on=false;bored=now+999;nextGift=now+999;set('sit',{dur:99,next:idle})"); const mid = await cat.evaluate('cat.x'), yaws = [];
  for (let i = 0; i <= 24; i++) { await cursor(mid - 240 + i * 20, 300); await wait(110); yaws.push(+(await cat.evaluate('cat.yaw')).toFixed(2)); if (i % 6 === 0) await cat.screenshot({ path: path.join(out, `turn-${i / 6}.png`), omitBackground: true }); }
  console.log('turn', yaws.join(' ')); assert.ok(yaws[3] > 2.2 && yaws.at(-1) < 0.95 && yaws.some((y) => Math.abs(y - 1.57) < .3), 'he turns smoothly');

  // pick him up with a real mouse drag, carry him high, let go
  const bounds = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('overlay')).getBounds());
  const grabAt = await cat.evaluate("(() => { bored = now + 999; const h = headPos(); return [h.x, h.y]; })()");
  await app.evaluate(({ screen }) => { globalThis.realPoint = screen.getCursorScreenPoint; }); const point = (x, y) => app.evaluate(({ screen }, p) => { const a = screen.getPrimaryDisplay().workArea; screen.getCursorScreenPoint = () => ({ x: a.x + p.x, y: a.y + a.height - 480 + p.y }); }, { x: Math.round(x), y: Math.round(y) });
  const fire = (type, x, y, buttons) => cat.evaluate(([t, cx, cy, b]) => document.body.dispatchEvent(new PointerEvent(t, { bubbles: true, clientX: cx, clientY: cy, button: 0, buttons: b })), [type, x, y, buttons]);
  if (win) { await send({ look: 'flat' }); await wait(500); } // drawing 3D without a graphics card starves everything else
  const small = await bounds(); let dragging;
  await cat.evaluate(() => { globalThis.mouseLog = []; const t0 = performance.now(), put = (x) => mouseLog.length < 120 && mouseLog.push(Math.round(performance.now() - t0) + ' ' + x); let was = '';
    for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture', 'blur', 'resize']) addEventListener(t, (e) => put(`${t} ${e.buttons ?? ''} ${Math.round(e.clientX)},${Math.round(e.clientY)} ${S.name}`), true);
    setInterval(() => { const n = `${S.name} hold=${holding} on=${sense().on} at ${Math.round(mouse.x)},${Math.round(mouse.y)} cat ${Math.round(cat.x)},${Math.round(cat.y)}`; if (n !== was) put((was = n)); }, 100); });
  if (win) { // the real Windows mouse: hover, press, carry upwards, hold still, let go
    const X = Math.round(place.a.x + grabAt[0]), Y = Math.round(place.a.y + place.a.height - 480 + grabAt[1]);
    dragging = promisify(execFile)('powershell', ['-NoProfile', '-NonInteractive', '-Command', `Add-Type -Name M -Namespace W -MemberDefinition '[DllImport("user32.dll")] public static extern bool SetCursorPos(int x,int y); [DllImport("user32.dll")] public static extern void mouse_event(uint f,int x,int y,uint d,System.IntPtr e);'
      [void][W.M]::SetCursorPos(${X},${Y}); Start-Sleep -Milliseconds 700; Add-Type -AssemblyName System.Windows.Forms; Write-Output "moved to $([System.Windows.Forms.Cursor]::Position)"; [W.M]::mouse_event(2,0,0,0,[IntPtr]::Zero); Start-Sleep -Milliseconds 200
      1..16 | % { [void][W.M]::SetCursorPos(${X} + 8*$_, ${Y} - 28*$_); [W.M]::mouse_event(1,0,0,0,[IntPtr]::Zero); Start-Sleep -Milliseconds 50 }; Start-Sleep -Milliseconds 4000; [W.M]::mouse_event(4,0,0,0,[IntPtr]::Zero)`]); dragging.child.stdin.end(); // or PowerShell waits for input forever
    try { await until("S.name==='held' && cat.y < -350", 90000); } catch (e) { console.log('main sees', JSON.stringify(await app.evaluate(({ screen }) => screen.getCursorScreenPoint()))); console.log('powershell', JSON.stringify(await Promise.race([dragging.catch((x) => String(x)), wait(20000).then(() => 'still running')]))); console.log('mouse log', await cat.evaluate("mouseLog.join(' | ')")); throw e; } await wait(500);
  } else {
    await point(...grabAt); await wait(100); await fire('pointerdown', ...grabAt, 1); await fire('pointermove', grabAt[0] + 12, grabAt[1] - 8, 1);
    for (let i = 0; i < 16; i++) { await point(grabAt[0] + 10 * i, 380 - 32 * i); await wait(40); } await wait(400);
  }
  const up = await cat.evaluate('({ n: S.name, y: cat.y })'), big = await bounds(); console.log('held', JSON.stringify(up), big.height); assert.equal(up.n, 'held'); assert.ok(up.y < -350, 'above the old strip'); assert.ok(big.height > small.height); desktop('held-desktop');
  await cat.screenshot({ path: path.join(out, 'held.png'), omitBackground: true }); if (win) await dragging; else await fire('pointerup', 0, 0, 0); await wait(160); await cat.screenshot({ path: path.join(out, 'fall.png'), omitBackground: true });
  await until("S.name==='land'||S.name==='sit'", 5000); await wait(500); assert.equal(await cat.evaluate('cat.y'), 0, 'he lands on the taskbar'); assert.deepEqual(await bounds(), small, 'the window shrinks back'); desktop('dropped');
  await cat.evaluate("cat.y=-300;cat.x=bedX()+10;set('fall',{vx:0,vy:0})"); await until("S.name==='sleep'&&cat.inBed", 8000);
  await app.evaluate(({ screen }) => { screen.getCursorScreenPoint = globalThis.realPoint; });
  await send({ look: 'flat' }); assert.equal(await cat.evaluate('solid()'), false); await wait(200);

  await send({ coat: 'custom', size: 1.5, side: 'left', name: 'Mochi', bedColor: '#5b4bd6', bedOffset: 40 }); await wait(900);
  assert.deepEqual(await cat.evaluate('[cfg.coat, cfg.size, bedX() < world.w / 2, bowlX() > bedX(), cfg.name]'), ['custom', 1.5, true, true, 'Mochi']);
  await cat.evaluate("goToBed()"); await wait(200); desktop('custom');
  await send({ size: 9, coat: 'dragon', hotkey: 'Q' }); await wait(300); assert.deepEqual(await cat.evaluate('[cfg.size, cfg.coat, cfg.hotkey]'), [2, 'custom', 'Alt+Shift+K'], 'bad values are refused');
  await send({ size: 1, side: 'right', bedOffset: 0 }); await wait(400);

  // chase, pet and feed, driven through the same messages the app sends
  await cat.evaluate("cat.inBed=false;cat.y=0;cat.x=(minX()+maxX())/2;cat.dir=1;bored=0;set('sit',{dur:40,next:idle})"); const x = await cat.evaluate('cat.x'); const seen = new Set();
  for (let i = 0; i < 60; i++) { await cursor(x + 200 + 70 * Math.sin(i), 440 + 10 * Math.cos(i)); await wait(50); seen.add(await cat.evaluate('S.name')); }
  console.log('chase', [...seen]); assert.ok(seen.has('swat') && seen.has('stalk'));
  await cat.evaluate("cat.dir=1;bored=now+99;set('sit',{dur:40,next:idle})"); const px = await cat.evaluate('cat.x'); seen.clear();
  for (let i = 0; i < 50; i++) { await cursor(px + (i % 6) * 5, 418 + (i % 3) * 4); await wait(50); seen.add(await cat.evaluate('S.name')); }
  console.log('pet', [...seen]); assert.ok(seen.has('pet'));
  await cat.evaluate("state.hunger=80;set('sit',{dur:9,next:idle})"); await set.evaluate("kitty.send('do','feed')"); await until('state.hunger < 20', 45000);
  // the yarn has to be on screen, not just in his head
  await cat.evaluate("cat.y=0;set('sit',{dur:9,next:idle})"); await set.evaluate("kitty.send('do','toss')"); await wait(700);
  const ball = () => cat.evaluate("(() => { const r = $('yarn').getBoundingClientRect(); return { w: r.width, seen: getComputedStyle($('yarn')).display !== 'none' && r.top >= 0 && (r.top + r.bottom) / 2 < world.floor && r.left >= 0 && r.right <= world.w }; })()");
  const b1 = await ball(); console.log('yarn', JSON.stringify(b1)); await cat.screenshot({ path: path.join(out, 'yarn.png'), omitBackground: true }); assert.ok(b1.w > 20 && b1.seen, 'the yarn is visible');
  await cat.evaluate('yarn.life = 0'); await wait(400); assert.equal((await ball()).w, 0, 'the yarn goes away again');
  await cat.evaluate("cat.y=0;set('leave',{kind:'sock'});cat.x=-60"); await until('gift.on', 60000);

  // every setting at once, then 30 simulated minutes on each side
  for (const side of ['left', 'right']) { await send({ side, activity: 3, playful: 2.5, sleepy: 4, hungerRate: 4, autoFeed: true, roam: .4 }); await wait(300);
    const r = await cat.evaluate(() => { const c = {}; let bad = 0; world.hidden = true; for (let i = 0; i < 54000; i++) { now += 1 / 30; if (i % 500 < 60) moved(Math.random() * world.w, 300 + Math.random() * 180); else mouse.speed *= .8; think(1 / 30, sense()); render(1 / 30, sense()); c[S.name] = 1; if (!isFinite(cat.x) || cat.x < -250 || cat.x > world.w + 250) bad++; } world.hidden = false; run(); return { bad, did: Object.keys(c) }; });
    console.log(side, JSON.stringify(r)); assert.equal(r.bad, 0); assert.ok(r.did.length > 8); }

  await send({ bedtime: true, bedFrom: '00:00', bedTo: '23:59' }); await cat.evaluate("awakeUntil=0;state.hunger=0;state.energy=60;goToBed()"); await until("S.name==='sleep'", 60000);
  const settingsShown = (on) => app.evaluate(({ BrowserWindow }, v) => { const w = BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().includes('settings')); v ? w.restore() : w.minimize(); }, on);
  await wait(2500); await settingsShown(false); await wait(1500); console.log('before', JSON.stringify(await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().includes('overlay')); return { shown: w.isVisible(), b: w.getBounds() }; })), await cat.evaluate("JSON.stringify({ n: S.name, x: cat.x, y: cat.y, hidden: world.hidden, w: world.w, floor: world.floor, op: $('stage').style.opacity, mouse, coat: cfg.coat })")); desktop('shown');
  await cat.evaluate("kitty.send('do','hide')"); await wait(1000);
  if (win) { // on the real desktop, he, his bed and his bowl are the only things the layer may draw
    desktop('hidden');
    const d = await app.evaluate(({ nativeImage, screen }, [a, b]) => { const A = nativeImage.createFromPath(a), B = nativeImage.createFromPath(b), { width, height } = A.getSize(), p = A.toBitmap(), q = B.toBitmap(), k = screen.getPrimaryDisplay().scaleFactor, wa = screen.getPrimaryDisplay().workArea, bottom = Math.round((wa.y + wa.height) * k); let home = 0, elsewhere = 0, lowest = 0;
      for (let y = Math.max(0, bottom - 480 * k); y < bottom; y++) for (let x = 0; x < width; x++) { const i = (Math.floor(y) * width + x) * 4; if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 30) { if (x > width - 270 * k && y > bottom - 170 * k) { home++; lowest = y; } else elsewhere++; } }
      return { home, elsewhere, gap: bottom - 1 - Math.floor(lowest), width, height }; }, [path.join(out, 'shown.png'), path.join(out, 'hidden.png')]);
    console.log('on the taskbar', JSON.stringify(d));
    if (d.home <= 3000) for (const n of ['desktop', 'held-desktop', 'dropped', 'custom', 'shown']) console.log('orange in', n, JSON.stringify(await app.evaluate(({ nativeImage }, f) => { const i = nativeImage.createFromPath(f), { width } = i.getSize(), p = i.toBitmap(); let c = 0, x0 = 9999, x1 = 0, y0 = 9999, y1 = 0; for (let k = 0; k < p.length; k += 4) { const b = p[k], g = p[k + 1], r = p[k + 2]; if (r > 200 && g > 110 && g < 175 && b < 95) { c++; const q = k / 4, x = q % width, y = (q - x) / width; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } } return { c, x0, x1, y0, y1 }; }, path.join(out, n + '.png')))); assert.ok(d.home > 3000, 'he is visible'); assert.ok(d.elsewhere < 400, 'the rest is see-through'); assert.ok(d.gap <= 2, 'nothing floats');
  }
  await settingsShown(true);
  const vis = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('overlay')).isVisible()); assert.equal(await vis(), false);
  if (win) { const f = await app.evaluate(({ screen }, dir) => { const m = process.mainModule.require(dir); return { on: m.supported(), full: m.fullscreenOn(screen.getPrimaryDisplay(), screen) }; }, './fullscreen'); console.log('fullscreen', JSON.stringify(f)); assert.ok(f.on); assert.equal(f.full, false); }
  await set.evaluate("tab='app';draw()"); await set.click('#check'); await wait(exe ? 8000 : 600); console.log('update:', await set.textContent('#up p')); await set.screenshot({ path: path.join(out, 'update.png') });
  await set.evaluate("kitty.send('reset')"); await wait(700); const saved = JSON.parse(readFileSync(path.join(data, 'settings.json'), 'utf8')); assert.equal(saved.name, 'Mochi'); assert.equal(saved.coat, 'ginger');
  assert.deepEqual(errors, []); console.log('ALL GOOD');
} finally { await app.close().catch(() => {}); }
