// Trânsito: cada veículo tem destino e rota (A*), anda na faixa certa (mão inglesa não: mão direita),
// mantém distância, respeita semáforo, PARE, rotatória, faixa de pedestre e não fecha o cruzamento.
import * as THREE from 'three';
import { GRID, TILE, ROAD_TYPES, DX, DZ, OPP } from '../core/config.js';
import { G, cx, cz } from '../core/state.js';
import { Roads, conn, oneWay, isIntersection, effectiveCtrl, CTRL_SIGNAL, CTRL_STOP, CTRL_ROUND, hasBump, smartSignal, neighbor } from '../roads/roads.js';
import { findPath, Net } from '../roads/pathfinding.js';
import { roadSurfaceH } from '../roads/roadmesh.js';
import { VTYPES, WHEELS, buildVehicleGeometry, buildWheelGeometry } from './vehmodels.js';
import { makeVCMaterial, makeCarMaterial, makeTexCarMaterial } from '../engine/materials.js';
import { Modelos } from '../assets/modelos.js';
import { Weather } from '../env/weather.js';
import { U } from '../engine/materials.js';

const H = TILE / 2;
// modelos prontos (Kenney Car Kit, CC0) de cada tipo; a moto e o ônibus continuam desenhados no código
const MODEL_OF = {
  popular: ['hatchback_sports', 'sedan', 'sedan_sports'], sedan: ['sedan', 'sedan_sports', 'taxi'], suv: ['suv', 'suv_luxury'],
  picape: ['truck', 'truck_flat'], van: ['van'], entrega: ['delivery_van', 'delivery_flat'], caminhao: ['delivery_van'],
  policia: ['police_car'], ambulancia: ['ambulance'], bombeiros: ['firetruck'], lixo: ['garbage_truck']
};
const PAINT = { popular: 1, sedan: 1, suv: 1, picape: 1, van: 1, entrega: 1 };
// proporção altura/largura (os modelos prontos são mais "gordinhos"; esticamos para o tamanho real)
const ALT = { caminhao: 1.25, entrega: 1.1, lixo: 1.1, bombeiros: 1.05, ambulancia: 1.05 };
const ANG = [-Math.PI / 2, 0, Math.PI / 2, Math.PI]; // ângulo de cada lado (x,z)

export function dirBetween(a, b) {
  const d = b - a;
  return d === -GRID ? 0 : d === 1 ? 1 : d === GRID ? 2 : d === -1 ? 3 : -1;
}
function laneOffsets(i) {
  const T = ROAD_TYPES[G.road[i]];
  if (!T) return [1.75];
  const ow = oneWay(i) && !isIntersection(i);
  if (!ow) return T.lanes;
  const l = T.lanes.map((v) => -v).reverse();
  return [...l, ...T.lanes];
}
// ponto na borda do lote, deslocado para a direita de quem anda na direção 'hd'
function edgePt(i, side, off, hd) {
  const x = cx(i % GRID), z = cz((i / GRID) | 0);
  const rx = -DZ[hd], rz = DX[hd];
  return [x + DX[side] * H + rx * off, z + DZ[side] * H + rz * off];
}
function centerPt(i, off, hd) {
  const x = cx(i % GRID), z = cz((i / GRID) | 0);
  return [x - DZ[hd] * off, z + DX[hd] * off];
}
function bez(p0, p1, p2, p3, n) {
  const pts = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n, u = 1 - t;
    pts.push([u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]);
  }
  return pts;
}
function mkSeg(pts, extra) {
  const n = pts.length;
  const P = new Float32Array(n * 2), cum = new Float32Array(n);
  for (let k = 0; k < n; k++) { P[k * 2] = pts[k][0]; P[k * 2 + 1] = pts[k][1]; if (k) cum[k] = cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); }
  return Object.assign({ P, cum, len: cum[n - 1] || 0.01 }, extra);
}
function segAt(seg, s, out) {
  const { P, cum } = seg;
  const n = cum.length;
  if (s <= 0) { out[0] = P[0]; out[1] = P[1]; out[2] = P[2] - P[0]; out[3] = P[3] - P[1]; }
  else if (s >= seg.len) { out[0] = P[(n - 1) * 2]; out[1] = P[(n - 1) * 2 + 1]; out[2] = P[(n - 1) * 2] - P[(n - 2) * 2]; out[3] = P[(n - 1) * 2 + 1] - P[(n - 2) * 2 + 1]; }
  else {
    let k = 1; while (k < n - 1 && cum[k] < s) k++;
    const t = (s - cum[k - 1]) / Math.max(1e-6, cum[k] - cum[k - 1]);
    out[0] = P[(k - 1) * 2] + (P[k * 2] - P[(k - 1) * 2]) * t;
    out[1] = P[(k - 1) * 2 + 1] + (P[k * 2 + 1] - P[(k - 1) * 2 + 1]) * t;
    out[2] = P[k * 2] - P[(k - 1) * 2]; out[3] = P[k * 2 + 1] - P[(k - 1) * 2 + 1];
  }
  const L = Math.hypot(out[2], out[3]) || 1; out[2] /= L; out[3] /= L;
  return out;
}

// Raio da rotatória para um cruzamento
function roundRadius(i) {
  let A = ROAD_TYPES[G.road[i]].asphalt;
  const m = conn(i);
  for (let d = 0; d < 4; d++) if (m & (1 << d)) A = Math.max(A, ROAD_TYPES[G.road[neighbor(i, d)]].asphalt);
  const am = A / 2;
  const ri = Math.max(2.2, am - 4.2);
  return ri + 1.8;
}

