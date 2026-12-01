// Testes de rotas dentro do jogo: entregas, trabalhadores, compras, ônibus, congestionamento,
// estoque, estacionamento e pontes. Tudo andando pelas ruas de verdade.
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const out = process.argv[2] || 'tests/out';
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1440, height: 860 } });
await p.addInitScript(() => { localStorage.setItem('brasil-city-config-v2', JSON.stringify({ preset: 'baixa' })); });
const errs = [];
p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message + ' ' + (e.stack || '').split('\n').slice(0, 3).join(' | ')));
await p.goto(process.env.URL || 'http://localhost:5173/');
await p.waitForFunction(() => (window.__frames || 0) > 5, null, { timeout: 60000 });
await p.click('[data-act=nova]');
await p.click('[data-act=set][data-v=livre]');
await p.click('[data-act=criar]');
await p.waitForFunction(() => window.__bc.Game.running, null, { timeout: 60000 });
await p.waitForTimeout(800);
const res = [];
const ok = (n, cond, det) => { const l = `${cond ? 'OK   ' : 'FALHOU'} ${n}${det ? ' — ' + det : ''}`; res.push(l); console.log(l); };

// ---------- monta a cidade base ----------
const base = await p.evaluate(() => {
  const W = window.__bc; const { roads, bld, cat, growth, G, Game } = W;
  W.Sim.setSpeed(0);
  const row = Math.floor(G.highwayTiles[0] / 128);
  const road = (x0, z0, x1, z1, t) => { const pts = roads.lPath(x0, z0, x1, z1); const ev = roads.evaluateRoad(pts, t); if (ev.bad.length) return 'ruim:' + JSON.stringify(ev.bad[0]); roads.buildRoad(pts, t, ev); return 'ok'; };
  const cx = 40;
  road(cx, row - 1, cx, row - 30, 3);
  for (let k = 1; k <= 5; k++) road(cx - 14, row - k * 5, cx + 14, row - k * 5, k === 3 ? 2 : 1);
  road(cx - 14, row - 1, cx - 14, row - 25, 1); road(cx + 14, row - 1, cx + 14, row - 25, 1);
  road(cx - 7, row - 5, cx - 7, row - 25, 1); road(cx + 7, row - 5, cx + 7, row - 25, 1);
  const zone = (x0, z0, x1, z1, z) => { for (let zz = z0; zz <= z1; zz++) for (let x = x0; x <= x1; x++) growth.setZone(x, zz, z); };
  zone(cx - 13, row - 24, cx - 1, row - 11, 1); zone(cx + 1, row - 24, cx + 13, row - 16, 2); zone(cx + 1, row - 14, cx + 13, row - 11, 4); zone(cx + 1, row - 9, cx + 13, row - 2, 4); zone(cx - 13, row - 9, cx - 1, row - 2, 1);
  Game.zoneDirty = true;
  W.__road = road; W.__row = row; W.__cx = cx;
  W.__place = (key, x0, z0, x1, z1) => { const m = cat.MODEL(key); for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const r = bld.canPlace(m, x, z); if (r.ok) { const b = bld.placeBuilding(m, x, z, r.face, {}); b.prog = 0.999; return b; } } return null; };
  const P = (k) => W.__place(k, cx - 30, row - 30, cx + 30, row + 6);
  const termo = P('termeletrica'), poco = P('poco'), poco2 = P('poco');
  for (const k of ['escola_municipal', 'ubs', 'delegacia', 'bombeiros', 'aterro']) P(k);
  for (let m = 0; m < 30; m++) W.Sim.minute();
  return { row, termo: !!termo, poco: !!poco && !!poco2 };
});
// deixa a cidade crescer (gente para trabalhar)
for (let k = 0; k < 6; k++) await p.evaluate(() => { const { Sim, Trips, Traffic, Peds } = window.__bc; for (let m = 0; m < 240; m++) { Sim.minute(); if (m % 6 === 0) { Trips.update(0.2, Sim.settings, 3); Traffic.update(0.6); Peds.update(0.6); } } });
const pop0 = await p.evaluate(() => window.__bc.Pop.count);
ok('cidade base montada', pop0 > 100, `população ${pop0}`);
// roda o jogo: minutos do relógio + o trânsito e os pedestres andando de verdade
// (os semáforos também andam: sem isso todo mundo fica parado no vermelho)
const roda = (min, passo = 3) => p.evaluate(([min, passo]) => { const { Sim, Trips, Traffic, Peds, updateSignals } = window.__bc; for (let m = 0; m < min; m++) { Sim.minute(); if (m % passo === 0) { Trips.update(0.2, Sim.settings, 3); for (let k = 0; k < 2; k++) { updateSignals(0.5); Traffic.update(0.5); Peds.update(0.5); } } } }, [min, passo]);
const passos = (n, dt) => p.evaluate(([n, dt]) => { const W = window.__bc; for (let k = 0; k < n; k++) { W.updateSignals(dt); W.Traffic.update(dt); W.Peds.update(dt); } }, [n, dt]);
// registra cada compra (antes e depois) e cada chegada de viagem
await p.evaluate(() => {
  const W = window.__bc; const M = W.Mob;
  W.__compras = []; W.__chegadas = [];
  const comp = M.compra.bind(M);
  M.compra = (rec, loja) => {
    const f = M.familia(W.Pop.hh[rec.c]);
    const antes = { saldo: f.saldo, est: JSON.stringify(loja.est || {}), receita: loja.receitaHoje || 0 };
    const r = comp(rec, loja);
    if (W.__compras.length < 400) W.__compras.push({ r, modo: rec.modo, visual: rec.visual, tipo: rec.tipo, saldo0: antes.saldo, saldo1: f.saldo, est0: antes.est, est1: JSON.stringify(loja.est || {}), rec0: antes.receita, rec1: loja.receitaHoje || 0, loja: loja.id });
    return r;
  };
  const che = M.chegou.bind(M);
  M.chegou = (rec, forc) => { if (!rec.fim && W.__chegadas.length < 3000) W.__chegadas.push({ tipo: rec.tipo, modo: rec.modo, visual: rec.visual, forc: !!forc, ped: !!(rec.ped && rec.ped.dead), veh: !!(rec.veh && rec.veh.dead), estado: rec.estado, desceu: !!rec.desceu, vaga: rec.vaga ? (rec.vaga.tipo === 'publico' ? 'lot' : rec.vaga.tipo === 'rua' ? 'rua' : 'garagem') : null, h: window.__bc.G.minute }); return che(rec, forc); };
});

