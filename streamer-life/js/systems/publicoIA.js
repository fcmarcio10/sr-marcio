// Público mais esperto (nov/2026): cada espectador tem tolerância própria a anúncio e opinião sobre o preço
// do membro; reclama no chat do jeito dele, alguns saem, outros ficam mesmo chateados. E as metas da live
// (seguidores e membros) aparecem na tela e dão +10% na chance de alguém seguir ou assinar.
(function (SL) {
  'use strict';
  const U = SL.U, G = () => SL.G;
  const P = SL.PublicoIA = {};
  // tolerância fixa de cada pessoa (0 = odeia anúncio, 1 = nem liga), tirada do id para não mudar entre lives
  P.tol = v => { if (v.adTol == null) { let h = 0; for (const ch of String(v.id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; v.adTol = (h % 1000) / 1000; } return v.adTol; };

  P.RECLAMA_AD = ['c|de novo anúncio?', 'c|toda hora intervalo, cansa', 'c|{s}, menos propaganda pf', 'c|anúncio de 2 minutos é brincadeira', 'z|já decorei o anúncio do colchão {kk}', 'c|vou ali e volto quando acabar a propaganda', 'c|mais anúncio que live hoje', 'n|entendo que paga as contas, mas tá demais', 'c|três anúncios em meia hora??', 'z|o patrocinador oficial da live: o intervalo {kk}'];
  P.ACEITA_AD = ['n|de boa, anúncio ajuda o canal', 'n|vou pegar uma água no intervalo', 'n|pelo menos foi curtinho', 'h|apoio o canal, pode rodar'];
  P.CARO = ['c|{preco} por mês tá salgado pra um canal desse tamanho', 'c|se fosse 4,99 eu assinava', 'n|o membro tá caro, mas o canal é bom', 'c|{preco}? vou esperar baixar', 'n|achei caro o membro, sinceramente'];
  P.JUSTO = ['h|4,99 é barato, já assinei', 'n|o preço do membro tá justo', 'h|por esse preço vale apoiar', 'n|assinei, é menos que um lanche'];

  const diz = (L, v, linha, tema, extra) => {
    const tom = linha.split('|')[0]; let t = linha.slice(2);
    t = SL.Chat.fill(t.replace('{preco}', extra || ''), v, SL.Live.ctx()); t = SL.Chat.style(t, v, tom);
    const m = SL.Chat.msg(v, t, { kind: 'msg', tone: tom, intent: 'opiniao' }); m.tema = tema; SL.Live.pushMsg(m);
  };
  const presentes = L => [...L.present.keys()].map(id => SL.Viewers.byId(id)).filter(v => v && !v.npc && !v.ban);

  // quando um intervalo começa: pesa quantos já passaram na última hora e a duração
  SL.bus.on('ads', () => {
    const L = SL.Live.cur; if (!L || !L.ev.ad) return;
    const naHora = (L.adHist || []).filter(m => L.min - m < 60).length, seg = L.ev.ad.s;
    const peso = Math.max(0, naHora - 1) * 0.22 + (seg - 30) / 90 * 0.35;   // o 1º curto quase ninguém liga
    let falas = 0;
    presentes(L).forEach(v => {
      const st = L.present.get(v.id); const irr = peso - P.tol(v) * 0.55 - (v.loy || 0) / 400;
      if (irr <= 0) { if (falas < 1 && U.chance(0.06)) { diz(L, v, U.pick(P.ACEITA_AD), 'anuncio'); falas++; } return; }
      st.sat = U.clamp(st.sat - irr * 0.2, 0, 1); st.irritAd = (st.irritAd || 0) + irr;
      if (falas < 3 && U.chance(Math.min(0.5, irr * 0.8))) { diz(L, v, U.pick(P.RECLAMA_AD), 'anuncio'); falas++; }
      if (U.chance(irr * 0.18 * (1 - (v.loy || 0) / 120))) { L.present.delete(v.id); L.stats.saiuAd = (L.stats.saiuAd || 0) + 1; }   // alguns vão embora
    });
    if (peso > 0.3) L.anon = Math.max(0, Math.round(L.anon * (1 - Math.min(0.12, peso * 0.08))));
  });

  // opinião sobre o preço do membro: compara com o tamanho do canal (canal pequeno + 9,99 = muita reclamação)
  P.precoPeso = () => { const pr = SL.Live.membroPreco('pulso'), f = G().ch.pulso.f; const justo = f < 500 ? 4.99 : f < 5000 ? 6.99 : 9.99; return (pr - justo) / 5; };
  SL.bus.on('live:minute', L => {
    if (!L || !G().ch.pulso.afil || L.min % 7 !== 3) return;
    const peso = P.precoPeso(); const vs = presentes(L).filter(v => !v.sub); if (!vs.length) return;
    const v = U.pick(vs);
    if (peso > 0.05 && U.chance(Math.min(0.6, 0.2 + peso))) diz(L, v, U.pick(P.CARO), 'preco', U.money(SL.Live.membroPreco('pulso')));
    else if (peso < -0.05 && U.chance(0.25)) diz(L, v, U.pick(P.JUSTO), 'preco');
  });
  // multiplicador nas chances de assinar (usado pelo liveSystem): preço acima do justo derruba, abaixo ajuda
  P.membroMul = () => U.clamp(1 - P.precoPeso() * 0.6, 0.55, 1.25) * (P.metasOn() ? 1.1 : 1);
  P.seguirMul = () => (P.metasOn() ? 1.1 : 1);

  // metas da live (seguidores e membros), editáveis no OBS; aparecem juntas na tela da live
  P.metas = () => { const ch = G().ch; ch.metas = ch.metas || { on: false, seg: 0, mem: 0 }; return ch.metas; };
  P.metasOn = () => { const m = P.metas(); return !!(m.on && (m.seg > 0 || m.mem > 0)); };
  P.sugereMetas = () => { const ch = G().ch; const arred = (x, s) => Math.ceil(x / s) * s; return { seg: arred(Math.max(10, ch.pulso.f * 1.15 + 5), 5), mem: arred(Math.max(3, (ch.pulso.subs || 0) * 1.2 + 2), 1) }; };
})(window.SL);
