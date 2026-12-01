// Miniaturas da barra de construção (linguagem de simulador urbano): silhuetas limpas em vista de
// frente com um leve volume, mesma moldura (48 x 48, chão em y = 42), mesmos tons neutros e a cor da
// categoria como destaque (currentColor). Nada de imagem externa nem emoji.
const N = { par: '#e3e7eb', parS: '#b9c2cb', tet: '#6c7783', tetS: '#545e69', vid: '#9fd2ee', vidS: '#5d9bc6', jan: '#3a4653', asf: '#4a525b', asfS: '#3b4249', fai: '#f2f2ee', ver: '#5aa548', verS: '#3f8a35', tron: '#7a5a3e', agua: '#4aa8d8', aguaS: '#2f86b8', ter: '#b08b5e', ama: '#f2c230', ver2: '#d84a3f', met: '#9aa3ad', metS: '#727c87' };
const svg = (corpo) => `<svg class="mini" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg"><ellipse cx="24" cy="43.2" rx="19" ry="2.2" fill="#000" opacity=".28"/>${corpo}</svg>`;
const r = (x, y, w, h, f, rx = 0, x2 = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}" ${x2}/>`;
const p = (pts, f, x2 = '') => `<polygon points="${pts}" fill="${f}" ${x2}/>`;
const c = (x, y, rr, f, x2 = '') => `<circle cx="${x}" cy="${y}" r="${rr}" fill="${f}" ${x2}/>`;
const l = (x1, y1, x2, y2, s, w = 1.4, x3 = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${s}" stroke-width="${w}" stroke-linecap="round" ${x3}/>`;
const A = 'currentColor';
// prédio de frente com lateral sombreada (profundidade 3) e janelas em grade
function predio(x, y, w, h, o = {}) {
  const top = y, base = 42, d = o.d ?? 3;
  let s = r(x, top, w, base - top, o.par || N.par) + p(`${x + w},${top} ${x + w + d},${top - d} ${x + w + d},${base - d * 0.4} ${x + w},${base}`, o.parS || N.parS) + p(`${x},${top} ${x + d},${top - d} ${x + w + d},${top - d} ${x + w},${top}`, o.tet || N.tet);
  const [cols, rows] = o.jan || [0, 0];
  if (cols) {
    const gw = (w - 3) / cols, gh = Math.min(5, (base - top - (o.porta ? 8 : 3)) / rows);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) s += r(x + 2 + i * gw, top + 2.5 + j * gh, gw - 1.4, gh - 1.6, o.vid ? N.vid : N.jan, 0.3);
  }
  if (o.porta) s += r(x + w / 2 - 2, base - 6, 4, 6, o.porta === true ? N.jan : o.porta);
  if (o.faixa) s += r(x, top + 0.6, w, 1.6, A);
  return s;
}
function telhado(x, y, w, h, f = '#b85a3a', fs = '#94452b') { return p(`${x - 1.5},${y} ${x + w / 2},${y - h} ${x + w + 1.5},${y}`, f) + p(`${x + w / 2},${y - h} ${x + w + 1.5},${y} ${x + w + 4},${y - 2.5} ${x + w / 2 + 3},${y - h - 2.5}`, fs); }
function arvore(x, y, s = 1, f = N.ver, fs = N.verS) { return r(x - 0.9 * s, y - 4 * s, 1.8 * s, 4 * s, N.tron) + c(x, y - 7 * s, 4.6 * s, fs) + c(x - 1.1 * s, y - 7.9 * s, 3.6 * s, f); }
function ruaPersp(cor = N.asf, larg = 1, meio = 'tracejado') {
  const a = 12 - 4 * larg, b = 36 + 4 * larg;
  let s = p(`${22 - 3 * larg},8 ${26 + 3 * larg},8 ${b},42 ${a},42`, cor);
  if (meio === 'tracejado') s += [12, 20, 29].map((y) => p(`23.6,${y} 24.4,${y} 24.6,${y + 4.5} 23.4,${y + 4.5}`, N.fai)).join('');
  return s;
}
const BOLT = (x, y, s = 1) => p(`${x + 1.5 * s},${y} ${x - 2.5 * s},${y + 6 * s} ${x},${y + 6 * s} ${x - 1.5 * s},${y + 11 * s} ${x + 3 * s},${y + 4.5 * s} ${x + 0.5 * s},${y + 4.5 * s}`, A);
const GOTA = (x, y, s = 1, f = A) => `<path d="M${x} ${y}c${2.8 * s} ${3.4 * s} ${4.2 * s} ${5.6 * s} ${4.2 * s} ${7.6 * s}a${4.2 * s} ${4.2 * s} 0 0 1 ${-8.4 * s} 0c0 ${-2 * s} ${1.4 * s} ${-4.2 * s} ${4.2 * s} ${-7.6 * s}z" fill="${f}"/>`;
const CRUZ = (x, y, s, f) => r(x - s / 2, y - s * 1.5, s, s * 3, f) + r(x - s * 1.5, y - s / 2, s * 3, s, f);
const caminhao = (x, y, cor = A, bau = N.par) => r(x, y, 13, 7, bau, 1) + r(x + 13.5, y + 2, 5.5, 5, cor, 1) + r(x + 15, y + 2.8, 3, 2, N.vid) + c(x + 3.5, y + 7.5, 1.8, '#222') + c(x + 10, y + 7.5, 1.8, '#222') + c(x + 16, y + 7.5, 1.8, '#222');

