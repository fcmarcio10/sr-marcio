// Biblioteca de módulos arquitetônicos com geometria de verdade (não pintura na parede):
// parede com os vãos recortados, janela recuada com requadro, moldura, caixilho e peitoril,
// porta com folha e soleira, vitrine com montantes, sacada com laje, piso e guarda-corpo,
// faixa entre andares, pilastra, cornija, platibanda, marquise e entrada com degrau.
// Tudo é desenhado no "plano da fachada": u para a direita (vista de fora), y para cima e n para fora.
import { C, shade } from '../engine/geobuilder.js';

export const AK = {
  frame: '#eeece6', alu: '#b9bec3', aluDark: '#4a4f55', dark: '#2a2d31', wood: '#7a5536', woodDark: '#5a3c26',
  glass: '#2e3e4c', concrete: '#a9a7a0', sill: '#d8d4cb', grade: '#2b2e33', granite: '#5d5b58', marble: '#d9d4c8', door: '#6b4a32'
};

// referencial de uma face de uma caixa {x, z, w, d}: f (+z), b (-z), l (-x), r (+x)
export function faceOf(box, side) {
  const { x, z, w, d } = box;
  if (side === 'f') return { O: [x - w / 2, z + d / 2], R: [1, 0], N: [0, 1], len: w };
  if (side === 'b') return { O: [x + w / 2, z - d / 2], R: [-1, 0], N: [0, -1], len: w };
  if (side === 'l') return { O: [x - w / 2, z - d / 2], R: [0, 1], N: [-1, 0], len: d };
  return { O: [x + w / 2, z + d / 2], R: [0, -1], N: [1, 0], len: d };
}
const P = (F, u, y, n) => [F.O[0] + F.R[0] * u + F.N[0] * n, y, F.O[1] + F.R[1] * u + F.N[1] * n];

// quadrilátero virado para o lado pedido (dir = [x, y, z])
function qD(B, a, b, c, d, col, dir) {
  const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2];
  const vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  if (nx * dir[0] + ny * dir[1] + nz * dir[2] < 0) B.quad(a, d, c, b, col); else B.quad(a, b, c, d, col);
}
// retângulo no plano da fachada, deslocado n para fora, virado para fora
export function rectF(B, F, u0, y0, u1, y1, n, col) {
  B.quad(P(F, u0, y0, n), P(F, u1, y0, n), P(F, u1, y1, n), P(F, u0, y1, n), col);
}
// caixa no referencial da fachada (sempre alinhada aos eixos do mundo)
export function boxF(B, F, u0, y0, n0, u1, y1, n1, col, opts) {
  const a = P(F, u0, y0, n0), b = P(F, u1, y0, n1);
  const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), z0 = Math.min(a[2], b[2]), z1 = Math.max(a[2], b[2]);
  B.box((x0 + x1) / 2, y0, (z0 + z1) / 2, Math.max(0.01, x1 - x0), y1 - y0, Math.max(0.01, z1 - z0), col, opts);
}
const dirR = (F) => [F.R[0], 0, F.R[1]];
const dirN = (F) => [F.N[0], 0, F.N[1]];

// parede de uma face com os vãos recortados (cada vão: {u0, u1, y0, y1})
export function paredeComVaos(B, F, y0, y1, vaos, col) {
  const ys = new Set([y0, y1]);
  for (const v of vaos) { if (v.y0 > y0 && v.y0 < y1) ys.add(v.y0); if (v.y1 > y0 && v.y1 < y1) ys.add(v.y1); }
  const Y = [...ys].sort((a, b) => a - b);
  for (let k = 0; k < Y.length - 1; k++) {
    const ya = Y[k], yb = Y[k + 1];
    if (yb - ya < 1e-4) continue;
    const cut = vaos.filter((v) => v.y0 <= ya + 1e-4 && v.y1 >= yb - 1e-4).map((v) => [Math.max(0, v.u0), Math.min(F.len, v.u1)]).sort((a, b) => a[0] - b[0]);
    let u = 0;
    for (const [a, b] of cut) { if (a > u + 1e-3) rectF(B, F, u, ya, a, yb, 0, col); u = Math.max(u, b); }
    if (u < F.len - 1e-3) rectF(B, F, u, ya, F.len, yb, 0, col);
  }
}

