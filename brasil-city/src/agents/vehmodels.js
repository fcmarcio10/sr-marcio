// Modelos 3D dos veículos (carro popular, sedã, SUV, picape, moto, van, caminhão, ônibus, viaturas...).
// A carroceria é branca no modelo e ganha cor por instância. As rodas são desenhadas à parte
// (instâncias que giram com a velocidade); aqui ficam só a carroceria, vidros, para-choques,
// retrovisores, grade, maçanetas, faróis e lanternas.
import { GeoBuilder } from '../engine/geobuilder.js';

const GL = '#1f2832', WH = '#1c1c1e', LT = '#f4f2e6', TL = '#b0202a', BODY = '#ffffff', CH = '#a8aeb4', DK = '#2a2c30', PL = '#e8e8e0', AM = '#e08a10';

// posições das rodas de cada tipo: [meia largura, raio, distância do centro até o eixo dianteiro, eixo traseiro, eixos extras]
export const WHEELS = {
  popular: { w: 0.8, r: 0.31, axles: [1.3, -1.3] },
  sedan: { w: 0.84, r: 0.32, axles: [1.45, -1.45] },
  suv: { w: 0.88, r: 0.38, axles: [1.45, -1.45] },
  picape: { w: 0.88, r: 0.38, axles: [1.7, -1.6] },
  moto: { w: 0, r: 0.3, axles: [0.72, -0.72] },
  van: { w: 0.92, r: 0.36, axles: [1.75, -1.75] },
  entrega: { w: 0.94, r: 0.38, axles: [1.85, -1.85] },
  caminhao: { w: 1.12, r: 0.5, axles: [3.0, -1.9, -3.1] },
  onibus: { w: 1.16, r: 0.5, axles: [4.0, -3.6] },
  policia: { w: 0.84, r: 0.32, axles: [1.45, -1.45] },
  ambulancia: { w: 0.94, r: 0.36, axles: [1.85, -1.85] },
  bombeiros: { w: 1.16, r: 0.52, axles: [2.9, -2.4] },
  lixo: { w: 1.14, r: 0.5, axles: [2.8, -1.9, -3.0] }
};

