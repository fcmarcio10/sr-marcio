// Cano da estação de captação de água: liga a parede da estação ao rio/lago/mar mais próximo por um
// caminho livre (sem passar por rua nem por outra construção), seguindo o chão com suportes de aço,
// flanges a cada trecho, curva descendo pela margem e boca de captação meio submersa com grade.
// O abastecimento continua pela rede das ruas: o cano é só a captação local.
import * as THREE from 'three';
import { TILE, GRID, WATER_LEVEL } from '../core/config.js';
import { G, idx, inb, cx, cz, heightAt, toTile } from '../core/state.js';
import { GeoBuilder } from '../engine/geobuilder.js';
import { makeVCMaterial } from '../engine/materials.js';

const R_BUSCA = 5;
// caminho do cano a partir do lote (x, z, tw, td); ignora o próprio prédio (idProprio)
export function caminhoCano(x, z, tw, td, idProprio = -1) {
  const x0 = cx(x) - TILE / 2, z0 = cz(z) - TILE / 2, x1 = x0 + tw * TILE, z1 = z0 + td * TILE;
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
  const cands = [];
  for (let b = z - R_BUSCA; b < z + td + R_BUSCA; b++) for (let a = x - R_BUSCA; a < x + tw + R_BUSCA; a++) {
    if (!inb(a, b) || !G.water[idx(a, b)]) continue;
    cands.push([cx(a), cz(b), (cx(a) - mx) ** 2 + (cz(b) - mz) ** 2]);
  }
  cands.sort((p, q) => p[2] - q[2]);
  for (const [wx, wz] of cands.slice(0, 40)) {
    const dx = wx - mx, dz = wz - mz, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L;
    // sai da parede do lote (onde a linha cruza a borda) e anda até achar água
    let s = 0, saida = null, chegada = null, ok = true;
    for (s = 0; s < L + TILE; s += 1.0) {
      const px = mx + ux * s, pz = mz + uz * s;
      const t = idx(toTile(px), toTile(pz));
      if (!inb(toTile(px), toTile(pz))) { ok = false; break; }
      const dentro = px > x0 && px < x1 && pz > z0 && pz < z1;
      if (dentro) continue;
      if (!saida) saida = [px, pz];
      if (G.water[t]) { chegada = [px + ux * 1.6, pz + uz * 1.6]; break; }
      if (G.road[t] || (G.bld[t] >= 0 && G.bld[t] !== idProprio)) { ok = false; break; }
    }
    if (ok && saida && chegada) return { ok: true, saida, chegada, ux, uz, dentro: [saida[0] - ux * 2.2, saida[1] - uz * 2.2] };
  }
  return { ok: false };
}