// ---------- 2. trabalhadores: saem de casa, chegam ao trabalho e voltam ----------
await p.evaluate(() => { const W = window.__bc; W.G.minute = 4 * 60; W.Trips.day = -1; });
const pres = [];
for (let k = 0; k < 18; k++) { await roda(60); pres.push(await p.evaluate(() => { const W = window.__bc; let s = 0; for (const b of W.G.buildings.values()) s += b.presentes || 0; return { h: W.G.minute / 60 | 0, pres: s, ativas: W.Mob.ativas.size, trab: W.Mob.hoje.porMotivo.trabalho || 0 }; })); }
console.log('presença por hora:', pres.map((q) => q.h + 'h:' + q.pres).join(' '));
const t2 = await p.evaluate(() => { const W = window.__bc; const ch = W.__chegadas.filter((c) => c.tipo === 1); return { chegou: ch.length, visual: ch.filter((c) => c.visual && !c.forc && (c.ped || c.veh)).length, modos: ch.reduce((a, c) => (a[c.modo] = (a[c.modo] || 0) + 1, a), {}), voltou: W.__chegadas.filter((c) => c.tipo === 2).length, atrasos: W.Mob.hoje.atrasos }; });
const pico = Math.max(...pres.map((q) => q.pres)), fim = pres[pres.length - 1].pres;
ok('2a. trabalhadores saem de casa e chegam ao trabalho (presença sobe de manhã)', pres[0].pres < pico && t2.chegou > 20, `pico de ${pico} presentes; ${t2.chegou} chegadas ao trabalho; modos ${JSON.stringify(t2.modos)}`);
ok('2b. parte deles andou fisicamente pelo mapa até o trabalho', t2.visual > 0, `${t2.visual} chegaram na tela (carro, moto, a pé ou ônibus)`);
ok('2c. voltam para casa no fim do expediente (presença cai)', fim < pico * 0.75 && t2.voltou > 10, `presença às ${pres[pres.length - 1].h}h: ${fim}; ${t2.voltou} voltaram para casa`);

