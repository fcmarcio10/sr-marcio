// Serviços públicos: energia, água, esgoto, cobertura de saúde, educação, segurança, bombeiros,
// lazer e coleta de lixo. Tudo calculado pela rede de ruas e com capacidade limitada.
import { GRID, DX, DZ } from '../core/config.js';
import { G, idx, inb } from '../core/state.js';
import { MODEL_BY_ID } from '../buildings/catalog.js';
import { accessTile, linkTo, Roads } from '../roads/roads.js';
import { roadDistances, updateComponents, Net } from '../roads/pathfinding.js';
import { ST_OK, ST_OBRA } from '../buildings/buildings.js';
import { Bus, Heap } from '../core/util.js';

export const S = {
  dirtyNet: true, dirtyCov: true,
  powerTile: new Float32Array(GRID * GRID),   // >0 tem energia na rede (alcance restante)
  waterTile: new Float32Array(GRID * GRID),
  power: { supply: 0, demand: 0, served: 0 },
  water: { supply: 0, demand: 0, treated: 1, sewageTreated: 1, eta: 0, ete: 0 },
  cov: new Map(),          // id do serviço -> [{ b, dist }]
  bCov: new Map(),         // id da construção -> { saude, educ: [n0..n3], policia, bombeiros, lazer, lixo, transporte }
  garbage: { landfill: 0, landfillCap: 0, incinerate: 0, collectedToday: 0 },
  lastRoadsVer: -1
};

export function svcOf(b) { const m = MODEL_BY_ID(b.m); return m.svc || null; }
export function budgetK(tipo) {
  const map = { energia: 'energia', subestacao: 'energia', captacao: 'agua', eta: 'agua', ete: 'agua', reservatorio: 'agua', saude: 'saude', educacao: 'educacao', policia: 'seguranca', bombeiros: 'bombeiros', aterro: 'limpeza', coleta: 'limpeza', incinerador: 'limpeza', parque: 'lazer', lazer: 'lazer', terminal: 'transporte', rodoviaria: 'transporte', admin: 'lazer', estacionamento: 'transporte' };
  const k = map[tipo];
  return k ? G.budget[k] / 100 : 1;
}

// Lote de via de acesso de cada construção (atualiza quando as ruas mudam)
export function refreshAccess() {
  if (S.lastRoadsVer === Roads.version) return;
  S.lastRoadsVer = Roads.version;
  for (const b of G.buildings.values()) b.acc = accessTile(b);
  updateComponents();
  S.dirtyNet = true; S.dirtyCov = true;
}

// Fatores de geração: sol (pela hora) e vento (pela hora e dia)
export function solarFactor() {
  const t = G.minute / 60;
  if (t < 6 || t > 18) return 0;
  return Math.max(0, Math.sin((t - 6) / 12 * Math.PI)) * 1.1;
}
export function windFactor() {
  const h = Math.floor(G.minute / 60) + G.day * 24;
  return 0.35 + 0.6 * (0.5 + 0.5 * Math.sin(h * 0.37) * Math.cos(h * 0.11 + G.day));
}

// Propagação pela rede: ruas + linhas de energia (para energia) / ruas (canos de água)
function propagate(sources, useLines) {
  const val = new Float32Array(GRID * GRID);
  const h = new Heap();
  for (const [i, v] of sources) if (v > val[i]) { val[i] = v; h.push(i, -v); }
  while (h.size) {
    const key = h.peekKey();
    const i = h.pop();
    const v = val[i];
    if (-key < v - 1e-6) continue;
    if (v - 1 <= 0) continue;
    const x = i % GRID, z = (i / GRID) | 0;
    for (let d = 0; d < 4; d++) {
      const nx = x + DX[d], nz = z + DZ[d];
      if (!inb(nx, nz)) continue;
      const j = nz * GRID + nx;
      const isNet = (G.road[j] && (!G.road[i] || linkTo(i, d))) || (useLines && G.misc[j] === 1);
      if (!isNet) continue;
      let nv = v - 1;
      const relay = S._relay.get(j);
      if (relay && relay > nv) nv = relay;
      if (nv > val[j]) { val[j] = nv; h.push(j, -nv); }
    }
  }
  return val;
}

function tilesAround(b) {
  const list = [];
  for (let a = -1; a <= b.w; a++) for (let c = -1; c <= b.d; c++) {
    if (a >= 0 && a < b.w && c >= 0 && c < b.d) continue;
    if ((a === -1 || a === b.w) && (c === -1 || c === b.d)) continue;
    const x = b.x + a, z = b.z + c;
    if (inb(x, z)) list.push(idx(x, z));
  }
  return list;
}

