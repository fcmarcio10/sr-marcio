/* ============================ CINEMA: luz volumétrica, tremida da câmera e correção de cor ============================ */
/* ---------- 1) luz volumétrica: o facho aparece no ar ---------- */
// De noite: facho de cada farol (recortado pelos raios: atrás do obstáculo o ar também fica escuro), cone descendo de cada poste e halo dos letreiros.
// De dia, com o sol baixo ou neblina: raios de sol passando entre os prédios, somando as camadas de ar iluminadas do chão até 80 de altura.
// O ar é uma névoa presa ao mapa, andando devagar com o vento; onde tem fumaça ou poeira a luz aparece mais.
const Vol = { c: null, m: null };
Vol.on = () => AJUSTE.volumetrica.ligado && Settings.quality !== 'baixa';
Vol.nevoaTile = function (raio) { // raio = só riscos separados (sol), sem véu
  const id = raio ? 'tileR' : 'tile'; if (this[id]) return this[id]; const s = 256, R = Proc.ruido(s, 5, 4, 611), c = makeCanvas(s, s), g = c.getContext('2d'), im = g.createImageData(s, s); let mn = 1e9, mx = -1e9; for (const v of R) { mn = Math.min(mn, v); mx = Math.max(mx, v); }
  for (let i = 0; i < R.length; i++) { const v = (R[i] - mn) / (mx - mn); im.data[i * 4 + 3] = 255 * (raio ? suave(0.46, 0.8, v) : 0.4 + 0.6 * suave(0.2, 0.8, v)); } g.putImageData(im, 0, 0); return (this[id] = c);
};
Vol.fundo = function (g, view, m, raio) { // recorta a luz pela névoa (m = como o desenho dela fica no mapa)
  const p = g.createPattern(this.nevoaTile(raio), 'repeat'); p.setTransform(m); g.globalCompositeOperation = 'destination-in'; g.globalAlpha = 1; g.fillStyle = p; g.fillRect(view.x0 - 20, view.y0 - 20, view.x1 - view.x0 + 40, view.y1 - view.y0 + 40);
};
Vol.prepara = function (k, cx, cy) {
  const w = Math.ceil(lightCanvas.width * 0.7), h = Math.ceil(lightCanvas.height * 0.7), c = this[k] || (this[k] = makeCanvas(w, h)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const g = c.getContext('2d'), z = Cam.zoom * LS * 0.7; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h); g.setTransform(z, 0, 0, z, w / 2 - cx * z, h / 2 - cy * z); return g;
};
Vol.cola = function (ctx, c, a, W, H) { if (a < 0.01) return; ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = Math.min(1, a); ctx.drawImage(c, 0, 0, W, H); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; };
Vol.desenha = function (ctx, view, cx, cy, W, H) {
  if (!this.on()) return; const A = AJUSTE.volumetrica, nev = clamp(Dia.nevoa || 0, 0, 1), chu = clamp(Weather.rain || 0, 0, 1), T = Game.time; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = true;
  const ar = A.ar + A.neblina * nev + A.chuva * chu, noite = clamp((Cam.dark - 0.1) / 0.5, 0, 1); // quanto mais neblina, mais a luz aparece
  if (noite > 0.03) {
    const g = this.prepara('c', cx, cy); g.globalCompositeOperation = 'lighter';
    const CO = luzSprite(CONE, AJUSTE.noite.farol, 1);
    const facho = (P, x, y, a, len, f) => { g.save(); if (P) g.clip(P); g.translate(x, y); g.rotate(a); g.globalAlpha = Math.min(1, f); g.drawImage(CO, -4, -len / 4, len, len / 2); g.globalAlpha = Math.min(1, f * 0.9); g.drawImage(CO, -4, -len * 0.11, len * 1.04, len * 0.22); g.restore(); };
    for (const c of Traffic.cars) if (inView(view, c.x, c.y, 300)) { const I = carLightsInfo(c), len = c.big ? 300 : 250; facho(Raio.farol(c, 0, I.fx, I.fy, c.a, len), I.fx, I.fy, c.a, len, 0.8); }
    if (MenuCar.on && Game.state === 'menu') { const I = carLightsInfo(MenuCar); facho(Raio.farol(MenuCar, 0, I.fx, I.fy, MenuCar.a, 300), I.fx, I.fy, MenuCar.a, 300, 0.8); }
    if (player && Game.state !== 'menu') { const I = carLightsInfo(player), base = player.highBeam ? 520 : 360; for (const s of [-1, 1]) { const k = playerLamp(s); if (k <= 0.01) continue; const len = base * (0.45 + 0.55 * k), x = I.fx + I.nx * s, y = I.fy + I.ny * s, a = player.a + s * 0.03; facho(Raio.farol(player, s, x, y, a, len), x, y, a, len, 0.55 * k); } }
    for (const L of _lq) {
      if (L.refl || L.fountain || L.x < view.x0 - L.r || L.x > view.x1 + L.r || L.y < view.y0 - L.r || L.y > view.y1 + L.r || Pbr.apagada(L) || (L.dieAt && T > L.dieAt)) continue;
      const S = luzSprite(LSPR, lightHex(L.col), 1), i = L.i * A.postes; if (i < 0.02) continue;
      if (L.lamp) for (let k = 0; k < 5; k++) { const u = k / 4, r = lerp(L.r * 0.62, 9, Math.pow(u, 0.8)), o = offAt(L.x, L.y, 60 * u); g.globalAlpha = i * lerp(0.1, 0.34, u); g.drawImage(k ? S : L.rt || S, L.x + (k ? o[0] : 0) - r, L.y + (k ? o[1] : 0) - r, r * 2, r * 2); } // do chão (largo) até a lâmpada (estreito)
      else { const r = L.r * 0.5; g.globalAlpha = i * 0.16; g.drawImage(S, L.x - r, L.y - r, r * 2, r * 2); }
    }
    this.fundo(g, view, new DOMMatrix([2.6, 0, 0, 2.6, (T * 9) % 665.6, (T * 3) % 665.6])); if (altaQ()) this.fundo(g, view, new DOMMatrix([1.1, 0, 0, 1.1, (-T * 5) % 281.6, (T * 6) % 281.6]));
    // poeirinha no ar e fumaça: só aparecem onde a luz passa
    const m = this.prepara('m', cx, cy); if (A.poeirinha) this.poeirinha(m, view, T); let tem = 0;
    for (const p of Particles.list) { const N = Particles.NUVEM[p.type]; if (!N || !inView(view, p.x, p.y, 40)) continue; const t = p.life / p.max, s = p.size * 1.6; tem++; m.globalAlpha = Math.min(1, (1 - t) * 7) * t * 0.6; m.drawImage(fumacaSprite('#ffffff', p.v || 0), p.x - s, p.y - s, s * 2, s * 2); }
    m.setTransform(1, 0, 0, 1, 0, 0); m.globalAlpha = 1; m.globalCompositeOperation = 'destination-in'; m.drawImage(this.c, 0, 0);
    this.cola(ctx, this.c, ar * noite, W, H); this.cola(ctx, this.m, A.poeirinha * noite * 0.75, W, H);
  }
  // raios de sol entre os prédios
  const o = Dia.sol > 0.04 ? Dia.dourada() : 0, k = Dia.sol * Dia.comSol() * A.sol * (o * 0.2 + nev * 0.14 * (0.3 + 0.7 * o));
  if (k > 0.01) {
    const g = this.prepara('c', cx, cy), q = AJUSTE.dia.corDourada, dx = Sol.dx, dy = Sol.dy, M = 90 * Math.hypot(dx, dy) + 60, N = altaQ() ? 6 : 4; g.fillStyle = `rgb(${q.map((v, i) => Math.round(lerp([255, 246, 226][i], v, o))).join()})`; g.fillRect(view.x0 - 20, view.y0 - 20, view.x1 - view.x0 + 40, view.y1 - view.y0 + 40);
    const B = []; rendGrid.query(view.x0 - M, view.y0 - M, view.x1 + M, view.y1 + M, _rq2); for (const b of _rq2) if (b.kind === 'bld' && b.h > 8 || b.kind === 'tree' && b.type !== 'bush' && b.down === undefined && !b.removed) B.push(b);
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
    for (let n = 0; n < N; n++) { // em cada altura do ar, o que está na sombra apaga uma fatia da luz
      const z = n / N * 80, P = new Path2D(); let t = 0;
      for (const b of B) { const h = Math.min(b.h || 40, 130); if (h <= z) continue; t = 1; const X = dx * (h - z), Y = dy * (h - z);
        if (b.kind === 'bld') { const H = hull([[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1], [b.x0 + X, b.y0 + Y], [b.x1 + X, b.y0 + Y], [b.x1 + X, b.y1 + Y], [b.x0 + X, b.y1 + Y]]); H.forEach((p, i) => (i ? P.lineTo(p[0], p[1]) : P.moveTo(p[0], p[1]))); P.closePath(); }
        else { const r = 17 * (b.size || 1); P.moveTo(b.x + X * 0.8 + r, b.y + Y * 0.8); P.arc(b.x + X * 0.8, b.y + Y * 0.8, r, 0, TAU); } }
      if (t) { g.globalAlpha = 1 / (N - n); g.fill(P); }
    }
    const a = Math.atan2(dy, dx) * 180 / Math.PI; this.fundo(g, view, new DOMMatrix().translate((T * 5) % 4096, 0).rotate(a).scale(9, 1.1), true); // névoa esticada na direção do sol = raios
    if (A.poeirinha) { g.globalCompositeOperation = 'source-atop'; this.poeirinha(g, view, T); }
    this.cola(ctx, this.c, k, W, H);
  }
  ctx.restore();
};
Vol.poeirinha = function (g, view, T) { // grãos de pó presos ao ar do lugar, boiando devagar
  const C = altaQ() ? 26 : 38; g.fillStyle = '#fff'; for (let i = Math.floor(view.x0 / C); i <= view.x1 / C; i++) for (let j = Math.floor(view.y0 / C); j <= view.y1 / C; j++) {
    const h = hash2(i, j), q = hash2(j + 77, i); g.globalAlpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(T * (0.6 + q) + h * 40)); const s = 0.7 + q * 0.9; g.fillRect((i + h) * C + Math.sin(T * 0.23 + q * 30) * 9, (j + q) * C + Math.cos(T * 0.19 + h * 30) * 9, s, s);
  } g.globalAlpha = 1;
};
/* ---------- 2) tremida da câmera ---------- */
// Só em pancada (batida, atropelamento, derrubar coisa): curta, macia, para no lugar certo. Dirigindo normal a câmera nunca treme.
const Tremida = { t: 9, f: 0 };
Tremida.bate = function (f, dx, dy) {
  const k = AJUSTE.tremida[Settings.tremida] || 0; if (!k || f < 0.08) return; f = Math.min(1, f); if (this.t < 0.6 && this.f * Math.exp(-this.t * AJUSTE.tremida.some) > f) return;
  const d = Math.hypot(dx || 0, dy || 0); this.t = 0; this.f = f; this.k = k; this.dx = d ? dx / d : 0.7; this.dy = d ? dy / d : 0.7; this.s = Math.random() * 6;
};
Tremida.update = function (dt) {
  if (this.t > 1.2) { Cam.tx = Cam.ty = 0; return; } this.t += dt; const t = this.t, w = AJUSTE.tremida.ritmo * TAU, e = this.k * Math.pow(this.f, 1.3) * Math.min(1, t / 0.05) * Math.exp(-t * AJUSTE.tremida.some) * suave(1.2, 0.8, t);
  const a = Math.sin(t * w) + 0.35 * Math.sin(t * w * 1.7 + this.s), b = 0.45 * Math.sin(t * w * 1.3 + this.s * 2); // vai e vem no sentido da pancada e um pouco para o lado
  Cam.tx = (this.dx * a - this.dy * b) * e; Cam.ty = (this.dy * a + this.dx * b) * e;
};
/* ---------- 3) correção de cor (color grading) ---------- */
// Uma curva para cada cor (vermelho, verde, azul), como em filme: tom próprio nas sombras e nas luzes, por hora, chuva e lugar.
// Preto continua preto e branco continua branco: nada fica lavado nem estoura. A placa de vídeo é quem faz a conta.
const Cor = { T: 24 };
Cor.on = () => AJUSTE.cores.ligado && Settings.quality !== 'baixa' && !/^((?!chrome|android).)*safari/i.test(navigator.userAgent);
Cor.look = function () {
  const Q = AJUSTE.cores, n = Dia.noite === undefined ? 1 : clamp(1 - Dia.sol, 0, 1), o = Dia.dourada() * clamp(Dia.sol * 1.5, 0, 1), c = clamp(Cam.city === undefined ? 0.5 : Cam.city, 0, 1), ch = clamp(Math.max(Weather.rain || 0, (Weather.wet || 0) * 0.6), 0, 1);
  const mix = (A, B, t) => A.map((v, i) => lerp(v, B[i], t)); let L = mix(mix(Q.dia, Q.dourada, o), mix(Q.roca, Q.cidade, c), n); return mix(L, Q.chuva, ch * 0.6);
};
Cor.curva = function (L, i) { // 24 pontos da curva de uma cor
  const out = []; for (let j = 0; j < this.T; j++) { const v = j / (this.T - 1), s = v * v * (3 - 2 * v); out.push(clamp(lerp(v, s, L[6]) + L[i] * v * (1 - v) * (1 - v) * 4 + L[3 + i] * v * v * (1 - v) * 4, 0, 1)); } return out;
};
Cor.aplica = function () {
  if (!this.el) { const d = document.createElement('div'); d.innerHTML = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="cor-filme" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="1"/><feComponentTransfer><feFuncR type="table"/><feFuncG type="table"/><feFuncB type="table"/></feComponentTransfer></filter></svg>'; document.body.appendChild(d.firstChild); this.el = document.getElementById('cor-filme'); }
  const f = AJUSTE.cores.forca, L = this.look().map((v, i) => (i === 7 ? 1 + (v - 1) * f : v * f)), k = L.map((v) => v.toFixed(3)).join();
  if (k !== this.k) { this.k = k; this.el.children[0].setAttribute('values', L[7].toFixed(3)); [...this.el.children[1].children].forEach((e, i) => e.setAttribute('tableValues', this.curva(L, i).map((v) => v.toFixed(4)).join(' '))); }
  // definição: realça a beirada de cada risco na tela pronta (a cor média não muda). Só com placa de vídeo: no processador esta conta derruba os quadros
  const d = window.__tela || (Gpu.on('definicao') && !/firefox/i.test(navigator.userAgent)) ? AJUSTE.nitidez.definicao[Settings.quality] || 0 : 0;
  if (d !== (this.d || 0)) {
    this.d = d; if (this.el.children[2]) this.el.children[2].remove();
    if (d) { const e = document.createElementNS('http://www.w3.org/2000/svg', 'feConvolveMatrix'), q = (-d / 6).toFixed(4), r = (-d / 12).toFixed(4); for (const [k, v] of [['order', '3'], ['preserveAlpha', 'true'], ['edgeMode', 'duplicate'], ['divisor', '1'], ['kernelMatrix', [r, q, r, q, (1 + d).toFixed(4), q, r, q, r].join(' ')]]) e.setAttribute(k, v); this.el.appendChild(e); }
  }
  if (Dia._sat !== 'filme') { Dia._sat = 'filme'; canvas.style.filter = 'url(#cor-filme)'; }
};
{ const antes = Dia.saturacao; Dia.saturacao = function () { if (Game.mode === 'play' && Cor.on()) { if (this._sat !== 'filme' || frameNo % 15 === 0) Cor.aplica(); } else antes.call(this); }; }
