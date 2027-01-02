/* ============================ COLECIONÁVEIS ============================
   30 panelas de barro escondidas e 15 placas de zoeira na beira das estradas. Cada coleção completa dá um prêmio.
   Tudo montado com sorteio próprio (não mexe no sorteio do mapa) e salvo em Profile.col = { p: {}, s: {} }. */
const COL_PLACAS = [
  'PROIBIDO PROIBIR', 'CUIDADO: LOMBADA INVISÍVEL', 'ATENÇÃO: SOGRA NA PISTA', 'FIADO SÓ AMANHÃ',
  'BURACO TOMBADO PELO PATRIMÔNIO', 'SINAL DE CELULAR SÓ NA PONTA DO PÉ', 'CACHORRO MANSO. O DONO NÃO',
  'VELOCIDADE MÁXIMA: A QUE O CARRO AGUENTAR', 'VACA TEM PREFERÊNCIA', 'AQUI JAZ UM AMORTECEDOR',
  'SORRIA, VOCÊ ESTÁ SENDO FILMADO (MENTIRA)', 'RETORNO A 50 KM (OU MAIS)', 'PROIBIDO JOGAR LIXO. SUJEITO A FOFOCA',
  'DEVAGAR: CRIANÇA, IDOSO E GALINHA', 'BEM-VINDO A SÃO GAMBIARRA. AQUI TUDO DÁ UM JEITO',
];
const COL_INFO = {
  p: { nome: 'Panelas de barro', premio: 5000, cor: '#b8643a' },
  s: { nome: 'Placas de zoeira', premio: 3000, cor: '#f2c43a' },
};
const Colecao = { panelas: [], placas: [], t: 0 };
function colSave() { if (!Profile.col) Profile.col = { p: {}, s: {} }; return Profile.col; }

// monta onde fica cada coisa (depois do mapa pronto; sorteio próprio, sempre igual)
Colecao.monta = function () {
  const R = mulberry32(3030), edges = World.edges.filter((e) => e.len > 220 && !e.bridge);
  const ok = (x, y, L, dmin) => {
    if (x < 260 || y < 260 || x > WORLD_W - 260 || y > WORLD_H - 260) return false;
    const g = groundAt(x, y); if (g === SF.ROAD || g === SF.DIRT || g === SF.BRIDGE || g === SF.WATER) return false;
    if (areaBlocked(x - 7, y - 7, x + 7, y + 7)) return false;
    return L.every((q) => Math.abs(q.x - x) > dmin || Math.abs(q.y - y) > dmin);
  };
  const porReg = {};
  const lugar = (L, n, dmin, maxReg, longe) => {
    for (let tent = 0; tent < 6000 && L.length < n; tent++) {
      const e = edges[Math.floor(R() * edges.length)], s = 40 + R() * (e.len - 80), sd = R() < 0.5 ? 1 : -1;
      const o = e.hw + (e.T.sw ? e.T.sw : 0) + longe + R() * 10, nx = e.h ? 0 : 1, ny = e.h ? 1 : 0;
      const x = e.a.x + e.dx * s + nx * o * sd, y = e.a.y + e.dy * s + ny * o * sd, rk = regionKeyAt(x, y);
      const k = L === Colecao.panelas ? 'p' + rk : 's' + rk;
      if ((porReg[k] || 0) >= maxReg || !ok(x, y, L, dmin)) continue;
      porReg[k] = (porReg[k] || 0) + 1;
      L.push({ id: L.length, x, y, reg: rk, a: e.h ? 0 : Math.PI / 2, sd });
    }
  };
  this.panelas.length = 0; this.placas.length = 0;
  lugar(this.panelas, 30, 420, 3, 4);
  lugar(this.placas, 15, 700, 2, 10);
  this.placas.forEach((q, i) => { q.txt = COL_PLACAS[i % COL_PLACAS.length]; });
};

