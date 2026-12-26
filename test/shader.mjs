// Checks that the 3D cat compiles and draws through DirectX 11 (its software version, WARP), as on a real Windows PC.
import { _electron } from 'playwright-core';
import { createRequire } from 'node:module';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
const win = process.platform === 'win32', exe = process.argv[2], data = mkdtempSync(path.join(tmpdir(), 'kitty3d-'));
writeFileSync(path.join(data, 'settings.json'), JSON.stringify({ look: 'flat' }));
const args = [...(exe ? [] : [process.cwd()]), '--ignore-gpu-blocklist', ...(win ? ['--use-angle=d3d11-warp'] : ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])];
const app = await _electron.launch({ executablePath: exe ? path.resolve(exe) : createRequire(import.meta.url)('electron'), args, env: { ...process.env, TOOLBAR_KITTY_DATA: data } });
try {
  let cat; for (let i = 0; i < 80 && !cat; i++) { cat = app.windows().find((w) => w.url().includes('overlay')); await new Promise((r) => setTimeout(r, 250)); }
  await cat.waitForLoadState(); await new Promise((r) => setTimeout(r, 2000));
  const r = await cat.evaluate(() => { const g = document.createElement('canvas').getContext('webgl'), x = g?.getExtension('WEBGL_debug_renderer_info'), gpu = x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'none';
    const t0 = performance.now(), ok = Cat3D.ready(true); const c = document.createElement('canvas'); c.width = 240; c.height = 190; const d = c.getContext('2d'); d.translate(120, 172);
    const draw = () => { d.save(); d.setTransform(1, 0, 0, 1, 0, 0); d.clearRect(0, 0, 240, 190); d.restore(); Cat3D.draw(d, POSES.sit, { eye: 1, happy: 0, mouth: 0, pupil: 4, blush: 0, earFlick: 0 }, 'ginger', { yaw: 1, headYaw: 1.3, pitch: 0, roll: 0, eyeX: 0, eyeY: 0 }); const p = d.getImageData(0, 0, 240, 190).data; let n = 0; for (let i = 3; i < p.length; i += 4) if (p[i] > 200) n++; return n; };
    if (!ok) return { gpu, ok }; const pixels = draw(), first = performance.now() - t0, t1 = performance.now(); for (let i = 0; i < 5; i++) draw(); return { gpu, ok, pixels, firstMs: Math.round(first), frameMs: Math.round((performance.now() - t1) / 5) }; });
  console.log('3D', JSON.stringify(r)); assert.ok(r.ok && r.pixels > 3000 && r.pixels < 15000, 'the 3D cat is drawn'); assert.ok(r.firstMs < 20000, 'and it starts quickly');
} finally { await app.close().catch(() => {}); }
