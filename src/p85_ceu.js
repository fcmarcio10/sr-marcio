/* ============================ CÉU HDR (panorama feito pelo jogo) ============================ */
// Um céu de verdade em volta da cidade inteira, com a luz guardada em números sem limite (HDR): o sol vale dezenas de vezes mais que o azul do céu.
// Não é foto: é calculado pela hora, pela chuva e pelo bairro (clarão da cidade), com nuvens andando. A vista é de cima, então o céu aparece
// no que ele ilumina e no que reflete: lataria, vidros e poças. Refeito aos poucos (umas linhas por quadro), sem travar.
const Ceu = { W: 128, H: 40, mapa: null, linha: 0, pronto: false, media: [0.5, 0.6, 0.8], P: 96, plano: null, planoV: 0 };
Ceu.on = () => AJUSTE.ceu.ligado && Settings.quality !== 'baixa';
Ceu.estado = function () {
  const h = Dia.hora(), th = clamp(Math.PI * (h - 6) / 12, 0.02, Math.PI - 0.02), comp = Dia.compSombra(th), sx = Math.cos(th) * comp, sy = -0.5 * comp, l = 1 / Math.hypot(sx, sy, 1);
  const dia = Dia.sol, chuva = clamp(Math.max(Weather.rain || 0, (Weather.wet || 0) * 0.5), 0, 1), nas = clamp(Dia.aurora + (Dia.dourada ? Dia.dourada() * 0.45 * dia : 0), 0, 1), cid = clamp(Cam.city === undefined ? 0.5 : Cam.city, 0, 1);
  const E = { sx: sx * l, sy: sy * l, sz: l, dia, chuva, nas, cid, t: Game.time };
  if (Nuvens.on()) { const V = Nuvens.vento(), k = 256 / AJUSTE.nuvens.tamanho; E.nu = [(Cam.x - sx * 850 - V[0]) * k, (Cam.y - sy * 850 - V[1]) * k, 850 * k, Nuvens.cobre()]; } // as nuvens refletidas são as que fazem sombra no chão
  if (Ar.on()) { Ar.calc(); E.ar = [0, 0, 0]; } return E;
};
// cor (sem limite) do céu numa direção; F = ruído das nuvens
Ceu.cor = function (E, x, y, z, F, out) {
  const b = Math.pow(1 - z, 2.4), d = E.dia, n = 1 - d; // b = perto do horizonte
  let r = d * lerp(0.2, 0.78, b) + n * (0.012 + b * lerp(0.018, 0.17, E.cid)), g = d * lerp(0.44, 0.9, b) + n * (0.02 + b * lerp(0.03, 0.095, E.cid)), a = d * lerp(0.98, 1.04, b) + n * (0.06 + b * lerp(0.075, 0.09, E.cid));
  if (E.ar) { Ar.le(x, y, z, E, E.ar); r = d * E.ar[0] + n * (0.012 + b * lerp(0.018, 0.17, E.cid)); g = d * E.ar[1] + n * (0.02 + b * lerp(0.03, 0.095, E.cid)); a = d * E.ar[2] + n * (0.06 + b * lerp(0.075, 0.09, E.cid)); } // cor pela conta do ar
  const cs = Math.max(0, x * E.sx + y * E.sy + z * E.sz), lado = 0.5 + 0.5 * (x * E.sx + y * E.sy) / (Math.hypot(E.sx, E.sy) || 1);
  const k = E.nas * b * (0.35 + 0.65 * lado) * (E.ar ? 0.45 : 1); r += k * 1.7; g += k * 0.72; a += k * 0.3; // horizonte dourado no nascer e no pôr do sol
  if (z > 0.06) { // nuvens num teto plano, andando com o vento
    const N = E.nu, u = Math.floor(N ? x / z * N[2] + N[0] : (x / z * 26 + E.t * 0.5) * 2 + 4096) & 255, v = Math.floor(N ? y / z * N[2] + N[1] : (y / z * 26 + E.t * 0.2) * 2 + 4096) & 255, f = F[v * 256 + u], c0 = N ? N[3] : 0.05, q = suave(lerp(c0, -0.35, E.chuva), lerp(c0 + 0.27, 0, E.chuva), f) * Math.min(1, z * 4);
    const L = d * lerp(1.5, 0.62, E.chuva) + n * lerp(0.05, 0.16, E.cid); r = lerp(r, L * (1 + E.nas * 0.5) * (n > 0.5 ? 1.15 : 1), q); g = lerp(g, L * (1 - E.nas * 0.1), q); a = lerp(a, L * (1 - E.nas * 0.25) * (n > 0.5 ? 0.95 : 1), q);
  }
  const s = d * (1 - E.chuva * 0.97), h2 = cs * cs, h8 = Math.pow(h2, 40), h9 = cs > 0.996 ? 1 : 0; // clarão em volta e disco do sol
  const S = E.ar ? Ar.sol : [1, 0.9, 0.7]; r += s * (h8 * 1.6 + h9 * 60 * S[0]); g += s * (h8 * 1.35 * (E.ar ? 0.4 + 0.6 * S[1] : 1) + h9 * 60 * S[1]); a += s * (h8 * 0.95 * (E.ar ? 0.3 + 0.7 * S[2] : 1) + h9 * 60 * S[2]);
  if (n > 0.4 && E.chuva < 0.5) { const m = x * 0.42 - y * 0.3 + z * 0.857; if (m > 0.99) { r += 5 * n; g += 5.6 * n; a += 6.5 * n; } } // lua
  out[0] = r; out[1] = g; out[2] = a;
};
Ceu.passo = function (linhas) {
  if (!this.on()) return; if (!this.mapa) { this.mapa = new Float32Array(this.W * this.H * 3); this.F = Proc.ruido(256, 6, 4, 88); linhas = this.H; }
  const W = this.W, H = this.H, o = this._o || (this._o = [0, 0, 0]); if (!this.E || this.linha === 0) { this.E = this.estado(); this.soma = [0, 0, 0, 0]; }
  for (let k = 0; k < linhas; k++) {
    const j = this.linha, el = (j + 0.5) / H * Math.PI / 2, z = Math.sin(el), c = Math.cos(el);
    for (let i = 0; i < W; i++) { const az = i / W * TAU; this.cor(this.E, Math.cos(az) * c, Math.sin(az) * c, z, this.F, o); const q = (j * W + i) * 3; this.mapa[q] = o[0]; this.mapa[q + 1] = o[1]; this.mapa[q + 2] = o[2]; const w = c * z; for (let m = 0; m < 3; m++) this.soma[m] += Math.min(4, o[m]) * w; this.soma[3] += w; }
    if (++this.linha >= H) { this.linha = 0; this.media = [0, 1, 2].map((m) => this.soma[m] / this.soma[3]); this.pronto = true; this.vez = (this.vez || 0) + 1; this.pintaPlano(); if (k + 1 < linhas) { this.E = this.estado(); this.soma = [0, 0, 0, 0]; } }
  }
};
// pula direto para a hora certa (relógio mudou de repente, chuva trocada, jogo abrindo)
Ceu.agora = function () { this.linha = 0; this.E = null; this.passo(this.H); };
Ceu.atualiza = function () {
  if (!this.on()) return; const h = Dia.hora(), pulo = this.hAnt === undefined || Math.abs(h - this.hAnt) > 0.2 || forceGround; this.hAnt = h; if (pulo) this.agora(); else this.passo(1);
};
Ceu.olha = function (x, y, z, out) { // cor do céu numa direção (x, y do mapa, z para cima)
  const W = this.W, az = Math.atan2(y, x) / TAU * W, el = Math.asin(z > 1 ? 1 : z < 0 ? 0 : z) / (Math.PI / 2) * this.H, q = (Math.min(this.H - 1, el | 0) * W + (((az | 0) + W) % W)) * 3, M = this.mapa; out[0] = M[q]; out[1] = M[q + 1]; out[2] = M[q + 2];
};
// exposição: transforma a luz sem limite em cor de tela
Ceu.expo = (v, e) => 255 * (1 - Math.exp(-v * e));
Ceu.pintaPlano = function () { // pedaço do céu em cima da cabeça, para as poças
  const s = this.P, c = this.plano || (this.plano = makeCanvas(s, s)), g = c.getContext('2d'), im = this._im || (this._im = g.createImageData(s, s)), d = im.data, o = this._o, e = lerp(1.5, 0.95, this.E.dia);
  for (let y = 0, i = 0; y < s; y++) for (let x = 0; x < s; x++, i += 4) { const X = (x / s - 0.5) * 2.4, Y = (y / s - 0.5) * 2.4, l = 1 / Math.hypot(X, Y, 1); this.cor(this.E, X * l, Y * l, l, this.F, o); d[i] = this.expo(o[0], e); d[i + 1] = this.expo(o[1], e); d[i + 2] = this.expo(o[2], e); d[i + 3] = 255; }
  g.putImageData(im, 0, 0);
};
// céu refletido numa poça (o caminho da poça já está no ctx); anda bem pouquinho com a câmera, como reflexo de verdade
Ceu.poca = function (ctx, p, rx, ry, k) {
  if (!this.on() || !this.pronto || !AJUSTE.ceu.poca) return; const s = this.P, l = 44, ox = clamp((p.x - Cam.x) * 0.028 + s / 2 - l / 2, 0, s - l), oy = clamp((p.y - Cam.y) * 0.028 + s / 2 - l / 2, 0, s - l);
  ctx.save(); ctx.clip(); ctx.globalAlpha = k * AJUSTE.ceu.poca * (p.mud ? 0.35 : Math.min(0.95, lerp(0.45, 0.6, Dia.sol) * Fres.k(p.x, p.y))); ctx.drawImage(this.plano, ox, oy, l, l, p.x - rx, p.y - ry, rx * 2, ry * 2); ctx.restore(); ctx.globalAlpha = k;
};
