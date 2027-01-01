/* ============================ LENTE ANAMÓRFICA E ESPECTRO DE ONDAS ============================ */
/* ---------- lente anamórfica (bloco 33) ---------- */
// A lente de cinema que filma "esticado" transforma luz forte em um risco fino na horizontal. O risco nasce na própria luz e anda com ela;
// não tem aquelas bolinhas que correm pela tela quando a câmera mexe (davam tontura).
const Anam = { spr: new Map() };
Anam.forca = () => (AJUSTE.anamorfica.ligado && Settings.quality !== 'baixa' && AJUSTE.anamorfica[Settings.anam]) || 0;
Anam.risco = function (hex) { // desenho pronto do risco, na cor da luz puxada para o azul
  const k = hex + AJUSTE.anamorfica.azul; let c = this.spr.get(k); if (c) return c; const W = 512, H = 32, az = [90, 150, 255], R = hexToRgb(hex).map((v, i) => lerp(v, az[i], AJUSTE.anamorfica.azul)); c = makeCanvas(W, H); const g = c.getContext('2d'), im = g.createImageData(W, H), d = im.data;
  for (let y = 0, q = 0; y < H; y++) for (let x = 0; x < W; x++, q += 4) { const u = Math.abs(x + 0.5 - W / 2) / (W / 2), v = (y + 0.5 - H / 2) / (H / 2), fim = suave(1, 0.55, u), e = Math.exp(-u * 3) * 0.62 + 0.38 * (1 - u), gr = 0.1 + 0.14 * (1 - u), fio = Math.exp(-v * v / (2 * gr * gr)), halo = Math.exp(-v * v * 9) * 0.16 * suave(1, 0.75, Math.abs(v)), a = e * fim * (fio * 0.84 + halo), br = Math.exp(-u * 9) * fio * 0.6; for (let i = 0; i < 3; i++) d[q + i] = lerp(R[i], 255, br); d[q + 3] = 255 * Math.min(1, a); }
  g.putImageData(im, 0, 0); this.spr.set(k, c); return c;
};
Anam.tapado = function (i, x, y) { // tem prédio ou cobertura desenhados por cima desta luz?
  for (let j = i + 1; j < _talls.length; j++) { const b = _talls[j]; if (b.kind === 'bld') { const [u, v] = bldOffset(b); if (x > Math.min(b.x0, b.x0 + u) && x < Math.max(b.x1, b.x1 + u) && y > Math.min(b.y0, b.y0 + v) && y < Math.max(b.y1, b.y1 + v)) return true; } else if (b.kind === 'canopy' && x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1) return true; } return false;
};
Anam.suaviza = function (o, id, alvo) { const A = o._an || (o._an = {}), q = A[id] || (A[id] = { v: alvo, f: frameNo }); if (frameNo - q.f > 3) q.v = alvo; else if (frameNo !== q.f) q.v += (alvo - q.v) * 0.16; q.f = frameNo; return q.v; }; // acende e apaga macio, nunca pisca
Anam.desenha = function (ctx, view) {
  const A = AJUSTE.anamorfica, n = clamp((Cam.dark - 0.18) / 0.45, 0, 1) * this.forca(); if (n < 0.01) return; const W = canvas.width, H = canvas.height, zx = W / (view.x1 - view.x0), zy = H / (view.y1 - view.y0), ar = 1 + 0.35 * clamp(Dia.nevoa || 0, 0, 1) + 0.2 * (Weather.rain || 0);
  const r = (x, y, hex, f, L) => { f = Math.min(0.95, f * n * ar); if (f < 0.012) return; L *= A.comprimento * zx * (0.75 + 0.25 * Math.min(1, n)); const X = (x - view.x0) * zx, Y = (y - view.y0) * zy, h = 12 * A.grossura * zx; if (X < -L || X > W + L || Y < -h || Y > H + h) return; ctx.globalAlpha = f; ctx.drawImage(this.risco(hex), X - L, Y - h / 2, L * 2, h); };
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'screen'; ctx.imageSmoothingEnabled = true;
  const carro = (c, eu, freia) => { if (!inView(view, c.x, c.y, 160)) return; const k = this.suaviza(c, 'c', Pbr.coberto(c.x, c.y)); if (k < 0.02) return; const I = carLightsInfo(c), Z = (eu ? Profile.zones : c.zones) || {}, alto = c === player && player.highBeam, ff = eu ? (alto ? A.alto : A.farol) : A.transito, fr = this.suaviza(c, 'f', freia ? 1 : 0);
    for (const s of [-1, 1]) { r(I.fx + I.nx * s, I.fy + I.ny * s, '#eef4ff', ff * 0.62 * k * (c === player ? playerLamp(s) : Z.f > 0.85 ? 0 : 1), alto ? 150 : eu ? 112 : 74); if (fr > 0.02 && !(Z.r > 0.85)) r(I.rx + I.nx * s, I.ry + I.ny * s, '#ff3a2a', A.freio * 0.6 * k * fr * (eu ? 1 : 0.6), eu ? 72 : 50); } };
  for (const c of Traffic.cars) carro(c, false, c.braking || c.hitT > 0 || c.v < 3); if (player && Game.state !== 'menu') carro(player, true, player.braking || key.hb()); else if (MenuCar.on) carro(MenuCar, true, false);
  for (let i = 0; i < _talls.length; i++) { const o = _talls[i]; if (o.down !== undefined || (o.kind !== 'lamp' && o.kind !== 'tlight')) continue; const [a, b] = offAt(o.hx, o.hy, o.h), x = o.hx + a, y = o.hy + b; if (!inView(view, x, y, 110)) continue;
    const ap = o.kind === 'lamp' && (o.broken || Dia.posteApagado(o.hx * 7 + o.hy * 13)), k = this.suaviza(o, 'p', ap || this.tapado(i, x, y) ? 0 : 1); if (k < 0.02) continue;
    if (o.kind === 'lamp') r(x, y, lightHex(o.col), A.poste * k, 84); else { const s = lightState(o.node, o.axis, Game.time), q = s === 'R' ? -5 : s === 'Y' ? 0 : 5; r(x - Math.sin(o.a) * q, y + Math.cos(o.a) * q, s === 'R' ? '#ff2418' : s === 'Y' ? '#ffa800' : '#1cff6a', A.semaforo * k, 42); } }
  ctx.restore();
};

