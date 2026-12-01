// Geração procedural das construções a partir das receitas do catálogo.
// Cada receita combina peças de arquitetura brasileira (laje, telha, muro, grade, caixa-d'água...).
import { GeoBuilder, C, shade, mix } from '../engine/geobuilder.js';
import { TILE, REGIONS } from '../core/config.js';
import { mulberry32 } from '../core/util.js';
import { textoDe } from './letreiros.js';
import { volume, faceOf, faixa, marquise, sacada, pilastra, boxF, rectF, distribui, AK } from './arq.js';

const K = {
  frame: '#e9e7e2', alu: '#c8ccd0', dark: '#2c2f33', door: '#6a4a33', doorM: '#4b4f55', glass: '#36495a', glassG: '#5a7c8c',
  metal: '#7d8288', roofTin: '#9a9c9a', concrete: '#a8a7a2', concDark: '#7c7b77', brick: '#b0613f', brick2: '#9c5236',
  tank: '#2f6fb5', tankW: '#e8e8e4', green: '#4a7a36', pool: '#3aa6c8', wood: '#8a6440', red: '#b8322a', yellow: '#e6b520',
  white: '#f2f1ec', black: '#202224', asph: '#3b3d42', paint: '#e8e4d8', solar: '#24344a', found: '#6b6660'
};

function pal(model, variant, region) {
  const reg = REGIONS[region] || REGIONS.sudeste;
  const r = mulberry32(model.id * 977 + variant * 131 + 7);
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const wall = model.g.wall || pick(reg.walls);
  const wall2 = model.g.wall2 || pick(reg.walls);
  const roof = model.g.roofCol || pick(reg.roofs);
  const accent = pick(['#c0392b', '#2e86c1', '#27ae60', '#d68910', '#7d3c98', '#17a589', '#cb4335', '#2c3e50', '#e67e22', '#1f618d']);
  return { wall, wall2, roof, accent, r, reg };
}

// ---------- peças ----------
function foundation(B, W, D) { B.box(0, -3, 0, W, 3, D, K.found, { top: false }); }

// Janela isolada na face (f: 'f','b','l','r') de uma caixa centrada em (bx,bz) com dimensões bw,bd
function windowAt(B, face, bx, bz, bw, bd, u, y, w, h, frameCol = K.frame) {
  const e = 0.07;
  let a, b, c, d;
  if (face === 'f') { const z = bz + bd / 2 + e, x0 = bx + u - w / 2, x1 = bx + u + w / 2; a = [x0, y, z]; b = [x1, y, z]; c = [x1, y + h, z]; d = [x0, y + h, z]; }
  else if (face === 'b') { const z = bz - bd / 2 - e, x0 = bx + u + w / 2, x1 = bx + u - w / 2; a = [x0, y, z]; b = [x1, y, z]; c = [x1, y + h, z]; d = [x0, y + h, z]; }
  else if (face === 'l') { const x = bx - bw / 2 - e, z0 = bz + u - w / 2, z1 = bz + u + w / 2; a = [x, y, z0]; b = [x, y, z1]; c = [x, y + h, z1]; d = [x, y + h, z0]; }
  else { const x = bx + bw / 2 + e, z0 = bz + u + w / 2, z1 = bz + u - w / 2; a = [x, y, z0]; b = [x, y, z1]; c = [x, y + h, z1]; d = [x, y + h, z0]; }
  B.quad(a, b, c, d, frameCol, [1, 1, 1, 0]);
}
function doorAt(B, face, bx, bz, bw, bd, u, w, h, col) {
  const e = 0.05;
  if (face === 'f') { const z = bz + bd / 2 + e; B.quad([bx + u - w / 2, 0, z], [bx + u + w / 2, 0, z], [bx + u + w / 2, h, z], [bx + u - w / 2, h, z], col); }
  else if (face === 'l') { const x = bx - bw / 2 - e; B.quad([x, 0, bz + u - w / 2], [x, 0, bz + u + w / 2], [x, h, bz + u + w / 2], [x, h, bz + u - w / 2], col); }
  else if (face === 'r') { const x = bx + bw / 2 + e; B.quad([x, 0, bz + u + w / 2], [x, 0, bz + u - w / 2], [x, h, bz + u - w / 2], [x, h, bz + u + w / 2], col); }
}
// Grade de ferro na frente de uma janela/portão (barras verticais)
function bars(B, x0, x1, y0, y1, z, col = K.dark, sp = 0.16) {
  const n = Math.max(2, Math.round((x1 - x0) / sp));
  for (let i = 0; i <= n; i++) {
    const x = x0 + (x1 - x0) * i / n;
    B.quad([x - 0.025, y0, z], [x + 0.025, y0, z], [x + 0.025, y1, z], [x - 0.025, y1, z], col);
  }
  B.quad([x0, y1 - 0.05, z], [x1, y1 - 0.05, z], [x1, y1, z], [x0, y1, z], col);
  B.quad([x0, y0, z], [x1, y0, z], [x1, y0 + 0.05, z], [x0, y0 + 0.05, z], col);
}
function barsX(B, z0, z1, y0, y1, x, col = K.dark, sp = 0.16) {
  const n = Math.max(2, Math.round(Math.abs(z1 - z0) / sp));
  for (let i = 0; i <= n; i++) {
    const z = z0 + (z1 - z0) * i / n;
    B.quad([x, y0, z + 0.025], [x, y0, z - 0.025], [x, y1, z - 0.025], [x, y1, z + 0.025], col);
  }
}
// Muro em volta do lote, com portão na frente
function muro(B, W, D, type, col, gateW = 3, gateX = 0, gateCol = K.doorM) {
  if (!type || type === 'none') return;
  const t = 0.18;
  const hw = W / 2 - 0.1, hd = D / 2 - 0.1;
  const H = type === 'alto' ? 2.3 : type === 'baixo' ? 0.9 : type === 'cerca' ? 1.2 : 0.7;
  const wc = type === 'cerca' ? K.wood : col;
  // laterais e fundo
  B.box(-hw, 0, 0, t, H, D - 0.2, wc);
  B.box(hw, 0, 0, t, H, D - 0.2, wc);
  B.box(0, 0, -hd, W - 0.2, H, t, wc);
  // frente com portão
  const g0 = gateX - gateW / 2, g1 = gateX + gateW / 2;
  const segL = g0 - (-hw), segR = hw - g1;
  if (segL > 0.2) B.box(-hw + segL / 2, 0, hd, segL, H, t, wc);
  if (segR > 0.2) B.box(g1 + segR / 2, 0, hd, segR, H, t, wc);
  if (type === 'grade' || type === 'baixo') {
    // grade em cima do muro baixo
    const gy0 = H, gy1 = 2.0;
    bars(B, -hw, g0, gy0, gy1, hd + 0.1); bars(B, g1, hw, gy0, gy1, hd + 0.1);
    barsX(B, -hd, hd, gy0, gy1, -hw - 0.1); barsX(B, -hd, hd, gy0, gy1, hw + 0.1);
  }
  // portão (chapa ou grade)
  if (type === 'alto') B.quad([g0, 0, hd + 0.02], [g1, 0, hd + 0.02], [g1, 2.1, hd + 0.02], [g0, 2.1, hd + 0.02], gateCol);
  else if (type !== 'cerca') bars(B, g0, g1, 0.05, 1.9, hd + 0.02, gateCol, 0.12);
  // pilares do portão
  if (type !== 'cerca') { B.box(g0 - 0.15, 0, hd, 0.3, Math.max(H, 2.2), 0.3, wc); B.box(g1 + 0.15, 0, hd, 0.3, Math.max(H, 2.2), 0.3, wc); }
}
function caixaDagua(B, x, y, z, r = 0.75, col = K.tank) {
  B.cyl(x, y, z, r, 1.0, col, 10, false);
  B.cone(x, y + 1.0, z, r * 1.04, 0.35, col, 10);
}
function parabolica(B, x, y, z) {
  B.beam([x, y, z], [x, y + 1.0, z], 0.04, K.metal, 4);
  B.cyl(x, y + 1.0, z, 0.45, 0.06, K.white, 8);
}
function antenaTV(B, x, y, z) {
  B.beam([x, y, z], [x, y + 2.4, z], 0.035, K.metal, 4);
  for (let k = 0; k < 3; k++) B.beam([x - 0.6, y + 1.6 + k * 0.3, z], [x + 0.6, y + 1.6 + k * 0.3, z], 0.02, K.metal, 3);
}
function solarHeater(B, x, y, z, w = 2, slopeH = 0.6) {
  B.quad([x - w / 2, y, z + 0.6], [x + w / 2, y, z + 0.6], [x + w / 2, y + slopeH, z - 0.6], [x - w / 2, y + slopeH, z - 0.6], K.solar);
  B.cyl(x, y + slopeH, z - 0.8, 0.28, 0.1, K.alu, 6);
  B.beam([x - w / 2, y + slopeH + 0.3, z - 0.8], [x + w / 2, y + slopeH + 0.3, z - 0.8], 0.28, K.alu, 6);
}
function arCondicionado(B, x, y, z, face = 'f') {
  if (face === 'f') B.box(x, y, z + 0.25, 0.8, 0.5, 0.5, K.white);
  else B.box(x + 0.25, y, z, 0.5, 0.5, 0.8, K.white);
}
// colunas com ferragem aparente em cima da laje (obra que nunca termina)
function ferragem(B, x0, x1, z0, z1, y) {
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) {
    B.box(x, y, z, 0.25, 0.4, 0.25, K.concrete);
    for (const [a, b] of [[-0.07, -0.07], [0.07, -0.07], [-0.07, 0.07], [0.07, 0.07]]) B.beam([x + a, y + 0.4, z + b], [x + a * 1.6, y + 1.3, z + b * 1.6], 0.012, '#5a3a2a', 3);
  }
}
// placas com o texto de verdade: a placa vai na geometria e o texto fica guardado para o desenho
// dos letreiros (textura com as letras, ver letreiros.js)
let PLACAS = null, TEXTO = '';
function letreiro(B, x, y, z, w, h, col, textCol = K.white) {
  B.box(x, y, z, w, h, 0.18, col);
  if (PLACAS && TEXTO) PLACAS.push({ x, y, z: z + 0.1 + 0.02, w: w - 0.3, h: h * 0.72, hp: h, txt: TEXTO, cor: textCol });
}
function toldo(B, x, y, z, w, depth, col, col2) {
  const n = Math.max(2, Math.round(w / 0.6));
  for (let i = 0; i < n; i++) {
    const x0 = x - w / 2 + w * i / n, x1 = x - w / 2 + w * (i + 1) / n;
    B.quad([x0, y - 0.6, z + depth], [x1, y - 0.6, z + depth], [x1, y, z], [x0, y, z], i % 2 ? col : col2);
  }
}
function portaEnrolar(B, x, z, w, h, col = '#8e9399') {
  const n = Math.max(3, Math.round(h / 0.25));
  for (let i = 0; i < n; i++) {
    const y0 = h * i / n, y1 = h * (i + 1) / n;
    B.quad([x - w / 2, y0, z], [x + w / 2, y0, z], [x + w / 2, y1, z], [x - w / 2, y1, z], shade(col, i % 2 ? 1 : 0.86));
  }
}
function pergolado(B, x, y, z, w, d) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box(x + sx * (w / 2 - 0.1), 0, z + sz * (d / 2 - 0.1), 0.18, y, 0.18, K.wood);
  for (let i = 0; i <= 5; i++) B.box(x - w / 2 + w * i / 5, y, z, 0.12, 0.15, d, K.wood);
}
function piscina(B, x, z, w, d) {
  B.box(x, -0.02, z, w + 0.6, 0.1, d + 0.6, '#d8d2c4');
  B.quad([x - w / 2, 0.1, z + d / 2], [x + w / 2, 0.1, z + d / 2], [x + w / 2, 0.1, z - d / 2], [x - w / 2, 0.1, z - d / 2], K.pool);
}
function varal(B, x, z, w) {
  B.beam([x - w / 2, 0, z], [x - w / 2, 1.8, z], 0.03, K.metal, 3);
  B.beam([x + w / 2, 0, z], [x + w / 2, 1.8, z], 0.03, K.metal, 3);
  B.beam([x - w / 2, 1.75, z], [x + w / 2, 1.75, z], 0.01, K.metal, 3);
  const cols = ['#d04040', '#3070c0', '#f0f0f0', '#e0b030', '#40a060'];
  for (let i = 0; i < 4; i++) { const px = x - w / 2 + 0.4 + i * (w - 0.8) / 3; B.quad([px - 0.25, 1.1, z], [px + 0.25, 1.1, z], [px + 0.25, 1.72, z], [px - 0.25, 1.72, z], cols[i]); }
}
function arvoreQuintal(B, x, z, s = 1, col = '#3f7a33') {
  B.beam([x, 0, z], [x, 2.2 * s, z], 0.16 * s, '#6b4a30', 5);
  B.blob(x, 3.0 * s, z, 1.8 * s, 1.3 * s, 1.8 * s, col, 6, 4);
}
// vaga de estacionamento de verdade (o carro que aparece nela é um carro da cidade, não um desenho):
// guarda posição e direção no modelo; vira vaga do mapa quando o prédio é construído (roads/vagas.js)
let VAGAS = null;
function vaga(B, x, z, rot, o = {}) {
  if (!VAGAS) return;
  const s = [B.ox || 0, B.oy || 0, B.oz || 0, B.rot || 0];
  const cs = B.cs ?? 1, sn = B.sn ?? 0;
  VAGAS.push({ x: s[0] + x * cs + z * sn, z: s[2] - x * sn + z * cs, yaw: s[3] + rot, ...o });
}
function carParado(B, x, z, rot, col) {
  const s = [B.ox, B.oy, B.oz, B.rot];
  const wx = s[0] + x * B.cs + z * B.sn, wz = s[2] - x * B.sn + z * B.cs;
  B.setXform(wx, s[1], wz, s[3] + rot);
  B.box(0, 0.25, 0, 1.75, 0.65, 4.1, col, {});
  B.box(0, 0.9, -0.2, 1.55, 0.5, 2.1, shade(col, 0.95), { sides: { f: K.glass, b: K.glass, l: K.glass, r: K.glass } });
  B.setXform(s[0], s[1], s[2], s[3]);
}

