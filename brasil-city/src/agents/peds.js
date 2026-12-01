// Pedestres: andam pelas calçadas, atravessam nas faixas dos cruzamentos (esperando o sinal ou
// a vez), esperam ônibus nos pontos e entram nas construções de destino.
import * as THREE from 'three';
import { GRID, TILE, ROAD_TYPES, DX, DZ, OPP } from '../core/config.js';
import { G, cx, cz } from '../core/state.js';
import { conn, isIntersection, neighbor, effectiveCtrl, CTRL_SIGNAL } from '../roads/roads.js';
import { findWalkPath } from '../roads/pathfinding.js';
import { roadSurfaceH, cruzaOff } from '../roads/roadmesh.js';
import { Inter, interAt, Traffic, dirBetween } from './traffic.js';
import { GeoBuilder } from '../engine/geobuilder.js';
import { makeVCMaterial } from '../engine/materials.js';

const H = TILE / 2;

function sideOff(i) { return cruzaOff(i); }
function isStraight(i) { const m = conn(i); return m === 5 || m === 10; }
function cornerPos(i, sx, sz) {
  const x = cx(i % GRID), z = cz((i / GRID) | 0);
  const o = sideOff(i);
  const m = conn(i);
  if (m === 5) return [x + sx * o, z + sz * (H - 0.4)];
  if (m === 10) return [x + sx * (H - 0.4), z + sz * o];
  return [x + sx * o, z + sz * o];
}
// lado (braço) que separa dois cantos vizinhos
function armBetween(a, b) {
  if (a[1] === b[1]) return a[1] < 0 ? 0 : 2;   // mesmo z: cruza braço norte ou sul
  return a[0] > 0 ? 1 : 3;                       // mesmo x: cruza braço leste ou oeste
}
// menor caminho entre cantos dentro do lote; alvo = conjunto de cantos aceitos
function cornerRoute(i, from, targets, allowMid) {
  const m = conn(i);
  const inter = isIntersection(i) || (!isStraight(i) && m);
  const C = [[1, -1], [1, 1], [-1, 1], [-1, -1]];
  const key = (c) => C.findIndex((q) => q[0] === c[0] && q[1] === c[1]);
  const dist = [1e9, 1e9, 1e9, 1e9], prev = [-1, -1, -1, -1], cross = [-1, -1, -1, -1];
  const s = key(from); dist[s] = 0;
  const done = [false, false, false, false];
  for (let it = 0; it < 4; it++) {
    let u = -1;
    for (let k = 0; k < 4; k++) if (!done[k] && (u < 0 || dist[k] < dist[u])) u = k;
    if (u < 0 || dist[u] >= 1e9) break;
    done[u] = true;
    for (const nb of [(u + 1) % 4, (u + 3) % 4]) {
      const arm = armBetween(C[u], C[nb]);
      const hasArm = (m & (1 << arm)) !== 0;
      let c = 1, cr = -1;
      if (hasArm) {
        if (inter) { c = 8; cr = arm; }
        else if (allowMid) { c = 60; cr = arm; }
        else continue;
      }
      if (dist[u] + c < dist[nb]) { dist[nb] = dist[u] + c; prev[nb] = u; cross[nb] = cr; }
    }
  }
  let best = -1;
  for (const t of targets) { const k = key(t); if (dist[k] < 1e9 && (best < 0 || dist[k] < dist[best])) best = k; }
  if (best < 0) return null;
  const seq = [];
  let k = best;
  while (k !== s) { seq.push({ c: C[k], cross: cross[k] }); k = prev[k]; }
  return { end: C[best], steps: seq.reverse() };
}
function exitCorners(d, cur) {
  // cantos do lado da saída d, preferindo manter a outra coordenada
  if (d === 0) return [[cur[0], -1], [-cur[0], -1]];
  if (d === 2) return [[cur[0], 1], [-cur[0], 1]];
  if (d === 1) return [[1, cur[1]], [1, -cur[1]]];
  return [[-1, cur[1]], [-1, -cur[1]]];
}
function entryCorner(d, cur) {
  // entrando no lote vindo na direção d: mantém o lado
  if (d === 0) return [cur[0], 1];
  if (d === 2) return [cur[0], -1];
  if (d === 1) return [-1, cur[1]];
  return [1, cur[1]];
}
// lado do lote de via onde fica a construção
function doorCorner(roadTile, b, toward) {
  const rx = roadTile % GRID, rz = (roadTile / GRID) | 0;
  const bx = b.x + (b.w - 1) / 2, bz = b.z + (b.d - 1) / 2;
  const dx = bx - rx, dz = bz - rz;
  const m = conn(roadTile);
  if (m === 5 || (Math.abs(dx) >= Math.abs(dz) && m !== 10)) return [[Math.sign(dx) || 1, toward ?? 1], [Math.sign(dx) || 1, -(toward ?? 1)]];
  return [[toward ?? 1, Math.sign(dz) || 1], [-(toward ?? 1), Math.sign(dz) || 1]];
}

