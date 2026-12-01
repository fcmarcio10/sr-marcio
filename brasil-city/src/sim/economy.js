// Economia e qualidade de vida: impostos, despesas, demanda, valor do terreno, poluição,
// criminalidade, ruído, satisfação, mudanças para dentro e para fora da cidade.
import { Rec } from './recursos.js';
import { GRID, ZONES, ROAD_TYPES, BRIDGE_COST_MULT } from '../core/config.js';
import { G, idx, inb } from '../core/state.js';
import { MODEL_BY_ID } from '../buildings/catalog.js';
import { ST_OK, ST_ABAND, ST_OBRA } from '../buildings/buildings.js';
import { S, covOf, svcOf, budgetK } from './services.js';
import { Pop } from './population.js';
import { Net, connectedToOutside } from '../roads/pathfinding.js';
import { isBridge } from '../roads/roads.js';
import { clamp, Bus, mulberry32 } from '../core/util.js';

export const Econ = {
  demand: { res: 0.6, com: 0.1, ind: 0.5, off: 0 },
  hourly: { inc: 0, exp: 0 },
  goods: { prod: 0, need: 0, export: 0, import: 0 },
  avgHap: 0.6, congestion: 0, commute: 0, rng: mulberry32(3),
  jobs: { total: 0, filled: 0, byType: { com: 0, off: 0, ind: 0, pub: 0 }, freeByType: { com: 0, off: 0, ind: 0, pub: 0 } },
  transit: { riders: 0 }, tripsToday: { car: 0, bus: 0, walk: 0, fail: 0 }
};

const BASE_HH = [0, 95, 230, 560];        // renda tributável por família por dia (R$)
const BASE_JOB = { com: 85, off: 150, ind: 115, pub: 0 };

export function addMoney(v, cat, label) {
  if (G.unlimited && v < 0) return;
  G.money += v;
  const t = G.finance.today;
  if (v >= 0) t.inc[cat] = (t.inc[cat] || 0) + v; else t.exp[cat] = (t.exp[cat] || 0) - v;
  void label;
}
export function canAfford(v) { return G.unlimited || G.money >= v; }

// ---------- demanda ----------
export function computeDemand() {
  const st = Pop.stats;
  const J = Econ.jobs;
  const pop = Pop.count;
  J.total = 0; J.filled = 0;
  for (const k of Object.keys(J.byType)) { J.byType[k] = 0; J.freeByType[k] = 0; }
  let comCap = 0, resCap = 0, resUsed = 0;
  for (const b of G.buildings.values()) {
    const m = MODEL_BY_ID(b.m);
    if (b.st === ST_ABAND) continue;
    const built = b.st === ST_OK;
    if (m.jobs) {
      const t = m.jobType;
      J.byType[t] += m.jobs; J.total += m.jobs; J.filled += b.workers || 0;
      if (built) J.freeByType[t] += Math.max(0, m.jobs - (b.workers || 0));
      if (t === 'com') comCap += m.jobs;
    }
    if (m.households) { resCap += m.households; resUsed += built ? (b.residentsHH || 0) : m.households; }
  }
  const freeJobs = J.freeByType.com + J.freeByType.off + J.freeByType.ind + J.freeByType.pub;
  const unemp = st.unemployed;
  const tax = G.taxes;
  const hap = Econ.avgHap;
  const outside = G.highwayTiles ? connectedToOutside(G.highwayTiles[0]) : true;
  // residencial: vagas de emprego, satisfação, impostos e moradia sobrando
  const vacantHomes = Math.max(0, resCap - resUsed);
  // atração de moradores (quem vem morar na cidade) e demanda por novas moradias
  let attract = (freeJobs * 1.0 - unemp * 0.9 + 40 + (hap - 0.55) * 120) / (40 + pop * 0.035);
  attract -= (tax.res - 9) * 0.07;
  if (Econ.congestion > 0.5) attract -= (Econ.congestion - 0.5) * 0.6;
  let res = attract - (vacantHomes / (resCap + 20)) * 2.2;
  // comercial: consumo dos moradores vs. capacidade das lojas
  const spend = pop * 0.085 * (1 + (st.byWealth ? (st.byWealth[2] * 0.4 + st.byWealth[3] * 1.2) / Math.max(1, pop) : 0)) + (G.stats.visitors || 0) * 0.02;
  let com = (spend - comCap * 0.95 + 6) / (12 + comCap * 0.25);
  com -= (tax.com - 10) * 0.07;
  if (!pop) com = -0.2;
  // industrial: mão de obra com pouco estudo, mercadorias para o comércio e exportação
  const lowEdu = (st.byEdu ? st.byEdu[0] + st.byEdu[1] : 0) * 0.55;
  const goodsNeed = J.byType.com * 0.7;
  let ind = (lowEdu - J.byType.ind * 0.85 + goodsNeed * 0.5 - J.byType.ind * 0.5 + (outside ? 55 : 0) - J.freeByType.ind * 1.2) / (40 + J.byType.ind * 0.2);
  ind -= (tax.ind - 11) * 0.07;
  // escritórios: gente com ensino superior/médio
  const hiEdu = st.byEdu ? st.byEdu[3] * 0.85 + st.byEdu[2] * 0.25 : 0;
  let off = (hiEdu - J.byType.off * 0.9 - J.freeByType.off * 1.5 + (pop > 1500 ? 10 : -20)) / (20 + J.byType.off * 0.2);
  off -= (tax.off - 10) * 0.07;
  if (!outside) { res = Math.min(res, -0.2); ind = Math.min(ind, -0.2); attract = Math.min(attract, -0.2); }
  Econ.attract = clamp(attract, -1, 1);
  Econ.demand = { res: clamp(res, -1, 1), com: clamp(com, -1, 1), ind: clamp(ind, -1, 1), off: clamp(off, -1, 1) };
  Econ.goods.need = goodsNeed;
  return Econ.demand;
}

