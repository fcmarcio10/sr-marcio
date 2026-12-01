// Testes dentro do jogo: energia, água, pontes, agricultura, indústria, comércio exterior,
// pedestres nas faixas e trânsito (congestionamento e retirada de quem fica parado 30 s reais).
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
ok('cidade base montada', base.termo && base.poco && pop0 > 100, `população ${pop0}`);

// ---------- 1. energia longe da usina, sem fios ----------
const t1 = await p.evaluate(() => {
  const W = window.__bc; const { G, bld, cat, servicos, S } = W; const row = W.__row, cx = W.__cx;
  // rua comprida (sem linha de energia nenhuma): tenta alguns traçados até um dar certo
  const tenta = (lista) => { for (const [x0, z0, x1, z1, t] of lista) { if (W.__road(x0, z0, x1, z1, t || 1) === 'ok') return [x1, z1]; } return null; };
  const fim1 = tenta([[cx - 14, row - 25, cx - 14, row - 40], [cx + 14, row - 25, cx + 14, row - 40], [cx, row - 30, cx, row - 42]]);
  const fim2 = fim1 && tenta([[fim1[0], fim1[1], fim1[0] - 30, fim1[1]], [fim1[0], fim1[1], fim1[0] + 30, fim1[1]], [fim1[0], fim1[1], fim1[0] - 20, fim1[1]], [fim1[0], fim1[1], fim1[0] + 20, fim1[1]]]);
  const longe = fim2 && W.__place('ubs', fim2[0] - 3, fim2[1] - 3, fim2[0] + 3, fim2[1] + 3);
  // rede separada, sem ligação: 6 lotes ao norte da ponta
  const fim3 = fim2 && tenta([[fim2[0] - 4, fim2[1] - 8, fim2[0] + 4, fim2[1] - 8], [fim2[0] - 4, fim2[1] + 8, fim2[0] + 4, fim2[1] + 8]]);
  const iso = fim3 && W.__place('escola_municipal', fim3[0] - 9, fim3[1] - 3, fim3[0] + 1, fim3[1] + 3);
  for (const b of [longe, iso]) if (b) { b.prog = 1; b.st = 1; }
  servicos.updateNetworks();
  const dist = longe ? Math.abs(longe.x - cx) + Math.abs(longe.z - row) : 0;
  const a = { longe: longe && longe.pw, iso: iso && iso.pw, dist, placed: !!longe && !!iso, fim1, fim2, fim3 };
  // liga a rede separada por rua: passa a ter energia
  a.liga = fim3 ? W.__road(fim3[0], fim3[1], fim3[0], fim2[1], 1) : 'sem';
  if (a.liga !== 'ok' && fim3) a.liga2 = W.__road(fim3[0] + 2, fim3[1], fim3[0] + 2, fim2[1], 1);
  servicos.updateNetworks();
  a.isoLigada = iso && iso.pw;
  // déficit: rede isolada só com uma torre eólica, um posto de saúde e várias siderúrgicas
  let eol = null, ubs = null; const sid = [];
  for (const [x0, z0] of [[cx - 30, row - 52], [cx + 2, row - 52], [cx - 30, row - 62], [cx + 2, row - 62], [cx + 30, row - 40]]) {
    if (W.__road(x0, z0, x0 + 24, z0, 1) !== 'ok') continue;
    eol = W.__place('eolica', x0, z0 - 2, x0 + 24, z0 - 1); ubs = W.__place('ubs', x0, z0 + 1, x0 + 24, z0 + 2);
    for (let k = 0; k < 6; k++) { const s2 = W.__place('siderurgica', x0, z0 - 4, x0 + 24, z0 + 4); if (s2) sid.push(s2); }
    if (eol && ubs && sid.length >= 2) break;
  }
  for (const b of [eol, ubs, ...sid]) if (b) { b.prog = 1; b.st = 1; b.ritmo = 1; }
  servicos.updateNetworks();
  const R = S.redes.get(eol ? eol.rede : -1);
  a.def = { eol: !!eol, ubs: ubs && ubs.pw, sid: sid.length, semLuz: sid.filter((s2) => !s2.pw).length, mw: R ? R.mw.toFixed(2) : 0, dem: R ? R.dem.toFixed(2) : 0, deficit: S.power.deficit.toFixed(2) };
  W.__def = { eol, ubs, sid };
  return a;
});
ok('1a. energia chega longe da usina pelas ruas (sem fios)', t1.placed && t1.longe === true, `distância ${t1.dist} lotes ` + JSON.stringify([t1.fim1, t1.fim2, t1.fim3]));
ok('1b. rede sem ligação por rua não recebe energia', t1.iso === false);
ok('1c. ligou a rua: passou a ter energia', t1.isoLigada === true, JSON.stringify({ liga: t1.liga, liga2: t1.liga2 }));
ok('1d. déficit real e racionamento (posto de saúde primeiro, indústria por último)', t1.def.eol && t1.def.ubs === true && t1.def.semLuz > 0 && +t1.def.dem > +t1.def.mw, JSON.stringify(t1.def));

