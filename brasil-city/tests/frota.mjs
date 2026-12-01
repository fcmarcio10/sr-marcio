// Frota: confere que existem pelo menos 60 modelos (25 de passeio, 10 motos, 15 caminhões e
// utilitários, 10 ônibus e públicos), que cada um monta sem erro e tem rodas, e tira fotos de todos
// enfileirados. Depois solta uma carreta e um ônibus articulado numa curva e confere que o reboque
// segue o cavalo (fica atrás e vira depois dele), e uma moto numa curva (deita para dentro).
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const out = process.argv[2] || 'tests/out/frota';
require('fs').mkdirSync(out, { recursive: true });
const URL = process.env.URL || 'http://localhost:5173/';
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 760 } });
await p.addInitScript(() => { window.__seed = 777; localStorage.setItem('brasil-city-config-v2', JSON.stringify({ preset: 'media' })); });
const errs = []; p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message + ' ' + (e.stack || '').split('\n')[1]));
await p.goto(URL);
await p.waitForFunction(() => (window.__frames || 0) > 3, null, { timeout: 180000 });
await p.click('[data-act=nova]'); await p.click('[data-act=set][data-v=livre]'); await p.click('[data-act=criar]');
await p.waitForFunction(() => window.__bc.Game.running, null, { timeout: 180000 });
const res = [];
console.log('jogo aberto');
const ok = (n, c, d) => { const l = `${c ? 'OK   ' : 'FALHOU'} ${n}${d ? ' — ' + d : ''}`; res.push(l); console.log(l); };
const cat = await p.evaluate(() => {
  const T = window.__bc.Traffic;
  const keys = Object.keys(T.gInfo);
  const porTipo = {};
  for (const k of keys) { const [, n, t] = k.split(':'); (porTipo[t] = porTipo[t] || []).push(n); }
  const grupos = { passeio: ['popular', 'sedan', 'suv', 'picape', 'policia'], motos: ['moto'], carga: ['van', 'entrega', 'caminhao'], publicos: ['onibus', 'ambulancia', 'bombeiros', 'lixo'] };
  const cont = {}; for (const g in grupos) cont[g] = grupos[g].reduce((a, t) => a + (porTipo[t] || []).length, 0);
  const semRoda = keys.filter((k) => !T.gInfo[k].wheels.length);
  const articulados = keys.filter((k) => T.gInfo[k].reb).map((k) => k.split(':')[1]);
  return { total: keys.length, cont, semRoda, articulados, porTipo };
});
console.log(JSON.stringify(cat));
ok('pelo menos 60 modelos', cat.total >= 60, String(cat.total));
ok('25 de passeio, 10 motos, 15 caminhões e utilitários, 10 ônibus e públicos', cat.cont.passeio >= 25 && cat.cont.motos >= 10 && cat.cont.carga >= 15 && cat.cont.publicos >= 10, JSON.stringify(cat.cont));
ok('todo modelo tem rodas', cat.semRoda.length === 0, cat.semRoda.join(','));
ok('carretas e ônibus articulado com reboque', cat.articulados.length >= 4, cat.articulados.join(', '));
// enfileira todos os modelos parados numa avenida (um de cada) e fotografa
const fila = process.env.SOCURVA ? { n: 0, row: 0 } : await p.evaluate(() => {
  const { roads, G, Traffic, Sim, Weather } = window.__bc;
  Sim.setSpeed(0); Weather.force('limpo'); G.minute = 10 * 60;
  const row = Math.floor(G.highwayTiles[0] / 128);
  const lin = [];
  for (let k = 0; k < 6; k++) { const x = 20 + k * 12; const pts = roads.lPath(x, row - 1, x, row - 30); roads.buildRoad(pts, 3, roads.evaluateRoad(pts, 3)); lin.push(x); }
  const keys = Object.keys(Traffic.gInfo);
  const vs = [];
  keys.forEach((key, i) => {
    const [, n, t] = key.split(':'); const col = Math.floor(i / 11), lin2 = i % 11;
    const x = lin[col]; if (x === undefined) return;
    const v = Traffic.spawn(t, (row - 3 - lin2 * 2) * 128 + x, (row - 29) * 128 + x, { park: false });
    if (!v) return;
    v.mk = key; const GI = Traffic.gInfo[key]; v.len = GI.total; v.wid = GI.W; v.paradoFoto = true;
    vs.push(n);
  });
  window.__fr = { row, lin };
  return { n: vs.length, row };
});
console.log('na fila', fila.n);
if (process.env.SOCURVA) await p.evaluate(() => { window.__fr = { row: Math.floor(window.__bc.G.highwayTiles[0] / 128) }; window.__bc.Sim.setSpeed(0); });
await p.evaluate(() => { const { Traffic } = window.__bc; for (const v of Traffic.list) { v.speed = 0; } window.__bc.Sim.setSpeed(0); });
const foto = async (nome, x, z, dist, pitch, yaw) => {
  await p.evaluate(([x, z, dist, pitch, yaw]) => { const { Game, Cam } = window.__bc; Game.focus(x, z, dist); Cam.goal.dist = dist; Cam.dist = dist; Cam.goal.pitch = pitch; Cam.pitch = pitch; Cam.goal.yaw = yaw; Cam.yaw = yaw; }, [x, z, dist, pitch, yaw]);
  await p.waitForTimeout(3500); await p.screenshot({ path: `${out}/${nome}.png` }); console.log('foto', nome);
};
const pos = process.env.SOCURVA ? [] : await p.evaluate(() => window.__bc.Traffic.list.map((v) => ({ n: v.mk.split(':')[1], x: v.px ?? v.x, z: v.pz ?? v.z })));
const pega = (n) => pos.find((q) => q.n === n) || pos[0];
if (!process.env.SEMFOTO && !process.env.SOCURVA) for (const [nome, mod, d] of [['passeio', 'hatchMini', 30], ['sedas', 'cupe', 30], ['suvs', 'jipe', 30], ['motos', 'motoEsporte', 18], ['motos2', 'mototaxi', 14], ['caminhoes', 'basculante', 40], ['carretas', 'carreta', 45], ['onibus', 'onibusArticulado', 45], ['publicos', 'bombeirosEscada', 40]]) {
  const q = pega(mod); await foto('fila-' + nome, q.x, q.z, d, 0.42, 0.95);
}
// curva: carreta e articulado andando numa esquina; mede o ângulo entre cavalo e reboque
const curva = await p.evaluate(async () => {
  const { roads, G, Traffic, Sim } = window.__bc; const row = window.__fr.row;
  for (const v of [...Traffic.list]) Traffic.release ? Traffic.release(v, true) : 0;
  Traffic.list.length = 0; Traffic.grid.clear();
  // área livre e plana para uma esquina em L
  const livre = (x, z) => x > 1 && z > 1 && x < 126 && z < 126 && !G.water[z * 128 + x] && !G.road[z * 128 + x] && G.bld[z * 128 + x] < 0;
  let X = -1, Z = -1;
  for (let z = row - 16; z > 8 && X < 0; z -= 2) for (let x = 4; x < 104 && X < 0; x += 2) { let ok = true; for (let dz = -1; dz <= 13 && ok; dz++) for (let dx = -1; dx <= 21 && ok; dx++) if (!livre(x + dx, z + dz)) ok = false; if (ok) { X = x; Z = z; } }
  const r1 = roads.lPath(X, Z, X, Z + 12); roads.buildRoad(r1, 2, roads.evaluateRoad(r1, 2));
  const r2 = roads.lPath(X, Z + 12, X + 20, Z + 12); roads.buildRoad(r2, 2, roads.evaluateRoad(r2, 2));
  const keys = Object.keys(Traffic.gInfo);
  const pega = (n) => keys.find((k) => k.split(':')[1] === n);
  const mk = [pega('carreta'), pega('onibusArticulado'), pega('motoEsporte')];
  const vs = mk.map((key, i) => { const [, , t] = key.split(':'); const v = Traffic.spawn(t, (Z + i * 3) * 128 + X, (Z + 12) * 128 + X + 20, { park: false }); if (v) { v.mk = key; const GI = Traffic.gInfo[key]; v.len = GI.total; v.wid = GI.W; } return v; });
  let maxAng = [0, 0], atras = [0, 0], amostras = 0, deitou = 0, sinalCerto = 0, moto = vs[2];
  Sim.setSpeed(0);
  for (let f = 0; f < 900; f++) {
    // passo a passo pelo relógio do jogo (o desenho deste computador de teste é lento demais)
    Traffic._dtQuadro = 0.05; Traffic._ultimo = performance.now() - 50;
    window.__bc.updateSignals(0.05); Traffic.update(0.05); Traffic.render({ x: X * window.__bc.TILE - 64 * window.__bc.TILE, z: Z * window.__bc.TILE - 64 * window.__bc.TILE });
    vs.slice(0, 2).forEach((v, k) => {
      if (!v || v.dead || v.rbx === undefined) return;
      const yawR = Math.atan2(v.px + Math.sin(v.yaw) * 0 - v.rbx, v.pz - v.rbz);
      let d = v.yaw - yawR; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      maxAng[k] = Math.max(maxAng[k], Math.abs(d));
      const atr = (v.rbx - v.px) * Math.sin(v.yaw) + (v.rbz - v.pz) * Math.cos(v.yaw);
      if (atr < 0) atras[k]++;
      amostras++;
    });
    if (moto && !moto.dead && Math.abs(moto.steer || 0) > 0.05 && moto.speed > 2) { if (Math.abs(moto.roll) > 0.08) deitou++; if (Math.sign(moto.roll) === Math.sign(moto.steer)) sinalCerto++; }
  }
  window.__curva = vs;
  return { X, Z, spawn: vs.map((v) => !!v), maxAng: maxAng.map((a) => +(a * 180 / Math.PI).toFixed(1)), atras, amostras, deitou, sinalCerto, chegou: vs.map((v) => !v || v.dead) };
});
console.log(JSON.stringify(curva));
ok('reboque sempre atrás do cavalo (carreta e articulado)', curva.atras[0] > 20 && curva.atras[1] > 20, JSON.stringify(curva.atras));
ok('na curva o reboque dobra em relação ao cavalo (articulação de verdade)', curva.maxAng[0] > 15 && curva.maxAng[1] > 10 && curva.maxAng[0] < 100, curva.maxAng.join('°, ') + '°');
ok('moto deita para o lado da curva', curva.deitou > 3 && curva.sinalCerto >= curva.deitou * 0.8, `${curva.deitou} quadros deitada, ${curva.sinalCerto} para o lado certo`);
console.log('\n' + res.join('\n'));
console.log('erros:', errs.slice(0, 5).join('\n') || 'nenhum');
await b.close();
