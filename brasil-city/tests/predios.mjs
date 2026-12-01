// Fotos de uma rua com os modelos escolhidos (de perto, médio e longe), de dia e de noite.
// uso: node tests/predios.mjs chave1,chave2,... [saida]
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const keys = (process.argv[2] || 'casa_tijolo,casa_laje,casa_varanda_simples,sobrado_sacada,geminada_dupla,casa_garagem_lado').split(',');
const out = process.argv[3] || 'tests/out/predios';
const fs = require('fs'); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1200, height: 720 } });
await p.addInitScript(() => { window.__seed = 777; localStorage.setItem('brasil-city-config-v2', JSON.stringify({ preset: 'baixa' })); });
const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto('http://localhost:5173/');
await p.waitForFunction(() => (window.__frames || 0) > 3, null, { timeout: 180000 });
await p.click('[data-act=nova]'); await p.click('[data-act=set][data-v=livre]'); await p.click('[data-act=criar]');
await p.waitForFunction(() => window.__bc.Game.running, null, { timeout: 180000 });
const info = await p.evaluate((keys) => {
  const { roads, G, cat, bld, Sim, Weather } = window.__bc;
  Sim.setSpeed(0); Weather.force('limpo');
  const row = Math.floor(G.highwayTiles[0] / 128);
  const pts = roads.lPath(40, row - 1, 40, row - 22); roads.buildRoad(pts, 2, roads.evaluateRoad(pts, 2));
  const out = []; let z = row - 2;
  for (let i = 0; i < keys.length; i++) {
    const m = cat.MODELS.find(q => q.key === keys[i]); if (!m) { out.push(keys[i] + '?'); continue; }
    const side = i % 2 ? 'L' : 'R';
    const x = side === 'R' ? 41 : 40 - m.w;
    let r = null;
    for (let zz = z; zz > row - 22; zz--) { r = bld.canPlace(m, x, zz - m.d + 1, { ignoreLock: true }); if (r.ok) { const bb = bld.placeBuilding(m, x, zz - m.d + 1, r.face, { pronto: true, variant: i % 3 }); bb.pw = true; out.push(m.key + '@' + (zz - m.d + 1)); if (side === 'L') z = Math.min(z, zz - m.d); break; } }
    if (side === 'R' && r && r.ok) { /* lado direito anda junto */ }
    if (i % 2) z -= 1;
  }
  return { out, row };
}, keys);
console.log(JSON.stringify(info));
await p.evaluate((pr) => window.__bc.applyPreset(pr), process.env.PRESET || 'alta');
const shot = async (nome, min, dist, pitch, yaw, dz = 6, wait = 7000) => {
  await p.evaluate(([min, dist, pitch, yaw, row, dz]) => { const { G, Game, Cam } = window.__bc; G.minute = min; Game.focus(40.5 * window.__bc.TILE - 64 * window.__bc.TILE, (row - dz) * window.__bc.TILE - 64 * window.__bc.TILE, dist); Cam.goal.dist = dist; Cam.dist = dist; Cam.goal.pitch = pitch; Cam.pitch = pitch; Cam.goal.yaw = yaw; Cam.yaw = yaw; }, [min, dist, pitch, yaw, info.row, dz]);
  await p.waitForTimeout(wait); await p.screenshot({ path: `${out}/${nome}.png` }); console.log('foto', nome);
};
await shot('perto', 10 * 60 + 30, 34, 0.32, 0.55, 4);
await shot('perto2', 15 * 60, 30, 0.28, -2.4, 8);
await shot('medio', 10 * 60 + 30, 110, 0.55, 0.7, 8);
await shot('noite', 20 * 60 + 30, 60, 0.4, 0.55, 6);
console.log(errs.slice(0, 8).join('\n') || 'sem erros');
await b.close();
