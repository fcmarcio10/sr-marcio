// Direção dos veículos numa curva: giro por segundo, saltos de direção, distância da rota, esterço das rodas.
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1000, height: 640 } });
await p.addInitScript(() => { window.__seed = 777; localStorage.setItem('brasil-city-config-v2', JSON.stringify({ preset: 'baixa' })); });
const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
await p.goto('http://localhost:5173/');
await p.waitForFunction(() => (window.__frames || 0) > 3, null, { timeout: 180000 });
await p.click('[data-act=nova]'); await p.click('[data-act=set][data-v=livre]'); await p.click('[data-act=criar]');
await p.waitForFunction(() => window.__bc.Game.running, null, { timeout: 180000 });
const fail = []; const ok = (c, m) => { if (!c) fail.push(m); console.log((c ? 'ok   ' : 'FALHA') + ' ' + m); };
const res = await p.evaluate(() => {
  const { roads, G, Traffic, Sim } = window.__bc;
  Sim.setSpeed(0);
  const row = Math.floor(G.highwayTiles[0] / 128);
  const road = (x0, z0, x1, z1, t) => { const pts = roads.lPath(x0, z0, x1, z1); roads.buildRoad(pts, t, roads.evaluateRoad(pts, t)); };
  road(30, row - 1, 30, row - 20, 2); road(30, row - 20, 55, row - 20, 2);
  const out = {};
  for (const tipo of ['popular', 'suv', 'onibus', 'caminhao']) {
    Traffic.clear && Traffic.clear();
    const v = Traffic.spawn(tipo, (row - 3) * 128 + 30, (row - 20) * 128 + 52);
    if (!v) { out[tipo] = 'sem veículo'; continue; }
    let maxRate = 0, maxJumpLog = 0, maxJumpPose = 0, maxLat = 0, maxSteer = 0, maxRoll = 0, lastYaw = null, lastLog = null, t = 0, turned = 0;
    const dt = 1 / 60;
    for (let i = 0; i < 60 * 60 && !v.dead; i++) {
      Traffic.update(dt); t += dt;
      if (v.yaw === undefined) continue;
      const log = Math.atan2(v.hx, v.hz);
      if (lastYaw !== null) {
        let d = v.yaw - lastYaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
        let dl = log - lastLog; while (dl > Math.PI) dl -= 2 * Math.PI; while (dl < -Math.PI) dl += 2 * Math.PI;
        maxRate = Math.max(maxRate, Math.abs(d) / dt); maxJumpPose = Math.max(maxJumpPose, Math.abs(d)); maxJumpLog = Math.max(maxJumpLog, Math.abs(dl));
        turned += d;
      }
      lastYaw = v.yaw; lastLog = log;
      maxLat = Math.max(maxLat, Math.hypot(v.px - v.x, v.pz - v.z));
      maxSteer = Math.max(maxSteer, Math.abs(v.steer)); maxRoll = Math.max(maxRoll, Math.abs(v.roll || 0));
    }
    out[tipo] = { giroMaxGrausPorSeg: +(maxRate * 57.3).toFixed(1), saltoPoseGraus: +(maxJumpPose * 57.3).toFixed(2), saltoRotaGraus: +(maxJumpLog * 57.3).toFixed(1), afastamentoMax: +maxLat.toFixed(2), esterçoMaxGraus: +(maxSteer * 57.3).toFixed(1), rolagemMaxGraus: +(maxRoll * 57.3).toFixed(2), giroTotalGraus: +(turned * 57.3).toFixed(0), chegou: v.dead };
    if (!v.dead) Traffic.finish(v, true);
  }
  return out;
});
for (const [k, r] of Object.entries(res)) {
  console.log(k, JSON.stringify(r));
  if (typeof r === 'string') { fail.push(k + ' ' + r); continue; }
  ok(r.saltoPoseGraus < 2.5, `${k}: sem virada brusca (maior salto ${r.saltoPoseGraus}° por quadro; a rota tem saltos de ${r.saltoRotaGraus}°)`);
  ok(r.giroMaxGrausPorSeg < 90, `${k}: giro máximo ${r.giroMaxGrausPorSeg}°/s`);
  ok(r.afastamentoMax < 1.6, `${k}: fica na faixa (afastamento máx ${r.afastamentoMax} m)`);
  ok(r.esterçoMaxGraus > 8, `${k}: rodas dianteiras esterçam (${r.esterçoMaxGraus}°)`);
  ok(Math.abs(Math.abs(r.giroTotalGraus) - 90) < 25, `${k}: completou a curva de 90° (${r.giroTotalGraus}°)`);
}
console.log(errs.slice(0, 5).join('\n'));
console.log(fail.length ? 'FALHOU (' + fail.length + '):\n' + fail.join('\n') : 'direção OK');
await b.close();
