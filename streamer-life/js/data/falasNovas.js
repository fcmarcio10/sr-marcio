/* Falas novas (nov/2026, pedido do dono: WhatsApp e live menos repetitivos).
   Somam às listas que já existem em chatlines.js e texts.js. Sem repetir nas últimas mensagens:
   a live usa o sorteio do chatSystem (que evita as falas recentes) e o WhatsApp usa SL.U.pickNovo. */
'use strict';
(function (SL) {
  const C = SL.D.chat, T = SL.D.T, U = SL.U;
  const soma = (lista, novas) => { if (Array.isArray(lista)) novas.forEach(x => { if (!lista.includes(x)) lista.push(x); }); };

  // sorteio sem repetir as últimas falas da mesma lista (não vai para o salvamento)
  const usados = {};
  U.pickNovo = (lista, chave, guarda) => {
    if (!lista || !lista.length) return '';
    const k = chave || 'geral', u = usados[k] || (usados[k] = []); const max = Math.min(guarda || 8, lista.length - 1);
    const livres = lista.filter(x => !u.includes(x)); const it = U.pick(livres.length ? livres : lista);
    u.push(it); while (u.length > max) u.shift(); return it;
  };

  // ================= LIVE (chat) =================
  soma(C.chatter, [
    'n|cheguei bem na hora do café', 'n|deixei a louça pra depois, prioridades {kk}', 'z|minha mãe acha que eu tô estudando', 'n|tô no ônibus vendo a live',
    'n|essa live tá me salvando de um dia horrível', 'h|que energia boa hoje', 'n|alguém do Sul aí? tá um frio aqui', 'n|aqui em São Paulo tá garoando',
    'n|alguém de Goiás no chat?', 'n|alguém do Rio aí?', 'z|vim pela live, fiquei pelo chat {kk}', 'n|essa trilha sonora é muito boa',
    'n|chat hoje tá educado, gostei', 'z|o chat tá mais rápido que minha internet', 'n|primeira vez que eu consigo pegar a live do começo', 'h|melhor horário de live do Brasil',
    'n|tô de folga amanhã, vou ficar até o fim', 'z|alguém mais esqueceu o arroz no fogo? {kk}', 'n|vou pegar um lanche e já volto', 'n|voltei, perdi o quê?',
    'n|meu gato tá vendo a live comigo', 'n|meu cachorro dormiu no meu pé', 'z|o Wi-Fi aqui de casa tá pedindo socorro', 'n|tô vendo pelo celular deitado',
    'h|cada live melhor que a outra', 'n|que conversa boa hoje', 'z|o {s} tá mais falante que o normal {kk}', 'n|eu deveria estar dormindo, mas não consigo sair daqui',
    'n|o canal tá crescendo, dá pra ver', 'n|coloquei a live na TV da sala', 'z|minha vó perguntou se você é da novela', 'h|tá bonito o cenário hoje',
    'n|amanhã tem live também?', 'n|alguém mais trabalha no turno da noite?', 'z|eu sou o único que fica até o fim de toda live?', 'n|chat, quanto tá a pizza aí na cidade de vocês?',
    'h|hoje eu fico até acabar', 'n|só passei pra deixar o like', 'z|o chat tá com mais energia que o streamer {kk}', 'n|tô aprendendo muito com essa live',
  ]);
  soma(C.greet_first, [
    'n|cheguei agora, me recomendaram teu canal', 'n|um amigo mandou o link, vim ver', 'h|achei o canal hoje e já gostei', 'n|boa noite! sou novo(a) por aqui',
    'q|primeira vez aqui, essa live é todo dia?', 'n|vi um corte teu e vim conferir', 'z|o algoritmo me trouxe, vamos ver no que dá {kk}', 'n|chegando de mansinho',
    'n|vim pelo corte do TikTok', 'h|o corte me convenceu, cheguei', 'n|tava procurando live de {g} e achei aqui', 'n|primeira vez, já deixei o follow',
  ]);
  soma(C.compliment, [
    'h|teu jeito de jogar é muito bom de assistir', 'h|a qualidade da live melhorou muito', 'n|o áudio tá ótimo hoje', 'h|você explica tudo muito bem',
    'h|essa live tem uma vibe diferente', 'n|dá gosto de ver o canal crescendo', 'h|tu merece muito mais gente aqui', 'h|melhor streamer pequeno que eu conheço',
    'n|tua risada é contagiante', 'h|já indiquei pros meus amigos',
  ]);
  soma(C.attention, [
    'n|{s}, manda um salve pra mim!', 'n|lê o meu, por favor {kk}', 'z|tô aqui faz uma hora esperando um oi', 'n|{s}, olha o chat!', 'n|manda um abraço pra galera de casa',
  ]);
  soma(C.leave, [
    'n|amanhã acordo cedo, fui! boa live', 'n|bateria acabando, até a próxima', 'n|vou nessa, mas deixo a live rodando no fundo', 'n|tenho prova amanhã, fui estudar {kk}',
    'n|a janta chegou, até mais!', 'n|fui, mas volto na próxima', 'n|valeu pela live, boa noite a todos', 'z|minha mãe mandou desligar, tchau {kk}',
  ]);

  // ================= WHATSAPP =================
  const npc = T.npcMsgs;
  soma(npc.mae, [
    'Fiz feijão hoje, guardei um pote pra você.', 'Sua tia perguntou de você, manda um oi pra ela.', 'Vi que você ganhou seguidores, tô contando pra todo mundo!',
    'Não esquece de tomar água, viu? Essas lives cansam.', 'Comprei um casaco pra você, tá frio essas noites.', 'Domingo tem almoço aqui, vem?',
    'Seu pai disse que quer aprender a ver suas lives.', 'Me explica de novo como faz pra seguir o canal?', 'Sonhei com você ontem, tá tudo bem?',
    'Tô fazendo aquela lasanha. Quer que eu leve aí?',
  ]);
  soma(npc.duda, [
    'Ontem eu fiquei até o fim da tua live kkkkk', 'Bora no cinema? Tô doida pra ver aquele filme.', 'Teu corte no TikTok tá rodando no grupo da faculdade!',
    'Tenho uma ideia de vídeo pra você, depois te conto.', 'Achei uma cafeteria nova, bora conhecer?', 'Me manda o horário da próxima live que eu aviso a galera.',
    'Tá sumido(a)! Tá tudo bem por aí?', 'Fiz um desenho do teu personagem, olha depois.',
  ]);
  soma(npc.rafa, [
    'Achei uma placa de vídeo boa e barata, te interessa?', 'Teu microfone tá chiando um pouco, troca o cabo.', 'Bora um x1 depois da live?',
    'Montei um PC pra um cliente igualzinho ao que você precisa kkk', 'Vi teu clipe, que jogada foi aquela!', 'Se o PC esquentar demais me avisa, pode ser a pasta térmica.',
    'Tô com fone sobrando aqui, quer?', 'Hoje tem atualização do jogo, já baixou?',
  ]);
  soma(npc.partner, [
    'Guardei um pedaço de bolo pra você.', 'Hoje você tá liberado(a) da live? Queria te ver.', 'Assisti tua live inteira, tô orgulhoso(a).',
    'Bora pedir uma pizza e ver um filme?', 'Lembra de descansar, tá bom?', 'Achei uma música que é a nossa cara.',
  ]);
  soma(npc.crush, [
    'Acabei de ver um corte teu, ri demais.', 'Você vai fazer live hoje?', 'Bora tomar um açaí qualquer dia desses?', 'Sua voz na live é bem diferente da pessoalmente haha',
    'Tava pensando no que você falou aquele dia.',
  ]);
  const cr = T.creatorMsgs;
  soma(cr.collab, ['Minha comunidade vive pedindo uma live com você. Bora?', 'Que tal um desafio junto? Quem perder paga um mico ao vivo.', 'Tô montando um campeonato entre amigos, quer entrar?', 'Faz tempo que quero fazer uma collab contigo, bora marcar?']);
  soma(cr.congrats, ['Teu canal tá voando, que orgulho de ver!', 'Vi teu número de seguidores, que salto!', 'Aquele corte teu viralizou no meu feed, parabéns!', 'Você mereceu cada inscrito.']);
  soma(cr.advice, ['Responde os comentários no começo, isso prende a galera.', 'Corte curto rende mais que vídeo longo no começo.', 'Descansa um dia na semana, senão a cabeça não aguenta.', 'Thumbnail com rosto e pouco texto funciona melhor.', 'Faz live sempre no mesmo horário, a galera se acostuma.']);
  soma(cr.thanks, ['Valeu demais pelo apoio na minha live!', 'A tua comunidade é muito gente boa, obrigado!', 'Fico te devendo uma, valeu!']);

  // fãs no WhatsApp/Instagram (antes eram 5 frases fixas)
  T.fanMsgs = [
    'Oi! Só queria dizer que suas lives me ajudam a relaxar depois do trabalho.', 'Assisto desde o começo, continua assim!', 'Meu sonho é ser streamer também. Alguma dica?',
    'Seu último vídeo me fez rir demais.', 'Passei por um momento difícil e tuas lives me ajudaram muito. Obrigado(a).', 'Mostrei teu canal pra minha irmã e agora ela também assiste!',
    'Que microfone você usa? O som é muito bom.', 'Você podia fazer uma live mais cedo de vez em quando, meu horário não deixa.', 'Fiz um fan art seu, posso te mandar?',
    'Teu corte apareceu pra mim três vezes hoje kkkk', 'Eu sou aquele(a) do chat que sempre chega primeiro haha', 'Vi tua live no ônibus, quase perdi o ponto.',
    'Qual é o próximo jogo que você vai jogar?', 'Teu canal merece muito mais seguidores.', 'Comecei a fazer live por tua causa!', 'Me ajuda: como você edita os cortes?',
    'Valeu por ter lido meu comentário ontem, fiquei feliz demais.', 'Você é muito engraçado(a), nunca muda.', 'Queria muito uma live de {g}!', 'Já compartilhei teu canal no grupo da família.',
  ];
  T.fanRespostas = ['Aaaah você respondeu!! Ganhei o dia.', 'Não acredito que você respondeu! Vou printar.', 'Obrigado(a)!! Vou contar pra todo mundo.', 'Sério, isso me deixou muito feliz.', 'Vou estar na próxima live com certeza!', 'Agora sim virei fã de verdade.'];
  T.esperaMsgs = ['Fiquei te esperando... tá tudo bem?', 'Sério que você esqueceu?', 'Esperei quase uma hora. Poxa.', 'Ué, cadê você? Combinamos, lembra?', 'Fiquei plantado(a) esperando. Da próxima avisa.', 'Tudo bem, imprevisto acontece. Mas me avisa, tá?'];
})(window.SL);

