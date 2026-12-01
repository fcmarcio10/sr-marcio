// Desenho das vias: asfalto, calçadas, meio-fio, faixas, faixas de pedestre, canteiros, pontes.
import * as THREE from 'three';
import { GRID, TILE, ROAD_TYPES, WATER_LEVEL, DX, DZ } from '../core/config.js';
import { G, idx, inb, heightAt, cx, cz, toTile } from '../core/state.js';
import { C } from '../engine/geobuilder.js';
import { makeRoadMaterial } from '../engine/materials.js';
import { vagasDoLote } from './vagas.js';
import { Roads, conn, isBridge, oneWay, effectiveCtrl, hasBump, CTRL_ROUND, CTRL_SIGNAL, isIntersection, neighbor } from './roads.js';

export const DECK_H = WATER_LEVEL + 3.4;
const CH = 16, NCH = GRID / CH;

// Distância do centro do lote até a linha onde o pedestre anda (calçada) e atravessa (faixa)
export function cruzaOff(i) {
  const T = ROAD_TYPES[G.road[i]];
  let A = T.asphalt;
  const m = conn(i);
  const reto = m === 5 || m === 10;
  if (isIntersection(i) || !reto) for (let d = 0; d < 4; d++) if (m & (1 << d)) { const j = neighbor(i, d); if (j >= 0 && G.road[j]) A = Math.max(A, ROAD_TYPES[G.road[j]].asphalt); }
  return A / 2 + (TILE / 2 - A / 2) * 0.5;
}
// Altura da superfície da via (terreno, ou tabuleiro da ponte com rampa de acesso)
export function roadSurfaceH(wx, wz) {
  const x = toTile(wx), z = toTile(wz);
  if (!inb(x, z)) return heightAt(wx, wz);
  const i = idx(x, z);
  if (G.road[i] && isBridge(i)) return DECK_H;
  let h = heightAt(wx, wz);
  if (G.road[i]) {
    const lx = (wx - cx(x)) / TILE, lz = (wz - cz(z)) / TILE; // -0.5..0.5
    for (let d = 0; d < 4; d++) {
      const nx = x + DX[d], nz = z + DZ[d];
      if (!inb(nx, nz)) continue;
      const j = idx(nx, nz);
      if (G.road[j] && isBridge(j)) {
        const along = d === 0 ? -lz : d === 2 ? lz : d === 1 ? lx : -lx; // -0.5..0.5 em direção à ponte
        const t = Math.max(0, along + 0.5);
        const k = t * t * (3 - 2 * t);
        h = h + (DECK_H - h) * k;
      }
    }
  }
  return h;
}

const COL = {
  asf: '#3b3d42', asfHw: '#35373b', side: '#b9b5ab', paver: '#a8786a', paverG: '#9d9c97', curb: '#d9d7d0',
  white: '#f1f1ec', yellow: '#efbd1f', grass: '#55803a', shoulder: '#8c8273', deck: '#a29f98', barrier: '#c9c6bd', pillar: '#8f8c86'
};

class MeshAcc {
  constructor() { this.p = []; this.c = []; this.m = []; this.n = []; }
  v(x, y, z, col, mat, nx = 0, ny = 1, nz = 0) { this.p.push(x, y, z); this.c.push(col[0], col[1], col[2]); this.m.push(mat); this.n.push(nx, ny, nz); }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.m, 1));
    g.computeBoundingSphere();
    return g;
  }
}