// Monta o trajeto dentro de um lote
function buildSeg(i, inSide, outSide, offIn, offOut, opts = {}) {
  const ctrl = isIntersection(i) ? effectiveCtrl(i) : -1;
  if (inSide < 0) {
    // começando no lote (saindo da garagem): do centro até a borda
    const hd = outSide;
    const a = centerPt(i, offOut, hd), b = edgePt(i, outSide, offOut, hd);
    return mkSeg([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b], { i, inSide, outSide, start: true });
  }
  const hin = OPP[inSide];
  if (outSide < 0) {
    // chegando: da borda até o meio, encostando no meio-fio
    const a = edgePt(i, inSide, offIn, hin);
    const T = ROAD_TYPES[G.road[i]];
    const curb = opts.park ? Math.max(offIn, T.asphalt / 2 - 1.1) : offIn;
    const b = centerPt(i, curb, hin);
    const m = [(a[0] + b[0]) / 2 + (-DZ[hin]) * (curb - offIn) * 0.2, (a[1] + b[1]) / 2 + DX[hin] * (curb - offIn) * 0.2];
    return mkSeg(bez(a, m, m, b, 6), { i, inSide, outSide, end: true });
  }
  const p0 = edgePt(i, inSide, offIn, hin), p3 = edgePt(i, outSide, offOut, outSide);
  if (ctrl === CTRL_ROUND) {
    const rr = roundRadius(i);
    const ox = cx(i % GRID), oz = cz((i / GRID) | 0);
    const tIn = ANG[inSide] - 0.42, tOut = ANG[outSide] + 0.42;
    let span = tIn - tOut;
    while (span <= 0.2) span += Math.PI * 2;
    const pts = [p0];
    const r0 = [ox + Math.cos(tIn) * rr, oz + Math.sin(tIn) * rr];
    pts.push([(p0[0] + r0[0]) / 2, (p0[1] + r0[1]) / 2]);
    const n = Math.max(4, Math.round(span / 0.25));
    for (let k = 0; k <= n; k++) { const t = tIn - span * k / n; pts.push([ox + Math.cos(t) * rr, oz + Math.sin(t) * rr]); }
    const r1 = pts[pts.length - 1];
    pts.push([(p3[0] + r1[0]) / 2, (p3[1] + r1[1]) / 2]);
    pts.push(p3);
    return mkSeg(pts, { i, inSide, outSide, inter: true, round: true, tIn });
  }
  const hx0 = DX[hin], hz0 = DZ[hin], hx1 = DX[outSide], hz1 = DZ[outSide];
  if (outSide === inSide) {
    // retorno (beco sem saída)
    const k = 6.5;
    return mkSeg(bez(p0, [p0[0] + hx0 * k, p0[1] + hz0 * k], [p3[0] - hx1 * k, p3[1] - hz1 * k], p3, 10), { i, inSide, outSide, inter: ctrl >= 0, uturn: true });
  }
  if (outSide === hin) {
    return mkSeg([p0, [(p0[0] + p3[0]) / 2, (p0[1] + p3[1]) / 2], p3], { i, inSide, outSide, inter: ctrl >= 0, straight: true });
  }
  const dist = Math.hypot(p3[0] - p0[0], p3[1] - p0[1]);
  const k = dist * 0.42;
  return mkSeg(bez(p0, [p0[0] + hx0 * k, p0[1] + hz0 * k], [p3[0] - hx1 * k, p3[1] - hz1 * k], p3, 8), { i, inSide, outSide, inter: ctrl >= 0, turn: true });
}

// ---------- tabela de conflitos entre movimentos num cruzamento ----------
const CONF = new Uint8Array(4 * 4 * 4 * 4);
(function buildConf() {
  const segs = [];
  const C0 = [0, 0];
  const ept = (side, off, hd) => [C0[0] + DX[side] * H + (-DZ[hd]) * off, C0[1] + DZ[side] * H + DX[hd] * off];
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
    const hin = OPP[a];
    const p0 = ept(a, 1.9, hin), p3 = ept(b, 1.9, b);
    let pts;
    if (a === b) pts = bez(p0, [p0[0] + DX[hin] * 6, p0[1] + DZ[hin] * 6], [p3[0] - DX[b] * 6, p3[1] - DZ[b] * 6], p3, 14);
    else { const k = Math.hypot(p3[0] - p0[0], p3[1] - p0[1]) * 0.42; pts = bez(p0, [p0[0] + DX[hin] * k, p0[1] + DZ[hin] * k], [p3[0] - DX[b] * k, p3[1] - DZ[b] * k], p3, 14); }
    segs[a * 4 + b] = pts;
  }
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) for (let c = 0; c < 4; c++) for (let d = 0; d < 4; d++) {
    let conf = 0;
    if (a === c) conf = 0;
    else if (b === d) conf = 1;
    else {
      const p = segs[a * 4 + b], q = segs[c * 4 + d];
      for (const u of p) { for (const v of q) { if (Math.hypot(u[0] - v[0], u[1] - v[1]) < 2.3) { conf = 1; break; } } if (conf) break; }
    }
    CONF[((a * 4 + b) * 4 + c) * 4 + d] = conf;
  }
})();
const conflicts = (a, b, c, d) => CONF[((a * 4 + b) * 4 + c) * 4 + d] === 1;

// ---------- cruzamentos e semáforos ----------
export const Inter = new Map();
let interVer = -1;
export function interAt(i) {
  if (interVer !== Roads.version) {
    // recria só os que mudaram
    for (const [k, I] of Inter) if (!isIntersection(k)) Inter.delete(k);
    for (const I of Inter.values()) { I.ctrl = effectiveCtrl(I.i); I.arms = conn(I.i); I.major = majorSides(I.i); }
    interVer = Roads.version;
  }
  let I = Inter.get(i);
  if (!I) {
    I = { i, ctrl: effectiveCtrl(i), arms: conn(i), major: majorSides(i), phase: (i * 7) % 6, t: (i % 13), inside: new Set(), approach: new Map(), ped: [0, 0, 0, 0], q: [0, 0, 0, 0] };
    Inter.set(i, I);
  }
  return I;
}
function majorSides(i) {
  const m = conn(i);
  let mx = 0, mn = 9;
  const cls = [0, 0, 0, 0];
  for (let d = 0; d < 4; d++) if (m & (1 << d)) { cls[d] = ROAD_TYPES[G.road[neighbor(i, d)]].cls; mx = Math.max(mx, cls[d]); mn = Math.min(mn, cls[d]); }
  if (mx === mn) {
    // mesma categoria: quem segue reto na via mais comprida tem preferência (eixo com 2 braços)
    const ns = (m & 1) && (m & 4), ew = (m & 2) && (m & 8);
    if (ns && !ew) return [true, false, true, false];
    if (ew && !ns) return [false, true, false, true];
    return [false, false, false, false];
  }
  return cls.map((c) => c === mx);
}
const PH_DUR = [20, 3, 1.5, 20, 3, 1.5];
export function updateSignals(dt) {
  for (const I of Inter.values()) {
    if (I.ctrl !== CTRL_SIGNAL) continue;
    I.t += dt;
    const smart = smartSignal(I.i);
    let dur = PH_DUR[I.phase];
    if (smart && (I.phase === 0 || I.phase === 3)) {
      const mine = I.phase === 0 ? I.q[0] + I.q[2] : I.q[1] + I.q[3];
      const other = I.phase === 0 ? I.q[1] + I.q[3] : I.q[0] + I.q[2];
      if (I.t > 7 && other > 0 && mine === 0) dur = 0;
      else if (I.t > 7 && other > mine * 1.5) dur = Math.min(dur, I.t);
      else dur = other === 0 ? 1e9 : 35;
    }
    if (I.t >= dur) { I.t = 0; I.phase = (I.phase + 1) % 6; }
    I.q[0] = I.q[1] = I.q[2] = I.q[3] = 0;
  }
}
export function signalState(I, side) {
  // 0 vermelho, 1 amarelo, 2 verde
  const ax = side === 0 || side === 2 ? 0 : 1;
  const ph = I.phase;
  if (ax === 0) return ph === 0 ? 2 : ph === 1 ? 1 : 0;
  return ph === 3 ? 2 : ph === 4 ? 1 : 0;
}