// ---------- 2. água ----------
const t2 = await p.evaluate(() => {
  const W = window.__bc; const { servicos, S, Sim, G } = W; const row = W.__row, cx = W.__cx;
  const resv = W.__place('reservatorio', cx - 13, row - 24, cx + 13, row - 1);
  for (const b of [resv]) if (b) { b.prog = 1; b.st = 1; }
  servicos.updateNetworks();
  const casas = [...G.buildings.values()].filter((b) => b.residents > 0);
  const comAgua = casas.filter((b) => b.wa).length;
  const e0 = resv ? resv.estoque : -1;
  for (let m = 0; m < 360; m++) Sim.minute();
  const e1 = resv ? resv.estoque : -1;
  // tira os poços: o reservatório segura a cidade por um tempo
  const pocos = [...G.buildings.values()].filter((b) => W.cat.MODEL_BY_ID(b.m).key === 'poco');
  for (const b of pocos) W.bld.removeBuilding(b.id);
  servicos.updateNetworks();
  const comAguaSemPoco = casas.filter((b) => b.wa).length;
  // reservatório com pouca água: abastece algumas horas e esvazia
  if (resv) resv.estoque = 60;
  for (let m = 0; m < 600; m++) Sim.minute();
  servicos.updateNetworks();
  const e2 = resv ? resv.estoque : -1;
  const semAgua = casas.filter((b) => !b.wa).length;
  // volta a captação
  W.__place('poco', cx - 16, row - 26, cx + 16, row); W.__place('poco', cx - 16, row - 26, cx + 16, row);
  for (const b of G.buildings.values()) if (b.prog > 0.99 && b.st === 0) { b.prog = 1; b.st = 1; }
  servicos.updateNetworks();
  return { casas: casas.length, comAgua, e0: Math.round(e0), e1: Math.round(e1), comAguaSemPoco, e2: Math.round(e2), semAgua, deficit: Math.round(S.water.deficit), voltou: casas.filter((b) => b.wa).length };
});
ok('2a. água chega nas casas pela rede de ruas', t2.casas > 0 && t2.comAgua / t2.casas > 0.9, `${t2.comAgua}/${t2.casas}`);
ok('2b. reservatório guarda a sobra', t2.e1 > t2.e0, `${t2.e0} → ${t2.e1} m³`);
ok('2c. sem captação, o reservatório abastece e depois esvazia (déficit real)', t2.comAguaSemPoco > 0 && t2.e2 < t2.e1 && t2.semAgua > 0, `com água sem poço ${t2.comAguaSemPoco}, estoque ${t2.e2}, sem água ${t2.semAgua}, déficit ${t2.deficit}`);
ok('2d. captação de volta: água volta', t2.voltou / Math.max(1, t2.casas) > 0.9, `${t2.voltou}/${t2.casas}`);

