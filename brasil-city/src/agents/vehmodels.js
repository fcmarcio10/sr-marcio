// Modelos 3D dos veículos (carro popular, sedã, SUV, picape, moto, van, caminhão, ônibus, viaturas...).
// A carroceria é branca no modelo e ganha cor por instância.
import { GeoBuilder } from '../engine/geobuilder.js';

const GL = '#2b3440', WH = '#1c1c1e', LT = '#f0f0e8', TL = '#b0202a', BODY = '#ffffff', CH = '#9aa0a6', DK = '#3a3d42';

function wheels(B, w, l, r = 0.32, y = 0.32, inset = 0.62) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    B.box(sx * (w / 2 - 0.05), y - r, sz * (l / 2 - inset), 0.22, r * 2, r * 2, WH);
  }
}
function lights(B, w, l, y) {
  B.box(-w / 2 + 0.25, y, l / 2 + 0.01, 0.32, 0.14, 0.04, LT);
  B.box(w / 2 - 0.25, y, l / 2 + 0.01, 0.32, 0.14, 0.04, LT);
  B.box(-w / 2 + 0.22, y, -l / 2 - 0.01, 0.28, 0.14, 0.04, TL);
  B.box(w / 2 - 0.22, y, -l / 2 - 0.01, 0.28, 0.14, 0.04, TL);
}

