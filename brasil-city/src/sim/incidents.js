// Ocorrências: incêndios, chamados de ambulância e crimes, atendidos por veículos que saem das
// bases (bombeiros, saúde, polícia) e vão pelas ruas. Também a coleta de lixo com caminhões.
import { G } from '../core/state.js';
import { MODEL_BY_ID } from '../buildings/catalog.js';
import { ST_OK, ST_FOGO, ST_RUINA, ST_ABAND, removeBuilding } from '../buildings/buildings.js';
import { S, covOf, budgetK } from './services.js';
import { Pop } from './population.js';
import { Traffic, COLOR } from '../agents/traffic.js';
import { mulberry32, Bus } from '../core/util.js';

const nowMin = () => G.day * 1440 + G.minute;
const VCOL = { bombeiros: [0.75, 0.08, 0.06], saude: [0.95, 0.95, 0.95], policia: [0.92, 0.92, 0.94], lixo: [0.95, 0.55, 0.1] };
const VTYPE = { bombeiros: 'bombeiros', saude: 'ambulancia', policia: 'policia', lixo: 'lixo' };
const NOMES = { fogo: 'Incêndio', saude: 'Emergência médica', crime: 'Ocorrência policial' };

export const Incidents = {
  list: [], nextId: 1, rng: mulberry32(21),
  resp: { fogo: [], saude: [], crime: [] },  // tempos de resposta (minutos)
  stats: { fogo: 0, saude: 0, crime: 0, perdidos: 0, atendidos: 0 },
  stations(tipo) {
    const out = [];
    for (const b of G.buildings.values()) {
      if (b.st !== ST_OK) continue;
      const m = MODEL_BY_ID(b.m);
      if (!m.svc) continue;
      const t = m.svc.tipo;
      const match = tipo === 'lixo' ? ['coleta', 'aterro', 'incinerador'].includes(t) : t === tipo;
      if (match && (m.svc.veiculos || 0) > 0) out.push({ b, m });
    }
    return out;
  },
  // estação mais perto (pela rede) que atende a construção e tem veículo livre
  pickStation(tipo, target) {
    let best = null, bd = 1e9;
    for (const { b, m } of this.stations(tipo)) {
      const max = Math.max(1, Math.round(m.svc.veiculos * Math.min(1.3, 0.4 + 0.6 * budgetK(m.svc.tipo))));
      if ((b.vehOut || 0) >= max) continue;
      const list = S.cov.get(b.id) || [];
      const hit = list.find((q) => q.b === target);
      if (!hit) continue;
      if (hit.d < bd) { bd = hit.d; best = b; }
    }
    return best;
  },
  // novas ocorrências (a cada 10 minutos do jogo)
  generate() {
    const r = this.rng;
    const k = 10 / 1440;
    for (const b of G.buildings.values()) {
      if (b.st !== ST_OK) continue;
      const m = MODEL_BY_ID(b.m);
      if (m.cat === 'lazer') continue;
      const c = covOf(b);
      const pFire = (m.cat === 'ind' ? 0.006 : 0.0022) * (1.15 - c.bombeiros * 0.75) * k * (m.svc ? 0.3 : 1);
      if (r() < pFire) this.open('fogo', b);
      if (b.residents && r() < b.residents * 0.0009 * k) this.open('saude', b);
      if ((b.crimeLvl || 0) > 0.25 && r() < b.crimeLvl * 0.05 * k) this.open('crime', b);
    }
  },
  open(type, b) {
    if (this.list.some((q) => q.b === b && q.type === type && !q.done)) return;
    const inc = { id: this.nextId++, type, b, t0: nowMin(), done: false, veh: null };
    this.list.push(inc);
    this.stats[type]++;
    if (type === 'fogo') { b.prevSt = b.st; b.st = ST_FOGO; b.fireT = 0; }
    this.dispatch(inc);
    Bus.emit('notice', { tipo: type === 'fogo' ? 'ruim' : 'aviso', txt: `${NOMES[type]}: ${MODEL_BY_ID(b.m).nome}${inc.veh ? ' — viatura a caminho.' : ' — nenhuma equipe disponível!'}`, x: b.wx, z: b.wz });
  },
  dispatch(inc) {
    const tipo = inc.type === 'fogo' ? 'bombeiros' : inc.type === 'saude' ? 'saude' : 'policia';
    const st = this.pickStation(tipo, inc.b);
    if (!st || st.acc < 0 || inc.b.acc < 0) return false;
    const v = Traffic.spawn(VTYPE[tipo], st.acc, inc.b.acc, { kind: 'servico', siren: true, color: COLOR(...VCOL[tipo]), park: true, onArrive: (veh, abort) => this.arrive(inc, st, veh, abort) });
    if (!v) return false;
    st.vehOut = (st.vehOut || 0) + 1;
    inc.veh = v; inc.station = st;
    return true;
  },
  arrive(inc, st, veh, abort) {
    if (inc.done) return;
    inc.done = true;
    const mins = nowMin() - inc.t0;
    if (!abort) { this.resp[inc.type].push(mins); if (this.resp[inc.type].length > 40) this.resp[inc.type].shift(); this.stats.atendidos++; }
    if (inc.type === 'fogo' && inc.b.st === ST_FOGO) { inc.b.st = inc.b.prevSt === ST_ABAND ? ST_ABAND : ST_OK; inc.b.hap *= 0.85; }
    // volta para a base
    const back = Traffic.spawn(veh.type, inc.b.acc, st.acc, { kind: 'servico', color: veh.color, park: true, onArrive: () => { st.vehOut = Math.max(0, (st.vehOut || 1) - 1); } });
    if (!back) st.vehOut = Math.max(0, (st.vehOut || 1) - 1);
  },
  // andamento (a cada minuto do jogo)
  update(mins) {
    for (const inc of this.list) {
      if (inc.done) continue;
      const age = nowMin() - inc.t0;
      if (!inc.veh && age % 15 < mins) this.dispatch(inc);
      if (inc.veh && inc.veh.dead && !inc.done) { inc.veh = null; }
      if (inc.type === 'fogo') {
        inc.b.fireT = age;
        if (age > 150) {
          inc.done = true; this.stats.perdidos++;
          const m = MODEL_BY_ID(inc.b.m);
          Bus.emit('notice', { tipo: 'ruim', txt: `${m.nome} foi destruído pelo fogo.`, x: inc.b.wx, z: inc.b.wz });
          const out = Pop.evict(inc.b, true);
          inc.b.st = ST_RUINA;
          if (!inc.b.zone) removeBuilding(inc.b.id, 'incêndio');
          void out;
        }
      } else if (age > 120) {
        inc.done = true; this.stats.perdidos++;
        if (inc.type === 'saude') { const res = inc.b._res || []; const old = res.find((c) => Pop.age[c] === 4); if (old !== undefined && this.rng() < 0.5) { Pop.remove(old); inc.b.residents = inc.b._res.length; } }
        inc.b.hap = Math.max(0, inc.b.hap - 0.08);
      }
    }
    this.list = this.list.filter((q) => !q.done || nowMin() - q.t0 < 5);
  },
  avgResp(type) { const l = this.resp[type]; return l.length ? l.reduce((a, b) => a + b, 0) / l.length : null; },
  // ---------- lixo ----------
  garbageHour() {
    for (const b of G.buildings.values()) {
      if (b.st !== ST_OK) continue;
      const m = MODEL_BY_ID(b.m);
      const occ = m.households ? (b.residents || 0) / Math.max(1, m.households * 3.1) : (b.workers || 0) / Math.max(1, m.jobs || 1);
      b.lixo = (b.lixo || 0) + m.lixo * Math.min(1.5, occ) / 24 * 1.6;
    }
  },
  garbageRun() {
    // capacidade de destino: aterro (total) e incinerador (por dia)
    const aterros = this.stations('lixo').filter(({ m }) => m.svc.tipo === 'aterro');
    const incins = this.stations('lixo').filter(({ m }) => m.svc.tipo === 'incinerador');
    let capLeft = 0;
    for (const { b, m } of aterros) capLeft += m.svc.capTotal - (b.fill || 0);
    for (const { m } of incins) capLeft += m.svc.capDia / 2;
    if (capLeft <= 0) { if (G.buildings.size) Bus.emit('notice', { tipo: 'ruim', txt: 'Sem lugar para o lixo: construa um aterro sanitário ou uma usina de reciclagem.' }); return; }
    for (const { b: st, m } of this.stations('lixo')) {
      const trucks = Math.max(1, Math.round(m.svc.veiculos * Math.min(1.3, 0.4 + 0.6 * budgetK(m.svc.tipo))));
      const list = (S.cov.get(st.id) || []).filter((q) => (q.b.lixo || 0) > 3).sort((a, b) => b.b.lixo - a.b.lixo);
      for (let t = 0; t < trucks && list.length; t++) {
        const route = list.splice(0, 10).map((q) => q.b);
        this.truckRoute(st, route, aterros, incins);
      }
    }
  },
  truckRoute(st, route, aterros, incins) {
    let load = 0;
    const dump = () => {
      let left = load;
      for (const { m } of incins) { const k = Math.min(left, m.svc.capDia / 2); left -= k; }
      for (const { b, m } of aterros) { const k = Math.min(left, m.svc.capTotal - (b.fill || 0)); b.fill = (b.fill || 0) + k; left -= k; }
      S.garbage.collectedToday = (S.garbage.collectedToday || 0) + load;
      st.vehOut = Math.max(0, (st.vehOut || 1) - 1);
    };
    const collect = (b) => { load += b.lixo || 0; b.lixo = 0; };
    st.vehOut = (st.vehOut || 0) + 1;
    let k = 0, from = st.acc;
    const next = () => {
      if (k >= route.length) {
        const v = Traffic.spawn('lixo', from, st.acc, { kind: 'servico', color: COLOR(...VCOL.lixo), park: true, onArrive: dump });
        if (!v) dump();
        return;
      }
      const b = route[k++];
      if (b.acc < 0) { next(); return; }
      const v = Traffic.spawn('lixo', from, b.acc, { kind: 'servico', color: COLOR(...VCOL.lixo), park: false, onArrive: () => { collect(b); from = b.acc; next(); } });
      if (!v) { collect(b); next(); }
    };
    next();
  },
  patrol() {
    for (const { b, m } of this.stations('policia')) {
      const max = Math.max(1, Math.round(m.svc.veiculos * budgetK('policia')));
      if ((b.vehOut || 0) >= max || this.rng() < 0.4) continue;
      const list = S.cov.get(b.id) || [];
      if (!list.length) continue;
      const t = list[Math.floor(this.rng() * list.length)].b;
      if (t.acc < 0) continue;
      const v = Traffic.spawn('policia', b.acc, t.acc, { kind: 'servico', color: COLOR(...VCOL.policia), park: false, onArrive: () => {
        t.crimeLvl = Math.max(0, (t.crimeLvl || 0) - 0.05);
        const back = Traffic.spawn('policia', t.acc, b.acc, { kind: 'servico', color: COLOR(...VCOL.policia), onArrive: () => { b.vehOut = Math.max(0, (b.vehOut || 1) - 1); } });
        if (!back) b.vehOut = Math.max(0, (b.vehOut || 1) - 1);
      } });
      if (v) b.vehOut = (b.vehOut || 0) + 1;
    }
  },
  clear() { this.list = []; for (const b of G.buildings.values()) b.vehOut = 0; }
};
export { NOMES as INC_NOMES };