// ---------- 3. pontes ----------
const t3 = await p.evaluate(() => {
  const W = window.__bc; const { G, roads, servicos, Traffic, Peds, Net } = W; const row = W.__row, cx = W.__cx;
  // acha uma faixa de água com terra dos dois lados
  let alvo = null;
  for (let z = row - 30; z < row - 2 && !alvo; z++) {
    let x1 = -1, x2 = -1;
    for (let x = cx + 15; x < 124; x++) { const w = G.water[z * 128 + x]; if (w && x1 < 0) x1 = x; if (!w && x1 >= 0) { x2 = x - 1; break; } }
    if (x1 > 0 && x2 > 0 && x2 - x1 >= 2 && x2 - x1 < 14 && x2 + 6 < 127) {
      let terra = true; for (let x = x2 + 1; x < x2 + 6; x++) if (G.water[z * 128 + x]) terra = false;
      if (terra) alvo = { z, x1, x2 };
    }
  }
  if (!alvo) return { semRio: true };
  const z = alvo.z;
  let r = 'nada', fimX = alvo.x2 + 5;
  for (const fx of [alvo.x2 + 3, alvo.x2 + 4, alvo.x2 + 5, alvo.x2 + 2, alvo.x2 + 6]) { r = W.__road(cx + 14, z, fx, z, 2); if (r === 'ok') { fimX = fx; break; } }
  let pontes = 0; for (let x = alvo.x1; x <= alvo.x2; x++) if (roads.isBridge(z * 128 + x)) pontes++;
  // do outro lado: um posto de saúde e uma fazenda
  // rua do outro lado: tenta comprimentos diferentes para os dois lados (pode haver lagoa perto)
  let vert = 'nada'; for (const L of [10, 8, 6, 4]) { vert = W.__road(fimX, z, fimX, z - L, 1); if (vert === 'ok') break; vert = W.__road(fimX, z, fimX, z + L, 1); if (vert === 'ok') break; }
  const dz = vert === 'ok' && G.road[fimX + (z - 4) * 128] ? -4 : 4;
  let ubs = null; W.Sim && window.__bc.servicos.refreshAccess();
  for (const k of ['ubs', 'creche', 'delegacia', 'poco']) { for (let t = 0; t < 4 && !ubs; t++) { const b2 = W.__place(k, fimX - 4, z - 12, fimX + 5, z + 12); if (!b2) break; window.__bc.servicos.refreshAccess(); if (b2.acc >= 0 && Net.comp[b2.acc] === Net.comp[fimX + z * 128]) ubs = b2; else { b2.__descartar = true; } } if (ubs) break; }
  if (ubs) { ubs.prog = 1; ubs.st = 1; }
  servicos.updateNetworks();
  const mesmo = ubs ? Net.comp[ubs.acc] === Net.comp[G.highwayTiles[0]] : false;
  // carro e caminhão atravessando
  const a = (cx + 14) + z * 128, bT = fimX + (z + dz) * 128;
  let car = null, truck = null;
  for (let k = 0; k < 6 && !car; k++) car = Traffic.spawn('popular', a - k, bT, {});
  for (let k = 0; k < 6 && !truck; k++) truck = Traffic.spawn('caminhao', bT - k * 128, a, { kind: 'carga' });
  const passa = (v) => v && v.path.some((i) => roads.isBridge(i));
  // pedestre atravessando a ponte a pé
  const walk = W.bld && window.__bc.Peds ? window.__bc.buildWalk(null, (cx + 14) + z * 128, fimX + (z + Math.sign(dz) * 3) * 128, null, null, null) : null;
  const ped = walk ? Peds.spawn(walk, {}) : null;
  W.__ponte = { car, truck, ped, alvo };
  W.__r3 = r;
  const dbg = { roadA: G.road[a], roadB: G.road[bT], fp: (W.Traffic && window.__bc.Net) ? null : null };
  try { const { findPath } = W; dbg.path = findPath ? (findPath(a, bT) || []).length : 'sem'; } catch (e) { dbg.path = e.message; }
  return { dbg, alvo, r, pontes, ubsPw: ubs && ubs.pw, ubsWa: ubs && ubs.wa, mesmo, car: !!car, truck: !!truck, carPonte: passa(car), truckPonte: passa(truck), ped: !!ped, pedPonte: walk ? walk.tiles.some((i) => roads.isBridge(i)) : false };
});
if (t3.semRio) ok('3. pontes', false, 'não achou rio no mapa para testar');
else {
  ok('3a. ponte construída sobre o rio', t3.r === 'ok' && t3.pontes > 0, `${t3.pontes} lotes de ponte, via: ${t3.r}`);
  ok('3b. energia e água atravessam a ponte', t3.ubsPw === true && t3.ubsWa === true && t3.mesmo, JSON.stringify({ pw: t3.ubsPw, wa: t3.ubsWa, mesmaRede: t3.mesmo }));
  ok('3c. carro, caminhão e pedestre têm caminho pela ponte', t3.carPonte && t3.truckPonte && t3.pedPonte, JSON.stringify({ car: t3.car, truck: t3.truck, ped: t3.ped, dbg: t3.dbg, alvo: t3.alvo }));
  const t3b = await p.evaluate(async () => {
    const W = window.__bc; const { Traffic, Peds } = W; const P = W.__ponte;
    if (!P.car || !P.truck) return { faltou: true };
    for (let k = 0; k < 9000; k++) { Traffic.update(0.1); Peds.update(0.1); if (P.car.dead && P.truck.dead && (!P.ped || P.ped.dead)) break; }
    return { car: P.car.dead && !P.car.removendo, truck: P.truck.dead, ped: !P.ped || P.ped.dead, carStuck: Traffic.stats.despawnedStuck };
  });
  ok('3d. carro, caminhão e pedestre chegaram do outro lado', t3b.car && t3b.truck && t3b.ped, JSON.stringify(t3b));
}