// detalhes comuns: para-choques, grade, faróis, lanternas, placas, retrovisores, maçanetas
function details(B, w, l, yb, o = {}) {
  const hl = o.hl ?? yb + 0.32, tl = o.tl ?? yb + 0.34;
  // para-choques
  B.box(0, yb, l / 2 - 0.08, w * 1.0, 0.22, 0.2, o.bump || DK);
  B.box(0, yb, -l / 2 + 0.08, w * 1.0, 0.22, 0.2, o.bump || DK);
  // grade
  B.box(0, hl - 0.06, l / 2 + 0.005, w * 0.42, 0.16, 0.03, '#15171a');
  // faróis e lanternas
  for (const s of [-1, 1]) {
    B.box(s * (w / 2 - 0.24), hl, l / 2 + 0.01, 0.34, 0.14, 0.04, LT);
    B.box(s * (w / 2 - 0.08), hl - 0.02, l / 2 + 0.01, 0.08, 0.1, 0.04, AM);
    B.box(s * (w / 2 - 0.22), tl, -l / 2 - 0.01, 0.3, 0.16, 0.04, TL);
    B.box(s * (w / 2 - 0.08), tl, -l / 2 - 0.01, 0.07, 0.16, 0.04, AM);
  }
  // placas
  B.box(0, yb + 0.02, l / 2 + 0.02, 0.42, 0.12, 0.02, PL);
  B.box(0, tl - 0.12, -l / 2 - 0.02, 0.42, 0.12, 0.02, PL);
  // retrovisores
  if (o.mirror !== false) for (const s of [-1, 1]) {
    const my = o.my ?? yb + 0.72, mz = o.mz ?? l * 0.16;
    B.box(s * (w / 2 + 0.11), my, mz, 0.2, 0.12, 0.08, o.mirrorCol || BODY);
    B.box(s * (w / 2 + 0.03), my - 0.02, mz, 0.08, 0.05, 0.05, DK);
  }
  // maçanetas e friso da porta
  if (o.doors !== false) for (const s of [-1, 1]) {
    B.box(s * (w / 2 + 0.005), yb + 0.5, l * 0.08, 0.02, 0.04, 0.16, CH);
    if (o.four) B.box(s * (w / 2 + 0.005), yb + 0.5, -l * 0.16, 0.02, 0.04, 0.16, CH);
    B.box(s * (w / 2 + 0.003), yb + 0.18, 0, 0.012, 0.05, l * 0.62, DK);
  }
  // caixas de roda escuras
  if (o.wheelArch !== false) for (const s of [-1, 1]) for (const z of o.axles || []) B.box(s * (w / 2 + 0.004), yb - 0.06, z, 0.01, 0.44, (o.r || 0.32) * 2.3, '#111214');
}
// cabine com vidros inclinados (para-brisa e vigia) e colunas
function cabin(B, w, y0, h, z0, z1, rake = 0.35) {
  const hw = w / 2, tw = hw * 0.9;
  const zf = z1, zb = z0, zft = z1 - rake, zbt = z0 + rake * 0.7;
  const y1 = y0 + h;
  // para-brisa e vigia
  B.quad([-hw, y0, zf], [hw, y0, zf], [tw, y1, zft], [-tw, y1, zft], GL);
  B.quad([hw, y0, zb], [-hw, y0, zb], [-tw, y1, zbt], [tw, y1, zbt], GL);
  // teto
  B.quad([-tw, y1, zft], [tw, y1, zft], [tw, y1, zbt], [-tw, y1, zbt], BODY);
  // laterais com janela e colunas
  for (const s of [-1, 1]) {
    const a = [s * hw, y0, s > 0 ? zf : zb], b = [s * hw, y0, s > 0 ? zb : zf], c = [s * tw, y1, s > 0 ? zbt : zft], d = [s * tw, y1, s > 0 ? zft : zbt];
    B.quad(a, b, c, d, GL);
    // coluna do meio
    const zm = (zf + zb) / 2;
    B.quad([s * (hw + 0.01), y0, zm + (s > 0 ? 0.06 : -0.06)], [s * (hw + 0.01), y0, zm - (s > 0 ? 0.06 : -0.06)], [s * (tw + 0.01), y1, zm - (s > 0 ? 0.06 : -0.06)], [s * (tw + 0.01), y1, zm + (s > 0 ? 0.06 : -0.06)], BODY);
  }
}

