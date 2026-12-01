// Fotos de perto: casas, carros com rodas, obra com andaime, noite (luzes), chuva (poças), relevo e pedras.
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const out = process.argv[2] || 'tests/out';
const preset = process.env.PRESET || 'alta';
const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 760 } });
await p.addInitScript((pr) => { localStorage.setItem('brasil-city-config-v2', JSON.stringify({ preset: pr })); }, preset);
const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message + ' ' + (e.stack||'').split('\n')[1])); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto('http://localhost:5173/');
await p.waitForFunction(() => (window.__frames || 0) > 3, null, { timeout: 180000 });
await p.click('[data-act=nova]'); await p.click('[data-act=set][data-v=livre]'); await p.click('[data-act=criar]');
await p.waitForFunction(() => window.__bc.Game.running, null, { timeout: 180000 });
const info = await p.evaluate(() => {
  const { roads, cat, bld, G, Weather, Traffic, Sim } = window.__bc;
  Weather.force('limpo'); Weather.cloud = 0.3;
  const row = Math.floor(G.highwayTiles[0] / 128);
  const road = (x0, z0, x1, z1, t) => { const pts = roads.lPath(x0, z0, x1, z1); const ev = roads.evaluateRoad(pts, t); if (!ev.bad.length) roads.buildRoad(pts, t, ev); return ev.bad.length; };
  road(40, row - 1, 40, row - 16, 2); road(30, row - 8, 50, row - 8, 1);
  let n = 0, obra = 0;
  const keys = cat.MODELS.filter(m => ['casa', 'resid', 'com'].includes(m.cat) && m.w === 1 && m.d === 1);
  for (let z = row - 15; z < row - 1; z++) for (const x of [39, 41]) {
    const m = keys[(z * 7 + x) % keys.length];
    const r = bld.canPlace(m, x, z); if (!r.ok) continue;
    const bb = bld.placeBuilding(m, x, z, r.face, { pronto: true });
    if ((z + x) % 5 === 0) { bb.st = 0; bb.prog = 0.55; obra++; } else { bb.st = 1; bb.prog = 1; bb.pw = true; }
    n++;
  }
  G.minute = 10 * 60;
  // carros andando pela rua
  const a = (row - 2) * 128 + 40, c = (row - 15) * 128 + 40;
  for (let k = 0; k < 8; k++) { const v = Traffic.spawn(['popular', 'sedan', 'suv', 'onibus', 'moto', 'picape', 'caminhao', 'van'][k], k % 2 ? a : c, k % 2 ? c : a); }
  window.__bc.Game.focus((40 + 0.5) * window.__bc.TILE - 64 * window.__bc.TILE, (row - 8) * window.__bc.TILE - 64 * window.__bc.TILE, 70);
  window.__bc.Cam.goal.pitch = 0.42; window.__bc.Cam.goal.yaw = 0.7;
  return { n, obra, row, carros: Traffic.list.length };
});
console.log(JSON.stringify(info));
const shot = async (nome, setup, wait = 4000) => { await p.evaluate(setup); await p.waitForTimeout(wait); await p.screenshot({ path: `${out}/v-${nome}.png` }); console.log('foto', nome); };
await shot('dia', () => {}, 6000);
await shot('carros', () => { const v = window.__bc.Traffic.list.find(v => v.speed > 1) || window.__bc.Traffic.list[0]; if (v) window.__bc.Game.focus(v.x, v.z, 22); window.__bc.Cam.goal.pitch = 0.35; }, 2500);
await shot('noite', () => { window.__bc.G.minute = 20 * 60 + 30; const { G } = window.__bc; const row = Math.floor(G.highwayTiles[0] / 128); window.__bc.Game.focus((40 + 0.5) * window.__bc.TILE - 64 * window.__bc.TILE, (row - 8) * window.__bc.TILE - 64 * window.__bc.TILE, 60); }, 5000);
await shot('chuva', () => { const { Weather, G } = window.__bc; G.minute = 15 * 60; Weather.force('chuva'); Weather.cloud = 0.95; Weather.rain = 0.6; Weather.wet = 1; }, 5000);
await shot('relevo', () => { const { Weather, G, Cam } = window.__bc; Weather.force('parcial'); Weather.rain = 0; Weather.wet = 0; Weather.cloud = 0.45; G.minute = 16 * 60 + 30; Cam.goal.dist = 900; Cam.goal.pitch = 0.32; }, 6000);
await shot('neblina', () => { const { Weather, G, Cam } = window.__bc; Weather.force('neblina'); Weather.fog = 1; G.minute = 6 * 60 + 20; Cam.goal.dist = 400; Cam.goal.pitch = 0.4; }, 5000);
console.log(errs.slice(0, 8).join('\n') || 'sem erros');
await b.close();