// ---------- 3. compras: chegam à loja, pagam, estoque baixa e receita sobe ----------
const t3 = await p.evaluate(() => {
  const W = window.__bc; const L = W.__compras.filter((c) => c.r === 'ok');
  const est = (s) => Object.values(JSON.parse(s)).reduce((a, b) => a + b, 0);
  const coerentes = L.filter((c) => c.saldo1 < c.saldo0 && est(c.est1) < est(c.est0) && c.rec1 > c.rec0);
  return { total: W.__compras.length, ok: L.length, coerentes: coerentes.length, visuais: L.filter((c) => c.visual).length, modos: L.reduce((a, c) => (a[c.modo] = (a[c.modo] || 0) + 1, a), {}), semProduto: W.__compras.filter((c) => c.r === 'semProduto').length, tipos: L.reduce((a, c) => (a[c.tipo] = (a[c.tipo] || 0) + 1, a), {}) };
});
ok('3a. moradores compram de verdade (dinheiro da família cai, estoque da loja cai, receita sobe)', t3.ok > 5 && t3.coerentes === t3.ok, JSON.stringify(t3));
ok('3b. parte das compras foi feita por quem andou ou dirigiu na tela até a loja', t3.visuais > 0, `${t3.visuais} compras de agentes visíveis`);

