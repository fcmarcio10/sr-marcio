// Plantações das fazendas: fileiras que passam por preparo do solo, plantio, crescimento,
// maturação e colheita (palhada). Cada cultura tem altura, espaçamento e cor próprios.
import * as THREE from 'three';
import { G } from '../core/state.js';
import { TILE } from '../core/config.js';
import { MODEL_BY_ID } from '../buildings/catalog.js';
import { ST_OK } from '../buildings/buildings.js';
import { campoDe } from '../buildings/procgen.js';
import { GeoBuilder } from '../engine/geobuilder.js';
import { makeTreeMaterial } from '../engine/materials.js';

const FACE_ROT = [Math.PI, Math.PI / 2, 0, -Math.PI / 2];
const SEG = 7; // comprimento de cada pedaço de fileira (m)
// h: altura adulta, esp: espaço entre fileiras, verde/madura: cores, palha: resto da colheita
export const CULTURAS = {
  soja: { h: 0.85, esp: 1.5, larg: 0.95, verde: 0x4f8a2e, madura: 0xb39a3a },
  milho: { h: 2.4, esp: 1.7, larg: 0.8, verde: 0x5a9a32, madura: 0xc8aa62 },
  trigo: { h: 0.95, esp: 1.2, larg: 1.05, verde: 0x7ab648, madura: 0xdab650 },
  cana: { h: 3.0, esp: 1.8, larg: 1.1, verde: 0x4f9a3a, madura: 0x84ac4e },
  horta: { h: 0.45, esp: 1.4, larg: 1.0, verde: 0x3f8f34, madura: 0x5aa23c, cores: [0x3f8f34, 0x2f6f2a, 0x8aa83a, 0xa8423a] },
  eucalipto: { h: 17, esp: 4.2, larg: 1, verde: 0x5d8a5a, madura: 0x56825a, arvore: true }
};
export function fase(f) { return f < 0.06 ? 'palhada' : f < 0.14 ? 'preparo' : f < 0.22 ? 'plantio' : f < 0.85 ? 'crescendo' : 'madura'; }