// requadro (as quatro faces de dentro do vão)
function requadro(B, F, v, dep, col) {
  const { u0, u1, y0, y1 } = v;
  const R = dirR(F);
  qD(B, P(F, u0, y0, 0), P(F, u0, y0, -dep), P(F, u0, y1, -dep), P(F, u0, y1, 0), col, R);
  qD(B, P(F, u1, y0, 0), P(F, u1, y0, -dep), P(F, u1, y1, -dep), P(F, u1, y1, 0), col, [-R[0], 0, -R[2]]);
  qD(B, P(F, u0, y1, 0), P(F, u1, y1, 0), P(F, u1, y1, -dep), P(F, u0, y1, -dep), shade(col, 0.7), [0, -1, 0]);
  qD(B, P(F, u0, y0, 0), P(F, u1, y0, 0), P(F, u1, y0, -dep), P(F, u0, y0, -dep), shade(col, 1.08), [0, 1, 0]);
}
// vidro recuado (acende à noite: tipo 6, um número por janela)
let _gid = 0;
function vidro(B, F, u0, y0, u1, y1, dep, col, id) {
  const a = P(F, u0, y0, -dep), b = P(F, u1, y0, -dep), c = P(F, u1, y1, -dep), d = P(F, u0, y1, -dep);
  const g = id ?? (_gid++);
  B.quadW(a, b, c, d, col, 6, (g % 61) + 0.5, Math.floor(g / 61) % 61 + 0.5);
}
// barra fina do caixilho (só a frente e as laterais visíveis)
function barra(B, F, u0, y0, u1, y1, n, col) {
  rectF(B, F, u0, y0, u1, y1, n, col);
}

// Janela completa: requadro, vidro, caixilho com montante e travessa, moldura saliente e peitoril
// o: {u0, u1, y0, y1, dep, frame, moldura, peitoril, folhas, basculante, persiana, wall, id, vidro}
export function janela(B, F, o) {
  const dep = o.dep ?? 0.18, fc = o.frame || AK.frame, wall = o.wall || '#cccccc';
  const { u0, u1, y0, y1 } = o;
  const w = u1 - u0, h = y1 - y0;
  requadro(B, F, o, dep, shade(wall, 0.93));
  vidro(B, F, u0, y0, u1, y1, dep, o.vidro || AK.glass, o.id);
  const n = -dep + 0.025, t = Math.min(0.06, w * 0.06);
  // caixilho: quadro em volta do vidro
  barra(B, F, u0, y0, u1, y0 + t, n, fc); barra(B, F, u0, y1 - t, u1, y1, n, fc);
  barra(B, F, u0, y0, u0 + t, y1, n, fc); barra(B, F, u1 - t, y0, u1, y1, n, fc);
  // folhas (montantes) e travessa
  const folhas = o.folhas ?? (w > 1.7 ? 3 : w > 0.9 ? 2 : 1);
  for (let k = 1; k < folhas; k++) { const u = u0 + w * k / folhas; barra(B, F, u - t / 2, y0, u + t / 2, y1, n + 0.01, fc); }
  if (o.basculante) for (let k = 1; k < 3; k++) { const y = y0 + h * k / 3; barra(B, F, u0, y - t / 2, u1, y + t / 2, n + 0.01, fc); }
  else if (h > 1.3 && o.travessa !== false) { const y = y0 + h * 0.72; barra(B, F, u0, y - t / 2, u1, y + t / 2, n + 0.01, fc); }
  // persiana de enrolar recolhida (caixa em cima) ou venezianas
  if (o.persiana) boxF(B, F, u0 - 0.04, y1 - 0.02, -0.02, u1 + 0.04, y1 + 0.24, 0.06, o.persiana);
  // moldura saliente
  if (o.moldura) {
    const m = 0.09, mc = o.moldura;
    rectF(B, F, u0 - m, y1, u1 + m, y1 + m, 0.035, mc);
    rectF(B, F, u0 - m, y0 - m, u0, y1, 0.035, mc);
    rectF(B, F, u1, y0 - m, u1 + m, y1, 0.035, mc);
    // laterais da moldura (dão espessura)
    qD(B, P(F, u0 - m, y1 + m, 0), P(F, u1 + m, y1 + m, 0), P(F, u1 + m, y1 + m, 0.035), P(F, u0 - m, y1 + m, 0.035), mc, [0, 1, 0]);
  }
  // peitoril (pingadeira) saliente
  if (o.peitoril !== false) boxF(B, F, u0 - 0.07, y0 - 0.06, -0.02, u1 + 0.07, y0, 0.11, o.peitorilCor || AK.sill);
}

