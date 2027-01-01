/* ============================ LUZ DE CONTORNO E LUZ ATRAVESSANDO A FOLHA ============================ */
/* ---------- luz de contorno: um fio fino de luz na beira do carro, do lado de onde a luz vem (bloco 29) ---------- */
const Contorno = { N: 32, K: 5, cache: new Map() };
Contorno.on = () => AJUSTE.contorno.ligado && Settings.quality !== 'baixa';
Contorno.mascara = function (m, n) { // a forma do carro menos ela mesma empurrada para longe da luz = o fio do lado da luz
  const L = AJUSTE.contorno.largura, k = m.id + n + '|' + L; let c = this.cache.get(k); if (c) return c; const K = this.K, w = Math.ceil(m.L * K) + 4, h = Math.ceil(m.W * K) + 4, t = makeCanvas(w, h), g = t.getContext('2d', { willReadFrequently: true }), hl = m.L / 2, hw = m.W / 2;
  g.translate(w / 2, h / 2); g.scale(K, K); if (m.kind === 'car') g.fill(bodyPath(m)); else { g.beginPath(); rrect(g, -hl + 1, -hw + 1.5, m.L - 2, m.W - 3, 2); g.fill(); }
  const A = g.getImageData(0, 0, w, h).data, a = n / this.N * TAU, cx = Math.cos(a), cy = Math.sin(a), P = [0.35, 0.7, 1.05].map((q) => [Math.round(cx * L * q * K), Math.round(cy * L * q * K)]), im = g.createImageData(w, h), d = im.data;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { const v = A[i + 3]; if (!v) continue; let s = 0; for (const [u, z] of P) { const X = x + u, Y = y + z; if (X < 0 || Y < 0 || X >= w || Y >= h) s++; else s += 1 - A[(Y * w + X) * 4 + 3] / 255; } d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = v * s / 3; }
  g.putImageData(im, 0, 0); this.cache.set(k, t); return t;
};
Contorno.cola = function (ctx, m, ang, cor, f) { // ctx já no lugar e no ângulo do carro
  if (f < 0.015) return; const u = ((ang / TAU) % 1 + 1) % 1 * this.N, i = Math.floor(u), q = u - i, a = this.mascara(m, i), b = this.mascara(m, (i + 1) % this.N), w = a.width, h = a.height, c = this.cv || (this.cv = makeCanvas(w, h)); if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); }
  const g = c.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, w, h); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - q; g.drawImage(a, 0, 0); g.globalAlpha = q; g.drawImage(b, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-in'; g.fillStyle = `rgb(${cor.map((v) => Math.round(clamp(v, 0, 255))).join()})`; g.fillRect(0, 0, w, h);
  const op = ctx.globalCompositeOperation, al = ctx.globalAlpha; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, f); ctx.drawImage(c, 0, 0, w, h, -w / 2 / this.K, -h / 2 / this.K, w / this.K, h / this.K); ctx.globalCompositeOperation = op; ctx.globalAlpha = al;
};
Contorno.noSol = function (x, y) { // 1 = no sol, 0 = na sombra de um prédio
  const B = Raio.perto(x, y).B; if (!B.length) return 1; let s = 0; for (const [u, v] of [[0, 0], [16, 0], [-16, 0], [0, 16], [0, -16]]) { let t = 0; for (const b of B) { const h = Math.min(b.h, 200); for (let i = 1; i <= 8 && !t; i++) { const X = x + u - Sol.dx * h * i / 8, Y = y + v - Sol.dy * h * i / 8; if (X > b.x0 && X < b.x1 && Y > b.y0 && Y < b.y1) t = 1; } if (t) break; } s += 1 - t; } return s / 5;
};
Contorno.dia = function (ctx, m, o, x, y, as) {
  if (!this.on() || o.parked || o.noSq || m.kind === 'moto' || m.kind === 'tractor' || Sol.a < 0.02) return; const A = AJUSTE.contorno, d = Dia.dourada(), f = A.sol * Dia.sol * Dia.comSol() * lerp(0.6, 1, d) * (o.eu ? 1 : A.outros); if (f < 0.015) return;
  this.cola(ctx, m, Math.atan2(-Sol.dy, -Sol.dx) - as, [255, lerp(246, 214, d), lerp(224, 150, d)], f * this.noSol(x, y));
};
const _ctq = [];
Contorno.noite = function (ctx, view) {
  const n = clamp((Cam.dark - 0.2) / 0.5, 0, 1); if (!this.on() || n < 0.05) return; const A = AJUSTE.contorno;
  const um = (m, x, y, a, peso) => {
    if (m.kind === 'moto' || m.kind === 'tractor' || !inView(view, x, y, 60)) return; const c = Pbr.coberto(x, y); if (c < 0.02) return; let sx = 0, sy = 0, tot = 0; const C = [0, 0, 0];
    lightGrid.query(x - 10, y - 10, x + 10, y + 10, _ctq); for (const l of _ctq) { if (l.telhado || l.refl || Pbr.apagada(l)) continue; const dx = l.x - x, dy = l.y - y, d = Math.hypot(dx, dy), k = 1 - d / l.r; if (k <= 0) continue; const f = l.i * k * k * (3 - 2 * k) * suave(4, 22, d) * (l.flick && Math.sin(Game.time * 23 + l.seed * 50) + Math.sin(Game.time * 7.3 + l.seed * 9) > 1.2 ? 0.25 : 1), R = hexToRgb(lightHex(l.col)); sx += dx / (d + 1) * f; sy += dy / (d + 1) * f; tot += f; for (let i = 0; i < 3; i++) C[i] += R[i] * f; } // soma de todas: a luz desliza de um poste para o outro sem pular
    ctx.save(); ctx.translate(x, y); const an = Math.atan2(Math.sin(a) * SQ, Math.cos(a)); ctx.rotate(an); const F = Math.hypot(sx, sy);
    if (F > 0.01) { const cor = C.map((v) => v / tot), M = Math.max(...cor, 1); this.cola(ctx, m, Math.atan2(sy, sx) - an, cor.map((v) => lerp(v / M * 255, 255, 0.15)), A.poste * (1 - Math.exp(-F * 1.6)) * n * c * peso); }
    this.cola(ctx, m, -2.2 - an, A.corLua, A.lua * n * c * peso); ctx.restore(); // luar: bem fraco, o carro nunca some no escuro
  };
  if (Game.state !== 'menu' && player) um(player.m, player.x, player.y, player.a, 1); else if (MenuCar.on && Game.state === 'menu') um(MenuCar.m, MenuCar.x, MenuCar.y, MenuCar.a, 1);
  for (const c of Traffic.cars) um(c.m, c.x, c.y, c.a, A.outros);
};
{ const f = Pbr.carro; Pbr.carro = function (ctx, m, o, x, y, as) { f.call(this, ctx, m, o, x, y, as); Contorno.dia(ctx, m, o, x, y, as); }; }