// ---------- casas ----------
// luminária de parede (o "vidro" é marcado como vitrine: acende à noite)
function arandela(B, x, y, z) {
  B.box(x, y, z, 0.22, 0.32, 0.14, '#fff1c8', { win: { f: [3, 0.22, 0.32, 0], l: [3, 0.14, 0.32, 0], r: [3, 0.14, 0.32, 0] }, top: '#3a3a3a' });
  B.box(x, y + 0.32, z - 0.02, 0.28, 0.05, 0.2, '#2a2a2a');
}
// calhas na beira do telhado e cano de descida
function calhas(B, bx, y, bz, bw, bd, over) {
  const col = '#8e9092';
  for (const s of [-1, 1]) B.box(bx, y - 0.16, bz + s * (bd / 2 + over), bw + over * 2, 0.14, 0.16, col, { top: '#5e6062' });
  B.box(bx + bw / 2 + over - 0.1, 0, bz + bd / 2 + over - 0.05, 0.09, y - 0.1, 0.09, col);
  B.box(bx - bw / 2 - over + 0.1, 0, bz - bd / 2 - over + 0.05, 0.09, y - 0.1, 0.09, col);
}
function genCasa(B, m, P, W, D) {
  const g = m.g;
  const fh = 2.9;
  const fl = g.fl || 1;
  const bw = Math.min(W - 1.2, g.bw || W * 0.62), bd = Math.min(D - 2.5, g.bd || D * 0.55);
  const bx = g.bx || 0, bz = g.bz !== undefined ? g.bz : D * 0.02;
  let wall = g.tijolo ? K.brick : P.wall;
  const lift = g.palafita ? 1.4 : 0;
  // muro
  if (g.muro) muro(B, W, D, g.muro, g.muroCol || shade(P.wall2, 0.95), g.garagem ? 3.2 : 1.2, g.garagem ? (g.garagemX ?? (W / 2 - 2.0)) : bx, g.portaoCol || K.doorM);
  // quintal: piso, grama
  B.quad([-W / 2 + 0.2, 0.02, D / 2 - 0.2], [W / 2 - 0.2, 0.02, D / 2 - 0.2], [W / 2 - 0.2, 0.02, -D / 2 + 0.2], [-W / 2 + 0.2, 0.02, -D / 2 + 0.2], g.piso || (g.gramado ? '#5f8f44' : '#b9b2a3'));
  if (g.palafita) {
    for (const sx of [-1, 1]) for (const sz of [-1, 0, 1]) B.box(bx + sx * (bw / 2 - 0.2), 0, bz + sz * (bd / 2 - 0.2), 0.25, lift, 0.25, K.wood);
    B.box(bx, lift - 0.15, bz + bd / 2 + 0.9, 1.2, 0.15, 1.8, K.wood); // escadinha
  }
  // corpo: paredes com os vãos recortados, janelas com profundidade, porta de verdade
  const box = { x: bx, z: bz, w: bw, d: bd };
  const pk = g.portaK ?? 0;
  const nwin0 = Math.max(1, Math.floor(bw / 3.2));
  const pu = g.portaLado ? 0 : -bw / 2 + (pk + 0.5) * bw / nwin0;
  const fr = g.frame || K.frame;
  const persiana = g.tijolo ? null : (m.id % 3 === 0 ? '#dcdad4' : null);
  const molduraCor = g.tijolo ? null : shade(wall, 1.12);
  for (let f = 0; f < fl; f++) {
    const y = lift + f * fh;
    const col = f === 1 && g.tijolo2 ? K.brick : wall;
    const sides = { f: [], b: [], l: [], r: [] };
    for (let k = 0; k < nwin0; k++) {
      const uc = (k + 0.5) * bw / nwin0;
      if (f === 0 && k === pk && !g.portaLado) { sides.f.push({ tipo: 'porta', u0: uc - 0.46, u1: uc + 0.46, y0: y, y1: y + 2.12, cor: g.portaCol || K.door }); continue; }
      sides.f.push({ tipo: 'janela', u0: uc - 0.75, u1: uc + 0.75, y0: y + 0.95, y1: y + 2.15, frame: fr, moldura: molduraCor, persiana });
    }
    const nside = Math.max(1, Math.floor(bd / 3.8));
    for (let k = 0; k < nside; k++) {
      const uc = (k + 0.5) * bd / nside;
      sides.l.push({ tipo: 'janela', u0: uc - 0.55, u1: uc + 0.55, y0: y + 1.0, y1: y + 2.05, frame: fr, moldura: molduraCor });
      if (!(f === 0 && g.portaLado && k === 0)) sides.r.push({ tipo: 'janela', u0: uc - 0.55, u1: uc + 0.55, y0: y + 1.0, y1: y + 2.05, frame: fr, moldura: molduraCor });
    }
    if (f === 0 && g.portaLado) { const uc = bd / 2 - bd * 0.2; sides.r.push({ tipo: 'porta', u0: uc - 0.45, u1: uc + 0.45, y0: y, y1: y + 2.1, cor: g.portaCol || K.door }); }
    // fundos: janela da cozinha e basculante do banheiro
    sides.b.push({ tipo: 'janela', u0: bw * 0.18, u1: bw * 0.18 + 1.2, y0: y + 1.1, y1: y + 2.1, frame: fr });
    sides.b.push({ tipo: 'janela', u0: bw * 0.68, u1: bw * 0.68 + 0.6, y0: y + 1.55, y1: y + 2.15, frame: fr, basculante: true, folhas: 1 });
    volume(B, box, { y0: y, h: fh, col, top: f === fl - 1 ? col : false, sides });
    // rodapé mais escuro e faixa entre os andares
    if (f === 0) for (const sd of ['f', 'b', 'l', 'r']) { const F = faceOf(box, sd); rectF(B, F, 0, y, F.len, y + 0.32, 0.012, shade(col, 0.72)); }
    if (f > 0) for (const sd of ['f', 'b', 'l', 'r']) faixa(B, faceOf(box, sd), y - 0.1, 0.2, 0.06, shade(col, 1.08));
  }
  // pingadeira em cima da porta
  if (!g.portaLado && !g.varanda) boxF(B, faceOf(box, 'f'), pu + bw / 2 - 0.75, lift + 2.3, -0.02, pu + bw / 2 + 0.75, lift + 2.42, 0.6, K.concrete);
  // varanda / alpendre
  if (g.varanda) {
    const vd = g.varanda === 'alpendre' ? 2.6 : 1.8, vw = g.varanda === 'alpendre' ? bw : Math.min(bw, 4.2);
    const vx = g.varanda === 'alpendre' ? bx : bx + pu;
    const vz = bz + bd / 2 + vd / 2;
    B.box(vx, lift, vz, vw, 0.12, vd, '#c9bfae');
    for (const sx of [-1, 1]) B.box(vx + sx * (vw / 2 - 0.15), lift, vz + vd / 2 - 0.15, 0.2, 2.6, 0.2, g.colunaCol || K.white);
    if (g.varanda === 'alpendre') B.box(vx, lift, vz + vd / 2 - 0.15, 0.2, 2.6, 0.2, K.white);
    B.shed(vx, lift + 2.6, vz, vw + 0.2, vd, 0.45, P.roof, wall, 1, 0.2);
    if (g.varanda === 'alpendre') barsX(B, vz - vd / 2, vz + vd / 2, lift + 0.1, lift + 0.95, vx - vw / 2 + 0.1, K.wood, 0.3);
  }
  const topY = lift + fl * fh;
  // telhado
  const roof = g.roof || 'gable-x';
  const steep = P.reg.steep || 1;
  // arandela ao lado da porta (acende à noite) e calhas com cano de descida
  if (!g.portaLado) arandela(B, bx + pu + 0.75, lift + 2.15, bz + bd / 2 + 0.08);
  if (roof === 'gable-x' || roof === 'hip') calhas(B, bx, topY, bz, bw, bd, roof === 'hip' ? 0.55 : 0.5);
  if (!g.ar && (m.id % 3 === 0) && fl === 1) arCondicionado(B, bx - bw / 2 + 1.2, lift + 2.0, bz + bd / 2);
  if (roof === 'gable-x') B.gable(bx, topY, bz, bw, bd, 1.6 * steep * (bd / 8), P.roof, wall, 'x', 0.5);
  else if (roof === 'gable-z') B.gable(bx, topY, bz, bw, bd, 1.6 * steep * (bw / 8), P.roof, wall, 'z', 0.5);
  else if (roof === 'hip') B.hip(bx, topY, bz, bw, bd, 1.4 * steep, P.roof, 0.55);
  else if (roof === 'shed-f') B.shed(bx, topY, bz, bw, bd, 1.0, g.roofCol2 || K.roofTin, wall, 1, 0.4);
  else if (roof === 'shed-b') B.shed(bx, topY, bz, bw, bd, 1.0, g.roofCol2 || P.roof, wall, -1, 0.4);
  else if (roof === 'butterfly') {
    B.shed(bx - bw / 4, topY, bz, bw / 2, bd, 0.7, K.roofTin, wall, 1, 0.3);
    B.shed(bx + bw / 4, topY, bz, bw / 2, bd, 0.7, K.roofTin, wall, -1, 0.3);
  } else if (roof === 'laje' || roof === 'laje-obra' || roof === 'laje-telha') {
    // platibanda
    B.box(bx, topY, bz, bw + 0.1, 0.5, bd + 0.1, wall, { top: false });
    B.quad([bx - bw / 2, topY + 0.05, bz + bd / 2], [bx + bw / 2, topY + 0.05, bz + bd / 2], [bx + bw / 2, topY + 0.05, bz - bd / 2], [bx - bw / 2, topY + 0.05, bz - bd / 2], '#8d8a84');
    if (roof === 'laje-obra') ferragem(B, bx - bw / 2 + 0.3, bx + bw / 2 - 0.3, bz - bd / 2 + 0.3, bz + bd / 2 - 0.3, topY);
    if (roof === 'laje-telha') B.gable(bx, topY + 0.5, bz - bd * 0.15, bw * 0.7, bd * 0.6, 1.0, P.roof, wall, 'x', 0.3);
  }
  // caixa d'água
  if (g.caixa !== false) {
    if (roof.startsWith('laje')) caixaDagua(B, bx + bw / 2 - 1.1, topY + 0.05, bz - bd / 2 + 1.1, 0.7, g.caixaCol || K.tank);
    else if (g.caixa) { B.box(bx - bw / 4, topY - 0.3, bz - bd / 4, 1.8, 1.6, 1.8, wall); caixaDagua(B, bx - bw / 4, topY + 1.3, bz - bd / 4, 0.7); }
  }
  // garagem
  if (g.garagem) {
    const gx = g.garagemX ?? (W / 2 - 2.0);
    const gz = bz + bd / 2 - 1.0;
    if (g.garagem === 'lado') {
      for (const sz of [-1, 1]) B.box(gx + 1.3, 0, gz + sz * 2.5, 0.15, 2.4, 0.15, K.metal);
      B.shed(gx, 2.4, gz, 2.8, 5.4, 0.25, K.roofTin, K.metal, 1, 0.1);
    } else if (g.garagem === 'frente') {
      portaEnrolar(B, bx + bw / 2 - 1.7, bz + bd / 2 + 0.06, 2.6, 2.3, '#9aa0a6');
    } else if (g.garagem === 'laje') {
      B.box(gx, 0, gz + 0.6, 3.0, 2.7, 5.4, shade(wall, 0.95), {});
      B.box(gx, 2.7, gz + 0.6, 3.1, 0.9, 5.5, wall, { top: false });
      bars(B, gx - 1.5, gx + 1.5, 2.75, 3.5, gz + 3.38);
      portaEnrolar(B, gx, gz + 3.36, 2.6, 2.3, '#8a9096');
    }
    // vaga da garagem (coberta e aberta: o carro aparece; fechada com porta: fica guardado)
    vaga(B, gx, gz, 0, { sub: 'garagem', oculta: g.garagem !== 'lado' });
  }
  // extras do quintal
  if (g.puxadinho) { B.box(bx - bw / 4, 0, bz - bd / 2 - 1.6, bw / 2, 2.5, 3.2, K.brick2, {}); B.shed(bx - bw / 4, 2.5, bz - bd / 2 - 1.6, bw / 2, 3.2, 0.3, K.roofTin, K.brick2, -1, 0.2); }
  if (g.churrasqueira) { B.box(-W / 2 + 1.5, 0, -D / 2 + 1.6, 2.2, 2.2, 1.2, K.brick); B.box(-W / 2 + 1.5, 2.2, -D / 2 + 1.6, 0.6, 1.4, 0.6, K.brick); }
  if (g.piscina) piscina(B, g.piscinaX ?? 0, -D / 2 + 2.6, Math.min(W - 3, 6), 3.2);
  if (g.solar) solarHeater(B, bx, topY + (roof.startsWith('laje') ? 0.05 : 0.6), bz - bd / 4, 2.2);
  if (g.parabolica) parabolica(B, bx + bw / 2 - 0.8, topY + (roof.startsWith('laje') ? 0.05 : 1.0), bz + bd / 2 - 1.0);
  if (g.antena) antenaTV(B, bx - bw / 3, topY + 1.0, bz);
  if (g.varal) varal(B, bx, -D / 2 + 1.0, Math.min(4, W - 2));
  if (g.arvore) arvoreQuintal(B, -W / 2 + 2.2, -D / 2 + 2.0, 0.9);
  if (g.ar) arCondicionado(B, bx + bw / 2 - 1.2, lift + fh * (fl - 1) + 2.2, bz + bd / 2);
  if (g.jardim) { for (let k = 0; k < 3; k++) B.blob(-W / 2 + 1.2 + k * 1.3, 0.4, D / 2 - 1.0, 0.6, 0.5, 0.6, '#3d7a35', 5, 3); }
}

// Casas geminadas: várias unidades lado a lado
function genGeminada(B, m, P, W, D) {
  const g = m.g;
  const n = g.n || 2;
  const uw = W / n;
  const reg = P.reg;
  for (let k = 0; k < n; k++) {
    const ux = -W / 2 + uw * (k + 0.5);
    const col = k % 2 ? P.wall2 : P.wall;
    const fl = g.fl || 1;
    const bd = D * 0.56, bz = 0.3;
    const ubox = { x: ux, z: bz, w: uw - 0.05, d: bd };
    const mold = shade(col, 1.12);
    for (let f = 0; f < fl; f++) {
      const y = f * 2.9;
      const sides = { f: [], b: [], l: [], r: [] };
      const L = uw - 0.05;
      sides.f.push({ tipo: 'janela', u0: L * 0.5 - L * 0.18 - 0.62, u1: L * 0.5 - L * 0.18 + 0.62, y0: y + 0.95, y1: y + 2.1, moldura: mold });
      if (f > 0) sides.f.push({ tipo: g.sacadaUnid !== false ? 'portaJanela' : 'janela', u0: L * 0.5 + L * 0.2 - 0.55, u1: L * 0.5 + L * 0.2 + 0.55, y0: y + (f > 0 ? 0.05 : 0.95), y1: y + 2.1, moldura: mold });
      if (f === 0) sides.f.push({ tipo: 'porta', u0: L * 0.5 + uw * 0.15 - 0.45 + 0.45, u1: L * 0.5 + uw * 0.15 + 0.45 + 0.45, y0: 0, y1: 2.1, cor: k % 2 ? '#5b3b26' : K.door });
      sides.b.push({ tipo: 'janela', u0: L / 2 - 0.45, u1: L / 2 + 0.45, y0: y + 1.2, y1: y + 2.0, basculante: true, folhas: 1 });
      volume(B, ubox, { y0: y, h: 2.9, col, top: f === fl - 1 ? col : false, sides });
      if (f === 0) for (const sd of ['f', 'b']) { const F = faceOf(ubox, sd); rectF(B, F, 0, 0, F.len, 0.3, 0.012, shade(col, 0.72)); }
      if (f > 0) {
        const F = faceOf(ubox, 'f');
        faixa(B, F, y - 0.1, 0.2, 0.05, shade(col, 1.08));
        sacada(B, F, { u0: L * 0.5 + L * 0.2 - 0.9, u1: L * 0.5 + L * 0.2 + 0.9, y: y + 0.02, prof: 0.8, tipo: 'grade' });
      }
    }
    // pingadeira da porta
    if (!g.porta) boxF(B, faceOf(ubox, 'f'), (uw - 0.05) * 0.5 + uw * 0.15 - 0.2, 2.3, -0.02, (uw - 0.05) * 0.5 + uw * 0.15 + 1.1, 2.42, 0.55, K.concrete);
    const top = fl * 2.9;
    if (g.roof === 'laje') { B.box(ux, top, bz, uw, 0.45, bd, col, { top: true }); caixaDagua(B, ux, top + 0.45, bz - bd / 4, 0.6); }
    else B.gable(ux, top, bz, uw, bd, 1.3 * (reg.steep || 1), k % 2 && g.roofAlt ? shade(P.roof, 0.85) : P.roof, col, 'x', 0.35);
    // murinho da frente de cada unidade
    if (g.muro) {
      // murinho lateral do jardim da frente: da fachada até a frente do lote (antes passava 6 m para fora do lote)
      const zf0 = bz + bd / 2, zf1 = D / 2 - 0.2;
      B.box(ux - uw / 2 + 0.1, 0, (zf0 + zf1) / 2, 0.15, 1.0, zf1 - zf0, shade(col, 0.9));
      bars(B, ux - uw / 2 + 0.2, ux + uw / 2 - 0.2, 0.0, 1.5, D / 2 - 0.15);
    }
    if (g.vaga) vaga(B, ux, (bz + bd / 2 + D / 2) / 2, 0, { sub: 'garagem', comp: 4.2 });
    if (g.vaga) B.quad([ux - uw / 2 + 0.3, 0.03, D / 2 - 0.3], [ux + uw / 2 - 0.3, 0.03, D / 2 - 0.3], [ux + uw / 2 - 0.3, 0.03, bz + bd / 2 + 0.2], [ux - uw / 2 + 0.3, 0.03, bz + bd / 2 + 0.2], '#a9a39a');
  }
  B.box(W / 2 - 0.1, 0, 0, 0.15, 1.8, D - 0.4, shade(P.wall2, 0.9));
  B.box(-W / 2 + 0.1, 0, 0, 0.15, 1.8, D - 0.4, shade(P.wall2, 0.9));
}

// Sobrado com sacada
function genSobrado(B, m, P, W, D) {
  const g = m.g;
  const fl = g.fl || 2, fh = 2.95;
  const bw = W * (g.bwk || 0.7), bd = D * (g.bdk || 0.55), bz = g.bz ?? 0.5;
  const wall = P.wall;
  muro(B, W, D, g.muro || 'grade', shade(P.wall2, 0.95), 3.2, W / 2 - 2.3);
  B.quad([-W / 2 + 0.2, 0.02, D / 2 - 0.2], [W / 2 - 0.2, 0.02, D / 2 - 0.2], [W / 2 - 0.2, 0.02, -D / 2 + 0.2], [-W / 2 + 0.2, 0.02, -D / 2 + 0.2], g.gramado ? '#5f8f44' : '#bdb6a6');
  const mold = shade(wall, 1.12);
  for (let f = 0; f < fl; f++) {
    const y = f * fh;
    const w2 = f === 0 && g.recuo ? bw * 0.8 : bw;
    const x2 = f === 0 && g.recuo ? -bw * 0.1 : 0;
    const col = f === 0 && g.base ? g.base : wall;
    const vb = { x: x2, z: bz, w: w2, d: bd };
    const sides = { f: [], b: [], l: [], r: [] };
    const nw = Math.max(2, Math.floor(w2 / 2.8));
    const sw = g.sacada === 'larga' ? bw * 0.9 : bw * 0.45;
    const sx = g.sacada === 'larga' ? 0 : -bw * 0.2;
    const temSacada = f > 0 && g.sacada;
    for (let k = 0; k < nw; k++) {
      const uc = (k + 0.5) * w2 / nw;
      if (f === 0 && k === 0) { sides.f.push({ tipo: 'porta', u0: 0.4 + (x2 + w2 / 2 - bw / 2) * 0, u1: 1.4, y0: 0, y1: 2.2, cor: g.portaCor || K.door }); continue; }
      const xc = x2 - w2 / 2 + uc;
      if (temSacada && Math.abs(xc - sx) < sw / 2) continue;
      sides.f.push({ tipo: 'janela', u0: uc - 0.7, u1: uc + 0.7, y0: y + 0.9, y1: y + 2.2, moldura: mold, persiana: f > 0 ? '#e0ded8' : null });
    }
    if (temSacada) {
      const uc = sx - (x2 - w2 / 2);
      sides.f.push({ tipo: 'portaJanela', u0: uc - Math.min(0.9, sw / 2 - 0.3), u1: uc + Math.min(0.9, sw / 2 - 0.3), y0: y + 0.02, y1: y + 2.25 });
    }
    for (const fc of ['l', 'r']) sides[fc].push({ tipo: 'janela', u0: bd / 2 - 0.6, u1: bd / 2 + 0.6, y0: y + 1.0, y1: y + 2.1, moldura: mold });
    sides.b.push({ tipo: 'janela', u0: w2 / 4 - 0.6, u1: w2 / 4 + 0.6, y0: y + 1.0, y1: y + 2.1 });
    sides.b.push({ tipo: 'janela', u0: w2 * 0.75 - 0.4, u1: w2 * 0.75 + 0.4, y0: y + 1.5, y1: y + 2.1, basculante: true, folhas: 1 });
    volume(B, vb, { y0: y, h: fh, col, top: f === fl - 1 || (g.recuo && f === 0) ? col : false, sides });
    const F = faceOf(vb, 'f');
    if (f === 0) for (const sd of ['f', 'b', 'l', 'r']) { const Fs = faceOf(vb, sd); rectF(B, Fs, 0, 0, Fs.len, 0.32, 0.012, shade(col, 0.72)); }
    else for (const sd of ['f', 'b', 'l', 'r']) faixa(B, faceOf(vb, sd), y - 0.12, 0.24, 0.07, shade(wall, 1.1));
    if (temSacada) sacada(B, F, { u0: sx - sw / 2 - (x2 - w2 / 2), u1: sx + sw / 2 - (x2 - w2 / 2), y: y + 0.02, prof: 1.15, tipo: g.vidro ? 'vidro' : 'grade' });
  }
  boxF(B, faceOf({ x: 0, z: bz, w: bw, d: bd }, 'f'), 0.2, 2.35, -0.02, 1.6, 2.48, 0.7, K.concrete);
  arandela(B, -bw / 2 + 1.75, 2.2, bz + bd / 2 + 0.08);
  const top = fl * fh;
  if (g.roof === 'hip') B.hip(0, top, bz, bw, bd, 1.5 * (P.reg.steep || 1), P.roof, 0.5);
  else if (g.roof === 'laje') { B.box(0, top, bz, bw + 0.1, 0.55, bd + 0.1, wall, { top: true }); caixaDagua(B, bw / 2 - 1.0, top + 0.55, bz - bd / 2 + 1.0, 0.7); if (g.terraco) pergolado(B, -bw / 4, top + 2.5, bz, bw / 3, bd / 2); }
  else if (g.roof === 'gable-z') B.gable(0, top, bz, bw, bd, 1.8 * (P.reg.steep || 1), P.roof, wall, 'z', 0.5);
  else B.gable(0, top, bz, bw, bd, 1.6 * (P.reg.steep || 1), P.roof, wall, 'x', 0.5);
  if (g.roof !== 'laje' && g.roof !== 'gable-z') calhas(B, 0, top, bz, bw, bd, 0.5);
  if (g.garagem) { portaEnrolar(B, W / 2 - 2.3, D / 2 - 0.1, 2.9, 2.2, '#9aa0a6'); vaga(B, W / 2 - 2.3, D / 2 - 3, 0, { sub: 'garagem', oculta: true }); }
  if (g.piscina) piscina(B, 0, -D / 2 + 2.4, W - 4, 3.0);
  if (g.ar) { arCondicionado(B, bw / 2 - 1.0, fh + 2.2, bz + bd / 2); }
  if (g.solar) solarHeater(B, 0, top + 0.8, bz - bd / 4, 2.4);
}

