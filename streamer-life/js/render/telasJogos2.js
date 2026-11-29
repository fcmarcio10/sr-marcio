/* Cenas que não se repetem (fim de nov/2026, sugestão aceita pelo dono):
   Street Fighter com rounds, combos e K.O.; LoL com lutas em equipe, torres e dragão; Stardew com estações,
   chuva e noite; Resident Evil com salas diferentes, zumbis e sustos; GTA 6 com direção, perseguição e estrelas.
   Cada jogo escolhe a cena pelo estado da partida (gameSim) e por trechos de tempo, e mostra os
   acontecimentos que a partida acabou de ter (s.last). Substitui G.luta, G.moba, G.fazenda, G.terror e G.gta. */
'use strict';
(function (SL) {
  const U = SL.U, A = SL.Avatar, P = SL.Preview, G = P.GAMES;
  const { rr, lin, rad, txt, look, hash, fundo, caixa, barra, lutador } = P.TJ;
  const sh = str => { let x = 7; for (const ch of String(str || '')) x = (x * 31 + ch.charCodeAt(0)) % 9973; return x; };
  const agora = () => (SL.G && SL.G.time ? SL.G.time.t : 0);
  // acontecimento recente da partida: guarda quando a tela viu cada um pela primeira vez (em segundos da tela)
  const visto = new WeakMap();
  const recente = (s, tipos, dur, t) => {
    if (!s || !s.last) return null;
    for (const e of s.last) {
      if (!visto.has(e)) visto.set(e, (agora() - (e.at || 0)) < 3 ? t : -1e9);
      if (tipos.indexOf(e.type) < 0) continue;
      const d = t - visto.get(e);
      if (d >= 0 && d < dur) return { e, d, k: d / dur };
    }
    return null;
  };
  // faixa grande no meio da tela (K.O., VITÓRIA, MISSÃO CUMPRIDA...)
  const faixa = (c, w, h, k, titulo, sub, cor, y) => {
    const a = Math.min(1, k * 6, (1 - k) * 5); if (a <= 0) return;
    y = y == null ? h * 0.42 : y;
    c.save(); c.globalAlpha = a;
    c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(0, y - h * 0.09, w, h * (sub ? 0.2 : 0.16));
    c.fillStyle = cor; c.fillRect(0, y - h * 0.09, w, 2); c.fillRect(0, y + h * (sub ? 0.11 : 0.07) - 2, w, 2);
    const esc = 1 + Math.max(0, 0.25 - k) * 1.2;
    txt(c, titulo, w / 2, y, Math.round(h * 0.1 * esc), cor, 'center', 900, 'Inter, Arial');
    if (sub) txt(c, sub, w / 2, y + h * 0.075, Math.round(h * 0.035), '#fff', 'center', 700, 'Inter, Arial');
    c.restore();
  };

  // =================== Street Fighter: rounds, golpes variados, especial e K.O. ===================
  const SF_PALCO = [
    { ceu: ['#140c2a', '#3a1a4a', '#8a2a5a'], predio: '#1a1028', chao: ['#4a3a4a', '#2a1e2a'], neon: [['LUTA', '#ff3d81'], ['BAR', '#4de0ff']], chuva: 0 },
    { ceu: ['#2a1a4a', '#d0506a', '#ffb070'], predio: '#3a2238', chao: ['#7a5a4a', '#4a342a'], neon: [['PORTO', '#ffd34d'], ['CAIS 7', '#ff7a3a']], chuva: 0, mar: 1 },
    { ceu: ['#06101e', '#14263e', '#1e3a52'], predio: '#0c1626', chao: ['#2a3440', '#141c24'], neon: [['HOTEL', '#7cf0ff'], ['24H', '#ff4d6a']], chuva: 1 },
  ];
  const RIVAIS = [
    { skin: '#c28a5e', hair: 1, hairColor: '#1d1512', shirt: '#e8e8e8', pants: '#e8e8e8', acc: 0, beard: 1 },
    { skin: '#f0c8a0', hair: 2, hairColor: '#e8c050', shirt: '#2a5ad8', pants: '#2a5ad8', acc: 0, beard: 0 },
    { skin: '#6a4028', hair: 1, hairColor: '#0e0a08', shirt: '#2a2a2a', pants: '#2a2a2a', acc: 0, beard: 1 },
    { skin: '#e0b088', hair: 6, hairColor: '#8a2a1a', shirt: '#d8a02a', pants: '#d8a02a', acc: 0, beard: 0 },
  ];
  const sf = { chave: '', ini: 0 };
  // cada trecho de 3,2 s da luta vira um lance: 0 estudo, 1 seu combo, 2 rival ataca e você defende, 3 seu especial, 4 voadora, 5 especial do rival
  const SF_DANO = [[0, 0], [0, 0.13], [0.03, 0], [0, 0.1], [0, 0.08], [0.12, 0]];
  G.luta = (c, w, h, s, t) => {
    const r = s ? s.r : [0, 0], opp = s ? s.opp : 'RIVAL', nR = r[0] + r[1] + 1;
    const ko = recente(s, ['round_win', 'perfect', 'round_lose'], 3.6, t);
    const fim = recente(s, ['win', 'lose'], 3.6, t);
    const chave = opp + '|' + nR + '|' + (s ? s.w : 0);
    if (sf.chave !== chave) { sf.chave = chave; sf.ini = t + (ko ? 3.6 - ko.d : 0); }
    const el = t - sf.ini, palco = SF_PALCO[sh(opp) % SF_PALCO.length], rival = RIVAIS[sh(opp + 'x') % RIVAIS.length];
    c.drawImage(fundo('sf2_' + SF_PALCO.indexOf(palco), w, h, (b, w, h) => {
      b.fillStyle = lin(b, 0, 0, 0, h * 0.7, palco.ceu); b.fillRect(0, 0, w, h);
      if (palco.mar) { b.fillStyle = 'rgba(255,230,180,.85)'; b.beginPath(); b.arc(w * 0.5, h * 0.52, h * 0.09, 0, 7); b.fill(); b.fillStyle = lin(b, 0, h * 0.55, 0, h * 0.72, ['#6a3a5a', '#2a1a3a']); b.fillRect(0, h * 0.55, w, h * 0.17); for (let i = 0; i < 30; i++) { b.fillStyle = 'rgba(255,200,150,' + (0.15 + hash(i, 4) * 0.3) + ')'; b.fillRect(w * 0.5 - w * 0.1 * hash(i, 5) - 10, h * 0.56 + i * h * 0.005, w * 0.2 * hash(i, 6) + 20, 1.5); }
        // guindastes
        [0.12, 0.84].forEach(x => { b.strokeStyle = '#2a1830'; b.lineWidth = 4; b.beginPath(); b.moveTo(w * x, h * 0.72); b.lineTo(w * x, h * 0.2); b.lineTo(w * (x + 0.12), h * 0.2); b.moveTo(w * x, h * 0.26); b.lineTo(w * (x + 0.1), h * 0.2); b.stroke(); b.lineWidth = 1.5; b.beginPath(); b.moveTo(w * (x + 0.1), h * 0.2); b.lineTo(w * (x + 0.1), h * 0.4); b.stroke(); b.fillStyle = '#c84a2a'; b.fillRect(w * (x + 0.08), h * 0.4, w * 0.04, h * 0.05); });
      } else {
        for (let i = 0; i < 9; i++) { const bw = w * (0.08 + hash(i, 1) * 0.07), bh = h * (0.25 + hash(i, 2) * 0.35), x = i * w / 8 - 10; b.fillStyle = palco.predio; b.fillRect(x, h * 0.72 - bh, bw, bh); for (let k = 0; k < 18; k++) { if (hash(i, k) > 0.55) { b.fillStyle = hash(k, i) > 0.5 ? 'rgba(255,200,90,.7)' : 'rgba(120,200,255,.5)'; b.fillRect(x + 4 + (k % 3) * bw * 0.3, h * 0.72 - bh + 8 + Math.floor(k / 3) * bh * 0.14, bw * 0.15, bh * 0.06); } } }
      }
      palco.neon.forEach(([s0, cor], i) => { const x = i ? 0.75 : 0.22, y = i ? 0.24 : 0.3; b.save(); b.shadowColor = cor; b.shadowBlur = 16; b.strokeStyle = cor; b.lineWidth = 3; b.strokeRect(w * x - w * 0.075, h * y - h * 0.05, w * 0.15, h * 0.1); b.font = '900 ' + Math.round(h * 0.055) + 'px Inter, Arial'; b.fillStyle = cor; b.textAlign = 'center'; b.textBaseline = 'middle'; b.fillText(s0, w * x, h * y); b.restore(); });
      for (let i = 0; i < 40; i++) { const x = i * w / 38, y = h * 0.7 + (i % 2) * 4; b.fillStyle = 'rgba(8,6,14,.95)'; b.beginPath(); b.arc(x, y - h * 0.04, h * 0.022, 0, 7); b.fill(); b.fillRect(x - h * 0.025, y - h * 0.02, h * 0.05, h * 0.06); }
      b.fillStyle = lin(b, 0, h * 0.74, 0, h, palco.chao); b.fillRect(0, h * 0.74, w, h * 0.26);
      b.strokeStyle = 'rgba(255,255,255,.06)'; for (let i = 0; i < 12; i++) { b.beginPath(); b.moveTo(w / 2 + (i - 6) * w * 0.02, h * 0.74); b.lineTo(w / 2 + (i - 6) * w * 0.15, h); b.stroke(); }
      if (palco.chuva) { b.fillStyle = 'rgba(120,200,255,.12)'; for (let i = 0; i < 8; i++) { b.beginPath(); b.ellipse(w * hash(i, 9), h * (0.8 + hash(i, 8) * 0.16), w * 0.06, h * 0.012, 0, 0, 7); b.fill(); } }
    }), 0, 0);
    // plateia pulando e chuva
    for (let i = 0; i < 40; i += 3) { const pulo = Math.max(0, Math.sin(t * 6 + i)) * h * 0.012; c.fillStyle = 'rgba(8,6,14,.95)'; c.beginPath(); c.arc(i * w / 38, h * 0.66 - pulo, h * 0.02, 0, 7); c.fill(); c.fillRect(i * w / 38 - h * 0.006, h * 0.64 - pulo - h * 0.05, h * 0.012, h * 0.04); }
    if (palco.chuva) { c.strokeStyle = 'rgba(170,210,255,.35)'; c.lineWidth = 1; c.beginPath(); for (let i = 0; i < 70; i++) { const x = (hash(i, 1) * w + t * 60) % w, y = (hash(i, 2) * h + t * 900) % h; c.moveTo(x, y); c.lineTo(x - 3, y + 12); } c.stroke(); }
    // lance atual
    const luta = el >= 2 && !ko, seg = Math.floor(Math.max(0, el - 2) / 3.2), fr = (Math.max(0, el - 2) % 3.2) / 3.2;
    let tipo = luta ? Math.floor(hash(seg, nR + sh(opp)) * 6) : 0;
    const combo = recente(s, ['combo'], 3.2, t); if (combo && luta) tipo = 1;
    // vida: soma o dano dos lances já passados do round
    let v1 = 1, v2 = 1;
    for (let i = 0; i <= seg && luta; i++) { const tp = Math.floor(hash(i, nR + sh(opp)) * 6), f = i < seg ? 1 : fr; v1 -= SF_DANO[tp][0] * f; v2 -= SF_DANO[tp][1] * f; }
    v1 = Math.max(0.1, v1); v2 = Math.max(0.1, v2);
    if (ko) { const ganhou = ko.e.type !== 'round_lose'; if (ganhou) { v2 = 0; v1 = ko.e.type === 'perfect' ? 1 : Math.max(v1, 0.25); } else { v1 = 0; v2 = Math.max(v2, 0.25); } }
    // posições
    const gap = tipo === 0 ? 0.26 + Math.sin(fr * Math.PI * 2) * 0.04 : tipo === 1 ? 0.2 : tipo === 2 ? 0.2 : 0.3;
    let p1 = w * (0.5 - gap / 2), p2 = w * (0.5 + gap / 2), y1 = 0, y2 = 0;
    if (tipo === 4) { const a = Math.min(1, fr * 1.6); p1 = w * (0.36 + a * 0.16); y1 = -Math.sin(a * Math.PI) * h * 0.22; }
    if (tipo === 2) p1 -= w * 0.02 * Math.sin(fr * Math.PI * 6);
    const soco1 = tipo === 1 ? (fr * 6) % 1 : tipo === 3 && fr < 0.3 ? fr / 0.3 : 0;
    const soco2 = tipo === 2 ? (fr * 5) % 1 : tipo === 5 && fr < 0.3 ? fr / 0.3 : 0;
    const chute1 = tipo === 4 ? Math.min(1, fr * 1.6) * 0.5 + 0.25 : tipo === 1 && fr > 0.66 ? (fr - 0.66) * 3 : 0;
    const caido = (lado) => ko && ((lado === 2) === (ko.e.type !== 'round_lose')) ? Math.min(1, ko.d / 0.5) : 0;
    const sombra = (x) => { c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.ellipse(x, h * 0.9, w * 0.07, h * 0.025, 0, 0, 7); c.fill(); };
    const desenha = (x, y, L, d, soco, fx, chute, cai, tt) => {
      sombra(x); c.save();
      if (cai) { x -= d * w * 0.1 * cai; c.translate(x, h * 0.9); c.rotate(-d * cai * 1.45); c.translate(-x, -h * 0.9); }
      lutador(c, x, h * 0.9 + y, h / 300, L, d, tt, soco, fx, chute); c.restore();
    };
    desenha(p1, y1, look(), 1, soco1, '#d32f2f', chute1, caido(1), t);
    desenha(p2, y2, rival, -1, soco2, '#1e5bd8', 0, caido(2), t + 1.3);
    // faíscas de golpe e defesa
    const brilho = (x, y, r0, cor) => { c.fillStyle = cor; c.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, q = i % 2 ? r0 : r0 * 0.45; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, r0 * 0.3, 0, 7); c.fill(); };
    if (tipo === 1 && soco1 > 0.4 && soco1 < 0.7) brilho(p2 - w * 0.04, h * (0.5 + (seg % 2) * 0.08), h * 0.06, 'rgba(255,240,120,.9)');
    if (tipo === 2 && soco2 > 0.4 && soco2 < 0.7) brilho(p1 + w * 0.04, h * 0.48, h * 0.05, 'rgba(120,200,255,.85)');
    if (tipo === 4 && fr > 0.55 && fr < 0.75) brilho(p2 - w * 0.03, h * 0.42, h * 0.08, 'rgba(255,240,120,.9)');
    // bola de energia (seu especial ou do rival)
    if ((tipo === 3 || tipo === 5) && fr > 0.25) {
      const meu = tipo === 3, a = Math.min(1, (fr - 0.25) / 0.5), x0 = meu ? p1 + w * 0.06 : p2 - w * 0.06, x1 = meu ? p2 - w * 0.03 : p1 + w * 0.03;
      const bx = U.lerp(x0, x1, a), by = h * 0.47, cor = meu ? '120,200,255' : '255,120,60';
      if (a < 1) { c.fillStyle = 'rgba(' + cor + ',.25)'; c.beginPath(); c.ellipse(bx - (meu ? 1 : -1) * w * 0.04, by, w * 0.06, h * 0.03, 0, 0, 7); c.fill(); c.fillStyle = rad(c, bx, by, 2, h * 0.07, ['rgba(255,255,255,1)', 'rgba(' + cor + ',.9)', 'rgba(' + cor + ',0)']); c.beginPath(); c.arc(bx, by, h * 0.07, 0, 7); c.fill(); }
      else brilho(x1, by, h * 0.09, 'rgba(' + cor + ',.9)');
    }
    // contador de golpes
    if (tipo === 1 && luta) txt(c, Math.min(9, 2 + Math.floor(fr * 6)) + ' HITS', w * 0.06, h * 0.36, Math.round(h * 0.06), '#ffd34d', 'left', 900, 'Inter, Arial');
    if (combo && luta) txt(c, 'COMBO! 40%', w * 0.06, h * 0.43, Math.round(h * 0.04), '#ff7a3a', 'left', 900, 'Inter, Arial');
    if (tipo === 2 && luta) txt(c, 'DEFESA', p1, h * 0.3, Math.round(h * 0.035), '#7cd0ff', 'center', 900, 'Inter, Arial');
    // barras de vida, tempo e especial
    const bw = w * 0.38, bh = h * 0.045, y = h * 0.06;
    c.fillStyle = '#111'; c.fillRect(w * 0.05 - 2, y - 2, bw + 4, bh + 4); c.fillRect(w * 0.57 - 2, y - 2, bw + 4, bh + 4);
    c.fillStyle = '#5a0a0a'; c.fillRect(w * 0.05, y, bw, bh); c.fillRect(w * 0.57, y, bw, bh);
    const vc = v => v < 0.3 ? ['#ff6a4d', '#d82a1a'] : ['#ffe14d', '#ffb000'];
    c.fillStyle = lin(c, 0, y, 0, y + bh, vc(v1)); c.fillRect(w * 0.05 + bw * (1 - v1), y, bw * v1, bh);
    c.fillStyle = lin(c, 0, y, 0, y + bh, vc(v2)); c.fillRect(w * 0.57, y, bw * v2, bh);
    const sp1 = Math.min(1, Math.max(0, el) * 0.04 + r[1] * 0.3) % 1.001, sp2 = Math.min(1, Math.max(0, el) * 0.035 + r[0] * 0.3) % 1.001;
    c.fillStyle = '#3ac8ff'; c.fillRect(w * 0.05, y + bh + 4, bw * 0.6 * sp1, h * 0.012); c.fillRect(w * 0.95 - bw * 0.6 * sp2, y + bh + 4, bw * 0.6 * sp2, h * 0.012);
    const tempo = Math.max(0, 99 - Math.floor(Math.max(0, el - 2) * 1.4));
    txt(c, String(tempo).padStart(2, '0'), w / 2, y + bh / 2 + 2, Math.round(h * 0.07), tempo < 15 ? '#ff6a4d' : '#fff', 'center', 900, 'Inter, Arial');
    txt(c, (SL.G ? SL.G.player.name : 'VOCÊ').toUpperCase().slice(0, 10), w * 0.05, y + bh + h * 0.045, Math.round(h * 0.03), '#fff', 'left', 900, 'Inter, Arial');
    txt(c, String(opp).toUpperCase().slice(0, 14), w * 0.95, y + bh + h * 0.045, Math.round(h * 0.03), '#fff', 'right', 900, 'Inter, Arial');
    for (let i = 0; i < 2; i++) { c.fillStyle = i < r[0] ? '#ffd34d' : 'rgba(255,255,255,.25)'; c.beginPath(); c.arc(w * 0.43 - i * 12, y + bh + h * 0.045, 4, 0, 7); c.fill(); c.fillStyle = i < r[1] ? '#ffd34d' : 'rgba(255,255,255,.25)'; c.beginPath(); c.arc(w * 0.57 + i * 12, y + bh + h * 0.045, 4, 0, 7); c.fill(); }
    // abertura do round, K.O. e fim da luta
    if (!ko && el >= 0 && el < 2) {
      const final = r[0] === 1 && r[1] === 1;
      if (el < 1.2) faixa(c, w, h, el / 1.2, final ? 'FINAL ROUND' : 'ROUND ' + nR, nR === 1 ? 'contra ' + opp : null, '#ffd34d');
      else faixa(c, w, h, (el - 1.2) / 0.8, 'FIGHT!', null, '#ff4d4d');
    }
    if (ko) {
      if (ko.d < 0.25) { c.fillStyle = 'rgba(255,255,255,' + (0.6 - ko.d * 2.4) + ')'; c.fillRect(0, 0, w, h); }
      faixa(c, w, h, ko.k, 'K.O.', ko.e.type === 'perfect' ? 'PERFECT' : ko.e.type === 'round_win' ? 'Round seu' : 'Round do ' + opp, ko.e.type === 'round_lose' ? '#ff4d4d' : '#ffd34d');
    }
    if (fim && fim.d > 1.2) faixa(c, w, h, (fim.d - 1.2) / 2.4, fim.e.type === 'win' ? 'VOCÊ VENCEU' : 'VOCÊ PERDEU', null, fim.e.type === 'win' ? '#7CFC9A' : '#ff4d4d', h * 0.62);
  };

  // =================== League of Legends: rota, luta em equipe, torre e dragão ===================
  const campeao = (c, x, y, cor, t, i, vida, morto) => {
    if (morto) { c.fillStyle = 'rgba(60,60,70,.6)'; c.beginPath(); c.ellipse(x, y, 9, 4, 0, 0, 7); c.fill(); return; }
    const b = Math.sin(t * 7 + i) * 1.2;
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x, y + 5, 10, 4, 0, 0, 7); c.fill();
    c.strokeStyle = cor; c.lineWidth = 1.5; c.beginPath(); c.ellipse(x, y + 4, 12, 5, 0, 0, 7); c.stroke();
    const roupa = ['#6a3ad8', '#d8a23a', '#3ab07a', '#c84a6a', '#4a8ad8'][i % 5];
    c.fillStyle = U.shade(roupa, -0.25); c.beginPath(); c.moveTo(x - 7, y + 3); c.lineTo(x - 5, y - 10 + b); c.lineTo(x + 5, y - 10 + b); c.lineTo(x + 7, y + 3); c.fill();
    c.fillStyle = roupa; c.beginPath(); c.ellipse(x, y - 9 + b, 6, 7, 0, 0, 7); c.fill();
    c.fillStyle = ['#f0c8a0', '#c28a5e', '#8ab0d8', '#e0b088'][i % 4]; c.beginPath(); c.arc(x, y - 18 + b, 4.5, 0, 7); c.fill();
    c.strokeStyle = '#ddd'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 5, y - 10 + b); c.lineTo(x + 12, y - 20 + b + Math.sin(t * 9 + i) * 3); c.stroke();
    c.fillStyle = '#111'; c.fillRect(x - 13, y - 30, 26, 4); c.fillStyle = cor === '#4c8dff' ? '#3ad15a' : '#e84a4a'; c.fillRect(x - 12, y - 29, 24 * U.clamp(vida, 0, 1), 2);
  };
  const torre = (c, x, y, cor, s0, vida, t) => {
    if (vida <= 0) { c.fillStyle = '#4a4a50'; for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(x + (hash(i, 1) - 0.5) * s0, y + (hash(i, 2) - 0.5) * s0 * 0.4, s0 * (0.08 + hash(i, 3) * 0.1), 0, 7); c.fill(); } return; }
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x + 6, y + 4, s0 * 0.5, s0 * 0.2, 0, 0, 7); c.fill();
    c.fillStyle = '#6a6f7c'; c.beginPath(); c.moveTo(x - s0 * 0.32, y); c.lineTo(x - s0 * 0.2, y - s0 * 1.1); c.lineTo(x + s0 * 0.2, y - s0 * 1.1); c.lineTo(x + s0 * 0.32, y); c.closePath(); c.fill();
    c.fillStyle = '#8a8f9c'; c.fillRect(x - s0 * 0.2, y - s0 * 1.1, s0 * 0.14, s0 * 1.1);
    c.fillStyle = '#c8aa6e'; c.fillRect(x - s0 * 0.3, y - s0 * 1.18, s0 * 0.6, s0 * 0.1);
    const g = 0.7 + Math.sin(t * 3) * 0.2; c.fillStyle = rad(c, x, y - s0 * 1.35, 2, s0 * 0.35, [cor, U.rgba(cor, 0.4 * g), U.rgba(cor, 0)]); c.beginPath(); c.arc(x, y - s0 * 1.35, s0 * 0.35, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x, y - s0 * 1.5); c.lineTo(x + s0 * 0.08, y - s0 * 1.35); c.lineTo(x, y - s0 * 1.2); c.lineTo(x - s0 * 0.08, y - s0 * 1.35); c.fill();
    c.fillStyle = '#111'; c.fillRect(x - s0 * 0.4, y - s0 * 1.7, s0 * 0.8, 5); c.fillStyle = cor; c.fillRect(x - s0 * 0.4 + 1, y - s0 * 1.7 + 1, (s0 * 0.8 - 2) * vida, 3);
  };
  const MOBA_CENAS = ['rota', 'luta', 'torre', 'dragao', 'rota', 'luta'];
  G.moba = (c, w, h, s, t) => {
    const ev = recente(s, ['team_win', 'team_lose', 'objetivo', 'epic', 'vitoria', 'lose'], 9, t);
    const abate = recente(s, ['abate'], 2.6, t), morte = recente(s, ['morte'], 5, t);
    const seg = Math.floor(t / 14), fr = (t % 14) / 14;
    let cena = MOBA_CENAS[Math.floor(hash(seg, 41) * MOBA_CENAS.length)];
    if (ev) cena = { team_win: 'luta', team_lose: 'luta', objetivo: 'dragao', epic: 'barao', vitoria: 'nexo', lose: 'nexo' }[ev.e.type];
    const k = ev ? ev.k : fr;
    if (cena === 'dragao' || cena === 'barao') {
      c.drawImage(fundo('lol_rio', w, h, (b, w, h) => {
        b.fillStyle = '#24402a'; b.fillRect(0, 0, w, h);
        for (let i = 0; i < 700; i++) { b.fillStyle = 'rgba(' + (hash(i, 1) > 0.5 ? '70,110,50' : '30,60,30') + ',.5)'; b.fillRect(hash(i, 2) * w, hash(i, 3) * h, 3, 3); }
        b.fillStyle = '#2f5f7f'; b.beginPath(); b.ellipse(w * 0.5, h * 0.55, w * 0.34, h * 0.32, 0, 0, 7); b.fill();
        b.fillStyle = 'rgba(140,210,230,.18)'; b.beginPath(); b.ellipse(w * 0.5, h * 0.55, w * 0.28, h * 0.25, 0, 0, 7); b.fill();
        b.strokeStyle = '#4a4a48'; b.lineWidth = h * 0.05; b.beginPath(); b.ellipse(w * 0.5, h * 0.55, w * 0.36, h * 0.34, 0, 0.3, Math.PI * 2 - 0.3); b.stroke();
        b.strokeStyle = '#666'; b.lineWidth = 3; b.stroke();
      }), 0, 0);
      const barao = cena === 'barao', bx = w * 0.5 + Math.sin(t * 0.8) * w * 0.02, by = h * 0.5, vida = Math.max(0, 1 - k * 1.3);
      if (vida > 0) {
        const asa = Math.sin(t * 6) * 0.35, cor = barao ? '#7a3ab0' : '#c8502a';
        c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(bx, by + h * 0.14, w * 0.12, h * 0.05, 0, 0, 7); c.fill();
        if (!barao) [-1, 1].forEach(l => { c.fillStyle = U.shade(cor, -0.2); c.beginPath(); c.moveTo(bx + l * w * 0.03, by - h * 0.02); c.lineTo(bx + l * w * 0.16, by - h * (0.16 + asa * 0.1)); c.lineTo(bx + l * w * 0.12, by + h * 0.04); c.closePath(); c.fill(); });
        c.fillStyle = cor; c.beginPath(); c.ellipse(bx, by + h * 0.03, w * 0.06, h * 0.1, 0, 0, 7); c.fill();
        c.beginPath(); c.ellipse(bx, by - h * 0.1, w * 0.035, h * 0.06, 0, 0, 7); c.fill();
        c.fillStyle = '#ffe14d'; c.fillRect(bx - w * 0.016, by - h * 0.12, 4, 3); c.fillRect(bx + w * 0.01, by - h * 0.12, 4, 3);
        if (barao) { c.strokeStyle = '#a05ad8'; c.lineWidth = 5; for (let i = 0; i < 4; i++) { const a = i * 1.6 + Math.sin(t * 2 + i) * 0.3; c.beginPath(); c.moveTo(bx, by + h * 0.05); c.quadraticCurveTo(bx + Math.cos(a) * w * 0.1, by + Math.sin(a) * h * 0.1, bx + Math.cos(a) * w * 0.16, by + Math.sin(a) * h * 0.2); c.stroke(); } }
        if ((t * 0.7) % 1 < 0.35) { c.fillStyle = 'rgba(255,160,60,.7)'; c.beginPath(); c.moveTo(bx, by - h * 0.12); c.lineTo(bx - w * 0.18, by + h * 0.2); c.lineTo(bx - w * 0.08, by + h * 0.25); c.fill(); }
        c.fillStyle = '#111'; c.fillRect(w * 0.35, h * 0.15, w * 0.3, 8); c.fillStyle = barao ? '#a05ad8' : '#e8702a'; c.fillRect(w * 0.35 + 1, h * 0.15 + 1, (w * 0.3 - 2) * vida, 6);
        txt(c, barao ? 'Barão' : 'Dragão', w / 2, h * 0.125, Math.round(h * 0.03), '#fff', 'center', 800);
      }
      for (let i = 0; i < 4; i++) { const a = -0.9 + i * 0.6, x = bx + Math.cos(a + Math.PI / 2) * w * 0.2 * (i % 2 ? 1 : 0.85), y = by + h * 0.25 + Math.sin(i) * h * 0.04; campeao(c, x, y, '#4c8dff', t, i, 0.5 + hash(i, seg) * 0.5); if (vida > 0 && (t * 2 + i) % 1 < 0.4) { c.strokeStyle = 'rgba(160,230,255,.8)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y - 15); c.lineTo(bx, by); c.stroke(); } }
      A.sprite(c, look(), bx - w * 0.02, by + h * 0.33, h / 250, { walk: t * 5, dir: 'up' });
      if (vida <= 0) faixa(c, w, h, (k - 0.77) / 0.23 * 0.8 + 0.1, barao ? 'BARÃO ROUBADO!' : 'DRAGÃO ABATIDO', barao ? 'Seu time ganhou o poder do Barão' : '+1 dragão para o seu time', barao ? '#c88aff' : '#ffb04d');
    } else {
      c.drawImage(fundo('lol2', w, h, (b, w, h) => {
        b.fillStyle = '#2c4a2a'; b.fillRect(0, 0, w, h);
        for (let i = 0; i < 900; i++) { b.fillStyle = 'rgba(' + (hash(i, 1) > 0.5 ? '70,110,50' : '30,60,30') + ',.5)'; b.fillRect(hash(i, 2) * w, hash(i, 3) * h, 3, 3); }
        b.strokeStyle = '#2f6f8f'; b.lineWidth = h * 0.16; b.lineCap = 'round'; b.beginPath(); b.moveTo(-w * 0.1, h * 0.2); b.quadraticCurveTo(w * 0.45, h * 0.62, w * 1.1, h * 0.75); b.stroke();
        b.strokeStyle = 'rgba(140,210,230,.25)'; b.lineWidth = h * 0.1; b.stroke();
        b.strokeStyle = '#8d7a58'; b.lineWidth = h * 0.13; b.beginPath(); b.moveTo(-w * 0.05, h * 1.05); b.lineTo(w * 1.05, -h * 0.05); b.stroke(); b.strokeStyle = 'rgba(0,0,0,.12)'; b.setLineDash([6, 10]); b.stroke(); b.setLineDash([]);
        for (let i = 0; i < 22; i++) { const x = hash(i, 4) * w, y = hash(i, 5) * h; if (Math.abs((x / w) + (y / h) - 1) < 0.18) continue; b.fillStyle = i % 3 ? '#1e3a1e' : '#4a4a48'; b.beginPath(); b.arc(x, y, h * (0.03 + hash(i, 6) * 0.04), 0, 7); b.fill(); b.fillStyle = i % 3 ? '#2d522a' : '#666'; b.beginPath(); b.arc(x - 3, y - 3, h * 0.02, 0, 7); b.fill(); }
      }), 0, 0);
    }
    if (cena === 'rota') {
      const meio = 0.5 + Math.sin(t * 0.1) * 0.08;
      const tropa = (x, y, cor) => { c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(x, y + 3, 5, 2, 0, 0, 7); c.fill(); c.fillStyle = cor; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); };
      for (let i = 0; i < 6; i++) { const p = meio - 0.06 - i * 0.025 + Math.sin(t * 2 + i) * 0.005; tropa(w * p, h * (1 - p) + (i % 2 ? 6 : -6), '#4c8dff'); const q = meio + 0.06 + i * 0.025; tropa(w * q, h * (1 - q) + (i % 2 ? 6 : -6), '#ff5a5a'); }
      const cx = w * (meio - 0.08), cy = h * (1 - meio + 0.08);
      const tiro = (t * 1.3) % 1; c.fillStyle = 'rgba(160,230,255,.9)'; c.beginPath(); c.arc(U.lerp(cx, w * (meio + 0.08), tiro), U.lerp(cy - 8, h * (1 - meio - 0.08), tiro), 5, 0, 7); c.fill();
      campeao(c, w * (meio + 0.16), h * (1 - meio - 0.16), '#ff5a5a', t, 3, 0.6);
      A.sprite(c, look(), cx, cy + 6, h / 250, { walk: t * 5, dir: 'right' });
    }
    if (cena === 'luta') {
      // 4 contra 4 no rio: cada um some quando a vida acaba; quem ganhou depende do acontecimento
      const ganhou = ev ? ev.e.type === 'team_win' : hash(seg, 3) > 0.45;
      for (let i = 0; i < 4; i++) {
        const fim = 0.35 + hash(i, seg + 7) * 0.55, aliadoCai = !ganhou ? fim : (i === 3 ? fim + 0.2 : 9), inimigoCai = ganhou ? fim : (i === 2 ? fim + 0.25 : 9);
        const ax = w * (0.3 + i * 0.05 + Math.sin(t * 1.3 + i) * 0.015), ay = h * (0.5 + (i - 1.5) * 0.1), ix = w * (0.62 + i * 0.04 + Math.cos(t * 1.1 + i) * 0.015), iy = h * (0.44 + (i - 1.5) * 0.1);
        const am = k > aliadoCai, im = k > inimigoCai;
        if (i === 0) { if (!am) { c.strokeStyle = '#4ce0ff'; c.lineWidth = 2; c.beginPath(); c.ellipse(ax, ay + 5, 14, 6, 0, 0, 7); c.stroke(); A.sprite(c, look(), ax, ay + 6, h / 250, { walk: t * 5, dir: 'right' }); } else campeao(c, ax, ay, '#4c8dff', t, i, 0, true); }
        else campeao(c, ax, ay, '#4c8dff', t, i, 1 - k / aliadoCai, am);
        campeao(c, ix, iy, '#ff5a5a', t, i + 2, 1 - k / inimigoCai, im);
        if (!am && !im && (t * 1.7 + i * 0.3) % 1 < 0.5) { const f = (t * 1.7 + i * 0.3) % 1 * 2; c.fillStyle = i % 2 ? 'rgba(160,230,255,.9)' : 'rgba(255,200,90,.9)'; c.beginPath(); c.arc(U.lerp(ax, ix, f), U.lerp(ay - 10, iy - 10, f), 4, 0, 7); c.fill(); }
        if (!im && (t * 1.3 + i * 0.4) % 1 < 0.4) { const f = (t * 1.3 + i * 0.4) % 1 * 2.5; c.fillStyle = 'rgba(255,90,90,.85)'; c.beginPath(); c.arc(U.lerp(ix, ax, f), U.lerp(iy - 10, ay - 10, f), 3.5, 0, 7); c.fill(); }
      }
      const pulso = (t * 0.9) % 1; c.strokeStyle = 'rgba(120,220,255,' + (1 - pulso) + ')'; c.lineWidth = 3; c.beginPath(); c.ellipse(w * 0.5, h * 0.48, h * 0.3 * pulso, h * 0.16 * pulso, 0, 0, 7); c.stroke();
      if (ev && ev.k > 0.7) faixa(c, w, h, (ev.k - 0.7) / 0.3, ganhou ? 'ACE!' : 'TIME ABATIDO', ganhou ? 'Luta de equipe vencida' : 'Perdeu a luta de equipe', ganhou ? '#4ce0ff' : '#ff5a5a', h * 0.25);
    }
    if (cena === 'torre') {
      const vida = Math.max(0, 1 - k * 1.25), tx = w * 0.7, ty = h * 0.56;
      torre(c, tx, ty, '#d83a4a', h * 0.25, vida, t);
      for (let i = 0; i < 5; i++) { const p = 0.45 + i * 0.03 + Math.sin(t * 2 + i) * 0.005; c.fillStyle = '#4c8dff'; c.beginPath(); c.arc(w * (p + 0.12), h * (0.62 - i * 0.015) + (i % 2 ? 6 : -6), 4, 0, 7); c.fill(); }
      if (vida > 0 && (t * 1.2) % 1 < 0.5) { c.strokeStyle = 'rgba(255,90,90,.85)'; c.lineWidth = 3; c.beginPath(); c.moveTo(tx, ty - h * 0.38); c.lineTo(w * 0.58, h * 0.6); c.stroke(); }
      campeao(c, w * 0.5, h * 0.66, '#4c8dff', t, 1, 0.8); A.sprite(c, look(), w * 0.42, h * 0.7, h / 250, { walk: t * 5, dir: 'right' });
      if (vida > 0) { const f = (t * 1.5) % 1; c.fillStyle = 'rgba(160,230,255,.9)'; c.beginPath(); c.arc(U.lerp(w * 0.43, tx, f), U.lerp(h * 0.62, ty - h * 0.1, f), 4, 0, 7); c.fill(); }
      if (vida <= 0) faixa(c, w, h, (k - 0.8) / 0.2, 'TORRE DESTRUÍDA', 'Seu time derrubou uma torre', '#4ce0ff', h * 0.25);
    }
    if (cena === 'nexo') {
      const venceu = ev.e.type === 'vitoria', cor = venceu ? '#d83a4a' : '#3a7ad8';
      const r0 = h * 0.14 * (1 + Math.min(1, k * 3) * 0.6); c.fillStyle = rad(c, w / 2, h * 0.5, 2, r0 * 2, ['#fff', U.rgba(cor, 0.8), U.rgba(cor, 0)]); c.beginPath(); c.arc(w / 2, h * 0.5, r0 * 2, 0, 7); c.fill();
      for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, d = k * w * 0.3; c.fillStyle = '#8a8f9c'; c.fillRect(w / 2 + Math.cos(a) * d, h * 0.5 + Math.sin(a) * d * 0.6, 6, 6); }
      faixa(c, w, h, Math.min(0.5, k), venceu ? 'VITÓRIA' : 'DERROTA', null, venceu ? '#c8aa6e' : '#ff5a5a', h * 0.5);
    }
    // anúncio de abate e morte
    if (abate && cena !== 'nexo') { caixa(c, w * 0.3, h * 0.17, w * 0.4, h * 0.07, 6, 'rgba(10,20,40,.82)'); c.fillStyle = '#4c8dff'; c.fillRect(w * 0.3, h * 0.17, 4, h * 0.07); txt(c, 'VOCÊ ABATEU UM INIMIGO', w / 2, h * 0.205, Math.round(h * 0.032), '#fff', 'center', 900); }
    if (morte && cena !== 'nexo') { c.fillStyle = 'rgba(40,40,50,' + Math.min(0.55, morte.d * 2) + ')'; c.fillRect(0, 0, w, h); txt(c, 'VOCÊ FOI ABATIDO', w / 2, h * 0.36, Math.round(h * 0.06), '#ff5a5a', 'center', 900); txt(c, 'Renasce em ' + Math.max(1, Math.ceil(5 - morte.d)) + ' s', w / 2, h * 0.44, Math.round(h * 0.035), '#ddd', 'center', 700); }
    // HUD: placar, tempo, torres, habilidades e minimapa
    const fs = Math.round(h * 0.03), mins = (s ? s.t * 2 : 0) + Math.floor((t % 120) / 60), segs = Math.floor(t % 60);
    const torres = s ? [Math.min(11, Math.floor(s.t * 0.45 + Math.max(0, s.edge) * 0.4)), Math.min(11, Math.floor(s.t * 0.3 + Math.max(0, -s.edge) * 0.4))] : [0, 0];
    caixa(c, w / 2 - w * 0.2, 4, w * 0.4, h * 0.06, 5);
    txt(c, (s ? s.k : 0) + ' / ' + (s ? s.d : 0) + ' / ' + (s ? Math.round((s.k || 0) * 1.4) : 0), w / 2 - w * 0.08, 4 + h * 0.03, fs, '#fff', 'center', 800, 'JetBrains Mono, monospace');
    txt(c, 'Torres ' + torres[0] + ' x ' + torres[1], w / 2 + w * 0.05, 4 + h * 0.03, Math.round(fs * 0.85), '#c8aa6e', 'center', 800);
    txt(c, String(mins).padStart(2, '0') + ':' + String(segs).padStart(2, '0'), w / 2 + w * 0.16, 4 + h * 0.03, Math.round(fs * 0.85), '#fff', 'center', 700, 'JetBrains Mono, monospace');
    const sl = h * 0.09, bxx = w / 2 - (sl * 4 + 18) / 2, byy = h * 0.88;
    caixa(c, bxx - 10, byy - 8, sl * 4 + 38, sl + 16, 8, 'rgba(12,16,26,.85)');
    ['Q', 'W', 'E', 'R'].forEach((q, i) => {
      const x = bxx + i * (sl + 6), cd = ((t * 0.4 + i * 0.27) % 1);
      c.fillStyle = ['#2f7ad8', '#8a3ad8', '#3ab07a', '#d8a23a'][i]; rr(c, x, byy, sl, sl, 5); c.fill();
      c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(x + sl / 2, byy + sl / 2, sl * 0.25, 0, 7); c.fill();
      if (cd < 0.5) { c.fillStyle = 'rgba(0,0,0,.6)'; c.beginPath(); c.moveTo(x + sl / 2, byy + sl / 2); c.arc(x + sl / 2, byy + sl / 2, sl * 0.72, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - cd * 2)); c.closePath(); c.save(); c.clip(); c.fillRect(x, byy, sl, sl); c.restore(); }
      c.strokeStyle = '#c8aa6e'; c.lineWidth = 1.5; rr(c, x, byy, sl, sl, 5); c.stroke(); txt(c, q, x + 4, byy + sl - 6, Math.round(sl * 0.24), '#fff', 'left', 800);
    });
    const ms = h * 0.24, mx = w - ms - 6, my = h - ms - 6; c.fillStyle = '#1d2e1c'; c.fillRect(mx, my, ms, ms); c.strokeStyle = '#c8aa6e'; c.lineWidth = 2; c.strokeRect(mx, my, ms, ms);
    c.strokeStyle = '#8d7a58'; c.lineWidth = 3; c.beginPath(); c.moveTo(mx + 6, my + ms - 6); c.lineTo(mx + ms - 6, my + 6); c.moveTo(mx + 6, my + ms - 6); c.lineTo(mx + 6, my + 6); c.lineTo(mx + ms - 6, my + 6); c.moveTo(mx + 6, my + ms - 6); c.lineTo(mx + ms - 6, my + ms - 6); c.lineTo(mx + ms - 6, my + 6); c.stroke();
    c.fillStyle = '#4c8dff'; c.beginPath(); c.arc(mx + 10, my + ms - 10, 6, 0, 7); c.fill(); c.fillStyle = '#ff5a5a'; c.beginPath(); c.arc(mx + ms - 10, my + 10, 6, 0, 7); c.fill();
    const pos = { rota: [0.5, 0.5], luta: [0.45, 0.55], torre: [0.62, 0.38], dragao: [0.62, 0.68], barao: [0.38, 0.32], nexo: [0.85, 0.15] }[cena] || [0.5, 0.5];
    c.fillStyle = '#4ce0ff'; c.beginPath(); c.arc(mx + ms * pos[0], my + ms * pos[1], 3.5, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1; c.strokeRect(mx + ms * pos[0] - 14, my + ms * pos[1] - 10, 28, 20);
  };

  // =================== Stardew Valley: estações, chuva/neve, dia e noite e tarefas diferentes ===================
  const ESTACOES = [
    { nome: 'Primavera', grama: ['#76b84a', '#6dae43'], folha: ['#2f7a34', '#44983f'], flor: '#ff8ac8', lago: '#3a8ad8' },
    { nome: 'Verão', grama: ['#6cc040', '#62b438'], folha: ['#2a8a30', '#3ea840'], flor: '#ffd34d', lago: '#2f9ae0' },
    { nome: 'Outono', grama: ['#b0a048', '#a4923e'], folha: ['#c8601e', '#e08a2a'], flor: '#d84a2a', lago: '#3a7ab8' },
    { nome: 'Inverno', grama: ['#eef4f8', '#e2ecf2'], folha: ['#e8f0f6', '#ffffff'], flor: null, lago: '#a8d0e8' },
  ];
  const SDV_TAREFAS = ['regar', 'colher', 'pescar', 'animais'];
  G.fazenda = (c, w, h, s, t) => {
    const T = h / 11, dia = s ? s.dayN : 1, est = Math.floor((dia - 1) / 28) % 4, E = ESTACOES[est], dEst = ((dia - 1) % 28) + 1;
    const chuva = est !== 3 && hash(dia, 11) < 0.28, neve = est === 3 && hash(dia, 12) < 0.55;
    const hora = 6 + (t / 3) % 20;   // 1 hora do jogo a cada 3 s
    c.imageSmoothingEnabled = false;
    c.drawImage(fundo('sdv2_' + est, w, h, (b, w, h) => {
      for (let x = 0; x < w / T + 1; x++) for (let y = 0; y < 12; y++) { b.fillStyle = hash(x, y) > 0.5 ? E.grama[0] : E.grama[1]; b.fillRect(x * T, y * T, T, T); if (hash(x + 3, y) > 0.8) { b.fillStyle = est === 3 ? '#d4e0ea' : U.shade(E.grama[0], 0.15); b.fillRect(x * T + T * 0.3, y * T + T * 0.4, T * 0.1, T * 0.25); b.fillRect(x * T + T * 0.45, y * T + T * 0.3, T * 0.1, T * 0.35); } if (E.flor && hash(x + 9, y) > 0.93) { b.fillStyle = E.flor; b.fillRect(x * T + T * 0.6, y * T + T * 0.6, T * 0.16, T * 0.16); } }
      b.fillStyle = est === 3 ? '#f4f8fb' : '#d8c890'; b.beginPath(); b.ellipse(w * 0.12, h * 0.82, T * 2.6, T * 1.6, 0, 0, 7); b.fill(); b.fillStyle = E.lago; b.beginPath(); b.ellipse(w * 0.12, h * 0.82, T * 2.3, T * 1.3, 0, 0, 7); b.fill(); b.fillStyle = 'rgba(255,255,255,.35)'; b.fillRect(w * 0.08, h * 0.78, T, 2); b.fillRect(w * 0.14, h * 0.85, T * 0.7, 2);
      const hx = w * 0.62, hy = T * 0.6; b.fillStyle = '#c8a070'; b.fillRect(hx, hy + T * 1.2, T * 4, T * 2.2); for (let i = 0; i < 6; i++) { b.fillStyle = 'rgba(0,0,0,.08)'; b.fillRect(hx, hy + T * 1.2 + i * T * 0.37, T * 4, 2); }
      b.fillStyle = est === 3 ? '#f4f8fb' : '#a03a2a'; b.beginPath(); b.moveTo(hx - T * 0.3, hy + T * 1.3); b.lineTo(hx + T * 2, hy); b.lineTo(hx + T * 4.3, hy + T * 1.3); b.fill(); if (est !== 3) { b.fillStyle = '#7a2a1e'; for (let i = 0; i < 5; i++) b.fillRect(hx + i * T * 0.85, hy + T * 0.6 + (i % 2) * 4, T * 0.7, 3); }
      b.fillStyle = '#5a3a22'; b.fillRect(hx + T * 1.6, hy + T * 2.3, T * 0.8, T * 1.1);
      // celeiro
      const cx0 = w * 0.84, cy0 = T * 5.6; b.fillStyle = '#b8402a'; b.fillRect(cx0, cy0, T * 2.6, T * 1.8); b.fillStyle = est === 3 ? '#f4f8fb' : '#6a2a1e'; b.beginPath(); b.moveTo(cx0 - T * 0.2, cy0); b.lineTo(cx0 + T * 1.3, cy0 - T * 0.9); b.lineTo(cx0 + T * 2.8, cy0); b.fill(); b.fillStyle = '#f0e0c0'; b.fillRect(cx0 + T * 0.9, cy0 + T * 0.7, T * 0.8, T * 1.1); b.strokeStyle = '#b8402a'; b.lineWidth = 2; b.beginPath(); b.moveTo(cx0 + T * 0.9, cy0 + T * 0.7); b.lineTo(cx0 + T * 1.7, cy0 + T * 1.8); b.moveTo(cx0 + T * 1.7, cy0 + T * 0.7); b.lineTo(cx0 + T * 0.9, cy0 + T * 1.8); b.stroke();
      b.fillStyle = '#a07a4a'; for (let x = 0; x < 11; x++) { b.fillRect(w * 0.28 + x * T * 1.05, T * 3.8, T * 0.18, T * 0.6); } b.fillRect(w * 0.28, T * 3.95, T * 10.6, T * 0.1); b.fillRect(w * 0.28, T * 4.2, T * 10.6, T * 0.1);
      [[0.93, 0.42], [0.03, 0.2], [0.5, 0.12]].forEach(([x, y]) => { b.fillStyle = 'rgba(0,0,0,.2)'; b.beginPath(); b.ellipse(w * x + 4, h * y + T, T * 1.1, T * 0.4, 0, 0, 7); b.fill(); b.fillStyle = '#5a3a22'; b.fillRect(w * x - T * 0.15, h * y, T * 0.3, T); if (est === 3) { b.strokeStyle = '#5a3a22'; b.lineWidth = 3; b.beginPath(); b.moveTo(w * x, h * y); b.lineTo(w * x - T * 0.7, h * y - T); b.moveTo(w * x, h * y); b.lineTo(w * x + T * 0.6, h * y - T * 1.1); b.stroke(); b.fillStyle = '#fff'; b.fillRect(w * x - T * 0.8, h * y - T * 1.05, T * 0.3, T * 0.12); } else { b.fillStyle = E.folha[0]; b.beginPath(); b.arc(w * x, h * y - T * 0.2, T * 1.1, 0, 7); b.fill(); b.fillStyle = E.folha[1]; b.beginPath(); b.arc(w * x - T * 0.3, h * y - T * 0.5, T * 0.55, 0, 7); b.fill(); } });
    }), 0, 0);
    // canteiro (no inverno fica coberto de neve, sem plantas)
    const ev = recente(s, ['colheita', 'festival', 'animal'], 6, t);
    const seg = Math.floor(t / 12), fr = (t % 12) / 12, tarefa = ev && ev.e.type === 'colheita' ? 'colher' : ev && ev.e.type === 'animal' ? 'animais' : SDV_TAREFAS[Math.floor(hash(seg, dia) * 4)];
    for (let r = 0; r < 4; r++) for (let col = 0; col < 9; col++) {
      const x = w * 0.3 + col * T * 1.05, y = T * 5 + r * T * 1.05;
      if (est === 3) { c.fillStyle = '#dfe8ee'; c.fillRect(x, y, T, T); c.fillStyle = '#c8d4dc'; c.fillRect(x + 2, y + T * 0.45, T - 4, 2); continue; }
      c.fillStyle = chuva ? '#6a4228' : '#8a5a34'; c.fillRect(x, y, T, T); c.fillStyle = '#7a4e2c'; c.fillRect(x + 2, y + T * 0.45, T - 4, 2);
      const colhido = tarefa === 'colher' && col < Math.floor(fr * 10) && r === 1;
      const fase = colhido ? 0 : (col + r + dia) % 5, cx = x + T / 2, cy = y + T * 0.6 + Math.sin(t * 1.5 + col) * 0.6;
      if (fase >= 1) { c.fillStyle = est === 2 ? '#8a9a3a' : '#4ea83a'; c.fillRect(cx - 1, cy - T * 0.15 * fase, 2, T * 0.15 * fase); c.fillRect(cx - T * 0.18, cy - T * 0.12 * fase, T * 0.18, T * 0.08); c.fillRect(cx, cy - T * 0.16 * fase, T * 0.18, T * 0.08); }
      if (fase === 4) { c.fillStyle = [['#ff6a3a', '#ffd34d'], ['#ffd34d', '#ff4a6a'], ['#ff8a1a', '#c84a2a']][est][(col + r) % 2]; c.beginPath(); c.arc(cx, cy - T * 0.55, T * 0.17, 0, 7); c.fill(); }
      if (chuva || (tarefa === 'regar' && r === 1 && col < fr * 10)) { c.fillStyle = 'rgba(40,90,200,.22)'; c.fillRect(x, y, T, T); }
    }
    // animais perto do celeiro
    const vaca = (x, y, k0) => { c.fillStyle = '#fff'; c.fillRect(x, y, T * 0.9 * k0, T * 0.55 * k0); c.fillStyle = '#3a2a22'; c.fillRect(x + T * 0.2 * k0, y + T * 0.1 * k0, T * 0.25 * k0, T * 0.2 * k0); c.fillStyle = '#fff'; c.fillRect(x + T * 0.85 * k0, y - T * 0.12 * k0, T * 0.32 * k0, T * 0.32 * k0); c.fillStyle = '#3a2a22'; c.fillRect(x + T * 0.1 * k0, y + T * 0.55 * k0, T * 0.1, T * 0.2); c.fillRect(x + T * 0.7 * k0, y + T * 0.55 * k0, T * 0.1, T * 0.2); c.fillStyle = '#ffb0b0'; c.fillRect(x + T * 1.05 * k0, y + T * 0.05 * k0, T * 0.12 * k0, T * 0.12 * k0); };
    vaca(w * 0.86 + Math.sin(t * 0.3) * T * 0.5, T * 8.3, 1);
    if (ev && ev.e.type === 'animal') { vaca(w * 0.86 - T * 1.2, T * 8.9, 0.6); const hy = T * 8.2 - ((t * 20) % 20); c.fillStyle = '#ff4a6a'; c.fillRect(w * 0.86 - T, hy, 6, 5); c.fillRect(w * 0.86 - T + 7, hy, 6, 5); c.fillRect(w * 0.86 - T + 2, hy + 4, 9, 4); }
    const gx = w * (0.62 + Math.sin(t * 0.4) * 0.06), gy = h * 0.86; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(gx, gy, T * 0.3, T * 0.22, 0, 0, 7); c.fill(); c.fillStyle = '#e03030'; c.fillRect(gx + T * 0.15 * Math.sign(Math.cos(t * 0.4) || 1), gy - T * 0.28, T * 0.08, T * 0.08);
    // personagem fazendo a tarefa
    let px, py, dir;
    if (tarefa === 'pescar') { px = w * 0.12 + T * 2.7; py = h * 0.84; dir = 'left'; }
    else if (tarefa === 'animais') { px = w * 0.82 + Math.sin(t * 0.5) * T; py = T * 8.6; dir = 'right'; }
    else { px = w * 0.3 + Math.min(8.5, fr * 10) * T * 1.05; py = T * 5.9; dir = 'right'; }
    A.sprite(c, look(), px, py, h / 150, { walk: tarefa === 'pescar' ? 0 : t * 5, dir });
    if (tarefa === 'regar' && !chuva && est !== 3) { c.fillStyle = 'rgba(120,180,255,.7)'; for (let i = 0; i < 4; i++) c.fillRect(px + T * 0.5 + i * 3, py + ((t * 40 + i * 7) % 12), 2, 3); }
    if (tarefa === 'pescar') {
      const fisga = fr > 0.6 && fr < 0.8, bx = w * 0.13 + Math.sin(t) * 2, by = h * 0.8 + (fisga ? Math.sin(t * 30) * 2 : 0);
      c.strokeStyle = '#5a3a22'; c.lineWidth = 2; c.beginPath(); c.moveTo(px - T * 0.2, py - T * 0.8); c.lineTo(px - T * 1.4, py - T * 1.8); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1; c.beginPath(); c.moveTo(px - T * 1.4, py - T * 1.8); c.quadraticCurveTo(bx + T, by - T, bx, by); c.stroke();
      c.fillStyle = '#e03030'; c.fillRect(bx - 3, by - 3, 6, 4); c.fillStyle = '#fff'; c.fillRect(bx - 3, by + 1, 6, 2);
      if (fisga) txt(c, '!', px, py - T * 2.2, Math.round(T * 0.9), '#ffd34d', 'center', 900);
      if (fr >= 0.8) { c.fillStyle = '#5a9ad8'; c.beginPath(); c.ellipse(px, py - T * 2 - (fr - 0.8) * T * 3, T * 0.4, T * 0.18, 0, 0, 7); c.fill(); }
    }
    if (ev && ev.e.type === 'colheita') for (let i = 0; i < 3; i++) { const k0 = (ev.d * 1.3 + i * 0.3) % 1; c.fillStyle = '#ff8a1a'; c.beginPath(); c.arc(px + (i - 1) * T * 0.6, py - T * 1.2 - k0 * T * 1.5, T * 0.22, 0, 7); c.fill(); }
    if (ev && ev.e.type === 'festival') { c.strokeStyle = '#5a3a22'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, T * 0.4); c.quadraticCurveTo(w / 2, T * 1.4, w, T * 0.4); c.stroke(); for (let i = 1; i < 18; i++) { const x = i * w / 18, y = T * 0.4 + Math.sin(i / 18 * Math.PI) * T * 0.75; c.fillStyle = ['#ff4a6a', '#ffd34d', '#4ab0ff', '#7ad04a'][i % 4]; c.beginPath(); c.moveTo(x - 5, y); c.lineTo(x + 5, y); c.lineTo(x, y + 10); c.fill(); } }
    // tempo: chuva, neve, fim de tarde e noite
    c.imageSmoothingEnabled = true;
    if (chuva) { c.fillStyle = 'rgba(30,40,70,.22)'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(180,210,255,.55)'; c.lineWidth = 1.5; c.beginPath(); for (let i = 0; i < 90; i++) { const x = (hash(i, 1) * w + t * 40) % w, y = (hash(i, 2) * h + t * 500) % h; c.moveTo(x, y); c.lineTo(x - 3, y + 9); } c.stroke(); }
    if (neve) { c.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 70; i++) { const x = (hash(i, 3) * w + Math.sin(t + i) * 8) % w, y = (hash(i, 4) * h + t * 30) % h; c.fillRect(x, y, 3, 3); } }
    if (hora > 17) { const n = U.clamp((hora - 17) / 4, 0, 1); c.fillStyle = 'rgba(' + Math.round(U.lerp(255, 20, n)) + ',' + Math.round(U.lerp(140, 30, n)) + ',' + Math.round(U.lerp(60, 90, n)) + ',' + (0.12 + n * 0.38) + ')'; c.fillRect(0, 0, w, h);
      if (n > 0.4) { const hx = w * 0.62, hy = T * 0.6; c.fillStyle = 'rgba(255,220,120,.9)'; c.fillRect(hx + T * 0.4, hy + T * 1.8, T * 0.8, T * 0.6); c.fillRect(hx + T * 2.8, hy + T * 1.8, T * 0.8, T * 0.6); c.fillStyle = rad(c, hx + T * 2, hy + T * 2.4, 2, T * 3, ['rgba(255,210,120,.25)', 'rgba(255,210,120,0)']); c.fillRect(hx - T, hy, T * 6, T * 5); } }
    // HUD: data com estação, hora, ouro, energia e ferramentas
    const fs = Math.round(h * 0.03), bx = w - w * 0.22 - 8;
    c.fillStyle = '#f6d9a0'; rr(c, bx, 8, w * 0.22, h * 0.2, 6); c.fill(); c.strokeStyle = '#8a5a2a'; c.lineWidth = 3; rr(c, bx, 8, w * 0.22, h * 0.2, 6); c.stroke();
    txt(c, E.nome + ' ' + dEst, bx + w * 0.11, 8 + h * 0.045, fs, '#5a3418', 'center', 800);
    const hh = Math.floor(hora), mm = Math.floor((hora % 1) * 6) * 10;
    txt(c, (chuva ? 'Chuva · ' : neve ? 'Neve · ' : '') + String(hh > 23 ? hh - 24 : hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'), bx + w * 0.11, 8 + h * 0.095, fs, '#5a3418', 'center', 800, 'JetBrains Mono, monospace');
    c.fillStyle = '#fff4dc'; c.fillRect(bx + 6, 8 + h * 0.13, w * 0.22 - 12, h * 0.055); txt(c, String(s ? s.gold : 0) + ' g', bx + w * 0.22 - 12, 8 + h * 0.158, fs, '#5a3418', 'right', 800, 'JetBrains Mono, monospace');
    const ew = h * 0.04, eh = h * 0.3, en = U.clamp(1 - (hora - 6) / 22, 0.15, 1); c.fillStyle = '#8a5a2a'; rr(c, w - ew - 10, h - eh - 10, ew, eh, 4); c.fill(); c.fillStyle = en < 0.35 ? '#e8a03a' : '#3ad15a'; c.fillRect(w - ew - 7, h - 13 - (eh - 6) * en, ew - 6, (eh - 6) * en);
    const sl = h * 0.08, tx = w / 2 - sl * 5, sel = { regar: 2, colher: 4, pescar: 6, animais: 8 }[tarefa]; c.fillStyle = '#f6d9a0'; rr(c, tx - 4, h - sl - 12, sl * 10 + 8, sl + 8, 5); c.fill();
    for (let i = 0; i < 10; i++) { c.fillStyle = '#e8c48a'; c.fillRect(tx + i * sl + 2, h - sl - 8, sl - 4, sl - 4); if (i === sel) { c.strokeStyle = '#e03030'; c.lineWidth = 2; c.strokeRect(tx + i * sl + 1, h - sl - 9, sl - 2, sl - 2); } c.fillStyle = ['#8a8f9c', '#a07a4a', '#3a8ad8', '#5a8ad8', '#c84a2a', '#4ea83a', '#b08a5a', '#ff6a3a', '#ffd34d', '#fff'][i]; c.fillRect(tx + i * sl + sl * 0.3, h - sl - 8 + sl * 0.25, sl * 0.36, sl * 0.4); }
    if (ev && ev.e.type === 'festival') faixa(c, w, h, ev.k, 'Festival da Colheita', 'Todo mundo da vila na praça', '#ffd34d', h * 0.34);
  };

  // =================== Resident Evil: salas diferentes, zumbis, portas, itens e sustos ===================
  const SALAS = {
    corredor: { parede: ['#4a3c2e', '#3f3327'], chao: '#2a211b', teto: '#211a15', risca: 'listra', luz: 'lanterna' },
    porao: { parede: ['#3a3e36', '#33372f'], chao: '#24261f', teto: '#1a1c17', risca: 'pedra', luz: 'lampada' },
    enfermaria: { parede: ['#7a8a80', '#6c7c72'], chao: '#4a5048', teto: '#3a403a', risca: 'azulejo', luz: 'tubo' },
  };
  const NOMES_SALA = { corredor: 'Ala leste · corredor', porao: 'Porão da mansão', enfermaria: 'Enfermaria abandonada' };
  const sala = (b, w, h, S) => {
    const vx = w / 2, vy = h * 0.48, fw = w * 0.14, fh = h * 0.2;
    b.fillStyle = '#121110'; b.fillRect(0, 0, w, h);
    const parede = (lado) => {
      b.save(); b.beginPath(); if (lado < 0) { b.moveTo(0, 0); b.lineTo(vx - fw, vy - fh); b.lineTo(vx - fw, vy + fh); b.lineTo(0, h); } else { b.moveTo(w, 0); b.lineTo(vx + fw, vy - fh); b.lineTo(vx + fw, vy + fh); b.lineTo(w, h); } b.closePath(); b.clip();
      b.fillStyle = lado < 0 ? S.parede[0] : S.parede[1]; b.fillRect(0, 0, w, h);
      const X = k => lado < 0 ? U.lerp(0, vx - fw, k) : U.lerp(w, vx + fw, k), Yt = k => U.lerp(0, vy - fh, k), Yb = k => U.lerp(h, vy + fh, k);
      if (S.risca === 'listra') for (let i = 0; i < 40; i++) { const k = i / 40, x = X(k * k); b.strokeStyle = 'rgba(0,0,0,' + (0.15 + (i % 2) * 0.1) + ')'; b.lineWidth = Math.max(1, (1 - k) * 6); b.beginPath(); b.moveTo(x, 0); b.lineTo(x, h); b.stroke(); }
      else {
        const cols = S.risca === 'pedra' ? 14 : 24, rows = S.risca === 'pedra' ? 7 : 12;
        b.strokeStyle = S.risca === 'pedra' ? 'rgba(0,0,0,.35)' : 'rgba(30,40,34,.35)'; b.lineWidth = 1.2;
        for (let j = 0; j <= rows; j++) { const f = j / rows; b.beginPath(); for (let i = 0; i <= 20; i++) { const k = i / 20, y = U.lerp(Yt(k), Yb(k), f); i ? b.lineTo(X(k), y) : b.moveTo(X(k), y); } b.stroke(); }
        for (let i = 0; i < cols; i++) { const k = 1 - Math.pow(1 - i / cols, 1.6); for (let j = 0; j < rows; j++) { if (S.risca === 'pedra' && (i + j) % 2) continue; const f0 = j / rows, f1 = (j + 1) / rows; b.beginPath(); b.moveTo(X(k), U.lerp(Yt(k), Yb(k), f0)); b.lineTo(X(k), U.lerp(Yt(k), Yb(k), f1)); b.stroke(); } }
        for (let i = 0; i < 30; i++) { const k = hash(i, 7), f = hash(i, 8); b.fillStyle = S.risca === 'pedra' ? 'rgba(60,80,40,.25)' : 'rgba(80,60,30,.25)'; b.beginPath(); b.arc(X(k), U.lerp(Yt(k), Yb(k), f), (1 - k) * 14 + 2, 0, 7); b.fill(); }
      }
      b.fillStyle = 'rgba(20,14,10,.55)'; b.beginPath(); b.moveTo(X(0), h * 0.68); b.lineTo(X(1), vy + fh * 0.45); b.lineTo(X(1), vy + fh); b.lineTo(X(0), h); b.fill();
      [0.35, 0.72].forEach(k => { const x0 = X(k), x1 = X(k + 0.12), yt0 = U.lerp(h * 0.12, vy - fh * 0.6, k), yt1 = U.lerp(h * 0.12, vy - fh * 0.6, k + 0.12), yb0 = Yb(k), yb1 = Yb(k + 0.12); b.fillStyle = S.risca === 'azulejo' ? '#3a4a44' : '#24170f'; b.beginPath(); b.moveTo(x0, yt0); b.lineTo(x1, yt1); b.lineTo(x1, yb1); b.lineTo(x0, yb0); b.closePath(); b.fill(); b.strokeStyle = S.risca === 'azulejo' ? '#8a9a90' : '#5a3a22'; b.lineWidth = 2; b.stroke(); });
      b.restore();
    };
    parede(-1); parede(1);
    b.fillStyle = S.chao; b.beginPath(); b.moveTo(0, h); b.lineTo(vx - fw, vy + fh); b.lineTo(vx + fw, vy + fh); b.lineTo(w, h); b.fill();
    for (let i = 0; i < 16; i++) { const k = i / 16; const y = U.lerp(vy + fh, h, k * k); b.strokeStyle = 'rgba(0,0,0,.35)'; b.lineWidth = 1 + k * 2; b.beginPath(); b.moveTo(0, y); b.lineTo(w, y); b.stroke(); }
    if (S.risca !== 'listra') for (let i = -6; i <= 6; i++) { b.strokeStyle = 'rgba(0,0,0,.28)'; b.lineWidth = 1; b.beginPath(); b.moveTo(vx + i * fw / 6, vy + fh); b.lineTo(vx + i * w / 6, h); b.stroke(); }
    b.fillStyle = S.teto; b.beginPath(); b.moveTo(0, 0); b.lineTo(vx - fw, vy - fh); b.lineTo(vx + fw, vy - fh); b.lineTo(w, 0); b.fill();
    b.fillStyle = '#0a0807'; b.fillRect(vx - fw, vy - fh, fw * 2, fh * 2);
    if (S.risca === 'pedra') {   // canos no teto, barris e poça
      b.strokeStyle = '#4a4238'; b.lineWidth = 9; b.beginPath(); b.moveTo(0, h * 0.06); b.lineTo(vx - fw * 0.5, vy - fh * 0.85); b.stroke(); b.lineWidth = 6; b.beginPath(); b.moveTo(w * 0.2, 0); b.lineTo(vx - fw * 0.2, vy - fh); b.stroke(); b.strokeStyle = 'rgba(255,255,255,.08)'; b.lineWidth = 2; b.stroke();
      [[0.12, 0.8], [0.2, 0.74]].forEach(([x, y]) => { b.fillStyle = '#4a3020'; rr(b, w * x - w * 0.035, h * y - h * 0.1, w * 0.07, h * 0.16, 6); b.fill(); b.fillStyle = '#2a1a10'; b.fillRect(w * x - w * 0.035, h * y - h * 0.06, w * 0.07, 4); b.fillRect(w * x - w * 0.035, h * y + h * 0.02, w * 0.07, 4); });
      b.fillStyle = 'rgba(80,100,110,.35)'; b.beginPath(); b.ellipse(w * 0.6, h * 0.88, w * 0.12, h * 0.035, 0, 0, 7); b.fill();
    } else if (S.risca === 'azulejo') {   // maca, cortina e sangue
      const mx = w * 0.66, my = h * 0.78; b.fillStyle = '#5a5f58'; b.fillRect(mx - w * 0.12, my - h * 0.02, w * 0.24, h * 0.03); b.fillStyle = '#c8c4b8'; b.beginPath(); b.moveTo(mx - w * 0.13, my - h * 0.05); b.lineTo(mx + w * 0.1, my - h * 0.07); b.lineTo(mx + w * 0.13, my - h * 0.02); b.lineTo(mx - w * 0.1, my); b.fill(); b.fillStyle = 'rgba(120,10,14,.6)'; b.beginPath(); b.ellipse(mx, my - h * 0.04, w * 0.04, h * 0.015, 0, 0, 7); b.fill();
      b.strokeStyle = '#333'; b.lineWidth = 3; [[-0.11, 0.1], [0.11, 0.08]].forEach(([dx]) => { b.beginPath(); b.moveTo(mx + w * dx, my); b.lineTo(mx + w * dx, my + h * 0.08); b.stroke(); });
      b.fillStyle = 'rgba(160,180,160,.55)'; for (let i = 0; i < 6; i++) { b.fillRect(w * (0.06 + i * 0.035), h * 0.08, w * 0.03, h * 0.62); }
    }
    b.fillStyle = 'rgba(110,10,14,.75)'; b.beginPath(); b.ellipse(w * 0.6, h * 0.86, w * 0.08, h * 0.03, 0.1, 0, 7); b.fill(); for (let i = 0; i < 8; i++) { b.beginPath(); b.arc(w * (0.52 + hash(i, 1) * 0.2), h * (0.8 + hash(i, 2) * 0.12), 2 + hash(i, 3) * 4, 0, 7); b.fill(); }
    b.strokeStyle = 'rgba(110,10,14,.6)'; b.lineWidth = 5; b.beginPath(); b.moveTo(w * 0.8, h * 0.4); b.bezierCurveTo(w * 0.76, h * 0.45, w * 0.78, h * 0.5, w * 0.73, h * 0.55); b.stroke();
  };
  const zumbi = (c, x, pe, alt, t, cai, luz) => {
    c.save(); c.translate(x, pe); if (cai) c.rotate(cai * 1.3); const s0 = alt / 100, bal = Math.sin(t * 2.2) * 0.08;
    c.rotate(bal * (1 - cai)); c.scale(s0, s0);
    const pele = '#8a9a7a', roupa = '#3a3a40', l = 0.35 + luz * 0.65;
    c.globalAlpha = 0.2 + l * 0.8;
    c.fillStyle = '#1e1e22'; c.fillRect(-14, -48, 11, 48); c.fillRect(3, -48, 11, 48);
    c.fillStyle = roupa; c.beginPath(); c.moveTo(-18, -48); c.lineTo(-20, -88); c.lineTo(20, -88); c.lineTo(18, -48); c.closePath(); c.fill();
    c.fillStyle = 'rgba(110,10,14,.8)'; c.beginPath(); c.ellipse(-4, -70, 7, 10, 0.3, 0, 7); c.fill();
    // braços esticados para a frente (vistos de frente: curtos, com as mãos grandes na frente do peito)
    [-1, 1].forEach(l => { const hx = l * (13 + Math.sin(t * 2 + l) * 2), hy = -74 + Math.sin(t * 2.4 + l) * 3; c.strokeStyle = roupa; c.lineWidth = 10; c.lineCap = 'round'; c.beginPath(); c.moveTo(l * 17, -84); c.lineTo(hx, hy); c.stroke(); c.fillStyle = pele; c.beginPath(); c.ellipse(hx, hy + 2, 7, 8, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(hx - 5, hy + 5, 10, 2); });
    c.fillStyle = pele;
    c.fillRect(-4, -96, 8, 10); c.beginPath(); c.ellipse(0, -104, 11, 13, 0, 0, 7); c.fill();
    c.fillStyle = '#1a1010'; c.fillRect(-7, -108, 5, 4); c.fillRect(2, -108, 5, 4); c.fillRect(-5, -97, 10, 3);
    c.fillStyle = 'rgba(255,220,200,' + (0.4 * luz) + ')'; c.fillRect(-6, -107, 2, 1); c.fillRect(3, -107, 2, 1);
    c.restore();
  };
  const RE_LANCES = ['explora', 'zumbi', 'porta', 'vulto', 'item', 'zumbi', 'explora'];
  G.terror = (c, w, h, s, t) => {
    const ch = s ? s.ch : 1, nomes = Object.keys(SALAS), nomeSala = nomes[(ch + Math.floor(t / 45)) % 3], S = SALAS[nomeSala];
    const morte = recente(s, ['morte'], 4.5, t), fuga = recente(s, ['perseguicao'], 6, t), susto = recente(s, ['jumpscare'], 1.4, t), gato = recente(s, ['susto_falso'], 4, t), enigma = recente(s, ['puzzle'], 4, t), cap = recente(s, ['capitulo', 'vitoria'], 4, t);
    const treme = (fuga ? Math.sin(t * 40) * 4 : 0) + (susto ? Math.sin(t * 60) * 8 : 0);
    const vx = w / 2 + Math.sin(t * 0.6) * w * 0.02 + treme, vy = h * 0.48 + Math.sin(t * (fuga ? 9 : 1.7)) * h * (fuga ? 0.02 : 0.008);
    c.drawImage(fundo('re2_' + nomeSala, w, h, (b, w, h) => sala(b, w, h, S)), vx - w / 2, vy - h * 0.48);
    const seg = Math.floor(t / 9), fr = (t % 9) / 9, lance = fuga ? 'fuga' : RE_LANCES[Math.floor(hash(seg, ch * 7) * RE_LANCES.length)];
    // luz da sala: lanterna, lâmpada balançando ou tubo piscando
    const fl = 0.92 + Math.sin(t * 13) * 0.04 - (Math.sin(t * 2.3) > 0.985 ? 0.6 : 0) - (S.luz === 'tubo' && hash(Math.floor(t * 8), 2) > 0.86 ? 0.5 : 0);
    let lx = w * 0.5 + Math.sin(t * 0.9) * w * 0.05, ly = h * 0.55 + Math.cos(t * 0.7) * h * 0.04;
    if (S.luz === 'lampada') { lx = w * 0.5 + Math.sin(t * 1.2) * w * 0.12; ly = h * 0.3; c.strokeStyle = '#222'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(w * 0.5, 0); c.lineTo(lx, ly - 10); c.stroke(); c.fillStyle = 'rgba(255,220,150,' + fl + ')'; c.beginPath(); c.arc(lx, ly - 6, 6, 0, 7); c.fill(); }
    if (S.luz === 'tubo') { c.fillStyle = 'rgba(220,255,240,' + (fl * 0.9) + ')'; c.fillRect(w * 0.38, h * 0.1, w * 0.24, 5); lx = w * 0.5; ly = h * 0.4; }
    // zumbi chegando, vulto, porta, item
    let zk = 0, tiro = false, zcai = 0;
    if (lance === 'zumbi' || lance === 'fuga') { zk = lance === 'fuga' ? 0.55 + Math.sin(t * 2) * 0.1 : Math.min(0.9, 0.12 + fr * 0.9); if (lance === 'zumbi' && fr > 0.55) { tiro = (t * 1.7) % 1 < 0.12; } if (lance === 'zumbi' && fr > 0.86) zcai = Math.min(1, (fr - 0.86) / 0.1); }
    if (zk) { const pe = vy + h * 0.2 + (h * 1.02 - vy - h * 0.2) * zk * zk, alt = h * (0.1 + zk * 0.85), zx = vx + Math.sin(t * 0.7) * w * 0.04 * (1 - zk); const luz = U.clamp(1 - Math.hypot(zx - lx, pe - alt * 0.6 - ly) / (h * 0.5), 0, 1); zumbi(c, zx, pe, alt, t, zcai, luz); }
    if (lance === 'vulto' && fr > 0.4 && fr < 0.6) { const x = U.lerp(vx - w * 0.14, vx + w * 0.14, (fr - 0.4) / 0.2); c.fillStyle = 'rgba(6,4,4,.85)'; c.beginPath(); c.ellipse(x, vy + h * 0.08, w * 0.016, h * 0.1, 0, 0, 7); c.fill(); c.beginPath(); c.arc(x, vy - h * 0.04, w * 0.011, 0, 7); c.fill(); }
    if (lance === 'porta') { const a = fr > 0.45 ? Math.min(1, (fr - 0.45) * 8) : 0; c.save(); c.fillStyle = 'rgba(0,0,0,' + (0.5 * a) + ')'; c.beginPath(); c.moveTo(vx + w * 0.24, h * 0.27); c.lineTo(vx + w * 0.24 + w * 0.06 * a, h * 0.25); c.lineTo(vx + w * 0.24 + w * 0.06 * a, h * 0.92); c.lineTo(vx + w * 0.24, h * 0.86); c.fill(); c.restore(); if (fr > 0.45 && fr < 0.6) txt(c, '*BAM*', vx + w * 0.3, h * 0.35, Math.round(h * 0.04), 'rgba(230,210,200,.8)', 'center', 900); }
    if (lance === 'item' && fr < 0.75) { const g0 = 0.5 + Math.sin(t * 6) * 0.3; c.fillStyle = rad(c, vx - w * 0.05, h * 0.82, 1, h * 0.06, ['rgba(120,255,140,' + g0 + ')', 'rgba(120,255,140,0)']); c.fillRect(vx - w * 0.15, h * 0.72, w * 0.2, h * 0.2); c.fillStyle = '#3a9a3a'; c.beginPath(); c.ellipse(vx - w * 0.05, h * 0.82, w * 0.015, h * 0.012, 0, 0, 7); c.fill(); }
    // escuridão com o cone de luz
    const lr = S.luz === 'lanterna' ? h * 0.62 : h * 0.75;
    c.fillStyle = rad(c, lx, ly, h * 0.05, lr, ['rgba(0,0,0,0)', 'rgba(0,0,0,' + (0.62 - 0.3 * fl) + ')', 'rgba(0,0,0,.86)']); c.fillRect(0, 0, w, h);
    c.fillStyle = rad(c, lx, ly, 2, h * 0.3, [S.luz === 'tubo' ? 'rgba(200,255,230,' + 0.14 * fl + ')' : 'rgba(255,236,190,' + 0.16 * fl + ')', 'rgba(255,236,190,0)']); c.fillRect(0, 0, w, h);
    if (tiro) { c.fillStyle = 'rgba(255,220,140,.3)'; c.fillRect(0, 0, w, h); c.fillStyle = rad(c, w * 0.6, h * 0.66, 1, h * 0.07, ['rgba(255,250,220,1)', 'rgba(255,200,90,.8)', 'rgba(255,160,40,0)']); c.beginPath(); c.arc(w * 0.6, h * 0.66, h * 0.07, 0, 7); c.fill(); }
    // mão com a arma em primeira pessoa (só quando tem zumbi)
    if (zk && lance === 'zumbi') {   // pistola vista por trás, segura com as duas mãos
      const rec = tiro ? h * 0.025 : 0, gx = w * 0.6, gy = h * 0.7 + rec;
      c.fillStyle = '#2a3428'; c.beginPath(); c.moveTo(gx - w * 0.03, gy + h * 0.1); c.lineTo(gx - w * 0.16, h + 2); c.lineTo(gx - w * 0.06, h + 2); c.lineTo(gx + w * 0.005, gy + h * 0.12); c.fill(); c.beginPath(); c.moveTo(gx + w * 0.03, gy + h * 0.1); c.lineTo(gx + w * 0.2, h + 2); c.lineTo(gx + w * 0.3, h + 2); c.lineTo(gx + w * 0.05, gy + h * 0.08); c.fill();
      c.fillStyle = '#1a1a1e'; rr(c, gx - w * 0.017, gy, w * 0.034, h * 0.08, 3); c.fill(); c.fillStyle = '#3a3a40'; c.fillRect(gx - w * 0.017, gy, w * 0.034, h * 0.012); c.fillStyle = '#111'; c.fillRect(gx - w * 0.006, gy - h * 0.012, w * 0.012, h * 0.014);
      c.fillStyle = '#b88a68'; c.beginPath(); c.ellipse(gx - w * 0.02, gy + h * 0.1, w * 0.03, h * 0.045, 0.3, 0, 7); c.fill(); c.fillStyle = '#c8987a'; c.beginPath(); c.ellipse(gx + w * 0.022, gy + h * 0.095, w * 0.028, h * 0.042, -0.3, 0, 7); c.fill();
    }
    if (gato) { const x = U.lerp(w * 0.2, w * 0.8, Math.min(1, gato.d / 1.5)); c.fillStyle = 'rgba(10,8,8,.9)'; c.beginPath(); c.ellipse(x, h * 0.9, w * 0.03, h * 0.025, 0, 0, 7); c.fill(); c.beginPath(); c.arc(x + w * 0.03, h * 0.875, h * 0.018, 0, 7); c.fill(); c.fillRect(x - w * 0.05, h * 0.88, w * 0.025, 3); txt(c, 'Era só um gato...', w / 2, h * 0.2, Math.round(h * 0.035), 'rgba(230,210,200,.85)', 'center', 700); }
    if (fuga) { const p = 0.25 + Math.sin(t * 8) * 0.15; c.fillStyle = rad(c, w / 2, h / 2, h * 0.3, h * 0.9, ['rgba(120,0,0,0)', 'rgba(150,0,0,' + p + ')']); c.fillRect(0, 0, w, h); txt(c, 'CORRA!', w / 2, h * 0.2, Math.round(h * 0.07), '#ff4d4d', 'center', 900, 'Inter, Arial'); }
    if (susto) {
      c.fillStyle = 'rgba(120,0,0,.35)'; c.fillRect(0, 0, w, h); const z = 1 + susto.d * 0.4;
      c.save(); c.translate(w / 2, h * 0.52); c.scale(z, z);
      c.fillStyle = rad(c, -w * 0.03, -h * 0.08, 4, h * 0.4, ['#ddd4c0', '#a89a84', '#5a4a3a']); c.beginPath(); c.ellipse(0, 0, w * 0.17, h * 0.36, 0, 0, 7); c.fill();
      c.strokeStyle = '#0c0808'; c.lineWidth = 6; for (let i = 0; i < 14; i++) { const a = Math.PI * (1.05 + i / 13 * 0.9); c.beginPath(); c.moveTo(Math.cos(a) * w * 0.1, -h * 0.34 + Math.sin(a) * h * 0.02); c.quadraticCurveTo(Math.cos(a) * w * 0.2, -h * 0.1, Math.cos(a) * w * (0.16 + hash(i, 4) * 0.06), h * (0.1 + hash(i, 5) * 0.25)); c.stroke(); }
      c.fillStyle = 'rgba(90,60,40,.4)'; c.beginPath(); c.ellipse(w * 0.06, -h * 0.1, w * 0.06, h * 0.12, 0.4, 0, 7); c.fill();
      c.fillStyle = '#000'; c.beginPath(); c.ellipse(-w * 0.055, -h * 0.08, w * 0.035, h * 0.06, 0.2, 0, 7); c.ellipse(w * 0.055, -h * 0.08, w * 0.035, h * 0.06, -0.2, 0, 7); c.fill();
      c.fillStyle = '#ff2a2a'; c.fillRect(-w * 0.06, -h * 0.085, 3, 3); c.fillRect(w * 0.05, -h * 0.085, 3, 3);
      c.fillStyle = '#1a0a0a'; c.beginPath(); c.ellipse(0, h * 0.16, w * 0.07, h * 0.12, 0, 0, 7); c.fill();
      c.fillStyle = '#e8e0c8'; for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(-w * 0.06 + i * w * 0.02, h * 0.06); c.lineTo(-w * 0.05 + i * w * 0.02, h * 0.11); c.lineTo(-w * 0.04 + i * w * 0.02, h * 0.06); c.fill(); }
      c.restore();
    }
    for (let i = 0; i < 90; i++) { c.fillStyle = 'rgba(255,255,255,' + (hash(i, Math.floor(t * 12)) * 0.06) + ')'; c.fillRect(hash(i, Math.floor(t * 12) + 1) * w, hash(i + 9, Math.floor(t * 12)) * h, 2, 2); }
    if (morte) { c.fillStyle = 'rgba(90,0,0,' + Math.min(0.75, morte.d * 0.6) + ')'; c.fillRect(0, 0, w, h); faixa(c, w, h, morte.k, 'VOCÊ MORREU', 'Voltando ao último ponto salvo', '#ff3a3a', h * 0.45); }
    if (enigma) faixa(c, w, h, enigma.k, 'ENIGMA RESOLVIDO', 'Pegou: chave com brasão', '#e8d8a8', h * 0.3);
    if (lance === 'item' && fr > 0.5 && fr < 0.95) faixa(c, w, h, (fr - 0.5) / 0.45, 'Pegou: Erva verde', null, '#7CFC9A', h * 0.78);
    if (cap) { c.fillStyle = 'rgba(0,0,0,' + Math.min(0.92, (1 - cap.k) * 1.4) + ')'; c.fillRect(0, 0, w, h); txt(c, cap.e.type === 'vitoria' ? 'FIM' : 'CAPÍTULO ' + ch, w / 2, h * 0.45, Math.round(h * 0.08), 'rgba(230,210,200,' + Math.min(1, (1 - cap.k) * 2) + ')', 'center', 600, 'Georgia, serif'); if (cap.e.type !== 'vitoria') txt(c, NOMES_SALA[nomeSala], w / 2, h * 0.53, Math.round(h * 0.03), 'rgba(200,190,180,' + Math.min(1, (1 - cap.k) * 2) + ')', 'center', 500, 'Georgia, serif'); }
    if (s) {
      const estado = morte ? 'PERIGO' : fuga ? 'CUIDADO' : (s.deaths % 3 === 2 ? 'CUIDADO' : 'BEM'), cor = estado === 'BEM' ? '80,220,120' : estado === 'CUIDADO' ? '240,200,60' : '255,70,60', ritmo = estado === 'BEM' ? 0.6 : estado === 'CUIDADO' ? 1.1 : 1.8;
      txt(c, 'CAPÍTULO ' + s.ch + '  ·  ' + NOMES_SALA[nomeSala], w * 0.04, h * 0.07, Math.round(h * 0.028), 'rgba(230,210,200,.75)', 'left', 600, 'JetBrains Mono, monospace');
      const ox = w * 0.05, oy = h * 0.9; c.strokeStyle = 'rgba(' + cor + ',.85)'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i <= 60; i++) { const x = ox + i * w * 0.003; const ph = (i / 60 + t * ritmo) % 1; const y = oy - (ph > 0.45 && ph < 0.5 ? h * 0.04 : ph > 0.5 && ph < 0.54 ? -h * 0.02 : 0); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
      txt(c, estado, ox, oy + h * 0.035, Math.round(h * 0.024), 'rgba(' + cor + ',.85)', 'left', 700, 'JetBrains Mono, monospace');
      const bala = 15 - Math.floor(hash(seg, 5) * 6) - (lance === 'zumbi' && fr > 0.55 ? Math.floor((fr - 0.55) * 1.7 * 9) : 0);
      txt(c, Math.max(0, bala) + ' / 15', w * 0.95, h * 0.07, Math.round(h * 0.035), 'rgba(230,220,210,.8)', 'right', 700, 'JetBrains Mono, monospace');
    }
  };

  // =================== GTA 6: avenida com palmeiras, perseguição com estrelas e missões ===================
  const GTA_HORAS = [
    { ceu: ['#ff6fa8', '#ff9a5a', '#ffd08a'], sol: 'rgba(255,240,190,.9)', predio: '#3a2450', luz: 0, nome: 'tarde' },
    { ceu: ['#0c0a24', '#2a1a4a', '#5a2a6a'], sol: null, predio: '#160e2a', luz: 1, nome: 'noite' },
    { ceu: ['#2a8ae8', '#7ac0f8', '#d8f0ff'], sol: 'rgba(255,255,230,.9)', predio: '#7a8aa8', luz: 0, nome: 'dia' },
  ];
  const carroTras = (c, x, y, sc, cor, t, freio, policia) => {
    c.save(); c.translate(x, y); c.scale(sc, sc);
    c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.ellipse(0, 6, 64, 10, 0, 0, 7); c.fill();
    c.fillStyle = '#111'; rr(c, -58, -6, 22, 16, 4); c.fill(); rr(c, 36, -6, 22, 16, 4); c.fill();
    c.fillStyle = cor; c.beginPath(); c.moveTo(-60, 4); c.lineTo(-62, -22); c.quadraticCurveTo(-58, -34, -40, -36); c.lineTo(40, -36); c.quadraticCurveTo(58, -34, 62, -22); c.lineTo(60, 4); c.closePath(); c.fill();
    c.fillStyle = U.shade(cor, -0.2); c.beginPath(); c.moveTo(-40, -36); c.lineTo(-30, -60); c.lineTo(30, -60); c.lineTo(40, -36); c.closePath(); c.fill();
    c.fillStyle = 'rgba(30,40,60,.9)'; c.beginPath(); c.moveTo(-34, -38); c.lineTo(-26, -56); c.lineTo(26, -56); c.lineTo(34, -38); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.moveTo(-20, -54); c.lineTo(-6, -54); c.lineTo(-16, -40); c.lineTo(-28, -40); c.fill();
    c.fillStyle = freio ? '#ff2a2a' : '#a01a1a'; rr(c, -56, -26, 26, 8, 3); c.fill(); rr(c, 30, -26, 26, 8, 3); c.fill();
    if (freio) { c.fillStyle = 'rgba(255,40,40,.3)'; c.beginPath(); c.arc(-43, -22, 16, 0, 7); c.arc(43, -22, 16, 0, 7); c.fill(); }
    c.fillStyle = '#e8e8e8'; rr(c, -14, -16, 28, 9, 2); c.fill();
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(-60, -6, 120, 4);
    if (policia) { const pisca = Math.floor(t * 8) % 2; c.fillStyle = '#222'; c.fillRect(-26, -66, 52, 7); c.fillStyle = pisca ? '#ff2a2a' : '#5a1010'; c.fillRect(-25, -65, 24, 5); c.fillStyle = pisca ? '#1a2a5a' : '#2a6aff'; c.fillRect(1, -65, 24, 5); }
    c.restore();
  };
  const GTA_CENAS = ['estrada', 'estrada', 'pe', 'estrada'];
  G.gta = (c, w, h, s, t) => {
    const ok = recente(s, ['chefe_ok'], 5, t), falhou = recente(s, ['morte'], 5, t), comeca = recente(s, ['chefe'], 4, t), cena0 = recente(s, ['cena'], 6, t), nivel = recente(s, ['level'], 3, t);
    const seg = Math.floor(t / 20), fr = (t % 20) / 20, Hh = GTA_HORAS[Math.floor(hash(seg, 3) * 3)];
    const persegue = (s && s.boss) || (!ok && !falhou && hash(seg, 9) > 0.78);
    const cena = persegue ? 'estrada' : GTA_CENAS[Math.floor(hash(seg, 5) * GTA_CENAS.length)];
    const hz = h * 0.46;
    c.drawImage(fundo('gta2_' + Hh.nome, w, h, (b, w, h) => {
      b.fillStyle = lin(b, 0, 0, 0, h * 0.5, Hh.ceu); b.fillRect(0, 0, w, h);
      if (Hh.sol) { b.fillStyle = Hh.sol; b.beginPath(); b.arc(w * 0.7, h * 0.34, h * 0.08, 0, 7); b.fill(); } else for (let i = 0; i < 60; i++) { b.fillStyle = 'rgba(255,255,255,' + hash(i, 2) * 0.8 + ')'; b.fillRect(hash(i, 3) * w, hash(i, 4) * h * 0.35, 1.5, 1.5); }
      for (let i = 0; i < 26; i++) { const bw = w * (0.03 + hash(i, 1) * 0.05), bh = h * (0.06 + hash(i, 2) * 0.22), x = i * w / 25 - 6; b.fillStyle = Hh.predio; b.fillRect(x, h * 0.465 - bh, bw, bh); if (Hh.luz) for (let k = 0; k < 10; k++) if (hash(i, k + 20) > 0.5) { b.fillStyle = hash(k, i) > 0.5 ? 'rgba(255,120,220,.8)' : 'rgba(120,240,255,.7)'; b.fillRect(x + 2 + (k % 2) * bw * 0.5, h * 0.465 - bh + 4 + Math.floor(k / 2) * bh * 0.18, bw * 0.3, 2); } }
      b.fillStyle = Hh.luz ? '#0e1420' : '#3a6a8a'; b.fillRect(0, h * 0.46, w, h * 0.54);
    }), 0, 0);
    if (cena === 'estrada') {
      // avenida em perspectiva: faixas e calçadas passando, curva lenta
      const vel = persegue ? 2.4 : 1.4, cam = t * vel * 10, curva = Math.sin(t * 0.25 + seg) * 0.9;
      const N = 34;
      for (let i = N - 1; i >= 0; i--) {
        const y0 = hz + (h - hz) * Math.pow(i / N, 1.8), y1 = hz + (h - hz) * Math.pow((i + 1) / N, 1.8) + 1;
        const z0 = (h - hz) / Math.max(1, y0 - hz), z1 = (h - hz) / Math.max(1, y1 - hz);
        const cx0 = w / 2 + curva * (z0 - 1) * (z0 - 1) * 0.6, cx1 = w / 2 + curva * (z1 - 1) * (z1 - 1) * 0.6;
        const r0 = w * 0.62 / z0, r1 = w * 0.62 / z1, faixaA = Math.floor((cam + z0 * 6)) % 2;
        c.fillStyle = Hh.luz ? (faixaA ? '#1a2a1e' : '#16241a') : (faixaA ? '#4a8a3a' : '#43803a'); c.fillRect(0, y0, w, y1 - y0 + 1);
        c.fillStyle = faixaA ? '#c8b8a0' : '#b8a890'; c.beginPath(); c.moveTo(cx0 - r0 * 1.25, y0); c.lineTo(cx0 + r0 * 1.25, y0); c.lineTo(cx1 + r1 * 1.25, y1); c.lineTo(cx1 - r1 * 1.25, y1); c.fill();
        c.fillStyle = Hh.luz ? (faixaA ? '#24242c' : '#202028') : (faixaA ? '#4a4a52' : '#45454c'); c.beginPath(); c.moveTo(cx0 - r0, y0); c.lineTo(cx0 + r0, y0); c.lineTo(cx1 + r1, y1); c.lineTo(cx1 - r1, y1); c.fill();
        if (faixaA) { c.fillStyle = '#ffd36b'; [-0.33, 0.33].forEach(f => { c.beginPath(); c.moveTo(cx0 + r0 * f - r0 * 0.012, y0); c.lineTo(cx0 + r0 * f + r0 * 0.012, y0); c.lineTo(cx1 + r1 * f + r1 * 0.012, y1); c.lineTo(cx1 + r1 * f - r1 * 0.012, y1); c.fill(); }); }
      }
      // palmeiras e postes dos dois lados (de longe para perto)
      for (let j = 14; j >= 1; j--) {
        const d = j - ((cam / 6) % 1), z = d * 0.9 + 0.2; if (z < 0.35) continue;
        const y = hz + (h - hz) / z, cx = w / 2 + curva * (z - 1) * (z - 1) * 0.6, r = w * 0.62 / z, k = 1 / z;
        [-1, 1].forEach(l => {
          const x = cx + l * r * 1.45, alt = h * 0.55 * k;
          if (j % 2) { c.strokeStyle = '#6a4a2a'; c.lineWidth = Math.max(1, 9 * k); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l * 12 * k, y - alt * 0.5, x + l * 6 * k, y - alt); c.stroke(); c.fillStyle = Hh.luz ? '#1a3a2a' : '#2a7a3a'; for (let f = 0; f < 6; f++) { const a = f / 6 * Math.PI * 2 + 0.3; c.beginPath(); c.ellipse(x + l * 6 * k + Math.cos(a) * 30 * k, y - alt + Math.sin(a) * 10 * k + 8 * k, 34 * k, 7 * k, a, 0, 7); c.fill(); } }
          else { c.strokeStyle = '#555'; c.lineWidth = Math.max(1, 4 * k); c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - alt * 0.8); c.lineTo(x - l * 30 * k, y - alt * 0.8); c.stroke(); if (Hh.luz) { c.fillStyle = 'rgba(255,220,150,.9)'; c.beginPath(); c.arc(x - l * 30 * k, y - alt * 0.78, 5 * k, 0, 7); c.fill(); c.fillStyle = 'rgba(255,220,150,.12)'; c.beginPath(); c.ellipse(x - l * 30 * k, y, 60 * k, 16 * k, 0, 0, 7); c.fill(); } }
        });
      }
      // trânsito à frente
      for (let j = 0; j < 3; j++) { const d = ((j * 3.3 + 2 - t * (persegue ? 0.9 : 0.3)) % 9 + 9) % 9 + 1.2, y = hz + (h - hz) / d, cx = w / 2 + curva * (d - 1) * (d - 1) * 0.6, r = w * 0.62 / d; carroTras(c, cx + r * (j - 1) * 0.66, y, 0.9 / d, ['#e8e8e8', '#3a6ad8', '#2a2a2a'][j], t, false, false); }
      // seu carro e a polícia
      const bal = Math.sin(t * 1.3) * w * 0.02 - curva * w * 0.03, freio = Math.sin(t * 0.7 + seg) > 0.8;
      if (persegue) { carroTras(c, w * 0.28 + Math.sin(t * 1.1) * w * 0.03, h * 0.97, 1.25 * h / 360, '#f2f2f2', t, false, true); carroTras(c, w * 0.83 + Math.cos(t * 0.9) * w * 0.03, h * 0.86, 0.9 * h / 360, '#f2f2f2', t + 0.5, false, true); }
      carroTras(c, w / 2 + bal, h * 0.88, 1.15 * h / 360, '#e0306a', t, freio, false);
      if (persegue) {
        const p = Math.floor(t * 6) % 2; c.fillStyle = p ? 'rgba(255,30,30,.14)' : 'rgba(30,80,255,.14)'; c.fillRect(0, 0, w, h);
        const hx = w * (0.5 + Math.sin(t * 0.4) * 0.3); c.fillStyle = 'rgba(230,240,255,.12)'; c.beginPath(); c.moveTo(hx, 0); c.lineTo(hx - w * 0.12, h); c.lineTo(hx + w * 0.12, h); c.fill();
        c.fillStyle = '#222'; c.fillRect(hx - 18, h * 0.06, 36, 9); c.strokeStyle = '#444'; c.lineWidth = 2; c.beginPath(); c.moveTo(hx - 34 * Math.cos(t * 30), h * 0.055); c.lineTo(hx + 34 * Math.cos(t * 30), h * 0.055); c.stroke();
      }
    } else {
      // a pé na orla: mar, areia, calçadão, palmeiras e gente passando
      c.fillStyle = lin(c, 0, hz, 0, h * 0.62, Hh.luz ? ['#14203a', '#0a1428'] : ['#3ab0d8', '#2a90c0']); c.fillRect(0, hz, w, h * 0.16);
      c.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 8; i++) { const x = ((i * w / 6 + t * 12) % (w + 80)) - 40; c.fillRect(x, h * 0.6 + (i % 3) * 3, w * 0.06, 1.5); }
      c.fillStyle = Hh.luz ? '#5a5040' : '#f0d8a0'; c.fillRect(0, h * 0.62, w, h * 0.1);
      c.fillStyle = Hh.luz ? '#3a3a44' : '#d8d0c8'; c.fillRect(0, h * 0.72, w, h * 0.28);
      c.strokeStyle = 'rgba(0,0,0,.12)'; c.lineWidth = 1; for (let i = 0; i < 20; i++) { const x = ((i * w / 10 - t * 40) % (w * 2) + w * 2) % (w * 2) - w * 0.5; c.beginPath(); c.moveTo(x, h * 0.72); c.lineTo(x * 1.6 - w * 0.3, h); c.stroke(); }
      for (let i = 0; i < 5; i++) { const x = ((i * w / 3 - t * 30) % (w * 1.66) + w * 1.66) % (w * 1.66) - w * 0.33; c.strokeStyle = '#6a4a2a'; c.lineWidth = 6; c.beginPath(); c.moveTo(x, h * 0.7); c.quadraticCurveTo(x + 10, h * 0.45, x + 4, h * 0.3); c.stroke(); c.fillStyle = Hh.luz ? '#1a3a2a' : '#2a8a3a'; for (let f = 0; f < 6; f++) { const a = f / 6 * Math.PI * 2 + 0.3; c.beginPath(); c.ellipse(x + 4 + Math.cos(a) * 24, h * 0.3 + Math.sin(a) * 8 + 6, 28, 6, a, 0, 7); c.fill(); } }
      for (let i = 0; i < 4; i++) { const x = ((i * w / 2.6 + t * (i % 2 ? 40 : -30)) % (w + 60) + w + 60) % (w + 60) - 30, y = h * (0.76 + (i % 2) * 0.04); A.sprite(c, { skin: ['#f0c8a0', '#c28a5e', '#6a4028', '#e0b088'][i], hair: 1 + (i % 3), hairColor: '#2a1a10', shirt: ['#ff6a8a', '#4ab0ff', '#ffd34d', '#fff'][i], pants: '#2a3a5a', acc: 0, beard: 0 }, x, y, h / 240, { walk: t * 6 + i, dir: i % 2 ? 'right' : 'left' }); }
      A.sprite(c, look(), w * 0.5, h * 0.97, h / 110, { walk: t * 5, dir: 'up' });
    }
    if (cena0) { const a = Math.min(1, cena0.d * 3, (1 - cena0.k) * 4); c.fillStyle = '#000'; c.fillRect(0, 0, w, h * 0.12 * a); c.fillRect(0, h - h * 0.12 * a, w, h * 0.12 * a); }
    // HUD: minimapa redondo, vida/colete, dinheiro e estrelas (lado esquerdo; a câmera fica em cima à direita)
    const mr = h * 0.12, mx = w * 0.1, my = h * 0.83;
    c.save(); c.beginPath(); c.arc(mx, my, mr, 0, 7); c.clip(); c.fillStyle = 'rgba(20,30,40,.85)'; c.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
    c.translate(mx, my); c.rotate(Math.sin(t * 0.25 + seg) * 0.5); c.strokeStyle = 'rgba(200,210,220,.6)'; c.lineWidth = 3;
    for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(i * mr * 0.35, -mr * 1.5); c.lineTo(i * mr * 0.35, mr * 1.5); c.stroke(); c.beginPath(); c.moveTo(-mr * 1.5, i * mr * 0.4 + (t * 8) % (mr * 0.4)); c.lineTo(mr * 1.5, i * mr * 0.4 + (t * 8) % (mr * 0.4)); c.stroke(); }
    c.fillStyle = '#3ab0d8'; c.fillRect(mr * 0.5, -mr * 1.5, mr, mr * 3);
    if (persegue) for (let i = 0; i < 3; i++) { c.fillStyle = Math.floor(t * 6 + i) % 2 ? '#ff3a3a' : '#3a6aff'; c.beginPath(); c.arc(Math.sin(t + i * 2) * mr * 0.5, mr * 0.3 + i * 6, 3, 0, 7); c.fill(); }
    c.restore();
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(mx, my - 6); c.lineTo(mx + 5, my + 5); c.lineTo(mx - 5, my + 5); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 5; c.beginPath(); c.arc(mx, my, mr + 4, Math.PI * 0.75, Math.PI * 2.25); c.stroke();
    c.strokeStyle = '#5ad87a'; c.lineWidth = 4; c.beginPath(); c.arc(mx, my, mr + 4, Math.PI * 0.75, Math.PI * (0.75 + 0.9 * (falhou ? 0.1 : persegue ? 0.65 : 0.95))); c.stroke();
    c.strokeStyle = '#4ab0ff'; c.beginPath(); c.arc(mx, my, mr + 4, Math.PI * 1.7, Math.PI * (1.7 + 0.55 * (persegue ? 0.4 : 0.9))); c.stroke();
    const est = persegue ? Math.min(5, (s && s.boss ? 3 : 1) + Math.floor(fr * 3)) : 0;
    for (let i = 0; i < 5; i++) { const on = i < est, pisca = on && persegue && Math.floor(t * 3) % 2; txt(c, '★', w * (0.04 + i * 0.035), h * 0.07, Math.round(h * 0.045), on ? (pisca ? '#ffd34d' : '#fff') : 'rgba(255,255,255,.22)', 'left', 900, 'Arial'); }
    const din = 12000 + (s ? s.area * 3500 + s.lvl * 800 : 0) + (ok ? Math.round(25000 * Math.min(1, ok.d)) : 0);
    txt(c, 'R$ ' + din.toLocaleString('pt-BR'), w * 0.04, h * 0.14, Math.round(h * 0.045), '#7CFC9A', 'left', 800);
    if (comeca) faixa(c, w, h, comeca.k, 'MISSÃO: ASSALTO', 'Fuja da polícia com o dinheiro', '#ffd34d', h * 0.3);
    if (ok) faixa(c, w, h, ok.k, 'MISSÃO CUMPRIDA', '+R$ 25.000', '#ffd34d', h * 0.4);
    if (falhou) { c.fillStyle = 'rgba(60,60,60,' + Math.min(0.5, falhou.d) + ')'; c.fillRect(0, 0, w, h); faixa(c, w, h, falhou.k, 'MISSÃO FRACASSADA', 'Tente de novo', '#ff4d4d', h * 0.4); }
    if (nivel && !ok && !falhou) txt(c, '+ RESPEITO · nível ' + (s ? s.lvl : 1), w * 0.04, h * 0.21, Math.round(h * 0.032), '#ffd34d', 'left', 800);
  };
})(window.SL);
