// The cat's brain. The main process tells it where the taskbar and the cursor are.
const $ = (id) => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- things he remembers ---------- */
const SAVE = 'toolbar-kitty';
let cfg = Schema.defaults();
const state = { hunger: 35, energy: 90, love: 40, bowl: 0, gifts: 0, seen: Date.now() };
try { Object.assign(state, JSON.parse(localStorage.getItem(SAVE) || '{}')); } catch {}
{ // he gets peckish while the computer is off, but is never starving when you return
  const hours = clamp((Date.now() - state.seen) / 36e5, 0, 48);
  if (hours > .2) { state.hunger = Math.max(state.hunger, Math.min(72, state.hunger + hours * 8)); state.energy = Math.min(100, state.energy + hours * 40); }
}
const save = () => { state.seen = Date.now(); try { localStorage.setItem(SAVE, JSON.stringify(state)); } catch {} };

/* ---------- the place he lives ---------- */
const world = { w: 800, floor: 480, hidden: true };
const mouse = { x: -9999, y: -9999, speed: 0, moved: 0, at: 0 };
const cat = { x: 0, y: 0, dir: -1, face: -1, vx: 0, phase: 0, inBed: true, p: { ...POSES.sleep }, eye: 0, happy: 0, mouth: 0, lx: 0, ly: 0, pupil: 4, blush: 0, ear: 0, tw: 0, gift: null };
let S = { name: 'sleep', t: 0 }, now = 0;
let petting = 0, petHeat = 0, bored = 0, played = 0, nextMeow = 0, begs = 0, awakeUntil = 0, nextGift = rnd(1500, 3000), blinkAt = 2, earAt = 3, swatAt = 0, stare = 0;
const K = () => cfg.size;
const sd = () => (cfg.side === 'left' ? -1 : 1); // which end of the taskbar the bed is on
const edge = () => Math.min(cfg.bedOffset, Math.max(0, world.w - 500 * K())) + 88 * K();
const bedX = () => (sd() > 0 ? world.w - edge() : edge()), bowlX = () => bedX() - sd() * 112 * K(), doorX = () => bedX() - sd() * 98 * K();
const near = () => bedX() - sd() * 105 * K();
const far = () => { const end = sd() > 0 ? 50 * K() : world.w - 50 * K(); return near() + (end - near()) * cfg.roam; };
const minX = () => Math.min(near(), far()), maxX = () => Math.max(near(), far());
const night = () => { // inside his bedtime hours?
  if (!cfg.bedtime) return false; const m = (s) => +s.slice(0, 2) * 60 + +s.slice(3), d = new Date(), t = d.getHours() * 60 + d.getMinutes(), a = m(cfg.bedFrom), b = m(cfg.bedTo);
  return a <= b ? t >= a && t < b : t >= a || t < b; };
const set = (name, extra) => { S = { name, t: 0, ...extra }; };

function layout() {
  const k = K(), f = world.floor, at = (el, x, y) => { el.style.transform = `translate(${x}px,${y}px) scale(${k})`; };
  at($('bedBack'), bedX() - 75 * k, f - 58 * k); at($('bedFront'), bedX() - 75 * k, f - 58 * k); at($('bowl'), bowlX() - 26 * k, f - 28 * k);
  const c = $('cat'), d = Math.min(3, devicePixelRatio || 1); c.width = 240 * k * d; c.height = 190 * k * d; c.style.width = 240 * k + 'px'; c.style.height = 190 * k + 'px';
  if (cat.inBed && S.name !== 'hop') cat.x = bedX(); else if (!['leave', 'fetch', 'hop'].includes(S.name)) cat.x = clamp(cat.x, Math.min(minX(), bedX()), Math.max(maxX(), bedX()));
  $('food').style.display = state.bowl ? '' : 'none';
}