// ---------- prédios residenciais ----------
function genPredio(B, m, P, W, D) {
  const g = m.g;
  const fl = g.fl, fh = g.fh || 2.9;
  const bw = W * (g.bwk || 0.72), bd = D * (g.bdk || 0.6), bz = g.bz ?? 0;
  const wall = P.wall, wall2 = P.wall2;
  const gfl = g.garagens || 0;
  const pilotis = g.pilotis;
  // térreo / garagem
  let y = 0;
  if (g.muro !== false) muro(B, W, D, g.muro || 'grade', shade(wall2, 0.9), 4, W / 2 - 3);
  B.quad([-W / 2 + 0.2, 0.02, D / 2 - 0.2], [W / 2 - 0.2, 0.02, D / 2 - 0.2], [W / 2 - 0.2, 0.02, -D / 2 + 0.2], [-W / 2 + 0.2, 0.02, -D / 2 + 0.2], g.piso || '#a7a49c');
  if (pilotis) {
    for (let a = 0; a < 4; a++) for (const sz of [-1, 1]) B.box(-bw / 2 + 0.4 + a * (bw - 0.8) / 3, 0, bz + sz * (bd / 2 - 0.4), 0.6, 3.2, 0.6, K.concrete);
    B.box(0, 0, bz - bd / 4, bw * 0.4, 3.2, bd * 0.3, K.glassG, { win: { f: [3, 2, 3.2, 0] } });
    y = 3.2;
  }
  for (let k = 0; k < gfl; k++) {
    B.box(0, y, bz, bw, 2.8, bd, K.concDark, { top: false });
    // aberturas de ventilação da garagem
    B.quad([-bw / 2 + 0.5, y + 1.6, bz + bd / 2 + 0.03], [bw / 2 - 0.5, y + 1.6, bz + bd / 2 + 0.03], [bw / 2 - 0.5, y + 2.4, bz + bd / 2 + 0.03], [-bw / 2 + 0.5, y + 2.4, bz + bd / 2 + 0.03], K.dark);
    y += 2.8;
  }
  const t0 = y;
  // corpo com janelas pelo sombreamento
  const winCell = g.win || [1, 2.4, fh, 0];
  // corpo com fachada de verdade: janelas recuadas por andar, sacadas, faixas e pilastras
  const body = (x, z, w, d, y0, h, col) => torreReal(B, { x, z, w, d }, y0, Math.max(1, Math.round(h / fh)), fh, col, {
    cel: winCell[1], sacadas: g.sacadas, vidro: g.vidro, guarda: g.guarda, wall2, frente: Math.abs(z - bz) < 0.01 && Math.abs(d - bd) < 0.01 || g.forma !== 'H',
    moderno: !!g.vidro || fl >= 12, seed: m.id
  });
  if (g.forma === 'H') {
    body(-bw / 2 + bw * 0.2, bz, bw * 0.4, bd, t0, fl * fh, wall);
    body(bw / 2 - bw * 0.2, bz, bw * 0.4, bd, t0, fl * fh, wall);
    body(0, bz, bw * 0.3, bd * 0.4, t0, fl * fh, wall2);
  } else if (g.forma === 'L') {
    body(-bw * 0.15, bz + bd * 0.2, bw * 0.7, bd * 0.6, t0, fl * fh, wall);
    body(bw * 0.3, bz - bd * 0.1, bw * 0.4, bd, t0, fl * fh, wall2);
  } else if (g.forma === 'escalonado') {
    const h1 = Math.ceil(fl * 0.6), h2 = fl - h1;
    body(0, bz, bw, bd, t0, h1 * fh, wall);
    body(0, bz - bd * 0.1, bw * 0.75, bd * 0.75, t0 + h1 * fh, h2 * fh, wall2);
  } else if (g.forma === 'duas') {
    body(-bw * 0.27, bz, bw * 0.44, bd, t0, fl * fh, wall);
    body(bw * 0.27, bz, bw * 0.44, bd, t0, (fl - (g.dif || 0)) * fh, wall2);
  } else {
    body(0, bz, bw, bd, t0, fl * fh, wall);
  }
  const top = t0 + fl * fh;
  // entrada do prédio: hall saliente com porta de vidro, marquise e degrau
  if (!pilotis && !g.lojas) {
    const lb = { x: 0, z: bz + bd / 2 + 0.75, w: 3.6, d: 1.5 };
    volume(B, lb, { y0: 0, h: 3.0, col: g.vidro ? K.concrete : shade(wall2, 1.0), top: false, sides: { f: [{ tipo: 'porta', vidro: true, u0: 0.6, u1: 3.0, y0: 0, y1: 2.5 }] } });
    marquise(B, faceOf(lb, 'f'), -0.6, 4.2, 3.0, 1.6, K.concrete);
    letreiro(B, 0, 3.4, lb.z + 0.85, 2.4, 0.4, '#2b2e33', '#d8c890');
  }

  // faixas de cor entre andares
  if (g.faixas) {
    for (let f = 1; f < fl; f += g.faixas) B.box(0, t0 + f * fh - 0.15, bz, bw + 0.12, 0.3, bd + 0.12, wall2, { top: false });
  }
  // ar-condicionado pendurado
  if (g.ar) for (let f = 1; f < fl; f += 2) arCondicionado(B, bw / 2 - 1.2, t0 + f * fh + 0.4, bz + bd / 2);
  // cobertura: platibanda, casa de máquinas, caixas
  B.box(0, top, bz, bw + 0.1, 0.8, bd + 0.1, wall2, { top: false });
  B.quad([-bw / 2, top + 0.05, bz + bd / 2], [bw / 2, top + 0.05, bz + bd / 2], [bw / 2, top + 0.05, bz - bd / 2], [-bw / 2, top + 0.05, bz - bd / 2], '#8d8a84');
  if (fl >= 4) { B.box(-bw * 0.15, top, bz - bd * 0.1, 3.2, 3.0, 3.6, wall2); B.box(-bw * 0.15, top + 3.0, bz - bd * 0.1, 3.4, 1.6, 3.8, K.concrete); }
  else caixaDagua(B, bw / 2 - 1.2, top + 0.05, bz - bd / 2 + 1.2, 0.8);
  if (g.coroa) { B.box(0, top + 0.8, bz, bw * 0.6, 2.2, bd * 0.6, g.coroa === 'vidro' ? K.glassG : wall); B.hip(0, top + 3.0, bz, bw * 0.6, bd * 0.6, 2.0, P.roof, 0.2); }
  if (g.heliponto) { B.cyl(0, top + 0.8, bz, Math.min(bw, bd) * 0.35, 0.3, '#4a4d52', 14, true); B.quad([-1.5, top + 1.15, bz - 0.25], [1.5, top + 1.15, bz - 0.25], [1.5, top + 1.15, bz + 0.25], [-1.5, top + 1.15, bz + 0.25], K.yellow); }
  if (g.telhado) B.hip(0, top + 0.8, bz, bw, bd, 2.2, P.roof, 0.3);
  if (g.escadaExterna) {
    for (let f = 0; f < fl; f++) B.box(bw / 2 + 0.8, t0 + f * fh, bz, 1.6, 0.15, 3.0, K.concrete);
    B.box(bw / 2 + 1.55, t0, bz, 0.1, fl * fh, 3.0, wall2, {});
  }
  if (g.piscina) piscina(B, -W * 0.25, -D / 2 + 3, 6, 3);
  if (g.guarita) { B.box(W / 2 - 1.5, 0, D / 2 - 1.5, 2, 2.6, 2, wall2, { win: { f: [3, 2, 2.6, 0] } }); B.box(W / 2 - 1.5, 2.6, D / 2 - 1.5, 2.4, 0.2, 2.4, K.concrete); }
  if (g.lojas) {
    // térreo comercial (uso misto)
    B.box(0, 0, bz + bd / 2 + 0.01, bw, 3.4, 0.4, K.glass, { win: { f: [3, 3.2, 3.4, 0] } });
    B.box(0, 3.4, bz + bd / 2 + 1.0, bw + 0.4, 0.25, 2.2, K.concrete);
    for (let k = 0; k < 3; k++) letreiro(B, -bw / 2 + bw * (k + 0.5) / 3, 3.65, bz + bd / 2 + 0.3, bw / 3 - 0.8, 0.8, ['#c0392b', '#2e86c1', '#e6b520'][(k + m.id) % 3]);
  }
}

// Corpo de prédio comercial/escritório com fachada de verdade conforme o tipo
function escritorioCorpo(B, box, y0, nfl, fh, fac, wall, glass, seed) {
  const H = nfl * fh;
  if (fac === 'pele') {
    // pele de vidro: vidro contínuo (acende por janela) + grade 3D de montantes e faixas de laje
    B.box(box.x, y0, box.z, box.w - 0.3, H, box.d - 0.3, glass, { win: { f: [2, 1.6, fh, 0], b: [2, 1.6, fh, 0], l: [2, 1.6, fh, 0], r: [2, 1.6, fh, 0] }, top: K.concrete });
    for (const sd of ['f', 'b', 'l', 'r']) {
      const F = faceOf({ ...box, w: box.w - 0.3, d: box.d - 0.3 }, sd);
      const nm = Math.max(2, Math.round(F.len / 1.6));
      for (let k = 0; k <= nm; k++) { const u = F.len * k / nm; boxF(B, F, u - 0.05, y0, 0, u + 0.05, y0 + H, k % 4 === 0 ? 0.32 : 0.18, k % 4 === 0 ? '#3d4248' : '#6d747b'); }
      for (let f = 0; f <= nfl; f++) boxF(B, F, -0.05, y0 + f * fh - 0.2, 0, F.len + 0.05, y0 + f * fh + 0.18, 0.2, f === nfl ? '#3d4248' : '#2c3238');
    }
    return;
  }
  if (fac === 'fita') {
    // janelas em fita: faixa de parede + faixa de vidro com caixilho, andar por andar
    const sides = { f: [], b: [], l: [], r: [] };
    for (const sd of ['f', 'b', 'l', 'r']) {
      const L = sd === 'f' || sd === 'b' ? box.w : box.d;
      for (let f = 0; f < nfl; f++) sides[sd].push({ tipo: 'janela', u0: 0.5, u1: L - 0.5, y0: y0 + f * fh + 1.0, y1: y0 + f * fh + fh - 0.45, frame: AK.aluDark, folhas: Math.max(2, Math.round((L - 1) / 1.5)), travessa: false, peitoril: false, dep: 0.22 });
    }
    volume(B, box, { y0, h: H, col: wall, top: K.concrete, sides });
    for (const sd of ['f', 'b', 'l', 'r']) { const F = faceOf(box, sd); faixa(B, F, y0 + H - 0.05, 0.6, 0.25, shade(wall, 0.9)); }
    return;
  }
  torreReal(B, box, y0, nfl, fh, wall, { cel: fac === 'grade' ? 1.9 : 2.3, moderno: true, seed, wall2: shade(wall, 0.9) });
}

// Torre/bloco residencial com fachadas de verdade
function torreReal(B, box, y0, nfl, fh, col, o) {
  const fr = o.moderno ? AK.aluDark : K.frame;
  const cel = Math.max(2.0, o.cel || 2.4);
  const mold = o.moderno ? null : shade(col, 1.12);
  const r = mulberry32(o.seed * 31 + 7);
  const ww = o.moderno ? Math.min(cel - 0.35, 2.0) : 1.3, wh = o.moderno ? 1.75 : 1.4, peit = o.moderno ? 0.6 : 0.95;
  const sides = { f: [], b: [], l: [], r: [] };
  const sacadasF = [];
  for (const sd of ['f', 'b', 'l', 'r']) {
    const F = faceOf(box, sd);
    const n = Math.max(1, Math.floor((F.len - 0.8) / cel));
    const pos = distribui(F.len, n, ww, Math.max(0.6, (F.len - n * cel) / 2 + 0.2));
    for (let f = 0; f < nfl; f++) {
      const y = y0 + f * fh;
      pos.forEach(([u0, u1], k) => {
        let sac = false;
        if (sd === 'f' && o.sacadas && f >= (y0 < 0.1 ? 1 : 0)) {
          if (o.sacadas === 'todas') sac = true;
          else if (o.sacadas === 'alternadas') sac = (k + f) % 2 === 0;
          else sac = k % 2 === 0;
        }
        if (sac) {
          const c = (u0 + u1) / 2, half = Math.min(cel / 2 - 0.1, 1.05);
          sides[sd].push({ tipo: 'portaJanela', u0: c - Math.min(0.85, half - 0.1), u1: c + Math.min(0.85, half - 0.1), y0: y + 0.05, y1: y + 2.3, frame: AK.aluDark });
          sacadasF.push({ u0: c - half, u1: c + half, y: y + 0.02 });
        } else sides[sd].push({ tipo: 'janela', u0, u1, y0: y + peit, y1: y + peit + wh, frame: fr, moldura: mold, persiana: !o.moderno && r() < 0.35 ? '#d9d7d0' : null, folhas: o.moderno ? 2 : undefined });
      });
    }
  }
  volume(B, box, { y0, h: nfl * fh, col, top: col, sides });
  for (const sd of ['f', 'b', 'l', 'r']) {
    const F = faceOf(box, sd);
    // faixa (laje aparente) em cada andar e pilastras nos cantos
    for (let f = 1; f < nfl; f++) faixa(B, F, y0 + f * fh - 0.12, 0.22, o.moderno ? 0.04 : 0.07, o.wall2 || shade(col, 1.08));
    pilastra(B, F, 0.18, 0.36, y0, y0 + nfl * fh, 0.12, o.wall2 || shade(col, 0.95));
    pilastra(B, F, F.len - 0.18, 0.36, y0, y0 + nfl * fh, 0.12, o.wall2 || shade(col, 0.95));
    // cornija no alto
    faixa(B, F, y0 + nfl * fh - 0.05, 0.35, 0.18, o.wall2 || shade(col, 1.1));
  }
  const F = faceOf(box, 'f');
  for (const s of sacadasF) sacada(B, F, { u0: s.u0, u1: s.u1, y: s.y, prof: 1.25, tipo: o.vidro ? 'vidro' : (o.guarda ? 'alvenaria' : 'grade'), cor: o.guarda, laje: '#ecebe6' });
}

// Condomínio fechado com vários blocos
function genCondominio(B, m, P, W, D) {
  const g = m.g;
  muro(B, W, D, 'alto', shade(P.wall2, 0.9), 5, 0);
  B.quad([-W / 2 + 0.3, 0.02, D / 2 - 0.3], [W / 2 - 0.3, 0.02, D / 2 - 0.3], [W / 2 - 0.3, 0.02, -D / 2 + 0.3], [-W / 2 + 0.3, 0.02, -D / 2 + 0.3], '#5f8f44');
  B.box(0, 0.01, 0, 4.5, 0.04, D - 1, '#9e9a92');
  const nb = g.blocos || 4;
  const fl = g.fl || 4;
  const fh = 2.9;
  const positions = nb === 4 ? [[-W * 0.25, -D * 0.22], [W * 0.25, -D * 0.22], [-W * 0.25, D * 0.18], [W * 0.25, D * 0.18]]
    : nb === 2 ? [[-W * 0.24, -D * 0.05], [W * 0.24, -D * 0.05]] : [[-W * 0.3, -D * 0.25], [W * 0.3, -D * 0.25], [0, -D * 0.05], [-W * 0.3, D * 0.2], [W * 0.3, D * 0.2], [0, D * 0.3]].slice(0, nb);
  const bw = g.bw || 8.5, bd = g.bd || 7.5;
  const winCell = [1, 2.3, fh, 0];
  positions.forEach(([x, z], k) => {
    if (g.casas) {
      B.box(x, 0, z, bw, fh * (g.fl || 1), bd, k % 2 ? P.wall : P.wall2, { win: { f: [1, 2.8, fh, 0], b: [1, 2.8, fh, 0] } });
      B.gable(x, fh * (g.fl || 1), z, bw, bd, 1.5 * (P.reg.steep || 1), P.roof, P.wall, 'x', 0.4);
    } else {
      B.box(x, 0, z, bw, fl * fh, bd, k % 2 ? P.wall : P.wall2, { win: { f: winCell, b: winCell, l: winCell, r: winCell } });
      B.box(x, fl * fh, z, bw + 0.1, 0.6, bd + 0.1, P.wall2, { top: true });
      caixaDagua(B, x + bw / 2 - 1, fl * fh + 0.6, z - bd / 2 + 1, 0.7);
    }
  });
  if (g.piscina) piscina(B, 0, 0, 7, 4);
  if (g.quadra) { B.quad([-6, 0.04, -D / 2 + 9], [6, 0.04, -D / 2 + 9], [6, 0.04, -D / 2 + 1.5], [-6, 0.04, -D / 2 + 1.5], '#3c7d5a'); }
  if (g.parquinho) { B.box(W * 0.3, 0, 0, 0.1, 2, 0.1, K.red); B.box(W * 0.3 + 1.4, 0, 0, 0.1, 2, 0.1, K.red); B.box(W * 0.3 + 0.7, 2, 0, 1.6, 0.1, 0.1, K.red); }
  // guarita
  B.box(3.4, 0, D / 2 - 1.6, 2.2, 2.6, 2.2, P.wall2, { win: { f: [3, 2.2, 2.6, 0] } });
  B.box(3.4, 2.6, D / 2 - 1.6, 2.8, 0.25, 2.8, K.concrete);
}

