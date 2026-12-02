// Prédios prontos do pack Criatto Brasil V3 (GLB com texturas PBR e 3 níveis de detalhe LOD0/LOD1/LOD2).
// - carrega cada modelo só quando ele aparece na cidade (e um de cada vez, no máximo 2 ao mesmo tempo)
// - junta as peças de cada material numa malha só por nível de detalhe e desenha todas as cópias da cidade
//   em instâncias (uma chamada de desenho por material, por nível)
// - cada cópia escolhe o nível pela distância da câmera (distâncias do próprio pack, ajustadas pela
//   qualidade gráfica) e mantém o nível por um tempo para não "pipocar"
// - janelas e luzes da fachada acendem de noite pela informação do pack (citykit: cor e intensidade)
// - obra: cresce de baixo para cima; destaque de demolir (vermelho) e selecionado (azul) pela cor da instância
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import REG from './criatto_registro.json';
import { U } from '../engine/materials.js';

export const CR_REG = REG.modelos;
const BASE = 'criatto/';
const estado = new Map();      // id -> 'carregando' | 'pronto' | 'erro'
const dados = new Map();       // id -> { lods: [[{geo, mat}]], raio }
const fila = [];
let ativos = 0;
let loader = null;
const mats = new Set();        // materiais com luz de noite
const tmpC = new THREE.Color();

function pegaLoader() {
  if (!loader) { loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder); }
  return loader;
}

// atributo qualquer (inclusive quantizado) -> Float32 de verdade
function paraFloat(attr) {
  const n = attr.count, k = attr.itemSize, out = new Float32Array(n * k);
  for (let i = 0; i < n; i++) for (let c = 0; c < k; c++) out[i * k + c] = attr.getComponent(i, c);
  return new THREE.BufferAttribute(out, k);
}

function preparaMaterial(m) {
  const ck = m.userData && m.userData.citykit;
  m.side = THREE.DoubleSide;
  if (ck && (ck.intensityNight || ck.intensityDay)) {
    m.emissive = new THREE.Color().fromArray(ck.color || [1, 0.7, 0.4]);
    m.userData.crDia = ck.intensityDay || 0;
    m.userData.crNoite = ck.intensityNight || 0;
    // janela: a luz é mais fraca que a fachada (o pack usa 0,34 a 1,7 para janelas e 3 a 3,5 para luminárias)
    m.userData.crK = ck.role === 'window' ? 0.55 : 0.4;
    m.emissiveIntensity = m.userData.crDia * m.userData.crK;
    mats.add(m);
  }
  return m;
}

// junta todas as peças da cena do nível de detalhe por material
function juntaCena(cena) {
  cena.updateMatrixWorld(true);
  const porMat = new Map();
  cena.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const lista = Array.isArray(o.material) ? o.material : [o.material];
    const g0 = o.geometry;
    const grupos = Array.isArray(o.material) && g0.groups.length ? g0.groups : [{ start: 0, count: g0.index ? g0.index.count : g0.attributes.position.count, materialIndex: 0 }];
    for (const gr of grupos) {
      const mat = lista[gr.materialIndex] || lista[0];
      let g = new THREE.BufferGeometry();
      g.setAttribute('position', paraFloat(g0.attributes.position));
      if (g0.attributes.normal) g.setAttribute('normal', paraFloat(g0.attributes.normal));
      const uv = g0.attributes.uv ? paraFloat(g0.attributes.uv) : new THREE.BufferAttribute(new Float32Array(g0.attributes.position.count * 2), 2);
      g.setAttribute('uv', uv);
      if (g0.index) {
        const idx = g0.index.array.slice(gr.start, gr.start + gr.count);
        g.setIndex(new THREE.BufferAttribute(idx instanceof Uint32Array ? idx : new Uint32Array(idx), 1));
      }
      g.applyMatrix4(o.matrixWorld);
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.index) { const n = g.attributes.position.count, a = new Uint32Array(n); for (let i = 0; i < n; i++) a[i] = i; g.setIndex(new THREE.BufferAttribute(a, 1)); }
      if (g.index.array.constructor !== Uint32Array) g.setIndex(new THREE.BufferAttribute(new Uint32Array(g.index.array), 1));
      let l = porMat.get(mat); if (!l) { l = []; porMat.set(mat, l); }
      l.push(g);
    }
  });
  const out = [];
  for (const [mat, geos] of porMat) {
    const g = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (!g) continue;
    g.computeBoundingSphere(); g.computeBoundingBox();
    out.push({ geo: g, mat: preparaMaterial(mat) });
  }
  return out;
}