// Retângulo deitado acompanhando a superfície (coordenadas do mundo)
function rect(acc, x0, z0, x1, z1, y, col, mat, step = 3.5) {
  if (x1 < x0) { const t = x0; x0 = x1; x1 = t; }
  if (z1 < z0) { const t = z0; z0 = z1; z1 = t; }
  const nx = Math.max(1, Math.ceil(Math.abs(x1 - x0) / step)), nz = Math.max(1, Math.ceil(Math.abs(z1 - z0) / step));
  const cc = C(col);
  for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
    const xa = x0 + (x1 - x0) * a / nx, xb = x0 + (x1 - x0) * (a + 1) / nx;
    const za = z0 + (z1 - z0) * b / nz, zb = z0 + (z1 - z0) * (b + 1) / nz;
    const P = [[xa, za], [xa, zb], [xb, zb], [xb, za]];
    const H = P.map(([px, pz]) => roadSurfaceH(px, pz) + y);
    for (const k of [0, 1, 2, 0, 2, 3]) acc.v(P[k][0], H[k], P[k][1], cc, mat);
  }
}
// Faixa curva (anel) entre ângulos a0..a1, raios r0..r1, centro (ox, oz)
function arcBand(acc, ox, oz, r0, r1, a0, a1, y, col, mat, segs = 8) {
  const cc = C(col);
  for (let s = 0; s < segs; s++) {
    const t0 = a0 + (a1 - a0) * s / segs, t1 = a0 + (a1 - a0) * (s + 1) / segs;
    const P = [
      [ox + Math.cos(t0) * r0, oz + Math.sin(t0) * r0], [ox + Math.cos(t0) * r1, oz + Math.sin(t0) * r1],
      [ox + Math.cos(t1) * r1, oz + Math.sin(t1) * r1], [ox + Math.cos(t1) * r0, oz + Math.sin(t1) * r0]
    ];
    const H = P.map(([px, pz]) => roadSurfaceH(px, pz) + y);
    // garante a face para cima
    const cr = (P[1][0] - P[0][0]) * (P[3][1] - P[0][1]) - (P[1][1] - P[0][1]) * (P[3][0] - P[0][0]);
    const order = cr < 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    for (const k of order) acc.v(P[k][0], H[k], P[k][1], cc, mat);
  }
}
function disk(acc, ox, oz, r, y, col, mat, segs = 16) {
  const cc = C(col);
  for (let s = 0; s < segs; s++) {
    const t0 = s / segs * Math.PI * 2, t1 = (s + 1) / segs * Math.PI * 2;
    const P = [[ox, oz], [ox + Math.cos(t1) * r, oz + Math.sin(t1) * r], [ox + Math.cos(t0) * r, oz + Math.sin(t0) * r]];
    for (const q of P) acc.v(q[0], roadSurfaceH(q[0], q[1]) + y, q[1], cc, mat);
  }
}
// Polígono convexo em leque (lista de pontos x,z), virado para cima
function fan(acc, pts, y, col, mat) {
  const cc = C(col);
  const H = pts.map(([px, pz]) => roadSurfaceH(px, pz) + y);
  for (let k = 1; k < pts.length - 1; k++) {
    const a = pts[0], b = pts[k], c = pts[k + 1];
    const cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const tri = cr < 0 ? [0, k, k + 1] : [0, k + 1, k];
    for (const q of tri) acc.v(pts[q][0], H[q], pts[q][1], cc, mat);
  }
}
// Parede vertical (meio-fio, mureta)
function wall(acc, x0, z0, x1, z1, yb, yt, col, mat) {
  const cc = C(col);
  const ha = roadSurfaceH(x0, z0), hb = roadSurfaceH(x1, z1);
  const nx = -(z1 - z0), nz = x1 - x0, L = Math.hypot(nx, nz) || 1;
  const P = [[x0, ha + yb, z0], [x1, hb + yb, z1], [x1, hb + yt, z1], [x0, ha + yt, z0]];
  for (const k of [0, 1, 2, 0, 2, 3]) acc.v(P[k][0], P[k][1], P[k][2], cc, mat, nx / L, nz / L * 0, nz / L);
  for (const k of [0, 2, 1, 0, 3, 2]) acc.v(P[k][0], P[k][1], P[k][2], cc, mat, -nx / L, 0, -nz / L);
}

const Y_ASF = 0.06, Y_MARK = 0.075, Y_SIDE = 0.2;

function sideMat(i) {
  const lv = G.landValue[i] || 0;
  const t = G.road[i];
  if (t >= 3 || lv > 0.55) return [2, lv > 0.7 ? COL.paverG : COL.paver];
  return [1, COL.side];
}

