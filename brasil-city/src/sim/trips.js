// Rotina dos habitantes: cada pessoa tem horários (trabalho, escola, padaria, compras, lazer) e
// cada saída vira uma viagem a pé, de ônibus ou de carro. Uma amostra das viagens aparece na tela.
import { GRID } from '../core/config.js';
import { G } from '../core/state.js';
import { Pop } from './population.js';
import { MODEL_BY_ID } from '../buildings/catalog.js';
import { ST_OK } from '../buildings/buildings.js';
import { Traffic } from '../agents/traffic.js';
import { Peds, buildWalk } from '../agents/peds.js';
import { Transit } from '../agents/transit.js';
import { sameComp, connectedToOutside } from '../roads/pathfinding.js';
import { Econ } from './economy.js';
import { mulberry32, hash1 } from '../core/util.js';

export const T_WORK = 1, T_HOME = 2, T_SCHOOL = 3, T_SHOP = 4, T_LEISURE = 5, T_BAKERY = 6, T_JOBHUNT = 7;
const TNOMES = { 1: 'indo trabalhar', 2: 'voltando para casa', 3: 'indo para a escola', 4: 'indo às compras', 5: 'saindo para passear', 6: 'indo à padaria', 7: 'procurando emprego' };

export const Trips = {
  evMin: new Uint16Array(0), evCit: new Int32Array(0), evType: new Uint8Array(0), n: 0, ptr: 0, day: -1,
  rng: mulberry32(11),
  rate: { car: 0, ped: 0 }, // viagens por segundo real (média)
  counts: { car: 0, ped: 0 },
  today: { car: 0, bus: 0, walk: 0, fail: 0, total: 0, commuteSum: 0, commuteN: 0 },
  lastRateT: 0,
  places: { com: [], leisure: [], bakery: [], all: [] }, placesVer: -1,
  dow() { return (G.day + 2) % 7; }, // 0 domingo
  // agenda do dia para todos os habitantes (a partir do minuto atual)
  schedule() {
    const evs = [];
    const day = G.day, dow = this.dow();
    const weekend = dow === 0 || dow === 6;
    const from = G.minute;
    const add = (m, c, t) => { m = Math.round(m); if (m >= from && m < 1440) evs.push(m, c, t); };
    for (let c = 0; c < Pop.n; c++) {
      if (!Pop.alive[c]) continue;
      const s = Pop.seed[c];
      const r = (k) => hash1(s * 31 + day * 7 + k, c);
      const a = Pop.age[c];
      const w = Pop.work[c];
      if (w >= 0 && !(weekend && r(1) < 0.75)) {
        const wb = G.buildings.get(w);
        const jt = wb ? MODEL_BY_ID(wb.m).jobType : 'com';
        let start = jt === 'ind' ? 330 + r(2) * 90 : jt === 'off' ? 450 + r(2) * 80 : 420 + r(2) * 120;
        if (r(3) < 0.05) start = 1260 + r(4) * 60;
        const dur = 480 + r(5) * 90;
        add(start - 25 - r(6) * 30, c, T_WORK);
        add(Math.min(1430, start + dur), c, T_HOME);
      } else if (Pop.school[c] >= 0 && !weekend) {
        if (a === 2) { add(1110 + r(2) * 30, c, T_SCHOOL); add(1350 + r(3) * 25, c, T_HOME); }
        else if (r(7) < 0.6) { add(400 + r(2) * 30, c, T_SCHOOL); add(720 + r(3) * 30, c, T_HOME); }
        else { add(760 + r(2) * 25, c, T_SCHOOL); add(1050 + r(3) * 30, c, T_HOME); }
      } else if ((a === 3 || a === 2) && w < 0 && !weekend && r(8) < 0.45) {
        const t = 540 + r(9) * 180; add(t, c, T_JOBHUNT); add(t + 60 + r(10) * 90, c, T_HOME);
      }
      if (a === 4 && r(11) < 0.55) { const t = 380 + r(12) * 110; add(t, c, T_BAKERY); add(t + 25 + r(13) * 30, c, T_HOME); }
      if (a >= 2 && r(14) < (weekend ? 0.35 : 0.12)) { const t = (weekend ? 560 : 900) + r(15) * 300; add(t, c, T_SHOP); add(t + 50 + r(16) * 80, c, T_HOME); }
      if (a >= 1 && a <= 3 && r(17) < (weekend ? 0.3 : 0.16)) { const t = 1110 + r(18) * 140; add(t, c, T_LEISURE); add(Math.min(1435, t + 90 + r(19) * 100), c, T_HOME); }
    }
    const n = evs.length / 3;
    const order = new Int32Array(n);
    for (let k = 0; k < n; k++) order[k] = k;
    order.sort((p, q) => evs[p * 3] - evs[q * 3]);
    this.evMin = new Uint16Array(n); this.evCit = new Int32Array(n); this.evType = new Uint8Array(n);
    for (let k = 0; k < n; k++) { const o = order[k]; this.evMin[k] = evs[o * 3]; this.evCit[k] = evs[o * 3 + 1]; this.evType[k] = evs[o * 3 + 2]; }
    this.n = n; this.ptr = 0; this.day = day;
  },
  refreshPlaces() {
    if (this.placesVer === G.nextBld) return;
    this.placesVer = G.nextBld;
    const com = [], leisure = [], bakery = [], parking = [];
    for (const b of G.buildings.values()) {
      if (b.st !== ST_OK) continue;
      const m = MODEL_BY_ID(b.m);
      if (m.jobType === 'com' && !m.svc) { com.push(b); if (['padaria', 'mercadinho', 'lanchonete'].includes(m.key)) bakery.push(b); if (['restaurante', 'pizzaria', 'boteco', 'shopping', 'churrascaria', 'lanchonete'].includes(m.key)) leisure.push(b); }
      if (m.cat === 'lazer' && m.svc.tipo === 'parque') leisure.push(b);
      if (m.svc && m.svc.tipo === 'estacionamento' && b.acc >= 0) { b.occ = b.occ || 0; parking.push(b); }
      if (m.cat === 'pub' && m.svc.tipo === 'lazer') leisure.push(b);
    }
    this.places = { com, leisure, bakery, parking };
    Traffic.lots = parking;
  },
  nearPlace(list, home, maxD = 40) {
    if (!list.length) return null;
    let best = null, bd = 1e9;
    for (let k = 0; k < 10; k++) {
      const b = list[Math.floor(this.rng() * list.length)];
      const d = Math.abs(b.x - home.x) + Math.abs(b.z - home.z) + this.rng() * 8;
      if (d < bd && d < maxD) { bd = d; best = b; }
    }
    return best;
  },
  // processa as saídas até o minuto atual
  update(dtReal, settings, simSpeed) {
    if (this.day !== G.day || (Pop.count > (this.popAt || 0) * 1.25 + 20 && G.minute - (this.schedMin || 0) > 60)) { this.schedule(); this.popAt = Pop.count; this.schedMin = G.minute; }
    this.refreshPlaces();
    while (this.ptr < this.n && this.evMin[this.ptr] <= G.minute) {
      const c = this.evCit[this.ptr], t = this.evType[this.ptr];
      this.ptr++;
      if (Pop.alive[c]) this.fire(c, t, settings);
    }
    // taxa média de viagens para ajustar a amostra mostrada
    this.lastRateT += dtReal;
    if (this.lastRateT > 1) {
      const k = 0.15;
      this.rate.car = this.rate.car * (1 - k) + (this.counts.car / this.lastRateT) * k;
      this.rate.ped = this.rate.ped * (1 - k) + (this.counts.ped / this.lastRateT) * k;
      this.counts.car = 0; this.counts.ped = 0; this.lastRateT = 0;
    }
    void simSpeed;
  },
  sampleP(kind, settings) {
    const cap = kind === 'car' ? settings.maxCars : settings.maxPeds;
    const live = kind === 'car' ? Traffic.list.length : Peds.list.length;
    if (live >= cap) return 0;
    const target = cap / 40; // viagens visíveis por segundo para encher a tela em ~40 s
    const rate = kind === 'car' ? this.rate.car : this.rate.ped;
    return Math.min(1, target / Math.max(0.2, rate));
  },
  fire(c, type, settings) {
    const home = G.buildings.get(Pop.home[c]);
    if (!home) return;
    let from = home, to = null;
    if (type === T_WORK) to = G.buildings.get(Pop.work[c]);
    else if (type === T_SCHOOL) to = G.buildings.get(Pop.school[c]);
    else if (type === T_BAKERY) to = this.nearPlace(this.places.bakery.length ? this.places.bakery : this.places.com, home, 25);
    else if (type === T_SHOP) to = this.nearPlace(this.places.com, home, 45);
    else if (type === T_LEISURE) to = this.nearPlace(this.places.leisure.length ? this.places.leisure : this.places.com, home, 50);
    else if (type === T_JOBHUNT) to = this.nearPlace(this.places.com, home, 60);
    else if (type === T_HOME) {
      from = Pop._lastDest && Pop._lastDest.get(c) ? G.buildings.get(Pop._lastDest.get(c)) : null;
      to = home;
      if (!from || from === home) return;
      // volta buscando o carro no estacionamento
      const lotId = Pop._parked && Pop._parked.get(c);
      if (lotId) { Pop._parked.delete(c); const lot = G.buildings.get(lotId); if (lot) { lot.occ = Math.max(0, (lot.occ || 1) - 1); if (lot.acc >= 0) from = lot; } }
    }
    if (!to || to === from || from.acc < 0 || to.acc < 0) { if (to && (from.acc < 0 || to.acc < 0)) this.today.fail++; return; }
    (Pop._lastDest ||= new Map());
    if (type === T_HOME) Pop._lastDest.delete(c); else Pop._lastDest.set(c, to.id);
    this.today.total++;
    const dist = Math.abs(to.x - from.x) + Math.abs(to.z - from.z);
    // escolha do meio de transporte
    const hasCar = Pop.car[c] && Pop.age[c] >= 2;
    const bus = dist > 6 ? Transit.route(from, to) : null;
    let mode;
    if (dist <= 12) mode = 'walk';
    else if (bus && (!hasCar || dist > 22 && this.rng() < 0.4 + (Econ.congestion > 0.4 ? 0.25 : 0))) mode = 'bus';
    else if (hasCar && sameComp(from.acc, to.acc)) mode = 'car';
    else if (bus) mode = 'bus';
    else if (dist <= 45) mode = 'walk';
    else { this.today.fail++; home.mobFail = (home.mobFail || 0) + 1; return; }
    // estimativa do tempo de viagem (para a satisfação)
    const speed = mode === 'car' ? 9 * (1 - Econ.congestion * 0.6) : mode === 'bus' ? 6 * (1 - Econ.congestion * 0.5) : 1.3;
    const minutes = dist * 14 / speed / 60 + (mode === 'bus' ? 8 : 0);
    if (type === T_WORK) { this.today.commuteSum += minutes; this.today.commuteN++; }
    this.today[mode === 'walk' ? 'walk' : mode]++;
    const trip = { c, type, from: from.id, to: to.id, mode };
    if (mode === 'car') {
      this.counts.car++;
      // estaciona no estacionamento perto do destino, se houver vaga
      let destTile = to.acc;
      if (type !== T_HOME && this.places.parking.length) {
        for (const lot of this.places.parking) {
          const vag = MODEL_BY_ID(lot.m).svc.vagas;
          if ((lot.occ || 0) < vag && Math.abs(lot.x - to.x) + Math.abs(lot.z - to.z) <= 5) { lot.occ = (lot.occ || 0) + 1; (Pop._parked ||= new Map()).set(c, lot.id); destTile = lot.acc; lot.usedToday = (lot.usedToday || 0) + 1; break; }
        }
      }
      if (this.rng() < this.sampleP('car', settings)) {
        const pick = this.rng();
        const vt = pick < 0.42 ? 'popular' : pick < 0.64 ? 'sedan' : pick < 0.78 ? 'suv' : pick < 0.88 ? 'picape' : 'moto';
        const v = Traffic.spawn(vt, from.acc, destTile, { trip });
        if (v) v.scale = 1 / Math.max(0.01, this.sampleP('car', settings) || 0.01);
      }
    } else if (mode === 'walk') {
      this.counts.ped++;
      if (this.rng() < this.sampleP('ped', settings)) {
        const w = buildWalk(from, from.acc, to.acc, to);
        if (w) Peds.spawn(w, { trip });
      }
    } else if (mode === 'bus') {
      this.counts.ped++;
      const visual = this.rng() < this.sampleP('ped', settings);
      let p = null;
      if (visual) {
        const sp = Transit.stopPos(bus.from);
        const w = buildWalk(from, from.acc, bus.from, null, [sp[0] + (this.rng() - 0.5) * 3, sp[1] + (this.rng() - 0.5) * 3]);
        if (w) {
          p = Peds.spawn(w, { trip, kind: 'tostop' });
          if (p) {
            p.destStop = bus.to;
            p.onArrive = (pp) => { const s = G.stops.get(bus.from); if (s) s.peds.push(pp); };
            p.onAlight = (stop) => { const sp2 = Transit.stopPos(stop); const w2 = buildWalk(null, stop, to.acc, to, null, sp2); if (w2) Peds.spawn(w2, {}); };
          }
        }
      }
      Transit.addWaiting(bus.from, bus.to, null);
    }
  },
  // caminhões de mercadorias: indústria -> comércio e exportação pela rodovia
  freight(settings) {
    const inds = [], coms = [];
    for (const b of G.buildings.values()) {
      if (b.st !== ST_OK || b.acc < 0) continue;
      const m = MODEL_BY_ID(b.m);
      if (m.jobType === 'ind' && b.workers > 0) inds.push(b);
      if (m.jobType === 'com' && !m.svc && b.workers > 0) coms.push(b);
    }
    const edge = G.highwayTiles ? [G.highwayTiles[0], G.highwayTiles[G.highwayTiles.length - 1]] : [];
    const n = Math.min(6, Math.ceil((Econ.goods.prod + Econ.goods.need) / 120));
    for (let k = 0; k < n; k++) {
      if (Traffic.list.length >= settings.maxCars) break;
      const r = this.rng();
      let a, b;
      if (inds.length && coms.length && r < 0.55) { a = inds[Math.floor(this.rng() * inds.length)].acc; b = coms[Math.floor(this.rng() * coms.length)].acc; }
      else if (inds.length && Econ.goods.export > 0 && edge.length && r < 0.8) { a = inds[Math.floor(this.rng() * inds.length)].acc; b = edge[Math.floor(this.rng() * 2)]; }
      else if (coms.length && edge.length && Econ.goods.import > 0) { a = edge[Math.floor(this.rng() * 2)]; b = coms[Math.floor(this.rng() * coms.length)].acc; }
      else continue;
      if (!connectedToOutside(a) && (edge.includes(a) || edge.includes(b))) continue;
      const t = this.rng() < 0.45 ? 'caminhao' : this.rng() < 0.6 ? 'entrega' : 'van';
      Traffic.spawn(t, a, b, { kind: 'carga' });
    }
  },
  tname(t) { return TNOMES[t] || ''; }
};
export { GRID };