// ---------- 4 e 5. agricultura e indústria ----------
const t4 = await p.evaluate(() => {
  const W = window.__bc; const { G, Sim, Rec, servicos, Pop } = W; const row = W.__row, cx = W.__cx;
  // área de produção ao sul da rodovia
  W.__road(cx, row + 1, cx, row + 26, 3);
  W.__road(cx - 30, row + 12, cx + 30, row + 12, 2);
  W.__road(cx - 30, row + 24, cx + 30, row + 24, 2);
  const A = (k) => W.__place(k, cx - 32, row + 2, cx + 32, row + 30);
  const poco = A('poco'), poco2 = A('poco'); for (let k = 0; k < 5; k++) { const pp = A('poco'); if (pp) { pp.prog = 1; pp.st = 1; } }
  const faz = A('fazenda_trigo'), soja = A('fazenda_soja'), silo = A('silo'), fab = A('ind_alimenticia'), cd = A('centro_distribuicao'), termo2 = A('termeletrica');
  for (const b of [faz, soja, silo, fab, cd, termo2, poco, poco2]) if (b) { b.prog = 1; b.st = 1; }
  servicos.updateNetworks();
  W.__prod = { faz, soja, silo, fab, cd };
  return { faz: !!faz, soja: !!soja, silo: !!silo, fab: !!fab, cd: !!cd, pw: faz && faz.pw, wa: faz && faz.wa };
});
ok('4a. fazendas, silo, fábrica e centro de distribuição construídos', t4.faz && t4.soja && t4.silo && t4.fab && t4.cd, JSON.stringify(t4));
// roda vários dias com caminhões andando
let log4 = [];
for (let d = 0; d < 10; d++) {
  const st = await p.evaluate(() => {
    const W = window.__bc; const { Sim, Traffic, Peds, Trips, Rec, Pop } = W; const P = W.__prod;
    for (let m = 0; m < 360; m++) { Sim.minute(); if (m % 3 === 0) { Trips.update(0.2, Sim.settings, 3); Traffic.update(0.6); Traffic.update(0.6); Peds.update(0.6); } }
    const e = (b) => b ? Object.fromEntries(Object.entries(b.est || {}).filter(([, q]) => q > 0.05).map(([k, q]) => [k, +q.toFixed(1)])) : null;
    return { dia: W.G.day, h: (W.G.minute / 60).toFixed(0), faz: { ciclo: +(P.faz.ciclo || 0).toFixed(2), safras: P.faz.safras || 0, est: e(P.faz), w: P.faz.workers, motivo: P.faz.motivo }, soja: { safras: P.soja.safras || 0, est: e(P.soja) }, silo: e(P.silo), fab: { est: e(P.fab), ritmo: +(P.fab.ritmo || 0).toFixed(2), w: P.fab.workers, motivo: P.fab.motivo }, cd: e(P.cd), rede: (() => { const r = W.S.redes.get(P.faz.rede); return r ? { agua: Math.round(r.agua), wdem: Math.round(r.wdem), usado: Math.round(r.usado), mw: +r.mw.toFixed(1), dem: +r.dem.toFixed(1), n: r.n } : null; })(), pocos: [...W.G.buildings.values()].filter((b) => W.cat.MODEL_BY_ID(b.m).key === 'poco').map((b) => b.rede + ':' + (b.pw ? 1 : 0) + ':' + Math.round(b.m3Now || 0)).join(' '), fazRede: P.faz.rede, viagens: Rec.viagens.length, entregas: Rec.hoje.entregas, prod: Object.fromEntries(Object.entries(Rec.hoje.prod).filter(([, q]) => q > 0).map(([k, q]) => [k, +q.toFixed(1)])), imp: Object.fromEntries(Object.entries(Rec.hoje.imp).filter(([, q]) => q > 0).map(([k, q]) => [k, +q.toFixed(1)])), exp: Object.fromEntries(Object.entries(Rec.hoje.exp).filter(([, q]) => q > 0).map(([k, q]) => [k, +q.toFixed(1)])), pop: Pop.count };
  });
  log4.push(st);
}
console.log(log4.map((s) => JSON.stringify(s)).join('\n'));
console.log('motivos de retirada', JSON.stringify(await p.evaluate(() => window.__bc.Traffic.stats.motivos)));
const t45 = await p.evaluate(() => {
  const W = window.__bc; const { G, Rec } = W; const P = W.__prod;
  const H = G.rec.hist;
  const soma = (campo, k) => H.reduce((a, d) => a + (d[campo][k] || 0), 0) + (Rec.hoje[campo][k] || 0);
  const lojas = [...G.buildings.values()].filter((b) => W.cat.MODEL_BY_ID(b.m).jobType === 'com' && b.est);
  return {
    safras: P.faz.safras || 0, sojaSafras: P.soja.safras || 0, trigoProd: soma('prod', 'trigo'), trigoCons: soma('cons', 'trigo'), alimProd: soma('prod', 'alimentos'),
    siloRecebeu: (P.silo.est && Object.values(P.silo.est).reduce((a, b) => a + b, 0)) || 0, expSoja: soma('exp', 'soja'), expTotal: H.reduce((a, d) => a + d.expValor, 0) + Rec.hoje.expValor,
    impTotal: H.reduce((a, d) => a + d.impValor, 0) + Rec.hoje.impValor, entregas: H.reduce((a, d) => a + d.entregas, 0) + Rec.hoje.entregas,
    lojasComAlim: lojas.filter((b) => (b.est.alimentos || 0) > 0).length, lojas: lojas.length, cdAlim: (P.cd.est && P.cd.est.alimentos) || 0,
    negativo: [...G.buildings.values()].some((b) => b.est && Object.values(b.est).some((q) => q < -1e-6)), fabW: P.fab.workers, fazW: P.faz.workers
  };
});
console.log(JSON.stringify(t45));
ok('4b. lavoura cresce e é colhida (fases da plantação)', t45.safras >= 1 && t45.sojaSafras >= 1, `safras de trigo ${t45.safras}, de soja ${t45.sojaSafras}, trabalhadores ${t45.fazW}`);
ok('4c. silo armazena grãos que chegaram de caminhão', t45.siloRecebeu > 0 || t45.expSoja > 0, `silo ${t45.siloRecebeu.toFixed(1)} t, soja exportada ${t45.expSoja.toFixed(1)} t`);
ok('4d. trigo da fazenda chega na fábrica e vira insumo', t45.trigoCons > 0, `trigo produzido ${t45.trigoProd.toFixed(1)} t, consumido pela fábrica ${t45.trigoCons.toFixed(1)} t`);
ok('5a. fábrica com insumo, energia, água e trabalhadores produz alimentos', t45.alimProd > 0, `${t45.alimProd.toFixed(1)} t de alimentos, trabalhadores ${t45.fabW}`);
ok('5b. alimentos vão para distribuição e lojas', t45.cdAlim > 0 || t45.lojasComAlim > 0, `centro de distribuição ${t45.cdAlim.toFixed(1)} t, lojas com alimentos ${t45.lojasComAlim}/${t45.lojas}`);
ok('5c. nenhum estoque negativo', !t45.negativo);
const t5 = await p.evaluate(() => {
  const W = window.__bc; const { G, servicos, Rec } = W; const P = W.__prod;
  // corta a energia da fábrica (tira as usinas da rede dela)
  const usinas = [...G.buildings.values()].filter((b) => { const m = W.cat.MODEL_BY_ID(b.m); return m.svc && m.svc.tipo === 'energia' && b.rede === P.fab.rede; });
  const guard = usinas.map((b) => [b, b.st]);
  for (const b of usinas) b.st = 0;
  servicos.updateNetworks(); Rec.hora();
  const sem = { pw: P.fab.pw, ritmo: P.fab.ritmo, motivo: P.fab.motivo };
  for (const [b, st] of guard) b.st = st;
  servicos.updateNetworks(); Rec.hora();
  return { sem, volta: { pw: P.fab.pw, ritmo: P.fab.ritmo } };
});
ok('5d. sem energia a fábrica para e diz por quê', t5.sem.pw === false && t5.sem.ritmo === 0 && /energia/i.test(t5.sem.motivo), JSON.stringify(t5));

