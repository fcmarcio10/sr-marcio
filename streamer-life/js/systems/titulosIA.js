// IA de títulos da live (nov/2026, refeita a pedido do dono).
// O título nasce do contexto: o jogo e o que se faz nele (FIFA não "zera", Minecraft tem dias e construções,
// terror tem capítulos e reta final), quantas lives você já fez naquele jogo (primeira vez x continuação),
// o momento do canal (meta de seguidores perto, sequência de lives, recorde) e os títulos usados há pouco
// (não repete o mesmo nem o mesmo "molde" seguido).
(function (SL) {
  'use strict';
  const U = SL.U, D = SL.D, G = () => SL.G;
  const T = SL.Titulos = {};
  const pick = a => a[Math.floor(Math.random() * a.length)];

  // quantas lives já fez no jogo e a sequência de dias com live
  const vezes = gid => (G().lives || []).filter(l => l.game === gid).length;
  const ESTACOES = ['primavera', 'verão', 'outono', 'inverno'];
  const TIMES = ['Bahia', 'Ceará', 'Coritiba', 'Goiás', 'América-MG', 'Sport', 'Ponte Preta', 'Juventude'];
  const ELOS = ['Ferro', 'Bronze', 'Prata', 'Ouro', 'Platina', 'Esmeralda', 'Diamante', 'Mestre'];
  const RANKS_SF = ['Rookie', 'Iron', 'Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Master'];
  const LUTADORES = ['Ryu', 'Chun-Li', 'Ken', 'Juri', 'Luke', 'Cammy', 'Guile', 'Kimberly'];
  const LOCAIS_BR = ['Cidade Arranha-Céu', 'Vila Fazendinha', 'Porto Pesqueiro', 'Ilha do Farol', 'Pico Gelado'];
  const PROJ_MC = ['a primeira base', 'uma casa na árvore', 'um castelo de pedra', 'uma vila de verdade', 'uma fazenda automática', 'um farol na praia', 'uma cidade medieval'];
  const ASSUNTOS = ['a vida de streamer', 'os jogos que marcaram minha infância', 'como foi a semana', 'os planos pro canal', 'perguntas de vocês', 'histórias de vergonha', 'comida de madrugada'];

  // cada jogo: títulos de primeira vez (p) e de continuação (c); {x} são preenchidos pelo contexto
  const BANCO = {
    golplaca: {
      p: ['Primeira live de FIFA 27: montando meu Ultimate Team', 'FIFA 27 chegou: primeiras partidas e primeiras broncas'],
      c: ['Rumo à Divisão {div} no Ultimate Team', 'Modo carreira com o {time}: temporada {temp}', 'Weekend League valendo: meta de {vit} vitórias', 'Abrindo pacotes até vir um craque', 'Só vale gol de fora da área hoje', 'Draft com o chat escolhendo meu time', 'Do {time} até a Libertadores: temporada {temp}', 'Pro Clubs com inscritos: falta zagueiro!'],
    },
    zonafinal: {
      p: ['Primeira vez no Fortnite: alguém me ensina a construir?', 'Caindo no Fortnite pela primeira vez'],
      c: ['Atrás da vitória #{vit} da temporada', 'Só posso cair em {local}', 'Squad com inscritos: bora pro top 1', 'Chat escolhe onde eu caio', 'Sem construir até o top 10', 'Arena: subindo de divisão hoje', 'Desafio: vitória só com arma cinza'],
    },
    corredor13: {
      p: ['Primeira vez no Resident Evil Requiem (sem spoiler no chat!)', 'Resident Evil Requiem: começando com as luzes apagadas'],
      c: ['Resident Evil Requiem — parte {parte}', 'Capítulo {cap}: alguém segura minha mão', 'Parte {parte}: munição acabando e coragem também', 'Só com a faca até o próximo save', 'Jogando de fone e no escuro: parte {parte}'],
      fim: ['Reta final do Resident Evil Requiem: zerando hoje?', 'Último capítulo: o chefe final me espera'],
    },
    turbo: {
      p: ['Forza Horizon 6: primeiro carro, primeira corrida', 'Chegando no festival do Forza Horizon 6'],
      c: ['Campeonato do festival — corrida {n}', 'Montando o carro dos sonhos no Forza', 'Carro popular contra superesportivo', 'Tunando com as ideias do chat', 'Atrás do tempo mais rápido da pista', 'Racha com inscritos no Forza'],
    },
    lendas: {
      p: ['Primeira ranqueada de LoL: o que pode dar errado?', 'Aprendendo League of Legends do zero com o chat'],
      c: ['Ranqueada: do {elo} ao {elo2} hoje', 'Aprendendo um campeão novo na ranqueada', 'Main suporte até subir de elo', 'Só aceito jogo de virada', 'Melhor de 3 com o chat torcendo', 'Duo com inscrito: rumo ao {elo2}'],
    },
    blocolandia: {
      p: ['Primeiro dia no Minecraft: construindo a base', 'Mundo novo no Minecraft: sobrevivendo à primeira noite'],
      c: ['Minecraft dia {n}: construindo {proj}', 'Sobrevivência dia {n}: indo atrás de diamante', 'Primeira ida ao Nether (deseja sorte)', 'Construindo {proj} com ideias do chat', 'Será que sobrevivo mais uma noite? Dia {n}', 'Explorando o mundo: dia {n} de survival'],
    },
    punho: {
      p: ['Primeira vez no Street Fighter 6: aprendendo os comandos', 'Escolhendo meu main no Street Fighter 6'],
      c: ['Ranqueada: rumo ao {rank}', 'Treinando combo de {lutador} até sair', 'Lobby aberto: vem pro pau, chat', 'Só {lutador} até subir de rank', 'Desafio: 5 vitórias seguidas no ranqueado'],
    },
    xeque: {
      p: ['Primeiras partidas no Chess.com: me ensina, chat', 'Xadrez com o chat: primeira live'],
      c: ['Rating {rating} hoje? Partidas rápidas', 'Abertura nova pro chat aprender comigo', 'Blitz até perder 3 seguidas', 'Chat escolhe minhas jogadas', 'Rumo aos {rating2} de rating'],
    },
    fazendinha: {
      p: ['Primeiro dia no Stardew Valley: fazenda herdada!', 'Começando minha fazenda no Stardew Valley'],
      c: ['Ano {ano}, {estacao}: dia {n} na fazenda', 'Plantando pro festival de {estacao}', 'Tentando casar no Stardew (ajuda, chat)', 'Pescando até pegar o peixe lendário', 'Fazenda dos sonhos: expandindo o celeiro'],
    },
    estrela: {
      p: ['Começando do zero no GTA 6', 'Primeira live de GTA 6: chegando na cidade'],
      c: ['GTA 6 — missão {n} da história', 'Roleplay: primeiro dia de trabalho honesto', 'Perseguição de 5 estrelas: quanto eu aguento?', 'Juntando dinheiro pra primeira casa no GTA', 'Explorando o mapa do GTA 6 com o chat'],
    },
    pixel: {
      p: ['Tetris: aquecendo os dedos na primeira live', 'Tetris raiz: até onde eu chego?'],
      c: ['Batendo meu recorde: {rec} pontos', 'Só vale Tetris de 4 linhas', 'Speedrun de 40 linhas: abaixo de {tempo}?', 'Tetris até o nível {nivel}'],
    },
    conversa: {
      p: ['Primeira live só de papo: bora se conhecer', 'Conversando com vocês: me pergunta qualquer coisa'],
      c: ['Papo sobre {assunto}', 'Respondendo as perguntas do chat', 'Contando como foi a semana', 'Sexta de conversa: {assunto}', 'Café e papo com o chat'],
    },
    react: {
      p: ['Primeiro react: mandem os vídeos', 'Reagindo aos vídeos que vocês mandaram'],
      c: ['Reagindo aos cortes do canal', 'React: os vídeos mais vistos da semana', 'Reagindo aos vídeos que vocês mandaram (parte {parte})', 'React de vídeos de quando eu comecei'],
    },
  };

  const preencher = (t, gid, n) => {
    const cf = { div: Math.max(1, 10 - Math.floor(n / 3)), time: TIMES[(n + gid.length) % TIMES.length], temp: 1 + Math.floor(n / 4), vit: 3 + n, local: pick(LOCAIS_BR), parte: n + 1, cap: Math.min(12, 1 + Math.floor(n * 0.8)),
      n: n + 1, elo: ELOS[Math.min(ELOS.length - 2, Math.floor(n / 3))], elo2: ELOS[Math.min(ELOS.length - 1, Math.floor(n / 3) + 1)], proj: PROJ_MC[Math.min(PROJ_MC.length - 1, Math.floor(n / 2))],
      rank: RANKS_SF[Math.min(RANKS_SF.length - 1, 1 + Math.floor(n / 3))], lutador: LUTADORES[(n + 3) % LUTADORES.length], rating: 800 + n * 60, rating2: Math.ceil((900 + n * 60) / 100) * 100,
      ano: 1 + Math.floor(n / 8), estacao: ESTACOES[Math.floor(n / 2) % 4], rec: (12 + n * 3) * 1000, tempo: Math.max(40, 120 - n * 6) + 's', nivel: 10 + n, assunto: pick(ASSUNTOS) };
    return t.replace(/\{(\w+)\}/g, (m, k) => cf[k] != null ? cf[k] : m);
  };
  // extras do momento do canal
  const extrasCanal = gid => {
    const g = G(), P = g.ch.pulso, out = [];
    const meta = g.ch.metas && g.ch.metas.on ? g.ch.metas.seg : 0;
    if (meta && meta > P.f && meta - P.f <= Math.max(10, meta * 0.15)) out.push('Rumo aos ' + U.num(meta) + ' seguidores! ' + (D.gameById(gid) || {}).name);
    const dias = new Set((g.lives || []).slice(-10).map(l => SL.Clock.day(l.t0))); if (dias.size >= 5) out.push('Live todo dia: ' + (D.gameById(gid) || {}).name + ' de novo!');
    return out;
  };

  T.sugerir = gid => {
    const g = G(); const n = vezes(gid); const b = BANCO[gid] || BANCO.conversa;
    let pool = n === 0 ? b.p.slice() : b.c.slice();
    if (gid === 'corredor13' && n >= 6) pool = pool.concat(b.fim, b.fim);
    pool = pool.map(t => ({ molde: t, t: preencher(t, gid, n) })).concat(n > 0 ? extrasCanal(gid).map(t => ({ molde: t, t })) : []);
    const usados = (g.ch.titulos || []).slice(-15);
    const moldes = (g.ch.titMoldes || []).slice(-4);
    let livres = pool.filter(x => !usados.includes(x.t) && !moldes.includes(x.molde));
    if (!livres.length) livres = pool.filter(x => !usados.includes(x.t));
    if (!livres.length) livres = pool;
    const esc = pick(livres);
    (g.ch.titMoldes = g.ch.titMoldes || []).push(esc.molde); if (g.ch.titMoldes.length > 8) g.ch.titMoldes.shift();
    return esc.t.slice(0, 90);
  };
  // guarda o título que foi ao ar (para não sugerir de novo tão cedo)
  T.usou = t => { const g = G(); (g.ch.titulos = g.ch.titulos || []).push(t); if (g.ch.titulos.length > 30) g.ch.titulos.shift(); };
  SL.bus.on('live:start', L => { if (L && L.title) T.usou(L.title); });
})(window.SL);
