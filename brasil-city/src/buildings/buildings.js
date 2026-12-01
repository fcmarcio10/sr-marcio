// Construções no mapa: colocar, remover, estado (obra, pronta, abandonada, incêndio) e desenho em instâncias.
import * as THREE from 'three';
import { TILE, GRID } from '../core/config.js';
import { G, idx, inb, cx, cz, tileMaxH, tileSlope, isUnlocked, hIdx, updateWaterTile } from '../core/state.js';
import { MODEL_BY_ID } from './catalog.js';
import { buildModelGeometry, buildLodGeometry } from './procgen.js';
import { makeBuildingMaterial } from '../engine/materials.js';
import { roadAccessDir, accessTile } from '../roads/roads.js';
import { Bus, hash1 } from '../core/util.js';
import { Modelos } from '../assets/modelos.js';

// prédios que usam modelos prontos (Kenney City Kit Commercial, CC0); variantes 0 e 1 usam o modelo
// pronto e a 2 continua com o desenho próprio (mistura os dois estilos na cidade)
const GLB_OF = {
  loja_roupas: ['building_c', 'building_a'], salao: ['building_a', 'building_c'], galeria: ['building_e'], eletro: ['building_e'],
  coworking: ['building_b', 'building_d'], salas_comerciais: ['building_f', 'building_h'], escritorio_70: ['building_g', 'building_f'],
  edificio_brises: ['building_g', 'skyscraper_a'], sede_banco: ['skyscraper_a', 'building_g'], hotel: ['skyscraper_a', 'building_g'],
  torre_azul: ['skyscraper_b', 'skyscraper_c'], torre_espelhada: ['skyscraper_c', 'skyscraper_b'], corporativo_misto: ['building_e'],
  business_park: ['building_e'], torre_cilindrica: ['skyscraper_b'], torre_escalonada: ['skyscraper_c', 'skyscraper_b'],
  centro_empresarial: ['skyscraper_a', 'skyscraper_c'], torre_heliponto: ['skyscraper_b', 'skyscraper_c'], torre_torcida: ['skyscraper_c'],
  centro_financeiro: ['skyscraper_b', 'skyscraper_c'], torre_antena: ['skyscraper_c', 'skyscraper_b'],
  misto_lojas: ['building_h', 'building_d'], predinho_3: ['building_d'], predio_escada: ['building_h']
};
export function glbOf(model, variant) {
  const l = GLB_OF[model.key];
  if (!l || variant >= 2 || !Modelos.ok) return null;
  const n = l[variant % l.length];
  return Modelos.has(n) ? n : null;
}
const glbCache = new Map();
// geometria do modelo pronto no tamanho do lote e na altura do prédio, com os atributos do material dos prédios
function glbGeometry(model, name) {
  const key = model.id + ':' + name;
  if (glbCache.has(key)) return glbCache.get(key);
  const d = Modelos.get(name);
  const g0 = d.body.index ? d.body.toNonIndexed() : d.body.clone();
  const W = model.w * TILE * 0.86, D = model.d * TILE * 0.86;
  const sx = W / d.size.x, sz = D / d.size.z;
  const avg = (sx + sz) / 2;
  const sy = Math.max(avg * 0.7, Math.min(avg * 1.5, Math.max(4, model.height) / d.size.y));
  g0.translate(-(d.min.x + d.size.x / 2), -d.min.y, -(d.min.z + d.size.z / 2));
  g0.scale(sx, sy, sz);
  const n = g0.attributes.position.count;
  g0.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  g0.setAttribute('aWin', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  g0.setAttribute('aSurf', new THREE.Float32BufferAttribute(new Float32Array(n).fill(11), 1));
  g0.computeBoundingSphere(); g0.computeBoundingBox();
  g0.userData.height = g0.boundingBox.max.y;
  glbCache.set(key, g0);
  return g0;
}

export const ST_OBRA = 0, ST_OK = 1, ST_ABAND = 2, ST_FOGO = 3, ST_RUINA = 4;
const FACE_ROT = [Math.PI, Math.PI / 2, 0, -Math.PI / 2];

export function footprint(model, face) {
  return face === 1 || face === 3 ? [model.d, model.w] : [model.w, model.d];
}

// Verifica se um modelo cabe com o canto (x,z). Retorna {ok, face, motivo}
export function canPlace(model, x, z, opts = {}) {
  let face = opts.face;
  const tryFaces = face !== undefined ? [face] : [2, 0, 1, 3];
  let motivo = 'Sem acesso a uma via';
  for (const f of tryFaces) {
    const [tw, td] = footprint(model, f);
    let ok = true;
    for (let a = 0; a < tw && ok; a++) for (let b = 0; b < td && ok; b++) {
      const xx = x + a, zz = z + b;
      if (!inb(xx, zz)) { ok = false; motivo = 'Fora do mapa'; break; }
      const i = idx(xx, zz);
      if (!opts.ignoreLock && !isUnlocked(xx, zz)) { ok = false; motivo = 'Área ainda não comprada'; break; }
      if (G.road[i]) { ok = false; motivo = 'Há uma via aqui'; break; }
      if (G.water[i]) { ok = false; motivo = 'Não dá para construir na água'; break; }
      if (G.bld[i] >= 0 && !(opts.replace && opts.replace.has(G.bld[i]))) { ok = false; motivo = 'Já existe uma construção'; break; }
      if (G.misc[i] === 2) { ok = false; motivo = 'Área de preservação ambiental'; break; }
      if (G.misc[i] === 1) { ok = false; motivo = 'Há uma linha de energia aqui'; break; }
      if (tileSlope(xx, zz) > (model.cat === 'casa' ? 4.2 : 3.2)) { ok = false; motivo = 'Terreno inclinado demais'; break; }
    }
    if (!ok) continue;
    if (model.cat === 'lazer' && model.svc && model.svc.tipo === 'parque' && opts.semVia) return { ok: true, face: f };
    // a frente precisa encostar numa via
    const [tw2, td2] = footprint(model, f);
    if (!frontHasRoad(x, z, tw2, td2, f)) { motivo = 'A frente precisa encostar numa via'; continue; }
    if (model.svc && model.svc.perto_agua && !nearWater(x, z, tw2, td2, 3)) { motivo = 'Precisa ficar perto de rio, lagoa ou mar'; continue; }
    return { ok: true, face: f };
  }
  return { ok: false, motivo };
}
function frontHasRoad(x, z, tw, td, f) {
  if (f === 0) { for (let k = 0; k < tw; k++) if (inb(x + k, z - 1) && G.road[idx(x + k, z - 1)]) return true; }
  if (f === 2) { for (let k = 0; k < tw; k++) if (inb(x + k, z + td) && G.road[idx(x + k, z + td)]) return true; }
  if (f === 3) { for (let k = 0; k < td; k++) if (inb(x - 1, z + k) && G.road[idx(x - 1, z + k)]) return true; }
  if (f === 1) { for (let k = 0; k < td; k++) if (inb(x + tw, z + k) && G.road[idx(x + tw, z + k)]) return true; }
  return false;
}
function nearWater(x, z, tw, td, R) {
  for (let a = -R; a < tw + R; a++) for (let b = -R; b < td + R; b++) if (inb(x + a, z + b) && G.water[idx(x + a, z + b)]) return true;
  return false;
}

// Escolhe a face pela via mais importante encostada
export function bestFace(model, x, z) {
  const order = [];
  for (const f of [2, 0, 1, 3]) {
    const [tw, td] = footprint(model, f);
    if (!frontHasRoad(x, z, tw, td, f)) continue;
    order.push(f);
  }
  return order.length ? order[0] : roadAccessDir(x, z, model.w, model.d);
}

export function placeBuilding(model, x, z, face, opts = {}) {
  const [tw, td] = footprint(model, face);
  const id = G.nextBld++;
  if (!opts.semTerraplanagem) levelGround(x, z, tw, td);
  let baseH = -1e9;
  for (let a = 0; a < tw; a++) for (let b = 0; b < td; b++) baseH = Math.max(baseH, tileMaxH(x + a, z + b));
  const b = {
    id, m: model.id, x, z, w: tw, d: td, face,
    wx: cx(x) + (tw - 1) * TILE / 2, wz: cz(z) + (td - 1) * TILE / 2, y: Math.max(baseH, 0.2),
    variant: opts.variant ?? Math.floor(hash1(id, 5) * 3),
    st: opts.pronto ? ST_OK : ST_OBRA, prog: opts.pronto ? 1 : 0,
    zone: opts.zone || 0, age: 0,
    hh: model.households, jobs: model.jobs, workers: 0, residents: 0,
    pw: false, wa: false, se: false, lixo: 0, hap: 0.6, val: model.valor,
    fire: 0, abandT: 0, noAccess: 0, svcUse: 0, crimeLvl: 0, eduLvl: 0, health: 0.6,
    seed: Math.floor(hash1(id, 9) * 997)
  };
  b.acc = accessTile(b);
  G.buildings.set(id, b);
  for (let a = 0; a < tw; a++) for (let c = 0; c < td; c++) {
    const i = idx(x + a, z + c);
    G.bld[i] = id; G.tree[i] = 0;
  }
  BRender.dirtyBld(b);
  Bus.emit('building-added', b);
  return b;
}

// Terraplanagem automática: corta e aterra o lote para a construção ficar no nível do chão.
// Cantos encostados em via, água ou outra construção ficam como estão (não estraga o vizinho).
export function levelGround(x, z, tw, td) {
  const free = [], all = [];
  for (let j = z; j <= z + td; j++) for (let i = x; i <= x + tw; i++) {
    let locked = false;
    for (let b = -1; b <= 0 && !locked; b++) for (let a = -1; a <= 0; a++) {
      const xx = i + a, zz = j + b;
      if (!inb(xx, zz)) continue;
      const inside = xx >= x && xx < x + tw && zz >= z && zz < z + td;
      const t = idx(xx, zz);
      if (G.road[t] || G.water[t] || (!inside && G.bld[t] >= 0)) { locked = true; break; }
    }
    const k = hIdx(i, j);
    all.push(k);
    if (!locked) free.push(k);
  }
  if (!free.length) return 0;
  let sum = 0; for (const k of all) sum += G.heights[k];
  const target = Math.max(0.3, sum / all.length);
  let moved = 0;
  for (const k of free) { moved += Math.abs(G.heights[k] - target); G.heights[k] = target; }
  for (let a = -1; a <= tw; a++) for (let b = -1; b <= td; b++) if (inb(x + a, z + b)) updateWaterTile(x + a, z + b);
  return moved;
}

export function removeBuilding(id, reason = 'demolida') {
  const b = G.buildings.get(id);
  if (!b) return;
  for (let a = 0; a < b.w; a++) for (let c = 0; c < b.d; c++) {
    const i = idx(b.x + a, b.z + c);
    if (G.bld[i] === id) G.bld[i] = -1;
  }
  G.buildings.delete(id);
  BRender.removeBld(b);
  Bus.emit('building-removed', { b, reason });
}

export function buildingAt(x, z) {
  if (!inb(x, z)) return null;
  const id = G.bld[idx(x, z)];
  return id >= 0 ? G.buildings.get(id) : null;
}

// ---------------- Desenho em instâncias com nível de detalhe ----------------
class Group {
  constructor(key, model, variant, scene, material, lod) {
    this.key = key; this.model = model; this.variant = variant; this.scene = scene;
    this.lod = lod;
    const glb = glbOf(model, variant);
    this.material = glb ? BRender.texMaterial() : material;
    this.geo = glb ? glbGeometry(model, glb).clone() : lod ? buildLodGeometry(model, variant, G.region) : buildModelGeometry(model, variant, G.region);
    this.cap = 0; this.mesh = null; this.ids = [];
    this.grow(8);
  }
  grow(n) {
    const cap = Math.max(n, this.cap * 2);
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.dispose(); }
    const g = this.geo;
    const info = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    info.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aInfo', info);
    const mesh = new THREE.InstancedMesh(g, this.material, cap);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.group = this;
    this.scene.add(mesh);
    this.mesh = mesh; this.cap = cap; this.info = info;
  }
  dispose() { if (this.mesh) { this.scene.remove(this.mesh); this.mesh.dispose(); } this.geo.dispose(); }
}

