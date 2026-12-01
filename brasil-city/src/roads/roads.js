// Sistema viário: dados das vias, conexões, sentido único, pontes e custo de construção.
import { GRID, ROAD_TYPES, DX, DZ, OPP, BRIDGE_COST_MULT } from '../core/config.js';
import { G, idx, inb, tileSlope, isUnlocked, tx, tz } from '../core/state.js';
import { Bus } from '../core/util.js';

export const F_ONEWAY = 7, F_BUMP = 8, F_CTRL = 48, F_BRIDGE = 64, F_B7 = 128;
export const CTRL_AUTO = 0, CTRL_SIGNAL = 1, CTRL_STOP = 2, CTRL_ROUND = 3;

export const Roads = { version: 1, dirtyChunks: new Set() };

export function isRoad(i) { return G.road[i] > 0; }
export function roadType(i) { return ROAD_TYPES[G.road[i]]; }
export function isBridge(i) { return (G.roadFlags[i] & F_BRIDGE) !== 0; }
export function bridgeAxisEW(i) { return (G.roadFlags[i] & F_B7) !== 0; }
export function oneWay(i) { return G.roadFlags[i] & F_ONEWAY; } // 0 = mão dupla; senão direção+1
export function ctrlMode(i) { return (G.roadFlags[i] & F_CTRL) >> 4; }
export function smartSignal(i) { return !isBridge(i) && (G.roadFlags[i] & F_B7) !== 0; }
export function hasBump(i) { return (G.roadFlags[i] & F_BUMP) !== 0; }

// Liga para o vizinho na direção d?
export function linkTo(i, d) {
  const x = tx(i), z = tz(i);
  const nx = x + DX[d], nz = z + DZ[d];
  if (!inb(nx, nz)) return false;
  const j = nz * GRID + nx;
  if (!G.road[j] || !G.road[i]) return false;
  if (isBridge(i) && (bridgeAxisEW(i) ? (d === 0 || d === 2) : (d === 1 || d === 3))) return false;
  if (isBridge(j) && (bridgeAxisEW(j) ? (d === 0 || d === 2) : (d === 1 || d === 3))) return false;
  return true;
}
export function conn(i) {
  let m = 0;
  for (let d = 0; d < 4; d++) if (linkTo(i, d)) m |= 1 << d;
  return m;
}
export function degree(i) { const m = conn(i); return (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1) + ((m >> 3) & 1); }
export function isIntersection(i) { return degree(i) >= 3; }
export function neighbor(i, d) { return i + DZ[d] * GRID + DX[d]; }

// Pode-se andar de i para o vizinho na direção d (respeita mão única)?
export function canDrive(i, d) {
  if (!linkTo(i, d)) return false;
  const ow = oneWay(i);
  if (ow && !isIntersection(i) && ow - 1 !== d) return false;
  const j = neighbor(i, d);
  const owj = oneWay(j);
  if (owj && !isIntersection(j) && owj - 1 !== d) return false;
  return true;
}

// Controle do cruzamento: semáforo, PARE ou rotatória
export function effectiveCtrl(i) {
  if (!isIntersection(i)) return -1;
  const m = ctrlMode(i);
  if (m !== CTRL_AUTO) return m;
  let maxCls = 0, cnt = 0;
  for (let d = 0; d < 4; d++) if (linkTo(i, d)) { const t = ROAD_TYPES[G.road[neighbor(i, d)]]; if (t.cls >= 2) cnt++; maxCls = Math.max(maxCls, t.cls); }
  if (G.road[i] === 5 && maxCls === 5) return CTRL_STOP;
  if (cnt >= 2 && maxCls >= 3) return CTRL_SIGNAL;
  if (degree(i) === 4 && cnt >= 2) return CTRL_SIGNAL;
  return CTRL_STOP;
}

export function markDirty(i) {
  const x = tx(i), z = tz(i);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const xx = x + a, zz = z + b;
    if (inb(xx, zz)) Roads.dirtyChunks.add(((zz >> 4) * (GRID >> 4)) + (xx >> 4));
  }
}