function geoFileira() {
  // pedaço de fileira com touceiras irregulares (base 0, altura 1, largura 1, comprimento SEG)
  const B = new GeoBuilder();
  const n = 14;
  for (let k = 0; k < n; k++) {
    const x = -SEG / 2 + (k + 0.5) * SEG / n;
    const j = Math.sin(k * 12.9898) * 43758.5453; const r = j - Math.floor(j);
    const h = 0.78 + r * 0.34, w = 0.75 + ((r * 7) % 1) * 0.4;
    const c = r > 0.5 ? '#ffffff' : '#e4e4e4';
    B.box(x, 0, (r - 0.5) * 0.12, SEG / n * 1.15, h, w, c, { top: true });
  }
  return B.build();
}
function geoArvore() {
  const B = new GeoBuilder();
  B.cyl(0, 0, 0, 0.022, 0.62, '#9a8270', 6, false);
  B.blob(0, 0.68, 0, 0.11, 0.22, 0.11, '#ffffff', 7, 5, 0.25, 3);
  B.blob(0.03, 0.52, 0.02, 0.09, 0.14, 0.09, '#e8e8e8', 6, 4, 0.25, 5);
  return B.build();
}
function geoSulco() {
  const B = new GeoBuilder();
  B.box(0, 0, 0, SEG, 1, 1, '#ffffff', { top: true });
  return B.build();
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _c2 = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

export const Lavouras = {
  scene: null, fileira: null, arvore: null, sulco: null, chave: '', t: 0,
  init(scene) {
    this.dispose();
    this.scene = scene;
    const mat = makeTreeMaterial();
    const mk = (geo, cap) => { const m = new THREE.InstancedMesh(geo, mat, cap); m.count = 0; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); scene.add(m); return m; };
    this.fileira = mk(geoFileira(), 6000);
    this.arvore = mk(geoArvore(), 3000);
    const ms = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
    this.sulco = new THREE.InstancedMesh(geoSulco(), ms, 6000); this.sulco.count = 0; this.sulco.frustumCulled = false; this.sulco.receiveShadow = true;
    this.sulco.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(6000 * 3), 3);
    scene.add(this.sulco);
    this.chave = '';
  },
  dispose() {
    for (const k of ['fileira', 'arvore', 'sulco']) if (this[k]) { this.scene.remove(this[k]); this[k].geometry.dispose(); this[k] = null; }
  },
  update(dt) {
    if (!this.fileira) return;
    this.t += dt;
    if (this.t < 0.4) return;
    this.t = 0;
    const faz = [];
    for (const b of G.buildings.values()) {
      if (b.st !== ST_OK) continue;
      const m = MODEL_BY_ID(b.m);
      if (m.g.t === 'fazenda') faz.push([b, m]);
    }
    const chave = faz.map(([b]) => b.id + ':' + Math.round((b.ciclo || 0) * 120)).join(',');
    if (chave === this.chave) return;
    this.chave = chave;
    let nf = 0, na = 0, ns = 0;
    for (const [b, m] of faz) {
      const cul = CULTURAS[m.g.cultura] || CULTURAS.soja;
      const W = m.w * TILE, D = m.d * TILE, C = campoDe(W, D);
      const f = b.ciclo || 0, ph = fase(f);
      _q.setFromAxisAngle(UP, FACE_ROT[b.face]);
      const put = (mesh, n, lx, ly, lz, sx, sy, sz, col) => {
        _p.set(lx, ly, lz).applyQuaternion(_q).add(_s.set(b.wx, b.y, b.wz));
        const pos = _p.clone();
        _m.compose(pos, _q, _s.set(sx, sy, sz));
        mesh.setMatrixAt(n, _m); mesh.setColorAt(n, _c.set(col));
      };
      // crescimento: altura e largura das plantas e cor (verde -> madura)
      let hk = 0, wk = 0, cor = cul.verde;
      if (ph === 'plantio') { hk = 0.07; wk = 0.28; }
      else if (ph === 'crescendo') { const t = (f - 0.22) / 0.63; hk = 0.08 + 0.92 * t * (2 - t) ** 0.5 / 1.0; wk = 0.3 + 0.7 * Math.min(1, t * 1.4); hk = Math.min(1, hk); }
      else if (ph === 'madura') { hk = 1; wk = 1; const t = Math.min(1, (f - 0.85) / 0.1); cor = _c2.set(cul.verde).lerp(_c.set(cul.madura), t).getHex(); }
      if (cul.arvore) {
        // reflorestamento: eucaliptos em grade; depois do corte ficam os tocos
        for (let z = C.z0 + cul.esp / 2; z < C.z1; z += cul.esp) for (let x = C.x0 + cul.esp / 2; x < C.x1; x += cul.esp) {
          if (na >= this.arvore.instanceMatrix.count) break;
          const j = Math.abs(Math.sin(x * 12.99 + z * 78.23 + b.id) * 43758.5) % 1;
          if (ph === 'palhada') { put(this.sulco, ns++, x, 0.04, z, 0.08, 0.35, 0.5, 0x7a5a3a); continue; }
          if (ph === 'preparo') continue;
          const h = cul.h * Math.max(0.04, hk) * (0.88 + j * 0.24);
          put(this.arvore, na++, x + (j - 0.5) * 0.6, 0.02, z, h * 0.9, h, h * 0.9, cor);
        }
        continue;
      }
      // fileiras ao longo do comprimento da lavoura
      let row = 0;
      for (let z = C.z0 + cul.esp / 2; z < C.z1 - 0.2; z += cul.esp, row++) {
        const nseg = Math.floor((C.x1 - C.x0) / SEG);
        const x0 = (C.x0 + C.x1) / 2 - nseg * SEG / 2 + SEG / 2;
        for (let k = 0; k < nseg; k++) {
          const x = x0 + k * SEG;
          if (ph === 'preparo' || ph === 'plantio') { if (ns < this.sulco.instanceMatrix.count) put(this.sulco, ns++, x, 0.03, z, 1, 0.06, cul.esp * 0.45, 0x5a3e26); }
          if (ph === 'palhada') { if (ns < this.sulco.instanceMatrix.count) put(this.sulco, ns++, x, 0.03, z, 1, 0.14, cul.esp * 0.5, 0xb8a070); continue; }
          if (ph === 'preparo' || nf >= this.fileira.instanceMatrix.count) continue;
          const c = cul.cores ? cul.cores[(row + k) % cul.cores.length] : cor;
          put(this.fileira, nf++, x, 0.03, z, 1, Math.max(0.05, cul.h * hk), cul.esp * cul.larg * wk, c);
        }
      }
    }
    this.fileira.count = nf; this.arvore.count = na; this.sulco.count = ns;
    for (const m of [this.fileira, this.arvore, this.sulco]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
};