// ---------- mapas: valor do terreno, poluição, crime, ruído ----------
function splat(arr, x, z, R, v, fall = 1) {
  for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) {
    const xx = x + a, zz = z + b;
    if (!inb(xx, zz)) continue;
    const d = Math.sqrt(a * a + b * b);
    if (d > R) continue;
    arr[zz * GRID + xx] += v * (1 - (d / R) * fall);
  }
}
export function updateMaps() {
  const N = GRID * GRID;
  const pol = new Float32Array(N), cri = new Float32Array(N), noi = new Float32Array(N), lv = new Float32Array(N);
  for (const b of G.buildings.values()) {
    const m = MODEL_BY_ID(b.m);
    const cx0 = b.x + (b.w >> 1), cz0 = b.z + (b.d >> 1);
    if (b.st === ST_OBRA) { splat(noi, cx0, cz0, 3, 0.15); continue; }
    const s = m.svc;
    const polv = (s && s.poluicao) || m.poluicao || (m.cat === 'ind' ? 1.5 : 0);
    if (polv) splat(pol, cx0, cz0, 6 + polv * 1.5, 0.12 * polv * (b.workers ? 0.4 + 0.6 * (b.workers / Math.max(1, m.jobs)) : 0.5));
    if (m.cat === 'ind' || m.cat === 'prod') splat(noi, cx0, cz0, 5, 0.25);
    if (m.cat === 'com' && m.w * m.d >= 4) splat(noi, cx0, cz0, 4, 0.12);
    // lazer e serviços valorizam
    if (s && (s.tipo === 'parque' || s.tipo === 'lazer')) splat(lv, cx0, cz0, s.raio ? Math.min(14, s.raio * 0.6) : 8, (s.lazer || 0.2) * 0.55);
    if (s && s.tipo === 'admin') splat(lv, cx0, cz0, 14, 0.12);
    if (s && (s.tipo === 'saude' || s.tipo === 'educacao' || s.tipo === 'policia')) splat(lv, cx0, cz0, 12, 0.06);
    if (m.cat === 'com') splat(lv, cx0, cz0, 7, 0.035);
    if (m.cat === 'corp') splat(lv, cx0, cz0, 9, 0.05);
    if (m.cat === 'ind' || (m.cat === 'prod' && m.g.t !== 'fazenda')) splat(lv, cx0, cz0, 7, -0.09);
    if (s && (s.tipo === 'aterro' || s.tipo === 'incinerador' || s.tipo === 'ete')) splat(lv, cx0, cz0, 10, -0.18);
    // crime: desemprego, pobreza, abandono, satisfação baixa
    if (m.households && b.residents) {
      const c = covOf(b);
      const unemp = b._res ? b._res.filter((q) => (Pop.age[q] === 3) && Pop.work[q] < 0).length / Math.max(1, b._res.length) : 0;
      let cr = 0.15 + unemp * 0.9 + (1 - b.hap) * 0.4 + (m.wealth === 1 ? 0.12 : 0) - c.policia * 0.55 * budgetK('policia');
      if (b.st === ST_ABAND) cr += 0.5;
      b.crimeLvl = clamp(cr, 0, 1);
      splat(cri, cx0, cz0, 3, b.crimeLvl * 0.09);
    }
    if (b.st === ST_ABAND) splat(cri, cx0, cz0, 4, 0.12);
  }
  // tráfego: ruído e poluição nas vias movimentadas
  for (let i = 0; i < N; i++) {
    if (!G.road[i]) continue;
    const f = Net.flow[i], cong = Net.congestion[i];
    const T = ROAD_TYPES[G.road[i]];
    const traf = Math.min(1, f / 900) * 0.6 + cong * 0.4 + (T.cls >= 4 ? 0.15 : 0);
    if (traf > 0.05) { const x = i % GRID, z = (i / GRID) | 0; splat(noi, x, z, 2, traf * 0.25); splat(pol, x, z, 2, traf * 0.05); }
  }
  // esgoto sem tratamento polui rios
  const untreated = 1 - S.water.sewageTreated;
  // água por perto valoriza; altura (vista) também
  const W = GRID + 1;
  for (let i = 0; i < N; i++) {
    const x = i % GRID, z = (i / GRID) | 0;
    let v = 0.34 + lv[i];
    if (G.water[i]) { v = 0; }
    else {
      let near = 0;
      for (let a = -3; a <= 3 && !near; a++) for (let b = -3; b <= 3; b++) { const xx = x + a, zz = z + b; if (inb(xx, zz) && G.water[zz * GRID + xx]) { near = 1; break; } }
      if (near) v += 0.1 - untreated * 0.18;
      const h = G.heights[z * W + x];
      v += Math.min(0.06, Math.max(0, (h - 6) * 0.004));
      if (G.misc[i] === 2) v += 0.04;
    }
    v -= Math.min(0.45, pol[i] * 0.6) + Math.min(0.3, cri[i] * 0.5) + Math.min(0.2, noi[i] * 0.3);
    lv[i] = clamp(v, 0, 1);
  }
  // acessibilidade: lote sem via por perto vale menos
  for (const b of G.buildings.values()) if (b.acc < 0) for (let a = 0; a < b.w; a++) for (let c = 0; c < b.d; c++) lv[idx(b.x + a, b.z + c)] *= 0.7;
  // suaviza com o mapa anterior para não pular
  const L = G.landValue;
  for (let i = 0; i < N; i++) {
    L[i] = L[i] ? L[i] * 0.6 + lv[i] * 0.4 : lv[i];
    G.pollution[i] = clamp(pol[i], 0, 1);
    G.crime[i] = clamp(cri[i], 0, 1);
    G.noise[i] = clamp(noi[i], 0, 1);
  }
  Bus.emit('maps-updated');
}

