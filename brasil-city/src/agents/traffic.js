// Trânsito: cada veículo tem destino e rota (A*), anda na faixa certa (mão inglesa não: mão direita),
// mantém distância, respeita semáforo, PARE, rotatória, faixa de pedestre e não fecha o cruzamento.
import * as THREE from 'three';
import { GRID, TILE, ROAD_TYPES, DX, DZ, OPP } from '../core/config.js';
import { G, cx, cz } from '../core/state.js';
import { Roads, conn, oneWay, isIntersection, effectiveCtrl, CTRL_SIGNAL, CTRL_STOP, CTRL_ROUND, hasBump, smartSignal, neighbor } from '../roads/roads.js';
import { findPath, Net, rotaGuardada } from '../roads/pathfinding.js';
import { roadSurfaceH } from '../roads/roadmesh.js';
import { VTYPES, WHEELS, buildVehicleGeometry, buildWheelGeometry } from './vehmodels.js';
import { makeVCMaterial, makeCarMaterial, makeCarGlassMaterial } from '../engine/materials.js';
import { Frota } from '../sim/frota.js';
import { MODELOS_DO_TIPO, modeloCarro, rodaGeo } from './carros3d.js';
import { Weather } from '../env/weather.js';
import { U } from '../engine/materials.js';

const H = TILE / 2;
// dados de direção por tipo: entre-eixos L, esterço máximo, velocidade do volante (rad/s), alvo mínimo, rolagem
const DIRIGE = {
  carro: { L: 2.6, max: 0.62, rate: 1.9, ldMin: 3.2, roll: 0.006 },
  moto: { L: 1.4, max: 0.55, rate: 2.4, ldMin: 2.5, roll: -0.03 },
  suv: { L: 2.7, max: 0.58, rate: 1.7, ldMin: 3.5, roll: 0.008 },
  picape: { L: 3.1, max: 0.55, rate: 1.6, ldMin: 3.8, roll: 0.008 },
  van: { L: 3.3, max: 0.52, rate: 1.4, ldMin: 4, roll: 0.008 },
  entrega: { L: 3.5, max: 0.5, rate: 1.3, ldMin: 4.2, roll: 0.008 },
  caminhao: { L: 5.0, max: 0.48, rate: 1.05, ldMin: 5.5, roll: 0.006 },
  onibus: { L: 6.0, max: 0.5, rate: 1.0, ldMin: 6, roll: 0.005 },
  bombeiros: { L: 5.0, max: 0.48, rate: 1.05, ldMin: 5.5, roll: 0.006 },
  lixo: { L: 4.8, max: 0.48, rate: 1.05, ldMin: 5.5, roll: 0.006 },
  ambulancia: { L: 3.5, max: 0.52, rate: 1.4, ldMin: 4, roll: 0.008 }
};
const _pp = [0, 0, 0, 0];
// cada tipo usa 1 ou 2 modelos próprios (carros3d.js); a moto continua no desenho antigo
const MODEL_OF = MODELOS_DO_TIPO;
const PAINT = { popular: 1, sedan: 1, suv: 1, picape: 1, van: 1, entrega: 1, caminhao: 1 };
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
    for (const m of Object.values(this.glassMeshes || {})) { scene.remove(m); m.dispose(); }
    this.meshes = {};
    if (this.glow) { scene.remove(this.glow); scene.remove(this.cones); }
    if (this.wheelMesh) { scene.remove(this.wheelMesh); this.wheelMesh.dispose(); }
    this.meshes = {};
    this.stats = { spawned: 0, arrived: 0, despawnedStuck: 0, rerouted: 0, totalTime: 0, freeTime: 0 };
    const mat = makeCarMaterial();
    const gmat = this.gmat || (this.gmat = makeCarGlassMaterial());
    this.gInfo = {}; this.glassMeshes = {};
    for (const r of Object.values(this.rebMeshes || {})) { scene.remove(r.m); scene.remove(r.g); r.m.dispose(); r.g.dispose(); }
    this.rebMeshes = {};
    for (const t of Object.keys(VTYPES)) {
      // estacionados também usam estas malhas: carros de passeio e motos com mais vagas
      const cap = t === 'popular' || t === 'sedan' ? 1800 : t === 'suv' || t === 'picape' || t === 'moto' ? 900 : t === 'onibus' ? 120 : 160;
      const lista = MODEL_OF[t] || [];
      if (lista.length) {
        for (const n of lista) {
          const key = 'p:' + n + ':' + t;
          const md = modeloCarro(n);
          const c2 = Math.round(cap / lista.length) + 40;
          const m = new THREE.InstancedMesh(md.body, mat, c2);
          m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(c2 * 3).fill(1), 3);
          m.count = 0; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true;
          scene.add(m); this.meshes[key] = m;
          const gm = new THREE.InstancedMesh(md.glass, gmat, c2);
          gm.instanceMatrix.setUsage(THREE.DynamicDrawUsage); gm.count = 0; gm.frustumCulled = false; gm.renderOrder = 6;
          scene.add(gm); this.glassMeshes[key] = gm;
          this.gInfo[key] = { wheels: md.wheels, L: md.L, W: md.W, total: md.total || md.L, dz: md.dz || 0, pino: md.pino || 0, reb: md.reb || null };
          if (md.reb) {
            // reboque (carreta ou sanfona do ônibus): malha própria, mesmo número de vagas
            const rm = new THREE.InstancedMesh(md.reb.body, mat, c2);
            rm.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
            rm.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(c2 * 3).fill(1), 3);
            rm.count = 0; rm.frustumCulled = false; rm.castShadow = true; rm.receiveShadow = true; scene.add(rm);
            const rg = new THREE.InstancedMesh(md.reb.glass, gmat, c2);
            rg.instanceMatrix.setUsage(THREE.DynamicDrawUsage); rg.count = 0; rg.frustumCulled = false; rg.renderOrder = 6; scene.add(rg);
            this.rebMeshes[key] = { m: rm, g: rg, n: 0 };
          }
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
    // rodas detalhadas dos modelos novos (uma geometria só, escalada pelo raio e largura de cada roda)
    if (this.gWheel) { scene.remove(this.gWheel); this.gWheel.dispose(); this.gWheel = null; }
    const gw = new THREE.InstancedMesh(rodaGeo(), makeVCMaterial({ roughness: 0.6, metalness: 0.3 }), 7000);
    gw.instanceMatrix.setUsage(THREE.DynamicDrawUsage); gw.count = 0; gw.frustumCulled = false; gw.castShadow = false;
    scene.add(gw); this.gWheel = gw;
    // rodas da moto (desenho antigo)
    const wm = new THREE.InstancedMesh(buildWheelGeometry(), makeVCMaterial({ roughness: 0.7, metalness: 0.2 }), 600);
    wm.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    wm.count = 0; wm.frustumCulled = false; wm.castShadow = false;
    scene.add(wm); this.wheelMesh = wm;
    // luzes (faróis, lanternas, sirenes) e manchas de farol no chão à noite
    // luzes como pontos que sempre olham para a câmera (aparecem de qualquer ângulo, inclusive de lado)
    const lg = new THREE.PlaneGeometry(1, 1);
    const lm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: 'varying vec2 vUv; varying vec3 vCol; void main(){ vUv = uv; vCol = vec3(1.0);\n#ifdef USE_INSTANCING_COLOR\n vCol = instanceColor;\n#endif\n vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); float s = length(instanceMatrix[0].xyz); c.xy += position.xy * s; c.z += 0.35; gl_Position = projectionMatrix * c; }',
      fragmentShader: 'varying vec2 vUv; varying vec3 vCol; void main(){ float d = length(vUv - 0.5) * 2.0; if (d > 1.0) discard; float halo = pow(1.0 - d, 2.2) * 0.75; float nucleo = smoothstep(0.32, 0.05, d); gl_FragColor = vec4(vCol * (halo + nucleo), 1.0); }'
    });
    this.glow = new THREE.InstancedMesh(lg, lm, 2400);
    this.glow.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(2400 * 3), 3);
    this.glow.count = 0; this.glow.frustumCulled = false; this.glow.renderOrder = 5;
    scene.add(this.glow);
    const cone = new THREE.PlaneGeometry(1, 1); cone.rotateX(-Math.PI / 2); cone.translate(0, 0, 0.5);
    const tex = coneTexture();
    const cm = new THREE.MeshBasicMaterial({ map: tex, color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    this.cones = new THREE.InstancedMesh(cone, cm, 1400);
    this.cones.count = 0; this.cones.frustumCulled = false; this.cones.renderOrder = 4;
    scene.add(this.cones);
  },
  clear() {
    for (const v of this.list) this.release(v, true);
    this.list = []; Inter.clear(); interVer = -1; this.grid.clear();
  },
  // cria um veículo com rota de 'from' (lote de via) até 'to'
  // escolhe a faixa mais livre à frente (com folga: só troca se valer a pena e se a faixa do lado estiver vazia)
  // a faixa de destino tem espaço ao lado e logo atrás? (mudança de faixa segura, estilo MOBIL simplificado)
  faixaLivre(v, path, k, alvo) {
    for (const t of [path[k - 1], path[k]]) {
      const l = t !== undefined && this.grid.get(t);
      if (!l) continue;
      for (const o of l) {
        if (o === v || o.dead || o.lane !== alvo || o.hx * v.hx + o.hz * v.hz < 0.7) continue;
        const d = (o.x - v.x) * v.hx + (o.z - v.z) * v.hz;
        if (d > -(v.len + o.len) / 2 - 3 - o.speed * 0.8 && d < (v.len + o.len) / 2 + 4) return false;
      }
    }
    return true;
  },
  freeLane(v, path, k, n, cur) {
    if (v.speed < 3 || v.type === 'onibus' || v.type === 'caminhao' || v.type === 'lixo' || v.siren) return cur;
    if ((this.clock || 0) - (v.lastChg ?? -99) < 8) return cur;
    // perto de cruzamento não troca (ali a faixa é escolhida pela conversão)
    for (let q = k + 1; q <= Math.min(path.length - 1, k + 3); q++) if (isIntersection(path[q])) return cur;
    if (k + 3 >= path.length) return cur;
    const score = new Float32Array(n);
    const hx = v.hx, hz = v.hz;
    // "lento" comparado com a velocidade que ele quer andar nesta via (não com a atual, que já caiu atrás do lento)
    const TT = ROAD_TYPES[G.road[path[k]]];
    const quer = TT ? TT.speed / 3.6 * v.VT.speedK * (v.drv || 1) : v.speed;
    for (let q = k + 1; q <= Math.min(path.length - 1, k + 3); q++) {
      const l = this.grid.get(path[q]);
      if (!l) continue;
      for (const o of l) {
        if (o === v || o.dead || o.lane >= n || o.hx * hx + o.hz * hz < 0.7) continue;
        score[o.lane] += o.speed < 2 ? 3 : o.speed < quer * 0.65 ? 2 : 0.4;
      }
    }
    let best = cur;
    for (let a = 0; a < n; a++) if (score[a] < score[best] - 1.5 && score[a] < 1) best = a;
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
    const list = (MODEL_OF[type] || []).filter((n) => this.meshes['p:' + n + ':' + type]);
    if (!list.length) return type;
    return 'p:' + list[(id * 7 + 3) % list.length] + ':' + type;
  },
  spawn(type, from, to, opts = {}) {
    if (from < 0 || to < 0 || from === to) return null;
    const pesado = type === 'caminhao' || type === 'onibus' || type === 'lixo';
    let path = opts.path || rotaGuardada(from, to, { pesado });
    if (!path || path.length < 2) return null;
    const VT = VTYPES[type];
    const v = {
      id: this.nextId++, type, len: VT.len, wid: VT.w, VT, path, pi: 0, s: 0, speed: 0,
      x: 0, z: 0, hx: 0, hz: 1, y: 0, lane: 0, off: 0, seg: null, nseg: null,
      wait: 0, stuck: 0, granted: -1, color: opts.color || randomCarColor(), trip: opts.trip || null,
      kind: opts.kind || 'car', onArrive: opts.onArrive || null, onStop: opts.onStop || null, siren: !!opts.siren,
      park: opts.park !== false, pesado, fade: 1, t0: performance.now(), free: 0, born: G.minute, stopWait: 0, roundEnter: 0, mission: opts.mission || null, line: opts.line || null, passengers: opts.passengers || 0,
      drv: 0.9 + Math.random() * 0.18, odo: 0, brake: 0, pitch: 0
    };
    v.mk = opts.mk && this.meshes[opts.mk] ? opts.mk : this.modelKey(type, v.id);
    if (opts.carro) { v.carro = opts.carro; v.vagaDestino = opts.vagaDestino || null; }
    // medidas do modelo escolhido (cada modelo tem o seu comprimento; carreta e articulado contam inteiros)
    const GI0 = this.gInfo && this.gInfo[v.mk];
    if (GI0) { v.len = GI0.total; v.wid = GI0.W; }

    const firstSeg = this.makeSeg(v, 0);
    if (opts.vagaSaida) {
      // sai de uma vaga: começa parado na vaga e faz a manobra até a faixa (espera brecha no trânsito)
      const q = opts.vagaSaida;
      v.seg = firstSeg; v.nseg = this.makeSeg(v, 1);
      v.s = Math.min(firstSeg.len - 0.3, sProj(firstSeg, q.x, q.z) + (q.baia ? 7 : 5.5));
      this.place(v);
      this.iniciaSaida(v, q);
    } else {
      // não nasce em cima de outro
      const p = segAt(firstSeg, 0, [0, 0, 0, 0]);
      for (const o of this.near(p[0], p[1])) if (Math.hypot(o.x - p[0], o.z - p[1]) < 6) return null;
      v.seg = firstSeg; v.nseg = this.makeSeg(v, 1);
      this.place(v);
    }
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
      // faixa planejada para o próximo cruzamento (até 2 lotes antes): direita para virar à direita,
      // esquerda para virar à esquerda ou retornar, reto mantém a faixa em que está
      let kc = -1;
      if (k2 < path.length - 1 && isIntersection(path[k2]) && !isIntersection(i)) kc = k2;
      else if (k + 2 < path.length - 1 && !isIntersection(nxt) && !isIntersection(i) && isIntersection(path[k + 2])) kc = k + 2;
      if (kc >= 0) {
        const dIn = dirBetween(path[kc - 1], path[kc]), dOut = dirBetween(path[kc], path[kc + 1]);
        if (dOut === (dIn + 1) % 4) idx2 = lanes.length - 1;
        else if (dOut === (dIn + 3) % 4 || dOut === OPP[dIn]) idx2 = 0;
        else {
          // reto: fica na faixa em que está, a não ser que a outra tenha fila bem menor até o cruzamento
          idx2 = Math.min(v.lane, lanes.length - 1);
          if (lanes.length > 1) {
            const fila = new Int16Array(lanes.length);
            for (const t of [path[kc - 1], path[kc - 2]]) { const l = t !== undefined && this.grid.get(t); if (l) for (const o of l) if (o !== v && !o.dead && o.lane < lanes.length && o.hx * v.hx + o.hz * v.hz > 0.7) fila[o.lane]++; }
            let m = idx2; for (let q = 0; q < lanes.length; q++) if (fila[q] < fila[m] - 1) m = q;
            idx2 = m;
          }
        }
        // troca de faixa só se houver espaço na faixa de destino (senão tenta no próximo lote)
        if (idx2 !== v.lane && lanes.length > 1 && !this.faixaLivre(v, path, k, idx2)) { v.querFaixa = idx2; idx2 = Math.min(v.lane, lanes.length - 1); }
        else if (idx2 !== v.lane && lanes.length > 1) { v.sigSide = idx2 > v.lane ? 1 : -1; v.sigUntil = (this.clock || 0) + 2.6; v.trocandoFaixa = (this.clock || 0) + 2.6; }
      } else if (lanes.length > 1 && k2 >= path.length - 1) idx2 = lanes.length - 1;
      else if (lanes.length > 1 && !isIntersection(i) && !isIntersection(nxt)) {
        // ultrapassagem: se a faixa da frente está lenta ou parada e a outra está livre, troca de faixa
        const best = this.freeLane(v, path, k, lanes.length, idx2);
        if (best !== idx2) { v.sigSide = best > idx2 ? 1 : -1; v.sigUntil = (this.clock || 0) + 3.2; v.trocandoFaixa = (this.clock || 0) + 3.2; idx2 = best; this.stats.lanechg = (this.stats.lanechg || 0) + 1; }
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
  // Pose visível do veículo: segue a rota com Pure Pursuit num modelo de bicicleta (entre-eixos, esterço
  // máximo e velocidade de esterço por tipo). A posição lógica (v.x, v.z) continua sendo usada pela simulação.
  pose(v, dt) {
    const D = DIRIGE[v.type] || DIRIGE.carro;
    const head = Math.atan2(v.hx, v.hz);
    if (v.px === undefined || dt <= 0 || (v.px - v.x) ** 2 + (v.pz - v.z) ** 2 > 36) {
      v.px = v.x; v.pz = v.z; v.yaw = head; v.steer = 0; v.roll = 0; v.acc = 0; v.spPrev = v.speed; return;
    }
    const sp = v.speed;
    // ponto alvo à frente na rota (distância cresce com a velocidade)
    const Ld = Math.min(14, Math.max(D.ldMin, 2.2 + sp * 0.5));
    let ss = v.s + Ld, sg = v.seg;
    if (ss > sg.len && v.nseg) { ss -= sg.len; sg = v.nseg; }
    const c = segAt(sg, Math.min(ss, sg.len), _pp);
    let cx = c[0], cz = c[1];
    if (ss > sg.len) { cx += c[2] * (ss - sg.len); cz += c[3] * (ss - sg.len); }
    const sy = Math.sin(v.yaw), cy = Math.cos(v.yaw);
    const dx = cx - v.px, dz = cz - v.pz;
    const alpha = Math.atan2(dx * cy - dz * sy, dx * sy + dz * cy);
    const dist = Math.max(1, Math.hypot(dx, dz));
    let alvo = Math.atan2(2 * D.L * Math.sin(alpha), dist);
    alvo = Math.max(-D.max, Math.min(D.max, alvo));
    // esterço progressivo (com limite de velocidade do volante)
    const r = D.rate * dt * (0.6 + Math.min(1, sp / 8) * 0.4);
    v.steer += Math.max(-r, Math.min(r, alvo - v.steer));
    // giro da carroceria pelo modelo de bicicleta e avanço na direção do bico
    v.yaw += sp / D.L * Math.tan(v.steer) * dt;
    let dy = head - v.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
    if (sp < 0.3) v.yaw += dy * Math.min(1, dt * 1.5);  // parado: acomoda devagar
    const s2 = Math.sin(v.yaw), c2 = Math.cos(v.yaw);
    v.px += s2 * sp * dt; v.pz += c2 * sp * dt;
    // mantém junto da posição lógica: ao longo (sem pulo) e de lado (só se afastar demais)
    const ex = v.x - v.px, ez = v.z - v.pz;
    const along = ex * s2 + ez * c2, lat = ex * c2 - ez * s2;
    const kA = Math.min(1, dt * 2.5);
    v.px += s2 * along * kA; v.pz += c2 * along * kA;
    const solto = Math.abs(lat) > 0.6 ? (Math.abs(lat) - 0.6) * Math.sign(lat) : 0;
    const kL = Math.min(1, dt * 3);
    v.px += c2 * solto * kL; v.pz -= s2 * solto * kL;
    // peso: inclinação na curva (aceleração lateral) e arfagem (frenagem/arrancada)
    const latAcc = sp * sp / D.L * Math.tan(v.steer);
    const acc = (sp - (v.spPrev ?? sp)) / dt; v.spPrev = sp;
    v.acc += (acc - v.acc) * Math.min(1, dt * 4);
    // carro inclina para fora da curva (suspensão); moto deita para dentro, no ângulo da física (atan(a/g))
    const rollAlvo = v.type === 'moto' ? Math.max(-0.5, Math.min(0.5, Math.atan(latAcc / 9.81))) : Math.max(-0.07, Math.min(0.07, -latAcc * D.roll));
    v.roll += (rollAlvo - v.roll) * Math.min(1, dt * (v.type === 'moto' ? 3.5 : 5));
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
    // relógio de verdade (segundos reais com o jogo rodando): pausa não conta e cada chamada vale no máximo 0,25 s
    const agora = performance.now();
    this.realDt = this._ultimo ? Math.min(1, Math.max(0, (agora - this._ultimo) / 1000)) : 0;
    // computador lento: o jogo anda menos que o relógio (quadro limitado a 0,1 s); conta só o tempo em
    // que a simulação andou de verdade, senão carros parados no sinal seriam retirados cedo demais
    if (this._dtQuadro) this.realDt = Math.min(this.realDt, this._dtQuadro);
    this._ultimo = agora;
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
    this.realDtPasso = this.realDt / sub; // o tempo real é dividido pelos subpassos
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
    if (v.removendo) {
      // parado demais: some devagar (tempo real) e libera a rua
      v.fade -= Math.max(this.realDtPasso || 0, dt * 0.2) * 1.6; v.speed = 0;
      if (v.fade <= 0) { this.stats.removidosParados = (this.stats.removidosParados || 0) + 1; this.finish(v, true); }
      return;
    }
    if (v.manobra) { this.manobra(v, dt); return; }
    if (v.dwell > 0) { v.dwell -= dt; if (v.dwell <= 0 && v.onDwellEnd) v.onDwellEnd(v); return; }
    // as ruas mudaram (rua nova virou cruzamento, sinal trocado): refaz o próximo trecho
    if (v.segVer !== Roads.version) {
      v.segVer = Roads.version;
      if (v.nseg && v.granted !== v.nseg.i) { const I = v.reqI >= 0 ? Inter.get(v.reqI) : null; if (I) I.approach.delete(v); v.reqI = -1; v.nseg = this.makeSeg(v, v.pi + 1); }
      // algum lote do caminho que falta deixou de ser rua: recalcula a rota já (não espera travar)
      for (let k = v.pi + 1; k < v.path.length; k++) if (!G.road[v.path[k]]) { if (G.road[v.seg.i]) { this.reroute(v, true); this.stats.refeitas = (this.stats.refeitas || 0) + 1; if (v.dead) return; } break; }
    }
    const seg = v.seg;
    const i = seg.i;
    const T = ROAD_TYPES[G.road[i]];
    if (!T) { this.reroute(v, true); return; }
    const wet = Weather.wet, rain = Weather.rain;
    let vmax = T.speed / 3.6 * v.VT.speedK * (v.siren ? 1.25 : v.drv || 1) * (1 - 0.22 * wet - 0.08 * rain) * (Weather.fog > 0.6 ? 0.85 : 1);
    // velocidade de curva pelo tipo (veículo grande faz a curva mais devagar) e pela chuva
    const pesado = v.type === 'onibus' || v.type === 'caminhao' || v.type === 'bombeiros' || v.type === 'lixo';
    const vCurva = (pesado ? 4.4 : v.type === 'moto' ? 7.2 : 6.3) * (1 - wet * 0.15);
    if (seg.turn || seg.uturn) vmax = Math.min(vmax, seg.uturn ? 3.2 : vCurva);
    if (seg.round) vmax = Math.min(vmax, 6.5);
    if (hasBump(i)) vmax = Math.min(vmax, 3.2);
    if (v.nseg && (v.nseg.turn || v.nseg.round || v.nseg.uturn)) {
      const rem = seg.len - v.s;
      const lim = (v.nseg.uturn ? 3.2 : vCurva);
      // desacelera antes do cruzamento com folga (2,2 m/s² em vez de 3)
      vmax = Math.min(vmax, Math.sqrt(lim * lim + 2 * (pesado ? 1.6 : 2.2) * Math.max(0, rem)));
    }
    if (v.nseg && v.nseg.end) {
      const rem = seg.len - v.s + v.nseg.len;
      vmax = Math.min(vmax, Math.sqrt(4 + 2 * 2.5 * rem));
    }
    // chegando na vaga reservada (último lote do caminho): reduz, dá seta e começa a manobra
    if (v.vagaDestino && v.pi === v.path.length - 1) {
      const q = v.vagaDestino;
      if (v.sVaga === undefined) v.sVaga = Math.max(0.5, sProj(seg, q.x, q.z) - (q.baia ? 4.5 : 3.5));
      const falta = v.sVaga - v.s;
      vmax = Math.min(vmax, Math.sqrt(0.8 + 2 * 1.8 * Math.max(0, falta)));
      v.sigSide = q.baia ? (v.sigSide || 1) : 1; v.sigUntil = (this.clock || 0) + 0.5;
      if (falta <= 0.4 || v.s >= seg.len - 0.6) { this.iniciaEntrada(v, q); return; }
    }
    if (!(v.nseg && v.nseg.inter && v.granted !== v.nseg.i)) v.why = '';
    // obstáculos: veículos à frente
    const look = Math.max(8, v.speed * v.speed / 8 + 10) * (1 + wet * 0.4);
    let gap = this.gapAhead(v, look);
    // travamento em círculo (A espera B que espera ... A): quem tem o menor número segue devagar
    if (v.blocker && v.speed < 0.3) {
      let o = v.blocker, n = 0, menor = v.id;
      while (o && o !== v && n < 12) { if (o.id < menor) menor = o.id; o = o.blocker && !o.blocker.dead ? o.blocker : null; n++; }
      if (o === v && menor === v.id) { gap = Math.max(gap, 2.5); v.blocker = null; this.stats.ciclos = (this.stats.ciclos || 0) + 1; }
      // dentro do mesmo cruzamento, parados um atrás do outro em trajetórias que se cruzam: o mais antigo passa
      const bl = v.blocker;
      if (bl && v.seg.inter && bl.seg && bl.seg.i === v.seg.i && v.stuck > 2.5 && bl.speed < 0.3 && v.id < bl.id && !(bl.seg.inSide === v.seg.inSide && bl.seg.outSide === v.seg.outSide)) { gap = Math.max(gap, 2.5); v.blocker = null; this.stats.destravouCruz = (this.stats.destravouCruz || 0) + 1; }
    }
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
    if (v.pane) v.speed = 0; // veículo quebrado (usado nos testes e em panes)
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
    this.pose(v, dt);
    // velocidade média no lote
    const ti = v.seg.i;
    this.speedAcc[ti] += v.speed / Math.max(1, T.speed / 3.6) * dt;
    this.speedCnt[ti] += dt;
    // trânsito pesado à frente: de vez em quando procura um caminho melhor (não a cada quadro)
    v.chkCong = (v.chkCong || (2 + (v.id % 7))) - dt;
    if (v.chkCong <= 0) { v.chkCong = 6 + (v.id % 5); this.desvia(v); }
    // travado há muito tempo: tenta outro caminho; depois desiste
    if (v.stuck > 40 && !v.rerouted) { v.rerouted = true; this.reroute(v, false); }
    // parado há mais de 30 segundos de verdade (relógio real, não o do jogo): sai da rua.
    // Ônibus no ponto (dwell), carro estacionando e veículo de serviço segurando a posição não contam.
    // Sinal vermelho conta: nenhum sinal fica fechado 30 s de verdade, então quem espera isso está num travamento.
    if (v.speed > 0.5) v.paradoReal = 0;
    else if (!v.hold && !v.manobra) v.paradoReal = (v.paradoReal || 0) + (v.waitRed ? Math.min(this.realDtPasso || 0, dt) : (this.realDtPasso || 0));
    if (v.paradoReal > PARADO_MAX) { this.stats.despawnedStuck++; const mt = this.stats.motivos || (this.stats.motivos = {}); const k = (v.why || 'fila') + (v.blocker ? ':' + (v.blocker.why || 'x') : ''); mt[k] = (mt[k] || 0) + 1;
      // detalhe da retirada (para separar congestionamento de erro de navegação)
      const det = this.stats.retDet || (this.stats.retDet = []);
      if (det.length < 60) { const In = v.nseg && v.nseg.inter ? Inter.get(v.nseg.i) : null; det.push({ tipo: v.type, len: +v.len.toFixed(1), why: v.why || '-', dentro: !!(v.seg && v.seg.inter), sinal: In && In.ctrl === CTRL_SIGNAL ? signalState(In, v.nseg.inSide) : -1, noCruz: In ? In.inside.size : -1, bloq: v.blocker ? (v.blocker.why || '-') + (v.blocker.seg && v.blocker.seg.inter ? '@X' : '') + ':' + v.blocker.type : '' }); }
      v.removendo = true; v.removidoEm = performance.now(); v.fade = 1; this.release(v, true); v.dead = false;
      // quem estava parado atrás dele foi vítima do bloqueio (não é erro dele): o tempo parado recomeça
      for (const o of this.list) { let q = o, n = 0; while (q && q !== v && n++ < 12) q = q.blocker; if (q === v && o !== v) o.paradoReal = Math.min(o.paradoReal || 0, 5); }
    }
  },
  // desvio: se os próximos lotes estão congestionados, refaz a rota evitando-os (se o caminho novo for melhor)
  desvia(v) {
    if (v.kind === 'bus' || v.line || v.dwell > 0 || !v.seg || v.seg.inter || v.removendo) return false;
    const resto = v.path.length - v.pi;
    if (resto < 6) return false;
    let pior = 0; const evita = new Set();
    for (let k = v.pi + 1; k < Math.min(v.path.length - 1, v.pi + 6); k++) { const cg = Net.congestion[v.path[k]]; if (cg > 0.55) evita.add(v.path[k]); pior = Math.max(pior, cg); }
    if (pior < 0.6 || v.speed > 4) return false;
    const cur = v.path[v.pi], dest = v.path[v.path.length - 1];
    const p = findPath(cur, dest, { avoid: evita, pesado: v.pesado });
    if (!p || p.length < 2) return false;
    // só troca se o caminho novo de fato foge do trecho parado
    let usa = 0; for (const i of p) if (evita.has(i)) usa++;
    if (usa >= evita.size) return false;
    if (v.seg.inter) return false;
    if (v.reqI >= 0) { const I = Inter.get(v.reqI); if (I) I.approach.delete(v); v.reqI = -1; }
    const s0 = v.s;
    v.path = p; v.pi = 0;
    v.seg = this.makeSeg(v, 0); v.s = Math.min(s0, v.seg.len * 0.5);
    v.nseg = this.makeSeg(v, 1);
    v.desviou = (v.desviou || 0) + 1;
    this.stats.desviosCong = (this.stats.desviosCong || 0) + 1;
    return true;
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
    // o espaço medido vai só até o fim do lote de saída: veículo maior que o lote (carreta, articulado)
    // precisa do lote livre, não do comprimento inteiro (o resto da rua ele vai ocupando ao andar)
    const precisa = Math.min(v.len, TILE - 2.5) + 1.5;
    if (space < precisa && !(v.siren && space > precisa * 0.5)) { v.why = 'space'; return false; }
    return true;
  },
  // ---------- manobras de estacionamento (curva suave, sem teletransporte) ----------
  iniciaEntrada(v, q) {
    const P0 = [v.px ?? v.x, v.pz ?? v.z], y0 = v.yaw ?? Math.atan2(v.hx, v.hz);
    const h0 = [Math.sin(y0), Math.cos(y0)], h3 = [Math.sin(q.yaw), Math.cos(q.yaw)];
    const L = Math.hypot(q.x - P0[0], q.z - P0[1]);
    // vaga paralela: entra de frente numa curva em S; vaga de bico (prédio/estacionamento): entra de frente
    const k1 = Math.max(1.5, L * 0.45), k2 = Math.max(1.5, L * (q.baia ? 0.35 : 0.45));
    v.manobra = { fase: 'entrando', t: 0, dur: Math.max(2.4, L / 1.8), P: [P0, [P0[0] + h0[0] * k1, P0[1] + h0[1] * k1], [q.x - h3[0] * k2, q.z - h3[1] * k2], [q.x, q.z]], re: false, q };
    v.speed = Math.min(v.speed, 2.5);
    this.stats.manobras = (this.stats.manobras || 0) + 1;
  },
  iniciaSaida(v, q) {
    const p = segAt(v.seg, v.s, [0, 0, 0, 0]);
    const h3 = [p[2], p[3]], hq = [Math.sin(q.yaw), Math.cos(q.yaw)];
    v.px = q.x; v.pz = q.z; v.yaw = q.yaw; v.x = q.x; v.z = q.z; v.hx = hq[0]; v.hz = hq[1];
    v.speed = 0;
    if (q.baia) {
      // vaga de bico: primeiro sai de ré (luz de ré acesa), depois vai de frente para a faixa
      const R = [q.x - hq[0] * 4.2 + h3[0] * -1.5, q.z - hq[1] * 4.2 + h3[1] * -1.5];
      v.manobra = { fase: 're', t: 0, dur: 3.0, P: [[q.x, q.z], [q.x - hq[0] * 2, q.z - hq[1] * 2], [R[0] + h3[0] * 1.5, R[1] + h3[1] * 1.5], R], re: true, q, alvo: [p[0], p[1]], h3, espera: true };
    } else {
      const L = Math.hypot(p[0] - q.x, p[1] - q.z);
      v.manobra = { fase: 'saindo', t: 0, dur: Math.max(2.4, L / 1.8), P: [[q.x, q.z], [q.x + hq[0] * L * 0.4, q.z + hq[1] * L * 0.4], [p[0] - h3[0] * L * 0.4, p[1] - h3[1] * L * 0.4], [p[0], p[1]]], re: false, q, espera: true };
    }
    v.sigSide = -1; v.sigUntil = (this.clock || 0) + 4;
  },
  // tem carro vindo na faixa de destino? (espera a brecha antes de sair da vaga)
  faixaOcupada(v, x, z, hx, hz) {
    for (const o of this.near(x, z)) {
      if (o === v || o.dead || o.manobra) continue;
      if (o.hx * hx + o.hz * hz < 0.5) continue;
      const d = (x - o.x) * hx + (z - o.z) * hz, lat = Math.abs((x - o.x) * hz - (z - o.z) * hx);
      if (lat < 2.2 && d > -6 && d < 10 + o.speed * 2.2) return true;
    }
    return false;
  },
  manobra(v, dt) {
    const M = v.manobra;
    if (M.espera) {
      const a = M.fase === 're' ? M.alvo : M.P[3], h = M.fase === 're' ? M.h3 : [v.seg ? segAt(v.seg, v.s, _pp)[2] : v.hx, v.seg ? _pp[3] : v.hz];
      if (this.faixaOcupada(v, a[0], a[1], h[0], h[1])) { M.esperou = (M.esperou || 0) + dt; v.speed = 0; v.sigUntil = (this.clock || 0) + 1; if (M.esperou < 40) return; }
      M.espera = false;
    }
    M.t = Math.min(1, M.t + dt / M.dur);
    const t = M.t * M.t * (3 - 2 * M.t);       // acelera e freia suave
    const [P0, P1, P2, P3] = M.P, u = 1 - t;
    const bx = u * u * u * P0[0] + 3 * u * u * t * P1[0] + 3 * u * t * t * P2[0] + t * t * t * P3[0];
    const bz = u * u * u * P0[1] + 3 * u * u * t * P1[1] + 3 * u * t * t * P2[1] + t * t * t * P3[1];
    const tx = 3 * u * u * (P1[0] - P0[0]) + 6 * u * t * (P2[0] - P1[0]) + 3 * t * t * (P3[0] - P2[0]);
    const tz = 3 * u * u * (P1[1] - P0[1]) + 6 * u * t * (P2[1] - P1[1]) + 3 * t * t * (P3[1] - P2[1]);
    const ox = v.px ?? bx, oz = v.pz ?? bz;
    v.speed = Math.hypot(bx - ox, bz - oz) / Math.max(1e-3, dt);
    v.odo += v.speed * dt * (M.re ? -1 : 1);
    v.px = bx; v.pz = bz; v.x = bx; v.z = bz;
    if (Math.hypot(tx, tz) > 1e-3) { let yw = Math.atan2(tx, tz); if (M.re) yw += Math.PI; v.yaw = yw; v.hx = Math.sin(yw); v.hz = Math.cos(yw); }
    v.re = M.re; v.brake = M.t > 0.85 ? 0.6 : 0; v.roll = 0; v.steer = 0;
    if (M.t < 1) return;
    if (M.fase === 'entrando') { v.yaw = M.q.yaw; v.re = false; v.manobra = null; v.estacionado = true; this.finish(v); return; }
    if (M.fase === 're') {
      // agora de frente até a faixa
      const p = segAt(v.seg, v.s, [0, 0, 0, 0]);
      const L = Math.hypot(p[0] - bx, p[1] - bz), hh = [v.hx, v.hz];
      v.manobra = { fase: 'saindo', t: 0, dur: Math.max(2.2, L / 1.8), P: [[bx, bz], [bx + hh[0] * L * 0.4, bz + hh[1] * L * 0.4], [p[0] - p[2] * L * 0.4, p[1] - p[3] * L * 0.4], [p[0], p[1]]], re: false, q: M.q, espera: false };
      return;
    }
    // saiu: segue a viagem pela faixa
    v.manobra = null; v.re = false; v.speed = 2; this.place(v);
  },
  reroute(v, hard) {
    const cur = v.seg.i;
    const dest = v.path[v.path.length - 1];
    const avoid = new Set([v.path[v.pi + 1]]);
    const p = findPath(cur, dest, { avoid });
    this.stats.rerouted++;
    if (!p || p.length < 2) { if (hard) this.finish(v, true); return; }
    v.rerouteT = this.clock || 0;
    if (v.seg.inter) { const I = Inter.get(v.seg.i); if (I) I.inside.delete(v); v.granted = -1; }
    if (v.reqI >= 0) { const I = Inter.get(v.reqI); if (I) I.approach.delete(v); v.reqI = -1; }
    // recomeça do lote atual
    v.path = p; v.pi = 0;
    const s = v.s;
    // continua do mesmo ponto do lote (antes voltava para o meio do lote: o carro "pulava" alguns metros)
    const px0 = v.x, pz0 = v.z;
    v.seg = this.makeSeg(v, 0); v.s = Math.min(v.seg.len - 0.1, sProj(v.seg, px0, pz0)); void s;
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
    this.camPos = camPos;
    const counts = {};
    for (const r of Object.values(this.rebMeshes || {})) r.n = 0;
    for (const t in this.meshes) counts[t] = 0;
    const night = U.uNight.value;
    let gl = 0, cn = 0, wn = 0, gw = 0;
    // qualidade dos veículos: até onde vão os detalhes (rodas, vidros) e a própria distância de desenho
    const vq = this.settings.vehQ || 'alta', vl = this.settings.vehLights || 'todas';
    const drawD2 = (this.settings.drawDist * (vq === 'baixa' ? 0.6 : 0.8)) ** 2;
    const wheelD2 = (vq === 'baixa' ? Math.min(350, this.settings.drawDist * 0.18) : vq === 'media' ? Math.min(600, this.settings.drawDist * 0.3) : Math.min(900, this.settings.drawDist * 0.42)) ** 2;
    for (const t in this.glassMeshes) this.glassMeshes[t].visible = vq !== 'baixa';
    for (const r of Object.values(this.rebMeshes || {})) r.g.visible = vq !== 'baixa';
    for (const v of this.list) {
      const PX = v.px ?? v.x, PZ = v.pz ?? v.z, YW = v.yaw ?? Math.atan2(v.hx, v.hz), HX = Math.sin(YW), HZ = Math.cos(YW);
      const dx = PX - camPos.x, dz = PZ - camPos.z;
      if (dx * dx + dz * dz > drawD2) continue;
      if (!v.mk || !this.meshes[v.mk]) v.mk = this.modelKey(v.type, v.id);
      const m = this.meshes[v.mk];
      const k = counts[v.mk];
      if (k >= m.instanceMatrix.count) continue;
      const y = roadSurfaceH(PX, PZ) + 0.02;
      v.y = y;
      const yaw = YW;
      const near = dx * dx + dz * dz < wheelD2;
      // acompanha a subida e a descida da rua
      if (near) {
        const hl = v.len * 0.45;
        const yf = roadSurfaceH(PX + HX * hl, PZ + HZ * hl), yb = roadSurfaceH(PX - HX * hl, PZ - HZ * hl);
        const tp = -Math.atan2(yf - yb, hl * 2);
        v.pitch += (tp - v.pitch) * 0.3;
      } else v.pitch = 0;
      const GI = this.gInfo[v.mk];
      // articulados: o cavalo vai à frente do centro do conjunto
      if (GI && GI.dz) _o.position.set(PX + HX * GI.dz, roadSurfaceH(PX + HX * GI.dz, PZ + HZ * GI.dz) + 0.02, PZ + HZ * GI.dz);
      else _o.position.set(PX, y, PZ);
      _o.rotation.set(v.pitch + v.brake * 0.014 - Math.max(-2, Math.min(2, v.acc || 0)) * 0.005, yaw, v.roll || 0, 'YXZ');
      const sc = v.parking || v.removendo ? Math.max(0.01, v.fade) : 1;
      _o.scale.set(sc, sc, sc);
      _o.updateMatrix();
      m.setMatrixAt(k, _o.matrix);
      m.setColorAt(k, v.color);
      const gmesh = this.glassMeshes[v.mk];
      if (gmesh) gmesh.setMatrixAt(k, _o.matrix);
      counts[v.mk] = k + 1;
      let MR = null;
      if (GI && GI.reb) {
        // reboque: o pino fica atrás do cavalo; o centro do reboque é puxado na direção do pino
        // (ele corta a curva por dentro, como uma carreta de verdade)
        const R = this.rebMeshes[v.mk], rb = GI.reb;
        _lv.set(0, 0, GI.pino).applyMatrix4(_o.matrix);
        const pxp = _lv.x, pzp = _lv.z;
        if (v.rbx === undefined || (v.rbx - pxp) ** 2 + (v.rbz - pzp) ** 2 > (rb.eng + 4) ** 2) { v.rbx = pxp - HX * rb.eng; v.rbz = pzp - HZ * rb.eng; }
        let ddx = pxp - v.rbx, ddz = pzp - v.rbz; const dl = Math.hypot(ddx, ddz) || 1; ddx /= dl; ddz /= dl;
        v.rbx = pxp - ddx * rb.eng; v.rbz = pzp - ddz * rb.eng;
        const ry = roadSurfaceH(v.rbx, v.rbz) + 0.02;
        const yF = roadSurfaceH(v.rbx + ddx * rb.L * 0.4, v.rbz + ddz * rb.L * 0.4), yT = roadSurfaceH(v.rbx - ddx * rb.L * 0.4, v.rbz - ddz * rb.L * 0.4);
        _f.position.set(v.rbx, ry, v.rbz); _f.rotation.set(-Math.atan2(yF - yT, rb.L * 0.8), Math.atan2(ddx, ddz), 0, 'YXZ'); _f.scale.set(sc, sc, sc); _f.updateMatrix();
        if (R && R.n < R.m.instanceMatrix.count) { R.m.setMatrixAt(R.n, _f.matrix); R.m.setColorAt(R.n, v.type === 'onibus' ? v.color : (v.corReb || (v.corReb = REB_COR[v.id % REB_COR.length]))); R.g.setMatrixAt(R.n, _f.matrix); R.n++; }
        MR = _mR.copy(_f.matrix);
        if (near && gw < 6960 && !v.parking) for (const w of rb.wheels) {
          _w.position.set(w.x, w.y, w.z); _w.rotation.set((w.x < 0 ? -1 : 1) * (v.odo || 0) / w.r, w.x < 0 ? Math.PI : 0, 0, 'YXZ'); _w.scale.set(w.w, w.r, w.r); _w.updateMatrix();
          _m2.multiplyMatrices(MR, _w.matrix); this.gWheel.setMatrixAt(gw++, _m2);
        }
      }
      if (GI && near && gw < 6980 && !v.parking) {
        // rodas: giram com a distância andada; as dianteiras esterçam com a direção (v.steer)
        for (const w of GI.wheels) {
          const ang = (v.odo || 0) / w.r;
          const left = w.x < 0;
          const st = w.front ? (v.steer || 0) : 0;
          _w.position.set(w.x, w.y, w.z);
          _w.rotation.set(left ? -ang : ang, st + (left ? Math.PI : 0), 0, 'YXZ');
          _w.scale.set(w.w, w.r, w.r);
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
      if (!v.parking && gl < 2380 && vl !== 'off' && (vl === 'todas' || dx * dx + dz * dz < wheelD2 * 1.5)) {
        // luzes presas à carroceria: posição local (x lado, y altura, z frente) levada pela matriz do
        // carro, então acompanham a curva, a subida, a ponte, a inclinação na curva e a freada
        const M = _mC.copy(_o.matrix), perto = dx * dx + dz * dz < wheelD2 * 1.5, agora = performance.now();
        const LZ = LUZ[v.type] || LUZ.popular, L = (GI ? GI.L : v.len) / 2 + 0.04, W = (GI ? GI.W : v.wid) / 2 - LZ.dx;
        const MT = MR || M, LT = MR ? GI.reb.L / 2 + 0.04 : L, WT = MR ? GI.reb.W / 2 - 0.35 : W;
        const luzT = (lx, ly, lz, s, r, g, b) => { if (gl >= 2398) return; _lv.set(lx, ly, lz).applyMatrix4(MT); setGlow(this.glow, gl++, _lv.x, _lv.y, _lv.z, s, r, g, b); };
        const luz = (lx, ly, lz, s, r, g, b) => { if (gl >= 2398) return; _lv.set(lx, ly, lz).applyMatrix4(M); setGlow(this.glow, gl++, _lv.x, _lv.y, _lv.z, s, r, g, b); };
        const farolOn = night > 0.05 || Weather.rain > 0.35 || Weather.fog > 0.35;
        const kf = Math.max(night, Weather.fog * 0.6, Weather.rain * 0.45);
        const moto = v.type === 'moto';
        // pisca-alerta: parado no ponto, em entrega/coleta ou travado há muito tempo
        const hazard = (v.dwell > 0 || v.stuck > 12) && (agora / 380 | 0) % 2 === 0;
        // seta: planejada antes da conversão e da troca de faixa (pisca do lado certo)
        let sig = 0;
        if (v.sigUntil > (this.clock || 0)) sig = v.sigSide;
        else if (v.nseg && v.nseg.inter && v.nseg.inSide >= 0 && v.nseg.outSide >= 0 && v.seg.len - v.s < 32) sig = turnSide(v.nseg);
        else if (v.seg.inter && v.seg.inSide >= 0 && v.seg.outSide >= 0) sig = turnSide(v.seg);
        const pisca = (agora / 400 | 0) % 2 === 0;
        if (farolOn) {
          // faróis (dois, ou um na moto) e lanternas de posição
          if (moto) { luz(0, LZ.fy, L, 0.5, kf, 0.95 * kf, 0.8 * kf); luz(0, LZ.ty, -L, 0.3, 0.75 * kf, 0.04, 0.03); }
          else for (const sd of [-1, 1]) { luz(sd * W, LZ.fy, L, 0.55, kf, 0.93 * kf, 0.75 * kf); luzT(sd * WT, LZ.ty, -LT, 0.34, 0.7 * kf, 0.04, 0.03); }
          // caminhões e ônibus: luzes de gabarito âmbar no alto e nas laterais
          if (LZ.gab && perto) {
            for (const sd of [-1, 1]) { luz(sd * (W + LZ.dx - 0.1), LZ.gab, L - 0.1, 0.22, 0.9 * kf, 0.5 * kf, 0.05); luzT(sd * (WT + 0.37), 0.9, 0, 0.2, 0.9 * kf, 0.45 * kf, 0.04); luzT(sd * (WT + 0.25), MR ? 3.8 : LZ.gab, -LT + 0.1, 0.22, 0.8 * kf, 0.05, 0.03); }
          }
          // fachos no chão: um por farol, presos ao carro (sobem e descem com a rua e viram junto na curva)
          if (this.settings.lightDecals && cn < 1396 && perto) {
            const nf = moto ? [0] : [-W * 0.9, W * 0.9];
            for (const ox of nf) {
              _lv.set(ox, 0.1 - LZ.fy * 0 + 0.0, L).applyMatrix4(M);
              _f.position.set(_lv.x, roadSurfaceH(_lv.x, _lv.z) + 0.1, _lv.z);
              _f.rotation.set(v.pitch || 0, yaw + ox * -0.02, v.roll || 0, 'YXZ');
              _f.scale.set(moto ? 3.4 : 2.9, 1, moto ? 8 : 9.5); _f.updateMatrix();
              this.cones.setMatrixAt(cn++, _f.matrix);
            }
          }
        }
        // luz de freio: mais forte que a lanterna, cresce com a desaceleração (v.brake)
        if (v.brake > 0.15 && perto) {
          const kb = 0.45 + v.brake * 0.55;
          if (moto) luz(0, LZ.ty, -L - 0.02, 0.42 + v.brake * 0.2, kb, 0.05, 0.03);
          else { for (const sd of [-1, 1]) luzT(sd * WT, LZ.ty, -LT - 0.02, 0.5 + v.brake * 0.28, kb, 0.05, 0.03); if (LZ.brake3 && !MR) luz(0, LZ.brake3, -L + 0.25, 0.3, kb, 0.04, 0.03); }
        }
        if (perto && hazard) for (const sd of [-1, 1]) { luzT(sd * (WT + 0.1), LZ.ty, -LT, 0.48, 1.0, 0.55, 0.05); luz(sd * (W + 0.1), LZ.fy - 0.05, L, 0.48, 1.0, 0.55, 0.05); }
        else if (perto && sig && pisca) {
          // lado direito do carro = x negativo no modelo
          const sx = -sig * (W + (moto ? 0.15 : 0.12));
          luz(sx, LZ.fy - 0.05, L, 0.46, 1.0, 0.55, 0.05); luzT(-sig * (WT + 0.12), LZ.ty, -LT, 0.46, 1.0, 0.55, 0.05);
          if (!moto) luz(-sig * (W + LZ.dx + 0.03), LZ.fy, L * 0.55, 0.26, 1.0, 0.55, 0.05);
        }
        // giroflex só em atendimento de emergência: polícia vermelho/azul, ambulância vermelho/branco,
        // bombeiros vermelho; alterna esquerda e direita
        // luz de ré (manobra saindo da vaga de bico)
        if (v.re) for (const sd of [-1, 1]) luzT(sd * WT * 0.55, LZ.ty - 0.05, -LT - 0.03, 0.4, 1.0, 1.0, 0.95);
        if (v.siren) {
          const fase = (agora / 160 | 0) % 4, esq = fase === 0 || fase === 1, hy = LZ.giro || 2.0;
          const C2 = v.type === 'policia' ? [0.15, 0.3, 1] : v.type === 'ambulancia' ? [1, 1, 1] : [1, 0.25, 0.05];
          luz(0.38, hy, LZ.giroZ || 0, esq ? 0.95 : 0.25, esq ? 1 : 0.15, 0.06, 0.05);
          luz(-0.38, hy, LZ.giroZ || 0, esq ? 0.25 : 0.95, (esq ? 0.15 : 1) * C2[0], (esq ? 0.15 : 1) * C2[1], (esq ? 0.15 : 1) * C2[2]);
        }
      }
    }
    // carros da cidade estacionados (frota persistente): ficam no mapa até o dono voltar
    if (G.frota) {
      const lim2 = Math.min(drawD2, (vq === 'baixa' ? 450 : vq === 'media' ? 750 : 1100) ** 2);
      for (const id in G.frota.carros) {
        const car = G.frota.carros[id];
        if (car.estado !== 'estacionado') continue;
        const dx = car.x - camPos.x, dz = car.z - camPos.z;
        if (dx * dx + dz * dz > lim2) continue;
        if (!car.mk || !this.meshes[car.mk]) car.mk = this.modelKey(car.tipo, car.id);
        const m = this.meshes[car.mk]; const c = counts[car.mk];
        if (!m || c >= m.instanceMatrix.count) continue;
        const yy = car.y ?? (car.y = roadSurfaceH(car.x, car.z) + 0.02);
        _o.position.set(car.x, yy, car.z); _o.rotation.set(0, car.yaw || 0, 0); _o.scale.set(1, 1, 1); _o.updateMatrix();
        m.setMatrixAt(c, _o.matrix);
        m.setColorAt(c, Frota.cor(car));
        if (this.glassMeshes[car.mk]) this.glassMeshes[car.mk].setMatrixAt(c, _o.matrix);
        counts[car.mk] = c + 1;
      }
    }
    for (const t in this.meshes) {
      const m = this.meshes[t];
      m.count = counts[t];
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      const gmesh = this.glassMeshes[t];
      if (gmesh) { gmesh.count = counts[t]; gmesh.instanceMatrix.needsUpdate = true; }
    }
    for (const r of Object.values(this.rebMeshes || {})) { r.m.count = r.n; r.g.count = r.n; r.m.instanceMatrix.needsUpdate = true; r.g.instanceMatrix.needsUpdate = true; if (r.m.instanceColor) r.m.instanceColor.needsUpdate = true; }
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
const _o = new THREE.Object3D(), _f = new THREE.Object3D(), _lv = new THREE.Vector3(), _mC = new THREE.Matrix4(), _mR = new THREE.Matrix4();
// onde ficam as luzes em cada tipo: dx recuo da lateral, fy altura do farol, ty da lanterna,
// brake3 terceira luz de freio, gab luzes de gabarito, giro altura do giroflex
const LUZ = {
  popular: { dx: 0.22, fy: 0.62, ty: 0.78 }, sedan: { dx: 0.24, fy: 0.62, ty: 0.8, brake3: 1.15 }, suv: { dx: 0.24, fy: 0.78, ty: 0.95, brake3: 1.6 },
  picape: { dx: 0.24, fy: 0.78, ty: 0.85 }, van: { dx: 0.22, fy: 0.75, ty: 0.95, brake3: 2.1 }, moto: { dx: 0, fy: 0.95, ty: 0.85 },
  entrega: { dx: 0.25, fy: 0.85, ty: 0.9, gab: 2.9 }, caminhao: { dx: 0.28, fy: 0.95, ty: 0.95, gab: 3.3 }, lixo: { dx: 0.28, fy: 0.95, ty: 0.95, gab: 3.0 },
  onibus: { dx: 0.3, fy: 0.85, ty: 1.0, gab: 3.05 }, policia: { dx: 0.24, fy: 0.62, ty: 0.8, giro: 1.55 }, ambulancia: { dx: 0.24, fy: 0.8, ty: 1.0, giro: 2.55, giroZ: 1.2 },
  bombeiros: { dx: 0.28, fy: 0.95, ty: 1.0, giro: 3.05, giroZ: 2.0, gab: 3.0 }
};
function G_HALF() { return GRID * TILE / 2; }
function setGlow(mesh, k, x, y, z, s, r, g, b) {
  _o.position.set(x, y, z); _o.rotation.set(0, 0, 0); _o.scale.set(s, 1, s); _o.updateMatrix();
  mesh.setMatrixAt(k, _o.matrix);
  mesh.instanceColor.setXYZ(k, r, g, b);
}
const CAR_COLORS = [[0.95, 0.95, 0.95], [0.95, 0.95, 0.95], [0.95, 0.95, 0.95], [0.7, 0.72, 0.75], [0.7, 0.72, 0.75], [0.45, 0.46, 0.48], [0.08, 0.08, 0.09], [0.08, 0.08, 0.09], [0.6, 0.08, 0.08], [0.12, 0.22, 0.5], [0.85, 0.65, 0.2], [0.25, 0.4, 0.25], [0.5, 0.35, 0.25]];
const REB_COR = [[0.94, 0.94, 0.92], [0.85, 0.2, 0.15], [0.2, 0.35, 0.6], [0.9, 0.9, 0.88], [0.3, 0.5, 0.3], [0.75, 0.75, 0.72]].map((c) => new THREE.Color(c[0], c[1], c[2]));
const PARK_COL = CAR_COLORS.map((c) => new THREE.Color(c[0], c[1], c[2]));
export const PARADO_MAX = 30; // segundos reais
// estado da IA de cada veículo (nomes que aparecem no painel e no modo diagnóstico)
export function estadoIA(v) {
  if (v.removendo) return 'recuperando bloqueio';
  if (v.parking) return 'estacionando';
  if (v.dwell > 0) return v.kind === 'bus' ? 'parado no ponto' : 'realizando entrega';
  const clk = Traffic.clock || 0;
  if (v.rerouted && v.stuck > 0 && clk - (v.rerouteT || 0) < 3) return 'recalculando rota';
  if (v.seg && v.seg.inter) return v.seg.turn || v.seg.uturn || v.seg.round ? 'realizando conversão' : 'liberando cruzamento';
  if (v.trocandoFaixa > clk) return 'mudando de faixa';
  if (v.why === 'red') return 'aguardando semáforo';
  if (['conf', 'yield', 'stop', 'turn', 'ped', 'space', 'round'].includes(v.why)) return 'aguardando passagem';
  if (v.nseg && v.nseg.inter) { if (v.granted === v.nseg.i) return 'cruzamento reservado'; return v.speed < 1 ? 'aguardando passagem' : 'aproximando-se de cruzamento'; }
  if (v.brake > 0.3) return 'reduzindo velocidade';
  return v.speed < 0.3 ? 'parado na fila' : 'circulando';
}
export const MOTIVO_PARADA = { red: 'sinal vermelho', conf: 'outro veículo cruzando o caminho', yield: 'dando preferência', stop: 'parada obrigatória (PARE)', turn: 'esperando a vez de virar', ped: 'pedestre atravessando', space: 'sem espaço do outro lado do cruzamento', round: 'esperando espaço na rotatória' };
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
// posição ao longo do trecho mais perto de um ponto (amostrado)
function sProj(seg, x, z) {
  let best = 0, bd = 1e9; const p = [0, 0, 0, 0];
  for (let k = 0; k <= 24; k++) { const s = seg.len * k / 24; segAt(seg, s, p); const d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < bd) { bd = d; best = s; } }
  return best;
}
export { laneOffsets, segAt, buildSeg, sProj };
const _w = new THREE.Object3D(), _m2 = new THREE.Matrix4();