function carregaProximo() {
  while (ativos < 2 && fila.length) {
    const id = fila.shift();
    const r = CR_REG[id];
    ativos++;
    pegaLoader().load(BASE + r.arquivo, (gltf) => {
      ativos--;
      try {
        const cenas = gltf.scenes.length >= 3 ? gltf.scenes : [gltf.scene, gltf.scene, gltf.scene];
        const lods = cenas.slice(0, 3).map(juntaCena);
        dados.set(id, { lods });
        estado.set(id, 'pronto');
        Criatto.carregados++;
        Criatto.aoCarregar && Criatto.aoCarregar(id);
      } catch (e) { console.warn('Criatto: falha ao montar', id, e); estado.set(id, 'erro'); }
      carregaProximo();
    }, undefined, (e) => { ativos--; console.warn('Criatto: falha ao carregar', id, e && e.message); estado.set(id, 'erro'); Criatto.erros.push(id); carregaProximo(); });
  }
}

// ---------- grupos de instâncias (um por modelo e nível de detalhe) ----------
class CrGrupo {
  constructor(scene, id, lod) {
    this.scene = scene; this.id = id; this.lod = lod; this.partes = dados.get(id).lods[lod];
    this.cap = 0; this.meshes = []; this.ids = [];
    this.grow(4);
  }
  grow(n) {
    const cap = Math.max(n, this.cap * 2);
    this.dispose(true);
    this.matrix = new THREE.InstancedBufferAttribute(new Float32Array(cap * 16), 16);
    this.matrix.setUsage(THREE.DynamicDrawUsage);
    this.cor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
    this.cor.setUsage(THREE.DynamicDrawUsage);
    this.meshes = this.partes.map((p) => {
      const m = new THREE.InstancedMesh(p.geo, p.mat, cap);
      m.instanceMatrix = this.matrix; m.instanceColor = this.cor;
      m.count = 0; m.frustumCulled = false;
      m.castShadow = true; m.receiveShadow = true;
      m.userData.group = this;
      this.scene.add(m);
      return m;
    });
    this.cap = cap;
  }
  dispose(soMalhas = false) { for (const m of this.meshes) { this.scene.remove(m); m.dispose(); } this.meshes = []; void soMalhas; }
}

const FACE_ROT = [Math.PI, Math.PI / 2, 0, -Math.PI / 2];
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpP = new THREE.Vector3(), tmpS = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

