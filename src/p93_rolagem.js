/* ============================ ROLAGEM: listas com entrada suave ============================ */
// O que já está à vista aparece na hora; o que está mais embaixo desliza poucos pixels e surge quando você rola até ele (uma vez só).
// Vale na lista de carros, nas melhorias e personalização, nos apps do celular, nos créditos, nas configurações e nos salvamentos.
const Rola = { ITENS: '.g-sec,.gcard,.side-title,.stat,.upg,.kit-card,.kit-buy,.swatches,.ph-row,.ph-card,.ch-card,.rc-card,.placa-gr,.credits p,.set-row,.set-section,.slot-card' };
Rola.olha = function (cx) {
  const A = AJUSTE.rolagem; let fila = 0, t = 0;
  const io = new IntersectionObserver((L) => { const agora = performance.now(); if (agora - t > 90) fila = 0; t = agora; for (const e of L) if (e.isIntersecting && e.target.classList.contains('rola')) { const d = e.target; d.style.transitionDelay = Math.min(fila++, 6) * A.fila + 'ms'; d.classList.add('rola-vai'); d.classList.remove('rola'); io.unobserve(d); setTimeout(() => { d.classList.remove('rola-vai'); d.style.transitionDelay = ''; }, A.tempo + 500); } }, { root: cx, rootMargin: '0px 0px -12px 0px' });
  const marca = () => { // chamado quando a lista muda de conteúdo
    io.disconnect(); const r = cx.getBoundingClientRect(); if (!r.height || cx.scrollHeight <= cx.clientHeight + 2) { borda(); return; }
    for (const d of cx.querySelectorAll(this.ITENS)) { if (d.querySelector(this.ITENS)) continue; const q = d.getBoundingClientRect(); if (q.height && q.top > r.bottom - 6) { d.classList.add('rola'); io.observe(d); } }
    borda();
  };
  const borda = () => { cx.classList.toggle('tem-cima', cx.scrollTop > 4); cx.classList.toggle('tem-baixo', cx.scrollTop + cx.clientHeight < cx.scrollHeight - 4); }; // a beira da lista some em degradê quando tem mais coisa
  let pede = 0; const logo = () => { if (!pede) pede = setTimeout(() => { pede = 0; marca(); }, 0); };
  cx.addEventListener('scroll', borda, { passive: true }); new MutationObserver(logo).observe(cx, { childList: true, subtree: true }); if (window.ResizeObserver) new ResizeObserver(logo).observe(cx); cx.classList.add('rola-cx');
};
Rola.liga = function () {
  const s = document.documentElement.style, A = AJUSTE.rolagem; if (!A.ligado || !window.IntersectionObserver || !window.MutationObserver || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  s.setProperty('--rola-t', A.tempo + 'ms'); s.setProperty('--rola-d', A.desliza + 'px');
  document.querySelectorAll('#garage-list, #screen-garage .garage-side, #phone-body, .credits, #screen-settings .set-pane, #screen-slots .panel-card, #screen-settings .panel-card, #screen-credits .panel-card').forEach((c) => this.olha(c));
};
// ao abrir a garagem ou os créditos, os itens da tela entram um atrás do outro
{ const f = Screens.onOpen; Screens.onOpen = function (id) { f.call(this, id); if (id === 'screen-garage' || id === 'screen-credits') { const e = $(id); e.classList.remove('abre'); void e.offsetWidth; e.classList.add('abre'); clearTimeout(Rola.t); Rola.t = setTimeout(() => e.classList.remove('abre'), 1100); } }; }
Rola.liga();

/* ---------- garagem em foco: oficina atrás do carro, cada vez mais desfocada longe dele ---------- */
Rola.oficina = function (W, H) { // desenhada uma vez; o desfoque é feito reduzindo e ampliando a imagem (funciona em qualquer navegador)
  const faz = () => { const c = makeCanvas(W, H); return [c, c.getContext('2d')]; }, [c, g] = faz(), R = mulberry32(4107); g.fillStyle = '#4a4844'; g.fillRect(0, 0, W, H);
  for (let y = -10, k = 0; y < H; y += 86, k++) for (let x = -40 + (k % 2) * 0; x < W; x += 86) { g.fillStyle = `rgba(${R() < 0.5 ? '255,244,226' : '10,10,16'},${0.02 + R() * 0.05})`; g.fillRect(x, y, 84, 84); } // piso
  for (let i = 0; i < 16; i++) { const x = R() * W, y = R() * H, r = 8 + R() * 34, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(12,10,12,0.5)'); q.addColorStop(1, 'rgba(12,10,12,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } // óleo
  g.strokeStyle = 'rgba(240,190,60,0.5)'; g.lineWidth = 7; g.strokeRect(W * 0.16, H * 0.1, W * 0.68, H * 0.82);
  const cx = (x, y, w, h, a) => { g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x + 7, y + 9, w, h); g.fillStyle = a; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(x, y, w, 4); };
  cx(-8, 26, 72, 190, '#8f2f28'); for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(4, 44 + i * 28, 54, 3); } cx(W - 62, H - 236, 74, 216, '#2d5476'); cx(W * 0.3, -14, W * 0.4, 46, '#6a4a30'); // armários e bancada
  for (let i = 0; i < 9; i++) { g.fillStyle = ['#c9ced2', '#d8a030', '#b5452e', '#4f8f5a'][R() * 4 | 0]; g.save(); g.translate(W * 0.32 + R() * W * 0.36, 8 + R() * 16); g.rotate(R() * 3); g.fillRect(-10, -2, 20, 4); g.restore(); } // ferramentas
  for (const [x, y] of [[46, H - 56], [102, H - 40], [64, H - 112], [W - 52, 58], [W - 108, 40]]) { g.fillStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.arc(x + 6, y + 8, 31, 0, TAU); g.fill(); g.fillStyle = '#17181b'; g.beginPath(); g.arc(x, y, 30, 0, TAU); g.fill(); g.strokeStyle = '#33363c'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 23, 0, TAU); g.stroke(); g.fillStyle = '#4a4844'; g.beginPath(); g.arc(x, y, 13, 0, TAU); g.fill(); } // pneus
  const borra = (f) => { let a = c; for (let k = 2; k <= f; k *= 2) { const d = makeCanvas(Math.ceil(W / k), Math.ceil(H / k)); d.getContext('2d').drawImage(a, 0, 0, d.width, d.height); a = d; } for (let w = a.width * 2; w < W; w *= 2) { const d = makeCanvas(w, Math.round(w * H / W)), q = d.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(a, 0, 0, d.width, d.height); a = d; } return a; };
  const [o, p] = faz(); p.drawImage(c, 0, 0); for (const [f, r0, r1] of [[4, 0.2, 0.34], [8, 0.34, 0.52]]) { const [m, q] = faz(); q.imageSmoothingQuality = 'high'; q.drawImage(borra(f), 0, 0, W, H); q.globalCompositeOperation = 'destination-in'; const gr = q.createRadialGradient(W / 2, H * 0.55, W * r0, W / 2, H * 0.55, W * r1); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, '#000'); q.fillStyle = gr; q.fillRect(0, 0, W, H); p.drawImage(m, 0, 0); }
  const l = p.createRadialGradient(W / 2, H * 0.52, 30, W / 2, H * 0.55, W * 0.62); l.addColorStop(0, 'rgba(255,226,176,0.22)'); l.addColorStop(0.45, 'rgba(20,16,14,0.3)'); l.addColorStop(1, 'rgba(4,4,8,0.84)'); p.fillStyle = l; p.fillRect(0, 0, W, H); return (this.of = o);
};
