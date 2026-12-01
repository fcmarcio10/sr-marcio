// Busca de caminhos no grafo viário: A* para veículos (respeita mão única), caminhos a pé
// e distâncias pela rede (cobertura de serviços).
import { GRID, ROAD_TYPES, TILE, DX, DZ } from '../core/config.js';
import { G } from '../core/state.js';
import { Heap } from '../core/util.js';
import { canDrive, linkTo, Roads, isIntersection } from './roads.js';

export const Net = {
  comp: new Int32Array(GRID * GRID).fill(-1), compVer: -1, outside: new Set(),
  congestion: new Float32Array(GRID * GRID),   // 0 livre .. 1 parado (média móvel)
  flow: new Float32Array(GRID * GRID),         // veículos por hora (estimado)
  speedAvg: new Float32Array(GRID * GRID)
};

// Componentes conectados (ignora mão única) e quais tocam a borda do mapa (ligação com o resto do país)
export function updateComponents() {
  if (Net.compVer === Roads.version) return;
  Net.compVer = Roads.version;
  const comp = Net.comp; comp.fill(-1);
  Net.outside = new Set();
  let c = 0;
  const q = new Int32Array(GRID * GRID);
  for (let s = 0; s < GRID * GRID; s++) {
    if (!G.road[s] || comp[s] >= 0) continue;
    let h = 0, t = 0; q[t++] = s; comp[s] = c;
    let edge = false;
    while (h < t) {
      const i = q[h++];
      const x = i % GRID, z = (i / GRID) | 0;
      if (x === 0 || z === 0 || x === GRID - 1 || z === GRID - 1) edge = true;
      for (let d = 0; d < 4; d++) {
        if (!linkTo(i, d)) continue;
        const j = i + DZ[d] * GRID + DX[d];
        if (comp[j] < 0) { comp[j] = c; q[t++] = j; }
      }
    }
    if (edge) Net.outside.add(c);
    c++;
  }
}
export function connectedToOutside(i) { updateComponents(); return i >= 0 && Net.outside.has(Net.comp[i]); }
export function sameComp(a, b) { updateComponents(); return a >= 0 && b >= 0 && Net.comp[a] >= 0 && Net.comp[a] === Net.comp[b]; }

function tileCost(i) {
  const T = ROAD_TYPES[G.road[i]];
  const v = T.speed / 3.6;
  let c = TILE / v * (1 + Net.congestion[i] * 3);
  if (isIntersection(i)) c += 2.5;
  return c;
}

const gScore = new Float32Array(GRID * GRID);
const came = new Int32Array(GRID * GRID);
const stamp = new Int32Array(GRID * GRID);
let curStamp = 1;

// A* para veículos: retorna lista de lotes da via (de -> para) ou null
export function findPath(from, to, opts = {}) {
  if (from < 0 || to < 0 || !G.road[from] || !G.road[to]) return null;
  if (from === to) return [from];
  if (!sameComp(from, to)) return null;
  curStamp++;
  const st = curStamp;
  const tx = to % GRID, tz = (to / GRID) | 0;
  const vmax = 80 / 3.6;
  const h = (i) => (Math.abs(i % GRID - tx) + Math.abs(((i / GRID) | 0) - tz)) * TILE / vmax;
  const open = new Heap();
  gScore[from] = 0; came[from] = -1; stamp[from] = st;
  open.push(from, h(from));
  let expanded = 0;
  const maxExp = opts.maxExp || 60000;
  const avoid = opts.avoid;
  while (open.size) {
    const i = open.pop();
    if (i === to) break;
    if (++expanded > maxExp) return null;
    const gi = gScore[i];
    const prev = came[i];
    for (let d = 0; d < 4; d++) {
      if (!canDrive(i, d)) continue;
      const j = i + DZ[d] * GRID + DX[d];
      if (j === prev && !opts.allowUturn) continue;
      let c = tileCost(j);
      if (avoid && avoid.has(j)) c += 60;
      // veículo pesado foge das ruas residenciais (só entra nelas no começo e no fim)
      if (opts.pesado && j !== to && ROAD_TYPES[G.road[j]].cls === 1) c *= 3.5;
      // penalidade por curva
      if (prev >= 0) {
        const pd = (i - prev === -GRID) ? 0 : (i - prev === 1) ? 1 : (i - prev === GRID) ? 2 : 3;
        if (pd !== d) c += 1.2;
      }
      const ng = gi + c;
      if (stamp[j] !== st || ng < gScore[j]) {
        stamp[j] = st; gScore[j] = ng; came[j] = i;
        open.push(j, ng + h(j));
      }
    }
  }
  if (stamp[to] !== st) {
    // tenta permitindo meia-volta (becos sem saída)
    if (!opts.allowUturn) return findPath(from, to, { ...opts, allowUturn: true });
    return null;
  }
  const path = [];
  let k = to, guard = 0;
  while (k !== -1 && guard++ < 20000) { path.push(k); if (k === from) break; k = came[k]; }
  path.reverse();
  return path[0] === from ? path : null;
}

