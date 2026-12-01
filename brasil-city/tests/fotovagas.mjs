// Foto de perto de ruas com vagas (paralelas, inclinadas, carga e descarga) com carros estacionados.
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const out = process.argv[2] || 'tests/out/estacionamento';
require('fs').mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1200, height: 720 } });
p.setDefaultTimeout(150000);
await p.addInitScript(() => localStorage.setItem('brasil-city-config-v2', JSON.stringify({ preset: 'media' })));
await p.goto(process.env.URL || 'http://localhost:5173/');
await p.waitForFunction(() => (window.__frames || 0) > 3, null, { timeout: 180000 });
await p.click('[data-act=nova]'); await p.click('[data-act=set][data-v=livre]'); await p.click('[data-act=criar]');
await p.waitForFunction(() => window.__bc.Game.running, null, { timeout: 180000 });
const pos = await p.evaluate(() => {
  const W = window.__bc; const { roads, G, Frota, Sim } = W; Sim.setSpeed(0); G.minute = 10 * 60;
  const row = Math.floor(G.highwayTiles[0] / 128), cx = 40, T = W.TILE;
  const rua = (x0, z0, x1, z1, t) => { const pts = roads.lPath(x0, z0, x1, z1); roads.buildRoad(pts, t, roads.evaluateRoad(pts, t)); };
  rua(cx, row - 1, cx, row - 12, 1); rua(cx - 6, row - 6, cx + 6, row - 6, 10); rua(cx + 6, row - 1, cx + 6, row - 12, 9);
  let k = 0; const tipos = ['popular', 'sedan', 'suv', 'popular', 'picape', 'moto'];
  for (let z = row - 12; z < row; z++) for (let x = cx - 6; x <= cx + 6; x++) for (const q of W.vagasMod.vagasDoLote(z * 128 + x, roads.Roads.version)) {
    if ((k++ % 3) === 2) continue;
    const tipo = q.sub === 'moto' ? 'moto' : tipos[k % 5];
    const id = G.frota.prox++; const car = { id, hh: -id, home: -1, tipo, len: 4.4, cor: [[0.9, 0.9, 0.9], [0.6, 0.08, 0.08], [0.1, 0.1, 0.1], [0.12, 0.22, 0.5], [0.7, 0.72, 0.75]][k % 5], estado: 'estacionado', vaga: null, res: null, hist: [] };
    G.frota.carros[id] = car; Frota.estaciona(car, q, null);
  }
  return { x: (cx + 0.5) * T - 64 * T, z: (row - 6 + 0.5) * T - 64 * T, n: k };
});
console.log(JSON.stringify(pos));
for (const [nome, d, pitch, yaw] of [['vagas-perto', 45, 0.55, 0.6], ['vagas-cima', 80, 1.0, 0.3]]) {
  await p.evaluate(([x, z, d, pitch, yaw]) => { const { Game, Cam } = window.__bc; Game.focus(x, z, d); Cam.goal.dist = d; Cam.dist = d; Cam.goal.pitch = pitch; Cam.pitch = pitch; Cam.goal.yaw = yaw; Cam.yaw = yaw; }, [pos.x, pos.z, d, pitch, yaw]);
  await p.waitForTimeout(6000); await p.screenshot({ path: `${out}/${nome}.png` });
}
await b.close();