// ---------- comércio ----------
function genLoja(B, m, P, W, D) {
  const g = m.g;
  const fl = g.fl || 1, fh = 3.4;
  const bw = W * (g.bwk || 0.92), bd = D * (g.bdk || 0.7), bz = g.bz ?? (D / 2 - bd / 2 - (g.recuo || 0.3));
  const wall = g.wall || P.wall;
  B.quad([-W / 2 + 0.1, 0.02, D / 2 - 0.1], [W / 2 - 0.1, 0.02, D / 2 - 0.1], [W / 2 - 0.1, 0.02, -D / 2 + 0.1], [-W / 2 + 0.1, 0.02, -D / 2 + 0.1], g.piso || '#a9a59c');
  // térreo: vitrine recuada com montantes, porta de vidro, porta de enrolar; janelas nas laterais
  const lb = { x: 0, z: bz, w: bw, d: bd };
  const fz = bz + bd / 2 + 0.04;
  const frente = [];
  const vw = g.portaEnrolar ? bw * 0.45 : bw * 0.8;
  const vx = g.portaEnrolar ? -bw * 0.22 : 0;
  if (g.vitrine !== false) {
    const u0 = vx - vw / 2 + bw / 2, u1 = vx + vw / 2 + bw / 2;
    if (vw > 4) { frente.push({ tipo: 'vitrine', u0, u1: u1 - 2.0, y0: 0, y1: 2.95 }); frente.push({ tipo: 'porta', vidro: true, u0: u1 - 1.8, u1: u1 - 0.2, y0: 0, y1: 2.6 }); }
    else frente.push({ tipo: 'vitrine', u0, u1, y0: 0, y1: 2.95 });
  }
  if (g.portaEnrolar) frente.push({ tipo: 'vazio', u0: bw * 0.75 - bw * 0.21, u1: bw * 0.75 + bw * 0.21, y0: 0, y1: 2.9, dep: 0.15 });
  const nl = Math.max(1, Math.floor(bd / 3.2));
  const lados = distribui(bd, nl, 1.1).map(([u0, u1]) => ({ tipo: 'janela', u0, u1, y0: 1.3, y1: 2.5, basculante: true }));
  volume(B, lb, { y0: 0, h: fh, col: wall, top: fl === 1 ? wall : false, sides: { f: frente, l: lados, r: lados, b: [{ tipo: 'porta', u0: bw / 2 - 0.5, u1: bw / 2 + 0.5, y0: 0, y1: 2.1, cor: K.doorM }] } });
  for (const sd of ['f', 'l', 'r']) { const F = faceOf(lb, sd); rectF(B, F, 0, 0, F.len, 0.25, 0.012, AK.granite); }
  if (g.portaEnrolar) portaEnrolar(B, bw * 0.25, fz - 0.12, bw * 0.42, 2.9);
  // pavimentos de cima (moradia/escritório) com janelas de verdade
  for (let f = 1; f < fl; f++) {
    const y = fh + (f - 1) * 3.0;
    const col = f % 2 ? P.wall2 : wall;
    const nf = Math.max(1, Math.floor(bw / 2.6));
    const ub = { x: 0, z: bz, w: bw, d: bd };
    volume(B, ub, { y0: y, h: 3.0, col, top: f === fl - 1 ? col : false, sides: {
      f: distribui(bw, nf, 1.3).map(([u0, u1]) => ({ tipo: 'janela', u0, u1, y0: y + 0.9, y1: y + 2.3, moldura: shade(col, 1.12) })),
      b: distribui(bw, nf, 1.0).map(([u0, u1]) => ({ tipo: 'janela', u0, u1, y0: y + 1.1, y1: y + 2.2 }))
    } });
    faixa(B, faceOf(ub, 'f'), y - 0.12, 0.24, 0.08, shade(col, 0.9));
  }
  const top = fl === 1 ? fh : fh + (fl - 1) * 3.0;
  // platibanda com letreiro
  B.box(0, top, bz + bd / 2 - 0.15, bw, g.platibanda || 1.2, 0.3, g.platCol || wall);
  B.box(0, top, bz, bw, 0.4, bd, wall, { top: true });
  letreiro(B, 0, fl === 1 ? top + 0.15 : fh - 0.1 + 0.15, bz + bd / 2 + 0.2, Math.min(bw - 1, g.letreiroW || bw * 0.75), fl === 1 ? 0.9 : 0.7, g.cor || P.accent, g.corTexto || K.white);
  if (g.toldo) toldo(B, 0, 2.95, fz, bw * 0.9, 1.4, g.toldo, K.white);
  if (g.marquise) B.box(0, 3.0, fz + 1.0, bw, 0.2, 2.0, K.concrete);
  if (g.mesas) for (let k = 0; k < 3; k++) { const x = -bw / 2 + 1.5 + k * 2.2; B.cyl(x, 0, D / 2 - 0.8, 0.45, 0.75, K.white, 6); B.cyl(x, 1.9, D / 2 - 0.8, 1.0, 0.05, k % 2 ? K.red : K.yellow, 8); B.beam([x, 0.75, D / 2 - 0.8], [x, 1.9, D / 2 - 0.8], 0.03, K.metal, 3); }
  if (g.telhado) B.gable(0, top + 0.4, bz - 0.5, bw - 0.4, bd - 1.5, 1.3, P.roof, wall, 'x', 0.2);
  if (g.caixa !== false) caixaDagua(B, -bw / 2 + 1.0, top + 0.4, bz - bd / 2 + 1.0, 0.65);
  if (g.ar) arCondicionado(B, bw / 2 - 0.8, 2.4, bz - bd / 2 - 0.3, 'f');
  if (g.vagas) for (let k = 0; k < 2; k++) vaga(B, -bw / 2 + 1.5 + k * 3, (D / 2 - 0.2 + bz + bd / 2 + 0.3) / 2, Math.PI, { comp: 4.6, larg: 2.6 });
  if (g.vagas) for (let k = 0; k < 3; k++) B.quad([-bw / 2 + k * 3, 0.03, D / 2 - 0.2], [-bw / 2 + k * 3 + 0.12, 0.03, D / 2 - 0.2], [-bw / 2 + k * 3 + 0.12, 0.03, bz + bd / 2 + 0.3], [-bw / 2 + k * 3, 0.03, bz + bd / 2 + 0.3], K.white);
  if (g.cruz) { // farmácia: placa com cruz verde
    const sx = bw / 2 - 0.6, sy = top + 1.6, sz = fz + 0.4;
    B.box(sx, sy - 1.3, sz, 0.15, 1.3, 0.15, K.metal);
    B.box(sx, sy, sz, 1.0, 0.32, 0.12, '#1f9e4a'); B.box(sx, sy - 0.34, sz, 0.32, 1.0, 0.12, '#1f9e4a');
  }
  if (g.elevador) { // oficina: elevador automotivo e pneus
    B.box(bw * 0.25, 0, bz + bd / 2 + 1.5, 0.2, 2.0, 0.2, K.red); B.box(bw * 0.25 + 2.2, 0, bz + bd / 2 + 1.5, 0.2, 2.0, 0.2, K.red);
    for (let k = 0; k < 4; k++) B.cyl(-bw / 2 + 0.8, k * 0.3, D / 2 - 0.8, 0.4, 0.28, K.black, 8);
  }
  if (g.vasos) for (let k = 0; k < 5; k++) B.blob(-bw / 2 + 0.8 + k * 1.1, 0.5, fz + 0.6, 0.45, 0.5, 0.45, ['#d0507a', '#e8c040', '#c03030', '#f0f0f0', '#9050c0'][k], 5, 3);
  if (g.forno) { B.box(-bw / 2 + 1.2, top, bz - bd / 2 + 1.2, 0.6, 2.2, 0.6, K.brick); }
}

// Supermercados, lojas grandes e shopping
function genGrande(B, m, P, W, D) {
  const g = m.g;
  const fh = g.fh || 6.5, fl = g.fl || 1;
  const bw = W * (g.bwk || 0.85), bd = D * (g.bdk || 0.62), bz = g.bz ?? (-D / 2 + bd / 2 + 1);
  B.quad([-W / 2 + 0.1, 0.02, D / 2 - 0.1], [W / 2 - 0.1, 0.02, D / 2 - 0.1], [W / 2 - 0.1, 0.02, -D / 2 + 0.1], [-W / 2 + 0.1, 0.02, -D / 2 + 0.1], K.asph);
  // estacionamento: vagas
  const pz0 = bz + bd / 2 + 1, pz1 = D / 2 - 1;
  if (pz1 - pz0 > 4) {
    for (let x = -W / 2 + 2; x < W / 2 - 2; x += 2.6) B.quad([x, 0.04, pz1 - 0.2], [x + 0.12, 0.04, pz1 - 0.2], [x + 0.12, 0.04, pz1 - 5], [x, 0.04, pz1 - 5], K.white);
    for (let x = -W / 2 + 2; x + 2.6 < W / 2 - 2; x += 2.6) vaga(B, x + 1.3, pz1 - 2.6, Math.PI, { comp: 4.8, larg: 2.5 });
  }
  const wall = g.wall || P.wall;
  for (let f = 0; f < fl; f++) {
    const winf = g.fachadaVidro ? { f: [2, 3, fh, 0], l: [2, 3, fh, 0] } : (f > 0 && g.janelas ? { f: [1, 3, fh, 0] } : undefined);
    B.box(0, f * fh, bz, bw - f * (g.recuoAndar || 0), fh, bd - f * (g.recuoAndar || 0), f % 2 && g.corAlt ? P.wall2 : wall, { win: winf, top: true });
  }
  const top = fl * fh;
  // entrada
  const ez = bz + bd / 2;
  B.quad([-4, 0.2, ez + 0.05], [4, 0.2, ez + 0.05], [4, 3.6, ez + 0.05], [-4, 3.6, ez + 0.05], K.alu, [3, 4, 1, 0]);
  B.box(0, 3.8, ez + 1.8, 10, 0.35, 3.6, g.corMarquise || P.accent);
  for (const sx of [-1, 1]) B.box(sx * 4.6, 0, ez + 3.3, 0.3, 3.8, 0.3, K.metal);
  letreiro(B, 0, top - 2.2, ez + 0.15, Math.min(bw - 2, g.letreiroW || 14), 1.6, g.cor || P.accent);
  if (g.telhado === 'arco') B.arch(0, top, bz, bw, bd, 3.5, K.roofTin, 7);
  else if (g.telhado === 'sheds') { for (let k = 0; k < 3; k++) B.shed(-bw / 3 + k * bw / 3, top, bz, bw / 3, bd, 1.2, K.roofTin, wall, 1, 0.1); }
  else { B.box(0, top, bz, bw + 0.1, 0.8, bd + 0.1, wall, { top: false }); for (let k = 0; k < Math.min(6, Math.floor(bw / 6)); k++) B.box(-bw / 2 + 3 + k * 5.5, top, bz - bd / 4, 1.6, 1.0, 1.2, K.alu); }
  if (g.torre) { B.box(bw / 2 - 3, 0, ez - 2, 3.5, top + 6, 3.5, g.cor || P.accent); letreiro(B, bw / 2 - 3, top + 3.4, ez - 0.2, 3.2, 2.2, K.white, g.cor || P.accent); }
  if (g.domo) { B.cyl(0, top, bz, 6, 1.2, K.glassG, 14, false); B.cone(0, top + 1.2, bz, 6.1, 2.6, K.glassG, 14); }
  if (g.carga) for (let k = 0; k < 3; k++) portaEnrolar(B, -bw / 2 + 3 + k * 4.5, bz - bd / 2 - 0.05, 3.2, 3.5);
  if (g.vitrineCarros) { B.box(0, 0, ez + 0.01, bw * 0.8, fh * 0.9, 0.3, K.glassG, { win: { f: [2, 4, fh, 0] } }); for (let k = 0; k < 3; k++) carParado(B, -bw / 3 + k * bw / 3, ez + 4, Math.PI / 2, ['#c0392b', '#1a1a1a', '#e8e8e8'][k]); }
}

function genPosto(B, m, P, W, D) {
  const g = m.g;
  B.quad([-W / 2 + 0.1, 0.03, D / 2 - 0.1], [W / 2 - 0.1, 0.03, D / 2 - 0.1], [W / 2 - 0.1, 0.03, -D / 2 + 0.1], [-W / 2 + 0.1, 0.03, -D / 2 + 0.1], '#9b9890');
  const cw = W * 0.6, cd = D * 0.45, cz = D * 0.12;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box(sx * cw * 0.32, 0, cz + sz * cd * 0.25, 0.45, 5.2, 0.45, K.white);
  B.box(0, 5.2, cz, cw, 0.9, cd, K.white, { sides: { f: g.cor, b: g.cor, l: g.cor, r: g.cor } });
  B.box(0, 5.2, cz, cw + 0.1, 0.3, cd + 0.1, g.cor2 || K.yellow, { top: false });
  for (const sx of [-1, 1]) { B.box(sx * cw * 0.32, 0, cz, 0.7, 0.25, cd * 0.6, K.concrete); for (const sz of [-1, 1]) B.box(sx * cw * 0.32, 0.25, cz + sz * 1.4, 0.6, 1.5, 0.45, g.cor); }
  // loja de conveniência
  B.box(-W * 0.28, 0, -D * 0.3, W * 0.36, 3.4, D * 0.28, K.white, { win: { f: [3, 2.5, 3.4, 0] } });
  letreiro(B, -W * 0.28, 3.4, -D * 0.3 + D * 0.14 + 0.1, W * 0.3, 0.8, g.cor);
  // totem de preços
  B.box(W / 2 - 1.4, 0, D / 2 - 1.4, 0.3, 4.0, 0.3, K.metal);
  B.box(W / 2 - 1.4, 4.0, D / 2 - 1.4, 1.8, 3.2, 0.3, g.cor);
  B.box(W / 2 - 1.4, 4.4, D / 2 - 1.24, 1.4, 1.8, 0.05, K.black);
  if (g.lavaJato) { B.box(W * 0.3, 0, -D * 0.3, 4.5, 4, 6, K.alu, { sides: { f: K.dark } }); }
}

// ---------- escritórios ----------
function genEscritorio(B, m, P, W, D) {
  const g = m.g;
  const fl = g.fl, fh = g.fh || 3.6;
  const bw = W * (g.bwk || 0.7), bd = D * (g.bdk || 0.7), bz = g.bz ?? 0;
  B.quad([-W / 2 + 0.1, 0.02, D / 2 - 0.1], [W / 2 - 0.1, 0.02, D / 2 - 0.1], [W / 2 - 0.1, 0.02, -D / 2 + 0.1], [-W / 2 + 0.1, 0.02, -D / 2 + 0.1], g.piso || '#b7b3a8');
  const wall = g.cor || P.wall;
  const glass = g.vidro || K.glassG;
  const fac = g.fachada || 'pele';
  const wc = fac === 'pele' ? [2, 1.6, fh, 0] : fac === 'fita' ? [1, 3.2, fh, 0] : fac === 'grade' ? [1, 1.8, fh, 0] : [1, 2.4, fh, 0];
  const winAll = { f: wc, b: wc, l: wc, r: wc };
  const baseCol = fac === 'pele' ? glass : wall;
  let y = 0;
  // embasamento / pilotis
  if (g.embasamento) {
    B.box(0, 0, bz, W * 0.92, 4.5 * g.embasamento, D * 0.85, g.embCor || K.concrete, { win: { f: [3, 3, 4.5, 0], l: [3, 3, 4.5, 0], r: [3, 3, 4.5, 0] } });
    y = 4.5 * g.embasamento;
  } else if (g.pilotis) {
    for (let a = 0; a < 4; a++) for (const sz of [-1, 1]) B.box(-bw / 2 + 0.5 + a * (bw - 1) / 3, 0, bz + sz * (bd / 2 - 0.5), 0.8, 5, 0.8, K.concrete);
    B.box(0, 0, bz, bw * 0.5, 5, bd * 0.5, K.glass, { win: { f: [3, 2.5, 5, 0], b: [3, 2.5, 5, 0] } });
    y = 5;
  } else {
    // térreo: hall envidraçado com vitrines, porta de vidro e marquise
    const tb = { x: 0, z: bz, w: bw, d: bd };
    const L = bw;
    volume(B, tb, { y0: 0, h: 4.5, col: K.concrete, top: false, sides: {
      f: [{ tipo: 'vitrine', u0: 0.6, u1: L / 2 - 1.4, y0: 0, y1: 3.8 }, { tipo: 'porta', vidro: true, u0: L / 2 - 1.2, u1: L / 2 + 1.2, y0: 0, y1: 3.0 }, { tipo: 'vitrine', u0: L / 2 + 1.4, u1: L - 0.6, y0: 0, y1: 3.8 }],
      l: [{ tipo: 'vitrine', u0: 0.6, u1: bd - 0.6, y0: 0, y1: 3.8 }], r: [{ tipo: 'vitrine', u0: 0.6, u1: bd - 0.6, y0: 0, y1: 3.8 }]
    } });
    marquise(B, faceOf(tb, 'f'), L / 2 - 3, L / 2 + 3, 3.3, 2.2, '#3a3f45');
    y = 4.5;
  }
  if (g.forma === 'cilindro') {
    const r = Math.min(bw, bd) / 2;
    const segs = 14;
    for (let s = 0; s < segs; s++) {
      const a0 = s / segs * Math.PI * 2, a1 = (s + 1) / segs * Math.PI * 2;
      const p0 = [Math.cos(a0) * r, bz + Math.sin(a0) * r], p1 = [Math.cos(a1) * r, bz + Math.sin(a1) * r];
      B.quad([p1[0], y, p1[1]], [p0[0], y, p0[1]], [p0[0], y + fl * fh, p0[1]], [p1[0], y + fl * fh, p1[1]], baseCol, [wc[0], Math.max(1, Math.round(r * 2 * Math.PI / segs / wc[1])), fl, 0]);
      B.tri([0, y + fl * fh, bz], [p1[0], y + fl * fh, p1[1]], [p0[0], y + fl * fh, p0[1]], K.concrete);
    }
    y += fl * fh;
  } else if (g.forma === 'escalonada') {
    const steps = 3; let w = bw, d = bd;
    const per = Math.ceil(fl / steps);
    for (let s = 0; s < steps; s++) {
      const n = Math.min(per, fl - s * per); if (n <= 0) break;
      escritorioCorpo(B, { x: 0, z: bz, w, d }, y, n, fh, fac, wall, glass, m.id + s);
      y += n * fh; w *= 0.78; d *= 0.78;
      B.box(0, y, bz, w / 0.78 + 0.2, 0.4, d / 0.78 + 0.2, wall, { top: true });
    }
  } else if (g.forma === 'gemeas') {
    escritorioCorpo(B, { x: -bw * 0.28, z: bz, w: bw * 0.42, d: bd }, y, fl, fh, fac, wall, glass, m.id);
    escritorioCorpo(B, { x: bw * 0.28, z: bz, w: bw * 0.42, d: bd }, y, fl - (g.dif || 0), fh, fac, wall, glass, m.id + 1);
    B.box(0, y + fh * 2, bz, bw * 0.16, fh, bd * 0.4, K.glass, { win: { f: [2, 1.6, fh, 0], b: [2, 1.6, fh, 0] } });
    y += fl * fh;
  } else if (g.forma === 'torcida') {
    let ang = 0;
    for (let f = 0; f < fl; f += 3) {
      const n = Math.min(3, fl - f);
      B.setXform(B.ox, B.oy, B.oz, B.rot + ang);
      escritorioCorpo(B, { x: 0, z: bz, w: bw * 0.85, d: bd * 0.85 }, y, n, fh, fac === 'pele' ? 'pele' : fac, wall, glass, m.id + f);
      B.setXform(B.ox, B.oy, B.oz, B.rot - ang);
      ang += 0.07; y += n * fh;
    }
  } else {
    escritorioCorpo(B, { x: 0, z: bz, w: bw, d: bd }, y, fl, fh, fac, wall, glass, m.id);
    if (fac === 'brise') for (let k = 0; k <= 8; k++) B.box(-bw / 2 + k * bw / 8, y, bz + bd / 2 + 0.5, 0.25, fl * fh, 0.9, wall);
    if (fac === 'faixas') for (let f = 0; f <= fl; f++) B.box(0, y + f * fh - 0.4, bz, bw + 0.3, 0.6, bd + 0.3, wall, { top: f === fl });
    if (fac === 'pilares') for (let k = 0; k <= 5; k++) for (const sz of [-1, 1]) B.box(-bw / 2 + k * bw / 5, y, bz + sz * (bd / 2 + 0.1), 0.6, fl * fh, 0.4, wall);
    y += fl * fh;
  }
  // cobertura
  if (g.coroa === 'piramide') B.hip(0, y, bz, bw * 0.6, bd * 0.6, 6, glass, 0);
  else if (g.coroa === 'antena') { B.box(0, y, bz, bw * 0.5, 3, bd * 0.5, wall); B.beam([0, y + 3, bz], [0, y + 18, bz], 0.25, K.metal, 5); }
  else if (g.coroa === 'aro') { B.box(0, y, bz, bw, 4, bd, wall, { win: { f: [2, 1, 4, 0] } }); }
  else { B.box(0, y, bz, Math.max(4, bw * 0.4), 3.2, Math.max(4, bd * 0.35), K.concrete); }
  if (g.heliponto) { B.cyl(0, y + 3.2, bz, Math.min(bw, bd) * 0.38, 0.35, '#3c3f44', 14); B.quad([-1.6, y + 3.6, bz - 0.25], [1.6, y + 3.6, bz - 0.25], [1.6, y + 3.6, bz + 0.25], [-1.6, y + 3.6, bz + 0.25], K.white); }
  if (g.logo) letreiro(B, 0, y - 3.5, bz + bd / 2 + 0.2, bw * 0.5, 2.0, g.logo, K.white);
  if (g.jardim) for (let k = 0; k < 4; k++) arvoreQuintal(B, -W / 2 + 2.5 + k * (W - 5) / 3, D / 2 - 2.2, 0.8);
}

