// Modelos 3D prontos e gratuitos (licença CC0, uso livre): carros do Kenney "Car Kit" e prédios do
// Kenney "City Kit (Commercial)". Os arquivos .glb ficam em /modelos-cc0 e entram na página única.
// Cada modelo vira: carroceria (uma geometria só, com textura) + rodas separadas para girarem.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const FILES = import.meta.glob('../../modelos-cc0/*.glb', { eager: true, query: '?url', import: 'default' });
const URL_OF = {};
for (const [k, v] of Object.entries(FILES)) URL_OF[k.split('/').pop().replace('.glb', '')] = v;

// converte atributos quantizados para Float32 (para juntar e transformar)
function toFloat(g) {
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const a = g.attributes[name];
    if (!a) continue;
    const n = a.count, sz = a.itemSize, arr = new Float32Array(n * sz);
    for (let i = 0; i < n; i++) { arr[i * sz] = a.getX(i); if (sz > 1) arr[i * sz + 1] = a.getY(i); if (sz > 2) arr[i * sz + 2] = a.getZ(i); }
    out.setAttribute(name, new THREE.BufferAttribute(arr, sz));
  }
  if (g.index) out.setIndex(Array.from(g.index.array));
  return out;
}

export const Modelos = {
  ok: false, data: {}, tex: null, promise: null,
  load() {
    if (this.promise) return this.promise;
    const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder);
    this.promise = Promise.all(Object.entries(URL_OF).map(async ([name, url]) => {
      try {
        const gl = await L.loadAsync(url);
        gl.scene.updateMatrixWorld(true);
        const bodies = [], wheels = [];
        gl.scene.traverse((o) => {
          if (!o.isMesh) return;
          if (o.material && o.material.map && !this.tex) this.tex = o.material.map;
          if (/^wheel/.test(o.name)) wheels.push(o); else bodies.push(o);
        });
        const parts = bodies.map((o) => { const g = toFloat(o.geometry); g.applyMatrix4(o.matrixWorld); return g; });
        const body = parts.length > 1 ? mergeGeometries(parts.map((g) => g.index ? g.toNonIndexed() : g)) : parts[0];
        body.computeBoundingBox();
        const d = { name, body, size: body.boundingBox.getSize(new THREE.Vector3()), min: body.boundingBox.min.clone(), wheels: [] };
        // rodas: posição do centro, raio e lado (as do lado esquerdo são espelhadas)
        for (const w of wheels) {
          const g = toFloat(w.geometry);
          g.applyMatrix4(w.matrixWorld);   // inclui a escala (os modelos vêm compactados)
          g.computeBoundingBox();
          const c = g.boundingBox.getCenter(new THREE.Vector3());
          const pos = c.clone();
          const r = (g.boundingBox.max.y - g.boundingBox.min.y) / 2;
          if (!d.wheelGeo && pos.x >= 0) { g.translate(-c.x, -c.y, -c.z); d.wheelGeo = g; d.wheelR = r; d.wheelW = g.boundingBox.max.x - g.boundingBox.min.x; }
          d.wheels.push({ x: pos.x, y: pos.y, z: pos.z, r, left: pos.x < 0 });
        }
        this.data[name] = d;
      } catch (e) { console.warn('modelo não carregou', name, e); }
    })).then(() => {
      if (this.tex) { this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4; }
      // uma roda de referência para todos os carros
      const ref = this.data.sedan;
      this.wheelGeo = ref && ref.wheelGeo; this.wheelR = ref ? ref.wheelR : 0.3; this.wheelW = ref ? ref.wheelW : 0.2;
      this.ok = Object.keys(this.data).length > 0;
      return this;
    });
    return this.promise;
  },
  has(name) { return !!this.data[name]; },
  get(name) { return this.data[name]; }
};
