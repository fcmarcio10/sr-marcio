// Carros desenhados por "loft": cortes transversais (estações) ao longo do comprimento, ligados numa
// superfície contínua (capô, para-brisa inclinado, teto arredondado, linha de cintura, porta-malas).
// Cada modelo sai com: carroceria (pintura branca = cor de cada carro), vidros à parte (transparentes,
// mostram o interior), interior simples, faróis, lanternas, grade, para-choques, retrovisores, placas,
// caixas de roda e a posição/raio de cada roda (as rodas são desenhadas à parte e giram/esterçam).
import { GeoBuilder, C } from '../engine/geobuilder.js';

const PAINT = '#ffffff', TRIM = '#1b1c1e', UNDER = '#121314', LIGHT = '#f3f1e6', TAIL = '#a8161c', AMBER = '#d98a12';
const PLATE = '#e8e6dc', CHROME = '#aeb4ba', SEAT = '#34353a', DASH = '#1f2023', GRILLE = '#141516';

// quadrilátero virado para fora do centro c
function qOut(B, a, b, c, d, col, ctr) {
  const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2];
  const vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const mx = (a[0] + c[0]) / 2 - ctr[0], my = (a[1] + c[1]) / 2 - ctr[1], mz = (a[2] + c[2]) / 2 - ctr[2];
  if (nx * mx + ny * my + nz * mz < 0) B.quad(a, d, c, b, col); else B.quad(a, b, c, d, col);
}
function triOut(B, a, b, c, col, ctr) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const mx = (a[0] + b[0] + c[0]) / 3 - ctr[0], my = (a[1] + b[1] + c[1]) / 3 - ctr[1], mz = (a[2] + b[2] + c[2]) / 3 - ctr[2];
  if (nx * mx + ny * my + nz * mz < 0) B.tri(a, c, b, col); else B.tri(a, b, c, col);
}

// anel (meio corte, do centro de baixo ao centro do teto) de uma estação
// e: {z, y0, yb, yt, w, wt}; yt <= yb + 0.02 => sem estufa (capô/porta-malas)
function anel(e) {
  const { y0, yb, w } = e;
  const hasG = e.yt > yb + 0.05;
  const yt = hasG ? e.yt : yb + 0.05;
  const wt = hasG ? e.wt : w * 0.9;
  const ygl = yb + (hasG ? 0.03 : 0.012);
  return [
    [0, y0 + 0.02], [w * 0.88, y0], [w * 0.985, y0 + (yb - y0) * 0.3], [w * 1.0, y0 + (yb - y0) * 0.66], [w * 0.965, yb],
    [hasG ? wt : w * 0.93, ygl], [hasG ? wt * 0.9 : w * 0.8, hasG ? yt - 0.06 : yb + 0.04], [hasG ? wt * 0.72 : w * 0.5, yt - (hasG ? 0.005 : 0.0)], [0, yt + (hasG ? 0.02 : 0.008)]
  ];
}
// regiões de cada trecho do anel: 0 baixo, 1 saia/para-choque, 2-3 lataria, 4 soleira da janela, 5 vidro lateral, 6 coluna, 7 teto
const REG = ['under', 'skirt', 'body', 'body', 'sill', 'side', 'rail', 'roof'];

// Monta a carroceria pelas estações. flags por par de estações: vidro lateral (side), para-brisa (ws), vigia (rw)
function loft(B, G, est, opt = {}) {
  const ctr = [0, (est[0].y0 + est[0].yb) / 2 + 0.25, 0];
  const rings = est.map(anel);
  for (let i = 0; i < est.length - 1; i++) {
    const a = est[i], b = est[i + 1], ra = rings[i], rb = rings[i + 1];
    const pair = (opt.pares && opt.pares[i]) || '';
    ctr[2] = (a.z + b.z) / 2;
    for (let k = 0; k < ra.length - 1; k++) {
      const reg = REG[k];
      let col = PAINT, glass = false;
      if (reg === 'under') col = UNDER;
      else if (reg === 'skirt') col = opt.saia || TRIM;
      else if (reg === 'side') { if (pair.includes('s')) glass = true; else if (pair.includes('w') || pair.includes('r')) glass = true; }
      else if (reg === 'roof' || reg === 'rail') { if ((pair.includes('w') || pair.includes('r')) && reg === 'roof') glass = true; }
      if (opt.cor && opt.cor[i] && reg !== 'under' && reg !== 'skirt' && !glass) col = opt.cor[i];
      for (const sx of [1, -1]) {
        const p1 = [ra[k][0] * sx, ra[k][1], a.z], p2 = [ra[k + 1][0] * sx, ra[k + 1][1], a.z];
        const p3 = [rb[k + 1][0] * sx, rb[k + 1][1], b.z], p4 = [rb[k][0] * sx, rb[k][1], b.z];
        if (glass) qOut(G, p1, p2, p3, p4, '#ffffff', ctr);
        else qOut(B, p1, p2, p3, p4, col, ctr);
      }
    }
  }
  // tampas da frente e de trás (leque a partir do meio)
  for (const [idx, dz] of [[0, -1], [est.length - 1, 1]]) {
    const e = est[idx], r = rings[idx];
    const cc = [0, (e.y0 + e.yb) / 2, e.z];
    const out = [0, cc[1], e.z + dz * 1];   // ponto de dentro do carro
    for (let k = 0; k < r.length - 1; k++) for (const sx of [1, -1]) {
      const col = k <= 1 ? (opt.saia || TRIM) : PAINT;
      triOut(B, cc, [r[k][0] * sx, r[k][1], e.z], [r[k + 1][0] * sx, r[k + 1][1], e.z], col, out);
    }
  }
}
// quadro plano numa face de x fixo (lateral), z0..z1, y0..y1
function ladoQuad(B, x, z0, z1, y0, y1, col) {
  const s = Math.sign(x);
  qOut(B, [x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], col, [x - s, (y0 + y1) / 2, (z0 + z1) / 2]);
}
function frenteQuad(B, z, x0, x1, y0, y1, col) {
  const s = Math.sign(z) || 1;
  qOut(B, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], col, [(x0 + x1) / 2, (y0 + y1) / 2, z - s]);
}
// caixa de roda escura (meio disco) na lateral
function caixaRoda(B, x, z, y, r) {
  const n = 9, s = Math.sign(x);
  for (let i = 0; i < n; i++) {
    const a0 = Math.PI * i / n, a1 = Math.PI * (i + 1) / n;
    const p0 = [x, y + Math.sin(a0) * r, z + Math.cos(a0) * r], p1 = [x, y + Math.sin(a1) * r, z + Math.cos(a1) * r];
    triOut(B, [x, y - 0.02, z], p0, p1, '#0e0f10', [x - s, y, z]);
  }
}
function caixa(B, x, y, z, w, h, d, col) { B.box(x, y, z, w, h, d, col); }

// ---------- detalhes comuns ----------
function detalhes(B, M, o) {
  const { L, W } = M;
  const zf = L / 2, zr = -L / 2;
  const hy = o.farolY, hw = W / 2;
  // faróis (forma inclinada), piscas, grade e para-choque dianteiro
  for (const s of [1, -1]) {
    const x0 = s * (hw * 0.42), x1 = s * (hw * 0.9);
    if (!o.semFrente) {
      qOut(B, [x0, hy - 0.06, zf + 0.012], [x1, hy - 0.03, zf - 0.05], [x1, hy + 0.08, zf - 0.07], [x0, hy + 0.06, zf + 0.0], LIGHT, [0, hy, zf - 1]);
      frenteQuad(B, zf - 0.04 + 0.01, s * hw * 0.9, s * hw * 0.96, hy - 0.04, hy + 0.04, AMBER);
    }
    // lanternas
    if (!o.semTras) qOut(B, [s * hw * 0.55, o.lanternaY - 0.06, zr - 0.012], [s * hw * 0.95, o.lanternaY - 0.06, zr + 0.04], [s * hw * 0.95, o.lanternaY + 0.07, zr + 0.05], [s * hw * 0.55, o.lanternaY + 0.07, zr - 0.006], TAIL, [0, o.lanternaY, zr + 1]);
    // retrovisor
    if (o.espelho) {
      const [mz, my] = o.espelho;
      caixa(B, s * (hw + 0.1), my, mz, 0.16, 0.11, 0.07, PAINT);
      ladoQuad(B, s * (hw + 0.181), mz - 0.03, mz + 0.03, my + 0.015, my + 0.095, '#202226');
      caixa(B, s * (hw + 0.02), my + 0.03, mz, 0.06, 0.04, 0.04, TRIM);
    }
    // frisos das portas e maçanetas
    for (const dz of o.portas || []) {
      ladoQuad(B, s * (hw * 1.004 + 0.002), dz - 0.008, dz + 0.008, o.y0 + 0.12, o.cintura - 0.02, '#2a2b2e');
      caixa(B, s * (hw + 0.006), o.cintura - 0.14, dz - 0.25, 0.012, 0.03, 0.14, CHROME);
    }
    // caixas de roda
    for (const wz of o.eixos) caixaRoda(B, s * (hw * 1.004 + 0.004), wz, o.rodaY, o.rodaR + 0.07);
  }
  // grade (carro elétrico: painel liso com uma faixa de luz)
  if (!o.semFrente) {
    if (o.eletrico) { frenteQuad(B, zf + 0.006, -hw * 0.4, hw * 0.4, hy - 0.12, hy + 0.04, PAINT); frenteQuad(B, zf + 0.01, -hw * 0.8, hw * 0.8, hy + 0.06, hy + 0.085, LIGHT); }
    else {
      frenteQuad(B, zf + 0.006, -hw * 0.4, hw * 0.4, hy - 0.12, hy + 0.04, GRILLE);
      for (let k = 0; k < 3; k++) frenteQuad(B, zf + 0.01, -hw * 0.38, hw * 0.38, hy - 0.1 + k * 0.05, hy - 0.085 + k * 0.05, o.grade || '#3a3c40');
    }
    caixa(B, 0, o.y0 + 0.08, zf - 0.06, W * 0.98, 0.2, 0.16, o.parachoque || TRIM);
    // placa no padrão Mercosul: fundo branco com a faixa azul em cima
    frenteQuad(B, zf + 0.025, -0.2, 0.2, o.y0 + 0.12, o.y0 + 0.25, PLATE);
    frenteQuad(B, zf + 0.027, -0.2, 0.2, o.y0 + 0.22, o.y0 + 0.25, '#1d4fa8');
  }
  if (!o.semTras) {
    caixa(B, 0, o.y0 + 0.1, zr + 0.06, W * 0.98, 0.2, 0.16, o.parachoque || TRIM);
    frenteQuad(B, zr - 0.025, -0.2, 0.2, o.lanternaY - 0.2, o.lanternaY - 0.07, PLATE);
    frenteQuad(B, zr - 0.027, -0.2, 0.2, o.lanternaY - 0.1, o.lanternaY - 0.07, '#1d4fa8');
  }
}
// interior: bancos, encosto, cabeça e painel
function interior(B, M, o) {
  const yS = o.y0 + 0.32;
  for (const rz of o.bancos) for (const s of [1, -1]) {
    caixa(B, s * M.W * 0.21, yS, rz, M.W * 0.32, 0.14, 0.48, SEAT);
    caixa(B, s * M.W * 0.21, yS + 0.14, rz - 0.22, M.W * 0.3, 0.55, 0.1, SEAT);
    caixa(B, s * M.W * 0.21, yS + 0.72, rz - 0.22, 0.2, 0.16, 0.09, SEAT);
  }
  caixa(B, 0, o.cintura - 0.28, o.painel, M.W * 0.84, 0.3, 0.42, DASH);
  B.beam([M.W * 0.21, o.cintura - 0.05, o.painel - 0.18], [M.W * 0.21, o.cintura + 0.08, o.painel - 0.3], 0.13, '#0d0d0e', 6);
}

