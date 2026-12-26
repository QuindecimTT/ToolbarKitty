// Draws the cat. A pose is a bag of joint positions (feet at y=0, up is negative,
// facing right); the cat eases between poses, so every change of mood is animated.
const COATS = {
  ginger: { label: 'Ginger', fur: '#f59a3e', shade: '#d97a22', pale: '#fff1dc', line: '#5a2c10', eye: '#8fd14f', stripes: true },
  tuxedo: { label: 'Tuxedo', fur: '#3a3a48', shade: '#2a2a36', pale: '#ffffff', line: '#0f0f16', rim: '#8b8ba0', eye: '#ffd23f', socks: true },
  grey: { label: 'Grey tabby', fur: '#9aa5b4', shade: '#74808f', pale: '#eef2f6', line: '#333c47', eye: '#ffc247', stripes: true },
  cream: { label: 'Siamese', fur: '#f6e6cd', shade: '#8b6248', pale: '#fffaf0', line: '#4d3325', eye: '#5bb8f0', points: true },
};

const STAND = { rx: -21, ry: -29, rr: 17, cx: 17, cy: -30, cr: 16, hx: 32, hy: -53, ht: 0,
  rnx: -24, rny: 0, rfx: -15, rfy: 0, fnx: 21, fny: 0, ffx: 13, ffy: 0, hau: 0,
  t1x: -20, t1y: -4, t2x: -30, t2y: -26, t3x: -20, t3y: -44 };
const pose = (o) => ({ ...STAND, ...o });
const POSES = {
  stand: STAND,
  sit: pose({ rx: -10, ry: -18, rr: 19, cx: 7, cy: -34, cr: 15, hx: 12, hy: -61, rnx: 0, rfx: -4, fnx: 15, ffx: 8, hau: 1,
    t1x: -20, t1y: 10, t2x: -32, t2y: 14, t3x: -36, t3y: -2 }),
  loaf: pose({ rx: -14, ry: -18, rr: 19, cx: 11, cy: -18, cr: 17, hx: 19, hy: -43, rnx: -8, rny: -4, rfx: -12, rfy: -5, fnx: 17, fny: -3, ffx: 10, ffy: -4, hau: .8,
    t1x: -16, t1y: 10, t2x: -14, t2y: 15, t3x: 4, t3y: 14 }),
  sleep: pose({ rx: -13, ry: -17, rr: 20, cx: 10, cy: -15, cr: 17, hx: 19, hy: -19, ht: .22, rnx: -4, rny: -6, rfx: -8, rfy: -6, fnx: 12, fny: -5, ffx: 8, ffy: -5, hau: .9,
    t1x: -18, t1y: 12, t2x: 0, t2y: 17, t3x: 27, t3y: 13 }),
  stretch: pose({ rx: -20, ry: -34, cx: 15, cy: -15, cr: 14, hx: 33, hy: -27, ht: -.15, fnx: 42, ffx: 36, t1x: -10, t1y: -16, t2x: -8, t2y: -34, t3x: -20, t3y: -44 }),
  stalk: pose({ rx: -21, ry: -25, cx: 15, cy: -18, cr: 15, hx: 33, hy: -29, fnx: 25, ffx: 15, t1x: -18, t1y: 4, t2x: -32, t2y: 6, t3x: -44, t3y: -4 }),
  eat: pose({ cx: 17, cy: -23, hx: 36, hy: -26, ht: .35 }),
  groom: pose({ rx: -10, ry: -18, rr: 19, cx: 7, cy: -34, cr: 15, hx: 15, hy: -56, ht: .22, rnx: 0, rfx: -4, fnx: 24, fny: -44, ffx: 9, hau: 1,
    t1x: -20, t1y: 10, t2x: -32, t2y: 14, t3x: -36, t3y: -2 }),
  rear: pose({ rx: -10, ry: -20, rr: 19, cx: 3, cy: -46, cr: 15, hx: 9, hy: -73, rnx: 0, rfx: -7, fnx: 22, fny: -40, ffx: 18, ffy: -34, hau: 1,
    t1x: -20, t1y: 12, t2x: -34, t2y: 16, t3x: -44, t3y: 4 }),
  // hanging from the scruff of his neck, then falling and landing on his feet
  held: pose({ rx: -5, ry: -13, rr: 17, cx: 1, cy: -43, cr: 14, hx: 10, hy: -65, rnx: 9, rny: 9, rfx: 5, rfy: 7, fnx: 17, fny: -21, ffx: 14, ffy: -17, hau: .5,
    t1x: -12, t1y: 8, t2x: -16, t2y: 20, t3x: -8, t3y: 27 }),
  fall: pose({ rx: -21, ry: -31, cx: 16, cy: -31, hx: 31, hy: -52, rnx: -30, rny: 2, rfx: -24, rfy: 4, fnx: 30, fny: 2, ffx: 24, ffy: 4, t1x: -10, t1y: -18, t2x: -14, t2y: -38, t3x: -4, t3y: -52 }),
  land: pose({ rx: -20, ry: -17, cx: 15, cy: -15, cr: 15, hx: 31, hy: -28, rnx: -28, rfx: -20, fnx: 27, ffx: 19, t1x: -14, t1y: -12, t2x: -26, t2y: -26, t3x: -30, t3y: -40 }),
  leap: pose({ rx: -22, ry: -27, cx: 17, cy: -33, hx: 34, hy: -52, rnx: -38, rny: -10, rfx: -33, rfy: -14, fnx: 36, fny: -16, ffx: 31, ffy: -20 }),
};