export const D = {
  // ---------- ruas ----------
  rua: () => svg(p('4,42 44,42 30,8 18,8', N.parS) + ruaPersp(N.asf, 1)),
  coletora: () => svg(p('2,42 46,42 31,8 17,8', N.parS) + ruaPersp(N.asf, 1.45, 'nenhum') + p('22.9,8 23.6,8 23.2,42 21.4,42', N.ama) + p('24.4,8 25.1,8 26.6,42 24.8,42', N.ama) + [14, 26].map((y) => l(16 - (y - 8) * 0.12, y, 15.4 - (y - 8) * 0.12 - 0.6, y + 5, N.fai, 0.9) + l(32 + (y - 8) * 0.12, y, 32.6 + (y - 8) * 0.12 + 0.6, y + 5, N.fai, 0.9)).join('')),
  avenida: () => svg(p('1,42 47,42 32,8 16,8', N.parS) + p('3,42 21.5,42 23.3,8 18,8', N.asf) + p('26.5,42 45,42 30,8 24.7,8', N.asf) + p('21.5,42 26.5,42 24.7,8 23.3,8', N.ver) + [14, 24, 33].map((y) => l(14 - (y - 8) * 0.03, y, 14.6, y + 4, N.fai, 0.8) + l(33 + (y - 8) * 0.03, y, 33.4, y + 4, N.fai, 0.8)).join('')),
  grande: () => svg(p('0,42 48,42 33,8 15,8', N.parS) + p('2,42 20,42 23,8 17,8', N.asf) + p('28,42 46,42 31,8 25,8', N.asf) + p('20,42 28,42 25,8 23,8', N.ver) + arvore(24, 24, 0.55) + arvore(24, 36, 0.7)),
  rodovia: () => svg(ruaPersp(N.asfS, 1.5) + p('10,42 12,42 21.2,8 20.6,8', N.fai) + p('36,42 38,42 27.4,8 26.8,8', N.fai) + `<path d="M31 9h12v7c0 4-3 6.5-6 8-3-1.5-6-4-6-8z" fill="${A}" stroke="#fff" stroke-width="1.2"/>` + r(33.5, 12, 7, 1.4, '#fff')),
  estrada: () => svg(`<path d="M7 42C14 30 30 26 33 8h7C37 28 22 34 19 42z" fill="${N.ter}"/><path d="M10 42C17 31 31 26 34.5 8h3.5C35 27 20 33 15.5 42z" fill="#8c8e8f"/>` + l(13, 41, 16, 36.5, N.fai, 0.8) + l(25, 29, 29, 25, N.fai, 0.8) + l(34, 17, 35.5, 12, N.fai, 0.8) + arvore(40, 34, 0.7) + arvore(9, 24, 0.6)),
  ponte: () => svg(`<path d="M2 38c6-2 10 2 16 0s10 2 16 0 10 2 12 0v4H2z" fill="${N.agua}"/>` + `<path d="M4 33c6-12 34-12 40 0" fill="none" stroke="${A}" stroke-width="2.4"/>` + r(3, 22, 42, 3.2, N.asf) + r(3, 25.2, 42, 1.4, N.parS) + [10, 17, 24, 31, 38].map((x) => l(x, 25.5, x, 30 - Math.abs(24 - x) * 0.25, A, 1.2)).join('') + r(6, 26, 3, 15, N.parS) + r(39, 26, 3, 15, N.parS)),
  rotatoria: () => svg(r(19, 4, 10, 38, N.asf) + r(4, 18, 40, 10, N.asf) + c(24, 23, 11.5, N.asf) + c(24, 23, 6, N.ver) + c(24, 23, 6, 'none', `stroke="${N.fai}" stroke-width="1"`) + `<path d="M31.5 16.5a10 10 0 0 1 2.6 4.2" fill="none" stroke="${A}" stroke-width="1.8"/>` + p('35.4,19.6 34.6,23.2 32,20.8', A)),
  semaforo: () => svg(r(23, 18, 2.4, 24, N.metS) + r(18, 4, 12, 20, '#2b3138', 2.5) + c(24, 8.5, 2.4, N.ver2) + c(24, 14, 2.4, N.ama) + c(24, 19.5, 2.4, '#3ccf6a') + r(16.5, 4, 1.5, 20, A, 0.6) + r(30, 4, 1.5, 20, A, 0.6)),
  semaforoI: () => svg(r(23, 18, 2.4, 24, N.metS) + r(18, 4, 12, 20, '#2b3138', 2.5) + c(24, 8.5, 2.4, N.ver2) + c(24, 14, 2.4, N.ama) + c(24, 19.5, 2.4, '#3ccf6a') + `<path d="M34 6a8 8 0 0 1 0 12M37 3a12 12 0 0 1 0 18" fill="none" stroke="${A}" stroke-width="1.6" stroke-linecap="round"/>`),
  pare: () => svg(r(23, 22, 2.4, 20, N.metS) + p('18.5,4 29.5,4 36,10.5 36,21.5 29.5,28 18.5,28 12,21.5 12,10.5', N.ver2, 'stroke="#fff" stroke-width="1.4"') + `<text x="24" y="19" font-family="Barlow, Arial, sans-serif" font-weight="800" font-size="7.4" fill="#fff" text-anchor="middle">PARE</text>`),
  auto: () => svg(r(19, 4, 10, 38, N.asf) + r(4, 18, 40, 10, N.asf) + [6, 11, 31, 36].map((x) => r(x, 19.5, 2.6, 7, N.fai)).join('') + `<path d="M24 34V24h8" fill="none" stroke="${A}" stroke-width="2"/>` + p('31,21 35,24 31,27', A)),
  lombada: () => svg(ruaPersp(N.asf, 1.4, 'nenhum') + `<path d="M8 32q16-8 32 0v3q-16-8-32 0z" fill="${N.ama}"/>` + [12, 18, 24, 30, 36].map((x) => p(`${x},${30.8 - Math.sin((x - 8) / 32 * Math.PI) * 4} ${x + 2.5},${30.8 - Math.sin((x - 5.5) / 32 * Math.PI) * 4} ${x + 2.5},${33.8 - Math.sin((x - 5.5) / 32 * Math.PI) * 4} ${x},${33.8 - Math.sin((x - 8) / 32 * Math.PI) * 4}`, '#222')).join('')),
  maoUnica: () => svg(ruaPersp(N.asf, 1.3, 'nenhum') + p('24,10 31,19 26.5,19 27.5,33 20.5,33 21.5,19 17,19', A)),
  // ---------- zonas ----------
  casa: () => svg(r(10, 26, 22, 16, N.par) + p('32,26 36,23 36,40 32,42', N.parS) + telhado(10, 26, 22, 10) + r(14, 30, 5, 5, N.vid) + r(23, 32, 5, 10, N.jan) + r(4, 41, 40, 1.6, A)),
  predioRes: () => svg(predio(12, 12, 20, 30, { jan: [4, 5], porta: true }) + [0, 1, 2, 3, 4].map((j) => r(12, 16.6 + j * 5, 20, 0.9, A)).join('') + r(4, 41, 40, 1.6, A)),
  torreRes: () => svg(predio(15, 4, 16, 38, { jan: [3, 7], porta: true }) + r(15, 4, 16, 1.8, A) + r(4, 41, 40, 1.6, A)),
  loja: () => svg(predio(8, 20, 30, 22, { d: 3 }) + r(10, 30, 26, 12, N.vid) + l(18.6, 30, 18.6, 42, '#fff', 0.8) + l(27.3, 30, 27.3, 42, '#fff', 0.8) + `<path d="M7 24h32l-2 5H9z" fill="${A}"/>` + [11, 17, 23, 29].map((x) => p(`${x},24 ${x + 3},24 ${x + 2.4},29 ${x - 0.4},29`, '#fff', 'opacity=".55"')).join('') + r(4, 41, 40, 1.6, A)),
  shopping: () => svg(predio(4, 18, 38, 24, { d: 3, jan: [0, 0] }) + r(6, 22, 34, 3, A) + r(6, 30, 34, 12, N.vid) + r(19, 33, 8, 9, N.vidS) + `<path d="M17 18q6-8 12 0" fill="${N.vid}"/>` + r(4, 41, 40, 1.6, A)),
  misto: () => svg(predio(12, 8, 22, 34, { jan: [4, 4] }) + r(12, 31, 22, 11, N.vid) + `<path d="M11 29h24l-1.5 3h-21z" fill="${A}"/>` + r(4, 41, 40, 1.6, A)),
  industriaZ: () => svg(r(6, 24, 32, 18, N.par) + p('6,24 6,18 14,24 14,18 22,24 22,18 30,24 30,18 38,24', N.tet) + r(32, 8, 4, 16, N.metS) + c(34, 6, 3, '#c8cdd2', 'opacity=".8"') + c(37.5, 3.5, 2.2, '#c8cdd2', 'opacity=".6"') + r(10, 32, 8, 10, A) + r(22, 32, 8, 10, A) + r(4, 41, 40, 1.6, A)),
  escritorio: () => svg(predio(13, 4, 18, 38, { jan: [3, 8], vid: true, par: N.vidS, parS: '#4b7fa6', tet: N.tetS }) + r(13, 4, 18, 2, A) + l(22, 4, 22, 42, '#cfe6f5', 0.6) + r(4, 41, 40, 1.6, A)),
  areaPublica: () => svg(r(4, 37, 40, 5, '#c9c2b1') + arvore(14, 37, 1) + arvore(34, 37, 0.85) + r(20, 33, 9, 1.6, A) + r(20.5, 34.6, 1.2, 2.6, N.metS) + r(27.3, 34.6, 1.2, 2.6, N.metS) + r(20, 30.4, 9, 1.2, A)),
  removerZona: () => svg(r(6, 8, 16, 16, '#5fc46a', 1.5, 'opacity=".75"') + r(26, 8, 16, 16, '#4a8fe0', 1.5, 'opacity=".75"') + r(6, 26, 16, 16, '#e0b030', 1.5, 'opacity=".75"') + r(26, 26, 16, 16, '#8d6ad8', 1.5, 'opacity=".35"') + l(28, 28, 40, 40, '#ff5a50', 2.6) + l(40, 28, 28, 40, '#ff5a50', 2.6)),
  // ---------- energia ----------
  termo: () => svg(`<path d="M8 42c2-10 2-18-1-26h14c-3 8-3 16-1 26z" fill="${N.par}"/><path d="M17 16h4c-3 8-3 16-1 26h-4c-2-10-2-18 1-26z" fill="${N.parS}"/>` + predio(24, 24, 16, 18, { jan: [3, 2] }) + r(36, 6, 3.4, 18, N.metS) + r(36, 9, 3.4, 1.6, N.ver2) + c(37.7, 4, 3, '#cfd3d8', 'opacity=".8"') + c(8, 12, 3.2, '#e6e9ec', 'opacity=".8"') + c(13, 9, 4, '#e6e9ec', 'opacity=".7"') + BOLT(30, 27, 0.9)),
  solar: () => svg([0, 1, 2].map((k) => p(`${4 + k * 14},${32 - k * 0} ${16 + k * 14},${32} ${18 + k * 14},${22} ${8 + k * 14},${22}`, '#25497a', 'stroke="#9fc4ea" stroke-width=".7"') + l(11 + k * 14, 32, 11 + k * 14, 41, N.metS, 1.4)).join('') + l(6, 27, 44, 27, '#9fc4ea', 0.6) + c(38, 9, 5, A) + [0, 1, 2, 3, 4, 5, 6, 7].map((k) => { const a = k * Math.PI / 4; return l(38 + Math.cos(a) * 7, 9 + Math.sin(a) * 7, 38 + Math.cos(a) * 9, 9 + Math.sin(a) * 9, A, 1.3); }).join('')),
  eolica: () => svg(p('22.6,42 25.4,42 24.6,14 23.4,14', N.par) + c(24, 13, 2, N.parS) + `<g fill="${N.par}"><path d="M24 13l-1.2-11 2.4 0z"/><path d="M24 13l10.5 5.5-1.2 2z" /><path d="M24 13l-9.3 7.5-1.2-2z"/></g>` + c(24, 13, 1.3, A) + r(18, 40, 12, 2, A)),
  hidro: () => svg(p('4,14 30,14 34,42 4,42', '#bdbab2') + p('30,14 34,14 38,42 34,42', '#9c998f') + `<path d="M34 24c3 2 6 1 10 3v15h-6z" fill="${N.agua}"/>` + r(4, 10, 30, 4, N.parS) + r(6, 18, 22, 8, N.agua, 0, 'opacity=".55"') + [10, 16, 22].map((x) => r(x, 28, 3, 14, N.metS)).join('') + BOLT(16, 29, 0.85)),
  // ---------- água ----------
  captacao: () => svg(`<path d="M2 36c5-2 9 2 14 0s9 2 14 0 9 2 16 0v6H2z" fill="${N.agua}"/>` + predio(22, 20, 18, 16, { jan: [2, 1], d: 3 }) + r(10, 28, 14, 3, N.metS) + r(10, 28, 3, 10, N.metS) + GOTA(31, 6, 1, A)),
  poco: () => svg(p('10,42 16,10 22,42', 'none', `stroke="${N.metS}" stroke-width="1.6"`) + l(11.5, 34, 20.5, 34, N.metS, 1.2) + l(13, 24, 19, 24, N.metS, 1.2) + r(14.5, 7, 3, 3, N.metS) + r(24, 24, 16, 18, N.par) + `<path d="M24 24q8-6 16 0z" fill="${N.parS}"/>` + r(24, 30, 16, 2, A) + GOTA(32, 33, 0.7, A)),
  eta: () => svg(`<ellipse cx="13" cy="33" rx="10" ry="4" fill="${N.parS}"/><ellipse cx="13" cy="31" rx="9" ry="3.2" fill="${N.agua}"/>` + r(3, 31, 20, 9, N.par) + `<ellipse cx="13" cy="31" rx="10" ry="3.6" fill="none" stroke="${N.parS}"/>` + predio(26, 18, 16, 24, { jan: [3, 2], porta: true }) + GOTA(34, 4, 0.9, A) + r(3, 36, 20, 1.4, A)),
  ete: () => svg(`<ellipse cx="13" cy="31" rx="9" ry="3.2" fill="#7f9a5a"/>` + r(3, 31, 20, 9, N.par) + `<ellipse cx="13" cy="31" rx="10" ry="3.6" fill="none" stroke="${N.parS}"/>` + predio(26, 20, 16, 22, { jan: [3, 2], porta: true }) + `<path d="M30 6a5 5 0 1 1 8 4" fill="none" stroke="${A}" stroke-width="2"/>` + p('37,12 41,9 37,7', A) + r(3, 36, 20, 1.4, A)),
  reservatorio: () => svg(l(17, 42, 19, 22, N.metS, 1.8) + l(31, 42, 29, 22, N.metS, 1.8) + l(18, 34, 30, 28, N.metS, 1) + l(30, 34, 18, 28, N.metS, 1) + `<path d="M14 12h20v8c0 3-4 4-10 4s-10-1-10-4z" fill="${N.par}"/><ellipse cx="24" cy="12" rx="10" ry="3" fill="${N.parS}"/>` + r(14, 16, 20, 2.4, A) + GOTA(24, 30, 0.6, A)),
  bomba: () => svg(predio(6, 22, 20, 20, { jan: [2, 1], porta: true }) + r(26, 30, 18, 4, N.aguaS) + c(26, 32, 4, N.metS) + c(26, 32, 2, A) + r(40, 26, 4, 16, N.aguaS) + GOTA(36, 8, 0.9, A)),
  // ---------- saúde ----------
  ubs: () => svg(predio(8, 22, 30, 20, { jan: [4, 1], porta: '#b9dff0' }) + r(8, 22, 30, 2, A) + c(23, 13, 7, '#fff') + CRUZ(23, 13, 3.2, A)),
  clinica: () => svg(predio(10, 14, 26, 28, { jan: [4, 3], porta: '#b9dff0' }) + r(10, 14, 26, 2, A) + c(38, 8, 6, '#fff') + CRUZ(38, 8, 2.8, A)),
  hospital: () => svg(predio(4, 20, 14, 22, { jan: [2, 3] }) + predio(18, 6, 18, 36, { jan: [3, 5], porta: '#b9dff0' }) + r(18, 6, 18, 2, A) + r(22, 9, 10, 10, '#fff', 1.5) + CRUZ(27, 14, 2.4, A) + c(41, 38, 3.4, A) + `<text x="41" y="40.3" font-family="Barlow, Arial" font-weight="800" font-size="5.6" fill="#fff" text-anchor="middle">H</text>`),
  // ---------- polícia ----------
  delegacia: () => svg(predio(8, 18, 30, 24, { jan: [4, 2], porta: true }) + r(8, 18, 30, 3, A) + `<path d="M23 3l6 2.4v5.2c0 4-3 6.4-6 7.6-3-1.2-6-3.6-6-7.6V5.4z" fill="${A}" stroke="#fff" stroke-width="1"/>` + p('23,6.4 24.2,9 27,9.2 24.8,11 25.6,13.7 23,12.2 20.4,13.7 21.2,11 19,9.2 21.8,9', '#fff')),
  batalhao: () => svg(predio(4, 16, 38, 26, { jan: [6, 3], porta: true }) + r(4, 16, 38, 3, A) + r(19, 6, 2, 10, N.metS) + r(21, 6, 8, 5, A) + `<path d="M36 26l4 1.6v3.4c0 2.6-2 4.2-4 5-2-.8-4-2.4-4-5v-3.4z" fill="${A}" stroke="#fff" stroke-width=".8"/>`),
  // ---------- bombeiros ----------
  bombeiros: () => svg(predio(4, 18, 30, 24, { d: 3 }) + r(4, 18, 30, 3, A) + [7, 20].map((x) => r(x, 27, 11, 15, A) + [0, 1, 2, 3].map((k) => r(x, 29 + k * 3.3, 11, 0.7, '#fff', 0, 'opacity=".5"')).join('')).join('') + predio(36, 6, 8, 36, { jan: [1, 6] }) + r(36, 6, 8, 2, A) + `<path d="M40 1c2 2 3 3.4 3 5a3 3 0 0 1-6 0c0-1.6 1-3 3-5z" fill="${N.ama}"/>`),
  // ---------- educação ----------
  creche: () => svg(predio(6, 22, 26, 20, { jan: [3, 1], porta: true }) + telhado(6, 22, 26, 8, A, 'rgba(0,0,0,.25)') + c(38, 30, 4, '#ffd34a') + l(38, 34, 38, 42, N.metS, 1.4) + r(35, 38, 6, 1.4, A)),
  escola: () => svg(predio(4, 20, 36, 22, { jan: [6, 2], porta: true }) + r(4, 20, 36, 2.4, A) + r(19, 12, 6, 8, N.par) + p('17.5,12 22,7 26.5,12', N.tet) + l(36, 4, 36, 20, N.metS, 1.2) + p('36,4 44,6.5 36,9', A)),
  escolaMedio: () => svg(predio(4, 12, 36, 30, { jan: [6, 4], porta: true }) + r(4, 12, 36, 2.4, A) + l(8, 4, 8, 12, N.metS, 1.2) + p('8,4 16,6.5 8,9', A)),
  faculdade: () => svg(r(4, 39, 40, 3, N.parS) + r(6, 36, 36, 3, N.par) + p('5,18 24,8 43,18', N.par) + p('5,18 24,8 43,18', 'none', `stroke="${A}" stroke-width="1.6"`) + r(7, 18, 34, 3, N.parS) + [9, 15, 21, 27, 33, 38].map((x) => r(x, 21, 2.6, 15, N.par) + r(x + 2, 21, 0.6, 15, N.parS)).join('') + c(24, 14, 2.2, A)),
  // ---------- lixo ----------
  aterro: () => svg(`<path d="M2 42c6-14 14-20 22-20s14 8 22 20z" fill="#8a7a58"/><path d="M10 42c5-9 9-13 14-13s9 4 14 13z" fill="#6f6247"/>` + caminhao(6, 31, A)),
  coleta: () => svg(r(4, 22, 22, 14, A, 2) + [8, 13, 18, 23].map((x) => r(x, 24, 1.2, 10, 'rgba(0,0,0,.25)')).join('') + r(26, 26, 12, 10, A, 2) + r(30, 27.5, 6, 4, N.vid) + c(10, 37, 3.4, '#222') + c(10, 37, 1.4, N.met) + c(32, 37, 3.4, '#222') + c(32, 37, 1.4, N.met) + r(40, 30, 6, 8, '#3d7a3a', 1) + r(39.5, 29, 7, 1.6, '#2b5a29')),
  incinerador: () => svg(predio(4, 22, 26, 20, { jan: [3, 1] }) + r(32, 6, 6, 36, N.metS) + r(32, 10, 6, 2, A) + c(35, 4, 3, '#cfd3d8', 'opacity=".7"') + `<path d="M12 36c0-4 3-5 3-9 2 2 4 4 4 8a3.5 3.5 0 0 1-7 1z" fill="${A}"/>`),
  // ---------- transporte ----------
  ponto: () => svg(r(4, 40, 40, 2, N.parS) + r(8, 14, 26, 3, A) + r(9, 17, 1.6, 23, N.metS) + r(31.4, 17, 1.6, 23, N.metS) + r(11, 19, 19, 14, N.vid, 0, 'opacity=".55"') + r(12, 33, 17, 2, '#8a6a46') + r(38, 12, 2, 28, N.metS) + c(39, 11, 4.4, A) + `<text x="39" y="13" font-family="Barlow, Arial" font-weight="800" font-size="5" fill="#fff" text-anchor="middle">P</text>`),
  linha: () => svg(`<path d="M6 36C14 36 12 14 22 14s10 20 20 20" fill="none" stroke="${A}" stroke-width="2.6" stroke-linecap="round"/>` + [[6, 36], [22, 14], [42, 34]].map(([x, y]) => c(x, y, 3.6, '#fff', `stroke="${A}" stroke-width="2"`)).join('')),
  onibus: () => svg(r(4, 14, 38, 24, A, 4) + r(6, 17, 34, 9, N.vid) + [14, 23, 32].map((x) => l(x, 17, x, 26, A, 1)).join('') + r(6, 30, 6, 6, N.vidS) + c(12, 38, 3.4, '#222') + c(34, 38, 3.4, '#222') + r(40, 28, 2, 3, N.ama)),
  terminal: () => svg(`<path d="M2 20q22-12 44 0v3H2z" fill="${A}"/>` + r(5, 23, 1.8, 19, N.metS) + r(41, 23, 1.8, 19, N.metS) + r(10, 28, 28, 12, '#fff', 2.5) + r(12, 30, 24, 4.5, N.vid) + c(16, 40, 2.2, '#222') + c(32, 40, 2.2, '#222')),
  estacionamento: () => svg(r(4, 26, 40, 16, N.asf) + [10, 20, 30].map((x) => l(x, 26, x, 42, N.fai, 0.9)).join('') + r(12, 31, 6.5, 9, '#4a8fe0', 1.5) + r(22, 31, 6.5, 9, '#d8433f', 1.5) + r(32, 4, 12, 12, A, 2) + `<text x="38" y="13.4" font-family="Barlow, Arial" font-weight="800" font-size="9.5" fill="#fff" text-anchor="middle">P</text>` + r(37.2, 16, 1.6, 10, N.metS)),
  // ---------- outros serviços ----------
  prefeitura: () => svg(predio(4, 22, 40, 20, { jan: [7, 2], porta: true }) + r(16, 14, 16, 8, N.par) + `<path d="M17 14a7 7 0 0 1 14 0z" fill="${A}"/>` + l(24, 3, 24, 7, N.metS, 1.2) + p('24,3 30,4.5 24,6', '#3a9a4a') + r(4, 22, 40, 2, A)),
  civico: () => svg(r(4, 39, 40, 3, N.parS) + p('6,16 24,7 42,16', A) + r(7, 16, 34, 3, N.parS) + [10, 17, 24, 31, 37].map((x) => r(x, 19, 2.6, 20, N.par)).join('')),
  ginasio: () => svg(`<path d="M3 42V26q21-18 42 0v16z" fill="${N.par}"/><path d="M3 26q21-18 42 0" fill="none" stroke="${A}" stroke-width="2.2"/>` + r(18, 32, 12, 10, N.vid) + r(6, 30, 8, 3, N.parS) + r(34, 30, 8, 3, N.parS)),
  biblioteca: () => svg(predio(6, 18, 32, 24, { jan: [0, 0], porta: true }) + r(6, 18, 32, 2, A) + [9, 13, 17].map((x, k) => r(x, 24, 3, 10, ['#c0392b', '#2e86c1', '#e6b520'][k], 0.5)).join('') + r(28, 24, 3, 10, '#27ae60', 0.5) + r(32, 25, 3, 9, '#8e44ad', 0.5, 'transform="rotate(10 33 30)"')),
  // ---------- paisagismo ----------
  arvore: () => svg(arvore(24, 42, 2.1)),
  mata: () => svg(arvore(12, 42, 1.4, '#3f8a35', '#2f6b28') + arvore(36, 42, 1.5, '#3f8a35', '#2f6b28') + arvore(24, 42, 1.9)),
  arbusto: () => svg(c(14, 36, 6, N.verS) + c(26, 35, 8, N.ver) + c(36, 37, 5, N.verS) + [[22, 31], [28, 34], [17, 35], [33, 33]].map(([x, y]) => c(x, y, 1.4, ['#ff7aa8', '#ffd34a', '#fff', '#c88aff'][(x + y) % 4])).join('')),
  terreno: () => svg(`<path d="M2 42l12-16 8 7 10-17 14 26z" fill="#8a7a58"/><path d="M22 33l10-17 4 7-6 4z" fill="#a08e66"/>` + p('8,8 12,4 16,8 13.4,8 13.4,14 10.6,14 10.6,8', A)),
  aplainar: () => svg(r(4, 30, 40, 12, N.ver) + r(4, 30, 40, 2.5, '#7cc36a') + p('8,24 40,24 40,26 8,26', A) + p('36,20 42,25 36,30', A) + p('12,20 6,25 12,30', A)),
  praca: () => svg(`<ellipse cx="24" cy="35" rx="20" ry="7" fill="#d9d2c2"/>` + `<ellipse cx="24" cy="34" rx="5" ry="2" fill="${N.agua}"/>` + arvore(9, 34, 0.9) + arvore(39, 34, 0.9) + r(18, 22, 12, 1.6, A) + r(18.5, 23.6, 1.2, 3, N.metS) + r(28.3, 23.6, 1.2, 3, N.metS)),
  coreto: () => svg(r(8, 38, 32, 4, '#d9d2c2') + p('8,20 24,10 40,20', A) + [11, 19, 29, 37].map((x) => r(x, 20, 1.8, 18, '#fff')).join('') + r(9, 30, 30, 1.4, '#fff')),
  parque: () => svg(`<ellipse cx="24" cy="36" rx="22" ry="7" fill="${N.ver}"/><ellipse cx="18" cy="37" rx="7" ry="2.5" fill="${N.agua}"/>` + arvore(34, 36, 1.2) + arvore(10, 34, 0.9) + arvore(42, 38, 0.7) + `<path d="M24 42c2-4 6-5 10-4" fill="none" stroke="#e6dcc4" stroke-width="1.6"/>`),
  quadra: () => svg(p('4,42 44,42 38,22 10,22', '#3a8fd0') + p('4,42 44,42 38,22 10,22', 'none', 'stroke="#fff" stroke-width="1.2"') + l(7, 32, 41, 32, '#fff', 1) + `<ellipse cx="24" cy="32" rx="4" ry="2" fill="none" stroke="#fff"/>` + r(4, 18, 40, 1.4, A)),
  campo: () => svg(p('2,42 46,42 39,20 9,20', N.ver) + p('2,42 46,42 39,20 9,20', 'none', 'stroke="#fff" stroke-width="1.2"') + l(5.5, 31, 42.5, 31, '#fff', 1) + r(19, 17, 10, 4, 'none', 0, 'stroke="#fff" stroke-width="1.2"') + c(30, 36, 1.8, '#fff') + r(6, 14, 36, 1.4, A)),
  academia: () => svg(r(4, 40, 40, 2, '#d9d2c2') + l(10, 40, 10, 18, N.metS, 2) + l(38, 40, 38, 18, N.metS, 2) + l(10, 18, 38, 18, A, 2.2) + r(15, 26, 18, 2.4, A) + r(13, 23, 2.6, 8, N.jan) + r(32.4, 23, 2.6, 8, N.jan)),
  decor: () => svg(r(14, 38, 20, 4, N.parS) + r(17, 32, 14, 6, N.par) + `<path d="M24 32c0-8-6-10-6-16M24 32c0-8 6-10 6-16" fill="none" stroke="${N.agua}" stroke-width="1.6"/>` + c(24, 12, 3, N.agua) + r(22.6, 15, 2.8, 17, A)),
  // ---------- agricultura e indústria ----------
  fazenda: (lav = '#c9a94a', sulco = '#9a7a2a') => svg(p('2,42 22,42 18,30 6,30', lav) + [4, 8, 12, 16].map((x, k) => l(x + 1, 42, x + 2.4 + k * 0.4, 30, sulco, 0.8)).join('') + r(24, 26, 16, 16, A) + p('22,26 32,17 42,26', '#8a2f22') + r(29, 33, 6, 9, '#fff', 0, 'opacity=".85"') + l(29, 33, 35, 42, A, 1) + l(35, 33, 29, 42, A, 1) + r(42, 18, 4, 24, N.par) + `<ellipse cx="44" cy="18" rx="2" ry="1.2" fill="${N.parS}"/>`),
  fazendaSoja: () => D.fazenda('#7fae3a', '#557a24'), fazendaMilho: () => D.fazenda('#e0c24a', '#7a9a2a'), fazendaTrigo: () => D.fazenda('#e8c86a', '#b08a2a'), fazendaCana: () => D.fazenda('#4f9a3a', '#2f6b28'), fazendaHorta: () => D.fazenda('#5aa548', '#c0392b'),
  plantacao: () => svg(p('2,42 46,42 38,18 10,18', '#7a5636') + [0, 1, 2, 3, 4, 5].map((k) => { const y = 21 + k * 3.6, w = 28 + k * 2.6; return `<path d="M${24 - w / 2} ${y} h${w}" stroke="${A}" stroke-width="2.2" stroke-linecap="round"/>`; }).join('')),
  silo: () => svg([8, 20].map((x) => r(x, 12, 10, 30, '#d4d6d4') + `<path d="M${x} 12q5-6 10 0z" fill="#b9bcba"/>` + [18, 24, 30, 36].map((y) => r(x, y, 10, 0.7, '#a9acaa')).join('')).join('') + r(32, 4, 4, 38, N.metS) + l(34, 6, 23, 12, N.metS, 1.2) + l(34, 6, 13, 12, N.metS, 1.2) + r(8, 22, 22, 2, A)),
  armazem: () => svg(`<path d="M4 42V24q20-14 40 0v18z" fill="${N.par}"/><path d="M4 24q20-14 40 0" fill="none" stroke="${N.tet}" stroke-width="2.2"/>` + r(16, 30, 16, 12, N.metS) + [32, 35, 38].map((y) => r(16, y, 16, 0.7, '#5b636c')).join('') + r(4, 24, 40, 1.6, A)),
  madeireira: () => svg(arvore(36, 30, 1.2, '#4f8a3a') + arvore(42, 32, 0.9, '#4f8a3a') + [0, 1, 2].map((j) => [0, 1, 2 - j].map((k) => c(8 + k * 6 + j * 3, 38 - j * 5, 2.8, '#a8794a') + c(8 + k * 6 + j * 3, 38 - j * 5, 1.4, '#d6b07a')).join('')).join('') + r(4, 41, 30, 1.6, A)),
  pedreira: () => svg(`<path d="M2 42l6-12h10l4-8h12l4 8h8v12z" fill="#9d988c"/><path d="M8 30h10l4-8h12l4 8" fill="none" stroke="#7a766c" stroke-width="1.4"/>` + r(24, 32, 12, 6, A, 1) + r(32, 28, 5, 5, A) + l(27, 32, 18, 24, N.metS, 1.6) + p('18,24 13,26 16,30', N.metS) + c(26, 39, 2, '#222') + c(34, 39, 2, '#222')),
  areal: () => svg(`<path d="M2 42c4-12 10-16 16-16s12 6 14 16z" fill="#e2cf9e"/><path d="M22 42c3-8 7-11 12-11s9 5 12 11z" fill="#d4bf8a"/>` + l(36, 40, 22, 22, N.metS, 2.2) + r(20, 18, 6, 6, A)),
  mina: () => svg(`<path d="M2 42c6-6 14-8 22-8s14 2 22 8z" fill="#6a4a3a"/>` + p('14,34 20,8 26,34', 'none', `stroke="${N.metS}" stroke-width="1.8"`) + l(16, 26, 24, 26, N.metS, 1.2) + l(17.5, 18, 22.5, 18, N.metS, 1.2) + c(20, 8, 3, A) + r(28, 26, 14, 10, N.par) + r(28, 26, 14, 2, A)),
  petroleo: () => svg(r(4, 40, 40, 2, '#8f8466') + p('14,40 20,22 26,40', 'none', `stroke="${N.metS}" stroke-width="1.8"`) + `<path d="M6 20l28-6" stroke="${A}" stroke-width="3" stroke-linecap="round"/>` + `<path d="M4 16a4 4 0 0 0 0 8z" fill="${A}"/>` + l(32, 14, 32, 40, '#222', 1) + c(20, 22, 1.6, '#222') + r(36, 28, 8, 12, N.par, 1)),
  fabrica: () => svg(r(4, 24, 30, 18, N.par) + p('4,24 4,16 11.5,24 11.5,16 19,24 19,16 26.5,24 26.5,16 34,24', N.tet) + [8, 15.5, 23, 30.5].map((x) => r(x - 2, 18.5, 3, 3.5, N.vid)).join('') + r(36, 6, 5, 36, N.metS) + r(36, 10, 5, 2, A) + c(38.5, 4, 3, '#cfd3d8', 'opacity=".75"') + r(8, 32, 10, 10, A) + r(22, 32, 8, 6, N.jan)),
  alimenticia: () => svg(r(4, 24, 26, 18, N.par) + telhado(4, 24, 26, 6, N.tet, N.tetS) + [32, 39].map((x) => r(x, 10, 6, 32, '#e4e4de') + `<path d="M${x} 10q3-4 6 0z" fill="#c8c8c0"/>`).join('') + r(8, 32, 8, 10, A) + r(19, 30, 8, 5, N.vid) + r(4, 24, 26, 1.6, A)),
  siderurgica: () => svg(r(4, 26, 24, 16, '#9c9a94') + p('4,26 10,20 16,26 22,20 28,26', N.tetS) + `<path d="M31 42V20c0-4 3-6 5-6s5 2 5 6v22z" fill="#5a4a42"/>` + r(31, 24, 10, 2, A) + `<path d="M41 22c3 0 4 2 4 5" stroke="${N.metS}" stroke-width="2" fill="none"/>` + c(36, 9, 3.5, '#cfd3d8', 'opacity=".7"') + `<path d="M10 40c0-3 2-4 2-7 2 2 3 3 3 6a2.5 2.5 0 0 1-5 1z" fill="${A}"/>`),
  refinaria: () => svg([6, 16].map((x) => `<ellipse cx="${x + 4}" cy="30" rx="5" ry="1.6" fill="#d8d6d0"/>` + r(x - 1, 30, 10, 12, '#e8e6e0') + `<ellipse cx="${x + 4}" cy="30" rx="5" ry="1.6" fill="none" stroke="#c0bdb5"/>`).join('') + [28, 34, 40].map((x, k) => r(x, 8 + k * 4, 4, 34 - k * 4, '#c8c6c0') + [16, 22, 28, 34].map((y) => r(x - 0.5, y, 5, 0.8, A)).join('')).join('') + `<path d="M44 6c1.6 2 2.4 3 2.4 4.4a2.4 2.4 0 0 1-4.8 0c0-1.4.8-2.4 2.4-4.4z" fill="${N.ama}"/>` + l(44, 10, 44, 42, N.metS, 1.2)),
  cimento: () => svg(r(4, 26, 22, 16, '#cfccc4') + r(4, 26, 22, 2, A) + [28, 35].map((x) => r(x, 10, 6, 32, '#cfcbc0') + `<path d="M${x} 10q3-4 6 0z" fill="#b8b4aa"/>`).join('') + `<path d="M6 24l18-8" stroke="#8a857a" stroke-width="4.4" stroke-linecap="round"/>` + r(42, 14, 3, 28, N.metS)),
  logistica: () => svg(r(4, 18, 40, 24, N.par) + r(4, 18, 40, 3, N.tet) + [8, 18, 28, 38].map((x) => r(x - 2, 28, 7, 14, N.metS) + [31, 34, 37].map((y) => r(x - 2, y, 7, 0.6, '#5b636c')).join('')).join('') + r(4, 21, 40, 1.6, A) + caminhao(2, 32, A)),
  // ---------- demolição ----------
  trator: () => svg(r(2, 30, 6, 11, '#8a8f96') + p('2,29 8,29 9,41 2,41', '#a9aeb5') + r(8, 33, 4, 2, N.metS) + r(11, 24, 22, 10, '#f2c230', 1.5) + r(18, 14, 11, 10, '#f2c230', 1) + r(20, 16, 7, 6, N.vid) + r(30, 20, 2, 5, '#3a3f45') + r(9, 34, 30, 8, '#2a2d31', 4) + [13, 19, 25, 31, 36].map((x) => c(x, 38, 1.8, '#8a8f96')).join('') + r(11, 24, 22, 1.6, '#c9980f')),
  // ---------- categorias (barra de baixo) ----------
  catRuas: () => svg(p('4,42 44,42 30,6 18,6', N.parS) + ruaPersp(N.asf, 1.1) + p('7,42 9.5,42 19.5,6 18.8,6', A) + p('38.5,42 41,42 29.2,6 28.5,6', A)),
  catZonas: () => svg(r(4, 22, 12, 20, '#5fc46a') + p('3,22 10,15 17,22', '#4aa956') + r(18, 12, 12, 30, '#4a8fe0') + r(32, 26, 12, 16, '#e0b030') + p('32,26 32,20 36,26 36,20 40,26 40,20 44,26', '#c99a1f') + [21, 25].map((x) => [15, 20, 25, 30].map((y) => r(x, y, 2.4, 3, '#dceaf8')).join('')).join('')),
  catServicos: () => svg(predio(6, 16, 36, 26, { jan: [6, 2], porta: true }) + r(6, 16, 36, 2.6, A) + c(14, 9, 5, '#fff') + CRUZ(14, 9, 2.2, '#7fd67f') + GOTA(24, 3, 0.75, '#2fb8d0') + BOLT(35, 3, 0.75)),
  catPaisagismo: () => svg(`<ellipse cx="24" cy="38" rx="21" ry="5" fill="${N.ver}"/>` + arvore(16, 38, 1.5) + arvore(32, 39, 1.1) + c(40, 35, 3, N.verS)),
  catProducao: () => svg(p('2,42 24,42 20,28 6,28', '#c9a94a') + [4, 9, 14].map((x) => l(x + 1, 42, x + 3, 28, '#9a7a2a', 0.8)).join('') + r(24, 24, 18, 18, N.par) + p('24,24 24,18 30,24 30,18 36,24 36,18 42,24', N.tet) + r(38, 6, 4, 18, N.metS) + r(27, 32, 7, 10, A)),
  catAdmin: () => svg(r(6, 8, 36, 30, '#2b3540', 3) + r(6, 8, 36, 5, A, 3) + [[12, 30, 6], [19, 24, 12], [26, 27, 9], [33, 19, 17]].map(([x, y, h]) => r(x, y, 4.4, h, k(x))).join('') + l(10, 34.5, 39, 34.5, '#8a9aaa', 0.8)),
  painel: () => svg(r(6, 6, 36, 34, '#2b3540', 4) + r(6, 6, 36, 6, A, 4) + r(11, 18, 26, 2.4, '#8a9aaa', 1) + r(11, 24, 18, 2.4, '#8a9aaa', 1) + r(11, 30, 22, 2.4, '#8a9aaa', 1))
};
function k(x) { return ['#5fc46a', '#4a8fe0', '#e0b030', '#d8433f'][(x / 7 | 0) % 4]; }