/* ---------- bubbles and bits ---------- */
let bubbleOff = 0;
function say(text, secs = 1.8, loud = false) { if (!cfg.bubbles) return; const b = $('bubble'); b.textContent = text; b.className = loud ? 'on loud' : 'on'; bubbleOff = now + secs; }
function bit(kind, text, x, y, size = 20) {
  if (world.hidden || !cfg.effects) return;
  const e = document.createElement('div'); e.className = 'bit ' + kind; e.textContent = text;
  e.style.cssText = `left:${x}px;top:${y}px;font-size:${size * K()}px;--dx:${rnd(-14, 18)}px`; $('stage').append(e);
  e.onanimationend = () => e.remove(); setTimeout(() => e.remove(), 3000);
}
const headPos = () => ({ x: cat.x + cat.face * cat.p.hx * K(), y: world.floor + (cat.y + cat.p.hy) * K() });
const heart = () => { const h = headPos(); bit('heart', '♥', h.x + rnd(-24, 14) * K(), h.y - 44 * K(), rnd(16, 26)); };

/* ---------- things you can do to him ---------- */
const asleep = () => S.name === 'sleep';
function outOfBed(next) { // hops over the rim, then does `next`
  if (!cat.inBed) return next();
  cat.dir = -sd(); set('hop', { x0: cat.x, x1: doorX(), y0: cat.y, y1: 0, dur: .55, next: () => { cat.inBed = false; next(); } });
}
const walkTo = (x, speed, next) => { x = clamp(x, Math.min(minX(), doorX()), Math.max(maxX(), doorX())); set('walk', { to: x, speed, next: next || idle }); };
function goToBed() { if (cat.inBed) return set('sleep'); walkTo(doorX(), 62, () => { cat.dir = sd(); set('hop', { x0: cat.x, x1: bedX(), y0: 0, y1: -14, dur: .55, into: true, next: () => { cat.dir = -sd(); say('*yawn*', 1.6); set('sit', { dur: 1.6, yawn: true, next: () => set('sleep') }); } }); }); }
function goEat() { outOfBed(() => walkTo(bowlX() - sd() * 44 * K(), 150, () => { cat.dir = sd(); set('eat'); })); }
function feed() { if (state.bowl) return say('it\'s full!', 1.2); state.bowl = 1; layout(); begs = 0;
  if (state.hunger < 12) return say('so full...', 1.6);
  say('FOOD!', 1.2, true); goEat(); }
function nap() { asleep() ? wake() : goToBed(); }
function wake() { awakeUntil = now + 300; state.energy = Math.max(state.energy, 35); say(pick(['mrrp?', 'mm?', '...hi']), 1.4); outOfBed(() => set('stretch')); }
const yarn = { on: false, x: 0, y: 0, vx: 0, vy: 0, r: 0, life: 0 };
function toss() { awakeUntil = now + 300; Object.assign(yarn, { on: true, x: near(), y: -90, vx: -sd() * rnd(260, 480), vy: -160, life: 26 }); bored = 0; say('!', .9, true); outOfBed(() => set('yarn')); }
const gift = { on: false, kind: 'leaf', x: 0, life: 0 };
function takeGift() { gift.on = false; $('gift').hidden = true; state.gifts++; state.love = Math.min(100, state.love + 6); say('for you!', 1.8); for (let i = 0; i < 4; i++) setTimeout(heart, i * 130); save(); }
function poke() {
  if (asleep()) return wake();
  if (cfg.hungry && state.hunger > 60 && !state.bowl) return feed();
  say(pick(['mrow', 'meow!', 'prrp', 'mew?', '!'])); heart();
}

/* ---------- deciding what to do next ---------- */
function idle() {
  if (night() && now > awakeUntil) return goToBed();
  if (cfg.autoFeed && cfg.hungry && state.hunger > 55 && !state.bowl) { state.bowl = 1; layout(); }
  if (state.bowl && state.hunger > 20) return goEat();
  if (state.energy < 14) return goToBed();
  if (cfg.hungry && state.hunger > 65 && now > nextMeow && !state.bowl) return outOfBed(() => walkTo(bowlX() - sd() * 50 * K(), 90, () => { cat.dir = sd(); set('beg', { dur: 11 }); }));
  if (cfg.gifts && nextGift < now && !gift.on) { nextGift = now + rnd(5400, 9000); return outOfBed(() => set('leave', { kind: pick(GIFTS) })); }
  const r = Math.random() * 110, lazy = 1 / cfg.activity;
  if (r < 30) return walkTo(Math.random() < .55 ? near() - sd() * rnd(0, 500) : rnd(minX(), maxX()), rnd(48, 75));
  if (r < 52) return set('sit', { dur: rnd(4, 11) * lazy, next: idle });
  if (r < 68) return set('groom', { dur: rnd(4, 8) * lazy });
  if (r < 84) return set('loaf', { dur: rnd(9, 22) * lazy });
  if (r < 90) return set('stretch');
  if (r < 95 && cfg.zoomies) { say('!!', 1, true); return walkTo(cat.x < (minX() + maxX()) / 2 ? maxX() : minX(), 430, () => walkTo(rnd(minX(), maxX()), 400)); }
  if (r < 104) { say(pick(['mrrp', 'mew', '♪', '...']), 1.6); return set('sit', { dur: 4, next: idle }); }
  return state.energy < 60 ? goToBed() : set('sit', { dur: 5, next: idle });
}