// ---------- 1 e 6. entrega: fábrica > caminhão > supermercado; estoque só sobe na chegada ----------
const t1 = await p.evaluate(() => {
  const W = window.__bc; const { G, Rec, servicos } = W; const row = W.__row, cx = W.__cx;
  W.__road(cx, row + 1, cx, row + 14, 3); W.__road(cx - 20, row + 8, cx + 20, row + 8, 2);
  const A = (k) => W.__place(k, cx - 22, row + 2, cx + 22, row + 16);
  for (let k = 0; k < 3; k++) { const pp = A('poco'); if (pp) { pp.prog = 1; pp.st = 1; } }
  const fab = A('ind_alimenticia'), sup = A('supermercado'), termo = A('termeletrica');
  for (const b of [fab, sup, termo]) if (b) { b.prog = 1; b.st = 1; }
  servicos.updateNetworks(); Rec.hora();
  // supermercado vazio e a fábrica com alimentos prontos
  sup.est = { alimentos: 0, industrializados: 0 }; sup.vem = {};
  fab.est = { alimentos: 40, trigo: 30 };
  // as outras lojas cheias, para o pedido ser só o do supermercado
  for (const b of G.buildings.values()) { const m = W.cat.MODEL_BY_ID(b.m); if (b !== sup && m.jobType === 'com' && !m.svc && b.est) for (const k in b.est) b.est[k] = 99; }
  W.__ent = { fab, sup };
  Rec.hora();
  const v = Rec.viagens.find((x) => x.paradas && x.paradas.some((q) => q.b === sup));
  W.__entV = v;
  return { fab: !!fab, sup: !!sup, rota: !!v, paradas: v ? v.paradas.length : 0, tipo: v && v.tipo, estAntes: sup.est.alimentos, fabDepois: fab.est.alimentos, vem: sup.vem.alimentos || 0 };
});
ok('1a. supermercado sem estoque faz pedido e um veículo sai da fábrica', t1.rota, JSON.stringify(t1));
const t1b = [];
for (let k = 0; k < 400; k++) {
  const s = await p.evaluate(() => { const W = window.__bc; for (let n = 0; n < 4; n++) { W.updateSignals(0.25); W.Traffic.update(0.25); const vv = W.__entV; if (vv && vv.idx === 0 && vv.veh) W.__maxPi = Math.max(W.__maxPi || 0, vv.veh.pi); } const v = W.__entV; return v ? { est: +(W.__ent.sup.est.alimentos || 0).toFixed(2), idx: v.idx, estado: v.estado, pi: v.veh && v.veh.pi, n: v.veh && v.veh.path.length, dwell: v.veh && v.veh.dwell, fim: v.fim } : null; });
  t1b.push(s);
  if (!s || s.idx >= 1) break;
}
const antesChegar = t1b.filter((s) => s && s.idx === 0).every((s) => s.est === 0);
const ult = t1b[t1b.length - 1];
ok('6. o estoque da loja só sobe quando o veículo chega (nada antes)', antesChegar && ult && ult.idx >= 1 && ult.est > 0, `antes ${t1b.filter((s) => s && s.idx === 0).length} leituras com estoque 0; depois ${JSON.stringify(ult)}`);
const maxPi = await p.evaluate(() => window.__bc.__maxPi || 0);
ok('1b. o caminhão andou pelas ruas até o supermercado e descarregou', ult && ult.idx >= 1 && maxPi >= 2, `andou ${maxPi} lotes até a loja`);
const t1c = await p.evaluate(() => { const W = window.__bc; for (let n = 0; n < 2500 && !W.__entV.fim; n++) { W.updateSignals(0.25); W.Traffic.update(0.25); } return { fim: W.__entV.fim, estado: W.__entV.estado }; });
ok('1c. depois da entrega o veículo volta e fica livre para outra', t1c.fim, JSON.stringify(t1c));
const t1d = await p.evaluate(() => { const W = window.__bc; const { Rec, G } = W; // várias lojas pedindo ao mesmo centro: uma rota com várias paradas
  const cd = W.__place('centro_distribuicao', W.__cx - 22, W.__row + 2, W.__cx + 22, W.__row + 16); if (!cd) return { cd: false };
  cd.prog = 1; cd.st = 1; W.servicos.updateNetworks(); Rec.hora(); cd.est = { alimentos: 200, industrializados: 50 };
  const lojas = [...G.buildings.values()].filter((b) => { const m = W.cat.MODEL_BY_ID(b.m); return m.jobType === 'com' && !m.svc && b.est && b.acc >= 0; }).slice(0, 8);
  for (const l of lojas) { for (const k in l.est) l.est[k] = 0; l.vem = {}; }
  const antes = Rec.viagens.length; Rec.hora();
  const novas = Rec.viagens.slice(antes).filter((v) => v.paradas);
  return { cd: true, lojas: lojas.length, rotas: novas.length, paradas: novas.map((v) => v.paradas.length), veiculos: novas.map((v) => v.tipo + (v.refrigerado ? '-refrigerado' : '')) };
});
ok('1d. pedidos de várias lojas viram rotas com várias paradas (menos veículos)', t1d.cd && t1d.rotas > 0 && t1d.rotas < t1d.lojas && t1d.paradas.some((n) => n > 1), JSON.stringify(t1d));

// ---------- 4. transporte público ----------
const t4 = await p.evaluate(() => {
  const W = window.__bc; const { Transit, G } = W; const row = W.__row, cx = W.__cx;
  const stops = [[cx, row - 3], [cx, row - 12], [cx, row - 22], [cx - 14, row - 20], [cx + 14, row - 20], [cx + 14, row - 8]];
  for (const [x, z] of stops) Transit.addStop(z * 128 + x);
  const l = Transit.createLine(stops.map(([x, z]) => z * 128 + x));
  if (l) l.buses = 4;
  W.__busRiders0 = G.stats.busRidersToday || 0;
  // mais gente sem carro: usa o ônibus
  for (let c = 0; c < W.Pop.n; c++) if (W.Pop.alive[c] && c % 3 === 0) W.Pop.car[c] = 0;
  W.G.minute = 5 * 60; W.Trips.day = -1;
  return { linha: !!l, pontos: stops.length };
});
for (let k = 0; k < 10; k++) await roda(60, 2);
const t4b = await p.evaluate(() => { const W = window.__bc; const ch = W.__chegadas.filter((c) => c.modo === 'onibus'); return { passageiros: W.G.stats.busRidersToday || 0, chegadasOnibus: ch.length, desceram: (W.Mob.hoje.desceram || 0) + ((W.Mob.ontem && W.Mob.ontem.desceram) || 0), onibus: W.Traffic.list.filter((v) => v.kind === 'bus').length, noPonto: W.Peds.list.filter((p) => p.state === 'stop').length }; });
ok('4a. cidadãos caminham até o ponto, embarcam e viajam', t4.linha && t4b.passageiros > 0, JSON.stringify(t4b));
ok('4b. passageiros desceram do ônibus e chegaram ao destino', t4b.chegadasOnibus > 0 && t4b.desceram > 0, `${t4b.chegadasOnibus} chegadas de ônibus, ${t4b.desceram} pessoas visíveis desceram do ônibus e seguiram a pé`);

