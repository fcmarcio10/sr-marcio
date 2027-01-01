/* ============================ FORMAS: prédios e casas montados por regra (geometria procedural) ============================ */
// Cada construção deixa de ser uma caixa só: pode virar torre recuada sobre um embasamento, prédio em degraus, duas torres, casa em L com
// puxadinho ou sobrado com laje na frente. Cada parte tem paredes, janelas, telhado e sombra próprios. O lugar, a batida e a altura máxima
// continuam iguais, e a escolha sai da posição: não gasta o sorteio do mapa.
const Formas = { n: 0 };
Formas.monta = function () {
  const A = AJUSTE.formas; if (!A.ligado) return;
  for (const b of World.buildings) {
    const H = (k) => hash2((b.x0 | 0) + k * 131, (b.y0 | 0) + k * 57), w = b.x1 - b.x0, l = b.y1 - b.y0, livre = !b.sign && !b.party && !b.topo && b.empena === undefined, deitado = w >= l;
    const parte = (x0, y0, x1, y1, z0, z1, o) => { const t = Object.assign(Object.create(b), { x0, y0, x1, y1, z0, z1, h: z1 - z0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, seed: (b.seed | 0) + 37 * ((b.vols || (b.vols = [])).length + 1), roof: null, antenna: null, dish: false, varal: false, cego: '', vao: null }, o); b.vols.push(t); return t; };
    if (b.style === 'apart' || b.style === 'office') {
      if (!b.vidro) b.fach = 1 + (H(1) * 5 | 0); if (!livre || b.h < 50 || w < 90 || l < 90) { if (livre && b.h >= 44 && H(2) < 0.5) b.roofType = 'terraco'; continue; }
      const q = H(3), p = Math.round(b.h * (0.16 + H(4) * 0.14)), m = Math.min(w, l), cor = shade(b.wall, H(5) < 0.5 ? -0.22 : 0.18), jd = { front: null }, pe = { roofType: 'terraco', wall: cor, fach: 0, vidro: false };
      if (q < 0.34) { // torre recuada sobre o embasamento (garagem e salão), com área de lazer em cima
        const r = m * (0.11 + H(6) * 0.07), dx = (H(7) - 0.5) * r, dy = (H(8) - 0.5) * r, T = [b.x0 + r + dx, b.y0 + r + dy, b.x1 - r + dx, b.y1 - r + dy];
        parte(b.x0, b.y0, b.x1, b.y1, 0, p, { ...pe, vao: T }); parte(...T, p, b.h, jd);
      } else if (q < 0.6) { // degraus: cada bloco menor que o de baixo
        const a = m * 0.1, z1 = Math.round(b.h * 0.42), z2 = Math.round(b.h * 0.74), T1 = [b.x0 + a, b.y0 + a, b.x1 - a, b.y1 - a], T2 = [b.x0 + a * 2.1, b.y0 + a * 2.1, b.x1 - a * 2.1, b.y1 - a * 2.1];
        parte(b.x0, b.y0, b.x1, b.y1, 0, z1, { roofType: 'terraco', vao: T1 }); parte(...T1, z1, z2, { ...jd, roofType: 'terraco', vao: T2 }); parte(...T2, z2, b.h, jd);
      } else if (q < 0.84) { // duas torres no mesmo embasamento, uma mais alta
        const r = m * 0.07, v = (deitado ? w : l) * 0.1, k = H(9) < 0.5, h2 = Math.round(b.h * (0.72 + H(10) * 0.16)), X = (b.x0 + b.x1) / 2, Y = (b.y0 + b.y1) / 2;
        const A1 = deitado ? [b.x0 + r, b.y0 + r, X - v, b.y1 - r] : [b.x0 + r, b.y0 + r, b.x1 - r, Y - v], A2 = deitado ? [X + v, b.y0 + r, b.x1 - r, b.y1 - r] : [b.x0 + r, Y + v, b.x1 - r, b.y1 - r];
        parte(b.x0, b.y0, b.x1, b.y1, 0, p, { ...pe, vao: [b.x0 + r, b.y0 + r, b.x1 - r, b.y1 - r], meio: true }); parte(...A1, p, k ? b.h : h2, { ...jd, cego: deitado ? 'E' : 'S' }); parte(...A2, p, k ? h2 : b.h, { ...jd, cego: deitado ? 'W' : 'N' });
      } else this.emL(b, parte, deitado, H, 0.56 + H(11) * 0.1, Math.round(b.h * (0.5 + H(12) * 0.2)), { roofType: 'terraco' });
      this.n++; continue;
    }
    if (b.style === 'warehouse' && w > 120) { b.roofType = H(2) < 0.5 ? 'arco' : 'dente'; this.n++; continue; }
    if (b.style !== 'house' && b.style !== 'farmhouse') continue;
    if (!b.brick && H(13) < 0.4) b.fach = 10 + (H(14) * 4 | 0); // barrado pintado, azulejo ou faixa de cor na casa
    if (!livre || w < 56 || l < 54) continue; const q = H(15), rico = b.roofType === 'hip' || b.roofType === 'gable' || b.roofType === 'flat';
    if (q < A.casas) { // casa em L: o corpo principal e um puxadinho mais baixo com outro telhado
      const r2 = rico ? (b.roofType === 'flat' ? 'pergola' : H(16) < 0.6 ? b.roofType : 'pergola') : ['amianto', 'laje', 'tijolo', 'amianto'][H(16) * 4 | 0];
      this.emL(b, parte, deitado, H, 0.6 + H(17) * 0.14, Math.max(14, Math.round(b.h * (0.5 + H(18) * 0.16))), { roofType: r2, roofColor: r2 === b.roofType ? b.roofColor : r2 === 'amianto' ? '#a7a9a4' : r2 === 'pergola' ? '#8a5a34' : '#8f8b84', wall: rico || H(19) < 0.4 ? b.wall : '#b5603a', brick: !rico && H(19) >= 0.4, fach: rico ? b.fach : 0 }); this.n++;
    } else if (q < A.casas + A.sobrados && b.h >= 31) { // sobrado: o andar de cima ocupa só uma parte, o resto vira laje aberta
      const z = Math.round(b.h * 0.56), f = 0.56 + H(17) * 0.16, k = H(18) < 0.5, T = deitado ? (k ? [b.x0, b.y0, b.x0 + w * f, b.y1] : [b.x1 - w * f, b.y0, b.x1, b.y1]) : (k ? [b.x0, b.y0, b.x1, b.y0 + l * f] : [b.x0, b.y1 - l * f, b.x1, b.y1]);
      parte(b.x0, b.y0, b.x1, b.y1, 0, z, { roofType: 'laje', roofColor: '#8f8b84', vao: T, varal: !rico }); parte(...T, z, b.h, { front: null }); this.n++;
    } else if (rico && b.roofType === 'flat' && H(20) < 0.6) b.roofType = 'borboleta';
  }
};
Formas.emL = function (b, parte, deitado, H, f, h2, o) { // divide a planta em duas partes coladas; a parede entre elas não tem janela
  const w = b.x1 - b.x0, l = b.y1 - b.y0, k = H(21) < 0.5, c = deitado ? (k ? b.x0 + w * f : b.x1 - w * f) : (k ? b.y0 + l * f : b.y1 - l * f), A = deitado ? [b.x0, b.y0, c, b.y1] : [b.x0, b.y0, b.x1, c], B = deitado ? [c, b.y0, b.x1, b.y1] : [b.x0, c, b.x1, b.y1], e = deitado ? ['E', 'W'] : ['S', 'N'];
  const [P, Q, ep, eq] = k ? [A, B, e[0], e[1]] : [B, A, e[1], e[0]]; parte(...P, 0, b.h, { cego: ep, front: b.front === ep ? null : b.front }); parte(...Q, 0, h2, { ...o, cego: eq, front: null });
};
// percorre as partes na ordem certa de pintura (a de trás primeiro): fn(parte, pé x, pé y, subida x, subida y)
Formas.passa = function (b, ox, oy, fn, dx, dy) {
  if (!b.vols) return fn(b, 0, 0, ox, oy); const sx = dx === undefined ? ox : dx, sy = dy === undefined ? oy : dy; // sx, sy: para onde o topo se inclina
  const L = b.vols.length < 2 ? b.vols : b.vols.slice().sort((p, q) => p.z0 - q.z0 || Math.sign(sx) * (Math.abs(p.cx - q.cx) > 2 ? q.cx - p.cx : 0) + Math.sign(sy) * (Math.abs(p.cy - q.cy) > 2 ? q.cy - p.cy : 0));
  for (const t of L) fn(t, ox * t.z0 / b.h, oy * t.z0 / b.h, ox * t.h / b.h, oy * t.h / b.h);
};
// as paredes que aparecem: f(x da ponta A, y, x da ponta B, y, subida x, subida y, lado)
Formas.paredes = function (t, bx, by, tx, ty, f, sx, sy) {
  const ox = sx === undefined ? tx : sx, oy = sy === undefined ? ty : sy, x0 = t.x0 + bx, x1 = t.x1 + bx, y0 = t.y0 + by, y1 = t.y1 + by;
  if (ox > 0.3) f(x0, y1, x0, y0, tx, ty, 'W'); else if (ox < -0.3) f(x1, y0, x1, y1, tx, ty, 'E'); if (oy > 0.3) f(x0, y0, x1, y0, tx, ty, 'N'); else if (oy < -0.3) f(x1, y1, x0, y1, tx, ty, 'S');
};
// fachadas: desenhadas na parede antes das janelas. 1 pilares, 2 faixas por andar, 3 pastilhas, 4 moldura de cor, 5 brises; 10 a 13 são das casas
Formas.fachada = function (ctx, b, ax, ay, bx, by, ox, oy) {
  const ex = bx - ax, ey = by - ay, P = new Path2D(), P2 = new Path2D(), q = (p, s0, s1, f0, f1) => { p.moveTo(ax + ex * s0 + ox * f0, ay + ey * s0 + oy * f0); p.lineTo(ax + ex * s1 + ox * f0, ay + ey * s1 + oy * f0); p.lineTo(ax + ex * s1 + ox * f1, ay + ey * s1 + oy * f1); p.lineTo(ax + ex * s0 + ox * f1, ay + ey * s0 + oy * f1); p.closePath(); };
  const len = WS_LEN || Math.hypot(ex, ey), cols = Math.max(1, Math.floor(len / 15)), fl = Math.max(1, Math.floor(b.h / 15)), s = b.seed | 0, CT = ['#b5533a', '#2f5d7c', '#3f6b4c', '#c48a2c', '#6d4a63', '#4a4f57'][Math.abs(s >> 3) % 6], pinta = (p, c) => { ctx.fillStyle = c; ctx.fill(p); };
  switch (b.fach) {
    case 1: for (let c = 0; c <= cols; c++) q(P, Math.max(0, (c - 0.1) / cols), Math.min(1, (c + 0.1) / cols), 0, 1); pinta(P, 'rgba(255,250,236,0.34)'); break;
    case 2: for (let f = 0; f < fl; f++) q(P, 0, 1, f / fl, (f + 0.22) / fl); pinta(P, CT); break;
    case 3: for (let f = 0; f < fl * 3; f++) for (let c = 0; c < cols * 3; c++) { const h = hash2(s + c, f); if (h < 0.3) q(P, c / cols / 3, (c + 1) / cols / 3, f / fl / 3, (f + 1) / fl / 3); else if (h > 0.78) q(P2, c / cols / 3, (c + 1) / cols / 3, f / fl / 3, (f + 1) / fl / 3); } pinta(P, 'rgba(20,50,80,0.2)'); pinta(P2, 'rgba(255,255,255,0.22)'); break;
    case 4: q(P, 0, 0.07, 0, 1); q(P, 0.93, 1, 0, 1); q(P, 0, 1, 0.94, 1); q(P, 0.46, 0.54, 0, 1); pinta(P, CT); break;
    case 5: for (let c = 0; c < cols; c++) for (let k = 0; k < 4; k++) q(P, (c + 0.8 + k * 0.06) / cols, (c + 0.825 + k * 0.06) / cols, 0.06, 0.97); pinta(P, 'rgba(40,36,32,0.55)'); q(P2, 0, 1, 0.97, 1); pinta(P2, CT); break;
    case 10: q(P, 0, 1, 0, 0.34); pinta(P, CT); q(P2, 0, 1, 0.34, 0.37); pinta(P2, 'rgba(255,255,255,0.6)'); break;
    case 11: { const n = Math.max(4, Math.round(len / 5)); for (let f = 0; f < 3; f++) for (let c = 0; c < n; c++) if ((c + f) % 2) q(P, c / n, (c + 1) / n, f * 0.13, (f + 1) * 0.13); else q(P2, c / n, (c + 1) / n, f * 0.13, (f + 1) * 0.13); pinta(P, '#3f78ad'); pinta(P2, '#e9eef0'); break; } // azulejo português
    case 12: q(P, 0, 1, 0.84, 1); q(P, 0, 0.06, 0, 1); q(P, 0.94, 1, 0, 1); pinta(P, 'rgba(255,252,240,0.75)'); break;
    case 13: { const n = Math.max(6, Math.round(len / 4)); for (let c = 0; c < n; c += 2) q(P, c / n, (c + 1) / n, 0, 0.3); pinta(P, 'rgba(70,52,40,0.55)'); break; } // pedra miracema
  }
};
// telhados novos (o desenho é feito uma vez, como os outros). Devolve true se cuidou do telhado
Formas.telhado = function (b, g, w, h, R) {
  const rc = b.roofColor, V = b.vao && [b.vao[0] - b.x0 - 4, b.vao[1] - b.y0 - 4, b.vao[2] - b.x0 + 4, b.vao[3] - b.y0 + 4], cheio = (x, y, a, c) => V && x < V[2] && x + a > V[0] && y < V[3] && y + c > V[1], deitado = w >= h;
  switch (b.roofType) {
    case 'arco': { const L = deitado ? h : w, gr = deitado ? g.createLinearGradient(0, 0, 0, h) : g.createLinearGradient(0, 0, w, 0); for (const [p, k] of [[0, -0.34], [0.18, -0.06], [0.38, 0.26], [0.55, 0.12], [0.8, -0.16], [1, -0.42]]) gr.addColorStop(p, shade(rc, k)); g.fillStyle = gr; g.fillRect(0, 0, w, h); // galpão de teto curvo
      const M = deitado ? w : h; g.fillStyle = 'rgba(0,0,0,0.13)'; for (let i = 0; i < M; i += 6) deitado ? g.fillRect(i, 0, 1.4, h) : g.fillRect(0, i, w, 1.4); g.fillStyle = 'rgba(225,240,246,0.5)'; for (let i = 30; i < M - 20; i += 64) deitado ? g.fillRect(i, h * 0.3, 10, h * 0.4) : g.fillRect(w * 0.3, i, w * 0.4, 10);
      for (let i = 46; i < M - 20; i += 92) { const x = deitado ? i : w / 2, y = deitado ? h / 2 : i; g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(x + 2, y + 3, 6, 0, TAU); g.fill(); g.fillStyle = '#c9ced2'; g.beginPath(); g.arc(x, y, 5.5, 0, TAU); g.fill(); g.strokeStyle = '#7d858c'; g.lineWidth = 0.8; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(k) * 5, y + Math.sin(k) * 5); g.stroke(); } } break; } // exaustor eólico
    case 'dente': { const n = Math.max(3, Math.round((deitado ? w : h) / 34)), p = (deitado ? w : h) / n; for (let i = 0; i < n; i++) { const a = i * p, gr = deitado ? g.createLinearGradient(a, 0, a + p, 0) : g.createLinearGradient(0, a, 0, a + p); gr.addColorStop(0, shade(rc, 0.22)); gr.addColorStop(0.7, shade(rc, -0.05)); gr.addColorStop(0.71, '#9fc0d0'); gr.addColorStop(0.9, '#6f93a6'); gr.addColorStop(0.91, shade(rc, -0.45)); gr.addColorStop(1, shade(rc, -0.5)); g.fillStyle = gr; deitado ? g.fillRect(a, 0, p + 0.5, h) : g.fillRect(0, a, w, p + 0.5); } // fábrica: dentes com vidro virado para a luz
      g.fillStyle = 'rgba(0,0,0,0.16)'; for (let i = 0; i < (deitado ? h : w); i += 7) deitado ? g.fillRect(0, i, w, 1) : g.fillRect(i, 0, 1, h); break; }
    case 'borboleta': { const m = deitado ? w * 0.42 : h * 0.42, gr = deitado ? g.createLinearGradient(0, 0, w, 0) : g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, shade(rc, 0.36)); gr.addColorStop(0.41, shade(rc, 0.02)); gr.addColorStop(0.425, shade(rc, -0.5)); gr.addColorStop(0.45, shade(rc, -0.28)); gr.addColorStop(1, shade(rc, 0.16)); g.fillStyle = gr; g.fillRect(0, 0, w, h); // casa moderna: duas águas para dentro
      g.strokeStyle = 'rgba(0,0,0,0.14)'; g.lineWidth = 0.8; g.beginPath(); for (let i = 5; i < (deitado ? h : w); i += 7) { if (deitado) { g.moveTo(0, i); g.lineTo(w, i); } else { g.moveTo(i, 0); g.lineTo(i, h); } } g.stroke(); g.fillStyle = '#16304f'; const px = deitado ? m + 12 : 8, py = deitado ? 8 : m + 12; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillRect(px + i * 17, py + j * 12, 15.5, 10.5); } break; }
    case 'pergola': { g.fillStyle = '#b9aa90'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(40,24,12,0.34)'; for (let i = 4; i < (deitado ? w : h); i += 7) deitado ? g.fillRect(i + 2, 0, 3, h) : g.fillRect(0, i + 2, w, 3); g.fillStyle = rc; for (let i = 4; i < (deitado ? w : h); i += 7) deitado ? g.fillRect(i, 0, 2.6, h) : g.fillRect(0, i, w, 2.6); g.fillStyle = shade(rc, -0.25); g.fillRect(0, 0, w, 3); g.fillRect(0, h - 3, w, 3); g.fillRect(0, 0, 3, h); g.fillRect(w - 3, 0, 3, h); // varanda de madeira com trepadeira
      for (let i = 0; i < w * h / 130; i++) { const x = R() * w * 0.55, y = R() * h; g.fillStyle = ['#2f6b2c', '#3f8a38', '#57a047', '#c9509a'][R() < 0.1 ? 3 : R() * 3 | 0]; g.beginPath(); g.arc(x, y, 1.4 + R() * 1.8, 0, TAU); g.fill(); } return true; }
    case 'terraco': { g.fillStyle = shade(rc, 0.12); g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(0,0,0,0.1)'; g.lineWidth = 0.7; g.beginPath(); for (let x = 9; x < w; x += 9) { g.moveTo(x, 0); g.lineTo(x, h); } for (let y = 9; y < h; y += 9) { g.moveTo(0, y); g.lineTo(w, y); } g.stroke(); // laje de lazer: piso, canteiros, piscina, guarda-sol e deque
      g.fillStyle = shade(b.wall || '#cfcac0', 0.1); for (const q of [[0, 0, w, 3], [0, h - 3, w, 3], [0, 0, 3, h], [w - 3, 0, 3, h]]) g.fillRect(...q); g.fillStyle = 'rgba(0,0,0,0.24)'; g.fillRect(3, 3, w - 6, 2); g.fillRect(3, 3, 2, h - 6);
      const poe = (a, c, fn, t) => { for (let i = 0; i < (t || 14); i++) { const x = 6 + R() * Math.max(0, w - a - 12), y = 6 + R() * Math.max(0, h - c - 12); if (x + a > w - 4 || y + c > h - 4 || cheio(x, y, a, c) || oc.some((o) => x < o[2] && x + a > o[0] && y < o[3] && y + c > o[1])) continue; oc.push([x - 2, y - 2, x + a + 2, y + c + 2]); fn(x, y); return; } }, oc = [];
      const S = V ? Math.min(V[0], V[1], w - V[2], h - V[3]) : Math.min(w, h) * 0.5, pl = clamp(S * 0.55, 7, 26);
      if (pl > 8 && R() < 0.8) poe(deitado ? pl * 2.1 : pl, deitado ? pl : pl * 2.1, (x, y) => { const a = deitado ? pl * 2.1 : pl, c = deitado ? pl : pl * 2.1; g.fillStyle = '#a8794c'; g.fillRect(x - 2.5, y - 2.5, a + 5, c + 5); g.fillStyle = '#2fa4c9'; g.fillRect(x, y, a, c); g.fillStyle = 'rgba(8,60,100,0.35)'; g.fillRect(x, y, a, 1.6); g.fillStyle = 'rgba(255,255,255,0.4)'; for (let i = 0; i < 5; i++) g.fillRect(x + 2 + R() * (a - 8), y + 2 + R() * (c - 4), 5, 0.7); }, 40);
      for (let i = 0; i < 3 + w * h / 2600; i++) poe(7, 7, (x, y) => { const c = ['#e2513f', '#f2c14e', '#f4f1e8', '#2f8f83'][R() * 4 | 0]; g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(x + 5, y + 5.5, 3.6, 0, TAU); g.fill(); for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#f7f4ec' : c; g.beginPath(); g.moveTo(x + 3.5, y + 3.5); g.arc(x + 3.5, y + 3.5, 3.6, k * 0.785, (k + 1) * 0.785); g.fill(); } });
      for (let i = 0; i < 4 + w * h / 1100; i++) poe(8, 8, (x, y) => { g.fillStyle = '#6d5a48'; g.fillRect(x, y, 8, 8); for (let k = 0; k < 9; k++) { g.fillStyle = ['#2c6a2a', '#3f8a38', '#5aa84a'][R() * 3 | 0]; g.beginPath(); g.arc(x + 1 + R() * 6, y + 1 + R() * 6, 1.8 + R(), 0, TAU); g.fill(); } });
      if (!V) poe(20, 15, (x, y) => { g.fillStyle = 'rgba(0,0,0,0.32)'; g.fillRect(x + 3, y + 4, 20, 15); g.fillStyle = shade(b.wall || '#cfcac0', -0.1); g.fillRect(x, y, 20, 15); g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(x, y, 20, 2); }, 30); return true; }
    default: return false;
  }
  g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 1.5; g.strokeRect(0.75, 0.75, w - 1.5, h - 1.5); return true;
};
// sombra no pé da parte de cima, sobre a laje da parte de baixo
Formas.pe = function (ctx, t, bx, by) { if (!t.z0) return; ctx.fillStyle = 'rgba(8,10,24,0.14)'; for (const k of [2, 4.5]) ctx.fillRect(t.x0 + bx - k, t.y0 + by - k, t.x1 - t.x0 + k * 2, t.y1 - t.y0 + k * 2); };
