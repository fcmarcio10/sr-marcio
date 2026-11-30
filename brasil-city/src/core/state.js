// Estado do jogo: tudo o que é salvo e lido pelos sistemas.
import { GRID, TILE, HALF, SECTORS, SECTOR } from './config.js';

export const N = GRID * GRID;
export const G = {};

export function resetState(opts) {
  Object.keys(G).forEach((k) => delete G[k]);
  Object.assign(G, {
    version: 1,
    id: opts.id || ('c' + Date.now().toString(36)),
    name: opts.name || 'Nova Cidade',
    region: opts.region || 'sudeste',
    scenario: opts.scenario || 'interior',
    mode: opts.mode || 'carreira',
    unlimited: !!opts.unlimited,
    seed: opts.seed ?? (typeof window !== 'undefined' && window.__seed) ?? Math.floor(Math.random() * 1e9),
    money: opts.mode === 'livre' ? 5000000 : 400000,
    day: 1, minute: 6 * 60 + 30,
    heights: new Float32Array((GRID + 1) * (GRID + 1)),
    road: new Uint8Array(N),
    roadFlags: new Uint8Array(N),   // ver roads.js
    zone: new Uint8Array(N),
    bld: new Int32Array(N).fill(-1),
    tree: new Uint8Array(N),
    misc: new Uint8Array(N),        // 1 = linha de energia
    water: new Uint8Array(N),       // 1 = água (derivado do terreno)
    unlocked: new Uint8Array(SECTORS * SECTORS),
    landValue: new Float32Array(N),
    pollution: new Float32Array(N),
    crime: new Float32Array(N),
    noise: new Float32Array(N),
    explored: 0,
    buildings: new Map(),
    nextBld: 1,
    stops: new Map(),               // índice do lote da via -> parada
    lines: [],
    nextLine: 1,
    taxes: { res: 9, com: 10, ind: 11, off: 10 },
    budget: { energia: 100, agua: 100, saude: 100, educacao: 100, seguranca: 100, bombeiros: 100, limpeza: 100, transporte: 100, lazer: 100, vias: 100 },
    loans: [],
    history: [],                    // estatísticas por dia
    finance: { lastIncome: 0, lastExpense: 0, today: { inc: {}, exp: {} }, yesterday: { inc: {}, exp: {} } },
    objectives: { done: [] },
    stats: {},
    flags: {}
  });
  if (G.mode === 'livre') G.unlocked.fill(1);
  else {
    const c = SECTORS / 2;
    for (const sx of [c - 1, c]) for (const sz of [c - 1, c]) G.unlocked[sz * SECTORS + sx] = 1;
  }
  return G;
}

export const idx = (x, z) => z * GRID + x;
export const inb = (x, z) => x >= 0 && z >= 0 && x < GRID && z < GRID;
export const tx = (i) => i % GRID;
export const tz = (i) => (i / GRID) | 0;
export const cx = (x) => (x + 0.5) * TILE - HALF;   // centro do lote no mundo
export const cz = (z) => (z + 0.5) * TILE - HALF;
export const toTile = (w) => Math.floor((w + HALF) / TILE);
export const hIdx = (i, j) => j * (GRID + 1) + i;

export function heightAt(wx, wz) {
  const fx = (wx + HALF) / TILE, fz = (wz + HALF) / TILE;
  let i = Math.floor(fx), j = Math.floor(fz);
  if (i < 0) i = 0; if (j < 0) j = 0; if (i > GRID - 1) i = GRID - 1; if (j > GRID - 1) j = GRID - 1;
  const u = Math.min(1, Math.max(0, fx - i)), v = Math.min(1, Math.max(0, fz - j));
  const H = G.heights, W = GRID + 1;
  const a = H[j * W + i], b = H[j * W + i + 1], c = H[(j + 1) * W + i], d = H[(j + 1) * W + i + 1];
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}
export function tileH(x, z) {
  const H = G.heights, W = GRID + 1;
  return (H[z * W + x] + H[z * W + x + 1] + H[(z + 1) * W + x] + H[(z + 1) * W + x + 1]) / 4;
}
export function tileSlope(x, z) {
  const H = G.heights, W = GRID + 1;
  const a = H[z * W + x], b = H[z * W + x + 1], c = H[(z + 1) * W + x], d = H[(z + 1) * W + x + 1];
  return Math.max(a, b, c, d) - Math.min(a, b, c, d);
}
export function tileMaxH(x, z) {
  const H = G.heights, W = GRID + 1;
  return Math.max(H[z * W + x], H[z * W + x + 1], H[(z + 1) * W + x], H[(z + 1) * W + x + 1]);
}
export function tileMinH(x, z) {
  const H = G.heights, W = GRID + 1;
  return Math.min(H[z * W + x], H[z * W + x + 1], H[(z + 1) * W + x], H[(z + 1) * W + x + 1]);
}
export function sectorOf(x, z) { return ((z / SECTOR) | 0) * SECTORS + ((x / SECTOR) | 0); }
export function isUnlocked(x, z) { return G.unlocked[sectorOf(x, z)] === 1; }

export function updateWaterTile(x, z) {
  G.water[idx(x, z)] = tileH(x, z) < -0.25 ? 1 : 0;
}
export function updateAllWater() {
  for (let z = 0; z < GRID; z++) for (let x = 0; x < GRID; x++) updateWaterTile(x, z);
}
