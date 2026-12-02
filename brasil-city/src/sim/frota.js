import * as THREE from 'three';
// Frota da cidade: cada família com carro tem UM carro de verdade (id, dono, modelo, cor, onde está, vaga,
// estado, destino e um histórico curto). O carro não some ao chegar: estaciona numa vaga reservada antes
// (garagem da casa, vaga do prédio, estacionamento público ou vaga na rua) e fica lá até o dono voltar.
// Quem não acha vaga reavalia o destino ou o meio de transporte; nunca fica rodando à toa.
// Tudo fica salvo no estado da cidade: G.frota (carros), G.vagaOcup (vaga -> carro) e G.vagaRes (reservas).
import { GRID, TILE, DX, DZ } from '../core/config.js';
import { G, cx, cz } from '../core/state.js';
import { Roads, linkTo } from '../roads/roads.js';
import { vagasDoLote, vagasDoPredio, vagaLivre } from '../roads/vagas.js';
import { MODEL_BY_ID } from '../buildings/catalog.js';
import { buildModelGeometry } from '../buildings/procgen.js';
import { Criatto } from '../buildings/criatto.js';
import { Pop } from './population.js';
import { hash1 } from '../core/util.js';
import { addMoney } from './economy.js';

const ST_OK = 1;
const TIPO_POR_RENDA = [['popular', 'popular', 'moto', 'popular', 'sedan'], ['popular', 'sedan', 'sedan', 'suv', 'moto', 'picape'], ['sedan', 'suv', 'suv', 'picape', 'sedan']];
const LEN = { popular: 4.1, sedan: 4.7, suv: 4.7, picape: 5.4, moto: 2.2, van: 5.6 };
const CORES = [[0.95, 0.95, 0.95], [0.95, 0.95, 0.95], [0.7, 0.72, 0.75], [0.45, 0.46, 0.48], [0.08, 0.08, 0.09], [0.08, 0.08, 0.09], [0.6, 0.08, 0.08], [0.12, 0.22, 0.5], [0.85, 0.65, 0.2], [0.25, 0.4, 0.25], [0.5, 0.35, 0.25]];
const modeloVagas = new Map();
const corCache = new Map();   // cor do carro (THREE.Color) fora do registro salvo