export const Criatto = {
  grupos: new Map(), carregados: 0, erros: [], aoCarregar: null, meshes: [], ultimo: null,
  pronto(id) { return estado.get(id) === 'pronto'; },
  estado(id) { return estado.get(id) || 'nao_pedido'; },
  // pede o modelo (só carrega uma vez)
  pede(id) {
    if (estado.has(id) || !CR_REG[id]) return;
    estado.set(id, 'carregando');
    fila.push(id);
    carregaProximo();
  },
  // nível de detalhe pela distância (com as distâncias do pack, ajustadas pela qualidade) e histerese de 12%
  nivel(b, id, d, kq) {
    const t = CR_REG[id].lods;
    const d1 = Math.max(60, t[1] ? t[1].troca_m : 80) * kq, d2 = Math.max(160, t[2] ? t[2].troca_m : 220) * kq;
    const atual = b._crLod ?? -1;
    let n = d > d2 ? 2 : d > d1 ? 1 : 0;
    if (atual >= 0 && n !== atual) {
      // só troca depois de passar 12% da distância de troca (evita trocar e destrocar)
      const lim = n > atual ? (atual === 0 ? d1 : d2) * 1.12 : (atual === 2 ? d2 : d1) * 0.88;
      if ((n > atual && d < lim) || (n < atual && d > lim)) n = atual;
    }
    b._crLod = n;
    return n;
  },
  grupo(scene, id, lod) {
    const k = id + '#' + lod;
    let g = this.grupos.get(k);
    if (!g) { g = new CrGrupo(scene, id, lod); this.grupos.set(k, g); }
    return g;
  },
  // escreve as instâncias (listas: chave "id#lod" -> [construções])
  escreve(scene, listas, hl, sombras, ST) {
    for (const g of this.grupos.values()) for (const m of g.meshes) m.count = 0;
    const meshes = [];
    for (const [k, l] of listas) {
      const [id, lodS] = k.split('#'); const lod = +lodS;
      const g = this.grupo(scene, id, lod);
      if (l.items.length > g.cap) g.grow(l.items.length);
      g.ids.length = 0;
      let n = 0;
      for (const b of l.items) {
        const esc = l.model.crEscala || 1;
        tmpQ.setFromAxisAngle(up, FACE_ROT[b.face]);
        tmpP.set(b.wx, b.y, b.wz);
        const sy = b.st === ST.OBRA ? Math.max(0.04, b.prog) : b.st === ST.RUINA ? 0.18 : 1;
        tmpS.set(esc, esc * sy, esc);
        tmpM.compose(tmpP, tmpQ, tmpS);
        tmpM.toArray(g.matrix.array, n * 16);
        const h = hl.get(b.id) || 0;
        if (h === 1) tmpC.setRGB(1.6, 0.45, 0.4);
        else if (h === 2) tmpC.setRGB(0.6, 0.85, 1.6);
        else if (b.st === ST.ABAND || b.st === ST.RUINA) tmpC.setRGB(0.55, 0.52, 0.5);
        else if (b.st === ST.FOGO) tmpC.setRGB(1.2, 0.6, 0.4);
        else if (b.st === ST.OBRA) tmpC.setRGB(0.85, 0.82, 0.78);
        else tmpC.setRGB(1, 1, 1);
        g.cor.setXYZ(n, tmpC.r, tmpC.g, tmpC.b);
        g.ids[n] = b.id;
        n++;
      }
      g.matrix.needsUpdate = true; g.cor.needsUpdate = true;
      for (const m of g.meshes) { m.count = n; m.castShadow = lod < 2 || sombras >= 2048; meshes.push(m); }
    }
    this.meshes = meshes;
  },
  // luzes de noite (chamado a cada quadro; muda só a intensidade dos materiais com luz)
  noite() {
    const nt = U.uNight.value;
    for (const m of mats) m.emissiveIntensity = (m.userData.crDia + (m.userData.crNoite - m.userData.crDia) * nt) * m.userData.crK;
  },
  limpa() { for (const g of this.grupos.values()) g.dispose(); this.grupos.clear(); this.meshes = []; },
  // vagas do pack (coordenadas do modelo, já com a escala do lote)
  vagas(m) {
    const r = CR_REG[m.criatto]; if (!r) return [];
    const e = m.crEscala || 1;
    return (r.vagas || []).map((q) => ({ x: q.x * e, z: q.z * e, yaw: q.yaw || 0, comp: q.comp || 4.8, larg: q.larg || 2.5 }));
  },
  // entrada de pedestres (para a porta das viagens)
  entrada(m) {
    const r = CR_REG[m.criatto]; if (!r) return null;
    const a = (r.ancoras || []).find((q) => q.papel === 'entrance');
    return a ? { x: a.x * (m.crEscala || 1), z: a.z * (m.crEscala || 1) } : null;
  }
};
