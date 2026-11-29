// Calendário e dia de pagamento (nov/2026, pedido do dono).
// A data só vira quando o personagem dorme e acorda (G.calendario). Nada passa com o jogo parado.
// O que as plataformas e as marcas pagam fica "a receber" e cai na conta no dia 21 de cada mês do jogo:
// Twitch (doações, inscrições, anúncios: ch.pulso.bal), YouTube (ch.vision.bal), TikTok (ch.clipz.bal) e patrocínios (G.receber.patrocinio).
(function (SL) {
  'use strict';
  const U = SL.U, G = () => SL.G;
  const C = SL.Calendario = {};
  C.DIA_PAGAMENTO = 21;
  C.MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  C.SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  C.diasNoMes = (m, a) => new Date(a, m, 0).getDate();
  C.hoje = () => { const g = G(); if (!g.calendario) g.calendario = { d: 1, m: 3, a: 2027 }; return g.calendario; };
  C.semana = c => C.SEMANA[new Date(c.a, c.m - 1, c.d).getDay()];
  C.texto = (c, longo) => { c = c || C.hoje(); return longo ? C.semana(c) + ', ' + c.d + ' de ' + C.MESES[c.m - 1] + ' de ' + c.a : C.semana(c) + ', ' + c.d + ' ' + C.MESES[c.m - 1].slice(0, 3); };
  C.proximoPagamento = () => { const c = C.hoje(); let m = c.m, a = c.a; if (c.d >= C.DIA_PAGAMENTO) { m++; if (m > 12) { m = 1; a++; } } return { d: C.DIA_PAGAMENTO, m, a }; };
  C.diasAte = alvo => { const c = C.hoje(); return Math.round((new Date(alvo.a, alvo.m - 1, alvo.d) - new Date(c.a, c.m - 1, c.d)) / 86400000); };

  // o que está para cair
  const rec = () => { const g = G(); g.receber = g.receber || { patrocinio: 0 }; return g.receber; };
  C.pendentes = () => { const ch = G().ch, r = rec(); return [
    { id: 'pulso', nome: 'Twitch (doações, inscrições e anúncios)', v: ch.pulso.bal || 0 },
    { id: 'vision', nome: 'YouTube (vídeos e membros)', v: ch.vision.bal || 0 },
    { id: 'clipz', nome: 'TikTok (fundo de criadores)', v: ch.clipz.bal || 0 },
    { id: 'patrocinio', nome: 'Patrocínios', v: r.patrocinio || 0 },
  ]; };
  C.totalPendente = () => C.pendentes().reduce((s, x) => s + x.v, 0);
  C.aReceber = (fonte, v, desc) => { if (!(v > 0)) return; const r = rec(); r[fonte] = (r[fonte] || 0) + v; (r.itens = r.itens || []).unshift({ fonte, v, desc, t: G().time.t }); if (r.itens.length > 40) r.itens.length = 40; SL.bus.emit('money'); };

  C.pagar = () => {
    const g = G(), ch = g.ch, r = rec(); const itens = [];
    const paga = (v, cat, desc) => { v = Math.round(v * 100) / 100; if (v >= 0.01) { SL.Econ.add(v, cat, desc); itens.push({ desc, v }); } };
    paga(ch.pulso.bal, 'doacoes', 'Pagamento da Twitch'); ch.pulso.bal = 0;
    paga(ch.vision.bal, 'vision', 'Pagamento do YouTube'); ch.vision.bal = 0;
    paga(ch.clipz.bal, 'clipz', 'Pagamento do TikTok'); ch.clipz.bal = 0;
    paga(r.patrocinio, 'patrocinio', 'Pagamento dos patrocínios'); r.patrocinio = 0; paga(r.loja || 0, 'outros', 'Vendas da loja do canal'); r.loja = 0; r.itens = [];
    const total = itens.reduce((s, x) => s + x.v, 0);
    (g.pagamentos = g.pagamentos || []).unshift({ data: Object.assign({}, C.hoje()), total, itens }); if (g.pagamentos.length > 24) g.pagamentos.length = 24;
    SL.notify({ cat: 'dinheiro', icon: 'money', title: 'Dia de pagamento', text: total ? U.money(total) + ' caiu na sua conta.' : 'Nada a receber este mês.', app: 'banco' });
    return total;
  };

  // vira o dia (só quando acorda depois de dormir de verdade)
  C.avanca = () => {
    const c = C.hoje(); c.d++;
    if (c.d > C.diasNoMes(c.m, c.a)) { c.d = 1; c.m++; if (c.m > 12) { c.m = 1; c.a++; } }
    if (c.d === C.DIA_PAGAMENTO) C.pagar();
    SL.bus.emit('calendario', c);
  };
  SL.bus.on('acordou', () => { if (G()) C.avanca(); });
  SL.bus.on('loaded', () => { if (G()) { C.hoje(); rec(); } });
  SL.bus.on('newgame', () => { if (G()) { C.hoje(); rec(); } });
})(window.SL);
