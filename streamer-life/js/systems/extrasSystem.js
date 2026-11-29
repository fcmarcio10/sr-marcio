/* Meu Canal (fim de nov/2026, pedido do dono: sugestões 1, 2, 4, 5, 6, 7 e 8):
   - Raids: no fim da live você manda o público para outro criador; durante a live criadores mandam o público deles para você
   - Collab ao vivo: convida um criador e a próxima live é com ele (câmera dele na tela, falas dele em legenda, público das duas comunidades)
   - Torneio: inscrição num campeonato de um jogo; as partidas (oitavas, quartas, semi e final) acontecem durante as lives desse jogo
   - Loja do canal: camiseta, caneca, boné e moletom com desenho e preço escolhidos; vendas todo dia, pagas no dia 21
   - Visual: corte e cor de cabelo, barba, roupas e acessório; aparece na câmera, no retrato e na casa, e o chat comenta
   - Equipe: moderador (modera como o Bigode), designer (thumbnails melhores) e social media (posta no Instagram sozinho)
   - Rival: um criador que cresce junto com você; avisa quando um passa o outro e quem chega primeiro às metas
   Estado em G.canal = { raids, devolve, collab, torneio, loja, equipe, rival, visualNovo }. */
'use strict';
(function (SL) {
  const U = SL.U, D = SL.D;
  const G = () => SL.G;
  const X = SL.Extras = {};
  const st = () => { const G0 = G(); if (!G0.canal) G0.canal = {}; const c = G0.canal; c.devolve = c.devolve || {}; c.loja = c.loja || { itens: {}, vendas: 0, total: 0, hist: [] }; c.equipe = c.equipe || {}; return c; };
  X.st = st;
  const pf = () => SL.Social.totalFollowers();
  const totalC = c => Object.values(c.f).reduce((a, b) => a + b, 0);
  const sys = (kind, text) => { if (SL.Live.pushMsg) SL.Live.pushMsg(SL.Chat.system(kind, text), 0.05); };
  const alerta = (text) => { const L = SL.Live.cur; if (L) L.alerts.push({ k: 'raid', u: '', text }); };
  // fala de espectador inventado (raid, torcida, fãs do convidado): respeita os modos do chat
  const vmsg = (L, text, u) => { if (!L || SL.Live.cur !== L || L.emoteOnly || L.membersOnly || L.followersOnly) return; SL.Live.pushMsg(SL.Chat.system('fala', text, { u }), U.rand()); };
  const fala = (t) => { const L = SL.Live.cur; if (L) L.fala = { t, at: performance.now() }; };

  // =================== 1. RAIDS ===================
  const RAID_BOAS = ['VIEMOS DO {c}!!', 'raid do {c} chegando', 'o {c} mandou a gente aqui', 'salve, viemos pela raid', 'que canal bom, fiquei', 'chegou a tropa do {c}'];
  X.raidAlvos = () => D.creators.slice().sort((a, b) => Math.abs(Math.log10(1 + totalC(a)) - Math.log10(1 + pf())) - Math.abs(Math.log10(1 + totalC(b)) - Math.log10(1 + pf()))).slice(0, 4);
  // chegada de raid: no máximo uma por live, depois de 15 min; mais chance se você já mandou raid para esse criador
  SL.bus.on('live:minute', L => {
    if (!L || L.min < 15 || L.raidVeio || L.ev.ad || L.away) return;
    const c = st(); const devolveu = Object.keys(c.devolve).filter(id => c.devolve[id] > 0);
    const chance = 0.004 + devolveu.length * 0.01 + Math.min(0.006, pf() / 200000);
    if (!U.chance(chance)) return;
    const cr = devolveu.length && U.chance(0.7) ? D.creatorById(U.pick(devolveu)) : U.pick(X.raidAlvos()); if (!cr) return;
    if (c.devolve[cr.id]) c.devolve[cr.id]--;
    X.recebeRaid(cr, L);
  });
  X.recebeRaid = (cr, L) => {
    L = L || SL.Live.cur; if (!L) return 0;
    const n = Math.max(6, Math.round(Math.min(totalC(cr) * 0.002, 40 + pf() * 0.05) * U.rf(0.6, 1.4)));
    L.raidVeio = { id: cr.id, n }; L.ev.raidIn += n; L.hype = U.clamp(L.hype + 15, 0, 100);
    alerta('RAID! ' + cr.name + ' chegou com ' + U.int(n) + ' pessoas');
    sys('alert', cr.name + ' fez uma raid com ' + U.int(n) + ' pessoas!');
    for (let i = 0; i < 4; i++) setTimeout(() => { vmsg(L, U.pick(RAID_BOAS).replace('{c}', cr.name), 'fa_' + cr.handle.slice(0, 6) + U.ri(10, 99)); }, 300 + i * 700);
    fala('Obrigado pela raid, ' + cr.name + '! Sejam bem-vindos, galera!');
    SL.audio && SL.audio.play('donate');
    const st0 = st(); (st0.raids = st0.raids || []).unshift({ dir: 'in', id: cr.id, n, t: G().time.t }); st0.raids.length = Math.min(st0.raids.length, 30);
    return n;
  };
  // mandar raid no fim da live: o criador gosta, e às vezes devolve numa live sua
  X.mandarRaid = (id, sum) => {
    const cr = D.creatorById(id); if (!cr) return null; const n = Math.round((sum && sum.avg) || 1);
    const c = st(); c.devolve[id] = (c.devolve[id] || 0) + (U.chance(0.6) ? 1 : 0);
    const r = SL.Rel && SL.Rel.get(id); if (r) r.aff = U.clamp((r.aff || 0) + 6, -100, 100);
    SL.Rep.mod({ profissional: 2 });
    (c.raids = c.raids || []).unshift({ dir: 'out', id, n, t: G().time.t }); c.raids.length = Math.min(c.raids.length, 30);
    SL.notify({ cat: 'carreira', icon: 'users', title: 'Raid enviada para ' + cr.name, text: U.int(n) + ' pessoas foram para a live dele(a). Quem sabe ele(a) devolve um dia.' });
    return n;
  };

  // =================== 2. COLLAB AO VIVO ===================
  const COLLAB_FALAS = ['Que jogada, hein!', 'Chat, segue o canal dele(a) também!', 'Bora mais uma?', 'Eu tô carregando a gente, admite', 'Isso foi muito engraçado kkkk', 'Manda um oi pro meu chat!', 'A gente precisa fazer isso mais vezes', 'Não acredito que você fez isso'];
  X.convidar = id => {
    const cr = D.creatorById(id); if (!cr) return 'Criador não encontrado.';
    const r = SL.Rel && SL.Rel.get(id); const aff = r ? r.aff : 0;
    const chance = U.clamp(0.35 + aff / 150 + (pf() / Math.max(1, totalC(cr))) * 0.5, 0.15, 0.95);
    const c = st(); if (c.collab) return 'Você já tem uma collab marcada com ' + D.creatorById(c.collab.id).name + '.';
    if (c.convT && G().time.t - c.convT < 1440) return 'Espere um dia para convidar de novo.';
    c.convT = G().time.t;
    if (!U.chance(chance)) { SL.notify({ cat: 'carreira', icon: 'users', title: cr.name + ' recusou', text: 'Disse que agora não dá. Tente quando vocês forem mais próximos.' }); return null; }
    c.collab = { id, t: G().time.t };
    SL.notify({ cat: 'carreira', icon: 'users', title: cr.name + ' topou a collab!', text: 'A sua próxima live vai ser com ele(a).' });
    SL.bus.emit('staff'); return null;
  };
  SL.bus.on('live:start', L => {
    const c = st();
    if (c.collab) {
      const cr = D.creatorById(c.collab.id); c.collab = null;
      if (cr) {
        L.collab = { id: cr.id, name: cr.name, look: cr.look || SL.Avatar.randomLook() };
        const extra = Math.round(Math.min(totalC(cr) * 0.0015, 60 + pf() * 0.08));
        for (let m = 0; m < L.anonPlan.length && m < 60; m++) L.anonPlan[m] = (L.anonPlan[m] || 0) + extra / 60;
        L.hype = U.clamp(L.hype + 10, 0, 100);
        setTimeout(() => { if (SL.Live.cur === L) { sys('alert', 'Collab ao vivo com ' + cr.name + '!'); fala('Salve! Hoje a live é com ' + cr.name + '!'); } }, 800);
      }
    }
    if (c.visualNovo) { c.visualNovo = false; const ops = ['mudou o visual?? ficou top', 'cortou o cabelo!', 'gostei do look novo', 'quem é esse streamer novo kkkk', 'ficou muito bom assim']; for (let i = 0; i < 3; i++) setTimeout(() => { vmsg(L, U.pick(ops), 'viewer' + U.ri(100, 999)); }, 6000 + i * 2500); }
  });
  SL.bus.on('live:minute', L => {
    if (!L || !L.collab || L.away || L.ev.ad) return;
    if (L.min % 7 === 3) { const t = U.pick(COLLAB_FALAS); L.fala = { t: L.collab.name + ': ' + t, at: performance.now() }; }
    if (L.min % 5 === 1 && U.chance(0.6)) vmsg(L, U.pick(['vim pelo ' + L.collab.name, 'os dois juntos é muito bom', 'collab do ano', L.collab.name + ' é brabo']), 'fa_' + L.collab.name.split(' ')[0].toLowerCase() + U.ri(10, 99));
  });

  // =================== 4. TORNEIO ===================
  const FASES = ['Oitavas de final', 'Quartas de final', 'Semifinal', 'Final'];
  X.TORNEIOS = [
    { id: 't_fifa', jogo: 'golplaca', nome: 'Copa Gamer de FIFA', taxa: 49.99, premio: 2500 },
    { id: 't_lol', jogo: 'lendas', nome: 'Desafio das Lendas (LoL)', taxa: 79.99, premio: 4000 },
    { id: 't_sf', jogo: 'punho', nome: 'Torneio de Rua (Street Fighter)', taxa: 39.99, premio: 2000 },
    { id: 't_fn', jogo: 'zonafinal', nome: 'Último de Pé (Fortnite)', taxa: 59.99, premio: 3000 },
  ];
  X.torneio = () => st().torneio || null;
  X.inscrever = id => {
    const T = X.TORNEIOS.find(x => x.id === id); if (!T) return 'Torneio não encontrado.';
    if (X.torneio()) return 'Você já está num torneio.';
    if (!SL.Econ.spend(T.taxa, 'outros', 'Inscrição: ' + T.nome)) return 'Precisa de ' + U.money(T.taxa) + ' para a inscrição.';
    const rivais = U.shuffle(['Kaio_Pro', 'xXdudaXx', 'MestreDaRua', 'LeoGG', 'BiaSniper', 'Tonhão', 'ZéDoControle', 'LariPlays', 'Fenix07', 'Rafinha']).slice(0, 4);
    st().torneio = { id, fase: 0, rivais, res: [], fim: null };
    SL.notify({ cat: 'carreira', icon: 'trophy', title: 'Inscrito: ' + T.nome, text: 'As partidas acontecem durante as suas lives de ' + D.gameById(T.jogo).name + '.' });
    SL.bus.emit('staff'); return null;
  };
  // uma partida a cada 15 min de live no jogo do torneio
  SL.bus.on('live:minute', L => {
    const t = X.torneio(); if (!L || !t || t.fim || L.away || L.ev.ad) return;
    const T = X.TORNEIOS.find(x => x.id === t.id); if (!T || L.game !== T.jogo) return;
    if (L.min % 15 === 5) { sys('alert', T.nome + ': ' + FASES[t.fase] + ' contra ' + t.rivais[t.fase] + ' começando!'); vmsg(L, 'VAMOOOO ' + FASES[t.fase].toUpperCase(), 'torcida' + U.ri(10, 99)); }
    if (L.min % 15 !== 14) return;
    const ch = U.clamp(0.4 + G().player.skills.jogo / 200 - t.fase * 0.05, 0.25, 0.85), ganhou = U.chance(ch);
    t.res.push({ fase: t.fase, rival: t.rivais[t.fase], ganhou });
    L.hype = U.clamp(L.hype + (ganhou ? 12 : 4), 0, 100);
    if (ganhou && t.fase === 3) {
      t.fim = 'campeao'; alerta('CAMPEÃO! ' + T.nome);
      sys('alert', 'VOCÊ É CAMPEÃO do ' + T.nome + '! Prêmio de ' + U.money(T.premio));
      if (SL.Calendario) SL.Calendario.aReceber('patrocinio', T.premio, 'Prêmio: ' + T.nome); else SL.Econ.add(T.premio, 'outros', 'Prêmio: ' + T.nome);
      ['pulso', 'clipz'].forEach(k => { G().ch[k].f += Math.round(30 + pf() * 0.03); });
      SL.Rep.mod({ popularidade: 6 });
    } else if (ganhou) { alerta('Venceu ' + t.rivais[t.fase] + '! Próxima: ' + FASES[t.fase + 1]); sys('alert', 'Você venceu ' + t.rivais[t.fase] + ' e passou para a ' + FASES[t.fase + 1] + '!'); t.fase++; }
    else { t.fim = 'eliminado'; alerta('Eliminado na ' + FASES[t.fase]); sys('alert', 'Eliminado na ' + FASES[t.fase] + ' por ' + t.rivais[t.fase] + '. Fica para a próxima!'); }
    for (let i = 0; i < 3; i++) vmsg(L, ganhou ? U.pick(['GANHOUUU', 'que jogo!', 'brabo demais', 'que partida!']) : U.pick(['nãooo', 'roubado isso', 'foi por pouco', 'próximo a gente ganha']), 'torcida' + U.ri(10, 99));
    SL.bus.emit('staff');
  });
  X.sairTorneio = () => { st().torneio = null; SL.bus.emit('staff'); };

  // =================== 5. LOJA DO CANAL ===================
  X.PRODUTOS = [
    { id: 'camiseta', nome: 'Camiseta', custo: 29.99, precos: [49.99, 69.99, 89.99], abrir: 299.99 },
    { id: 'caneca', nome: 'Caneca', custo: 14.99, precos: [29.99, 39.99, 54.99], abrir: 149.99 },
    { id: 'bone', nome: 'Boné', custo: 19.99, precos: [39.99, 59.99, 79.99], abrir: 199.99 },
    { id: 'moletom', nome: 'Moletom', custo: 69.99, precos: [119.99, 149.99, 199.99], abrir: 499.99 },
  ];
  X.DESENHOS = [{ id: 'logo', nome: 'Logo do canal', q: 1 }, { id: 'meme', nome: 'Meme da live', q: 1.25 }, { id: 'minimal', nome: 'Minimalista', q: 1.1 }];
  X.produto = id => X.PRODUTOS.find(p => p.id === id);
  X.abrirProduto = (id, des, faixa) => {
    const p = X.produto(id); const l = st().loja; if (l.itens[id]) return 'Esse produto já está à venda.';
    if (!SL.Econ.spend(p.abrir, 'outros', 'Loja do canal: ' + p.nome)) return 'Precisa de ' + U.money(p.abrir) + ' para produzir o primeiro lote.';
    l.itens[id] = { des: des || 'logo', faixa: faixa == null ? 1 : faixa, vendas: 0 }; SL.bus.emit('staff'); return null;
  };
  X.ajustar = (id, campo, v) => { const it = st().loja.itens[id]; if (!it) return; it[campo] = v; SL.bus.emit('staff'); };
  X.vendasDia = (id) => {
    const p = X.produto(id), it = st().loja.itens[id]; if (!p || !it) return 0;
    const dq = (X.DESENHOS.find(d => d.id === it.des) || { q: 1 }).q, preco = [1.35, 1, 0.65][it.faixa];
    return Math.max(0, pf() * 0.00025 * dq * preco * (0.6 + G().rep.imagem / 125));
  };
  SL.bus.on('tick:day', () => {
    const G0 = G(); if (!G0 || !G0.canal) return; const l = st().loja; let total = 0, n = 0;
    Object.keys(l.itens).forEach(id => {
      const p = X.produto(id), it = l.itens[id]; const q = U.poisson ? U.poisson(X.vendasDia(id)) : Math.round(X.vendasDia(id));
      if (!q) return; const lucro = (p.precos[it.faixa] - p.custo) * q; it.vendas += q; n += q; total += lucro;
    });
    if (!n) return;
    total = Math.round(total * 100) / 100; l.vendas += n; l.total += total; l.hist.unshift({ t: G0.time.t, n, v: total }); l.hist.length = Math.min(l.hist.length, 20);
    if (SL.Calendario) SL.Calendario.aReceber('loja', total, n + ' vendas na loja do canal'); else SL.Econ.add(total, 'outros', 'Loja do canal');
    if (U.chance(0.15)) SL.notify({ cat: 'carreira', icon: 'heart', title: 'Um fã mandou foto', text: '"Chegou minha ' + (X.produto(U.pick(Object.keys(l.itens))) || { nome: 'camiseta' }).nome.toLowerCase() + ' do canal! Amei!"' });
  });

  // =================== 6. VISUAL ===================
  X.CABELOS = [['Raspado', 0], ['Curto', 1], ['Topete', 2], ['Cacheado', 3], ['Médio', 4], ['Longo', 5], ['Rabo de cavalo', 6], ['Black', 7], ['Coque', 8]];
  X.CORES_CABELO = ['#1d1512', '#3b2416', '#6b3a1e', '#a0522d', '#e0b060', '#d0d0d0', '#c0304a', '#3060d0', '#7a3ad8', '#30a060'];
  X.CAMISAS = ['#8b5cf6', '#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#111827', '#f3f4f6', '#ec4899', '#14b8a6', '#f97316'];
  X.CALCAS = ['#2a2f3d', '#3a4a6b', '#4a3a2a', '#1d2230', '#5a5f6e', '#6b7280'];
  X.ACESSORIOS = [['Nenhum', 0], ['Óculos', 1], ['Boné', 2], ['Fone', 3]];
  X.PRECO = { hair: 49.99, hairColor: 39.99, shirt: 59.99, pants: 69.99, acc: 79.99, beard: 0 };
  X.mudar = (campo, v) => {
    const L = G().player.look; if (L[campo] === v) return null;
    const preco = X.PRECO[campo] || 0;
    if (preco && !SL.Econ.spend(preco, 'outros', 'Visual novo')) return 'Precisa de ' + U.money(preco) + '.';
    L[campo] = v; st().visualNovo = true; SL.bus.emit('look'); SL.bus.emit('staff'); return null;
  };

  // =================== 7. EQUIPE ===================
  X.EQUIPE = [
    { id: 'mod', nome: 'Duda Moderadora', papel: 'Moderador(a)', semana: 89.99, desc: 'Modera o chat em todas as lives: apaga ofensas e silencia troll (igual ao Mod Bigode).', look: ['#f1c7a5', 5, '#3b2416', '#10b981'] },
    { id: 'designer', nome: 'Léo Design', papel: 'Designer de thumbnail', semana: 149.99, desc: 'Melhora a thumbnail de todo vídeo do YouTube: mais cliques.', look: ['#8d5a3b', 1, '#111111', '#f59e0b'] },
    { id: 'social', nome: 'Carol Social', papel: 'Social media', semana: 119.99, desc: 'Posta no Instagram por você um dia sim, um dia não.', look: ['#e0b088', 6, '#a0522d', '#ec4899'] },
  ];
  X.temEquipe = id => !!(G() && G().canal && G().canal.equipe && G().canal.equipe[id]);
  X.contratar = id => {
    const e = X.EQUIPE.find(x => x.id === id); if (!e) return 'Não encontrado.'; if (X.temEquipe(id)) return 'Já trabalha para você.';
    if (!SL.Econ.spend(e.semana, 'equipe', 'Equipe: 1ª semana de ' + e.nome)) return 'Precisa de ' + U.money(e.semana) + ' para pagar a primeira semana.';
    st().equipe[id] = { desde: SL.Clock.day(), pago: SL.Clock.day() }; SL.bus.emit('staff'); return null;
  };
  X.demitir = id => { delete st().equipe[id]; SL.bus.emit('staff'); };
  X.lookDe = e => ({ skin: e.look[0], hair: e.look[1], hairColor: e.look[2], shirt: e.look[3], pants: '#2a2f3d', acc: 0, beard: 0 });
  const POSTS = ['Live hoje mais tarde, bora?', 'Obrigado por cada um que acompanha o canal!', 'Qual jogo vocês querem na próxima live?', 'Bastidores do setup hoje', 'Corte novo no YouTube, corre lá!', 'Semana corrida, mas a live não para'];
  SL.bus.on('tick:day', day => {
    const G0 = G(); if (!G0 || !G0.canal) return; const eq = st().equipe;
    Object.keys(eq).forEach(id => {
      const e = X.EQUIPE.find(x => x.id === id); if (!e) { delete eq[id]; return; }
      if (day - eq[id].pago >= 7) { if (SL.Econ.spend(e.semana, 'equipe', 'Equipe: semana de ' + e.nome)) eq[id].pago = day; else { delete eq[id]; SL.notify({ cat: 'carreira', icon: 'alert', title: e.nome + ' saiu da equipe', text: 'Faltou dinheiro para pagar a semana.' }); } }
    });
    if (eq.social && day % 2 === 0 && SL.Social.post) { const last = G0.flags.lastPostT; G0.flags.lastPostT = 0; const r = SL.Social.post({ kind: 'text', text: U.pick(POSTS), eng: 1.1 }); if (typeof r === 'string') G0.flags.lastPostT = last; }
    // rival cresce
    X.rivalDia();
  });

  // =================== 8. RIVAL ===================
  const RIVAIS = [['Thiago Turbo', 'thiagoturbo'], ['Gabi Gamer', 'gabigamerr'], ['Lipe Live', 'lipelive'], ['Nina Plays', 'ninaplaysbr']];
  X.rival = () => {
    const c = st();
    if (!c.rival) { const r = U.pick(RIVAIS); const base = Math.max(30, Math.round(pf() * U.rf(0.9, 1.3))); c.rival = { nome: r[0], handle: r[1], f: base, ritmo: U.rf(0.004, 0.012), frente: base > pf(), metas: {} }; }
    return c.rival;
  };
  X.METAS_RIVAL = [1000, 10000, 100000, 1000000];
  X.rivalDia = () => {
    const G0 = G(); if (!G0 || pf() < 20) return; const r = X.rival(), eu = pf();
    // cresce no ritmo dele e puxa um pouco na direção do seu tamanho (a disputa fica apertada)
    r.f = Math.round(r.f * (1 + r.ritmo * U.rf(0.4, 1.6)) + (eu - r.f) * 0.03 + U.ri(0, 5));
    const frente = r.f > eu;
    if (frente !== r.frente) { r.frente = frente; SL.notify({ cat: 'carreira', icon: frente ? 'alert' : 'trophy', title: frente ? r.nome + ' passou você!' : 'Você passou ' + r.nome + '!', text: frente ? 'Seu rival tem ' + U.num(r.f) + ' seguidores somados. Bora reagir!' : 'Agora você está na frente: ' + U.num(eu) + ' contra ' + U.num(r.f) + '.' }); }
    X.METAS_RIVAL.forEach(m => {
      if (r.metas[m]) return;
      if (eu >= m) { r.metas[m] = 'voce'; SL.notify({ cat: 'carreira', icon: 'trophy', title: 'Você chegou primeiro aos ' + U.num(m) + '!', text: r.nome + ' ficou para trás nessa.' }); }
      else if (r.f >= m) { r.metas[m] = 'rival'; SL.notify({ cat: 'carreira', icon: 'alert', title: r.nome + ' chegou primeiro aos ' + U.num(m), text: 'Mas a próxima meta ainda está em jogo.' }); }
    });
  };
})(window.SL);