/* ---------- where your cursor is, from his point of view ---------- */
function sense() {
  const k = K(), h = headPos(), dx = mouse.x - cat.x, up = (world.floor - mouse.y) / k + cat.y, ax = Math.abs(dx) / k;
  const hx = (mouse.x - h.x) / k, hy = (mouse.y - h.y) / k;
  const onHead = (hx / 26) ** 2 + ((hy + 3) / 27) ** 2 < 1;
  const bx = (cat.p.rx + cat.p.cx) / 2, by = (cat.p.ry + cat.p.cy) / 2;
  const onBody = ((dx / k * Math.sign(cat.face) - bx) / 40) ** 2 + ((up + by) / 24) ** 2 < 1;
  const active = now - mouse.moved < 1.5;
  return { dx, ax, up, hx, hy, on: onHead || onBody, close: ax < 100 && up > -60 && up < 135, near: ax < 430 && up > -60 && up < 260, active, fast: mouse.speed > 260 / cfg.playful };
}

const FREE = ['sit', 'loaf', 'groom', 'walk', 'stretch', 'beg'];
function think(dt, m) {
  S.t += dt; const n = S.name;
  const away = n === 'sleep';
  state.hunger = clamp(state.hunger + dt * (cfg.hungry ? (away ? .006 : .013) * cfg.hungerRate : -.02), 0, 100);
  state.energy = clamp(state.energy + dt * (away ? (night() ? .09 : .2) : -.065 * cfg.sleepy), 0, 100);
  state.love = clamp(state.love - dt * .0008, 0, 100);

  // petting: slow strokes over his fur
  if (m.on && mouse.fresh) petHeat += Math.min(30, mouse.step); mouse.fresh = false;
  petHeat = Math.max(0, petHeat - dt * 30);
  if (m.on && petHeat > 45 && !['hop', 'eat', 'leave', 'fetch', 'pet'].includes(n)) {
    if (asleep()) { petting = 1.2; if (Math.random() < dt * 1.5) heart(); if (now > bubbleOff) say('prrr...', 1.5); state.love = Math.min(100, state.love + dt); }
    else { say('prrrrr', 1.6); set('pet', { back: now }); }
  }
  petting = Math.max(0, petting - dt);

  // play: stalk and swat a lively cursor
  if (cfg.chase && FREE.includes(n) && !cat.inBed && !(n === 'walk' && S.speed > 300) && now > bored) {
    if (m.close && !m.on && (m.fast || (m.active && stare > 1.2)) && now > swatAt) { set('swat', { hits: Math.floor(rnd(2, 5)), hit: 0 }); }
    else if (m.near && !m.close && m.fast && !S.hunt) { say('?', .7); set('stalk'); }
  }
  stare = m.close && !m.on ? stare + dt : 0;
  if (['swat', 'stalk'].includes(S.name)) { played += dt; if (played > 22 * cfg.playful) { played = 0; bored = now + 12 / cfg.playful; say(pick(['phew', 'hmph', '*bored*']), 1.5); set('loaf', { dur: 9 }); } } else played = Math.max(0, played - dt * .4);

  cat.vx = 0;
  switch (S.name) {
    case 'sleep':
      if (S.t > 1.5 && Math.floor(S.t / 2.4) !== Math.floor((S.t - dt) / 2.4) && !petting) { const h = headPos(); bit('z', 'z', h.x - 14 * K(), h.y - 36 * K(), rnd(15, 25)); }
      if (!night() && (state.energy > 97 || (cfg.hungry && state.hunger > 80 && state.energy > 45 && now > nextMeow))) wake(); break;
    case 'hop': { const u = Math.min(1, S.t / S.dur); cat.x = S.x0 + (S.x1 - S.x0) * u; cat.y = S.y0 + (S.y1 - S.y0) * u - Math.sin(u * Math.PI) * 42; if (S.into && u > .5) cat.inBed = true; else if (!S.into && u > .4) cat.inBed = false; if (u >= 1) S.next(); break; }
    case 'walk': move(S.to, S.speed, dt); if (Math.abs(S.to - cat.x) < 3) S.next(); break;
    case 'sit': if (S.t > S.dur) (S.next || idle)(); break;
    case 'loaf': case 'groom': if (S.t > S.dur) idle(); break;
    case 'stretch': if (S.t > 1.7) idle(); break;
    case 'pet':
      if (m.on && petHeat > 4) S.back = now; if (Math.random() < dt * 2.6) heart(); state.love = Math.min(100, state.love + dt * 1.5);
      if (now > bubbleOff + .6) say(pick(['prrrrr', 'purrrr', 'prrp ♥']), 1.6);
      if (now - S.back > 1.4) { bored = now + 3; set('sit', { dur: 4, next: idle }); } break;
    case 'stalk': { const gap = 62 * K(), to = clamp(mouse.x - Math.sign(m.dx) * gap, minX(), maxX());
      if (!m.near || now - mouse.moved > 5) { set('sit', { dur: 3, next: idle }); break; }
      if (S.t < .7) { cat.dir = Math.sign(m.dx) || 1; break; }
      if (m.close && Math.abs(to - cat.x) < 26) { set('swat', { hits: Math.floor(rnd(3, 6)), hit: 0 }); break; }
      if (Math.abs(to - cat.x) > 6) move(to, m.ax > 200 ? 260 : 120, dt); else cat.dir = Math.sign(m.dx) || 1; break; }
    case 'swat': {
      if (Math.abs(m.dx) > 8) cat.dir = Math.sign(m.dx); const beat = .34, i = Math.floor(S.t / beat);
      if (i > S.hit && S.t % beat > .1) { S.hit = i; if (m.close) { bit('pow', pick(['✶', '✦', '✸']), clamp(mouse.x, cat.x - 58 * K(), cat.x + 58 * K()) - 8, clamp(mouse.y, world.floor - 110 * K(), world.floor - 6) - 14, 24); if (Math.random() < .25) say(pick(['bap', 'bap bap', 'hyah', 'mine!']), .7); } }
      if (S.t > S.hits * beat || !m.close || m.on) { swatAt = now + rnd(.3, 1); m.near && !m.close && m.fast ? set('stalk') : set('sit', { dur: 2.5, next: idle }); } break; }
    case 'beg':
      if (Math.floor(S.t / 2.7) !== Math.floor((S.t - dt) / 2.7) || S.t === dt) { const l = begs + Math.floor(S.t / 2.7); say(l > 5 ? pick(['MEOW!!', 'MROWWW!', '!!!']) : l > 1 ? pick(['MEOW!', 'meow! meow!', '!']) : pick(['meow?', 'mew...'])  , 1.7, l > 1); S.meow = .7; }
      S.meow = Math.max(0, (S.meow || 0) - dt); if (state.bowl) goEat(); else if (S.t > S.dur) { begs += 2; nextMeow = now + rnd(120, 260); set('loaf', { dur: 14 }); } break;
    case 'eat': if (S.t > .4 && Math.random() < dt * 1.4) say(pick(['nom', 'nom nom', 'crunch']), .8);
      if (S.t > 6) { state.bowl = 0; state.hunger = Math.max(0, state.hunger - 75); state.love = Math.min(100, state.love + 5); begs = 0; layout(); heart(); say('*burp*', 1.6); save(); set('groom', { dur: 5 }); } break;
    case 'yarn': { if (!yarn.on) { set('sit', { dur: 4, next: idle }); break; } const d = yarn.x - cat.x; cat.dir = Math.sign(d) || cat.dir;
      if (Math.abs(d) > 46 * K()) move(yarn.x, 230, dt); else if (now > swatAt && yarn.y > -50) { swatAt = now + .55; S.bat = .3; yarn.vx = cat.dir * rnd(120, 480) * (yarn.x < minX() + 60 || yarn.x > maxX() - 40 ? -1 : 1); yarn.vy = -rnd(60, 300); bit('pow', '✦', yarn.x, world.floor - 40, 22); }
      S.bat = Math.max(0, (S.bat || 0) - dt); break; }
    case 'leave': { const out = sd() > 0 ? -90 * K() : world.w + 90 * K(); move(out, 95, dt); if (Math.abs(cat.x - out) < 10) set('fetch', { kind: S.kind }); break; }
    case 'fetch': if (S.t > 3) { cat.gift = S.kind; const to = rnd(minX(), maxX()); move(S.to ??= to, 110, dt); if (Math.abs(S.to - cat.x) < 3) { cat.gift = null; Object.assign(gift, { on: true, kind: S.kind, x: cat.x + cat.dir * 40 * K(), life: 900 }); showGift(); say('mrrp! ♥', 2.4); set('sit', { dur: 7, next: idle }); } } break;
  }
  if (yarn.on) { yarn.life -= dt; yarn.vy += 900 * dt; yarn.x += yarn.vx * dt; yarn.y += yarn.vy * dt; if (yarn.y > 0) { yarn.y = 0; yarn.vy *= -.55; yarn.vx *= .8; } yarn.vx *= 1 - .5 * dt; if (yarn.x < minX() - 20 || yarn.x > maxX() + 20) { yarn.vx *= -.8; yarn.x = clamp(yarn.x, minX() - 20, maxX() + 20); } yarn.r += yarn.vx * dt / 11; if (yarn.life < 0) yarn.on = false; }
  if (gift.on && (gift.life -= dt) < 0) { gift.on = false; $('gift').hidden = true; }
}
function move(to, speed, dt) { const d = to - cat.x; if (Math.abs(d) < 1) return; cat.dir = Math.sign(d); cat.vx = Math.min(speed * cfg.speed * Math.sqrt(K()), Math.abs(d) / dt) * cat.dir; cat.x += cat.vx * dt; }
function showGift() { const g = $('gift'), k = K(); g.width = g.height = 64 * k; g.style.width = g.style.height = 32 * k + 'px'; const c = g.getContext('2d'); c.scale(2 * k, 2 * k); c.translate(16, 18); drawGift(c, gift.kind); g.style.transform = `translate(${gift.x - 16 * k}px,${world.floor - 27 * k}px)`; g.hidden = false; }