// ---------- satisfação, abandono, mudanças ----------
export function updateHappiness(hours = 1) {
  let sum = 0, n = 0;
  const congestion = Econ.congestion;
  // o que os moradores esperam cresce com o tamanho da cidade (vila aceita menos serviços)
  const ex = clamp(Pop.count / 2500, 0.25, 1);
  const gHealthWater = (1 - S.water.treated) * ex;
  for (const b of G.buildings.values()) {
    const m = MODEL_BY_ID(b.m);
    if (b.mismatch) b.mismatch += 60 * hours;
    if (m.svc || m.cat === 'lazer') { b.hap = 1; continue; }
    if (b.st !== ST_OK && b.st !== ST_ABAND) continue;
    const c = covOf(b);
    const i = idx(b.x, b.z);
    let h = 0.58;
    const isRes = m.households > 0;
    if (!b.pw) h -= isRes ? 0.22 : 0.3;
    if (!b.wa) h -= isRes ? 0.22 : 0.15;
    else if (!b.se) h -= 0.08 * ex;
    if (isRes) {
      h += c.saude > 0.2 ? 0.07 * c.saude : -0.07 * ex;
      const kids = b._res ? b._res.filter((q) => Pop.age[q] <= 1) : [];
      if (kids.length) { const inSchool = kids.filter((q) => Pop.school[q] >= 0).length / kids.length; h += (inSchool - 0.6) * 0.15 * (inSchool >= 0.6 ? 1 : ex); }
      h += Math.min(0.13, c.lazer * 0.13);
      h -= gHealthWater * 0.12;
      const adults = b._res ? b._res.filter((q) => Pop.age[q] === 3 || (Pop.age[q] === 2 && Pop.school[q] < 0)) : [];
      if (adults.length) { const emp = adults.filter((q) => Pop.work[q] >= 0).length / adults.length; h += (emp - 0.8) * 0.35; }
      h -= (G.taxes.res - 9) * 0.018;
      h -= Math.max(0, congestion - 0.35) * 0.18;
      h += (c.transporte || 0) * 0.05 + (b.busNear ? 0.04 : 0);
    } else {
      // negócio: funcionários, clientes, mercadorias e impostos
      const fill = (b.workers || 0) / Math.max(1, m.jobs);
      h += (fill - 0.55) * 0.35;
      const tk = m.jobType === 'ind' ? G.taxes.ind - 11 : m.jobType === 'off' ? G.taxes.off - 10 : G.taxes.com - 10;
      h -= tk * 0.02;
      if (m.jobType === 'com') h += ((b.sales ?? 0.7) - 0.6) * 0.3;
      if (m.jobType === 'ind') h += (Econ.goods.exportOk ? 0.06 : -0.04);
    }
    h += c.policia * 0.05 - (G.crime[i] || 0) * 0.22;
    h -= (G.pollution[i] || 0) * (isRes ? 0.3 : 0.08) + (G.noise[i] || 0) * (isRes ? 0.14 : 0.03);
    h += c.bombeiros > 0.2 ? 0.03 : -0.03 * ex;
    const lixo = b.lixo || 0;
    if (lixo > 10) h -= Math.min(0.2, (lixo - 10) * 0.009);
    if (b.acc < 0) h -= 0.3;
    if (c.admin) h += 0.02;
    h = clamp(h, 0, 1);
    b.hap = b.hap * 0.7 + h * 0.3;
    if (isRes && b.residents) { sum += b.hap * b.residents; n += b.residents; }
    // abandono
    if (b.st === ST_OK) {
      if (b.hap < 0.24 || (b.acc < 0 && b.age > 1)) b.abandT = (b.abandT || 0) + 60 * hours;
      else b.abandT = Math.max(0, (b.abandT || 0) - 30 * hours);
      if (b.abandT > 60 * 36) {
        b.st = ST_ABAND; b.abandT = 0;
        const out = Pop.evict(b, true);
        Bus.emit('notice', { tipo: 'ruim', txt: `${m.nome} foi abandonado${b.acc < 0 ? ' (sem acesso por rua)' : ''}. ${out.left ? out.left + ' pessoas saíram da cidade.' : ''}`, x: b.wx, z: b.wz });
        S.dirtyNet = true;
      }
    } else if (b.st === ST_ABAND) b.abandT = (b.abandT || 0) + 60 * hours;
  }
  Econ.avgHap = n ? sum / n : 0.6;
  for (let c = 0; c < Pop.n; c++) {
    if (!Pop.alive[c]) continue;
    const hb = G.buildings.get(Pop.home[c]);
    let h = hb ? hb.hap : 0.5;
    if ((Pop.age[c] === 3) && Pop.work[c] < 0) h -= 0.15;
    Pop.hap[c] = Math.round(clamp(h, 0, 1) * 100);
  }
}