// Outline of two circles joined together: legs, body.
function capsule(c, x1, y1, r1, x2, y2, r2) {
  const d = Math.hypot(x2 - x1, y2 - y1), a = Math.atan2(y2 - y1, x2 - x1);
  c.beginPath();
  if (d <= Math.abs(r1 - r2)) { c.arc(r1 > r2 ? x1 : x2, r1 > r2 ? y1 : y2, Math.max(r1, r2), 0, 7); return; }
  const o = Math.acos((r1 - r2) / d);
  c.arc(x1, y1, r1, a + o, a - o + Math.PI * 2);
  c.arc(x2, y2, r2, a - o, a + o);
  c.closePath();
}
const oval = (c, x, y, a, b, r = 0) => { c.beginPath(); c.ellipse(x, y, a, b, r, 0, Math.PI * 2); };

// f: {eye 0..1, wink, happy, mouth 0..1, lx, ly, pupil, tailFront, armOver, earFlick, blush}
function drawCat(c, p, f, coat) {
  const k = COATS[coat] || COATS.ginger, OUT = 2.6;
  const legCol = k.points ? k.shade : k.fur, paw = k.socks || k.stripes ? k.pale : k.shade;
  c.lineJoin = c.lineCap = 'round';
  const edge = (w = OUT) => { if (k.rim) { c.strokeStyle = k.rim; c.lineWidth = w * 2 + 2.2; c.stroke(); } c.strokeStyle = k.line; c.lineWidth = w * 2; c.stroke(); };

  const tail = () => { const bx = p.rx - p.rr * .55, by = p.ry + 2;
    c.beginPath(); c.moveTo(bx, by);
    c.bezierCurveTo(p.rx + p.t1x, p.ry + p.t1y, p.rx + p.t2x, p.ry + p.t2y, p.rx + p.t3x, p.ry + p.t3y); };
  const drawTail = () => {
    tail(); if (k.rim) { c.strokeStyle = k.rim; c.lineWidth = 9 + OUT * 2 + 2; c.stroke(); }
    c.strokeStyle = k.line; c.lineWidth = 9 + OUT * 2; c.stroke();
    c.strokeStyle = k.points ? k.shade : k.fur; c.lineWidth = 9; c.stroke();
    if (!k.points) { oval(c, p.rx + p.t3x, p.ry + p.t3y, 4.5, 4.5); c.fillStyle = k.stripes ? k.shade : k.pale; c.fill(); }
  };
  const legs = {
    rf: [p.rx + 3, p.ry + 4, p.rfx, p.rfy], ff: [p.cx - 4, p.cy + 5, p.ffx, p.ffy],
    rn: [p.rx - 1, p.ry + 4, p.rnx, p.rny], fn: [p.cx + 1, p.cy + 5, p.fnx, p.fny] };
  const legPath = ([x1, y1, x2, y2]) => capsule(c, x1, y1, 7.5, x2, y2 - 5, 5);
  const legFill = (l, far) => { legPath(l); c.fillStyle = far && !k.points ? k.shade : legCol; if (k.points) { const g = c.createLinearGradient(l[0], l[1], l[2], l[3]); g.addColorStop(.15, k.fur); g.addColorStop(.75, k.shade); c.fillStyle = g; } c.fill();
    oval(c, l[2] + 2, l[3] - 4.2, 6.6, 4.6); c.fillStyle = paw; c.fill(); };
  const legEdge = (l) => { legPath(l); edge(); oval(c, l[2] + 2, l[3] - 4.2, 6.6, 4.6); edge(); };

  if (!f.tailFront) drawTail();
  legEdge(legs.rf); legEdge(legs.ff); legFill(legs.rf, 1); legFill(legs.ff, 1);
  const body = () => capsule(c, p.rx, p.ry, p.rr, p.cx, p.cy, p.cr);
  legEdge(legs.rn); if (!f.armOver) legEdge(legs.fn); body(); edge();
  body(); c.fillStyle = k.fur; c.fill();
  c.save(); body(); c.clip();
  const ang = Math.atan2(p.cy - p.ry, p.cx - p.rx);
  c.fillStyle = k.pale; oval(c, p.cx + p.cr * .62, p.cy + p.cr * .55, p.cr * .72, p.cr * .95, ang); c.fill();
  if (k.stripes) { c.strokeStyle = k.shade; c.lineWidth = 4.2;
    for (const t of [-.12, .22, .56]) { const x = p.rx + (p.cx - p.rx) * t, y = p.ry + (p.cy - p.ry) * t, r = p.rr + (p.cr - p.rr) * t;
      c.beginPath(); c.moveTo(x + Math.sin(ang) * (r + 2), y - Math.cos(ang) * (r + 2)); c.lineTo(x + Math.sin(ang) * r * .3 - 2, y - Math.cos(ang) * r * .3); c.stroke(); } }
  c.restore();
  legFill(legs.rn);
  if (p.hau > .05) { c.globalAlpha = p.hau; oval(c, p.rx + 3, p.ry + 5, 12.5, 12); c.fillStyle = k.fur; c.fill();
    c.beginPath(); c.arc(p.rx + 3, p.ry + 5, 12, -2.4, .7); c.strokeStyle = k.stripes ? k.shade : k.rim || k.shade; c.lineWidth = 2; c.stroke(); c.globalAlpha = 1; }
  if (!f.armOver) legFill(legs.fn);

  // head
  c.save(); c.translate(p.hx, p.hy); c.rotate(p.ht);
  const ear = (s, tilt) => { c.beginPath(); c.moveTo(s * 20, -7); c.quadraticCurveTo(s * 22 + tilt, -24, s * 17 + tilt, -30); c.quadraticCurveTo(s * 8, -25, s * 4, -15); c.closePath(); };
  const skull = () => { c.beginPath(); c.moveTo(0, -18); c.bezierCurveTo(14, -19, 23, -10, 23, 1); c.bezierCurveTo(23, 13, 12, 17, 0, 17); c.bezierCurveTo(-12, 17, -23, 13, -23, 1); c.bezierCurveTo(-23, -10, -14, -19, 0, -18); c.closePath(); };
  const fl = f.earFlick * 5;
  for (const s of [-1, 1]) { ear(s, s < 0 ? -fl : 0); edge(); } skull(); edge();
  for (const s of [-1, 1]) { ear(s, s < 0 ? -fl : 0); c.fillStyle = k.points ? k.shade : k.fur; c.fill();
    c.save(); c.translate(s * 13.5 + (s < 0 ? -fl * .6 : 0), -19); c.scale(.5, .55); c.translate(-s * 12.5, 19); ear(s, 0); c.fillStyle = '#f7a8a8'; c.fill(); c.restore(); }
  skull(); c.fillStyle = k.fur; c.fill();
  const x = 3 + f.lx * 3.2, y = 1 + f.ly * 2.6;
  c.save(); skull(); c.clip();
  if (k.points) { oval(c, x, y + 4, 15, 12); c.globalAlpha = .75; c.fillStyle = k.shade; c.fill(); c.globalAlpha = 1; }
  else { oval(c, x, y + 9, 12, 8.5); c.fillStyle = k.pale; c.fill(); }
  if (k.socks) { c.beginPath(); c.moveTo(x, y - 12); c.lineTo(x + 5, y + 6); c.lineTo(x - 5, y + 6); c.fillStyle = k.pale; c.fill(); }
  if (k.stripes) { c.strokeStyle = k.shade; c.lineWidth = 3.4;
    for (const s of [-6, 0, 6]) { c.beginPath(); c.moveTo(x * .6 + s, -20); c.lineTo(x * .6 + s * .8, s ? -12.5 : -10); c.stroke(); }
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 24, 3); c.lineTo(s * 18 + 1, 4.5); c.stroke(); } }
  c.restore();
  // eyes
  for (const s of [-1, 1]) {
    const ex = x + s * 9.2, ey = y - 1.5, open = s < 0 && f.wink ? f.eye * .0 : f.eye;
    if (f.happy > .5 || open < .16) {
      c.beginPath(); c.strokeStyle = k.points || k.rim ? '#fff' : k.line; if (k.points) c.strokeStyle = '#2a1a12'; c.lineWidth = 2.3;
      if (f.happy > .5) c.arc(ex, ey + 2.5, 4.3, Math.PI * 1.12, Math.PI * 1.88); else c.arc(ex, ey - 1.5, 4.3, Math.PI * .15, Math.PI * .85);
      c.stroke();
    } else {
      c.save(); oval(c, ex, ey, 5.7, 6.4 * open); c.fillStyle = k.eye; c.fill(); c.strokeStyle = k.line; c.lineWidth = 1.7; c.stroke(); c.clip();
      const pr = f.pupil; oval(c, ex + f.lx * 2.6, ey + f.ly * 2.6, pr * .86, pr); c.fillStyle = '#14100e'; c.fill();
      oval(c, ex + f.lx * 2 + 1.6, ey + f.ly * 2 - 2, 1.5, 1.5); c.fillStyle = '#fff'; c.fill(); c.restore();
    }
    if (f.blush > .02) { c.globalAlpha = f.blush * .55; oval(c, x + s * 14.5, y + 7, 4.2, 2.6); c.fillStyle = '#ff7d8f'; c.fill(); c.globalAlpha = 1; }
  }
  // nose, mouth, whiskers
  c.fillStyle = '#ef7f86'; c.beginPath(); c.moveTo(x - 2.6, y + 5); c.lineTo(x + 2.6, y + 5); c.lineTo(x, y + 7.6); c.closePath(); c.fill();
  c.strokeStyle = k.points ? '#2a1a12' : '#5a3a30'; c.lineWidth = 1.5;
  if (f.mouth > .1) { oval(c, x, y + 11, 3.8, 4.2 * f.mouth + .6); c.fillStyle = '#7a2433'; c.fill(); c.stroke(); if (f.mouth > .5) { oval(c, x, y + 12.8, 2.2, 1.6); c.fillStyle = '#ff9aa5'; c.fill(); } }
  else { c.beginPath(); c.moveTo(x - 5, y + 8.6); c.quadraticCurveTo(x - 2.6, y + 11.6, x, y + 8); c.quadraticCurveTo(x + 2.6, y + 11.6, x + 5, y + 8.6); c.stroke(); }
  c.strokeStyle = k.rim ? '#e8e8f0' : k.line; c.lineWidth = 1.1; c.globalAlpha = .75;
  for (const s of [-1, 1]) for (const w of [-1, 2.5]) { c.beginPath(); c.moveTo(x + s * 13, y + 7 + w); c.lineTo(x + s * 26, y + 5 + w * 2.4); c.stroke(); }
  c.globalAlpha = 1; c.restore();

  if (f.armOver) { legEdge(legs.fn); legFill(legs.fn); }
  if (f.tailFront) drawTail();
  if (f.gift) { c.save(); c.translate(p.hx + 8, p.hy + 14); drawGift(c, f.gift); c.restore(); }
}