/* ---------- turning a mood into a drawing ---------- */
function render(dt, m) {
  const n = S.name, t = S.t; let P = POSES.stand, eye = 1, happy = 0, mouth = 0, pupil = 4.1, arm = false, wink = false;
  let q = null, rate = 13;
  if (n === 'sleep') { P = POSES.sleep; eye = 0; if (m.ax < 120 && m.up < 170 && m.up > -60 && m.active && !petting) { eye = .75; wink = true; } }
  else if (n === 'hop') P = POSES.leap;
  else if (n === 'sit') { P = POSES.sit; if (S.yawn && t < 1.2) { mouth = 1; eye = .05; } }
  else if (n === 'loaf') { P = POSES.loaf; eye = t > 5 && !m.near ? .4 : .9; }
  else if (n === 'groom') { P = POSES.groom; eye = 0; arm = true; q = { hy: -56 + Math.sin(t * 9) * 3, fny: -44 + Math.cos(t * 9) * 3 }; }
  else if (n === 'stretch') { P = POSES.stretch; eye = .1; mouth = t > .4 && t < 1.2 ? .9 : 0; }
  else if (n === 'pet') { P = POSES.sit; happy = 1; q = { hx: 12 + Math.sin(t * 5) * 2.5, ht: Math.sin(t * 5) * .1 }; }
  else if (n === 'stalk') { P = POSES.stalk; pupil = 5.6; if (!cat.vx) q = { rx: -21 + Math.sin(t * 26) * 2 }; }
  else if (n === 'beg') { P = POSES.sit; mouth = S.meow ? 1 : 0; pupil = 5.4; q = { hy: -61 - (S.meow ? 3 : 0) }; }
  else if (n === 'eat') { P = POSES.eat; q = { hy: -26 + Math.sin(t * 11) * 3 }; eye = .5; }
  if (n === 'swat' || (n === 'yarn' && S.bat)) {
    const high = n === 'swat' && m.up > 62; P = high ? POSES.rear : POSES.sit; pupil = 5.6; arm = true; rate = 26;
    const beat = n === 'swat' ? (t % .34) / .34 : 1 - S.bat / .3, strike = Math.sin(clamp(beat * 1.5, 0, 1) * Math.PI);
    let tx = n === 'swat' ? m.ax : 44, ty = n === 'swat' ? -m.up + 5 : -6; const sx = P.cx + 1, sy = P.cy + 5, d = Math.hypot(tx - sx, ty - sy) || 1, r = Math.min(d, 46);
    tx = sx + (tx - sx) / d * r; ty = Math.min(0, sy + (ty - sy) / d * r);
    q = { fnx: 22 + (tx - 22) * strike, fny: P.cy - 8 + (ty - P.cy + 8) * strike };
  }
  const T = { ...P, ...q };
  const v = Math.abs(cat.vx) / K();
  if (v > 4) { const run = v > 200, st = run ? 15 : n === 'stalk' ? 8 : 9.5; cat.phase += v * dt * Math.PI / (2 * st) * (run ? .62 : 1);
    const g = (o) => [Math.cos(cat.phase + o) * st, Math.min(0, Math.sin(cat.phase + o)) * (run ? 11 : 7)];
    const put = (f, o) => { const [a, b] = g(o); T[f + 'x'] += a; T[f + 'y'] = b; };
    if (run) { put('rn', 0); put('rf', .5); put('fn', 2.7); put('ff', 3.2); } else { put('rn', 0); put('ff', .3); put('rf', Math.PI); put('fn', Math.PI + .3); }
    const bob = Math.sin(cat.phase * 2) * (run ? 2.6 : 1.1); T.ry += bob; T.cy -= bob; T.hy -= bob * .8; rate = 28; }
  const br = Math.sin(now * (n === 'sleep' ? 1.7 : 2.6)); T.rr += br * (n === 'sleep' ? 1 : .35); T.hy += br * .5;
  const sway = n === 'sleep' ? .4 : n === 'stalk' ? 5 : 3.4, ts = n === 'stalk' || n === 'swat' ? 8 : 2.3; T.t3x += Math.sin(now * ts) * sway; T.t2x += Math.sin(now * ts - .8) * sway * .5; if (n !== 'sleep' && n !== 'loaf') T.t3y += Math.cos(now * ts) * sway * .5;
  const e = 1 - Math.exp(-dt * rate); for (const i in T) cat.p[i] += (T[i] - cat.p[i]) * e;

  // looking at the cursor
  let lx = 0, ly = 0; const d = Math.hypot(m.hx, m.hy);
  const watching = cfg.watch && !['sleep', 'eat', 'groom', 'pet', 'hop'].includes(n) || wink;
  if (n === 'yarn') { lx = .8; ly = .6; } else if (watching && d < 520 && mouse.x > -999) { lx = clamp(m.hx / 90, -1, 1) * Math.sign(cat.face); ly = clamp(m.hy / 90, -1, 1);
    if (['sit', 'loaf', 'beg'].includes(n) && !cat.inBed && m.active && Math.abs(m.dx) > 40 * K() && lx < -.6) cat.dir = Math.sign(m.dx); }
  const le = 1 - Math.exp(-dt * 11); cat.lx += (lx - cat.lx) * le; cat.ly += (ly - cat.ly) * le;
  if (now > blinkAt) { cat.tw = .13; blinkAt = now + rnd(2, 6); } cat.tw = Math.max(0, cat.tw - dt); if (cat.tw && n !== 'sleep') eye = .02;
  if (now > earAt) { cat.ear = 1; earAt = now + rnd(3, 9); } cat.ear = Math.max(0, cat.ear - dt * 5);
  const fe = 1 - Math.exp(-dt * 26); cat.eye += (eye - cat.eye) * fe; cat.mouth += (mouth - cat.mouth) * fe; cat.pupil += (pupil - cat.pupil) * fe; cat.happy = happy; cat.blush += ((happy || petting ? 1 : .25) - cat.blush) * le;
  cat.face += (cat.dir - cat.face) * (1 - Math.exp(-dt * 22));

  const el = $('cat'), c = el.getContext('2d'), k = K(), s = el.width / 240; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, el.width, el.height);
  c.setTransform(s, 0, 0, s, 120 * s, 172 * s); const fx = Math.abs(cat.face) < .2 ? Math.sign(cat.face || 1) * .2 : cat.face; c.scale(fx, 1);
  drawCat(c, cat.p, { eye: cat.eye, happy: cat.happy, mouth: cat.mouth, lx: cat.lx, ly: cat.ly, pupil: cat.pupil, blush: cat.blush, earFlick: cat.ear * Math.sin(cat.ear * 9), tailFront: n === 'sleep' || n === 'loaf', armOver: arm, wink, gift: cat.gift }, cfg.coat);
  el.style.transform = `translate(${cat.x - 120 * k}px,${world.floor + (cat.y - 174.5) * k}px)`; el.style.zIndex = cat.inBed ? 2 : 4;
  const b = $('bubble'); if (now > bubbleOff) b.classList.remove('on'); else { const h = headPos(), w = b.offsetWidth; b.style.transform = `translate(${clamp(h.x - w / 2, 6, world.w - w - 6)}px,${h.y - 36 * k - b.offsetHeight - 6}px)`; }
  // toggleAttribute because an SVG element has no .hidden property to set
  const y = $('yarn'); y.toggleAttribute('hidden', !yarn.on); if (yarn.on) { y.style.transformOrigin = '13px 13px'; y.style.transform = `translate(${yarn.x - 13}px,${world.floor + yarn.y - 12 * k - 13}px) rotate(${yarn.r}rad) scale(${k})`; }
}

