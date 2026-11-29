/* Personagens desenhados no Canvas: retrato (rosto e ombros) e boneco visto de cima para casa/cidade. */
'use strict';
(function (SL) {
  const U = SL.U;
  const A = SL.Avatar = {};
  const dark = (c, a) => U.shade(c, -a), light = (c, a) => U.shade(c, a);
  const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
  A.rr = rr;

  const backHair = (ctx, L, cx, cy, s) => {
    const c = L.hairColor; ctx.fillStyle = dark(c, 0.15);
    if (L.hair === 5) { rr(ctx, cx - s * 0.36, cy - s * 0.2, s * 0.72, s * 0.62, s * 0.2); ctx.fill(); }
    if (L.hair === 4) { rr(ctx, cx - s * 0.33, cy - s * 0.2, s * 0.66, s * 0.42, s * 0.16); ctx.fill(); }
    if (L.hair === 6) { ctx.beginPath(); ctx.ellipse(cx + s * 0.3, cy + s * 0.05, s * 0.09, s * 0.22, -0.3, 0, 7); ctx.fill(); }
    if (L.hair === 7) { ctx.beginPath(); ctx.arc(cx, cy - s * 0.08, s * 0.42, 0, 7); ctx.fill(); }
    if (L.hair === 8) { ctx.beginPath(); ctx.arc(cx, cy - s * 0.36, s * 0.12, 0, 7); ctx.fill(); }
  };
  const frontHair = (ctx, L, cx, cy, s) => {
    const c = L.hairColor; const g = ctx.createLinearGradient(cx, cy - s * 0.4, cx, cy); g.addColorStop(0, light(c, 0.12)); g.addColorStop(1, c);
    ctx.fillStyle = g;
    const hw = s * 0.3, top = cy - s * 0.33;
    switch (L.hair) {
      case 0: ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.ellipse(cx, cy - s * 0.17, hw * 0.98, s * 0.2, 0, Math.PI, 0); ctx.fill(); ctx.globalAlpha = 1; break;
      case 1: ctx.beginPath(); ctx.ellipse(cx, cy - s * 0.17, hw * 1.04, s * 0.22, 0, Math.PI * 1.02, -0.02); ctx.fill(); rr(ctx, cx - hw, cy - s * 0.2, hw * 2, s * 0.07, s * 0.03); ctx.fill(); break;
      case 2: ctx.beginPath(); ctx.ellipse(cx, cy - s * 0.17, hw * 1.04, s * 0.22, 0, Math.PI, 0); ctx.fill(); ctx.beginPath(); ctx.ellipse(cx + s * 0.04, top - s * 0.02, s * 0.2, s * 0.11, -0.25, 0, 7); ctx.fill(); break;
      case 3: for (let i = 0; i < 9; i++) { const a = Math.PI + (i / 8) * Math.PI; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * hw * 0.92, cy - s * 0.15 + Math.sin(a) * s * 0.21, s * 0.085, 0, 7); ctx.fill(); } break;
      case 4: case 5: ctx.beginPath(); ctx.ellipse(cx, cy - s * 0.16, hw * 1.08, s * 0.23, 0, Math.PI, 0); ctx.fill(); ctx.beginPath(); ctx.moveTo(cx - hw * 1.05, cy - s * 0.18); ctx.quadraticCurveTo(cx - hw * 1.2, cy + s * 0.12, cx - hw * 0.95, cy + s * (L.hair === 5 ? 0.32 : 0.14)); ctx.lineTo(cx - hw * 0.72, cy - s * 0.05); ctx.fill(); ctx.beginPath(); ctx.moveTo(cx + hw * 1.05, cy - s * 0.18); ctx.quadraticCurveTo(cx + hw * 1.2, cy + s * 0.12, cx + hw * 0.95, cy + s * (L.hair === 5 ? 0.32 : 0.14)); ctx.lineTo(cx + hw * 0.72, cy - s * 0.05); ctx.fill(); ctx.beginPath(); ctx.moveTo(cx - hw * 0.9, cy - s * 0.2); ctx.quadraticCurveTo(cx - s * 0.05, cy - s * 0.05, cx + hw * 0.4, cy - s * 0.23); ctx.lineTo(cx + hw, cy - s * 0.2); ctx.lineTo(cx, cy - s * 0.38); ctx.fill(); break;
      case 6: case 8: ctx.beginPath(); ctx.ellipse(cx, cy - s * 0.16, hw * 1.04, s * 0.22, 0, Math.PI, 0); ctx.fill(); ctx.beginPath(); ctx.moveTo(cx - hw, cy - s * 0.18); ctx.quadraticCurveTo(cx, cy - s * 0.1, cx + hw, cy - s * 0.2); ctx.lineTo(cx, cy - s * 0.38); ctx.fill(); break;
      case 7: ctx.beginPath(); ctx.ellipse(cx, cy - s * 0.2, hw * 1.15, s * 0.22, 0, Math.PI, 0); ctx.fill(); break;
      default: break;
    }
  };
  // rosto detalhado (nov/2026): sobrancelhas com forma, olhos com pálpebra, íris colorida e dois brilhos,
  // nariz com sombra e narinas, lábios com volume, sombra das bochechas
  const OLHOS = ['#4a2f1c', '#5b3a22', '#3b2a1a', '#2f5d3a', '#3a5a8a', '#6b4a2a'];
  const face = (ctx, L, cx, cy, s, expr) => {
    const eyeY = cy - s * 0.02, ex = s * 0.105, ink = '#1f140f';
    const iris = L.eyeColor || OLHOS[(String(L.skin).charCodeAt(2) + (L.hair || 0)) % OLHOS.length];
    const brow = dark(L.hairColor === '#f0f0f0' || L.hairColor === '#bdbdbd' ? '#8a8a8a' : L.hairColor, 0.12);
    // sombra suave das bochechas e do queixo
    ctx.fillStyle = U.rgba(dark(L.skin, 0.35), 0.07);
    [-1, 1].forEach(sx => { ctx.beginPath(); ctx.ellipse(cx + sx * s * 0.2, cy + s * 0.1, s * 0.07, s * 0.11, sx * 0.3, 0, 7); ctx.fill(); });
    ctx.fillStyle = U.rgba('#ff8a7a', expr === 'feliz' || expr === 'rindo' ? 0.26 : 0.12);
    [-1, 1].forEach(sx => { ctx.beginPath(); ctx.ellipse(cx + sx * s * 0.165, cy + s * 0.085, s * 0.055, s * 0.035, 0, 0, 7); ctx.fill(); });
    // sobrancelhas: forma afinando para fora
    const by = eyeY - s * 0.075;
    const bt = expr === 'bravo' ? 0.035 : expr === 'triste' ? -0.022 : 0, up = expr === 'surpreso' ? s * 0.025 : 0;
    ctx.fillStyle = brow;
    [-1, 1].forEach(sx => {
      const x0 = cx + sx * (ex - s * 0.06), x1 = cx + sx * (ex + s * 0.06);
      const y0 = by + bt * s - up, y1 = by - up - (expr === 'triste' ? -0.01 * s : 0);
      ctx.beginPath(); ctx.moveTo(x0, y0 + s * 0.008); ctx.quadraticCurveTo((x0 + x1) / 2, Math.min(y0, y1) - s * 0.022, x1, y1 + s * 0.004);
      ctx.quadraticCurveTo((x0 + x1) / 2, Math.min(y0, y1) - s * 0.004, x0, y0 + s * 0.022); ctx.closePath(); ctx.fill();
    });
    // olhos
    const closed = expr === 'rindo' || expr === 'cansado';
    for (const sx of [-1, 1]) {
      const x = cx + sx * ex;
      if (closed) { ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.2, s * 0.018); ctx.lineCap = 'round'; ctx.beginPath(); if (expr === 'rindo') ctx.arc(x, eyeY + s * 0.012, s * 0.036, Math.PI * 1.12, Math.PI * 1.88); else { ctx.moveTo(x - s * 0.036, eyeY + s * 0.004); ctx.quadraticCurveTo(x, eyeY + s * 0.014, x + s * 0.036, eyeY + s * 0.004); } ctx.stroke(); continue; }
      const er = expr === 'surpreso' ? s * 0.05 : s * 0.043;
      // fundo do olho com sombra da pálpebra em cima
      ctx.save(); ctx.beginPath(); ctx.ellipse(x, eyeY, er * 1.12, er * 0.82, 0, 0, 7); ctx.clip();
      ctx.fillStyle = '#f7f4f0'; ctx.fillRect(x - er * 1.2, eyeY - er, er * 2.4, er * 2);
      const look = expr === 'concentrado' ? -sx * s * 0.006 : 0;
      const gi = ctx.createRadialGradient(x + look, eyeY - er * 0.1, er * 0.05, x + look, eyeY, er * 0.62);
      gi.addColorStop(0, light(iris, 0.25)); gi.addColorStop(0.7, iris); gi.addColorStop(1, dark(iris, 0.35));
      ctx.fillStyle = gi; ctx.beginPath(); ctx.arc(x + look, eyeY + s * 0.003, er * 0.6, 0, 7); ctx.fill();
      ctx.fillStyle = '#0d0907'; ctx.beginPath(); ctx.arc(x + look, eyeY + s * 0.003, er * 0.3, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(40,20,10,.28)'; ctx.fillRect(x - er * 1.2, eyeY - er, er * 2.4, er * 0.45);   // sombra da pálpebra
      ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.beginPath(); ctx.arc(x + look - er * 0.22, eyeY - er * 0.22, er * 0.17, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.arc(x + look + er * 0.2, eyeY + er * 0.18, er * 0.08, 0, 7); ctx.fill();
      // linha de cima (cílios) e dobra da pálpebra
      ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.1, s * 0.013); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.ellipse(x, eyeY, er * 1.12, er * 0.82, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      ctx.strokeStyle = U.rgba(dark(L.skin, 0.35), 0.5); ctx.lineWidth = Math.max(0.8, s * 0.007);
      ctx.beginPath(); ctx.ellipse(x, eyeY - er * 0.2, er * 1.1, er * 0.9, 0, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    }
    // nariz: sombra de um lado, narinas e brilho na ponta
    const nY = cy + s * 0.075;
    ctx.fillStyle = U.rgba(dark(L.skin, 0.4), 0.22); ctx.beginPath(); ctx.moveTo(cx - s * 0.012, cy + s * 0.0); ctx.quadraticCurveTo(cx - s * 0.03, nY - s * 0.01, cx - s * 0.03, nY); ctx.lineTo(cx - s * 0.008, nY); ctx.closePath(); ctx.fill();
    ctx.fillStyle = U.rgba(dark(L.skin, 0.45), 0.55); [-1, 1].forEach(sx => { ctx.beginPath(); ctx.ellipse(cx + sx * s * 0.017, nY + s * 0.004, s * 0.009, s * 0.005, 0, 0, 7); ctx.fill(); });
    ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.beginPath(); ctx.arc(cx + s * 0.004, nY - s * 0.014, s * 0.011, 0, 7); ctx.fill();
    // boca
    const my = cy + s * 0.148; const labio = U.shade(L.skin, -0.32); const cor = '#7a3a30';
    if (expr === 'feliz') {
      ctx.fillStyle = '#5a1d18'; ctx.beginPath(); ctx.moveTo(cx - s * 0.062, my - s * 0.012); ctx.quadraticCurveTo(cx, my + s * 0.055, cx + s * 0.062, my - s * 0.012); ctx.quadraticCurveTo(cx, my + s * 0.012, cx - s * 0.062, my - s * 0.012); ctx.fill();
      ctx.strokeStyle = cor; ctx.lineWidth = Math.max(1.2, s * 0.014); ctx.beginPath(); ctx.moveTo(cx - s * 0.066, my - s * 0.014); ctx.quadraticCurveTo(cx, my + s * 0.058, cx + s * 0.066, my - s * 0.014); ctx.stroke();
    } else if (expr === 'rindo') {
      ctx.fillStyle = '#4a1612'; ctx.beginPath(); ctx.moveTo(cx - s * 0.078, my - s * 0.022); ctx.quadraticCurveTo(cx, my + s * 0.105, cx + s * 0.078, my - s * 0.022); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f5f1ea'; rr(ctx, cx - s * 0.055, my - s * 0.02, s * 0.11, s * 0.026, s * 0.008); ctx.fill();
      ctx.fillStyle = '#d65a5a'; ctx.beginPath(); ctx.ellipse(cx, my + s * 0.045, s * 0.035, s * 0.016, 0, 0, 7); ctx.fill();
    } else if (expr === 'surpreso') { ctx.fillStyle = '#4a1612'; ctx.beginPath(); ctx.ellipse(cx, my, s * 0.034, s * 0.046, 0, 0, 7); ctx.fill(); ctx.strokeStyle = labio; ctx.lineWidth = Math.max(1, s * 0.012); ctx.stroke(); }
    else {
      const curva = expr === 'bravo' || expr === 'triste' ? -0.022 : expr === 'cansado' ? -0.004 : 0.01;
      ctx.fillStyle = labio; ctx.beginPath(); ctx.moveTo(cx - s * 0.05, my); ctx.quadraticCurveTo(cx - s * 0.02, my - s * 0.018, cx, my - s * 0.01); ctx.quadraticCurveTo(cx + s * 0.02, my - s * 0.018, cx + s * 0.05, my); ctx.quadraticCurveTo(cx, my + curva * s + s * 0.004, cx - s * 0.05, my); ctx.fill();   // lábio de cima
      ctx.fillStyle = U.shade(L.skin, -0.2); ctx.beginPath(); ctx.moveTo(cx - s * 0.045, my + s * 0.002); ctx.quadraticCurveTo(cx, my + curva * s + s * 0.032, cx + s * 0.045, my + s * 0.002); ctx.quadraticCurveTo(cx, my + curva * s + s * 0.008, cx - s * 0.045, my + s * 0.002); ctx.fill();   // lábio de baixo
      ctx.strokeStyle = cor; ctx.lineWidth = Math.max(1, s * 0.011); ctx.beginPath(); ctx.moveTo(cx - s * 0.05, my); ctx.quadraticCurveTo(cx, my + curva * s + s * 0.006, cx + s * 0.05, my); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.beginPath(); ctx.ellipse(cx, my + s * 0.016 + curva * s * 0.5, s * 0.018, s * 0.005, 0, 0, 7); ctx.fill();
    }
    if (expr === 'cansado') { ctx.strokeStyle = 'rgba(80,60,120,.35)'; ctx.lineWidth = s * 0.012; ctx.beginPath(); ctx.arc(cx - ex, eyeY + s * 0.04, s * 0.03, 0.3, Math.PI - 0.3); ctx.stroke(); ctx.beginPath(); ctx.arc(cx + ex, eyeY + s * 0.04, s * 0.03, 0.3, Math.PI - 0.3); ctx.stroke(); }
  };
  const accessory = (ctx, L, cx, cy, s, shirt) => {
    if (L.acc === 1) { ctx.strokeStyle = '#1a1a22'; ctx.lineWidth = Math.max(1.4, s * 0.02); const y = cy - s * 0.02; [-1, 1].forEach(sx => { rr(ctx, cx + sx * s * 0.105 - s * 0.07, y - s * 0.05, s * 0.14, s * 0.1, s * 0.03); ctx.stroke(); }); ctx.beginPath(); ctx.moveTo(cx - s * 0.035, y); ctx.lineTo(cx + s * 0.035, y); ctx.stroke(); }
    if (L.acc === 2) { ctx.fillStyle = dark(shirt, 0.25); ctx.beginPath(); ctx.ellipse(cx, cy - s * 0.2, s * 0.32, s * 0.2, 0, Math.PI, 0); ctx.fill(); rr(ctx, cx - s * 0.05, cy - s * 0.22, s * 0.42, s * 0.06, s * 0.03); ctx.fill(); }
    if (L.acc === 3) {   // headset com arco acolchoado, conchas com almofada e luz, microfone
      ctx.lineCap = 'round'; ctx.strokeStyle = '#15171f'; ctx.lineWidth = s * 0.055; ctx.beginPath(); ctx.arc(cx, cy - s * 0.04, s * 0.33, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      ctx.strokeStyle = '#3a3f50'; ctx.lineWidth = s * 0.018; ctx.beginPath(); ctx.arc(cx, cy - s * 0.04, s * 0.345, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke();
      [-1, 1].forEach(sx => { const x = cx + sx * s * 0.33; ctx.fillStyle = '#1b1e28'; rr(ctx, x - s * 0.065, cy - s * 0.09, s * 0.13, s * 0.19, s * 0.055); ctx.fill(); ctx.fillStyle = '#2d3242'; rr(ctx, x - s * 0.045, cy - s * 0.07, s * 0.09, s * 0.15, s * 0.04); ctx.fill(); ctx.fillStyle = '#8b5cf6'; rr(ctx, x - s * 0.012, cy - s * 0.04, s * 0.024, s * 0.08, s * 0.012); ctx.fill(); });
      ctx.strokeStyle = '#15171f'; ctx.lineWidth = s * 0.018; ctx.beginPath(); ctx.moveTo(cx - s * 0.31, cy + s * 0.06); ctx.quadraticCurveTo(cx - s * 0.26, cy + s * 0.2, cx - s * 0.1, cy + s * 0.17); ctx.stroke();
      ctx.fillStyle = '#15171f'; ctx.beginPath(); ctx.ellipse(cx - s * 0.09, cy + s * 0.168, s * 0.03, s * 0.022, 0, 0, 7); ctx.fill();
    }
  };

  // retrato: cabeça e ombros centralizados em (cx, cy) com tamanho s
  A.portrait = (ctx, L, cx, cy, s, opts) => {
    opts = opts || {}; const expr = opts.expr || 'neutro';
    const headY = cy - s * 0.08;
    const shirt = L.shirt || '#8b5cf6'; const bw = s * (L.body === 'b' ? 0.4 : 0.44);
    // ombros: tronco com caimento, luz de cima, dobras e costura
    const g = ctx.createLinearGradient(cx, cy + s * 0.22, cx, cy + s * 0.75); g.addColorStop(0, light(shirt, 0.1)); g.addColorStop(1, dark(shirt, 0.3));
    ctx.fillStyle = g; ctx.beginPath();
    ctx.moveTo(cx - bw, cy + s * 0.8); ctx.lineTo(cx - bw, cy + s * 0.5); ctx.quadraticCurveTo(cx - bw + s * 0.02, cy + s * 0.31, cx - s * 0.14, cy + s * 0.27);
    ctx.lineTo(cx + s * 0.14, cy + s * 0.27); ctx.quadraticCurveTo(cx + bw - s * 0.02, cy + s * 0.31, cx + bw, cy + s * 0.5); ctx.lineTo(cx + bw, cy + s * 0.8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = U.rgba(dark(shirt, 0.45), 0.35); ctx.lineWidth = Math.max(1, s * 0.008); ctx.lineCap = 'round';
    [-1, 1].forEach(sx => { ctx.beginPath(); ctx.moveTo(cx + sx * s * 0.27, cy + s * 0.31); ctx.quadraticCurveTo(cx + sx * s * 0.3, cy + s * 0.45, cx + sx * s * 0.29, cy + s * 0.62); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx + sx * s * 0.12, cy + s * 0.45); ctx.quadraticCurveTo(cx + sx * s * 0.17, cy + s * 0.55, cx + sx * s * 0.13, cy + s * 0.68); ctx.stroke(); });
    ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.beginPath(); ctx.ellipse(cx - bw * 0.55, cy + s * 0.36, bw * 0.3, s * 0.05, -0.2, 0, 7); ctx.fill();
    backHair(ctx, L, cx, headY, s);
    // pescoço com sombra do queixo
    const ng = ctx.createLinearGradient(cx, headY + s * 0.18, cx, headY + s * 0.38); ng.addColorStop(0, dark(L.skin, 0.3)); ng.addColorStop(0.45, dark(L.skin, 0.12)); ng.addColorStop(1, dark(L.skin, 0.08));
    ctx.fillStyle = ng; rr(ctx, cx - s * 0.085, headY + s * 0.17, s * 0.17, s * 0.22, s * 0.05); ctx.fill();
    // gola redonda da camiseta com acabamento
    ctx.fillStyle = dark(shirt, 0.2); ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.285, s * 0.135, s * 0.055, 0, 0, Math.PI); ctx.fill();
    ctx.strokeStyle = light(shirt, 0.12); ctx.lineWidth = Math.max(1.2, s * 0.016); ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.283, s * 0.14, s * 0.058, 0, 0.1, Math.PI - 0.1); ctx.stroke();
    // orelhas com a dobra de dentro
    [-1, 1].forEach(sx => { const ox = cx + sx * s * 0.285, oy = headY + s * 0.02; ctx.fillStyle = dark(L.skin, 0.06); ctx.beginPath(); ctx.ellipse(ox, oy, s * 0.045, s * 0.066, sx * 0.12, 0, 7); ctx.fill(); ctx.strokeStyle = U.rgba(dark(L.skin, 0.38), 0.55); ctx.lineWidth = Math.max(0.8, s * 0.009); ctx.beginPath(); ctx.arc(ox + sx * s * 0.006, oy, s * 0.025, sx > 0 ? -1.2 : Math.PI - 1.9, sx > 0 ? 1.9 : Math.PI + 1.2); ctx.stroke(); });
    // cabeça com mandíbula (queixo mais estreito), luz de cima à esquerda e sombra na borda
    const head = () => { ctx.beginPath(); ctx.moveTo(cx, headY - s * 0.31); ctx.bezierCurveTo(cx + s * 0.2, headY - s * 0.31, cx + s * 0.29, headY - s * 0.18, cx + s * 0.285, headY + s * 0.02); ctx.bezierCurveTo(cx + s * 0.28, headY + s * 0.18, cx + s * 0.17, headY + s * 0.3, cx, headY + s * 0.315); ctx.bezierCurveTo(cx - s * 0.17, headY + s * 0.3, cx - s * 0.28, headY + s * 0.18, cx - s * 0.285, headY + s * 0.02); ctx.bezierCurveTo(cx - s * 0.29, headY - s * 0.18, cx - s * 0.2, headY - s * 0.31, cx, headY - s * 0.31); ctx.closePath(); };
    const hg = ctx.createRadialGradient(cx - s * 0.08, headY - s * 0.1, s * 0.04, cx, headY + s * 0.02, s * 0.34); hg.addColorStop(0, light(L.skin, 0.1)); hg.addColorStop(0.7, L.skin); hg.addColorStop(1, dark(L.skin, 0.14));
    ctx.fillStyle = hg; head(); ctx.fill();
    ctx.save(); head(); ctx.clip();
    ctx.fillStyle = U.rgba(dark(L.skin, 0.4), 0.18); ctx.beginPath(); ctx.ellipse(cx, headY - s * 0.2, s * 0.3, s * 0.08, 0, 0, 7); ctx.fill();   // sombra do cabelo na testa
    ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.beginPath(); ctx.ellipse(cx, headY + s * 0.24, s * 0.06, s * 0.03, 0, 0, 7); ctx.fill();          // luz no queixo
    ctx.restore();
    if (L.beard) {   // barba rente acompanhando a mandíbula, com o bigode separado (não cobre a boca)
      const bc = dark(L.hairColor === '#f0f0f0' ? '#9a9a9a' : L.hairColor, 0.05);
      ctx.fillStyle = U.rgba(bc, 0.8); ctx.beginPath(); ctx.moveTo(cx - s * 0.278, headY + s * 0.02);
      ctx.bezierCurveTo(cx - s * 0.27, headY + s * 0.2, cx - s * 0.15, headY + s * 0.31, cx, headY + s * 0.33); ctx.bezierCurveTo(cx + s * 0.15, headY + s * 0.31, cx + s * 0.27, headY + s * 0.2, cx + s * 0.278, headY + s * 0.02);
      ctx.bezierCurveTo(cx + s * 0.25, headY + s * 0.14, cx + s * 0.16, headY + s * 0.19, cx + s * 0.1, headY + s * 0.2); ctx.quadraticCurveTo(cx, headY + s * 0.25, cx - s * 0.1, headY + s * 0.2);
      ctx.bezierCurveTo(cx - s * 0.16, headY + s * 0.19, cx - s * 0.25, headY + s * 0.14, cx - s * 0.278, headY + s * 0.02); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx - s * 0.075, headY + s * 0.135); ctx.quadraticCurveTo(cx, headY + s * 0.1, cx + s * 0.075, headY + s * 0.135); ctx.quadraticCurveTo(cx, headY + s * 0.125, cx - s * 0.075, headY + s * 0.135); ctx.fill();
    }
    face(ctx, L, cx, headY, s, expr);
    frontHair(ctx, L, cx, headY, s);
    // fios de luz no cabelo
    if (L.hair !== 0 && L.hair !== 8) { ctx.strokeStyle = U.rgba(light(L.hairColor, 0.35), 0.35); ctx.lineWidth = Math.max(0.8, s * 0.008); ctx.lineCap = 'round'; for (let i = 0; i < 5; i++) { const x0 = cx - s * 0.16 + i * s * 0.07; ctx.beginPath(); ctx.moveTo(x0, headY - s * 0.33 + Math.abs(i - 2) * s * 0.02); ctx.quadraticCurveTo(x0 + s * 0.03, headY - s * 0.27, x0 + s * 0.05, headY - s * 0.2); ctx.stroke(); } }
    accessory(ctx, L, cx, headY, s, shirt);
  };
  // desenha um retrato preenchendo um <canvas> (com fundo)
  A.toCanvas = (cv, L, opts) => {
    opts = opts || {};
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = cv.clientWidth || cv.width, h = cv.clientHeight || cv.height;
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    if (opts.bg !== false) { const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, opts.bg || '#2a2350'); g.addColorStop(1, '#141923'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); }
    A.portrait(ctx, L, w / 2, h * 0.56, Math.min(w, h) * (opts.scale || 0.86), opts);
  };
  // inicial colorida para quem não tem rosto (contas, marcas)
  A.initial = (cv, text, color) => {
    const dpr = Math.min(2, window.devicePixelRatio || 1); const w = cv.clientWidth || 38, h = cv.clientHeight || 38;
    cv.width = w * dpr; cv.height = h * dpr; const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = color || '#475069'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff'; ctx.font = '800 ' + Math.round(h * 0.42) + 'px Sora, Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText((text || '?').slice(0, 1).toUpperCase(), w / 2, h / 2 + 1);
  };

  // boneco visto de cima (3/4) para casa, cidade e lugares. (x, y) = posição dos pés
  A.sprite = (ctx, L, x, y, s, o) => {
    o = o || {}; const dir = o.dir || 'down'; const ph = o.walk || 0; const step = Math.sin(ph) * 3 * s;
    ctx.save(); ctx.translate(x, y);
    if (o.sleep) { ctx.rotate(-Math.PI / 2); ctx.translate(0, -6 * s); }
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(0, 0, 9 * s, 3.5 * s, 0, 0, 7); ctx.fill();
    const flip = dir === 'left' ? -1 : 1; ctx.scale(flip, 1);
    const pants = L.pants || '#2a2f3d', shirt = L.shirt || '#8b5cf6';
    if (!o.sit) {
      ctx.fillStyle = dark(pants, 0.1); rr(ctx, -5 * s, -12 * s + Math.max(0, step), 4 * s, 12 * s - Math.max(0, step), 1.5 * s); ctx.fill();
      ctx.fillStyle = pants; rr(ctx, 1 * s, -12 * s + Math.max(0, -step), 4 * s, 12 * s - Math.max(0, -step), 1.5 * s); ctx.fill();
      ctx.fillStyle = '#1b1d24'; rr(ctx, -5.5 * s, -2 * s + Math.max(0, step) * 0, 5 * s, 2.5 * s, 1 * s); ctx.fill(); rr(ctx, 0.5 * s, -2 * s, 5 * s, 2.5 * s, 1 * s); ctx.fill();
    } else { ctx.fillStyle = pants; rr(ctx, -5.5 * s, -9 * s, 11 * s, 6 * s, 2 * s); ctx.fill(); }
    const by = o.sit ? -9 * s : -12 * s;
    const sg = ctx.createLinearGradient(0, by - 13 * s, 0, by); sg.addColorStop(0, light(shirt, 0.1)); sg.addColorStop(1, dark(shirt, 0.18));
    ctx.fillStyle = sg; rr(ctx, -7 * s, by - 13 * s, 14 * s, 14 * s, 4 * s); ctx.fill();
    const arm = o.sit ? 0 : -step * 0.8;
    ctx.fillStyle = dark(shirt, 0.08); rr(ctx, -9.5 * s, by - 12 * s + arm, 3.5 * s, 9 * s, 1.8 * s); ctx.fill(); rr(ctx, 6 * s, by - 12 * s - arm, 3.5 * s, 9 * s, 1.8 * s); ctx.fill();
    ctx.fillStyle = L.skin; ctx.beginPath(); ctx.arc(-7.7 * s, by - 2.5 * s + arm, 1.9 * s, 0, 7); ctx.arc(7.7 * s, by - 2.5 * s - arm, 1.9 * s, 0, 7); ctx.fill();
    // cabeça
    const hy = by - 20 * s;
    if (L.hair === 5 || L.hair === 4 || L.hair === 7) { ctx.fillStyle = dark(L.hairColor, 0.15); ctx.beginPath(); ctx.ellipse(0, hy + (L.hair === 7 ? -1 : 3) * s, (L.hair === 7 ? 11.5 : 9.5) * s, (L.hair === 5 ? 11 : 9.5) * s, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = L.skin; ctx.beginPath(); ctx.arc(0, hy, 8 * s, 0, 7); ctx.fill();
    ctx.fillStyle = L.hairColor;
    if (dir === 'up') { ctx.beginPath(); ctx.arc(0, hy - 0.5 * s, 8.4 * s, 0, 7); ctx.fill(); }
    else if (L.hair !== 0) { ctx.beginPath(); ctx.ellipse(0, hy - 3 * s, 8.4 * s, 5.8 * s, 0, Math.PI * 0.98, Math.PI * 2.02); ctx.fill(); if (L.hair === 2) { ctx.beginPath(); ctx.ellipse(1 * s, hy - 8 * s, 5 * s, 3 * s, -0.2, 0, 7); ctx.fill(); } if (L.hair === 8 || L.hair === 6) { ctx.beginPath(); ctx.arc(dir === 'down' ? 0 : -6 * s, hy - 8.5 * s, 3 * s, 0, 7); ctx.fill(); } }
    else { ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.ellipse(0, hy - 3.5 * s, 8 * s, 5 * s, 0, Math.PI, 0); ctx.fill(); ctx.globalAlpha = 1; }
    if (L.acc === 2) { ctx.fillStyle = dark(shirt, 0.3); ctx.beginPath(); ctx.ellipse(0, hy - 4 * s, 8.6 * s, 5 * s, 0, Math.PI, 0); ctx.fill(); if (dir !== 'up') { rr(ctx, -2 * s, hy - 5 * s, 11 * s, 2.5 * s, 1.2 * s); ctx.fill(); } }
    if (L.acc === 3) { ctx.strokeStyle = '#20232e'; ctx.lineWidth = 2 * s; ctx.beginPath(); ctx.arc(0, hy, 8.6 * s, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
    if (dir !== 'up' && !o.sleep) {
      ctx.fillStyle = '#2a1a14'; const ox = dir === 'down' ? 0 : 2.5 * s;
      ctx.beginPath(); ctx.arc(-2.8 * s + ox, hy + 1 * s, 1.1 * s, 0, 7); if (dir === 'down') ctx.arc(2.8 * s, hy + 1 * s, 1.1 * s, 0, 7); ctx.fill();
      if (L.acc === 1) { ctx.strokeStyle = '#111'; ctx.lineWidth = 0.9 * s; ctx.strokeRect(-4.6 * s + ox, hy - 0.3 * s, 3.6 * s, 2.6 * s); if (dir === 'down') ctx.strokeRect(1 * s, hy - 0.3 * s, 3.6 * s, 2.6 * s); }
    }
    if (o.sleep) { ctx.fillStyle = '#2a1a14'; ctx.fillRect(-3.5 * s, hy + 0.8 * s, 2.5 * s, 0.7 * s); ctx.fillRect(1 * s, hy + 0.8 * s, 2.5 * s, 0.7 * s); }
    ctx.restore();
  };

  // aparência aleatória (para pessoas genéricas na cidade e no público)
  A.randomLook = r => {
    r = r || Math.random; const D = SL.D; const p = a => a[Math.floor(r() * a.length)];
    return { skin: p(D.skins), hair: Math.floor(r() * 9), hairColor: p(D.hairColors.slice(0, 6)), shirt: p(D.shirtColors), pants: p(['#2a2f3d', '#3a4a6b', '#4a3a2a', '#1d2230', '#5a5f6e']), acc: r() < 0.25 ? Math.floor(r() * 3) + 1 : 0, beard: r() < 0.2 ? 1 : 0, body: r() < 0.5 ? 'a' : 'b' };
  };
})(window.SL);
