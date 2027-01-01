/* ============================ MATERIAIS PBR ============================ */
// PBR = cada material tem "quanto é metal" e "quanto é áspero", e o brilho sai da física da luz (GGX/Cook-Torrance + Fresnel).
// Aqui não existe placa de vídeo fazendo isso por ponto: cada carro ganha um mapa de relevo (para onde cada pedacinho da lataria aponta) e
// um mapa de materiais; o brilho é calculado ponto a ponto uma vez para cada direção da luz e guardado. No jogo só cola o desenho pronto.
const Pbr = { mapas: new Map(), cache: new Map(), AZ: 32, EL: [0.2, 0.45, 0.75, 1.05, 1.35], K: 2.5, N: 0 };
Pbr.on = () => AJUSTE.pbr.ligado && Settings.quality !== 'baixa';
// V = olhando de cima; devolve [brilho] de uma camada: rug = aspereza, f0 = reflexo de frente (metal alto, tinta e vidro baixo)
Pbr.ggx = function (nx, ny, nz, L, rug, f0) {
  const nl = nx * L[0] + ny * L[1] + nz * L[2]; if (nl <= 0 || nz <= 0) return 0;
  let hx = L[0], hy = L[1], hz = L[2] + 1; const l = 1 / Math.hypot(hx, hy, hz); hx *= l; hy *= l; hz *= l;
  const nh = Math.max(0, nx * hx + ny * hy + nz * hz), a = rug * rug, a2 = a * a, q = nh * nh * (a2 - 1) + 1, D = a2 / (Math.PI * q * q);
  const k = (rug + 1) * (rug + 1) / 8, G = 1 / ((nl * (1 - k) + k) * (nz * (1 - k) + k)), F = f0 + (1 - f0) * Math.pow(1 - hz, 5);
  return D * G * F / 4 * nl;
};
// relevo e materiais do carro: 1 lataria, 2 vidro, 3 cromo, 0 sem brilho
Pbr.mapa = function (m) {
  let M = this.mapas.get(m.id); if (M) return M;
  const K = this.K, w = Math.ceil(m.L * K) + 4, h = Math.ceil(m.W * K) + 4, hl = m.L / 2, hw = m.W / 2, car = m.kind === 'car', c = makeCanvas(w, h), g = c.getContext('2d');
  g.translate(w / 2, h / 2); g.scale(K, K); if (car) g.fill(bodyPath(m)); else { g.beginPath(); rrect(g, -hl + 1, -hw + 1.5, m.L - 2, m.W - 3, 2); g.fill(); }
  const A = g.getImageData(0, 0, w, h).data, Z = new Float32Array(w * h), mat = new Uint8Array(w * h), ws = m.L * m.ws, rf = m.L * m.rf, rr = m.L * m.rr, rw = m.L * m.rw, R = 5;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const u = (x + 0.5 - w / 2) / K, v = Math.abs((y + 0.5 - h / 2) / K), e = Math.max(0, Math.min(hl - Math.abs(u), hw - v)), b = Math.max(0, R - e) / R; let z = -b * b * 3 - 3.9 * (v / hw) ** 2 - 4.6 * (u / hl) ** 2; mat[i] = 1; // capô e teto abaulados: o brilho vira um risco que anda
    if (car) {
      const cu = u >= ws || u <= rw ? 0 : u > rf ? (ws - u) / (ws - rf) : u < rr ? (u - rw) / (rr - rw) : 1, cv = clamp((hw - 1.6 - v) / 2.6, 0, 1); z += 4.6 * Math.min(cu, cv);
      if (cu > 0 && ((cu < 1 && v < hw - 2.6 && (m.bed === undefined || u > 0 || u > rr - 3)) || (v > hw - 3.6 && v < hw - 1.5 && u > rw + 1 && u < ws - 1))) mat[i] = 2;
      if (m.chrome && Math.abs(u) > hl - 1.9) mat[i] = 3; if (m.bed !== undefined && u < m.L * m.bed && u > -hl + 2 && v < hw - 2.4) mat[i] = 0;
    }
    if (A[i * 4 + 3] < 128) mat[i] = 0; Z[i] = z;
  }
  const N = new Float32Array(w * h * 3); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, dx = (Z[i + 1] - Z[i - 1]) * K / 2, dy = (Z[i + w] - Z[i - w]) * K / 2, l = 1 / Math.hypot(dx, dy, 1); N[i * 3] = -dx * l; N[i * 3 + 1] = -dy * l; N[i * 3 + 2] = l; }
  M = { w, h, N, mat, A }; this.mapas.set(m.id, M); return M;
};
Pbr.CORES = { sol: [255, 244, 220], branca: [214, 228, 255], quente: [255, 196, 122] };
// brilho pronto de um carro para uma direção de luz (az = lado, el = altura)
Pbr.brilho = function (m, fin, az, el, cor) {
  const k = m.id + fin + az + '|' + el + cor; let E = this.cache.get(k); if (E) { E.u = frameNo; return E.c; }
  const M = this.mapa(m), P = AJUSTE.pbr, t = az / this.AZ * TAU, e = this.EL[el], L = [Math.cos(t) * Math.cos(e), Math.sin(t) * Math.cos(e), Math.sin(e)], T = [null, P[fin], P.vidro, P.cromo], C = this.CORES[cor], c = makeCanvas(M.w, M.h), g = c.getContext('2d'), im = g.createImageData(M.w, M.h), d = im.data;
  for (let i = 0; i < M.mat.length; i++) {
    const q = T[M.mat[i]]; if (!q) continue; const nx = M.N[i * 3], ny = M.N[i * 3 + 1], nz = M.N[i * 3 + 2];
    let s = this.ggx(nx, ny, nz, L, q.aspero, lerp(0.05, 0.75, q.metal)) * (q.verniz ? 0.5 : 1); if (q.verniz) s += this.ggx(nx, ny, nz, L, q.verniz, 0.05); // tinta + camada de verniz por cima
    d[i * 4] = C[0]; d[i * 4 + 1] = C[1]; d[i * 4 + 2] = C[2]; d[i * 4 + 3] = 255 * (1 - Math.exp(-s * (cor === 'sol' ? 3 : 14))); // sol: exposição de dia; postes: olho acostumado com o escuro
  }
  g.putImageData(im, 0, 0); this.cache.set(k, { c, u: frameNo });
  if (this.cache.size > 1400) for (const [q, v] of this.cache) if (frameNo - v.u > 200) this.cache.delete(q);
  return c;
};
Pbr.acab = (o) => (o.kit && o.kit.finish === 'fosco' ? 'fosco' : o.kit && o.kit.finish === 'metal' ? 'metalica' : 'lataria');
// cola o brilho (já no sistema do carro), misturando as direções vizinhas para ele deslizar sem pular
Pbr.cola = function (ctx, m, fin, rel, el, cor, f) {
  if (f < 0.02) return; const M = this.mapa(m), u = (((rel / TAU) % 1) + 1) % 1 * this.AZ, a = Math.floor(u), q = u - a; let j = 0; while (j < this.EL.length - 2 && el > this.EL[j + 1]) j++; const p = clamp((el - this.EL[j]) / (this.EL[j + 1] - this.EL[j]), 0, 1);
  ctx.globalCompositeOperation = 'lighter';
  for (const [i, x] of [[a, 1 - q], [a + 1, q]]) for (const [e, y] of [[j, 1 - p], [j + 1, p]]) { const w = x * y * f; if (w < 0.015) continue; ctx.globalAlpha = Math.min(1, w); ctx.drawImage(this.brilho(m, fin, i % this.AZ, e, cor), -M.w / 2 / this.K, -M.h / 2 / this.K, M.w / this.K, M.h / this.K); }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
};
// quanto cada ponto espelha o que está em volta (Fresnel: mais nas beiradas; vidro e cromo mais que a tinta)
Pbr.espelho = function (m, fin) {
  const M = this.mapa(m), k = 'e' + fin; if (M[k]) return M[k]; const P = AJUSTE.pbr, T = [null, P[fin], P.vidro, P.cromo], c = makeCanvas(M.w, M.h), g = c.getContext('2d'), im = g.createImageData(M.w, M.h);
  for (let i = 0; i < M.mat.length; i++) { const q = T[M.mat[i]]; if (!q) continue; const f0 = lerp(0.05, 0.75, q.metal), F = f0 + (1 - f0) * Math.pow(1 - M.N[i * 3 + 2], 5); im.data[i * 4 + 3] = 255 * clamp((F * 1.6 + 0.04) * (1 - (q.verniz || q.aspero)) * (M.mat[i] === 2 ? 1.9 : 1), 0, 0.85); }
  g.putImageData(im, 0, 0); return (M[k] = c);
};
// o que é refletido: céu com nuvens e a silhueta de copas e prédios, preso ao mapa (o reflexo corre pela lataria quando o carro anda)
Pbr.ceu = function () {
  if (this.ceuC) return this.ceuC; const s = 256, F = Proc.ruido(s, 4, 4, 88), c = makeCanvas(s, s), g = c.getContext('2d'), im = g.createImageData(s, s), d = im.data;
  for (let i = 0; i < s * s; i++) { const v = suave(-0.18, 0.3, F[i]), e = suave(0.16, 0.3, -F[i]); d[i * 4] = lerp(lerp(120, 250, v), 36, e); d[i * 4 + 1] = lerp(lerp(168, 252, v), 50, e); d[i * 4 + 2] = lerp(lerp(214, 255, v), 52, e); d[i * 4 + 3] = 255 * (0.5 + 0.5 * Math.max(v, e)); }
  g.putImageData(im, 0, 0); return (this.ceuC = c);
};
// dentro de drawVehicle, com o carro já virado
Pbr.carro = function (ctx, m, o, x, y, as) {
  if (!this.on() || m.kind === 'moto' || m.kind === 'tractor') return; const A = AJUSTE.pbr, fin = this.acab(o), limpo = (1 - clamp(o.dirt || 0, 0, 1) * 0.75) * (1 - clamp((o.damage || 0) / 100, 0, 1) * 0.45);
  if (o.noSq) { this.cola(ctx, m, fin, -2.2 - as, 0.75, 'branca', 0.8 * A.brilho * limpo); return; } // garagem: luz de vitrine
  const sol = typeof Dia === 'undefined' ? 0 : Dia.sol; if (sol < 0.05) return; if (!o.parked && Gpu.carro(ctx, x + '|' + y, 0, sol)) return; // feito na placa de vídeo
  if (o.parked) { /* carro estacionado é pintado no chão uma vez só: reflexo parado não faz sentido */ }
  else if (Raio.cola(ctx, m, fin, x, y, as, sol * limpo, o.eu ? 2 : 3)) { /* raios refletidos: prédios, árvores e céu de verdade */ }
  else if (A.reflexo && altaQ()) {
    const M = this.mapa(m), t = this.tela || (this.tela = makeCanvas(340, 100)), g = t.getContext('2d'), k = this.K; if (M.w <= 340 && M.h <= 100) {
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'copy'; g.drawImage(this.espelho(m, fin), 0, 0); g.globalCompositeOperation = 'source-in';
      if (!this.ceuP) this.ceuP = g.createPattern(this.ceu(), 'repeat'); g.translate(M.w / 2, M.h / 2); g.scale(k, k); g.rotate(-as); g.scale(0.42, 0.42); g.translate(-x * 1.5, -y * 1.5); g.fillStyle = this.ceuP; g.fillRect(x * 1.5 - 400, y * 1.5 - 400, 800, 800);
      ctx.globalAlpha = clamp(sol * A.reflexo * limpo * 0.8, 0, 1); ctx.drawImage(t, 0, 0, M.w, M.h, -M.w / 2 / k, -M.h / 2 / k, M.w / k, M.h / k); ctx.globalAlpha = 1;
    }
  }
  if (Sol.a > 0.04) this.cola(ctx, m, fin, Math.atan2(-Sol.dy, -Sol.dx) - as, Math.atan(1 / Math.max(0.15, Math.hypot(Sol.dx, Sol.dy))), 'sol', Sol.a * A.brilho * limpo);
};
Pbr.apagada = (L) => (L.dieAt && Game.time > L.dieAt) || (Dia.apaga && (L.lamp ? Dia.posteApagado(L.x * 7 + L.y * 13) : Dia.desligada(L.x * 7 + L.y * 13)));
// de noite: cada poste e letreiro perto acende a lataria do lado dele, e o brilho escorre pelo carro quando você passa (desenhado depois da escuridão)
Pbr.noite = function (ctx, view) {
  if (!this.on()) return; const n = clamp((Cam.dark - 0.2) / 0.5, 0, 1); if (n < 0.05) return; Gpu.parados(ctx, 1, n); const q = [], A = AJUSTE.pbr;
  const um = (m, x, y, a, o, max) => {
    if (m.kind === 'moto' || m.kind === 'tractor' || !inView(view, x, y, 60)) return; const c = this.coberto(x, y); if (!c) return; if (Gpu.feitos) { ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(Math.sin(a) * SQ, Math.cos(a))); const ok = Gpu.carro(ctx, x + '|' + y, 1, n * c); ctx.restore(); if (ok) return; }
    lightGrid.query(x - 10, y - 10, x + 10, y + 10, q); const L = [];
    for (const l of q) { if (l.telhado || this.apagada(l)) continue; const d = Math.hypot(l.x - x, l.y - y), k = 1 - d / l.r; if (k > 0.04) L.push([l.i * k * 1.25 * (l.flick && Math.sin(Game.time * 23 + l.seed * 50) + Math.sin(Game.time * 7.3 + l.seed * 9) > 1.2 ? 0.25 : 1), l, d]); }
    L.sort((p, r) => r[0] - p[0]); const corte = L[max] ? L[max][0] : 0; // a luz que fica de fora desconta das outras: nenhuma aparece ou some de repente
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); const fin = this.acab(o), limpo = 1 - clamp(o.dirt || 0, 0, 1) * 0.75;
    ctx.globalCompositeOperation = 'lighter'; Raio.cola(ctx, m, fin, x, y, a, n * limpo * c * 0.55, max > 2 ? 2 : 3); ctx.globalCompositeOperation = 'source-over'; // janelas acesas e clarão da cidade na lataria
    for (const [f, l, d] of L.slice(0, max)) this.cola(ctx, m, fin, Math.atan2(l.y - y, l.x - x) - a, Math.atan((l.lamp ? 46 : 26) / Math.max(4, d)), l.col === 'sodium' || l.col === 'warm' ? 'quente' : 'branca', Math.min(1, (f - corte) * 1.7) * n * A.noite * limpo * c);
    ctx.restore();
  };
  if (Game.state !== 'menu' && player) um(player.m, player.x, player.y, player.a, { kit: carKit(player.car.id), dirt: Profile.dirt }, 3);
  if (typeof MenuCar !== 'undefined' && MenuCar.on && Game.state === 'menu') um(MenuCar.m, MenuCar.x, MenuCar.y, MenuCar.a, { kit: MenuCar.kit }, 3);
  for (const c of Traffic.cars) um(c.m, c.x, c.y, c.a, {}, 2);
};
// embaixo de árvore, cobertura ou prédio alto o brilho não aparece por cima
Pbr.coberto = function (x, y) {
  let k = 1;
  for (const o of _talls) {
    if (o.kind === 'tree' && o.type !== 'bush') { const [ox, oy] = offAt(o.x, o.y, o.h), r = 24 * o.size, d = Math.hypot(o.x + ox - x, o.y + oy - y); if (d < r + 24) k = Math.min(k, clamp((d - r) / 24, 0, 1)); }
    else if (o.kind === 'canopy') { if (x > o.x0 - 10 && x < o.x1 + 10 && y > o.y0 - 10 && y < o.y1 + 10) return 0; }
    else if (o.kind === 'bld') { const [ox, oy] = bldOffset(o); if (x > Math.min(o.x0, o.x0 + ox) - 14 && x < Math.max(o.x1, o.x1 + ox) + 14 && y > Math.min(o.y0, o.y0 + oy) - 14 && y < Math.max(o.y1, o.y1 + oy) + 14) return 0; }
    else if (o.kind === 'rock' && Math.hypot(o.x - x, o.y - y) < o.r * 1.4 && o.h > 40) { const [ox, oy] = offAt(o.x, o.y, o.h); if (Math.hypot(o.x + ox - x, o.y + oy - y) < o.r) return 0; }
  }
  return k;
};
// telhado de metal: a mancha do sol fica num ponto do mapa em relação à câmera, então o brilho corre pela chapa quando você passa
Pbr.telhado = function (ctx, b, x, y, w, h) {
  if (!this.on() || !AJUSTE.pbr.telhado || !Sol.a || (b.roofType !== 'corrugated' && b.roofType !== 'container' && b.roofType !== 'arco' && b.roofType !== 'dente' && !b.vidro)) return;
  const nx = Math.round(w / 26), S = this.mancha || this.fazMancha(), f = hash2(b.seed | 0, 5) * 0.4 - 0.2, D = 420; // cada telhado tem um caimento diferente
  const mx = Cam.x - Sol.dx * D * (1 + f), my = Cam.y - Sol.dy * D * (1 + f), R = 520, q = S.width / (2 * R);
  const x0 = Math.max(x, mx - R), y0 = Math.max(y, my - R), x1 = Math.min(x + w, mx + R), y1 = Math.min(y + h, my + R); if (x1 - x0 < 1 || y1 - y0 < 1) return;
  const a = ctx.globalAlpha; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * clamp(Sol.a * AJUSTE.pbr.telhado * 0.42, 0, 1); ctx.drawImage(S, (x0 - mx + R) * q, (y0 - my + R) * q, (x1 - x0) * q, (y1 - y0) * q, x0, y0, x1 - x0, y1 - y0); ctx.globalAlpha = a; ctx.globalCompositeOperation = 'source-over';
};
Pbr.fazMancha = function () {
  const s = 128, c = makeCanvas(s, s), g = c.getContext('2d'), im = g.createImageData(s, s), top = this.ggx(0, 0, 1, [0, 0, 1], 0.5, 0.6);
  for (let y = 0, i = 0; y < s; y++) for (let x = 0; x < s; x++, i += 4) { const d = Math.hypot(x - 64, y - 64) / 64, t = d * 1.1, v = this.ggx(0, 0, 1, [Math.sin(t), 0, Math.cos(t)], 0.5, 0.6) / top; im.data[i] = 255; im.data[i + 1] = 243; im.data[i + 2] = 214; im.data[i + 3] = 255 * v * (1 - suave(0.75, 1, d)); }
  g.putImageData(im, 0, 0); return (this.mancha = c);
};
// asfalto molhado perto de cada poste: cada grão vira um espelhinho virado para um lado; só acende o que devolve a luz para a câmera
Pbr.piso = function (ctx, view) {
  const A = AJUSTE.pbr, f = clamp((Weather.wet - 0.1) / 0.6, 0, 1) * clamp((Cam.dark - 0.25) / 0.5, 0, 1) * A.molhado; if (!this.on() || f < 0.03) return;
  const q = []; let faz = forceGround ? 99 : 1; lightGrid.query(view.x0, view.y0, view.x1, view.y1, q); ctx.globalCompositeOperation = 'lighter';
  for (const L of q) { if (L.telhado || !L.lamp && !L.shop || this.apagada(L) || !inView(view, L.x, L.y, 110)) continue; if (L.pisoU === undefined) { if (!faz) continue; faz--; L.piso = this.fazPiso(L); } L.pisoU = frameNo; if (!L.piso) continue; ctx.globalAlpha = Math.min(1, f * L.i); ctx.drawImage(L.piso, L.x - 100, L.y - 100, 200, 200); }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  if (frameNo % 600 === 0) for (const L of World.lights) if (L.pisoU !== undefined && frameNo - L.pisoU > 600) { L.piso = null; L.pisoU = undefined; }
};
Pbr.fazPiso = function (L) {
  const s = 280, R = 100, F = Proc.campos(), P = AJUSTE.pbr.asfaltoMolhado, cv = makeCanvas(s, s), g = cv.getContext('2d'), im = g.createImageData(s, s), d = im.data, C = hexToRgb(lightHex(L.col)), G = [F.grao, F.fino]; let tem = 0;
  for (let y = 0, i = 0; y < s; y++) for (let x = 0; x < s; x++, i++) {
    const X = (x / s - 0.5) * 2 * R, Y = (y / s - 0.5) * 2 * R, r = Math.hypot(X, Y); if (r > R) continue; const gd = groundAt(L.x + X, L.y + Y), k = gd === SF.ROAD ? 1 : gd === SF.SIDEWALK || gd === SF.PAVED ? 0.45 : 0; if (!k) continue; tem++;
    const wx = (Math.floor((L.x + X) * 1.4) & 511), wy = (Math.floor((L.y + Y) * 1.4) & 511), nx = G[0][wy * 512 + wx] * 0.07 + G[1][wy * 512 + wx] * 0.1, ny = G[0][((wy + 97) & 511) * 512 + ((wx + 31) & 511)] * 0.07 + G[1][((wy + 200) & 511) * 512 + wx] * 0.1, l = 1 / Math.hypot(nx, ny, 1), dd = Math.hypot(r, 46);
    const v = this.ggx(nx * l, ny * l, l, [-X / dd, -Y / dd, 46 / dd], P.aspero, 0.06) * (46 * 46 / (dd * dd)) * k * (1 - suave(0.7, 1, r / R));
    d[i * 4] = C[0]; d[i * 4 + 1] = C[1]; d[i * 4 + 2] = C[2]; d[i * 4 + 3] = 255 * (1 - Math.exp(-v * 7));
  }
  if (tem < 200) return null; g.putImageData(im, 0, 0); return cv;
};
