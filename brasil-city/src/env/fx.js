// Efeitos: fumaça de incêndio e de chaminés, vapor de cozinhas, poeira de demolição e gruas nas obras.
// (a chuva e o clima ficam em env/rain.js e env/weather.js)
import * as THREE from 'three';
import { G } from '../core/state.js';
import { MODEL_BY_ID } from '../buildings/catalog.js';
import { ST_FOGO, ST_OK, ST_OBRA } from '../buildings/buildings.js';

export const FX = {
  smoke: null, rainMesh: null, cranes: null, settings: null,
  init(scene, settings) {
    this.settings = settings;
    if (this.group) { scene.remove(this.group); scene.remove(this.craneGroup); }
    const tex = puffTex();
    const sm = new THREE.SpriteMaterial({ map: tex, color: 0x777777, transparent: true, depthWrite: false, opacity: 0.6 });
    this.smokeMat = sm;
    this.smokePool = [];
    this.group = new THREE.Group(); scene.add(this.group);
    for (let k = 0; k < 420; k++) { const s = new THREE.Sprite(sm.clone()); s.visible = false; this.group.add(s); this.smokePool.push({ s, life: 0 }); }
    // gruas nas obras de prédios
    const B = new THREE.Group(); scene.add(B); this.craneGroup = B; this.cranes = [];
    this.emitT = 0;
  },
  emit(x, y, z, kind) {
    const p = this.smokePool.find((q) => q.life <= 0);
    if (!p) return;
    const K = KINDS[kind] || KINDS.chamine;
    p.life = K.life * (0.8 + Math.random() * 0.4); p.max = p.life;
    p.vx = (Math.random() - 0.5) * K.spread + K.drift; p.vz = (Math.random() - 0.5) * K.spread; p.vy = K.vy * (0.7 + Math.random() * 0.6);
    p.s.position.set(x + (Math.random() - 0.5) * K.r, y, z + (Math.random() - 0.5) * K.r);
    p.s.material.color.setHex(K.cor);
    p.base = K.base; p.op = K.op; p.grow = K.grow;
    p.s.visible = true;
  },
  update(dt, camPos, simSpeed) {
    this.emitT += dt * Math.max(1, simSpeed);
    if (this.emitT > 0.15) {
      this.emitT = 0;
      for (const b of G.buildings.values()) {
        const dx = b.wx - camPos.x, dz = b.wz - camPos.z;
        if (dx * dx + dz * dz > 700 * 700) continue;
        if (b.st === ST_FOGO) this.emit(b.wx, b.y + MODEL_BY_ID(b.m).height * 0.8, b.wz, 'fogo');
        else if (b.st === ST_OK && Math.random() < 0.25) {
          const m = MODEL_BY_ID(b.m);
          if ((m.g.chamines || m.g.tipo === 'termo' || m.g.tipo === 'incinerador') && (b.workers > 0 || m.svc)) this.emit(b.wx + (m.g.tipo === 'termo' ? -12 : 4), b.y + (m.g.tipo === 'termo' ? 38 : (m.g.h || 8) + 16), b.wz - 8, 'chamine');
          else if (VAPOR.test(m.nome || '') && b.workers > 0 && Math.random() < 0.5) this.emit(b.wx + 2, b.y + m.height + 0.5, b.wz - 2, 'vapor');
        }
      }
    }
    for (const p of this.smokePool) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { p.s.visible = false; continue; }
      const t = 1 - p.life / p.max;
      p.s.position.x += p.vx * dt; p.s.position.y += p.vy * dt; p.s.position.z += p.vz * dt;
      const sc = p.base * (1 + t * p.grow);
      p.s.scale.set(sc, sc, 1);
      p.vy *= 1 - dt * 0.25;
      p.s.material.opacity = p.op * Math.min(1, t * 8) * (1 - t);
    }
  },
  // nuvem de poeira quando algo é demolido
  dust(x, y, z, size = 1) {
    for (let k = 0; k < Math.min(40, 10 + size * 6); k++) this.emit(x + (Math.random() - 0.5) * 8 * size, y + Math.random() * 3, z + (Math.random() - 0.5) * 8 * size, 'poeira');
  },
  // gruas em obras de prédios altos
  updateCranes() {
    for (const c of this.cranes) { this.craneGroup.remove(c); }
    this.cranes = [];
    for (const b of G.buildings.values()) {
      if (b.st !== ST_OBRA) continue;
      const m = MODEL_BY_ID(b.m);
      if (m.height < 22 || this.cranes.length > 30) continue;
      this.cranes.push(makeCrane(b, m));
    }
    for (const c of this.cranes) this.craneGroup.add(c);
  }
};
const KINDS = {
  fogo: { life: 4, spread: 1.2, drift: 1.2, vy: 4, r: 3, cor: 0x333333, base: 6, op: 0.6, grow: 3 },
  chamine: { life: 6, spread: 1.2, drift: 1.2, vy: 2.5, r: 3, cor: 0x9a9a98, base: 4, op: 0.55, grow: 3 },
  vapor: { life: 2.5, spread: 0.5, drift: 0.4, vy: 1.6, r: 1, cor: 0xe8e8e8, base: 1.2, op: 0.35, grow: 2.5 },
  poeira: { life: 3.5, spread: 5, drift: 0.6, vy: 2.2, r: 4, cor: 0xb8a88c, base: 5, op: 0.7, grow: 2.2 }
};
const VAPOR = /padaria|restaurante|lanchonete|pastel|churrasc|pizzar|bar /i;
const craneMat = new THREE.MeshLambertMaterial({ color: 0xe0b020 });
function makeCrane(b, m) {
  const g = new THREE.Group();
  const h = m.height + 12;
  const mast = new THREE.Mesh(new THREE.BoxGeometry(1.2, h, 1.2), craneMat); mast.position.y = h / 2; g.add(mast);
  const jib = new THREE.Mesh(new THREE.BoxGeometry(26, 0.8, 0.8), craneMat); jib.position.set(8, h, 0); g.add(jib);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), craneMat); cab.position.set(0, h - 1.5, 0); g.add(cab);
  g.position.set(b.wx + b.w * 5, b.y, b.wz - b.d * 4);
  g.rotation.y = (b.id % 7) * 0.8;
  return g;
}
function puffTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.6, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