// Frente do veículo aponta para +z
const BUILDERS = {
  popular(B) {
    const w = 1.66, l = 3.85, W = WHEELS.popular;
    B.box(0, 0.22, 0, w, 0.66, l, BODY);
    B.box(0, 0.88, 1.45, w * 0.98, 0.04, 0.9, BODY); // capô
    cabin(B, w * 0.96, 0.88, 0.56, -1.75, 1.0, 0.55);
    details(B, w, l, 0.26, { axles: W.axles, r: W.r, four: true });
  },
  sedan(B) {
    const w = 1.76, l = 4.5, W = WHEELS.sedan;
    B.box(0, 0.22, 0, w, 0.64, l, BODY);
    cabin(B, w * 0.95, 0.86, 0.52, -1.15, 0.95, 0.6);
    details(B, w, l, 0.26, { axles: W.axles, r: W.r, four: true });
  },
  suv(B) {
    const w = 1.86, l = 4.5, W = WHEELS.suv;
    B.box(0, 0.3, 0, w, 0.86, l, BODY);
    cabin(B, w * 0.96, 1.16, 0.66, -2.05, 1.05, 0.45);
    B.box(0, 1.84, -0.5, w * 0.8, 0.06, 2.2, DK); // rack
    for (const s of [-1, 1]) B.box(s * w * 0.38, 1.82, -0.5, 0.05, 0.06, 2.4, CH);
    B.box(0, 0.7, -l / 2 - 0.12, 0.62, 0.62, 0.22, DK); // estepe
    details(B, w, l, 0.36, { axles: W.axles, r: W.r, four: true, bump: '#2a2c30' });
  },
  picape(B) {
    const w = 1.85, l = 5.2, W = WHEELS.picape;
    B.box(0, 0.3, 0, w, 0.82, l, BODY);
    cabin(B, w * 0.96, 1.12, 0.64, -0.2, 1.55, 0.45);
    B.box(0, 1.1, -1.45, w * 0.92, 0.04, 2.25, DK); // caçamba
    for (const s of [-1, 1]) B.box(s * (w / 2 - 0.05), 1.12, -1.45, 0.08, 0.26, 2.25, BODY);
    B.box(0, 1.12, -l / 2 + 0.05, w * 0.92, 0.26, 0.08, BODY);
    B.box(0, 1.5, -0.25, w * 0.9, 0.08, 0.06, CH); // santo antônio
    details(B, w, l, 0.36, { axles: W.axles, r: W.r, four: false });
  },
  moto(B) {
    B.box(0, 0.32, 0, 0.3, 0.36, 1.55, BODY);
    B.box(0, 0.62, -0.25, 0.3, 0.12, 0.7, DK); // banco
    B.box(0, 0.62, 0.35, 0.36, 0.26, 0.4, BODY); // tanque
    B.beam([0, 0.3, 0.72], [0, 0.95, 0.52], 0.04, CH, 4); // garfo
    B.box(0, 0.98, 0.55, 0.7, 0.04, 0.04, DK); // guidão
    B.box(0, 0.82, 0.74, 0.16, 0.14, 0.06, LT); // farol
    B.box(0, 0.62, -0.78, 0.14, 0.08, 0.04, TL);
    B.box(0.18, 0.35, -0.35, 0.08, 0.08, 0.6, CH); // escapamento
    // piloto com capacete
    B.box(0, 0.7, -0.15, 0.36, 0.55, 0.3, '#2a3a8a');
    B.box(0, 1.3, -0.12, 0.28, 0.3, 0.3, '#d8d8d8');
    B.box(0, 1.3, 0.04, 0.22, 0.1, 0.02, GL);
  },
  van(B) {
    const w = 1.95, l = 5.2, W = WHEELS.van;
    B.box(0, 0.26, -0.2, w, 1.85, l - 0.4, BODY, { sides: { l: BODY, r: BODY } });
    B.box(0, 0.26, l / 2 - 0.35, w, 0.95, 0.7, BODY);
    B.quad([-w / 2, 1.21, l / 2 - 0.4], [w / 2, 1.21, l / 2 - 0.4], [w / 2 * 0.95, 2.05, l / 2 - 0.9], [-w / 2 * 0.95, 2.05, l / 2 - 0.9], GL);
    for (const s of [-1, 1]) B.box(s * (w / 2 + 0.01), 1.4, 0.2, 0.02, 0.5, 3.2, GL);
    B.box(0, 1.5, -l / 2 + 0.01, w * 0.8, 0.5, 0.02, GL);
    details(B, w, l, 0.3, { axles: W.axles, r: W.r, my: 1.3, mz: l / 2 - 0.9 });
  },
  entrega(B) {
    const w = 2.0, l = 5.6, W = WHEELS.entrega;
    B.box(0, 0.32, 1.95, w, 1.5, 1.7, BODY, { sides: { f: GL } });
    B.box(0, 0.45, -0.75, w * 1.03, 2.25, 3.7, '#eeeeee');
    for (let k = 0; k < 4; k++) B.box(0, 0.5 + k * 0.55, -2.61, w * 0.98, 0.03, 0.02, '#c8c8c4');
    details(B, w, l, 0.34, { axles: W.axles, r: W.r, my: 1.5, mz: 2.6, doors: false });
  },
  caminhao(B) {
    const w = 2.4, l = 8.5, W = WHEELS.caminhao;
    B.box(0, 0.5, 3.2, w, 2.0, 2.1, BODY, { sides: { f: GL } });
    B.box(0, 2.5, 3.0, w * 0.9, 0.35, 1.6, BODY); // defletor
    B.box(0, 0.6, 4.27, w * 0.6, 0.6, 0.04, CH); // grade cromada
    B.box(0, 0.75, -1.05, w * 1.02, 2.9, 6.2, '#dcdcd6');
    for (let k = 0; k < 9; k++) for (const s of [-1, 1]) B.box(s * (w * 0.51 + 0.01), 2.2, -3.9 + k * 0.72, 0.02, 1.6, 0.06, '#c4c4be');
    B.box(0, 0.3, 0, w * 0.8, 0.3, l * 0.95, DK);
    B.beam([w / 2 - 0.15, 1.0, 2.2], [w / 2 - 0.15, 3.3, 2.2], 0.08, CH, 5); // escapamento
    details(B, w, l, 0.55, { axles: W.axles, r: W.r, my: 2.0, mz: 4.0, doors: false, wheelArch: false });
  },
  onibus(B) {
    const w = 2.5, l = 12, W = WHEELS.onibus;
    B.box(0, 0.35, 0, w, 2.8, l, BODY, { sides: { f: GL } });
    B.box(0, 1.5, 0.2, w * 1.01, 1.15, l * 0.92, GL, { top: false });
    for (let k = 0; k < 8; k++) for (const s of [-1, 1]) B.box(s * (w * 0.505 + 0.01), 1.5, -5 + k * 1.35, 0.02, 1.15, 0.08, BODY);
    B.box(0, 3.15, -1, w * 0.86, 0.3, 2.6, '#cfcfcf'); // ar-condicionado
    B.box(0, 2.72, l / 2 + 0.02, w * 0.7, 0.32, 0.04, '#121212');
    B.box(0, 2.74, l / 2 + 0.04, w * 0.5, 0.18, 0.02, '#f0b020'); // letreiro
    for (const s of [-1, 1]) B.box(s * (w / 2 + 0.01), 0.45, 0, 0.02, 0.18, l * 0.9, '#1e88a5'); // faixa
    B.box(w / 2 + 0.01, 0.4, 3.9, 0.02, 2.1, 1.1, GL); // porta da frente
    B.box(w / 2 + 0.01, 0.4, -0.8, 0.02, 2.1, 1.1, GL); // porta do meio
    details(B, w, l, 0.4, { axles: W.axles, r: W.r, my: 2.3, mz: l / 2 + 0.1, doors: false, wheelArch: false });
  },
  policia(B) {
    BUILDERS.sedan(B);
    B.box(0, 1.39, -0.15, 1.0, 0.12, 0.3, '#202024');
    B.box(-0.26, 1.42, -0.15, 0.42, 0.14, 0.26, '#2050d0');
    B.box(0.26, 1.42, -0.15, 0.42, 0.14, 0.26, '#d02020');
    for (const sx of [-1, 1]) B.box(sx * 0.885, 0.55, 0, 0.02, 0.22, 3.2, '#1a1a1a');
  },
  ambulancia(B) {
    const w = 2.0, l = 5.6, W = WHEELS.ambulancia;
    B.box(0, 0.3, -0.3, w, 2.2, l - 0.6, BODY);
    B.box(0, 0.3, l / 2 - 0.35, w, 1.0, 0.7, BODY);
    B.quad([-w / 2, 1.3, l / 2 - 0.3], [w / 2, 1.3, l / 2 - 0.3], [w / 2 * 0.95, 2.1, l / 2 - 0.62], [-w / 2 * 0.95, 2.1, l / 2 - 0.62], GL);
    for (const sx of [-1, 1]) B.box(sx * (w / 2 + 0.01), 1.05, -0.3, 0.02, 0.3, l * 0.8, '#d02020');
    B.box(0, 2.52, 1.6, 1.2, 0.16, 0.3, '#d02020');
    details(B, w, l, 0.34, { axles: W.axles, r: W.r, my: 1.4, mz: l / 2 - 0.7 });
  },
  bombeiros(B) {
    const w = 2.5, l = 9, W = WHEELS.bombeiros;
    B.box(0, 0.45, 0, w, 2.7, l, BODY, { sides: { f: GL } });
    B.box(0, 3.15, -0.5, w * 0.6, 0.25, l * 0.7, '#c8c8c8'); // escada
    for (let k = 0; k < 10; k++) B.box(0, 3.42, -3.3 + k * 0.62, w * 0.56, 0.04, 0.06, '#9a9a9a');
    B.box(0, 3.4, 3.2, 1.4, 0.16, 0.3, '#2050d0');
    for (let k = 0; k < 4; k++) for (const s of [-1, 1]) B.box(s * (w / 2 + 0.01), 1.2, -3 + k * 1.6, 0.02, 1.5, 1.3, '#a8aeb4');
    details(B, w, l, 0.55, { axles: W.axles, r: W.r, my: 2.2, mz: 4.2, doors: false, wheelArch: false });
  },
  lixo(B) {
    const w = 2.45, l = 8.2, W = WHEELS.lixo;
    B.box(0, 0.5, 3.0, w, 2.1, 2.0, BODY, { sides: { f: GL } });
    B.box(0, 0.7, -1.0, w * 1.02, 2.8, 5.8, '#f0f0ea');
    B.box(0, 0.7, -3.95, w * 0.95, 2.4, 0.3, '#5a5d60');
    for (const s of [-1, 1]) B.box(s * (w * 0.51 + 0.01), 1.6, -1.0, 0.02, 0.25, 5.6, '#2a9a3a');
    details(B, w, l, 0.55, { axles: W.axles, r: W.r, my: 2.1, mz: 4.0, doors: false, wheelArch: false });
  }
};