// ---------- indústria ----------
function genIndustria(B, m, P, W, D) {
  const g = m.g;
  B.quad([-W / 2 + 0.1, 0.02, D / 2 - 0.1], [W / 2 - 0.1, 0.02, D / 2 - 0.1], [W / 2 - 0.1, 0.02, -D / 2 + 0.1], [-W / 2 + 0.1, 0.02, -D / 2 + 0.1], g.piso || '#8f8b82');
  const h = g.h || 7.5;
  const bw = W * (g.bwk || 0.82), bd = D * (g.bdk || 0.6), bz = g.bz ?? (-D * 0.08);
  const wall = g.cor || (g.tijolo ? K.brick : '#c8c4ba');
  const winS = { l: [4, 3, h * 0.5, h * 0.55], r: [4, 3, h * 0.5, h * 0.55], f: [4, 3, h * 0.5, h * 0.55] };
  B.box(0, 0, bz, bw, h, bd, wall, { win: winS, top: g.telhado === 'plano' });
  // faixa inferior de tijolo/concreto
  B.box(0, 0, bz, bw + 0.06, 1.2, bd + 0.06, g.tijolo ? K.brick2 : K.concDark, { top: false });
  if (g.telhado === 'serra') B.sawtooth(0, h, bz, bw, bd, 2.4, K.roofTin, K.glassG, Math.max(2, Math.round(bd / 6)));
  else if (g.telhado === 'arco') B.arch(0, h, bz, bw, bd, 3.2, K.roofTin, 7);
  else if (g.telhado === 'duas') B.gable(0, h, bz, bw, bd, 2.2, K.roofTin, wall, 'x', 0.4);
  else if (g.telhado === 'plano') B.box(0, h, bz, bw + 0.1, 0.6, bd + 0.1, K.concDark, { top: true });
  // docas
  const docks = g.docas || 0;
  for (let k = 0; k < docks; k++) {
    const x = -bw / 2 + (k + 0.5) * bw / docks;
    portaEnrolar(B, x, bz + bd / 2 + 0.05, Math.min(3.4, bw / docks - 0.6), 3.8, '#8d949a');
    B.box(x, 0, bz + bd / 2 + 0.6, Math.min(3.4, bw / docks - 0.6) + 0.4, 1.1, 1.2, K.concrete);
  }
  if (g.caminhoes) for (let k = 0; k < g.caminhoes; k++) {
    const x = -bw / 2 + (k + 0.5) * bw / Math.max(docks, g.caminhoes);
    B.box(x, 0.4, bz + bd / 2 + 5.4, 2.5, 3.2, 7.0, K.white);
    B.box(x, 0.4, bz + bd / 2 + 10.2, 2.4, 2.6, 2.4, ['#c0392b', '#2e86c1', '#e6b520'][k % 3]);
  }
  // chaminés
  for (let k = 0; k < (g.chamines || 0); k++) {
    const x = bw / 2 - 2 - k * 3.5, z = bz - bd / 2 - 2.2;
    B.cyl(x, 0, z, 1.0, h + 14 + k * 3, g.tijolo ? K.brick : K.concrete, 10, true);
    B.cyl(x, h + 14 + k * 3 - 2.5, z, 1.06, 1.2, K.red, 10, false);
  }
  for (let k = 0; k < (g.silos || 0); k++) {
    const x = -bw / 2 + 2.5 + k * 4.2, z = bz - bd / 2 - 3;
    B.cyl(x, 0, z, 1.9, h + 6, '#d8d8d2', 12, false);
    B.cone(x, h + 6, z, 1.95, 1.4, '#c0c0ba', 12);
  }
  for (let k = 0; k < (g.tanques || 0); k++) {
    const x = bw / 2 - 3 - k * 5.2, z = D / 2 - 4;
    B.cyl(x, 0, z, 2.4, 4.5, '#e8e6e0', 14, true, '#c8c6c0');
    B.beam([x - 2.4, 4.6, z], [x + 2.4, 4.6, z], 0.06, K.metal, 3);
  }
  if (g.escritorio) {
    B.box(-bw / 2 + 4, 0, bz + bd / 2 + 3, 7.5, 6, 5.5, P.wall, { win: { f: [1, 2.5, 3, 0], l: [1, 2.5, 3, 0] } });
    B.box(-bw / 2 + 4, 6, bz + bd / 2 + 3, 7.7, 0.5, 5.7, K.concrete);
    letreiro(B, -bw / 2 + 4, 6.6, bz + bd / 2 + 5.8, 6, 1.2, g.logo || P.accent);
  }
  if (g.cerca !== false) {
    for (const [x0, z0, x1, z1] of [[-W / 2 + 0.2, -D / 2 + 0.2, W / 2 - 0.2, -D / 2 + 0.2], [-W / 2 + 0.2, -D / 2 + 0.2, -W / 2 + 0.2, D / 2 - 0.2], [W / 2 - 0.2, -D / 2 + 0.2, W / 2 - 0.2, D / 2 - 0.2]]) {
      if (x0 === x1) barsX(B, z0, z1, 0, 2.2, x0, '#5d6268', 0.5); else bars(B, x0, x1, 0, 2.2, z0, '#5d6268', 0.5);
    }
  }
  if (g.pilhas) for (let k = 0; k < g.pilhas; k++) B.box(W / 2 - 3 - (k % 3) * 2.6, 0, -D / 2 + 3 + Math.floor(k / 3) * 2.6, 2.2, 1.2 + (k % 2) * 1.1, 2.2, ['#8a6440', '#3a6fb0', '#c05030'][k % 3]);
  if (g.esteira) B.beam([bw / 2, h * 0.6, bz], [W / 2 - 1, h + 3, -D / 2 + 3], 0.6, K.metal, 4);
  if (g.forno) { B.box(bw / 2 - 4, 0, D / 2 - 4, 5, 3.2, 4, K.brick); B.arch(bw / 2 - 4, 3.2, D / 2 - 4, 5, 4, 1.8, K.brick2, 5); B.cyl(bw / 2 - 2.5, 3.2, D / 2 - 4, 0.6, 9, K.brick, 8); }
}

// ---------- públicos ----------
function genPublico(B, m, P, W, D) {
  const g = m.g;
  const wall = g.cor || P.wall;
  B.quad([-W / 2 + 0.1, 0.02, D / 2 - 0.1], [W / 2 - 0.1, 0.02, D / 2 - 0.1], [W / 2 - 0.1, 0.02, -D / 2 + 0.1], [-W / 2 + 0.1, 0.02, -D / 2 + 0.1], g.piso || '#b0ab9f');
  const fh = g.fh || 3.4, fl = g.fl || 1;
  const t = g.tipo;
  const winC = [1, 2.6, fh, 0];
  const win = { f: winC, b: winC, l: winC, r: winC };
  if (t === 'escola' || t === 'escolaM') {
    // pátio em U com quadra coberta
    B.box(0, 0, -D / 2 + 4.5, W * 0.86, fl * fh, 7, wall, { win });
    B.box(-W / 2 + 4.5, 0, 0, 7, fl * fh, D * 0.6, wall, { win });
    B.box(W / 2 - 4.5, 0, 0, 7, fl * fh, D * 0.6, wall, { win });
    for (const [x, z, w, d] of [[0, -D / 2 + 4.5, W * 0.86, 7], [-W / 2 + 4.5, 0, 7, D * 0.6], [W / 2 - 4.5, 0, 7, D * 0.6]]) B.hip(x, fl * fh, z, w, d, 1.6, P.roof, 0.5);
    B.quad([-6, 0.04, D / 2 - 2], [6, 0.04, D / 2 - 2], [6, 0.04, D / 2 - 20], [-6, 0.04, D / 2 - 20], '#3c7d5a');
    if (g.coberta) { for (const sx of [-1, 1]) for (const sz of [0, 1]) B.box(sx * 6.5, 0, D / 2 - 3 - sz * 16, 0.35, 7, 0.35, K.metal); B.arch(0, 7, D / 2 - 11, 13.5, 18, 2.2, K.roofTin, 6); }
    letreiro(B, 0, fl * fh - 1, -D / 2 + 8.1, 9, 0.8, g.corPlaca || '#2a6fb0');
    muro(B, W, D, 'grade', shade(wall, 0.9), 5, 0, '#2a6fb0');
  } else if (t === 'creche') {
    B.box(0, 0, -2, W * 0.75, fh, D * 0.5, wall, { win });
    B.gable(0, fh, -2, W * 0.75, D * 0.5, 1.6, P.roof, wall, 'x', 0.5);
    for (let k = 0; k < 4; k++) B.box(-W * 0.3 + k * W * 0.2, 0.1, D / 2 - 3, 1.2, 1.2, 1.2, ['#e74c3c', '#f1c40f', '#3498db', '#2ecc71'][k]);
    muro(B, W, D, 'baixo', '#f0d060', 3, 0, '#3498db');
  } else if (t === 'universidade') {
    const blocks = [[-W * 0.28, -D * 0.25, W * 0.35, D * 0.3, 4], [W * 0.25, -D * 0.2, W * 0.32, D * 0.25, 5], [-W * 0.25, D * 0.2, W * 0.3, D * 0.22, 3], [W * 0.22, D * 0.22, W * 0.28, D * 0.2, 2]];
    blocks.forEach(([x, z, w, d, f], k) => {
      B.box(x, 0, z, w, f * fh, d, k % 2 ? wall : P.wall2, { win: { f: [1, 2.2, fh, 0], b: [1, 2.2, fh, 0], l: [1, 2.2, fh, 0], r: [1, 2.2, fh, 0] } });
      B.box(x, f * fh, z, w + 0.2, 0.6, d + 0.2, K.concrete, { top: true });
    });
    B.cyl(0, 0, 0, 5, 9, K.glassG, 14, true, K.concrete);
    for (let k = 0; k < 6; k++) arvoreQuintal(B, -W / 2 + 4 + k * (W - 8) / 5, D / 2 - 3, 1.1);
    letreiro(B, 0, 0.3, D / 2 - 1.2, 10, 1.2, '#2a4a8a');
  } else if (t === 'faculdade') {
    B.box(0, 0, -1, W * 0.8, 5 * fh, D * 0.5, wall, { win: { f: [2, 1.6, fh, 0], b: [1, 2.4, fh, 0], l: [1, 2.4, fh, 0], r: [1, 2.4, fh, 0] } });
    B.box(0, 5 * fh, -1, W * 0.82, 1, D * 0.52, P.accent);
    letreiro(B, 0, 5 * fh + 0.1, -1 + D * 0.25 + 0.2, W * 0.5, 0.8, P.accent);
  } else if (t === 'ubs') {
    B.box(0, 0, -1, W * 0.8, fh, D * 0.55, K.white, { win, sides: { f: '#f2f2ee' } });
    B.box(0, fh, -1, W * 0.82, 0.5, D * 0.57, '#2f8f5b', { top: true });
    B.box(0, 3.0, D * 0.27 + 1, 6, 0.25, 3, '#2f8f5b');
    letreiro(B, 0, fh + 0.55, -1 + D * 0.275 + 0.1, W * 0.5, 0.8, '#2f8f5b');
  } else if (t === 'upa') {
    B.box(0, 0, -2, W * 0.85, fh, D * 0.5, K.white, { win });
    B.box(0, fh, -2, W * 0.87, 0.6, D * 0.52, '#c0392b', { top: true });
    B.box(-W * 0.2, 0, D * 0.2, 7, 3.5, 4, K.white, {});
    B.box(-W * 0.2, 3.5, D * 0.2 + 1.2, 8, 0.25, 6, '#c0392b');
    letreiro(B, W * 0.15, fh + 0.7, -2 + D * 0.25 + 0.1, 6, 1.0, '#c0392b');
  } else if (t === 'hospital') {
    B.box(0, 0, -D * 0.1, W * 0.7, 6 * fh, D * 0.28, K.white, { win: { f: [1, 2.0, fh, 0], b: [1, 2.0, fh, 0], l: [1, 2.0, fh, 0], r: [1, 2.0, fh, 0] } });
    B.box(0, 0, D * 0.15, W * 0.25, 4 * fh, D * 0.45, '#eef0f0', { win: { f: [1, 2.0, fh, 0], l: [1, 2.0, fh, 0], r: [1, 2.0, fh, 0] } });
    B.box(0, 0, D / 2 - 6, W * 0.6, fh, 6, '#dfe6e8', { win: { f: [3, 3, fh, 0] } });
    B.box(0, 6 * fh, -D * 0.1, W * 0.72, 0.8, D * 0.3, '#2a6fb0', { top: true });
    B.cyl(W * 0.22, 6 * fh + 0.8, -D * 0.1, 4.2, 0.3, '#3c3f44', 14);
    B.quad([W * 0.22 - 1.2, 6 * fh + 1.15, -D * 0.1 - 0.25], [W * 0.22 + 1.2, 6 * fh + 1.15, -D * 0.1 - 0.25], [W * 0.22 + 1.2, 6 * fh + 1.15, -D * 0.1 + 0.25], [W * 0.22 - 1.2, 6 * fh + 1.15, -D * 0.1 + 0.25], K.white);
    // placa "H"
    B.box(-W * 0.25, 6 * fh - 3, -D * 0.1 + D * 0.14 + 0.15, 2.6, 2.6, 0.2, '#2a6fb0');
    B.box(-W * 0.25 - 0.7, 6 * fh - 2.6, -D * 0.1 + D * 0.14 + 0.3, 0.35, 1.8, 0.05, K.white);
    B.box(-W * 0.25 + 0.7, 6 * fh - 2.6, -D * 0.1 + D * 0.14 + 0.3, 0.35, 1.8, 0.05, K.white);
    B.box(-W * 0.25, 6 * fh - 1.85, -D * 0.1 + D * 0.14 + 0.3, 1.2, 0.3, 0.05, K.white);
  } else if (t === 'delegacia' || t === 'batalhao') {
    const big = t === 'batalhao';
    B.box(0, 0, -2, W * 0.8, (big ? 3 : 2) * fh, D * 0.5, g.cor || '#d8d4c8', { win });
    B.box(0, (big ? 3 : 2) * fh, -2, W * 0.82, 0.6, D * 0.52, '#24426b', { top: true });
    B.box(0, 0, -2 + D * 0.25 + 0.05, W * 0.8 + 0.05, 1.0, 0.1, '#24426b', {});
    letreiro(B, 0, (big ? 3 : 2) * fh - 1.2, -2 + D * 0.25 + 0.15, W * 0.4, 0.8, '#24426b');
    for (let k = 0; k < (big ? 4 : 2); k++) { B.quad([-W * 0.3 + k * 3.2 - 1.3, 0.04, D / 2 - 0.8], [-W * 0.3 + k * 3.2 - 1.18, 0.04, D / 2 - 0.8], [-W * 0.3 + k * 3.2 - 1.18, 0.04, D / 2 - 5.6], [-W * 0.3 + k * 3.2 - 1.3, 0.04, D / 2 - 5.6], K.white); vaga(B, -W * 0.3 + k * 3.2, D / 2 - 3.2, 0, { sub: 'servico' }); }
    muro(B, W, D, 'grade', '#9a9a96', 4, W * 0.3);
    B.beam([W * 0.38, 0, D / 2 - 2], [W * 0.38, 9, D / 2 - 2], 0.06, K.metal, 4);
    B.quad([W * 0.38, 7.6, D / 2 - 2], [W * 0.38 + 1.6, 7.6, D / 2 - 2], [W * 0.38 + 1.6, 9, D / 2 - 2], [W * 0.38, 9, D / 2 - 2], '#1f9e4a');
    B.quad([W * 0.38 + 0.4, 8.0, D / 2 - 1.98], [W * 0.38 + 1.2, 8.0, D / 2 - 1.98], [W * 0.38 + 1.2, 8.6, D / 2 - 1.98], [W * 0.38 + 0.4, 8.6, D / 2 - 1.98], K.yellow);
  } else if (t === 'bombeiros') {
    B.box(-W * 0.12, 0, -1, W * 0.66, 6, D * 0.6, '#d9d4c8', {});
    for (let k = 0; k < 3; k++) B.quad([-W * 0.38 + k * W * 0.21, 0, -1 + D * 0.3 + 0.06], [-W * 0.38 + k * W * 0.21 + W * 0.17, 0, -1 + D * 0.3 + 0.06], [-W * 0.38 + k * W * 0.21 + W * 0.17, 4.8, -1 + D * 0.3 + 0.06], [-W * 0.38 + k * W * 0.21, 4.8, -1 + D * 0.3 + 0.06], '#c0392b');
    B.box(-W * 0.12, 6, -1, W * 0.68, 0.6, D * 0.62, '#c0392b', { top: true });
    B.box(W * 0.32, 0, -D * 0.2, 4, 16, 4, '#d9d4c8', { win: { f: [1, 2, 3, 0], l: [1, 2, 3, 0] } });
    B.box(W * 0.32, 16, -D * 0.2, 4.4, 0.6, 4.4, '#c0392b');
    letreiro(B, -W * 0.12, 5.0, -1 + D * 0.3 + 0.2, W * 0.4, 0.7, '#c0392b');
  } else if (t === 'prefeitura') {
    B.box(0, 0, -3, W * 0.8, 3 * fh, D * 0.45, g.cor || '#f0ead8', { win: { f: [1, 2.4, fh, 0], b: [1, 2.4, fh, 0], l: [1, 2.4, fh, 0], r: [1, 2.4, fh, 0] } });
    B.box(0, 3 * fh, -3, W * 0.82, 0.8, D * 0.47, K.white, { top: true });
    for (let k = 0; k < 6; k++) B.cyl(-6.25 + k * 2.5, 0, -3 + D * 0.225 + 1.6, 0.45, 3 * fh, K.white, 8, false);
    B.box(0, 3 * fh - 0.2, -3 + D * 0.225 + 1.6, 16, 1.0, 1.4, K.white);
    B.gable(0, 3 * fh + 0.8, -3 + D * 0.225 + 1.0, 16, 2.6, 2.2, K.white, K.white, 'z', 0.1);
    B.cyl(0, 3 * fh + 0.8, -3, 3.2, 2.5, K.white, 14, false);
    B.blob(0, 3 * fh + 3.3, -3, 3.3, 2.6, 3.3, '#6aa09a', 10, 5);
    for (const sx of [-1, 1]) { B.beam([sx * 9, 0, D / 2 - 2], [sx * 9, 10, D / 2 - 2], 0.08, K.metal, 4); B.quad([sx * 9, 8.4, D / 2 - 2], [sx * 9 + 2.2, 8.4, D / 2 - 2], [sx * 9 + 2.2, 9.9, D / 2 - 2], [sx * 9, 9.9, D / 2 - 2], sx < 0 ? '#1f9e4a' : '#2a6fb0'); }
    B.box(0, 0.02, D / 2 - 6, 20, 0.08, 8, '#cfc7b4');
  } else if (t === 'rodoviaria') {
    B.box(0, 0, -D * 0.25, W * 0.85, 6, D * 0.3, wall, { win: { f: [3, 3, 6, 0] } });
    for (let k = 0; k < 6; k++) for (const sz of [0, 1]) B.box(-W * 0.38 + k * W * 0.152, 0, D * 0.0 + sz * 9, 0.4, 5.5, 0.4, K.white);
    B.arch(0, 5.5, D * 0.05 + 4.5, W * 0.85, 12, 1.4, K.white, 6);
    for (let k = 0; k < 5; k++) { B.box(-W * 0.32 + k * W * 0.16, 0.3, D * 0.3 + 1, 2.5, 3.0, 12, k % 2 ? '#2e86c1' : '#e8e8e8'); }
    letreiro(B, 0, 6.1, -D * 0.25 + D * 0.15 + 0.15, 14, 1.3, '#2a4a8a');
  } else if (t === 'terminal') {
    for (let k = 0; k < 3; k++) {
      const z = -D / 2 + 5 + k * (D - 10) / 2;
      B.box(0, 0, z, W * 0.85, 0.35, 3.2, K.concrete);
      for (let c = 0; c < 6; c++) B.box(-W * 0.4 + c * W * 0.16, 0.35, z, 0.25, 3.6, 0.25, K.metal);
      B.box(0, 3.95, z, W * 0.88, 0.3, 4.2, '#2e86c1');
    }
    B.box(-W * 0.3, 0, -D / 2 + 1.5, 6, 3, 2.5, wall, { win: { f: [3, 2, 3, 0] } });
    letreiro(B, -W * 0.3, 3.1, -D / 2 + 2.9, 5, 0.8, '#2e86c1');
  } else if (t === 'ginasio') {
    B.box(0, 0, -1, W * 0.8, 6, D * 0.7, wall, { win: { l: [4, 3, 2, 4], r: [4, 3, 2, 4] } });
    B.arch(0, 6, -1, W * 0.8, D * 0.7, 5.5, K.roofTin, 8);
    B.box(0, 0, -1 + D * 0.35 + 0.05, 8, 4.5, 0.1, K.glassG, { win: { f: [3, 2, 4.5, 0] } });
    letreiro(B, 0, 4.6, -1 + D * 0.35 + 0.2, 10, 0.9, '#2f8f5b');
  } else if (t === 'cultural' || t === 'biblioteca' || t === 'teatro') {
    if (t === 'teatro') {
      B.box(0, 0, -2, W * 0.75, 10, D * 0.55, g.cor || '#e9d8b8', { win: { f: [1, 2.5, 5, 0] } });
      B.box(0, 10, -2, W * 0.75, 4, D * 0.3, g.cor || '#e9d8b8');
      for (let k = 0; k < 4; k++) B.cyl(-4.5 + k * 3, 0, -2 + D * 0.275 + 1.2, 0.5, 8, K.white, 8, false);
      B.box(0, 8, -2 + D * 0.275 + 1.2, 11, 1.0, 1.6, K.white);
      B.gable(0, 9, -2 + D * 0.275 + 0.6, 11, 2.4, 2.4, K.white, K.white, 'z', 0.1);
    } else if (t === 'biblioteca') {
      B.box(0, 0, -1, W * 0.7, 2 * fh, D * 0.55, wall, { win: { f: [2, 1.4, 2 * fh, 0], l: [1, 2, fh, 0], r: [1, 2, fh, 0] } });
      B.box(0, 2 * fh, -1, W * 0.74, 0.5, D * 0.6, K.concrete, { top: true });
      for (let k = 0; k <= 6; k++) B.box(-W * 0.35 + k * W * 0.7 / 6, 0, -1 + D * 0.275 + 0.4, 0.25, 2 * fh, 0.6, K.concrete);
    } else {
      B.box(-W * 0.15, 0, -2, W * 0.5, 8, D * 0.5, '#c86a3a', { win: { f: [2, 2, 8, 0] } });
      B.box(W * 0.22, 0, 1, W * 0.3, 5, D * 0.6, '#f0ead8', { win: { f: [3, 2, 5, 0] } });
      B.shed(-W * 0.15, 8, -2, W * 0.5, D * 0.5, 2.2, K.roofTin, '#c86a3a', 1, 0.4);
    }
    for (let k = 0; k < 3; k++) arvoreQuintal(B, -W / 2 + 3 + k * (W - 6) / 2, D / 2 - 2.5, 0.8);
  }
}

