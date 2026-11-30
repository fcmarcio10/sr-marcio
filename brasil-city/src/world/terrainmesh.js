// Malha do terreno em pedaços (16 x 16 lotes), água e paisagem em volta do mapa.
import * as THREE from 'three';
import { GRID, TILE, HALF, WORLD, WATER_LEVEL, REGIONS } from '../core/config.js';
import { G, idx, inb, tileSlope } from '../core/state.js';
import { makeTerrainMaterial, makeWaterMaterial } from '../engine/materials.js';
import { hash2 } from '../core/util.js';

const CH = 16, NCH = GRID / CH;

export class TerrainRenderer {
  constructor(scene) {
    this.scene = scene;
    this.material = makeTerrainMaterial();
    this.meshes = new Array(NCH * NCH).fill(null);
    this.dirty = new Set();
    this.water = null; this.outer = [];
  }
  colorAt(i, j) {
    const reg = REGIONS[G.region] || REGIONS.sudeste;
    const W = GRID + 1;
    const h = G.heights[j * W + i];
    const tx = Math.min(GRID - 1, i), tz = Math.min(GRID - 1, j);
    const n = hash2(i, j, 3);
    let c = [reg.grass[0] + (reg.grass2[0] - reg.grass[0]) * n, reg.grass[1] + (reg.grass2[1] - reg.grass[1]) * n, reg.grass[2] + (reg.grass2[2] - reg.grass[2]) * n];
    const slope = tileSlope(tx, tz);
    if (h < 0.9) { const k = Math.min(1, (0.9 - h) / 1.4); c = mixc(c, [0.78, 0.70, 0.52], k); }
    if (h < -0.4) c = mixc(c, [0.42, 0.38, 0.30], 0.7);
    if (G.scenario === 'litoral' && G.terrainInfo && G.terrainInfo.coastX && i > G.terrainInfo.coastX - 8 && h < 2.2) c = mixc(c, [0.86, 0.78, 0.58], 0.85);
    if (slope > 3.5) c = mixc(c, [0.46, 0.42, 0.36], Math.min(0.7, (slope - 3.5) / 6));
    if (h > 25) c = mixc(c, [0.42, 0.45, 0.30], Math.min(0.5, (h - 25) / 30));
    const ti = idx(tx, tz);
    if (G.misc[ti] === 2) c = mixc(c, [0.18, 0.34, 0.14], 0.45);
    if (G.bld[ti] >= 0) c = mixc(c, [0.42, 0.40, 0.33], 0.35);
    if (G.road[ti] && G.region === 'centrooeste') c = mixc(c, reg.soil, 0.25);
    return c.map((v) => Math.pow(v, 2.2));
  }
  buildChunk(c) {
    const chx = c % NCH, chz = (c / NCH) | 0;
    const W = GRID + 1;
    const n = CH + 1;
    const pos = new Float32Array(n * n * 3), col = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3);
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
      const i = chx * CH + a, j = chz * CH + b;
      const k = (b * n + a) * 3;
      const h = G.heights[j * W + i];
      pos[k] = i * TILE - HALF; pos[k + 1] = h; pos[k + 2] = j * TILE - HALF;
      const hl = G.heights[j * W + Math.max(0, i - 1)], hr = G.heights[j * W + Math.min(GRID, i + 1)];
      const hu = G.heights[Math.max(0, j - 1) * W + i], hd = G.heights[Math.min(GRID, j + 1) * W + i];
      const nx = (hl - hr) / (2 * TILE), nz = (hu - hd) / (2 * TILE);
      const L = Math.hypot(nx, 1, nz);
      nor[k] = nx / L; nor[k + 1] = 1 / L; nor[k + 2] = nz / L;
      const cc = this.colorAt(i, j);
      col[k] = cc[0]; col[k + 1] = cc[1]; col[k + 2] = cc[2];
    }
    const index = [];
    for (let b = 0; b < CH; b++) for (let a = 0; a < CH; a++) {
      const p = b * n + a;
      index.push(p, p + n, p + 1, p + 1, p + n, p + n + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(index);
    g.computeBoundingSphere();
    const old = this.meshes[c];
    if (old) { old.geometry.dispose(); old.geometry = g; }
    else {
      const m = new THREE.Mesh(g, this.material);
      m.receiveShadow = true;
      this.scene.add(m);
      this.meshes[c] = m;
    }
  }
  buildAll() {
    for (let c = 0; c < NCH * NCH; c++) this.buildChunk(c);
    this.buildWater();
    this.buildOuter();
  }
  markTile(x, z) {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const xx = x + a, zz = z + b;
      if (inb(xx, zz)) this.dirty.add((zz >> 4) * NCH + (xx >> 4));
    }
  }
  update(max = 3) {
    let k = 0;
    for (const c of this.dirty) { this.dirty.delete(c); this.buildChunk(c); if (++k >= max) break; }
  }
  buildWater() {
    if (this.water) { this.scene.remove(this.water); this.water.geometry.dispose(); }
    const ext = G.scenario === 'litoral' ? WORLD * 3 : WORLD + 40;
    const geo = new THREE.PlaneGeometry(ext, ext, 64, 64);
    geo.rotateX(-Math.PI / 2);
    const mat = makeWaterMaterial(G.scenario === 'litoral' ? 0x2f6f86 : 0x3d6f6a);
    const m = new THREE.Mesh(geo, mat);
    m.position.y = WATER_LEVEL - 0.3;
    if (G.scenario === 'litoral') m.position.x = WORLD * 0.9;
    m.receiveShadow = true;
    this.scene.add(m);
    this.water = m;
  }
  buildOuter() {
    for (const o of this.outer) { this.scene.remove(o); o.geometry.dispose(); }
    this.outer = [];
    const reg = REGIONS[G.region] || REGIONS.sudeste;
    const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(reg.grass[0], reg.grass[1], reg.grass[2]).multiplyScalar(0.85), roughness: 1 });
    const E = 4000;
    const avgEdge = (side) => {
      const W = GRID + 1; let s = 0;
      for (let k = 0; k <= GRID; k++) {
        const [i, j] = side === 0 ? [k, 0] : side === 2 ? [k, GRID] : side === 3 ? [0, k] : [GRID, k];
        s += G.heights[j * W + i];
      }
      return s / (GRID + 1);
    };
    const quads = [
      [0, -HALF - E / 2, WORLD + E * 2, E], [2, HALF + E / 2, WORLD + E * 2, E],
      [3, -HALF - E / 2, E, WORLD], [1, HALF + E / 2, E, WORLD]
    ];
    for (const [side, off, w, d] of quads) {
      if (G.scenario === 'litoral' && side === 1) continue;
      const geo = new THREE.PlaneGeometry(w, d);
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, mat);
      const y = Math.max(0.6, avgEdge(side)) - 1.2;
      if (side === 0 || side === 2) m.position.set(G.scenario === 'litoral' ? -E / 2 : 0, y, off);
      else m.position.set(off, y, 0);
      this.scene.add(m);
      this.outer.push(m);
    }
  }
}
function mixc(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
