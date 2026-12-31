/* ============================ TRAÇADO DE RAIOS E LUZ DINÂMICA ============================ */
// Aqui os raios são de verdade: saem da lâmpada (ou da lataria), andam pelo mapa e param no que encontram.
//  1) Farol: raios em leque que param em casa, muro, árvore, poste, carro, bicho e gente. Atrás fica sombra; a parede acesa devolve um pouco de luz.
//  2) Poste e letreiro: raios de 4 pontos da lâmpada até cada pedaço do chão, olhando a altura das casas (sombra macia na beira). Feito uma vez por poste.
//  3) Lataria e vidro do seu carro e do trânsito: cada ponto solta um raio refletido que acha prédio, janela acesa, árvore ou céu.
const Raio = { usados: 0, seg: new Float64Array(6000), feitas: 0 };
Raio.on = () => AJUSTE.raios.ligado && Settings.quality !== 'baixa';
const _rq2 = [], _rAng = [], _rOb = [];
Raio.TRANSP = { none: 1, rail: 1, fence: 1, world: 1, prop: 1 }; // baixinho ou vazado: a luz passa
// tudo que segura a luz do farol perto do ponto: retângulos virados [cx, cy, meia largura, meia altura, cos, sen, folga] e bolas (cos = 2)
Raio.junta = function (x, y, a, len, eu) {
  _rOb.length = 0; const c = Math.cos(a), s = Math.sin(a), m = len * 0.5, bx0 = Math.min(x, x + c * len) - m * Math.abs(s) - 14, bx1 = Math.max(x, x + c * len) + m * Math.abs(s) + 14, by0 = Math.min(y, y + s * len) - m * Math.abs(c) - 14, by1 = Math.max(y, y + s * len) + m * Math.abs(c) + 14;
  const poe = (cx, cy, hx, hy, co, se, folga, cor) => { const dx = cx - x, dy = cy - y, R = hx + (co === 2 ? 0 : hy), f = dx * c + dy * s; if (f < -R || f > len + R || Math.abs(-dx * s + dy * c) > f * 0.56 + R + 12) return; _rOb.push({ cx, cy, hx, hy, c: co, s: se, folga, cor }); };
  colGrid.query(bx0, by0, bx1, by1, _rq2);
  for (const o of _rq2) {
    if (this.TRANSP[o.tag] || o.dead) continue;
    if (o.t === 1) { if (o.r > 0.5 && Math.hypot(o.x - x, o.y - y) - o.r > (o.r < 5 ? 14 : 1)) poe(o.x, o.y, o.r, 0, 2, 0, 5, null); }
    else poe((o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2, (o.x1 - o.x0) / 2, (o.y1 - o.y0) / 2, 1, 0, o.tag === 'car' ? 16 : 9, o.tag === 'bld' ? 1 : null);
  }
  const carro = (v, cor) => { if (v !== eu && v.m && Math.abs(v.x - x) < len + 60 && Math.abs(v.y - y) < len + 60) poe(v.x, v.y, v.m.L / 2 - 1, v.m.W / 2 - 1, Math.cos(v.a), Math.sin(v.a), 16, cor); };
  for (const v of Traffic.cars) carro(v, v.color); if (player && Game.state !== 'menu') carro(player, player.color);
  for (const an of Animals.list) if (an.type !== 'owl' && !an.morto && !an.oculto && Math.abs(an.x - x) < len && Math.abs(an.y - y) < len && Math.hypot(an.x - x, an.y - y) > 14) poe(an.x, an.y, an.type === 'cow' || an.type === 'horse' ? 6 : 2.2, 0, 2, 0, 5, null);
  return _rOb;
};
// distância até a coisa mais perto num ângulo (Infinity = nada)
Raio.solta = function (x, y, dx, dy, max) {
  let t = max, q = null; this.usados++;
  for (const o of _rOb) {
    const ex = o.cx - x, ey = o.cy - y;
    if (o.c === 2) { const b = ex * dx + ey * dy, k = b * b - ex * ex - ey * ey + o.hx * o.hx; if (k > 0 && b > 0) { const r = b - Math.sqrt(k); if (r > 0 && r < t) { t = r; q = o; } } continue; }
    const lx = -(ex * o.c + ey * o.s), ly = -(-ex * o.s + ey * o.c), vx = dx * o.c + dy * o.s, vy = -dx * o.s + dy * o.c; let a = -1e9, b = 1e9;
    if (Math.abs(vx) < 1e-9) { if (Math.abs(lx) > o.hx) continue; } else { const p = (-o.hx - lx) / vx, r = (o.hx - lx) / vx; a = Math.min(p, r); b = Math.max(p, r); }
    if (Math.abs(vy) < 1e-9) { if (Math.abs(ly) > o.hy) continue; } else { const p = (-o.hy - ly) / vy, r = (o.hy - ly) / vy; a = Math.max(a, Math.min(p, r)); b = Math.min(b, Math.max(p, r)); }
    if (a <= b && a > 0 && a < t) { t = a; q = o; } // de dentro para fora não conta (farol encostado na parede)
  }
  this.q = q; return t;
};
// contorno do que o farol enxerga: um raio para cada quina (e um de cada lado dela), então a sombra é exata e não treme
Raio.leque = function (x, y, a, len, eu) {
  const O = this.junta(x, y, a, len, eu), AB = 0.52, A = _rAng; A.length = 0; const P = new Path2D(), c = Math.cos(a), s = Math.sin(a), hits = [];
  for (let i = 0; i <= 20; i++) A.push(-AB + i / 20 * 2 * AB);
  const poe = (px, py) => { let d = Math.atan2(py - y, px - x) - a; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < AB) A.push(d - 2e-4, d, d + 2e-4); };
  for (const o of O) {
    if (o.c === 2) { const dx = o.cx - x, dy = o.cy - y, d = Math.hypot(dx, dy); if (d > o.hx + 0.1) { const g = Math.atan2(dy, dx) - a, w = Math.asin(o.hx / d); for (const k of [-1, -0.5, 0, 0.5, 1]) { const u = Math.atan2(Math.sin(g + w * k * 0.9999), Math.cos(g + w * k * 0.9999)); if (Math.abs(u) < AB) A.push(u); } for (const k of [-1, 1]) { const u = Math.atan2(Math.sin(g + w * k * 1.0002), Math.cos(g + w * k * 1.0002)); if (Math.abs(u) < AB) A.push(u); } } continue; }
    for (const u of [-1, 1]) for (const v of [-1, 1]) poe(o.cx + o.hx * u * o.c - o.hy * v * o.s, o.cy + o.hx * u * o.s + o.hy * v * o.c);
  }
  A.sort((p, q) => p - q); P.moveTo(x - c * 6 + s * 16, y - s * 6 - c * 16); P.lineTo(x + s * 16, y - c * 16);
  for (let i = 0; i < A.length; i++) {
    const dx = Math.cos(a + A[i]), dy = Math.sin(a + A[i]), t = this.solta(x, y, dx, dy, len * 1.05), o = this.q, e = o ? t + o.folga : t; P.lineTo(x + dx * e, y + dy * e); // a folga acende a cara da parede ou do carro
    if (o) hits.push([x + dx * t, y + dy * t, t, A[i], o, dx, dy]);
  }
  P.lineTo(x - s * 16, y + c * 16); P.lineTo(x - c * 6 - s * 16, y - s * 6 + c * 16); P.closePath(); P.hits = hits; P.x = x; P.y = y; P.len = len; return P;
};
// um leque por farol e por quadro (a mesma conta serve para a luz, o brilho e o relevo do chão)
Raio.farol = function (c, lado, x, y, a, len) {
  if (!this.on()) return null; const M = c._raio || (c._raio = {}); if (M[lado] && M[lado].f === frameNo && M[lado].len === len) return M[lado].P;
  const P = this.leque(x, y, a, len, c); M[lado] = { f: frameNo, len, P }; return P;
};
// luz que bate na parede e volta para o chão, com a cor da parede ou do carro
Raio.volta = function (g, P, forca) {
  if (!P || !AJUSTE.raios.volta) return; let ult = -9; g.globalCompositeOperation = 'lighter';
  for (const [x, y, t, an, o, dx, dy] of P.hits) {
    if (an - ult < 0.05) continue; ult = an; const f = Math.pow(Math.max(0, 1 - t / P.len), 1.6) * (1 - suave(0.12, 0.48, Math.abs(an))) * forca * AJUSTE.raios.volta * (o.c === 2 ? 0.25 : 1); if (f < 0.02) continue;
    if (o.cor === 1) { rendGrid.query(o.cx - 1, o.cy - 1, o.cx + 1, o.cy + 1, _rq2); const b = _rq2.find((q) => q.kind === 'bld'); o.cor = b ? b.wall : null; }
    const r = 46 + t * 0.12; g.globalAlpha = Math.min(0.3, f * 0.16); g.drawImage(luzSprite(LSPR, this.corClara(o.cor), 0.75), x - dx * 10 - r, y - dy * 10 - r, r * 2, r * 2);
  }
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
};
Raio.corClara = function (h) { if (typeof h !== 'string' || h[0] !== '#') return '#ffe9c4'; const M = this._cl || (this._cl = {}); if (M[h]) return M[h]; const c = hexToRgb(h), m = Math.max(...c, 60); return (M[h] = '#' + c.map((v, i) => Math.round(clamp(v / m * [255, 233, 196][i], 40, 255)).toString(16).padStart(2, '0')).join('')); };
/* ---------- postes e letreiros ---------- */
// mancha de luz do poste já com a sombra das casas: raio de cada pedaço do chão até 4 pontos da lâmpada
Raio.lampada = function (L, hex, k, tudo) {
  if (!this.on() || !AJUSTE.raios.postes || L.r < 60 || L.i < 0.2) return null;
  if (L.rt && L.rtk === hex + k) { L.rtu = frameNo; return L.rt; } if (L.rt === null) return null;
  if (!tudo && this.feitas >= 1) return null; // no máximo uma por quadro; as de fora da tela são feitas antes de aparecer
  rendGrid.query(L.x - L.r, L.y - L.r, L.x + L.r, L.y + L.r, _rq2); const h0 = L.lamp ? 64 : L.flood || L.canopy ? 90 : 26, B = _rq2.filter((o) => o.kind === 'bld' && o.h > 8 && !(L.x > o.x0 - 7 && L.x < o.x1 + 7 && L.y > o.y0 - 7 && L.y < o.y1 + 7) && o.x0 < L.x + L.r && o.x1 > L.x - L.r && o.y0 < L.y + L.r && o.y1 > L.y - L.r);
  if (!B.length) { L.rt = null; return null; } this.feitas++;
  const s = 64, cv = makeCanvas(s, s), g = cv.getContext('2d'), im = g.createImageData(s, s), d = im.data, R = L.r, SO = 1 - AJUSTE.raios.sombraPoste, J = [[-3, -1.5], [1.5, -3], [3, 1.5], [-1.5, 3]];
  for (let j = 0, i = 0; j < s; j++) for (let u = 0; u < s; u++, i += 4) {
    const X = L.x + ((u + 0.5) / s - 0.5) * 2 * R, Y = L.y + ((j + 0.5) / s - 0.5) * 2 * R; let teto = 0, v = 0;
    for (const b of B) if (X > b.x0 && X < b.x1 && Y > b.y0 && Y < b.y1) teto = Math.max(teto, b.h);
    for (const [jx, jy] of J) { // do chão (ou do telhado) até a lâmpada
      const ex = L.x + jx - X, ey = L.y + jy - Y; let ok = teto < h0 ? 1 : 0;
      if (ok) for (const b of B) {
        if (b.h <= teto) continue; let t0 = 0, t1 = 1;
        if (Math.abs(ex) < 1e-6) { if (X < b.x0 || X > b.x1) continue; } else { const p = (b.x0 - X) / ex, r = (b.x1 - X) / ex; t0 = Math.max(t0, Math.min(p, r)); t1 = Math.min(t1, Math.max(p, r)); }
        if (Math.abs(ey) < 1e-6) { if (Y < b.y0 || Y > b.y1) continue; } else { const p = (b.y0 - Y) / ey, r = (b.y1 - Y) / ey; t0 = Math.max(t0, Math.min(p, r)); t1 = Math.min(t1, Math.max(p, r)); }
        if (t0 < t1 && teto + (h0 - teto) * t0 < b.h) { ok = 0; break; }
      }
      v += ok; this.usados++;
    }
    d[i + 3] = 255 * lerp(SO, 1, v / 4);
  }
  g.putImageData(im, 0, 0); const S = luzSprite(LSPR, hex, k), out = makeCanvas(128, 128), o = out.getContext('2d'); o.imageSmoothingEnabled = true; o.drawImage(cv, 0, 0, 128, 128); o.globalCompositeOperation = 'source-in'; o.drawImage(S, 0, 0, 128, 128);
  L.rt = out; L.rtk = hex + k; L.rtu = frameNo; (this.vivas || (this.vivas = new Set())).add(L); return out;
};
Raio.limpa = function () { if (frameNo % 300 || !this.vivas || this.vivas.size < 160) return; for (const L of this.vivas) if (frameNo - L.rtu > 600) { L.rt = undefined; this.vivas.delete(L); } };
/* ---------- luz dinâmica: freio, seta, ré e semáforo pintam o chão e o que está perto ---------- */
Raio.dinamica = function (g, view, LF) {
  const D = AJUSTE.raios.dinamica; if (!this.on() || !D || LF < 0.05) return; const T = Game.time; g.globalCompositeOperation = 'lighter';
  const pinta = (x, y, r, hex, f) => { if (f < 0.02) return; g.globalAlpha = Math.min(1, f * D * LF); g.drawImage(luzSprite(LSPR, hex, 1), x - r, y - r, r * 2, r * 2); };
  const carro = (c, freio, re, seta) => {
    if (!inView(view, c.x, c.y, 90)) return; const I = carLightsInfo(c); c._fr = (c._fr || 0) + ((freio ? 1 : 0.22) - (c._fr || 0)) * 0.25; // acende e apaga macio
    pinta(I.rx - I.ca * 14, I.ry - I.sa * 14, 44, '#ff2418', 0.5 * c._fr); if (re) pinta(I.rx - I.ca * 18, I.ry - I.sa * 18, 46, '#f0f4ff', 0.4);
    if (seta && (T * 2.6) % 1 < 0.5) for (const [x, y] of [[I.fx, I.fy], [I.rx, I.ry]]) pinta(x + I.nx * seta * 1.7, y + I.ny * seta * 1.7, 26, '#ff9a1a', 0.45);
  };
  for (const c of Traffic.cars) { let s = c.lcBlink; if (!s && c.blink) { const n = c.e && (c.dir > 0 ? c.e.b : c.e.a); s = !n || Math.hypot(n.x - c.x, n.y - c.y) < 170 ? c.blink : 0; } carro(c, c.braking || c.hitT > 0 || c.v < 3, false, s); }
  if (player && Game.state !== 'menu') carro(player, player.braking || key.hb(), player.rev, 0);
  for (const o of _talls) if (o.kind === 'tlight' && o.down === undefined) { const st = lightState(o.node, o.axis, T); pinta(o.hx, o.hy, 74, st === 'R' ? '#ff3020' : st === 'Y' ? '#ffac10' : '#28ff78', 0.26); }
  for (const p of Particles.list) if (p.type === 'spark' && hash2(p.life * 1e4 | 0, 3) < 0.25) pinta(p.x, p.y, 20, '#ffb050', 0.2); // faísca ilumina o asfalto
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
};
/* ---------- reflexo na lataria e nos vidros ---------- */
Raio.pontos = function (m, fin, passo) { // pontos do carro que refletem: posição, para onde aponta e quanto espelha (Fresnel)
  const M = Pbr.mapa(m), id = 'rt' + fin + passo; if (M[id]) return M[id]; const P = AJUSTE.pbr, T = [null, P[fin], P.vidro, P.cromo], w = Math.ceil(M.w / passo), h = Math.ceil(M.h / passo), L = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X = Math.min(M.w - 1, x * passo + (passo >> 1)), Y = Math.min(M.h - 1, y * passo + (passo >> 1)), i = Y * M.w + X, q = T[M.mat[i]]; if (!q) continue; const nx = M.N[i * 3], ny = M.N[i * 3 + 1], nz = M.N[i * 3 + 2], f0 = lerp(0.05, 0.75, q.metal), F = f0 + (1 - f0) * Math.pow(1 - nz, 5);
    L.push((y * w + x) * 4, (X - M.w / 2) / Pbr.K, (Y - M.h / 2) / Pbr.K, nx, ny, nz, clamp((F - f0 * 0.45) * (1 - (q.verniz || q.aspero)) * (M.mat[i] === 2 ? 4.8 : 1.15), 0, 0.85));
  }
  const cv = makeCanvas(w, h), g = cv.getContext('2d', { willReadFrequently: true }); return (M[id] = { w, h, L: new Float32Array(L), cv, g, im: g.createImageData(w, h) });
};
Raio.perto = function (x, y) { // prédios e copas em volta do carro
  const B = [], A = []; rendGrid.query(x - 240, y - 240, x + 240, y + 240, _rq2);
  for (const o of _rq2) { const d = o.kind === 'bld' ? Math.hypot(Math.max(o.x0 - x, 0, x - o.x1), Math.max(o.y0 - y, 0, y - o.y1)) : Math.hypot(o.x - x, o.y - y);
    if (o.kind === 'bld' && o.h > 14 && d < 230) B.push([d - o.h * 0.6, o]); else if (o.kind === 'tree' && o.type !== 'bush' && o.down === undefined && !o.removed && d < 120) A.push([d, o]); }
  B.sort((p, q) => p[0] - q[0]); A.sort((p, q) => p[0] - q[0]); return { B: B.slice(0, 7).map((q) => { const b = q[1]; if (!b._rgb) { b._rgb = (typeof b.wall === 'string' && b.wall[0] === '#' ? hexToRgb(b.wall) : [170, 165, 155]).map((v) => Math.pow(v / 255, 1.8)); } return b; }), A: A.slice(0, 5).map((q) => q[1]) };
};
Raio.reflexo = function (m, fin, x, y, a, passo) {
  const Q = this.pontos(m, fin, passo), d = Q.im.data, L = Q.L, ca = Math.cos(a), sa = Math.sin(a), { B, A } = this.perto(x, y), E = Ceu.E, dia = Dia.sol, ex = lerp(3.4, 1.15, dia), o = [0, 0, 0], amb = Ceu.media, sun = dia * (1 - E.chuva * 0.9);
  const bri = lerp(0.6, 1, dia); this.usados += L.length / 7; const jan = Dia.noite > 0.35;
  for (let i = 0; i < L.length; i += 7) {
    const q = L[i], nz = L[i + 5], rx0 = 2 * nz * L[i + 3], ry0 = 2 * nz * L[i + 4], rz = Math.max(0.02, 2 * nz * nz - 1), rx = ca * rx0 - sa * ry0, ry = sa * rx0 + ca * ry0, px = x + ca * L[i + 1] - sa * L[i + 2], py = y + sa * L[i + 1] + ca * L[i + 2]; // olhando de cima: raio refletido
    let t = 1e9, hit = null, face = 0;
    for (const b of B) {
      let t0 = 0, t1 = (b.h - 9) / rz, f = 0; if (t1 <= 0) continue;
      if (Math.abs(rx) < 1e-6) { if (px < b.x0 || px > b.x1) continue; } else { const u = (b.x0 - px) / rx, v = (b.x1 - px) / rx, n = Math.min(u, v); if (n > t0) { t0 = n; f = 1; } t1 = Math.min(t1, Math.max(u, v)); }
      if (Math.abs(ry) < 1e-6) { if (py < b.y0 || py > b.y1) continue; } else { const u = (b.y0 - py) / ry, v = (b.y1 - py) / ry, n = Math.min(u, v); if (n > t0) { t0 = n; f = 2; } t1 = Math.min(t1, Math.max(u, v)); }
      if (f && t0 < t1 && t0 < t) { t = t0; hit = b; face = f; }
    }
    let arv = 0; for (const w of A) { const cx = w.x - px, cy = w.y - py, cz = (w.h || 40) * 0.85 - 9, bb = cx * rx + cy * ry + cz * rz, r = 20 * (w.size || 1); if (bb > 0 && bb < t && cx * cx + cy * cy + cz * cz - bb * bb < r * r) { t = bb; arv = 1; } }
    if (arv) { o[0] = amb[0] * 0.1 + sun * 0.07; o[1] = amb[1] * 0.2 + sun * 0.15; o[2] = amb[2] * 0.07 + sun * 0.03; }
    else if (hit) {
      const W = hit._rgb, sol = sun * Math.max(0, face === 1 ? -Math.sign(rx) * E.sx : -Math.sign(ry) * E.sy) * 1.5, hz = 9 + rz * t, al = face === 1 ? py + ry * t : px + rx * t, ca2 = Math.floor(al / 13), an = Math.floor(hz / 13), vao = al / 13 - ca2 > 0.25 && al / 13 - ca2 < 0.78 && hz / 13 - an > 0.3 && hz / 13 - an < 0.8 && hz < hit.h - 5;
      for (let k = 0; k < 3; k++) o[k] = W[k] * (amb[k] * 0.7 + sol); if (vao) { if (jan && hash2(ca2 * 7 + (hit.x0 | 0), an * 13 + face) > 0.58) { o[0] = 1.5; o[1] = 1; o[2] = 0.5; } else { o[0] *= 0.35; o[1] *= 0.4; o[2] *= 0.5; } }
    } else Ceu.olha(rx, ry, rz, o);
    d[q] = Ceu.expo(o[0], ex) * bri; d[q + 1] = Ceu.expo(o[1], ex) * bri; d[q + 2] = Ceu.expo(o[2], ex) * bri; d[q + 3] = 255 * L[i + 6];
  }
  Q.g.putImageData(Q.im, 0, 0); return Q;
};
// cola o reflexo (o ctx já está no lugar e no ângulo do carro)
Raio.cola = function (ctx, m, fin, x, y, a, f, passo) {
  if (!this.on() || !altaQ() || !Ceu.on() || !Ceu.pronto || !AJUSTE.raios.reflexo || f < 0.02 || m.L * Pbr.K > 330) return false;
  const Q = this.reflexo(m, fin, x, y, a, passo), w = Q.w * passo / Pbr.K, h = Q.h * passo / Pbr.K, M = Pbr.mapa(m); ctx.globalAlpha = Math.min(1, f * AJUSTE.raios.reflexo); ctx.drawImage(Q.cv, -M.w / 2 / Pbr.K, -M.h / 2 / Pbr.K, w, h); ctx.globalAlpha = 1; return true;
};