// ---------- utilidades (energia, água, lixo) ----------
function genUtilidade(B, m, P, W, D) {
  const g = m.g; const t = g.tipo;
  B.quad([-W / 2 + 0.1, 0.02, D / 2 - 0.1], [W / 2 - 0.1, 0.02, D / 2 - 0.1], [W / 2 - 0.1, 0.02, -D / 2 + 0.1], [-W / 2 + 0.1, 0.02, -D / 2 + 0.1], t === 'solar' || t === 'eolica' ? '#6a8a4a' : '#8f8b82');
  const fence = () => {
    bars(B, -W / 2 + 0.3, W / 2 - 0.3, 0, 2.2, D / 2 - 0.3, '#5d6268', 0.4); bars(B, -W / 2 + 0.3, W / 2 - 0.3, 0, 2.2, -D / 2 + 0.3, '#5d6268', 0.4);
    barsX(B, -D / 2 + 0.3, D / 2 - 0.3, 0, 2.2, -W / 2 + 0.3, '#5d6268', 0.4); barsX(B, -D / 2 + 0.3, D / 2 - 0.3, 0, 2.2, W / 2 - 0.3, '#5d6268', 0.4);
  };
  if (t === 'termo') {
    B.box(-W * 0.15, 0, -D * 0.1, W * 0.5, 14, D * 0.4, '#b8b4aa', { win: { f: [4, 3, 3, 9], l: [4, 3, 3, 9] } });
    B.box(-W * 0.15, 14, -D * 0.1, W * 0.52, 0.8, D * 0.42, K.concDark);
    for (let k = 0; k < 2; k++) { const x = W * 0.25, z = -D * 0.25 + k * D * 0.35; B.cyl(x, 0, z, 5.5, 3, '#cfcbc0', 16, false); B.cyl(x, 3, z, 4.6, 12, '#cfcbc0', 16, false); B.cyl(x, 15, z, 5.0, 4, '#cfcbc0', 16, false); }
    B.cyl(-W * 0.35, 0, -D * 0.35, 1.4, 38, '#d8d4c8', 10, true); B.cyl(-W * 0.35, 33, -D * 0.35, 1.45, 2, K.red, 10, false);
    fence();
  } else if (t === 'solar') {
    for (let r = 0; r < Math.floor(D / 5); r++) for (let c = 0; c < Math.floor(W / 6); c++) {
      const x = -W / 2 + 3.5 + c * 6, z = -D / 2 + 3 + r * 5;
      B.beam([x, 0, z], [x, 1.3, z], 0.08, K.metal, 4);
      B.quad([x - 2.6, 0.9, z + 1.4], [x + 2.6, 0.9, z + 1.4], [x + 2.6, 2.0, z - 1.4], [x - 2.6, 2.0, z - 1.4], '#1d3a5c');
    }
    fence();
  } else if (t === 'eolica') {
    B.cyl(0, 0, 0, 1.3, 42, K.white, 10, false);
    B.box(0, 42, 0.8, 2.2, 2.2, 5, K.white);
    for (let k = 0; k < 3; k++) {
      const a = k * Math.PI * 2 / 3 + 0.3;
      B.quad([0, 43.1, 3.4], [Math.cos(a) * 18 - Math.sin(a) * 0.9, 43.1 + Math.sin(a) * 18 + Math.cos(a) * 0.9, 3.4], [Math.cos(a) * 18 + Math.sin(a) * 0.4, 43.1 + Math.sin(a) * 18 - Math.cos(a) * 0.4, 3.4], [0 + Math.sin(a) * 0.9, 43.1 - Math.cos(a) * 0.9, 3.4], K.white);
      B.quad([0, 43.1, 3.3], [0 + Math.sin(a) * 0.9, 43.1 - Math.cos(a) * 0.9, 3.3], [Math.cos(a) * 18 + Math.sin(a) * 0.4, 43.1 + Math.sin(a) * 18 - Math.cos(a) * 0.4, 3.3], [Math.cos(a) * 18 - Math.sin(a) * 0.9, 43.1 + Math.sin(a) * 18 + Math.cos(a) * 0.9, 3.3], K.white);
    }
  } else if (t === 'subestacao') {
    for (let k = 0; k < 3; k++) { B.box(-W * 0.3 + k * W * 0.3, 0, -1, 2.6, 3.2, 3.6, '#7f8a8e'); for (let j = 0; j < 3; j++) B.cyl(-W * 0.3 + k * W * 0.3 - 0.8 + j * 0.8, 3.2, -1, 0.15, 1.4, '#c8a878', 6, true); }
    for (const sx of [-1, 1]) { B.beam([sx * W * 0.4, 0, -D * 0.3], [sx * W * 0.4, 10, -D * 0.3], 0.2, K.metal, 4); B.beam([sx * W * 0.4, 0, D * 0.3], [sx * W * 0.4, 10, D * 0.3], 0.2, K.metal, 4); B.beam([sx * W * 0.4, 9, -D * 0.3], [sx * W * 0.4, 9, D * 0.3], 0.15, K.metal, 4); }
    B.beam([-W * 0.4, 9, 0], [W * 0.4, 9, 0], 0.15, K.metal, 4);
    fence();
  } else if (t === 'captacao') {
    B.box(0, 0, 0, W * 0.5, 5, D * 0.5, '#d8d4c8', { win: { f: [1, 2.5, 3, 0] } });
    B.box(0, 5, 0, W * 0.52, 0.5, D * 0.52, '#2a6fb0', { top: true });
    // bombas e quadro elétrico ao lado (o cano até a água é desenhado à parte, em env/captacao.js)
    for (let k = 0; k < 2; k++) { B.cyl(W * 0.32, 0, -D * 0.12 + k * 1.6, 0.55, 1.1, '#2a6fb0', 10); B.box(W * 0.32, 1.1, -D * 0.12 + k * 1.6, 0.5, 0.5, 0.7, '#5c6066'); }
    B.box(-W * 0.32, 0, -D * 0.2, 1.2, 1.8, 0.5, '#c9ccd0');
  } else if (t === 'poco') {
    B.box(-2, 0, 2, 3.2, 2.6, 2.8, '#e0dcd0', { win: { f: [1, 1.6, 2.6, 0] } });
    B.box(-2, 2.6, 2, 3.4, 0.2, 3.0, '#2a6fb0');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box(2.6 + sx * 1.1, 0, -2.4 + sz * 1.1, 0.25, 7, 0.25, K.metal);
    B.cyl(2.6, 7, -2.4, 1.6, 2.4, '#2f6fb5', 12, true);
    B.cyl(-2, 0, -3.8, 0.5, 0.8, K.concrete, 8, true);
    fence();
  } else if (t === 'eta' || t === 'ete') {
    const c1 = t === 'eta' ? '#4a90b8' : '#6f7d4a';
    for (let k = 0; k < 4; k++) { const x = -W * 0.25 + (k % 2) * W * 0.5, z = -D * 0.22 + Math.floor(k / 2) * D * 0.44; B.cyl(x, 0, z, Math.min(W, D) * 0.18, 2.2, '#c8c4ba', 18, false); B.cyl(x, 2.0, z, Math.min(W, D) * 0.17, 0.1, c1, 18, true); }
    B.box(0, 0, 0, 7, 4.5, 6, '#e0dcd0', { win: { f: [1, 2, 3, 0] } });
    B.box(0, 4.5, 0, 7.2, 0.4, 6.2, t === 'eta' ? '#2a6fb0' : '#5a6a34');
    fence();
  } else if (t === 'reservatorio') {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box(sx * 2.2, 0, sz * 2.2, 0.6, 16, 0.6, K.concrete);
    B.cyl(0, 16, 0, 4.2, 6, '#d8d4c8', 16, true);
    B.cone(0, 22, 0, 4.3, 1.8, '#2a6fb0', 16);
  } else if (t === 'hidro') {
    // barragem de concreto nos fundos, casa de força na frente, condutos forçados e vertedouro
    B.box(0, 0, -D * 0.3, W - 1, 13, 5, '#b9b5aa', { top: true });
    B.box(0, 13, -D * 0.3, W - 0.6, 0.6, 6, K.concDark, { top: true });
    for (let k = 0; k < 9; k++) B.box(-W / 2 + 1.5 + k * (W - 3) / 8, 13.6, -D * 0.3 + 2.6, 0.12, 1.1, 0.12, K.metal);
    B.beam([-W / 2 + 1.5, 14.6, -D * 0.3 + 2.6], [W / 2 - 1.5, 14.6, -D * 0.3 + 2.6], 0.06, K.metal, 3);
    for (let k = 0; k < 4; k++) { const x = -W * 0.3 + k * W * 0.2; B.box(x, 2, -D * 0.3 + 2.55, 3, 8, 0.4, '#8a8f92'); }
    // vertedouro com degraus e água descendo
    for (let k = 0; k < 6; k++) B.box(W * 0.38, 0, -D * 0.3 + 2.5 + k * 1.2, 6, 11 - k * 1.8, 1.2, '#c8c4b8');
    B.quad([W * 0.38 - 2.6, 11.1, -D * 0.3 + 2.4], [W * 0.38 + 2.6, 11.1, -D * 0.3 + 2.4], [W * 0.38 + 2.6, 1.2, -D * 0.3 + 9.6], [W * 0.38 - 2.6, 1.2, -D * 0.3 + 9.6], '#d8eef2');
    for (let k = 0; k < 3; k++) { const x = -W * 0.28 + k * 7; B.beam([x, 9, -D * 0.3 + 2.6], [x, 3, D * 0.02], 1.1, '#6d7478', 10); }
    B.box(-W * 0.12, 0, D * 0.12, W * 0.55, 9, D * 0.32, '#e0dcd0', { win: { f: [5, 2.4, 4.5, 0], l: [2, 2.4, 4.5, 0], r: [2, 2.4, 4.5, 0] } });
    B.box(-W * 0.12, 9, D * 0.12, W * 0.57, 0.6, D * 0.34, K.concDark, { top: true });
    for (let k = 0; k < 3; k++) B.cyl(-W * 0.3 + k * 6, 9.6, D * 0.12, 1.2, 1.4, '#c8a030', 10, true);
    // pátio de transformadores
    for (let k = 0; k < 3; k++) { B.box(W * 0.2 + k * 3.2, 0, D * 0.32, 2.2, 2.8, 2.6, '#7f8a8e'); for (let j = 0; j < 3; j++) B.cyl(W * 0.2 + k * 3.2 - 0.7 + j * 0.7, 2.8, D * 0.32, 0.12, 1.2, '#c8a878', 6, true); }
    fence();
  } else if (t === 'bomba') {
    B.box(-1.5, 0, 0.5, 7, 4.2, 6, '#dcd8cc', { win: { f: [2, 1.6, 2.6, 0], l: [1, 1.6, 2.6, 0] } });
    B.box(-1.5, 4.2, 0.5, 7.4, 0.4, 6.4, '#2a6fb0', { top: true });
    for (let k = 0; k < 3; k++) { B.beam([2.4, 0.7, -2 + k * 2], [W / 2 - 1, 0.7, -2 + k * 2], 0.35, '#2a6fb0', 8); B.cyl(4.2, 0, -2 + k * 2, 0.6, 1.4, '#3a7fc0', 10, true); }
    B.beam([-W / 2 + 1, 0.7, -D / 2 + 2], [W / 2 - 1, 0.7, -D / 2 + 2], 0.4, '#2a6fb0', 8);
    fence();
  } else if (t === 'aterro') {
    const n = 5;
    for (let k = 0; k < n; k++) B.blob(-W * 0.3 + (k % 3) * W * 0.3, 0, -D * 0.2 + Math.floor(k / 3) * D * 0.4, W * 0.18, 4 + k * 0.7, D * 0.18, k % 2 ? '#6b6a4a' : '#7a6a52', 7, 4);
    B.box(W * 0.35, 0, D * 0.35, 5, 3, 4, '#d8d4c8', { win: { f: [1, 2, 3, 0] } });
    fence();
  } else if (t === 'coleta') {
    B.box(0, 0, -D * 0.1, W * 0.75, 6, D * 0.55, '#d8d4c8', {});
    for (let k = 0; k < 3; k++) portaEnrolar(B, -W * 0.25 + k * W * 0.25, -D * 0.1 + D * 0.275 + 0.05, 3.5, 4.4, '#e67e22');
    B.gable(0, 6, -D * 0.1, W * 0.75, D * 0.55, 1.5, K.roofTin, '#d8d4c8', 'x', 0.3);
    for (let k = 0; k < 2; k++) { B.box(-W * 0.2 + k * W * 0.4, 0.4, D * 0.33, 2.4, 2.8, 6, '#e67e22'); }
  } else if (t === 'incinerador') {
    B.box(0, 0, 0, W * 0.6, 10, D * 0.5, '#9d9a92', {});
    B.cyl(W * 0.3, 0, -D * 0.25, 1.4, 30, K.concrete, 10, true);
    B.cyl(W * 0.3, 26, -D * 0.25, 1.45, 1.5, K.red, 10, false);
    fence();
  }
}

