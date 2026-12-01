// Geração do terreno: morros, rio, lagoa, mar e a rodovia que liga a cidade ao resto do país.
import { GRID, WATER_LEVEL } from '../core/config.js';
import { G, idx, hIdx, updateAllWater, tileSlope, tileH } from '../core/state.js';
import { mulberry32, clamp, smooth } from '../core/util.js';

function makeNoise(seed) {
  const r = mulberry32(seed);
  const P = 256, perm = new Uint16Array(P * 2), val = new Float32Array(P);
  for (let i = 0; i < P; i++) { perm[i] = i; val[i] = r(); }
  for (let i = P - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
  for (let i = 0; i < P; i++) perm[i + P] = perm[i];
  const at = (x, y) => val[perm[(perm[x & 255] + y) & 511]];
  const n2 = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const u = smooth(x - xi), v = smooth(y - yi);
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
  };
  return (x, y, oct = 4) => {
    let s = 0, a = 1, f = 1, t = 0;
    for (let o = 0; o < oct; o++) { s += n2(x * f, y * f) * a; t += a; a *= 0.5; f *= 2.03; }
    return s / t;
  };
}

// Distância de um ponto até uma polilinha
function distPoly(px, pz, pts) {
  let best = 1e9;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const vx = bx - ax, vz = bz - az;
    const t = clamp(((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz), 0, 1);
    const dx = ax + vx * t - px, dz = az + vz * t - pz;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d < best) best = d;
  }
  return best;
}

function riverPath(r, x0, z0, x1, z1, wig) {
  const pts = [];
  const n = 40;
  const ph = r() * 10, ph2 = r() * 10;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const px = x0 + (x1 - x0) * t, pz = z0 + (z1 - z0) * t;
    const nx = -(z1 - z0), nz = (x1 - x0);
    const L = Math.hypot(nx, nz);
    const off = (Math.sin(t * 5.2 + ph) * 0.6 + Math.sin(t * 11.3 + ph2) * 0.25) * wig * Math.sin(Math.PI * Math.min(1, t * 1.4 + 0.15));
    pts.push([px + nx / L * off, pz + nz / L * off]);
  }
  return pts;
}

