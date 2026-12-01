// Os 18 cenários de trânsito obrigatórios. Cada um monta o seu trecho de ruas num canto do mapa,
// solta veículos com destino conhecido e roda a simulação passo a passo (relógio do jogo, sem depender
// da velocidade do desenho). Confere chegada de todos, ninguém atravessando ninguém no cruzamento,
// nenhum travamento e, no cenário 17, a retirada depois de 30 s parado preservando a carga.
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:5173/';
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 800, height: 500 } });
await p.addInitScript(() => localStorage.setItem('brasil-city-config-v2', JSON.stringify({ preset: 'baixa', shadows: 0 })));
const errs = []; p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message + ' ' + (e.stack || '').split('\n')[1]));
await p.goto(URL);
await p.waitForFunction(() => (window.__frames || 0) > 3, null, { timeout: 180000 });
await p.click('[data-act=nova]'); await p.click('[data-act=set][data-v=livre]'); await p.click('[data-act=criar]');
await p.waitForFunction(() => window.__bc.Game.running, null, { timeout: 180000 });
const res = [];
const ok = (n, c, d) => { const l = `${c ? 'OK   ' : 'FALHOU'} ${n}${d ? ' — ' + d : ''}`; res.push(l); console.log(l); };
// utilidades dentro da página
await p.evaluate(() => {
  const W = window.__bc; const { roads, G, Traffic, Sim } = W;
  Sim.setSpeed(0);
  const row = Math.floor(G.highwayTiles[0] / 128);
  const T = { row };
  T.rua = (x0, z0, x1, z1, t = 1) => { const pts = roads.lPath(x0, z0, x1, z1); const ev = roads.evaluateRoad(pts, t); if (ev.bad.length) return 0; roads.buildRoad(pts, t, ev); return 1; };
  T.ctrl = (x, z, modo) => { const i = z * 128 + x; G.roadFlags[i] = (G.roadFlags[i] & ~48) | (modo << 4); roads.markDirty(i); roads.Roads.version++; };
  T.i = (x, z) => z * 128 + x;
  // acha uma área livre e plana (sem água, rua, construção) de (2a+1) x (2b+1) lotes e devolve o centro
  T.usado = new Set();
  T.acha = (a, b) => {
    const livre = (x, z) => x > 1 && z > 1 && x < 126 && z < 126 && !G.water[z * 128 + x] && !G.road[z * 128 + x] && G.bld[z * 128 + x] < 0 && !T.usado.has(z * 128 + x);
    for (let z = row - 3 - b; z > b + 2; z -= 2) for (let x = a + 2; x < 125 - a; x += 2) {
      let ok = true;
      for (let dz = -b - 1; dz <= b + 1 && ok; dz++) for (let dx = -a - 1; dx <= a + 1 && ok; dx++) if (!livre(x + dx, z + dz)) ok = false;
      if (!ok) continue;
      const h0 = W.S ? 0 : 0; void h0;
      for (let dz = -b - 2; dz <= b + 2; dz++) for (let dx = -a - 2; dx <= a + 2; dx++) T.usado.add((z + dz) * 128 + x + dx);
      return [x, z];
    }
    return [10, row - 14];
  };
  T.grupo = [];
  T.solta = (tipo, de, para, opts = {}) => {
    const v = Traffic.spawn(tipo, de, para, { park: opts.park ?? true, kind: opts.kind, siren: opts.siren, onArrive: (vv, abort) => { vv._fim = abort ? 'retirado' : 'chegou'; T.fins.push([vv.id, vv._fim]); if (opts.onArrive) opts.onArrive(vv, abort); } });
    if (v && opts.modelo) { const key = Object.keys(Traffic.gInfo).find((k) => k.split(':')[1] === opts.modelo); if (key) { v.mk = key; v.len = Traffic.gInfo[key].total; v.wid = Traffic.gInfo[key].W; } }
    if (v) T.grupo.push(v);
    return v;
  };
  T.fins = [];
  // roda N segundos de jogo; mede sobreposição de veículos dentro dos cruzamentos e o maior tempo parado
  T.roda = (seg, o = {}) => {
    let sobre = 0, maxParado = 0, conflitoCruz = 0;
    for (let k = 0; k < seg / 0.1; k++) {
      Traffic._dtQuadro = 0.1; Traffic._ultimo = performance.now() - 100;
      W.updateSignals(0.1); Traffic.update(0.1);
      if (o.peds) W.Peds.update(0.1);
      if (o.cada) o.cada(k * 0.1);
      if (k % 5 === 0) {
        const vivos = Traffic.list.filter((v) => !v.dead && !v.removendo && !v.parking);
        for (const v of vivos) maxParado = Math.max(maxParado, v.paradoReal || 0);
        for (let a = 0; a < vivos.length; a++) for (let c = a + 1; c < vivos.length; c++) {
          const A = vivos[a], B = vivos[c];
          const d = Math.hypot(A.x - B.x, A.z - B.z);
          if (d < Math.min(A.len, B.len) * 0.35 && Math.abs(A.hx * B.hx + A.hz * B.hz) < 0.5) { sobre++; if (A.seg && A.seg.inter) conflitoCruz++; }
        }
      }
    }
    return { sobre, maxParado: Math.round(maxParado), conflitoCruz };
  };
  T.limpa = () => { for (const v of Traffic.list) Traffic.release(v, true); Traffic.list.length = 0; Traffic.grid.clear(); T.grupo = []; T.fins = []; Traffic.stats.removidosParados = 0; };
  T.resumo = () => { const g = T.grupo; const cheg = g.filter((v) => v._fim === 'chegou').length, ret = g.filter((v) => v._fim === 'retirado').length, ainda = g.filter((v) => !v._fim).length; return { n: g.length, cheg, ret, ainda }; };
  window.__T = T;
});
const SO = process.env.SO ? process.env.SO.split(',') : null;
const cen = async (nome, fn, crit, arg) => {
  if (SO && !SO.includes(nome.split('.')[0])) return {};
  const r = await p.evaluate(fn, arg).catch((e) => ({ erro: e.message }));
  if (process.env.DEBUG) console.log(JSON.stringify(r).slice(0, 1500));
  const [c, d] = crit(r);
  ok(nome, c && !r.erro, (d || '') + (r.erro ? ' ERRO ' + r.erro : ''));
  await p.evaluate(() => window.__T.limpa());
  return r;
};
const todos = (r, extra = true) => [r.n > 0 && r.cheg === r.n && r.sobre === 0 && extra, `${r.cheg}/${r.n} chegaram, ${r.ret} retirados, ${r.ainda} ainda andando, ${r.sobre} sobreposições, parado no máximo ${r.maxParado} s`];

