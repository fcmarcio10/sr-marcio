import { Frota } from './frota.js';
// Relógio e ordem da simulação: o que roda a cada minuto, 10 minutos, meia hora, hora e dia.
import { SEC_PER_GAME_MIN, MIN_PER_DAY } from '../core/config.js';
import { G } from '../core/state.js';
import { Pop } from './population.js';
import { S, updateNetworks, updateCoverage, refreshAccess, covOf } from './services.js';
import { Econ, computeDemand, updateMaps, updateHappiness, migrationStep, financeHour, updateCommerce } from './economy.js';
import { growthStep, renewalStep, constructionStep, Growth } from './growth.js';
import { Trips } from './trips.js';
import { Incidents } from './incidents.js';
import { Traffic, updateSignals } from '../agents/traffic.js';
import { Peds } from '../agents/peds.js';
import { Transit } from '../agents/transit.js';
import { Net } from '../roads/pathfinding.js';
import { Weather } from '../env/weather.js';
import { Objectives } from './objectives.js';
import { Bus } from '../core/util.js';
import { Rec, ligaCongestao } from './recursos.js';
import { Mob } from './mobilidade.js';

export const Sim = {
  speed: 1, acc: 0, settings: null, totalMin: 0, lastHour: -1,
  init(settings) {
    this.settings = settings; this.acc = 0;
    // as antigas linhas de energia saíram: a energia vai pelas ruas
    for (let i = 0; i < G.misc.length; i++) if (G.misc[i] === 1) G.misc[i] = 0;
    Pop.computeStats();
    refreshAccess();
    updateNetworks();
    updateCoverage(Pop);
    computeDemand();
    updateMaps();
    Rec.init();
    ligaCongestao(() => Econ.congestion);
    Mob.init();
    Frota.init();
    Trips.day = -1; Trips.placesVer = -1; Trips.popAt = 0;
    Transit.ver = -1;
  },
  // avança a simulação conforme o tempo real (dt em segundos)
  tick(dt) {
    const speed = this.speed;
    const agentDt = dt * speed;
    if (speed <= 0) Traffic._ultimo = 0; // pausado: o relógio real dos veículos para
    if (speed > 0) {
      this.acc += dt * speed / SEC_PER_GAME_MIN;
      let steps = 0;
      while (this.acc >= 1 && steps < 40) { this.acc -= 1; this.minute(); steps++; }
      if (steps >= 40) this.acc = 0;
      Trips.update(dt, this.settings, speed);
      updateSignals(agentDt);
      Traffic._dtQuadro = dt;
      Traffic.update(agentDt);
      Peds.update(agentDt);
      Traffic.updateCongestion(agentDt);
    }
  },
  minute() {
    G.minute++;
    if (G.minute >= MIN_PER_DAY) { G.minute = 0; this.daily(); G.day++; }
    const m = G.minute;
    constructionStep(1);
    Mob.minuto();
    Frota.passo();
    if (m % 5 === 0) for (const b of G.buildings.values()) if (b.st === 1 && b.acc >= 0 && !b._vagasIdx) { b._vagasIdx = true; Frota.indexa(b); }
    Incidents.update(1);
    Weather.update(1);
    if (m % 10 === 0) {
      Transit.update(10);
      if (S.dirtyNet) updateNetworks();
      if (S.dirtyCov) updateCoverage(Pop);
      growthStep(Econ.demand, G.money);
      Incidents.generate();
    }
    if (m % 30 === 0) {
      const mig = migrationStep();
      Pop.matchJobs(500);
      Pop.computeStats();
      if (mig.moved) S.dirtyCov = true;
    }
    if (m % 60 === 0) this.hourly();
  },
  hourly() {
    const h = G.minute / 60;
    refreshAccess();
    updateNetworks();
    if (S.dirtyCov) updateCoverage(Pop);
    // passageiros de ônibus e passagens
    Econ.transit.fareHour = G.stats.fareHour || 0; G.stats.fareHour = 0;
    financeHour();
    // congestionamento médio da cidade (ponderado pelo fluxo)
    let cs = 0, cw = 0;
    for (let i = 0; i < Net.congestion.length; i++) if (G.road[i]) { const w = 1 + Net.flow[i] / 200; cs += Net.congestion[i] * w; cw += w; }
    Econ.congestion = cw ? cs / cw : 0;
    Traffic.hourly(1);
    Incidents.garbageHour();
    computeDemand();
    Mob.congestao = Econ.congestion;
    Rec.hora();
    updateCommerce();
    updateHappiness(1);
    if (h % 2 === 0) updateMaps();
    if (h === 6 || h === 14) Incidents.garbageRun();
    if (h % 2 === 1) Incidents.patrol();
    renewalStep(Econ.demand);
    // meta da água: captação e tratamento atendendo quase todo mundo
    let nb = 0, nw = 0;
    for (const b of G.buildings.values()) if (b.residents) { nb++; if (b.wa) nw++; }
    G.stats.waterOk = S.water.used > 0 && S.water.treated >= 0.95 && nb > 10 && nw / nb >= 0.8;
    Objectives.check(false);
    // conselheiro: avisa por que as zonas não crescem
    const bk = Growth.blocked;
    if (bk && h % 4 === 0) {
      if (bk.energia > 6) Bus.emit('notice', { tipo: 'aviso', txt: `${bk.energia} lotes zoneados esperam energia para crescer. Ligue esses lotes por rua a uma usina: a energia vai por todas as ruas ligadas.` });
      else if (bk.agua > 6) Bus.emit('notice', { tipo: 'aviso', txt: `${bk.agua} lotes de média e alta densidade esperam água. Construa captação ou poço artesiano ligados às ruas.` });
      else if (bk.rodovia > 6) Bus.emit('notice', { tipo: 'aviso', txt: 'Há zonas em ruas que não chegam à rodovia. Sem ligação com o resto do país, ninguém se muda para lá.' });
    }
    let semAgua = 0, semLuz = 0, ocup = 0;
    for (const b of G.buildings.values()) if (b.residents) { ocup++; if (!b.wa) semAgua++; if (!b.pw) semLuz++; }
    if (h % 6 === 3 && ocup > 8) {
      if (semLuz / ocup > 0.3) Bus.emit('notice', { tipo: 'ruim', txt: `${Math.round(semLuz / ocup * 100)}% das casas estão sem energia. Os moradores vão embora se continuar assim.` });
      else if (semAgua / ocup > 0.3) Bus.emit('notice', { tipo: 'ruim', txt: `${Math.round(semAgua / ocup * 100)}% das casas estão sem água. Um poço artesiano resolve no começo.` });
    }
    // famílias (contagem) atualizadas
    for (const b of G.buildings.values()) if (b._res) { const s = new Set(); for (const c of b._res) s.add(Pop.hh[c]); b.residentsHH = s.size; b.age += 1 / 24; }
    if (G.loans.length) for (const L of G.loans) L.dias = (L.dias || 0) + 1 / 24;
    Bus.emit('hour', h);
  },
  daily() {
    const st = Pop.computeStats();
    const fin = G.finance;
    const inc = Object.values(fin.today.inc).reduce((a, b) => a + b, 0);
    const exp = Object.values(fin.today.exp).reduce((a, b) => a + b, 0);
    fin.yesterday = fin.today; fin.today = { inc: {}, exp: {} };
    fin.lastIncome = inc; fin.lastExpense = exp;
    Rec.dia();
    Mob.dia();
    const demo = Pop.daily((bid) => { const b = G.buildings.get(bid); return b ? covOf(b).saude : 0.3; });
    const tr = Trips.today;
    G.history.push({
      d: G.day, pop: st.pop, money: Math.round(G.money), inc: Math.round(inc), exp: Math.round(exp),
      unemp: st.workforce ? st.unemployed / st.workforce : 0, hap: Econ.avgHap, cong: Econ.congestion,
      jobs: Econ.jobs.total, car: tr.car, bus: tr.bus, walk: tr.walk, fail: tr.fail, commute: tr.commuteN ? tr.commuteSum / tr.commuteN : 0,
      born: demo.born, deaths: demo.deaths, bus_r: G.stats.busRidersToday || 0, pol: avg(G.pollution), cri: avg(G.crime)
    });
    if (G.history.length > 400) G.history.shift();
    G.stats.lastCommute = tr.commuteN ? tr.commuteSum / tr.commuteN : 0;
    Trips.today = { car: 0, bus: 0, walk: 0, fail: 0, total: 0, commuteSum: 0, commuteN: 0 };
    for (const l of G.lines) { l.stats.ontem = l.stats.hoje; l.stats.hoje = 0; }
    G.stats.busRidersToday = 0;
    S.garbage.collectedToday = 0;
    // juros e quitação automática
    Objectives.check(true);
    if (G.money < 0 && !G.unlimited) Bus.emit('notice', { tipo: 'ruim', txt: 'A prefeitura está no vermelho! Aumente impostos, corte verbas ou pegue um empréstimo no Orçamento.', grande: true });
    Bus.emit('day', G.day);
  },
  setSpeed(s) { this.speed = s; Bus.emit('speed', s); }
};
function avg(a) { let s = 0, n = 0; for (let i = 0; i < a.length; i += 7) { s += a[i]; n++; } return n ? s / n : 0; }