// ---------- lazer ----------
function genLazer(B, m, P, W, D) {
  const g = m.g; const t = g.tipo;
  const grass = '#5e8f40';
  B.quad([-W / 2 + 0.05, 0.03, D / 2 - 0.05], [W / 2 - 0.05, 0.03, D / 2 - 0.05], [W / 2 - 0.05, 0.03, -D / 2 + 0.05], [-W / 2 + 0.05, 0.03, -D / 2 + 0.05], t === 'estacionamento' ? K.asph : grass);
  if (t === 'praca' || t === 'coreto') {
    B.box(0, 0.01, 0, W - 3, 0.06, 2.2, '#c9b98f'); B.box(0, 0.01, 0, 2.2, 0.06, D - 3, '#c9b98f');
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { B.box(sx * 2.4, 0, sz * 1.3, 1.6, 0.45, 0.45, K.wood); arvoreQuintal(B, sx * W * 0.3, sz * D * 0.3, 1.1, '#3f7f35'); }
    if (t === 'coreto') { B.cyl(0, 0, 0, 2.8, 0.5, K.white, 8); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; B.box(Math.cos(a) * 2.5, 0.5, Math.sin(a) * 2.5, 0.18, 2.6, 0.18, K.white); } B.cone(0, 3.1, 0, 3.3, 1.6, P.roof, 8); }
    else { B.cyl(0, 0, 0, 1.4, 0.6, '#c8c4ba', 10); B.cyl(0, 0.6, 0, 1.2, 0.05, K.pool, 10); }
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; B.beam([Math.cos(a) * W * 0.4, 0, Math.sin(a) * D * 0.4], [Math.cos(a) * W * 0.4, 3.6, Math.sin(a) * D * 0.4], 0.07, '#2c2f33', 4); }
  } else if (t === 'parque') {
    const pathCol = '#c9b98f';
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; B.box(Math.cos(a) * W * 0.3, 0.02, Math.sin(a) * D * 0.3, 3.5, 0.05, 2, pathCol); }
    B.cyl(W * 0.12, 0.0, -D * 0.1, W * 0.12, 0.12, K.pool, 14);
    for (let k = 0; k < 9; k++) arvoreQuintal(B, -W * 0.38 + (k % 3) * W * 0.38, -D * 0.38 + Math.floor(k / 3) * D * 0.38, 1.2 + (k % 2) * 0.3, k % 3 ? '#3f7f35' : '#5a8f2a');
    B.box(-W * 0.2, 0, D * 0.2, 5, 2.8, 4, '#e8dcc8', { win: { f: [3, 2, 2.8, 0] } });
    B.gable(-W * 0.2, 2.8, D * 0.2, 5, 4, 1.2, P.roof, '#e8dcc8', 'x', 0.3);
    for (let k = 0; k < 3; k++) B.box(W * 0.25 + k * 1.2, 0, D * 0.3, 0.15, 2.2, 0.15, ['#e74c3c', '#f1c40f', '#3498db'][k]);
  } else if (t === 'quadra') {
    B.quad([-W / 2 + 1.5, 0.05, D / 2 - 1.5], [W / 2 - 1.5, 0.05, D / 2 - 1.5], [W / 2 - 1.5, 0.05, -D / 2 + 1.5], [-W / 2 + 1.5, 0.05, -D / 2 + 1.5], '#2f6f8f');
    B.quad([-0.08, 0.07, D / 2 - 1.5], [0.08, 0.07, D / 2 - 1.5], [0.08, 0.07, -D / 2 + 1.5], [-0.08, 0.07, -D / 2 + 1.5], K.white);
    for (const sz of [-1, 1]) { B.box(-1.5, 0, sz * (D / 2 - 1.6), 0.1, 2, 0.1, K.white); B.box(1.5, 0, sz * (D / 2 - 1.6), 0.1, 2, 0.1, K.white); B.box(0, 2, sz * (D / 2 - 1.6), 3.1, 0.1, 0.1, K.white); }
    bars(B, -W / 2 + 0.4, W / 2 - 0.4, 0, 4, D / 2 - 0.4, '#4d5560', 0.5); bars(B, -W / 2 + 0.4, W / 2 - 0.4, 0, 4, -D / 2 + 0.4, '#4d5560', 0.5);
  } else if (t === 'campo') {
    B.quad([-W / 2 + 2, 0.05, D / 2 - 2], [W / 2 - 2, 0.05, D / 2 - 2], [W / 2 - 2, 0.05, -D / 2 + 2], [-W / 2 + 2, 0.05, -D / 2 + 2], '#4f8a32');
    B.quad([-0.1, 0.07, D / 2 - 2], [0.1, 0.07, D / 2 - 2], [0.1, 0.07, -D / 2 + 2], [-0.1, 0.07, -D / 2 + 2], K.white);
    B.cyl(0, 0.07, 0, 3, 0.01, K.white, 16, false);
    for (const sx of [-1, 1]) { B.box(sx * (W / 2 - 2.2), 0, -1.8, 0.12, 2.2, 0.12, K.white); B.box(sx * (W / 2 - 2.2), 0, 1.8, 0.12, 2.2, 0.12, K.white); B.box(sx * (W / 2 - 2.2), 2.2, 0, 0.12, 0.12, 3.7, K.white); }
  } else if (t === 'academia') {
    B.quad([-W / 2 + 2, 0.05, D / 2 - 2], [W / 2 - 2, 0.05, D / 2 - 2], [W / 2 - 2, 0.05, -D / 2 + 2], [-W / 2 + 2, 0.05, -D / 2 + 2], '#c8b890');
    for (let k = 0; k < 6; k++) { const x = -W * 0.3 + (k % 3) * W * 0.3, z = -D * 0.2 + Math.floor(k / 3) * D * 0.4; B.beam([x, 0, z], [x, 1.8, z], 0.08, '#2e86c1', 4); B.beam([x - 0.6, 1.4, z], [x + 0.6, 1.4, z], 0.05, K.yellow, 4); }
    arvoreQuintal(B, W * 0.35, D * 0.35, 1.0);
  } else if (t === 'estacionamento2') {
    estacionamentoPublico(B, m, W, D);
  } else if (t === 'estacionamento') {
    for (let r = 0; r < 2; r++) for (let x = -W / 2 + 1; x + 2.6 < W / 2 - 1; x += 2.6) vaga(B, x + 1.36, -D / 2 + 1 + r * (D / 2) + 2.25, Math.PI, { publico: true, comp: 4.5, larg: 2.4 });
    for (let r = 0; r < 2; r++) for (let x = -W / 2 + 1; x < W / 2 - 1; x += 2.6) B.quad([x, 0.05, -D / 2 + 1 + r * (D / 2)], [x + 0.12, 0.05, -D / 2 + 1 + r * (D / 2)], [x + 0.12, 0.05, -D / 2 + 5.5 + r * (D / 2)], [x, 0.05, -D / 2 + 5.5 + r * (D / 2)], K.white);
    B.box(W / 2 - 1.5, 0, D / 2 - 1.5, 1.6, 2.4, 1.6, '#e8e4d8', { win: { f: [3, 1.6, 2.4, 0] } });
  }
}

// Estacionamento público: o desenho é calculado pelo tamanho do lote e cada vaga desenhada vira vaga de
// verdade (a vaga só existe onde está pintada). Entrada e cabine na frente (lado da rua).
function estacionamentoPublico(B, m, W, D) {
  const g = m.g, L = g.layout;
  const ln = (x0, z0, x1, z1, c = K.white) => B.quad([x0, 0.05, z1], [x1, 0.05, z1], [x1, 0.05, z0], [x0, 0.05, z0], c);
  if (L === 'predio') {
    // edifício-garagem: lajes em vários andares, pilares, guarda-corpo, rampa e letreiro; vagas guardadas lá dentro
    const n = g.andares || 5, h = 3.0, bw = W - 2, bd = D - 2;
    for (let k = 0; k <= n; k++) {
      B.box(0, k * h, 0, bw, 0.35, bd, '#b9b7b0', { top: true });
      if (k > 0) { for (const sx of [-1, 1]) B.box(sx * (bw / 2 - 0.1), k * h + 0.35, 0, 0.2, 1.0, bd, '#9fa2a6'); B.box(0, k * h + 0.35, -bd / 2 + 0.1, bw, 1.0, 0.2, '#9fa2a6'); B.box(0, k * h + 0.35, bd / 2 - 0.1, bw, 1.0, 0.2, '#9fa2a6'); }
    }
    for (let a = 0; a < 4; a++) for (let c = 0; c < 3; c++) B.box(-bw / 2 + 1 + a * (bw - 2) / 3, 0, -bd / 2 + 1 + c * (bd - 2) / 2, 0.6, n * h, 0.6, '#a8a7a2');
    B.quad([bw / 2 - 4, 0.05, bd / 2], [bw / 2 - 1, 0.05, bd / 2], [bw / 2 - 1, h, bd / 2 - 10], [bw / 2 - 4, h, bd / 2 - 10], '#8c8a84');
    B.box(0, n * h + 0.35, bd / 2 - 0.2, bw * 0.5, 1.4, 0.2, '#1f6fb5');
    letreiro(B, 0, n * h + 0.45, bd / 2 - 0.05, bw * 0.45, 1.2, '#1f6fb5');
    const porAndar = Math.floor((bw - 2) / 2.5) * 2;
    for (let k = 0; k < n * porAndar; k++) vaga(B, 0, bd / 2 - 3, 0, { publico: true, oculta: true, comp: 5, larg: 2.5 });
    return;
  }
  // chão de asfalto já vem do lazer; faixa de entrada e cabine
  B.box(W / 2 - 1.6, 0, D / 2 - 1.4, 1.6, 2.3, 1.4, '#e8e4d8', { win: { f: [3, 1.6, 2.3, 0] } });
  B.box(W / 2 - 1.6, 2.3, D / 2 - 1.4, 1.9, 0.12, 1.7, '#1f6fb5');
  B.beam([W / 2 - 3.2, 1.0, D / 2 - 0.6], [W / 2 - 6.4, 1.0, D / 2 - 0.6], 0.05, K.red, 4);
  if (L === 'motos') {
    for (let r = 0; r < 3; r++) { const z0 = -D / 2 + 1 + r * 4.2; for (let x = -W / 2 + 1; x + 1.1 < W / 2 - 3.6; x += 1.1) { ln(x, z0, x + 0.08, z0 + 2.2); vaga(B, x + 0.55, z0 + 1.1, Math.PI, { publico: true, sub: 'moto', comp: 2.2, larg: 1.0 }); } }
    return;
  }
  if (L === 'caminhoes') {
    // vagas largas e compridas em diagonal pouco inclinada, pátio de manobra
    for (let x = -W / 2 + 2; x + 4.2 < W / 2 - 2; x += 4.2) { ln(x, -D / 2 + 1, x + 0.12, -D / 2 + 17); vaga(B, x + 2.1, -D / 2 + 9, Math.PI, { publico: true, sub: 'carga', comp: 16, larg: 4 }); }
    return;
  }
  // pátio: fileiras de vagas de bico (5 m) com corredor de 6 m; árvores entre as fileiras nos maiores
  const filas = Math.max(1, Math.floor((D - 0.8) / 15.4));
  for (let f = 0; f < filas; f++) {
    const zc = -D / 2 + 0.4 + 7.6 + f * 15.4;
    for (const lado of [-1, 1]) {
      const z0 = zc + lado * 2.8, z1 = zc + lado * 7.6;
      for (let x = -W / 2 + 1; x + 2.5 < W / 2 - (f === filas - 1 && lado > 0 ? 4 : 1); x += 2.5) { ln(x, Math.min(z0, z1), x + 0.1, Math.max(z0, z1)); vaga(B, x + 1.25, (z0 + z1) / 2, lado > 0 ? Math.PI : 0, { publico: true, comp: 5, larg: 2.5 }); }
    }
    if (g.arvores && f < filas - 1) for (let x = -W / 2 + 6; x < W / 2 - 6; x += 10) arvoreQuintal(B, x, zc + 7.7, 0.7);
  }
}