// Frente do veículo aponta para +z
const BUILDERS = {
  popular(B) { // hatch popular
    const w = 1.66, l = 3.85;
    B.box(0, 0.32, 0, w, 0.62, l, BODY);
    B.box(0, 0.94, -0.25, w * 0.94, 0.52, 2.2, BODY, { sides: { f: GL, b: GL, l: GL, r: GL } });
    wheels(B, w, l); lights(B, w, l, 0.62);
  },
  sedan(B) {
    const w = 1.76, l = 4.5;
    B.box(0, 0.32, 0, w, 0.6, l, BODY);
    B.box(0, 0.92, -0.15, w * 0.92, 0.5, 2.2, BODY, { sides: { f: GL, b: GL, l: GL, r: GL } });
    wheels(B, w, l, 0.32, 0.32, 0.8); lights(B, w, l, 0.62);
  },
  suv(B) {
    const w = 1.86, l = 4.5;
    B.box(0, 0.42, 0, w, 0.78, l, BODY);
    B.box(0, 1.2, -0.3, w * 0.95, 0.62, 2.9, BODY, { sides: { f: GL, b: GL, l: GL, r: GL } });
    B.box(0, 1.84, -0.3, w * 0.8, 0.06, 2.4, DK);
    wheels(B, w, l, 0.38, 0.38, 0.8); lights(B, w, l, 0.82);
  },
  picape(B) {
    const w = 1.85, l = 5.2;
    B.box(0, 0.42, 0, w, 0.72, l, BODY);
    B.box(0, 1.14, 0.75, w * 0.95, 0.62, 1.9, BODY, { sides: { f: GL, b: GL, l: GL, r: GL } });
    B.box(0, 1.14, -1.45, w * 0.95, 0.05, 2.2, DK);
    for (const sx of [-1, 1]) B.box(sx * (w / 2 - 0.05), 1.14, -1.45, 0.08, 0.28, 2.2, BODY);
    wheels(B, w, l, 0.38, 0.38, 0.95); lights(B, w, l, 0.82);
  },
  moto(B) {
    B.box(0, 0.3, 0, 0.32, 0.5, 1.9, BODY);
    B.box(0, 0.25, 0.75, 0.12, 0.5, 0.5, WH); B.box(0, 0.25, -0.75, 0.12, 0.5, 0.5, WH);
    B.box(0, 0.8, -0.1, 0.36, 0.5, 0.45, '#2a3a8a');
    B.box(0, 1.25, -0.1, 0.26, 0.26, 0.26, '#d8d8d8');
  },
  van(B) {
    const w = 1.95, l = 5.2;
    B.box(0, 0.38, 0, w, 1.75, l, BODY, { sides: { f: GL } });
    B.box(0, 1.35, 1.3, w * 1.01, 0.5, 1.5, BODY, { sides: { l: GL, r: GL } });
    wheels(B, w, l, 0.36, 0.36, 0.85); lights(B, w, l, 0.75);
  },
  entrega(B) {
    const w = 2.0, l = 5.6;
    B.box(0, 0.4, 1.95, w, 1.5, 1.7, BODY, { sides: { f: GL } });
    B.box(0, 0.5, -0.75, w * 1.03, 2.2, 3.7, '#eeeeee');
    wheels(B, w, l, 0.38, 0.38, 0.95); lights(B, w, l, 0.8);
  },
  caminhao(B) {
    const w = 2.4, l = 8.5;
    B.box(0, 0.6, 3.2, w, 1.9, 2.1, BODY, { sides: { f: GL } });
    B.box(0, 0.75, -1.05, w * 1.02, 2.9, 6.2, '#dcdcd6');
    B.box(0, 0.35, 0, w * 0.8, 0.3, l * 0.95, DK);
    wheels(B, w, l, 0.5, 0.5, 1.2); lights(B, w, l, 1.0);
  },
  onibus(B) {
    const w = 2.5, l = 12;
    B.box(0, 0.45, 0, w, 2.7, l, BODY, { sides: { f: GL } });
    // faixa de janelas
    B.box(0, 1.55, 0.2, w * 1.01, 1.05, l * 0.92, GL, { top: false });
    B.box(0, 3.15, 0, w * 0.9, 0.12, l * 0.7, '#cfcfcf');
    B.box(0, 2.6, l / 2 + 0.02, w * 0.6, 0.3, 0.04, '#f0b020');
    wheels(B, w, l, 0.5, 0.5, 2.0); lights(B, w, l, 0.85);
  },
  policia(B) {
    BUILDERS.sedan(B);
    B.box(0, 1.17, -0.15, 0.9, 0.14, 0.3, '#2050d0');
    B.box(-0.25, 1.18, -0.15, 0.4, 0.15, 0.31, '#d02020');
    for (const sx of [-1, 1]) B.box(sx * 0.885, 0.45, 0, 0.02, 0.35, 2.6, '#1a1a1a');
  },
  ambulancia(B) {
    const w = 2.0, l = 5.6;
    B.box(0, 0.38, 0, w, 2.1, l, BODY, { sides: { f: GL } });
    for (const sx of [-1, 1]) B.box(sx * (w / 2 + 0.01), 1.0, -0.3, 0.02, 0.3, l * 0.8, '#d02020');
    B.box(0, 2.48, 1.6, 1.2, 0.16, 0.3, '#d02020');
    wheels(B, w, l, 0.36, 0.36, 0.85); lights(B, w, l, 0.8);
  },
  bombeiros(B) {
    const w = 2.5, l = 9;
    B.box(0, 0.55, 0, w, 2.6, l, BODY, { sides: { f: GL } });
    B.box(0, 3.15, -0.5, w * 0.6, 0.25, l * 0.7, '#c8c8c8');
    B.box(0, 3.4, 3.2, 1.4, 0.16, 0.3, '#2050d0');
    wheels(B, w, l, 0.52, 0.52, 1.6); lights(B, w, l, 1.0);
  },
  lixo(B) {
    const w = 2.45, l = 8.2;
    B.box(0, 0.6, 3.0, w, 2.0, 2.0, BODY, { sides: { f: GL } });
    B.box(0, 0.7, -1.0, w * 1.02, 2.8, 5.8, '#f0f0ea');
    B.box(0, 0.7, -3.95, w * 0.95, 2.4, 0.3, '#5a5d60');
    wheels(B, w, l, 0.5, 0.5, 1.2); lights(B, w, l, 1.0);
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
