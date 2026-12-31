/* ============================ PEDRAS E MONTES (forma, desenho e batida iguais) ============================ */
// Uma forma só (contorno) decide tudo: o desenho, a sombra e onde o carro bate. A pedra é um morro de verdade: cada ponto tem altura,
// a luz é calculada pela inclinação e o desenho é cortado em fatias que sobem com a mesma conta de perspectiva dos prédios (PAR).
const Rocha = { lista: [] };
Rocha.TIPO = {
  granito: { ex: 1.08, ey: 1, onda: 1, fatias: 16 },
  terra: { ex: 1, ey: 0.68, onda: 0.9, fatias: 7 },
};
Rocha.contorno = function (o, an) {
  const T = this.TIPO[o.tipo || 'granito'], w = o.r * (1 + T.onda * (0.09 * Math.sin(an * 3 + o.seed * 20) + 0.05 * Math.sin(an * 7 + o.seed * 9) + 0.04 * Math.sin(an * 2 + o.seed * 31)));
  return [Math.cos(an) * w * T.ex, Math.sin(an) * w * T.ey];
};
// raio na altura t (0 = chão, 1 = topo) e o contrário
Rocha.raio = (t) => Math.pow(1 - Math.pow(t, 1.3), 0.42);
Rocha.altura = (s) => (s >= 1 ? 0 : Math.pow(1 - Math.pow(s, 1 / 0.42), 1 / 1.3));
Rocha.caminho = function (o, s) {
  const P = new Path2D(); for (let i = 0; i < 64; i++) { const [x, y] = this.contorno(o, i / 64 * TAU); i ? P.lineTo(x * s, y * s) : P.moveTo(x * s, y * s); } P.closePath(); return P;
};
Rocha.pinta = function (o) {
  const T = this.TIPO[o.tipo || 'granito'], terra = o.tipo === 'terra', R = o.r * 1.27, K = Math.min(2, 640 / (2 * R)), n = Math.ceil(R * 2 * K), F = Proc.campos(), fs = 512, m = 511, sd = Math.floor(o.seed * 509);
  const H = new Float32Array(n * n), S = new Float32Array(n * n), f = (A, x, y, k) => A[((Math.floor(y * k) + sd * 3) & m) * fs + ((Math.floor(x * k) + sd) & m)];
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
    const X = x / K - R, Y = y / K - R, an = Math.atan2(Y / T.ey, X / T.ex), c = this.contorno(o, an), s = Math.hypot(X, Y) / Math.hypot(c[0], c[1]); S[i] = s;
    H[i] = this.altura(s) * o.h * (terra ? 1.3 : 0.75) + (f(F.macio, X, Y, 1.4) * 0.09 * (terra ? 0.5 : 1) * Math.min(o.r, 90) + f(F.macio, X + 90, Y, 4) * 2.4 + f(F.fino, X, Y, 2) * 0.55) * Math.min(1, (1.05 - Math.min(1, s)) * 5);
  }
  const cv = makeCanvas(n, n), g = cv.getContext('2d'), im = g.createImageData(n, n), d = im.data, L = [-0.5, -0.52, 0.69];
  for (let y = 1, i; y < n - 1; y++) for (let x = 1; x < n - 1; x++) {
    i = y * n + x; const s = S[i], q = i * 4; if (s > 1.12) continue;
    const X = x / K - R, Y = y / K - R, dx = (H[i + 1] - H[i - 1]) * K / 2, dy = (H[i + n] - H[i - n]) * K / 2, l = 1 / Math.hypot(dx, dy, 1), luz = Math.max(0, (-dx * L[0] - dy * L[1] + L[2]) * l), incl = 1 - l;
    const v = f(F.macio, X + 40, Y, 0.9), gr = f(F.grao, X, Y, K), fi = f(F.fino, X, Y, 1.3), an = Math.atan2(Y, X);
    let c = terra ? [138 + v * 22, 108 + v * 17, 78 + v * 12] : [150 + v * 20, 144 + v * 19, 136 + v * 17];
    if (!terra) {
      const esc = Math.max(0, f(F.macio, an * 60 + 200, s * 26, 3)) * clamp(s * 1.6 - 0.35, 0, 1); for (let k = 0; k < 3; k++) c[k] *= 1 - esc * 0.55; // escorrido de água (riscas escuras descendo)
      const racha = Math.abs(f(F.macio, X, Y + 60, 1.1)); if (racha < 0.022) for (let k = 0; k < 3; k++) c[k] *= 0.62; // rachadura
      const mus = clamp((f(F.macio, X + 300, Y + 120, 1.6) - 0.12) * 4 + fi * 0.8 - incl * 1.6, 0, 1) * 0.72; c = [lerp(c[0], 88, mus), lerp(c[1], 108, mus), lerp(c[2], 58, mus)]; // musgo e capim só onde é mais plano, em manchas quebradas
    }
    const k = (0.4 + luz * 0.82) * (1 + gr * 0.075 + fi * 0.06) * (1 - 0.3 * suave(0.86, 1.02, s)); // pé da pedra mais escuro
    for (let j = 0; j < 3; j++) d[q + j] = c[j] * k; d[q + 3] = 255;
  }
  g.putImageData(im, 0, 0); o.img = cv; o.K = K; o.R = R; o.fat = [];
  for (let k = 0; k < T.fatias; k++) { const t = k / T.fatias; o.fat.push([o.h * t, this.caminho(o, this.raio(t))]); }
};
Rocha.desenha = function (ctx, o) {
  if (!o.img) this.pinta(o); if (!o.pat) { o.pat = ctx.createPattern(o.img, 'no-repeat'); o.pat.setTransform(new DOMMatrix().translate(-o.R, -o.R).scale(1 / o.K)); }
  for (const [h, P] of o.fat) { const [ox, oy] = offAt(o.x, o.y, h); ctx.save(); ctx.translate(o.x + ox, o.y + oy); ctx.fillStyle = o.pat; ctx.fill(P); if (!h) { ctx.strokeStyle = 'rgba(20,18,16,0.45)'; ctx.lineWidth = 1.2; ctx.stroke(P); } ctx.restore(); }
};
// sombra do sol no formato da pedra
Rocha.sombra = function (P, o, sx, sy) {
  const n = Math.max(3, Math.ceil(Math.hypot(sx, sy) * o.h / 9)), pts = []; for (let i = 0; i < 24; i++) pts.push(this.contorno(o, i / 24 * TAU));
  for (let k = 0; k <= n; k++) { const t = k / n * 0.97, s = this.raio(t), H = o.h * t; sbPoli(P, pts.map((p) => [o.x + p[0] * s + sx * H, o.y + p[1] * s + sy * H])); }
};
// batida no contorno desenhado: uma bola no meio e um anel de bolinhas encostadas por dentro da beira; árvore que nasceu dentro da pedra sai
Rocha.monta = function () {
  for (const [i, m] of (World.props || []).filter((p) => p.type === 'mound').entries()) { const o = { kind: 'rock', tipo: 'terra', x: m.x, y: m.y, r: 42, h: 17, seed: hash2(m.x + i, m.y) }; addTall(o, o.x - 90, o.y - 90, o.x + 90, o.y + 90); }
  for (const o of World.tall.filter((t) => t.kind === 'rock')) {
    this.lista.push(o); const T = this.TIPO[o.tipo || 'granito'], tag = o.tipo === 'terra' ? 'terra' : 'bld', q = [];
    colGrid.query(o.x - 260, o.y - 260, o.x + 260, o.y + 260, q);
    for (const c of q) {
      if (c.t !== 1 || c.tag === 'none') continue;
      if (Math.abs(c.x - o.x) < 0.01 && Math.abs(c.y - o.y) < 0.01 && c.tag === 'bld') { c.tag = 'none'; c.r = 0; c.x = c.y = -1e6; continue; } // a bola antiga, que não batia com o desenho
      const an = Math.atan2((c.y - o.y) / T.ey, (c.x - o.x) / T.ex), b = this.contorno(o, an); if (c.tag !== 'tree' || Math.hypot(c.x - o.x, c.y - o.y) > Math.hypot(b[0], b[1]) + 20) continue;
      const t = World.tall.find((z) => z.col === c); if (t) t.removed = true; c.x = c.y = -1e6; c.r = 0; c.tag = 'none'; c.brk = null;
    }
    const rr = o.r * Math.min(T.ex, T.ey) * 0.24, n = 48; o.cols = [];
    for (let i = 0; i < n; i++) { const [x, y] = this.contorno(o, i / n * TAU), [xa, ya] = this.contorno(o, (i - 0.5) / n * TAU), [xb, yb] = this.contorno(o, (i + 0.5) / n * TAU), l = Math.hypot(xb - xa, yb - ya); o.cols.push(addCircCol(o.x + x - (yb - ya) / l * rr, o.y + y + (xb - xa) / l * rr, rr, tag)); }
    const mi = o.r * Math.min(T.ex, T.ey) * 0.66; for (const k of T.ex / T.ey > 1.3 ? [-0.3, 0, 0.3] : [0]) o.cols.push(addCircCol(o.x + k * o.r, o.y, mi, tag));
    this.pinta(o); // pintada na abertura do jogo: nada trava quando a pedra aparece
  }
};