export const Frota = {
  porPredio: new Map(), porId: new Map(), publicos: new Set(), hhCursor: 0, hoje: null,
  init() {
    G.frota ||= { prox: 1, carros: {} };
    G.vagaOcup ||= {}; G.vagaRes ||= {};
    this.porPredio.clear(); this.porId.clear(); this.publicos.clear();
    this.hoje = { estacionou: 0, semVaga: 0, recuperados: 0, usouRua: 0, usouPredio: 0, usouPublico: 0, trocouMeio: 0, saiu: 0 };
    for (const b of G.buildings.values()) this.indexa(b);
    // carros salvos estacionados em vagas que não existem mais: realoca
    for (const car of Object.values(G.frota.carros)) if (car.estado === 'circulando') { car.estado = 'estacionado'; this.realoca(car); }
  },
  // ---------- vagas dos prédios ----------
  vagasModelo(m, variant) {
    const k = m.id * 4 + variant;
    if (!modeloVagas.has(k) && m.criatto) modeloVagas.set(k, Criatto.vagas(m));
    if (!modeloVagas.has(k)) { const g = buildModelGeometry(m, variant, G.region); modeloVagas.set(k, g.userData.vagas || []); g.dispose(); }
    return modeloVagas.get(k);
  },
  indexa(b) {
    this.tira(b.id, true);
    if (b.st !== ST_OK || b.acc < 0) return;
    const m = MODEL_BY_ID(b.m);
    const lst = vagasDoPredio(b, { userData: { vagas: this.vagasModelo(m, b.variant) } });
    if (!lst.length) return;
    this.porPredio.set(b.id, lst);
    for (const q of lst) this.porId.set(q.id, q);
    if (lst.some((q) => q.tipo === 'publico')) this.publicos.add(b.id);
  },
  tira(bid, soIndice = false) {
    const lst = this.porPredio.get(bid);
    if (!lst) return;
    for (const q of lst) {
      this.porId.delete(q.id);
      if (soIndice) continue;
      // prédio saiu: o carro que estava na vaga dele vai para uma vaga na rua perto (não some)
      const cid = G.vagaOcup[q.id];
      delete G.vagaOcup[q.id]; delete G.vagaRes[q.id];
      if (cid !== undefined && G.frota.carros[cid]) { const car = G.frota.carros[cid]; car.vaga = null; this.realoca(car); }
    }
    this.porPredio.delete(bid); this.publicos.delete(bid);
  },
  vaga(id) {
    if (id === null || id === undefined) return null;
    const q = this.porId.get(id);
    if (q) return q;
    if (id >= 2e9) { const bid = Math.floor((id - 2e9) / 8), b = G.buildings.get(bid); if (!b) return null; const q = { id, i: b.acc, b: bid, tipo: 'quintal', sub: 'garagem', x: b.wx, z: b.wz, y: b.y, yaw: 0, comp: 99, larg: 9, oculta: true }; this.porId.set(id, q); return q; }
    if (id < 1e7) { const i = Math.floor(id / 16); return vagasDoLote(i, Roads.version).find((v) => v.id === id) || null; }
    return null;
  },
  // ---------- regras de uso ----------
  pode(q, car, dest) {
    if (!vagaLivre(q.id)) return false;
    if (car.len > q.comp + 0.4) return false;
    if (q.sub === 'moto') return car.tipo === 'moto';
    if (q.sub === 'carga') return !!car.carga;
    if (q.sub === 'servico') return false;
    if (q.sub === 'garagem' || q.sub === 'interna') return q.b === car.home;     // garagem é de quem mora
    if (q.tipo === 'predio') return !!dest && q.b === dest.id;                     // vaga de cliente/funcionário do lugar
    return true;
  },
  // procura e RESERVA uma vaga para o carro chegar em dest (prédio). Devolve a vaga ou null.
  procura(dest, car) {
    if (!dest) return null;
    const px = dest.wx, pz = dest.wz;
    let melhor = null, mp = 1e9;
    const olha = (q, extra) => { if (!this.pode(q, car, dest)) return; const d = Math.hypot(q.x - px, q.z - pz) + extra; if (d < mp) { mp = d; melhor = q; } };
    // 1) a garagem/estacionamento do próprio lugar
    for (const q of this.porPredio.get(dest.id) || []) olha(q, -30);
    // 2) estacionamentos públicos a até 5 lotes (paga, então só um pouco pior que a rua)
    if (!melhor) for (const bid of this.publicos) { const b = G.buildings.get(bid); if (!b || Math.abs(b.x - dest.x) + Math.abs(b.z - dest.z) > 5) continue; for (const q of this.porPredio.get(bid) || []) olha(q, 6); }
    // 3) vaga na rua perto (até 3 lotes de rua; depois até 7)
    if (!melhor) for (const R of [3, 7]) { this.ruaPerto(dest.acc, R, (q) => olha(q, 0)); if (melhor) break; }
    // casa sem garagem nem vaga por perto: o carro fica no quintal/na entrada do próprio lote (guardado)
    if (!melhor && dest.id === car.home) melhor = { id: 2e9 + dest.id * 8 + (car.id % 8), i: dest.acc, b: dest.id, tipo: 'quintal', sub: 'garagem', x: dest.wx, z: dest.wz, y: dest.y, yaw: 0, comp: 99, larg: 9, oculta: true };
    if (melhor) { if (melhor.tipo === 'quintal') this.porId.set(melhor.id, melhor); G.vagaRes[melhor.id] = car.id; car.res = melhor.id; this.hoje[melhor.tipo === 'rua' ? 'usouRua' : melhor.tipo === 'publico' ? 'usouPublico' : 'usouPredio']++; }
    else this.hoje.semVaga++;
    return melhor;
  },
  ruaPerto(ini, raio, f) {
    if (ini === undefined || ini < 0) return;
    const vis = new Map([[ini, 0]]), q = [ini];
    while (q.length) {
      const i = q.shift(), d = vis.get(i);
      for (const v of vagasDoLote(i, Roads.version)) f(v);
      if (d >= raio) continue;
      for (let k = 0; k < 4; k++) { if (!linkTo(i, k)) continue; const j = i + DZ[k] * GRID + DX[k]; if (!vis.has(j)) { vis.set(j, d + 1); q.push(j); } }
    }
  },
  cancela(car) { if (car.res !== null && car.res !== undefined) { if (G.vagaRes[car.res] === car.id) delete G.vagaRes[car.res]; car.res = null; } },
  // ---------- estados ----------
  estaciona(car, q, onde) {
    if (!q) { this.realoca(car); return; }
    if (G.vagaOcup[q.id] !== undefined && G.vagaOcup[q.id] !== car.id) { this.cancela(car); this.realoca(car, onde); return; }
    if (G.vagaRes[q.id] === car.id) delete G.vagaRes[q.id];
    G.vagaOcup[q.id] = car.id;
    Object.assign(car, { vaga: q.id, res: null, estado: q.oculta ? 'garagem' : 'estacionado', x: q.x, z: q.z, yaw: q.yaw, onde: onde ?? car.dest ?? car.onde, desde: G.day * 1440 + G.minute });
    (car.hist ||= []).push([G.day * 1440 + G.minute, car.de ?? null, car.onde]); if (car.hist.length > 6) car.hist.shift();
    this.hoje.estacionou++;
    // estacionamento público cobra a tarifa (receita da prefeitura)
    if (q.tipo === 'publico') { const b = G.buildings.get(q.b); const m = b && MODEL_BY_ID(b.m); const tf = (m && m.svc && m.svc.tarifa) || 3; addMoney(tf, 'Estacionamentos'); if (b) { b.receitaHoje = (b.receitaHoje || 0) + tf; b.usedToday = (b.usedToday || 0) + 1; } }
  },
  sai(car, dest) {
    if (car.vaga !== null && car.vaga !== undefined) { if (G.vagaOcup[car.vaga] === car.id) delete G.vagaOcup[car.vaga]; }
    car.de = car.onde; car.vagaAnt = car.vaga; car.vaga = null; car.estado = 'circulando'; car.dest = dest ? dest.id : null; car.saiuEm = G.day * 1440 + G.minute;
    this.hoje.saiu++;
  },
  // recuperação: o carro não some. Vai para a vaga reservada; se não der, a mais perto do destino; senão perto de casa
  realoca(car, ondeId) {
    this.hoje.recuperados++;
    const alvo = G.buildings.get(ondeId ?? car.dest ?? car.onde) || G.buildings.get(car.home);
    let q = car.res !== null && car.res !== undefined && G.vagaRes[car.res] === car.id ? this.vaga(car.res) : null;
    if (!q && alvo) q = this.procura(alvo, car);
    if (!q) { const casa = G.buildings.get(car.home); if (casa) q = this.procura(casa, car); }
    if (q) this.estaciona(car, q, alvo ? alvo.id : car.home);
    else { car.estado = 'semVaga'; car.vaga = null; car.onde = alvo ? alvo.id : car.home; }
  },
  // ruas mudaram: carro em vaga de rua que deixou de existir vai para outra vaga (nunca é apagado)
  ruasMudaram() {
    if (!G.frota) return;
    setTimeout(() => {
      for (const car of Object.values(G.frota.carros)) {
        if (car.vaga === null || car.vaga === undefined || car.vaga >= 1e7) continue;
        if (!this.vaga(car.vaga)) { delete G.vagaOcup[car.vaga]; car.vaga = null; this.realoca(car); }
      }
      for (const id of Object.keys(G.vagaRes)) if (+id < 1e7 && !this.vaga(+id)) delete G.vagaRes[id];
    }, 0);
  },
  carroDe(hh) { return G.frota && G.frota.porHH ? G.frota.carros[G.frota.porHH[hh]] : null; },
  // está perto do prédio (onde a pessoa está agora)?
  perto(car, b) {
    if (!car || !b) return false;
    if (car.onde === b.id) return true;
    return car.estado !== 'circulando' && Math.hypot(car.x - b.wx, car.z - b.wz) < TILE * 7;
  },
  // ---------- famílias com carro ----------
  // cria o carro de cada família que tem carro (aos poucos, poucas por minuto) e tira o de família que saiu
  passo(n = 60) {
    if (!G.frota || !Pop.n) return;
    G.frota.porHH ||= {};
    const ini = this.hhCursor;
    for (let k = 0; k < n; k++) {
      const c = (ini + k) % Pop.n;
      if (!Pop.alive[c] || !Pop.car[c] || Pop.age[c] < 2) continue;
      const hh = Pop.hh[c];
      if (G.frota.porHH[hh] !== undefined && G.frota.carros[G.frota.porHH[hh]]) continue;
      const casa = G.buildings.get(Pop.home[c]);
      if (!casa || casa.st !== ST_OK || casa.acc < 0) continue;
      this.novo(c, casa);
    }
    this.hhCursor = (ini + n) % Math.max(1, Pop.n);
    // família que saiu da cidade: o carro vai embora com ela (motivo de verdade)
    if (!this._limpaT || G.minute % 30 === 0) {
      this._limpaT = 1;
      const vivas = new Set(); for (let c = 0; c < Pop.n; c++) if (Pop.alive[c]) vivas.add(Pop.hh[c]);
      for (const [hh, id] of Object.entries(G.frota.porHH)) if (!vivas.has(+hh)) { const car = G.frota.carros[id]; if (car && car.estado !== 'circulando') { if (car.vaga !== null) delete G.vagaOcup[car.vaga]; this.cancela(car); delete G.frota.carros[id]; delete G.frota.porHH[hh]; } }
    }
  },
  novo(c, casa) {
    const w = Math.min(2, Pop.wealth[c] | 0);
    const lista = TIPO_POR_RENDA[w];
    const tipo = lista[Math.floor(hash1(Pop.seed[c], 3) * lista.length)];
    const id = G.frota.prox++;
    const cor = CORES[Math.floor(hash1(Pop.seed[c], 7) * CORES.length)];
    const car = { id, hh: Pop.hh[c], dono: c, home: casa.id, tipo, len: LEN[tipo] || 4.4, cor, estado: 'estacionado', vaga: null, res: null, onde: casa.id, dest: null, x: casa.wx, z: casa.wz, yaw: 0, hist: [] };
    G.frota.carros[id] = car; G.frota.porHH[car.hh] = id;
    const q = this.procura(casa, car);
    if (q) this.estaciona(car, q, casa.id); else { car.estado = 'semVaga'; }
    return car;
  },
  cor(car) { let c = corCache.get(car.id); if (!c) { c = new THREE.Color(car.cor[0], car.cor[1], car.cor[2]); corCache.set(car.id, c); } return c; },
  resumo() {
    const r = { carros: 0, estacionados: 0, garagem: 0, circulando: 0, semVaga: 0, vagasRuaOcup: 0, vagasPredioOcup: 0 };
    for (const car of Object.values(G.frota ? G.frota.carros : {})) { r.carros++; r[car.estado === 'estacionado' ? 'estacionados' : car.estado === 'garagem' ? 'garagem' : car.estado === 'circulando' ? 'circulando' : 'semVaga']++; }
    for (const id of Object.keys(G.vagaOcup || {})) { if (+id < 1e7) r.vagasRuaOcup++; else r.vagasPredioOcup++; }
    return r;
  },
  // ocupação de um estacionamento (para os painéis)
  ocupacao(bid) { const l = this.porPredio.get(bid) || []; let o = 0; for (const q of l) if (G.vagaOcup[q.id] !== undefined) o++; return { total: l.length, ocupadas: o, livres: l.length - o }; }
};
void cx; void cz;