export function updateNetworks() {
  refreshAccess();
  const blds = [...G.buildings.values()];
  // ---------- energia ----------
  const pSrc = [], wSrc = [];
  S._relay = new Map();
  let supply = 0, wSupply = 0, eta = 0, ete = 0;
  for (const b of blds) {
    const s = svcOf(b); if (!s || b.st !== ST_OK) continue;
    const k = budgetK(s.tipo);
    if (s.tipo === 'energia') {
      let mw = s.mw * Math.min(1.2, 0.4 + 0.6 * k);
      if (s.solar) mw *= solarFactor();
      if (s.vento) mw *= windFactor();
      supply += mw;
      for (const t of tilesAround(b)) if (G.road[t] || G.misc[t] === 1) pSrc.push([t, s.alcance * Math.min(1.2, 0.5 + 0.5 * k)]);
    }
    if (s.tipo === 'subestacao') for (const t of tilesAround(b)) if (G.road[t] || G.misc[t] === 1) S._relay.set(t, s.alcance);
    if (s.tipo === 'captacao') {
      wSupply += s.m3 * Math.min(1.2, 0.4 + 0.6 * k);
      for (const t of tilesAround(b)) if (G.road[t]) wSrc.push([t, s.alcance]);
    }
    if (s.tipo === 'eta') eta += s.m3 * Math.min(1.2, 0.4 + 0.6 * k);
    if (s.tipo === 'ete') ete += s.m3 * Math.min(1.2, 0.4 + 0.6 * k);
  }
  S.powerTile = propagate(pSrc, true);
  const pRelay = S._relay;
  S._relay = new Map();
  for (const b of blds) { const s = svcOf(b); if (s && s.tipo === 'reservatorio' && b.st === ST_OK) for (const t of tilesAround(b)) if (G.road[t]) S._relay.set(t, s.alcance); }
  S.waterTile = propagate(wSrc, false);
  S._relay = pRelay;

  // ligação de cada construção (pela via de acesso ou por qualquer lado encostado na rede)
  const pConn = [], wConn = [];
  let demand = 0, wDemand = 0;
  for (const b of blds) {
    if (b.st === ST_OBRA && b.prog < 0.5) { b.pw = false; b.wa = false; continue; }
    const m = MODEL_BY_ID(b.m);
    let bp = 0, bw = 0;
    for (const t of tilesAround(b)) { if (S.powerTile[t] > bp) bp = S.powerTile[t]; if (G.road[t] && S.waterTile[t] > bw) bw = S.waterTile[t]; }
    const occ = occupancy(b, m);
    const kw = (m.kw * occ + (m.svc ? 30 : 0)) / 1000;
    const m3 = m.agua * occ + (m.svc ? 2 : 0);
    if (bp > 0 && !(m.svc && m.svc.tipo === 'energia')) { pConn.push([b, bp, kw]); demand += kw; }
    else if (m.svc && m.svc.tipo === 'energia') b.pw = true;
    else b.pw = false;
    if (bw > 0) { wConn.push([b, bw, m3]); wDemand += m3; } else b.wa = false;
  }
  // racionamento: quem está mais perto da fonte recebe primeiro
  pConn.sort((a, b) => b[1] - a[1]);
  let left = supply;
  for (const [b, , kw] of pConn) { if (left >= kw) { b.pw = true; left -= kw; } else b.pw = false; }
  wConn.sort((a, b) => b[1] - a[1]);
  let wl = wSupply;
  for (const [b, , m3] of wConn) { if (wl >= m3) { b.wa = true; wl -= m3; } else b.wa = false; }
  const used = wSupply - wl;
  S.power = { supply, demand, served: supply - left };
  S.water = { supply: wSupply, demand: wDemand, used, eta, ete, treated: used > 0 ? Math.min(1, eta / used) : 1, sewageTreated: used > 0 ? Math.min(1, ete / (used * 0.8)) : 1 };
  for (const b of blds) b.se = b.wa && S.water.sewageTreated > 0.5;
  S.dirtyNet = false;
  Bus.emit('networks-updated');
}