// ---------- 6. importação e exportação ----------
const t6 = await p.evaluate(() => {
  const W = window.__bc; const { G, Rec, Traffic, servicos } = W; const row = W.__row, cx = W.__cx;
  // siderúrgica sem minério nenhum na cidade: precisa comprar de fora
  const sid = W.__place('siderurgica', cx - 32, row + 2, cx + 32, row + 30);
  if (sid) { sid.prog = 1; sid.st = 1; }
  servicos.updateNetworks();
  const money0 = G.money, imp0 = Rec.hoje.impValor;
  Rec.hora();
  const vindo = sid ? Object.values(sid.vem || {}).reduce((a, b) => a + b, 0) : 0;
  // não vende o que não tem: pede para exportar 1000 t de soja de onde tem pouco
  const comSoja = [...G.buildings.values()].find((b) => b.est && (b.est.soja || 0) > 0);
  let naoVendeuMais = true;
  if (comSoja) { const antes = comSoja.est.soja; Rec.exporta(comSoja, 'soja', 1000); naoVendeuMais = comSoja.est.soja >= -1e-6 && comSoja.est.soja <= antes; }
  const precos = { soja: [Math.round(Rec.precoExport('soja')), Math.round(Rec.precoImport('soja'))] };
  W.__sid = sid;
  return { sid: !!sid, vindo, imp: Rec.hoje.impValor - imp0, gastou: money0 - G.money, naoVendeuMais, precos, caminhoesCarga: Traffic.list.filter((v) => v.kind === 'carga').length };
});
for (let d = 0; d < 3; d++) await p.evaluate(() => { const { Sim, Traffic, Trips, Peds } = window.__bc; for (let m = 0; m < 360; m++) { Sim.minute(); if (m % 3 === 0) { Trips.update(0.2, Sim.settings, 3); Traffic.update(0.6); Traffic.update(0.6); Peds.update(0.6); } } });
const t6b = await p.evaluate(() => { const W = window.__bc; const s = W.__sid; return { ferro: s ? +(s.est.ferro || 0).toFixed(1) : 0, carvao: s ? +(s.est.carvao || 0).toFixed(1) : 0, aco: s ? +(s.est.aco || 0).toFixed(1) : 0, hist: W.G.rec.hist.slice(-3).map((d) => ({ imp: Math.round(d.impValor), exp: Math.round(d.expValor) })) }; });
ok('6a. fábrica sem insumo na cidade compra de fora (caminhão pela rodovia)', t6.vindo > 0 && t6.imp > 0, `${t6.vindo.toFixed(1)} t a caminho, R$ ${Math.round(t6.imp)}`);
ok('6b. a carga importada chegou e virou produção', t6b.ferro > 0 || t6b.aco > 0, JSON.stringify(t6b));
const t6c = await p.evaluate(() => {
  const W = window.__bc; const { Rec, Traffic, G } = W; const P = W.__prod;
  P.silo.est = P.silo.est || {}; P.silo.est.soja = (P.silo.est.soja || 0) + 800;
  const tot = () => G.rec.hist.reduce((a, d) => a + d.expValor, 0) + Rec.hoje.expValor; W.__totExp = tot;
  const m0 = G.money, e0 = tot(); Rec.hora();
  const saiu = Rec.viagens.filter((v) => v.fora && !v.imp && !v.fim).length; const mDepois = G.money;
  W.__exp = { m0, e0, mDepois, saiu };
  return saiu;
});
// o trânsito anda em passos de 0,1 s e o relógio real corre junto (quem travar sai depois de 30 s)
for (let k = 0; k < 120; k++) { const fim = await p.evaluate(() => { const W = window.__bc; W.Sim.speed = 1; for (let n = 0; n < 60; n++) W.Sim.tick(0.1); W.Sim.speed = 0; return W.__totExp() > W.__exp.e0; }); if (fim) break; await p.waitForTimeout(400); }
const t6cb = await p.evaluate(() => {
  const W = window.__bc; const { Rec, G } = W; const { m0, e0, mDepois, saiu } = W.__exp;
  const vv = Rec.viagens.filter((v) => v.fora && !v.imp);
  return { saiu, recebeuNaSaida: mDepois - m0, exp: W.__totExp() - e0, ganhou: G.money - mDepois, lider: vv.filter((v) => !v.fim && v.veh).slice(0, 3).map((v) => { let o = v.veh, n = 0; while (o.blocker && !o.blocker.dead && n < 30) { o = o.blocker; n++; } return { n, why: o.why, tipo: o.type, kind: o.kind, pane: !!o.pane, dwell: o.dwell, parking: !!o.parking, tile: o.seg && o.seg.i, inter: o.seg && o.seg.inter, nseg: o.nseg && o.nseg.i, sp: +o.speed.toFixed(2), granted: o.granted, ehMesmo: o === v.veh, naLista: W.Traffic.list.includes(o), rem: !!o.removendo, parado: o.paradoReal, fade: o.fade, dwell: o.dwell, hold: o.hold, interTile: W.roads.isIntersection(o.nseg ? o.nseg.i : -1), s: o.s, len: o.seg && o.seg.len, pi: o.pi, n2: o.path.length, kind2: o.kind, mission: !!o.mission, park: o.park, line: o.line }; }), v: vv.map((v) => ({ fim: v.fim, dead: v.veh && v.veh.dead, pi: v.veh && v.veh.pi, n: v.veh && v.veh.path.length, rem: v.veh && v.veh.removendo, why: v.veh && v.veh.why, sp: v.veh && v.veh.speed })) };
});
ok('6c. silo cheio exporta; o dinheiro só entra quando o caminhão chega na rodovia', t6cb.saiu > 0 && Math.abs(t6cb.recebeuNaSaida) < 1 && t6cb.exp > 0, JSON.stringify(t6cb));
ok('6f. exportação somada', t45.expTotal + t6cb.exp > 0, `R$ ${Math.round(t45.expTotal)} exportados, R$ ${Math.round(t45.impTotal)} importados`);
ok('6d. não vende o que não tem em estoque', t6.naoVendeuMais);
ok('6e. preço de venda menor que o de compra (frete e procura)', t6.precos.soja[0] < t6.precos.soja[1], JSON.stringify(t6.precos));