export const VTYPES = {
  popular: { len: 3.9, w: 1.7, speedK: 1.0, accel: 2.6 },
  sedan: { len: 4.5, w: 1.8, speedK: 1.05, accel: 2.8 },
  suv: { len: 4.5, w: 1.9, speedK: 1.05, accel: 2.7 },
  picape: { len: 5.2, w: 1.9, speedK: 1.0, accel: 2.4 },
  moto: { len: 2.0, w: 0.8, speedK: 1.1, accel: 3.4 },
  van: { len: 5.2, w: 2.0, speedK: 0.92, accel: 2.0 },
  entrega: { len: 5.6, w: 2.0, speedK: 0.88, accel: 1.8 },
  caminhao: { len: 8.5, w: 2.4, speedK: 0.78, accel: 1.2 },
  onibus: { len: 12, w: 2.5, speedK: 0.78, accel: 1.1 },
  policia: { len: 4.5, w: 1.8, speedK: 1.15, accel: 3.0 },
  ambulancia: { len: 5.6, w: 2.0, speedK: 1.12, accel: 2.6 },
  bombeiros: { len: 9, w: 2.5, speedK: 1.0, accel: 1.8 },
  lixo: { len: 8.2, w: 2.45, speedK: 0.75, accel: 1.2 }
};

