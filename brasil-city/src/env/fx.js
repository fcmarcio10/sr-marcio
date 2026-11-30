// Efeitos: fumaça de incêndio e de chaminés, chuva e clima.
import * as THREE from 'three';
import { G } from '../core/state.js';
import { MODEL_BY_ID } from '../buildings/catalog.js';
import { ST_FOGO, ST_OK, ST_OBRA } from '../buildings/buildings.js';
import { U } from '../engine/materials.js';
import { mulberry32 } from '../core/util.js';

export const Weather = {
  rain: 0, target: 0, next: 0, rng: mulberry32(8),
  update(dtGameMin) {
    this.next -= dtGameMin;
    if (this.next <= 0) {
      const h = G.minute / 60;
      const norte = G.region === 'norte';
      const p = norte && h > 13 && h < 18 ? 0.55 : G.region === 'sul' ? 0.25 : 0.18;
      this.target = this.rng() < p ? 0.4 + this.rng() * 0.6 : 0;
      this.next = 60 + this.rng() * 180;
    }
    this.rain += (this.target - this.rain) * Math.min(1, dtGameMin * 0.02);
    if (this.rain < 0.01) this.rain = 0;
  }
};

export const FX = {
  smoke: null, rainMesh: null, cranes: null, settings: null,
  init(scene, settings) {
    this.settings = settings;
    if (this.group) { scene.remove(this.group); scene.remove(this.rainMesh); scene.remove(this.craneGroup); }
    const tex = puffTex();
    const sm = new THREE.SpriteMaterial({ map: tex, color: 0x777777, transparent: true, depthWrite: false, opacity: 0.6 });
    this.smokeMat = sm;
    this.smokePool = [];
    this.group = new THREE.Group(); scene.add(this.group);
    for (let k = 0; k < 260; k++) { const s = new THREE.Sprite(sm.clone()); s.visible = false; this.group.add(s); this.smokePool.push({ s, life: 0 }); }
    // chuva
    const n = 5000;
    const pos = new Float32Array(n * 6);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.rainMesh = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xaabbcc, transparent: true, opacity: 0.35 }));
    this.rainMesh.frustumCulled = false; this.rainMesh.visible = false;
    this.rainSeeds = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) { this.rainSeeds[k * 3] = Math.random(); this.rainSeeds[k * 3 + 1] = Math.random(); this.rainSeeds[k * 3 + 2] = Math.random(); }
    scene.add(this.rainMesh);
    // gruas nas obras de prédios
    const B = new THREE.Group(); scene.add(B); this.craneGroup = B; this.cranes = [];
    this.emitT = 0;
  },
  emit(x, y, z, kind) {
    const p = this.smokePool.find((q) => q.life <= 0);
    if (!p) return;
    p.life = kind === 'fogo' ? 4 : 6; p.max = p.life;
    p.vx = (Math.random() - 0.5) * 1.2 + 1.2; p.vz = (Math.random() - 0.5) * 1.2; p.vy = kind === 'fogo' ? 4 : 2.5;
    p.s.position.set(x + (Math.random() - 0.5) * 3, y, z + (Math.random() - 0.5) * 3);
    p.s.material.color.setHex(kind === 'fogo' ? 0x333333 : 0x9a9a98);
    p.base = kind === 'fogo' ? 6 : 4;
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
        }
      }
    }
    for (const p of this.smokePool) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { p.s.visible = false; continue; }
      const t = 1 - p.life / p.max;
      p.s.position.x += p.vx * dt; p.s.position.y += p.vy * dt; p.s.position.z += p.vz * dt;
      const sc = p.base * (1 + t * 3);
      p.s.scale.set(sc, sc, 1);
      p.s.material.opacity = 0.55 * (1 - t);
    }
    // chuva em volta da câmera
    const rain = Weather.rain;
    this.rainMesh.visible = rain > 0.03;
    if (this.rainMesh.visible) {
      const pos = this.rainMesh.geometry.attributes.position.array;
      const n = Math.floor(5000 * rain);
      const R = 260, t = performance.now() / 1000;
      for (let k = 0; k < 5000; k++) {
        const o = k * 6;
        if (k >= n) { pos[o] = pos[o + 3] = 0; pos[o + 1] = pos[o + 4] = -999; pos[o + 2] = pos[o + 5] = 0; continue; }
        const sx = this.rainSeeds[k * 3], sz = this.rainSeeds[k * 3 + 1], sy = this.rainSeeds[k * 3 + 2];
        const x = camPos.x + (sx - 0.5) * R * 2, z = camPos.z + (sz - 0.5) * R * 2 - 80;
        const y = ((sy * 200 - t * 60) % 200 + 200) % 200 + camPos.y - 160;
        pos[o] = x; pos[o + 1] = y; pos[o + 2] = z; pos[o + 3] = x + 0.4; pos[o + 4] = y - 3.5; pos[o + 5] = z;
      }
      this.rainMesh.geometry.attributes.position.needsUpdate = true;
      this.rainMesh.material.opacity = 0.18 + rain * 0.25;
    }
    U.uRain.value = rain;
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