const GIFTS = ['leaf', 'button', 'feather', 'fishbone', 'sock'];
function drawGift(c, kind) {
  c.save(); c.lineJoin = c.lineCap = 'round'; c.lineWidth = 2; c.strokeStyle = '#33241c';
  if (kind === 'leaf') { c.beginPath(); c.moveTo(-9, 5); c.quadraticCurveTo(-6, -9, 10, -7); c.quadraticCurveTo(9, 7, -9, 5); c.fillStyle = '#e4572e'; c.fill(); c.stroke(); c.beginPath(); c.moveTo(-12, 7); c.lineTo(5, -4); c.stroke(); }
  if (kind === 'button') { oval(c, 0, 0, 8, 8); c.fillStyle = '#3aa7d9'; c.fill(); c.stroke(); c.fillStyle = '#fff'; for (const [x, y] of [[-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5]]) { oval(c, x, y, 1.3, 1.3); c.fill(); } }
  if (kind === 'feather') { c.beginPath(); c.moveTo(-10, 6); c.quadraticCurveTo(-5, -10, 12, -9); c.quadraticCurveTo(8, 4, -10, 6); c.fillStyle = '#b9a3ff'; c.fill(); c.stroke(); c.beginPath(); c.moveTo(-13, 8); c.lineTo(8, -6); c.stroke(); }
  if (kind === 'fishbone') { for (const [w, s] of [[5, '#33241c'], [2.2, '#fff']]) { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); c.moveTo(-9, 0); c.lineTo(8, 0); for (const x of [-4, 0, 4]) { c.moveTo(x, -5); c.lineTo(x, 5); } c.moveTo(-9, 0); c.lineTo(-13, -5); c.moveTo(-9, 0); c.lineTo(-13, 5); c.stroke(); } oval(c, 10, 0, 5, 4.5); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = '#33241c'; c.lineWidth = 1.6; c.stroke(); }
  if (kind === 'sock') { c.beginPath(); c.moveTo(-3, -9); c.lineTo(5, -9); c.lineTo(5, 2); c.quadraticCurveTo(5, 8, -3, 8); c.lineTo(-9, 8); c.quadraticCurveTo(-12, 2, -3, 1); c.closePath(); c.fillStyle = '#f7f3ea'; c.fill(); c.stroke(); c.fillStyle = '#e4403b'; c.fillRect(-2, -7, 6, 3); }
  c.restore();
}

// The colors picked in settings, turned into a full coat.
function customCoat(s) {
  const dark = (h, f) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * f).toString(16).padStart(2, '0')).join('');
  const lum = [1, 3, 5].reduce((n, i, j) => n + parseInt(s.customFur.slice(i, i + 2), 16) * [.3, .59, .11][j], 0);
  return { label: 'Custom', fur: s.customFur, shade: s.customShade, pale: s.customPale, eye: s.customEye, line: dark(s.customFur, .32), stripes: s.customStripes, socks: !s.customStripes && lum < 90, ...(lum < 90 ? { rim: '#a0a0b4' } : {}) };
}