// ---------- modelos ----------
// estações em função do comprimento L (z de -L/2 a +L/2) e da largura W
function st(z, y0, yb, yt, w, wt) { return { z, y0, yb, yt, w, wt }; }

function carroPasseio(t) {
  // t: {L, W, H, eixo (entre-eixos), r, capo (fração), trasP (porta-malas: 0 hatch), cintura, perfil}
  const { L, W, H, r } = t;
  const hw = W / 2, y0 = 0.17 + (t.alto || 0), yb = t.cintura, yt = H;
  const zf = L / 2, zr = -L / 2;
  const zWs0 = zf - L * t.capo;            // base do para-brisa
  const zWs1 = zWs0 - (yt - yb) * t.inclPB; // topo do para-brisa
  const zRw0 = zr + L * t.trasP;           // base da vigia (traseira)
  const zRw1 = zRw0 + (yt - yb) * t.inclVg;
  const wt = hw * 0.8;
  const E = [
    st(zf, y0 + 0.12, yb - 0.17, 0, hw * 0.86, 0),
    st(zf - 0.12, y0 + 0.02, yb - 0.08, 0, hw * 0.97, 0),
    st(zf - 0.45, y0, yb - 0.03, 0, hw, 0),
    st(zWs0, y0, yb, 0, hw, 0),
    st(zWs1, y0, yb, yt - 0.02, hw, wt * 0.96),
    st(zWs1 - 0.25, y0, yb, yt, hw, wt),
    st((zWs1 + zRw1) / 2 + 0.05, y0, yb, yt, hw, wt),
    st((zWs1 + zRw1) / 2 - 0.05, y0, yb, yt, hw, wt),
    st(zRw1 + 0.18, y0, yb, yt - 0.01, hw, wt * 0.98),
    st(zRw1, y0, yb + 0.01, yt - 0.04, hw, wt * 0.93)
  ];
  if (t.trasP > 0.05) {
    // sedã: vigia inclinada até a tampa do porta-malas
    E.push(st(zRw0, y0, yb + 0.03, 0, hw, 0), st(zr + 0.14, y0 + 0.03, yb - 0.01, 0, hw * 0.97, 0), st(zr, y0 + 0.12, yb - 0.1, 0, hw * 0.88, 0));
  } else {
    // hatch/SUV: tampa traseira quase de pé
    E.push(st(zr + 0.07, y0 + 0.02, yb + 0.02, yb + 0.12, hw * 0.98, wt * 0.86), st(zr, y0 + 0.12, yb - 0.08, 0, hw * 0.9, 0));
  }
  // pares: para-brisa (3-4), vidros laterais com coluna B (5-6 / 7-8), vigia
  const pares = {};
  pares[3] = 'w'; pares[4] = 's'; pares[5] = 's'; pares[7] = 's'; pares[8] = 's';
  if (t.trasP > 0.05) pares[9] = 'r'; else { pares[9] = 'r'; }
  const B = new GeoBuilder(), G = new GeoBuilder();
  loft(B, G, E, { pares });
  const eixos = [zf - L * t.balF, zr + L * t.balT];
  const M = { L, W };
  detalhes(B, M, { eletrico: t.eletrico, grade: t.grade, parachoque: t.parachoque, y0, farolY: yb - 0.12, lanternaY: yb - 0.1, cintura: yb, espelho: [zWs0 - 0.12, yb + 0.02], portas: t.portas4 ? [zWs0 - 0.05, (zWs1 + zRw1) / 2, zRw1 + 0.1] : [zWs0 - 0.05, zRw1 + 0.15], eixos, rodaY: r, rodaR: r });
  interior(B, M, { y0, cintura: yb, bancos: t.portas4 ? [zWs1 - 0.55, zWs1 - 1.35] : [zWs1 - 0.55, zWs1 - 1.3], painel: zWs0 - 0.2 });
  if (t.extra) t.extra(B, M, { y0, yb, yt, zf, zr, hw });
  return { body: B.build(), glass: G.build(), wheels: eixos.flatMap((z, k) => [{ x: hw - 0.075, y: r, z, r, front: k === 0, w: 0.21 }, { x: -hw + 0.075, y: r, z, r, front: k === 0, w: 0.21 }]), L, W };
}

// picape: cabine + caçamba
function picape(t) {
  const m = carroPasseio({ ...t, trasP: 0.42, inclVg: 0.08 });
  return m;
}

// utilitários grandes: van, VUC, caminhão, ônibus (carrocerias de caixa com arestas chanfradas)
function caixaChanfrada(B, x, y, z, w, h, d, col, ch = 0.12, colTop) {
  // laterais e frente/trás com cantos chanfrados (8 lados no corte)
  const hw = w / 2, hd = d / 2;
  const ctr = [x, y + h / 2, z];
  const pts = [[-hw + ch, 0], [hw - ch, 0], [hw, ch], [hw, h - ch], [hw - ch, h], [-hw + ch, h], [-hw, h - ch], [-hw, ch]];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const c = i === 4 && colTop ? colTop : col;
    qOut(B, [x + a[0], y + a[1], z - hd], [x + b[0], y + b[1], z - hd], [x + b[0], y + b[1], z + hd], [x + a[0], y + a[1], z + hd], c, ctr);
  }
  for (const s of [1, -1]) for (let i = 1; i < pts.length - 1; i++) triOut(B, [x + pts[0][0], y + pts[0][1], z + s * hd], [x + pts[i][0], y + pts[i][1], z + s * hd], [x + pts[i + 1][0], y + pts[i + 1][1], z + s * hd], col, [x, y + h / 2, z]);
}