// Caminho em "L" entre dois lotes (primeiro no eixo mais longo)
export function lPath(x0, z0, x1, z1, mode = 'auto') {
  const pts = [];
  const dxs = Math.sign(x1 - x0), dzs = Math.sign(z1 - z0);
  const firstX = mode === 'x' || (mode === 'auto' && Math.abs(x1 - x0) >= Math.abs(z1 - z0));
  let x = x0, z = z0;
  pts.push([x, z]);
  if (firstX) {
    while (x !== x1) { x += dxs; pts.push([x, z]); }
    while (z !== z1) { z += dzs; pts.push([x, z]); }
  } else {
    while (z !== z1) { z += dzs; pts.push([x, z]); }
    while (x !== x1) { x += dxs; pts.push([x, z]); }
  }
  return pts;
}

function beiraDagua(x, z) { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const nx = x + a, nz = z + b; if (nx >= 0 && nz >= 0 && nx < GRID && nz < GRID && G.water[idx(nx, nz)]) return true; } return false; }
// Avalia um traçado: custo, problemas e lotes que viram ponte
export function evaluateRoad(pts, type) {
  const T = ROAD_TYPES[type];
  let cost = 0; const bad = []; const bridges = new Set(); const okTiles = [];
  let lastDir = -1;
  for (let k = 0; k < pts.length; k++) {
    const [x, z] = pts[k];
    const i = idx(x, z);
    let dir = -1;
    if (k > 0) { const [px, pz] = pts[k - 1]; dir = x > px ? 1 : x < px ? 3 : z > pz ? 2 : 0; }
    else if (pts.length > 1) { const [nx2, nz2] = pts[1]; dir = nx2 > x ? 1 : nx2 < x ? 3 : nz2 > z ? 2 : 0; }
    if (!G.unlocked[((z >> 4) * (GRID >> 4)) + (x >> 4)] && !G.road[i]) { bad.push([x, z, 'Área ainda não comprada']); continue; }
    if (G.bld[i] >= 0) { bad.push([x, z, 'Há uma construção aqui']); continue; }
    // área de preservação: a via pode passar (para chegar à ponte, por exemplo), com compensação ambiental
    if (G.misc[i] === 2 && !G.road[i]) cost += 350;
    if (G.road[i] === type) { okTiles.push(i); lastDir = dir; continue; }
    if (G.water[i]) {
      if (G.road[i] && !isBridge(i)) { /* já é via */ }
      const ew = dir === 1 || dir === 3;
      // ponte só em linha reta
      if (k > 0 && lastDir >= 0 && dir !== lastDir) { bad.push([x, z, 'Ponte precisa ser reta']); continue; }
      if (type === 1) { /* rua residencial pode ter ponte, ok */ }
      bridges.add(i);
      cost += T.cost * BRIDGE_COST_MULT;
      okTiles.push(i);
      lastDir = dir;
      void ew;
      continue;
    }
    // na beira da água (cabeceira de ponte) a rampa pode ser mais forte
    if (tileSlope(x, z) > (beiraDagua(x, z) ? 12 : 5.5)) { bad.push([x, z, 'Terreno muito inclinado']); continue; }
    const up = G.road[i] ? Math.max(0, T.cost - ROAD_TYPES[G.road[i]].cost * 0.5) : T.cost;
    cost += up + (G.tree[i] ? 40 : 0) + tileSlope(x, z) * 25;
    okTiles.push(i);
    lastDir = dir;
  }
  // pontes: a sequência de água precisa terminar em terra dos dois lados
  if (bridges.size) {
    let run = 0;
    for (let k = 0; k < pts.length; k++) {
      const i = idx(pts[k][0], pts[k][1]);
      if (bridges.has(i)) { run++; if (run > 14) { bad.push([pts[k][0], pts[k][1], 'Ponte longa demais (máx. 14 lotes)']); } }
      else run = 0;
    }
    const first = idx(pts[0][0], pts[0][1]), last = idx(pts[pts.length - 1][0], pts[pts.length - 1][1]);
    if (bridges.has(first) || bridges.has(last)) bad.push([pts[0][0], pts[0][1], 'A ponte precisa começar e terminar em terra']);
  }
  return { cost: Math.round(cost), bad, bridges, okTiles };
}