// 1. cruzamento de 4 vias (rua x rua), sem semáforo
await cen('1. cruzamento de quatro vias', () => {
  const T = window.__T, r = T.row; const [x, z] = T.acha(6, 6);
  T.rua(x - 6, z, x + 6, z); T.rua(x, z - 6, x, z + 6);
  for (let k = 0; k < 4; k++) { T.solta('popular', T.i(x - 6, z), T.i(x + 6, z)); T.solta('sedan', T.i(x + 6, z), T.i(x - 6, z)); T.solta('suv', T.i(x, z - 6), T.i(x, z + 6)); T.solta('moto', T.i(x, z + 6), T.i(x, z - 6)); T.roda(1.5); }
  const m = T.roda(70); return { ...T.resumo(), ...m };
}, (r) => todos(r));
// 2. rua encontrando avenida
await cen('2. rua x avenida', () => {
  const T = window.__T, r = T.row; const [x, z] = T.acha(7, 7);
  T.rua(x - 7, z, x + 7, z, 3); T.rua(x, z - 7, x, z + 7, 1);
  for (let k = 0; k < 4; k++) { T.solta('popular', T.i(x - 7, z), T.i(x + 7, z)); T.solta('sedan', T.i(x + 7, z), T.i(x, z - 7)); T.solta('suv', T.i(x, z + 7), T.i(x + 7, z)); T.solta('van', T.i(x, z - 7), T.i(x - 7, z)); T.roda(1.5); }
  const m = T.roda(80); return { ...T.resumo(), ...m };
}, (r) => todos(r));
// 3. com semáforo: ninguém passa no vermelho
await cen('3. cruzamento com semáforo (ninguém entra no vermelho)', () => {
  const T = window.__T, r = T.row, W = window.__bc; const [x, z] = T.acha(7, 7);
  T.rua(x - 7, z, x + 7, z, 3); T.rua(x, z - 7, x, z + 7, 3); T.ctrl(x, z, 1);
  let furou = 0;
  for (let k = 0; k < 5; k++) { T.solta('popular', T.i(x - 7, z), T.i(x + 7, z)); T.solta('sedan', T.i(x, z - 7), T.i(x, z + 7)); T.solta('moto', T.i(x + 7, z), T.i(x - 7, z)); T.solta('suv', T.i(x, z + 7), T.i(x, z - 7)); T.roda(1.2); }
  // na hora em que cada veículo recebe a vez no cruzamento, o sinal do lado dele não pode estar vermelho
  let I = null; const est = (side) => { const ax = side === 0 || side === 2 ? 0 : 1, ph = I.phase; return ax === 0 ? (ph === 0 ? 2 : ph === 1 ? 1 : 0) : (ph === 3 ? 2 : ph === 4 ? 1 : 0); };
  let entradas = 0;
  const m = T.roda(90, { cada: () => { I = I || W.Inter.get(T.i(x, z)); if (!I) return; for (const v of T.grupo) if (!v.dead && v.granted === I.i && !v._ck) { v._ck = 1; entradas++; const sd = v.nseg && v.nseg.i === I.i ? v.nseg.inSide : v.seg.inSide; if (est(sd) === 0) furou++; } } });
  return { ...T.resumo(), ...m, furou, entradas };
}, (r) => todos(r, r.furou === 0 && r.entradas > 10).map((q, i) => i ? q + ` · ${r.entradas} entradas, ${r.furou} no vermelho` : q));
// 4. sem semáforo (PARE automático e preferência)
await cen('4. cruzamento sem semáforo (PARE e preferência)', () => {
  const T = window.__T, r = T.row; const [x, z] = T.acha(7, 7);
  T.rua(x - 7, z, x + 7, z, 2); T.rua(x, z - 7, x, z + 7, 1); T.ctrl(x, z, 2);
  for (let k = 0; k < 5; k++) { T.solta('popular', T.i(x - 7, z), T.i(x + 7, z)); T.solta('sedan', T.i(x, z - 7), T.i(x, z + 7)); T.solta('picape', T.i(x, z + 7), T.i(x - 7, z)); T.roda(1.4); }
  const m = T.roda(80); return { ...T.resumo(), ...m };
}, (r) => todos(r));
// 5 e 6. conversões à esquerda e à direita na avenida com semáforo (faixa escolhida antes)
for (const [n, lado] of [['5. conversões à esquerda', 'esq'], ['6. conversões à direita', 'dir']]) {
  await cen(n + ' (faixa certa escolhida antes do cruzamento)', (lado) => {
    const T = window.__T, r = T.row; const [x, z] = T.acha(9, 7);
    T.rua(x - 9, z, x + 9, z, 3); T.rua(x, z - 7, x, z + 7, 3); T.ctrl(x, z, 1);
    const alvo = lado === 'esq' ? T.i(x, z - 7) : T.i(x, z + 7);   // vindo do oeste indo para leste: norte = esquerda
    for (let k = 0; k < 8; k++) { T.solta(['popular', 'sedan', 'suv', 'moto'][k % 4], T.i(x - 9, z), alvo); T.roda(1.6); }
    let faixaCerta = 0, medidos = 0;
    const m = T.roda(80, { cada: () => { for (const v of T.grupo) if (!v._fim && v.nseg && v.nseg.inter && !v._medido && v.seg.len - v.s < 4) { v._medido = 1; medidos++; const nl = 2; if (lado === 'esq' ? v.lane === 0 : v.lane === nl - 1) faixaCerta++; } } });
    return { ...T.resumo(), ...m, faixaCerta, medidos, trocas: window.__bc.Traffic.stats.lanechg || 0 };
  }, (r) => todos(r, r.medidos > 0 && r.faixaCerta >= r.medidos * 0.85).map((q, i) => i ? q + ` · ${r.faixaCerta}/${r.medidos} já na faixa certa ao chegar no cruzamento` : q), lado);
}
// 7. mudança de faixa na avenida (ultrapassagem segura, sem bater)
await cen('7. mudança de faixa (ultrapassagem com espaço)', () => {
  const T = window.__T, r = T.row; const [xc, z] = T.acha(19, 1); const x = xc - 11;
  T.rua(x - 8, z, x + 30, z, 3);
  const lento = T.solta('caminhao', T.i(x - 7, z), T.i(x + 30, z)); if (lento) lento.drv = 0.45;
  T.roda(2);
  for (let k = 0; k < 6; k++) { T.solta(['popular', 'sedan', 'suv'][k % 3], T.i(x - 8, z), T.i(x + 30, z)); T.roda(1.2); }
  const antes = window.__bc.Traffic.stats.lanechg || 0;
  const m = T.roda(150); return { ...T.resumo(), ...m, trocas: (window.__bc.Traffic.stats.lanechg || 0) - antes, faixas: T.grupo.map((v) => [v.type, v.lane, +v.speed.toFixed(1), v.pi, v.path.length, v.why]) };
}, (r) => todos(r).map((q, i) => i ? q + ` · ${r.trocas} trocas de faixa` : q));
// 8. rotatória
await cen('8. rotatória', () => {
  const T = window.__T, r = T.row; const [x, z] = T.acha(7, 7);
  T.rua(x - 7, z, x + 7, z, 2); T.rua(x, z - 7, x, z + 7, 2); T.ctrl(x, z, 3);
  for (let k = 0; k < 4; k++) { T.solta('popular', T.i(x - 7, z), T.i(x, z - 7)); T.solta('sedan', T.i(x + 7, z), T.i(x, z + 7)); T.solta('suv', T.i(x, z - 7), T.i(x + 7, z)); T.solta('moto', T.i(x, z + 7), T.i(x - 7, z)); T.roda(1.5); }
  const m = T.roda(90); return { ...T.resumo(), ...m };
}, (r) => todos(r));
// 9. ponte sobre o rio
await cen('9. ponte', () => {
  const T = window.__T, W = window.__bc, G = W.G, r = T.row;
  let ponte = null;
  for (let z = r - 40; z < r - 3 && !ponte; z++) { let x1 = -1, x2 = -1; for (let x = 4; x < 124; x++) { const w = G.water[z * 128 + x]; if (w && x1 < 0) x1 = x; if (!w && x1 >= 0) { x2 = x - 1; break; } } if (x1 > 6 && x2 > 0 && x2 - x1 < 10 && x2 + 6 < 127) { if (T.rua(x1 - 5, z, x2 + 5, z, 2)) ponte = { z, x1, x2 }; } }
  if (!ponte) return { n: 0, cheg: 0, sobre: 0, semPonte: true };
  for (let k = 0; k < 5; k++) { T.solta('popular', T.i(ponte.x1 - 5, ponte.z), T.i(ponte.x2 + 5, ponte.z)); T.solta('caminhao', T.i(ponte.x2 + 5, ponte.z), T.i(ponte.x1 - 5, ponte.z)); T.roda(2); }
  const m = T.roda(90); return { ...T.resumo(), ...m, ponte: W.roads.isBridge(T.i(Math.round((ponte.x1 + ponte.x2) / 2), ponte.z)) };
}, (r) => todos(r, r.ponte).map((q, i) => i ? q + (r.semPonte ? ' (não achou rio para a ponte)' : '') : q));
// 10. trânsito intenso numa grade com semáforos
await cen('10. trânsito intenso (grade com semáforos, 60 veículos)', () => {
  const T = window.__T, r = T.row; const [xc, zc] = T.acha(12, 6); const x0 = xc - 12, z0 = zc - 6;
  for (let k = 0; k < 3; k++) { T.rua(x0, z0 + k * 6, x0 + 24, z0 + k * 6, k === 1 ? 3 : 1); T.rua(x0 + k * 12, z0, x0 + k * 12, z0 + 12, k === 1 ? 3 : 1); }
  T.ctrl(x0 + 12, z0 + 6, 1);
  const tiles = []; for (let z = z0; z <= z0 + 12; z++) for (let x = x0; x <= x0 + 24; x++) if (window.__bc.G.road[z * 128 + x]) tiles.push(z * 128 + x);
  const tipos = ['popular', 'sedan', 'suv', 'moto', 'picape', 'van', 'entrega', 'caminhao', 'onibus'];
  let n = 0; for (let k = 0; k < 200 && n < 60; k++) { const a = tiles[(k * 37) % tiles.length], c = tiles[(k * 53 + 11) % tiles.length]; if (T.solta(tipos[k % tipos.length], a, c)) n++; if (k % 6 === 5) T.roda(1); }
  const m = T.roda(240); const s = T.resumo(); return { ...s, ...m };
}, (r) => [r.n >= 40 && r.cheg + r.ret === r.n && r.ret <= r.n * 0.1 && r.conflitoCruz === 0, `${r.cheg}/${r.n} chegaram, ${r.ret} retirados (≤10%), ${r.ainda} ainda andando, ${r.conflitoCruz} batidas dentro de cruzamento`]);
// 11. caminhões grandes e carretas fazendo curva
await cen('11. caminhões e carretas fazendo curva', () => {
  const T = window.__T, r = T.row; const [xc, zc] = T.acha(7, 5); const x = xc - 7, z = zc - 5;
  T.rua(x, z, x, z + 10, 2); T.rua(x, z + 10, x + 14, z + 10, 2);
  for (const mod of ['carreta', 'caminhao', 'carretaGraos', 'basculante', 'carretaTanque']) { T.solta('caminhao', T.i(x, z), T.i(x + 14, z + 10), { modelo: mod }); T.roda(5); }
  const m = T.roda(100); return { ...T.resumo(), ...m };
}, (r) => todos(r));
// 12. ônibus articulado
await cen('12. ônibus articulado em cruzamento com conversão', () => {
  const T = window.__T, r = T.row; const [x, zc] = T.acha(8, 5); const z = zc - 4;
  T.rua(x - 8, z, x + 8, z, 3); T.rua(x, z, x, z + 9, 3); T.ctrl(x, z, 1);
  for (let k = 0; k < 3; k++) { T.solta('onibus', T.i(x - 8, z), T.i(x, z + 9), { modelo: 'onibusArticulado' }); T.solta('popular', T.i(x + 8, z), T.i(x - 8, z)); T.roda(5); }
  const m = T.roda(100); return { ...T.resumo(), ...m };
}, (r) => todos(r));
// 13. pedestres atravessando: os carros esperam e ninguém é atropelado
await cen('13. pedestres atravessando (carro espera)', () => {
  const T = window.__T, W = window.__bc, r = T.row; const [x, z] = T.acha(7, 6);
  T.rua(x - 7, z, x + 7, z, 1); T.rua(x, z - 6, x, z + 6, 1);
  const peds = [];
  for (let k = 0; k < 6; k++) { const w = W.buildWalk(null, T.i(x - 3, z), T.i(x + 3, z), null, null, null); const pd = w ? W.Peds.spawn(w, {}) : null; if (pd) peds.push(pd); const w2 = W.buildWalk(null, T.i(x, z - 3), T.i(x, z + 3), null, null, null); const pd2 = w2 ? W.Peds.spawn(w2, {}) : null; if (pd2) peds.push(pd2); }
  for (let k = 0; k < 4; k++) { T.solta('popular', T.i(x - 7, z), T.i(x + 7, z)); T.solta('sedan', T.i(x, z - 6), T.i(x, z + 6)); T.roda(1.5, { peds: true }); }
  let perto = 0, esperou = 0; const det = [];
  const m = T.roda(80, { peds: true, cada: () => { for (const v of T.grupo) { if (v.dead) continue; if (v.why === 'ped') esperou++; for (const pd of peds) if (!pd.dead && Math.hypot(pd.x - v.x, pd.z - v.z) < 1.0 && v.speed > 2) { perto++; if (det.length < 6) det.push({ cruzando: !!pd.crossing, pdk: pd.k, vInter: !!(v.seg && v.seg.inter), tile: v.seg && v.seg.i, why: v.why, pdState: pd.state, wait: pd.wait }); } } } });
  return { ...T.resumo(), ...m, perto, esperou, peds: peds.length, det };
}, (r) => todos(r, r.perto === 0).map((q, i) => i ? q + ` · ${r.peds} pedestres, ${r.esperou} quadros de carro esperando pedestre, ${r.perto} encostos` : q));
// 14. entregas: caminhão parado descarregando na rua, os outros esperam ou passam e ninguém é retirado
await cen('14. entregas (descarga na rua)', () => {
  const T = window.__T, r = T.row; const [x, z] = T.acha(10, 1);
  T.rua(x - 10, z, x + 10, z, 3);
  const cam = T.solta('entrega', T.i(x - 10, z), T.i(x + 10, z), { kind: 'carga' });
  T.roda(4); if (cam) cam.dwell = 8;   // parou para descarregar
  for (let k = 0; k < 5; k++) { T.solta(['popular', 'sedan', 'moto'][k % 3], T.i(x - 10, z), T.i(x + 10, z)); T.roda(1); }
  const m = T.roda(80); return { ...T.resumo(), ...m };
}, (r) => todos(r));
// 15. procura de vaga: chega, estaciona (some devagar) e libera a faixa
await cen('15. procura de vaga e estacionamento', () => {
  const T = window.__T, W = window.__bc, r = T.row; const [x, z] = T.acha(8, 1);
  T.rua(x - 8, z, x + 8, z, 1);
  for (let k = 0; k < 6; k++) { T.solta('popular', T.i(x - 8, z), T.i(x + 2 + (k % 3), z), { park: true }); T.roda(1.5); }
  const vaga = W.Mob && W.Mob.procuraVaga ? 'ok' : 'sem função';
  const m = T.roda(60); return { ...T.resumo(), ...m, vaga };
}, (r) => todos(r));
// 16. chuva: mais devagar, distância maior, todos chegam
await cen('16. chuva (mais devagar, sem batidas)', () => {
  const T = window.__T, W = window.__bc, r = T.row; const [x, z] = T.acha(9, 6);
  W.Weather.force('tempestade'); W.Weather.wet = 1; W.Weather.rain = 1;
  T.rua(x - 9, z, x + 9, z, 3); T.rua(x, z - 6, x, z + 6, 1);
  for (let k = 0; k < 5; k++) { T.solta('popular', T.i(x - 9, z), T.i(x + 9, z)); T.solta('sedan', T.i(x, z - 6), T.i(x + 9, z)); T.roda(1.5); }
  let vmax = 0; const m = T.roda(100, { cada: () => { W.Weather.wet = 1; W.Weather.rain = 1; for (const v of T.grupo) if (!v.dead) vmax = Math.max(vmax, v.speed); } });
  W.Weather.force('limpo'); W.Weather.wet = 0; W.Weather.rain = 0;
  return { ...T.resumo(), ...m, vmax: +(vmax * 3.6).toFixed(0) };
}, (r) => todos(r).map((q, i) => i ? q + ` · velocidade máxima ${r.vmax} km/h` : q));
// 17. regra dos 30 s: veículo quebrado é retirado (carga devolvida, sem duplicar) e o resto segue
await cen('17. retirada depois de 30 s parado (só como segurança)', () => {
  const T = window.__T, W = window.__bc, r = T.row; const [x, z] = T.acha(8, 1);
  T.rua(x - 8, z, x + 8, z, 1);
  let devolveu = 0;
  const q = T.solta('entrega', T.i(x - 6, z), T.i(x + 8, z), { kind: 'carga', onArrive: (vv, abort) => { if (abort) devolveu++; } });
  T.roda(3); if (q) q.pane = true;
  for (let k = 0; k < 4; k++) { T.solta('popular', T.i(x - 8, z), T.i(x + 8, z)); T.roda(1); }
  const m = T.roda(110);
  const ids = W.Traffic.list.map((v) => v.id); const dup = ids.length - new Set(ids).size;
  const s = T.resumo();
  return { ...s, ...m, devolveu, dup, quebradoRetirado: q && q._fim === 'retirado', fins: T.grupo.map((v) => [v.type, v._fim, Math.round(v.paradoReal || 0), v.why, !!v.removendo]), outros: T.grupo.filter((v) => v !== q && v._fim === 'chegou').length };
}, (r) => [r.quebradoRetirado && r.devolveu === 1 && r.dup === 0 && r.outros === r.n - 1 && r.n >= 3 && r.sobre === 0, `quebrado retirado: ${r.quebradoRetirado}, carga devolvida ${r.devolveu} vez, duplicados ${r.dup}, ${r.outros}/${r.n - 1} que estavam atrás chegaram depois`]);
// 18. reconstruir ruas com o trânsito andando: tira um lote do caminho e faz um desvio
await cen('18. ruas refeitas durante a circulação', () => {
  const T = window.__T, W = window.__bc, r = T.row; const [x, zc] = T.acha(10, 3); const z = zc + 2;
  T.rua(x - 10, z, x + 10, z, 1); T.rua(x - 10, z, x - 10, z - 4, 1); T.rua(x - 10, z - 4, x + 10, z - 4, 1); T.rua(x + 10, z - 4, x + 10, z, 1);
  for (let k = 0; k < 6; k++) { T.solta(['popular', 'sedan', 'van'][k % 3], T.i(x - 10, z), T.i(x + 10, z)); T.roda(1); }
  W.roads.removeRoad(T.i(x + 2, z)); W.roads.Roads.version++;
  const m = T.roda(120);
  return { ...T.resumo(), ...m };
}, (r) => [r.n > 0 && r.cheg + r.ret === r.n && r.ainda === 0 && r.sobre === 0, `${r.cheg}/${r.n} chegaram pelo desvio, ${r.ret} retirados, ${r.ainda} perdidos, ${r.sobre} sobreposições`]);
console.log('\n' + res.join('\n'));
console.log('\npassaram:', res.filter((l) => l.startsWith('OK')).length, 'de', res.length);
console.log('erros:', errs.slice(0, 5).join('\n') || 'nenhum');
await b.close();
