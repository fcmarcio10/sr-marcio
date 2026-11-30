// População: cada habitante tem casa, idade, escolaridade, renda, carro, emprego ou escola.
// Guardado em vetores compactos para aguentar dezenas de milhares de pessoas.
import { G } from '../core/state.js';
import { MODEL_BY_ID } from '../buildings/catalog.js';
import { ST_OK } from '../buildings/buildings.js';
import { sameComp } from '../roads/pathfinding.js';
import { mulberry32, Bus } from '../core/util.js';

export const AGE_NOMES = ['Criança', 'Adolescente', 'Jovem', 'Adulto', 'Idoso'];
export const EDU_NOMES = ['Sem ensino fundamental', 'Ensino fundamental', 'Ensino médio', 'Ensino superior'];
const FIRST = ['Ana', 'Maria', 'José', 'João', 'Antônio', 'Francisca', 'Carlos', 'Paulo', 'Pedro', 'Lucas', 'Luiz', 'Marcos', 'Gabriel', 'Rafael', 'Juliana', 'Fernanda', 'Patrícia', 'Aline', 'Adriana', 'Sandra', 'Camila', 'Bruno', 'Eduardo', 'Felipe', 'Rodrigo', 'Raimundo', 'Sebastião', 'Luana', 'Bianca', 'Larissa', 'Mateus', 'Thiago', 'Vitória', 'Beatriz', 'Letícia', 'Gustavo', 'Daniela', 'Márcia', 'Cláudia', 'Jorge'];
const LAST = ['Silva', 'Santos', 'Oliveira', 'Souza', 'Rodrigues', 'Ferreira', 'Alves', 'Pereira', 'Lima', 'Gomes', 'Costa', 'Ribeiro', 'Martins', 'Carvalho', 'Almeida', 'Lopes', 'Soares', 'Fernandes', 'Vieira', 'Barbosa', 'Rocha', 'Dias', 'Nascimento', 'Andrade', 'Moreira', 'Nunes', 'Marques', 'Machado', 'Mendes', 'Freitas'];