export function buildRoad(pts, type, ev) {
  for (let k = 0; k < pts.length; k++) {
    const [x, z] = pts[k];
    const i = idx(x, z);
    if (!ev.okTiles.includes(i)) continue;
    const wasRoad = G.road[i];
    G.road[i] = type;
    G.tree[i] = 0;
    G.zone[i] = 0;
    if (G.misc[i] === 1) G.misc[i] = 0;
    if (ev.bridges.has(i)) {
      let dir = 0;
      if (k > 0) { const [px] = pts[k - 1]; dir = px !== x ? 1 : 0; }
      else if (pts.length > 1) { dir = pts[1][0] !== x ? 1 : 0; }
      G.roadFlags[i] = F_BRIDGE | (dir ? F_B7 : 0);
    } else if (!wasRoad) G.roadFlags[i] = 0;
    markDirty(i);
  }
  Roads.version++;
  Bus.emit('roads-changed');
}

export function removeRoad(i) {
  if (!G.road[i]) return false;
  G.road[i] = 0; G.roadFlags[i] = 0;
  if (G.stops.has(i)) { G.stops.delete(i); Bus.emit('stops-changed'); }
  markDirty(i);
  Roads.version++;
  Bus.emit('roads-changed');
  return true;
}

// Lado da via de onde a construção recebe acesso: retorna a direção (0..3) a partir do lote, ou -1
export function roadAccessDir(x, z, w = 1, d = 1) {
  // procura via encostada no retângulo, preferindo a frente maior
  const cands = [];
  for (let k = 0; k < w; k++) {
    if (inb(x + k, z - 1) && G.road[idx(x + k, z - 1)]) cands.push(0);
    if (inb(x + k, z + d) && G.road[idx(x + k, z + d)]) cands.push(2);
  }
  for (let k = 0; k < d; k++) {
    if (inb(x - 1, z + k) && G.road[idx(x - 1, z + k)]) cands.push(3);
    if (inb(x + w, z + k) && G.road[idx(x + w, z + k)]) cands.push(1);
  }
  if (!cands.length) return -1;
  const cnt = [0, 0, 0, 0];
  for (const c of cands) cnt[c]++;
  let best = -1, bc = 0;
  for (let q = 0; q < 4; q++) {
    // prefere ruas que não são rodovia
    const pref = cnt[q] * 10;
    if (pref > bc) { bc = pref; best = q; }
  }
  return best;
}
// Lote de via que dá acesso à construção (o mais central da frente)
export function accessTile(b) {
  const { x, z, w, d, face } = b;
  const list = [];
  if (face === 0) for (let k = 0; k < w; k++) list.push([x + k, z - 1]);
  if (face === 2) for (let k = 0; k < w; k++) list.push([x + k, z + d]);
  if (face === 3) for (let k = 0; k < d; k++) list.push([x - 1, z + k]);
  if (face === 1) for (let k = 0; k < d; k++) list.push([x + w, z + k]);
  const valid = list.filter(([a, c]) => inb(a, c) && G.road[idx(a, c)]);
  if (!valid.length) return -1;
  const m = valid[(valid.length / 2) | 0];
  return idx(m[0], m[1]);
}

// Distância (em lotes) até a via mais próxima, até R
export function roadDist(x, z, R = 3) {
  for (let r = 1; r <= R; r++) {
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
      if (Math.abs(a) + Math.abs(b) !== r) continue;
      const xx = x + a, zz = z + b;
      if (inb(xx, zz) && G.road[idx(xx, zz)]) return r;
    }
  }
  return 99;
}

export function dirName(d) { return ['norte', 'leste', 'sul', 'oeste'][d]; }
export { OPP, DX, DZ, isUnlocked };