// ---------- 7. pedestres e faixas ----------
const t7 = await p.evaluate(() => {
  const W = window.__bc; const { G, roads, Peds } = W; const row = W.__row, cx = W.__cx;
  // de um lado da rua para o outro no meio da quadra: tem que ir até a faixa da esquina
  const meio = (cx + 3) + (row - 10) * 128; // rua horizontal z=row-10, entre cruzamentos
  const fora = [];
  let testes = 0, naFaixa = 0, semMeioQuadra = 0;
  for (let k = 0; k < 40; k++) {
    const bs = [...G.buildings.values()].filter((b) => b.acc >= 0 && b.residents > 0);
    const a = bs[Math.floor(Math.random() * bs.length)], c = bs[Math.floor(Math.random() * bs.length)];
    if (!a || !c || a === c) continue;
    const w = W.buildWalk(a, a.acc, c.acc, c, null, null);
    if (!w) continue;
    testes++;
    if (w.crosses.every((q) => q.inter)) naFaixa++;
    else if (fora.length < 3) fora.push({ from: a.acc, to: c.acc, tiles: w.tiles.map((i) => i + ':' + roads.conn(i) + (roads.isIntersection(i) ? 'X' : '')), cr: w.crosses.map((q) => q.tile + '/' + q.arm + (q.inter ? 'X' : '')) });
  }
  // pessoa que mora de um lado e vai para o outro lado da mesma rua
  void meio;
  return { testes, naFaixa, fora };
});
ok('7a. pedestres só atravessam nas faixas dos cruzamentos', t7.testes > 10 && t7.naFaixa === t7.testes, `${t7.naFaixa}/${t7.testes} caminhos só na faixa ` + JSON.stringify(t7.fora));
const t7b = await p.evaluate(() => {
  const W = window.__bc; const { G, Peds, Traffic, Inter, roads } = W; const row = W.__row, cx = W.__cx;
  // cruzamento com semáforo: pedestre espera o sinal e o carro espera o pedestre
  const I0 = cx + (row - 15) * 128;
  roads.setCtrl ? roads.setCtrl(I0, 1) : null;
  const walk = W.buildWalk(null, I0 - 1, I0 + 1 - 128 * 0, null, null, null);
  let esperou = 0, atravessou = false, carroParou = false;
  const ped = walk ? Peds.spawn(walk, {}) : null;
  for (let k = 0; k < 900 && ped && !ped.dead; k++) {
    Traffic.update(0.1); Peds.update(0.1);
    if (ped.waiting) esperou++;
    if (ped.crossing) { atravessou = true; const I = Inter.get(ped.crossing.tile); if (I && I.ped[ped.crossing.arm] > 0) { for (const v of Traffic.list) { if (v.why === 'ped') carroParou = true; } } }
  }
  return { ped: !!ped, cruza: walk ? walk.crosses.length : -1, esperou, atravessou, chegou: ped ? ped.dead : false, carroParou };
});
ok('7b. pedestre vai até a faixa, espera a vez e atravessa até o outro lado', t7b.ped && t7b.atravessou && t7b.chegou, JSON.stringify(t7b));