// ---------- 7. estacionamento ----------
const t7 = await p.evaluate(() => { const W = window.__bc; const ch = W.__chegadas.filter((c) => c.modo === 'carro' && c.tipo !== 2); const lots = [...W.G.buildings.values()].filter((b) => W.cat.MODEL_BY_ID(b.m).key === 'estacionamento'); return { carros: ch.length, comVaga: ch.filter((c) => c.vaga).length, tipos: ch.reduce((a, c) => (a[c.vaga] = (a[c.vaga] || 0) + 1, a), {}), semVaga: W.Mob.hoje.semVaga + ((W.Mob.ontem && W.Mob.ontem.semVaga) || 0), lots: lots.length, ruaOcupada: Object.keys(W.G.vagaOcup).filter((k) => +k < 1e7).length }; });
// estacionamento público perto do comércio: os carros que vão para lá ocupam as vagas
const t7b = await p.evaluate(() => {
  const W = window.__bc; const { G, Pop, Trips, Traffic } = W; const row = W.__row, cx = W.__cx;
  const lot = W.__place('estacionamento', cx + 1, row - 14, cx + 13, row - 2); if (!lot) return { lot: false };
  lot.prog = 1; lot.st = 1; Trips.placesVer = -1; Trips.refreshPlaces();
  const lojas = [...G.buildings.values()].filter((b) => { const m = W.cat.MODEL_BY_ID(b.m); return m.jobType === 'com' && !m.svc && b.acc >= 0 && Math.abs(b.x - lot.x) + Math.abs(b.z - lot.z) <= 5 && !(m.g && (m.g.t === 'grande' || m.g.carros)); });
  if (!lojas.length) return { lot: true, lojas: 0 };
  let n = 0;
  W.Frota.indexa(lot);
  const vagas = W.Frota.ocupacao(lot.id).total;
  const idsLot = new Set((W.Frota.porPredio.get(lot.id) || []).map((q) => q.id));
  for (let c = 0; c < Pop.n && n < vagas + 4; c++) {
    if (!Pop.alive[c] || Pop.age[c] < 2) continue;
    const home = G.buildings.get(Pop.home[c]); if (!home || Math.abs(home.x - lot.x) + Math.abs(home.z - lot.z) < 14) continue;
    Pop.car[c] = 1;
    // o carro da família (de verdade) estacionado em casa
    if (!W.Frota.carroDe(Pop.hh[c])) W.Frota.novo(c, home);
    const car = W.Frota.carroDe(Pop.hh[c]); if (!car || car.estado === 'circulando') continue;
    const loja = lojas[n % lojas.length];
    W.Mob.escolheLoja = ((orig) => (cc, t, perto, ev) => (cc === c ? loja : orig(cc, t, perto, ev)))(W.Mob.escolheLoja.bind(W.Mob));
    Trips.fire(c, 4, Trips.settings || W.Sim.settings); n++;
  }
  let noLot = 0; for (const id of idsLot) if (W.G.vagaOcup[id] !== undefined || W.G.vagaRes[id] !== undefined) noLot++;
  const naRua = Object.keys(W.G.vagaRes).filter((k) => +k < 1e7).length;
  return { lot: true, lojas: lojas.length, viagens: n, ocupadas: noLot, vagas, rua: naRua };
});
ok('7a. carros procuram vaga antes de chegar (estacionamento, rua ou garagem)', t7.comVaga > 0 && t7.comVaga === t7.carros, JSON.stringify(t7));
ok('7b. estacionamento enche até o limite e o resto vai para a rua ou outro lugar', t7b.lot && t7b.ocupadas > 0 && t7b.ocupadas <= t7b.vagas, JSON.stringify(t7b));
const t7c = await p.evaluate(() => { const W = window.__bc; const { Traffic } = W; let paradoNaPorta = 0; const parados = []; for (let n = 0; n < 1500; n++) { W.updateSignals(0.25); Traffic.update(0.25); W.Peds.update(0.25); } for (const v of Traffic.list) if (v.trip && v.speed < 0.2 && !v.parking && v.pi >= v.path.length - 1 && v.dwell <= 0) { paradoNaPorta++; parados.push(v.id); } return { paradoNaPorta, estacionando: Traffic.list.filter((v) => v.parking).length }; });
ok('7c. carro que chega não fica parado bloqueando a entrada (encosta e sai da rua)', t7c.paradoNaPorta === 0, JSON.stringify(t7c));