// Desenha um lote de via
function buildTile(acc, i) {
  const x = i % GRID, z = (i / GRID) | 0;
  const T = ROAD_TYPES[G.road[i]];
  const ox = cx(x), oz = cz(z), h = TILE / 2;
  const m = conn(i);
  const n = [(m & 1) > 0, (m & 2) > 0, (m & 4) > 0, (m & 8) > 0];
  const deg = n.filter(Boolean).length;
  const bridge = isBridge(i);
  const hw = T.key === 'rodovia';
  // rodovia e estrada rural: acostamento de cascalho e capim (sem calçada nem meio-fio)
  const [smat, scol] = hw || T.rural ? [7, COL.shoulder] : sideMat(i);
  const baseCol = hw || T.rural ? COL.grass : scol, baseMat = hw || T.rural ? 5 : smat;
  const asf = hw ? COL.asfHw : COL.asf;
  // largura de cada braço: a maior entre a via e a vizinha
  const armW = [0, 1, 2, 3].map((d) => n[d] ? Math.max(T.asphalt, ROAD_TYPES[G.road[neighbor(i, d)]].asphalt) : 0);
  const A = T.asphalt, a = A / 2;

  if (bridge) { buildBridge(acc, i, T, n); return; }

  const straightNS = deg === 2 && n[0] && n[2];
  const straightEW = deg === 2 && n[1] && n[3];
  if (straightNS || straightEW || deg <= 1) {
    const ns = straightNS || (deg === 1 && (n[0] || n[2])) || deg === 0;
    const sy0 = hw || T.rural ? Y_ASF : Y_SIDE;
    if (deg === 2) {
      if (ns) rect(acc, ox - a, oz - h, ox + a, oz + h, Y_ASF, asf, 0);
      else rect(acc, ox - h, oz - a, ox + h, oz + a, Y_ASF, asf, 0);
      if (ns) { rect(acc, ox - h, oz - h, ox - a, oz + h, sy0, baseCol, baseMat); rect(acc, ox + a, oz - h, ox + h, oz + h, sy0, baseCol, baseMat); }
      else { rect(acc, ox - h, oz - h, ox + h, oz - a, sy0, baseCol, baseMat); rect(acc, ox - h, oz + a, ox + h, oz + h, sy0, baseCol, baseMat); }
      if (!hw && !T.rural) {
        if (ns) { wall(acc, ox - a, oz + h, ox - a, oz - h, Y_ASF, Y_SIDE, COL.curb, 6); wall(acc, ox + a, oz - h, ox + a, oz + h, Y_ASF, Y_SIDE, COL.curb, 6); }
        else { wall(acc, ox - h, oz - a, ox + h, oz - a, Y_ASF, Y_SIDE, COL.curb, 6); wall(acc, ox + h, oz + a, ox - h, oz + a, Y_ASF, Y_SIDE, COL.curb, 6); }
      }
    } else {
      // fim de rua (ou via isolada): espaço para retorno e calçada em volta
      const d = deg === 1 ? n.indexOf(true) : 0;
      const rot = (lx, lz) => d === 0 ? [lx, lz] : d === 1 ? [-lz, lx] : d === 2 ? [-lx, -lz] : [lz, -lx];
      const R = (x0, z0, x1, z1, yy, col, mat) => {
        const p = rot(x0, z0), q = rot(x1, z1);
        rect(acc, ox + Math.min(p[0], q[0]), oz + Math.min(p[1], q[1]), ox + Math.max(p[0], q[0]), oz + Math.max(p[1], q[1]), yy, col, mat);
      };
      const Wl = (x0, z0, x1, z1) => { const p = rot(x0, z0), q = rot(x1, z1); wall(acc, ox + p[0], oz + p[1], ox + q[0], oz + q[1], Y_ASF, Y_SIDE, COL.curb, 6); };
      const top = deg === 1 ? -h : -a;
      const end = Math.min(h - 1.2, a + 0.6);
      const aw = Math.min(h - 1.0, a + 0.8);
      R(-aw, top, aw, end, Y_ASF, asf, 0);
      if (deg === 1 && aw > a) { R(-aw, top, -a, -aw, sy0, baseCol, baseMat); R(a, top, aw, -aw, sy0, baseCol, baseMat); }
      R(-h, -h, -aw, h, sy0, baseCol, baseMat); R(aw, -h, h, h, sy0, baseCol, baseMat);
      R(-aw, end, aw, h, sy0, baseCol, baseMat);
      if (deg === 0) R(-aw, -h, aw, top, sy0, baseCol, baseMat);
      if (!hw) {
        Wl(-aw, end, -aw, deg === 1 ? -aw : top); Wl(aw, deg === 1 ? -aw : top, aw, end); Wl(aw, end, -aw, end);
        if (deg === 1 && aw > a) { Wl(-a, -h, -a, -aw); Wl(-a, -aw, -aw, -aw); Wl(a, -aw, a, -h); Wl(aw, -aw, a, -aw); }
        if (deg === 0) Wl(-aw, top, aw, top);
      }
    }
    // faixas
    if (deg === 2) laneMarks(acc, i, T, ns, ox, oz, h);
    if (deg === 2) rampaPonte(acc, i, T, ns, ox, oz, h);
    if (hasBump(i)) {
      if (ns) rect(acc, ox - a, oz - 0.8, ox + a, oz + 0.8, Y_MARK + 0.06, '#e8b818', 9, 2);
      else rect(acc, ox - 0.8, oz - a, ox + 0.8, oz + a, Y_MARK + 0.06, '#e8b818', 9, 2);
    }
    // linha de parada antes de cruzamento controlado
    for (let d = 0; d < 4; d++) {
      if (!n[d]) continue;
      const j = neighbor(i, d);
      if (!isIntersection(j)) continue;
      const ctrl = effectiveCtrl(j);
      if (ctrl === CTRL_ROUND) continue;
      // faixas de quem chega (lado direito de quem vai para d)
      const e = 0.7;
      const ow = oneWay(i);
      const lo = ow ? -a + 0.3 : 0.15, hi = a - 0.3;
      if (d === 0) rect(acc, ox + lo, oz - h + e, ox + hi, oz - h + e + 0.45, Y_MARK, COL.white, 3, 4);
      if (d === 2) rect(acc, ox - hi, oz + h - e - 0.45, ox - lo, oz + h - e, Y_MARK, COL.white, 3, 4);
      if (d === 1) rect(acc, ox + h - e - 0.45, oz + lo, ox + h - e, oz + hi, Y_MARK, COL.white, 3, 4);
      if (d === 3) rect(acc, ox - h + e, oz - hi, ox - h + e + 0.45, oz - lo, Y_MARK, COL.white, 3, 4);
      void ctrl;
    }
    return;
  }

  // ---- curva (2 braços perpendiculares) ----
  if (deg === 2) {
    const d1 = n.indexOf(true), d2 = n.lastIndexOf(true);
    // canto de referência: entre os dois braços
    const sx = n[1] ? 1 : -1, sz = n[2] ? 1 : -1;
    const kx = ox + sx * h, kz = oz + sz * h; // canto do lote
    const base = Math.atan2(-sz, -sx); // ângulo apontando do canto para o centro do lote
    const a0 = base - Math.PI / 4, a1 = base + Math.PI / 4;
    const Rc = h;
    // calçada base (lote todo), asfalto por cima, calçada interna levantada
    if (!hw) {
      // externa (região longe do canto) em leque a partir do canto oposto
      const far = [ox - sx * h, oz - sz * h];
      const R2 = Rc + a;
      const arcPts = [];
      for (let s = 0; s <= 10; s++) { const t = a0 + (a1 - a0) * s / 10; arcPts.push([kx + Math.cos(t) * R2, kz + Math.sin(t) * R2]); }
      // pontos na borda do lote
      const e1 = arcPts[0], e2 = arcPts[arcPts.length - 1];
      const poly = [far];
      // canto vizinho 1 (mesmo z do far, x do canto) ... monta um polígono: far -> borda -> arco -> borda -> far
      const cA = [ox + sx * h, oz - sz * h], cB = [ox - sx * h, oz + sz * h];
      // ordena: far, cB?, e?, arco..., e?, cA?
      const dA = (p) => Math.hypot(p[0] - cA[0], p[1] - cA[1]);
      let arc = arcPts;
      if (dA(e1) > dA(e2)) arc = arcPts.slice().reverse();
      poly.push(cB);
      for (const p of arc.slice().reverse()) poly.push(p);
      poly.push(cA);
      // triangula em leque a partir do canto oposto
      for (let k = 1; k < poly.length - 1; k++) fan(acc, [poly[0], poly[k], poly[k + 1]], Y_SIDE, baseCol, baseMat);
      // interna (perto do canto)
      arcBand(acc, kx, kz, 0, Rc - a, a0, a1, Y_SIDE, baseCol, baseMat, 8);
      // meio-fio
      for (let s = 0; s < 8; s++) {
        const t0 = a0 + (a1 - a0) * s / 8, t1 = a0 + (a1 - a0) * (s + 1) / 8;
        wall(acc, kx + Math.cos(t0) * (Rc - a), kz + Math.sin(t0) * (Rc - a), kx + Math.cos(t1) * (Rc - a), kz + Math.sin(t1) * (Rc - a), Y_ASF, Y_SIDE, COL.curb, 6);
        wall(acc, kx + Math.cos(t1) * R2, kz + Math.sin(t1) * R2, kx + Math.cos(t0) * R2, kz + Math.sin(t0) * R2, Y_ASF, Y_SIDE, COL.curb, 6);
      }
    } else {
      rect(acc, ox - h, oz - h, ox + h, oz + h, 0.03, baseCol, baseMat);
    }
    arcBand(acc, kx, kz, Rc - a, Rc + a, a0, a1, Y_ASF, asf, 0, 10);
    // faixa central na curva
    const ow = oneWay(i);
    if (!ow && T.lanes.length === 1) dashedArc(acc, kx, kz, Rc, a0, a1, COL.yellow, 4);
    else if (!ow) { arcBand(acc, kx, kz, Rc - 0.25, Rc - 0.1, a0, a1, Y_MARK, COL.yellow, 4, 10); arcBand(acc, kx, kz, Rc + 0.1, Rc + 0.25, a0, a1, Y_MARK, COL.yellow, 4, 10); }
    else dashedArc(acc, kx, kz, Rc, a0, a1, COL.white, 3);
    if (T.lanes.length > 1) for (const s of [-1, 1]) dashedArc(acc, kx, kz, Rc + s * (T.lanes[0] + T.lanes[1]) / 2, a0, a1, COL.white, 3);
    void d1; void d2;
    return;
  }

  // ---- cruzamento (3 ou 4 braços) ----
  const ctrl = effectiveCtrl(i);
  const Amax = Math.max(A, ...armW);
  const am = Amax / 2;
  rect(acc, ox - am, oz - am, ox + am, oz + am, Y_ASF, asf, 0);
  // braços
  if (n[0]) rect(acc, ox - armW[0] / 2, oz - h, ox + armW[0] / 2, oz - am, Y_ASF, asf, 0);
  if (n[2]) rect(acc, ox - armW[2] / 2, oz + am, ox + armW[2] / 2, oz + h, Y_ASF, asf, 0);
  if (n[1]) rect(acc, ox + am, oz - armW[1] / 2, ox + h, oz + armW[1] / 2, Y_ASF, asf, 0);
  if (n[3]) rect(acc, ox - h, oz - armW[3] / 2, ox - am, oz + armW[3] / 2, Y_ASF, asf, 0);
  // lados sem braço: calçada até a borda do quadrado
  const sy = hw ? Y_ASF : Y_SIDE;
  if (!n[0]) rect(acc, ox - am, oz - h, ox + am, oz - am, sy, baseCol, baseMat);
  if (!n[2]) rect(acc, ox - am, oz + am, ox + am, oz + h, sy, baseCol, baseMat);
  if (!n[1]) rect(acc, ox + am, oz - am, ox + h, oz + am, sy, baseCol, baseMat);
  if (!n[3]) rect(acc, ox - h, oz - am, ox - am, oz + am, sy, baseCol, baseMat);
  // cantos (com o espaço entre o braço estreito e o quadrado)
  for (const [sx, sz] of [[1, -1], [1, 1], [-1, 1], [-1, -1]]) {
    const dzArm = sz < 0 ? 0 : 2, dxArm = sx > 0 ? 1 : 3;
    const wz = n[dzArm] ? armW[dzArm] / 2 : am; // limite em x perto da borda norte/sul
    const wx = n[dxArm] ? armW[dxArm] / 2 : am;
    // canto principal
    rect(acc, ox + sx * am, oz + sz * am, ox + sx * h, oz + sz * h, sy, baseCol, baseMat);
    // tiras entre o braço e o quadrado
    if (n[dzArm] && wz < am) rect(acc, ox + sx * wz, oz + sz * am, ox + sx * am, oz + sz * h, sy, baseCol, baseMat);
    if (n[dxArm] && wx < am) rect(acc, ox + sx * am, oz + sz * wx, ox + sx * h, oz + sz * am, sy, baseCol, baseMat);
  }
  if (!hw) {
    // meio-fio dos cantos
    for (const [sx, sz] of [[1, -1], [1, 1], [-1, 1], [-1, -1]]) {
      const dzArm = sz < 0 ? 0 : 2, dxArm = sx > 0 ? 1 : 3;
      const wz = n[dzArm] ? armW[dzArm] / 2 : am;
      const wx = n[dxArm] ? armW[dxArm] / 2 : am;
      if (n[dzArm]) wall(acc, ox + sx * wz, oz + sz * h, ox + sx * wz, oz + sz * am, Y_ASF, Y_SIDE, COL.curb, 6);
      if (n[dxArm]) wall(acc, ox + sx * h, oz + sz * wx, ox + sx * am, oz + sz * wx, Y_ASF, Y_SIDE, COL.curb, 6);
      if (n[dzArm] && wz < am) wall(acc, ox + sx * wz, oz + sz * am, ox + sx * am, oz + sz * am, Y_ASF, Y_SIDE, COL.curb, 6);
      if (n[dxArm] && wx < am) wall(acc, ox + sx * am, oz + sz * wx, ox + sx * am, oz + sz * am, Y_ASF, Y_SIDE, COL.curb, 6);
    }
  }
  if (ctrl === CTRL_ROUND) {
    const ri = Math.max(2.2, am - 4.2);
    disk(acc, ox, oz, ri, Y_SIDE + 0.05, COL.grass, 5, 20);
    for (let s = 0; s < 20; s++) {
      const t0 = s / 20 * Math.PI * 2, t1 = (s + 1) / 20 * Math.PI * 2;
      wall(acc, ox + Math.cos(t1) * ri, oz + Math.sin(t1) * ri, ox + Math.cos(t0) * ri, oz + Math.sin(t0) * ri, Y_ASF, Y_SIDE + 0.05, COL.curb, 6);
    }
    arcBand(acc, ox, oz, ri + 0.15, ri + 0.4, 0, Math.PI * 2, Y_MARK, COL.white, 3, 24);
  } else if (!hw || ctrl === CTRL_SIGNAL) {
    // faixas de pedestre (zebra) em cada braço
    // a zebra fica centrada na linha por onde os pedestres atravessam (cruzaOff), fora da pista
    // da rua transversal; nas vias largas ela avança um pouco no lote vizinho (antes da parada dos carros)
    const oc = cruzaOff(i);
    for (let d = 0; d < 4; d++) {
      if (!n[d]) continue;
      const w2 = armW[d] / 2 - 0.3;
      const perp = d === 0 || d === 2 ? Math.max(armW[1], armW[3]) : Math.max(armW[0], armW[2]);
      const e0 = Math.max(perp / 2 + 0.25, oc - 1.3), e1 = Math.max(e0 + 1.2, oc + 1.3);
      const stripes = Math.floor((w2 * 2) / 1.0);
      for (let s = 0; s < stripes; s++) {
        const p0 = -w2 + s * ((w2 * 2) / stripes) + 0.15, p1 = p0 + 0.55;
        if (d === 0) rect(acc, ox + p0, oz - e1, ox + p1, oz - e0, Y_MARK, COL.white, 3, 4);
        if (d === 2) rect(acc, ox + p0, oz + e0, ox + p1, oz + e1, Y_MARK, COL.white, 3, 4);
        if (d === 1) rect(acc, ox + e0, oz + p0, ox + e1, oz + p1, Y_MARK, COL.white, 3, 4);
        if (d === 3) rect(acc, ox - e1, oz + p0, ox - e0, oz + p1, Y_MARK, COL.white, 3, 4);
      }
    }
  }
}

