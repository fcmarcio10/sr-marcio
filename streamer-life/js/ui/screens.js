/* Telas: inicial, criação de personagem, carregar partida, configurações e menu de pausa. */
'use strict';
(function (SL) {
  const U = SL.U, D = SL.D, UI = SL.UI;
  const $ = UI.$, $$ = UI.$$;
  const SC = SL.Screens = {};
  let titleRaf = null;

  // ---------- inicial ----------
  SC.title = sub => {
    UI.show('title');
    const el = $('#scr-title');
    const last = SL.Save.last(); const info = last ? SL.Save.readMeta(last) : null; const meta = info && info.meta;
    const bt = (m, txt, extra) => `<button class="mb ${extra || ''}" data-m="${m}">${txt}</button>`;
    // menu principal: Jogar, Opções, Créditos e Sair. "Jogar" abre Continuar / Novo jogo / Carregar
    const menu = sub === 'jogar'
      ? (meta ? bt('continuar', 'Continuar', 'main') : '') + bt('novo', 'Novo jogo', meta ? '' : 'main') + bt('carregar', 'Carregar') + bt('voltar', 'Voltar', 'sec')
      : bt('jogar', 'Jogar', 'main') + bt('config', 'Opções') + bt('creditos', 'Créditos') + bt('sair', 'Sair');
    el.innerHTML = `<canvas class="bg"></canvas><div class="tm-sombra"></div>
      <div class="tm-col">
        <div class="tm-logo"><h1>STREAMER<br><em>LIFE</em></h1><span class="dev-tag"><i></i>build de desenvolvimento 0.4</span></div>
        <nav class="tm-menu">${menu}</nav>
        ${sub === 'jogar' && meta ? `<div class="tm-ult">Última partida: <b>${U.esc(meta.channel)}</b> · ${U.esc(meta.tier || '')}</div>` : ''}
        <div class="tm-foot">Versão 0.4 · em desenvolvimento</div>
      </div>`;
    $$('[data-m]', el).forEach(b => b.onclick = () => {
      SL.audio.init(); SL.audio.play('click');
      const m = b.dataset.m;
      if (m === 'jogar') return SC.title('jogar');
      if (m === 'voltar') return SC.title();
      if (m === 'continuar') { const err = SL.Save.load(SL.Save.last()); if (err) UI.alert('Não foi possível continuar', err, 'alert'); }
      if (m === 'novo') SC.creator();
      if (m === 'carregar') SC.load();
      if (m === 'config') SC.settings('title');
      if (m === 'creditos') SC.creditos();
      if (m === 'sair') UI.confirm('Sair do jogo?', 'Seu progresso fica salvo neste computador.', () => SC.saiDoJogo(), 'Sair');
    });
    const cv = $('canvas.bg', el); const look = meta && meta.look ? meta.look : SL.State.defaultLook();
    cancelAnimationFrame(titleRaf);
    const loop = t => { if (UI.screen !== 'title' || !cv.isConnected) return; SL.Preview.menuStreamer(cv, t / 1000, look); titleRaf = requestAnimationFrame(loop); };
    titleRaf = requestAnimationFrame(loop);
  };

  // ---------- créditos (nov/2026): só o essencial e o botão CRIADOR (abre o Instagram do criador) ----------
  SC.CRIADOR_URL = 'https://www.instagram.com/marciomotta.777/';
  const IG = '<svg class="ig" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none"/></svg>';
  SC.creditos = () => {
    const m = UI.modal({ title: 'Créditos', icon: 'star', cls: 'creditos', html: `<div class="cr-box">
      <div class="cr-logo">STREAMER<em>LIFE</em></div>
      <div class="cr-ver">Versão 0.4 · em desenvolvimento</div>
      <a class="cr-criador" href="${SC.CRIADOR_URL}" target="_blank" rel="noopener noreferrer" data-criador>${IG}<span>CRIADOR</span></a>
      <p class="cr-aviso">Todas as pessoas, canais, marcas e acontecimentos deste jogo são fictícios. Os nomes dos aplicativos aparecem só como nome.</p>
      <p class="cr-obg">Obrigado por jogar!</p></div>`, buttons: [{ label: 'Fechar', cls: 'primary' }] });
    const a = m.el.querySelector('[data-criador]'); if (a) a.addEventListener('click', () => { if (SL.audio) SL.audio.play('click'); });
  };

  // ---------- criação ----------
  SC.creator = () => {
    UI.show('new');
    const st = { name: '', gender: 'n', look: SL.State.defaultLook(), channel: '', user: '', diff: 'normal', pref: 'todos', expr: 'feliz' };
    const el = $('#scr-new');
    const sw = (key, list) => `<div class="swatches">${list.map(c => `<button class="sw ${st.look[key] === c ? 'on' : ''}" style="background:${c}" data-sw="${key}" data-v="${c}" aria-label="cor ${c}"></button>`).join('')}</div>`;
    const draw = () => {
      el.innerHTML = `<div class="page"><div class="page-in">
        <div class="page-head"><button class="ibtn" data-back aria-label="Voltar">${UI.ic('left')}</button><h2>Criar personagem</h2></div>
        <div class="creator">
          <div class="preview"><canvas id="cr-prev" title="Clique para mudar a expressão"></canvas>
            <div class="channel-card"><canvas class="ava" id="cr-mini"></canvas><div class="grow"><b class="ellipsis" id="cr-ch">${U.esc(st.channel || 'SeuCanal')}</b><div class="muted small">@<span id="cr-us">${U.esc(st.user || 'usuario')}</span> · 0 seguidores</div></div><span class="tag">Desconhecido</span></div>
            <p class="small muted">Você começa num apartamento simples, com um notebook velho e pouco dinheiro. O resto é com você.</p>
          </div>
          <div class="col gap24">
            <div class="section"><h3>Quem é você</h3>
              <div class="grid2"><div class="field"><label for="f-name">Nome do personagem</label><input id="f-name" class="input" maxlength="20" value="${U.esc(st.name)}" placeholder="Ex.: Alex"></div>
              <div class="field"><label>Como o chat se refere a você</label><div class="row wrap">${[['m', 'Ele'], ['f', 'Ela'], ['n', 'Neutro']].map(([v, l]) => `<button class="chip ${st.gender === v ? 'on' : ''}" data-g="${v}">${l}</button>`).join('')}</div></div></div>
            </div>
            <div class="section"><h3>Aparência</h3>
              <div class="field"><label>Tom de pele</label>${sw('skin', D.skins)}</div>
              <div class="field"><label>Cabelo</label><div class="row wrap">${D.hairStyles.map((h, i) => `<button class="chip ${st.look.hair === i ? 'on' : ''}" data-hair="${i}">${h}</button>`).join('')}</div></div>
              <div class="field"><label>Cor do cabelo</label>${sw('hairColor', D.hairColors)}</div>
              <div class="grid2"><div class="field"><label>Camiseta</label>${sw('shirt', D.shirtColors)}</div><div class="field"><label>Calça</label>${sw('pants', ['#2a2f3d', '#3a4a6b', '#4a3a2a', '#5a5f6e', '#1d2230', '#7a2e3a'])}</div></div>
              <div class="field"><label>Acessório</label><div class="row wrap">${['Nenhum', 'Óculos', 'Boné', 'Fone'].map((a, i) => `<button class="chip ${st.look.acc === i ? 'on' : ''}" data-acc="${i}">${a}</button>`).join('')}<button class="chip ${st.look.beard ? 'on' : ''}" data-beard>Barba</button><button class="chip" data-rand>${UI.ic('refresh', 14)} Sortear visual</button></div></div>
            </div>
            <div class="section"><h3>Seu canal</h3>
              <div class="grid2"><div class="field"><label for="f-ch">Nome do canal</label><div class="row"><input id="f-ch" class="input" maxlength="22" value="${U.esc(st.channel)}" placeholder="Ex.: AlexAoVivo"><button class="ibtn" data-sug title="Sugerir">${UI.ic('sparkle')}</button></div></div>
              <div class="field"><label for="f-us">Usuário nas redes</label><input id="f-us" class="input" maxlength="20" value="${U.esc(st.user)}" placeholder="alex.aovivo"></div></div>
            </div>
            <div class="section"><h3>Dificuldade</h3><div class="diff">${Object.entries(SL.State.DIFF).map(([k, d]) => `<div class="dc ${st.diff === k ? 'on' : ''}" data-diff="${k}" tabindex="0"><b>${d.label}</b><div class="mono small ok">${U.money0(d.money)} no início</div><p>${d.desc}</p></div>`).join('')}</div></div>
            <div class="section"><h3>Romance (opcional)</h3><div class="row wrap">${[['todos', 'Todas as pessoas'], ['mulheres', 'Mulheres'], ['homens', 'Homens'], ['nenhum', 'Desligado']].map(([v, l]) => `<button class="chip ${st.pref === v ? 'on' : ''}" data-pref="${v}">${l}</button>`).join('')}</div><p class="small muted">Relacionamentos amorosos são opcionais e nunca obrigatórios para progredir.</p></div>
            <div class="row end"><button class="btn ghost" data-back>Voltar</button><button class="btn primary lg" data-go>${UI.ic('play', 16)} Começar a vida</button></div>
          </div>
        </div></div></div>`;
      paint();
      bind();
    };
    const paint = () => { SL.Avatar.toCanvas($('#cr-prev', el), st.look, { expr: st.expr }); SL.Avatar.toCanvas($('#cr-mini', el), st.look, { scale: 1 }); };
    const bind = () => {
      $$('[data-back]', el).forEach(b => b.onclick = () => SC.title());
      $('#f-name', el).oninput = e => { st.name = e.target.value; };
      $('#f-ch', el).oninput = e => { st.channel = e.target.value; $('#cr-ch', el).textContent = st.channel || 'SeuCanal'; };
      $('#f-us', el).oninput = e => { st.user = e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, ''); e.target.value = st.user; $('#cr-us', el).textContent = st.user || 'usuario'; };
      $('[data-sug]', el).onclick = () => { st.channel = SL.State.suggestChannel(st.name); st.user = U.stripAccents((st.name || 'alex').toLowerCase()).replace(/[^a-z0-9]/g, '') + U.pick(['.aovivo', '_tv', 'play', '.live', 'oficial']); draw(); };
      $$('[data-g]', el).forEach(b => b.onclick = () => { st.gender = b.dataset.g; draw(); });
      $$('[data-sw]', el).forEach(b => b.onclick = () => { st.look[b.dataset.sw] = b.dataset.v; draw(); });
      $$('[data-hair]', el).forEach(b => b.onclick = () => { st.look.hair = +b.dataset.hair; draw(); });
      $$('[data-acc]', el).forEach(b => b.onclick = () => { st.look.acc = +b.dataset.acc; draw(); });
      $('[data-beard]', el).onclick = () => { st.look.beard = st.look.beard ? 0 : 1; draw(); };
      $('[data-rand]', el).onclick = () => { st.look = SL.Avatar.randomLook(); draw(); };
      $$('[data-diff]', el).forEach(b => b.onclick = () => { st.diff = b.dataset.diff; draw(); });
      $$('[data-pref]', el).forEach(b => b.onclick = () => { st.pref = b.dataset.pref; draw(); });
      $('#cr-prev', el).onclick = () => { const ex = ['feliz', 'rindo', 'surpreso', 'neutro', 'bravo', 'concentrado']; st.expr = ex[(ex.indexOf(st.expr) + 1) % ex.length]; paint(); };
      $('[data-go]', el).onclick = () => {
        const name = st.name.trim(), ch = st.channel.trim(), us = st.user.trim();
        if (name.length < 2) return UI.err('Escreva o nome do personagem (2 letras ou mais).');
        if (ch.length < 3) return UI.err('O nome do canal precisa de pelo menos 3 caracteres.');
        if (us.length < 3) return UI.err('O usuário precisa de pelo menos 3 caracteres (letras, números, ponto ou _).');
        SL.startNewGame({ name, gender: st.gender, look: st.look, channel: ch, user: us, diff: st.diff, pref: st.pref });
      };
    };
    draw();
  };

  // ---------- carregar ----------
  SC.load = from => {
    UI.show('load');
    const el = $('#scr-load');
    const list = SL.Save.list();
    const name = s => s === 'auto' ? 'Salvamento automático' : 'Espaço ' + s;
    el.innerHTML = `<div class="page"><div class="page-in">
      <div class="page-head"><button class="ibtn" data-back>${UI.ic('left')}</button><h2>Carregar partida</h2></div>
      <div class="slots">${list.map(s => `<div class="card slot">
        <div class="upper">${name(s.slot)}</div>
        ${s.empty ? '<div class="empty">Vazio</div>' : s.broken ? '<div class="empty bad">Arquivo corrompido</div>' : `<div class="top"><canvas data-look="${s.slot}"></canvas><div class="grow"><b>${U.esc(s.meta.channel)}</b><div class="muted small">${U.esc(s.meta.name)} · ${U.esc(s.meta.tier || '')}</div></div></div>
        <div class="kv"><span>Nível</span><span>${U.esc(s.meta.tier || '')}</span><span>Seguidores</span><span>${U.num(s.meta.followers)}</span><span>Dinheiro</span><span>${U.money0(s.meta.money)}</span><span>Salvo em</span><span>${new Date(s.savedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</span></div>`}
        <div class="row">${s.empty || s.broken ? '' : `<button class="btn primary sm" data-load="${s.slot}">${UI.ic('play', 14)} Carregar</button>`}${s.empty ? '' : `<button class="btn danger sm" data-del="${s.slot}">${UI.ic('trash', 14)} Excluir</button>`}</div>
      </div>`).join('')}</div>
    </div></div>`;
    $$('[data-look]', el).forEach(cv => { const s = list.find(x => x.slot === cv.dataset.look); SL.Avatar.toCanvas(cv, s.meta.look, { scale: 0.95 }); });
    $('[data-back]', el).onclick = () => from === 'game' ? UI.show('game') : SC.title();
    $$('[data-load]', el).forEach(b => b.onclick = () => { const err = SL.Save.load(b.dataset.load); if (err) UI.alert('Não foi possível carregar', err, 'alert'); });
    $$('[data-del]', el).forEach(b => b.onclick = () => UI.confirm('Excluir salvamento', 'Isso apaga ' + name(b.dataset.del).toLowerCase() + ' para sempre.', () => { SL.Save.del(b.dataset.del); SC.load(from); }, 'Excluir', true));
  };

  // ---------- configurações ----------
  // ---------- opções (nov/2026: refeitas em abas) ----------
  SC.CORES = { roxo: ['#8b5cf6', '#b49dff'], azul: ['#3b82f6', '#93c5fd'], verde: ['#10b981', '#6ee7b7'], rosa: ['#ec4899', '#f9a8d4'], laranja: ['#f97316', '#fdba74'] };
  SC.PADRAO = { volume: 0.6, music: 0.25, sfx: 1, musicOn: true, ambOn: true, teclas: true, autosave: true, reduceMotion: false, textScale: 1, chatCap: 6, tips: true, cor: 'roxo', blur: true, res: 'alta', chuvaFx: true, contraste: false };
  SC.optTab = 'som';
  SC.TECLAS = [['W A S D / setas', 'Andar pela casa'], ['Shift', 'Correr'], ['E', 'Usar o móvel mais perto'], ['1 a 9', 'Escolher na lista de opções'], ['Clique no chão', 'Andar até lá'], ['Roda do mouse', 'Aproximar ou afastar a câmera'], ['Esc', 'Pausar / fechar janela'], ['Espaço', 'Pausar a live (só ao vivo)'], ['1 / 2 / 3', 'Velocidade da live (só ao vivo)']];
  SC.telaCheia = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  SC.alternaTelaCheia = () => {
    const d = document, el = d.documentElement;
    try {
      if (SC.telaCheia()) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
      else { const f = el.requestFullscreen || el.webkitRequestFullscreen; const pr = f && f.call(el); if (pr && pr.catch) pr.catch(() => UI.toast({ title: 'Tela cheia', text: 'O navegador não deixou entrar em tela cheia. Tente F11.' }, 'err')); }
    } catch (e) { UI.toast({ title: 'Tela cheia', text: 'Tente a tecla F11.' }, 'err'); }
  };
  SC.settingsHTML = () => {
    const s = SL.settings; const t = SC.optTab;
    const tg = (id, on, nome, desc) => `<label class="op-row"><span class="op-t"><b>${nome}</b>${desc ? `<small>${desc}</small>` : ''}</span><span class="tgl"><input type="checkbox" data-tg="${id}" ${on ? 'checked' : ''}><i></i></span></label>`;
    const sl = (id, v, nome, desc) => `<div class="op-row"><span class="op-t"><b>${nome}</b>${desc ? `<small>${desc}</small>` : ''}</span><span class="op-sl"><input type="range" min="0" max="1" step="0.05" value="${v}" data-sl="${id}" style="--p:${Math.round(v * 100)}%"><em>${Math.round(v * 100)}%</em></span></div>`;
    const sg = (id, cur, ops, nome, desc) => `<div class="op-row col-m"><span class="op-t"><b>${nome}</b>${desc ? `<small>${desc}</small>` : ''}</span><span class="seg">${ops.map(([v, l]) => `<button class="${String(cur) === String(v) ? 'on' : ''}" data-sg="${id}" data-v="${v}">${l}</button>`).join('')}</span></div>`;
    const abas = [['som', 'Som', 'music'], ['tela', 'Tela', 'laptop'], ['jogo', 'Jogo', 'gamepad'], ['controles', 'Controles', 'keyboard'], ['acess', 'Acessibilidade', 'eye'], ['desemp', 'Desempenho', 'energy'], ['dados', 'Dados', 'folder']];
    let corpo = '';
    if (t === 'som') corpo = sl('volume', s.volume, 'Volume geral', 'Tudo o que toca no jogo') + sl('music', s.music, 'Volume da música') + tg('musicOn', s.musicOn, 'Música calma', 'Lo-fi tocando no fundo') + sl('sfx', s.sfx == null ? 1 : s.sfx, 'Volume dos efeitos', 'Cliques, avisos, superchat, chuva e teclado') + tg('ambOn', s.ambOn !== false, 'Sons de fundo', 'Chuva na janela e teclado enquanto trabalha') + tg('teclas', s.teclas !== false, 'Som ao digitar', 'Uma tecla a cada letra que você escreve');
    if (t === 'tela') corpo = `<div class="op-row"><span class="op-t"><b>Tela cheia</b><small>${SC.telaCheia() ? 'Ligada agora' : 'Esconde a barra do navegador'} (F11 também funciona)</small></span><button class="btn sm" data-op="telacheia">${SC.telaCheia() ? 'Sair da tela cheia' : 'Entrar em tela cheia'}</button></div>` + sg('res', s.res || 'alta', [['baixa', 'Baixa'], ['media', 'Média'], ['alta', 'Alta']], 'Resolução da casa e da cidade', 'Alta deixa tudo nítido; Baixa ajuda computador fraco') + `<div class="op-row col-m"><span class="op-t"><b>Cor de destaque</b><small>Botões, barras e detalhes</small></span><span class="cores">${Object.keys(SC.CORES).map(k => `<button class="cor ${(s.cor || 'roxo') === k ? 'on' : ''}" data-cor="${k}" style="--c:${SC.CORES[k][0]}" title="${k}"></button>`).join('')}</span></div>`;
    if (t === 'jogo') corpo = sg('chatCap', s.chatCap, [[3, 'Calmo'], [6, 'Normal'], [12, 'Agitado']], 'Ritmo do chat na live', 'Também depende de quantas pessoas estão assistindo') + tg('autosave', s.autosave !== false, 'Salvar sozinho', 'A cada poucos minutos e depois das lives') + tg('tips', s.tips !== false, 'Dicas na tela', 'Lembretes de teclas e do que fazer');
    if (t === 'controles') corpo = `<div class="op-teclas">${SC.TECLAS.map(([k, d]) => `<div class="op-tecla"><kbd>${k}</kbd><span>${d}</span></div>`).join('')}</div><p class="tiny muted" style="margin:8px 2px 0">No celular: toque no chão para andar e no botão do móvel para usar.</p>`;
    if (t === 'acess') corpo = sg('textScale', s.textScale, [[0.9, 'Menor'], [1, 'Normal'], [1.12, 'Maior'], [1.25, 'Grande']], 'Tamanho do texto') + tg('contraste', !!s.contraste, 'Alto contraste', 'Textos mais claros e bordas mais fortes') + tg('reduceMotion', !!s.reduceMotion, 'Menos animações', 'Janelas e avisos aparecem sem movimento');
    if (t === 'desemp') corpo = tg('blur', s.blur !== false, 'Painéis de vidro', 'Fundo desfocado atrás das janelas (desligue se o jogo ficar lento)') + tg('chuvaFx', s.chuvaFx !== false, 'Chuva em volta da casa', 'Gotas e pingos do lado de fora nos dias de chuva') + sg('res', s.res || 'alta', [['baixa', 'Baixa'], ['media', 'Média'], ['alta', 'Alta']], 'Resolução', 'A mesma opção da aba Tela');
    if (t === 'dados') corpo = `<div class="op-row"><span class="op-t"><b>Salvamentos</b><small>${SL.Save.list().filter(x => !x.empty).length} de ${SL.Save.list().length} espaços em uso neste computador</small></span><button class="btn sm" data-op="carregar">Ver salvamentos</button></div>` + `<div class="op-row"><span class="op-t"><b>Voltar ao padrão</b><small>Só as opções; suas partidas não mudam</small></span><button class="btn sm red" data-op="padrao">Restaurar</button></div>`;
    return `<div class="opcoes"><nav class="op-abas">${abas.map(([k, l, i]) => `<button class="${t === k ? 'on' : ''}" data-aba="${k}">${UI.ic(i, 16)}<span>${l}</span></button>`).join('')}</nav><div class="op-corpo">${corpo}</div></div>`;
  };
  SC.bindSettings = (root, redraw) => {
    const s = SL.settings; const save = () => { SL.Save.saveSettings(); SC.applySettings(); };
    const host = root.querySelector('.opcoes').parentNode;
    const again = () => { host.innerHTML = SC.settingsHTML(); SC.bindSettings(root, redraw); };
    host.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.aba) { SC.optTab = b.dataset.aba; SL.audio.play('click'); return again(); }
      if (b.dataset.sg) { const v = b.dataset.v; s[b.dataset.sg] = isNaN(+v) ? v : +v; save(); SL.audio.play('click'); return again(); }
      if (b.dataset.cor) { s.cor = b.dataset.cor; save(); SL.audio.play('click'); return again(); }
      if (b.dataset.op === 'telacheia') { SC.alternaTelaCheia(); setTimeout(again, 300); return; }
      if (b.dataset.op === 'carregar') { const md = root.closest && root.closest('.modal-bg'); if (md) md.remove(); return SC.load(SL.G ? 'game' : undefined); }
      if (b.dataset.op === 'padrao') return UI.confirm('Voltar ao padrão?', 'Volume, cores e outras opções voltam como eram no começo.', () => { Object.assign(s, SC.PADRAO); save(); SL.audio.init(); SL.audio.music(s.musicOn); again(); }, 'Restaurar', true);
    };
    root.querySelectorAll('[data-tg]').forEach(i => i.onchange = () => { s[i.dataset.tg] = i.checked; save(); if (i.dataset.tg === 'musicOn') { SL.audio.init(); SL.audio.music(s.musicOn); } });
    root.querySelectorAll('[data-sl]').forEach(i => i.oninput = () => { s[i.dataset.sl] = +i.value; i.style.setProperty('--p', Math.round(i.value * 100) + '%'); i.nextElementSibling.textContent = Math.round(i.value * 100) + '%'; save(); });
  };
  SC.applySettings = () => {
    const s = SL.settings; const r = document.documentElement.style; r.setProperty('--ts', s.textScale);
    const c = SC.CORES[s.cor || 'roxo'] || SC.CORES.roxo; r.setProperty('--accent', c[0]); r.setProperty('--accent2', c[1]); r.setProperty('--b-roxo', c[0]); r.setProperty('--b-roxo-l', c[1]); r.setProperty('--accent-soft', c[0] + '29');
    document.body.classList.toggle('reduce-motion', !!s.reduceMotion); document.body.classList.toggle('sem-vidro', s.blur === false); document.body.classList.toggle('alto-contraste', !!s.contraste); SL.audio.applyVolume();
  };
  // resolução das telas desenhadas (casa e cidade): Baixa 0,75x, Média 1x, Alta até 2x (tela nítida)
  SC.escalaTela = () => { const r = (SL.settings || {}).res || 'alta'; return r === 'baixa' ? 0.75 : r === 'media' ? 1 : Math.min(2, window.devicePixelRatio || 1); };
  SC.settings = from => {
    if (from === 'game') { const m = UI.modal({ title: 'Opções', icon: 'settings', wide: true, html: SC.settingsHTML(), buttons: [{ label: 'Pronto', cls: 'primary' }] }); SC.bindSettings(m.el); return; }
    UI.show('settings');
    const el = $('#scr-settings');
    el.innerHTML = `<div class="page op-page"><div class="page-in" style="max-width:760px"><div class="page-head"><button class="ibtn" data-back>${UI.ic('left')}</button><h2>Opções</h2></div><div class="card op-card">${SC.settingsHTML()}</div></div></div>`;
    SC.bindSettings(el);
    $('[data-back]', el).onclick = () => SC.title();
  };

  // ---------- menu de pausa (nov/2026: refeito como menu de jogo de PC, tela cheia) ----------
  // Continuar · Salvar jogo · Carregar jogo · Opções · Menu principal · Sair do jogo
  SC.pauseMenu = () => {
    if (SL.Live && SL.Live.cur) return UI.err('Encerre a live para abrir o menu.');
    if ($('.pausa-bg')) return;
    const G = SL.G; const st = { painel: null };
    const seg = SL.Social ? SL.Social.totalFollowers() : 0;
    const dia = SL.Clock.day() + 1;
    const itens = [['voltar', 'Continuar'], ['salvar', 'Salvar jogo'], ['carregar', 'Carregar jogo'], ['opcoes', 'Opções'], ['menu', 'Menu principal'], ['sair', 'Sair do jogo']];
    const slotTxt = s => { const r = SL.Save.readMeta(s); return r && !r.broken ? new Date(r.savedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'Vazio'; };
    const painel = () => st.painel === 'salvar'
      ? `<div class="pz-painel"><b class="pz-pt">Salvar jogo</b>${['1', '2', '3'].map(s => `<button class="pz-slot" data-save="${s}"><span>Espaço ${s}</span><small>${slotTxt(s)}</small></button>`).join('')}<small class="pz-dica">O jogo também salva sozinho depois das lives.</small></div>`
      : st.painel === 'sair' || st.painel === 'menu'
      ? `<div class="pz-painel"><b class="pz-pt">${st.painel === 'sair' ? 'Sair do jogo?' : 'Voltar ao menu principal?'}</b><small class="pz-dica">O progresso é salvo antes de sair.</small><button class="pz-conf" data-ok="${st.painel}">${st.painel === 'sair' ? 'Salvar e sair' : 'Salvar e voltar'}</button><button class="pz-canc" data-cancela>Cancelar</button></div>`
      : `<div class="pz-painel pz-resumo"><canvas class="pz-ava"></canvas><b>${U.esc(G.player.channel)}</b><small>${U.esc(SL.Career.tierName())}</small><div class="pz-kv"><span>Dia</span><b>${dia}</b><span>Seguidores</span><b>${U.num(seg)}</b><span>Dinheiro</span><b>${U.money0(G.money)}</b></div></div>`;
    const html = () => `<div class="pausa"><div class="pz-esq"><div class="pz-tit">PAUSADO</div><nav class="pz-menu">${itens.map(([k, t], i) => `<button class="pz-it ${st.painel === k ? 'on' : ''}" data-pz="${k}" style="--i:${i}">${t}</button>`).join('')}</nav><div class="pz-rod">Streamer Life · Esc para continuar</div></div><div class="pz-dir">${painel()}</div></div>`;
    const m = UI.modal({ cls: 'pausa-modal', hold: true, html: html() });
    m.el.classList.add('pausa-bg');
    const desenha = () => {
      m.body.innerHTML = html();
      const cv = $('.pz-ava', m.el); if (cv) SL.Avatar.toCanvas(cv, G.player.look, { scale: 1.2 });
      const f = $('.pz-it.on', m.el) || $('.pz-it', m.el); if (f) f.focus({ preventScroll: true });
    };
    const fechar = () => { document.removeEventListener('keydown', tecla, true); m.close(); };
    const sair = tipo => { SL.Save.write(G.slot || '1'); fechar(); SL.quitToTitle(); if (tipo === 'sair') SC.saiDoJogo(); };
    const tecla = e => {
      if (!document.body.contains(m.el)) return document.removeEventListener('keydown', tecla, true);
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (st.painel) { st.painel = null; return desenha(); } return fechar(); }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const bs = [...$$('.pz-it', m.el)]; const i = bs.indexOf(document.activeElement); bs[(i + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length].focus(); }
    };
    document.addEventListener('keydown', tecla, true);
    m.el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; SL.audio.play('click');
      if (b.dataset.pz) {
        const a = b.dataset.pz;
        if (a === 'voltar') return fechar();
        if (a === 'carregar') { fechar(); return SC.load('game'); }
        if (a === 'opcoes') { fechar(); return SC.settings('game'); }
        st.painel = st.painel === a ? null : a; return desenha();
      }
      if (b.dataset.save) { const err = SL.Save.write(b.dataset.save); if (err) return UI.alert('Não foi possível salvar', err, 'alert'); G.slot = b.dataset.save; b.querySelector('small').textContent = 'Salvo agora'; b.classList.add('ok'); return; }
      if (b.dataset.ok) return sair(b.dataset.ok);
      if (b.hasAttribute('data-cancela')) { st.painel = null; return desenha(); }
    });
    desenha();
  };
  // fecha o jogo como um programa: no app instalado fecha a janela; senão mostra a tela de despedida
  SC.saiDoJogo = () => {
    try { if (window.slNativo && window.slNativo.sair) return window.slNativo.sair(); window.close(); } catch (e) { /* segue para a despedida */ }
    const el = $('#scr-title'); if (el) el.innerHTML = '<div class="tm-tchau"><b>Valeu por jogar!</b><span>Até a próxima live.</span></div>';
  };
})(window.SL);
