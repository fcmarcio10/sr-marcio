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
    qOut(B, [x0, hy - 0.06, zf + 0.012], [x1, hy - 0.03, zf - 0.05], [x1, hy + 0.08, zf - 0.07], [x0, hy + 0.06, zf + 0.0], LIGHT, [0, hy, zf - 1]);
    frenteQuad(B, zf - 0.04 + 0.01, s * hw * 0.9, s * hw * 0.96, hy - 0.04, hy + 0.04, AMBER);
    // lanternas
    qOut(B, [s * hw * 0.55, o.lanternaY - 0.06, zr - 0.012], [s * hw * 0.95, o.lanternaY - 0.06, zr + 0.04], [s * hw * 0.95, o.lanternaY + 0.07, zr + 0.05], [s * hw * 0.55, o.lanternaY + 0.07, zr - 0.006], TAIL, [0, o.lanternaY, zr + 1]);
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
  // grade
  frenteQuad(B, zf + 0.006, -hw * 0.4, hw * 0.4, hy - 0.12, hy + 0.04, GRILLE);
  for (let k = 0; k < 3; k++) frenteQuad(B, zf + 0.01, -hw * 0.38, hw * 0.38, hy - 0.1 + k * 0.05, hy - 0.085 + k * 0.05, '#3a3c40');
  // para-choques (faixa saliente)
  caixa(B, 0, o.y0 + 0.08, zf - 0.06, W * 0.98, 0.2, 0.16, TRIM);
  caixa(B, 0, o.y0 + 0.1, zr + 0.06, W * 0.98, 0.2, 0.16, TRIM);
  // placas
  frenteQuad(B, zf + 0.025, -0.2, 0.2, o.y0 + 0.12, o.y0 + 0.25, PLATE);
  frenteQuad(B, zr - 0.025, -0.2, 0.2, o.lanternaY - 0.2, o.lanternaY - 0.07, PLATE);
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
  detalhes(B, M, { y0, farolY: yb - 0.12, lanternaY: yb - 0.1, cintura: yb, espelho: [zWs0 - 0.12, yb + 0.02], portas: t.portas4 ? [zWs0 - 0.05, (zWs1 + zRw1) / 2, zRw1 + 0.1] : [zWs0 - 0.05, zRw1 + 0.15], eixos, rodaY: r, rodaR: r });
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
    const H = 3.05;
    caixaChanfrada(B, 0, y0, 0, W, H - y0, L, PAINT, 0.22, '#dcdcd8');
    // faixa de janelas (vidro), para-brisa grande, letreiro, portas
    for (const s of [1, -1]) {
      const x = s * (hw + 0.004);
      qOut(G, [x, 1.25, zr + 0.6], [x, 1.25, zf - 1.3], [x, 2.55, zf - 1.3], [x, 2.55, zr + 0.6], '#ffffff', [x - s, 1.9, 0]);
      for (let k = 0; k < 8; k++) { const zz = zr + 0.6 + k * (L - 1.9) / 8; ladoQuad(B, x * 1.001, zz - 0.05, zz + 0.05, 1.25, 2.55, '#1d1f22'); }
      ladoQuad(B, x * 1.002, zr + 0.2, zf - 0.2, 0.55, 0.75, '#1e88a5');
      ladoQuad(B, x * 1.002, zr + 0.2, zf - 0.2, 0.78, 0.86, '#f0b020');
      for (const wz of [zf - L * 0.18, zr + L * 0.25]) caixaRoda(B, x * 1.003, wz, r, r + 0.1);
    }
    // portas do lado direito (x negativo é a direita de quem dirige? no Brasil a porta fica do lado direito)
    for (const dz of [zf - 1.0, -0.6]) { qOut(G, [-hw - 0.006, 0.35, dz - 0.6], [-hw - 0.006, 0.35, dz + 0.6], [-hw - 0.006, 2.55, dz + 0.6], [-hw - 0.006, 2.55, dz - 0.6], '#ffffff', [0, 1.4, dz]); ladoQuad(B, -hw - 0.008, dz - 0.03, dz + 0.03, 0.35, 2.55, '#1d1f22'); }
    qOut(G, [-hw + 0.1, 1.1, zf + 0.006], [hw - 0.1, 1.1, zf + 0.006], [hw - 0.12, 2.6, zf - 0.08], [-hw + 0.12, 2.6, zf - 0.08], '#ffffff', [0, 1.8, zf - 1]);
    frenteQuad(B, zf + 0.02, -hw * 0.7, hw * 0.7, 2.68, 2.92, '#111214');
    frenteQuad(B, zf + 0.03, -hw * 0.55, hw * 0.55, 2.72, 2.86, '#f0b020');
    qOut(G, [-hw + 0.15, 1.5, zr - 0.006], [hw - 0.15, 1.5, zr - 0.006], [hw - 0.15, 2.5, zr - 0.006], [-hw + 0.15, 2.5, zr - 0.006], '#ffffff', [0, 2, zr + 1]);
    caixa(B, 0, H, -1.0, W * 0.75, 0.32, 2.4, '#cfcfcc');
    interiorOnibus(B, W, L);
    detalhes(B, { L, W }, { y0, farolY: 0.75, lanternaY: 0.95, cintura: 1.2, espelho: [zf - 0.1, 2.3], portas: [], eixos: [], rodaY: r, rodaR: r });
    const eixos = [zf - L * 0.18, zr + L * 0.25];
    return { body: B.build(), glass: G.build(), wheels: eixos.flatMap((z, k) => [{ x: hw - 0.13, y: r, z, r, front: k === 0, w: 0.3 }, { x: -hw + 0.13, y: r, z, r, front: k === 0, w: 0.3 }, ...(k ? [{ x: hw - 0.55, y: r, z, r, w: 0.28 }, { x: -hw + 0.55, y: r, z, r, w: 0.28 }] : [])]), L, W };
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
  if (t.tipo === 'van') {
    for (const s of [1, -1]) { qOut(G, [s * (hw + 0.004), yb + 0.05, zf - 1.9], [s * (hw + 0.004), yb + 0.05, zr + 1.2], [s * (hw + 0.004), yt - 0.25, zr + 1.2], [s * (hw + 0.004), yt - 0.25, zf - 1.9], '#ffffff', [0, yb + 0.5, 0]); ladoQuad(B, s * (hw + 0.006), zf - 2.3, zf - 2.25, y0 + 0.1, yt - 0.1, '#2a2b2e'); }
  } else {
    // carroceria (baú ou caçamba)
    const bz = zr + (L - cabL - 0.25) / 2;
    const bl = L - cabL - 0.25;
    caixa(B, 0, y0 - 0.1, 0, W * 0.7, 0.28, L * 0.95, UNDER); // chassi
    if (t.carga === 'bau') caixaChanfrada(B, 0, y0 + 0.2, bz, W * 1.02, t.bauH, bl, t.corBau || '#e7e6e1', 0.08);
    else if (t.carga === 'lixo') { caixaChanfrada(B, 0, y0 + 0.2, bz + 0.2, W * 1.02, t.bauH, bl - 0.4, t.corBau || '#eceae4', 0.35); caixa(B, 0, y0 + 0.1, zr + 0.25, W * 0.96, t.bauH - 0.2, 0.5, '#5a5d60'); }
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

// ---------- catálogo ----------
// tipos do trânsito -> modelos (cada tipo tem 1 a 3 modelos diferentes)
export const MODELOS_DO_TIPO = {
  popular: ['hatch', 'hatch2'], sedan: ['sedanC', 'sedanM'], suv: ['suv'], picape: ['picape'],
  van: ['van'], entrega: ['vuc'], caminhao: ['caminhao'], onibus: ['onibus'],
  policia: ['policia'], ambulancia: ['ambulancia'], bombeiros: ['bombeiros'], lixo: ['lixo']
};
const BUILD = {
  hatch: () => carroPasseio({ L: 3.9, W: 1.68, H: 1.47, r: 0.3, cintura: 0.9, capo: 0.22, inclPB: 1.25, trasP: 0.0, inclVg: 0.35, balF: 0.2, balT: 0.17 }),
  hatch2: () => carroPasseio({ L: 3.95, W: 1.7, H: 1.5, r: 0.31, cintura: 0.92, capo: 0.24, inclPB: 1.15, trasP: 0.0, inclVg: 0.25, balF: 0.19, balT: 0.16, portas4: true }),
  sedanC: () => carroPasseio({ L: 4.45, W: 1.72, H: 1.46, r: 0.31, cintura: 0.9, capo: 0.24, inclPB: 1.3, trasP: 0.2, inclVg: 0.9, balF: 0.19, balT: 0.21, portas4: true }),
  sedanM: () => carroPasseio({ L: 4.6, W: 1.79, H: 1.44, r: 0.33, cintura: 0.88, capo: 0.27, inclPB: 1.45, trasP: 0.19, inclVg: 1.0, balF: 0.19, balT: 0.21, portas4: true }),
  suv: () => carroPasseio({ L: 4.45, W: 1.84, H: 1.68, r: 0.36, alto: 0.08, cintura: 1.05, capo: 0.24, inclPB: 1.0, trasP: 0.0, inclVg: 0.2, balF: 0.18, balT: 0.17, portas4: true, extra: (B, M, e) => { for (const s of [1, -1]) caixa(B, s * e.hw * 0.62, e.yt + 0.01, -0.2, 0.05, 0.06, M.L * 0.45, '#2a2b2e'); } }),
  picape: () => picape({ L: 5.2, W: 1.86, H: 1.78, r: 0.37, alto: 0.12, cintura: 1.12, capo: 0.21, inclPB: 1.0, trasP: 0.0, inclVg: 0.08, balF: 0.17, balT: 0.2, extra: (B, M, e) => { caixa(B, 0, e.yb - 0.02, e.zr + M.L * 0.21, M.W * 0.92, 0.04, M.L * 0.38, '#1c1d1f'); caixa(B, 0, e.yb + 0.2, e.zr + M.L * 0.42, M.W * 0.9, 0.08, 0.05, '#2a2b2e'); } }),
  van: () => grande({ tipo: 'van', L: 5.2, W: 1.98, r: 0.36, cintura: 1.05, cabH: 2.45, eixos: [5.2 / 2 - 0.85, -5.2 / 2 + 1.0] }),
  vuc: () => grande({ tipo: 'cam', L: 5.6, W: 2.0, r: 0.38, cintura: 1.1, cab: 1.75, cabH: 2.3, carga: 'bau', bauH: 2.25, eixos: [5.6 / 2 - 0.85, -5.6 / 2 + 1.25] }),
  caminhao: () => grande({ tipo: 'cam', L: 8.5, W: 2.4, r: 0.5, cintura: 1.3, cab: 2.1, cabH: 2.95, carga: 'bau', bauH: 2.75, eixos: [8.5 / 2 - 1.1, -8.5 / 2 + 1.9], duplo: true }),
  onibus: () => grande({ tipo: 'onibus', L: 12, W: 2.5, r: 0.5 }),
  policia: () => carroPasseio({ L: 4.5, W: 1.76, H: 1.46, r: 0.32, cintura: 0.9, capo: 0.25, inclPB: 1.35, trasP: 0.2, inclVg: 0.95, balF: 0.19, balT: 0.21, portas4: true, extra: (B, M, e) => { caixa(B, 0, e.yt + 0.02, -0.3, 1.05, 0.1, 0.28, '#1a1a1c'); caixa(B, -0.27, e.yt + 0.06, -0.3, 0.42, 0.1, 0.24, '#2050d0'); caixa(B, 0.27, e.yt + 0.06, -0.3, 0.42, 0.1, 0.24, '#d02020'); for (const s of [1, -1]) ladoQuad(B, s * (e.hw + 0.006), -1.6, 1.3, e.yb - 0.35, e.yb - 0.2, '#1a3a8a'); } }),
  ambulancia: () => grande({ tipo: 'van', L: 5.6, W: 2.02, r: 0.37, cintura: 1.05, cabH: 2.6, eixos: [5.6 / 2 - 0.9, -5.6 / 2 + 1.1], extra: (B, M, e) => { for (const s of [1, -1]) { ladoQuad(B, s * (e.hw + 0.008), e.zr + 0.2, e.zf - 0.5, e.yb - 0.1, e.yb + 0.15, '#d02020'); } caixa(B, 0, e.yt + 0.02, e.zf - 1.0, 1.2, 0.14, 0.3, '#d02020'); } }),
  bombeiros: () => grande({ tipo: 'cam', L: 9, W: 2.5, r: 0.52, cintura: 1.35, cab: 2.6, cabH: 3.0, carga: 'escada', bauH: 2.4, corBau: PAINT, eixos: [9 / 2 - 1.2, -9 / 2 + 2.0], duplo: true, extra: (B, M, e) => { caixa(B, 0, e.yt + 0.02, e.zf - 0.9, 1.4, 0.16, 0.3, '#2050d0'); } }),
  lixo: () => grande({ tipo: 'cam', L: 8.2, W: 2.45, r: 0.5, cintura: 1.3, cab: 2.1, cabH: 2.9, carga: 'lixo', bauH: 2.6, eixos: [8.2 / 2 - 1.1, -8.2 / 2 + 2.0], duplo: true })
};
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
  if (!cache.has(nome)) { const m = BUILD[nome](); suaviza(m.body); suaviza(m.glass, 30); cache.set(nome, m); }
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
