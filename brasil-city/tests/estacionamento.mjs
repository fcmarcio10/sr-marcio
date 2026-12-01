// Estacionamento e carros que não somem: monta um bairro com ruas com vagas, casas, comércio, mercado e
// estacionamento público, deixa a cidade viver algumas horas de jogo e confere os testes obrigatórios.
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:5173/';
const out = process.argv[2] || 'tests/out/estacionamento';
require('fs').mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1000, height: 640 } });
await p.addInitScript(() => localStorage.setItem('brasil-city-config-v2', JSON.stringify({ preset: 'baixa', shadows: 0 })));
const errs = []; p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('console', (m) => { if (m.type() === 'error') errs.push('console ' + m.text().slice(0, 200)); });
await p.goto(URL);
await p.waitForFunction(() => (window.__frames || 0) > 3, null, { timeout: 180000 });
await p.click('[data-act=nova]'); await p.click('[data-act=set][data-v=livre]'); await p.click('[data-act=criar]');
await p.waitForFunction(() => window.__bc.Game.running, null, { timeout: 180000 });
const res = [];
const ok = (n, c, d) => { const l = `${c ? 'OK   ' : 'FALHOU'} ${n}${d ? ' — ' + d : ''}`; res.push(l); console.log(l); };
const montagem = await p.evaluate(() => {
  const W = window.__bc; const { roads, bld, cat, growth, G, Game } = W;
  const row = Math.floor(G.highwayTiles[0] / 128), cx = 40;
  const road = (x0, z0, x1, z1, t) => { const pts = roads.lPath(x0, z0, x1, z1); const ev = roads.evaluateRoad(pts, t); if (ev.bad.length) return 0; roads.buildRoad(pts, t, ev); return 1; };
  let n = 0;
  n += road(cx, row - 1, cx, row - 26, 11);                       // avenida com estacionamento
  for (let k = 1; k <= 4; k++) n += road(cx - 14, row - k * 6, cx + 14, row - k * 6, k === 2 ? 9 : k === 4 ? 8 : 1);
  for (const x of [cx - 14, cx - 7, cx + 7, cx + 14]) n += road(x, row - 1, x, row - 24, x === cx + 7 ? 10 : 1);
  const zone = (x0, z0, x1, z1, z) => { for (let zz = z0; zz <= z1; zz++) for (let x = x0; x <= x1; x++) growth.setZone(x, zz, z); };
  zone(cx - 13, row - 23, cx - 1, row - 13, 1); zone(cx + 1, row - 23, cx + 13, row - 13, 1); zone(cx - 13, row - 11, cx - 1, row - 2, 4); zone(cx + 1, row - 11, cx + 13, row - 2, 5);
  Game.zoneDirty = true;
  const coloca = (key) => { const m = cat.MODEL(key); for (let z = row - 12; z < row; z++) for (let x = cx - 13; x < cx + 13; x++) { const r = bld.canPlace(m, x, z); if (r.ok) { const b2 = bld.placeBuilding(m, x, z, r.face, { pronto: true }); return b2.id; } } return null; };
  const mercado = coloca('supermercado'); const estac = coloca('estacionamento');
  // energia e água para crescer
  for (const k of ['termeletrica', 'captacao', 'eta']) { const m = cat.MODEL(k); let feito = false; for (let z = row - 40; z < row + 6 && !feito; z++) for (let x = 2; x < 126 && !feito; x++) { const r = bld.canPlace(m, x, z); if (r.ok) { bld.placeBuilding(m, x, z, r.face, { pronto: true }); feito = true; } } }
  W.Game.focus((cx + 0.5) * W.TILE - 64 * W.TILE, (row - 12) * W.TILE - 64 * W.TILE, 260);
  window.__est = { row, cx, mercado, estac };
  return { vias: n, mercado, estac };
});
console.log('montagem', JSON.stringify(montagem));
// vagas nas ruas
const vg = await p.evaluate(() => {
  const W = window.__bc; const { G } = W; const { row, cx } = window.__est;
  let ruas = 0, vagas = 0, perto = 0, dentroPista = 0;
  const VA = W.vagasMod;
  for (let z = row - 26; z < row; z++) for (let x = cx - 15; x <= cx + 15; x++) {
    const i = z * 128 + x; if (!G.road[i]) continue; const l = VA.vagasDoLote(i, W.roads.Roads.version); if (l.length) ruas++; vagas += l.length;
    for (const q of l) { const T = W.ROAD_TYPES[G.road[i]]; const lat = q.ns ? Math.abs(q.x - (x + 0.5) * W.TILE + 64 * W.TILE) : Math.abs(q.z - (z + 0.5) * W.TILE + 64 * W.TILE); if (lat < T.vagas.d0 - 0.05) dentroPista++; if (W.roads.isIntersection(i + 1) || W.roads.isIntersection(i - 1) || W.roads.isIntersection(i + 128) || W.roads.isIntersection(i - 128)) perto++; }
  }
  return { ruas, vagas, dentroPista };
});
console.log(JSON.stringify(vg));
ok('ruas com estacionamento têm vagas de verdade, fora das faixas de circulação', vg.vagas > 40 && vg.dentroPista === 0, `${vg.vagas} vagas em ${vg.ruas} lotes de rua`);
// a cidade vive algumas horas
const vida = await p.evaluate(async () => {
  const W = window.__bc; const { G, Sim } = W;
  Sim.setSpeed(3);
  const t0 = G.day * 1440 + G.minute;
  const seg = []; // amostras
  for (let k = 0; k < 36; k++) { await new Promise((r) => setTimeout(r, 5000)); seg.push({ min: G.day * 1440 + G.minute - t0, ...W.Frota.resumo(), circ: W.Traffic.list.filter((v) => v.carro).length, manobras: W.Traffic.stats.manobras || 0 }); }
  Sim.setSpeed(0);
  return seg;
});
console.log(vida.map((q) => `${q.min}min carros ${q.carros} est ${q.estacionados} gar ${q.garagem} circ ${q.circulando} sem ${q.semVaga} na tela ${q.circ} manobras ${q.manobras}`).join('\n'));
const fim = vida[vida.length - 1];
ok('famílias com carro têm um carro de verdade no mapa', fim.carros > 10, `${fim.carros} carros`);
ok('carros estacionados à noite/dia ficam no mapa (estacionados ou na garagem)', fim.estacionados + fim.garagem > fim.carros * 0.5, JSON.stringify(fim));
ok('manobras de estacionamento acontecem na tela', fim.manobras > 0, `${fim.manobras} manobras`);
const det = await p.evaluate(() => {
  const W = window.__bc; const { G, Frota } = W; const { mercado, estac } = window.__est;
  const carros = Object.values(G.frota.carros);
  const ocup = Object.entries(G.vagaOcup); const dup = ocup.length - new Set(ocup.map(([, c]) => c)).size;
  // um mesmo carro não pode estar em duas vagas; uma vaga, um carro
  const umaVagaPorCarro = carros.filter((c) => c.vaga !== null && c.vaga !== undefined && G.vagaOcup[c.vaga] !== c.id).length;
  // quem foi ao trabalho e voltou com o mesmo carro
  let trabalho = 0, voltou = 0, mercadoUsou = 0;
  for (const c of carros) {
    const h = c.hist || [];
    for (let k = 0; k < h.length; k++) { const b2 = G.buildings.get(h[k][2]); if (b2 && b2.id !== c.home && W.cat.MODEL_BY_ID(b2.m).jobs) trabalho++; if (h[k][2] === c.home && k > 0) voltou++; if (h[k][2] === mercado) mercadoUsou++; }
  }
  const mercadoVagas = Frota.ocupacao(mercado), estacVagas = Frota.ocupacao(estac);
  // estacionado há várias horas na mesma vaga
  const agora = G.day * 1440 + G.minute;
  const horas = carros.filter((c) => c.estado === 'estacionado' && agora - (c.desde || agora) >= 120).length;
  return { dup, umaVagaPorCarro, trabalho, voltou, mercadoUsou, mercadoVagas, estacVagas, horas, usos: Frota.hoje };
});
console.log(JSON.stringify(det));
ok('cada vaga com um carro só e cada carro numa vaga só', det.dup === 0 && det.umaVagaPorCarro === 0);
ok('trabalhador sai de casa e estaciona perto do trabalho', det.trabalho > 0, `${det.trabalho} chegadas ao trabalho registradas`);
ok('o dono volta para casa com o mesmo carro', det.voltou > 0, `${det.voltou} voltas para casa`);
ok('veículo fica estacionado várias horas de jogo', det.horas > 0, `${det.horas} carros parados há 2 h ou mais`);
ok('morador vai ao supermercado e estaciona lá (ou na rua perto)', det.mercadoUsou > 0 || det.usos.usouPredio > 0, `${det.mercadoUsou} idas ao mercado; vagas do mercado ${JSON.stringify(det.mercadoVagas)}`);
// dois carros na mesma vaga, estacionamento lotado e rua lotada
const lot = await p.evaluate(() => {
  const W = window.__bc; const { G, Frota } = W; const { estac } = window.__est;
  const b2 = G.buildings.get(estac);
  const fake = (k) => ({ id: 900000 + k, tipo: 'popular', len: 4.1, home: -1 });
  // 1) dois carros procuram ao mesmo tempo: nunca a mesma vaga
  const a = Frota.procura(b2, fake(1)), c = Frota.procura(b2, fake(2));
  const diferentes = a && c && a.id !== c.id;
  Frota.cancela(fake(1)); delete G.vagaRes[a.id]; delete G.vagaRes[c.id];
  // 2) lota o estacionamento: o próximo vai para a rua
  const lst = Frota.porPredio.get(estac) || [];
  const guard = []; for (const q of lst) if (!G.vagaOcup[q.id]) { G.vagaOcup[q.id] = 'x'; guard.push(q.id); }
  const d = Frota.procura(b2, fake(3));
  const foiRua = d && d.tipo === 'rua'; if (d) delete G.vagaRes[d.id];
  // 3) lota todas as vagas de rua até 7 lotes: não acha nada (vai reavaliar a viagem)
  const ruas = []; Frota.ruaPerto(b2.acc, 7, (q) => { if (!G.vagaOcup[q.id] && !G.vagaRes[q.id]) { G.vagaOcup[q.id] = 'x'; ruas.push(q.id); } });
  const e = Frota.procura(b2, fake(4));
  for (const id of guard.concat(ruas)) delete G.vagaOcup[id];
  return { diferentes, lotadoVaiRua: foiRua, ruaLotadaNada: e === null, capac: lst.length };
});
ok('dois carros procurando vaga ao mesmo tempo nunca pegam a mesma (reserva)', lot.diferentes);
ok('estacionamento lotado: o próximo carro procura vaga na rua', lot.lotadoVaiRua, `${lot.capac} vagas no estacionamento`);
ok('todas as vagas ocupadas: não acha vaga e a viagem é reavaliada (não fica rodando)', lot.ruaLotadaNada);
// manobra sem teletransporte e veículo travado 30 s (não some)
const man = await p.evaluate(() => {
  const W = window.__bc; const { G, Frota, Traffic } = W;
  const carros = Object.values(G.frota.carros).filter((c) => c.estado === 'estacionado' && c.vaga !== null && c.vaga < 1e7);
  const car = carros[0]; if (!car) return { semCarro: true };
  const q0 = Frota.vaga(car.vaga);
  const casa = G.buildings.get(car.home), dest = [...G.buildings.values()].find((b2) => b2.id !== car.home && b2.acc >= 0 && Math.abs(b2.x - casa.x) + Math.abs(b2.z - casa.z) > 6);
  const q1 = Frota.procura(dest, car);
  Frota.sai(car, dest);
  let parou = false;
  const v = Traffic.spawn(car.tipo, q0.i, q1.i, { carro: car.id, mk: car.mk, vagaSaida: q0, vagaDestino: q1.oculta ? null : q1, onArrive: (vv, abort) => { Frota.estaciona(car, q1, dest.id); parou = !abort; } });
  if (!v) return { semSpawn: true };
  let maxSalto = 0, px = v.px, pz = v.pz, re = 0, passos = 0;
  for (let k = 0; k < 3000 && !v.dead; k++) {
    Traffic._dtQuadro = 0.05; Traffic._ultimo = performance.now() - 50; W.updateSignals(0.05); Traffic.update(0.05);
    if (v.dead) break;
    const fase = v.manobra ? v.manobra.fase : '-'; const sl = Math.hypot(v.px - px, v.pz - pz); if (sl > maxSalto) { maxSalto = sl; window.__salto = { k, fase, faseAnt: window.__faseAnt, pi: v.pi, s: +v.s.toFixed(1), n: v.path.length, sp: +v.speed.toFixed(1) }; } window.__faseAnt = fase; px = v.px; pz = v.pz; if (v.re) re++; passos++;
  }
  const final = Math.hypot(car.x - q1.x, car.z - q1.z);
  // travado: um carro da frota quebra no caminho; depois de 30 s parado é recolocado na vaga dele (não some)
  const car2 = carros[1];
  let recuperado = null;
  if (car2) {
    const qa = Frota.vaga(car2.vaga), qb = Frota.procura(casa, car2);
    Frota.sai(car2, casa);
    const v2 = Traffic.spawn(car2.tipo, qa.i, qb.i, { carro: car2.id, vagaSaida: qa, vagaDestino: qb, onArrive: (vv, abort) => { Frota.estaciona(car2, qb, casa.id); recuperado = abort; } });
    if (v2) { for (let k = 0; k < 200; k++) { Traffic._dtQuadro = 0.05; Traffic._ultimo = performance.now() - 50; Traffic.update(0.05); } v2.pane = true; v2.manobra = null; for (let k = 0; k < 1400 && !v2.dead; k++) { Traffic._dtQuadro = 0.05; Traffic._ultimo = performance.now() - 50; Traffic.update(0.05); } }
  }
  return { salto: window.__salto, parou, maxSalto: +maxSalto.toFixed(2), final: +final.toFixed(2), re, passos, recuperado, car2: car2 ? { existe: !!G.frota.carros[car2.id], estado: car2.estado } : null, tipoVaga0: q0.tipo, tipoVaga1: q1.tipo };
});
console.log(JSON.stringify(man));
ok('carro sai da vaga e estaciona em outra com manobra contínua (sem teletransporte)', man.parou && man.maxSalto < 1.2 && man.final < 0.5, `maior passo ${man.maxSalto} m por 0,05 s, ${man.final} m da vaga no fim`);
ok('veículo travado mais de 30 s: é recolocado na vaga reservada e continua existindo', man.recuperado === true && man.car2 && man.car2.existe && man.car2.estado !== 'circulando', JSON.stringify(man.car2));
// salva e carrega: os carros continuam nos mesmos lugares
const sl = await p.evaluate(async () => {
  const W = window.__bc; const { G, Storage } = W;
  const antes = Object.values(G.frota.carros).filter((c) => c.estado === 'estacionado').map((c) => [c.id, Math.round(c.x), Math.round(c.z), c.vaga]);
  await Storage.save();
  const id = G.id;
  await W.Menu.load(id);
  W.Sim.setSpeed(0);
  const depois = new Map(Object.values(G.frota.carros).map((c) => [c.id, [Math.round(c.x), Math.round(c.z), c.vaga]]));
  let iguais = 0; for (const [i, x, z, vq] of antes) { const d = depois.get(i); if (d && d[0] === x && d[1] === z && d[2] === vq) iguais++; }
  return { antes: antes.length, iguais, ocup: Object.keys(G.vagaOcup).length };
});
ok('salvar e carregar: carros estacionados continuam nos mesmos lugares e vagas', sl.antes > 0 && sl.iguais === sl.antes, `${sl.iguais}/${sl.antes}`);
await p.evaluate(() => { const W = window.__bc; const { row, cx } = window.__est; W.G.minute = 21 * 60; W.Game.focus((cx + 0.5) * W.TILE - 64 * W.TILE, (row - 6) * W.TILE - 64 * W.TILE, 90); });
await p.waitForTimeout(4000); await p.screenshot({ path: out + '/noite-rua.png' });
await p.evaluate(() => { window.__bc.G.minute = 11 * 60; });
await p.waitForTimeout(4000); await p.screenshot({ path: out + '/dia-rua.png' });
console.log('\n' + res.join('\n'));
console.log('erros:', errs.slice(0, 8).join('\n') || 'nenhum');
await b.close();