/* ---------- the quick menu ---------- */
let menuFar = 0;
function openMenu() {
  const el = $('menu'); el.hidden = false; menuFar = 0;
  el.innerHTML = `<h2></h2><div class="need">${[['Tummy', 100 - state.hunger], ['Energy', state.energy], ['Love', state.love]].map(([l, v]) => `${l}<b><i style="width:${Number(v)}%"></i></b>`).join('')}</div>
  <div class="acts"><button data-a="feed">Fill bowl</button><button data-a="toss">Toss yarn</button><button data-a="nap">${asleep() ? 'Wake up' : 'Nap time'}</button><button data-a="hide">Hide</button><button data-a="settings" style="grid-column:span 2">Settings</button></div>`;
  el.firstChild.textContent = cfg.name;
  const w = el.offsetWidth, h = el.offsetHeight; el.style.transform = `translate(${clamp(cat.x - w / 2, 6, world.w - w - 6)}px,${Math.max(4, world.floor - 104 * K() - h)}px)`;
}
const closeMenu = () => { $('menu').hidden = true; };
const ACT = { feed, toss, nap, refresh: () => { Object.assign(state, { hunger: 0, energy: 100 }); begs = 0; save(); report(); say('refreshed!', 1.6); } };
$('menu').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; closeMenu(); (ACT[b.dataset.a] || (() => kitty.send('do', b.dataset.a)))(); };