// Porta: requadro, folha (madeira ou metal), maçaneta, soleira; vidro=true faz porta de vidro
export function porta(B, F, o) {
  const dep = o.dep ?? 0.14, { u0, u1, y0, y1 } = o;
  requadro(B, F, o, dep, shade(o.wall || '#cccccc', 0.9));
  if (o.vidro) {
    vidro(B, F, u0, y0, u1, y1, dep, AK.glass, o.id);
    const n = -dep + 0.025;
    barra(B, F, u0, y0, u1, y0 + 0.08, n, AK.aluDark); barra(B, F, u0, y1 - 0.06, u1, y1, n, AK.aluDark);
    barra(B, F, u0, y0, u0 + 0.05, y1, n, AK.aluDark); barra(B, F, u1 - 0.05, y0, u1, y1, n, AK.aluDark);
    if (u1 - u0 > 1.2) barra(B, F, (u0 + u1) / 2 - 0.03, y0, (u0 + u1) / 2 + 0.03, y1, n + 0.01, AK.aluDark);
  } else {
    const col = o.cor || AK.door;
    rectF(B, F, u0, y0, u1, y1, -dep + 0.02, col);
    // almofadas da folha
    const w = u1 - u0;
    rectF(B, F, u0 + w * 0.15, y0 + 0.25, u1 - w * 0.15, y0 + (y1 - y0) * 0.45, -dep + 0.035, shade(col, 0.82));
    rectF(B, F, u0 + w * 0.15, y0 + (y1 - y0) * 0.52, u1 - w * 0.15, y1 - 0.2, -dep + 0.035, shade(col, 0.82));
    boxF(B, F, u1 - 0.16, y0 + 1.0, -dep + 0.02, u1 - 0.1, y0 + 1.06, -dep + 0.09, '#c9b26a');
  }
  // soleira/degrau
  boxF(B, F, u0 - 0.15, y0 - 0.02, -0.02, u1 + 0.15, y0 + 0.04, 0.35, AK.granite);
}

// Vitrine de loja: vãos grandes com montantes de alumínio, porta de vidro e rodapé de granito
export function vitrine(B, F, o) {
  const dep = o.dep ?? 0.25, { u0, u1, y0, y1 } = o;
  requadro(B, F, o, dep, AK.aluDark);
  vidro(B, F, u0, y0 + 0.35, u1, y1, dep, '#2f4452', o.id);
  rectF(B, F, u0, y0, u1, y0 + 0.35, -dep + 0.01, AK.granite);
  const n = -dep + 0.03, w = u1 - u0;
  const nm = Math.max(1, Math.round(w / 1.6));
  barra(B, F, u0, y1 - 0.08, u1, y1, n, AK.aluDark);
  barra(B, F, u0, y0 + 0.33, u1, y0 + 0.4, n, AK.aluDark);
  barra(B, F, u0, y1 - 0.75, u1, y1 - 0.7, n, AK.aluDark);
  for (let k = 0; k <= nm; k++) { const u = u0 + w * k / nm; barra(B, F, Math.max(u0, u - 0.04), y0, Math.min(u1, u + 0.04), y1, n + 0.01, AK.aluDark); }
}

// Sacada: laje em balanço com acabamento, piso, guarda-corpo (grade, vidro ou alvenaria) e corrimão
export function sacada(B, F, o) {
  const { u0, u1, y } = o, dp = o.prof ?? 1.2, tipo = o.tipo || 'grade';
  const laje = o.laje || '#e9e6df';
  boxF(B, F, u0, y - 0.2, 0, u1, y, dp, laje);                     // laje
  rectF(B, F, u0 + 0.02, y + 0.002, u1 - 0.02, y + 0.003, 0, laje); // (rejunte do piso via sombreamento)
  const hgc = 1.05;
  if (tipo === 'alvenaria') {
    boxF(B, F, u0, y, dp - 0.12, u1, y + hgc, dp, o.cor || laje);
    boxF(B, F, u0, y, 0, u0 + 0.12, y + hgc, dp, o.cor || laje);
    boxF(B, F, u1 - 0.12, y, 0, u1, y + hgc, dp, o.cor || laje);
    boxF(B, F, u0 - 0.02, y + hgc, -0.02, u1 + 0.02, y + hgc + 0.06, dp + 0.03, AK.sill);
    return;
  }
  if (tipo === 'vidro') {
    // painéis de vidro com perfil de alumínio
    const gl = o.vidroCor || '#a9bcc2';
    boxF(B, F, u0 + 0.03, y + 0.05, dp - 0.06, u1 - 0.03, y + hgc - 0.04, dp - 0.04, gl);
    boxF(B, F, u0 + 0.03, y + 0.05, 0.02, u0 + 0.05, y + hgc - 0.04, dp - 0.04, gl);
    boxF(B, F, u1 - 0.05, y + 0.05, 0.02, u1 - 0.03, y + hgc - 0.04, dp - 0.04, gl);
    boxF(B, F, u0, y + hgc - 0.04, dp - 0.08, u1, y + hgc + 0.02, dp - 0.02, AK.alu);
    return;
  }
  // grade: corrimão, travessa de baixo, montantes e barras verticais
  const gc = o.grade || AK.grade;
  boxF(B, F, u0, y + hgc - 0.05, dp - 0.07, u1, y + hgc, dp - 0.02, gc);
  boxF(B, F, u0, y + 0.08, dp - 0.06, u1, y + 0.12, dp - 0.03, gc);
  for (const uu of [u0, u1 - 0.05]) boxF(B, F, uu, y + hgc - 0.05, 0.02, uu + 0.05, y + hgc, dp - 0.02, gc);
  const nb = Math.max(4, Math.round((u1 - u0) / 0.13));
  for (let k = 0; k <= nb; k++) {
    const u = u0 + (u1 - u0) * k / nb;
    rectF(B, F, u - 0.012, y + 0.08, u + 0.012, y + hgc, dp - 0.045, gc);
  }
  for (const uu of [u0 + 0.02, u1 - 0.02]) {
    const nbl = Math.max(3, Math.round(dp / 0.14));
    for (let k = 1; k < nbl; k++) {
      const n = dp * k / nbl;
      const R = dirR(F), s = uu === u0 + 0.02 ? -1 : 1;
      qD(B, P(F, uu, y + 0.08, n - 0.012), P(F, uu, y + 0.08, n + 0.012), P(F, uu, y + hgc, n + 0.012), P(F, uu, y + hgc, n - 0.012), gc, [R[0] * s, 0, R[2] * s]);
    }
    boxF(B, F, uu - 0.02, y + hgc - 0.05, 0, uu + 0.02, y + hgc, dp - 0.02, gc);
  }
}

