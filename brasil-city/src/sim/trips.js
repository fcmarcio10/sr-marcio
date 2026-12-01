import { Frota } from './frota.js';
import * as THREE from 'three';
// Rotina dos habitantes: cada pessoa tem horários (trabalho, escola, padaria, compras, lazer) e
// cada saída vira uma viagem a pé, de ônibus ou de carro. Uma amostra das viagens aparece na tela.
import { GRID } from '../core/config.js';
import { G, cx, cz } from '../core/state.js';
import { Pop } from './population.js';
import { MODEL_BY_ID } from '../buildings/catalog.js';
import { ST_OK } from '../buildings/buildings.js';
import { Traffic } from '../agents/traffic.js';
import { Peds, buildWalk } from '../agents/peds.js';
import { Transit } from '../agents/transit.js';
import { sameComp, connectedToOutside } from '../roads/pathfinding.js';
import { Econ } from './economy.js';
import { mulberry32, hash1 } from '../core/util.js';
import { Mob, portaDe } from './mobilidade.js';

export const T_WORK = 1, T_HOME = 2, T_SCHOOL = 3, T_SHOP = 4, T_LEISURE = 5, T_BAKERY = 6, T_JOBHUNT = 7, T_FARMACIA = 8, T_ACADEMIA = 9, T_RESTAURANTE = 10;
const TNOMES = { 1: 'indo trabalhar', 2: 'voltando para casa', 3: 'indo para a escola', 4: 'indo ao mercado', 5: 'saindo para passear', 6: 'indo à padaria', 7: 'procurando emprego', 8: 'indo à farmácia', 9: 'indo à academia', 10: 'indo comer fora' };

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
    const add = (m, c, t) => { m = Math.round(m); if (m >= from && m < 1440) { evs.push(m, c, t); return true; } return false; };
    this.entrada = this.entrada || new Map();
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
        if (add(start - 25 - r(6) * 30, c, T_WORK)) this.entrada.set(c, Math.round(start));
        const fim = Math.min(1400, start + dur);
        // na volta do trabalho, às vezes passa no mercado ou come fora antes de ir para casa
        const desvio = r(20);
        if (desvio < 0.18 && fim < 1300) { add(fim, c, T_SHOP); add(fim + 35 + r(21) * 30, c, T_HOME); }
        else if (desvio < 0.24 && fim < 1300) { add(fim, c, T_RESTAURANTE); add(fim + 60 + r(21) * 40, c, T_HOME); }
        else add(fim, c, T_HOME);
      } else if (Pop.school[c] >= 0 && !weekend) {
        if (a === 2) { add(1110 + r(2) * 30, c, T_SCHOOL); add(1350 + r(3) * 25, c, T_HOME); }
        else if (r(7) < 0.6) { add(400 + r(2) * 30, c, T_SCHOOL); add(720 + r(3) * 30, c, T_HOME); }
        else { add(760 + r(2) * 25, c, T_SCHOOL); add(1050 + r(3) * 30, c, T_HOME); }
      } else if ((a === 3 || a === 2) && w < 0 && !weekend && r(8) < 0.45) {
        const t = 540 + r(9) * 180; add(t, c, T_JOBHUNT); add(t + 60 + r(10) * 90, c, T_HOME);
      }
      if (a === 4 && r(11) < 0.55) { const t = 380 + r(12) * 110; add(t, c, T_BAKERY); add(t + 25 + r(13) * 30, c, T_HOME); }
      // cada pessoa tem o seu jeito: umas compram um pouco todo dia, outras fazem a compra grande da semana
      const diario = hash1(s, 77) < 0.3;
      const pCompra = diario ? (weekend ? 0.35 : 0.22) : (dow === ((s % 7) | 0) ? 0.85 : 0.04);
      if (a >= 2 && r(14) < pCompra) { const t = (weekend ? 560 : 900) + r(15) * 300; add(t, c, T_SHOP); add(t + 50 + r(16) * 80, c, T_HOME); }
      if (a >= 2 && r(22) < (a === 4 ? 0.07 : 0.025)) { const t = 600 + r(23) * 480; add(t, c, T_FARMACIA); add(t + 30 + r(24) * 30, c, T_HOME); }
      if ((a === 2 || a === 3) && hash1(s, 91) < 0.18 && r(25) < (weekend ? 0.3 : 0.55)) { const t = (r(26) < 0.4 ? 360 : 1110) + r(27) * 90; add(t, c, T_ACADEMIA); add(t + 70 + r(28) * 30, c, T_HOME); }
      if (a >= 2 && r(29) < (weekend ? 0.12 : 0.05)) { const t = 720 + r(30) * 30 + (r(31) < 0.5 ? 0 : 420); add(t, c, T_RESTAURANTE); add(t + 70 + r(32) * 40, c, T_HOME); }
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
    else if (type === T_BAKERY || type === T_SHOP || type === T_FARMACIA || type === T_ACADEMIA || type === T_RESTAURANTE) {
      // compras na volta do trabalho saem do trabalho
      const doTrab = Pop._lastDest && Pop._lastDest.get(c);
      if (doTrab && G.buildings.get(doTrab)) from = G.buildings.get(doTrab);
      to = Mob.escolheLoja(c, type, from);
    }
    else if (type === T_LEISURE) to = Mob.escolheLoja(c, T_LEISURE, home) || this.nearPlace(this.places.com, home, 50);
    else if (type === T_JOBHUNT) to = this.nearPlace(this.places.com, home, 60);
    else if (type === T_HOME) {
      from = Pop._lastDest && Pop._lastDest.get(c) ? G.buildings.get(Pop._lastDest.get(c)) : null;
      to = home;
      if (!from || from === home) return;
      // volta buscando o carro onde estacionou
      const vaga = Pop._parked && Pop._parked.get(c);
      if (vaga) { Pop._parked.delete(c); Mob.liberaVaga(vaga); if (vaga.lot) { const lot = G.buildings.get(vaga.lot); if (lot && lot.acc >= 0) from = lot; } }
    }
    if (!to || to === from || from.acc < 0 || to.acc < 0) { if (to && (from.acc < 0 || to.acc < 0)) this.today.fail++; return; }
    (Pop._lastDest ||= new Map());
    if (type === T_HOME) Pop._lastDest.delete(c); else Pop._lastDest.set(c, to.id);
    this.today.total++;
    const dist = Math.abs(to.x - from.x) + Math.abs(to.z - from.z);
    // escolha do meio de transporte: distância, carro/moto, ônibus, renda, trânsito
    const hasCar = Pop.car[c] && Pop.age[c] >= 2;
    const ehMoto = hasCar && (Pop.wealth[c] <= 1 ? hash1(Pop.seed[c], 5) < 0.45 : hash1(Pop.seed[c], 5) < 0.12);
    const bus = dist > 6 ? Transit.route(from, to) : null;
    const pobre = Mob.familia(Pop.hh[c]).saldo < 60;
    let mode;
    if (dist <= 10 || (dist <= 16 && hash1(Pop.seed[c], 9) < 0.35)) mode = 'walk';
    else if (bus && (!hasCar || pobre || dist > 22 && this.rng() < 0.4 + (Econ.congestion > 0.4 ? 0.25 : 0))) mode = 'bus';
    else if (hasCar && sameComp(from.acc, to.acc)) mode = ehMoto ? 'moto' : 'car';
    else if (bus) mode = 'bus';
    else if (dist <= 45) mode = 'walk';
    else if (type === T_WORK || type === T_HOME) mode = 'carona'; // carona ou lotação (não aparece na tela)
    else { this.today.fail++; home.mobFail = (home.mobFail || 0) + 1; return; }
    if (type === T_WORK) to.esperados = (to.esperados || 0) + 1;
    // carro da família (frota de verdade): só vai de carro se o carro está aqui; reserva a vaga antes de sair
    let car = Frota.carroDe(Pop.hh[c]);
    if (car && type === T_HOME && car.estado !== 'circulando' && Frota.perto(car, from) && mode !== 'car' && mode !== 'moto') mode = car.tipo === 'moto' ? 'moto' : 'car';
    let vaga = null, vagaOrig = null;
    if (mode === 'car' || mode === 'moto') {
      if (!car || car.estado === 'circulando' || car.estado === 'semVaga' && !Frota.perto(car, from) || !Frota.perto(car, from)) {
        car = null; Frota.hoje.trocouMeio++;
        mode = bus ? 'bus' : dist <= 45 ? 'walk' : 'carona';
      } else {
        vaga = Frota.procura(to, car);
        if (!vaga && type !== T_WORK && type !== T_SCHOOL && type !== T_HOME) {
          // sem vaga: tenta outro lugar do mesmo tipo
          const alt = Mob.escolheLoja(c, type, from, to.id);
          if (alt && alt.acc >= 0) { to = alt; vaga = Frota.procura(to, car); }
        }
        if (!vaga) { Mob.hoje.semVaga++; car = null; Frota.hoje.trocouMeio++; mode = bus ? 'bus' : dist <= 45 ? 'walk' : 'carona'; }
        else { vagaOrig = Frota.vaga(car.vaga); Frota.sai(car, to); mode = car.tipo === 'moto' ? 'moto' : 'car'; }
      }
    }
    const modo = mode;
    (Pop._lastDest ||= new Map());
    if (type === T_HOME) Pop._lastDest.delete(c); else Pop._lastDest.set(c, to.id);
    const membros = home._res ? home._res.filter((q) => Pop.hh[q] === Pop.hh[c]).length : 1;
    const rec = Mob.inicia(c, type, from, to, { walk: 'pe', car: 'carro', moto: 'moto', bus: 'onibus', carona: 'carona' }[mode], { membros, entrada: type === T_WORK ? this.entrada && this.entrada.get(c) : undefined, vaga });
    void modo;
    const minutes = rec.eta - rec.inicio;
    if (type === T_WORK) { this.today.commuteSum += minutes; this.today.commuteN++; }
    this.today[mode === 'walk' ? 'walk' : mode === 'bus' ? 'bus' : 'car']++;
    const trip = { c, type, from: from.id, to: to.id, mode, rec };
    const chega = () => Mob.chegou(rec);
    const aPe = (de, deTile, dePonto) => {
      // última parte a pé até a porta (do estacionamento, da vaga ou do ponto)
      const w = buildWalk(de, deTile, to.acc, null, portaDe(to), dePonto);
      const p = w ? Peds.spawn(w, { trip, onArrive: chega }) : null;
      if (!p) chega(); else rec.estado = 'caminhando até a entrada';
    };
    if ((mode === 'car' || mode === 'moto') && car) {
      this.counts.car++;
      const cp = Traffic.camPos;
      const pertoCam = cp && Math.min(Math.hypot(car.x - cp.x, car.z - cp.z), Math.hypot(vaga.x - cp.x, vaga.z - cp.z)) < 650;
      const terminou = (abort) => {
        // o carro fica estacionado na vaga reservada (se algo der errado no caminho, é colocado lá: não some)
        Frota.estaciona(car, vaga, to.id); if (abort) Frota.hoje.recuperados++;
        rec.estado = 'estacionou';
        if (vaga.tipo === 'rua' || vaga.tipo === 'publico') aPe(vaga.tipo === 'publico' ? G.buildings.get(vaga.b) : null, vaga.i, [vaga.x, vaga.z]);
        else chega();
      };
      let v = null;
      if (pertoCam || this.rng() < this.sampleP('car', settings)) {
        v = Traffic.spawn(car.tipo, vagaOrig && vagaOrig.i >= 0 ? vagaOrig.i : from.acc, vaga.i, { trip, carro: car.id, mk: car.mk, color: Frota.cor(car), vagaSaida: vagaOrig && !vagaOrig.oculta ? vagaOrig : null, vagaDestino: vaga.oculta ? null : vaga, onArrive: (vv, abort) => terminou(abort) });
        if (v) { v.scale = 1; rec.visual = true; rec.veh = v; }
      }
      // longe da câmera: anda no tempo calculado e estaciona na vaga reservada quando chega
      if (!v) rec.aoFim = () => Frota.estaciona(car, vaga, to.id);
    } else if (mode === 'walk') {
      this.counts.ped++;
      if (this.rng() < this.sampleP('ped', settings)) {
        const w = buildWalk(from, from.acc, to.acc, null, portaDe(to), portaDe(from));
        const p = w ? Peds.spawn(w, { trip, onArrive: chega }) : null;
        if (p) { rec.visual = true; rec.ped = p; }
      }
    } else if (mode === 'bus') {
      this.counts.ped++;
      rec.estado = 'indo ao ponto';
      const visual = this.rng() < this.sampleP('ped', settings);
      if (visual) {
        const sp = Transit.stopPos(bus.from);
        const w = buildWalk(from, from.acc, bus.from, null, [sp[0] + (this.rng() - 0.5) * 3, sp[1] + (this.rng() - 0.5) * 3], portaDe(from));
        if (w) {
          const p = Peds.spawn(w, { trip, kind: 'tostop' });
          if (p) {
            rec.visual = true; rec.ped = p;
            p.destStop = bus.to;
            p.onArrive = (pp) => { rec.estado = 'esperando o ônibus'; const s = G.stops.get(bus.from); if (s) s.peds.push(pp); };
            p.onAlight = (stop) => { rec.estado = 'desceu do ônibus'; rec.desceu = true; Mob.hoje.desceram = (Mob.hoje.desceram || 0) + 1; const sp2 = Transit.stopPos(stop); aPe(null, stop, sp2); };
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