// ---------- veículos ----------
export const Traffic = {
  list: [], nextId: 1, grid: new Map(), meshes: {}, glow: null, scene: null, settings: null,
  stats: { spawned: 0, arrived: 0, despawnedStuck: 0, rerouted: 0, totalTime: 0, freeTime: 0 },
  flowAcc: new Float32Array(GRID * GRID), speedAcc: new Float32Array(GRID * GRID), speedCnt: new Float32Array(GRID * GRID),
  init(scene, settings) {
    this.scene = scene; this.settings = settings;
    this.clear();
    for (const m of Object.values(this.meshes)) { scene.remove(m); m.dispose(); }
    this.meshes = {};
    if (this.glow) { scene.remove(this.glow); scene.remove(this.cones); }
    if (this.wheelMesh) { scene.remove(this.wheelMesh); this.wheelMesh.dispose(); }
    this.meshes = {};
    this.stats = { spawned: 0, arrived: 0, despawnedStuck: 0, rerouted: 0, totalTime: 0, freeTime: 0 };
    const mat = makeCarMaterial();
    this.gInfo = {};
    for (const t of Object.keys(VTYPES)) {
      const cap = t === 'popular' || t === 'sedan' ? 400 : t === 'onibus' ? 120 : 160;
      const glb = Modelos.ok ? (MODEL_OF[t] || []).filter((n) => Modelos.has(n)) : [];
      if (glb.length) {
        const tmat = this.tmat || (this.tmat = makeTexCarMaterial(Modelos.tex));
        for (const n of glb) {
          const key = 'g:' + n + ':' + t;
          if (this.meshes[key]) continue;
          const d = Modelos.get(n), VT = VTYPES[t];
          const sz = VT.len / d.size.z, sx = VT.w / d.size.x * 1.04, sy = sx * (ALT[t] || 0.97);
          const g = d.body.clone(); g.translate(0, -d.min.y, 0); g.scale(sx, sy, sz);
          const c2 = Math.round(cap / glb.length) + 40;
          const m = new THREE.InstancedMesh(g, tmat, c2);
          m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          const hue = new THREE.InstancedBufferAttribute(new Float32Array(c2), 1); hue.setUsage(THREE.DynamicDrawUsage);
          g.setAttribute('aHue', hue); m.userData.hue = hue;
          m.count = 0; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true;
          scene.add(m);
          this.meshes[key] = m;
          this.gInfo[key] = { sx, sy, sz, wheels: d.wheels.map((w) => ({ x: w.x * sx, y: (w.y - d.min.y) * sy, z: w.z * sz, r: w.r * sy, left: w.left })) };
        }
        continue;
      }
      const g = buildVehicleGeometry(t);
      const m = new THREE.InstancedMesh(g, mat, cap);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
      m.count = 0; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = false;
      scene.add(m);
      this.meshes[t] = m;
    }
    // rodas dos modelos prontos (uma roda de referência, com a textura deles)
    if (this.gWheel) { scene.remove(this.gWheel); this.gWheel.dispose(); this.gWheel = null; }
    if (Modelos.ok && Modelos.wheelGeo) {
      const gw = new THREE.InstancedMesh(Modelos.wheelGeo, this.wmat || (this.wmat = makeTexCarMaterial(Modelos.tex)), 6000);
      gw.geometry.setAttribute('aHue', new THREE.InstancedBufferAttribute(new Float32Array(6000), 1));
      gw.instanceMatrix.setUsage(THREE.DynamicDrawUsage); gw.count = 0; gw.frustumCulled = false; gw.castShadow = false;
      scene.add(gw); this.gWheel = gw;
    }
    // rodas separadas, que giram conforme o carro anda
    const wm = new THREE.InstancedMesh(buildWheelGeometry(), makeVCMaterial({ roughness: 0.7, metalness: 0.2 }), 5200);
    wm.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    wm.count = 0; wm.frustumCulled = false; wm.castShadow = false;
    scene.add(wm); this.wheelMesh = wm;
    // luzes (faróis, lanternas, sirenes) e manchas de farol no chão à noite
    const lg = new THREE.PlaneGeometry(1, 1); lg.rotateX(-Math.PI / 2);
    const lm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    this.glow = new THREE.InstancedMesh(lg, lm, 2400);
    this.glow.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(2400 * 3), 3);
    this.glow.count = 0; this.glow.frustumCulled = false; this.glow.renderOrder = 5;
    scene.add(this.glow);
    const cone = new THREE.PlaneGeometry(1, 1); cone.rotateX(-Math.PI / 2); cone.translate(0, 0, 0.5);
    const tex = coneTexture();
    const cm = new THREE.MeshBasicMaterial({ map: tex, color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    this.cones = new THREE.InstancedMesh(cone, cm, 800);
    this.cones.count = 0; this.cones.frustumCulled = false; this.cones.renderOrder = 4;
    scene.add(this.cones);
  },
  clear() {
    for (const v of this.list) this.release(v, true);
    this.list = []; Inter.clear(); interVer = -1; this.grid.clear();
  },
  // cria um veículo com rota de 'from' (lote de via) até 'to'
  // escolhe a faixa mais livre à frente (com folga: só troca se valer a pena e se a faixa do lado estiver vazia)
  freeLane(v, path, k, n, cur) {
    if (v.speed < 3 || v.type === 'onibus' || v.type === 'caminhao' || v.type === 'lixo' || v.siren) return cur;
    if ((this.clock || 0) - (v.lastChg ?? -99) < 8) return cur;
    // perto de cruzamento não troca (ali a faixa é escolhida pela conversão)
    for (let q = k + 1; q <= Math.min(path.length - 1, k + 3); q++) if (isIntersection(path[q])) return cur;
    if (k + 3 >= path.length) return cur;
    const score = new Float32Array(n);
    const hx = v.hx, hz = v.hz;
    for (let q = k + 1; q <= Math.min(path.length - 1, k + 3); q++) {
      const l = this.grid.get(path[q]);
      if (!l) continue;
      for (const o of l) {
        if (o === v || o.dead || o.lane >= n || o.hx * hx + o.hz * hz < 0.7) continue;
        score[o.lane] += o.speed < 2 ? 3 : o.speed < v.speed * 0.6 ? 2 : 0.4;
      }
    }
    let best = cur;
    for (let a = 0; a < n; a++) if (score[a] < score[best] - 2.9 && score[a] < 1) best = a;
    if (best === cur) return cur;
    // tem alguém na faixa de destino ao lado ou logo atrás? então espera
    for (const t of [path[k], path[k + 1]]) {
      const l = this.grid.get(t);
      if (!l) continue;
      for (const o of l) if (o !== v && !o.dead && o.lane === best && o.hx * hx + o.hz * hz > 0.7 && Math.hypot(o.x - v.x, o.z - v.z) < 22) return cur;
    }
    v.lastChg = this.clock || 0;
    return best;
  },
  // qual modelo pronto usar para um tipo (varia pelo número do veículo)
  modelKey(type, id) {
    const list = (MODEL_OF[type] || []).filter((n) => this.meshes['g:' + n + ':' + type]);
    if (!list.length) return type;
    return 'g:' + list[(id * 7 + 3) % list.length] + ':' + type;
  },
  spawn(type, from, to, opts = {}) {
    if (from < 0 || to < 0 || from === to) return null;
    let path = opts.path || findPath(from, to);
    if (!path || path.length < 2) return null;
    const VT = VTYPES[type];
    const v = {
      id: this.nextId++, type, len: VT.len, wid: VT.w, VT, path, pi: 0, s: 0, speed: 0,
      x: 0, z: 0, hx: 0, hz: 1, y: 0, lane: 0, off: 0, seg: null, nseg: null,
      wait: 0, stuck: 0, granted: -1, color: opts.color || randomCarColor(), trip: opts.trip || null,
      kind: opts.kind || 'car', onArrive: opts.onArrive || null, onStop: opts.onStop || null, siren: !!opts.siren,
      park: opts.park !== false, fade: 1, t0: performance.now(), free: 0, born: G.minute, stopWait: 0, roundEnter: 0, mission: opts.mission || null, line: opts.line || null, passengers: opts.passengers || 0,
      drv: 0.9 + Math.random() * 0.18, odo: 0, brake: 0, pitch: 0
    };
    v.mk = this.modelKey(type, v.id);
    v.hue = PAINT[type] && !(v.mk === 'g:taxi') ? 0.02 + Math.random() * 0.97 : 0;
    // não nasce em cima de outro
    const firstSeg = this.makeSeg(v, 0);
    const p = segAt(firstSeg, 0, [0, 0, 0, 0]);
    for (const o of this.near(p[0], p[1])) if (Math.hypot(o.x - p[0], o.z - p[1]) < 6) return null;
    v.seg = firstSeg; v.nseg = this.makeSeg(v, 1);
    this.place(v);
    this.list.push(v);
    this.stats.spawned++;
    return v;
  },
  // trajeto do trecho k do caminho
  makeSeg(v, k) {
    const path = v.path;
    if (k >= path.length) return null;
    const i = path[k];
    const inSide = k > 0 ? OPP[dirBetween(path[k - 1], i)] : -1;
    const outSide = k < path.length - 1 ? dirBetween(i, path[k + 1]) : -1;
    // faixa: escolhe pela manobra no próximo cruzamento
    let offIn = v.off;
    let offOut;
    if (outSide >= 0) {
      const nxt = path[k + 1];
      const lanes = laneOffsets(isIntersection(i) ? nxt : i);
      let idx2 = Math.min(v.lane, lanes.length - 1);
      // olha a próxima manobra
      const k2 = k + 1;
      if (k2 < path.length - 1 && isIntersection(path[k2]) && !isIntersection(i)) {
        const dIn = dirBetween(i, path[k2]), dOut = dirBetween(path[k2], path[k2 + 1]);
        if (dOut === (dIn + 1) % 4) idx2 = lanes.length - 1;
        else if (dOut === (dIn + 3) % 4 || dOut === OPP[dIn]) idx2 = 0;
        else idx2 = lanes.length > 1 ? ((v.id + k) % 2 ? lanes.length - 1 : lanes.length - 2) : 0;
      } else if (lanes.length > 1 && k2 >= path.length - 1) idx2 = lanes.length - 1;
      else if (lanes.length > 1 && !isIntersection(i) && !isIntersection(nxt)) {
        // ultrapassagem: se a faixa da frente está lenta ou parada e a outra está livre, troca de faixa
        const best = this.freeLane(v, path, k, lanes.length, idx2);
        if (best !== idx2) { v.sigSide = best > idx2 ? 1 : -1; v.sigUntil = (this.clock || 0) + 3.2; idx2 = best; this.stats.lanechg = (this.stats.lanechg || 0) + 1; }
      }
      idx2 = Math.max(0, Math.min(lanes.length - 1, idx2));
      v.lane = idx2;
      offOut = lanes[idx2];
      if (inSide < 0) offIn = offOut;
    } else offOut = offIn;
    if (inSide >= 0 && k === 0) offIn = offOut;
    const seg = buildSeg(i, inSide, outSide, offIn, offOut, { park: v.park });
    seg.offOut = offOut;
    v.off = offOut;
    return seg;
  },
  place(v) {
    const p = segAt(v.seg, v.s, _p);
    v.x = p[0]; v.z = p[1]; v.hx = p[2]; v.hz = p[3];
  },
  near(x, z) {
    const tx = Math.floor((x + G_HALF()) / TILE), tz = Math.floor((z + G_HALF()) / TILE);
    const out = [];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const l = this.grid.get((tz + b) * GRID + (tx + a));
      if (l) for (const o of l) out.push(o);
    }
    return out;
  },
  release(v, silent) {
    if (v.granted >= 0) { const I = Inter.get(v.granted); if (I) { I.inside.delete(v); I.approach.delete(v); } }
    if (v.reqI >= 0) { const I = Inter.get(v.reqI); if (I) I.approach.delete(v); }
    v.dead = true;
    if (!silent && v.onRelease) v.onRelease(v);
  },
  update(dt) {
    if (!this.list.length) return;
    // grade espacial
    this.grid.clear();
    const half = G_HALF();
    for (const v of this.list) {
      const k = Math.floor((v.z + half) / TILE) * GRID + Math.floor((v.x + half) / TILE);
      let l = this.grid.get(k); if (!l) { l = []; this.grid.set(k, l); } l.push(v);
    }
    const sub = Math.max(1, Math.ceil(dt / 0.05));
    const h = dt / sub;
    for (let s = 0; s < sub; s++) { this.clock = (this.clock || 0) + h; for (const v of this.list) if (!v.dead) this.step(v, h); }
    this.list = this.list.filter((v) => !v.dead);
  },
  // distância livre à frente (outros veículos), olhando o trajeto atual e o próximo
  gapAhead(v, look) {
    const cand = this.near(v.x, v.z);
    if (v.seg && v.nseg) { const e = segAt(v.nseg, Math.min(v.nseg.len, 6), _q); for (const o of this.near(e[0], e[1])) cand.push(o); }
    let gap = 1e9;
    v.blocker = null;
    if (cand.length <= 1) return gap;
    const step = 2.2;
    for (let d = step; d <= look; d += step) {
      let ss = v.s + d, sg = v.seg;
      if (ss > sg.len) { ss -= sg.len; sg = v.nseg; if (!sg) break; if (ss > sg.len) ss = sg.len; }
      const p = segAt(sg, ss, _q);
      for (const o of cand) {
        if (o === v || o.dead) continue;
        // dois se bloqueando (fusão de faixas): quem chegou primeiro passa
        if (o.blocker === v && v.id < o.id) continue;
        // distância do ponto até o corpo do outro veículo
        const hl = o.len / 2;
        const ax = o.x - o.hx * hl, az = o.z - o.hz * hl;
        const t = Math.max(0, Math.min(o.len, (p[0] - ax) * o.hx + (p[1] - az) * o.hz));
        const qx = ax + o.hx * t, qz = az + o.hz * t;
        const dd = Math.hypot(p[0] - qx, p[1] - qz);
        const lim = (o.wid + v.wid) * 0.34 + 0.25;
        if (dd < lim) {
          // ignora quem vem de frente na outra mão (já está ao lado)
          if (o.hx * p[2] + o.hz * p[3] < -0.7 && dd > 0.9) continue;
          const g = d - v.len / 2 - 0.6;
          if (g < gap) { gap = g; v.blocker = o; }
        }
      }
      if (gap < 1e8) break;
    }
    return gap;
  },
  step(v, dt) {
    if (v.parking) {
      v.fade -= dt * 0.9; v.speed = 0;
      if (v.fade <= 0) { this.finish(v); }
      return;
    }
    if (v.dwell > 0) { v.dwell -= dt; if (v.dwell <= 0 && v.onDwellEnd) v.onDwellEnd(v); return; }
    const seg = v.seg;
    const i = seg.i;
    const T = ROAD_TYPES[G.road[i]];
    if (!T) { this.reroute(v, true); return; }
    const wet = Weather.wet, rain = Weather.rain;
    let vmax = T.speed / 3.6 * v.VT.speedK * (v.siren ? 1.25 : v.drv || 1) * (1 - 0.22 * wet - 0.08 * rain) * (Weather.fog > 0.6 ? 0.85 : 1);
    if (seg.turn || seg.uturn) vmax = Math.min(vmax, seg.uturn ? 3.5 : 6.5);
    if (seg.round) vmax = Math.min(vmax, 6.5);
    if (hasBump(i)) vmax = Math.min(vmax, 3.2);
    if (v.nseg && (v.nseg.turn || v.nseg.round || v.nseg.uturn)) {
      const rem = seg.len - v.s;
      const lim = (v.nseg.uturn ? 3.5 : 6.5);
      vmax = Math.min(vmax, Math.sqrt(lim * lim + 2 * 3.0 * Math.max(0, rem)));
    }
    if (v.nseg && v.nseg.end) {
      const rem = seg.len - v.s + v.nseg.len;
      vmax = Math.min(vmax, Math.sqrt(4 + 2 * 2.5 * rem));
    }
    if (!(v.nseg && v.nseg.inter && v.granted !== v.nseg.i)) v.why = '';
    // obstáculos: veículos à frente
    const look = Math.max(8, v.speed * v.speed / 8 + 10) * (1 + wet * 0.4);
    let gap = this.gapAhead(v, look);
    // cruzamento à frente: pede passagem antes de entrar (só quem está na frente da fila)
    const remSeg = seg.len - v.s;
    if (v.nseg && v.nseg.inter) {
      const I = interAt(v.nseg.i);
      const stopD = remSeg - v.len / 2 + 0.6;
      const queued = v.blocker && v.blocker.seg && v.blocker.seg.i === seg.i && gap < stopD;
      if (v.granted === v.nseg.i) {
        // tem passagem mas ainda não entrou: devolve se ficou preso na fila
        if (queued && v.speed < 0.5) { v.holdT = (v.holdT || 0) + dt; if (v.holdT > 0.8) { I.inside.delete(v); v.granted = -1; v.holdT = 0; } }
        else v.holdT = 0;
      }
      if (v.granted !== v.nseg.i) {
        const brakeD = v.speed * v.speed / (2 * 4.5) + 4;
        if (stopD < brakeD + 8) {
          const prev = I.approach.get(v);
          I.approach.set(v, { in: v.nseg.inSide, out: v.nseg.outSide, d: stopD, sp: v.speed, since: prev ? prev.since : this.clock });
          v.reqI = I.i;
          if (I.ctrl === CTRL_SIGNAL) I.q[v.nseg.inSide] += 1;
          if (v.speed < 0.4 && stopD < 3.5) v.stopWait += dt;
          if (!queued && stopD < brakeD + 2.5 && this.canEnter(v, I, v.nseg.inSide, v.nseg.outSide, stopD)) {
            v.why = '';
            v.granted = I.i; I.inside.add(v); I.approach.delete(v); v.reqI = -1; v.stopWait = 0; v.holdT = 0;
          } else gap = Math.min(gap, stopD);
        }
      }
    }
    // velocidade desejada
    // distância de segurança cresce com a velocidade e com o chão molhado; freia de forma progressiva
    const s0 = 1.2 + v.speed * (0.35 + wet * 0.35);
    const dec = 4.0 * (1 - wet * 0.3);
    let want = Math.min(vmax, Math.sqrt(2 * dec * Math.max(0, gap - s0)));
    if (gap < 1.2) want = 0;
    const prevSp = v.speed;
    if (want > v.speed) {
      // arranca forte e vai suavizando perto da velocidade desejada
      const k = 1 - Math.pow(Math.min(1, v.speed / Math.max(1, vmax)), 3) * 0.6;
      v.speed = Math.min(want, v.speed + v.VT.accel * k * (1 - wet * 0.2) * dt);
    } else {
      const need = v.speed - want;
      const br = Math.min(9, 2.5 + need * 2.2) * (1 - wet * 0.25);
      v.speed = Math.max(want, v.speed - br * dt);
    }
    v.brake = v.speed < prevSp - 0.4 * dt ? Math.min(1, v.brake + dt * 8) : Math.max(0, v.brake - dt * 4);
    v.odo += v.speed * dt;
    // anda
    v.s += v.speed * dt;
    // parado no sinal vermelho (ou na fila dele) não conta como travado
    const nowT = this.clock;
    if (v.why === 'red') v.redT = nowT; else if (v.blocker && v.speed < 0.5 && v.blocker.redT > (v.redT || -1)) v.redT = v.blocker.redT;
    v.waitRed = nowT - (v.redT ?? -99) < 2;
    if (v.speed < 0.3 && !v.waitRed) { v.stuck += dt; } else v.stuck = Math.max(0, v.stuck - dt * 2);
    while (v.s >= v.seg.len) {
      v.s -= v.seg.len;
      if (!this.advance(v)) return;
    }
    this.place(v);
    // velocidade média no lote
    const ti = v.seg.i;
    this.speedAcc[ti] += v.speed / Math.max(1, T.speed / 3.6) * dt;
    this.speedCnt[ti] += dt;
    // travado há muito tempo: tenta outro caminho; depois desiste
    if (v.stuck > 40 && !v.rerouted) { v.rerouted = true; this.reroute(v, false); }
    if (v.stuck > 150 || (v.stuck > 30 && v.seg.inter)) { this.stats.despawnedStuck++; this.finish(v, true); }
  },
  advance(v) {
    // saiu do trecho atual
    if (v.seg.inter) { const I = Inter.get(v.seg.i); if (I) I.inside.delete(v); if (v.granted === v.seg.i) v.granted = -1; }
    v.pi++;
    if (v.pi >= v.path.length || !v.nseg) {
      // chegou
      if (v.onStop && v.onStop(v)) return false;
      v.parking = true; v.s = v.seg.len;
      return false;
    }
    v.seg = v.nseg;
    this.flowAcc[v.seg.i] += v.scale || 1;
    v.nseg = this.makeSeg(v, v.pi + 1);
    if (v.seg.inter && v.granted !== v.seg.i) {
      // entrou sem pedir (começou colado): registra
      const I = interAt(v.seg.i); I.inside.add(v); v.granted = v.seg.i;
    }
    return true;
  },
  canEnter(v, I, inS, outS, stopD) {
    v.why = ''; v.whyV = null;
    const r = this._canEnter(v, I, inS, outS, stopD);
    return r;
  },
  _canEnter(v, I, inS, outS, stopD) {
    if (I.ped[inS] > 0 || I.ped[outS] > 0) { v.why = 'ped'; return false; }
    if (I.ctrl === CTRL_SIGNAL && !v.siren) {
      const st = signalState(I, inS);
      if (st === 0) { v.why = 'red'; return false; }
      if (st === 1 && stopD > v.speed * 0.9 + 1) { v.why = 'red'; return false; }
    }
    if (I.ctrl === CTRL_ROUND) {
      if (I.inside.size >= 5) return false;
      const ox = cx(I.i % GRID), oz = cz((I.i / GRID) | 0);
      const tIn = ANG[inS] - 0.42;
      for (const o of I.inside) {
        if (o === v) continue;
        const f = Math.atan2(o.z - oz, o.x - ox);
        let dd = f - tIn; while (dd > Math.PI) dd -= Math.PI * 2; while (dd < -Math.PI) dd += Math.PI * 2;
        if (dd > -0.45 && dd < 1.5) { v.why = 'round'; return false; }
      }
    } else {
      for (const o of I.inside) {
        if (o === v || !o.seg) continue;
        const s2 = o.seg.i === I.i ? o.seg : (o.nseg && o.nseg.i === I.i ? o.nseg : null);
        if (!s2) continue;
        if (conflicts(inS, outS, s2.inSide, s2.outSide)) { v.why = 'conf'; v.whyV = o; return false; }
      }
      if (I.ctrl === CTRL_STOP && !v.siren) {
        const major = I.major[inS];
        if (!major && v.stopWait < 0.6) { v.why = 'stop'; return false; }
        // dá preferência para quem está chegando na via principal (ou chegou antes)
        const mine = I.approach.get(v);
        for (const [o, a] of I.approach) {
          if (o === v || o.dead) continue;
          if (!conflicts(inS, outS, a.in, a.out)) continue;
          if (I.major[a.in] && !major && a.d < 16 && a.sp > 0.8) { v.why = 'yield'; v.whyV = o; return false; }
          if (I.major[a.in] === major && a.d < 3 && mine && a.since < mine.since && a.sp < 1) { v.why = 'turn'; v.whyV = o; return false; }
        }
      }
    }
    // não fecha o cruzamento: precisa caber inteiro do outro lado
    const out = neighbor(I.i, outS);
    let space = TILE;
    for (const o of this.near(cx(out % GRID), cz((out / GRID) | 0))) {
      if (o === v || !o.seg || o.seg.i !== out || o.seg.inSide !== OPP[outS]) continue;
      if (o.speed < 7) space = Math.min(space, o.s - o.len / 2 - 1.2 + o.speed * 0.8);
    }
    for (const o of I.inside) {
      if (o === v || !o.seg) continue;
      const s2 = o.seg.i === I.i ? o.seg : (o.nseg && o.nseg.i === I.i ? o.nseg : null);
      if (s2 && s2.outSide === outS) space -= o.len + 1.2;
    }
    if (space < v.len + 1.5 && !(v.siren && space > v.len * 0.5)) { v.why = 'space'; return false; }
    return true;
  },
  reroute(v, hard) {
    const cur = v.seg.i;
    const dest = v.path[v.path.length - 1];
    const avoid = new Set([v.path[v.pi + 1]]);
    const p = findPath(cur, dest, { avoid });
    this.stats.rerouted++;
    if (!p || p.length < 2) { if (hard) this.finish(v, true); return; }
    if (v.seg.inter) { const I = Inter.get(v.seg.i); if (I) I.inside.delete(v); v.granted = -1; }
    if (v.reqI >= 0) { const I = Inter.get(v.reqI); if (I) I.approach.delete(v); v.reqI = -1; }
    // recomeça do lote atual
    v.path = p; v.pi = 0;
    const s = v.s;
    v.seg = this.makeSeg(v, 0); v.s = Math.min(s, v.seg.len * 0.5);
    v.nseg = this.makeSeg(v, 1);
    v.stuck = 0;
  },
  finish(v, abort = false) {
    if (v.dead) return;
    this.release(v, true);
    if (!abort) this.stats.arrived++;
    if (v.onArrive) v.onArrive(v, abort);
  },
  // desenha
  render(camPos) {
    const counts = {};
    for (const t in this.meshes) counts[t] = 0;
    const night = U.uNight.value;
    let gl = 0, cn = 0, wn = 0, gw = 0;
    const drawD2 = (this.settings.drawDist * 0.8) ** 2;
    const wheelD2 = Math.min(700, this.settings.drawDist * 0.35) ** 2;
    const glowOn = night > 0.05;
    for (const v of this.list) {
      const dx = v.x - camPos.x, dz = v.z - camPos.z;
      if (dx * dx + dz * dz > drawD2) continue;
      if (!v.mk || !this.meshes[v.mk]) v.mk = this.modelKey(v.type, v.id);
      const m = this.meshes[v.mk];
      const k = counts[v.mk];
      if (k >= m.instanceMatrix.count) continue;
      const y = roadSurfaceH(v.x, v.z) + 0.02;
      v.y = y;
      const yaw = Math.atan2(v.hx, v.hz);
      const near = dx * dx + dz * dz < wheelD2;
      // acompanha a subida e a descida da rua
      if (near) {
        const hl = v.len * 0.45;
        const yf = roadSurfaceH(v.x + v.hx * hl, v.z + v.hz * hl), yb = roadSurfaceH(v.x - v.hx * hl, v.z - v.hz * hl);
        const tp = -Math.atan2(yf - yb, hl * 2);
        v.pitch += (tp - v.pitch) * 0.3;
      } else v.pitch = 0;
      _o.position.set(v.x, y, v.z);
      _o.rotation.set(v.pitch + v.brake * 0.012, yaw, 0, 'YXZ');
      const sc = v.parking ? Math.max(0.01, v.fade) : 1;
      _o.scale.set(sc, sc, sc);
      _o.updateMatrix();
      m.setMatrixAt(k, _o.matrix);
      if (m.userData.hue) m.userData.hue.setX(k, v.hue || 0); else m.setColorAt(k, v.color);
      counts[v.mk] = k + 1;
      const GI = this.gInfo[v.mk];
      if (GI && near && gw < 5980 && !v.parking) {
        // rodas dos modelos prontos: giram com a distância andada; as dianteiras viram um pouco na curva
        for (const w of GI.wheels) {
          const ang = (v.odo || 0) / w.r;
          _w.position.set(w.x, w.y, w.z);
          _w.rotation.set(w.left ? -ang : ang, w.left ? Math.PI : 0, 0, 'YXZ');
          const ks = w.r / Modelos.wheelR;
          _w.scale.set(GI.sx, ks, ks);
          _w.updateMatrix();
          _m2.multiplyMatrices(_o.matrix, _w.matrix);
          this.gWheel.setMatrixAt(gw++, _m2);
        }
      } else if (!GI && near && wn < 5150 && !v.parking) {
        const W = WHEELS[v.type];
        const ang = -(v.odo / W.r);
        for (const az of W.axles) for (const sx of W.w ? [-1, 1] : [0]) {
          _w.position.set(sx * W.w, W.r, az);
          _w.rotation.set(ang, 0, 0);
          _w.scale.set(v.type === 'moto' ? 0.12 : W.r > 0.45 ? 0.38 : 0.24, W.r, W.r);
          _w.updateMatrix();
          _m2.multiplyMatrices(_o.matrix, _w.matrix);
          this.wheelMesh.setMatrixAt(wn++, _m2);
          if (W.r > 0.45 && sx && az < 0) { _w.position.x = sx * (W.w - 0.42); _w.updateMatrix(); _m2.multiplyMatrices(_o.matrix, _w.matrix); this.wheelMesh.setMatrixAt(wn++, _m2); }
        }
      }
      // pisca-alerta: parado no ponto, coletando lixo ou travado há muito tempo
      const hazard = (v.dwell > 0 || v.stuck > 12) && (performance.now() / 380 | 0) % 2 === 0;
      if ((v.brake > 0.2 || hazard) && gl < 2380 && !v.parking && dx * dx + dz * dz < wheelD2 * 1.5) {
        const fx = v.hx, fz = v.hz, rx = -fz, rz = fx, L = v.len / 2 + 0.06, W2 = v.wid / 2 - 0.2;
        for (const s of [-1, 1]) {
          if (v.brake > 0.2) setGlow(this.glow, gl++, v.x - fx * L + rx * W2 * s, y + 0.75, v.z - fz * L + rz * W2 * s, 0.55 + v.brake * 0.25, 1.0 * v.brake, 0.06, 0.04);
          if (hazard) {
            setGlow(this.glow, gl++, v.x - fx * L + rx * (W2 + 0.12) * s, y + 0.72, v.z - fz * L + rz * (W2 + 0.12) * s, 0.5, 1.0, 0.55, 0.05);
            setGlow(this.glow, gl++, v.x + fx * L + rx * (W2 + 0.12) * s, y + 0.62, v.z + fz * L + rz * (W2 + 0.12) * s, 0.5, 1.0, 0.55, 0.05);
          }
        }
      }
      // seta: na conversão e na troca de faixa (pisca do lado certo)
      let sig = 0;
      if (v.sigUntil > (this.clock || 0)) sig = v.sigSide;
      else if (v.nseg && v.nseg.inter && v.nseg.inSide >= 0 && v.nseg.outSide >= 0 && v.seg.len - v.s < 28) sig = turnSide(v.nseg);
      else if (v.seg.inter && v.seg.inSide >= 0 && v.seg.outSide >= 0) sig = turnSide(v.seg);
      if (sig && !hazard && gl < 2380 && (performance.now() / 400 | 0) % 2 === 0 && dx * dx + dz * dz < wheelD2 * 1.5) {
        const fx = v.hx, fz = v.hz, rx = -fz * sig, rz = fx * sig, L = v.len / 2 + 0.06, W2 = v.wid / 2 - 0.08;
        setGlow(this.glow, gl++, v.x + fx * L + rx * W2, y + 0.6, v.z + fz * L + rz * W2, 0.48, 1.0, 0.55, 0.05);
        setGlow(this.glow, gl++, v.x - fx * L + rx * W2, y + 0.7, v.z - fz * L + rz * W2, 0.48, 1.0, 0.55, 0.05);
      }
      // luzes
      if (glowOn && gl < 2390 && !v.parking) {
        const fx = v.hx, fz = v.hz, rx = -fz, rz = fx;
        const L = v.len / 2, W = v.wid / 2 - 0.25;
        const hy = y + 0.65;
        for (const s of [-1, 1]) {
          setGlow(this.glow, gl++, v.x + fx * (L + 0.05) + rx * W * s, hy, v.z + fz * (L + 0.05) + rz * W * s, 0.55, 1.0 * night, 0.92 * night, 0.7 * night);
          setGlow(this.glow, gl++, v.x - fx * (L + 0.05) + rx * W * s, hy, v.z - fz * (L + 0.05) + rz * W * s, 0.45, 0.9 * night, 0.05, 0.05);
        }
        if (this.settings.lightDecals && cn < 790) {
          _o.position.set(v.x + fx * L, y + 0.12, v.z + fz * L);
          _o.rotation.set(0, yaw, 0); _o.scale.set(4.2, 1, 9); _o.updateMatrix();
          this.cones.setMatrixAt(cn++, _o.matrix);
        }
      }
      if (v.siren && gl < 2398) {
        const on = (performance.now() / 180 | 0) % 2;
        setGlow(this.glow, gl++, v.x, y + 2.2, v.z, 1.1, on ? 1 : 0.1, 0.1, on ? 0.1 : 1);
      }
    }
    // carros parados nos estacionamentos
    if (this.lots) for (const lot of this.lots) {
      const n = Math.min(10, lot.occ || 0);
      if (!n) continue;
      const dx = lot.wx - camPos.x, dz = lot.wz - camPos.z;
      if (dx * dx + dz * dz > drawD2) continue;
      const rot = [Math.PI, Math.PI / 2, 0, -Math.PI / 2][lot.face];
      const cs = Math.cos(rot), sn = Math.sin(rot);
      for (let k = 0; k < n; k++) {
        const tp = (lot.id * 7 + k) % 3 === 0 ? 'sedan' : 'popular';
        const t = this.modelKey(tp, lot.id * 13 + k);
        const m = this.meshes[t]; const c = counts[t];
        if (c >= m.instanceMatrix.count) continue;
        const lx = -7 + 1 + 1.3 + (k % 5) * 2.6, lz = -7 + 1 + 2.25 + Math.floor(k / 5) * 7;
        _o.position.set(lot.wx + lx * cs + lz * sn, lot.y + 0.05, lot.wz - lx * sn + lz * cs);
        _o.rotation.set(0, rot, 0); _o.scale.set(1, 1, 1); _o.updateMatrix();
        m.setMatrixAt(c, _o.matrix);
        if (m.userData.hue) m.userData.hue.setX(c, ((lot.id * 37 + k * 11) % 97) / 97); else m.setColorAt(c, PARK_COL[(lot.id + k) % PARK_COL.length]);
        counts[t] = c + 1;
      }
    }
    for (const t in this.meshes) {
      const m = this.meshes[t];
      m.count = counts[t];
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      if (m.userData.hue) m.userData.hue.needsUpdate = true;
    }
    if (this.gWheel) { this.gWheel.count = gw; this.gWheel.instanceMatrix.needsUpdate = true; }
    this.wheelMesh.count = wn; this.wheelMesh.instanceMatrix.needsUpdate = true;
    this.glow.count = gl; this.glow.instanceMatrix.needsUpdate = true; this.glow.instanceColor.needsUpdate = true;
    this.cones.count = cn; this.cones.instanceMatrix.needsUpdate = true;
    this.cones.material.opacity = 0.13 * night;
  },
  // fluxo e velocidade médios (a cada hora do jogo)
  hourly(scale) {
    for (let i = 0; i < GRID * GRID; i++) {
      if (!G.road[i]) { Net.flow[i] = 0; Net.congestion[i] = 0; continue; }
      const f = this.flowAcc[i] * scale;
      Net.flow[i] = Net.flow[i] * 0.5 + f * 0.5;
      this.flowAcc[i] = 0;
    }
  },
  updateCongestion(dt) {
    // média móvel da lentidão por lote
    const k = Math.min(1, dt * 0.25);
    for (let i = 0; i < GRID * GRID; i++) {
      const c = this.speedCnt[i];
      if (c > 0) {
        const avg = this.speedAcc[i] / c;
        Net.speedAvg[i] = Net.speedAvg[i] * (1 - k) + avg * k;
        const cong = Math.max(0, Math.min(1, 1 - avg * 1.15));
        Net.congestion[i] = Net.congestion[i] * (1 - k) + cong * k;
        this.speedAcc[i] = 0; this.speedCnt[i] = 0;
      } else if (Net.congestion[i] > 0) Net.congestion[i] *= (1 - k * 0.5);
    }
  }
};

