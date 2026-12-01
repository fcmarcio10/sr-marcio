// Luz dos postes como um "mapa de luz" pintado numa textura que cobre o mapa todo.
// Os materiais do chão, das vias, dos prédios, das árvores e dos objetos leem esse mapa à noite,
// então a luz acompanha o relevo e as paredes (sem as manchas planas que ficavam cortadas).
import * as THREE from 'three';
import { WORLD, HALF } from '../core/config.js';
import { U } from '../engine/materials.js';

const RES = 1024;
export const Luzes = {
  canvas: null, ctx: null, tex: null, key: '', sprite: null,
  init() {
    if (this.tex) return;
    const c = document.createElement('canvas'); c.width = c.height = RES;
    this.canvas = c; this.ctx = c.getContext('2d');
    this.ctx.fillStyle = '#000'; this.ctx.fillRect(0, 0, RES, RES);
    // textura de dados (linha 0 = norte do mapa), copiada da tela de desenho a cada mudança
    this.data = new Uint8Array(RES * RES * 4);
    const t = new THREE.DataTexture(this.data, RES, RES, THREE.RGBAFormat);
    t.colorSpace = THREE.NoColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.flipY = false;
    this.tex = t;
    U.uLampMap.value = t;
    // mancha de luz pronta (desenhada uma vez e copiada para cada poste)
    const s = document.createElement('canvas'); s.width = s.height = 64;
    const x = s.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,220,160,1)'); g.addColorStop(0.3, 'rgba(255,200,135,0.7)');
    g.addColorStop(0.6, 'rgba(240,175,110,0.25)'); g.addColorStop(0.85, 'rgba(220,150,90,0.06)'); g.addColorStop(1, 'rgba(200,140,80,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    this.sprite = s;
  },
  // lamps: [x, z, altura]
  update(lamps) {
    this.init();
    const key = lamps.length + ':' + (lamps.length ? lamps[0][0].toFixed(1) + lamps[lamps.length - 1][1].toFixed(1) : '');
    if (key === this.key) return;
    this.key = key;
    const x = this.ctx, k = RES / WORLD;
    x.globalCompositeOperation = 'source-over';
    x.fillStyle = '#000'; x.fillRect(0, 0, RES, RES);
    x.globalCompositeOperation = 'lighter';
    for (const [lx, lz, h] of lamps) {
      const r = (h >= 9.5 ? 17 : 13.5) * k;
      x.globalAlpha = h >= 9.5 ? 0.85 : 0.75;
      x.drawImage(this.sprite, (lx + HALF) * k - r, (lz + HALF) * k - r, r * 2, r * 2);
    }
    x.globalAlpha = 1;
    this.data.set(x.getImageData(0, 0, RES, RES).data);
    this.tex.needsUpdate = true;
  }
};