export function buildVehicleGeometry(type) {
  const B = new GeoBuilder();
  BUILDERS[type](B);
  return B.build();
}
// roda com pneu, flanco, aro e raios (eixo de giro = X; raio 1, largura 1)
export function buildWheelGeometry() {
  const B = new GeoBuilder();
  const segs = 14;
  for (let i = 0; i < segs; i++) {
    const a0 = i / segs * Math.PI * 2, a1 = (i + 1) / segs * Math.PI * 2;
    const p = (a, r, x) => [x, Math.sin(a) * r, Math.cos(a) * r];
    B.quad(p(a0, 1, -0.5), p(a1, 1, -0.5), p(a1, 1, 0.5), p(a0, 1, 0.5), i % 2 ? '#1a1a1b' : '#222224'); // banda com sulcos
    for (const x of [-0.5, 0.5]) {
      const s = x > 0 ? 1 : -1;
      const ring = (r0, r1, col) => s > 0 ? B.quad(p(a0, r0, x), p(a0, r1, x), p(a1, r1, x), p(a1, r0, x), col) : B.quad(p(a1, r0, x), p(a1, r1, x), p(a0, r1, x), p(a0, r0, x), col);
      ring(0.66, 1, '#262628'); // flanco
      ring(0.18, 0.66, i % 3 === 0 ? '#c9ced4' : '#5c6268'); // aro com raios (marca a rotação)
      ring(0, 0.18, '#d8dce0'); // cubo
    }
  }
  return B.build();
}