// qual desenho cada ferramenta usa
const POR_MODELO = {
  termeletrica: 'termo', usina_solar: 'solar', eolica: 'eolica', hidreletrica: 'hidro', captacao: 'captacao', poco: 'poco', eta: 'eta', ete: 'ete', reservatorio: 'reservatorio', bombeamento: 'bomba',
  ubs: 'ubs', upa: 'clinica', clinica: 'clinica', hospital: 'hospital', hospital_regional: 'hospital', delegacia: 'delegacia', batalhao: 'batalhao', bombeiros: 'bombeiros',
  creche: 'creche', escola_municipal: 'escola', escola_estadual: 'escolaMedio', faculdade: 'faculdade', universidade: 'faculdade', aterro: 'aterro', coleta: 'coleta', incinerador: 'incinerador',
  prefeitura: 'prefeitura', rodoviaria: 'terminal', terminal: 'terminal', estacionamento: 'estacionamento', ginasio: 'ginasio', centro_cultural: 'civico', biblioteca: 'biblioteca', teatro: 'civico',
  praca: 'praca', praca_coreto: 'coreto', parque: 'parque', quadra: 'quadra', campo: 'campo', academia_livre: 'academia',
  silo: 'silo', armazem_agricola: 'armazem', madeireira: 'madeireira', pedreira: 'pedreira', areal: 'areal', mina_ferro: 'mina', mina_carvao: 'mina', poco_petroleo: 'petroleo',
  ind_alimenticia: 'alimenticia', proc_graos: 'alimenticia', usina_etanol: 'alimenticia', serraria: 'madeireira', fab_cimento: 'cimento', fab_materiais: 'fabrica', siderurgica: 'siderurgica', refinaria: 'refinaria', fab_produtos: 'fabrica', centro_distribuicao: 'logistica', galpao_logistico: 'armazem'
};
const POR_ZONA = { 1: 'casa', 2: 'predioRes', 3: 'torreRes', 4: 'loja', 5: 'shopping', 6: 'industriaZ', 7: 'misto', 8: 'escritorio', 9: 'areaPublica' };
const POR_VIA = { rua: 'rua', coletora: 'coletora', avenida: 'avenida', grande: 'grande', rodovia: 'rodovia', estrada: 'estrada' };
const CTRL = { 0: 'auto', 1: 'semaforo', 2: 'pare', 3: 'rotatoria', 4: 'semaforoI' };
export function chaveDe(t) {
  if (t.tipo === 'trator') return 'trator';
  if (t.tipo === 'road') return t.id.endsWith('_ponte') ? 'ponte' : POR_VIA[(t.id || '').slice(2)] || 'rua';
  if (t.tipo === 'oneway') return 'maoUnica';
  if (t.tipo === 'ctrl') return CTRL[t.modo] || 'auto';
  if (t.tipo === 'bump') return 'lombada';
  if (t.tipo === 'zone') return POR_ZONA[t.zone] || 'casa';
  if (t.tipo === 'dezone') return 'removerZona';
  if (t.tipo === 'stop') return 'ponto';
  if (t.tipo === 'line') return 'linha';
  if (t.tipo === 'tree') return t.mata ? 'mata' : t.flora ? 'arbusto' : 'arvore';
  if (t.tipo === 'terra') return t.modo === 'plano' ? 'aplainar' : 'terreno';
  if (t.tipo === 'janela') return t.janela === 'transporte' ? 'onibus' : 'painel';
  if (t.model) {
    const k = POR_MODELO[t.model.key];
    if (k) return k;
    if (t.model.prod && t.model.prod.tipo === 'fazenda') { const cu = t.model.g.cultura; return cu === 'eucalipto' ? 'madeireira' : { soja: 'fazendaSoja', milho: 'fazendaMilho', trigo: 'fazendaTrigo', cana: 'fazendaCana', horta: 'fazendaHorta' }[cu] || 'fazenda'; }
    if (t.model.cat === 'lazer') return 'decor';
    const s = t.model.svc && t.model.svc.tipo;
    return { saude: 'clinica', policia: 'delegacia', bombeiros: 'bombeiros', educacao: 'escola', lazer: 'civico', admin: 'prefeitura', energia: 'termo', captacao: 'captacao' }[s] || 'civico';
  }
  return 'painel';
}
const cache = new Map();
export function desenho(chave) {
  let s = cache.get(chave);
  if (!s) { s = (D[chave] || D.painel)(); cache.set(chave, s); }
  return s;
}
export const desenhoDe = (t) => desenho(chaveDe(t));
export const CAT_DESENHO = { ruas: 'catRuas', zonas: 'catZonas', servicos: 'catServicos', paisagismo: 'catPaisagismo', producao: 'catProducao', admin: 'catAdmin' };