/* ---------- espectro de ondas (bloco 34) ---------- */
// O mar de verdade é a soma de centenas de ondas. Quantas são de cada tamanho sai da conta do vento (espectro de Phillips), cada uma anda na
// velocidade do seu tamanho, e a soma de todas é feita de uma vez (transformada rápida de Fourier), num ladrilho de 64 x 64 que emenda nas bordas.
// A onda grande que chega na areia continua a de antes (Ondas.fase): o ritmo da praia não muda. Aqui são as que correm por cima dela.
const Espectro = { N: 64, L: 256, key: NaN, vv: -1, T: 0 }; // pontos do ladrilho, tamanho no mapa
Espectro.on = () => AJUSTE.espectro.ligado && Ondas.on();
Espectro.alvo = () => clamp(lerp(0.05, 0.6, hash2(Profile.dia === undefined ? 5 : Profile.dia | 0, 77)) + 0.55 * clamp(Weather.rain || 0, 0, 1), 0, 1); // vento: cada dia da semana tem o seu, e a chuva aumenta
Espectro.prepara = function () { // quanto existe de cada onda com vento fraco e com vento forte
  const N = this.N, S = AJUSTE.espectro.espalha; if (this.pS === S) return; this.pS = S; const n = N * N, R = mulberry32(6161), ga = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(TAU * R()); this.kx = new Float32Array(n); this.ky = new Float32Array(n); this.w = new Float32Array(n); this.H = [0, 1].map(() => new Float32Array(n * 2)); const G = Float32Array.from({ length: n * 2 }, ga);
  const wx = 0.28, wy = -0.96; // o vento sopra do mar para a praia
  for (let c = 0; c < 2; c++) { const Lv = c ? 21 : 9, H = this.H[c]; let sl = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, kx = (x < N / 2 ? x : x - N) * TAU / this.L, ky = (y < N / 2 ? y : y - N) * TAU / this.L, k = Math.hypot(kx, ky); this.kx[i] = kx; this.ky[i] = ky; this.w[i] = Math.sqrt(98 * k) * 0.55; if (k < 0.07 || x === N / 2 || y === N / 2) continue; const co = (kx * wx + ky * wy) / k, p = Math.exp(-1 / (k * Lv * k * Lv)) / (k * k * k * k) * Math.pow(Math.abs(co), S) * (co < 0 ? 0.06 : 1) * Math.exp(-k * k * 1.1), a = Math.sqrt(p / 2); H[i * 2] = G[i * 2] * a; H[i * 2 + 1] = G[i * 2 + 1] * a; sl += p * k * k; } // onda contra o vento quase não existe
    const q = 1 / Math.sqrt(sl * 2); for (let i = 0; i < n * 2; i++) H[i] *= q; } // as duas com a mesma inclinação: a força vem do ajuste
  this.key = NaN;
};
Espectro.fft = function (a) { // soma todas as ondas: linhas e depois colunas
  const N = this.N; if (!this.tw) { this.tw = new Float32Array(N); for (let i = 0; i < N / 2; i++) { this.tw[i * 2] = Math.cos(TAU * i / N); this.tw[i * 2 + 1] = Math.sin(TAU * i / N); } this.rv = Uint8Array.from({ length: N }, (_, i) => { let r = 0; for (let b = 1; b < N; b <<= 1) { r = r << 1 | (i & 1); i >>= 1; } return r; }); }
  const tw = this.tw, rv = this.rv; for (let eixo = 0; eixo < 2; eixo++) { const p = eixo ? N * 2 : 2, L = eixo ? 2 : N * 2; for (let l = 0; l < N; l++) { const o = l * L; for (let i = 0; i < N; i++) { const j = rv[i]; if (j > i) for (let e = 0; e < 2; e++) { const t = a[o + i * p + e]; a[o + i * p + e] = a[o + j * p + e]; a[o + j * p + e] = t; } }
    for (let s = 1; s < N; s <<= 1) { const st = N / s; for (let b = 0; b < N; b += s * 2) for (let i = 0; i < s; i++) { const wr = tw[i * st], wi = tw[i * st + 1], u = o + (b + i) * p, v = u + s * p, xr = a[v] * wr - a[v + 1] * wi, xi = a[v] * wi + a[v + 1] * wr; a[v] = a[u] - xr; a[v + 1] = a[u + 1] - xi; a[u] += xr; a[u + 1] += xi; } } } }
};
Espectro.agora = function () { // [inclinação x, inclinação y, altura, aperto da crista] em cada ponto, neste instante
  this.prepara(); const t = Game.time; if (t === this.key) return this.D; const al = this.alvo(), dt = clamp(t - this.T, 0, 1); this.T = t; this.key = t; this.vez = (this.vez || 0) + 1; this.vv = this.vv < 0 ? al : this.vv + (al - this.vv) * (1 - Math.exp(-dt / 12)); // o vento aumenta e diminui devagar
  const N = this.N, n = N * N, E = AJUSTE.espectro, v = this.vv, fo = lerp(E.calmo, E.bravo, v), A = this.a || (this.a = new Float32Array(n * 2)), B = this.b || (this.b = new Float32Array(n * 2)), D = this.D || (this.D = new Float32Array(n * 4)), [H0, H1] = this.H, a0 = Math.sqrt(1 - v), a1 = Math.sqrt(v);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, j = ((N - y) % N) * N + (N - x) % N, c = Math.cos(this.w[i] * t), s = Math.sin(this.w[i] * t), pr = H0[i * 2] * a0 + H1[i * 2] * a1, pi = H0[i * 2 + 1] * a0 + H1[i * 2 + 1] * a1, mr = H0[j * 2] * a0 + H1[j * 2] * a1, mi = H0[j * 2 + 1] * a0 + H1[j * 2 + 1] * a1, hr = pr * c + pi * s + mr * c + mi * s, hi = pi * c - pr * s - mi * c + mr * s, kx = this.kx[i], ky = this.ky[i], k = Math.hypot(kx, ky); // onda que vai + a que volta = número de verdade
    A[i * 2] = -hi * kx - hr * ky; A[i * 2 + 1] = hr * kx - hi * ky; B[i * 2] = hr - hi * k; B[i * 2 + 1] = hi + hr * k; } // duas contas em cada transformada (parte real e imaginária)
  this.fft(A); this.fft(B); const q = 1.15 * fo; for (let i = 0; i < n; i++) { D[i * 4] = A[i * 2] * q; D[i * 4 + 1] = A[i * 2 + 1] * q; D[i * 4 + 2] = B[i * 2] * 0.12 * fo; D[i * 4 + 3] = B[i * 2 + 1] * (0.75 + 0.5 * v); } return D;
};
Espectro.textura = function () { const g = Gpu.gl; if (this.tg !== g) { this.tg = g; this.tx = g.createTexture(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.tx); for (const [p, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.REPEAT], [g.TEXTURE_WRAP_T, g.REPEAT]]) g.texParameteri(g.TEXTURE_2D, p, v); this.tv = -1; }
  if (!this.on() && this.tv >= 0) return this.tx; const D = this.agora(); if (this.tv !== this.vez) { this.tv = this.vez; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.tx); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA16F, this.N, this.N, 0, g.RGBA, g.FLOAT, D); } return this.tx;
};