export function generateTerrain() {
  const r = mulberry32(G.seed);
  const noise = makeNoise(G.seed + 11);
  const W = GRID + 1;
  const H = G.heights;
  const sc = G.scenario;
  let river, river2 = null, lake = null, coastX = null;
  if (sc === 'litoral') {
    coastX = GRID * 0.80;
    river = riverPath(r, -4, GRID * (0.28 + r() * 0.1), coastX + 6, GRID * (0.34 + r() * 0.1), 7);
  } else if (sc === 'morros') {
    river = riverPath(r, GRID * (0.3 + r() * 0.1), -4, GRID * (0.62 + r() * 0.1), GRID + 4, 10);
    lake = { x: GRID * 0.70, z: GRID * 0.30, r: 9 };
  } else {
    river = riverPath(r, GRID * (0.62 + r() * 0.08), -4, GRID * (0.68 + r() * 0.08), GRID + 4, 12);
    lake = { x: GRID * 0.22, z: GRID * 0.74, r: 6 };
  }
  G.terrainInfo = { river, river2, lake, coastX };

  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const nx = i / GRID, nz = j / GRID;
    let h;
    const n = noise(nx * 4, nz * 4, 5);
    const big = noise(nx * 1.6 + 7, nz * 1.6 + 3, 3);
    if (sc === 'morros') {
      const dc = Math.hypot(nx - 0.5, nz - 0.5);
      const ring = smooth(clamp((dc - 0.26) / 0.3, 0, 1));
      h = 2.2 + n * 3 + ring * (18 + big * 34) + Math.pow(Math.max(0, big - 0.55), 2) * 120;
    } else if (sc === 'litoral') {
      const inland = clamp((coastX - i) / (GRID * 0.8), 0, 1);
      h = 1.4 + n * 3.2 + inland * inland * (10 + big * 16);
      const dCoast = coastX - i;
      if (dCoast < 7) h = Math.min(h, 0.2 + dCoast * 0.22 + n * 0.4);  // praia
      if (dCoast < 0) h = -1.5 + dCoast * 0.25;
    } else {
      h = 2.0 + n * 4.5 + Math.pow(Math.max(0, big - 0.5), 2) * 60;
    }
    // colinas, vales e barrancos de média escala (relevo de verdade em todos os cenários)
    const mid = noise(nx * 3.1 + 19, nz * 3.1 + 5, 4);
    const ridge = 1 - Math.abs(noise(nx * 2.2 + 41, nz * 2.2 + 13, 3) * 2 - 1);
    h += (mid - 0.42) * (sc === 'morros' ? 8 : 13) + Math.pow(ridge, 4) * (sc === 'litoral' ? 5 : 9);
    // morros de verdade em volta da área da cidade (o miolo continua bom para construir)
    {
      const dcen = Math.hypot(nx - 0.5, nz - 0.5);
      const anel = smooth(clamp((dcen - 0.2) / 0.22, 0, 1));
      const morro = noise(nx * 2.4 + 61, nz * 2.4 + 17, 4);
      h += anel * smooth(clamp((morro - 0.36) / 0.34, 0, 1)) * (sc === 'morros' ? 30 : sc === 'litoral' ? 28 : 42);
    }
    if (sc === 'litoral') { const dC = coastX - i; if (dC < 10) h = Math.min(h, 0.2 + Math.max(0, dC) * 0.25 + n * 0.4); if (dC < 0) h = -1.5 + dC * 0.25; }
    // rio
    const dr = distPoly(i, j, river);
    const rw = 2.1;
    if (dr < rw) h = Math.min(h, -2.2 + (dr / rw) * 1.2);
    else if (dr < rw + 3.5) h = Math.min(h, -1.0 + smooth((dr - rw) / 3.5) * 2.2 + n * 0.3);
    else if (dr < rw + 9) h = Math.min(h, 1.2 + smooth((dr - rw - 3.5) / 5.5) * Math.max(0, h - 1.2));
    if (lake) {
      const dl = Math.hypot(i - lake.x, j - lake.z);
      if (dl < lake.r) h = Math.min(h, -2.5 + dl / lake.r * 1.5);
      else if (dl < lake.r + 5) h = Math.min(h, -1 + smooth((dl - lake.r) / 5) * 2.4 + Math.max(0, h - 1.4) * smooth((dl - lake.r) / 5));
    }
    H[j * W + i] = h;
  }
  updateAllWater();

  buildHighway(r);
  placeNatureTrees(r, noise);
}

