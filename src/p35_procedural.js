/* ============================ TEXTURAS PROCEDURAIS ============================ */
// O chão é inventado por conta: ruído suave (várias camadas) vira relevo, grão e cor, e uma segunda camada presa ao mapa
// (nunca se repete) espalha mato seco e fechado, terra clara e úmida, asfalto gasto. Tudo é assado nos blocos do chão, uma vez:
// não custa nada por quadro. Não usa o sorteio do mapa (RNG): só a posição.
const Proc = { T: {}, S: 512 };
Proc.on = () => AJUSTE.procedural.ligado;
// base: cor média (a mesma do jogo de sempre); baixo/alto: cores do fundo e do topo; relevo; grao; mancha: clara e escura presas ao mapa [r,g,b,força]
Proc.MAT = {
  grass: { baixo: '#24391c', alto: '#4d6e36', relevo: 1, grao: 0.5, fio: 1, clara: [108, 116, 58, 0.34], escura: [24, 48, 22, 0.34], tufo: 1, flor: 0.5 },
  lawn: { baixo: '#2c4b24', alto: '#4c7640', relevo: 0.7, grao: 0.4, fio: 1, clara: [104, 128, 62, 0.28], escura: [26, 58, 28, 0.3], tufo: 0.35, flor: 0.3 },
  lawn2: { baixo: '#365c2c', alto: '#558247', relevo: 0.6, grao: 0.4, fio: 1, faixa: 1, clara: [112, 136, 66, 0.22], escura: [30, 66, 30, 0.24], tufo: 0.15 },
  pasture: { baixo: '#28401e', alto: '#5a7a38', relevo: 1.1, grao: 0.5, fio: 1, clara: [120, 122, 62, 0.36], escura: [28, 54, 22, 0.34], tufo: 1.5, flor: 0.7, pedra: 0.25 },
  asphalt: { baixo: '#292b30', alto: '#42444a', liso: 0.4, relevo: 0.3, grao: 1.2, clara: [74, 74, 77, 0.2], escura: [34, 35, 40, 0.24] },
  paved: { baixo: '#2f3136', alto: '#4b4d53', liso: 0.4, relevo: 0.3, grao: 1.2, clara: [82, 82, 84, 0.2], escura: [38, 39, 44, 0.24] },
  dirt: { baixo: '#6d452d', alto: '#a87452', relevo: 1.1, torrao: 0.5, grao: 0.6, clara: [184, 138, 98, 0.36], escura: [88, 50, 30, 0.36], pedra: 1 },
  earth: { baixo: '#55402d', alto: '#846a4b', relevo: 1.1, torrao: 0.5, grao: 0.6, clara: [146, 120, 84, 0.34], escura: [70, 50, 34, 0.34], pedra: 0.8, tufo: 0.12 },
  soil: { baixo: '#3a2a1d', alto: '#664e38', relevo: 1.3, torrao: 0.8, grao: 0.6, clara: [112, 84, 58, 0.3], escura: [44, 30, 20, 0.34] },
  sand: { baixo: '#9c875f', alto: '#c6b38a', relevo: 0.8, grao: 0.45, onda: 1, clara: [208, 190, 146, 0.32], escura: [146, 124, 84, 0.26], pedra: 0.15 },
  gravel: { baixo: '#4a463f', alto: '#87816f', relevo: 0.8, torrao: 0.9, miudo: 1, grao: 1, clara: [140, 130, 110, 0.26], escura: [70, 62, 52, 0.3], pedra: 1.4 },
  urban: { baixo: '#4a4842', alto: '#66635b', relevo: 0.6, torrao: 0.3, miudo: 1, grao: 0.8, clara: [118, 112, 98, 0.26], escura: [58, 56, 50, 0.32], pedra: 0.3 },
};
// ruído que emenda nas bordas (s pontos, começando com "cel" casinhas, várias oitavas)
Proc.ruido = function (s, cel, oit, sem, ex) {
  const out = new Float32Array(s * s), curva = (t) => t * t * (3 - 2 * t); let amp = 1, tot = 0;
  for (let o = 0; o < oit; o++, cel *= 2, amp *= 0.5) {
    const cy = Math.max(1, Math.round(cel * (ex || 1))), G = new Float32Array(cel * cy), R = mulberry32(sem * 131 + o * 17 + 5); for (let i = 0; i < G.length; i++) G[i] = R();
    for (let y = 0; y < s; y++) {
      const v = y * cy / s, y0 = v | 0, fy = curva(v - y0), a = y0 * cel, b = ((y0 + 1) % cy) * cel;
      for (let x = 0; x < s; x++) { const u = x * cel / s, x0 = u | 0, fx = curva(u - x0), x1 = (x0 + 1) % cel, p = G[a + x0] + (G[a + x1] - G[a + x0]) * fx, q = G[b + x0] + (G[b + x1] - G[b + x0]) * fx; out[y * s + x] += (p + (q - p) * fy) * amp; }
    }
    tot += amp;
  }
  for (let i = 0; i < out.length; i++) out[i] = out[i] / tot * 2 - 1;
  return out;
};
Proc.campos = function () {
  if (this.F) return this.F;
  const s = this.S, g = new Float32Array(s * s), R = mulberry32(4242); for (let i = 0; i < g.length; i++) g[i] = R() * 2 - 1;
  return (this.F = { macio: this.ruido(s, 8, 4, 1), fino: this.ruido(s, 64, 2, 2), fio: this.ruido(s, 128, 2, 3, 0.35), onda: this.ruido(s, 6, 2, 4), grao: g });
};
// cor média de um desenho (para a textura nova ficar com a mesma cor de sempre: noite, dia e mapa não mudam)
Proc.media = function (cv) { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, m = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) { m[0] += d[i]; m[1] += d[i + 1]; m[2] += d[i + 2]; } return m.map((v) => v * 4 / d.length); };
Proc.textura = function (nome) {
  if (this.T[nome]) return this.T[nome];
  const M = this.MAT[nome], F = this.campos(), s = this.S, A = AJUSTE.procedural, H = new Float32Array(s * s), RL = AJUSTE.relevo.ligado, tor = RL && M.torrao ? (M.miudo ? F.pedra || (F.pedra = Relevo.caroco(s, 100, 61)) : F.torrao || (F.torrao = Relevo.caroco(s, 72, 62))) : null;
  for (let y = 0, i = 0; y < s; y++) for (let x = 0; x < s; x++, i++) {
    let h = F.macio[i] * 0.55 + F.fino[i] * 0.45; if (M.fio) h = h * 0.65 + F.fio[i] * 0.42;
    if (M.onda) h = h * 0.6 + Math.sin((y / s * 40 + F.onda[i] * 2.2) * TAU) * 0.22;
    if (tor) h = h * 0.7 + tor[i] * M.torrao * AJUSTE.relevo.torroes;
    H[i] = h;
  }
  const SB = RL ? Relevo.sombra(H, s, Math.min(1.2, M.relevo) * AJUSTE.relevo.sombra) : null;
  // a figura final tem mais pontos (nitidez.figura por passo): a altura grande é suavizada e entra um relevo miúdo próprio (grão, folha, areia) na escala da tela
  const c0 = hexToRgb(M.baixo), c1 = hexToRgb(M.alto), E = AJUSTE.nitidez.figura, Z = s * E, NZ = Z * Z, sm = s - 1, IE = E / 2, mi = AJUSTE.nitidez.miudo * (M.liso ? 0.35 : 1);
  const cv = makeCanvas(Z, Z), g = cv.getContext('2d'), im = g.createImageData(Z, Z), d = im.data, m = this.media(PSRC[nome]), soma = [0, 0, 0], HZ = new Float32Array(NZ), SZ = SB && new Float32Array(NZ), V = new Float32Array(NZ);
  for (let y = 0, i = 0; y < Z; y++) for (let x = 0; x < Z; x++, i++) {
    const u = x / E, v = y / E, X0 = u | 0, fx = u - X0, y0 = v | 0, fy = v - y0, Y0 = y0 * s, X1 = (X0 + 1) & sm, Y1 = ((y0 + 1) & sm) * s, t = (y & sm) * s + (x & sm), p0 = (1 - fx) * (1 - fy), p1 = fx * (1 - fy), p2 = (1 - fx) * fy, p3 = fx * fy;
    HZ[i] = H[Y0 + X0] * p0 + H[Y0 + X1] * p1 + H[Y1 + X0] * p2 + H[Y1 + X1] * p3 + (F.fino[t] * 0.14 + (M.fio ? F.fio[t] * 0.34 : tor ? tor[t] * M.torrao * 0.5 : 0)) * mi;
    if (SZ) SZ[i] = SB[Y0 + X0] * p0 + SB[Y0 + X1] * p1 + SB[Y1 + X0] * p2 + SB[Y1 + X1] * p3;
  }
  for (let y = 0, i = 0; y < Z; y++) for (let x = 0; x < Z; x++, i++) {
    const a = HZ[(y ? y - 1 : Z - 1) * Z + (x ? x - 1 : Z - 1)], b = HZ[(y < Z - 1 ? y + 1 : 0) * Z + (x < Z - 1 ? x + 1 : 0)], k = clamp(0.5 + HZ[i] * 0.75 * (M.liso || 1), 0, 1), t = (y & sm) * s + (x & sm);
    const l = (b - a) * -58 * (0.5 + IE * 0.5) * M.relevo * A.relevo + (F.grao[t] * 5 * mi + F.grao[((y / E) | 0) * s + ((x / E) | 0)] * 5) * M.grao + (M.faixa ? ((y / E / 32) & 1 ? 5 : -5) : 0) - (SZ ? SZ[i] : 0);
    V[i] = l; for (let c = 0; c < 3; c++) { const v = c0[c] + (c1[c] - c0[c]) * k + l; soma[c] += v; }
  }
  for (let c = 0; c < 3; c++) { const dif = m[c] - soma[c] / NZ, q = c1[c] - c0[c]; for (let i = 0; i < NZ; i++) d[i * 4 + c] = c0[c] + q * clamp(0.5 + HZ[i] * 0.75 * (M.liso || 1), 0, 1) + V[i] + dif; }
  for (let i = 3; i < d.length; i += 4) d[i] = 255;
  g.putImageData(im, 0, 0);
  if (mi && !M.liso) this.miudo(g, Z, M, c0, c1, m, mi);
  return (this.T[nome] = cv);
};
// fios de capim (gramados) ou pedrinhas e grãos (terra, areia, cascalho) desenhados um a um; metade claro, metade escuro, emendando nas bordas
Proc.miudo = function (g, Z, M, c0, c1, m, mi) {
  const R = mulberry32(M.baixo.length + c0[0] * 31 + c1[1]), q0 = Z / 1024, n = Math.round((M.fio ? 15000 : M.onda ? 9000 : 6500) * q0 ** 1.5), tm = q0 ** 0.6, // mais pontos: mais fios e pedrinhas, e menores no mapa
     cor = (c, k, a) => `rgba(${c.map((v) => Math.round(clamp(v * k, 0, 255))).join()},${(a * mi).toFixed(3)})`;
  const cl = [new Path2D(), new Path2D()], es = [new Path2D(), new Path2D()];
  for (let i = 0; i < n; i++) {
    const x = R() * Z, y = R() * Z, D = (i & 1 ? cl : es)[(i >> 1) & 1], t = R();
    for (const X of x > Z - 10 ? [x, x - Z] : x < 10 ? [x, x + Z] : [x]) for (const Y of y > Z - 10 ? [y, y - Z] : y < 10 ? [y, y + Z] : [y]) {
      if (M.fio) { const l = (4 + t * 5) * tm, w = (R() - 0.5) * 5 * tm; D.moveTo(X, Y); D.quadraticCurveTo(X + w * 0.3, Y - l * 0.6, X + w, Y - l); }
      else { const r = (M.onda ? 0.5 + t * 0.5 : 0.6 + t * t * 1.9) * tm; D.moveTo(X + r, Y); D.ellipse(X + (i & 1 ? 0 : 0.8), Y + (i & 1 ? 0 : 0.9), r, r * 0.75, 0, 0, TAU); }
    }
  }
  if (M.fio) { g.lineWidth = 1.1 * tm; g.strokeStyle = cor(c0, 0.62, 0.5); g.stroke(es[0]); g.strokeStyle = cor(c0, 0.8, 0.5); g.stroke(es[1]); g.strokeStyle = cor(c1, 1.12, 0.5); g.stroke(cl[0]); g.strokeStyle = cor(c1, 1.32, 0.42); g.stroke(cl[1]); }
  else { g.fillStyle = cor(c0, 0.6, 0.5); g.fill(es[0]); g.fillStyle = cor(c0, 0.8, 0.45); g.fill(es[1]); g.fillStyle = cor(c1, 1.1, 0.5); g.fill(cl[0]); g.fillStyle = cor(c1, 1.25, 0.42); g.fill(cl[1]); }
  const q = this.media(g.canvas), dif = q.map((v, i) => m[i] - v); // devolve a cor média
  for (const s of [1, -1]) { const k = dif.map((v) => Math.max(0, Math.round(v * s))); if (k[0] + k[1] + k[2]) { g.globalCompositeOperation = s > 0 ? 'lighter' : 'difference'; g.fillStyle = `rgb(${k.join()})`; g.fillRect(0, 0, Z, Z); } }
  g.globalCompositeOperation = 'source-over';
};
// ruído do mapa inteiro (preso à posição, nunca se repete)
Proc.mundo = function (x, y, k) {
  const x0 = Math.floor(x), y0 = Math.floor(y); let u = x - x0, v = y - y0; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const X = x0 + k * 1013, a = hash2(X, y0), b = hash2(X + 1, y0), c = hash2(X, y0 + 1), d = hash2(X + 1, y0 + 1);
  return a + (b - a) * u + (c + (d - c) * u - a - (b - a) * u) * v;
};
Proc.camada = (x, y, k) => Proc.mundo(x / 330, y / 330, k) * 0.5 + Proc.mundo(x / 120, y / 120, k + 1) * 0.3 + Proc.mundo(x / 42, y / 42, k + 2) * 0.2;
// manchas do bloco: dois campos calculados uma vez por bloco e usados por todos os materiais dele
Proc.PA = 8;
Proc.bloco = function (g, X, Y) {
  const n = CHUNK / this.PA + 2, a = new Float32Array(n * n), b = new Float32Array(n * n);
  for (let j = 0, i = 0; j < n; j++) for (let k = 0; k < n; k++, i++) { const x = X + (k - 0.5) * this.PA, y = Y + (j - 0.5) * this.PA; a[i] = suave(0.5, 0.72, this.camada(x, y, 1)); b[i] = suave(0.5, 0.72, this.camada(x, y, 7)); }
  g._proc = { X, Y, n, a, b, K: g.getTransform().a }; // K: pontos por passo do mapa
};
Proc.pinta = function (B, nome) {
  const M = this.MAT[nome], A = AJUSTE.procedural, L = Math.round(CHUNK * B.K), C = this.tela && this.tela.width === L ? this.tela : (this.tela = makeCanvas(L, L)), g = C.getContext('2d'), s = this.S, n = B.n; g.setTransform(B.K, 0, 0, B.K, 0, 0); g.imageSmoothingQuality = 'medium';
  const ox = ((B.X % s) + s) % s, oy = ((B.Y % s) + s) % s, t = this.textura(nome);
  for (let y = -oy; y < CHUNK; y += s) for (let x = -ox; x < CHUNK; x += s) g.drawImage(t, x, y, s, s);
  if (Settings.quality === 'baixa') return C;
  const m = this.mini && this.mini.width === n ? this.mini : (this.mini = makeCanvas(n, n)), mg = m.getContext('2d'), im = mg.createImageData(n, n), d = im.data, c = M.clara, e = M.escura;
  for (let i = 0; i < n * n; i++) { const p = B.a[i] * c[3] * A.manchas, q = B.b[i] * e[3] * A.manchas * (1 - B.a[i]), z = p + q || 1; d[i * 4] = (c[0] * p + e[0] * q) / z; d[i * 4 + 1] = (c[1] * p + e[1] * q) / z; d[i * 4 + 2] = (c[2] * p + e[2] * q) / z; d[i * 4 + 3] = Math.min(1, p + q) * 255; }
  mg.putImageData(im, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(m, -this.PA, -this.PA, n * this.PA, n * this.PA);
  if (A.detalhes > 0) this.detalhes(g, B, M, A.detalhes);
  return C;
};
// touceiras, florzinhas e pedrinhas, mais juntas onde o mato é fechado (ou onde a terra é seca)
Proc.detalhes = function (g, B, M, K) {
  const esc = new Path2D(), cla = new Path2D(), som = new Path2D(), ped = new Path2D(), luz = new Path2D(), fl = [new Path2D(), new Path2D(), new Path2D()], G = 16, x0 = Math.floor(B.X / G) - 1, y0 = Math.floor(B.Y / G) - 1, q = CHUNK / G + 2;
  let T = 0, P = 0, Q = 0;
  for (let j = 0; j <= q; j++) for (let k = 0; k <= q; k++) {
    const cx = x0 + k, cy = y0 + j, r = hash2(cx * 3 + 11, cy * 5 + 7), x = (cx + hash2(cx, cy + 901)) * G - B.X, y = (cy + hash2(cx + 577, cy)) * G - B.Y, f = this.mundo(cx / 7, cy / 7, 21);
    if (M.tufo && r < f * f * 0.75 * M.tufo * K) {
      const t = 2.2 + hash2(cx + 5, cy + 3) * 2.6; T++;
      for (let i = -2; i <= 2; i++) { const w = hash2(cx * 7 + i, cy * 3) - 0.5, D = i & 1 ? cla : esc; D.moveTo(x + i * 0.7, y); D.quadraticCurveTo(x + i * 0.9, y - t * 0.6, x + i * 1.5 + w * 2, y - t - w); }
    } else if (M.flor && r > 1 - 0.05 * M.flor * K && f > 0.45) { Q++; const D = fl[(cx + cy * 3 & 0xff) % 3]; for (let i = 0; i < 3; i++) { const a = x + (hash2(cx + i, cy) - 0.5) * 9, b = y + (hash2(cx, cy + i) - 0.5) * 9; D.moveTo(a + 0.9, b); D.arc(a, b, 0.9, 0, TAU); } } else if (M.pedra && hash2(cx + 71, cy + 31) < 0.2 * M.pedra * K * (1.3 - f)) {
      const t = 0.8 + hash2(cx, cy + 77) * 1.5, a = r * 3; P++;
      som.moveTo(x + 0.8 + t, y + 0.9); som.ellipse(x + 0.8, y + 0.9, t, t * 0.75, 0, 0, TAU); ped.moveTo(x + t * Math.cos(a), y + t * Math.sin(a)); ped.ellipse(x, y, t, t * 0.75, a, 0, TAU); luz.moveTo(x - t * 0.3 + t * 0.4, y - t * 0.3); luz.arc(x - t * 0.3, y - t * 0.3, t * 0.4, 0, TAU);
    }
  }
  if (T) { g.lineWidth = 0.9; g.strokeStyle = 'rgba(20,38,14,0.55)'; g.stroke(esc); g.strokeStyle = 'rgba(146,170,82,0.5)'; g.stroke(cla); }
  if (Q) ['rgba(236,232,214,0.75)', 'rgba(232,196,74,0.75)', 'rgba(206,146,196,0.7)'].forEach((c, i) => { g.fillStyle = c; g.fill(fl[i]); });
  if (P) { g.fillStyle = 'rgba(0,0,0,0.28)'; g.fill(som); g.fillStyle = 'rgba(142,132,116,0.85)'; g.fill(ped); g.fillStyle = 'rgba(214,206,190,0.5)'; g.fill(luz); }
};
// pincel do material para este bloco, sempre alinhado ao mapa (mesmo dentro de uma rua desenhada virada): sem emenda entre blocos
Proc.pat = function (g, nome) {
  let p = g._pats['#' + nome];
  if (!p) p = g._pats['#' + nome] = g.createPattern(this.pinta(g._proc, nome), 'repeat');
  p.setTransform(g.getTransform().invertSelf());
  return p;
};
// sujeira e desgaste por cima de piso, calçada e telhado (manchas escuras e claras, relevo fino)
Proc.sujeira = function () {
  if (this.suj) return this.suj;
  const s = 512, E = AJUSTE.nitidez.figura, Z = s * E, F = this.campos(), F2 = this.ruido(s, 5, 5, 9), cv = makeCanvas(Z, Z), g = cv.getContext('2d'), im = g.createImageData(Z, Z), d = im.data, mi = AJUSTE.nitidez.miudo, m = s - 1;
  for (let y = 0, i = 0; y < Z; y++) for (let x = 0; x < Z; x++, i++) {
    const ux = x / E, uy = y / E, X0 = ux | 0, fx = ux - X0, y0 = uy | 0, fy = uy - y0, Y0 = y0 * s, X1 = (X0 + 1) & m, Y1 = ((y0 + 1) & m) * s, t = (y & m) * s + (x & m), v = ((F2[Y0 + X0] * (1 - fx) + F2[Y0 + X1] * fx) * (1 - fy) + (F2[Y1 + X0] * (1 - fx) + F2[Y1 + X1] * fx) * fy) * 0.8 + F.fino[Y0 + X0] * 0.12 + (F.fino[t] * 0.14 + F.grao[t] * 0.12) * mi, e = clamp(-v, 0, 1), l = clamp(v, 0, 1), q = i * 4;
    d[q] = e ? 34 : 246; d[q + 1] = e ? 30 : 238; d[q + 2] = e ? 26 : 220; d[q + 3] = (e ? e * 0.62 : l * 0.34) * 255;
  }
  g.putImageData(im, 0, 0); return (this.suj = cv);
};
Proc.suja = function (g, x, y, w, h, k) {
  if (!this.on() || !g._proc) return; let p = g._pats['#suj']; if (!p) p = g._pats['#suj'] = g.createPattern(this.sujeira(), 'repeat');
  p.setTransform(g.getTransform().invertSelf().scale(g._proc.K).translate(-g._proc.X, -g._proc.Y).scale(1 / AJUSTE.nitidez.figura));
  const a = g.globalAlpha; g.globalAlpha = a * (k || 1) * AJUSTE.procedural.sujeira; g.fillStyle = p; g.fillRect(x, y, w, h); g.globalAlpha = a;
};
// telhado: cada construção pega um pedaço diferente da sujeira e um tom um pouco diferente
Proc.telhado = function (g, b, w, h) {
  if (!this.on()) return; const s = b.seed | 0, ox = hash2(s, 3) * 512 | 0, oy = hash2(s, 9) * 512 | 0, t = hash2(s, 21) - 0.5, K = AJUSTE.procedural.sujeira, p = g.createPattern(this.sujeira(), 'repeat');
  g.save(); g.globalCompositeOperation = 'source-atop';
  g.fillStyle = t < 0 ? `rgba(40,34,44,${(-t * 0.3 * K).toFixed(3)})` : `rgba(255,232,196,${(t * 0.26 * K).toFixed(3)})`; g.fillRect(0, 0, w, h);
  p.setTransform(new DOMMatrix().translate(-ox, -oy).scale(0.8 / AJUSTE.nitidez.figura)); g.globalAlpha = 0.65 * K; g.fillStyle = p; g.fillRect(0, 0, w, h);
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, `rgba(255,248,226,${0.1 * K})`); gr.addColorStop(0.5, 'rgba(255,248,226,0)'); gr.addColorStop(1, `rgba(16,16,34,${0.14 * K})`); g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.restore();
};
// plantação: talhões mais viçosos e mais secos, com falhas (o número vai de 0 = seco/falho a 1 = viçoso)
Proc.vico = (x, y) => (Proc.on() ? clamp((Proc.camada(x * 1.3, y * 1.3, 31) - 0.28) * 2.2, 0, 1) : 0.5);