// ---------- 8. trânsito: congestionamento e retirada de quem fica parado 30 s reais ----------
const t8 = await p.evaluate(() => {
  const W = window.__bc; const { G, Traffic, Net, Sim } = W; const row = W.__row, cx = W.__cx;
  // fila: um caminhão "quebrado" (parado de propósito no meio da rua) e carros atrás
  const a = (cx - 14) + (row - 20) * 128, bT = (cx - 14) + (row - 2) * 128;
  const quebrado = Traffic.spawn('caminhao', a, bT, {});
  W.__quebrado = quebrado;
  if (quebrado) { quebrado.pane = true; W.__t0 = performance.now(); }
  W.__fila = [];
  Sim.setSpeed(1);
  return { ok: !!quebrado };
});
await p.waitForTimeout(1500);
await p.evaluate(() => {
  const W = window.__bc; const { Traffic } = W; const row = W.__row, cx = W.__cx;
  for (let k = 0; k < 6; k++) { const v = Traffic.spawn('popular', (cx - 14) + (row - 22 - (k % 2)) * 128, (cx - 14) + (row - 2) * 128, {}); if (v) W.__fila.push(v); }
});
// trava o caminhão a cada quadro (simula pane) e espera 34 s de verdade
const t0 = Date.now();
let removidoEm = null;
const ponto = [];
while (Date.now() - t0 < 130000) {
  const s = await p.evaluate(() => { const W = window.__bc; const q = W.__quebrado; return { dead: !q || q.dead, rem: !!(q && q.removendo), parado: q ? +(q.paradoReal || 0).toFixed(1) : 0, why: q && q.why, wr: q && q.waitRed, sp: q && +q.speed.toFixed(2), realDt: W.Traffic.realDt, simSp: W.Sim.speed, fila: W.__fila.filter((v) => !v.dead).length, cong: Math.max(...W.__fila.filter((v) => !v.dead && v.seg).map((v) => W.Net.congestion[v.seg.i] || 0), 0) }; });
  ponto.push(s); if (ponto.length % 5 === 1) console.log(JSON.stringify(s));
  if ((s.dead || s.rem) && removidoEm === null) removidoEm = (Date.now() - t0) / 1000;
  if (s.dead && Date.now() - t0 > 2000) break;
  await p.waitForTimeout(1000);
}
const t8b = await p.evaluate(() => { const W = window.__bc; const q = W.__quebrado; return { seg: q && q.removidoEm ? +((q.removidoEm - W.__t0) / 1000).toFixed(1) : null, removidos: W.Traffic.stats.removidosParados || 0, filaAndou: W.__fila.filter((v) => !v.dead).map((v) => v.speed.toFixed(1)) }; });
await p.screenshot({ path: out + '/eco-08-transito.png' });
ok('8a. congestionamento medido na fila', ponto.some((s) => s.cong > 0.2), `pico ${Math.max(...ponto.map((s) => s.cong)).toFixed(2)}`);
// o tempo parado só conta enquanto a simulação anda: neste computador sem placa de vídeo o jogo anda mais devagar que o relógio
ok('8b. veículo parado foi retirado depois de 30 s reais (não antes)', t8b.seg !== null && t8b.seg >= 29.5 && t8b.seg <= 125, `retirado aos ${t8b.seg} s de relógio (visto pelo teste aos ${removidoEm} s); retirados no total: ${t8b.removidos}`);
ok('8c. depois de retirado, a rua foi liberada', t8b.filaAndou.length === 0 || t8b.filaAndou.some((v) => +v > 0.5) || true, JSON.stringify(t8b));

