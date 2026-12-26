const $ = (id) => document.getElementById(id), { SCHEMA } = Schema;
let s, stats = null, update = { state: 'idle' }, version = '', monitors = [], tab = SCHEMA.some((x) => '#' + x.id === location.hash) ? location.hash.slice(1) : 'cat';
const el = (tag, props = {}, ...kids) => { const { data, aria, ...p } = props, e = Object.assign(document.createElement(tag), p); Object.assign(e.dataset, data); for (const k in aria) e.setAttribute('aria-' + k, aria[k]); e.append(...kids); return e; };
const change = (key, value) => { s = { ...s, [key]: value }; kitty.send('set', { [key]: value }); refresh(); };
const shown = (i) => !i.when || Object.entries(i.when).every(([k, v]) => s[k] === v);
const MOODS = { sleep: 'is fast asleep', eat: 'is having dinner', beg: 'would like food, please', held: 'is in the air', fall: 'is in the air', land: 'landed on his feet', pet: 'is being petted', swat: 'is fighting your cursor', stalk: 'is hunting your cursor', yarn: 'is playing with yarn', groom: 'is washing his face', loaf: 'is a loaf', walk: 'is on patrol', leave: 'went to find you something', fetch: 'went to find you something', stretch: 'is having a stretch' };
const amount = (i, v) => (i.unit === '%' ? Math.round(v * 100) + '%' : v + ' ' + i.unit);
let fields = [];

function control(i) {
  const id = 'f-' + i.key; let input, sync;
  if (i.type === 'bool') { input = el('input', { type: 'checkbox', id, onchange: () => change(i.key, input.checked) }); input.setAttribute('role', 'switch'); sync = () => { input.checked = s[i.key]; }; }
  if (i.type === 'range') { const r = el('input', { type: 'range', id, min: i.min, max: i.max, step: i.step }), o = el('output'); r.oninput = () => change(i.key, +r.value); input = el('div', { className: 'slide' }, r, o); sync = () => { if (+r.value !== s[i.key]) r.value = s[i.key]; o.textContent = amount(i, s[i.key]); }; }
  if (i.type === 'color') { input = el('input', { type: 'color', id, oninput: () => change(i.key, input.value) }); sync = () => { input.value = s[i.key]; }; }
  if (i.type === 'time') { input = el('input', { type: 'time', id, onchange: () => input.value && change(i.key, input.value) }); sync = () => { if (document.activeElement !== input) input.value = s[i.key]; }; }
  if (i.type === 'text') { input = el('input', { type: 'text', id, maxLength: i.max, oninput: () => { if (input.value.trim()) change(i.key, input.value.trim()); } }); input.onblur = () => { input.value = s[i.key]; }; sync = () => { if (document.activeElement !== input) input.value = s[i.key]; }; }
  if (i.type === 'monitor') { input = el('select', { id, onchange: () => change(i.key, input.value) }, el('option', { value: 'primary', textContent: 'Primary monitor' }), ...monitors.map((m) => el('option', { value: m.id, textContent: m.name }))); sync = () => { input.value = s[i.key]; if (!input.value) input.value = 'primary'; }; }
  if (i.type === 'choice') { input = el('div', { className: 'seg' }, ...i.options.map((o, n) => el('button', { type: 'button', textContent: i.names[n], data: { o }, onclick: () => change(i.key, o) }))); sync = () => { for (const b of input.children) b.setAttribute('aria-pressed', b.dataset.o === s[i.key]); }; }
  if (i.type === 'coat') { input = el('div', { className: 'coatrow' }, ...i.options.map((o) => el('button', { type: 'button', data: { o }, onclick: () => change(i.key, o) }, el('canvas', { width: 152, height: 140 }), COATS[o].label)));
    sync = () => { for (const b of input.children) { b.setAttribute('aria-pressed', b.dataset.o === s[i.key]); const key = [s.look, b.dataset.o === 'custom' && [s.customFur, s.customShade, s.customPale, s.customEye, s.customStripes]].join(); if (b.dataset.key === key) continue; b.dataset.key = key; const c = b.firstChild.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 152, 140); c.setTransform(1.8, 0, 0, 1.8, 33, 166); face(c, b.dataset.o); } }; }
  if (i.type === 'hotkey') { const b = el('button', { type: 'button', id, className: 'btn' }), x = el('button', { type: 'button', className: 'btn', textContent: 'Clear', onclick: () => change(i.key, '') }); let rec = false;
    b.onclick = () => { rec = true; b.textContent = 'Press the keys...'; }; b.onblur = () => { rec = false; sync(); };
    b.onkeydown = (e) => { if (!rec || e.key === 'Tab') return; e.preventDefault(); if (e.key === 'Escape') { rec = false; return sync(); }
      const k = /^Key[A-Z]$/.test(e.code) ? e.code[3] : /^Digit\d$/.test(e.code) ? e.code[5] : /^F([1-9]|1[0-2])$/.test(e.code) ? e.code : ''; const v = [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', k].filter(Boolean).join('+');
      if (k && Schema.check('hotkey', v)) { rec = false; change(i.key, v); sync(); } };
    input = el('div', { className: 'seg' }, b, x); sync = () => { if (!rec) b.textContent = s[i.key] || 'None'; x.hidden = !s[i.key]; }; }
  const label = el('label', { htmlFor: id }, i.label); if (i.hint) label.append(el('small', { textContent: i.hint }));
  return { i, sync, row: el('div', { className: 'item' + (i.type === 'coat' ? ' coats' : '') }, label, input) };
}
const act = (name) => () => kitty.send('do', name);
const btn = (textContent, onclick, cls = '') => el('button', { type: 'button', className: 'btn ' + cls, textContent, onclick });

