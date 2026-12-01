// Laboratório de cruzamentos: grade de ruas e avenidas com semáforos, cruzamentos sem semáforo,
// rotatória, mão única e ponte; trânsito intenso contínuo (carros, motos, caminhões, ônibus, vans).
// Mede chegadas, travamentos (parado > 15 s reais), motivo de cada parada e se há bloqueio que não
// se desfaz. MINUTOS=30 node tests/cruzamentos.mjs  (padrão: 4 minutos reais)
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const out = process.argv[2] || 'tests/out';
const URL = process.env.URL || 'http://localhost:5173/';
const MIN = +(process.env.MINUTOS || 4);
const ALVO = +(process.env.VEICULOS || 140);
const CHUVA = !!process.env.CHUVA;
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +(process.env.LARG || 800), height: +(process.env.ALT || 500) } });
await p.addInitScript(() => localStorage.setItem('brasil-city-config-v2', JSON.stringify({ preset: 'baixa', shadows: 0 })));
const errs = [];
p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message + ' ' + (e.stack || '').split('\n')[1]));
await p.goto(URL);
await p.waitForFunction(() => (window.__frames || 0) > 5, null, { timeout: 60000 });
await p.click('[data-act=nova]'); await p.click('[data-act=set][data-v=livre]'); await p.click('[data-act=criar]');
await p.waitForFunction(() => window.__bc.Game.running, null, { timeout: 60000 });
const montagem = await p.evaluate((chuva) => {
  const W = window.__bc; const { roads, G, Sim } = W;
  Sim.setSpeed(0);
  const row = Math.floor(G.highwayTiles[0] / 128), cx = 40;
  const road = (x0, z0, x1, z1, t) => { const pts = roads.lPath(x0, z0, x1, z1); const ev = roads.evaluateRoad(pts, t); if (ev.bad.length) return 0; roads.buildRoad(pts, t, ev); return 1; };
  let n = 0;
  // grade: avenidas a cada 12 lotes, ruas a cada 6
  for (let k = 0; k <= 4; k++) n += road(cx - 24, row - 2 - k * 6, cx + 24, row - 2 - k * 6, k % 2 === 0 ? 3 : 1);
  for (let k = 0; k <= 8; k++) n += road(cx - 24 + k * 6, row - 1, cx - 24 + k * 6, row - 26, k % 4 === 0 ? 3 : k % 2 === 0 ? 2 : 1);
  // controles: semáforos nas avenidas x avenidas, PARE automático no resto, uma rotatória
  const sinal = [], rot = [];
  for (let k = 0; k <= 4; k += 2) for (let j = 0; j <= 8; j += 4) { const i = (row - 2 - k * 6) * 128 + cx - 24 + j * 6; if (roads.isIntersection(i)) { G.roadFlags[i] = (G.roadFlags[i] & ~48) | (1 << 4); roads.markDirty(i); sinal.push(i); } }
  const ir = (row - 14) * 128 + cx - 12; if (roads.isIntersection(ir)) { G.roadFlags[ir] = (G.roadFlags[ir] & ~48) | (3 << 4); roads.markDirty(ir); rot.push(ir); }
  roads.Roads.version++;
  // ponte: atravessa o rio mais próximo a leste
  let ponte = null;
  for (let z = row - 26; z < row - 2 && !ponte; z++) { let x1 = -1, x2 = -1; for (let x = cx + 25; x < 124; x++) { const w = G.water[z * 128 + x]; if (w && x1 < 0) x1 = x; if (!w && x1 >= 0) { x2 = x - 1; break; } } if (x1 > 0 && x2 > 0 && x2 - x1 < 12 && x2 + 5 < 127 && G.road[z * 128 + cx + 24]) { if (road(cx + 24, z, x2 + 4, z, 2)) { road(x2 + 4, z, x2 + 4, z - 8, 1); ponte = { z, x1, x2 }; } } }
  W.Bus && 0;
  window.__lab = { row, cx, sinal, rot, ponte, tiles: [] };
  for (let i = 0; i < 128 * 128; i++) if (G.road[i] && G.road[i] !== 5) window.__lab.tiles.push(i);
  if (chuva) { W.Weather.force('chuva'); }
  W.Game.focus((cx + 0.5) * window.__bc.TILE - 64 * window.__bc.TILE, (row - 14) * window.__bc.TILE - 64 * window.__bc.TILE, 420);
  Sim.setSpeed(3);
  return { vias: n, sinal: sinal.length, rot: rot.length, ponte: !!ponte, tiles: window.__lab.tiles.length };
}, CHUVA);
console.log('montagem', JSON.stringify(montagem));
// alimenta o trânsito e mede (o jogo roda no laço normal, com relógio de verdade)
await p.evaluate((ALVO) => {
  const W = window.__bc; const L = window.__lab;
  const tipos = ['popular', 'popular', 'sedan', 'suv', 'moto', 'moto', 'picape', 'van', 'entrega', 'caminhao', 'onibus'];
  L.st = { nasceu: 0, chegou0: W.Traffic.stats.arrived, rem0: W.Traffic.stats.removidosParados || 0, clock0: W.Traffic.clock || 0, q: 0, t0: performance.now() };
  const conta = () => { L.st.q++; requestAnimationFrame(conta); }; requestAnimationFrame(conta);
  L.alimenta = setInterval(() => {
    let k = 0;
    while (W.Traffic.list.length < ALVO && k++ < 12) {
      const a = L.tiles[Math.floor(Math.random() * L.tiles.length)], c = L.tiles[Math.floor(Math.random() * L.tiles.length)];
      const v = W.Traffic.spawn(tipos[Math.floor(Math.random() * tipos.length)], a, c, { park: Math.random() < 0.5 });
      if (v) L.st.nasceu++;
    }
  }, 400);
}, ALVO);
const amostras = [];
const t0 = Date.now();
const motivosLongos = {};
while (Date.now() - t0 < MIN * 60000) {
  await p.waitForTimeout(10000);
  const s = await p.evaluate(() => {
    const W = window.__bc; const T = W.Traffic, L = window.__lab;
    const parados = T.list.filter((v) => !v.dead && !v.removendo && (v.paradoReal || 0) > 15);
    const desc = parados.slice(0, 40).map((v) => {
      let o = v, n = 0; const cad = [];
      while (o && n < 8) { cad.push((o.why || '-') + (o.seg && o.seg.inter ? '@X' : '')); o = o.blocker && !o.blocker.dead ? o.blocker : null; n++; if (o === v) { cad.push('CICLO'); break; } }
      return { tipo: v.type, why: v.why || '-', inter: !!(v.seg && v.seg.inter), nInter: !!(v.nseg && v.nseg.inter), tile: v.seg && v.seg.i, parado: Math.round(v.paradoReal), cadeia: cad.join('>'), granted: v.granted, ctrl: v.nseg && v.nseg.inter ? W.roads.effectiveCtrl(v.nseg.i) : -1 };
    });
    return { simS: Math.round((T.clock || 0) - L.st.clock0), fpsReal: +(L.st.q / ((performance.now() - L.st.t0) / 1000)).toFixed(1), carros: T.list.length, chegou: T.stats.arrived - L.st.chegou0, removidos: (T.stats.removidosParados || 0) - L.st.rem0, parados15: parados.length, desc, motivos: T.stats.motivos || {}, desvios: T.stats.desviosCong || 0, fps: Math.round(W.Game.fps || 0) };
  });
  amostras.push(s);
  for (const d of s.desc) { const k = d.why + (d.inter ? '@dentro' : d.nInter ? '@chegando' : '') + ' ctrl' + d.ctrl; motivosLongos[k] = (motivosLongos[k] || 0) + 1; }
  console.log(`${Math.round((Date.now() - t0) / 1000)}s (jogo ${s.simS}s, ${s.fpsReal} quadros/s) carros ${s.carros} chegaram ${s.chegou} retirados ${s.removidos} parados>15s ${s.parados15} fps ${s.fps}` + (s.desc.length ? ' · ex: ' + s.desc.slice(0, 3).map((d) => d.tipo + ':' + d.cadeia).join(' | ') : ''));
}
await p.screenshot({ path: out + '/cruzamentos.png' });
const fim = amostras[amostras.length - 1];
const fluxo = amostras.map((a, k) => a.chegou - (k ? amostras[k - 1].chegou : 0));
const travouGeral = fluxo.slice(-3).every((f) => f === 0);
console.log('\nmotivos das paradas longas:', JSON.stringify(motivosLongos));
console.log('motivos de retirada (30 s):', JSON.stringify(fim.motivos));
console.log('detalhes:', JSON.stringify(await p.evaluate(() => window.__bc.Traffic.stats.retDet || [])));
console.log(JSON.stringify({ minutos: MIN, chegadas: fim.chegou, retirados: fim.removidos, taxaRetirada: +(fim.removidos / Math.max(1, fim.chegou + fim.removidos)).toFixed(3), chegadasPorMinuto: +(fim.chegou / MIN).toFixed(1), chegadasPorMinutoDeJogo: +(fim.chegou / Math.max(1, fim.simS / 60)).toFixed(1), retiradosPorMinutoDeJogo: +(fim.removidos / Math.max(1, fim.simS / 60)).toFixed(2), segundosDeJogo: fim.simS, quadrosReais: fim.fpsReal, fluxoUltimos: fluxo.slice(-6), travouGeral, desvios: fim.desvios }));
console.log('erros:', errs.slice(0, 5).join('\n') || 'nenhum');
await b.close();
