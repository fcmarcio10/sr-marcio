/* App Meu Canal (fim de nov/2026): raids e collab, torneios, loja do canal, visual, equipe e rival (SL.Extras). */
'use strict';
(function (SL) {
  const U = SL.U, D = SL.D, UI = SL.UI;
  const esc = s => U.esc(s), ic = (n, s) => SL.UI.ic(n, s);
  const TABS = [['collab', 'Raids e collab'], ['torneio', 'Torneios'], ['loja', 'Loja do canal'], ['visual', 'Visual'], ['equipe', 'Equipe'], ['rival', 'Rival']];
  const tot = c => Object.values(c.f).reduce((a, b) => a + b, 0);
  SL.Apps.meucanal = {
    title: 'Meu Canal', short: 'Meu Canal', icon: 'star', color: 'linear-gradient(135deg,#7c3aed,#ec4899)', order: 4.6, pc: true, phone: true, w: 820, h: 660,
    watch: ['staff', 'money', 'look', 'tick:day', 'live:end'],
    sig() { return [JSON.stringify(SL.G.canal || {}), Math.floor(SL.G.money), JSON.stringify(SL.G.player.look)]; },
    render(el, ctx) {
      const st = ctx.st; if (ctx.args && ctx.args.tab && !st.used) { st.used = 1; st.tab = ctx.args.tab; } st.tab = st.tab || 'collab';
      el.innerHTML = `<div class="app"><div class="app-head"><h2>${ic('star', 16)} Meu Canal</h2><div class="tabs">${TABS.map(([k, l]) => `<button class="tab ${st.tab === k ? 'on' : ''}" data-act="tab" data-t="${k}">${l}</button>`).join('')}</div></div><div class="app-body col gap8">${this[st.tab](st)}</div></div>`;
      UI.$$('canvas[data-look]', el).forEach(cv => { const k = cv.dataset.look; let L = null; if (k === 'eu') L = SL.G.player.look; else if (k.startsWith('eq:')) L = SL.Extras.lookDe(SL.Extras.EQUIPE.find(e => e.id === k.slice(3))); else { const c = D.creatorById(k); L = c && c.look; } if (L) SL.Avatar.toCanvas(cv, L, { scale: 1 }); });
    },
    collab() {
      const X = SL.Extras, c = X.st(); const marcada = c.collab && D.creatorById(c.collab.id);
      const alvos = D.creators.slice().sort((a, b) => tot(a) - tot(b));
      const raids = (c.raids || []).slice(0, 6);
      return `<div class="card small">${ic('users', 15)} <b>Collab ao vivo:</b> convide um criador e a sua próxima live vai ser com ele(a): a câmera dele(a) aparece do lado da sua, ele(a) fala na legenda e as duas comunidades se juntam. Quanto mais amigos vocês forem, mais fácil ele(a) aceitar.<br>${ic('megaphone', 15)} <b>Raid:</b> no botão <b>Encerrar live</b> dá para encerrar mandando o seu público para outro criador. Quem recebe pode devolver numa live sua.</div>
        ${marcada ? `<div class="card row gap8"><canvas class="ct-ava" data-look="${marcada.id}"></canvas><div class="grow"><b>Collab marcada com ${esc(marcada.name)}</b><div class="tiny muted">Começa na sua próxima live.</div></div></div>` : ''}
        <div class="list">${alvos.map(cr => { const r = SL.Rel && SL.Rel.get(cr.id); return `<div class="li"><canvas class="ct-ava" data-look="${cr.id}"></canvas><div class="grow"><b class="small">${esc(cr.name)}</b><div class="tiny muted">${U.num(tot(cr))} seguidores · amizade ${Math.round(r ? r.aff : 0)}${c.devolve[cr.id] ? ' · te deve uma raid' : ''}</div></div><button class="btn sm primary" data-act="convidar" data-v="${cr.id}" ${marcada ? 'disabled' : ''}>Convidar</button></div>`; }).join('')}</div>
        ${raids.length ? `<div class="card col gap4"><b class="small">Últimas raids</b>${raids.map(r => `<div class="tiny">${r.dir === 'in' ? 'Recebeu de ' : 'Mandou para '}<b>${esc((D.creatorById(r.id) || {}).name || '?')}</b> · ${U.int(r.n)} pessoas · ${SL.Clock.fmtDay(SL.Clock.day(r.t))}</div>`).join('')}</div>` : ''}`;
    },
    torneio() {
      const X = SL.Extras, t = X.torneio(); const FASES = ['Oitavas', 'Quartas', 'Semi', 'Final'];
      if (t) {
        const T = X.TORNEIOS.find(x => x.id === t.id);
        const chave = FASES.map((f, i) => { const r = t.res[i]; const cls = r ? (r.ganhou ? 'ok' : 'err') : i === t.fase && !t.fim ? 'on' : ''; return `<div class="card col tor-f ${cls}"><b class="small">${f}</b><span class="tiny">você x ${esc(t.rivais[i])}</span><span class="tiny ${r ? (r.ganhou ? 'ok' : 'err') : 'muted'}">${r ? (r.ganhou ? 'Venceu' : 'Perdeu') : i === t.fase && !t.fim ? 'Na próxima live' : 'Aguardando'}</span></div>`; }).join('');
        return `<div class="card"><b>${esc(T.nome)}</b><div class="tiny muted">Jogo: ${esc(D.gameById(T.jogo).name)} · prêmio ${U.money(T.premio)} (cai no dia 21). Faça live desse jogo: uma partida a cada 15 min, com o chat torcendo.</div></div>
          <div class="row gap8 wrap tor-chave">${chave}</div>
          ${t.fim ? `<div class="card ${t.fim === 'campeao' ? 'ok' : ''}"><b>${t.fim === 'campeao' ? 'Você foi CAMPEÃO!' : 'Eliminado. Fica para a próxima!'}</b><div><button class="btn sm primary" data-act="sairtor">Ver outros torneios</button></div></div>` : `<button class="btn sm" data-act="sairtor">Desistir do torneio</button>`}`;
      }
      return `<div class="card small">${ic('trophy', 15)} Inscreva-se num campeonato. As partidas (oitavas, quartas, semifinal e final) acontecem durante as suas lives do jogo do torneio. Sua habilidade nos jogos conta.</div>
        <div class="list">${X.TORNEIOS.map(T => `<div class="li"><span class="acc">${ic('trophy', 15)}</span><div class="grow"><b class="small">${esc(T.nome)}</b><div class="tiny muted">${esc(D.gameById(T.jogo).name)} · inscrição ${U.money(T.taxa)} · prêmio ${U.money(T.premio)}</div></div><button class="btn sm primary" data-act="inscrever" data-v="${T.id}" ${SL.G.money < T.taxa ? 'disabled' : ''}>Inscrever</button></div>`).join('')}</div>`;
    },
    loja() {
      const X = SL.Extras, l = X.st().loja;
      return `<div class="card row gap16 wrap"><div class="stat"><b>${U.int(l.vendas)}</b><span>Peças vendidas</span></div><div class="stat"><b>${U.money(l.total)}</b><span>Lucro total</span></div><div class="tiny muted grow">As vendas acontecem todo dia, pelo tamanho do canal e pela sua imagem. O lucro fica a receber e cai no dia 21.</div></div>
        <div class="list">${X.PRODUTOS.map(p => { const it = l.itens[p.id]; if (!it) return `<div class="li"><span class="acc">${ic('shop', 15)}</span><div class="grow"><b class="small">${esc(p.nome)}</b><div class="tiny muted">Primeiro lote: ${U.money(p.abrir)} · custo por peça ${U.money(p.custo)}</div></div><button class="btn sm primary" data-act="abrir" data-v="${p.id}" ${SL.G.money < p.abrir ? 'disabled' : ''}>Começar a vender</button></div>`;
          return `<div class="card col gap4"><div class="row gap8"><b class="grow">${esc(p.nome)}</b><span class="tiny ok">${U.int(it.vendas)} vendidas · ~${X.vendasDia(p.id).toFixed(1)} por dia</span></div>
            <div class="row wrap gap4"><span class="tiny muted">Desenho:</span>${X.DESENHOS.map(d => `<button class="chip ${it.des === d.id ? 'on' : ''}" data-act="des" data-v="${p.id}" data-d="${d.id}">${esc(d.nome)}</button>`).join('')}</div>
            <div class="row wrap gap4"><span class="tiny muted">Preço:</span>${p.precos.map((v, i) => `<button class="chip ${it.faixa === i ? 'on' : ''}" data-act="preco" data-v="${p.id}" data-d="${i}">${U.money(v)}${i === 0 ? ' (vende mais)' : i === 2 ? ' (lucra mais por peça)' : ''}</button>`).join('')}</div></div>`; }).join('')}</div>`;
    },
    visual() {
      const X = SL.Extras, L = SL.G.player.look; const P = X.PRECO;
      const cor = (campo, lista) => lista.map(c => `<button class="vis-cor ${L[campo] === c ? 'on' : ''}" style="background:${c}" data-act="look" data-c="${campo}" data-v="${c}" title="${U.money(P[campo])}"></button>`).join('');
      return `<div class="card row gap16"><canvas class="vis-ava" data-look="eu"></canvas><div class="grow tiny muted">Mude seu visual: aparece na câmera da live, no retrato e na casa. Na próxima live o chat vai comentar.<br>Corte ${U.money(P.hair)} · cor do cabelo ${U.money(P.hairColor)} · camiseta ${U.money(P.shirt)} · calça ${U.money(P.pants)} · acessório ${U.money(P.acc)} · barba grátis.</div></div>
        <div class="card col gap4"><b class="small">Corte de cabelo</b><div class="row wrap gap4">${X.CABELOS.map(([n, v]) => `<button class="chip ${L.hair === v ? 'on' : ''}" data-act="look" data-c="hair" data-v="${v}" data-n="1">${esc(n)}</button>`).join('')}</div>
        <b class="small">Cor do cabelo</b><div class="row wrap gap4">${cor('hairColor', X.CORES_CABELO)}</div>
        <b class="small">Camiseta</b><div class="row wrap gap4">${cor('shirt', X.CAMISAS)}</div>
        <b class="small">Calça</b><div class="row wrap gap4">${cor('pants', X.CALCAS)}</div>
        <b class="small">Acessório</b><div class="row wrap gap4">${X.ACESSORIOS.map(([n, v]) => `<button class="chip ${L.acc === v ? 'on' : ''}" data-act="look" data-c="acc" data-v="${v}" data-n="1">${esc(n)}</button>`).join('')}</div>
        <b class="small">Barba</b><div class="row wrap gap4"><button class="chip ${!L.beard ? 'on' : ''}" data-act="look" data-c="beard" data-v="0" data-n="1">Sem barba</button><button class="chip ${L.beard ? 'on' : ''}" data-act="look" data-c="beard" data-v="1" data-n="1">Com barba</button></div></div>`;
    },
    equipe() {
      const X = SL.Extras;
      return `<div class="card small">${ic('users', 15)} Monte sua equipe. Cada pessoa recebe por semana do jogo; sem dinheiro, ela sai. O editor de cortes fica no app <b>Mod de Cortes</b>.</div>
        <div class="list">${X.EQUIPE.map(e => { const tem = X.temEquipe(e.id); return `<div class="li"><canvas class="ct-ava" data-look="eq:${e.id}"></canvas><div class="grow"><b class="small">${esc(e.nome)}</b> <span class="tag">${esc(e.papel)}</span><div class="tiny muted">${esc(e.desc)}</div><div class="tiny ok">${U.money(e.semana)} / semana</div></div>${tem ? `<button class="btn sm danger" data-act="demitir" data-v="${e.id}">Dispensar</button>` : `<button class="btn sm primary" data-act="contratar" data-v="${e.id}" ${SL.G.money < e.semana ? 'disabled' : ''}>Contratar</button>`}</div>`; }).join('')}</div>`;
    },
    rival() {
      const X = SL.Extras, r = X.rival(), eu = SL.Social.totalFollowers(); const max = Math.max(eu, r.f, 1);
      const barra = (n, v, cor) => `<div class="col gap4"><div class="row"><b class="small grow">${esc(n)}</b><span class="small">${U.num(v)}</span></div><div class="bar"><i style="width:${(v / max * 100).toFixed(1)}%;background:${cor}"></i></div></div>`;
      return `<div class="card col gap8"><div class="tiny muted">Seu rival cresce junto com você. Quem chega primeiro a cada meta?</div>${barra('Você (@' + SL.G.player.user + ')', eu, '#8b5cf6')}${barra(r.nome + ' (@' + r.handle + ')', r.f, '#ef4444')}
        <b class="${eu >= r.f ? 'ok' : 'err'}">${eu >= r.f ? 'Você está na frente por ' + U.num(eu - r.f) : r.nome + ' está na frente por ' + U.num(r.f - eu)}</b></div>
        <div class="card col gap4"><b class="small">Corrida das metas</b>${X.METAS_RIVAL.map(m => `<div class="row tiny"><span class="grow">${U.num(m)} seguidores somados</span><b class="${r.metas[m] === 'voce' ? 'ok' : r.metas[m] === 'rival' ? 'err' : 'muted'}">${r.metas[m] === 'voce' ? 'Você chegou primeiro' : r.metas[m] === 'rival' ? r.nome + ' chegou primeiro' : 'Em disputa'}</b></div>`).join('')}</div>`;
    },
    act(a, ds, ctx) {
      const X = SL.Extras; let e = null;
      if (a === 'tab') { ctx.st.tab = ds.t; ctx.resetScroll = true; return ctx.render(); }
      if (a === 'convidar') e = X.convidar(ds.v);
      if (a === 'inscrever') e = X.inscrever(ds.v);
      if (a === 'sairtor') return UI.confirm('Sair do torneio?', 'A inscrição não volta.', () => { X.sairTorneio(); ctx.render(); }, 'Sair', true);
      if (a === 'abrir') e = X.abrirProduto(ds.v);
      if (a === 'des') X.ajustar(ds.v, 'des', ds.d);
      if (a === 'preco') X.ajustar(ds.v, 'faixa', +ds.d);
      if (a === 'look') e = X.mudar(ds.c, ds.n ? +ds.v : ds.v);
      if (a === 'contratar') e = X.contratar(ds.v);
      if (a === 'demitir') X.demitir(ds.v);
      if (e) return e;
      return ctx.render();
    },
  };
})(window.SL);