const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpP = new THREE.Vector3(), tmpS = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

export const BRender = {
  scene: null, material: null, groups: new Map(), lodGroups: new Map(), dirty: true, hl: new Map(), cam: null, settings: null, lastSort: 0, meshes: [],
  texMaterial() { return this.tmat || (this.tmat = makeBuildingMaterial(Modelos.tex)); },
  init(scene, settings) {
    this.scene = scene; this.settings = settings;
    this.material = makeBuildingMaterial();
    this.clear();
  },
  clear() {
    for (const g of this.groups.values()) g.dispose();
    for (const g of this.lodGroups.values()) g.dispose();
    this.groups.clear(); this.lodGroups.clear(); this.dirty = true;
  },
  dirtyBld() { this.dirty = true; },
  // destaque: 1 = vermelho (vai ser demolida), 2 = azul (selecionada)
  setHighlight(ids, kind = 1) {
    const before = [...this.hl.keys()].join(',') + ':' + [...this.hl.values()].join('');
    this.hl.clear();
    for (const id of ids || []) this.hl.set(id, kind);
    const after = [...this.hl.keys()].join(',') + ':' + [...this.hl.values()].join('');
    if (before !== after) { this.dirty = true; this.lastSort = -1; }
  },
  removeBld() { this.dirty = true; },
  group(model, variant, lod) {
    const key = model.id * 4 + variant;
    const map = lod ? this.lodGroups : this.groups;
    let g = map.get(key);
    if (!g) { g = new Group(key, model, variant, this.scene, this.material, lod); map.set(key, g); }
    return g;
  },
  // Reparte as construções entre detalhado e simplificado conforme a distância da câmera
  update(camPos, now, force = false) {
    if (!force && (now - this.lastSort < (this.dirty ? 0.2 : 0.5))) return;
    this.lastSort = now; this.dirty = false;
    const drawD2 = this.settings.drawDist ** 2, lodD2 = this.settings.lodDist ** 2;
    const lists = new Map(), lodLists = new Map();
    for (const b of G.buildings.values()) {
      const dx = b.wx - camPos.x, dz = b.wz - camPos.z, dy = (b.y - camPos.y);
      const d2 = dx * dx + dz * dz + dy * dy * 0.3;
      if (d2 > drawD2) continue;
      const model = MODEL_BY_ID(b.m);
      const key = model.id * 4 + b.variant;
      // histerese: quem já está simplificado só volta ao detalhado 15% mais perto (sem "pipocar")
      const k2 = b._lod ? 0.72 : 1;
      const lod = d2 > lodD2 * k2 && model.height < 60 ? true : d2 > lodD2 * 2.2 * k2;
      b._lod = lod;
      const map = lod ? lodLists : lists;
      let l = map.get(key); if (!l) { l = { model, variant: b.variant, items: [] }; map.set(key, l); }
      l.items.push(b);
    }
    for (const g of this.groups.values()) g.mesh.count = 0;
    for (const g of this.lodGroups.values()) g.mesh.count = 0;
    const write = (l, lod) => {
      const g = this.group(l.model, l.variant, lod);
      if (l.items.length > g.cap) g.grow(l.items.length);
      g.ids.length = 0;
      let k = 0;
      for (const b of l.items) {
        tmpQ.setFromAxisAngle(up, FACE_ROT[b.face]);
        tmpP.set(b.wx, b.y, b.wz);
        tmpS.set(1, b.st === ST_OBRA ? Math.max(0.04, b.prog) : b.st === ST_RUINA ? 0.18 : 1, 1);
        tmpM.compose(tmpP, tmpQ, tmpS);
        g.mesh.setMatrixAt(k, tmpM);
        const state = b.st === ST_ABAND || b.st === ST_RUINA ? 1 : b.st === ST_FOGO ? 2 : (!b.pw ? 3 : 0);
        g.info.setXYZW(k, b.seed, b.st === ST_OBRA ? Math.min(0.998, b.prog) : 1, state, this.hl.get(b.id) || 0);
        g.ids[k] = b.id;
        k++;
      }
      g.mesh.count = k;
      g.mesh.instanceMatrix.needsUpdate = true;
      g.info.needsUpdate = true;
      g.mesh.castShadow = !lod || this.settings.shadows >= 2048;
    };
    for (const l of lists.values()) write(l, false);
    for (const l of lodLists.values()) write(l, true);
    this.meshes = [...this.groups.values(), ...this.lodGroups.values()].map((g) => g.mesh).filter((m) => m.count > 0);
  },
  // Clique numa construção (raio contra as instâncias visíveis)
  pick(raycaster) {
    const hits = raycaster.intersectObjects(this.meshes, false);
    if (!hits.length) return null;
    const h = hits[0];
    const g = h.object.userData.group;
    const id = g.ids[h.instanceId];
    return { b: G.buildings.get(id), dist: h.distance, point: h.point };
  }
};

export function buildingsInRect(x0, z0, x1, z1) {
  const set = new Set();
  for (let z = Math.max(0, z0); z <= Math.min(GRID - 1, z1); z++) for (let x = Math.max(0, x0); x <= Math.min(GRID - 1, x1); x++) {
    const id = G.bld[idx(x, z)];
    if (id >= 0) set.add(id);
  }
  return set;
}