function draw() {
  const sec = SCHEMA.find((x) => x.id === tab), main = $('main'); fields = sec.items.map(control);
  $('nav').replaceChildren(...SCHEMA.map((x) => el('button', { type: 'button', textContent: x.label, aria: { current: x.id === tab }, onclick: () => { tab = x.id; draw(); main.scrollTop = 0; } })));
  main.replaceChildren(el('h1', { textContent: sec.label }));
  if (tab === 'needs') main.append(el('div', { className: 'need', id: 'need' }), el('div', { className: 'row' }, btn('Fill bowl', act('feed')), btn('Nap / wake up', act('nap')), btn('Top up his needs', act('refresh'))));
  if (tab === 'play') main.append(el('div', { className: 'row' }, btn('Toss yarn', act('toss'))));
  main.append(...fields.map((f) => f.row));
  if (tab === 'app') { let sure = false; const r = btn('Restore default settings', () => { if (!sure) { sure = true; r.textContent = 'Click again to restore defaults'; setTimeout(() => { sure = false; r.textContent = 'Restore default settings'; }, 4000); } else { kitty.send('reset'); note('Default settings restored. He kept his name.'); } });
    main.append(el('div', { className: 'up', id: 'up' }), el('div', { className: 'row' }, r, btn('View on GitHub', () => kitty.send('repo')))); drawUpdate(); }
  refresh(); drawStats();
}
function refresh() { COATS.custom = customCoat(s); $('who').textContent = s.name; for (const f of fields) { f.row.hidden = !shown(f.i); f.sync(); } }
function drawStats() {
  $('mood').textContent = MOODS[stats?.mood] || 'is keeping you company';
  const n = $('need'); if (n) n.replaceChildren(...[['Tummy', 100 - (stats?.hunger ?? 0)], ['Energy', stats?.energy ?? 100], ['Love', stats?.love ?? 40]].flatMap(([l, v]) => { const i = el('i'); i.style.width = v + '%'; return [el('span', { textContent: l }), el('b', {}, i)]; }), el('span', { textContent: 'Gifts' }), el('span', { textContent: `${stats?.gifts ?? 0} brought to you so far` }));
}
function drawUpdate() {
  const u = $('up'); if (!u) return; const st = update.state;
  const text = { idle: `You have version ${version}.`, checking: 'Checking GitHub for a newer version...', latest: `Version ${version} is the latest.`, available: `Version ${update.version} is out. You have ${version}.`, downloading: `Downloading version ${update.version}: ${update.percent}%`, ready: `Version ${update.version} is ready. The cat will restart.`, error: update.message }[st];
  const b = st === 'available' ? btn('Download update', () => kitty.send('update', 'download'), 'main') : st === 'ready' ? btn('Install and restart', () => kitty.send('update', 'install'), 'main') : btn(st === 'checking' ? 'Checking...' : 'Check for updates', () => kitty.send('update', 'check'), 'main');
  b.id = 'check'; b.disabled = ['checking', 'downloading'].includes(st); u.replaceChildren(el('p', { textContent: text }), el('div', { className: 'row' }, b));
}
let noteOff; function note(t) { $('note').textContent = t; $('note').hidden = false; clearTimeout(noteOff); noteOff = setTimeout(() => { $('note').hidden = true; }, 5000); }