export function occupancy(b, m) {
  m = m || MODEL_BY_ID(b.m);
  if (b.st !== ST_OK) return 0.3;
  let o = 0, n = 0;
  if (m.households) { o += (b.residentsHH || 0) / m.households; n++; }
  if (m.jobs && !m.svc) { o += (b.workers || 0) / m.jobs; n++; }
  return n ? Math.max(0.15, o / n) : 1;
}

// ---------- cobertura dos serviços (pela rede viária, com capacidade) ----------
export function updateCoverage(Pop) {
  refreshAccess();
  const blds = [...G.buildings.values()];
  // índice: lote de acesso -> construções
  const byAcc = new Map();
  for (const b of blds) { if (b.acc >= 0) { let l = byAcc.get(b.acc); if (!l) { l = []; byAcc.set(b.acc, l); } l.push(b); } }
  const cov = new Map();
  for (const b of blds) cov.set(b.id, { saude: 0, educ: [0, 0, 0, 0], policia: 0, bombeiros: 0, lazer: 0, lixo: 0, admin: 0, transporte: 0 });
  S.cov = new Map();
  for (const b of blds) {
    const s = svcOf(b);
    if (!s || b.st !== ST_OK || b.acc < 0) continue;
    const k = budgetK(s.tipo);
    const raio = (s.raio || 0) * Math.min(1.25, 0.6 + 0.4 * k);
    if (!raio) continue;
    const dist = roadDistances(b.acc, raio);
    const list = [];
    for (const [t, d] of dist) { const l = byAcc.get(t); if (l) for (const o of l) if (o.id !== b.id) list.push({ b: o, d }); }
    list.sort((p, q) => p.d - q.d);
    S.cov.set(b.id, list);
    let cap = (s.cap || 0) * Math.min(1.3, 0.3 + 0.7 * k);
    let used = 0;
    for (const { b: o, d } of list) {
      const c = cov.get(o.id);
      const fall = 1 - 0.4 * (d / raio);
      const m = MODEL_BY_ID(o.m);
      if (s.tipo === 'saude' || s.tipo === 'policia' || s.tipo === 'bombeiros') {
        const need = Math.max(1, (o.residents || 0) + (o.workers || 0) * 0.3 + (m.cat === 'ind' ? 40 : 0));
        if (s.tipo === 'bombeiros') { c.bombeiros = Math.max(c.bombeiros, fall); used += need; continue; }
        if (used + need <= cap) { c[s.tipo] = Math.max(c[s.tipo], fall); used += need; }
        else if (used < cap) { c[s.tipo] = Math.max(c[s.tipo], fall * (cap - used) / need); used = cap; }
      } else if (s.tipo === 'educacao') {
        // a matrícula é feita na população; aqui só marca quem está no alcance
        c.educ[s.nivel] = Math.max(c.educ[s.nivel], fall);
      } else if (s.tipo === 'parque' || s.tipo === 'lazer') {
        c.lazer = Math.min(1, c.lazer + (s.lazer || 0.2) * fall);
        if (s.edu) c.educ[3] = Math.max(c.educ[3], 0.2);
      } else if (s.tipo === 'admin') c.admin = 1;
      else if (s.tipo === 'aterro' || s.tipo === 'coleta' || s.tipo === 'incinerador') c.lixo = Math.max(c.lixo, fall);
      else if (s.tipo === 'terminal' || s.tipo === 'rodoviaria') c.transporte = Math.max(c.transporte, fall * 0.5);
    }
    b.svcUse = cap ? Math.min(1, used / cap) : 0;
  }
  // parques sem acesso por rua também contam pela distância em linha reta
  S.bCov = cov;
  S.dirtyCov = false;
  if (Pop) Pop.assignSchools(S);
  Bus.emit('coverage-updated');
}

export function covOf(b) { return S.bCov.get(b.id) || { saude: 0, educ: [0, 0, 0, 0], policia: 0, bombeiros: 0, lazer: 0, lixo: 0, admin: 0, transporte: 0 }; }

// Construções com energia na via de acesso (para o crescimento)
export function tileHasPower(i) { return S.powerTile[i] > 0; }
export function tileHasWater(i) { return S.waterTile[i] > 0; }
export function lotHasUtilities(x, z) {
  let p = false, w = false;
  for (let d = 0; d < 4; d++) {
    const nx = x + DX[d], nz = z + DZ[d];
    if (!inb(nx, nz)) continue;
    const j = idx(nx, nz);
    if (S.powerTile[j] > 0) p = true;
    if (G.road[j] && S.waterTile[j] > 0) w = true;
  }
  return { p, w };
}
export { Net };