// Monta a lista de pontos (com travessias) para ir de uma construção a outra pelas calçadas.
// Só se atravessa a rua na faixa de pedestre dos cruzamentos: se a porta do destino fica do outro
// lado no meio da quadra, a pessoa anda até a esquina mais próxima, atravessa na faixa e volta.
export function buildWalk(fromB, fromTile, toTile, toB, toPoint, fromPoint) {
  const path = findWalkPath(fromTile, toTile, 120);
  if (!path) return null;
  let r = montaWalk(path, fromB, fromTile, toB, toPoint, fromPoint, false);
  if (r && r.falhou !== undefined) {
    const k = r.falhou;
    const desvio = ateEsquina(path[k], k > 0 ? path[k - 1] : -1);
    if (desvio) {
      const ida = desvio, volta = desvio.slice(0, -1).reverse();
      const p2 = path.slice(0, k + 1).concat(ida, volta, [path[k]]);
      r = montaWalk(p2, fromB, fromTile, toB, toPoint, fromPoint, false, k + ida.length);
    }
    if (!r || r.falhou !== undefined) r = montaWalk(path, fromB, fromTile, toB, toPoint, fromPoint, true);
  }
  return r && r.falhou === undefined ? r : null;
}
// lotes do lote i (exclusive) até o cruzamento mais próximo seguindo a rua, sem voltar por 'veio'
function ateEsquina(i, veio) {
  const m = conn(i);
  if (m !== 5 && m !== 10) return null;
  let best = null;
  for (const d of m === 5 ? [0, 2] : [1, 3]) {
    const seq = [];
    let j = i;
    for (let n = 0; n < 16; n++) {
      j = neighbor(j, d);
      if (j < 0 || !G.road[j]) break;
      seq.push(j);
      const mj = conn(j);
      // esquina com faixa: cruzamento ou curva (fim de rua não serve)
      const curva = mj !== m && [3, 6, 12, 9].includes(mj);
      if (isIntersection(j) || curva) { if (!best || seq.length < best.length) best = seq.slice(); break; }
      if (mj !== m) break;
    }
  }
  void veio;
  return best;
}
function montaWalk(path, fromB, fromTile, toB, toPoint, fromPoint, allowMid, troca = -1) {
  const pts = [], crosses = [];
  const startOpts = fromB ? doorCorner(fromTile, fromB) : [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  let cur = startOpts[0];
  if (path.length > 1) {
    const d0 = dirBetween(path[0], path[1]);
    const ex = exitCorners(d0, cur).filter((c) => startOpts.some((s) => s[0] === c[0] && s[1] === c[1]));
    if (ex.length) cur = ex[0];
  }
  // porta de origem
  if (fromPoint) pts.push([fromPoint[0], fromPoint[1], 0]);
  else if (fromB) pts.push([fromB.wx, fromB.wz, 0]);
  pts.push([...cornerPos(fromTile, cur[0], cur[1]), 0]);
  for (let k = 0; k < path.length; k++) {
    const i = path[k];
    const last = k === path.length - 1;
    let targets;
    if (!last) { targets = exitCorners(dirBetween(i, path[k + 1]), cur); if (k === troca) targets = [targets[1]]; }
    else if (toB) targets = doorCorner(i, toB, cur[1]);
    else targets = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    const r = cornerRoute(i, cur, targets, allowMid);
    if (!r) return { falhou: k };
    for (const st of r.steps) {
      if (st.cross >= 0) crosses.push({ at: pts.length - 1, tile: i, arm: st.cross, inter: isIntersection(i) });
      pts.push([...cornerPos(i, st.c[0], st.c[1]), st.cross >= 0 ? 1 : 0]);
    }
    cur = r.end;
    if (!last) {
      const d = dirBetween(i, path[k + 1]);
      cur = entryCorner(d, cur);
      pts.push([...cornerPos(path[k + 1], cur[0], cur[1]), 0]);
    }
  }
  if (toPoint) pts.push([toPoint[0], toPoint[1], 0]);
  else if (toB) pts.push([toB.wx, toB.wz, 0]);
  return { pts, crosses, tiles: path };
}

export const Peds = {
  list: [], mesh: null, settings: null, nextId: 1,
  init(scene, settings) {
    this.settings = settings;
    this.clear();
    if (this.mesh) { scene.remove(this.mesh); this.mesh.dispose(); }
    const B = new GeoBuilder();
    B.box(-0.12, 0, 0, 0.18, 0.85, 0.22, '#2c3440');
    B.box(0.12, 0, 0, 0.18, 0.85, 0.22, '#2c3440');
    B.box(0, 0.85, 0, 0.5, 0.65, 0.28, '#ffffff');
    B.box(-0.31, 0.9, 0, 0.12, 0.55, 0.14, '#ffffff');
    B.box(0.31, 0.9, 0, 0.12, 0.55, 0.14, '#ffffff');
    B.box(0, 1.52, 0, 0.26, 0.28, 0.26, '#c89270');
    B.box(0, 1.78, 0, 0.28, 0.08, 0.28, '#2a1d14');
    const g = B.build();
    const cap = 900;
    const mat = makeVCMaterial({ roughness: 0.85 });
    this.mesh = new THREE.InstancedMesh(g, mat, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
    this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.castShadow = true;
    scene.add(this.mesh);
  },
  clear() {
    for (const p of this.list) this.releaseCross(p);
    this.list = [];
  },
  spawn(walk, opts = {}) {
    if (!walk || walk.pts.length < 2) return null;
    const p = {
      id: this.nextId++, pts: walk.pts, crosses: walk.crosses, k: 1, x: walk.pts[0][0], z: walk.pts[0][1],
      sp: 1.15 + Math.random() * 0.45, color: opts.color || shirt(), wait: 0, crossing: null, phase: Math.random() * 6,
      onArrive: opts.onArrive || null, kind: opts.kind || 'walk', trip: opts.trip || null, fade: 0, hx: 0, hz: 1
    };
    this.list.push(p);
    return p;
  },
  releaseCross(p) {
    if (p.crossing) { const I = Inter.get(p.crossing.tile); if (I) I.ped[p.crossing.arm] = Math.max(0, I.ped[p.crossing.arm] - 1); p.crossing = null; }
  },
  canCross(p, c, dt) {
    if (!c.inter) {
      // fora da faixa (só no destino): espera não vir carro
      const x = cx(c.tile % GRID), z = cz((c.tile / GRID) | 0);
      for (const v of Traffic.near(x, z)) if (Math.hypot(v.x - x, v.z - z) < 24 && v.speed > 0.8) return false;
      return true;
    }
    const I = interAt(c.tile);
    p.wait += dt;
    if (p.wait > 40) return true;
    if (I.ctrl === CTRL_SIGNAL) {
      // atravessar o braço norte/sul = carros do eixo norte-sul parados
      const ax = c.arm === 0 || c.arm === 2 ? 0 : 1;
      const ok = ax === 0 ? (I.phase === 3 && I.t < 15) : (I.phase === 0 && I.t < 15);
      if (!ok) return false;
    }
    // carros dentro do cruzamento ou que já receberam a vez e estão chegando (trecho seguinte)
    for (const v of I.inside) { const s = v.seg && v.seg.i === c.tile ? v.seg : v.nseg && v.nseg.i === c.tile ? v.nseg : null; if (s && (s.inSide === c.arm || s.outSide === c.arm)) return false; }
    for (const [v, a] of I.approach) {
      if ((a.in === c.arm && a.d < 10 && a.sp > 0.6) || (a.out === c.arm && a.d < 6 && a.sp > 1)) return false;
      // sem semáforo: carro parado esperando há mais de 3 s na faixa tem a vez (o pedestre aguarda ele passar)
      if (I.ctrl !== CTRL_SIGNAL && (a.in === c.arm || a.out === c.arm) && a.d < 5 && a.sp < 0.6 && Traffic.clock - a.since > 3 && p.wait < 25) return false;
      void v;
    }
    return true;
  },
  update(dt) {
    for (const p of this.list) {
      if (p.dead) continue;
      p.phase += dt * p.sp * 5;
      if (p.state === 'stop') { p.stopT = (p.stopT || 0) + dt; continue; }
      if (p.state === 'in') { p.fade += dt * 1.5; if (p.fade >= 1) { p.dead = true; if (p.onArrive) p.onArrive(p); } continue; }
      const tgt = p.pts[p.k];
      if (!tgt) { p.state = 'in'; continue; }
      // travessia: espera a vez antes de sair do canto
      const c = p.crosses.find((q) => q.at === p.k - 1 && !q.done);
      if (c && !p.crossing) {
        if (!this.canCross(p, c, dt)) { p.waiting = true; continue; }
        p.waiting = false; p.wait = 0;
        c.done = true;
        if (c.inter) { const I = interAt(c.tile); I.ped[c.arm]++; p.crossing = c; }
      }
      const dx = tgt[0] - p.x, dz = tgt[1] - p.z;
      const d = Math.hypot(dx, dz);
      const sp = p.sp * (p.crossing ? 1.35 : 1);
      if (d < sp * dt + 0.01) {
        p.x = tgt[0]; p.z = tgt[1];
        if (p.crossing) this.releaseCross(p);
        p.k++;
        if (p.k >= p.pts.length) {
          if (p.kind === 'tostop') { p.state = 'stop'; if (p.onArrive) p.onArrive(p); }
          else p.state = 'in';
        }
      } else {
        p.x += dx / d * sp * dt; p.z += dz / d * sp * dt;
        p.hx = dx / d; p.hz = dz / d;
      }
    }
    this.list = this.list.filter((p) => !p.dead);
  },
  remove(p) { this.releaseCross(p); p.dead = true; },
  render(camPos) {
    const m = this.mesh;
    let k = 0;
    const cap = m.instanceMatrix.count;
    const d2 = (this.settings.lodDist * 1.1) ** 2;
    for (const p of this.list) {
      if (k >= cap) break;
      const dx = p.x - camPos.x, dz = p.z - camPos.z;
      if (dx * dx + dz * dz > d2) continue;
      const walking = !p.waiting && p.state !== 'stop';
      const bob = walking ? Math.abs(Math.sin(p.phase)) * 0.06 : 0;
      const y = roadSurfaceH(p.x, p.z) + (G.road[tileOf(p.x, p.z)] ? 0.2 : 0.05) + bob;
      _o.position.set(p.x, y, p.z);
      _o.rotation.set(0, Math.atan2(p.hx, p.hz), walking ? Math.sin(p.phase) * 0.05 : 0);
      const s = p.state === 'in' ? Math.max(0.01, 1 - p.fade) : 1;
      _o.scale.set(s, s, s);
      _o.updateMatrix();
      m.setMatrixAt(k, _o.matrix);
      m.setColorAt(k, p.color);
      k++;
    }
    m.count = k;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
};
const _o = new THREE.Object3D();
function tileOf(x, z) { const h = GRID * TILE / 2; return Math.floor((z + h) / TILE) * GRID + Math.floor((x + h) / TILE); }
const SHIRTS = [[0.9, 0.9, 0.9], [0.85, 0.2, 0.2], [0.2, 0.45, 0.85], [0.95, 0.8, 0.2], [0.2, 0.6, 0.3], [0.1, 0.1, 0.1], [0.95, 0.5, 0.6], [0.5, 0.3, 0.7], [0.95, 0.55, 0.15], [0.3, 0.7, 0.8]];
function shirt() { const c = SHIRTS[Math.floor(Math.random() * SHIRTS.length)]; return new THREE.Color(c[0], c[1], c[2]); }
export { OPP, DX, DZ, effectiveCtrl };