function grande(t) {
  const B = new GeoBuilder(), G = new GeoBuilder();
  const { L, W, r } = t;
  const hw = W / 2, zf = L / 2, zr = -L / 2;
  const y0 = r * 0.75;
  if (t.tipo === 'onibus') {
    const H = t.H || 3.05, cores = t.cores || ['#1e88a5', '#f0b020'];
    const yJ = 1.25 - (t.piso ? 0.2 : 0), yJ1 = H - 0.5;
    caixaChanfrada(B, 0, y0, 0, W, H - y0, L, PAINT, 0.22, '#dcdcd8');
    // faixa de janelas (vidro), para-brisa grande, letreiro, portas
    const zJ0 = zr + (t.semTras ? 0.1 : 0.6), zJ1 = zf - (t.semFrente ? 0.1 : 1.3);
    const eixos = t.semFrente ? [zr + L * 0.25] : t.semTras ? [zf - L * 0.2] : [zf - L * 0.18, zr + L * 0.25];
    for (const s of [1, -1]) {
      const x = s * (hw + 0.004);
      qOut(G, [x, yJ, zJ0], [x, yJ, zJ1], [x, yJ1, zJ1], [x, yJ1, zJ0], '#ffffff', [x - s, 1.9, 0]);
      const nj = Math.max(3, Math.round((zJ1 - zJ0) / 1.25));
      for (let k = 0; k < nj; k++) { const zz = zJ0 + k * (zJ1 - zJ0) / nj; ladoQuad(B, x * 1.001, zz - 0.05, zz + 0.05, yJ, yJ1, '#1d1f22'); }
      ladoQuad(B, x * 1.002, zr + 0.2, zf - 0.2, yJ - 0.7, yJ - 0.5, cores[0]);
      ladoQuad(B, x * 1.002, zr + 0.2, zf - 0.2, yJ - 0.47, yJ - 0.39, cores[1]);
      for (const wz of eixos) caixaRoda(B, x * 1.003, wz, r, r + 0.1);
    }
    // portas do lado direito (no modelo, a direita é o x negativo)
    const portas = t.semTras ? [zf - 1.0, -0.4] : t.semFrente ? [0.6] : t.portas === 1 ? [zf - 1.0] : [zf - 1.0, -0.6];
    for (const dz of portas) { qOut(G, [-hw - 0.006, 0.35, dz - 0.6], [-hw - 0.006, 0.35, dz + 0.6], [-hw - 0.006, yJ1, dz + 0.6], [-hw - 0.006, yJ1, dz - 0.6], '#ffffff', [0, 1.4, dz]); ladoQuad(B, -hw - 0.008, dz - 0.03, dz + 0.03, 0.35, yJ1, '#1d1f22'); }
    if (!t.semFrente) {
      qOut(G, [-hw + 0.1, 1.1, zf + 0.006], [hw - 0.1, 1.1, zf + 0.006], [hw - 0.12, H - 0.45, zf - 0.08], [-hw + 0.12, H - 0.45, zf - 0.08], '#ffffff', [0, 1.8, zf - 1]);
      frenteQuad(B, zf + 0.02, -hw * 0.7, hw * 0.7, H - 0.37, H - 0.13, '#111214');
      frenteQuad(B, zf + 0.03, -hw * 0.55, hw * 0.55, H - 0.33, H - 0.19, '#f0b020');
    }
    if (!t.semTras) qOut(G, [-hw + 0.15, 1.5, zr - 0.006], [hw - 0.15, 1.5, zr - 0.006], [hw - 0.15, H - 0.55, zr - 0.006], [-hw + 0.15, H - 0.55, zr - 0.006], '#ffffff', [0, 2, zr + 1]);
    caixa(B, 0, H, t.semFrente ? 0 : -1.0, W * 0.75, 0.32, Math.min(2.4, L * 0.3), '#cfcfcc');
    interiorOnibus(B, W, L);
    detalhes(B, { L, W }, { y0, farolY: 0.75, lanternaY: 0.95, cintura: 1.2, espelho: t.semFrente ? null : [zf - 0.1, H - 0.75], portas: [], eixos: [], rodaY: r, rodaR: r, semFrente: t.semFrente, semTras: t.semTras });
    return { body: B.build(), glass: G.build(), wheels: eixos.flatMap((z, k) => { const fr = k === 0 && !t.semFrente; return [{ x: hw - 0.13, y: r, z, r, front: fr, w: 0.3 }, { x: -hw + 0.13, y: r, z, r, front: fr, w: 0.3 }, ...(!fr ? [{ x: hw - 0.55, y: r, z, r, w: 0.28 }, { x: -hw + 0.55, y: r, z, r, w: 0.28 }] : [])]; }), L, W };
  }
  // cabine (van/caminhão): cabine com para-brisa inclinado
  const cabL = t.tipo === 'van' ? L : t.cab;
  const cabH = t.cabH;
  const czc = zf - cabL / 2;
  const cabCol = t.corCab || PAINT;
  // loft curto para a cabine
  const yb = t.cintura, yt = cabH;
  const E = t.tipo === 'van'
    ? [st(zf, y0 + 0.1, yb - 0.15, 0, hw * 0.9, 0), st(zf - 0.1, y0, yb - 0.05, 0, hw * 0.99, 0), st(zf - 0.55, y0, yb, 0, hw, 0), st(zf - 0.75, y0, yb, yt - 0.25, hw, hw * 0.93), st(zf - 1.5, y0, yb, yt, hw, hw * 0.95), st(zr + 0.4, y0, yb, yt, hw, hw * 0.95), st(zr + 0.05, y0, yb, yt - 0.05, hw, hw * 0.94), st(zr, y0 + 0.05, yb - 0.05, yt - 0.15, hw * 0.97, hw * 0.9)]
    : [st(zf, y0 + 0.15, yb - 0.1, 0, hw * 0.92, 0), st(zf - 0.08, y0, yb, yb + 0.3, hw, hw * 0.92), st(zf - 0.45, y0, yb, yt, hw, hw * 0.95), st(zf - cabL + 0.1, y0, yb, yt, hw, hw * 0.95), st(zf - cabL, y0 + 0.05, yb, yt - 0.05, hw * 0.98, hw * 0.93)];
  const pares = t.tipo === 'van' ? { 2: 'w', 3: 's', 4: '', 5: '' } : { 0: 'w', 1: 'w', 2: 's' };
  const cor = {};
  if (t.faixa) for (let i = 0; i < E.length; i++) cor[i] = null;
  loft(B, G, E, { pares });
  if (t.tipo === 'van' && t.semJanela) {
    for (const s of [1, -1]) ladoQuad(B, s * (hw + 0.006), zf - 2.3, zf - 2.25, y0 + 0.1, yt - 0.1, '#2a2b2e');
  } else if (t.tipo === 'van') {
    for (const s of [1, -1]) { qOut(G, [s * (hw + 0.004), yb + 0.05, zf - 1.9], [s * (hw + 0.004), yb + 0.05, zr + 1.2], [s * (hw + 0.004), yt - 0.25, zr + 1.2], [s * (hw + 0.004), yt - 0.25, zf - 1.9], '#ffffff', [0, yb + 0.5, 0]); ladoQuad(B, s * (hw + 0.006), zf - 2.3, zf - 2.25, y0 + 0.1, yt - 0.1, '#2a2b2e'); }
  } else {
    // carroceria (baú ou caçamba)
    const bz = zr + (L - cabL - 0.25) / 2;
    const bl = L - cabL - 0.25;
    caixa(B, 0, y0 - 0.1, 0, W * 0.7, 0.28, L * 0.95, UNDER); // chassi
    if (t.carga === 'bau') caixaChanfrada(B, 0, y0 + 0.2, bz, W * 1.02, t.bauH, bl, t.corBau || '#e7e6e1', 0.08);
    else if (t.carga === 'lixo') { caixaChanfrada(B, 0, y0 + 0.2, bz + 0.2, W * 1.02, t.bauH, bl - 0.4, t.corBau || '#eceae4', 0.35); caixa(B, 0, y0 + 0.1, zr + 0.25, W * 0.96, t.bauH - 0.2, 0.5, '#5a5d60'); }
    else if (t.carga === 'grade') {
      // carroceria aberta de madeira com tábuas
      B.box(0, y0 + 0.2, bz, W * 1.02, 0.1, bl, '#5a4630');
      for (const sx of [1, -1]) for (let k = 0; k < 3; k++) B.box(sx * W * 0.5, y0 + 0.32 + k * t.bauH / 3, bz, 0.06, t.bauH / 3 - 0.05, bl, k % 2 ? '#8a6a42' : '#7a5c38');
      for (let k = 0; k < 3; k++) B.box(0, y0 + 0.32 + k * t.bauH / 3, bz - bl / 2 + 0.03, W * 1.02, t.bauH / 3 - 0.05, 0.06, '#7a5c38');
      B.box(0, y0 + 0.3, bz + bl / 2 - 0.05, W * 1.02, t.bauH + 0.25, 0.08, '#2a2b2e');
      for (let k = 0; k < 4; k++) B.box((k % 2 - 0.5) * 0.7, y0 + 0.3, bz - bl * 0.3 + k * bl * 0.18, 0.6, 0.45, 0.5, '#a5784a');  // caixas na carroceria
    }
    else if (t.carga === 'refrig') { caixaChanfrada(B, 0, y0 + 0.2, bz, W * 1.02, t.bauH, bl, t.corBau || '#f4f4f2', 0.08); caixa(B, 0, y0 + t.bauH - 0.6, bz + bl / 2 + 0.05, W * 0.6, 0.55, 0.22, '#c8ccd0'); for (let k = 0; k < 4; k++) frenteQuad(B, bz + bl / 2 + 0.165, -W * 0.25, W * 0.25, y0 + t.bauH - 0.55 + k * 0.12, y0 + t.bauH - 0.5 + k * 0.12, '#55595e'); }
    else if (t.carga === 'plataforma') {
      B.box(0, y0 + 0.2, bz, W * 1.04, 0.16, bl, '#2a2b2e');
      for (let k = 0; k < 6; k++) B.box(0, y0 + 0.36, bz - bl / 2 + 0.3 + k * (bl - 0.6) / 5, W * 1.02, 0.02, 0.05, '#e0b020');
      B.beam([0, y0 + 0.4, bz - bl / 2 + 0.6], [0, y0 + 1.6, bz - bl / 2 + 0.2], 0.08, '#e0b020', 6);  // lança do guincho
      B.box(0, y0 + 1.6, bz + bl / 2 - 0.2, 1.4, 0.18, 0.25, '#e0b020');
    }
    else if (t.carga === 'tanque') {
      B.box(0, y0 + 0.15, bz, W * 0.7, 0.12, bl, '#2a2b2e');
      B.beam([0, y0 + 1.15, bz + bl / 2 - 0.1], [0, y0 + 1.15, bz - bl / 2 + 0.15], t.bauH / 2, PAINT, 14);
      for (const zz of [bz + bl / 2 - 0.1, bz - bl / 2 + 0.15]) B.blob(0, y0 + 1.15, zz, t.bauH / 2 - 0.02, t.bauH / 2 - 0.02, 0.2, '#d9dadc', 12, 5);
      B.box(0, y0 + 1.15 + t.bauH / 2, bz, 0.5, 0.06, bl * 0.8, '#7a7d80');
      frenteQuad(B, bz - bl / 2 - 0.08, -0.35, 0.35, y0 + 0.9, y0 + 1.3, '#e8a020');   // placa de produto
    }
    else if (t.carga === 'basculante') {
      // caçamba de aço aberta com a frente mais alta e pedras dentro
      const yb0 = y0 + 0.25, h = t.bauH;
      B.box(0, yb0, bz, W, 0.12, bl, '#3a3b3e');
      for (const sx of [1, -1]) caixaChanfrada(B, sx * (W / 2 - 0.05), yb0, bz, 0.1, h, bl, PAINT, 0.03);
      caixaChanfrada(B, 0, yb0, bz + bl / 2 - 0.05, W, h + 0.35, 0.1, PAINT, 0.03);
      caixaChanfrada(B, 0, yb0, bz - bl / 2 + 0.05, W, h, 0.1, PAINT, 0.03);
      for (let k = 0; k < 4; k++) for (const sx of [1, -1]) ladoQuad(B, sx * (W / 2 + 0.006), bz - bl / 2 + 0.4 + k * (bl - 0.8) / 3 - 0.04, bz - bl / 2 + 0.4 + k * (bl - 0.8) / 3 + 0.04, yb0 + 0.1, yb0 + h - 0.05, '#2a2b2e');
      B.blob(0, yb0 + h - 0.15, bz, W * 0.42, 0.35, bl * 0.42, '#8a7a66', 10, 4, 0.12, 3);
    }
    else if (t.carga === 'betoneira') {
      // balão de concreto inclinado com listras
      B.box(0, y0 + 0.2, bz, W * 0.7, 0.2, bl, '#2a2b2e');
      const a = [0, y0 + 1.0, bz - bl / 2 + 0.3], m = [0, y0 + 1.65, bz + 0.2], f = [0, y0 + 1.9, bz + bl / 2 - 0.25];
      B.beam(a, m, 0.55, PAINT, 14); B.beam(m, f, 1.1, PAINT, 14);
      B.beam([0, y0 + 1.25, bz - bl / 2 + 0.1], a, 0.35, '#e8a020', 12);
      for (let k = 0; k < 3; k++) { const zz = bz - 0.6 + k * 0.7; B.beam([0, y0 + 1.6 + k * 0.08, zz - 0.06], [0, y0 + 1.6 + k * 0.08, zz + 0.06], 1.12 - k * 0.12, '#e8a020', 14); }
      B.beam([0.6, y0 + 0.9, bz - bl / 2 + 0.2], [0.9, y0 + 0.5, bz - bl / 2 - 0.4], 0.12, '#7a7d80', 6);   // calha
    }
    else if (t.carga === 'cavalo') {
      B.box(0, y0 + 0.25, bz, W * 0.75, 0.12, bl, '#2a2b2e');      // quinta roda
      B.cyl(0, y0 + 0.37, bz - 0.1, 0.55, 0.06, '#3a3b3e', 12);
      for (const sx of [1, -1]) B.beam([sx * 0.7, 0.9, zf - t.cab + 0.1], [sx * 0.7, t.cabH + 0.4, zf - t.cab + 0.15], 0.07, CHROME, 8);  // chaminés
      caixa(B, 0, t.cabH - 0.05, zf - t.cab / 2 - 0.15, W * 0.86, 0.55, t.cab * 0.7, PAINT);   // defletor de ar
    }
    else if (t.carga === 'autoescada') {
      caixaChanfrada(B, 0, y0 + 0.2, bz, W * 1.02, t.bauH, bl, PAINT, 0.08);
      for (let k = 0; k < 3; k++) ladoQuad(B, (hw * 1.02 + 0.01), bz - bl / 2 + 0.4 + k * bl / 3, bz - bl / 2 + 0.3 + (k + 1) * bl / 3, y0 + 0.4, y0 + t.bauH - 0.2, '#b8b8b8');
      for (let k = 0; k < 3; k++) ladoQuad(B, -(hw * 1.02 + 0.01), bz - bl / 2 + 0.4 + k * bl / 3, bz - bl / 2 + 0.3 + (k + 1) * bl / 3, y0 + 0.4, y0 + t.bauH - 0.2, '#b8b8b8');
      const yE = y0 + 0.2 + t.bauH + 0.2;
      B.cyl(0, yE - 0.2, bz - bl / 2 + 1.0, 0.6, 0.25, '#3a3b3e', 12);
      for (const sx of [1, -1]) B.beam([sx * 0.45, yE + 0.1, bz - bl / 2 + 0.9], [sx * 0.45, yE + 0.45, zf - 0.2], 0.06, '#d9dadc', 6);
      for (let k = 0; k < 14; k++) { const zz = bz - bl / 2 + 1.2 + k * (zf - 0.4 - (bz - bl / 2 + 1.2)) / 13; B.beam([-0.45, yE + 0.1 + (zz - bz + bl / 2) * 0.04, zz], [0.45, yE + 0.1 + (zz - bz + bl / 2) * 0.04, zz], 0.025, '#c8c8c8', 4); }
    }
    else if (t.carga === 'escada') { caixaChanfrada(B, 0, y0 + 0.2, bz, W * 1.02, t.bauH, bl, t.corBau || PAINT, 0.08); caixa(B, 0, y0 + 0.2 + t.bauH, bz, W * 0.5, 0.18, bl * 0.9, '#b8b8b8'); }
    for (const s of [1, -1]) for (const wz of t.eixos.slice(1)) caixaRoda(B, s * (hw * 1.02), wz, r, r + 0.1);
  }
  detalhes(B, { L: t.tipo === 'van' ? L : L, W }, { y0, farolY: yb - 0.15, lanternaY: t.tipo === 'van' ? yb : 0.9, cintura: yb, espelho: [zf - 0.6, yb + 0.15], portas: t.tipo === 'van' ? [zf - 0.75, zf - 1.9] : [zf - 0.3], eixos: t.tipo === 'van' ? t.eixos : [t.eixos[0]], rodaY: r, rodaR: r });
  interior(B, { L, W }, { y0: y0 + 0.2, cintura: yb, bancos: [zf - 1.2], painel: zf - 0.7 });
  if (t.extra) t.extra(B, { L, W }, { y0, yb, yt, zf, zr, hw });
  const ws = [];
  t.eixos.forEach((z, k) => { ws.push({ x: hw - 0.1, y: r, z, r, front: k === 0, w: 0.26 }, { x: -hw + 0.1, y: r, z, r, front: k === 0, w: 0.26 }); if (k > 0 && t.duplo) ws.push({ x: hw - 0.48, y: r, z, r, w: 0.24 }, { x: -hw + 0.48, y: r, z, r, w: 0.24 }); });
  return { body: B.build(), glass: G.build(), wheels: ws, L, W };
}
function interiorOnibus(B, W, L) {
  for (let k = 0; k < 9; k++) for (const s of [1, -1]) {
    const z = L / 2 - 2.6 - k * 1.0;
    caixa(B, s * W * 0.27, 0.85, z, W * 0.34, 0.12, 0.45, '#3a4a6a');
    caixa(B, s * W * 0.27, 0.97, z - 0.2, W * 0.34, 0.6, 0.08, '#3a4a6a');
  }
}