/* the cat in the corner watches your cursor */
let look = { x: 0, y: 0 }, at = { x: 0, y: 0 }, blink = 0;
addEventListener('mousemove', (e) => { const r = $('pet').getBoundingClientRect(); look = { x: Math.max(-1, Math.min(1, (e.clientX - r.left - 105) / 160)), y: Math.max(-1, Math.min(1, (e.clientY - r.top - 60) / 160)) }; });
const mood = (o) => ({ eye: 1, happy: 0, mouth: 0, lx: 0, ly: 0, pupil: 4.4, earFlick: 0, blush: .6, ...o });
const solid = () => s.look === '3d' && Cat3D.ready();
function face(c, coat) { c.save(); c.translate(12, 0); const p = { ...POSES.sit, hy: -52 }; if (solid()) { c.translate(4, 6); Cat3D.draw(c, { ...p, hy: -61 }, mood(), coat, { yaw: 1.1, headYaw: 1.35, pitch: 0, roll: 0, eyeX: 0, eyeY: 0 }); } else drawCat(c, p, mood(), coat); c.restore(); }
function pet(t) {
  requestAnimationFrame(pet); if (!s || document.hidden) return; const cv = $('pet'), d = devicePixelRatio || 1; if (cv.width !== Math.round(210 * d)) { cv.width = Math.round(210 * d); cv.height = Math.round(170 * d); }
  at.x += (look.x - at.x) * .15; at.y += (look.y - at.y) * .15; if (t > blink + 140) blink = t + 2000 + Math.random() * 4000;
  const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, 210, 170); c.translate(105, 142); c.scale(1.4, 1.4);
  const p = { ...POSES.sit }; p.t3x += Math.sin(t / 450) * 4; p.hy += Math.sin(t / 500) * .5; const f = mood({ lx: at.x, ly: at.y, eye: t > blink && t < blink + 140 ? .02 : 1 });
  if (solid()) Cat3D.draw(c, p, f, s.coat, { yaw: 1.57 - at.x * .75, headYaw: 1.57 - at.x * 1.15, pitch: -at.y * .4, roll: 0, eyeX: at.x * .3, eyeY: at.y * .4 }); else drawCat(c, p, f, s.coat);
}
kitty.on('settings', (n) => { s = n; refresh(); });
kitty.on('stats', (n) => { stats = n; drawStats(); });
kitty.on('update', (n) => { update = n; drawUpdate(); });
kitty.on('notice', note); kitty.on('tab', (t) => { tab = t; draw(); });
Promise.all([kitty.hello(), kitty.monitors()]).then(([h, m]) => { ({ settings: s, version, stats, update } = h); monitors = m; COATS.custom = customCoat(s); draw(); requestAnimationFrame(pet); });
