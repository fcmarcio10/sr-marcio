// Zoneamento e crescimento: os lotes zoneados ganham construções conforme a demanda, o valor do
// terreno, o acesso à rua, a energia e a água. Bairros valorizados trocam casas por prédios.
import { GRID, ZONES, REGIONS } from '../core/config.js';
import { G, idx, inb, isUnlocked } from '../core/state.js';
import { MODELS, MODEL_BY_ID } from '../buildings/catalog.js';
import { canPlace, placeBuilding, removeBuilding, ST_OK, ST_OBRA, ST_ABAND, ST_RUINA, footprint } from '../buildings/buildings.js';
import { lotHasUtilities, S } from './services.js';
import { connectedToOutside } from '../roads/pathfinding.js';
import { roadDist } from '../roads/roads.js';
import { Pop } from './population.js';
import { mulberry32, Bus } from '../core/util.js';

export const Growth = { rng: mulberry32(5), log: [] };

export function canZone(x, z) {
  if (!inb(x, z)) return false;
  const i = idx(x, z);
  return !G.road[i] && !G.water[i] && G.misc[i] !== 2 && isUnlocked(x, z) && G.misc[i] !== 1 && roadDist(x, z, 3) <= 3;
}
export function setZone(x, z, zone) {
  if (zone !== 0 && !canZone(x, z)) return false;
  if (!inb(x, z)) return false;
  const i = idx(x, z);
  if (G.zone[i] === zone) return false;
  if (zone === 0 && G.zone[i]) { G.zone[i] = 0; const bid0 = G.bld[i]; if (bid0 >= 0) { const b0 = G.buildings.get(bid0); if (b0 && b0.zone) b0.mismatch = 1; } return true; }
  G.zone[i] = zone;
  const bid = G.bld[i];
  if (bid >= 0) {
    const b = G.buildings.get(bid);
    if (b && b.zone && b.zone !== zone) b.mismatch = 1;
    if (b && b.zone === zone) b.mismatch = 0;
  }
  return true;
}

function wealthFromLV(lv) { return lv < 0.36 ? 1 : lv < 0.62 ? 2 : 3; }
function zoneDemand(z, dem) {
  const t = ZONES[z].tipo;
  if (t === 'res') return dem.res;
  if (t === 'com') return dem.com;
  if (t === 'ind') return dem.ind;
  if (t === 'off') return dem.off;
  if (t === 'mix') return (dem.res + dem.com) / 2;
  return 0;
}

const CAND = new Map();
function candidatesFor(zone, wealth, region) {
  const key = zone + ':' + wealth + ':' + region;
  let l = CAND.get(key);
  if (l) return l;
  l = MODELS.filter((m) => m.zonas.includes(zone) && (!m.regioes || m.regioes.includes(region)));
  // escolhe pela riqueza (aceita um nível abaixo, com menos chance)
  l = l.map((m) => ({ m, wgt: m.wealth === wealth ? 1 : Math.abs(m.wealth - wealth) === 1 ? 0.22 : 0.03 }));
  CAND.set(key, l);
  return l;
}

function nearbySame(modelId, x, z, R = 4) {
  let n = 0;
  for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) {
    const xx = x + a, zz = z + b;
    if (!inb(xx, zz)) continue;
    const id = G.bld[idx(xx, zz)];
    if (id >= 0) { const o = G.buildings.get(id); if (o && o.m === modelId && o.x === xx && o.z === zz) n++; }
  }
  return n;
}

function zoneRectOk(zone, x, z, w, d) {
  for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) {
    const xx = x + a, zz = z + b;
    if (!inb(xx, zz)) return false;
    const i = idx(xx, zz);
    if (G.zone[i] !== zone || G.bld[i] >= 0) return false;
  }
  return true;
}