// ---------- motos (com piloto de capacete) ----------
// t: { wb entre-eixos, r raio, tipo: 'rua'|'naked'|'scooter'|'trail'|'custom'|'esporte'|'cargo'|'cinquenta'|'bigtrail'|'mototaxi',
//      jaqueta, calca, capacete, garupa (passageiro), bau }
function moto(t) {
  const B = new GeoBuilder(), G = new GeoBuilder();
  const r = t.r || 0.31, wb = t.wb || 1.36, zf = wb / 2, zr = -wb / 2;
  const tp = t.tipo;
  const alto = tp === 'trail' || tp === 'bigtrail' ? 0.1 : tp === 'custom' ? -0.08 : tp === 'scooter' || tp === 'cinquenta' ? -0.06 : 0;
  const yb = 0.8 + alto;      // altura do banco
  // motor, quadro e balança
  if (tp === 'scooter' || tp === 'cinquenta') {
    caixaChanfrada(B, 0, r * 0.7, -0.25, 0.34, 0.38, 0.75, PAINT, 0.1);       // carenagem de trás (motor embaixo)
    B.box(0, 0.3, 0.12, 0.3, 0.06, 0.5, '#202124');                         // assoalho
    caixaChanfrada(B, 0, 0.3, zf - 0.28, 0.36, 0.72, 0.18, PAINT, 0.06);       // escudo da frente
  } else {
    B.box(0, r * 0.5, -0.02, 0.26, 0.32, 0.5, '#2c2d30');                   // motor
    for (let k = 0; k < 3; k++) B.box(0, r * 0.5 + 0.05 + k * 0.08, -0.02, 0.3, 0.025, 0.42, '#55585c'); // aletas
    B.beam([0, yb - 0.05, zf - 0.32], [0, r * 0.8, -0.2], 0.04, '#1b1c1e');  // quadro
    for (const sx of [1, -1]) B.beam([sx * 0.09, r, zr], [sx * 0.09, r * 0.85, -0.18], 0.025, '#1b1c1e'); // balança
    for (const sx of [1, -1]) B.beam([sx * 0.1, r + 0.02, zr + 0.06], [sx * 0.1, yb - 0.04, -0.42], 0.022, tp === 'custom' ? CHROME : '#26272a'); // amortecedores
    // tanque (pintura) e tampa
    const tl = tp === 'custom' ? 0.42 : 0.48;
    caixaChanfrada(B, 0, yb - 0.04, 0.12, tp === 'bigtrail' ? 0.4 : 0.32, tp === 'custom' ? 0.17 : 0.21, tl, PAINT, 0.07);
    B.cyl(0, yb + 0.17, 0.15, 0.035, 0.01, CHROME, 8);
    // escapamento
    B.beam([0.1, r * 0.6, 0.0], [0.17, r + 0.06, zr + 0.05], 0.04, CHROME, 6);
    B.beam([0.17, r + 0.06, zr + 0.05], [0.17, r + 0.1, zr - 0.15], 0.055, tp === 'esporte' ? '#2a2b2e' : CHROME, 7);
  }
  // banco e rabeta
  B.box(0, yb, -0.32, 0.27, 0.075, tp === 'custom' ? 0.45 : 0.58, '#151516');
  if (tp !== 'custom') caixaChanfrada(B, 0, yb - 0.09, zr + 0.18, 0.22, 0.12, 0.42, PAINT, 0.04);
  // para-lamas
  B.box(0, r * 2 + 0.03, zf, 0.16, 0.035, 0.42, tp === 'trail' || tp === 'bigtrail' ? PAINT : '#1c1d1f');
  B.box(0, r * 2 + 0.05, zr + 0.05, 0.17, 0.035, 0.36, '#1c1d1f');
  // garfo, guidão, retrovisores, farol e painel
  const gy = 1.0 + alto + (tp === 'custom' ? 0.05 : 0), gz = zf - (tp === 'custom' ? 0.18 : 0.28);
  for (const sx of [1, -1]) B.beam([sx * 0.085, r, zf], [sx * 0.085, gy - 0.05, gz + 0.05], 0.028, tp === 'custom' ? CHROME : '#9aa0a6', 6);
  B.beam([-0.36, gy, gz], [0.36, gy, gz], 0.017, '#151617', 5);
  for (const sx of [1, -1]) { B.beam([sx * 0.26, gy, gz], [sx * 0.3, gy + 0.2, gz - 0.02], 0.009, '#151617', 4); B.box(sx * 0.31, gy + 0.19, gz - 0.02, 0.1, 0.06, 0.02, '#202226'); B.box(sx * 0.33, gy - 0.02, gz, 0.1, 0.04, 0.04, '#0f0f10'); }
  const fy = gy - 0.12;
  if (tp === 'esporte') {
    // carenagem esportiva com bolha
    caixaChanfrada(B, 0, r + 0.2, zf - 0.38, 0.42, fy - r - 0.08, 0.5, PAINT, 0.12);
    qOut(G, [-0.15, fy + 0.04, zf - 0.12], [0.15, fy + 0.04, zf - 0.12], [0.12, fy + 0.28, zf - 0.32], [-0.12, fy + 0.28, zf - 0.32], '#ffffff', [0, fy, zf - 1]);
    frenteQuad(B, zf - 0.1, -0.13, 0.13, fy - 0.06, fy + 0.03, LIGHT);
  } else if (tp === 'trail' || tp === 'bigtrail' || tp === 'scooter') {
    caixaChanfrada(B, 0, fy - 0.12, gz + 0.12, 0.3, 0.24, 0.14, PAINT, 0.05);
    qOut(G, [-0.13, fy + 0.12, gz + 0.16], [0.13, fy + 0.12, gz + 0.16], [0.12, fy + 0.34, gz + 0.08], [-0.12, fy + 0.34, gz + 0.08], '#ffffff', [0, fy, gz - 1]);
    frenteQuad(B, gz + 0.195, -0.08, 0.08, fy - 0.08, fy + 0.04, LIGHT);
  } else {
    // farol redondo
    B.cyl(0, fy - 0.08, gz + 0.12, 0.09, 0.0, '#111', 10, false);
    caixa(B, 0, fy - 0.08, gz + 0.1, 0.18, 0.16, 0.1, tp === 'custom' ? CHROME : '#1c1d1f');
    frenteQuad(B, gz + 0.152, -0.07, 0.07, fy - 0.06, fy + 0.06, LIGHT);
  }
  for (const sx of [1, -1]) { caixa(B, sx * 0.13, fy - 0.1, gz + 0.1, 0.05, 0.04, 0.05, AMBER); caixa(B, sx * 0.12, yb - 0.12, zr - 0.02, 0.05, 0.04, 0.05, AMBER); }
  frenteQuad(B, zr - 0.06, -0.08, 0.08, yb - 0.08, yb - 0.02, TAIL);
  frenteQuad(B, zr - 0.07, -0.1, 0.1, yb - 0.28, yb - 0.12, PLATE);
  frenteQuad(B, zr - 0.072, -0.1, 0.1, yb - 0.15, yb - 0.12, '#1d4fa8');
  if (t.bau) { caixaChanfrada(B, 0, yb - 0.02, zr + 0.05, 0.5, 0.42, 0.45, t.bau, 0.05); frenteQuad(B, zr - 0.18, -0.15, 0.15, yb + 0.14, yb + 0.24, '#f2f2ee'); }
  if (tp === 'cargo') { B.box(0, yb - 0.04, zr + 0.08, 0.5, 0.04, 0.4, '#2a2b2e'); }
  // piloto: pernas, tronco, braços até o guidão, capacete com viseira
  piloto(B, { yb, gy, gz, jaq: t.jaqueta || '#2a3a6a', calca: t.calca || '#2c3a55', cap: t.capacete || '#d8d8d8', inclina: tp === 'esporte' ? 0.32 : tp === 'custom' ? -0.08 : 0.08, z0: -0.3, pe: 0.02 });
  if (t.garupa) piloto(B, { yb: yb + 0.04, gy: yb + 0.35, gz: -0.25, jaq: t.garupa[0], calca: t.garupa[1], cap: t.garupa[2], inclina: 0.02, z0: -0.62, pe: -0.32, abraca: true });
  const wf = tp === 'scooter' || tp === 'cinquenta' ? 0.11 : tp === 'bigtrail' || tp === 'custom' ? 0.16 : 0.12;
  return { body: B.build(), glass: G.build(), wheels: [{ x: 0, y: r, z: zf, r, front: true, w: wf }, { x: 0, y: r, z: zr, r, w: wf * 1.2 }], L: wb + r * 2 + 0.1, W: 0.8 };
}
function piloto(B, o) {
  const hip = [0, o.yb + 0.12, o.z0];
  const sh = [0, o.yb + 0.66 - o.inclina * 0.25, o.z0 + 0.12 + o.inclina * 0.55];
  B.beam(hip, sh, 0.16, o.jaq, 7);                                         // tronco
  B.box(0, sh[1] - 0.12, sh[2] - 0.02, 0.38, 0.16, 0.2, o.jaq);           // ombros
  const cab = [0, sh[1] + 0.25, sh[2] + 0.04];
  B.blob(cab[0], cab[1], cab[2], 0.15, 0.15, 0.165, o.cap, 9, 6);          // capacete
  B.box(0, cab[1] - 0.04, cab[2] + 0.1, 0.2, 0.09, 0.08, '#121418');       // viseira
  for (const sx of [1, -1]) {
    const om = [sx * 0.18, sh[1] - 0.04, sh[2]];
    if (o.abraca) { const m = [sx * 0.16, hip[1] + 0.18, hip[2] + 0.36]; B.beam(om, [sx * 0.2, hip[1] + 0.22, hip[2] + 0.18], 0.05, o.jaq); B.beam([sx * 0.2, hip[1] + 0.22, hip[2] + 0.18], m, 0.045, o.jaq); }
    else {
      const mao = [sx * 0.3, o.gy + 0.02, o.gz];
      const cot = [sx * 0.24, (om[1] + mao[1]) / 2 - 0.06, (om[2] + mao[2]) / 2 - 0.02];
      B.beam(om, cot, 0.05, o.jaq); B.beam(cot, mao, 0.045, o.jaq); B.box(mao[0], mao[1] - 0.03, mao[2], 0.07, 0.06, 0.08, '#141414');
    }
    const joelho = [sx * 0.2, o.yb + 0.04, o.z0 + 0.38], pe = [sx * 0.17, 0.32, o.z0 + 0.3 + o.pe];
    B.beam([sx * 0.11, hip[1] - 0.02, hip[2]], joelho, 0.07, o.calca); B.beam(joelho, pe, 0.06, o.calca);
    B.box(pe[0], pe[1] - 0.06, pe[2] + 0.03, 0.09, 0.08, 0.2, '#161616');  // bota
  }
}

