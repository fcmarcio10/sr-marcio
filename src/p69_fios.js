/* ============================ FIOS DE LUZ E BANDEIRINHAS ============================
   Cada vão de fio fica preso nos dois postes de verdade. Derrubou o poste: os três fios dele viram cordas com peso
   (gravidade, comprimento fixo, atrito no chão), vão junto com a ponta do poste e continuam presos no poste que ficou em pé;
   se esticar demais, arrebentam e soltam faísca. As bandeirinhas desviam de árvore, poste e semáforo.
   Tudo pela posição: não gasta o sorteio do mapa. */
const Fios = { vivos: [], NOS: 15 };
Fios.monta = function () {
  const postes = World.tall.filter((t) => t.kind === 'lamp');
  for (const w of World.tall.filter((t) => t.kind === 'wires')) {
    const P = []; w.removed = true;
    for (const [x, y] of w.pts) { // os postes podem ter andado um pouco quando as ruas alargaram
      let m = null, md = 20; for (const l of postes) { const d = Math.abs(l.x - x) + Math.abs(l.y - y); if (d < md && !P.includes(l)) { md = d; m = l; } }
      if (m) P.push(m);
    }
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i], b = P[i + 1], s = { kind: 'fio', a, b, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, x1: a.x, y1: a.y, x2: b.x, y2: b.y, h: w.h, gatoA: hash2(i, w.seed * 1000 | 0) <= 0.3, gatoB: i === P.length - 2 && hash2(i + 1, w.seed * 1000 | 0) <= 0.3 };
      (a.fios || (a.fios = [])).push(s); (b.fios || (b.fios = [])).push(s);
      addTall(s, Math.min(a.x, b.x) - 60, Math.min(a.y, b.y) - 60, Math.max(a.x, b.x) + 60, Math.max(a.y, b.y) + 60);
    }
  }
};
// onde o fio w (0, 1 ou 2) está amarrado no poste, também enquanto ele tomba
Fios.ponta = function (l, w) {
  const z = l.h - w * 4; if (l.down === undefined) return [l.x, l.y, z];
  const q = Math.min(1, (Game.time - l.caiT) / 0.6), a = q * q * Math.PI / 2, r = z * 0.85 * Math.sin(a);
  return [l.x + Math.cos(l.down) * r, l.y + Math.sin(l.down) * r, Math.max(1.5, z * Math.cos(a))];
};
Fios.solta = function (poste) { // chamado quando o poste cai
  if (!AJUSTE.fios.ligado || !poste.fios) return;
  for (const s of poste.fios) {
    if (!s.sim) { s.sim = { t: 0, W: [0, 1, 2].map((w) => this.corda(s, w)) }; this.vivos.push(s); }
    s.sim.t = 0; s.sim.dorme = false;
  }
};
Fios.corda = function (s, w) { // começa exatamente no desenho do fio esticado (nada pula de lugar)
  const N = this.NOS, n = [], za = s.a.h - w * 4, zb = s.b.h - w * 4;
  for (let i = 0; i < N; i++) { const t = i / (N - 1), x = lerp(s.a.x, s.b.x, t), y = lerp(s.a.y, s.b.y, t) + 4 * t * (1 - t) * (7 + w * 1.5), z = lerp(za, zb, t); n.push([x, y, z, x, y, z]); }
  let L = 0; for (let i = 1; i < N; i++) L += Math.hypot(n[i][0] - n[i - 1][0], n[i][1] - n[i - 1][1], n[i][2] - n[i - 1][2]);
  return { n, seg: L / (N - 1) * AJUSTE.fios.folga, L, a: true, b: true, w };
};
Fios.update = function (dt) {
  if (!this.vivos.length || !dt) return; const A = AJUSTE.fios, px = player.x, py = player.y, anda = player.speed > 20;
  for (const s of this.vivos) {
    const S = s.sim;
    if (anda && px > Math.min(s.x1, s.x2) - 70 && px < Math.max(s.x1, s.x2) + 70 && py > Math.min(s.y1, s.y2) - 70 && py < Math.max(s.y1, s.y2) + 70) { // o carro passando arrasta um pouco o fio caído
      for (const c of S.W) for (const q of c.n) if (q[2] < 5 && Math.abs(q[0] - px) < 15 && Math.abs(q[1] - py) < 15) { q[0] += player.vx * dt * A.arrasta; q[1] += player.vy * dt * A.arrasta; S.dorme = false; S.t = Math.max(0, Math.min(S.t, 5)); }
    }
    if (S.dorme) continue;
    S.t += dt; let maior = 0; const ar = Math.exp(-A.ar * dt), chao = Math.exp(-A.atrito * dt);
    for (const c of S.W) {
      const n = c.n, N = n.length, pa = c.a && this.ponta(s.a, c.w), pb = c.b && this.ponta(s.b, c.w);
      if (pa && pb && Math.hypot(pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2]) > c.L * A.arrebenta) { // esticou demais: arrebenta do lado do poste que caiu
        const k = s.a.down !== undefined ? 'a' : 'b', q = k === 'a' ? pa : pb; c[k] = false; World.sparkers.push({ x: q[0], y: q[1], until: Game.time + 0.5 });
        for (const v of n) for (let i = 0; i < 3; i++) v[i + 3] = lerp(v[i], v[i + 3], 0.15); // a força do esticão vai embora: cai no lugar, não chicoteia longe
      }
      for (const q of n) {
        const k = q[2] <= 0.6 ? chao : ar, vx = (q[0] - q[3]) * k, vy = (q[1] - q[4]) * k, vz = (q[2] - q[5]) * ar;
        const vm = A.maxima * dt / Math.max(A.maxima * dt, Math.hypot(vx, vy)); q[3] = q[0]; q[4] = q[1]; q[5] = q[2]; q[0] += vx * vm; q[1] += vy * vm; q[2] += vz - A.peso * dt * dt;
      }
      for (let k = 0; k < 14; k++) {
        if (pa && c.a) { n[0][0] = pa[0]; n[0][1] = pa[1]; n[0][2] = pa[2]; } if (pb && c.b) { n[N - 1][0] = pb[0]; n[N - 1][1] = pb[1]; n[N - 1][2] = pb[2]; }
        for (let i = 1; i < N; i++) {
          const p = n[i - 1], q = n[i], dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], d = Math.hypot(dx, dy, dz); if (d <= c.seg) continue; // fio: só puxa, não empurra
          const m0 = i === 1 && c.a ? 0 : 1, m1 = i === N - 1 && c.b ? 0 : 1, f = (d - c.seg) / d / Math.max(1, m0 + m1);
          p[0] += dx * f * m0; p[1] += dy * f * m0; p[2] += dz * f * m0; q[0] -= dx * f * m1; q[1] -= dy * f * m1; q[2] -= dz * f * m1;
        }
      }
      for (const q of n) { if (q[2] < 0.5) q[2] = 0.5; maior = Math.max(maior, Math.abs(q[0] - q[3]) + Math.abs(q[1] - q[4]) + Math.abs(q[2] - q[5])); }
    }
    if (S.t < A.faisca && Math.random() < dt * 9 && nearView(s.x, s.y, 200)) { // energia escapando onde o fio encosta no chão
      const c = S.W[Math.random() * 3 | 0], q = c.n.find((v) => v[2] < 1.5); if (q) for (let i = 0; i < 4; i++) Particles.emit('spark', q[0], q[1], rnd(-90, 90), rnd(-90, 90), rnd(0.15, 0.4), 1.6);
    }
    if ((S.t > 1.5 && maior < 0.015) || S.t > 9) { S.dorme = true; for (const c of S.W) for (const q of c.n) { q[3] = q[0]; q[4] = q[1]; q[5] = q[2]; } }
  }
};
// pedaços no chão (embaixo dos carros) e a sombra dos que ainda estão no ar
const FIO_BAIXO = 9;
Fios.chao = function (ctx, view) {
  for (const s of this.vivos) {
    if (!inView(view, s.x, s.y, Math.hypot(s.x2 - s.x1, s.y2 - s.y1) / 2 + 70)) continue;
    const P = new Path2D(), Q = new Path2D();
    for (const c of s.sim.W) for (let i = 1; i < c.n.length; i++) {
      const p = c.n[i - 1], q = c.n[i]; if (Math.max(p[2], q[2]) > 30) continue;
      Q.moveTo(p[0] + 1 + p[2] * 0.2, p[1] + 1.2 + p[2] * 0.2); Q.lineTo(q[0] + 1 + q[2] * 0.2, q[1] + 1.2 + q[2] * 0.2);
    }
    for (const c of s.sim.W) this.traco(P, c.n, true);
    ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1.5; ctx.stroke(Q); ctx.strokeStyle = '#0e0e10'; ctx.lineWidth = 1.15; ctx.stroke(P); ctx.lineCap = 'butt';
  }
};
Fios.tela = (q) => { const [ox, oy] = offAt(q[0], q[1], q[2]); return [q[0] + ox, q[1] + oy]; };
Fios.traco = function (P, n, baixo) { // curva macia passando pelos nós; baixo: só o que está no chão, senão só o que está no ar
  const T = n.map(this.tela), N = n.length, m = (i) => (i <= 0 ? T[0] : i >= N ? T[N - 1] : [(T[i - 1][0] + T[i][0]) / 2, (T[i - 1][1] + T[i][1]) / 2]);
  for (let i = 0; i < N; i++) if ((n[i][2] < FIO_BAIXO) === baixo) { P.moveTo(...m(i)); P.quadraticCurveTo(...T[i], ...m(i + 1)); }
};
Fios.desenha = function (ctx, s) {
  ctx.strokeStyle = 'rgba(16,16,18,0.8)'; ctx.lineWidth = 0.9; ctx.beginPath();
  if (s.sim) { for (const c of s.sim.W) this.traco(ctx, c.n, false); }
  else for (let w = 0; w < 3; w++) {
    const z = s.h - w * 4, [x0, y0] = this.tela([s.x1, s.y1, z]), [x1, y1] = this.tela([s.x2, s.y2, z]);
    ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + 14 + w * 3, x1, y1);
  }
  for (const l of [s.gatoA && s.a, s.gatoB && s.b]) { // "gato" emaranhado em alguns postes (cai junto)
    if (!l || l.down !== undefined) continue; const [x, y] = this.tela([l.x, l.y, l.h - 4]);
    ctx.moveTo(x + 8, y + 4); ctx.ellipse(x + 3, y + 4, 5, 3, 0.4, 0, TAU); ctx.moveTo(x + 1.5, y + 6); ctx.ellipse(x - 2, y + 6, 3.5, 2.5, -0.3, 0, TAU);
  }
  ctx.stroke();
};