/* ---------- pointer ---------- */
function inBowl(x, y) { return Math.abs(x - bowlX()) < 28 * K() && y > world.floor - 32 * K() && y < world.floor + 2; }
function inGift(x, y) { return gift.on && Math.abs(x - gift.x) < 18 * K() && y > world.floor - 30 * K() && y < world.floor + 2; }
function moved(x, y) {
  const t = performance.now(), dt = Math.max(8, t - mouse.at) / 1000, step = Math.hypot(x - mouse.x, y - mouse.y); mouse.at = t;
  if (mouse.x < -999) { mouse.x = x; mouse.y = y; return; }
  mouse.speed = mouse.speed * .6 + Math.min(4000, step / dt) * .4;
  if (step > 1.5) { mouse.moved = now; mouse.step = step; mouse.fresh = true; } mouse.x = x; mouse.y = y;
}
addEventListener('pointerdown', (e) => {
  if (e.target.closest('button,input,#menu')) return; const open = !$('menu').hidden; if (open) closeMenu();
  if (e.button !== 0 || world.hidden) return; mouse.x = e.clientX; mouse.y = e.clientY;
  if (inGift(e.clientX, e.clientY)) takeGift(); else if (sense().on) { if (!open) poke(); } else if (inBowl(e.clientX, e.clientY)) feed();
});
addEventListener('contextmenu', (e) => { if (e.target.closest('input')) return; e.preventDefault(); mouse.x = e.clientX; mouse.y = e.clientY; if (!world.hidden && (sense().on || inBowl(e.clientX, e.clientY))) openMenu(); });