// faixa saliente (entre andares, cornija, platibanda)
export function faixa(B, F, y, h, prot, col, u0 = 0, u1 = F.len) {
  boxF(B, F, u0 - prot, y, -0.01, u1 + prot, y + h, prot, col);
}
// pilastra saliente
export function pilastra(B, F, u, w, y0, y1, prot, col) {
  boxF(B, F, u - w / 2, y0, -0.01, u + w / 2, y1, prot, col);
}
// marquise (laje fina em balanço) com bordinha
export function marquise(B, F, u0, u1, y, prof, col = AK.concrete) {
  boxF(B, F, u0, y, 0, u1, y + 0.16, prof, col);
  boxF(B, F, u0, y + 0.16, prof - 0.08, u1, y + 0.34, prof, shade(col, 0.92));
}

// posições de n vãos de largura ww distribuídos num comprimento len com margem
export function distribui(len, n, ww, margem = 0.6) {
  const out = [];
  if (n <= 0) return out;
  const passo = (len - margem * 2) / n;
  for (let k = 0; k < n; k++) { const c = margem + passo * (k + 0.5); out.push([c - ww / 2, c + ww / 2]); }
  return out;
}

// Volume com fachadas de verdade: box {x, z, w, d}, y0, h; sides: {f|b|l|r: [{tipo, u0, u1, y0, y1, ...}]}
// tipos de vão: 'janela', 'porta', 'vitrine', 'portaJanela' (porta de vidro da sacada), 'vazio' (só o buraco)
export function volume(B, box, o) {
  const col = o.col;
  for (const side of ['f', 'b', 'l', 'r']) {
    const F = faceOf(box, side);
    const vaos = (o.sides && o.sides[side]) || [];
    paredeComVaos(B, F, o.y0, o.y0 + o.h, vaos, (o.cores && o.cores[side]) || col);
    for (const v of vaos) {
      const base = { ...v, wall: col };
      if (v.tipo === 'porta') porta(B, F, base);
      else if (v.tipo === 'vitrine') vitrine(B, F, base);
      else if (v.tipo === 'portaJanela') janela(B, F, { ...base, peitoril: false, travessa: false, folhas: v.folhas ?? 2, frame: v.frame || AK.aluDark });
      else if (v.tipo === 'vazio') requadro(B, F, base, v.dep ?? 0.3, shade(col, 0.6));
      else janela(B, F, base);
    }
  }
  if (o.top !== false) {
    const { x, z, w, d } = box, y = o.y0 + o.h;
    B.quad([x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2], o.top || col);
  }
}

// janelas de um andar ao longo de uma face (devolve os vãos)
export function andarJanelas(len, y, n, ww, wh, peit = 1.0, extra = {}) {
  return distribui(len, n, ww, Math.min(0.9, len * 0.08)).map(([u0, u1]) => ({ tipo: 'janela', u0, u1, y0: y + peit, y1: y + peit + wh, ...extra }));
}
export { C as _C };
