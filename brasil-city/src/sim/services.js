// Serviços públicos: energia, água, esgoto, cobertura de saúde, educação, segurança, bombeiros,
// lazer e coleta de lixo. Tudo calculado pela rede de ruas e com capacidade limitada.
import { GRID, DX, DZ } from '../core/config.js';
import { G, idx, inb } from '../core/state.js';
import { MODEL_BY_ID } from '../buildings/catalog.js';
import { accessTile, linkTo, Roads } from '../roads/roads.js';
import { roadDistances, updateComponents, Net } from '../roads/pathfinding.js';
import { ST_OK, ST_OBRA } from '../buildings/buildings.js';
import { Bus } from '../core/util.js';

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
  const map = { energia: 'energia', subestacao: 'energia', bombeamento: 'agua', captacao: 'agua', eta: 'agua', ete: 'agua', reservatorio: 'agua', saude: 'saude', educacao: 'educacao', policia: 'seguranca', bombeiros: 'bombeiros', aterro: 'limpeza', coleta: 'limpeza', incinerador: 'limpeza', parque: 'lazer', lazer: 'lazer', terminal: 'transporte', rodoviaria: 'transporte', admin: 'lazer', estacionamento: 'transporte' };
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

// ---------- energia e água pela rede das ruas ----------
// Não há fios, torres nem alcance: tudo que está na mesma rede de ruas (pontes incluídas) divide
// a mesma energia e a mesma água. Quando falta, a rede raciona por prioridade (serviços essenciais,
// depois moradias, depois comércio e por último indústria) sempre cortando os mesmos lotes,
// para não ficar piscando.
export function compOf(b) {
  const c = Net.comp;
  if (b.acc >= 0 && c[b.acc] >= 0) return c[b.acc];
  for (const t of tilesAround(b)) if (G.road[t] && c[t] >= 0) return c[t];
  return -1;
}
const ESSENCIAL = new Set(['saude', 'bombeiros', 'policia', 'captacao', 'eta', 'ete', 'bombeamento', 'reservatorio', 'admin']);
export function prioridade(m) {
  if (m.svc && ESSENCIAL.has(m.svc.tipo)) return 0;
  if (m.households) return 1;
  if (m.jobType === 'com' || m.jobType === 'off' || m.cat === 'pub' || m.cat === 'lazer') return 2;
  return 3;
}
const fracId = (id) => (id * 0.6180339887) % 1;
// divide 'oferta' entre os pedidos [b, qtd, prio]; devolve o que foi entregue
function raciona(pedidos, oferta, campo) {
  pedidos.sort((a, b) => a[2] - b[2]);
  let left = oferta, k = 0;
  while (k < pedidos.length) {
    let j = k, dem = 0;
    while (j < pedidos.length && pedidos[j][2] === pedidos[k][2]) { dem += pedidos[j][1]; j++; }
    const f = dem <= left ? 1 : Math.max(0, left / dem);
    for (let n = k; n < j; n++) { const p = pedidos[n]; const ok = f >= 1 || fracId(p[0].id) < f; p[0][campo] = ok; if (ok) left -= p[1]; }
    left = Math.max(0, left);
    k = j;
  }
  return oferta - left;
}
export function fontesEnergia(b, s, k) {
  let mw = s.mw * Math.min(1.2, 0.4 + 0.6 * k);
  if (s.solar) mw *= solarFactor();
  if (s.vento) mw *= windFactor();
  if (s.combustivel) mw *= (b.combOk ?? 1);
  return mw;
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
  const agora = G.day * 1440 + G.minute;
  const dtDias = S._tNet === undefined ? 0 : Math.max(0, Math.min(1, (agora - S._tNet) / 1440));
  S._tNet = agora;
  const redes = new Map();
  const rede = (c) => { let r = redes.get(c); if (!r) { r = { c, mw: 0, dem: 0, ped: [], agua: 0, eta: 0, ete: 0, bomba: 0, resv: [], wdem: 0, wped: [], fontes: 0, n: 0 }; redes.set(c, r); } return r; };
  // 1) quem está em qual rede e quanto cada usina gera
  for (const b of blds) {
    b.rede = compOf(b);
    const m = MODEL_BY_ID(b.m);
    const s = m.svc;
    if (b.rede < 0) continue;
    const r = rede(b.rede); r.n++;
    if (s && b.st === ST_OK && s.tipo === 'energia') { b.mwNow = fontesEnergia(b, s, budgetK(s.tipo)); r.mw += b.mwNow; r.fontes++; }
  }
  // 2) energia: consumo de cada construção (as estações de água também precisam de energia)
  for (const b of blds) {
    const m = MODEL_BY_ID(b.m);
    if (b.st === ST_OBRA && b.prog < 0.5) { b.pw = false; b.wa = false; continue; }
    if (m.svc && m.svc.tipo === 'energia') { b.pw = b.rede >= 0 || b.st === ST_OK; continue; }
    if (b.rede < 0) { b.pw = false; continue; }
    const occ = occupancy(b, m);
    const kw = (m.kw * occ + (m.svc ? 30 : 0) + (m.prod ? (m.prod.kw || 0) * (b.ritmo ?? 1) : 0)) / 1000;
    const r = redes.get(b.rede);
    r.dem += kw; r.ped.push([b, kw, prioridade(m)]);
  }
  let supply = 0, demand = 0, served = 0;
  for (const r of redes.values()) {
    r.servido = raciona(r.ped, r.mw, 'pw');
    supply += r.mw; demand += r.dem; served += r.servido;
  }
  // 3) água: captação e bombas só funcionam com energia
  for (const b of blds) {
    const m = MODEL_BY_ID(b.m); const s = m.svc;
    if (!s || b.st !== ST_OK || b.rede < 0) continue;
    const r = redes.get(b.rede);
    const k = Math.min(1.2, 0.4 + 0.6 * budgetK(s.tipo));
    const ligada = b.pw ? 1 : 0;
    if (s.tipo === 'captacao') { b.m3Now = s.m3 * k * ligada; r.agua += b.m3Now; }
    if (s.tipo === 'eta') r.eta += s.m3 * k * ligada;
    if (s.tipo === 'ete') r.ete += s.m3 * k * ligada;
    if (s.tipo === 'bombeamento') r.bomba += s.m3 * k * ligada;
    if (s.tipo === 'reservatorio') { if (b.estoque === undefined) b.estoque = s.cap * 0.5; r.resv.push(b); }
  }
  for (const b of blds) {
    const m = MODEL_BY_ID(b.m);
    if (b.st === ST_OBRA && b.prog < 0.5) continue;
    if (b.rede < 0) { b.wa = false; continue; }
    const occ = occupancy(b, m);
    const m3 = m.agua * occ + (m.svc ? 2 : 0) + (m.prod ? (m.prod.agua || 0) * (b.ritmo ?? 1) : 0);
    const r = redes.get(b.rede);
    r.wdem += m3; r.wped.push([b, m3, prioridade(m)]);
  }
  let wSupply = 0, wDemand = 0, used = 0, eta = 0, ete = 0, estoque = 0, estoqueCap = 0;
  for (const r of redes.values()) {
    // reservatórios: guardam a sobra e soltam na falta (vazão limitada pelas bombas)
    let guardado = 0, cap = 0;
    for (const b of r.resv) { const s = MODEL_BY_ID(b.m).svc; guardado += b.estoque; cap += s.cap; }
    const vazao = r.resv.reduce((a, b) => a + MODEL_BY_ID(b.m).svc.vazao * (b.pw ? 1 : 0.4), 0) + r.bomba;
    let oferta = r.agua;
    const falta = r.wdem - r.agua;
    let solta = 0, enche = 0;
    if (falta > 0 && guardado > 0) solta = Math.min(falta, vazao, dtDias > 0 ? guardado / dtDias : falta);
    if (falta < 0 && cap > guardado) enche = Math.min(-falta, vazao, dtDias > 0 ? (cap - guardado) / dtDias : 0);
    oferta += solta;
    r.solta = solta; r.enche = enche;
    const usado = raciona(r.wped, oferta, 'wa');
    const delta = (enche - solta) * dtDias;
    if (delta && guardado + delta >= 0) for (const b of r.resv) { const c = MODEL_BY_ID(b.m).svc.cap; b.estoque = Math.max(0, Math.min(c, b.estoque + delta * (cap ? c / cap : 0))); }
    r.guardado = r.resv.reduce((a, b) => a + b.estoque, 0); r.cap = cap;
    r.usado = usado;
    wSupply += r.agua; wDemand += r.wdem; used += usado; eta += r.eta; ete += r.ete; estoque += r.guardado; estoqueCap += cap;
  }
  // 4) mapas de rede (pelas ruas) para o crescimento e para a camada de informação
  const pT = new Float32Array(GRID * GRID), wT = new Float32Array(GRID * GRID);
  for (let i = 0; i < GRID * GRID; i++) {
    if (!G.road[i]) continue;
    const r = redes.get(Net.comp[i]); if (!r) continue;
    if (r.mw > 0) pT[i] = r.dem > 0 ? Math.max(0.05, Math.min(1, r.servido / r.dem)) : 1;
    if (r.agua > 0 || r.guardado > 0) wT[i] = r.wdem > 0 ? Math.max(0.05, Math.min(1, r.usado / r.wdem)) : 1;
  }
  S.powerTile = pT; S.waterTile = wT;
  S.redes = redes;
  S.power = { supply, demand, served, deficit: Math.max(0, demand - supply), redes: redes.size };
  S.water = { supply: wSupply, demand: wDemand, used, eta, ete, estoque, estoqueCap, deficit: Math.max(0, wDemand - used),
    treated: used > 0 ? Math.min(1, eta / used) : 1, sewageTreated: used > 0 ? Math.min(1, ete / (used * 0.8)) : 1 };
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
    if (G.road[j] && S.powerTile[j] > 0) p = true;
    if (G.road[j] && S.waterTile[j] > 0) w = true;
  }
  return { p, w };
}
export { Net };
