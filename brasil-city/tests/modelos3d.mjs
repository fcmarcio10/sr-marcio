// Fotos dos carros e dos prédios com modelos prontos (Kenney, CC0), de dia e de noite, com a luz dos postes.
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const out = process.argv[2] || 'tests/out';
const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1100, height: 660 } });
await p.addInitScript(() => { window.__seed = 777; localStorage.setItem('brasil-city-config-v2', JSON.stringify({ preset: 'baixa' })); });
const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto('http://localhost:5173/');
await p.waitForFunction(() => (window.__frames || 0) > 3, null, { timeout: 180000 });
await p.click('[data-act=nova]'); await p.click('[data-act=set][data-v=livre]'); await p.click('[data-act=criar]');
await p.waitForFunction(() => window.__bc.Game.running, null, { timeout: 180000 });
const info = await p.evaluate(() => {
  const { roads, G, Traffic, Modelos } = window.__bc;
  const row = Math.floor(G.highwayTiles[0] / 128);
  const pts = roads.lPath(40, row - 1, 40, row - 14); roads.buildRoad(pts, 3, roads.evaluateRoad(pts, 3));
  const { cat, bld } = window.__bc;
  const keys = ['torre_espelhada', 'salas_comerciais', 'escritorio_70', 'coworking', 'loja_roupas', 'sede_banco', 'hotel', 'torre_azul', 'padaria', 'misto_lojas', 'salao', 'edificio_brises', 'mercadinho', 'predinho_3'];
  let pl = 0, gl = 0;
  for (let z = row - 13, k = 0; z < row - 1; z++) for (const x of [41, 39]) {
    const m = cat.MODELS.find(q => q.key === keys[k % keys.length]); k++;
    const r = bld.canPlace(m, x === 41 ? 41 : 39 - m.w + 1, z, { ignoreLock: true }); if (!r.ok) continue;
    const bb = bld.placeBuilding(m, x === 41 ? 41 : 39 - m.w + 1, z, r.face, { pronto: true, variant: k % 3 === 2 ? 2 : k % 2 }); bb.pw = true; pl++;
    if (bld.glbOf(m, bb.variant)) gl++;
  }
  window.__placed = [pl, gl];
  const tipos = ['popular', 'sedan', 'suv', 'picape', 'van', 'entrega', 'caminhao', 'onibus', 'moto', 'policia', 'ambulancia', 'bombeiros', 'lixo', 'popular', 'sedan', 'popular'];
  const a = (row - 2) * 128 + 40, c = (row - 13) * 128 + 40;
  let n = 0; for (let k = 0; k < tipos.length; k++) { if (Traffic.spawn(tipos[k], k % 2 ? a : c, k % 2 ? c : a)) n++; }
  return { n, predios: window.__placed, modelos: Object.keys(Modelos.data).length, meshes: Object.keys(Traffic.meshes).length, row };
});
console.log(JSON.stringify(info));
await p.evaluate((pr) => window.__bc.applyPreset(pr), process.env.PRESET || 'media');
const focus = async (min, dist) => p.evaluate(([min, dist]) => { const { Traffic, Game, Cam, G } = window.__bc; G.minute = min; const row = Math.floor(G.highwayTiles[0] / 128); Game.focus(40.5 * 14 - 896, (row - 7) * 14 - 896, dist); Cam.goal.dist = dist; Cam.dist = dist; Cam.goal.yaw = 0.9; Cam.yaw = 0.9; Cam.goal.pitch = 0.42; Cam.pitch = 0.42; }, [min, dist]);
await p.waitForTimeout(3000);
await focus(10 * 60, 38); await p.waitForTimeout(5000); await p.screenshot({ path: out + '/c-dia.png' });
await focus(16 * 60, 160); await p.waitForTimeout(5000); await p.screenshot({ path: out + '/c-predios.png' });
await focus(21 * 60, 160); await p.waitForTimeout(5000); await p.screenshot({ path: out + '/c-predios-noite.png' });
await focus(21 * 60, 45); await p.waitForTimeout(5000); await p.screenshot({ path: out + '/c-noite.png' });
const st = await p.evaluate(() => { const T = window.__bc.Traffic; return { carros: T.list.length, rodas: T.gWheel ? T.gWheel.count : -1, tipos: [...new Set(T.list.map(v => v.mk))].join(' ') }; });
console.log(JSON.stringify(st));
console.log(errs.slice(0, 8).join('\n') || 'sem erros');
await b.close();