// ---------- produção: fazendas, extração e armazéns ----------
// área da lavoura (a plantação em si é desenhada à parte e cresce: env/lavouras.js)
export function campoDe(W, D) { return { x0: -W / 2 + 2.5, x1: W / 2 - 2.5, z0: -D / 2 + 2.5, z1: D / 2 - 17 }; }
function cercaArame(B, x0, z0, x1, z1, gapX = null) {
  const lado = (ax, az, bx, bz) => {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 3.2));
    for (let k = 0; k <= n; k++) {
      const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n;
      if (gapX !== null && Math.abs(x - gapX) < 3.2 && Math.abs(bz - az) < 0.01) continue;
      B.box(x, 0, z, 0.16, 1.4, 0.16, '#6b5236', { top: false });
    }
    for (const y of [0.55, 1.05, 1.32]) {
      if (gapX !== null && Math.abs(bz - az) < 0.01) {
        const xa = Math.min(ax, bx), xb = Math.max(ax, bx);
        if (gapX - 3 > xa) B.beam([xa, y, az], [gapX - 3, y, az], 0.02, '#8a8a84', 3);
        if (gapX + 3 < xb) B.beam([gapX + 3, y, az], [xb, y, az], 0.02, '#8a8a84', 3);
      } else B.beam([ax, y, az], [bx, y, bz], 0.02, '#8a8a84', 3);
    }
  };
  lado(x0, z0, x1, z0); lado(x0, z1, x1, z1, gapX); lado(x0, z0, x0, z1); lado(x1, z0, x1, z1);
}
function trator(B, x, z, rot = 0, col = '#2f7d32') {
  const c = Math.cos(rot), s = Math.sin(rot);
  const P2 = (u, v) => [x + u * c + v * s, z - u * s + v * c];
  const [ax, az] = P2(0, 0.4);
  B.box(ax, 0.9, az, 1.6, 1.0, 3.0, col);
  const [cx, cz] = P2(0, -0.6);
  B.box(cx, 1.9, cz, 1.4, 1.4, 1.4, '#9fc3d6');
  B.box(cx, 3.3, cz, 1.6, 0.1, 1.6, col);
  for (const [u, v, r] of [[-1, -0.8, 0.85], [1, -0.8, 0.85], [-0.9, 1.4, 0.5], [0.9, 1.4, 0.5]]) {
    const [wx, wz] = P2(u, v);
    B.beam([wx - 0.2 * c, r, wz + 0.2 * s], [wx + 0.2 * c, r, wz - 0.2 * s], r, '#222222', 10);
  }
}
function genFazenda(B, m, P, W, D) {
  const g = m.g, C = campoDe(W, D);
  const solo = g.cultura === 'eucalipto' ? '#6d5638' : g.cultura === 'cana' ? '#6a4a30' : '#7a5636';
  // terra da lavoura e pátio de cascalho na frente
  B.quad([C.x0, 0.03, C.z1], [C.x1, 0.03, C.z1], [C.x1, 0.03, C.z0], [C.x0, 0.03, C.z0], solo);
  B.quad([-W / 2 + 0.5, 0.02, D / 2 - 0.5], [W / 2 - 0.5, 0.02, D / 2 - 0.5], [W / 2 - 0.5, 0.02, C.z1 + 0.5], [-W / 2 + 0.5, 0.02, C.z1 + 0.5], '#a89a7e');
  // carreador (estradinha de terra) entre a sede e a lavoura
  B.quad([-2.2, 0.035, D / 2 - 0.5], [2.2, 0.035, D / 2 - 0.5], [2.2, 0.035, C.z1 + 0.6], [-2.2, 0.035, C.z1 + 0.6], '#9a8466');
  cercaArame(B, -W / 2 + 0.8, -D / 2 + 0.8, W / 2 - 0.8, D / 2 - 0.8, 0);
  const zf = D / 2 - 8.5;
  // sede: casa de fazenda com alpendre
  const hx = -W / 2 + 9;
  B.box(hx, 0, zf, 10, 3.2, 7, '#f1ead8', { win: { f: [3, 1.3, 1.6, 0.9], l: [1, 1.3, 1.6, 0.9], r: [1, 1.3, 1.6, 0.9] } });
  B.hip(hx, 3.2, zf, 12.6, 9.6, 2.4, '#a5532f', 0.2);
  for (let k = 0; k < 5; k++) B.box(hx - 5.6 + k * 2.8, 0, zf + 4.4, 0.25, 3.2, 0.25, '#7a5a3a');
  B.box(hx, 0, zf + 4.1, 11.6, 0.3, 2.4, '#b9a586');
  // galpão de máquinas aberto com trator
  const gx = W / 2 - 10;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box(gx + sx * 5, 0, zf + sz * 3.2, 0.3, 4.6, 0.3, '#5d6268');
  B.gable(gx, 4.6, zf, 11, 7.4, 1.4, K.roofTin, '#c8c4ba', 'x', 0.5);
  trator(B, gx - 2, zf + 0.4, 0.15, g.cultura === 'cana' ? '#c0392b' : '#2f7d32');
  B.box(gx + 2.5, 0.4, zf, 2.4, 1.6, 4.2, '#c8a030');
  // caixa-d'água e pequeno silo
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box(-W / 2 + 18 + sx * 1, 0, zf - 1 + sz * 1, 0.2, 7, 0.2, K.metal);
  B.cyl(-W / 2 + 18, 7, zf - 1, 1.5, 2.2, '#2f6fb5', 12, true);
  if (g.cultura !== 'horta' && g.cultura !== 'eucalipto') { B.cyl(W / 2 - 20, 0, zf - 1, 2.4, 9, '#d8d8d2', 14, false); B.cone(W / 2 - 20, 9, zf - 1, 2.45, 1.6, '#c0c0ba', 14); }
  if (g.cultura === 'horta') for (let k = 0; k < 2; k++) {
    // estufas de plástico
    const ex = W / 2 - 18 + k * 7;
    B.arch(ex, 0, zf - 1, 6, 9, 3.2, '#e6efe8', 6);
  }
  if (g.cultura === 'eucalipto') {
    // pilhas de toras
    for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) B.beam([W / 2 - 24 + k * 0.1, 0.4 + j * 0.62, zf - 3 + k * 1.3], [W / 2 - 16, 0.4 + j * 0.62, zf - 3 + k * 1.3], 0.32, '#8a6440', 6);
  }
  for (let k = 0; k < 3; k++) arvoreQuintal(B, hx - 4 + k * 4, D / 2 - 2.5, 0.9);
}
function genExtracao(B, m, P, W, D) {
  const t = m.g.tipo;
  const chao = t === 'ferro' ? '#8a4a32' : t === 'carvao' ? '#3a3532' : t === 'areal' ? '#d2bd8c' : t === 'petroleo' ? '#8f8466' : '#9d988c';
  B.quad([-W / 2 + 0.2, 0.02, D / 2 - 0.2], [W / 2 - 0.2, 0.02, D / 2 - 0.2], [W / 2 - 0.2, 0.02, -D / 2 + 0.2], [-W / 2 + 0.2, 0.02, -D / 2 + 0.2], chao);
  const fence = () => cercaArame(B, -W / 2 + 0.6, -D / 2 + 0.6, W / 2 - 0.6, D / 2 - 0.6, 0);
  if (t === 'pedreira' || t === 'ferro' || t === 'carvao') {
    // cava em degraus (bancadas) nos fundos
    const c1 = t === 'ferro' ? '#7a3e2a' : t === 'carvao' ? '#2b2826' : '#8a857a', c2 = t === 'ferro' ? '#9a5a3e' : t === 'carvao' ? '#46403b' : '#b0aa9c';
    for (let k = 0; k < 4; k++) {
      const w = W * (0.8 - k * 0.14), d = D * (0.5 - k * 0.08), y = 0.05 + k * 0.02;
      B.quad([-w / 2, y, -D * 0.12 + d / 2], [w / 2, y, -D * 0.12 + d / 2], [w / 2, y, -D * 0.12 - d / 2], [-w / 2, y, -D * 0.12 - d / 2], k % 2 ? c1 : c2);
      B.box(0, 0, -D * 0.12 - d / 2 - 0.6, w, 3.2 - k * 0.6, 1.2, k % 2 ? c2 : c1, { top: true });
    }
    // britador / torre da mina, esteira e pilhas
    if (t === 'pedreira') {
      B.box(W * 0.25, 0, D * 0.18, 6, 7, 5, '#a9a59a');
      B.cone(W * 0.25, 7, D * 0.18, 2.2, 2.4, '#7a766c', 8);
    } else {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.beam([W * 0.25 + sx * 2.2, 0, D * 0.18 + sz * 2.2], [W * 0.25 + sx * 0.9, 20, D * 0.18 + sz * 0.9], 0.18, '#5a5f64', 4);
      B.cyl(W * 0.25, 19, D * 0.18, 1.6, 0.6, '#c0392b', 12, true);
      B.box(W * 0.25, 0, D * 0.18 + 4.5, 7, 5, 4, '#b8b2a4', { win: { f: [2, 1.6, 2.2, 0] } });
    }
    B.beam([W * 0.25 - 1, 6, D * 0.18], [-W * 0.18, 9, D * 0.3], 0.55, '#3d4246', 4);
    const pc = t === 'ferro' ? '#6a2e1e' : t === 'carvao' ? '#1f1c1a' : '#8f8a80';
    for (let k = 0; k < 3; k++) B.blob(-W * 0.18 - k * 5.5, 0, D * 0.3, 3.4, 3.4 - k * 0.6, 3.4, pc, 8, 4, 0.18, 7 + k);
    for (let k = 0; k < 2; k++) { B.box(W * 0.05 + k * 4.5, 0.6, D * 0.36, 2.6, 2.2, 5.5, '#e6b520'); B.box(W * 0.05 + k * 4.5, 0.6, D * 0.36 + 3.4, 2.4, 2.4, 1.8, '#e6b520'); }
  } else if (t === 'areal') {
    // dragas de areia, esteiras e montes de areia lavada
    for (let k = 0; k < 4; k++) B.blob(-W * 0.32 + k * W * 0.21, 0, -D * 0.12, 4.2, 4.6 - (k % 2), 4.2, k % 2 ? '#e2cf9e' : '#d4bf8a', 8, 4, 0.12, 3 + k);
    for (let k = 0; k < 2; k++) B.beam([-W * 0.2 + k * W * 0.4, 0.6, D * 0.25], [-W * 0.32 + k * W * 0.42, 7.2, -D * 0.12], 0.45, '#3d4246', 4);
    B.box(W * 0.3, 0, D * 0.25, 4.5, 3, 4, '#d8d4c8', { win: { f: [1, 1.6, 2.2, 0] } });
    B.box(-W * 0.05, 0.6, D * 0.3, 2.6, 2.2, 5.5, '#c0392b');
  } else if (t === 'petroleo') {
    // cavalos-de-pau (bombas) e tanques
    for (let k = 0; k < 3; k++) {
      const x = -W * 0.32 + k * W * 0.22, z = -D * 0.15 + (k % 2) * 6;
      B.box(x, 0, z, 2.2, 0.5, 6, K.concrete);
      B.beam([x - 0.8, 0.5, z], [x, 5.2, z], 0.15, '#3d4246', 4); B.beam([x + 0.8, 0.5, z], [x, 5.2, z], 0.15, '#3d4246', 4);
      B.beam([x, 5.4, z - 3.2], [x, 5.8, z + 2.4], 0.28, '#e6b520', 6);
      B.box(x, 4.2, z - 3.4, 1.2, 2.2, 0.6, '#e6b520');
      B.beam([x, 0.5, z - 3.4], [x, 4.2, z - 3.4], 0.05, '#222222', 3);
      B.box(x, 0.5, z + 2.4, 1.2, 1.4, 1.6, '#5a5f64');
    }
    for (let k = 0; k < 2; k++) { B.cyl(W * 0.3, 0, -D * 0.2 + k * 8, 3, 5, '#e8e6e0', 16, true, '#c8c6c0'); B.beam([W * 0.3 - 3, 5.1, -D * 0.2 + k * 8], [W * 0.3 + 3, 5.1, -D * 0.2 + k * 8], 0.06, K.metal, 3); }
    B.beam([-W * 0.32, 0.4, D * 0.2], [W * 0.3, 0.4, D * 0.2], 0.25, '#4a4f54', 6);
  }
  fence();
}
function genArmazem(B, m, P, W, D) {
  const t = m.g.tipo;
  B.quad([-W / 2 + 0.1, 0.02, D / 2 - 0.1], [W / 2 - 0.1, 0.02, D / 2 - 0.1], [W / 2 - 0.1, 0.02, -D / 2 + 0.1], [-W / 2 + 0.1, 0.02, -D / 2 + 0.1], '#8f8b82');
  if (t === 'silo') {
    // bateria de silos metálicos com torre elevadora e moega
    for (let k = 0; k < 4; k++) {
      const x = -W * 0.22 + (k % 2) * W * 0.36, z = -D * 0.2 + Math.floor(k / 2) * D * 0.3;
      B.cyl(x, 0, z, 4.3, 14, '#d4d6d4', 18, false); B.cone(x, 14, z, 4.35, 2.6, '#bfc2c0', 18);
      for (let j = 1; j < 6; j++) B.cyl(x, j * 2.4, z, 4.36, 0.12, '#a9acaa', 18, false);
    }
    B.box(W * 0.34, 0, -D * 0.05, 2.2, 24, 2.2, '#9da2a6');
    for (let k = 0; k < 4; k++) { const x = -W * 0.22 + (k % 2) * W * 0.36, z = -D * 0.2 + Math.floor(k / 2) * D * 0.3; B.beam([W * 0.34, 23, -D * 0.05], [x, 16.4, z], 0.22, '#6f7478', 4); }
    B.box(W * 0.2, 0, D * 0.34, 7, 4.5, 4, '#c8c4ba', {});
    B.shed(W * 0.2, 4.5, D * 0.34, 7.6, 4.6, 0.8, K.roofTin, '#c8c4ba', 1, 0.3);
  } else {
    // armazém agrícola: galpão em arco com portões e caminhão
    B.box(0, 0, -D * 0.06, W * 0.82, 6.5, D * 0.62, '#d8d2c2', { win: { l: [3, 2, 1.4, 4.4], r: [3, 2, 1.4, 4.4] } });
    B.arch(0, 6.5, -D * 0.06, W * 0.82, D * 0.62, 4.4, K.roofTin, 8);
    for (let k = 0; k < 2; k++) portaEnrolar(B, -W * 0.2 + k * W * 0.4, -D * 0.06 + D * 0.31 + 0.05, 4.6, 5, '#8d949a');
    B.box(W * 0.2, 0.4, D * 0.36, 2.5, 3.0, 6.5, '#e6b520');
  }
}
function genIndustriaProd(B, m, P, W, D) {
  genIndustria(B, m, P, W, D);
  const g = m.g, h = g.h || 8, bd = D * (g.bdk || 0.6), bz = g.bz ?? (-D * 0.08);
  if (g.forno_rot) { B.beam([-W * 0.38, 4.5, -D * 0.42], [W * 0.2, 2.2, -D * 0.42], 2.2, '#8a857a', 12); for (let k = 0; k < 3; k++) B.cyl(-W * 0.3 + k * W * 0.22, 0, -D * 0.42, 0.5, 3.6, K.concrete, 8, true); }
  if (g.silosAltos) for (let k = 0; k < g.silosAltos; k++) { const x = W * 0.36, z = -D * 0.3 + k * 5.2; B.cyl(x, 0, z, 2.3, h + 12, '#cfcbc0', 14, false); B.cone(x, h + 12, z, 2.35, 1.4, '#b8b4aa', 14); }
  if (g.altoForno) {
    const x = W * 0.33, z = -D * 0.32;
    B.cyl(x, 0, z, 3.4, 18, '#5a4a42', 14, false); B.cyl(x, 18, z, 2.2, 10, '#4a3f3a', 12, false);
    for (let k = 0; k < 3; k++) { B.cyl(x - 7, 0, z + 5 - k * 5, 2.2, 22, '#7a6a5e', 12, true); B.beam([x - 7, 20, z + 5 - k * 5], [x, 26, z], 0.5, '#4a4f54', 6); }
  }
  if (g.torres) for (let k = 0; k < 3; k++) {
    const x = W * 0.3 - k * 4.5, z = -D * 0.36;
    B.cyl(x, 0, z, 1.2 + k * 0.2, 20 + k * 6, '#c8c6c0', 10, true);
    for (let j = 1; j < 5; j++) B.cyl(x, j * 5, z, 1.5 + k * 0.2, 0.25, '#7a7e82', 10, true);
  }
  if (g.torres) { B.cyl(-W * 0.4, 0, -D * 0.4, 0.4, 28, '#9da2a6', 8, true); B.cone(-W * 0.4, 28, -D * 0.4, 0.6, 1.6, '#f39c12', 8); }
  if (g.toras) for (let k = 0; k < 5; k++) for (let j = 0; j < 3; j++) B.beam([-W * 0.42, 0.4 + j * 0.6, -D * 0.42 + k * 1.2], [-W * 0.12, 0.4 + j * 0.6, -D * 0.42 + k * 1.2], 0.3, '#8a6440', 6);
  if (g.bagaco) B.blob(-W * 0.32, 0, -D * 0.36, 5, 4.2, 4, '#c8b070', 8, 4, 0.15, 5);
  void bd; void bz;
}

const GENS = { casa: genCasa, geminada: genGeminada, sobrado: genSobrado, predio: genPredio, condominio: genCondominio, loja: genLoja, grande: genGrande, posto: genPosto, escritorio: genEscritorio, industria: genIndustria, publico: genPublico, utilidade: genUtilidade, lazer: genLazer, fazenda: genFazenda, extracao: genExtracao, armazem: genArmazem, industriaProd: genIndustriaProd };

export function buildModelGeometry(model, variant, region) {
  const B = new GeoBuilder();
  const W = model.w * TILE, D = model.d * TILE;
  const P = pal(model, variant, region);
  if (!model.g.semFundacao) foundation(B, W - 0.2, D - 0.2);
  const fn = GENS[model.g.t];
  VAGAS = [];
  if (model.g.garagens || model.g.pilotis) { const n = ((model.g.garagens || 0) + (model.g.pilotis ? 1 : 0)) * 6; for (let k = 0; k < n; k++) VAGAS.push({ x: 0, z: D / 2 - 3, yaw: 0, sub: 'interna', oculta: true }); }
  PLACAS = []; TEXTO = model.cat === 'casa' || model.cat === 'res' ? '' : textoDe(model, variant);
  fn(B, model, P, W, D);
  const geo = B.build();
  cabeNoLote(geo, W, D, PLACAS, VAGAS);
  geo.userData.height = geo.boundingBox.max.y;
  geo.userData.vagas = VAGAS; VAGAS = null;
  geo.userData.letreiros = PLACAS; PLACAS = null;
  return geo;
}
// Garante que nada da construção (muro, marquise, toldo, letreiro, sacada, fundação) sai do próprio lote:
// primeiro empurra para dentro pelo lado que sobra (se do outro lado há folga), e só se ainda sobrar
// diminui um pouco o desenho em planta (x/z). Margem de 0,1 m da divisa.
const MARGEM_LOTE = 0.1;
function cabeNoLote(geo, W, D, placas, vagas) {
  geo.computeBoundingBox();
  const bb = geo.boundingBox, hx = W / 2 - MARGEM_LOTE, hz = D / 2 - MARGEM_LOTE;
  let dx = 0, dz = 0, sx = 1, sz = 1;
  const ajusta = (min, max, h) => {
    let d = 0, s = 1;
    if (max > h && min - (max - h) >= -h) d = -(max - h);
    else if (min < -h && max + (-h - min) <= h) d = -h - min;
    const a = min + d, b = max + d;
    if (a < -h || b > h) { s = (2 * h) / (b - a); d = d - (a + b) / 2; }
    return [d, s];
  };
  [dx, sx] = ajusta(bb.min.x, bb.max.x, hx);
  [dz, sz] = ajusta(bb.min.z, bb.max.z, hz);
  if (!dx && !dz && sx === 1 && sz === 1) return;
  const pos = geo.attributes.position.array;
  for (let i = 0; i < pos.length; i += 3) { pos[i] = (pos[i] + dx) * sx; pos[i + 2] = (pos[i + 2] + dz) * sz; }
  geo.attributes.position.needsUpdate = true;
  geo.computeBoundingBox(); geo.computeBoundingSphere();
  if (placas) for (const L of placas) { L.x = (L.x + dx) * sx; L.z = (L.z + dz) * sz; L.w *= sx; }
  if (vagas) for (const q of vagas) { q.x = (q.x + dx) * sx; q.z = (q.z + dz) * sz; }
}
// Caixa simples para quando a construção está longe (nível de detalhe)
export function buildLodGeometry(model, variant, region) {
  const B = new GeoBuilder();
  const W = model.w * TILE, D = model.d * TILE;
  const P = pal(model, variant, region);
  const h = Math.max(3, model.height * 0.98);
  if (model.g.t === 'fazenda' || model.g.t === 'extracao') {
    // de longe: o chão (a lavoura continua sendo desenhada à parte) e a sede
    const solo = model.g.t === 'fazenda' ? '#7a5636' : '#9d988c';
    B.quad([-W / 2 + 0.3, 0.03, D / 2 - 0.3], [W / 2 - 0.3, 0.03, D / 2 - 0.3], [W / 2 - 0.3, 0.03, -D / 2 + 0.3], [-W / 2 + 0.3, 0.03, -D / 2 + 0.3], solo);
    B.box(-W / 2 + 9, 0, D / 2 - 8.5, 10, 5, 7, '#e8e0cc', { top: '#a5532f' });
    { const g = B.build(); cabeNoLote(g, W, D); return g; }
  }
  const c = ['casa', 'geminada', 'sobrado'].includes(model.g.t) ? P.wall : model.g.t === 'escritorio' ? (model.g.fachada === 'pele' ? K.glassG : (model.g.cor || P.wall)) : model.g.t === 'industria' ? '#c8c4ba' : model.g.t === 'lazer' ? '#5e8f40' : P.wall;
  const k = model.g.t === 'lazer' ? 0.2 : ['casa', 'geminada', 'sobrado'].includes(model.g.t) ? 0.6 : 0.82;
  const wc = model.g.t === 'lazer' || model.g.t === 'utilidade' ? null : [model.g.t === 'escritorio' && model.g.fachada === 'pele' ? 2 : 1, 2.6, 3.0, 0];
  B.box(0, 0, 0, W * k, model.g.t === 'lazer' ? 0.3 : h, D * k, c, { win: wc ? { f: wc, b: wc, l: wc, r: wc } : undefined, top: mix(c, '#888888', 0.5) });
  { const g = B.build(); cabeNoLote(g, W, D); return g; }
}
export { K as BUILD_COLORS };
void C;