const _p = [0, 0, 0, 0], _q = [0, 0, 0, 0];
const _o = new THREE.Object3D();
function G_HALF() { return GRID * TILE / 2; }
function setGlow(mesh, k, x, y, z, s, r, g, b) {
  _o.position.set(x, y, z); _o.rotation.set(0, 0, 0); _o.scale.set(s, 1, s); _o.updateMatrix();
  mesh.setMatrixAt(k, _o.matrix);
  mesh.instanceColor.setXYZ(k, r, g, b);
}
const CAR_COLORS = [[0.95, 0.95, 0.95], [0.95, 0.95, 0.95], [0.95, 0.95, 0.95], [0.7, 0.72, 0.75], [0.7, 0.72, 0.75], [0.45, 0.46, 0.48], [0.08, 0.08, 0.09], [0.08, 0.08, 0.09], [0.6, 0.08, 0.08], [0.12, 0.22, 0.5], [0.85, 0.65, 0.2], [0.25, 0.4, 0.25], [0.5, 0.35, 0.25]];
const PARK_COL = CAR_COLORS.map((c) => new THREE.Color(c[0], c[1], c[2]));
export function randomCarColor() {
  const c = CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)];
  return new THREE.Color(c[0], c[1], c[2]);
}
export const COLOR = (r, g, b) => new THREE.Color(r, g, b);
function coneTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 0, 2, 32, 30, 110);
  g.addColorStop(0, 'rgba(255,240,200,1)'); g.addColorStop(1, 'rgba(255,240,200,0)');
  x.fillStyle = g;
  // borda macia (sem o corte reto do facho)
  x.filter = 'blur(7px)';
  x.beginPath(); x.moveTo(28, 4); x.lineTo(36, 4); x.lineTo(56, 118); x.lineTo(8, 118); x.closePath(); x.fill();
  x.filter = 'none';
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// lado da conversão de um trecho de cruzamento: 1 direita, -1 esquerda, 0 reto
function turnSide(seg) {
  const dIn = OPP[seg.inSide];
  if (seg.outSide === (dIn + 1) % 4) return 1;
  if (seg.outSide === (dIn + 3) % 4 || seg.outSide === seg.inSide) return -1;
  return 0;
}
export { laneOffsets, segAt, buildSeg };
const _w = new THREE.Object3D(), _m2 = new THREE.Matrix4();