function dashedArc(acc, kx, kz, r, a0, a1, col, mat) {
  const L = Math.abs(a1 - a0) * r;
  const n = Math.max(2, Math.floor(L / 4));
  for (let s = 0; s < n; s++) {
    const t0 = a0 + (a1 - a0) * (s + 0.2) / n, t1 = a0 + (a1 - a0) * (s + 0.7) / n;
    arcBand(acc, kx, kz, r - 0.08, r + 0.08, t0, t1, Y_MARK, col, mat, 2);
  }
}

function laneMarks(acc, i, T, ns, ox, oz, h) {
  const ow = oneWay(i);
  const L = (along0, along1, off, w, col, mat) => {
    if (ns) rect(acc, ox + off - w / 2, oz + along0, ox + off + w / 2, oz + along1, Y_MARK, col, mat, 7);
    else rect(acc, ox + along0, oz + off - w / 2, ox + along1, oz + off + w / 2, Y_MARK, col, mat, 7);
  };
  const dashed = (off, col, mat) => { L(-h + 0.5, -h + 3.5, off, 0.15, col, mat); L(0.5, 3.5, off, 0.15, col, mat); };
  const solid = (off, col, mat) => L(-h, h, off, 0.15, col, mat);
  if (T.median) {
    rect(acc, ns ? ox - T.median / 2 : ox - h, ns ? oz - h : oz - T.median / 2, ns ? ox + T.median / 2 : ox + h, ns ? oz + h : oz + T.median / 2, Y_SIDE, COL.grass, 5);
    for (const s of [-1, 1]) {
      const o = s * T.median / 2;
      if (ns) wall(acc, ox + o, s > 0 ? oz - h : oz + h, ox + o, s > 0 ? oz + h : oz - h, Y_ASF, Y_SIDE, COL.curb, 6);
      else wall(acc, s > 0 ? ox + h : ox - h, oz + o, s > 0 ? ox - h : ox + h, oz + o, Y_ASF, Y_SIDE, COL.curb, 6);
    }
  } else if (ow) {
    dashed(0, COL.white, 3);
  } else if (T.lanes.length === 1) {
    if (T.key === 'coletora') { solid(-0.12, COL.yellow, 4); solid(0.12, COL.yellow, 4); }
    else dashed(0, COL.yellow, 4);
  } else {
    solid(-0.14, COL.yellow, 4); solid(0.14, COL.yellow, 4);
  }
  if (T.lanes.length > 1) {
    const mid = (T.lanes[0] + T.lanes[1]) / 2;
    dashed(mid, COL.white, 3); dashed(-mid, COL.white, 3);
  }
  if (T.key === 'rodovia') { solid(T.asphalt / 2 - 0.3, COL.white, 3); solid(-T.asphalt / 2 + 0.3, COL.white, 3); }
  if (ow && T.lanes.length === 1) { /* duas faixas no mesmo sentido */ }
  if (T.vagas) marcaVagas(acc, i, T, ns, ox, oz, h, L);
}
// pintura das vagas: linha que separa a faixa de estacionamento da pista, marcas entre as vagas (paralelas),
// riscos inclinados (vagas a 45°), carga e descarga em amarelo, moto com divisões curtas e, do lado sem
// vaga, meio-fio pintado de amarelo (proibido estacionar)
function marcaVagas(acc, i, T, ns, ox, oz, h, L) {
  const V = T.vagas, lst = vagasDoLote(i, Roads.version);
  const Y = Y_MARK;
  const across = (along, off0, off1, w, col) => { if (ns) rect(acc, ox + Math.min(off0, off1), oz + along - w / 2, ox + Math.max(off0, off1), oz + along + w / 2, Y, col, 3, 7); else rect(acc, ox + along - w / 2, oz + Math.min(off0, off1), ox + along + w / 2, oz + Math.max(off0, off1), Y, col, 3, 7); };
  const diag = (along, off0, off1, w, col, sg) => {
    // risco inclinado (45°) de off0 até off1, em pedaços pequenos para acompanhar o chão
    const n = 4;
    for (let k = 0; k < n; k++) {
      const a0 = off0 + (off1 - off0) * k / n, a1 = off0 + (off1 - off0) * (k + 1) / n;
      const t0 = along + sg * Math.abs(a0 - off0), t1 = along + sg * Math.abs(a1 - off0);
      const P = ns ? [[ox + a0 - w, oz + t0], [ox + a1 - w, oz + t1], [ox + a1 + w, oz + t1], [ox + a0 + w, oz + t0]] : [[ox + t0, oz + a0 - w], [ox + t1, oz + a1 - w], [ox + t1, oz + a1 + w], [ox + t0, oz + a0 + w]];
      const H = P.map(([px, pz]) => roadSurfaceH(px, pz) + Y);
      const cc = C(col);
      for (const q of [0, 1, 2, 0, 2, 3]) acc.v(P[q][0], H[q], P[q][1], cc, 3);
    }
  };
  for (const lado of [1, -1]) {
    const tem = V.lados.includes(lado);
    const o0 = lado * V.d0, o1 = lado * (V.d0 + V.larg);
    if (!tem) { L(-h, h, lado * (T.asphalt / 2 - 0.12), 0.18, COL.yellow, 4); continue; }
    const doLado = lst.filter((q) => q.lado === lado);
    if (!doLado.length) continue;
    const a0 = Math.min(...doLado.map((q) => q.t)) - (doLado[0].incl ? 1.7 : doLado[0].comp / 2 + 0.2), a1 = Math.max(...doLado.map((q) => q.t)) + (doLado[0].incl ? 1.7 : doLado[0].comp / 2 + 0.2);
    // linha contínua separando as vagas da pista
    L(a0, a1, o0, 0.12, COL.white, 3);
    for (const q of doLado) {
      const cor = q.sub === 'carga' ? COL.yellow : COL.white;
      if (q.incl) { diag(q.t - 1.7, o0, o1, 0.06, cor, ns ? -lado : lado); if (q === doLado[doLado.length - 1]) diag(q.t + 1.7, o0, o1, 0.06, cor, ns ? -lado : lado); continue; }
      across(q.t - q.comp / 2, o0, o1, 0.12, cor); across(q.t + q.comp / 2, o0, o1, 0.12, cor);
      if (q.sub === 'carga') { L(q.t - q.comp / 2, q.t + q.comp / 2, (o0 + o1) / 2, 0.1, COL.yellow, 4); L(q.t - q.comp / 2, q.t + q.comp / 2, o1 - lado * 0.08, 0.12, COL.yellow, 4); }
      if (q.sub === 'moto') for (let k = 1; k < 4; k++) across(q.t - q.comp / 2 + k * q.comp / 4, o0, o1, 0.06, COL.white);
    }
  }
}

