// Every setting in one place: the main process validates against it, the settings window draws itself from it.
(function (root) {
  const SCHEMA = [
    { id: 'cat', label: 'Your cat', items: [
      { key: 'name', type: 'text', label: 'Name', def: 'Biscuit', max: 18 },
      { key: 'coat', type: 'coat', label: 'Coat', def: 'ginger', options: ['ginger', 'tuxedo', 'grey', 'cream', 'custom'] },
      { key: 'customFur', type: 'color', label: 'Fur color', def: '#c58be8', when: { coat: 'custom' } },
      { key: 'customShade', type: 'color', label: 'Stripes and shading', def: '#9a5cc4', when: { coat: 'custom' } },
      { key: 'customPale', type: 'color', label: 'Belly and paws', def: '#fbeeff', when: { coat: 'custom' } },
      { key: 'customEye', type: 'color', label: 'Eyes', def: '#7de0c0', when: { coat: 'custom' } },
      { key: 'customStripes', type: 'bool', label: 'Stripes', def: true, when: { coat: 'custom' } },
      { key: 'look', type: 'choice', label: 'Drawing style', hint: '3D needs a graphics card. Flat is lighter and uses the original drawing.', def: '3d', options: ['3d', 'flat'], names: ['3D', 'Flat'] },
      { key: 'size', type: 'range', label: 'Size', def: 1, min: .5, max: 2, step: .05, unit: '%' },
      { key: 'opacity', type: 'range', label: 'Opacity', def: 1, min: .3, max: 1, step: .05, unit: '%' } ] },
    { id: 'home', label: 'His home', items: [
      { key: 'monitor', type: 'monitor', label: 'Monitor', def: 'primary' },
      { key: 'side', type: 'choice', label: 'Bed goes on the', def: 'right', options: ['left', 'right'], names: ['Left', 'Right'] },
      { key: 'bedOffset', type: 'range', label: 'Distance from the edge', def: 0, min: 0, max: 800, step: 10, unit: 'px' },
      { key: 'lift', type: 'range', label: 'Height adjustment', hint: 'Use this if he floats above the taskbar or sinks into it.', def: 0, min: -40, max: 60, step: 1, unit: 'px' },
      { key: 'bedColor', type: 'color', label: 'Bed color', def: '#e4403b' },
      { key: 'bowlColor', type: 'color', label: 'Bowl color', def: '#2f86c9' },
      { key: 'roam', type: 'range', label: 'How far he roams', hint: 'Share of the taskbar he may walk along.', def: 1, min: .2, max: 1, step: .05, unit: '%' } ] },
    { id: 'play', label: 'Play', items: [
      { key: 'watch', type: 'bool', label: 'Watch the cursor', def: true },
      { key: 'chase', type: 'bool', label: 'Chase and swat the cursor', def: true },
      { key: 'grab', type: 'bool', label: 'Can be picked up', def: true },
      { key: 'playful', type: 'range', label: 'Playfulness', hint: 'Higher means he reacts to smaller movements and plays longer.', def: 1, min: .3, max: 2.5, step: .1, unit: '%' },
      { key: 'activity', type: 'range', label: 'Restlessness', hint: 'Lower means longer sits and loafs.', def: 1, min: .3, max: 3, step: .1, unit: '%' },
      { key: 'speed', type: 'range', label: 'Walking speed', def: 1, min: .4, max: 2, step: .1, unit: '%' },
      { key: 'zoomies', type: 'bool', label: 'Zoomies', def: true },
      { key: 'gifts', type: 'bool', label: 'Brings you gifts', def: true } ] },
    { id: 'needs', label: 'Food and sleep', items: [
      { key: 'hungry', type: 'bool', label: 'Gets hungry', def: true },
      { key: 'hungerRate', type: 'range', label: 'Appetite', def: 1, min: .2, max: 4, step: .1, unit: '%', when: { hungry: true } },
      { key: 'autoFeed', type: 'bool', label: 'Fill his bowl automatically', def: false, when: { hungry: true } },
      { key: 'sleepy', type: 'range', label: 'Sleepiness', hint: 'How quickly he tires and wants a nap.', def: 1, min: .2, max: 4, step: .1, unit: '%' },
      { key: 'bedtime', type: 'bool', label: 'Has a bedtime', hint: 'He sleeps through these hours unless you wake him.', def: false },
      { key: 'bedFrom', type: 'time', label: 'From', def: '23:00', when: { bedtime: true } },
      { key: 'bedTo', type: 'time', label: 'Until', def: '07:00', when: { bedtime: true } },
      { key: 'bubbles', type: 'bool', label: 'Meows and speech bubbles', def: true },
      { key: 'effects', type: 'bool', label: 'Hearts, sparks and Zs', def: true } ] },
    { id: 'app', label: 'App', items: [
      { key: 'startup', type: 'bool', label: 'Start with Windows', def: false },
      { key: 'fullscreen', type: 'bool', label: 'Hide during fullscreen games and videos', def: true },
      { key: 'ghost', type: 'bool', label: 'Let every click pass through him', hint: 'You can still pet him, but not click him. Use the tray icon for his menu.', def: false },
      { key: 'hotkey', type: 'hotkey', label: 'Hide or show shortcut', def: 'Alt+Shift+K' },
      { key: 'autoCheck', type: 'bool', label: 'Check for updates automatically', def: true } ] },
  ];
  const ITEMS = SCHEMA.flatMap((s) => s.items);
  const defaults = () => Object.fromEntries(ITEMS.map((i) => [i.key, i.def]));
  // Returns the value if it is acceptable for that setting, otherwise undefined.
  function check(key, v) {
    const i = ITEMS.find((x) => x.key === key); if (!i) return undefined;
    if (i.type === 'bool') return typeof v === 'boolean' ? v : undefined;
    if (i.type === 'range') return typeof v === 'number' && isFinite(v) ? Math.max(i.min, Math.min(i.max, v)) : undefined;
    if (typeof v !== 'string') return undefined;
    if (i.type === 'text') return v.trim().slice(0, i.max) || i.def;
    if (i.type === 'color') return /^#[0-9a-f]{6}$/i.test(v) ? v : undefined;
    if (i.type === 'time') return /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : undefined;
    if (i.type === 'choice' || i.type === 'coat') return i.options.includes(v) ? v : undefined;
    if (i.type === 'monitor') return /^(primary|-?\d{1,20})$/.test(v) ? v : undefined;
    if (i.type === 'hotkey') return v.length < 40 && /^$|^((Ctrl|Alt|Shift)\+){1,3}([A-Z0-9]|F([1-9]|1[0-2]))$/.test(v) ? v : undefined;
  }
  const clean = (o) => { const out = {}; for (const [k, v] of Object.entries(o || {})) { const c = check(k, v); if (c !== undefined) out[k] = c; } return out; };
  const api = { SCHEMA, defaults, check, clean };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Schema = api;
})(globalThis);