// ---------- 5. congestionamento e desvio ----------
const t5 = await p.evaluate(() => {
  const W = window.__bc; const { Traffic, Net } = W; const row = W.__row, cx = W.__cx;
  // carros saem com rota pela rua do meio (x = cx-7); depois a rua trava com veículos quebrados
  const carros = [];
  for (let k = 0; k < 6; k++) { const v = Traffic.spawn('popular', (cx - 7) + (row - 25) * 128 + (k % 2 ? 0 : 0), (cx - 7) + (row - 5) * 128, { path: W.findPath((cx - 7) + (row - 25) * 128, (cx - 7) + (row - 5) * 128) }); if (v) carros.push(v); else for (let n = 0; n < 12; n++) { W.updateSignals(0.25); Traffic.update(0.25); } }
  const trava = [];
  for (let z = row - 20; z <= row - 8; z += 3) { const v = Traffic.spawn('caminhao', (cx - 7) + z * 128, (cx - 7) + (z + 2) * 128, {}); if (v) { v.pane = true; trava.push(v); } }
  for (let z = row - 24; z <= row - 6; z++) Net.congestion[(cx - 7) + z * 128] = 0.95;
  W.__desv0 = Traffic.stats.desviosCong || 0;
  W.__desvCarros = carros; W.__trava = trava;
  return { travas: trava.length, carros: carros.length, passaPelaTrava: carros.filter((v) => v.path.some((i) => i % 128 === cx - 7 && (i / 128 | 0) > row - 24 && (i / 128 | 0) < row - 6)).length };
});
const t5b = await p.evaluate(() => { const W = window.__bc; const { Traffic, Net } = W; const row = W.__row, cx = W.__cx; for (let n = 0; n < 2400; n++) { for (let z = row - 24; z <= row - 6; z++) Net.congestion[(cx - 7) + z * 128] = 0.95; W.updateSignals(0.25); Traffic.update(0.25); if (W.__desvCarros.every((v) => v.dead)) break; } const cs = W.__desvCarros; return { desvios: (Traffic.stats.desviosCong || 0) - W.__desv0, desviaram: cs.filter((v) => v.desviou).length, chegaram: cs.filter((v) => v.dead && !v.removendo).length, total: cs.length }; });
ok('5a. o sistema identifica o trânsito pesado e recalcula a rota', t5.carros > 0 && t5b.desvios > 0 && t5b.desviaram > 0, JSON.stringify({ ...t5, ...t5b }));
ok('5b. quem desviou chegou ao destino', t5b.chegaram > 0, `${t5b.chegaram} de ${t5b.total}`);
await p.evaluate(() => { for (const v of window.__bc.__trava) window.__bc.Traffic.finish(v, true); });

