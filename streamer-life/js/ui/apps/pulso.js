/* App OBS Studio: preparar a live, estúdio ao vivo, painel do canal, comunidade, agenda e monetização. */
'use strict';
(function (SL) {
  const U = SL.U, D = SL.D, UI = SL.UI;
  const $ = UI.$, $$ = UI.$$;
  const ic = UI.ic, esc = U.esc;
  const LV = () => SL.Live;

  const viewerBadges = m => (m.badges || []).map(b => ({ streamer: '<i style="background:#8b5cf6" title="Streamer">S</i>', mod: '<i style="background:#35d39a" title="Moderador">M</i>', sub: '<i style="background:#ffb547" title="Inscrito">★</i>', veterano: '<i style="background:#c084fc" title="Veterano">V</i>', novo: '<i style="background:#4cc3ff" title="Primeira vez">N</i>', apoiador: '<i style="background:#ff8fc1" title="Apoiador">$</i>', amigo: '<i style="background:#ff5a36" title="Amigo">♥</i>', verificado: '<i style="background:#4cc3ff" title="Verificado">✓</i>' })[b] || '').join('');
  const msgHTML = m => {
    if (m.kind === 'follow' || m.kind === 'sub' || m.kind === 'alert' || m.kind === 'bot') return `<div class="cm sys ${m.kind}" data-m="${m.id}">${m.kind === 'follow' ? ic('follow', 13) : m.kind === 'sub' ? ic('sub', 13) : m.kind === 'bot' ? ic('shield', 13) : ic('info', 13)} ${m.html}</div>`;
    if (m.kind === 'fala') return `<div class="cm fala"><span class="u" style="color:#c4b5fd">${esc(m.u)}:</span> ${m.html}</div>`;   // fã de raid, torcida e fãs do convidado (Meu Canal)
    if (m.kind === 'mod') return `<div class="cm mod" data-m="${m.id}"><span class="modtag">${ic('shield', 11)} MOD</span><span class="u" style="color:${m.c || '#22c55e'}">${esc(m.u || 'Bigode')}:</span> ${m.html}</div>`;
    if (m.kind === 'donation' && !m.sc) return `<div class="cm don-simples" data-m="${m.id}">${ic('money', 12)}<b>${esc(m.u)}</b> doou <b class="ok">${U.money(m.amount)}</b>${m.raw ? ' · ' + m.html : ''}</div>`;
    if (m.kind === 'donation') { const cor = m.amount >= 100 ? 'r' : m.amount >= 50 ? 'o' : m.amount >= 20 ? 'y' : m.amount >= 10 ? 't' : 'a'; return `<div class="cm superchat sc-${cor}" data-m="${m.id}"><div class="sc-h"><b>${esc(m.u)}</b><span>${U.money(m.amount)}</span>${m.sc ? `<i class="sc-voz" title="Lido em voz alta">${ic('megaphone', 12)}</i>` : ''}</div>${m.raw ? `<div class="sc-b">${m.html}</div>` : ''}</div>`; }
    return `<div class="cm ${m.kind === 'streamer' ? 'streamer' : ''} ${m.q ? 'q' : ''}" data-m="${m.id}"><span class="bd">${viewerBadges(m)}</span><span class="u" style="color:${m.c}">${esc(m.u)}:</span>${m.html}</div>`;
  };
  const predict = o => {
    const G = SL.G; const g = D.gameById(o.game); if (!g) return null;
    const P = G.ch.pulso; const pop = SL.Algo.gamePop(g);
    const base = P.f * 0.04 * (0.5 + 0.5 * SL.Algo.todMul(SL.Clock.HORA)) * (o.announce ? 1.35 : 1) + (1.05 * pop / 100 * (1 - 0.7 * g.sat) * 0.35 * SL.Algo.todMul(SL.Clock.HORA) * 15);
    const lo = Math.max(0, Math.round(base * 0.5)), hi = Math.max(2, Math.round(base * 1.7 + 3));
    return [lo, hi];
  };

  SL.Apps.pulso = {
    title: 'OBS Studio', short: 'OBS', icon: 'pulso', color: 'linear-gradient(135deg,#4a4658,#1c1a24)', order: 1, pc: true, phone: false, w: 1040, h: 680,
    watch: ['live:end', 'promises', 'tick:hour', 'equip', 'videos'],
    render(el, ctx) {
      const st = ctx.st; st.tab = st.tab || (ctx.args && ctx.args.tab) || 'transmitir';
      if (st.tab === 'painel' || st.tab === 'monetizacao') st.tab = 'transmitir'; // foram para o app da Twitch
      const tabs = [['transmitir', 'Transmitir', 'live'], ['comunidade', 'Comunidade', 'users']];
      el.innerHTML = `<div class="app"><div class="app-head"><div class="brandbar"><span class="bl" style="background:#8b5cf6">${ic('pulso', 15)}</span>OBS Studio</div><div class="tabs">${tabs.map(([k, l, i]) => `<button class="tab ${st.tab === k ? 'on' : ''}" data-act="tab" data-t="${k}">${ic(i, 14)}${l}</button>`).join('')}<button class="tab" data-act="twitch">${ic('stats', 14)}Painel do canal (Twitch)</button></div></div><div class="app-body">${this[st.tab](ctx)}</div></div>`;
      if (SL.Capa) requestAnimationFrame(() => SL.Capa.pintar(el));
    },
    transmitir(ctx) {
      const G = SL.G; const st = ctx.st;
      const f = st.form = st.form || { game: st.pendingGame || G.ch.catHist && SL.Creators.playerMainGame() || 'conversa', title: '', desc: '', tags: [], quality: '720p', planned: 120, cam: SL.Equip.stats().hasCam, layout: 'classico', announce: true };
      if (LV().cur) return `<div class="empty">${ic('live', 40)}<p>Você está ao vivo agora.</p><button class="btn live" data-act="reopen">Voltar para a live</button></div>`;
      const g = D.gameById(f.game); const ts = SL.Algo.titleScore(f.title, { game: f.game, kind: 'live' });
      const q = SL.Equip.streamQuality(g, f.quality, f.cam, {});
      const comp = SL.Algo.competitors(f.game); const pr = predict(f);
      const collab = Object.keys(G.rel).find(id => { const r = G.rel[id]; return r.plan && r.plan.kind === 'collab' && !r.plan.done; });
      return `<div class="go-bar"><div class="grow"><b>${esc(g.name)}</b><small>${f.title ? esc(f.title) : 'Escolha um título para a live'} · ${f.quality} · ${U.dur(f.planned)}</small></div><button class="btn live lg" data-act="start">${ic('live', 18)} Entrar ao vivo</button></div>
      <div class="live-setup">
        <div class="col gap16">
          ${collab ? `<div class="card" style="border-color:var(--info)"><div class="row"><span class="acc">${ic('users', 18)}</span><b class="grow">Collab combinada com ${esc(SL.Rel.name(collab))}</b><label class="row small"><input type="checkbox" data-act="collab" ${f.collab ? 'checked' : ''}> Fazer agora</label></div></div>` : ''}
          <div class="col"><div class="section-t"><h3>Jogo ou categoria</h3><span class="tiny muted">Tendência e concorrência mudam todo dia</span></div>
          <div class="game-pick">${D.games.map(x => { const cs = SL.Equip.canStream(x, '480p'); const tm = SL.Algo.trendMul(x.id); const cp = SL.Algo.competitors(x.id); const ql = SL.Equip.streamQuality(x, f.quality, f.cam, {}); return `<button class="gp ${f.game === x.id ? 'on' : ''} ${cs.ok ? '' : 'no'}" data-act="game" data-g="${x.id}" title="${esc(cs.ok ? x.cat : cs.reason)}"><canvas class="gc gc-capa" data-capa="${x.id}"></canvas><b>${esc(x.name)}</b><small>${esc(x.cat)} · ${tm > 1.12 ? '<span class="ok">em alta</span>' : tm < 0.88 ? '<span class="bad">em baixa</span>' : 'estável'}</small><small class="gp-pc">${cs.ok ? (ql.fps < 0.8 ? '<i class="dot warn"></i>PC no limite' : '<i class="dot ok"></i>roda bem') : '<i class="dot bad"></i>' + esc(cs.reason || 'indisponível')}</small></button>`; }).join('')}</div></div>
          <div class="field"><label for="lv-title">Título da live</label><div class="row"><input id="lv-title" class="input" maxlength="90" value="${esc(f.title)}" data-f="title" placeholder="Ex.: Primeira vez no ${esc(g.name)}!"><button class="btn sm" data-act="idea">${ic('sparkle', 14)} Ideia</button></div>
            <div class="row small"><div class="bar grow"><i style="width:${ts.score}%;background:${ts.score >= 65 ? 'var(--ok)' : ts.score >= 45 ? 'var(--warn)' : 'var(--bad)'}"></i></div><b class="mono">${ts.score}</b></div><div class="tiny muted">${ts.notes.slice(0, 3).map(esc).join(' · ')}</div></div>
        </div>
        <div class="col gap16">
          <div class="card col"><h3>Transmissão</h3>
            <div class="field"><label>Qualidade</label><div class="row wrap">${Object.keys(SL.Equip.PRESETS).map(k => `<button class="chip ${f.quality === k ? 'on' : ''}" data-act="q" data-v="${k}">${k}</button>`).join('')}</div></div>
            <div class="field"><label>Duração planejada</label><div class="row wrap">${[60, 120, 180, 240].map(m => `<button class="chip ${f.planned === m ? 'on' : ''}" data-act="dur" data-v="${m}">${U.dur(m)}</button>`).join('')}</div></div>
            <label class="row small"><input type="checkbox" data-act="cam" ${f.cam ? 'checked' : ''} ${SL.Equip.stats().hasCam ? '' : 'disabled'}> Webcam ligada ${SL.Equip.stats().hasCam ? '' : '<span class="muted">(sem webcam)</span>'}</label>
            <label class="row small"><input type="checkbox" data-act="ann" ${f.announce ? 'checked' : ''}> Divulgar no Instagram ao começar</label>
            ${(() => { const M = SL.PublicoIA.metas(); return `<div class="field metas-cfg"><label class="row small"><input type="checkbox" data-act="metaon" ${M.on ? 'checked' : ''}> Mostrar metas na live <span class="tiny muted">(+10% de chance de seguir e assinar)</span></label>
              <div class="row gap8"><label class="tiny">Seguidores <input class="input meta-in" type="number" min="0" step="5" data-meta="seg" value="${M.seg || ''}" placeholder="${SL.PublicoIA.sugereMetas().seg}"></label><label class="tiny">Membros <input class="input meta-in" type="number" min="0" step="1" data-meta="mem" value="${M.mem || ''}" placeholder="${SL.PublicoIA.sugereMetas().mem}"></label><button class="btn sm" data-act="metasug">Sugerir</button></div></div>`; })()}
            <div class="field"><label>Inscrição de membro na Twitch (por mês)</label><div class="row wrap">${SL.Live.MEMBRO_PRECOS.map(v => `<button class="chip ${SL.Live.membroPreco('pulso') === v ? 'on' : ''}" data-act="membro" data-p="pulso" data-v="${v}">${U.money(v)}/mês</button>`).join('')}</div></div>
            <div class="field"><label>Superchat mínimo (a voz lê em voz alta; abaixo disso é doação comum)</label><div class="row wrap">${SL.Live.SC_MINIMOS.map(v => `<button class="chip ${SL.Live.scMin() === v ? 'on' : ''}" data-act="scmin" data-v="${v}">${U.money(v)}</button>`).join('')}</div></div>
          </div>
          <div class="card col"><h3>Antes de entrar</h3>
            <div class="row small"><span class="dot ${q.fps < 0.8 || q.netOk < 0.85 ? 'warn' : 'ok'}"></span><span class="grow">${q.issues.length ? q.issues.map(i => ({ lag: 'Seu PC está no limite: pode travar.', rede: 'Sua internet não aguenta essa qualidade.', cam: 'Câmera escura ou ruim.', mic: 'Sem microfone.' })[i]).join(' ') : 'Tudo certo para transmitir.'}</span></div>
            <div class="row small"><span class="dot ok"></span><span class="grow">Público esperado: <b>${pr ? pr[0] + ' a ' + pr[1] : '?'}</b> pessoas</span></div>
            ${(() => { const bz = SL.Videos.buzz(); return bz.k > 0.04 ? `<div class="row small"><span class="dot ok"></span><span class="grow">Seu vídeo no ${bz.plat} vai trazer gente nova.</span></div>` : `<div class="row small"><span class="dot"></span><span class="grow muted">Postar um vídeo ou corte antes traz mais gente.</span></div>`; })()}
          </div>
        </div></div>`;
    },
    comunidade(ctx) {
      const G = SL.G; const st = ctx.st; st.cf = st.cf || 'todos'; st.q = st.q || '';
      let list = G.viewers.list.slice();
      const F = { todos: v => !v.ban, fas: v => v.loy >= 55 && !v.ban, inscritos: v => v.sub, novos: v => v.m.v <= 1 && !v.ban, recorrentes: v => v.m.v >= 3 && !v.ban, mods: v => v.mod, banidos: v => v.ban };
      list = list.filter(F[st.cf]).filter(v => !st.q || v.u.includes(st.q.toLowerCase()));
      list.sort((a, b) => (b.loy + b.m.v * 2) - (a.loy + a.m.v * 2));
      const sel = st.sel && SL.Viewers.byId(st.sel);
      return `<div class="row wrap"><input class="input" style="max-width:220px" placeholder="Buscar @usuário" data-f="q" value="${esc(st.q)}">${Object.keys(F).map(k => `<button class="chip ${st.cf === k ? 'on' : ''}" data-act="cf" data-v="${k}">${({ todos: 'Todos', fas: 'Fãs', inscritos: 'Inscritos', novos: 'Novos', recorrentes: 'Recorrentes', mods: 'Moderadores', banidos: 'Banidos' })[k]}</button>`).join('')}<span class="tiny muted">${U.int(G.viewers.list.length)} pessoas conhecidas · o resto do público é anônimo</span></div>
        <div class="grid2" style="align-items:start"><div class="card" style="padding:6px"><div class="list">${list.slice(0, 80).map(v => `<div class="li click" data-act="vsel" data-v="${v.id}"><span class="ava" style="width:30px;height:30px;font-size:13px;background:${v.c}">${esc(v.u[0].toUpperCase())}</span><div class="grow"><b class="small" style="color:${v.c}">@${esc(v.u)}</b><div class="tiny muted">${v.m.v} visitas · ${v.fol ? 'segue' : 'não segue'}${v.m.don ? ' · doou ' + U.money0(v.m.don) : ''}</div></div><span class="tag ${v.loy >= 55 ? 'acc' : ''}">${SL.Viewers.label(v)}</span></div>`).join('') || '<div class="empty">Ninguém aqui ainda.</div>'}</div></div>
        <div>${sel ? this.profile(sel) : '<div class="card empty">' + ic('user', 30) + '<p>Escolha alguém para ver a ficha, a memória e o histórico.</p></div>'}</div></div>`;
    },
    profile(v) {
      const ar = D.archetypes[v.a]; const games = Object.entries(v.m.g).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([g, n]) => D.gameById(g).name + ' (' + n + ')').join(', ');
      return `<div class="card col"><div class="row"><span class="ava" style="width:48px;height:48px;font-size:20px;background:${v.c}">${esc(v.u[0].toUpperCase())}</span><div class="grow"><b style="color:${v.c}">@${esc(v.u)}</b><div class="small muted">${esc(v.n)} · ${v.age} anos</div></div><span class="tag acc">${SL.Viewers.label(v)}</span></div>
        <div class="kv"><span>Jeito</span><span>${esc(ar ? ar.label : v.a)}</span><span>Gosta de</span><span>${esc(v.favs.join(', '))}</span><span>Jogo favorito</span><span>${esc((D.gameById(v.fg) || {}).name || '')}</span><span>Visitas</span><span>${v.m.v}</span><span>Mensagens</span><span>${v.m.msg}</span><span>Respondido(a)</span><span>${v.m.rep}x</span><span>Doações</span><span>${U.money(v.m.don)}</span><span>Desde</span><span>${SL.Clock.fmtDay(v.m.f)}</span></div>
        <div class="relbar">Fidelidade<div class="bar"><i style="width:${v.loy}%"></i></div><b>${Math.round(v.loy)}</b></div>
        <div class="relbar">Interesse<div class="bar"><i style="width:${v.int}%;background:var(--info)"></i></div><b>${Math.round(v.int)}</b></div>
        ${games ? `<div class="small"><span class="muted">Viu você jogar:</span> ${esc(games)}</div>` : ''}
        ${v.m.notes.length ? `<div class="upper">Memória</div>${v.m.notes.slice().reverse().map(n => `<div class="memo">${esc(SL.Chat.fill(SL.Viewers.noteText(n), v, {}))} <span class="faint tiny">· ${SL.Clock.ago(n.d * 1440)}</span></div>`).join('')}` : ''}
        ${v.m.saw.length ? `<div class="small muted">Esteve presente em ${v.m.saw.length} momentos marcantes do canal.</div>` : ''}
        <div class="row wrap">${v.ban ? `<button class="btn sm" data-act="unban" data-v="${v.id}">Desbanir</button>` : v.mod ? `<button class="btn sm" data-act="unmod" data-v="${v.id}">Remover moderação</button>` : `<button class="btn sm" data-act="mkmod" data-v="${v.id}">${ic('shield', 14)} Tornar moderador(a)</button>`}</div></div>`;
    },
    act(a, ds, ctx, ev, t) {
      const st = ctx.st; const f = st.form; const G = SL.G;
      if (a === 'tab') { st.tab = ds.t; ctx.resetScroll = true; return ctx.render(); }
      if (a === 'reopen') return SL.LiveUI.restore();
      if (a === 'twitch') return UI.openApp('twitch');
      if (a === 'scmin') { SL.Live.setScMin(ds.v); return ctx.render(); }
      if (a === 'membro') { SL.Live.setMembroPreco(ds.p, ds.v); return ctx.render(); }
      if (a === 'metaon') { const M = SL.PublicoIA.metas(); M.on = !M.on; if (M.on && !M.seg && !M.mem) Object.assign(M, SL.PublicoIA.sugereMetas()); return ctx.render(); }
      if (a === 'metasug') { Object.assign(SL.PublicoIA.metas(), SL.PublicoIA.sugereMetas(), { on: true }); return ctx.render(); }
      if (a === 'game') { const g = D.gameById(ds.g); const cs = SL.Equip.canStream(g, '480p'); if (!cs.ok) return cs.reason; f.game = ds.g; f.tags = f.tags.filter(x => SL.Algo.suggestTags(f.game).includes(x)); return ctx.render(); }
      if (a === 'idea') { f.title = SL.Titulos.sugerir(f.game); SL.Life.skillUp('marketing', 0.02); return ctx.render(); }
      if (a === 'tag') { const i = f.tags.indexOf(ds.v); if (i >= 0) f.tags.splice(i, 1); else if (f.tags.length < 6) f.tags.push(ds.v); return ctx.render(); }
      if (a === 'q') { f.quality = ds.v; return ctx.render(); }
      if (a === 'dur') { f.planned = +ds.v; return ctx.render(); }
      if (a === 'layout') { f.layout = ds.v; if (ds.v === 'sem') f.cam = false; else if (SL.Equip.stats().hasCam) f.cam = true; return ctx.render(); }
      if (a === 'cam') { f.cam = t.checked; return; }
      if (a === 'ann') { f.announce = t.checked; return; }
      if (a === 'collab') { f.collab = t.checked; return; }
      if (a === 'start') { if (!f.title || f.title.trim().length < 3) f.title = SL.Titulos.sugerir(f.game); const err = SL.LiveUI.start(f); if (err) { ctx.render(); return err; } return; }
      if (a === 'cf') { st.cf = ds.v; return ctx.render(); }
      if (a === 'vsel') { st.sel = ds.v; return ctx.render(); }
      if (a === 'mkmod') { const e = SL.Live.makeMod(ds.v); if (e) return e; return ctx.render(); }
      if (a === 'unmod') { SL.Viewers.byId(ds.v).mod = 0; return ctx.render(); }
      if (a === 'unban') { SL.Viewers.byId(ds.v).ban = 0; return ctx.render(); }
      void G;
    },
    input(target, ctx) {
      const st = ctx.st; if (target.dataset.f === 'title') { st.form.title = target.value; const ts = SL.Algo.titleScore(target.value, { game: st.form.game, kind: 'live' }); const box = target.closest('.field'); const bar = $('.bar i', box); bar.style.width = ts.score + '%'; bar.style.background = ts.score >= 65 ? 'var(--ok)' : ts.score >= 45 ? 'var(--warn)' : 'var(--bad)'; $('.bar + b', box).textContent = ts.score; $('.tiny', box).textContent = ts.notes.slice(0, 3).join(' · '); }
      if (target.dataset.f === 'desc') st.form.desc = target.value;
      if (target.dataset.meta) { SL.PublicoIA.metas()[target.dataset.meta] = Math.max(0, Math.round(+target.value || 0)); }
      if (target.dataset.f === 'q') { st.q = target.value; clearTimeout(st._qt); st._qt = setTimeout(() => { ctx.render(); const i = $('[data-f="q"]', ctx.host); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 300); }
    },
  };

  // ---------- estúdio ao vivo ----------
  const LUI = SL.LiveUI = {};
  let buf = [], lastStat = 0, pendSig = '', alertsShown = 0;
  LUI.start = f => {
    const G = SL.G;
    const opts = Object.assign({}, f);
    if (f.collab) { const id = Object.keys(G.rel).find(k => G.rel[k].plan && G.rel[k].plan.kind === 'collab'); if (id) opts.collabWith = id; }
    const err = SL.Live.start(opts); if (err) return err;
    if (opts.collabWith) LUI.setupCollab(opts.collabWith);
    LUI.open(); UI.renderTaskbar();
    return null;
  };
  LUI.setupCollab = id => {
    const L = SL.Live.cur; const G = SL.G; const r = G.rel[id]; const c = SL.Creators.state(id); const def = D.creatorById(id) || {};
    L.collab = id; r.plan = null; if (SL.Calendar) SL.Calendar.removeRef('plan_' + id);
    const partner = c ? Math.round(c.f.pulso * U.rf(0.02, 0.05)) : 30;
    for (let m = 0; m < 40; m++) L.anonPlan[m] = (L.anonPlan[m] || 0) + partner * (Math.exp(-m / 12) - Math.exp(-(m + 1) / 12));
    L.hype += 10; L.announced = true;
    const sayIt = SL.Chat.msg(null, 'Fala, galera do ' + G.player.channel + '! Bora fazer barulho hoje', { u: def.handle || id, c: '#4cc3ff', badges: ['verificado'] });
    L.chat.push(sayIt); SL.Live.queue.push({ at: performance.now() + 1500, msg: sayIt });
    L.collabChem = U.clamp(0.5 + (def.warm || 0.5) * 0.3 - (def.tox || 0) * 0.5 + r.aff / 300 + U.rf(-0.15, 0.15), 0, 1);
    SL.bus.on('live:end', function once(sum) {
      SL.bus.off('live:end', once);
      const good = L.collabChem > 0.45;
      r.aff = U.clamp(r.aff + (good ? 12 : -8), -100, 100); r.last = G.time.t; SL.Rel.updateStage(id); G.flags.collabDone = 1;
      if (c && good) { const gain = Math.round(sum.peak * 0.15 + c.f.pulso * 0.0015); G.ch.pulso.f += gain; SL.Rep.mod({ profissional: 3, popularidade: 1 }); SL.notify({ cat: 'canal', icon: 'users', title: 'Collab com ' + def.name + ' foi um sucesso', text: 'Química boa: +' + U.int(gain) + ' seguidores vindos do público dele(a).' }); }
      else if (c) { SL.Rep.mod({ profissional: -1 }); SL.notify({ cat: 'canal', icon: 'alert', title: 'A collab não rolou', text: 'Faltou química entre vocês. O público percebeu.' }); if (def.tox > 0.4 && U.chance(0.5)) SL.Events.trigger('critica_criador', { id, name: def.name, f: SL.Creators.total(c), hard: false }); }
      SL.Videos.addRaw({ kind: 'colab', game: L.game, minutes: sum.dur, quality: Math.round(sum.q * (good ? 1.1 : 0.85)), moments: L.best.slice(0, 6).map(m => ({ type: m.type, txt: m.txt, int: m.int, funny: m.funny, mt: m.mt, clip: m.clip })), title: 'Collab com ' + def.name });
    });
  };
  LUI.open = () => {
    if (!UI.pcOpen()) UI.openPC();
    const tz = document.getElementById('toasts'); if (tz) tz.innerHTML = '';
    const ov = $('#overlay-live'); ov.hidden = false; buf = []; pendSig = ''; alertsShown = 0; LUI._aq = []; LUI._aqT = 0; LUI.minimized = false; document.body.classList.add('live-open');
    const L = SL.Live.cur; const G = SL.G;
    ov.innerHTML = `<div class="studio">
      <div class="live-main">
        <div class="live-top"><span class="onair"><i></i>AO VIVO</span><div class="ttl"><b class="ellipsis" id="lv-t"></b><small id="lv-g"></small></div>
          <div class="lstats"><div class="lstat v"><b id="ls-v">0</b><span>assistindo</span></div><div class="lstat"><b id="ls-f">+0</b><span>seguidores</span></div><div class="lstat" id="ls-s-box" ${SL.G.ch.pulso.afil ? '' : 'hidden'}><b id="ls-s">0</b><span>inscrições</span></div><div class="lstat"><b id="ls-d">R$ 0</b><span>doações</span></div><div class="lstat"><b id="ls-t">0:00</b><span>no ar</span></div></div><div class="lctl" id="lv-ctl"></div></div>
        <div class="preview-wrap" id="lv-wrap"><div class="preview-box" id="lv-box"><canvas id="lv-cv"></canvas><div class="alerts" id="lv-al"></div><div class="metas-live" id="lv-metas" hidden></div><div class="mom" id="lv-mom" hidden></div></div></div>
        <div class="meter-row simples"><div class="meter clima" title="Como o público está gostando agora (empolgação + conteúdo)">${ic('fire', 14)}<span>Clima da live</span><div class="bar"><i id="m-h"></i></div><b id="m-txt">—</b></div><div class="meter" title="Seu cansaço: com sono o PC desliga">${ic('energy', 14)}<span>Sua energia</span><div class="bar"><i id="m-e"></i></div></div><span id="m-issues" class="row gap4"></span></div>
        <div class="lv-dock" id="lv-dock"><span class="lv-dock-t">Apps</span>${LUI.JANELA_APPS.filter(id => SL.Apps[id]).map(id => { const a = SL.Apps[id]; return `<button data-lw="${id}" title="Abrir ${esc(a.title)} sem sair da live"><span class="ai" style="${SL.appTile(id, a, 13).style}">${SL.appTile(id, a, 13).inner}</span><span>${esc(a.short || a.title)}</span></button>`; }).join('')}</div>
      </div>
      <div class="live-side"><div class="sh">${ic('chat', 16)}<b class="grow">Chat</b><span class="tiny muted" id="lv-rate"></span></div><div class="actions" id="lv-actions"></div><div class="chat-tip tiny muted">O chat conversa sozinho. Clique num comentário para responder.</div><div class="chat" id="lv-chat"></div><div class="pending" id="lv-pend"></div>
        <form class="chat-input" id="lv-form"><input class="input" id="lv-in" maxlength="120" placeholder="Escrever no chat como ${esc(G.player.user)}" autocomplete="off"><button class="btn primary sm">${ic('send', 14)}</button></form></div>
    </div>`;
    $('#lv-t').textContent = L.title;
    // voltando para a live (ou reabrindo a janela): o chat continua de onde estava
    { const fila = new Set(SL.Live.queue.map(q => q.msg)); const hist = L.chat.filter(m => !fila.has(m)).slice(-40); const ch = $('#lv-chat'); ch.innerHTML = hist.map(msgHTML).join(''); ch.scrollTop = ch.scrollHeight; }
    LUI.actions();
    $('#lv-actions').onclick = LUI.actionClick; $('#lv-ctl').onclick = LUI.actionClick;
    $('#lv-pend').onclick = LUI.pendClick;
    $('#lv-dock').onclick = e => { const b = e.target.closest('[data-lw]'); if (!b) return; SL.audio.play('click'); if (LUI._jan && LUI._jan.id === b.dataset.lw) return LUI.fechaJanela(); LUI.janela(b.dataset.lw); };
    $('#lv-mom').onclick = e => { const b = e.target.closest('[data-mom]'); if (!b) return; SL.audio.play('click'); SL.Live.decidir(b.dataset.mom); LUI.momento(); };
    $('#lv-chat').onclick = e => { const m = e.target.closest('[data-m]'); if (m) LUI.msgPop(m.dataset.m, m); };
    $('#lv-form').onsubmit = e => { e.preventDefault(); const v = $('#lv-in').value.trim(); if (!v) return; $('#lv-in').value = ''; LUI.typed(v); };
  };
  // apps numa janelinha por cima da live (banco, anúncios, Twitch...), sem minimizar a transmissão
  LUI.JANELA_APPS = ['twitch', 'anuncios', 'cortes', 'banco', 'mensagens', 'parcerias', 'rango', 'loja'];
  LUI._jan = null;
  LUI.janela = (id, args) => {
    const a = SL.Apps[id]; if (!a) return;
    if (LUI.minimized) LUI.restore();
    const main = $('#overlay-live .live-main'); if (!main) return;
    LUI.fechaJanela();
    const w = document.createElement('div'); w.className = 'lv-win';
    w.innerHTML = `<div class="lv-win-h"><span class="ai" style="${SL.appTile(id, a, 13).style}">${SL.appTile(id, a, 13).inner}</span><b class="grow">${esc(a.title)}</b><span class="tiny muted">a live continua</span><button class="ibtn" data-lwx title="Fechar">${ic('x', 15)}</button></div><div class="lv-win-b"></div>`;
    main.appendChild(w);
    const ctx = UI.makeCtx(id, $('.lv-win-b', w), args || {}, 'live');
    const unsub = (a.watch || []).map(ev => { const fn = () => { if (LUI._jan && LUI._jan.ctx === ctx) ctx.rr(); }; SL.bus.on(ev, fn); return [ev, fn]; });
    LUI._jan = { id, el: w, ctx, unsub };
    $('[data-lwx]', w).onclick = () => { SL.audio.play('click'); LUI.fechaJanela(); };
    // arrastar pela barra de cima
    $('.lv-win-h', w).addEventListener('mousedown', e => {
      if (e.target.closest('button')) return; const r = main.getBoundingClientRect(); const sx = e.clientX, sy = e.clientY, ox = w.offsetLeft, oy = w.offsetTop;
      const mv = ev => { w.style.right = 'auto'; w.style.left = U.clamp(ox + ev.clientX - sx, 0, r.width - 120) + 'px'; w.style.top = U.clamp(oy + ev.clientY - sy, 0, r.height - 40) + 'px'; };
      const up = () => { window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); };
      window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up);
    });
    ctx.render();
    $$('#lv-dock [data-lw]').forEach(b => b.classList.toggle('on', b.dataset.lw === id));
    if (SL.audio) SL.audio.play('open');
  };
  LUI.fechaJanela = () => { const j = LUI._jan; if (!j) return; j.unsub.forEach(([e, f]) => SL.bus.off(e, f)); j.el.parentNode && j.el.parentNode.removeChild(j.el); LUI._jan = null; $$('#lv-dock [data-lw]').forEach(b => b.classList.remove('on')); };
  LUI.close = () => { LUI.fechaJanela(); const ov = $('#overlay-live'); ov.hidden = true; ov.innerHTML = ''; LUI.minimized = false; document.body.classList.remove('live-open'); if (UI.renderTaskbar) UI.renderTaskbar(); };
  // a live é uma janela: dá para minimizar, usar outros apps e voltar pela aba "AO VIVO" da barra de tarefas
  LUI.minimized = false;
  LUI.visible = () => !$('#overlay-live').hidden;
  LUI.minimize = () => { if (!SL.Live.cur) return; LUI.minimized = true; $('#overlay-live').hidden = true; document.body.classList.remove('live-open'); document.querySelectorAll('.viewer-pop, #overlay-live .ctx').forEach(x => x.remove()); UI.renderTaskbar(); };
  LUI.restore = () => { if (!SL.Live.cur) return; const ov = $('#overlay-live'); if (!ov.firstChild) return LUI.open(); LUI.minimized = false; ov.hidden = false; document.body.classList.add('live-open'); UI.renderTaskbar(); };
  LUI.typed = text => {
    const L = SL.Live.cur; if (!L) return; L.silence = 0;
    const m = SL.Chat.streamer(text); L.chat.push(m); buf.push(m);
    L.hype = U.clamp(L.hype + 1.5, 0, 100);
    const low = text.toLowerCase();
    const named = [...L.present.values()].map(st => SL.Viewers.byId(st.id)).filter(Boolean).find(v => low.includes('@' + v.u) || low.includes(v.u));
    if (named) { const st = L.present.get(named.id); st.replied = true; st.repliedAt = L.min; st.sat = U.clamp(st.sat + 0.15, 0, 1); named.m.rep++; setTimeout(() => { if (SL.Live.cur && SL.Live.cur.present.has(named.id)) { const r = SL.Chat.say(named, 'react', SL.Live.ctx(), { kind: 'reply_got' }); if (r && SL.Live.filtraModo(SL.Live.cur, r)) { SL.Live.cur.chat.push(r); buf.push(r); } } }, 900); }
    else if (/\?$/.test(text)) SL.Live.reactAll('talk_ok', 0.25);
  };
  LUI.actions = () => {
    const L = SL.Live.cur; if (!L) return; const G = SL.G; const el = $('#lv-actions'); if (!el) return;
    const g = D.gameById(L.game); const contracts = SL.Sponsors.active();
    const adFalta = Math.ceil(SL.Live.adEspera()); const adAuto = SL.Live.temAutoAd() && SL.Live.autoCfg().on;
    const sig = JSON.stringify([L.risky > 0, L.focus, !!L.poll, !!L.challenge, L.ev.mic, L.ev.net > 0, L.ev.paused, L.followersOnly, contracts.length, G.ch.pulso.afil, !!L.ev.ad, adFalta, adAuto, SL.Live.chatMode(), !!(L.ev.celeb && !L.ev.celeb.greeted)]);
    if (el.dataset.sig === sig) return; el.dataset.sig = sig;
    const b = (k, label, icon, cls, title) => `<button class="btn ${cls || ''}" data-la="${k}" title="${esc(title || '')}">${ic(icon, 15)}${label}</button>`;
    const k = (key, label, icon, cls, title) => `<button class="lbtn ${cls || ''}" data-la="${key}" title="${esc(title || label)}">${ic(icon, 15)}<span>${label}</span></button>`;
    // live simples: você fala sozinho e o público conversa entre si; ficam só estes botões
    const modo = SL.Live.chatMode(); const modoTxt = { todos: 'Chat livre', seguidores: 'Só seguidores', membros: 'Só membros', emotes: 'Só emojis' }[modo];
    const acts = [k('challenge', L.challenge ? 'Em desafio' : 'Desafio', 'trophy', L.challenge ? 'on' : ''), k('ad', L.ev.ad ? 'No intervalo' : (adFalta > 0 ? 'Anúncios · ' + adFalta + ' min' : 'Anúncios') + (adAuto ? ' · auto' : ''), 'ads', L.ev.ad ? 'on' : adFalta > 0 ? 'espera' : '', 'Intervalo de anúncios de 30, 60 ou 120 segundos')];
    if (contracts.length) acts.push(k('sponsor', 'Patrocínio', 'brief', '', 'Mencionar patrocinador'));
    acts.push(k('chatmode', modoTxt, 'shield', modo !== 'todos' ? 'on' : '', 'Quem pode escrever no chat'));
    el.innerHTML = `<div class="lgrid g${acts.length}">${acts.join('')}</div>`;
    const ctl = $('#lv-ctl'); if (ctl && !ctl.firstChild) ctl.innerHTML = `<span class="speeds lv-speeds">${UI.speedBtns()}</span><button class="btn live sm" data-la="end">${ic('stop', 14)} Encerrar live</button>`;
  };
  // menu da live: título e itens podem ser funções; enquanto aberto ele se atualiza sozinho
  // (ex.: o tempo de espera dos anúncios acaba e as opções liberam sem fechar e abrir de novo)
  const menu = (anchor, title, items) => {
    const r = anchor.getBoundingClientRect(); const host = $('#overlay-live');
    const m = document.createElement('div'); m.className = 'ctx'; m.style.position = 'fixed';
    let lista = [], sig = '';
    const monta = () => {
      const t = typeof title === 'function' ? title() : title; lista = typeof items === 'function' ? items() : items;
      const html = `<h4>${esc(t)}</h4>` + lista.map((it, i) => `<button class="opt" data-i="${i}" ${it.disabled ? 'disabled' : ''}>${ic(it.icon || 'chevR', 15)}<span>${esc(it.label)}${it.desc ? '<span class="why" style="color:var(--muted)">' + esc(it.desc) + '</span>' : ''}</span></button>`).join('');
      if (html === sig) return; sig = html; m.innerHTML = html;
    };
    monta();
    host.appendChild(m); m.style.left = Math.max(10, Math.min(r.left, innerWidth - m.offsetWidth - 10)) + 'px'; m.style.top = (r.top - m.offsetHeight - 6 >= 10 ? r.top - m.offsetHeight - 6 : Math.min(r.bottom + 6, innerHeight - m.offsetHeight - 10)) + 'px';
    const timer = (typeof items === 'function' || typeof title === 'function') ? setInterval(() => { if (!document.body.contains(m) || !SL.Live.cur) return close(); monta(); }, 400) : null;
    const close = () => { clearInterval(timer); m.remove(); document.removeEventListener('mousedown', out); };
    const out = e => { if (!m.contains(e.target)) close(); };
    setTimeout(() => document.addEventListener('mousedown', out), 0);
    m.addEventListener('click', e => { const o = e.target.closest('.opt'); if (!o || o.disabled) return; close(); const res = lista[+o.dataset.i].fn(); if (typeof res === 'string') UI.err(res); LUI.actions(); });
  };
  LUI.actionClick = e => {
    const t = e.target.closest('[data-la]'); if (!t) return; const LVs = SL.Live; const L = LVs.cur; if (!L) return; const k = t.dataset.la;
    SL.audio.play('click');
    if (k === 'talk') return menu(t, 'Conversar sobre...', LVs.TALKS.map(x => ({ label: x.label, icon: x.icon, fn: () => LVs.talk(x.id) })));
    if (k === 'joke') LVs.joke();
    if (k === 'poll') return menu(t, 'Criar enquete', LVs.POLLS.map(p => ({ label: p.q, icon: 'poll', fn: () => LVs.poll(p.id) })));
    if (k === 'celeb') LVs.greetCeleb();
    if (k === 'risky') LVs.toggleRisky();
    if (k === 'focus') LVs.toggleFocus();
    if (k === 'challenge') return menu(t, 'Desafio', LVs.CHALLENGES.map(c => ({ label: c.label, desc: c.desc, icon: 'trophy', fn: () => LVs.challenge(c.id) })));
    if (k === 'game') return menu(t, 'Trocar para', D.games.filter(x => x.id !== L.game).map(x => { const cs = SL.Equip.canStream(x, L.quality); return { label: x.name, desc: cs.ok ? x.cat : cs.reason, icon: 'gamepad', disabled: !cs.ok, fn: () => { const r = LVs.changeGame(x.id); $('#lv-g').textContent = ''; return r; } }; }));
    if (k === 'pause') LVs.pause();
    if (k === 'sponsor') return menu(t, 'Patrocinador', () => SL.Sponsors.active().map(c => { const b = D.brandById(c.brand); const d = c.deliv.find(x => x.k === 'live'); const falta = SL.Sponsors.espera(c); return { label: b.name, desc: !d ? 'sem menções no contrato' : d.done >= d.n ? 'menções já cumpridas' : d.done + '/' + d.n + ' menções · mínimo ' + d.minV + ' pessoas' + (falta > 0 ? ' · próxima em ' + falta + ' min' : ''), icon: 'brief', disabled: !d || d.done >= d.n, fn: () => LVs.sponsor(c.id) }; }));
    if (k === 'ad') return menu(t, () => { const L2 = LVs.cur; if (!LVs.adsLiberado()) return 'Anúncios (trancados)'; const falta = Math.ceil(LVs.adEspera()); return L2 && L2.ev.ad ? 'Intervalo passando agora' : falta > 0 ? 'Anúncios (próximo em ' + falta + ' min)' : 'Anúncios'; },
      () => { const L2 = LVs.cur; if (!L2) return []; if (!LVs.adsLiberado()) return [{ label: 'Liberam quando você virar afiliado(a)', icon: 'lock', desc: 'Veja o caminho na Twitch > Conquistas', disabled: true, fn: () => {} }]; const c = LVs.autoCfg(); const falta = LVs.adEspera(); return [{ label: 'Rodar um intervalo agora (' + c.seg + ' s)', icon: 'ads', desc: '≈ ' + U.money(LVs.adValor(c.seg, L2.viewers)) + ' · cai na conta no dia 21', disabled: falta > 0 || !!L2.ev.ad, fn: () => LVs.ad(c.seg) }, { label: 'Configurar anúncios', icon: 'settings', desc: c.on ? c.porHora + ' por hora de ' + c.seg + ' s' : 'Desligados', fn: () => LUI.janela('anuncios') }]; });
    if (k === 'fonly') LVs.toggleFollowersOnly();
    if (k === 'chatmode') return menu(t, 'Quem pode escrever no chat', [['todos', 'Todos', 'Chat aberto', 'chat'], ['membros', 'Só membros', SL.G.ch.pulso.afil ? 'Só quem é membro (inscrito) escreve' : 'Precisa ser afiliado(a) para ter membros', 'crown'], ['seguidores', 'Só seguidores', 'Menos trolls, menos gente nova falando', 'shield'], ['emotes', 'Só emojis', 'Sem textos: só emojis, sem trolls', 'star']].map(([id, label, desc, icon]) => ({ label: label + (LVs.chatMode() === id ? ' (agora)' : ''), desc, icon, disabled: id === 'membros' && !SL.G.ch.pulso.afil, fn: () => LVs.setChatMode(id) })));
    if (k === 'mic') LVs.fixMic();
    if (k === 'netq') LVs.fixNet('qualidade');
    if (k === 'netr') LVs.fixNet('roteador');
    if (k === 'speed') LVs.setSpeed(+t.dataset.s);
    if (k === 'end') {   // encerrar ou encerrar mandando raid para outro criador
      const alvos = SL.Extras ? SL.Extras.raidAlvos().slice(0, 3) : [];
      return menu(t, 'Encerrar a live', [{ label: 'Encerrar a live', desc: 'O resumo aparece em seguida.', fn: () => LUI.finish() }].concat(alvos.map(c => ({ label: 'Encerrar com raid para ' + c.name, desc: 'Seu público vai para a live dele(a). Pode voltar em dobro.', fn: () => { const L = SL.Live.cur; const avg = L ? Math.max(1, L.viewers) : 1; LUI.finish(); SL.Extras.mandarRaid(c.id, { avg }); } }))));
    }
    LUI.actions();
  };
  // mensagens por segundo na tela: poucas pessoas, chat calmo; muita gente, chat rápido
  LUI.CHAT_MODOS = { 3: { k: 0.45, max: 0.6 }, 6: { k: 1, max: 2 }, 12: { k: 1.7, max: 5 } };
  LUI.chatRate = L => {
    const cap = SL.settings.chatCap || 6; const modo = LUI.CHAT_MODOS[cap] || (cap <= 3 ? LUI.CHAT_MODOS[3] : cap <= 6 ? LUI.CHAT_MODOS[6] : LUI.CHAT_MODOS[12]);
    const v = Math.max(0, L.viewers || 0); const rapido = SL.Clock.sp() === 2 ? 1.5 : 1;
    return Math.min(modo.max, (0.06 + Math.sqrt(v) * 0.05 + v * 0.004) * modo.k * rapido);
  };
  // superchat: som e voz (fila no SL.audio, um por vez)
  SL.bus.on('live:superchat', s => {
    if (!SL.audio || !SL.audio.superchat) return;
    SL.audio.superchat(s.id, () => LUI.scAlerta(s, true), () => LUI.scAlerta(s, false));
  });
  // o alerta do superchat entra quando o som dele toca e sai quando a voz termina (nunca um por cima do outro)
  LUI.scAlerta = (s, liga) => {
    LUI._scOn = liga; const al = $('#lv-al'); if (!al) return;
    al.querySelectorAll('.lalert.sc').forEach(x => x.remove());
    if (!liga) { LUI._aqT = performance.now() + 400; return; }
    al.querySelectorAll('.lalert').forEach(x => x.remove());
    const d = document.createElement('div'); d.className = 'lalert sc';
    d.innerHTML = '<span class="sc-al"><b>SUPERCHAT ' + U.money(s.amount) + '</b><span>@' + esc(s.u) + '</span>' + (s.html ? '<em>' + s.html + '</em>' : s.text ? '<em>' + esc(s.text) + '</em>' : '') + '</span>';
    al.appendChild(d);
  };
  SL.bus.on('live:end', () => { LUI._scOn = false; if (SL.audio && SL.audio.paraSuperchats) SL.audio.paraSuperchats(); });
  LUI.finish = reason => { const sum = SL.Live.end(reason); if (sum && LUI._shown !== sum) LUI.summary(sum); };
  SL.bus.on('live:end', sum => { const had = !!$('#overlay-live').firstChild; LUI.close(); if (had && sum) { LUI._shown = sum; LUI.summary(sum); } });

  // perguntas, recém-chegados e doações para responder
  LUI.pending = () => {
    const L = SL.Live.cur; const el = $('#lv-pend'); if (!L || !el) return;
    const qs = [], nc = [], todas = L.donations.filter(d => !d.thanked), dons = todas.slice(-6);   // conta todas; a lista mostra as 6 mais novas   // sem moderador agradecendo: as doações aparecem aqui para você agradecer
    const sig = JSON.stringify([qs.map(q => q.msgId), nc.map(n => n.vid), dons.map(d => d.msgId), todas.length, L.poll && L.poll.votes, L.challenge && L.challenge.label]);
    if (sig === pendSig) return; pendSig = sig;
    let h = '';
    if (L.poll) { const tot = L.poll.votes.reduce((a, b) => a + b, 0) || 1; h += `<div class="pq"><b class="small">${ic('poll', 13)} ${esc(L.poll.q)}</b>${L.poll.opts.map((o, i) => `<div class="pollbar"><i style="width:${L.poll.votes[i] / tot * 100}%"></i><span>${esc(o)} · ${Math.round(L.poll.votes[i] / tot * 100)}%</span></div>`).join('')}</div>`; }
    if (L.challenge) h += `<div class="pq"><b class="small">${ic('trophy', 13)} Desafio: ${esc(L.challenge.label)}</b><span class="tiny muted">até ${U.dur(Math.max(0, L.challenge.until - L.min))}</span></div>`;
    if (todas.length) {   // quantas pessoas de verdade estão sem agradecimento (antes travava em 6)
      const pessoas = new Set(todas.map(d => d.vid || d.u)).size, resto = todas.length - dons.length;
      h += `<div class="pq"><div class="row"><b class="small ok grow">${ic('gift', 13)} ${pessoas} ${pessoas > 1 ? 'pessoas' : 'pessoa'} sem agradecer${todas.length > pessoas ? ` (${todas.length} doações)` : ''}</b><button class="btn sm ok" data-pa="thankall">Agradecer ${pessoas > 1 ? 'todos' : ''}</button></div><div class="tiny muted">${dons.map(d => (d.u ? '@' + esc(d.u) : 'Anônimo') + ' ' + U.money(d.amount)).join(' · ')}${resto > 0 ? ` · e mais ${resto}` : ''}</div></div>`;
    }
    nc.forEach(n => { const v = SL.Viewers.byId(n.vid); if (v) h += `<div class="pq"><div class="row"><span class="grow small"><span class="who" style="color:${v.c}">@${esc(v.u)}</span> chegou pela primeira vez</span><button class="btn sm" data-pa="welcome" data-v="${v.id}">Dar boas-vindas</button></div></div>`; });
    qs.forEach(q => { const v = SL.Viewers.byId(q.vid); if (!v) return; h += `<div class="pq"><div><span class="who" style="color:${v.c}">@${esc(v.u)}</span> <span class="tiny muted">(${esc(SL.Viewers.label(v))})</span></div><div>${SL.Chat.html(q.text)}</div><div class="row wrap">${(SL.Chat.ANSWERS[q.type] || []).map(o => `<button class="btn sm" data-pa="ans" data-m="${q.msgId}" data-o="${o.id}">${esc(o.label)}</button>`).join('')}</div></div>`; });
    el.innerHTML = h; el.hidden = !h;
  };
  LUI.pendClick = e => {
    const b = e.target.closest('[data-pa]'); if (!b) return; SL.audio.play('click'); const LVs = SL.Live;
    if (b.dataset.pa === 'ans') LVs.answer(b.dataset.m, b.dataset.o);
    if (b.dataset.pa === 'welcome') LVs.welcome(b.dataset.v);
    if (b.dataset.pa === 'thankall') LVs.thank('all');
    pendSig = ''; LUI.pending();
  };
  // clicar num comentário: logo acima dele aparece UMA resposta de acordo com o que a pessoa escreveu
  // (botão curto, ex.: "Obrigado, Luis"; no chat sai "Obrigado, @luisgameplays43!") e a moderação
  const primeiroNome = v => { const p = (v.n || '').split(' ').filter(x => x && !/^(dona|seu|sr\.?|sra\.?|tio|tia|dr\.?|dra\.?|v[óô])$/i.test(x)); const n = p[0] || ((v.u.match(/[a-zA-Z]+/) || ['você'])[0]); return n.charAt(0).toUpperCase() + n.slice(1, 12); };
  LUI.respostaPara = (m, v) => {
    const L = SL.Live.cur; const LVs = SL.Live; const low = (m.raw || '').toLowerCase(); const nome = primeiroNome(v); const u = '@' + v.u;
    const ob = SL.G.player.gender === 'f' ? 'Obrigada' : 'Obrigado';
    const q = L.questions.find(x => x.msgId === m.id && !x.done); const don = L.donations.find(d => d.msgId === m.id && !d.thanked);
    const isNew = L.newcomers.some(n => n.vid === v.id) && !(L.att.get(v.id) || {}).welcomed;
    // quem acabou de chegar: a resposta também dá as boas-vindas (conta como recebido)
    const diz = t => isNew ? () => LVs.welcome(v.id, t + ' Seja bem-vindo(a)!') : () => LUI.typed(t);
    if (q) { const o = (SL.Chat.ANSWERS[q.type] || [])[0]; if (o) return { label: 'Responder ' + nome, fn: () => LVs.answer(m.id, o.id) }; }
    if (don) return { label: 'Valeu, ' + nome, fn: () => LVs.thank(m.id) };
    if (m.intent === 'leave' || /tchau|vou (sair|nessa|dormir)|\bfui\b|at[eé] amanh[aã]/.test(low)) return { label: 'Tchau, ' + nome, fn: () => LUI.typed('Valeu por ter vindo, ' + u + '! Até a próxima!') };
    if (m.tone === 't' || /\b(lixo|fraco|ruim|chato|horr[ií]vel|desiste)\b/.test(low)) return { label: 'Calma, ' + nome, fn: () => LUI.typed('Calma, ' + u + ', aqui o clima é de boa.') };
    const oi = { label: 'Oi, ' + nome, fn: isNew ? () => LVs.welcome(v.id) : () => LUI.typed('Fala, ' + u + '! Seja bem-vindo(a)!') };
    if (/\b(oi+|ol[aá]|eae|e a[ií]|salve|cheguei|chegando|boa (noite|tarde)|bom dia)\b/.test(low)) return oi;
    if (/k{3,}|haha|\brs\b/.test(low)) return { label: 'Kkkk, ' + nome, fn: diz('Kkkkk ' + u + '!') };
    if (/\b(boa|top|brabo|mito|amo|melhor|parab[eé]ns|gg|demais|massa|show|lind[oa]|orgulh\w*|bora|vai)\b/.test(low)) return { label: ob + ', ' + nome, fn: diz(ob + ', ' + u + '!') };
    if (/\b(conta|mostra|faz|joga|tenta|explica|testa)\b/.test(low)) return { label: 'Pode deixar, ' + nome, fn: diz('Pode deixar, ' + u + '!') };
    if (m.intent === 'greet') return oi;
    if (m.tone === 'c') return { label: 'Valeu, ' + nome, fn: diz('Valeu pela dica, ' + u + ', vou melhorar!') };
    if (m.tone === 'z') return { label: 'Kkkk, ' + nome, fn: diz('Kkkkk ' + u + '!') };
    if (m.intent === 'moment' || m.intent === 'react') return { label: 'Né, ' + nome, fn: diz('Né, ' + u + '? Foi demais!') };
    if (m.tone === 'h' || m.intent === 'compliment') return { label: ob + ', ' + nome, fn: diz(ob + ', ' + u + '!') };
    if (isNew) return oi;
    return { label: 'Valeu, ' + nome, fn: diz('Valeu, ' + u + '!') };
  };
  LUI.msgPop = (mid, node) => {
    const L = SL.Live.cur; if (!L) return; const m = L.chat.find(x => x.id === mid);
    document.querySelectorAll('.viewer-pop').forEach(x => x.remove());
    document.querySelectorAll('#lv-chat .cm.sel').forEach(x => x.classList.remove('sel'));
    if (!m || !m.vid) return; const v = SL.Viewers.byId(m.vid); if (!v) return;
    node.classList.add('sel');
    const rep = LUI.respostaPara(m, v);
    const pop = document.createElement('div'); pop.className = 'viewer-pop'; const side = $('.live-side');
    pop.innerHTML = `<div class="vp-h"><span class="ava" style="background:${v.c}">${esc(v.u[0].toUpperCase())}</span><div class="grow"><b style="color:${v.c}">@${esc(v.u)}</b><div class="tiny muted">${esc(SL.Viewers.label(v))}</div></div><button class="ibtn" data-x title="Fechar">${ic('x', 14)}</button></div>
      <div class="vp-r"><button class="rbtn reply" data-p="rep">${ic('send', 13)} ${esc(rep.label)}</button></div>
      <div class="vp-m"><button class="rbtn warn" data-p="timeout">${ic('micOff', 12)} Silenciar</button><button class="rbtn bad" data-p="ban">${ic('ban', 12)} Banir</button>${v.mod ? '<span class="tiny muted">Já é moderador(a)</span>' : `<button class="rbtn hot" data-p="mod">${ic('shield', 12)} Moderador</button>`}</div>`;
    side.appendChild(pop);
    const r = node.getBoundingClientRect(), sr = side.getBoundingClientRect(); const ph = pop.offsetHeight;
    let top = r.top - sr.top - ph - 8, below = false; if (top < 6) { top = r.bottom - sr.top + 8; below = true; }
    pop.style.top = Math.max(6, Math.min(top, side.clientHeight - ph - 6)) + 'px'; pop.classList.toggle('below', below);
    const done = () => { pop.remove(); node.classList.remove('sel'); pendSig = ''; LUI.pending(); };
    pop.onclick = ev => {
      const b = ev.target.closest('[data-p],[data-x]'); if (!b) return; const k = b.dataset.p; const LVs = SL.Live; SL.audio.play('click');
      if (k === 'rep') rep.fn();
      if (k === 'timeout') LVs.ban(v.id, true); if (k === 'ban') LVs.ban(v.id, false); if (k === 'mod') UI.err(LVs.makeMod(v.id));
      done();
    };
  };

  // laço do estúdio (chamado pelo laço principal)
  // momento de decisão (sugestão 1): cartão em cima da tela da live com 2 botões e o tempo correndo
  LUI.momento = () => {
    const L = SL.Live.cur; const mb = $('#lv-mom'); if (!L || !mb) return;
    const agora = performance.now(); const dt = Math.min(250, agora - (LUI._momT || agora)); LUI._momT = agora;
    const mo = L.momento;
    if (mo) {
      if (mb.dataset.id !== mo.id) { mb.dataset.id = mo.id; mb.dataset.res = ''; mb.className = 'mom'; mb.hidden = false; mb.innerHTML = `<div class="mom-t">${ic('fire', 14)}<b>${esc(mo.t)}</b></div><div class="mom-bt"><button class="btn red sm" data-mom="a">${ic('fire', 13)} ${esc(mo.a)}</button><button class="btn sm" data-mom="b">${ic('shield', 13)} ${esc(mo.b)}</button></div><div class="mom-bar"><i></i></div>`; }
      if (SL.Clock.sp() !== 0) mo.gasto = (mo.gasto || 0) + dt;
      const frac = 1 - (mo.gasto || 0) / (SL.Live.MOMENTO_SEG * 1000);
      const bar = mb.querySelector('.mom-bar i'); if (bar) bar.style.width = Math.max(0, frac * 100).toFixed(1) + '%';
      if (frac <= 0) { SL.Live.decidir('b'); LUI.momento(); }
      return;
    }
    const r = L.momRes;
    if (r && agora - r.at < 2600) {
      if (mb.dataset.res !== String(r.at)) { mb.dataset.res = String(r.at); mb.dataset.id = ''; mb.hidden = false; mb.className = 'mom res ' + (r.ok ? 'ok' : r.ok === false ? 'bad' : ''); mb.innerHTML = `<div class="mom-t">${ic(r.ok ? 'trophy' : r.ok === false ? 'joke' : 'shield', 14)}<b>${esc(r.txt)}</b></div>`; }
      return;
    }
    if (!mb.hidden) { mb.hidden = true; mb.dataset.id = ''; }
  };
  LUI.frame = tSec => {
    const L = SL.Live.cur; if (!L || $('#overlay-live').hidden) return;
    LUI.momento();
    const wrap = $('#lv-wrap'), box = $('#lv-box');
    if (wrap && box) { const aw = wrap.clientWidth - 20, ah = wrap.clientHeight - 20; const w = Math.max(80, Math.min(aw, ah * 16 / 9)); const k = Math.round(w) + 'x' + Math.round(w * 9 / 16); if (box.dataset.k !== k) { box.dataset.k = k; box.style.width = Math.round(w) + 'px'; box.style.height = Math.round(w * 9 / 16) + 'px'; } }
    const cv = $('#lv-cv'); if (cv) SL.Preview.live(cv, L, tSec);
    // chat com limite de mensagens por segundo
    const fresh = SL.Live.flush(); if (fresh.length) buf.push(...fresh);
    const rate = LUI.chatRate(L);
    const now = performance.now(); LUI._acc = (LUI._acc || 0) + (now - (LUI._last || now)) / 1000 * rate; LUI._last = now;
    // mensagens comuns que não couberam no ritmo do chat ficam para trás (perguntas, doações e avisos nunca somem)
    const comum = m => m.kind === 'msg' && !m.q; const nComum = buf.filter(comum).length; const maxFila = Math.max(2, Math.ceil(rate * 3));
    if (nComum > maxFila) { let tira = nComum - maxFila; buf = buf.filter(m => !(comum(m) && tira-- > 0)); }
    const chat = $('#lv-chat');
    // o que você escreve aparece na hora
    const jaJa = m => m.kind !== 'msg';   // só a conversa do público segue o ritmo; o que você escreve, superchats, avisos e o Bigode aparecem na hora
    if (chat && buf.some(jaJa)) { const meus = buf.filter(jaJa); buf = buf.filter(m => !jaJa(m)); const f = document.createElement('div'); f.innerHTML = meus.map(msgHTML).join(''); while (f.firstChild) chat.appendChild(f.firstChild); chat.scrollTop = chat.scrollHeight; }
    if (chat && buf.length && LUI._acc >= 1) {
      const n = Math.min(buf.length, Math.floor(LUI._acc)); LUI._acc -= n;
      const nearBottom = chat.scrollHeight - chat.scrollTop - chat.clientHeight < 60;
      const frag = document.createElement('div'); frag.innerHTML = buf.splice(0, n).map(msgHTML).join('');
      while (frag.firstChild) chat.appendChild(frag.firstChild);
      while (chat.children.length > 160) chat.firstChild.remove();
      if (nearBottom) chat.scrollTop = chat.scrollHeight;
    }
    if (LUI._acc > 1.5) LUI._acc = 1.5;
    // alertas animados
    const al = $('#lv-al');
    if (al && L.alerts.length > alertsShown) {
      const list = L.alerts.slice(alertsShown); alertsShown = L.alerts.length;
      LUI._aq = (LUI._aq || []).concat(list.slice(-4)).slice(-4);
      // superchat passa na frente dos alertas de seguidor
      const scs = LUI._aq.filter(a => a.k === 'don'); if (scs.length) { LUI._aq = scs.concat(LUI._aq.filter(a => a.k !== 'don')); if (!(al.querySelector('.lalert.sc'))) LUI._aqT = 0; }
    }
    // um alerta por vez, como nos programas de live de verdade
    if (al && LUI._aq && LUI._aq.length && now > (LUI._aqT || 0) && !LUI._scOn) {
      LUI._aqT = now + 2600; const a = LUI._aq.shift(); al.innerHTML = '';
      [a].forEach(a => { const d = document.createElement('div'); d.className = 'lalert ' + a.k; d.innerHTML = a.k === 'raid' ? ic('users', 16) + esc(a.text) : a.k === 'follow' ? ic('follow', 16) + '@' + esc(a.u) + ' seguiu!' : a.k === 'sub' ? ic('sub', 16) + '@' + esc(a.u) + ' se inscreveu!' : ic('money', 16) + '@' + esc(a.u) + ' doou ' + U.money(a.amount) + '!'; if (a.k === 'don') LUI._aqT = performance.now() + 3200; /* doação abaixo do mínimo: alerta simples */ al.appendChild(d); setTimeout(() => d.remove(), a.k === 'don' ? 6500 : 4000); });
    }
    if (now - lastStat > 250) {
      lastStat = now; const G = SL.G;
      $('#ls-v').textContent = U.int(L.viewers); $('#ls-f').textContent = '+' + U.int(L.stats.fol); $('#ls-s').textContent = U.int(L.stats.subs); $('#ls-d').textContent = U.money0(L.stats.don);
      $('#ls-t').textContent = Math.floor(L.min / 60) + ':' + String(L.min % 60).padStart(2, '0');
      $('#lv-g').textContent = D.gameById(L.game).name + ' · ' + SL.GameSim.status(L.sim);
      const setBar = (id, v, col) => { const b = $(id); if (b) { b.style.width = U.clamp(v, 0, 100) + '%'; if (col) b.style.background = col; } };
      const clima = L.hype * 0.55 + L.contentQ * 0.45; const cl = clima >= 70 ? ['Pegando fogo', '#ff5a1f'] : clima >= 50 ? ['Animada', '#ff9a1a'] : clima >= 30 ? ['Morna', '#e9c46a'] : ['Parada', '#8a8fa3'];
      setBar('#m-h', clima, cl[1]); const mt = $('#m-txt'); if (mt && mt.textContent !== cl[0]) { mt.textContent = cl[0]; mt.style.color = cl[1]; }
      setBar('#m-e', Math.min(G.needs.energia, G.needs.sono), G.needs.energia < 30 ? 'var(--bad)' : '#ffe066');
      const sb = $('#ls-s-box'); if (sb) sb.hidden = !G.ch.pulso.afil;
      const mtl = $('#lv-metas'); if (mtl) { const M = SL.PublicoIA.metas(); const on = SL.PublicoIA.metasOn(); mtl.hidden = !on; if (on) { const barra = (nome, at, alvo, cor) => alvo > 0 ? `<div class="mt-l"><span>${nome}</span><b>${U.int(Math.min(at, alvo))}/${U.int(alvo)}</b><i><em style="width:${Math.min(100, at / alvo * 100)}%;background:${cor}"></em></i><small>${at >= alvo ? 'Meta batida!' : 'faltam ' + U.int(alvo - at)}</small></div>` : ''; const h = barra('Meta de seguidores', G.ch.pulso.f, M.seg, '#a970ff') + barra('Meta de membros', G.ch.pulso.subs || 0, M.mem, '#ffb547'); if (mtl.dataset.h !== h) { mtl.innerHTML = h; mtl.dataset.h = h; } } }
      const iss = []; if (L.silence > 6) iss.push(ic('micOff', 13) + ' Você está quieto(a) há ' + L.silence + ' min'); if (L.ev.mic) iss.push(ic('mic', 13) + ' Sem áudio'); if (L.ev.net > 0) iss.push(ic('wifiOff', 13) + ' Rede instável'); if (L.tech.fps < 0.8) iss.push(ic('cpu', 13) + ' PC no limite'); if (L.trolls.size) iss.push(ic('alert', 13) + ' Troll no chat'); if (G.needs.sede < 20 || G.needs.fome < 20) iss.push(ic('food', 13) + ' Fome/sede: faça uma pausa');
      const ie = $('#m-issues'); const ih = iss.slice(0, 2).map(x => `<span class="issue">${SL.Chat.fill(x, null, {})}</span>`).join(''); if (ie.dataset.h !== ih) { ie.innerHTML = ih; ie.dataset.h = ih; }
      $('#lv-rate').textContent = L.stats.msgs ? Math.round(L.stats.msgs / Math.max(1, L.min)) + ' msgs/min' : '';
      LUI.pending(); LUI.actions();
    }
  };

  LUI.summary = s => {
    const G = SL.G; const g = D.gameById(s.game);
    const m = UI.modal({ title: s.reason === 'sono' ? 'Você dormiu ao vivo!' : s.reason === 'saude' ? 'A live acabou: você passou mal' : 'Resumo da transmissão', icon: 'live', wide: true, sub: g.name + ' · ' + U.dur(s.dur) + (s.record ? ' · NOVO RECORDE' : ''), html: `
      <div class="sum-grid"><div class="card stat"><b>${U.int(s.peak)}</b><span>Pico de público</span></div><div class="card stat"><b>${s.avg}</b><span>Média</span></div><div class="card stat"><b class="ok">+${U.int(s.fol)}</b><span>Novos seguidores</span></div><div class="card stat"><b>${U.int(s.uniq)}</b><span>Pessoas diferentes</span></div>
      <div class="card stat"><b>${U.int(s.subs)}</b><span>Inscrições</span></div><div class="card stat"><b class="ok">${U.money(s.don)}</b><span>Doações (${s.donN})</span></div><div class="card stat"><b>${U.int(s.msgs)}</b><span>Mensagens no chat</span></div><div class="card stat"><b>${s.q}</b><span>Qualidade média</span></div></div>
      <div class="card"><div class="section-t"><h3>Público e empolgação</h3><span class="tiny muted"><span style="color:#ff4d5e">pessoas</span> · <span style="color:#ffb547">empolgação</span></span></div><canvas class="chart" id="sum-ch"></canvas></div>
      <div class="card col"><h3>Cortes publicados sozinhos${SL.Cortador && SL.Cortador.atual() ? ' (e pelo seu editor)' : ''}</h3>${(s.cortes || []).length ? s.cortes.map(c => `<div class="row"><span class="acc">${ic(c.app === 'clipz' ? 'clip' : 'vision', 15)}</span><span class="grow small"><b>${c.plat}</b>${c.ed ? ' <span class="tag">' + esc(c.ed) + '</span>' : ''} · ${esc(c.title)}</span><div class="bar" style="width:70px" title="Nota ${c.q}"><i style="width:${c.q}%"></i></div><button class="btn sm" data-ver="${c.app}|${c.id}">Ver</button></div>`).join('') : '<div class="small muted">A live foi curta ou sem momento forte: não deu corte desta vez.</div>'}
      ${s.adRev ? `<div class="small muted">Anúncios renderam ${U.money(s.adRev)}.</div>` : ''}${s.promises ? `<div class="small warn">${s.promises} promessa(s) feita(s) nesta live. Cumpra para manter a confiança.</div>` : ''}${s.raid ? `<div class="small acc">${U.int(s.raid)} pessoas chegaram por raid ou vídeo bombando.</div>` : ''}</div>
      <div class="card col prox"><h3>Próximos passos</h3><div class="row gap6 wrap"><button class="btn sm" data-prox="post">${ic('connect', 14)} Agradecer no Instagram</button><button class="btn sm red" data-prox="video">${ic('vision', 14)} Gravar vídeo no YouTube</button></div><span class="tiny muted">Os cortes já estão no TikTok e no YouTube trazendo gente para a próxima live.</span></div>
      <p class="tiny muted">${'A receber da Twitch: <b class="ok">' + U.money(SL.G.ch.pulso.bal || 0) + '</b> (doações, inscrições e anúncios). Cai na sua conta no dia 21.'}</p>`, buttons: [{ label: 'Fechar', cls: 'primary' }] });
    UI.chart($('#sum-ch', m.el), [{ data: s.graph, color: '#ff4d5e' }, { data: s.hype, color: '#ffb547', fill: false }]);
    $$('[data-ver]', m.el).forEach(b => b.onclick = () => { const [app, id] = b.dataset.ver.split('|'); m.close(); UI.openApp(app, app === 'vision' ? { video: id } : undefined); });
    // próximos passos: cada sistema puxa o outro
    $$('[data-prox]', m.el).forEach(b => b.onclick = () => {
      const k = b.dataset.prox;
      if (k === 'video') { m.close(); if (!UI.pcOpen()) return; UI.criarVideo('video'); }
      if (k === 'post') { const e = SL.Social.post({ kind: 'texto', text: 'Valeu demais pela live de hoje! ' + U.int(s.peak) + ' pessoas no pico. Amanhã tem mais.', eng: 1.15 }); if (e) return UI.err(e); b.disabled = true; b.innerHTML = ic('check', 14) + ' Postado'; }
    });
  };
})(window.SL);