// ---------- reboques (carreta e sanfona do ônibus articulado) ----------
// devolvem a carroceria do reboque com origem no centro dele; "eng" = distância do centro até o pino
function reboqueCarreta(t) {
  const B = new GeoBuilder(), G = new GeoBuilder();
  const L = t.L, W = 2.5, hw = W / 2, zf = L / 2, zr = -L / 2, r = 0.5;
  const y0 = 1.15;
  B.box(0, y0 - 0.25, 0, W * 0.55, 0.25, L * 0.97, UNDER);                       // longarinas
  for (const sx of [1, -1]) { B.box(sx * hw * 0.9, 0.55, zr + 3.2, 0.06, 0.32, 3.6, '#c9c9c4'); }  // protetor lateral
  if (t.carga === 'graneleiro') {
    B.box(0, y0, 0, W, 0.12, L, '#3a3326');
    for (const sx of [1, -1]) caixaChanfrada(B, sx * (hw - 0.04), y0 + 0.12, 0, 0.08, 1.3, L, PAINT, 0.02);
    caixaChanfrada(B, 0, y0 + 0.12, zf - 0.04, W, 1.3, 0.08, PAINT, 0.02);
    caixaChanfrada(B, 0, y0 + 0.12, zr + 0.04, W, 1.3, 0.08, PAINT, 0.02);
    for (let k = 0; k < 7; k++) B.box(0, y0 + 1.42, zr + 0.8 + k * (L - 1.6) / 6, W * 0.96, 0.06, 0.06, '#2a2b2e');
    B.blob(0, y0 + 1.25, 0, hw * 0.85, 0.45, L * 0.42, '#c9a85a', 10, 4);          // grãos aparecendo
  } else if (t.carga === 'tanque') {
    B.box(0, y0, 0, W * 0.7, 0.12, L, '#2a2b2e');
    B.beam([0, y0 + 1.05, zf - 0.2], [0, y0 + 1.05, zr + 0.2], 1.05, PAINT, 16);
    for (const zz of [zf - 0.2, zr + 0.2]) B.blob(0, y0 + 1.05, zz, 1.02, 1.02, 0.25, '#d9dadc', 12, 5);
    B.box(0, y0 + 2.1, 0, 0.6, 0.08, L * 0.8, '#7a7d80');                          // passarela
    for (let k = 0; k < 3; k++) B.cyl(0, y0 + 2.08, -2 + k * 2, 0.25, 0.12, '#9aa0a6', 10);
  } else {
    // baú (pintura = cor do baú), frisos verticais e portas traseiras
    caixaChanfrada(B, 0, y0, 0, W, 2.75, L, PAINT, 0.06, '#dcdcd8');
    for (let k = 0; k < 14; k++) for (const sx of [1, -1]) ladoQuad(B, sx * (hw + 0.004), zr + 0.3 + k * (L - 0.6) / 13 - 0.02, zr + 0.3 + k * (L - 0.6) / 13 + 0.02, y0 + 0.05, y0 + 2.7, '#b7b7b2');
    frenteQuad(B, zr - 0.006, -0.02, 0.02, y0 + 0.05, y0 + 2.7, '#3a3b3e');
    for (const sx of [1, -1]) frenteQuad(B, zr - 0.008, sx * 0.55, sx * 0.62, y0 + 0.2, y0 + 2.5, CHROME);
  }
  // pés de apoio e pino na frente
  for (const sx of [1, -1]) B.beam([sx * 0.8, y0 - 0.2, zf - 2.2], [sx * 0.8, 0.25, zf - 2.2], 0.06, '#2a2b2e');
  // para-choque, lanternas e placa
  B.box(0, 0.55, zr + 0.1, W * 0.9, 0.16, 0.12, '#1a1a1b');
  for (const sx of [1, -1]) { frenteQuad(B, zr - 0.012, sx * 0.75, sx * 1.15, 0.78, 0.92, TAIL); frenteQuad(B, zr - 0.012, sx * 0.5, sx * 0.72, 0.78, 0.92, AMBER); }
  frenteQuad(B, zr - 0.02, -0.2, 0.2, 0.62, 0.75, PLATE);
  const eixos = [zr + 1.4, zr + 2.7, zr + 4.0];
  for (const sx of [1, -1]) for (const ez of eixos) caixaRoda(B, sx * (hw + 0.006), ez, r, r + 0.12);
  const wheels = eixos.flatMap((z) => [{ x: hw - 0.13, y: r, z, r, w: 0.28 }, { x: -hw + 0.13, y: r, z, r, w: 0.28 }, { x: hw - 0.5, y: r, z, r, w: 0.26 }, { x: -hw + 0.5, y: r, z, r, w: 0.26 }]);
  return { body: B.build(), glass: G.build(), wheels, L, W, eng: L / 2 - 1.0 };
}
function reboqueOnibus(t) {
  // parte de trás do ônibus articulado: carroceria com janelas, sanfona na frente, motor atrás
  const m = grande({ tipo: 'onibus', L: t.L, W: 2.5, r: 0.5, semFrente: true, cores: t.cores });
  const B = new GeoBuilder();
  // sanfona (anéis escuros) na frente
  for (let k = 0; k < 6; k++) caixaChanfrada(B, 0, 0.35, t.L / 2 + 0.1 + k * 0.13, 2.36 - (k % 2) * 0.06, 2.7, 0.12, '#202124', 0.25);
  const sanfona = B.build();
  return { body: mergeGeo(m.body, sanfona), glass: m.glass, wheels: m.wheels.filter((w) => !w.front), L: t.L, W: 2.5, eng: t.L / 2 + 0.75 };
}
function mergeGeo(a, b) {
  const out = a.clone();
  for (const k of Object.keys(a.attributes)) {
    const A = a.attributes[k], Bt = b.attributes[k];
    if (!Bt) continue;
    const arr = new A.array.constructor(A.array.length + Bt.array.length); arr.set(A.array); arr.set(Bt.array, A.array.length);
    out.setAttribute(k, new A.constructor(arr, A.itemSize, A.normalized));
  }
  if (a.index || b.index) {
    const ia = a.index ? Array.from(a.index.array) : [...Array(a.attributes.position.count).keys()];
    const n = a.attributes.position.count;
    const ib = (b.index ? Array.from(b.index.array) : [...Array(b.attributes.position.count).keys()]).map((q) => q + n);
    out.setIndex(ia.concat(ib));
  }
  return out;
}