// Tenta fazer nascer uma construção no lote (x,z)
function tryGrow(x, z, zone, dem, lv, utils) {
  const r = Growth.rng;
  const wealth = wealthFromLV(lv);
  const cands = candidatesFor(zone, wealth, G.region);
  if (!cands.length) return null;
  // tamanhos maiores só com demanda e valor
  const big = dem > 0.35 && lv > 0.42 && r() < 0.55;
  const pick = [];
  for (const c of cands) {
    const m = c.m;
    const area = m.w * m.d;
    if (area > 1 && !big && !(m.cat === 'ind' && r() < 0.35)) continue;
    if (area >= 6 && lv < 0.6 && m.cat !== 'ind' && m.cat !== 'com') continue;
    // prédios altos precisam de mais valor
    if (m.height > 45 && lv < 0.6) continue;
    if (m.height > 28 && lv < 0.45) continue;
    if (m.cat !== 'casa' && (!utils.p || !utils.w)) continue;
    let wgt = c.wgt;
    if (area > 1) wgt *= 1.8;
    wgt /= 1 + nearbySame(m.id, x, z) * 2.5;
    pick.push([m, wgt]);
  }
  let tot = pick.reduce((s, p) => s + p[1], 0);
  for (let tries = 0; tries < 4 && pick.length; tries++) {
    let q = r() * tot, sel = null, k = 0;
    for (; k < pick.length; k++) { q -= pick[k][1]; if (q <= 0) { sel = pick[k][0]; break; } }
    if (!sel) { sel = pick[pick.length - 1][0]; k = pick.length - 1; }
    // tenta posições do canto para que o lote (x,z) faça parte da área
    for (const face of [2, 0, 1, 3]) {
      const [tw, td] = footprint(sel, face);
      for (let ox = 0; ox < tw; ox++) for (let oz = 0; oz < td; oz++) {
        const bx = x - ox, bz = z - oz;
        if (!zoneRectOk(zone, bx, bz, tw, td)) continue;
        const res = canPlace(sel, bx, bz, { face });
        if (res.ok) return placeBuilding(sel, bx, bz, res.face, { zone });
      }
    }
    tot -= pick[k][1]; pick.splice(k, 1);
  }
  return null;
}

// Passo de crescimento (a cada 10 minutos do jogo)
export function growthStep(dem, money) {
  const r = Growth.rng;
  const pop = Pop.count;
  let budget = Math.min(14, 2 + Math.floor(pop / 1200));
  const tiles = [];
  for (let i = 0; i < GRID * GRID; i++) {
    const z = G.zone[i];
    if (!z || G.bld[i] >= 0 || z === 9) continue;
    if (zoneDemand(z, dem) <= 0.04) continue;
    tiles.push(i);
  }
  // embaralha
  for (let k = tiles.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); const t = tiles[k]; tiles[k] = tiles[j]; tiles[j] = t; }
  let built = 0;
  const blk = { energia: 0, agua: 0, acesso: 0, rodovia: 0 };
  for (const i of tiles) {
    if (budget <= 0) break;
    const zone = G.zone[i];
    const d = zoneDemand(zone, dem);
    if (r() > 0.25 + d) continue;
    const x = i % GRID, z = (i / GRID) | 0;
    // precisa estar encostado numa via ligada ao resto do país (ou a algum emprego)
    let road = -1;
    for (const [a, b] of [[0, -1], [1, 0], [0, 1], [-1, 0], [0, -2], [2, 0], [0, 2], [-2, 0]]) {
      if (inb(x + a, z + b) && G.road[idx(x + a, z + b)]) { road = idx(x + a, z + b); break; }
    }
    if (road < 0) { blk.acesso++; continue; }
    if (!connectedToOutside(road)) { blk.rodovia++; continue; }
    const utils = lotHasUtilities(x, z);
    const zt = ZONES[zone].tipo;
    if (zt !== 'res' && (!utils.p)) { blk.energia++; continue; }
    if (ZONES[zone].dens > 1 && (!utils.p || !utils.w)) { if (!utils.p) blk.energia++; else blk.agua++; continue; }
    const b = tryGrow(x, z, zone, d, G.landValue[i], utils);
    if (b) { budget--; built++; }
  }
  Growth.blocked = blk;
  // área pública: a prefeitura faz praças e quadras nos lotes marcados (se houver dinheiro)
  if (money > 30000 || G.unlimited) {
    for (let k = 0; k < GRID * GRID && built < 99; k += 1) {
      const i = Math.floor(r() * GRID * GRID);
      if (G.zone[i] !== 9 || G.bld[i] >= 0) continue;
      const x = i % GRID, z = (i / GRID) | 0;
      const opts = MODELS.filter((m) => m.zonas.includes(9));
      const m = opts[Math.floor(r() * opts.length)];
      const res = canPlace(m, x, z, {});
      if (res.ok && zoneRectOk(9, x, z, ...footprint(m, res.face))) {
        placeBuilding(m, x, z, res.face, { zone: 9 });
        Bus.emit('spend', { valor: m.custo, cat: 'lazer', motivo: 'Praça em área pública' });
        break;
      }
      if (k > 400) break;
    }
  }
  return built;
}