/* Comentários de posts e vídeos (nov/2026): muito mais variados, de acordo com o tamanho do perfil,
   com perguntas, brincadeiras, críticas e seguidores respondendo uns aos outros. */
(function (SL) {
  'use strict';
  const T = SL.D.T;
  const soma = (lista, novas) => novas.forEach(x => { if (!lista.includes(x)) lista.push(x); });
  soma(T.pcomments.texto, ['Muito real isso', 'Me identifiquei demais', 'Que fase boa do canal', 'Kkkk você não existe', 'Bom saber, valeu!', 'Fala mais disso na live', 'Faz um vídeo sobre isso', 'Concordo em partes', 'Quem mais leu isso com a voz dele(a)?', 'Esse post me salvou o dia']);
  soma(T.pcomments.foto, ['Que setup bonito, quanto custou?', 'Iluminação ficou top', 'Qual é esse monitor?', 'Essa cadeira é confortável?', 'Arrumado demais, parece foto de revista', 'Cadê a bagunça de verdade? kkk', 'Esse canto ficou muito aconchegante', 'Foto de capa de álbum', 'Quero o link de tudo', 'Muito estiloso']);
  soma(T.pcomments.enquete, ['Votei na segunda, desculpa', 'Fiquei em dúvida entre duas', 'Faz as duas coisas!', 'Votei e chamei os amigos pra votar', 'Já sei quem vai ganhar']);
  soma(T.pcomments.polemica, ['Falou o que muita gente pensa', 'Apaga antes que dê ruim kkk', 'Respeito sua opinião, mas não é bem assim', 'Que coragem postar isso', 'O chat vai pegar fogo hoje']);
  T.pcomments.pergunta = ['Que horas é a próxima live?', 'Vai ter vídeo novo essa semana?', 'Qual jogo você mais gosta?', 'Me responde uma pergunta na live?', 'Qual teu microfone?', 'Você é de qual cidade?', 'Vai fazer collab com quem?', 'Tem algum dia de folga na semana?'];
  T.pcomments.zoeira = ['Primeiro comentário, cheguei antes de todo mundo', 'Postou e saiu correndo kkkk', 'Isso é post de quem tá sem ideia de vídeo kkk', 'Meu feed só tem você hoje', 'Mais tarde eu leio, juro'];
  T.pcomments.pequeno = ['Acompanho desde o começo, orgulho', 'Esse perfil vai crescer muito', 'Quando ficar famoso(a) lembra de mim', 'Um dos poucos que eu acompanho de verdade'];
  T.pcomments.grande = ['Que perfil grande, merecido', 'Vim pelo explorar', 'Me nota por favor', 'Mal posta e já tem mil comentários kkk', 'Lembro quando tinha poucos seguidores'];
  T.pcomments.negativo = ['Já foi melhor', 'Esperava mais', 'Tá postando muito pouco', 'Volta a fazer o que fazia antes', 'Não gostei, mas sigo acompanhando'];
  T.respostasComentario = ['@{u} concordo demais', '@{u} kkkkk verdade', '@{u} também quero saber', '@{u} ele já respondeu isso na live', '@{u} nada a ver kkk', '@{u} pensei a mesma coisa', '@{u} respeita o criador', '@{u} isso mesmo', '@{u} hahaha boa', '@{u} na moral, verdade'];
  soma(T.vcomments.great, ['Edição absurda, quem edita?', 'Esse merecia estar em alta', 'Assisti duas vezes seguidas', 'O ritmo do vídeo tá perfeito', 'Melhor do que muito canal grande']);
  soma(T.vcomments.good, ['Gostei bastante, faz parte 2', 'Bom vídeo pra ver no almoço', 'A thumbnail me pegou kkk', 'Valeu o clique']);
  soma(T.vcomments.meh, ['Já vi melhores no canal', 'O áudio tá um pouco baixo', 'Faltou um final melhor', 'Dava pra cortar uns minutos']);
  soma(T.vcomments.bad, ['O começo demora demais', 'Não entendi o propósito', 'Volta com os vídeos antigos']);
  T.vcomments.pergunta = ['Que jogo é esse?', 'Qual programa você usa pra editar?', 'Vai ter live hoje?', 'Quanto tempo levou pra fazer?', 'Onde compra essa cadeira?'];
})(window.SL);

// (fim de nov/2026) comentários de vídeo sobre outras coisas e respostas entre quem comenta
(function (SL) {
  const T = SL.D.T;
  T.vcomments.papo = ['Assistindo isso às 3 da manhã em vez de dormir', 'Quem tá vendo em 2027?', 'Vim pelo TikTok e fiquei', 'Assistindo no ônibus indo pro trabalho', 'Meu irmão que me mostrou esse canal', 'Assistindo no intervalo da faculdade', 'Alguém de Minas por aqui?', 'Comentando pra ajudar no algoritmo', 'Vídeo perfeito pra assistir jantando', 'Meu gato assistiu comigo', 'Choveu o dia todo aqui, salvou meu dia', 'Quem mais coloca no 2x e depois volta pro normal?', 'Primeira vez que comento em um vídeo', 'Esse canal merece muito mais inscritos'];
  T.respostasPapo = ['@{u} eu também kkkk', '@{u} de BH aqui!', '@{u} somos dois', '@{u} vai dormir kkkk', '@{u} o algoritmo agradece', '@{u} mesmo caminho que eu', '@{u} gato tem bom gosto', '@{u} isso, ajuda o canal', '@{u} de Juiz de Fora presente', '@{u} merece mesmo'];
})(window.SL);