export const Captacao = {
  grupo: null, mat: null, cache: new Map(), sujo: true,
  init(scene) {
    if (this.grupo) { this.grupo.parent && this.grupo.parent.remove(this.grupo); for (const m of this.cache.values()) m.geometry.dispose(); }
    this.grupo = new THREE.Group(); scene.add(this.grupo);
    this.mat = this.mat || makeVCMaterial({ roughness: 0.55, metalness: 0.35 });
    this.cache = new Map(); this.sujo = true;
  },
  ver: 0,
  marca() { this.sujo = true; this.ver++; },
  update() {
    if (!this.sujo || !this.grupo) return;
    this.sujo = false;
    const vivos = new Set();
    for (const b of G.buildings.values()) {
      const m = this.modelo(b);
      if (!m) continue;
      vivos.add(b.id);
      const chave = b.id + ':' + b.x + ',' + b.z + ':' + this.ver;
      const velho = this.cache.get(b.id);
      if (velho && velho.userData.chave === chave) continue;
      if (velho) { this.grupo.remove(velho); velho.geometry.dispose(); }
      const c = caminhoCano(b.x, b.z, b.w, b.d, b.id);
      (this._ultimo ||= {})[b.id] = c.ok ? { saida: c.saida.map((q) => +q.toFixed(1)), chegada: c.chegada.map((q) => +q.toFixed(1)), aguaChegada: G.water[idx(toTile(c.chegada[0]), toTile(c.chegada[1]))] } : null;
      b.canoOk = c.ok;
      if (!c.ok) { this.cache.delete(b.id); continue; }
      const mesh = new THREE.Mesh(this.geometria(b, c), this.mat);
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.chave = chave;
      this.grupo.add(mesh); this.cache.set(b.id, mesh);
    }
    for (const [id, m] of this.cache) if (!vivos.has(id)) { this.grupo.remove(m); m.geometry.dispose(); this.cache.delete(id); }
  },
  modelo(b) {
    if (!this._MB) return null;
    const m = this._MB(b.m);
    return m && m.svc && m.svc.tipo === 'captacao' && m.svc.perto_agua ? m : null;
  },
  geometria(b, c) {
    const B = new GeoBuilder();
    const AZ = '#2a6fb0', ACO = '#7d8288', CONC = '#a8a7a2';
    const r = 0.32;
    // altura do cano: acima do chão mais alto do caminho (sem enterrar nem flutuar demais)
    const pts = [];
    const [ax, az] = c.dentro, [sx, sz] = c.saida, [ex, ez] = c.chegada;
    const L = Math.hypot(ex - sx, ez - sz);
    const n = Math.max(2, Math.ceil(L / 3));
    let yCano = b.y + 0.9;
    for (let k = 0; k <= n; k++) { const t = k / n; const gx = sx + (ex - sx) * t, gz = sz + (ez - sz) * t; const h = Math.max(heightAt(gx, gz), WATER_LEVEL); pts.push([gx, h, gz]); }
    // trecho de dentro do lote (sai da parede da estação) e a linha que acompanha o chão
    const linha = [[ax, yCano, az], [sx, yCano, sz]];
    let ultimo = null;
    for (let k = 1; k <= n; k++) {
      const [gx, h, gz] = pts[k];
      // só termina na água (margem baixa no caminho não encerra o cano antes da hora)
      if (k === n) { ultimo = [gx, Math.max(h, WATER_LEVEL) + 0.9, gz]; linha.push(ultimo); break; }
      yCano = Math.max(h + 0.7, Math.min(yCano, h + 1.6));
      linha.push([gx, yCano, gz]);
    }
    for (let k = 0; k < linha.length - 1; k++) B.beam(linha[k], linha[k + 1], r, AZ, 10);
    // curvas (cotovelos) e flanges nas junções
    for (let k = 1; k < linha.length; k++) {
      const p = linha[k], q = linha[k - 1], d = Math.hypot(p[0] - q[0], p[2] - q[2]) || 1;
      const f0 = [p[0] - (p[0] - q[0]) / d * 0.08, p[1], p[2] - (p[2] - q[2]) / d * 0.08], f1 = [p[0] + (p[0] - q[0]) / d * 0.08, p[1], p[2] + (p[2] - q[2]) / d * 0.08];
      B.beam(f0, f1, r * 1.35, ACO, 12);
      // suporte de aço até o chão, com base de concreto
      const g = heightAt(p[0], p[2]);
      if (g > WATER_LEVEL + 0.05 && p[1] - g > 0.3) { B.beam([p[0], g, p[2]], [p[0], p[1] - r, p[2]], 0.07, ACO, 5); B.box(p[0], g - 0.2, p[2], 0.5, 0.35, 0.5, CONC); B.box(p[0], p[1] - r - 0.06, p[2], 0.75, 0.06, 0.12, ACO); }
    }
    // flange na parede da estação
    B.beam([ax - c.ux * 0.1, b.y + 0.9, az - c.uz * 0.1], [ax + c.ux * 0.1, b.y + 0.9, az + c.uz * 0.1], r * 1.5, ACO, 12);
    // descida pela margem (cotovelo de 90°) até a boca de captação meio submersa
    const fim = linha[linha.length - 1];
    const fundo = [fim[0] + c.ux * 0.8, WATER_LEVEL - 0.7, fim[2] + c.uz * 0.8];
    B.beam(fim, [fim[0] + c.ux * 0.5, fim[1] - 0.4, fim[2] + c.uz * 0.5], r, AZ, 10);
    B.beam([fim[0] + c.ux * 0.5, fim[1] - 0.4, fim[2] + c.uz * 0.5], fundo, r, AZ, 10);
    B.cone(fundo[0], fundo[1] - 0.45, fundo[2], 0.7, 0.55, ACO, 12);
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; B.beam([fundo[0] + Math.cos(a) * 0.6, fundo[1] - 0.45, fundo[2] + Math.sin(a) * 0.6], [fundo[0] + Math.cos(a) * 0.6, fundo[1] + 0.25, fundo[2] + Math.sin(a) * 0.6], 0.03, ACO, 3); }
    // estaca de apoio na água
    B.beam([fundo[0] - c.ux * 0.3, WATER_LEVEL - 2, fundo[2] - c.uz * 0.3], [fundo[0] - c.ux * 0.3, fim[1] - 0.2, fundo[2] - c.uz * 0.3], 0.12, CONC, 6);
    return B.build();
  }
};
void GRID;
