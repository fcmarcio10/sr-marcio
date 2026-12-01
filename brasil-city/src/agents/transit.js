import { TILE } from '../core/config.js';
// Transporte público: pontos de ônibus, linhas criadas pelo jogador, ônibus que param em cada ponto,
// passageiros que esperam, embarcam e desembarcam.
import { GRID } from '../core/config.js';
import { G, cx, cz } from '../core/state.js';
import { findPath } from '../roads/pathfinding.js';
import { Roads } from '../roads/roads.js';
import { Traffic, COLOR } from './traffic.js';
import { Peds } from './peds.js';
import { Bus } from '../core/util.js';

export const LINE_COLORS = ['#e53935', '#1e88e5', '#43a047', '#fb8c00', '#8e24aa', '#00897b', '#f4511e', '#3949ab', '#c0ca33', '#6d4c41'];
export const FARE = 4.5;

export const Transit = {
  stopsNear: new Map(), // id da construção -> [lotes de parada]
  ver: -1,
  addStop(i) {
    if (!G.road[i] || G.road[i] === 5 || G.stops.has(i)) return false;
    G.stops.set(i, { i, wait: {}, peds: [], waited: 0, served: 0 });
    this.ver = -1;
    Bus.emit('stops-changed');
    return true;
  },
  removeStop(i) {
    if (!G.stops.has(i)) return false;
    const s = G.stops.get(i);
    for (const p of s.peds) Peds.remove(p);
    G.stops.delete(i);
    for (const l of G.lines) { const k = l.stops.indexOf(i); if (k >= 0) l.stops.splice(k, 1); }
    this.ver = -1;
    Bus.emit('stops-changed');
    return true;
  },
  createLine(stops, nome) {
    const id = G.nextLine++;
    const l = { id, nome: nome || ('Linha ' + String(id).padStart(3, '0')), cor: LINE_COLORS[(id - 1) % LINE_COLORS.length], stops: stops.slice(), buses: Math.max(1, Math.min(6, Math.ceil(stops.length / 3))), stats: { hoje: 0, ontem: 0, total: 0 }, ok: true };
    G.lines.push(l);
    this.ver = -1;
    Bus.emit('lines-changed');
    return l;
  },
  removeLine(id) {
    const k = G.lines.findIndex((l) => l.id === id);
    if (k < 0) return;
    for (const v of Traffic.list) if (v.line === id) Traffic.finish(v, true);
    G.lines.splice(k, 1);
    this.ver = -1;
    Bus.emit('lines-changed');
  },
  // paradas a até 6 lotes de cada construção
  refresh() {
    if (this.ver === G.stops.size * 1000 + G.lines.length) return;
    this.ver = G.stops.size * 1000 + G.lines.length;
    this.stopsNear.clear();
    const stops = [...G.stops.keys()];
    for (const b of G.buildings.values()) {
      const near = [];
      for (const s of stops) {
        const d = Math.abs(s % GRID - (b.x + b.w / 2)) + Math.abs(((s / GRID) | 0) - (b.z + b.d / 2));
        if (d <= 7) near.push([s, d]);
      }
      near.sort((a, b2) => a[1] - b2[1]);
      this.stopsNear.set(b.id, near.map((q) => q[0]));
      b.busNear = near.length > 0 && G.lines.some((l) => l.stops.includes(near[0][0]));
    }
  },
  // linha que liga uma construção a outra (com paradas perto das duas)
  route(a, b) {
    this.refresh();
    const na = this.stopsNear.get(a.id), nb = this.stopsNear.get(b.id);
    if (!na || !nb || !na.length || !nb.length) return null;
    for (const l of G.lines) {
      if (!l.ok || l.stops.length < 2 || !l.buses) continue;
      const sa = na.find((s) => l.stops.includes(s)), sb = nb.find((s) => l.stops.includes(s));
      if (sa !== undefined && sb !== undefined && sa !== sb) return { line: l, from: sa, to: sb };
    }
    return null;
  },
  // passageiro (contado) esperando no ponto
  addWaiting(stop, dest, visualPed) {
    const s = G.stops.get(stop); if (!s) return false;
    s.wait[dest] = (s.wait[dest] || 0) + 1;
    if (visualPed) s.peds.push(visualPed);
    return true;
  },
  // mantém a frota de cada linha circulando
  update(simMinutes) {
    for (const l of G.lines) {
      const have = Traffic.list.filter((v) => v.line === l.id && !v.dead).length;
      l.ok = l.stops.length >= 2;
      if (!l.ok) continue;
      const want = Math.max(0, l.buses);
      if (have < want && (!l._lastSpawn || performance.now() - l._lastSpawn > 2500)) {
        // ônibus sai de uma parada diferente para espaçar
        const k = (have * Math.max(1, Math.floor(l.stops.length / Math.max(1, want)))) % l.stops.length;
        const from = l.stops[k], to = l.stops[(k + 1) % l.stops.length];
        const v = this.spawnBus(l, from, to, (k + 1) % l.stops.length);
        if (v) l._lastSpawn = performance.now();
        else l._fails = (l._fails || 0) + 1;
      }
    }
    // gente que esperou demais desiste
    for (const s of G.stops.values()) {
      s.waited += simMinutes;
      if (s.waited > 60) {
        s.waited = 0;
        for (const k of Object.keys(s.wait)) { s.wait[k] = Math.floor(s.wait[k] * 0.85); if (!s.wait[k]) delete s.wait[k]; }
      }
    }
  },
  spawnBus(l, from, to, nextIdx) {
    const path = findPath(from, to);
    if (!path || path.length < 2) { l.ok = false; return null; }
    const v = Traffic.spawn('onibus', from, to, { path, kind: 'bus', line: l.id, color: COLOR(...hexRgb(l.cor)), park: true });
    if (!v) return null;
    v.nextIdx = nextIdx; v.riders = {}; v.load = 0; v.visual = [];
    v.onStop = (bus) => this.atStop(bus, l);
    v.onArrive = () => {};
    return v;
  },
  atStop(bus, l) {
    if (!G.lines.includes(l)) return false;
    const stop = l.stops[bus.nextIdx % l.stops.length];
    const s = G.stops.get(stop);
    let off = 0, on = 0;
    if (s) {
      // desembarque
      off = bus.riders[stop] || 0; delete bus.riders[stop];
      bus.load -= off;
      const vis = bus.visual.filter((r) => r.to === stop);
      bus.visual = bus.visual.filter((r) => r.to !== stop);
      for (const r of vis) { if (r.onAlight) r.onAlight(stop); }
      // embarque de quem vai para uma parada desta linha
      const cap = 70 - bus.load;
      for (const dest of Object.keys(s.wait)) {
        const di = +dest;
        if (!l.stops.includes(di)) continue;
        const n = Math.min(s.wait[dest], cap - on);
        if (n <= 0) continue;
        s.wait[dest] -= n; if (!s.wait[dest]) delete s.wait[dest];
        bus.riders[di] = (bus.riders[di] || 0) + n;
        on += n;
        // pedestres visíveis embarcam
        const vp = s.peds.filter((p) => p.destStop === di).slice(0, n);
        for (const p of vp) { Peds.remove(p); bus.visual.push({ to: di, onAlight: p.onAlight }); }
        s.peds = s.peds.filter((p) => !vp.includes(p) && !p.dead);
      }
      // quem está visível no ponto e vai para esta linha embarca também (mesmo se a fila contada já esvaziou)
      const resto = s.peds.filter((p) => !p.dead && p.destStop !== undefined && l.stops.includes(p.destStop) && p.destStop !== stop);
      for (const p of resto) { if (on >= cap) break; Peds.remove(p); bus.visual.push({ to: p.destStop, onAlight: p.onAlight }); bus.riders[p.destStop] = (bus.riders[p.destStop] || 0) + 1; on++; }
      s.peds = s.peds.filter((p) => !p.dead);
      bus.load += on;
      s.served += on;
      l.stats.hoje += on; l.stats.total += on;
      G.stats.busRidersToday = (G.stats.busRidersToday || 0) + on;
      G.stats.fareHour = (G.stats.fareHour || 0) + on * FARE;
    }
    // próxima parada
    const ni = (bus.nextIdx + 1) % l.stops.length;
    const path = findPath(stop, l.stops[ni]);
    if (!path || path.length < 2) { l.ok = false; return false; }
    bus.path = path; bus.pi = 0; bus.nextIdx = ni;
    bus.seg = Traffic.makeSeg(bus, 0); bus.s = 0; bus.nseg = Traffic.makeSeg(bus, 1);
    bus.dwell = 3 + Math.min(8, (on + off) * 0.08);
    return true;
  },
  // tempo de uma volta completa da linha (segundos na velocidade normal), pelas ruas
  cycleMin(l) {
    const key = l.stops.join(',') + ':' + Roads.version;
    if (l._cyc && l._cyc.key === key) return l._cyc.v;
    let tiles = 0;
    for (let k = 0; k < l.stops.length; k++) { const p = findPath(l.stops[k], l.stops[(k + 1) % l.stops.length]); tiles += p ? p.length : 0; }
    const sec = tiles * TILE / 7.5 + l.stops.length * 6;
    const v = sec;
    l._cyc = { key, v };
    return v;
  },
  stopPos(i) {
    return [cx(i % GRID), cz((i / GRID) | 0)];
  }
};
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