export const Pop = {
  cap: 0, n: 0, free: [], count: 0, nextHH: 1,
  home: null, work: null, school: null, age: null, edu: null, wealth: null, car: null, hap: null, alive: null, seed: null, sdays: null, hh: null,
  rng: mulberry32(99),
  stats: { pop: 0, workers: 0, unemployed: 0, students: 0, children: 0, seniors: 0, eduHigh: 0, carOwners: 0, byAge: [0, 0, 0, 0, 0], byEdu: [0, 0, 0, 0], unschooled: 0, workforce: 0 },
  init(cap = 4096) {
    this.cap = 0; this.n = 0; this.free = []; this.count = 0; this.nextHH = 1;
    this._lastDest = new Map(); this._parked = new Map();
    this.home = this.work = this.school = this.age = this.edu = this.wealth = this.car = this.hap = this.alive = this.seed = this.sdays = this.hh = null;
    this.rng = mulberry32((G.seed || 1) + 77);
    this.grow(cap);
  },
  grow(cap) {
    const old = this;
    const mk = (T, src) => { const a = new T(cap); if (src) a.set(src.subarray(0, Math.min(src.length, cap))); return a; };
    this.home = mk(Int32Array, old.home); this.work = mk(Int32Array, old.work); this.school = mk(Int32Array, old.school);
    this.age = mk(Uint8Array, old.age); this.edu = mk(Uint8Array, old.edu); this.wealth = mk(Uint8Array, old.wealth);
    this.car = mk(Uint8Array, old.car); this.hap = mk(Uint8Array, old.hap); this.alive = mk(Uint8Array, old.alive);
    this.seed = mk(Uint16Array, old.seed); this.sdays = mk(Uint16Array, old.sdays); this.hh = mk(Int32Array, old.hh);
    this.cap = cap;
  },
  name(c) { const s = this.seed[c]; return FIRST[s % FIRST.length] + ' ' + LAST[(s >> 5) % LAST.length]; },
  add(home, age, edu, wealth, car, hh) {
    let c;
    if (this.free.length) c = this.free.pop();
    else { if (this.n >= this.cap) this.grow(this.cap * 2); c = this.n++; }
    this.home[c] = home.id; this.work[c] = -1; this.school[c] = -1; this.age[c] = age; this.edu[c] = edu;
    this.wealth[c] = wealth; this.car[c] = car; this.hap[c] = 60; this.alive[c] = 1; this.seed[c] = Math.floor(this.rng() * 65535);
    this.sdays[c] = 0; this.hh[c] = hh;
    (home._res ||= []).push(c);
    this.count++;
    return c;
  },
  remove(c) {
    if (!this.alive[c]) return;
    const hb = G.buildings.get(this.home[c]);
    if (hb && hb._res) { const k = hb._res.indexOf(c); if (k >= 0) hb._res.splice(k, 1); hb.residents = hb._res.length; }
    this.quitJob(c);
    this.leaveSchool(c);
    this.alive[c] = 0; this.home[c] = -1;
    this.free.push(c);
    this.count--;
  },
  quitJob(c) {
    const w = this.work[c];
    if (w < 0) return;
    const wb = G.buildings.get(w);
    if (wb && wb._wrk) { const k = wb._wrk.indexOf(c); if (k >= 0) wb._wrk.splice(k, 1); wb.workers = wb._wrk.length; }
    this.work[c] = -1;
  },
  leaveSchool(c) {
    const s = this.school[c];
    if (s < 0) return;
    const sb = G.buildings.get(s);
    if (sb && sb._stu) { const k = sb._stu.indexOf(c); if (k >= 0) sb._stu.splice(k, 1); sb.students = sb._stu.length; }
    this.school[c] = -1;
  },
  // Família nova chegando na cidade
  moveInHousehold(b) {
    const m = MODEL_BY_ID(b.m);
    const w = m.wealth;
    const r = this.rng;
    const hh = this.nextHH++;
    const sizes = w === 1 ? [1, 2, 2, 3, 3, 4, 4, 5, 6] : w === 2 ? [1, 2, 2, 3, 3, 3, 4, 4] : [1, 2, 2, 3, 3, 4];
    const n = sizes[Math.floor(r() * sizes.length)];
    const carP = [0, 0.38, 0.78, 0.96][w];
    const car = r() < carP ? 1 : 0;
    const eduAdult = () => {
      const base = [0, 0.0, 0.9, 1.7][w] + r() * 1.6 + (G.stats.eduBonus || 0);
      return Math.max(0, Math.min(3, Math.floor(base)));
    };
    const adults = n === 1 ? 1 : (r() < 0.75 ? 2 : 1);
    for (let k = 0; k < n; k++) {
      let age, edu;
      if (k < adults) {
        const q = r();
        age = q < 0.18 ? 2 : q < 0.86 ? 3 : 4;
        edu = eduAdult();
        if (age === 2) edu = Math.min(edu, 2);
      } else {
        const q = r();
        age = q < 0.72 ? 0 : 1;
        edu = age === 0 ? 0 : (r() < 0.8 ? 1 : 0);
        if (n >= 5 && r() < 0.25) { age = 4; edu = Math.min(1, eduAdult()); }
      }
      this.add(b, age, edu, w, car, hh);
    }
    b.residentsHH = (b.residentsHH || 0) + 1;
    b.residents = b._res.length;
    return n;
  },
  // Remove uma família (mudança para fora da cidade)
  moveOutHousehold(b) {
    if (!b._res || !b._res.length) return 0;
    const hh = this.hh[b._res[b._res.length - 1]];
    const members = b._res.filter((c) => this.hh[c] === hh);
    for (const c of members) this.remove(c);
    b.residentsHH = Math.max(0, (b.residentsHH || 1) - 1);
    b.residents = b._res.length;
    return members.length;
  },
  // A construção vai sair: tenta realocar as famílias em outras moradias vagas
  evict(b, relocate = true) {
    const out = { moved: 0, left: 0 };
    if (b._res && b._res.length) {
      const fams = new Map();
      for (const c of b._res) { const h = this.hh[c]; (fams.get(h) || fams.set(h, []).get(h)).push(c); }
      const vacant = relocate ? [...G.buildings.values()].filter((o) => o.id !== b.id && o.st === ST_OK && MODEL_BY_ID(o.m).households > (o.residentsHH || 0)) : [];
      for (const members of fams.values()) {
        const dest = vacant.find((o) => MODEL_BY_ID(o.m).households > (o.residentsHH || 0));
        if (dest) {
          for (const c of members) { this.home[c] = dest.id; (dest._res ||= []).push(c); }
          dest.residentsHH = (dest.residentsHH || 0) + 1; dest.residents = dest._res.length;
          out.moved += members.length;
        } else { for (const c of members) { b._res = b._res.filter((q) => q !== c); this.remove(c); } out.left += members.length; }
      }
      b._res = []; b.residents = 0; b.residentsHH = 0;
    }
    if (b._wrk) { for (const c of b._wrk.slice()) this.quitJob(c); b._wrk = []; b.workers = 0; }
    if (b._stu) { for (const c of b._stu.slice()) this.leaveSchool(c); b._stu = []; b.students = 0; }
    return out;
  },
  // Procura de emprego: desempregados procuram vagas compatíveis com a escolaridade
  matchJobs(maxTries = 400) {
    const vac = [];
    for (const b of G.buildings.values()) {
      const m = MODEL_BY_ID(b.m);
      if (!m.jobs || b.st !== ST_OK) continue;
      const cap = Math.round(m.jobs * (m.svc ? 1 : (b.pw ? 1 : 0.4)));
      if ((b.workers || 0) < cap) vac.push({ b, m, free: cap - (b.workers || 0) });
    }
    if (!vac.length) return 0;
    const r = this.rng;
    let hired = 0, tries = 0;
    const start = Math.floor(r() * Math.max(1, this.n));
    for (let k = 0; k < this.n && tries < maxTries; k++) {
      const c = (start + k) % this.n;
      if (!this.alive[c] || this.work[c] >= 0) continue;
      const a = this.age[c];
      if (a !== 2 && a !== 3) continue;
      if (a === 2 && this.school[c] >= 0) continue;
      tries++;
      const home = G.buildings.get(this.home[c]);
      if (!home) continue;
      let best = null, bestS = -1e9;
      for (let t = 0; t < 14; t++) {
        const v = vac[Math.floor(r() * vac.length)];
        if (v.free <= 0) continue;
        const e = this.edu[c];
        const jt = v.m.jobType;
        let fit = jt === 'off' ? (e >= 2 ? 1 : e === 1 ? -0.6 : -3) : jt === 'pub' ? (e >= 1 ? 0.6 : -1) : jt === 'ind' ? (e <= 1 ? 0.6 : e === 2 ? 0.2 : -0.4) : (e <= 2 ? 0.5 : 0.1);
        const dist = Math.abs(v.b.x - home.x) + Math.abs(v.b.z - home.z);
        const sc = fit - dist / 45 + r() * 0.3;
        if (sc > bestS && (home.acc < 0 || v.b.acc < 0 || sameComp(home.acc, v.b.acc))) { bestS = sc; best = v; }
      }
      if (best && bestS > -1.6) {
        this.work[c] = best.b.id;
        (best.b._wrk ||= []).push(c);
        best.b.workers = best.b._wrk.length;
        best.free--;
        hired++;
      }
    }
    return hired;
  },
  // Matrícula nas escolas dentro da área atendida (refeita quando a cobertura muda)
  assignSchools(S) {
    for (const b of G.buildings.values()) { if (b._stu) { b._stu = []; b.students = 0; } }
    for (let c = 0; c < this.n; c++) if (this.alive[c]) this.school[c] = -1;
    const schools = [];
    for (const b of G.buildings.values()) {
      const m = MODEL_BY_ID(b.m);
      if (m.svc && m.svc.tipo === 'educacao' && b.st === ST_OK) schools.push({ b, s: m.svc });
    }
    schools.sort((a, b) => a.s.nivel - b.s.nivel);
    for (const { b, s } of schools) {
      const k = G.budget.educacao / 100;
      const cap = Math.round(s.cap * Math.min(1.3, 0.3 + 0.7 * k));
      b._stu = []; b.students = 0;
      const list = S.cov.get(b.id) || [];
      const eligible = (c) => {
        const a = this.age[c];
        if (s.nivel <= 1) return a === 0;
        if (s.nivel === 2) return a === 1;
        return a === 2 && this.edu[c] >= 2 && (this.seed[c] & 3) !== 0 && this.work[c] < 0;
      };
      for (const { b: o } of list) {
        if (!o._res) continue;
        for (const c of o._res) {
          if (b._stu.length >= cap) break;
          if (this.school[c] >= 0 || !eligible(c)) continue;
          this.school[c] = b.id; b._stu.push(c);
        }
        if (b._stu.length >= cap) break;
      }
      b.students = b._stu.length;
    }
  },
  // Passagem de um dia: idade, nascimentos, mortes e escolaridade (a demografia anda mais rápido que o relógio)
  daily(healthOf) {
    const r = this.rng;
    const births = [];
    let deaths = 0, born = 0;
    for (let c = 0; c < this.n; c++) {
      if (!this.alive[c]) continue;
      const a = this.age[c];
      if (this.school[c] >= 0) this.sdays[c] = Math.min(60000, this.sdays[c] + 1);
      const p = [1 / 120, 1 / 36, 1 / 70, 1 / 340, 0][a];
      if (a < 4 && r() < p) {
        // aprendeu o suficiente na escola?
        if (a === 0 && this.sdays[c] > 40) this.edu[c] = Math.max(this.edu[c], 1);
        if (a === 1 && this.sdays[c] > 18) this.edu[c] = Math.max(this.edu[c], 2);
        if (a === 2 && this.sdays[c] > 40 && this.school[c] >= 0) this.edu[c] = 3;
        this.age[c] = a + 1;
        this.sdays[c] = 0;
        if (a === 1 || a === 0) this.leaveSchool(c);
        if (a === 2) this.leaveSchool(c);
        if (a + 1 === 4) this.quitJob(c);
      }
      if (a === 4) {
        const h = healthOf(this.home[c]);
        if (r() < (1 / 140) * (1.6 - h)) { deaths++; this.remove(c); continue; }
      }
      if (a === 3 && (this.seed[c] & 1) && r() < 1 / 260) {
        const hb = G.buildings.get(this.home[c]);
        if (hb && hb.hap > 0.45) births.push(c);
      }
    }
    for (const c of births) {
      const hb = G.buildings.get(this.home[c]);
      if (!hb || hb._res.length > MODEL_BY_ID(hb.m).households * 6) continue;
      this.add(hb, 0, 0, this.wealth[c], this.car[c], this.hh[c]);
      hb.residents = hb._res.length;
      born++;
    }
    return { deaths, born };
  },
  computeStats() {
    const st = { pop: 0, workers: 0, unemployed: 0, students: 0, children: 0, seniors: 0, eduHigh: 0, carOwners: 0, byAge: [0, 0, 0, 0, 0], byEdu: [0, 0, 0, 0], unschooled: 0, workforce: 0, byWealth: [0, 0, 0, 0] };
    for (let c = 0; c < this.n; c++) {
      if (!this.alive[c]) continue;
      st.pop++;
      const a = this.age[c];
      st.byAge[a]++; st.byEdu[this.edu[c]]++; st.byWealth[this.wealth[c]]++;
      if (this.car[c]) st.carOwners++;
      if (this.school[c] >= 0) st.students++;
      if (a <= 1 && this.school[c] < 0) st.unschooled++;
      if (this.work[c] >= 0) st.workers++;
      if ((a === 3 || (a === 2 && this.school[c] < 0))) { st.workforce++; if (this.work[c] < 0) st.unemployed++; }
      if (this.edu[c] === 3) st.eduHigh++;
    }
    this.stats = st;
    return st;
  },
  // Reconstrói as listas das construções (depois de carregar)
  rebuildIndex() {
    for (const b of G.buildings.values()) { b._res = []; b._wrk = []; b._stu = []; }
    this.free = []; this.count = 0;
    for (let c = 0; c < this.n; c++) {
      if (!this.alive[c]) { this.free.push(c); continue; }
      const hb = G.buildings.get(this.home[c]);
      if (!hb) { this.alive[c] = 0; this.free.push(c); continue; }
      hb._res.push(c); this.count++;
      const wb = this.work[c] >= 0 ? G.buildings.get(this.work[c]) : null;
      if (wb) wb._wrk.push(c); else this.work[c] = -1;
      const sb = this.school[c] >= 0 ? G.buildings.get(this.school[c]) : null;
      if (sb) sb._stu.push(c); else this.school[c] = -1;
    }
    for (const b of G.buildings.values()) { b.residents = b._res.length; b.workers = b._wrk.length; b.students = b._stu.length; }
    Bus.emit('pop-rebuilt');
  },
  serialize() {
    const n = this.n;
    return { n, nextHH: this.nextHH, home: this.home.slice(0, n), work: this.work.slice(0, n), school: this.school.slice(0, n), age: this.age.slice(0, n), edu: this.edu.slice(0, n), wealth: this.wealth.slice(0, n), car: this.car.slice(0, n), hap: this.hap.slice(0, n), alive: this.alive.slice(0, n), seed: this.seed.slice(0, n), sdays: this.sdays.slice(0, n), hh: this.hh.slice(0, n) };
  },
  load(d) {
    this.init(Math.max(4096, d.n * 1.3 | 0));
    for (const k of ['home', 'work', 'school', 'age', 'edu', 'wealth', 'car', 'hap', 'alive', 'seed', 'sdays', 'hh']) this[k].set(d[k]);
    this.n = d.n; this.nextHH = d.nextHH;
    this.rebuildIndex();
  }
};