// Caminho a pé (ignora mão única; evita rodovia)
export function findWalkPath(from, to, maxLen = 80) {
  if (from < 0 || to < 0) return null;
  if (from === to) return [from];
  curStamp++;
  const st = curStamp;
  const q = [from]; stamp[from] = st; came[from] = -1; gScore[from] = 0;
  let h = 0;
  while (h < q.length) {
    const i = q[h++];
    if (i === to) break;
    if (gScore[i] > maxLen) continue;
    for (let d = 0; d < 4; d++) {
      if (!linkTo(i, d)) continue;
      const j = i + DZ[d] * GRID + DX[d];
      if (stamp[j] === st) continue;
      if (G.road[j] === 5 && j !== to) continue;
      stamp[j] = st; came[j] = i; gScore[j] = gScore[i] + 1;
      q.push(j);
    }
  }
  if (stamp[to] !== st) return null;
  const path = [];
  let k = to;
  while (k !== -1) { path.push(k); k = came[k]; }
  return path.reverse();
}

// Distâncias pela rede a partir de um lote (em lotes), até um limite. Retorna Map lote->distância
export function roadDistances(from, maxD) {
  const res = new Map();
  if (from < 0 || !G.road[from]) return res;
  const open = new Heap();
  open.push(from, 0); res.set(from, 0);
  while (open.size) {
    const key = open.peekKey();
    const i = open.pop();
    if (key > res.get(i)) continue;
    const di = res.get(i);
    for (let d = 0; d < 4; d++) {
      if (!linkTo(i, d)) continue;
      const j = i + DZ[d] * GRID + DX[d];
      const T = ROAD_TYPES[G.road[j]];
      const nd = di + (T.cls >= 3 ? 0.8 : 1);
      if (nd > maxD) continue;
      const old = res.get(j);
      if (old === undefined || nd < old) { res.set(j, nd); open.push(j, nd); }
    }
  }
  return res;
}

// Rotas guardadas: o mesmo trajeto pedido várias vezes não é recalculado (vale enquanto as ruas não
// mudam e por 40 s de relógio; o trânsito pesado faz a rota ser refeita na hora certa).
const cacheRotas = new Map();
export function rotaGuardada(from, to, opts = {}) {
  const k = from * 40000 + to + (opts.pesado ? 0.5 : 0);
  const agora = performance.now();
  const c = cacheRotas.get(k);
  if (c && c.ver === Roads.version && agora - c.t < 40000) { Net.cacheHits = (Net.cacheHits || 0) + 1; return c.p ? c.p.slice() : null; }
  const p = findPath(from, to, opts);
  if (cacheRotas.size > 4000) cacheRotas.clear();
  cacheRotas.set(k, { p, ver: Roads.version, t: agora });
  Net.cacheMiss = (Net.cacheMiss || 0) + 1;
  return p ? p.slice() : null;
}