/* ---------- bandeirinhas: cada cordão anda um pouco para o lado até ficar livre; sem espaço, sai ---------- */
const Bandeiras = { movidas: 0, tiradas: 0 };
Bandeiras.dist = (px, py, x1, y1, x2, y2) => { const vx = x2 - x1, vy = y2 - y1, t = clamp(((px - x1) * vx + (py - y1) * vy) / (vx * vx + vy * vy || 1), 0, 1); return Math.hypot(px - x1 - vx * t, py - y1 - vy * t); };
Bandeiras.livre = function (q, x1, y1, x2, y2) {
  for (const o of q) {
    if (o.removed || o.down !== undefined) continue; const d = (x, y) => this.dist(x, y, x1, y1, x2, y2);
    if (o.kind === 'tree') { if (d(o.x, o.y) < 34 * o.size * (o.type === 'bush' ? 0.55 : 1) + 3) return false; }
    else if (o.kind === 'lamp' || o.kind === 'tlight') { for (let k = 0; k <= 4; k++) if (d(lerp(o.x, o.hx, k / 4), lerp(o.y, o.hy, k / 4)) < 10) return false; }
  }
  return true;
};
Bandeiras.monta = function () {
  const F = World.tall.filter((t) => t.kind === 'flags'), q = [];
  for (const f of F) {
    const L = Math.hypot(f.x2 - f.x1, f.y2 - f.y1), nx = -(f.y2 - f.y1) / L, ny = (f.x2 - f.x1) / L; let achou = false;
    rendGrid.query(Math.min(f.x1, f.x2) - 120, Math.min(f.y1, f.y2) - 120, Math.max(f.x1, f.x2) + 120, Math.max(f.y1, f.y2) + 120, q);
    const irmas = F.filter((g) => g !== f && !g.removed && Math.hypot(g.x - f.x, g.y - f.y) < 130).map((g) => [g, Math.min(15, Math.hypot(g.x - f.x, g.y - f.y))]);
    for (let k = 0; k <= 30 && !achou; k++) {
      const s = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 4, mx = nx * s, my = ny * s;
      if (irmas.some(([g, d]) => Math.hypot(g.x - f.x - mx, g.y - f.y - my) < d - 0.01) || !this.livre(q, f.x1 + mx, f.y1 + my, f.x2 + mx, f.y2 + my)) continue;
      achou = true; if (!s) break; this.movidas++;
      f.x1 += mx; f.x2 += mx; f.y1 += my; f.y2 += my; f.x += mx; f.y += my; rendGrid.insert(f, Math.min(f.x1, f.x2) - 20, Math.min(f.y1, f.y2) - 30, Math.max(f.x1, f.x2) + 20, Math.max(f.y1, f.y2) + 20);
    }
    if (!achou) { f.removed = true; this.tiradas++; }
  }
};