// ---------- catálogo ----------
// tipos do trânsito -> modelos. 60 modelos: 25 de passeio, 10 motos, 15 caminhões e utilitários,
// 10 ônibus e veículos públicos (desenhos próprios, sem marcas de verdade)
export const MODELOS_DO_TIPO = {
  popular: ['hatch', 'hatch2', 'hatchMini', 'hatchCompacto', 'hatchEsporte', 'hatchTaxi'],
  sedan: ['sedanC', 'sedanM', 'sedanG', 'cupe', 'perua', 'sedanTaxi', 'eletrico'],
  suv: ['suv', 'suvC', 'suvG', 'crossover', 'jipe', 'minivan'],
  picape: ['picape', 'picapeP', 'picapeCD', 'picapeTrab'],
  moto: ['motoRua', 'motoNaked', 'scooter', 'motoTrail', 'motoCustom', 'motoEsporte', 'motoCargo', 'cinquentinha', 'bigTrail', 'mototaxi'],
  van: ['van', 'vanAlta', 'furgaoP'],
  entrega: ['vuc', 'vucAberto', 'vucRefrig', 'guincho'],
  caminhao: ['caminhao', 'caminhaoGrade', 'caminhaoTanque', 'basculante', 'betoneira', 'carreta', 'carretaGraos', 'carretaTanque'],
  onibus: ['onibus', 'onibusPisoBaixo', 'micro', 'onibusArticulado'],
  policia: ['policia', 'policiaSuv'], ambulancia: ['ambulancia', 'ambulanciaUti'], bombeiros: ['bombeiros', 'bombeirosEscada'], lixo: ['lixo', 'lixoCompacto']
};
const taxi = (B, M, e) => { caixa(B, 0, e.yt + 0.01, -0.15, 0.62, 0.16, 0.24, '#f2c230'); frenteQuad(B, -0.15 + 0.121, -0.26, 0.26, e.yt + 0.04, e.yt + 0.14, '#202020'); for (const s of [1, -1]) ladoQuad(B, s * (e.hw + 0.006), -1.2, 1.0, e.yb - 0.3, e.yb - 0.22, '#f2c230'); };
const rack = (B, M, e) => { for (const s of [1, -1]) caixa(B, s * e.hw * 0.62, e.yt + 0.01, -0.2, 0.05, 0.06, M.L * 0.45, '#2a2b2e'); };
const giroflex = (B, e, z, w = 1.05) => { caixa(B, 0, e.yt + 0.02, z, w, 0.1, 0.28, '#1a1a1c'); caixa(B, -w / 4, e.yt + 0.06, z, w * 0.4, 0.1, 0.24, '#2050d0'); caixa(B, w / 4, e.yt + 0.06, z, w * 0.4, 0.1, 0.24, '#d02020'); };
const BUILD = {
  // ----- passeio (25) -----
  hatch: () => carroPasseio({ L: 3.9, W: 1.68, H: 1.47, r: 0.3, cintura: 0.9, capo: 0.22, inclPB: 1.25, trasP: 0.0, inclVg: 0.35, balF: 0.2, balT: 0.17 }),
  hatch2: () => carroPasseio({ L: 3.95, W: 1.7, H: 1.5, r: 0.31, cintura: 0.92, capo: 0.24, inclPB: 1.15, trasP: 0.0, inclVg: 0.25, balF: 0.19, balT: 0.16, portas4: true }),
  hatchMini: () => carroPasseio({ L: 3.55, W: 1.62, H: 1.5, r: 0.28, cintura: 0.9, capo: 0.17, inclPB: 1.05, trasP: 0.0, inclVg: 0.12, balF: 0.17, balT: 0.13 }),
  hatchCompacto: () => carroPasseio({ L: 4.05, W: 1.73, H: 1.53, r: 0.31, cintura: 0.95, capo: 0.25, inclPB: 1.2, trasP: 0.0, inclVg: 0.45, balF: 0.2, balT: 0.16, portas4: true, grade: '#5a5e64' }),
  hatchEsporte: () => carroPasseio({ L: 4.1, W: 1.76, H: 1.4, r: 0.32, cintura: 0.86, capo: 0.26, inclPB: 1.55, trasP: 0.0, inclVg: 0.6, balF: 0.2, balT: 0.15, parachoque: '#111214', extra: (B, M, e) => { caixa(B, 0, e.yt - 0.06, e.zr + 0.2, 1.3, 0.05, 0.25, '#151617'); } }),
  hatchTaxi: () => carroPasseio({ L: 3.95, W: 1.7, H: 1.5, r: 0.31, cintura: 0.92, capo: 0.24, inclPB: 1.15, trasP: 0.0, inclVg: 0.25, balF: 0.19, balT: 0.16, portas4: true, extra: taxi }),
  sedanC: () => carroPasseio({ L: 4.45, W: 1.72, H: 1.46, r: 0.31, cintura: 0.9, capo: 0.24, inclPB: 1.3, trasP: 0.2, inclVg: 0.9, balF: 0.19, balT: 0.21, portas4: true }),
  sedanM: () => carroPasseio({ L: 4.6, W: 1.79, H: 1.44, r: 0.33, cintura: 0.88, capo: 0.27, inclPB: 1.45, trasP: 0.19, inclVg: 1.0, balF: 0.19, balT: 0.21, portas4: true }),
  sedanG: () => carroPasseio({ L: 4.95, W: 1.85, H: 1.45, r: 0.34, cintura: 0.9, capo: 0.29, inclPB: 1.5, trasP: 0.2, inclVg: 1.1, balF: 0.18, balT: 0.21, portas4: true, grade: '#8a9098' }),
  cupe: () => carroPasseio({ L: 4.55, W: 1.82, H: 1.33, r: 0.34, cintura: 0.84, capo: 0.31, inclPB: 1.75, trasP: 0.15, inclVg: 1.5, balF: 0.18, balT: 0.19, parachoque: '#111214' }),
  perua: () => carroPasseio({ L: 4.6, W: 1.75, H: 1.5, r: 0.31, cintura: 0.9, capo: 0.24, inclPB: 1.25, trasP: 0.0, inclVg: 0.18, balF: 0.18, balT: 0.2, portas4: true, extra: rack }),
  sedanTaxi: () => carroPasseio({ L: 4.45, W: 1.72, H: 1.46, r: 0.31, cintura: 0.9, capo: 0.24, inclPB: 1.3, trasP: 0.2, inclVg: 0.9, balF: 0.19, balT: 0.21, portas4: true, extra: taxi }),
  eletrico: () => carroPasseio({ L: 4.7, W: 1.86, H: 1.44, r: 0.34, cintura: 0.88, capo: 0.2, inclPB: 1.7, trasP: 0.1, inclVg: 1.6, balF: 0.17, balT: 0.17, portas4: true, eletrico: true }),
  suv: () => carroPasseio({ L: 4.45, W: 1.84, H: 1.68, r: 0.36, alto: 0.08, cintura: 1.05, capo: 0.24, inclPB: 1.0, trasP: 0.0, inclVg: 0.2, balF: 0.18, balT: 0.17, portas4: true, extra: rack }),
  suvC: () => carroPasseio({ L: 4.2, W: 1.78, H: 1.62, r: 0.34, alto: 0.07, cintura: 1.0, capo: 0.23, inclPB: 1.05, trasP: 0.0, inclVg: 0.3, balF: 0.18, balT: 0.16, portas4: true, parachoque: '#2a2b2d' }),
  suvG: () => carroPasseio({ L: 4.9, W: 1.92, H: 1.78, r: 0.38, alto: 0.1, cintura: 1.1, capo: 0.24, inclPB: 0.95, trasP: 0.0, inclVg: 0.15, balF: 0.17, balT: 0.17, portas4: true, grade: '#9aa0a8', extra: rack }),
  crossover: () => carroPasseio({ L: 4.35, W: 1.8, H: 1.58, r: 0.34, alto: 0.06, cintura: 0.98, capo: 0.25, inclPB: 1.25, trasP: 0.0, inclVg: 0.55, balF: 0.19, balT: 0.16, portas4: true, parachoque: '#222326' }),
  jipe: () => carroPasseio({ L: 4.0, W: 1.82, H: 1.8, r: 0.4, alto: 0.14, cintura: 1.12, capo: 0.24, inclPB: 0.55, trasP: 0.0, inclVg: 0.02, balF: 0.15, balT: 0.13, grade: '#202124', parachoque: '#1a1b1c', extra: (B, M, e) => { B.beam([0, e.yb - 0.05, e.zr - 0.12], [0, e.yb - 0.05, e.zr - 0.4], 0.38, '#1a1a1b', 12); rack(B, M, e); } }),
  minivan: () => carroPasseio({ L: 4.6, W: 1.8, H: 1.72, r: 0.33, alto: 0.03, cintura: 0.98, capo: 0.16, inclPB: 0.8, trasP: 0.0, inclVg: 0.15, balF: 0.17, balT: 0.16, portas4: true }),
  picape: () => picape({ L: 5.2, W: 1.86, H: 1.78, r: 0.37, alto: 0.12, cintura: 1.12, capo: 0.21, inclPB: 1.0, trasP: 0.0, inclVg: 0.08, balF: 0.17, balT: 0.2, extra: cacamba(0.21, 0.38, 0.42) }),
  picapeP: () => picape({ L: 4.5, W: 1.72, H: 1.55, r: 0.32, alto: 0.04, cintura: 0.95, capo: 0.24, inclPB: 1.15, trasP: 0.0, inclVg: 0.1, balF: 0.18, balT: 0.17, extra: cacamba(0.2, 0.36, 0.4) }),
  picapeCD: () => picapeCab({ L: 5.35, W: 1.88, H: 1.82, r: 0.38, alto: 0.12, cintura: 1.12, capo: 0.21, inclPB: 1.0, balF: 0.16, balT: 0.19, trasP: 0.3, portas4: true, extra: cacamba(0.16, 0.28, 0.31) }),
  picapeTrab: () => picape({ L: 5.2, W: 1.86, H: 1.78, r: 0.37, alto: 0.12, cintura: 1.12, capo: 0.21, inclPB: 1.0, trasP: 0.0, inclVg: 0.08, balF: 0.17, balT: 0.2, grade: '#202124', extra: (B, M, e) => { cacamba(0.21, 0.38, 0.42)(B, M, e); B.beam([-e.hw * 0.85, e.yb + 0.05, e.zr + M.L * 0.4], [-e.hw * 0.85, e.yt + 0.05, e.zr + M.L * 0.4], 0.035, CHROME); B.beam([e.hw * 0.85, e.yb + 0.05, e.zr + M.L * 0.4], [e.hw * 0.85, e.yt + 0.05, e.zr + M.L * 0.4], 0.035, CHROME); B.beam([-e.hw * 0.85, e.yt + 0.05, e.zr + M.L * 0.4], [e.hw * 0.85, e.yt + 0.05, e.zr + M.L * 0.4], 0.035, CHROME); caixa(B, 0, e.yb, e.zr + M.L * 0.18, M.W * 0.6, 0.45, 0.9, '#8a6a3a'); } }),
  policia: () => carroPasseio({ L: 4.5, W: 1.76, H: 1.46, r: 0.32, cintura: 0.9, capo: 0.25, inclPB: 1.35, trasP: 0.2, inclVg: 0.95, balF: 0.19, balT: 0.21, portas4: true, extra: (B, M, e) => { giroflex(B, e, -0.3); for (const s of [1, -1]) ladoQuad(B, s * (e.hw + 0.006), -1.6, 1.3, e.yb - 0.35, e.yb - 0.2, '#1a3a8a'); } }),
  policiaSuv: () => carroPasseio({ L: 4.6, W: 1.86, H: 1.72, r: 0.37, alto: 0.08, cintura: 1.05, capo: 0.24, inclPB: 1.0, trasP: 0.0, inclVg: 0.2, balF: 0.18, balT: 0.17, portas4: true, parachoque: '#111214', extra: (B, M, e) => { giroflex(B, e, -0.1, 1.2); for (const s of [1, -1]) ladoQuad(B, s * (e.hw + 0.006), -1.7, 1.4, e.yb - 0.4, e.yb - 0.22, '#1a3a8a'); caixa(B, 0, e.y0 + 0.1, e.zf + 0.02, 1.3, 0.45, 0.12, '#151515'); } }),
  // ----- motos (10) -----
  motoRua: () => moto({ tipo: 'rua', jaqueta: '#2a3a6a', capacete: '#d8d8d8' }),
  motoNaked: () => moto({ tipo: 'naked', wb: 1.4, r: 0.32, jaqueta: '#1c1c1e', calca: '#24324a', capacete: '#1d1d20' }),
  scooter: () => moto({ tipo: 'scooter', wb: 1.3, r: 0.25, jaqueta: '#8a2a2a', calca: '#2c3a55', capacete: '#f0f0f0' }),
  motoTrail: () => moto({ tipo: 'trail', wb: 1.42, r: 0.36, jaqueta: '#3a5a2a', calca: '#3a3328', capacete: '#e0a020' }),
  motoCustom: () => moto({ tipo: 'custom', wb: 1.55, r: 0.33, jaqueta: '#18181a', calca: '#22262c', capacete: '#2a2a2c' }),
  motoEsporte: () => moto({ tipo: 'esporte', wb: 1.42, r: 0.32, jaqueta: '#b8202a', calca: '#18181a', capacete: '#c81e28' }),
  motoCargo: () => moto({ tipo: 'cargo', jaqueta: '#e0b020', calca: '#2c3a55', capacete: '#e0b020', bau: '#d42a20' }),
  cinquentinha: () => moto({ tipo: 'cinquenta', wb: 1.2, r: 0.24, jaqueta: '#4a7aa8', calca: '#3a3a3a', capacete: '#e8e8e8' }),
  bigTrail: () => moto({ tipo: 'bigtrail', wb: 1.52, r: 0.38, jaqueta: '#3a3d42', calca: '#2a2b2e', capacete: '#f2f2f2', bau: '#2a2b2e' }),
  mototaxi: () => moto({ tipo: 'rua', jaqueta: '#e8c020', calca: '#2a3550', capacete: '#e8c020', garupa: ['#7a3a6a', '#3a3a5a', '#f0f0f0'] }),
  // ----- utilitários e caminhões (15) -----
  van: () => grande({ tipo: 'van', L: 5.2, W: 1.98, r: 0.36, cintura: 1.05, cabH: 2.45, eixos: [5.2 / 2 - 0.85, -5.2 / 2 + 1.0] }),
  vanAlta: () => grande({ tipo: 'van', L: 5.95, W: 2.02, r: 0.37, cintura: 1.08, cabH: 2.75, eixos: [5.95 / 2 - 0.9, -5.95 / 2 + 1.15], semJanela: true }),
  furgaoP: () => grande({ tipo: 'van', L: 4.4, W: 1.72, r: 0.31, cintura: 0.98, cabH: 1.95, eixos: [4.4 / 2 - 0.75, -4.4 / 2 + 0.8], semJanela: true }),
  vuc: () => grande({ tipo: 'cam', L: 5.6, W: 2.0, r: 0.38, cintura: 1.1, cab: 1.75, cabH: 2.3, carga: 'bau', bauH: 2.25, eixos: [5.6 / 2 - 0.85, -5.6 / 2 + 1.25] }),
  vucAberto: () => grande({ tipo: 'cam', L: 5.8, W: 2.0, r: 0.38, cintura: 1.1, cab: 1.75, cabH: 2.3, carga: 'grade', bauH: 0.8, eixos: [5.8 / 2 - 0.85, -5.8 / 2 + 1.3] }),
  vucRefrig: () => grande({ tipo: 'cam', L: 6.0, W: 2.05, r: 0.38, cintura: 1.1, cab: 1.75, cabH: 2.3, carga: 'refrig', bauH: 2.3, corBau: '#f4f4f2', eixos: [6.0 / 2 - 0.85, -6.0 / 2 + 1.35] }),
  guincho: () => grande({ tipo: 'cam', L: 7.2, W: 2.2, r: 0.42, cintura: 1.2, cab: 1.9, cabH: 2.55, carga: 'plataforma', bauH: 0.3, eixos: [7.2 / 2 - 0.95, -7.2 / 2 + 1.8], corCab: PAINT }),
  caminhao: () => grande({ tipo: 'cam', L: 8.5, W: 2.4, r: 0.5, cintura: 1.3, cab: 2.1, cabH: 2.95, carga: 'bau', bauH: 2.75, eixos: [8.5 / 2 - 1.1, -8.5 / 2 + 1.9], duplo: true }),
  caminhaoGrade: () => grande({ tipo: 'cam', L: 8.8, W: 2.45, r: 0.5, cintura: 1.3, cab: 2.1, cabH: 2.95, carga: 'grade', bauH: 1.1, eixos: [8.8 / 2 - 1.1, -8.8 / 2 + 2.0], duplo: true }),
  caminhaoTanque: () => grande({ tipo: 'cam', L: 8.6, W: 2.45, r: 0.5, cintura: 1.3, cab: 2.1, cabH: 2.95, carga: 'tanque', bauH: 2.2, eixos: [8.6 / 2 - 1.1, -8.6 / 2 + 2.0], duplo: true }),
  basculante: () => grande({ tipo: 'cam', L: 8.0, W: 2.5, r: 0.52, cintura: 1.35, cab: 2.1, cabH: 3.0, carga: 'basculante', bauH: 1.3, eixos: [8.0 / 2 - 1.1, -8.0 / 2 + 1.6, -8.0 / 2 + 2.9], duplo: true }),
  betoneira: () => grande({ tipo: 'cam', L: 8.2, W: 2.5, r: 0.52, cintura: 1.35, cab: 2.1, cabH: 3.0, carga: 'betoneira', bauH: 2.4, eixos: [8.2 / 2 - 1.1, -8.2 / 2 + 1.6, -8.2 / 2 + 2.9], duplo: true }),
  carreta: () => articulado(grande({ tipo: 'cam', L: 6.2, W: 2.5, r: 0.52, cintura: 1.35, cab: 2.4, cabH: 3.15, carga: 'cavalo', bauH: 0, eixos: [6.2 / 2 - 1.1, -6.2 / 2 + 1.2], duplo: true }), reboqueCarreta({ L: 12.5, carga: 'bau' }), -6.2 / 2 + 1.25),
  carretaGraos: () => articulado(grande({ tipo: 'cam', L: 6.2, W: 2.5, r: 0.52, cintura: 1.35, cab: 2.4, cabH: 3.15, carga: 'cavalo', bauH: 0, eixos: [6.2 / 2 - 1.1, -6.2 / 2 + 1.2], duplo: true, corCab: '#c8c8c4' }), reboqueCarreta({ L: 12, carga: 'graneleiro' }), -6.2 / 2 + 1.25),
  carretaTanque: () => articulado(grande({ tipo: 'cam', L: 6.2, W: 2.5, r: 0.52, cintura: 1.35, cab: 2.4, cabH: 3.15, carga: 'cavalo', bauH: 0, eixos: [6.2 / 2 - 1.1, -6.2 / 2 + 1.2], duplo: true }), reboqueCarreta({ L: 11.5, carga: 'tanque' }), -6.2 / 2 + 1.25),
  // ----- ônibus e públicos (10) -----
  onibus: () => grande({ tipo: 'onibus', L: 12, W: 2.5, r: 0.5 }),
  onibusPisoBaixo: () => grande({ tipo: 'onibus', L: 12.4, W: 2.5, r: 0.48, H: 3.0, piso: 0.32, cores: ['#2a9a4a', '#f2f2ee'] }),
  micro: () => grande({ tipo: 'onibus', L: 8.4, W: 2.3, r: 0.44, H: 2.85, cores: ['#d0402a', '#f0c030'], portas: 1 }),
  onibusArticulado: () => articulado(grande({ tipo: 'onibus', L: 11.2, W: 2.5, r: 0.5, semTras: true, cores: ['#c03030', '#f2f2ee'] }), reboqueOnibus({ L: 7.4, cores: ['#c03030', '#f2f2ee'] }), -11.2 / 2 - 0.35),
  ambulancia: () => grande({ tipo: 'van', L: 5.6, W: 2.02, r: 0.37, cintura: 1.05, cabH: 2.6, eixos: [5.6 / 2 - 0.9, -5.6 / 2 + 1.1], extra: (B, M, e) => { for (const s of [1, -1]) { ladoQuad(B, s * (e.hw + 0.008), e.zr + 0.2, e.zf - 0.5, e.yb - 0.1, e.yb + 0.15, '#d02020'); } caixa(B, 0, e.yt + 0.02, e.zf - 1.0, 1.2, 0.14, 0.3, '#d02020'); } }),
  ambulanciaUti: () => grande({ tipo: 'cam', L: 6.6, W: 2.2, r: 0.4, cintura: 1.15, cab: 1.9, cabH: 2.55, carga: 'bau', bauH: 2.4, corBau: PAINT, eixos: [6.6 / 2 - 0.9, -6.6 / 2 + 1.4], extra: (B, M, e) => { for (const s of [1, -1]) { ladoQuad(B, s * (e.hw + 0.03), e.zr + 0.2, e.zf - 2.0, 1.2, 1.5, '#d02020'); ladoQuad(B, s * (e.hw + 0.03), e.zr + 1.6, e.zr + 2.2, 1.7, 2.3, '#d02020'); } caixa(B, 0, 2.55, e.zf - 0.9, 1.3, 0.14, 0.3, '#d02020'); } }),
  bombeiros: () => grande({ tipo: 'cam', L: 9, W: 2.5, r: 0.52, cintura: 1.35, cab: 2.6, cabH: 3.0, carga: 'escada', bauH: 2.4, corBau: PAINT, eixos: [9 / 2 - 1.2, -9 / 2 + 2.0], duplo: true, extra: (B, M, e) => { caixa(B, 0, e.yt + 0.02, e.zf - 0.9, 1.4, 0.16, 0.3, '#2050d0'); } }),
  bombeirosEscada: () => grande({ tipo: 'cam', L: 10.5, W: 2.5, r: 0.52, cintura: 1.35, cab: 2.6, cabH: 3.0, carga: 'autoescada', bauH: 1.9, corBau: PAINT, eixos: [10.5 / 2 - 1.2, -10.5 / 2 + 1.6, -10.5 / 2 + 2.9], duplo: true, extra: (B, M, e) => { caixa(B, 0, e.yt + 0.02, e.zf - 0.9, 1.4, 0.16, 0.3, '#2050d0'); } }),
  lixo: () => grande({ tipo: 'cam', L: 8.2, W: 2.45, r: 0.5, cintura: 1.3, cab: 2.1, cabH: 2.9, carga: 'lixo', bauH: 2.6, eixos: [8.2 / 2 - 1.1, -8.2 / 2 + 2.0], duplo: true }),
  lixoCompacto: () => grande({ tipo: 'cam', L: 6.4, W: 2.2, r: 0.42, cintura: 1.15, cab: 1.85, cabH: 2.5, carga: 'lixo', bauH: 2.1, corBau: '#2a8a3a', eixos: [6.4 / 2 - 0.9, -6.4 / 2 + 1.5] })
};
// caçamba da picape (fundo, laterais e tampa)
function cacamba(fz0, fl, fz) {
  return (B, M, e) => {
    caixa(B, 0, e.yb - 0.02, e.zr + M.L * fz0, M.W * 0.92, 0.04, M.L * fl, '#1c1d1f');
    caixa(B, 0, e.yb + 0.2, e.zr + M.L * fz, M.W * 0.9, 0.08, 0.05, '#2a2b2e');
  };
}
// picape cabine dupla: cabine mais comprida (vigia mais atrás)
function picapeCab(t) { return carroPasseio({ ...t, inclVg: 0.06 }); }
// junta o cavalo (ou a parte da frente do ônibus) com o reboque: o comprimento total vale para a
// simulação; o desenho do cavalo vai à frente e o reboque segue o pino (vira atrás nas curvas)
function articulado(cab, reb, pino) {
  const total = cab.L / 2 - pino + reb.eng + reb.L / 2;
  return { ...cab, reb, pino, total, dz: total / 2 - cab.L / 2 };
}
// suaviza as normais entre faces vizinhas da mesma cor com ângulo pequeno (lataria arredondada, quinas vivas ficam)
export function suaviza(geo, maxGraus = 42) {
  const pos = geo.attributes.position.array, nor = geo.attributes.normal.array, col = geo.attributes.color ? geo.attributes.color.array : null;
  const n = pos.length / 3, lim = Math.cos(maxGraus * Math.PI / 180);
  const grupos = new Map();
  for (let i = 0; i < n; i++) {
    const k = Math.round(pos[i * 3] * 200) + ',' + Math.round(pos[i * 3 + 1] * 200) + ',' + Math.round(pos[i * 3 + 2] * 200) + (col ? ',' + Math.round(col[i * 3] * 50) + Math.round(col[i * 3 + 1] * 50) : '');
    let g = grupos.get(k); if (!g) grupos.set(k, g = []); g.push(i);
  }
  const out = new Float32Array(nor.length);
  for (const g of grupos.values()) for (const i of g) {
    let x = 0, y = 0, z = 0;
    for (const j of g) { const d = nor[i * 3] * nor[j * 3] + nor[i * 3 + 1] * nor[j * 3 + 1] + nor[i * 3 + 2] * nor[j * 3 + 2]; if (d >= lim) { x += nor[j * 3]; y += nor[j * 3 + 1]; z += nor[j * 3 + 2]; } }
    const L = Math.hypot(x, y, z) || 1; out[i * 3] = x / L; out[i * 3 + 1] = y / L; out[i * 3 + 2] = z / L;
  }
  geo.attributes.normal.array.set(out); geo.attributes.normal.needsUpdate = true;
  return geo;
}
const cache = new Map();
export function modeloCarro(nome) {
  if (!cache.has(nome)) { const m = BUILD[nome](); suaviza(m.body); suaviza(m.glass, 30); if (m.reb) { suaviza(m.reb.body); suaviza(m.reb.glass, 30); } cache.set(nome, m); }
  return cache.get(nome);
}

