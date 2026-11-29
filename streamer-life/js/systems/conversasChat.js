// Conversas entre espectadores no chat da live (nov/2026, pedido do dono: chat natural, sem moderador conversando).
// Um comentário do público pode virar conversa: alguém responde com @, um terceiro às vezes entra,
// o assunto dura de 1 a 4 mensagens e acaba. Muitas mensagens ficam sem resposta.
// Cada pessoa tem o seu ritmo (tl = quanto fala) e o jeito de escrever (C.style); o assunto segue o que
// estava sendo falado (jogo, momento da live, pergunta, zoeira, reclamação de anúncio, preço de inscrição).
(function (SL) {
  'use strict';
  const U = SL.U, D = SL.D;
  const CV = SL.ConversasChat = {};
  // falas de resposta por tipo de assunto ({u} = quem falou antes, {g} = jogo, {p} = situação do jogo)
  CV.FALAS = {
    concorda: ['n|@{u} pensei a mesma coisa', 'n|@{u} exatamente isso', 'h|@{u} falou tudo', 'n|@{u} né? também achei', 'n|@{u} assino embaixo', 'z|@{u} finalmente alguém com bom senso {kk}', 'n|@{u} verdade, reparei nisso também'],
    discorda: ['c|@{u} discordo, acho que foi bom', 't|@{u} nada a ver, foi azar', 'c|@{u} aí você viajou', 'n|@{u} eu acho o contrário', 't|@{u} não é bem assim não', 'z|@{u} essa opinião é de quem nunca jogou {kk}'],
    ri: ['z|@{u} {kk}', 'z|@{u} morri {kk}', 'z|@{u} não me faz rir no trabalho {kk}', 'z|@{u} essa foi boa', 'z|@{u} eu chorando aqui {kk}', 'z|@{u} parei {kk}'],
    jogo: ['t|@{u} {g} é assim mesmo, demora pra pegar o jeito', 't|@{u} no {g} isso acontece direto', 'n|@{u} eu jogo {g} também, é viciante', 't|@{u} a próxima parte do {g} é mais difícil', 'n|@{u} {p}', 't|@{u} dá pra fazer melhor usando o outro caminho', 'n|@{u} tá {p}'],
    pergunta: ['n|@{u} acho que é umas {n} da noite pra ele', 'n|@{u} ele falou disso no começo da live', 'n|@{u} pergunta de novo que ele responde', 'n|@{u} se não me engano é {g}', 'n|@{u} tem no Instagram dele', 'n|@{u} ele faz live quase todo dia'],
    chegada: ['n|@{u} bem-vindo(a)! a live tá boa hoje', 'h|@{u} chega mais, senta aí', 'n|@{u} chegou na hora certa', 'n|@{u} opa, seja bem-vindo(a)'],
    troll: ['n|@{u} ninguém te obrigou a ficar', 'n|ignorem o @{u}', 'n|@{u} vai procurar o que fazer', 'z|@{u} carente de atenção {kk}', 'n|@{u} respeita a live'],
    anuncio: ['c|@{u} verdade, muito anúncio', 'n|@{u} pelo menos ajuda o canal', 'c|@{u} toda hora intervalo, cansa', 'n|@{u} dá pra aproveitar e pegar água', 'z|@{u} já decorei o anúncio do colchão {kk}'],
    preco: ['c|@{u} tá salgado mesmo', 'n|@{u} pra mim vale, apoio o canal', 'n|@{u} achei justo', 'c|@{u} se baixar eu assino', 'n|@{u} o canal merece'],
    encerra: ['n|enfim, voltando pra live', 'n|bom, deixa eu assistir', 'n|@{u} é isso', 'n|@{u} kkk tá bom', 'n|@{u} falou!', 'n|@{u} justo'],
  };
  // (fim de nov/2026) assuntos que o próprio chat puxa, sem ser resposta a ninguém: cada um abre com uma fala
  // e os outros respondem dentro do assunto (concordando, zoando, contando a sua); às vezes alguém traz de volta pra live
  CV.ASSUNTOS = {
    futebol: { abre: ['n|alguém viu o jogo ontem?', 'c|meu time perdeu de novo, não aguento mais', 'n|quem vocês acham que leva o campeonato esse ano?', 'z|o juiz ontem tava de brincadeira né', 'n|alguém aqui joga bola no fim de semana?'],
      resp: ['n|@{u} vi sim, que jogo', 'c|@{u} nem me fala, perdi as esperanças', 'z|@{u} meu time é pior, pode ficar tranquilo {kk}', 'n|@{u} acho que dá pro meu time', 't|@{u} o meio de campo não tá criando nada', 'z|@{u} o juiz devia tá no FIFA {kk}', 'n|@{u} jogo toda quarta com o pessoal do serviço'] },
    comida: { abre: ['n|tô com fome assistindo essa live', 'n|o que vocês tão comendo aí?', 'z|pedi um lanche faz 1 hora e nada', 'n|pizza ou hambúrguer hoje?', 'n|alguém aí já jantou?'],
      resp: ['n|@{u} miojo, o clássico das lives', 'z|@{u} pizza fria de ontem {kk}', 'n|@{u} pizza sempre', 'n|@{u} hambúrguer, sem discussão', 'z|@{u} o entregador tá jogando também {kk}', 'n|@{u} pipoca aqui', 'n|@{u} acabei de fazer um café', 'c|@{u} não fala de comida, tô de dieta'] },
    escola: { abre: ['n|amanhã tem prova e eu aqui na live', 'z|alguém mais fugindo da lição de casa?', 'n|quem mais tá de férias?', 'n|alguém faz faculdade de TI aqui?'],
      resp: ['z|@{u} estuda depois, a live é mais importante {kk}', 'n|@{u} eu também, bora sofrer junto', 'n|@{u} boa sorte na prova!', 'n|@{u} faço ADS, sofrendo com cálculo', 'z|@{u} a lição pode esperar né {kk}', 'n|@{u} eu tô, finalmente'] },
    trabalho: { abre: ['n|acabei de chegar do serviço, que dia', 'c|amanhã acordo às 5 e tô aqui ainda', 'n|alguém trabalha de noite aqui?', 'z|assistindo escondido no trabalho'],
      resp: ['n|@{u} descansa aí, a live acalma', 'z|@{u} o chefe tá olhando {kk}', 'n|@{u} eu, de vigia, a live me salva', 'c|@{u} mesma coisa aqui, vida de CLT', 'n|@{u} merece, aproveita'] },
    clima: { abre: ['n|aqui tá chovendo muito', 'c|que calor hoje, socorro', 'n|aqui tá um frio danado', 'n|de onde vocês são?'],
      resp: ['n|@{u} aqui também, caiu a internet duas vezes', 'c|@{u} aqui tá 35 graus de noite', 'n|@{u} sou de BH', 'n|@{u} de Recife', 'n|@{u} de Curitiba, aqui tá frio', 'n|@{u} interior de SP', 'z|@{u} chuva + live = combinação perfeita', 'n|@{u} sou de Salvador'] },
    musica: { abre: ['n|qual música vocês tão ouvindo ultimamente?', 'n|o streamer devia colocar uma música de fundo', 'z|quem mais ouve lo-fi pra estudar?'],
      resp: ['n|@{u} funk e trap, sem vergonha', 'n|@{u} sertanejo raiz aqui', 'n|@{u} lo-fi o dia inteiro', 'z|@{u} só ouço trilha sonora de jogo {kk}', 'n|@{u} pagode no domingo', 'n|@{u} rock dos anos 2000'] },
    series: { abre: ['n|alguém assistindo alguma série boa?', 'n|qual anime vocês recomendam?', 'z|terminei uma série e fiquei sem rumo'],
      resp: ['n|@{u} tô vendo uma de investigação, muito boa', 'n|@{u} assiste aquele de pirata, é longo mas vale', 'z|@{u} a live é minha série agora {kk}', 'n|@{u} recomendo aquele de zumbi', 'n|@{u} eu revejo as mesmas de sempre'] },
    pet: { abre: ['n|meu gato deitou no teclado agora', 'z|meu cachorro tá latindo pra live', 'n|quem aí tem pet?'],
      resp: ['z|@{u} o gato quer participar {kk}', 'n|@{u} tenho dois gatos, dominam a casa', 'n|@{u} tenho um vira-lata, melhor cachorro', 'z|@{u} o cachorro é crítico de live {kk}', 'n|@{u} manda foto no Instagram dele'] },
    tech: { abre: ['n|tô vendo pelo celular, tá travando um pouco', 'n|vale a pena trocar a placa de vídeo agora?', 'n|alguém sabe um bom fone barato?', 'c|minha internet tá horrível hoje'],
      resp: ['n|@{u} aqui tá liso, deve ser sua internet', 'n|@{u} espera promoção, tá caro', 'n|@{u} pega um com fio, dura mais', 'c|@{u} a minha também, deve ser a operadora', 'n|@{u} baixa a qualidade pra 480p que resolve', 'n|@{u} o meu é baratinho e é bom'] },
    jogos: { abre: ['n|além de {g}, o que vocês jogam?', 'n|alguém joga Minecraft aqui?', 'n|o streamer devia jogar terror um dia', 'z|quem aqui é ruim no {g} igual eu?'],
      resp: ['n|@{u} jogo FIFA com os amigos', 'n|@{u} Minecraft todo dia', 'n|@{u} jogo de tudo um pouco', 'z|@{u} eu sou pior, pode ficar tranquilo {kk}', 'n|@{u} terror seria massa', 'n|@{u} só jogo no celular'] },
    meme: { abre: ['z|quem é você na fila do pão kkk', 'z|o chat hoje tá muito calmo', 'z|alguém mais tá aqui só pela conversa do chat?', 'z|chat, bora fazer barulho'],
      resp: ['z|@{u} eu {kk}', 'z|@{u} o chat é a melhor parte {kk}', 'z|@{u} bora!', 'z|@{u} presente', 'z|@{u} chat mais tranquilo da internet {kk}'] },
  };
  CV.VOLTA = ['n|enfim, voltando pra live', 'n|bora prestar atenção no jogo', 'n|chat, olha o que ele tá fazendo', 'n|o streamer nem tá vendo a gente conversando {kk}', 'n|chega de conversa, foco na live'];
  const tema = () => { const ks = Object.keys(CV.ASSUNTOS); return ks[Math.floor(U.rand() * ks.length)]; };
  const recentesT = [];
  // quem pode falar agora (respeita só seguidores / só membros)
  const podeFalar = (L, v) => !L.followersOnly && !L.membersOnly || (L.membersOnly ? SL.Live.ehMembro(v) : (v.fol || v.npc));

  // assunto a partir da mensagem original
  const assunto = m => {
    if (!m) return 'concorda';
    const t = (m.raw || '').toLowerCase();
    if (m.intent === 'troll' || m.tone === 'c' && /lixo|ruim|chato|para de|nada a ver/.test(t)) return 'troll';
    if (m.tema === 'anuncio') return 'anuncio';
    if (m.tema === 'preco') return 'preco';
    if (m.q) return 'pergunta';
    if (/primeira vez|cheguei|chegando|vim pelo|acabei de chegar/.test(t)) return 'chegada';
    if (m.tone === 'z' || /kk|rs|haha|:riso:/.test(t)) return U.chance(0.7) ? 'ri' : 'concorda';
    if (m.tone === 't' || m.intent === 'moment') return U.chance(0.6) ? 'jogo' : (U.chance(0.5) ? 'concorda' : 'discorda');
    if (m.tone === 'c') return U.chance(0.5) ? 'discorda' : 'concorda';
    return U.pick(['concorda', 'jogo', 'concorda', 'discorda']);
  };
  const tom = s => s.split('|')[0];
  const texto = s => s.slice(s.indexOf('|') + 1);
  const recentes = new Map();   // evita repetir a mesma fala de resposta seguida
  const escolhe = tipo => { const lista = CV.FALAS[tipo] || CV.FALAS.concorda; const r = recentes.get(tipo) || []; const livres = lista.filter(x => !r.includes(x)); const it = U.pick(livres.length ? livres : lista); r.push(it); if (r.length > Math.min(4, lista.length - 1)) r.shift(); recentes.set(tipo, r); return it; };

  const fala = (L, v, tipo, alvo, ctx) => {
    const linha = escolhe(tipo); let t = SL.Chat.fill(texto(linha), v, Object.assign({}, ctx, { u: alvo.u, n: SL.Clock.HORA }));
    t = SL.Chat.style(t, v, tom(linha));
    const m = SL.Chat.msg(v, t, { kind: 'msg', intent: 'conversa', tone: tom(linha), target: alvo.u });
    SL.Live.pushMsg(m); return m;
  };

  const falaLinha = (L, v, linha, alvo, ctx) => {
    let t = SL.Chat.fill(texto(linha), v, Object.assign({}, ctx, { u: alvo ? alvo.u : '', n: SL.Clock.HORA }));
    t = SL.Chat.style(t, v, tom(linha));
    const m = SL.Chat.msg(v, t, { kind: 'msg', intent: 'conversa', tone: tom(linha), target: alvo ? alvo.u : null, tema: 'papo' });
    SL.Live.pushMsg(m); return m;
  };
  // começa um assunto do zero (futebol, comida, escola, clima...)
  CV.puxaAssunto = (L, presentes, ctx) => {
    let k = tema(); for (let i = 0; i < 4 && recentesT.includes(k); i++) k = tema();
    recentesT.push(k); if (recentesT.length > 5) recentesT.shift();
    const quem = U.wpick(presentes, p => 0.3 + (p.tl || 0.2) * 2 + (p.a === 'comunicativo' ? 0.8 : 0)); if (!quem) return;
    const m = falaLinha(L, quem, U.pick(CV.ASSUNTOS[k].abre), null, ctx); if (m) m.target = null;
    L.conversas.push({ tema: k, tipo: 'concorda', membros: [quem.id], resta: U.ri(2, 5), ult: L.min });
  };

  // a cada minuto da live: continua as conversas abertas e às vezes começa uma nova
  CV.minuto = L => {
    if (!L || L.emoteOnly) return;
    L.conversas = L.conversas || [];
    const ctx = SL.Live.ctx();
    const presentes = [...L.present.keys()].map(id => SL.Viewers.byId(id)).filter(v => v && !v.ban && !v.npc && podeFalar(L, v));
    if (presentes.length < 2) return;
    // continua as conversas
    L.conversas = L.conversas.filter(c => {
      if (c.resta <= 0 || L.min - c.ult > 3) return false;
      if (!U.chance(0.55)) return true;                         // às vezes demora um pouco para responder
      let quem = c.membros[c.membros.length - 1] === c.membros[0] ? c.membros[1] : c.membros[0];
      if (!quem || (c.tema && U.chance(0.5))) { const novo = U.pick(presentes.filter(p => p.id !== c.membros[c.membros.length - 1])); if (novo) quem = novo.id; }   // no papo solto, gente diferente entra
      let v = SL.Viewers.byId(quem);
      if (U.chance(0.25)) { const novo = U.pick(presentes.filter(p => !c.membros.includes(p.id))); if (novo) { v = novo; c.membros.push(novo.id); } }   // um terceiro entra
      if (!v || !L.present.has(v.id)) return false;
      const alvo = SL.Viewers.byId(c.membros.find(id => id !== v.id)) || v;
      if (c.tema) { const linha = c.resta === 1 && U.chance(0.35) ? U.pick(CV.VOLTA) : U.pick(CV.ASSUNTOS[c.tema].resp); falaLinha(L, v, linha, alvo, ctx); c.resta--; c.ult = L.min; c.membros.push(v.id); return c.resta > 0; }
      const tipo = c.resta === 1 && U.chance(0.6) ? 'encerra' : (U.chance(0.7) ? c.tipo : U.pick(['concorda', 'ri', 'discorda']));
      fala(L, v, tipo, alvo, ctx); c.resta--; c.ult = L.min; c.membros.push(v.id);
      return c.resta > 0;
    });
    // começa uma nova: pega um comentário recente do público (muitos ficam sem resposta)
    if (L.conversas.length >= 3) return;
    if (!L.conversas.some(c => c.tema) && U.chance(Math.min(0.3, 0.06 + presentes.length * 0.008))) return CV.puxaAssunto(L, presentes, ctx);
    const ritmo = Math.min(0.55, 0.12 + presentes.length * 0.012);
    if (!U.chance(ritmo)) return;
    const cand = L.chat.slice(-14).filter(m => m.vid && m.kind === 'msg' && !m.respondida && L.present.has(m.vid) && m.intent !== 'conversa');
    if (!cand.length) return;
    const orig = U.pick(cand); orig.respondida = true;
    const autor = SL.Viewers.byId(orig.vid); if (!autor) return;
    // quem responde: quem fala mais tem mais chance (cada um tem seu jeito)
    const resp = U.wpick(presentes.filter(p => p.id !== autor.id), p => 0.2 + (p.tl || 0.2) * 2 + (p.a === 'comunicativo' ? 0.6 : 0));
    if (!resp) return;
    const tipo = assunto(orig);
    fala(L, resp, tipo, autor, ctx);
    L.conversas.push({ tipo, membros: [autor.id, resp.id], resta: U.ri(0, 3), ult: L.min });
  };
  SL.bus.on('live:minute', L => CV.minuto(L));
})(window.SL);
