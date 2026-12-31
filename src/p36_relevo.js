/* ============================ RELEVO (imitação de displacement) ============================ */
// Num jogo visto de cima e desenhado em 2D o chão é uma imagem plana. Aqui a altura aparece de três jeitos:
// 1) torrões, sulcos e pedras têm sombra própria (p35_procedural.js, assado no chão);
// 2) o que é alto anda por cima do que é baixo quando a câmera se mexe (copa da plantação, capim) e o fundo do buraco anda ao contrário,
//    com a mesma conta de perspectiva dos prédios (PAR);
// 3) de noite o farol raspa no chão: o lado virado para o carro acende e o outro escurece.
const Relevo = { cascas: new Map(), forca: 0, D: 16 };
Relevo.on = () => AJUSTE.relevo.ligado && Proc.on() && Settings.quality !== 'baixa';
Relevo.ALT = { soy: 9, corn: 24, cane: 26, coffee: 17 }; // altura das plantas
// torrões e pedras redondas (casinhas com um caroço cada), emendando nas bordas
Relevo.caroco = function (s, cel, sem) {
  const out = new Float32Array(s * s), t = s / cel, R = mulberry32(sem), P = []; for (let i = 0; i < cel * cel; i++) P.push([R(), R(), 0.22 + R() * R() * 0.6, R(), R() * 3.14, 0.5 + R() * 0.4]);
  const E1 = Proc.ruido(s, cel >> 1, 3, sem + 1), E2 = Proc.ruido(s, cel >> 1, 3, sem + 2), G = Proc.ruido(s, 8, 3, sem + 3); // entorta (torrão quebrado, não bolinha) e junta em grupos
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const i0 = y * s + x, X = x / t + E1[i0] * 0.28, Y = y / t + E2[i0] * 0.28, cx = Math.floor(X), cy = Math.floor(Y); let m = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const p = P[((cy + j + cel * 2) % cel) * cel + (cx + i + cel * 2) % cel]; if (p[3] > 0.7) continue; const dx = X - (cx + i + p[0]), dy = Y - (cy + j + p[1]), c = Math.cos(p[4]), n = Math.sin(p[4]), u = dx * c + dy * n, v = (dy * c - dx * n) / p[5], q = 1 - (Math.abs(u) + Math.abs(v)) * 0.5 / p[2] - (u * u + v * v) * 0.5 / (p[2] * p[2]); if (q > 0) m = Math.max(m, Math.min(q * 1.5, 0.75) * p[2] * 1.9); }
    out[i0] = m * clamp(0.5 + G[i0], 0.15, 0.85);
  }
  return out;
};
// sombra que a própria altura faz (luz de cima à esquerda) e fundo mais escuro: devolve quanto escurecer cada ponto
Relevo.sombra = function (H, s, k) {
  const out = new Float32Array(s * s), m = s - 1;
  for (let y = 0, i = 0; y < s; y++) for (let x = 0; x < s; x++, i++) {
    const h = H[i]; let q = 0;
    for (let n = 1; n <= 6; n++) { const v = H[((y - n) & m) * s + ((x - n) & m)] - h - n * 0.075; if (v > q) q = v; }
    const ao = (H[((y - 3) & m) * s + x] + H[((y + 3) & m) * s + x] + H[y * s + ((x - 3) & m)] + H[y * s + ((x + 3) & m)]) / 4 - h;
    out[i] = Math.min(34, q * 60 + Math.max(0, ao) * 26) * k;
  }
  return out;
};
// copa das plantações: uma camada transparente por bloco, desenhada um pouco maior a partir do centro da câmera
Relevo.casca = function (cx, cy) {
  const X = cx * CHUNK, Y = cy * CHUNK, L = PLANTIOS.filter((d) => this.ALT[d.type] && d.x0 < X + CHUNK && d.x1 > X && d.y0 < Y + CHUNK && d.y1 > Y);
  if (!L.length) return null;
  const K = pontos('chao'), cv = makeCanvas(CHUNK * K, CHUNK * K), g = cv.getContext('2d'), antes = CHUNK_BOX; CHUNK_BOX = { x0: X, y0: Y, x1: X + CHUNK, y1: Y + CHUNK };
  g.scale(K, K); g.translate(-X, -Y); g._topo = true; for (const d of L) drawDecal(g, d); CHUNK_BOX = antes;
  // onde outra coisa foi posta por cima da plantação (aterro, estrada, terreiro) não tem copa
  for (let y = Y; y < Y + CHUNK; y += GC) for (let x = X; x < X + CHUNK; x += GC) if (groundAt(x + 5, y + 5) !== SF.FIELD) g.clearRect(x, y, GC, GC);
  for (const p of World.props || []) if (p.x > X - 14 && p.x < X + CHUNK + 14 && p.y > Y - 14 && p.y < Y + CHUNK + 14) g.clearRect(p.x - 11, p.y - 11, 22, 22);
  return { cv, L, K };
};
Relevo.chao = function (ctx, view) {
  if (!this.on() || !AJUSTE.relevo.plantas) return;
  const a = Math.floor(view.x0 / CHUNK), b = Math.floor(view.x1 / CHUNK), c = Math.floor(view.y0 / CHUNK), d = Math.floor(view.y1 / CHUNK);
  for (let cy = c; cy <= d; cy++) for (let cx = a; cx <= b; cx++) {
    const ch = chunks.get(cy * 1000 + cx); if (!ch) continue;
    if (ch.topo === undefined) ch.topo = this.casca(cx, cy);
    if (!ch.topo) continue;
    for (const D of ch.topo.L) {
      const x0 = Math.max(D.x0, cx * CHUNK), y0 = Math.max(D.y0, cy * CHUNK), w = Math.min(D.x1, (cx + 1) * CHUNK) - x0, h = Math.min(D.y1, (cy + 1) * CHUNK) - y0, k = 1 + this.ALT[D.type] * AJUSTE.relevo.plantas * PAR;
      if (w > 0 && h > 0) ctx.drawImage(ch.topo.cv, (x0 - cx * CHUNK) * ch.topo.K, (y0 - cy * CHUNK) * ch.topo.K, w * ch.topo.K, h * ch.topo.K, Cam.x + (x0 - Cam.x) * k, Cam.y + (y0 - Cam.y) * k, w * k, h * k);
    }
  }
};
// buraco fundo: a beira fica no asfalto e o fundo anda ao contrário da câmera, mostrando a parede de um lado
Relevo.buracos = function (ctx, view) {
  if (!this.on() || !AJUSTE.relevo.buracos) { for (const b of World.buracos) if (b.obra && inView(view, b.x, b.y, 30)) drawBuraco(ctx, { x: b.x, y: b.y, a: 0.3, k: 1 }); return; } // sem relevo: pintado (os soltos já estão no chão)
  for (const b of World.buracos) {
    if (!inView(view, b.x, b.y, 30)) continue;
    const s = (b.x * 7 + b.y * 13) | 0, r = b.r, P = new Path2D(), F = 16 * AJUSTE.relevo.buracos * PAR, ox = clamp(-(b.x - Cam.x) * F, -r * 0.4, r * 0.4), oy = clamp(-(b.y - Cam.y) * F, -r * 0.4, r * 0.4), an = b.a || 0;
    for (let i = 0; i < 11; i++) { const t = i / 11 * TAU, q = 0.86 + hash2(s, i) * 0.3, x = Math.cos(t) * r * q, y = Math.sin(t) * r * 0.7 * q, px = x * Math.cos(an) - y * Math.sin(an), py = x * Math.sin(an) + y * Math.cos(an); i ? P.lineTo(px, py) : P.moveTo(px, py); } P.closePath();
    ctx.save(); ctx.translate(b.x, b.y);
    ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(150,146,138,0.5)'; ctx.translate(0.7, 0.7); ctx.stroke(P); ctx.translate(-0.7, -0.7); // quina clara do lado de baixo (pega a luz)
    ctx.clip(P); ctx.fillStyle = '#1b1a1b'; ctx.fillRect(-r * 1.4, -r * 1.4, r * 2.8, r * 2.8); // parede
    ctx.strokeStyle = 'rgba(92,86,78,0.55)'; ctx.lineWidth = 0.8; ctx.translate(ox * 0.45, oy * 0.45); ctx.scale(0.93, 0.93); ctx.stroke(P); ctx.scale(1 / 0.93, 1 / 0.93); ctx.translate(ox * 0.55, oy * 0.55); // camada do asfalto
    ctx.scale(0.8, 0.8); ctx.fillStyle = Weather.wet > 0.35 ? '#46525e' : '#4d443a'; ctx.fill(P); // fundo de terra (ou água na chuva)
    if (Weather.wet <= 0.35) for (let i = 0; i < 7; i++) { ctx.fillStyle = i & 1 ? '#6d6357' : '#352f29'; ctx.fillRect((hash2(s, i + 20) - 0.5) * r * 1.3, (hash2(s, i + 40) - 0.5) * r * 0.9, 1.6, 1.3); } else { ctx.fillStyle = 'rgba(190,208,226,0.3)'; ctx.fillRect(-r * 0.4, -r * 0.2, r * 0.6, 0.9); }
    ctx.scale(1.25, 1.25); ctx.translate(-ox, -oy);
    ctx.translate(-r * 0.12, -r * 0.12); ctx.lineWidth = r * 0.42; ctx.strokeStyle = 'rgba(0,0,0,0.42)'; ctx.stroke(P); // sombra da beira lá dentro
    ctx.restore();
  }
};
// altura genérica do chão iluminada de um lado: 16 direções, feitas só quando aparecem
Relevo.luzLado = function (n) {
  const L = this.lados || (this.lados = []); if (L[n]) return L[n];
  const s = 256; if (!this.H) { const a = Proc.ruido(s, 16, 3, 71), b = this.caroco(s, 28, 72); this.H = a.map((v, i) => v * 0.6 + b[i] * 0.8); }
  const H = this.H, t = n / this.D * TAU, dx = Math.cos(t), dy = Math.sin(t), cv = makeCanvas(s, s), g = cv.getContext('2d'), im = g.createImageData(s, s), d = im.data, m = s - 1;
  for (let y = 0, i = 0; y < s; y++) for (let x = 0; x < s; x++, i++) {
    const v = ((H[y * s + ((x + 1) & m)] - H[y * s + ((x - 1) & m)]) * dx + (H[((y + 1) & m) * s + x] - H[((y - 1) & m) * s + x]) * dy) * 1.5, q = i * 4; // subindo na direção da luz = virado para o carro
    if (v > 0) { d[q] = 255; d[q + 1] = 240; d[q + 2] = 208; } else { d[q] = 8; d[q + 1] = 8; d[q + 2] = 20; } d[q + 3] = Math.min(1, Math.abs(v)) * (v > 0 ? 200 : 235);
  }
  g.putImageData(im, 0, 0); return (L[n] = cv);
};
Relevo.PISO = { [SF.GRASS]: 0.8, [SF.ROAD]: 0.3, [SF.SIDEWALK]: 0.25, [SF.DIRT]: 1, [SF.WATER]: 0, [SF.BRIDGE]: 0, [SF.PAVED]: 0.28, [SF.FIELD]: 0.9, [SF.EARTH]: 1, [SF.SAND]: 0.8 };
Relevo.farol = function (ctx) {
  if (!this.on() || !AJUSTE.relevo.farol || !player || Game.state === 'menu') return;
  const p = player, noite = clamp((Cam.dark - 0.3) / 0.45, 0, 1), k = Math.max(playerLamp(-1), playerLamp(1)), c = Math.cos(p.a), s = Math.sin(p.a);
  const alvo = noite * k * this.PISO[groundAt(p.x + c * 95, p.y + s * 95)]; this.forca += (alvo - this.forca) * 0.08; // troca de piso aos poucos
  const f = this.forca * AJUSTE.relevo.farol; if (f < 0.03) return;
  const E = 1.5, len = p.highBeam ? 400 : 300, alt = len * 0.44, w = Math.ceil(len * E), h = Math.ceil(alt * E), o = this.tela || (this.tela = makeCanvas(600, 264)), g = o.getContext('2d'), I = carLightsInfo(p);
  const u = (((p.a / TAU) % 1) + 1) % 1 * this.D, n = Math.floor(u), q = u - n;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'copy'; g.globalAlpha = 1; g.fillStyle = 'rgba(0,0,0,0)'; g.fillRect(0, 0, o.width, o.height); g.globalCompositeOperation = 'source-over';
  g.setTransform(E, 0, 0, E, 0, h / 2); g.rotate(-p.a); g.translate(-I.fx, -I.fy); // daqui em diante em posição do mapa: o relevo fica parado no chão
  for (const [i, a] of [[n % this.D, 1 - q], [(n + 1) % this.D, q]]) { if (a < 0.02) continue; g.globalAlpha = a; g.fillStyle = g.createPattern(this.luzLado(i), 'repeat'); g.fillRect(I.fx - len * 1.2, I.fy - len * 1.2, len * 2.4, len * 2.4); }
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; g.drawImage(CONE, 0, 0, w, h);
  const P = Raio.farol(p, 0, I.fx, I.fy, p.a, len); // o relevo também só acende onde o farol chega
  ctx.save(); if (P) ctx.clip(P); ctx.globalAlpha = Math.min(1, f * 0.75); ctx.translate(I.fx, I.fy); ctx.rotate(p.a); ctx.drawImage(o, 0, 0, w, h, 0, -alt / 2, len, alt); ctx.restore();
};
