// Fotos dos carros novos (modelados pelo jogo) de perto, de lado, de frente e de noite.
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const out = process.argv[2] || 'tests/out/carros';
require('fs').mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1200, height: 720 } });
await p.addInitScript(() => { window.__seed = 777; localStorage.setItem('brasil-city-config-v2', JSON.stringify({ preset: 'baixa' })); });
const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto('http://localhost:5173/');
await p.waitForFunction(() => (window.__frames || 0) > 3, null, { timeout: 180000 });
await p.click('[data-act=nova]'); await p.click('[data-act=set][data-v=livre]'); await p.click('[data-act=criar]');
await p.waitForFunction(() => window.__bc.Game.running, null, { timeout: 180000 });
const info = await p.evaluate(() => {
  const { roads, G, Traffic, Sim, Weather } = window.__bc;
  Sim.setSpeed(0); Weather.force('limpo');
  const row = Math.floor(G.highwayTiles[0] / 128);
  const pts = roads.lPath(40, row - 1, 40, row - 30); roads.buildRoad(pts, 3, roads.evaluateRoad(pts, 3));
  const tipos = ['popular', 'sedan', 'suv', 'picape', 'van', 'entrega', 'caminhao', 'onibus', 'policia', 'ambulancia', 'bombeiros', 'lixo', 'popular', 'sedan'];
  const dest = (row - 29) * 128 + 40;
  const vs = [];
  tipos.forEach((t, k) => { const v = Traffic.spawn(t, (row - 2 - k * 2) * 128 + 40, dest); if (v) { v.id = 1000 + k * 3; vs.push(t + ':' + v.mk); } });
  return { row, vs };
});
console.log(JSON.stringify(info));
await p.evaluate((pr) => window.__bc.applyPreset(pr), process.env.PRESET || 'alta');
const shot = async (nome, min, idx, dist, pitch, yaw) => {
  await p.evaluate(([min, idx, dist, pitch, yaw]) => { const { G, Game, Cam, Traffic } = window.__bc; G.minute = min; const v = Traffic.list[idx]; Game.focus(v.x, v.z, dist); Cam.goal.dist = dist; Cam.dist = dist; Cam.goal.pitch = pitch; Cam.pitch = pitch; Cam.goal.yaw = yaw; Cam.yaw = yaw; }, [min, idx, dist, pitch, yaw]);
  await p.waitForTimeout(6000); await p.screenshot({ path: `${out}/${nome}.png` }); console.log('foto', nome);
};
await shot('hatch-lado', 10 * 60 + 30, 0, 9, 0.3, 1.2);
await shot('sedan-frente', 10 * 60 + 30, 1, 9, 0.25, 3.0);
await shot('fila', 15 * 60, 3, 28, 0.35, 0.9);
await shot('grandes', 15 * 60, 7, 30, 0.35, 1.1);
await shot('noite', 20 * 60 + 30, 2, 16, 0.35, 0.7);
console.log(errs.slice(0, 8).join('\n') || 'sem erros');
await b.close();