// Chegada e saída de famílias (a cada meia hora do jogo)
export function migrationStep() {
  const d = Econ.attract ?? Econ.demand.res;
  let moved = 0, left = 0;
  const outsideOk = G.highwayTiles ? connectedToOutside(G.highwayTiles[0]) : true;
  if (d > 0 && outsideOk) {
    const want = Math.ceil(d * (3 + Pop.count * 0.0035));
    const homes = [];
    for (const b of G.buildings.values()) {
      if (b.st !== ST_OK) continue;
      const m = MODEL_BY_ID(b.m);
      if (!m.households) continue;
      const free = m.households - (b.residentsHH || 0);
      if (free <= 0) continue;
      if (b.acc < 0 || !connectedToOutside(b.acc)) continue;
      homes.push({ b, free, w: 0.3 + b.hap + (b.pw ? 0.3 : 0) + (b.wa ? 0.3 : 0) });
    }
    for (let k = 0; k < want && homes.length; k++) {
      let tot = homes.reduce((s, h) => s + h.w, 0), q = Econ.rng() * tot, sel = 0;
      for (; sel < homes.length - 1; sel++) { q -= homes[sel].w; if (q <= 0) break; }
      const h = homes[sel];
      moved += Pop.moveInHousehold(h.b);
      if (--h.free <= 0) homes.splice(sel, 1);
    }
  }
  // saída por insatisfação
  for (const b of G.buildings.values()) {
    if (b.st !== ST_OK || !b.residents) continue;
    if (b.hap < 0.3 && Econ.rng() < (0.3 - b.hap) * 0.35) left += Pop.moveOutHousehold(b);
  }
  if (d < -0.4 && Econ.rng() < 0.3) {
    const occ = [...G.buildings.values()].filter((b) => b.residents);
    if (occ.length) left += Pop.moveOutHousehold(occ[Math.floor(Econ.rng() * occ.length)]);
  }
  return { moved, left };
}