/* ============================ CAIXA D'ÁGUA COM ALTURA ============================
   Cilindro de verdade: a base fica na laje e a tampa anda com a mesma perspectiva dos prédios; mostra o lado que está virado para a tela. */
const CX_TAMPA = new Map();
function caixaTampa(cor, r) {
  const k = cor + r; let c = CX_TAMPA.get(k); if (c) return c;
  const K = r > 20 ? 3 : 5, S = (r + 2) * 2; c = makeCanvas(S * K, S * K); const g = c.getContext('2d'); g.scale(K, K); g.translate(S / 2, S / 2);
  const gr = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r); gr.addColorStop(0, shade(cor, 0.42)); gr.addColorStop(0.6, shade(cor, 0.1)); gr.addColorStop(1, shade(cor, -0.16));
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
  g.strokeStyle = shade(cor, -0.26); g.lineWidth = r * 0.05; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + 0.2; g.moveTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3); g.lineTo(Math.cos(a) * r * 0.84, Math.sin(a) * r * 0.84); } g.stroke(); // gomos da tampa
  g.beginPath(); g.arc(0, 0, r * 0.87, 0, TAU); g.stroke();
  g.fillStyle = shade(cor, 0.24); g.beginPath(); g.arc(0, 0, r * 0.26, 0, TAU); g.fill(); g.stroke();
  g.strokeStyle = shade(cor, -0.42); g.lineWidth = Math.max(0.7, r * 0.045); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
  CX_TAMPA.set(k, c); return c;
}
// (x0, y0) pé na tela, (x1, y1) tampa na tela, r raio
function cilindro(ctx, x0, y0, x1, y1, r, cor) {
  const rb = r * 0.9, a = Math.atan2(y1 - y0, x1 - x0), d = Math.hypot(x1 - x0, y1 - y0);
  const gr = ctx.createLinearGradient(x0 - r, y0 - r * 0.5, x0 + r, y0 + r * 0.5); gr.addColorStop(0, shade(cor, 0.16)); gr.addColorStop(0.45, shade(cor, -0.14)); gr.addColorStop(1, shade(cor, -0.5));
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x0, y0, rb, a + Math.PI / 2, a + Math.PI * 1.5); ctx.arc(x1, y1, r, a - Math.PI / 2, a + Math.PI / 2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = shade(cor, -0.56); ctx.lineWidth = Math.max(0.7, r * 0.045); ctx.stroke();
  if (d > 1.5) { ctx.strokeStyle = shade(cor, -0.34); ctx.lineWidth = Math.max(0.5, r * 0.04); ctx.beginPath(); for (const t of [0.35, 0.7]) { const q = lerp(rb, r, t), X = lerp(x0, x1, t), Y = lerp(y0, y1, t); ctx.moveTo(X + Math.cos(a + 1.7) * q, Y + Math.sin(a + 1.7) * q); ctx.arc(X, Y, q, a + 1.7, a + TAU - 1.7); } ctx.stroke(); } // cintas do corpo
  const s = (r + 2) * 2; ctx.drawImage(caixaTampa(cor, r), x1 - s / 2, y1 - s / 2, s, s);
}
function caixasDoTelhado(ctx, t, rx, ry) { // rx, ry: canto do telhado na tela
  if (!t.caixas) return; const H = AJUSTE.telhado.caixa;
  for (const c of t.caixas) {
    const x = rx + c.x, y = ry + c.y, [ox, oy] = offAt(t.x0 + c.x, t.y0 + c.y, H), k = Sol.a ? Math.min(0.5, c.r / H) : 0.12;
    ctx.strokeStyle = 'rgba(8,10,24,0.28)'; ctx.lineWidth = c.r * 1.9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + 0.8, y + 0.8); ctx.lineTo(x + 1 + (Sol.a ? Sol.dx : 0.7) * H * k, y + 1 + (Sol.a ? Sol.dy : 0.7) * H * k); ctx.stroke(); ctx.lineCap = 'butt';
    cilindro(ctx, x, y, x + ox, y + oy, c.r, c.cor);
  }
}