// Troca de construções por outras melhores (valorização) e limpeza de abandonadas
export function renewalStep(dem) {
  const r = Growth.rng;
  const list = [...G.buildings.values()];
  let changed = 0;
  for (let t = 0; t < 40 && list.length; t++) {
    const b = list[Math.floor(r() * list.length)];
    if (!b.zone || b.zone === 9) continue;
    const m = MODEL_BY_ID(b.m);
    // abandonada ou em ruínas: demolida depois de um tempo
    if ((b.st === ST_ABAND && b.abandT > 60 * 30) || b.st === ST_RUINA || b.mismatch > 0) {
      if (b.mismatch && b.mismatch < 60 * 20) continue;
      Pop.evict(b, true);
      removeBuilding(b.id, 'renovação');
      changed++;
      continue;
    }
    if (b.st !== ST_OK || b.age < 2) continue;
    const i = idx(b.x, b.z);
    const lv = G.landValue[i];
    const want = wealthFromLV(lv);
    const d = zoneDemand(b.zone, dem);
    if (d < 0.25 || b.hap < 0.55) continue;
    const better = want > m.wealth || (ZONES[b.zone].dens >= 2 && m.cat === 'casa');
    if (!better) continue;
    if (r() > 0.25) continue;
    // substitui por um modelo melhor no mesmo lugar (ou maior, se houver espaço)
    const utils = lotHasUtilities(b.x, b.z);
    const old = { x: b.x, z: b.z, zone: b.zone };
    const saved = Pop.evict(b, true);
    removeBuilding(b.id, 'valorização');
    const nb = tryGrow(old.x, old.z, old.zone, d, lv + 0.05, utils);
    if (nb) changed++;
    if (nb && MODEL_BY_ID(nb.m).height > 24) { Bus.emit('notice', { tipo: 'info', txt: `Bairro valorizou: ${m.nome} deu lugar a ${MODEL_BY_ID(nb.m).nome}.`, x: nb.wx, z: nb.wz }); }
    void saved;
  }
  return changed;
}

// Avanço das obras (a cada minuto do jogo)
export function constructionStep(minutes) {
  for (const b of G.buildings.values()) {
    if (b.st !== ST_OBRA) continue;
    if (b.acc < 0) continue;
    const m = MODEL_BY_ID(b.m);
    const total = 60 * (1.5 + Math.min(10, (m.floors || 1) * 0.22) + (m.w * m.d - 1) * 0.6);
    b.prog += minutes / total;
    if (b.prog >= 1) {
      b.prog = 1; b.st = ST_OK; b.age = 0;
      S.dirtyNet = true; S.dirtyCov = true;
      Bus.emit('building-done', b);
    }
  }
}
export { REGIONS };