// roda detalhada (raio 1, largura 1, eixo de giro = X): pneu com banda e flanco arredondado, aro de 5 raios, cubo
export function rodaGeo() {
  const B = new GeoBuilder();
  const n = 20;
  const prof = [[-0.5, 0.78], [-0.5, 0.92], [-0.42, 1.0], [0.42, 1.0], [0.5, 0.92], [0.5, 0.78]];
  for (let i = 0; i < n; i++) {
    const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2;
    const P = (x, r, a) => [x, Math.sin(a) * r, Math.cos(a) * r];
    for (let k = 0; k < prof.length - 1; k++) {
      const [x0, r0] = prof[k], [x1, r1] = prof[k + 1];
      const col = k === 2 ? (i % 2 ? '#1a1a1b' : '#202022') : '#1d1d1f';
      qOut(B, P(x0, r0, a0), P(x1, r1, a0), P(x1, r1, a1), P(x0, r0, a1), col, [x0 * 0.2 + x1 * 0.2, 0, 0]);
    }
    // aro: anel externo (prata), raios (5) e vãos escuros, cubo
    for (const sx of [1, -1]) {
      const x = 0.46 * sx;
      const spoke = (i % 4) < 2;
      qOut(B, P(x, 0.78, a0), P(x, 0.78, a1), P(x - 0.06 * sx, 0.66, a1), P(x - 0.06 * sx, 0.66, a0), '#b9bec4', [0, 0, 0]);
      qOut(B, P(x - 0.06 * sx, 0.66, a0), P(x - 0.06 * sx, 0.66, a1), P(x - (spoke ? 0.1 : 0.28) * sx, 0.24, a1), P(x - (spoke ? 0.1 : 0.28) * sx, 0.24, a0), spoke ? '#a9aeb4' : '#2a2b2d', [0, 0, 0]);
      triOut(B, [x - 0.08 * sx, 0, 0], P(x - 0.1 * sx, 0.24, a0), P(x - 0.1 * sx, 0.24, a1), '#c9ced4', [0, 0, 0]);
    }
  }
  return B.build();
}
export { C as _C };