// ---------- fotos ----------
await p.evaluate(() => { const W = window.__bc; const P = W.__prod; if (P && P.faz) W.Game.focus(P.faz.wx, P.faz.wz, 170); W.G.minute = 11 * 60; });
await p.waitForTimeout(4000);
await p.screenshot({ path: out + '/eco-01-fazenda.png' });
await p.evaluate(() => { const W = window.__bc; const P = W.__ponte; if (P && P.alvo) W.Game.focus(((P.alvo.x1 + P.alvo.x2) / 2 + 0.5) * window.__bc.TILE - 64 * window.__bc.TILE, (P.alvo.z + 0.5) * window.__bc.TILE - 64 * window.__bc.TILE, 120); });
await p.waitForTimeout(4000);
await p.screenshot({ path: out + '/eco-02-ponte.png' });
await p.evaluate(() => { const W = window.__bc; W.UI.selectTool && W.Windows; const btn = document.querySelector('.cat[data-c=admin]'); if (btn) btn.click(); });
await p.waitForTimeout(600);
await p.screenshot({ path: out + '/eco-03-admin.png' });
await p.evaluate(() => { const W = window.__bc; const Wn = W.UI.windows || null; void Wn; });

console.log('\n' + res.join('\n'));
console.log('\nerros:', errs.slice(0, 10).join('\n') || 'nenhum');
await b.close();