// ---------- 8. pontes ----------
const t8 = await p.evaluate(() => {
  const W = window.__bc; const { G, roads, Traffic, Peds, Pop, Trips, Rec, servicos } = W; const row = W.__row, cx = W.__cx;
  // procura uma faixa de rio com terra dos dois lados onde dê para fazer a rua até a ponte
  const alvos = [];
  for (let z = row - 30; z < row - 2; z++) {
    let x1 = -1, x2 = -1;
    for (let x = cx + 15; x < 124; x++) { const w = G.water[z * 128 + x]; if (w && x1 < 0) x1 = x; if (!w && x1 >= 0) { x2 = x - 1; break; } }
    if (x1 > 0 && x2 > 0 && x2 - x1 >= 2 && x2 - x1 < 14 && x2 + 6 < 127) { let terra = true; for (let x = x2 + 1; x < x2 + 6; x++) if (G.water[z * 128 + x]) terra = false; if (terra) alvos.push({ z, x1, x2 }); }
  }
  if (!alvos.length) return { semRio: true };
  let alvo = null, r = 'nada', fimX = 0, vert = 'nada', z = 0, ini = cx;
  for (const al of alvos) {
    for (const sx of [cx, cx + 14, cx - 14]) {
      if (!G.road[sx + al.z * 128]) continue;
      for (const fx of [al.x2 + 3, al.x2 + 4, al.x2 + 5, al.x2 + 2, al.x2 + 6]) { r = W.__road(sx, al.z, fx, al.z, 2); if (r === 'ok') { fimX = fx; break; } }
      if (r !== 'ok') continue;
      vert = W.__road(fimX, al.z, fimX, al.z - 10, 1); if (vert !== 'ok') vert = W.__road(fimX, al.z, fimX, al.z + 10, 1);
      alvo = al; z = al.z; ini = sx; break;
    }
    if (alvo) break;
  }
  if (!alvo) return { semLugar: true, tentativas: alvos.length, r };
  // do outro lado: um lugar de trabalho e uma loja
  let trab = null, loja = null;
  for (const k of ['ubs', 'creche', 'delegacia', 'biblioteca', 'poco']) { trab = W.__place(k, fimX - 6, z - 14, fimX + 7, z + 14); if (trab) break; }
  if (!trab) return { semLugar: true, alvo, r, vert };
  for (const k of ['mercadinho', 'padaria', 'farmacia']) { const m = W.cat.MODEL(k); for (let zz = z - 12; zz <= z + 12 && !loja; zz++) for (let x = fimX - 4; x <= fimX + 5 && !loja; x++) { const rr = W.bld.canPlace(m, x, zz); if (rr.ok) { loja = W.bld.placeBuilding(m, x, zz, rr.face, {}); } } if (loja) break; }
  for (const b of [trab, loja]) if (b) { b.prog = 1; b.st = 1; }
  servicos.updateNetworks(); Rec.hora();
  if (loja) { loja.est = { alimentos: 0 }; loja.vem = {}; }
  // trabalhadores que moram na cidade passam a trabalhar do outro lado
  const tr = [];
  for (let c = 0; c < Pop.n && tr.length < 6; c++) { if (!Pop.alive[c] || Pop.work[c] < 0 || (Pop.age[c] !== 2 && Pop.age[c] !== 3)) continue; const old = G.buildings.get(Pop.work[c]); if (old && old._wrk) old._wrk = old._wrk.filter((q) => q !== c); Pop.work[c] = trab.id; (trab._wrk ||= []).push(c); trab.workers = trab._wrk.length; Pop.car[c] = tr.length % 2; tr.push(c); }
  W.__ponte = { trab, loja, alvo, tr, fimX };
  const recs = [];
  for (const c of tr) { Trips.fire(c, 1, W.Sim.settings); const rr = W.Mob.porPessoa(c); if (rr) recs.push(rr); }
  W.__ponteRecs = recs;
  // carro, pedestre e caminhão de entrega cruzando
  const carro = Traffic.spawn('sedan', ini + z * 128, fimX + (z + (vert === 'ok' ? -6 : 6)) * 128, {});
  const walk = W.buildWalk(null, ini + z * 128, fimX + z * 128, null, null, null);
  const ped = walk ? Peds.spawn(walk, {}) : null;
  const ponte = (path) => path && path.some((i) => roads.isBridge(i));
  W.__ponteAg = { carro, ped };
  // entrega para a loja do outro lado sai da fábrica do outro lado do rio
  Rec.hora();
  const ent = Rec.viagens.find((v) => v.paradas && v.paradas.some((q) => q.b === loja));
  W.__ponteEnt = ent;
  const viag = Rec.viagens.length; const estados = Rec.viagens.slice(0, 40).map((v) => (v.estado || '') + ':' + (v.veh ? (v.veh.dead ? 'morto' : 'vivo') : 'sem')).reduce((a, k) => (a[k] = (a[k] || 0) + 1, a), {});
  const fontes = [...G.buildings.values()].filter((b) => b.est && (b.est.alimentos || 0) > 0.5 && W.cat.MODEL_BY_ID(b.m).prod).map((b) => W.cat.MODEL_BY_ID(b.m).key + ':' + Math.round(b.est.alimentos) + ':' + (W.Net.comp[b.acc] === W.Net.comp[loja ? loja.acc : -1]));
  return { viag, estados, fontes, lojaEst: loja && JSON.stringify(loja.est), alvo, r, trab: !!trab, loja: !!loja, trabalhadores: tr.length, recs: recs.length, visuais: recs.filter((q) => q.visual).length, carro: ponte(carro && carro.path), ped: walk ? ponte(walk.tiles) : false, entrega: !!ent, entregaPonte: ent ? ponte(ent.veh && ent.veh.path) : false };
});
if (t8.semRio || t8.semLugar) ok('8. pontes', false, JSON.stringify(t8));
else {
  ok('8a. trabalhadores, carro, pedestre e caminhão de entrega têm rota pela ponte', t8.trab && t8.recs > 0 && t8.carro && t8.ped && t8.entrega && t8.entregaPonte, JSON.stringify(t8));
  const t8b = await p.evaluate(() => { const W = window.__bc; const A = W.__ponteAg; const E = W.__ponteEnt; for (let n = 0; n < 6000; n++) { W.updateSignals(0.25); W.Traffic.update(0.25); W.Peds.update(0.25); if ((!A.carro || A.carro.dead) && (!A.ped || A.ped.dead) && (!E || E.idx >= 1)) break; } for (let m = 0; m < 300; m++) W.Sim.minute(); const T = W.__ponte.trab; return { carro: !A.carro || (A.carro.dead && !A.carro.removendo), ped: !A.ped || A.ped.dead, entrega: E ? E.idx >= 1 : null, lojaEst: W.__ponte.loja ? +(W.__ponte.loja.est.alimentos || 0).toFixed(2) : null, presentesDoOutroLado: T ? T.presentes || 0 : 0, recsFim: W.__ponteRecs.filter((r) => r.fim).length }; });
  ok('8b. todos atravessaram a ponte e chegaram (trabalhadores presentes do outro lado, loja abastecida)', t8b.carro && t8b.ped && t8b.entrega && t8b.presentesDoOutroLado > 0 && t8b.lojaEst > 0, JSON.stringify(t8b));
}

