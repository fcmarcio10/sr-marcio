/* História do canal (fim de nov/2026, sugestão aceita pelo dono): acontecimentos de carreira em capítulos,
   com escolhas que mudam o que vem depois. Seis histórias começam sozinhas de tempos em tempos (de manhã,
   ao acordar) e cada escolha pode puxar uma continuação alguns dias depois:
   - Treta com outro criador → X1 ao vivo (se você rebateu) ou pedido de desculpas e collab (se teve classe)
   - Vídeo que viraliza do nada → marca querendo publi (se você fez a parte 2)
   - Convite para o Encontro de Streamers → criador grande chamando para collab (se você foi)
   - Site de apostas querendo patrocinar → polêmica depois (se aceitou)
   - Agência querendo te empresariar → primeiro contrato grande (se assinou)
   - Fã pedindo um recado para o irmão no hospital → notícia boa depois (se gravou)
   Usa os eventos com decisão de eventSystem.js (SL.Events); tudo fica no histórico (Estatísticas > História). */
'use strict';
(function (SL) {
  const U = SL.U, D = SL.D, E = SL.Events, Rep = SL.Rep;
  const G = () => SL.G;
  const H = SL.Historia = {};
  const DEF = E.DEF;
  const est = () => { const G0 = G(); if (!G0.historia) G0.historia = { feito: {}, ult: -99, cap: 0 }; return G0.historia; };
  const pf = () => SL.Social.totalFollowers();
  const ganha = (base, frac) => Math.max(1, Math.round(base + pf() * frac));
  const seg = (rede, n) => { const ch = G().ch[rede]; if (ch) ch.f += n; return n; };
  const depois = (id, dias, data) => { const G0 = G(); G0.events.pendingLater = (G0.events.pendingLater || []).concat([{ at: G0.time.t + dias * 1440, id, data: data || {} }]); };
  const marca = (id, escolha) => { const h = est(); h.feito[id] = { escolha, t: G().time.t }; h.cap++; };
  const fmt = n => U.num(n);
  // dinheiro de marca e patrocínio fica a receber e cai no dia 21, como todo pagamento de marca
  const receber = (v, desc) => { if (SL.Calendario && SL.Calendario.aReceber) SL.Calendario.aReceber('patrocinio', v, desc); else SL.Econ.add(v, 'patrocinio', desc); };
  const R = id => SL.Rel && SL.Rel.get(id);

  // ---------- 1. Treta com outro criador ----------
  DEF.hist_treta = {
    title: d => d.name + ' te chamou de copiador', icon: 'megaphone',
    text: d => d.name + ' (' + fmt(d.f) + ' seguidores) disse numa live que você "copia o conteúdo dos outros". O corte já está rodando e o chat quer saber o que você vai fazer.',
    choices: [
      { id: 'rebater', label: 'Rebater em vídeo', desc: 'Muita audiência agora, e a treta pode crescer.', fn: d => { marca('hist_treta', 'rebater'); Rep.mod({ popularidade: 6, imagem: -3, profissional: -3 }); const n = seg('vision', ganha(80, 0.05)); if (R(d.id)) R(d.id).aff -= 15; depois('hist_x1', 2, d); return 'Seu vídeo de resposta rendeu ' + fmt(n) + ' inscritos novos. ' + d.name + ' não vai deixar barato...'; } },
      { id: 'classe', label: 'Responder com classe', desc: 'Pega bem com o público e com as marcas.', fn: d => { marca('hist_treta', 'classe'); Rep.mod({ imagem: 4, credibilidade: 2, profissional: 3 }); const n = seg('connect', ganha(30, 0.02)); depois('hist_paz', 3, d); return 'Muita gente elogiou sua resposta (+' + fmt(n) + ' no Instagram).'; } },
      { id: 'ignorar', label: 'Ignorar', desc: 'O assunto morre sozinho... ou não.', fn: () => { marca('hist_treta', 'ignorar'); Rep.mod({ popularidade: -1 }); return 'Depois de uns dias ninguém lembrava mais.'; } },
    ],
  };
  DEF.hist_x1 = {
    title: d => d.name + ' te desafiou para um X1 ao vivo', icon: 'gamepad',
    text: d => 'Depois do seu vídeo, ' + d.name + ' propôs resolver tudo num X1 de ' + d.jogo + ', ao vivo, com as duas comunidades assistindo. Quem perder tem que elogiar o outro.',
    choices: [
      { id: 'aceitar', label: 'Aceitar o desafio', desc: 'Sua habilidade nos jogos conta.', fn: d => {
        marca('hist_x1', 'aceitar'); const ch = U.clamp(0.35 + G().player.skills.jogo / 160, 0.3, 0.85);
        if (U.chance(ch)) { const n = seg('pulso', ganha(150, 0.08)); seg('clipz', ganha(100, 0.05)); Rep.mod({ popularidade: 8, imagem: 3 }); if (R(d.id)) R(d.id).aff += 10; return 'VOCÊ GANHOU! ' + d.name + ' teve que te elogiar ao vivo e ' + fmt(n) + ' pessoas te seguiram na Twitch.'; }
        const n = seg('clipz', ganha(60, 0.03)); Rep.mod({ popularidade: 4 }); return 'Você perdeu e teve que elogiar ' + d.name + '... mas o corte ficou engraçado e trouxe ' + fmt(n) + ' seguidores no TikTok.';
      } },
      { id: 'recusar', label: 'Recusar', desc: 'Sem risco, mas o chat vai zoar.', fn: () => { marca('hist_x1', 'recusar'); Rep.mod({ popularidade: -2, imagem: -1 }); return 'O chat te chamou de "arregão" por uns dias.'; } },
    ],
  };
  DEF.hist_paz = {
    title: d => d.name + ' pediu desculpas', icon: 'heart',
    text: d => d.name + ' viu sua resposta, gravou um pedido de desculpas e chamou você para uma live juntos.',
    choices: [
      { id: 'collab', label: 'Topar a live juntos', desc: 'As duas comunidades se conhecem.', fn: d => { marca('hist_paz', 'collab'); const n = seg('pulso', ganha(120, 0.06)); Rep.mod({ profissional: 5, imagem: 2 }); if (R(d.id)) R(d.id).aff += 20; return 'A live juntos foi um sucesso: +' + fmt(n) + ' seguidores na Twitch.'; } },
      { id: 'desculpa', label: 'Só aceitar as desculpas', fn: d => { marca('hist_paz', 'desculpa'); Rep.mod({ imagem: 1 }); if (R(d.id)) R(d.id).aff += 8; return 'Tudo em paz.'; } },
    ],
  };

  // ---------- 2. Vídeo que viraliza do nada ----------
  DEF.hist_viral = {
    title: 'Um vídeo seu viralizou do nada', icon: 'trend',
    text: d => '"' + d.title + '" passou de ' + fmt(d.views) + ' visualizações em um dia. Ninguém sabe direito por quê, mas todo mundo está mandando.',
    choices: [
      { id: 'parte2', label: 'Gravar a parte 2 correndo', desc: 'Aproveita a onda enquanto está quente.', fn: d => { marca('hist_viral', 'parte2'); const v = G().videos.find(x => x.id === d.vid); if (v) v.views = (v.views || 0) + d.views; const n = seg(d.plat, ganha(200, 0.1)); SL.Life.mod({ energia: -8 }); depois('hist_marca_viral', 2, d); return 'A parte 2 também foi bem: +' + fmt(n) + ' seguidores.'; } },
      { id: 'live', label: 'Fazer uma live especial', desc: 'Quem chegou pelo vídeo vai querer te ver ao vivo.', fn: d => { marca('hist_viral', 'live'); const v = G().videos.find(x => x.id === d.vid); if (v) { v.views = (v.views || 0) + d.views; v.t = G().time.t; } const n = seg('pulso', ganha(100, 0.05)); return 'O vídeo vai puxar muita gente para a próxima live (+' + fmt(n) + ' na Twitch já).'; } },
      { id: 'quieto', label: 'Deixar rolar', fn: d => { marca('hist_viral', 'quieto'); const n = seg(d.plat, ganha(40, 0.02)); return 'Mesmo assim chegaram ' + fmt(n) + ' seguidores.'; } },
    ],
  };
  DEF.hist_marca_viral = {
    title: d => d.marca + ' quer pegar carona no seu viral', icon: 'money',
    text: d => 'A ' + d.marca + ' viu a parte 2 e quer um vídeo patrocinado no mesmo estilo. Oferta: ' + U.money(d.valor) + '.',
    choices: [
      { id: 'aceitar', label: d => 'Aceitar (' + U.money(d.valor) + ')', fn: d => { marca('hist_marca_viral', 'aceitar'); receber(d.valor, 'Publi: ' + d.marca); Rep.mod({ credibilidade: 3 }); return 'Fechado! O pagamento cai no dia 21.'; } },
      { id: 'dobro', label: 'Pedir o dobro', desc: 'Pode dar certo... ou a marca desiste.', fn: d => { marca('hist_marca_viral', 'dobro'); if (U.chance(0.45)) { receber(d.valor * 2, 'Publi: ' + d.marca); return 'Eles toparam! ' + U.money(d.valor * 2) + ' a receber no dia 21.'; } return 'A ' + d.marca + ' achou caro e fechou com outro criador.'; } },
      { id: 'recusar', label: 'Recusar', fn: () => { marca('hist_marca_viral', 'recusar'); Rep.mod({ confianca: 1 }); return 'Você preferiu manter o vídeo sem publi.'; } },
    ],
  };

  // ---------- 3. Encontro de Streamers ----------
  DEF.hist_evento = {
    title: 'Convite: Encontro de Streamers', icon: 'calendar',
    text: d => 'Você foi convidado(a) para o Encontro de Streamers em ' + d.cidade + '. Vai ter palco, fãs e muitos criadores grandes. A viagem custa ' + U.money(d.custo) + '.',
    choices: [
      { id: 'ir', label: d => 'Ir ao encontro (' + U.money(d.custo) + ')', desc: 'Conhecer gente importante.', fn: d => { if (!SL.Econ.spend(d.custo, 'outros', 'Viagem: Encontro de Streamers')) return 'Faltou dinheiro para a viagem.'; marca('hist_evento', 'ir'); Rep.mod({ profissional: 8, popularidade: 3 }); const n = seg('connect', ganha(80, 0.04)); depois('hist_evento_collab', 2, d); return 'Você tirou foto com fãs, conheceu criadores e ganhou ' + fmt(n) + ' seguidores no Instagram.'; } },
      { id: 'live', label: d => 'Ir e fazer live de lá (' + U.money(d.custo) + ')', desc: 'Mais público, mas a internet do evento é um risco.', fn: d => { if (!SL.Econ.spend(d.custo, 'outros', 'Viagem: Encontro de Streamers')) return 'Faltou dinheiro para a viagem.'; marca('hist_evento', 'live'); if (U.chance(0.6)) { const n = seg('pulso', ganha(150, 0.07)); Rep.mod({ popularidade: 5, profissional: 4 }); depois('hist_evento_collab', 2, d); return 'A live do evento bombou: +' + fmt(n) + ' seguidores na Twitch.'; } Rep.mod({ profissional: 3 }); return 'A internet do evento caiu a cada 5 minutos... pelo menos você conheceu gente.'; } },
      { id: 'recusar', label: 'Não ir', fn: () => { marca('hist_evento', 'recusar'); return 'Fica para a próxima.'; } },
    ],
  };
  DEF.hist_evento_collab = {
    title: d => d.grande + ' quer fazer collab com você', icon: 'users',
    text: d => 'Lá no encontro você conversou com ' + d.grande + ' (' + fmt(d.gf) + ' seguidores). Agora chegou a mensagem: "bora gravar um vídeo juntos?"',
    choices: [
      { id: 'video', label: 'Gravar um vídeo juntos', desc: 'Aparece para o público grande dele(a).', fn: d => { marca('hist_evento_collab', 'video'); const n = seg('vision', ganha(300, 0.12)); seg('clipz', ganha(150, 0.06)); Rep.mod({ profissional: 6, popularidade: 6 }); if (R(d.gid)) R(d.gid).aff += 15; return 'O vídeo juntos trouxe ' + fmt(n) + ' inscritos no YouTube!'; } },
      { id: 'live', label: 'Fazer uma live juntos', fn: d => { marca('hist_evento_collab', 'live'); const n = seg('pulso', ganha(250, 0.1)); Rep.mod({ profissional: 5, popularidade: 4 }); if (R(d.gid)) R(d.gid).aff += 12; return 'A live juntos trouxe ' + fmt(n) + ' seguidores na Twitch.'; } },
      { id: 'depois', label: 'Deixar para depois', fn: () => { marca('hist_evento_collab', 'depois'); Rep.mod({ profissional: -2 }); return 'A conversa esfriou.'; } },
    ],
  };

  // ---------- 4. Site de apostas ----------
  DEF.hist_apostas = {
    title: 'Um site de apostas quer te patrocinar', icon: 'money',
    text: d => 'A ' + d.site + ' ofereceu ' + U.money(d.valor) + ' para você divulgar o site nas lives. É muito dinheiro, mas parte do seu público é jovem.',
    choices: [
      { id: 'aceitar', label: d => 'Aceitar (' + U.money(d.valor) + ')', desc: 'Dinheiro rápido; pode virar polêmica.', fn: d => { marca('hist_apostas', 'aceitar'); receber(d.valor, 'Patrocínio: ' + d.site); Rep.mod({ credibilidade: -8, confianca: -6 }); if (U.chance(0.7)) depois('hist_apostas_polemica', 4, d); return 'Contrato fechado: o dinheiro cai no dia 21. Alguns fãs não gostaram.'; } },
      { id: 'recusar', label: 'Recusar e explicar por quê', desc: 'O público respeita.', fn: () => { marca('hist_apostas', 'recusar'); Rep.mod({ confianca: 5, imagem: 3, credibilidade: 2 }); const n = seg('connect', ganha(20, 0.01)); return 'Sua resposta foi muito elogiada (+' + fmt(n) + ' no Instagram).'; } },
    ],
  };
  DEF.hist_apostas_polemica = {
    title: 'A propaganda de apostas virou polêmica', icon: 'alert',
    text: d => 'Uma página de notícias fez uma matéria sobre streamers que divulgam a ' + d.site + ' para menores de idade, e o seu nome está lá.',
    choices: [
      { id: 'devolver', label: d => 'Pedir desculpas e devolver metade (' + U.money(Math.round(d.valor / 2)) + ')', fn: d => { marca('hist_apostas_polemica', 'devolver'); SL.Econ.spend(Math.round(d.valor / 2), 'outros', 'Devolução: ' + d.site, true); Rep.mod({ confianca: 6, imagem: 4 }); return 'A maioria do público aceitou suas desculpas.'; } },
      { id: 'manter', label: 'Manter o patrocínio', fn: () => { marca('hist_apostas_polemica', 'manter'); Rep.mod({ imagem: -6, credibilidade: -5, popularidade: 3 }); SL.Social.newsAboutPlayer && SL.Social.newsAboutPlayer('bad'); return 'Muita gente deixou de te seguir... e muita gente chegou pela polêmica.'; } },
    ],
  };

  // ---------- 5. Agência ----------
  DEF.hist_agencia = {
    title: 'Uma agência quer te empresariar', icon: 'brief',
    text: d => 'A ' + d.ag + ' cuida da carreira de vários criadores. Eles fecham contratos com marcas grandes para você e ficam com 20% do que você ganhar com eles.',
    choices: [
      { id: 'assinar', label: 'Assinar com a agência', desc: 'Mais contratos e mais profissionalismo.', fn: d => { marca('hist_agencia', 'assinar'); G().flags.agencia = d.ag; Rep.mod({ profissional: 8, credibilidade: 5 }); depois('hist_agencia_contrato', 5, d); return 'Contrato assinado! A ' + d.ag + ' já está negociando com marcas.'; } },
      { id: 'sozinho', label: 'Continuar sozinho(a)', fn: () => { marca('hist_agencia', 'sozinho'); return 'Você continua cuidando de tudo.'; } },
    ],
  };
  DEF.hist_agencia_contrato = {
    title: d => 'A ' + d.ag + ' fechou um contrato grande', icon: 'trophy',
    text: d => 'A agência conseguiu uma campanha com a ' + d.marca + ': uma série de posts e menções. Você recebe ' + U.money(d.valor) + ' (já tirando os 20% da agência).',
    choices: [
      { id: 'aceitar', label: 'Fechar a campanha', fn: d => { marca('hist_agencia_contrato', 'aceitar'); receber(d.valor, 'Campanha: ' + d.marca); Rep.mod({ credibilidade: 4, profissional: 4 }); return 'Campanha fechada! ' + U.money(d.valor) + ' a receber no dia 21.'; } },
      { id: 'recusar', label: 'Recusar (não combina com o canal)', fn: () => { marca('hist_agencia_contrato', 'recusar'); Rep.mod({ confianca: 3, profissional: -2 }); return 'A agência ficou chateada, mas o público gostou da sinceridade.'; } },
    ],
  };

  // ---------- 6. Fã no hospital ----------
  DEF.hist_fa = {
    title: d => '@' + d.u + ' te mandou um pedido', icon: 'heart',
    text: d => '"Oi! Meu irmão de 9 anos está internado e é seu maior fã. Será que você grava um recadinho para ele? Ia ser o dia mais feliz da vida dele."',
    choices: [
      { id: 'video', label: 'Gravar um vídeo para ele', desc: 'Leva um tempo, mas significa muito.', fn: d => { marca('hist_fa', 'video'); SL.Life.mod({ energia: -4 }); Rep.mod({ imagem: 5, confianca: 5 }); depois('hist_fa_volta', 5, d); return 'Você gravou o vídeo. A família agradeceu chorando.'; } },
      { id: 'msg', label: 'Mandar uma mensagem de voz', fn: d => { marca('hist_fa', 'msg'); Rep.mod({ imagem: 2, confianca: 2 }); return '@' + d.u + ' agradeceu muito.'; } },
      { id: 'nao', label: 'Agora não dá', fn: () => { marca('hist_fa', 'nao'); Rep.mod({ confianca: -2 }); return 'Fica o peso de não ter respondido.'; } },
    ],
  };
  DEF.hist_fa_volta = {
    title: 'O irmão do fã recebeu alta', icon: 'star',
    text: d => '@' + d.u + ' postou o vídeo do irmão assistindo o seu recado no hospital, com a notícia de que ele recebeu alta. O post emocionou todo mundo.',
    choices: [
      { id: 'repost', label: 'Repostar com carinho', fn: d => { marca('hist_fa_volta', 'repost'); const n = seg('connect', ganha(150, 0.06)); seg('clipz', ganha(100, 0.04)); Rep.mod({ imagem: 6, confianca: 4, popularidade: 4 }); return 'O post rodou o Brasil: +' + fmt(n) + ' seguidores no Instagram.'; } },
      { id: 'convidar', label: 'Convidar os dois para a próxima live', fn: () => { marca('hist_fa_volta', 'convidar'); const n = seg('pulso', ganha(100, 0.05)); Rep.mod({ imagem: 5, confianca: 5 }); return 'A live com eles foi linda: +' + fmt(n) + ' seguidores na Twitch.'; } },
    ],
  };

  // ---------- quando cada história começa ----------
  const MARCAS = ['TurboCola', 'Pastelaria Voadora', 'Fone Max', 'MegaByte', 'Energético Raio', 'Chiclete Bola'];
  const COMECOS = {
    hist_treta: () => {
      if (pf() < 80) return null;
      const lista = D.creators.filter(c => c.tox >= 0.2); const c = U.pick(lista); if (!c) return null;
      const f = Object.values(c.f).reduce((a, b) => a + b, 0), jogo = (D.gameById(c.niche[0]) || { name: 'Fortnite' }).name;
      return { id: c.id, name: c.name, f, jogo };
    },
    hist_viral: () => {
      const vs = G().videos.filter(v => v.status === 'publicado' && (v.plat === 'vision' || v.plat === 'clipz')); if (!vs.length) return null;
      const v = U.pick(vs.slice(-12)); return { vid: v.id, title: v.title, plat: v.plat, views: Math.round((pf() + 800) * U.rf(4, 15)), marca: U.pick(MARCAS), valor: Math.max(800, Math.round(pf() * 0.6 / 100) * 100) };
    },
    hist_evento: () => {
      if (pf() < 300) return null; const grandes = D.creators.filter(c => Object.values(c.f).reduce((a, b) => a + b, 0) > 300000); const g = U.pick(grandes);
      return { cidade: U.pick(['São Paulo', 'Rio de Janeiro', 'Belo Horizonte', 'Curitiba', 'Recife']), custo: 299.99, grande: g.name, gid: g.id, gf: Object.values(g.f).reduce((a, b) => a + b, 0) };
    },
    hist_apostas: () => pf() < 500 ? null : { site: U.pick(['BetaSorte', 'ApostaJá', 'GiroBet']), valor: Math.max(2000, Math.round(pf() * 1.5 / 100) * 100) },
    hist_agencia: () => pf() < 2000 || G().flags.agencia ? null : { ag: U.pick(['Talento Digital', 'Nuvem Agência', 'Estrela Creators']), marca: U.pick(MARCAS), valor: Math.max(3000, Math.round(pf() * 1.2 / 100) * 100) },
    hist_fa: () => { const fans = (G().viewers.list || []).filter(v => v.fol && v.w >= 2); const v = fans.length ? U.pick(fans) : null; return pf() < 50 ? null : { u: v ? v.u : U.pick(['pedrinho_fan', 'carol.games', 'luquinhas09']) }; },
  };
  const REPETE = { hist_treta: 25, hist_viral: 12, hist_evento: 30, hist_apostas: 60, hist_agencia: 9999, hist_fa: 40 };
  H.disponiveis = () => Object.keys(COMECOS).filter(id => { const f = est().feito[id]; return !f || (G().time.t - f.t) > REPETE[id] * 1440; });
  H.comecar = (id) => {
    const lista = id ? [id] : U.shuffle(H.disponiveis());
    for (const k of lista) { const d = COMECOS[k] && COMECOS[k](); if (d) { est().ult = SL.Clock.day(); return E.trigger(k, d); } }
    return null;
  };
  // de manhã, a cada 3 dias ou mais, ~40% de chance de começar uma história nova
  SL.bus.on('tick:day', day => {
    const G0 = G(); if (!G0 || G0.flags.noEvents || G0.flags.noHistoria) return;
    const h = est(); if (day - h.ult < 3 || G0.events.pending.length || (SL.Live && SL.Live.cur)) return;
    if (U.chance(0.4)) H.comecar();
  });
  // capítulos já vividos, do mais novo para o mais antigo (para a aba História)
  H.linha = () => G().events.log.filter(e => /^hist_/.test(e.id)).slice().reverse();
})(window.SL);