// ---------- finanças (a cada hora do jogo) ----------
export function financeHour() {
  let inc = 0, exp = 0;
  const T = G.taxes;
  const incCat = { res: 0, com: 0, ind: 0, off: 0, passagens: 0, exportacao: 0 };
  const expCat = {};
  // vendas do comércio: consumidores por perto x lojas
  for (const b of G.buildings.values()) {
    const m = MODEL_BY_ID(b.m);
    if (b.st !== ST_OK) continue;
    if (m.households && b.residentsHH) {
      const emp = b._res && b._res.length ? 0.55 + 0.45 * (b._res.filter((q) => Pop.work[q] >= 0).length / Math.max(1, b._res.filter((q) => Pop.age[q] >= 2 && Pop.age[q] <= 3).length)) : 0.6;
      const v = b.residentsHH * BASE_HH[m.wealth] * Math.min(1, emp) * T.res / 100 / 24;
      incCat.res += v;
    }
    if (m.jobs && !m.svc && m.jobType !== 'pub') {
      const eff = (b.workers || 0) * (b.freq ?? 1) * (b.pw ? 1 : 0.35) * (b.wa ? 1 : 0.7);
      let k = BASE_JOB[m.jobType] * eff / 24;
      if (m.jobType === 'com') k *= (b.sales ?? 0.7) * (0.35 + 0.65 * (b.abast ?? Econ.goods.supplyK ?? 1));
      if (m.jobType === 'ind') k *= Econ.goods.exportOk ? 1.1 : 0.8;
      const rate = m.jobType === 'ind' ? T.ind : m.jobType === 'off' ? T.off : T.com;
      incCat[m.jobType === 'ind' ? 'ind' : m.jobType === 'off' ? 'off' : 'com'] += k * rate / 100;
    }
    if (m.manut) {
      const s = m.svc;
      const k = s ? budgetK(s.tipo) : 1;
      const cat = s ? ({ energia: 'Energia', subestacao: 'Energia', captacao: 'Água e esgoto', eta: 'Água e esgoto', ete: 'Água e esgoto', reservatorio: 'Água e esgoto', saude: 'Saúde', educacao: 'Educação', policia: 'Segurança', bombeiros: 'Bombeiros', aterro: 'Limpeza urbana', coleta: 'Limpeza urbana', incinerador: 'Limpeza urbana', parque: 'Lazer', lazer: 'Lazer', admin: 'Administração', producao: 'Produção (fazendas e fábricas)', bombeamento: 'Água e esgoto', terminal: 'Transporte', rodoviaria: 'Transporte', estacionamento: 'Transporte' }[s.tipo] || 'Outros') : 'Outros';
      const v = (m.manut || 0) * k / 24;
      expCat[cat] = (expCat[cat] || 0) + v;
    }
  }
  // vias
  let roadCost = 0;
  for (let i = 0; i < GRID * GRID; i++) if (G.road[i]) roadCost += ROAD_TYPES[G.road[i]].upkeep * (isBridge(i) ? BRIDGE_COST_MULT : 1);
  expCat['Vias'] = roadCost * (G.budget.vias / 100) / 24;
  // ônibus
  let busCost = 0;
  for (const l of G.lines) busCost += (l.buses || 0) * 520 * (G.budget.transporte / 100);
  if (busCost) expCat['Transporte'] = (expCat['Transporte'] || 0) + busCost / 24;
  // empréstimos
  for (const L of G.loans) { const j = L.valor * L.juros / 30 / 24; expCat['Juros'] = (expCat['Juros'] || 0) + j; }
  // exportação de mercadorias pela rodovia
  incCat.passagens = Econ.transit.fareHour || 0; Econ.transit.fareHour = 0;
  const incNames = { res: 'Imposto residencial', com: 'Imposto comercial', ind: 'Imposto industrial', off: 'Imposto de escritórios', passagens: 'Passagens de ônibus', exportacao: 'Taxa de exportação' };
  for (const [k, v] of Object.entries(incCat)) if (v) { addMoney(v, incNames[k]); inc += v; }
  for (const [k, v] of Object.entries(expCat)) if (v) { addMoney(-v, k); exp += v; }
  Econ.hourly = { inc, exp, incCat, expCat };
  return Econ.hourly;
}