// pega a panela e lê a placa passando perto; confere os prêmios
Colecao.update = function (dt) {
  if (!player || Game.mode !== 'play' || Game.state !== 'playing') return;
  this.t -= dt; if (this.t > 0) return; this.t = 0.15;
  const C = colSave(), px = player.x, py = player.y;
  for (const q of this.panelas) if (!C.p[q.id] && Math.abs(q.x - px) < 24 && Math.abs(q.y - py) < 24) {
    C.p[q.id] = clockStr(); AudioSys.chime(); pay(50); Desafios.conta('panela');
    toast('Panela de barro ' + Object.keys(C.p).length + '/' + this.panelas.length, 'Achou uma panela das paneleiras escondida em ' + REGIONS[q.reg].name + '.', 'good');
    this.premio('p');
  }
  for (const q of this.placas) if (!C.s[q.id] && Math.abs(q.x - px) < 70 && Math.abs(q.y - py) < 70) {
    C.s[q.id] = clockStr(); AudioSys.chime(); pay(50);
    toast('Placa de zoeira ' + Object.keys(C.s).length + '/' + this.placas.length, '"' + q.txt + '"', 'good');
    this.premio('s');
  }
};
Colecao.total = function (k) { return k === 'p' ? this.panelas.length : this.placas.length; };
Colecao.premio = function (k) {
  const C = colSave(); C.ok = C.ok || {};
  if (C.ok[k] || Object.keys(C[k]).length < this.total(k)) return;
  C.ok[k] = true; const I = COL_INFO[k];
  setTimeout(() => { AudioSys.chime(); pay(I.premio, 'Coleção completa: ' + I.nome + '!'); toast('Coleção completa!', I.nome + ' — prêmio de R$ ' + fmtMoney(I.premio), 'good'); }, 900);
};
// desenho no chão (só o que está perto da tela)
Colecao.desenha = function (ctx, view) {
  const C = colSave();
  for (const q of this.panelas) {
    if (C.p[q.id] || !inView(view, q.x, q.y, 20)) continue;
    const x = q.x, y = q.y;
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x + 1.5, y + 1.5, 6.5, 5.5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#6a3a22'; ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU); ctx.fill(); // panela de barro vista de cima
    ctx.fillStyle = '#8a4e2c'; ctx.beginPath(); ctx.arc(x - 0.5, y - 0.5, 4.6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3a2016'; ctx.beginPath(); ctx.arc(x - 0.5, y - 0.5, 1.4, 0, TAU); ctx.fill(); // pegador da tampa
    ctx.fillStyle = '#6a3a22'; ctx.fillRect(x - 8, y - 1.2, 2.4, 2.4); ctx.fillRect(x + 5.6, y - 1.2, 2.4, 2.4); // alças
    if ((Game.time * 0.7 + q.id * 0.37) % 4 < 0.12) { ctx.fillStyle = 'rgba(255,240,200,0.9)'; ctx.fillRect(x - 3, y - 4, 1.5, 1.5); } // brilho de vez em quando
  }
  for (const q of this.placas) {
    if (!inView(view, q.x, q.y, 40)) continue;
    const lido = !!C.s[q.id];
    ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-13, 3, 28, 5);
    ctx.fillStyle = '#6a6a6a'; ctx.fillRect(-11, 4, 2, 4); ctx.fillRect(9, 4, 2, 4); // pés
    ctx.fillStyle = lido ? '#c9a83a' : '#f2c43a'; ctx.fillRect(-14, -4, 28, 9); // placa amarela
    ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 1; ctx.strokeRect(-13.5, -3.5, 27, 8);
    ctx.fillStyle = '#1a1a1a'; for (let i = 0; i < 3; i++) ctx.fillRect(-10 + i * 7, -1, 5, 1.2); ctx.fillRect(-8, 1.5, 15, 1.2); // "letras"
    ctx.restore();
  }
};

/* ---------- app Coleção: uma aba para cada coleção, contagem grande e uma linha por item ---------- */
function colecaoHTML(aba) {
  const C = colSave(), k = aba === 's' ? 's' : 'p', I = COL_INFO[k], tot = Colecao.total(k), n = Object.keys(C[k]).length, done = n >= tot;
  let h = '<div class="ph-head"><button class="ph-back" data-go="home">‹</button>Coleção</div>' +
    `<div class="ph-tabs gr"><button class="${k === 'p' ? 'on' : ''}" data-coltab="p">Panelas</button><button class="${k === 's' ? 'on' : ''}" data-coltab="s">Placas</button></div>` +
    `<div class="col-topo" style="--cor:${I.cor}"><b>${n}<small>de ${tot}</small></b><div class="col-bar"><i style="width:${(n / Math.max(1, tot) * 100).toFixed(0)}%"></i></div><span>${done ? 'Prêmio recebido' : 'Prêmio'} <em>R$ ${fmtMoney(I.premio)}</em></span></div>`;
  if (k === 'p') { // quantas já achou em cada bairro (os completos ficam no fim)
    const reg = {}; for (const q of Colecao.panelas) { const r = reg[q.reg] || (reg[q.reg] = [0, 0]); r[1]++; if (C.p[q.id]) r[0]++; }
    const L = Object.entries(reg).sort((a, b) => (a[1][0] === a[1][1]) - (b[1][0] === b[1][1]) || REGIONS[a[0]].name.localeCompare(REGIONS[b[0]].name));
    return h + '<div class="lista-gr">' + L.map(([r, v]) => `<div class="li-gr${v[0] === v[1] ? ' ok' : ''}"><span data-cabe>${escapeHtml(REGIONS[r].name)}</span><em>${v[0]}/${v[1]}</em></div>`).join('') + '</div>';
  }
  const lidas = Colecao.placas.filter((q) => C.s[q.id]), faltam = tot - lidas.length;
  return h + lidas.map((q) => `<div class="placa-gr"><span>${escapeHtml(q.txt)}</span></div>`).join('') + (faltam ? `<div class="placa-gr falta"><span>${faltam === 1 ? 'Falta 1 placa' : `Faltam ${faltam} placas`}</span></div>` : '');
}
// diminui a letra só do nome que não couber na linha (nunca quebra nem corta)
function cabeTexto(raiz) {
  for (const e of raiz.querySelectorAll('[data-cabe]')) { let f = parseFloat(getComputedStyle(e).fontSize); const min = f * 0.68; while (e.scrollWidth > e.clientWidth && f > min) e.style.fontSize = (f -= 0.5) + 'px'; }
}