/* ---------- luz atravessando a folha (dispersão interna, bloco 32) ---------- */
// A folha é fina: o sol entra de um lado e sai do outro, verde-dourado. Aparece mais onde a copa é rala (beirada e buracos), no lado de lá do sol.
const Folha = { N: 32, P: 96, cache: new Map(), passo: -1, antes: -1, fez: 0, k: 0, kf: -1 };
Folha.on = () => AJUSTE.folha.ligado && Settings.quality !== 'baixa';
Folha.brilho = function (o, n) { // desenho só da luz que atravessa, com a cor das próprias folhas
  const k = o.type + o.v + '|' + n; let c = this.cache.get(k); if (c) return c; const P = this.P, s = treeSprite(o.type, o.v); c = makeCanvas(P, P); const g = c.getContext('2d', { willReadFrequently: true }), t = makeCanvas(10, 10), h = t.getContext('2d'); h.imageSmoothingQuality = 'high'; h.drawImage(s, 0, 0, 10, 10); g.drawImage(t, 0, 0, P, P); const B = g.getImageData(0, 0, P, P).data; g.clearRect(0, 0, P, P); g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, P, P);
  const im = g.getImageData(0, 0, P, P), d = im.data, a = n / this.N * TAU, cx = Math.cos(a), cy = Math.sin(a);
  for (let y = 0, i = 0; y < P; y++) for (let x = 0; x < P; x++, i += 4) { const A = suave(0.62, 0.95, d[i + 3] / 255); if (!A) { d[i + 3] = 0; continue; } const u = (x / P - 0.5) * 2, v = (y / P - 0.5) * 2, lado = clamp(0.5 - (u * cx + v * cy) * 1.05, 0, 1), fino = clamp(1.5 - B[i + 3] / 255 * 1.05, 0.3, 1), lu = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255, ve = d[i + 1] >= d[i]; // ve = folha verde; senão é flor de ipê, que fica da cor dela
    const q = 90 + lu * 210; d[i] = Math.min(255, ve ? q * 0.86 : d[i] * 1.25); d[i + 1] = Math.min(255, ve ? q : d[i + 1] * 1.2); d[i + 2] = Math.min(255, ve ? q * 0.2 : d[i + 2] * 1.05); d[i + 3] = 255 * A * Math.pow(lado, 1.3) * fino * (0.45 + lu * 1.1 > 1 ? 1 : 0.45 + lu * 1.1); }
  g.putImageData(im, 0, 0); this.cache.set(k, c); return c;
};
Folha.dia = function (ctx, o, x, y, S, a) {
  if (this.kf !== frameNo) { this.kf = frameNo; const A = AJUSTE.folha; this.k = this.on() && Sol.a > 0.02 ? Dia.sol * Dia.comSol() * lerp(A.meioDia, A.dourada, Dia.dourada()) : 0; const n = ((Math.round(Math.atan2(-Sol.dy, -Sol.dx) / TAU * this.N) % this.N) + this.N) % this.N; this.fez = 0; if (this.k > 0.01 && n !== this.passo) { this.antes = this.passo; this.passo = n; if (this.cache.size > 240) this.cache.clear(); } }
  if (this.k < 0.01 || ESPELHO < 0 || o.type === 'pine') return; const id = o.type + o.v + '|'; let c = this.cache.get(id + this.passo); if (!c) { const v = this.cache.get(id + this.antes); c = v && this.fez ? v : this.brilho(o, this.passo); if (c !== v) this.fez = 1; } // o sol mudou de lado: refaz uma copa por quadro, sem travar
  const op = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, this.k * a); ctx.drawImage(c, x - S / 2, y - S / 2, S, S); ctx.globalCompositeOperation = op; ctx.globalAlpha = a;
};
Folha.noite = function (ctx, view) { // de noite: a copa perto do poste fica acesa do lado dele
  const n = clamp((Cam.dark - 0.2) / 0.5, 0, 1) * AJUSTE.folha.poste; if (!this.on() || n < 0.02) return; ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < _talls.length; i++) { const o = _talls[i]; if (o.kind !== 'tree' || o.removed || o.down !== undefined || o.type === 'pine') continue;
    if (o._poste === undefined) { o._poste = null; let m = 62; lightGrid.query(o.x - 60, o.y - 60, o.x + 60, o.y + 60, _ctq); for (const l of _ctq) { const d = Math.hypot(l.x - o.x, l.y - o.y); if (l.lamp && d < m) { m = d; o._poste = l; } } } const l = o._poste; if (!l || Pbr.apagada(l)) continue;
    const S = 64 * o.size * (o.type === 'bush' ? 0.55 : 1), [ox, oy] = offAt(o.x, o.y, o.h), bv = Vento.bal(o.x, o.y, o.x * 0.05 + o.y * 0.03, (o.type === 'bush' ? 1.1 : 1.8) * o.size), x = o.x + ox + bv, y = o.y + oy + bv * 0.3; if (!inView(view, x, y, 40)) continue;
    let tapa = false; for (let j = i + 1; j < _talls.length && !tapa; j++) { const b = _talls[j]; if (b.kind === 'bld') { const [u, v] = bldOffset(b); tapa = x + S * 0.4 > Math.min(b.x0, b.x0 + u) && x - S * 0.4 < Math.max(b.x1, b.x1 + u) && y + S * 0.4 > Math.min(b.y0, b.y0 + v) && y - S * 0.4 < Math.max(b.y1, b.y1 + v); } else if (b.kind === 'canopy') tapa = x > b.x0 - 20 && x < b.x1 + 20 && y > b.y0 - 20 && y < b.y1 + 20; } if (tapa) continue; // tem prédio na frente
    const d = Math.hypot(l.x - o.x, l.y - o.y), p = ((Math.round((Math.atan2(l.y - o.y, l.x - o.x) + Math.PI) / TAU * this.N) % this.N) + this.N) % this.N, perto = player && Game.state !== 'menu' && Math.hypot(player.x - x, player.y - y) < S * 0.32 ? 0.5 : 1; // a luz vem de baixo e do lado: acende o lado do poste
    ctx.globalAlpha = Math.min(1, n * l.i * (1 - suave(30, 62, d)) * perto); ctx.drawImage(this.brilho(o, p), x - S / 2, y - S / 2, S, S); }
  ctx.restore();
};
{ const f = Pbr.noite; Pbr.noite = function (ctx, view) { f.call(this, ctx, view); Contorno.noite(ctx, view); Folha.noite(ctx, view); }; }
