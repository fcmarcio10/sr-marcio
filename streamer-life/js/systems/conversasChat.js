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

  // a cada minuto da live: continua as conversas abertas e às vezes começa uma nova
  CV.minuto = L => {
    if (!L || L.emoteOnly) return;
    L.conversas = L.conversas || [];
    const ctx = SL.Live.ctx();
    const presentes = [...L.present.keys()].map(id => SL.Viewers.byId(id)).filter(v => v && !v.ban && !v.npc);
    if (presentes.length < 2) return;
    // continua as conversas
    L.conversas = L.conversas.filter(c => {
      if (c.resta <= 0 || L.min - c.ult > 3) return false;
      if (!U.chance(0.55)) return true;                         // às vezes demora um pouco para responder
      const quem = c.membros[c.membros.length - 1] === c.membros[0] ? c.membros[1] : c.membros[0];
      let v = SL.Viewers.byId(quem);
      if (U.chance(0.25)) { const novo = U.pick(presentes.filter(p => !c.membros.includes(p.id))); if (novo) { v = novo; c.membros.push(novo.id); } }   // um terceiro entra
      if (!v || !L.present.has(v.id)) return false;
      const alvo = SL.Viewers.byId(c.membros.find(id => id !== v.id)) || v;
      const tipo = c.resta === 1 && U.chance(0.6) ? 'encerra' : (U.chance(0.7) ? c.tipo : U.pick(['concorda', 'ri', 'discorda']));
      fala(L, v, tipo, alvo, ctx); c.resta--; c.ult = L.min; c.membros.push(v.id);
      return c.resta > 0;
    });
    // começa uma nova: pega um comentário recente do público (muitos ficam sem resposta)
    if (L.conversas.length >= 3) return;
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