// Ponte: tabuleiro elevado de concreto com longarinas, travessas, pilares no leito do rio, calçadas
// com meio-fio, guarda-corpo, barreira (nas vias largas), juntas de dilatação, drenos e faixas.
// O tipo muda com a via: urbana simples (rua), concreto com calçada larga (coletora), vigas e duas
// pistas (avenida), várias faixas com canteiro (grande avenida) e rodovia com barreira New Jersey.
function buildBridge(acc, i, T, n) {
  const x = i % GRID, z = (i / GRID) | 0;
  const ox = cx(x), oz = cz(z), h = TILE / 2;
  const ew = n[1] || n[3] || !(n[0] || n[2]);
  const hw = T.key === 'rodovia';
  const a = T.asphalt / 2;
  const calc = hw ? 0.9 : T.cls >= 3 ? 2.2 : 1.8;     // largura da calçada (ou acostamento)
  const w = Math.min(h - 0.05, a + calc + 0.35);      // meia-largura total do tabuleiro
  const y = 0.02;
  const along = ew ? x : z;                           // posição ao longo da ponte (para alternar peças)
  const R = (x0, z0, x1, z1, yy, col, mat) => ew ? rect(acc, ox + x0, oz + z0, ox + x1, oz + z1, yy, col, mat) : rect(acc, ox + z0, oz + x0, ox + z1, oz + x1, yy, col, mat);
  const Wl = (u0, v0, u1, v1, yb, yt, col, mat = 6) => ew ? wall(acc, ox + u0, oz + v0, ox + u1, oz + v1, yb, yt, col, mat) : wall(acc, ox + v0, oz + u0, ox + v1, oz + u1, yb, yt, col, mat);
  // ponta da ponte: vizinho no eixo que não é ponte
  const dA = ew ? 3 : 0, dB = ew ? 1 : 2;
  const fimA = n[dA] && !isBridge(neighbor(i, dA)), fimB = n[dB] && !isBridge(neighbor(i, dB));
  // pista
  R(-h, -a, h, a, y + 0.04, COL.asf, 0);
  // calçadas elevadas com meio-fio
  const ys = y + 0.26;
  R(-h, -w + 0.35, h, -a, ys, hw ? COL.deck : COL.side, 1);
  R(-h, a, h, w - 0.35, ys, hw ? COL.deck : COL.side, 1);
  Wl(-h, -a, h, -a, y, ys, COL.curb); Wl(h, a, -h, a, y, ys, COL.curb);
  // laje: borda (cornija) e espessura do tabuleiro
  const yl = -1.25;
  for (const s of [-1, 1]) {
    Wl(-h, s * w, h, s * w, yl, ys + 0.12, '#c4c0b6');
    R(-h, s * w - (s > 0 ? 0.35 : 0), h, s * w + (s < 0 ? 0.35 : 0), ys + 0.12, '#bdb9af', 1);
  }
  // fundo da laje (visto de baixo, sobre a água)
  const fundo = (u0, u1) => {
    const cc = C('#8d8a84');
    const P = ew ? [[ox + u0, oz - w], [ox + u1, oz - w], [ox + u1, oz + w], [ox + u0, oz + w]] : [[ox - w, oz + u0], [ox - w, oz + u1], [ox + w, oz + u1], [ox + w, oz + u0]];
    const yy = DECK_H + yl;
    for (const k of [0, 2, 1, 0, 3, 2]) acc.v(P[k][0], yy, P[k][1], cc, 6, 0, -1, 0);
  };
  fundo(-h, h);
  // longarinas (vigas ao longo da ponte) por baixo
  const nv = T.cls >= 3 || hw ? 4 : 3;
  for (let k = 0; k < nv; k++) {
    const v = -w + 0.9 + k * (2 * w - 1.8) / (nv - 1);
    Wl(-h, v - 0.3, h, v - 0.3, yl - 1.1, yl, '#9e9a92'); Wl(h, v + 0.3, -h, v + 0.3, yl - 1.1, yl, '#9e9a92');
  }
  // pilares com travessa (a cada dois lotes) apoiados no leito
  const pil = (u, v, r) => {
    const yb = -DECK_H - 6, yt = yl - 1.1;
    const N = 8;
    for (let k = 0; k < N; k++) {
      const t0 = k / N * Math.PI * 2, t1 = (k + 1) / N * Math.PI * 2;
      Wl(u + Math.cos(t0) * r, v + Math.sin(t0) * r, u + Math.cos(t1) * r, v + Math.sin(t1) * r, yb, yt, COL.pillar);
    }
  };
  if (along % 2 === 0 && !fimA && !fimB) {
    const r = T.cls >= 3 || hw ? 0.85 : 0.7;
    const np = T.cls >= 3 || hw ? 3 : 2;
    for (let k = 0; k < np; k++) pil(0, -w + 1.4 + k * (2 * w - 2.8) / (np - 1), r);
    // travessa (viga transversal) em cima dos pilares
    Wl(-0.75, -w + 0.4, -0.75, w - 0.4, yl - 2.3, yl - 1.1, '#a7a39a'); Wl(0.75, w - 0.4, 0.75, -w + 0.4, yl - 2.3, yl - 1.1, '#a7a39a');
    Wl(-0.75, -w + 0.4, 0.75, -w + 0.4, yl - 2.3, yl - 1.1, '#a7a39a'); Wl(0.75, w - 0.4, -0.75, w - 0.4, yl - 2.3, yl - 1.1, '#a7a39a');
  }
  // juntas de dilatação (a cada dois lotes) e drenos
  if (along % 2 === 1) { R(h - 0.18, -w + 0.35, h, w - 0.35, y + 0.07, '#26272a', 4); R(h - 0.5, -a + 0.2, h - 0.35, a - 0.2, y + 0.075, '#8f9196', 4); }
  for (const s of [-1, 1]) R(-0.3, s * (a - 0.35) - 0.15, 0.3, s * (a - 0.35) + 0.15, y + 0.07, '#1e1f22', 4);
  // guarda-corpo: montantes e corrimão de metal na beira; barreira de concreto nas vias rápidas
  for (const s of [-1, 1]) {
    const v = s * (w - 0.22);
    if (hw) { Wl(-h, v, h, v, ys, ys + 0.9, COL.barrier); continue; }
    for (let k = 0; k < 7; k++) { const u = -h + 1 + k * 2; Wl(u - 0.06, v, u + 0.06, v, ys, ys + 1.1, '#6d7276', 6); }
    Wl(-h, v, h, v, ys + 1.02, ys + 1.12, '#7d8286', 6);
    Wl(-h, v, h, v, ys + 0.5, ys + 0.56, '#7d8286', 6);
    Wl(-h, v, h, v, ys, ys + 0.16, '#b9b5ab', 6);
    // barreira entre a pista e a calçada nas avenidas
    if (T.cls >= 3) { const vb = s * (a + 0.12); Wl(-h, vb, h, vb, y, y + 0.75, COL.barrier); }
  }
  // canteiro central (grande avenida) ou barreira (rodovia) no meio
  if (T.median) { R(-h, -T.median / 2, h, T.median / 2, ys, '#c9c6bd', 1); Wl(-h, -T.median / 2, h, -T.median / 2, y, ys, COL.curb); Wl(h, T.median / 2, -h, T.median / 2, y, ys, COL.curb); }
  else if (hw) { Wl(-h, 0, h, 0, y, y + 0.8, COL.barrier); }
  // cabeceira: muro de ala e encontro onde a ponte toca a margem
  for (const [fim, sgn] of [[fimA, -1], [fimB, 1]]) {
    if (!fim) continue;
    const u = sgn * h;
    Wl(u, -w, u, w, -DECK_H - 2, yl, '#b3afa5');
    for (const s of [-1, 1]) Wl(u, s * w, u + sgn * 0.01, s * w, -DECK_H - 2, ys + 0.12, '#b3afa5');
  }
  // faixas
  const ow = oneWay(i);
  const col = ow ? COL.white : COL.yellow;
  if (!T.median && !hw) for (const s of [-h + 0.5, 0.5]) R(s, -0.08, s + 3, 0.08, y + 0.06, col, ow ? 3 : 4);
  if (T.lanes.length > 1) { const mid = (T.lanes[0] + T.lanes[1]) / 2; for (const sg of [-1, 1]) for (const s of [-h + 0.5, 0.5]) R(s, sg * mid - 0.08, s + 3, sg * mid + 0.08, y + 0.06, COL.white, 3); }
  R(-h, -a + 0.15, h, -a + 0.3, y + 0.06, COL.white, 3); R(-h, a - 0.3, h, a - 0.15, y + 0.06, COL.white, 3);
}
// Muros de ala no lote de terra que encosta na ponte (a rampa sobe até o tabuleiro)
function rampaPonte(acc, i, T, ns, ox, oz, h) {
  for (let d = 0; d < 4; d++) {
    const j = neighbor(i, d);
    if (j < 0 || !G.road[j] || !isBridge(j)) continue;
    if (ns !== (d === 0 || d === 2)) continue;
    const a = T.asphalt / 2 + 1.4;
    const sg = d === 2 || d === 1 ? 1 : -1;
    for (const s of [-1, 1]) {
      const p0 = ns ? [ox + s * a, oz] : [ox, oz + s * a];
      const p1 = ns ? [ox + s * a, oz + sg * h] : [ox + sg * h, oz + s * a];
      wall(acc, p0[0], p0[1], p1[0], p1[1], -2.5, 0.9, '#b3afa5', 6);
      wall(acc, p0[0], p0[1], p1[0], p1[1], 0.82, 0.98, '#d4d0c6', 6);
    }
  }
}

export class RoadRenderer {
  constructor(scene) {
    this.scene = scene;
    this.material = makeRoadMaterial();
    this.meshes = new Array(NCH * NCH).fill(null);
  }
  rebuildAll() { for (let c = 0; c < NCH * NCH; c++) Roads.dirtyChunks.add(c); this.update(999); }
  update(maxPer = 4) {
    let k = 0;
    for (const c of Roads.dirtyChunks) {
      Roads.dirtyChunks.delete(c);
      this.buildChunk(c);
      if (++k >= maxPer) break;
    }
  }
  buildChunk(c) {
    const chx = c % NCH, chz = (c / NCH) | 0;
    const acc = new MeshAcc();
    for (let z = chz * CH; z < chz * CH + CH; z++) for (let x = chx * CH; x < chx * CH + CH; x++) {
      const i = idx(x, z);
      if (G.road[i]) buildTile(acc, i);
    }
    const old = this.meshes[c];
    if (old) { this.scene.remove(old); old.geometry.dispose(); this.meshes[c] = null; }
    if (acc.p.length) {
      const mesh = new THREE.Mesh(acc.build(), this.material);
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      this.scene.add(mesh);
      this.meshes[c] = mesh;
    }
  }
}
