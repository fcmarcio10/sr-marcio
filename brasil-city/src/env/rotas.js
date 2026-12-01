// Camada de rotas: mostra o caminho que falta de cada viagem na tela (desligada por padrão) e,
// sempre, a rota do veículo ou pedestre selecionado, com marca na origem e no destino.
// Cores: entregas laranja, trabalhadores azul, compras verde, outros cinza-claro, ônibus amarelo.
import * as THREE from 'three';
import { GRID } from '../core/config.js';
import { G, cx, cz } from '../core/state.js';
import { roadSurfaceH } from '../roads/roadmesh.js';
import { Traffic } from '../agents/traffic.js';
import { Peds } from '../agents/peds.js';

const COR = { carga: [1, 0.55, 0.1], trabalho: [0.25, 0.55, 1], compras: [0.25, 0.85, 0.35], outros: [0.85, 0.85, 0.85], onibus: [1, 0.85, 0.15] };
const tp = (i) => [cx(i % GRID), cz((i / GRID) | 0)];
export function corDaViagem(v, trip) {
  if (v && v.kind === 'carga') return 'carga';
  if (v && (v.kind === 'bus' || v.line)) return 'onibus';
  const t = trip && trip.type;
  if (t === 1) return 'trabalho';
  if ([4, 6, 8, 10].includes(t)) return 'compras';
  return 'outros';
}

export const Rotas = {
  camada: false, sel: null, linhas: null, t: 0,
  init(scene) {
    if (this.linhas) { this.linhas.parent && this.linhas.parent.remove(this.linhas); this.linhas.geometry.dispose(); }
    const mat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, depthTest: false, fog: false });
    this.linhas = new THREE.LineSegments(new THREE.BufferGeometry(), mat);
    this.linhas.renderOrder = 20; this.linhas.frustumCulled = false;
    scene.add(this.linhas);
  },
  seleciona(a) { this.sel = a || null; this.t = 1; },
  update(dt) {
    if (!this.linhas) return;
    this.t += dt;
    if (this.t < 0.25) return;
    this.t = 0;
    const pos = [], col = [];
    const seg = (a, b, c, k = 1) => { pos.push(a[0], a[1], a[2], b[0], b[1], b[2]); col.push(c[0] * k, c[1] * k, c[2] * k, c[0] * k, c[1] * k, c[2] * k); };
    const alt = (x, z, h) => roadSurfaceH(x, z) + h;
    const desenhaVeic = (v, forte) => {
      const c = COR[corDaViagem(v, v.trip)];
      const h = forte ? 2.2 : 1.4;
      let prev = [v.x, alt(v.x, v.z, h), v.z];
      for (let k = v.pi + 1; k < v.path.length; k++) { const [x, z] = tp(v.path[k]); const p = [x, alt(x, z, h), z]; seg(prev, p, c, forte ? 1.2 : 0.75); prev = p; }
      if (forte) {
        // origem e destino: postes de luz colorida
        const [ox, oz] = tp(v.path[0]); seg([ox, alt(ox, oz, 0), oz], [ox, alt(ox, oz, 9), oz], [1, 1, 1]);
        const [dx, dz] = tp(v.path[v.path.length - 1]); seg([dx, alt(dx, dz, 0), dz], [dx, alt(dx, dz, 14), dz], c, 1.3);
        const vg = v.carga && v.carga.viagem;
        if (vg && vg.paradas) for (let k = vg.idx + 1; k < vg.paradas.length; k++) { const b = vg.paradas[k].b; seg([b.wx, alt(b.wx, b.wz, 0), b.wz], [b.wx, alt(b.wx, b.wz, 10), b.wz], c, 0.9); }
      }
    };
    const desenhaPed = (p, forte) => {
      const c = COR[corDaViagem(null, p.trip)];
      const h = forte ? 1.6 : 1.0;
      let prev = [p.x, alt(p.x, p.z, h), p.z];
      for (let k = p.k; k < p.pts.length; k++) { const q = p.pts[k]; const n = [q[0], alt(q[0], q[1], h), q[1]]; seg(prev, n, c, forte ? 1.2 : 0.7); prev = n; }
      if (forte) { const q = p.pts[p.pts.length - 1]; seg([q[0], alt(q[0], q[1], 0), q[1]], [q[0], alt(q[0], q[1], 8), q[1]], c, 1.3); }
    };
    if (this.camada) {
      let n = 0;
      for (const v of Traffic.list) { if (v.dead || v.parking || n++ > 260) continue; desenhaVeic(v, false); }
      n = 0;
      for (const p of Peds.list) { if (p.dead || p.state || n++ > 160) continue; desenhaPed(p, false); }
    }
    const s = this.sel;
    if (s) {
      if (s.v && !s.v.dead) desenhaVeic(s.v, true);
      else if (s.p && !s.p.dead) desenhaPed(s.p, true);
      else this.sel = null;
    }
    const g = this.linhas.geometry;
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeBoundingSphere();
    this.linhas.visible = pos.length > 0;
  }
};
void G;