/* ---------- main loop: gentle on the battery while he sleeps ---------- */
let last = performance.now(), saveAt = 10, running = false;
function run() { if (running) return; running = true; last = performance.now(); requestAnimationFrame(tick); }
function tick(t) {
  if (world.hidden) { running = false; return; } requestAnimationFrame(tick);
  const gap = t - last, calm = S.name === 'sleep' && !petting && bubbleOff < now && mouse.speed < 5; if (gap < (calm ? 80 : 15)) return;
  last = t; const dt = Math.min(.05, gap / 1000), real = Math.min(1, gap / 1000); now += calm ? real : dt; if (performance.now() - mouse.at > 120) mouse.speed *= .8;
  let m = sense(); think(calm ? real : dt, m); m = sense(); render(dt, m);
  capture(); if (now > reportAt) { reportAt = now + 2; report(); } if (now > saveAt) { saveAt = now + 10; save(); }
}
addEventListener('pagehide', save);


/* ---------- talking to the app ---------- */
let reportAt = 0, holding = false;
const report = () => kitty.send('stats', { hunger: state.hunger, energy: state.energy, love: state.love, gifts: state.gifts, mood: S.name });
function capture() { // only catch clicks when the cursor is on him, his bowl, a gift or the menu
  const { x, y } = mouse; let on = sense().on || inBowl(x, y) || inGift(x, y); const menu = $('menu');
  if (!menu.hidden) { const r = menu.getBoundingClientRect(), d = Math.max(r.left - x, x - r.right, r.top - y, y - r.bottom); if (d < 6) on = true; menuFar = d > 60 ? menuFar + 1 : 0; if (menuFar > 90) closeMenu(); }
  if (on !== holding) { holding = on; kitty.send('capture', on); }
}
function configure(s) {
  const moved = cfg.side !== s.side || cfg.bedOffset !== s.bedOffset; cfg = s; COATS.custom = customCoat(s);
  document.body.style.setProperty('--bed', s.bedColor); document.body.style.setProperty('--bowl', s.bowlColor); $('stage').style.opacity = s.opacity;
  if (!s.bubbles) bubbleOff = 0; if (!s.gifts && gift.on) { gift.on = false; $('gift').hidden = true; }
  if (moved && started && S.name !== 'sleep') { cat.inBed = false; cat.y = 0; cat.gift = null; set('sit', { dur: 2, next: idle }); }
  layout(); if (gift.on) showGift();
}
let started = false;
kitty.on('settings', configure);
kitty.on('place', (p) => { if (p.w === world.w && p.floor === world.floor) return; Object.assign(world, p); closeMenu(); layout(); if (gift.on) showGift(); });
kitty.on('cursor', (p) => moved(p.x, p.y));
kitty.on('awake', (on) => { world.hidden = !on; if (on) { if (!started) begin(); run(); } else { closeMenu(); save(); holding = false; kitty.send('capture', false); } });
kitty.on('do', (a) => { if (Object.hasOwn(ACT, a)) ACT[a](); });
function begin() { started = true; layout(); cat.x = bedX(); cat.y = -14; cat.dir = cat.face = -sd(); set('sleep');
  setTimeout(() => { if (asleep() && !night()) { say('mrrp! hi!', 2); outOfBed(() => set('stretch')); } }, 1800); }
kitty.hello().then((h) => { configure(h.settings); kitty.send('ready'); });