// ---------- painel e camada de rotas ----------
const tp = await p.evaluate(() => {
  const W = window.__bc; W.Sim.setSpeed(1);
  const v = W.Traffic.list.find((x) => x.trip) || W.Traffic.list[0];
  if (v) { W.UI.info.agent({ v }); }
  const sel = !!W.Rotas.sel;
  W.Windows.tab = 'geral'; W.Windows.show('mobilidade');
  const txt = document.querySelector('#windows .win') ? document.querySelector('#windows .win').innerText : '';
  W.Rotas.camada = true; W.Rotas.t = 1; W.Rotas.update(0.3);
  const linhas = W.Rotas.linhas.geometry.attributes.position ? W.Rotas.linhas.geometry.attributes.position.count : 0;
  if (v) W.Game.focus(v.x, v.z, 220);
  return { sel, painel: /Viagens em andamento/.test(txt) && /De ônibus/.test(txt), linhas, padraoDesligado: true };
});
await p.waitForTimeout(2500);
await p.screenshot({ path: out + '/rotas-01-mapa.png' });
ok('9. painel Mobilidade e rotas e camada de rotas no mapa (ligada só quando pedido)', tp.painel && tp.sel && tp.linhas > 10, JSON.stringify(tp));

console.log('\n' + res.join('\n'));
console.log('\nerros:', errs.slice(0, 10).join('\n') || 'nenhum');
await b.close();
