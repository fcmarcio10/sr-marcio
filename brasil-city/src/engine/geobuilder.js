// Montador de geometria: caixas, telhados, cilindros... tudo com cor por vértice
// e marcação de janelas (aWin = tipo, coluna, andar) para o sombreamento das janelas.
import * as THREE from 'three';
import { hexToRgb } from '../core/util.js';

const colCache = new Map();
export function C(hex) {
  if (Array.isArray(hex)) return hex;
  let c = colCache.get(hex);
  if (!c) {
    const [r, g, b] = hexToRgb(hex);
    // converte para linear (o renderizador trabalha em sRGB de saída)
    c = [Math.pow(r, 2.2), Math.pow(g, 2.2), Math.pow(b, 2.2)];
    colCache.set(hex, c);
  }
  return c;
}
export function shade(hex, k) {
  const c = C(hex);
  return [c[0] * k, c[1] * k, c[2] * k];
}
export function mix(a, b, t) {
  a = C(a); b = C(b);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export class GeoBuilder {
  constructor() {
    this.p = []; this.n = []; this.c = []; this.w = []; this.s = []; this.surfForce = -1;
    this.rot = 0; this.ox = 0; this.oy = 0; this.oz = 0;
    this.cs = 1; this.sn = 0;
  }
  setXform(ox, oy, oz, rot = 0) {
    this.ox = ox; this.oy = oy; this.oz = oz; this.rot = rot;
    this.cs = Math.cos(rot); this.sn = Math.sin(rot);
  }
  // tipo de superfície forçado (-1 = automático pela cor e inclinação)
  surface(id) { this.surfForce = id; return this; }
  _surf(col, ny, win) {
    if (this.surfForce >= 0) return this.surfForce;
    const r = col[0], g = col[1], b = col[2];
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const sat = mx > 0 ? (mx - mn) / mx : 0;
    if (win && win[0] === 2) return 5;
    if (ny > 0.3 && ny < 0.985) {
      if (r > g * 1.35 && r > b * 1.6 && sat > 0.35) return 1;     // telha de barro
      if (sat < 0.25 || (b >= r && b > g * 0.9)) return 4;         // telha metálica / fibrocimento
      return 1;
    }
    if (ny >= 0.985) {
      if (b > r * 1.5 && b > g * 1.05 && sat > 0.4) return 8;       // piscina
      if (g > r * 1.25 && g > b * 1.2 && sat > 0.3) return 7;       // jardim
      if (mx < 0.03) return 9;
      return 2;                                                     // laje
    }
    if (Math.abs(ny) < 0.3) {
      if (!win && sat > 0.3 && b > r * 1.15 && b > 0.08 && mx < 0.55) return 5; // vidro
      if (r > g * 1.6 && r > b * 2.0 && sat > 0.45 && mx < 0.6) return 3;      // tijolo
      if (r > g && g > b && sat > 0.4 && mx < 0.12) return 6;                  // madeira
      if (sat < 0.12 && mx < 0.2) return 2;                                    // concreto aparente
    }
    return 0;
  }
  _v(x, y, z, nx, ny, nz, col, w0, w1, w2, sf = 0) {
    const cs = this.cs, sn = this.sn;
    this.p.push(this.ox + x * cs + z * sn, this.oy + y, this.oz - x * sn + z * cs);
    this.n.push(nx * cs + nz * sn, ny, -nx * sn + nz * cs);
    this.c.push(col[0], col[1], col[2]);
    this.w.push(w0, w1, w2);
    this.s.push(sf);
  }
  // quadrilátero a,b,c,d (anti-horário visto de fora)
  quad(a, b, c, d, col, win) {
    col = C(col);
    // normal pelas diagonais (funciona mesmo com um lado de tamanho zero)
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2];
    const vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
    const t = win ? win[0] : 0;
    const uv = win ? [[0, win[3]], [win[1], win[3]], [win[1], win[2] + win[3]], [0, win[2] + win[3]]] : [[0, 0], [0, 0], [0, 0], [0, 0]];
    const P = [a, b, c, d];
    const sf = this._surf(col, ny, win);
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const q = P[k];
      this._v(q[0], q[1], q[2], nx, ny, nz, col, t, uv[k][0], uv[k][1], sf);
    }
  }
  // vidro de janela 3D: todos os vértices com o mesmo número de janela (tipo t, u, v) para acender à noite
  quadW(a, b, c, d, col, t, u, v) {
    col = C(col);
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2];
    const vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
    const P = [a, b, c, d];
    for (const k of [0, 1, 2, 0, 2, 3]) { const q = P[k]; this._v(q[0], q[1], q[2], nx, ny, nz, col, t, u, v, 5); }
  }
  tri(a, b, c, col) {
    col = C(col);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
    const sf = this._surf(col, ny, null);
    for (const q of [a, b, c]) this._v(q[0], q[1], q[2], nx, ny, nz, col, 0, 0, 0, sf);
  }
  // Caixa: centro x/z, base y0, largura w (x), altura h, profundidade d (z).
  // o.win: { f, b, l, r } cada um [tipo, larguraCelula, alturaCelula, deslocamentoY] ou um só para todos os lados
  // o.top: cor do topo; o.bottom: desenha o fundo; o.sides: cores diferentes por lado
  box(x, y0, z, w, h, d, col, o = {}) {
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y1 = y0 + h;
    const win = o.win;
    const wf = (side, len) => {
      let s = win && (win[side] !== undefined ? win[side] : (Array.isArray(win) ? win : null));
      if (!s) return null;
      const [t, cw, ch, oy = 0] = s;
      const nc = Math.max(1, Math.round(len / cw));
      const nr = h / ch;
      return [t, nc, nr, oy / ch];
    };
    const sc = o.sides || {};
    // frente (+z)
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], sc.f || col, wf('f', w));
    // fundo (-z)
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], sc.b || col, wf('b', w));
    // esquerda (-x)
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], sc.l || col, wf('l', d));
    // direita (+x)
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], sc.r || col, wf('r', d));
    if (o.top !== false) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], (o.top && o.top !== true) ? o.top : col);
    if (o.bottom) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col);
  }
  // Telhado de duas águas. axis 'x': cumeeira ao longo de x
  gable(x, y0, z, w, d, h, col, wallCol, axis = 'x', over = 0.4) {
    if (axis === 'x') {
      const x0 = x - w / 2 - over, x1 = x + w / 2 + over, z0 = z - d / 2 - over, z1 = z + d / 2 + over;
      const yr = y0 + h;
      this.quad([x0, y0, z1], [x1, y0, z1], [x1, yr, z], [x0, yr, z], col);
      this.quad([x1, y0, z0], [x0, y0, z0], [x0, yr, z], [x1, yr, z], col);
      const gx0 = x - w / 2, gx1 = x + w / 2;
      const gz0 = z - d / 2, gz1 = z + d / 2, gh = h * (d / 2) / (d / 2 + over);
      this.tri([gx0, y0, gz1], [gx0, y0 + gh, z], [gx0, y0, gz0], wallCol);
      this.tri([gx1, y0, gz0], [gx1, y0 + gh, z], [gx1, y0, gz1], wallCol);
      this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], shade(wallCol, 0.6));
    } else {
      const x0 = x - w / 2 - over, x1 = x + w / 2 + over, z0 = z - d / 2 - over, z1 = z + d / 2 + over;
      const yr = y0 + h;
      this.quad([x1, y0, z1], [x1, y0, z0], [x, yr, z0], [x, yr, z1], col);
      this.quad([x0, y0, z0], [x0, y0, z1], [x, yr, z1], [x, yr, z0], col);
      const gz0 = z - d / 2, gz1 = z + d / 2;
      const gx0 = x - w / 2, gx1 = x + w / 2, gh = h * (w / 2) / (w / 2 + over);
      this.tri([gx0, y0, gz1], [gx1, y0, gz1], [x, y0 + gh, gz1], wallCol);
      this.tri([gx1, y0, gz0], [gx0, y0, gz0], [x, y0 + gh, gz0], wallCol);
      this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], shade(wallCol, 0.6));
    }
  }
  // Telhado de quatro águas
  hip(x, y0, z, w, d, h, col, over = 0.4) {
    const x0 = x - w / 2 - over, x1 = x + w / 2 + over, z0 = z - d / 2 - over, z1 = z + d / 2 + over;
    const yr = y0 + h;
    const along = w >= d;
    const r = Math.min(w, d) / 2;
    const ax0 = along ? x0 + r : x, ax1 = along ? x1 - r : x;
    const az0 = along ? z : z0 + r, az1 = along ? z : z1 - r;
    if (along) {
      this.quad([x0, y0, z1], [x1, y0, z1], [ax1, yr, z], [ax0, yr, z], col);
      this.quad([x1, y0, z0], [x0, y0, z0], [ax0, yr, z], [ax1, yr, z], col);
      this.tri([x0, y0, z0], [x0, y0, z1], [ax0, yr, z], shade(col, 0.92));
      this.tri([x1, y0, z1], [x1, y0, z0], [ax1, yr, z], shade(col, 0.92));
    } else {
      this.quad([x1, y0, z1], [x1, y0, z0], [x, yr, az0], [x, yr, az1], col);
      this.quad([x0, y0, z0], [x0, y0, z1], [x, yr, az1], [x, yr, az0], col);
      this.tri([x0, y0, z1], [x1, y0, z1], [x, yr, az1], shade(col, 0.92));
      this.tri([x1, y0, z0], [x0, y0, z0], [x, yr, az0], shade(col, 0.92));
    }
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], shade(col, 0.5));
  }
  // Telhado de uma água (cai para a frente +z quando dir = 1)
  shed(x, y0, z, w, d, h, col, wallCol, dir = 1, over = 0.35) {
    const x0 = x - w / 2 - over, x1 = x + w / 2 + over;
    const zl = z + (d / 2 + over) * dir, zh = z - (d / 2 + over) * dir;
    const a = [x0, y0, zl], b = [x1, y0, zl], c = [x1, y0 + h, zh], dd = [x0, y0 + h, zh];
    if (dir > 0) this.quad(a, b, c, dd, col); else this.quad(b, a, dd, c, col);
    // paredes laterais triangulares
    const gz0 = z - d / 2 * dir, gz1 = z + d / 2 * dir;
    const gx0 = x - w / 2, gx1 = x + w / 2;
    if (dir > 0) {
      this.tri([gx0, y0, gz0], [gx0, y0, gz1], [gx0, y0 + h * 0.9, gz0], wallCol);
      this.tri([gx1, y0, gz1], [gx1, y0, gz0], [gx1, y0 + h * 0.9, gz0], wallCol);
      this.quad([x1, y0, zh], [x0, y0, zh], [x0, y0 + h, zh], [x1, y0 + h, zh], wallCol);
    } else {
      this.tri([gx0, y0, gz1], [gx0, y0, gz0], [gx0, y0 + h * 0.9, gz0], wallCol);
      this.tri([gx1, y0, gz0], [gx1, y0, gz1], [gx1, y0 + h * 0.9, gz0], wallCol);
      this.quad([x0, y0, zh], [x1, y0, zh], [x1, y0 + h, zh], [x0, y0 + h, zh], wallCol);
    }
  }
  // Galpão com telhado em arco (aproximado em gomos)
  arch(x, y0, z, w, d, h, col, segs = 6) {
    const x0 = x - w / 2, x1 = x + w / 2;
    let pz = z - d / 2, py = y0;
    for (let i = 1; i <= segs; i++) {
      const a = Math.PI * i / segs;
      const nz = z - Math.cos(a) * d / 2, ny = y0 + Math.sin(a) * h;
      this.quad([x0, py, pz], [x0, ny, nz], [x1, ny, nz], [x1, py, pz], col);
      // tampas
      this.tri([x0, y0, z], [x0, ny, nz], [x0, py, pz], shade(col, 0.8));
      this.tri([x1, y0, z], [x1, py, pz], [x1, ny, nz], shade(col, 0.8));
      pz = nz; py = ny;
    }
  }
  // Telhado dente-de-serra (indústria)
  sawtooth(x, y0, z, w, d, h, col, glassCol, teeth = 4) {
    const z0 = z - d / 2, step = d / teeth;
    const x0 = x - w / 2, x1 = x + w / 2;
    for (let i = 0; i < teeth; i++) {
      const za = z0 + i * step, zb = za + step;
      this.quad([x0, y0, zb], [x1, y0, zb], [x1, y0 + h, za], [x0, y0 + h, za], col);
      this.quad([x1, y0, za], [x0, y0, za], [x0, y0 + h, za], [x1, y0 + h, za], glassCol, [4, Math.max(1, Math.round(w / 3)), 1, 0]);
      this.tri([x0, y0, za], [x0, y0, zb], [x0, y0 + h, za], shade(col, 0.8));
      this.tri([x1, y0, zb], [x1, y0, za], [x1, y0 + h, za], shade(col, 0.8));
    }
  }
  cyl(x, y0, z, r, h, col, segs = 10, top = true, topCol) {
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
      const p0 = [x + Math.cos(a0) * r, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, z + Math.sin(a1) * r];
      this.quad([p1[0], y0, p1[1]], [p0[0], y0, p0[1]], [p0[0], y0 + h, p0[1]], [p1[0], y0 + h, p1[1]], col);
      if (top) this.tri([x, y0 + h, z], [p1[0], y0 + h, p1[1]], [p0[0], y0 + h, p0[1]], topCol || col);
    }
  }
  cone(x, y0, z, r, h, col, segs = 10) {
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
      this.tri([x + Math.cos(a1) * r, y0, z + Math.sin(a1) * r], [x + Math.cos(a0) * r, y0, z + Math.sin(a0) * r], [x, y0 + h, z], col);
    }
  }
  // esfera grosseira (copas de árvore)
  blob(x, y, z, rx, ry, rz, col, segs = 7, rings = 5, jitter = 0, seed = 1) {
    const pts = [];
    for (let j = 0; j <= rings; j++) {
      const v = j / rings, ph = v * Math.PI;
      const row = [];
      for (let i = 0; i <= segs; i++) {
        const th = (i / segs) * Math.PI * 2;
        let k = 1;
        if (jitter > 0 && j > 0 && j < rings) k = 1 + (Math.sin(i * 12.9898 + j * 78.233 + seed) * 43758.5453 % 1) * jitter;
        row.push([x + Math.cos(th) * Math.sin(ph) * rx * k, y + Math.cos(ph) * ry * k, z + Math.sin(th) * Math.sin(ph) * rz * k]);
      }
      pts.push(row);
    }
    const cc = C(col);
    for (let j = 0; j < rings; j++) for (let i = 0; i < segs; i++) {
      const a = pts[j][i], b = pts[j][i + 1], c = pts[j + 1][i + 1], d = pts[j + 1][i];
      const k = 0.78 + 0.3 * (1 - j / rings);
      this.quad(a, b, c, d, [cc[0] * k, cc[1] * k, cc[2] * k]);
    }
  }
  // Cilindro inclinado entre dois pontos (fios grossos, postes, troncos)
  beam(a, b, r, col, segs = 5) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const L = Math.hypot(dx, dy, dz) || 1;
    const ax = [dx / L, dy / L, dz / L];
    let up = Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let u = [ax[1] * up[2] - ax[2] * up[1], ax[2] * up[0] - ax[0] * up[2], ax[0] * up[1] - ax[1] * up[0]];
    const ul = Math.hypot(...u); u = u.map((q) => q / ul);
    const v = [ax[1] * u[2] - ax[2] * u[1], ax[2] * u[0] - ax[0] * u[2], ax[0] * u[1] - ax[1] * u[0]];
    for (let i = 0; i < segs; i++) {
      const t0 = (i / segs) * Math.PI * 2, t1 = ((i + 1) / segs) * Math.PI * 2;
      const o0 = [u[0] * Math.cos(t0) + v[0] * Math.sin(t0), u[1] * Math.cos(t0) + v[1] * Math.sin(t0), u[2] * Math.cos(t0) + v[2] * Math.sin(t0)];
      const o1 = [u[0] * Math.cos(t1) + v[0] * Math.sin(t1), u[1] * Math.cos(t1) + v[1] * Math.sin(t1), u[2] * Math.cos(t1) + v[2] * Math.sin(t1)];
      this.quad(
        [a[0] + o0[0] * r, a[1] + o0[1] * r, a[2] + o0[2] * r],
        [a[0] + o1[0] * r, a[1] + o1[1] * r, a[2] + o1[2] * r],
        [b[0] + o1[0] * r, b[1] + o1[1] * r, b[2] + o1[2] * r],
        [b[0] + o0[0] * r, b[1] + o0[1] * r, b[2] + o0[2] * r], col);
    }
  }
  get vertexCount() { return this.p.length / 3; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aWin', new THREE.Float32BufferAttribute(this.w, 3));
    g.setAttribute('aSurf', new THREE.Float32BufferAttribute(this.s, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}