// Rodovia inicial: liga a borda do mapa à outra borda passando perto do centro.
function buildHighway(r) {
  const sc = G.scenario;
  const W = GRID + 1;
  const tiles = [];
  if (sc === 'litoral') {
    const col = Math.round(GRID * 0.5);
    for (let z = 0; z < GRID; z++) tiles.push([col, z]);
  } else {
    const row = Math.round(GRID * 0.5) + 3;
    for (let x = 0; x < GRID; x++) tiles.push([x, row]);
  }
  // aplaina o caminho da rodovia (cortes e aterros suaves)
  const hs = tiles.map(([x, z]) => Math.max(1.0, tileH(x, z)));
  const sm = hs.map((_, k) => {
    let s = 0, c = 0;
    for (let d = -6; d <= 6; d++) { const v = hs[clamp(k + d, 0, hs.length - 1)]; s += v; c++; }
    return s / c;
  });
  const wasWater = tiles.map(([x, z]) => G.water[idx(x, z)] === 1);
  tiles.forEach(([x, z], k) => {
    if (wasWater[k]) return;
    const target = Math.max(1.0, sm[k]);
    for (const [i, j] of [[x, z], [x + 1, z], [x, z + 1], [x + 1, z + 1]]) H_set(i, j, target, W);
  });
  // suaviza a beira dos cortes e aterros
  const hw = new Map();
  tiles.forEach(([x, z], k) => { hw.set(x + ',' + z, Math.max(1.0, sm[k])); });
  for (const [x, z] of tiles) {
    if (G.water[idx(x, z)]) continue;
    const target = hw.get(x + ',' + z);
    for (let d = 1; d <= 4; d++) {
      const t = d / 5;
      const offs = sc === 'litoral' ? [[x - d, z], [x - d, z + 1], [x + 1 + d, z], [x + 1 + d, z + 1]]
                                    : [[x, z - d], [x + 1, z - d], [x, z + 1 + d], [x + 1, z + 1 + d]];
      for (const [i, j] of offs) {
        if (i < 0 || j < 0 || i > GRID || j > GRID) continue;
        const cur = G.heights[j * W + i];
        if (cur < -0.6) continue;
        G.heights[j * W + i] = target + (cur - target) * t;
      }
    }
  }
  updateAllWater();
  for (const [x, z] of tiles) {
    const i = idx(x, z);
    G.road[i] = 5;
    G.roadFlags[i] = 0;
    if (G.water[i]) G.roadFlags[i] |= 64; // ponte
    G.tree[i] = 0; G.misc[i] = 0;
  }
  G.highwayTiles = tiles.map(([x, z]) => idx(x, z));
}
function H_set(i, j, v, W) { if (i >= 0 && j >= 0 && i < W && j < W) G.heights[j * W + i] = v; }

// Mata nativa e áreas de preservação nas margens e nos morros
function placeNatureTrees(r, noise) {
  const reg = G.region;
  for (let z = 0; z < GRID; z++) for (let x = 0; x < GRID; x++) {
    const i = idx(x, z);
    if (G.water[i] || G.road[i]) continue;
    const slope = tileSlope(x, z);
    const n = noise(x / 9 + 50, z / 9 + 20, 3);
    const nearWater = nearWaterDist(x, z, 3);
    let p = 0;
    if (slope > 4) { p = 0.85; G.misc[i] = 2; }
    else if (nearWater && nearWater <= 2 && tileH(x, z) < 3) { p = 0.75; G.misc[i] = 2; }
    else if (n > 0.62) p = 0.55;
    else if (n > 0.5) p = 0.12;
    else p = 0.025;
    if (r() < p) G.tree[i] = 1 + Math.floor(r() * 6);
  }
  // não deixa mata em cima da rodovia nem colada nela
  for (const i of G.highwayTiles) G.tree[i] = 0;
  void reg;
}

export function nearWaterDist(x, z, R) {
  for (let d = 1; d <= R; d++) {
    for (let k = -d; k <= d; k++) {
      for (const [a, b] of [[x + k, z - d], [x + k, z + d], [x - d, z + k], [x + d, z + k]]) {
        if (a >= 0 && b >= 0 && a < GRID && b < GRID && G.water[b * GRID + a]) return d;
      }
    }
  }
  return 0;
}

export function terrainColorAt(x, z) { void x; void z; }

// Terraplenagem: sobe, desce ou aplaina os cantos de um lote.
export function terraform(x, z, mode, target) {
  const W = GRID + 1;
  const corners = [[x, z], [x + 1, z], [x, z + 1], [x + 1, z + 1]];
  let changed = 0;
  for (const [i, j] of corners) {
    const k = hIdx(i, j);
    const old = G.heights[k];
    let v = old;
    if (mode === 'subir') v = old + 1;
    else if (mode === 'descer') v = Math.max(-3, old - 1);
    else v = old + (target - old) * 0.6;
    if (Math.abs(v - old) > 0.01) { G.heights[k] = v; changed += Math.abs(v - old); }
  }
  void W; void WATER_LEVEL;
  return changed;
}
