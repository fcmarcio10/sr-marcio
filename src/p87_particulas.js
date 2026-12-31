/* ============================ PARTÍCULAS COM FÍSICA ============================ */
// Fumaça e poeira em nuvens rasgadas que giram e seguem o vento; faísca com peso que quica no chão e na parede e vai esfriando;
// caco de vidro, brasa, gota esticada e folha caindo da árvore. AJUSTE.particulas.ligado = false volta ao jeito de antes.
Particles._antes = { update: Particles.update, draw: Particles.draw, drawEmissive: Particles.drawEmissive, emit: Particles.emit };
const _fum = new Map();
// nuvem pronta: uma imagem por cor e por formato (4), com luz de cima à esquerda
function fumacaSprite(col, v) {
  const id = col + v; let c = _fum.get(id); if (c) return c;
  const s = 64, R = Proc.ruido(64, 4, 4, 300 + v), [r, g, b] = hexToRgb(col); let mn = 1e9, mx = -1e9; for (const q of R) { mn = Math.min(mn, q); mx = Math.max(mx, q); }
  c = makeCanvas(s, s); const x = c.getContext('2d'), im = x.createImageData(s, s), d = im.data, N = (X, Y) => (R[(Y & 63) * 64 + (X & 63)] - mn) / (mx - mn);
  for (let j = 0, i = 0; j < s; j++) for (let k = 0; k < s; k++, i += 4) {
    const X = (k + 0.5) / s * 2 - 1, Y = (j + 0.5) / s * 2 - 1, n = N(k, j), q = Math.max(0, 1 - Math.hypot(X, Y) - (1 - n) * 0.35), l = 0.94 + (N(k - 3, j - 3) - n) * -0.5 - (X + Y) * 0.07;
    d[i] = clamp(r * l, 0, 255); d[i + 1] = clamp(g * l, 0, 255); d[i + 2] = clamp(b * l, 0, 255); d[i + 3] = 255 * Math.min(1, q * q * (3 - 2 * q) * 1.5);
  }
  x.putImageData(im, 0, 0); _fum.set(id, c); return c;
}
Particles.NUVEM = { smoke: [0.46, '#cfd0d4'], steam: [0.5, '#eef2f6'], exhaust: [0.3, '#9a9a9e'], dust: [0.85, '#9a7e5a'], areia: [0.68, '#e6d3a0'] };
Particles.emit = function (type, x, y, vx, vy, life, size) {
  if (!AJUSTE.particulas.ligado) return this._antes.emit.call(this, type, x, y, vx, vy, life, size);
  if (Settings.quality === 'baixa') return;
  if (type === 'dust' && Weather.wet > 0.3) { type = 'mud'; size = Math.min(size, 3.5); life *= 0.55; }
  if (this.list.length >= (AJUSTE.particulas.maximo[Settings.quality] || 400)) this.list.shift();
  const r = Math.random, P = { type, x, y, vx, vy, life, max: life, size, v: (r() * 4) | 0, rot: r() * TAU, w: (r() - 0.5) * 1.4, z: 0, vz: 0 };
  if (type === 'dust') P.c = corPoeira(groundAt(x, y));
  if (type === 'spark') { P.z = 5; P.vz = 30 + r() * 90; P.life = P.max = life * (1.3 + r() * 0.9); }
  else if (type === 'caco' || type === 'hubcap') { P.z = 9; P.vz = 40 + r() * 70; P.w = (r() - 0.5) * 24; }
  else if (type === 'water' || type === 'mud' || type === 'grao') { P.z = 2; P.vz = 25 + r() * 45; }
  else if (type === 'leaf') { P.w = (r() - 0.5) * 5; P.c = ['#4f8a34', '#6b9a3a', '#8a9a3a', '#3f7a2e'][P.v]; }
  this.list.push(P);
};
const PESO = { spark: 1, caco: 1, hubcap: 1, water: 1, mud: 1, grao: 1 };
Particles.update = function (dt) {
  if (!AJUSTE.particulas.ligado) return this._antes.update.call(this, dt);
  this.solta(dt); const T = Game.time, L = this.list, raj = 0.7 + 0.5 * Math.sin(T * 0.4) + 0.3 * Math.sin(T * 1.1); let n = 0;
  for (let i = 0; i < L.length; i++) {
    const p = L[i], ty = p.type; p.life -= dt; if (p.life <= 0) continue; L[n++] = p;
    const ox = p.x, oy = p.y; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += (p.w || 0) * dt;
    const k = Math.exp(-(ty === 'spark' ? 1.6 : ty === 'leaf' ? 1.4 : ty === 'hubcap' ? 0.9 : ty === 'water' || ty === 'caco' ? 1.2 : 1.8) * dt); p.vx *= k; p.vy *= k;
    if (PESO[ty]) {
      p.vz -= 260 * dt; p.z += p.vz * dt;
      if (p.z < 0) { p.z = 0; const q = ty === 'spark' ? 0.45 : ty === 'caco' || ty === 'hubcap' ? 0.35 : 0; p.vz = -p.vz * q; p.vx *= 0.6; p.vy *= 0.6; p.w = (p.w || 0) * 0.5; if (!q) p.life = Math.min(p.life, 0.12); }
      if ((ty === 'spark' || ty === 'caco') && Math.abs(p.vx) + Math.abs(p.vy) > 20) { // bateu na parede: volta
        const d = emParede(p.x, p.y, 0.5); if (d && p.fora) { p.x = ox; p.y = oy; p.vx *= -0.4; p.vy *= -0.4; } else if (!d) p.fora = true;
      }
      if (ty === 'grao') p.size = Math.max(0.6, p.size - dt * 0.6);
    } else if (ty === 'leaf') { const g = T * 2.2 + p.rot; p.x += (Math.sin(g) * 9 + 6 * raj) * dt; p.y += (Math.cos(g * 0.8) * 7 + 3 * raj) * dt; }
    else if (ty === 'brasa') { p.x += (Math.sin(T * 5 + p.rot * 3) * 12 + 8 * raj) * dt; p.y += (Math.cos(T * 4 + p.rot) * 10) * dt; }
    else if (ty !== 'flame') { // nuvem: cresce, enrola e vai com o vento
      const q = Math.sin(p.x * 0.045 + T * 0.8 + p.v) * 9, h = Math.cos(p.y * 0.05 - T * 0.6 + p.v * 2) * 9; p.x += (q + 7 * raj) * dt; p.y += (h + 2.5 * raj) * dt;
      p.size += dt * (ty === 'dust' ? 11 + 10 * (p.life / p.max) : ty === 'areia' ? 7 : 10);
    }
  }
  L.length = n;
};
// partículas que nascem sozinhas: folhas soltas pelo vento, brasa de carro pegando fogo e escapamento soltando vapor no frio da manhã
Particles.solta = function (dt) {
  if (Settings.quality === 'baixa' || Game.mode !== 'play' || !player) return; const r = Math.random;
  if (AJUSTE.particulas.folhas && (this.ft = (this.ft || 0) - dt) <= 0) {
    this.ft = 0.5 / AJUSTE.particulas.folhas; const v = Cam.view, q = this._q || (this._q = []), x = lerp(v.x0, v.x1, r()), y = lerp(v.y0, v.y1, r()); rendGrid.query(x - 90, y - 90, x + 90, y + 90, q);
    const A = q.filter((o) => o.kind === 'tree' && o.type !== 'palm' && o.type !== 'bush' && o.type !== 'pine' && o.down === undefined && !o.removed);
    if (A.length) { const o = A[(r() * A.length) | 0], a = r() * TAU, d = 20 * (o.size || 1), P = this.emitir('leaf', o.x + Math.cos(a) * d, o.y + Math.sin(a) * d, Math.cos(a) * 8, Math.sin(a) * 8, 3 + r() * 3, 2); if (P) { P.cai = 1; if (o.type === 'ipeY') P.c = '#ffd84a'; else if (o.type === 'ipeP') P.c = '#ff8fd0'; } }
  }
  const c = Math.cos(player.a), s = Math.sin(player.a), L = player.m.L;
  if (Profile.damage > 84 && r() < dt * 14) this.emit('brasa', player.x + c * L * 0.35, player.y + s * L * 0.35, (r() - 0.5) * 30, (r() - 0.5) * 30, 0.8 + r(), 1);
  const h = Dia.hora(); if (h > 4 && h < 7.5 && player.speed < 60 && Profile.fuel > 0 && r() < dt * 7) this.emit('steam', player.x - c * L * 0.54, player.y - s * L * 0.54, -c * 16 + (r() - 0.5) * 8, -s * 16 + (r() - 0.5) * 8, 0.9 + r() * 0.6, 2);
};
// pancada forte: vidro voando e brasas
Particles.batida = function (x, y, k) {
  if (!AJUSTE.particulas.ligado || k < 0.25) return; const r = Math.random;
  for (let i = 0; i < 6 + k * 22; i++) { const a = r() * TAU, v = 40 + r() * 190 * k; this.emit('caco', x, y, Math.cos(a) * v + player.vx * 0.2, Math.sin(a) * v + player.vy * 0.2, 0.7 + r() * 0.9, 0.9 + r() * 1.1); }
  if (k > 0.6) for (let i = 0; i < 10; i++) this.emit('brasa', x, y, (r() - 0.5) * 120, (r() - 0.5) * 120, 0.6 + r() * 0.8, 1);
};
Particles.draw = function (ctx) {
  if (!AJUSTE.particulas.ligado) return this._antes.draw.call(this, ctx);
  const v = Cam.view;
  for (const p of this.list) {
    const t = p.life / p.max, ty = p.type, N = this.NUVEM[ty]; if (ty === 'spark' || ty === 'flame' || ty === 'brasa' || p.x < v.x0 - 60 || p.x > v.x1 + 60 || p.y < v.y0 - 60 || p.y > v.y1 + 60) continue;
    if (N) {
      const seco = ty === 'dust' || ty === 'areia', a = Math.min(1, (1 - t) * 7) * (seco ? t * t : t) * N[0]; if (a < 0.012) continue; const s = p.size * 1.6;
      ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.drawImage(fumacaSprite(ty === 'dust' && p.c || N[1], p.v), -s, -s, s * 2, s * 2); ctx.restore(); continue;
    }
    if (ty === 'leaf') { const g = p.rot + (p.max - p.life) * 3; ctx.save(); ctx.globalAlpha = Math.min(1, t * 4) * (p.cai ? Math.min(1, (1 - t) * 8) : 1); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, 0.3 + 0.7 * Math.abs(Math.cos(g))); ctx.fillStyle = p.c; ctx.beginPath(); ctx.moveTo(-2.3, 0); ctx.quadraticCurveTo(0, -1.7, 2.3, 0); ctx.quadraticCurveTo(0, 1.7, -2.3, 0); ctx.fill(); ctx.restore(); continue; }
    if (ty === 'caco') { ctx.save(); ctx.globalAlpha = Math.min(1, t * 3); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = Math.sin(p.rot * 2) > 0.6 ? '#ffffff' : '#a9c4d2'; ctx.beginPath(); ctx.moveTo(-p.size, -p.size * 0.5); ctx.lineTo(p.size, 0); ctx.lineTo(-p.size * 0.3, p.size * 0.8); ctx.fill(); ctx.restore(); continue; }
    if (ty === 'hubcap') { ctx.save(); ctx.globalAlpha = Math.min(1, t * 3); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = '#c9ccd2'; ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, TAU); ctx.fill(); ctx.strokeStyle = '#6a6d72'; ctx.lineWidth = 0.8; ctx.beginPath(); for (let i = 0; i < 3; i++) { const a = i * TAU / 6; ctx.moveTo(Math.cos(a) * 3, Math.sin(a) * 3); ctx.lineTo(-Math.cos(a) * 3, -Math.sin(a) * 3); } ctx.stroke(); ctx.restore(); continue; }
    if (ty === 'grao') { ctx.globalAlpha = Math.min(1, t * 2) * 0.9; ctx.fillStyle = p.c || '#d8c48e'; ctx.fillRect(p.x, p.y, p.size, p.size); continue; }
    // água e barro: gota esticada no caminho que ela faz
    const V = Math.hypot(p.vx, p.vy) || 1, l = Math.min(6, V * 0.03), dx = p.vx / V * l, dy = p.vy / V * l, lama = ty === 'mud'; ctx.lineCap = 'round';
    ctx.globalAlpha = Math.min(1, t * 1.6) * (lama ? 0.85 : 0.5); ctx.strokeStyle = lama ? '#4e3220' : '#b9d6e6'; ctx.lineWidth = Math.min(2.6, p.size * 0.55); ctx.beginPath(); ctx.moveTo(p.x - dx, p.y - dy); ctx.lineTo(p.x, p.y); ctx.stroke();
    ctx.fillStyle = lama ? '#2e1c10' : '#f2f8ff'; ctx.fillRect(p.x - 0.5, p.y - 0.5, 0.9, 0.9);
  }
  ctx.globalAlpha = 1;
};
const COR_FAISCA = ['#fff6d8', '#ffd27a', '#ff9a34', '#c4401a'];
Particles.drawEmissive = function (ctx) {
  if (!AJUSTE.particulas.ligado) return this._antes.drawEmissive.call(this, ctx);
  const P = COR_FAISCA.map(() => new Path2D()); let tem = 0; // a faísca nasce branca e esfria até o vermelho
  for (const p of this.list) if (p.type === 'spark') { const q = P[clamp(Math.floor((1 - p.life / p.max) * 4.2), 0, 3)]; tem = 1; q.moveTo(p.x, p.y); q.lineTo(p.x - p.vx * 0.032, p.y - p.vy * 0.032); }
  ctx.lineCap = 'round'; if (tem) for (let i = 0; i < 4; i++) { ctx.strokeStyle = COR_FAISCA[i]; if (altaQ()) { ctx.globalAlpha = 0.22; ctx.lineWidth = 2.6; ctx.stroke(P[i]); } ctx.globalAlpha = 1; ctx.lineWidth = 0.95 - i * 0.12; ctx.stroke(P[i]); }
  for (const p of this.list) {
    const t = p.life / p.max;
    if (p.type === 'flame') { const s = p.size * (1.2 + t); ctx.globalAlpha = t; ctx.drawImage(glowSprite('#ff7a1e'), p.x - s * 1.6, p.y - s * 1.6, s * 3.2, s * 3.2); ctx.drawImage(glowSprite('#ffe9a8'), p.x - s * 0.7, p.y - s * 0.7, s * 1.4, s * 1.4); }
    else if (p.type === 'brasa') { ctx.globalAlpha = Math.min(1, t * 2) * (0.7 + 0.3 * Math.sin(p.rot * 9 + Game.time * 14)); ctx.drawImage(glowSprite('#ff6a1a'), p.x - 3, p.y - 3, 6, 6); ctx.fillStyle = '#ffd890'; ctx.fillRect(p.x - 0.4, p.y - 0.4, 0.8, 0.8); }
  }
  ctx.globalAlpha = 1;
};
