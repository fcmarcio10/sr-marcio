// Salvamento das cidades no próprio navegador (IndexedDB): criar, salvar, carregar, renomear e excluir.
import { G, resetState } from '../core/state.js';
import { Pop } from '../sim/population.js';
import { Weather } from '../env/weather.js';

const DB = 'brasil-city', STORE = 'cidades', VER = 1;
function open() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, VER);
    r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' }); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
function tx(mode, fn) {
  return open().then((db) => new Promise((res, rej) => {
    const t = db.transaction(STORE, mode);
    const st = t.objectStore(STORE);
    const out = fn(st);
    t.oncomplete = () => { db.close(); res(out && out.result !== undefined ? out.result : out); };
    t.onerror = () => { db.close(); rej(t.error); };
    t.onabort = () => { db.close(); rej(t.error); };
  }));
}

const SKIP = new Set(['_res', '_wrk', '_stu', 'acc', 'busNear', 'prevSt', '_vagasIdx']);
export function serialize() {
  const blds = [];
  for (const b of G.buildings.values()) {
    const o = {};
    for (const k of Object.keys(b)) if (!SKIP.has(k)) o[k] = b[k];
    blds.push(o);
  }
  const stops = [...G.stops.values()].map((s) => ({ i: s.i, wait: s.wait, served: s.served }));
  const data = {};
  for (const k of Object.keys(G)) {
    if (['buildings', 'stops', 'terrainInfo'].includes(k)) continue;
    data[k] = G[k];
  }
  data.buildings = blds; data.stops = stops; data.terrainInfo = G.terrainInfo;
  data.pop = Pop.serialize();
  data.clima = Weather.save();
  return data;
}
export function deserialize(data) {
  resetState({ id: data.id, name: data.name, region: data.region, scenario: data.scenario, mode: data.mode, unlimited: data.unlimited, seed: data.seed });
  for (const k of Object.keys(data)) {
    if (['buildings', 'stops', 'pop', 'clima'].includes(k)) continue;
    G[k] = data[k];
  }
  G.buildings = new Map();
  for (const b of data.buildings) {
    // ocorrências e vagas não são salvas: começa sem incêndio em andamento e com estacionamentos vazios
    if (b.st === 3) b.st = 1;
    b.occ = 0; b.vehOut = 0;
    // carros estacionados ficam salvos em G.frota (não somem ao carregar)
    G.buildings.set(b.id, b);
  }
  G.stops = new Map();
  for (const s of data.stops) G.stops.set(s.i, { i: s.i, wait: s.wait || {}, peds: [], waited: 0, served: s.served || 0 });
  Pop.load(data.pop);
  Weather.load(data.clima);
}

export const Storage = {
  async list() {
    const all = await tx('readonly', (st) => st.getAll());
    return (all || []).map((r) => ({ id: r.id, name: r.name, date: r.date, meta: r.meta })).sort((a, b) => b.date - a.date);
  },
  async save() {
    const data = serialize();
    const rec = { id: G.id, name: G.name, date: Date.now(), meta: { pop: Pop.count, money: G.money, day: G.day, region: G.region, scenario: G.scenario, mode: G.mode, bld: G.buildings.size }, data };
    await tx('readwrite', (st) => st.put(rec));
    localStorage.setItem('brasil-city-ultima', G.id);
    return rec;
  },
  async load(id) {
    const rec = await tx('readonly', (st) => st.get(id));
    if (!rec) throw new Error('Cidade não encontrada');
    deserialize(rec.data);
    localStorage.setItem('brasil-city-ultima', id);
    return rec;
  },
  async rename(id, name) {
    const rec = await tx('readonly', (st) => st.get(id));
    if (!rec) return;
    rec.name = name; rec.data.name = name;
    await tx('readwrite', (st) => st.put(rec));
  },
  async remove(id) {
    await tx('readwrite', (st) => st.delete(id));
    if (localStorage.getItem('brasil-city-ultima') === id) localStorage.removeItem('brasil-city-ultima');
  },
  last() { try { return localStorage.getItem('brasil-city-ultima'); } catch (_) { return null; } }
};