// Comércio: vendas conforme consumidores por perto e mercadorias da indústria
export function updateCommerce() {
  const CELL = 12, NC = Math.ceil(GRID / CELL);
  const spend = new Float32Array(NC * NC), cap = new Float32Array(NC * NC);
  for (const b of G.buildings.values()) {
    const m = MODEL_BY_ID(b.m);
    if (b.st !== ST_OK) continue;
    const c = Math.floor(b.x / CELL) + Math.floor(b.z / CELL) * NC;
    if (b.residents) spend[c] += b.residents * [0, 0.6, 1.0, 1.9][m.wealth];
    if (m.jobType === 'com') cap[c] += m.jobs * 7;
  }
  // espalha o consumo para as células vizinhas
  const sp2 = new Float32Array(NC * NC), cp2 = new Float32Array(NC * NC);
  for (let z = 0; z < NC; z++) for (let x = 0; x < NC; x++) {
    let s = 0, k = 0;
    for (let a = -1; a <= 1; a++) for (let b2 = -1; b2 <= 1; b2++) {
      const xx = x + a, zz = z + b2; if (xx < 0 || zz < 0 || xx >= NC || zz >= NC) continue;
      const w = a === 0 && b2 === 0 ? 1 : 0.5;
      s += spend[zz * NC + xx] * w; k += cap[zz * NC + xx] * w;
    }
    sp2[z * NC + x] = s + (G.stats.visitors || 0) * 0.3 / (NC * NC); cp2[z * NC + x] = k;
  }
  for (const b of G.buildings.values()) {
    const m = MODEL_BY_ID(b.m);
    if (m.jobType !== 'com' || b.st !== ST_OK) continue;
    const c = Math.floor(b.x / CELL) + Math.floor(b.z / CELL) * NC;
    b.sales = clamp(sp2[c] / Math.max(1, cp2[c]) * 1.1, 0.1, 1.2);
  }
  // estacionamento por perto ajuda o comércio
  const lots = [...G.buildings.values()].filter((b) => b.st === ST_OK && MODEL_BY_ID(b.m).svc && MODEL_BY_ID(b.m).svc.tipo === 'estacionamento');
  if (lots.length) for (const b of G.buildings.values()) {
    if (MODEL_BY_ID(b.m).jobType !== 'com' || b.sales === undefined) continue;
    if (lots.some((l) => Math.abs(l.x - b.x) + Math.abs(l.z - b.z) <= 6)) b.sales = Math.min(1.25, b.sales * 1.12);
  }
  // mercadorias: agora vêm do sistema de recursos (caminhões de verdade entre quem produz e as lojas)
  const R = Rec.ontem || Rec.hoje;
  const outside = G.highwayTiles ? connectedToOutside(G.highwayTiles[0]) : true;
  Econ.goods.prod = R.prod.industrializados + R.prod.alimentos;
  Econ.goods.need = Econ.jobs.byType.com * 0.7;
  Econ.goods.export = Object.values(R.exp).reduce((a, b) => a + b, 0);
  Econ.goods.import = Object.values(R.imp).reduce((a, b) => a + b, 0);
  Econ.goods.exportOk = outside;
  Econ.goods.supplyK = clamp(Rec.abastCidade ?? 1, 0.3, 1);
}

export function zoneName(z) { return ZONES[z] ? ZONES[z].nome : ''; }
export { svcOf };
