/* Ações da casa no jeito dos jogos de simulação de vida: o personagem anda até o objeto, aparece um menu
   redondo com as opções e "Cancelar". Ações de várias etapas (pegar na geladeira, cozinhar no fogão, levar à
   mesa e comer) rodam em sequência, com todos os botões travados até terminar. */
'use strict';
(function (SL) {
  const U = SL.U, D = SL.D, UI = SL.UI, HUD = SL.HUD;
  const $ = UI.$;
  const obj = id => SL.HomeScene.objects().find(o => o.id === id);

  // ---------- menu de opções do objeto (lista em cima do móvel, sempre com Cancelar) ----------
  UI.pie = (x, y, title, opts) => {
    UI.closeCtx();
    const host = $('#stage-ui'); const el = document.createElement('div'); el.className = 'pie';
    const all = opts.concat([{ label: 'Cancelar', icon: 'x', cancel: true }]);
    // (fim de nov/2026) painel no estilo do jogo: cabeçalho com ícone do móvel e contagem, opções com ícone em quadradinho,
    // texto de apoio e tecla; o Cancelar vira um rodapé discreto com Esc
    const hIc = opts.find(o => o.icon) ? opts.find(o => o.icon).icon : 'chevR', livres = opts.filter(o => !o.disabled).length;
    el.innerHTML = `<div class="pie-c"><i class="pie-hic">${UI.ic(hIc, 15)}</i><span><b>${U.esc(title)}</b><small>${livres ? livres + (livres > 1 ? ' ações' : ' ação') : 'nada para fazer agora'}</small></span></div><div class="pie-l">` + all.map((o, i) => {
      const sub = o.disabled && o.why ? o.why : o.sub || '';
      if (o.cancel) return `<button class="pie-o cancel" data-i="${i}" style="--d:${i * 35}ms"><span>Cancelar</span><kbd>Esc</kbd></button>`;
      return `<button class="pie-o" data-i="${i}" style="--d:${i * 35}ms" ${o.disabled ? 'disabled' : ''}><i class="pie-ico">${UI.ic(o.icon || 'chevR', 15)}</i><span>${U.esc(o.label)}${sub ? `<small>${U.esc(sub)}</small>` : ''}</span>${i < 9 ? `<kbd>${i + 1}</kbd>` : ''}</button>`;
    }).join('') + '</div>';
    host.appendChild(el);
    const W0 = host.clientWidth, H0 = host.clientHeight, w = el.offsetWidth, h = el.offsetHeight;
    el.style.left = Math.round(U.clamp(x - w / 2, 12, W0 - w - 12)) + 'px';
    el.style.top = Math.round(U.clamp(y - h - 18, 96, H0 - h - 12)) + 'px';
    el.querySelectorAll('.pie-o').forEach(b => b.onclick = e => { e.stopPropagation(); pick(+b.dataset.i); });
    const pick = i => { const o = all[i]; if (!o || o.disabled) return; UI.closeCtx(); SL.audio.play('click'); if (o.cancel) return; const r = o.fn && o.fn(); if (typeof r === 'string') UI.err(r); };
    el._pick = pick; el._n = all.length;
    UI._ctx = el; document.body.classList.add('menu-open');
    if (SL.audio) SL.audio.play('open');
  };

  // ---------- sequências ----------
  const Seq = SL.Seq = { cur: null, holding: null };
  Seq.busy = () => !!Seq.cur;
  Seq.cancel = () => { if (Seq.cur && Seq.cur.timer) clearInterval(Seq.cur.timer); Seq.cur = null; Seq.holding = null; if (SL.HUD.update) SL.HUD.update(true); };
  Seq.run = (steps, label) => {
    if (Seq.cur) return;
    UI.closeCtx(); SL.HomeScene.clearKeys();
    Seq.cur = { steps, i: -1, label, id: U.uid('sq') };
    next(Seq.cur.id);
    SL.HUD.update(true);
  };
  const next = id => {
    const c = Seq.cur; if (!c || c.id !== id) return;
    c.i++; const st = c.steps[c.i];
    if (!st) { Seq.cur = null; Seq.holding = null; SL.HUD.update(true); SL.Goals.check(); return; }
    try { st(() => next(id), msg => { Seq.cancel(); if (msg) UI.err(msg); }); } catch (e) { console.error(e); Seq.cancel(); }
  };
  const S = {
    walk: id => (ok) => { const o = obj(id); if (!o || !o.use) return ok(); if (!SL.HomeScene.walkTo(o.use[0], o.use[1], ok)) ok(); },
    act: (id, data, label) => (ok, no) => {
      const err = SL.Life.start(id, data, label ? { label } : undefined); if (err) return no(err);
      const a = SL.G.act; const c = Seq.cur;
      c.timer = setInterval(() => { if (Seq.cur !== c) return clearInterval(c.timer); if (SL.G.act !== a) { clearInterval(c.timer); c.timer = null; ok(); } }, 120);
    },
    hold: item => ok => { Seq.holding = item; ok(); },
    take: food => (ok, no) => { if (!SL.Life.takeFood(food)) return no('Acabou ' + ((D.foodById(food) || {}).name || 'isso') + '.'); SL.audio.play('click'); ok(); },
    wait: ms => ok => setTimeout(ok, ms),
    run: fn => ok => { fn(); ok(); },
  };
  SL.Seq.S = S;

  // jeito de consumir cada comida
  const how = fd => fd.coffee ? 'cafe' : (fd.cook || fd.id === 'miojo' || fd.id === 'lasanha') ? 'preparar' : ['refri', 'suco', 'energetico'].includes(fd.id) ? 'beber' : 'comer';
  const HOW = { preparar: ['Preparar', 'stove'], comer: ['Comer', 'food'], beber: ['Beber', 'drink'], cafe: ['Passar café', 'coffee'] };
  const atTable = () => !!obj('mesa_jantar');
  UI.consume = id => {
    const fd = D.foodById(id); if (!fd) return;
    const k = how(fd); const lower = fd.name.toLowerCase();
    if (k === 'preparar') {
      if (!obj('fogao')) return UI.err('Você não tem fogão.');
      const cook = { food: id };
      Seq.run([S.walk('geladeira'), S.take(id), S.hold('pacote'), S.walk('fogao'), S.hold(null), S.act('cozinhar', cook, 'Preparando ' + lower), S.hold('prato'),
        atTable() ? S.walk('mesa_jantar') : S.wait(0), (ok, no) => S.act('comer', { food: id, taken: true, q: cook.q || 1, where: atTable() ? 'mesa' : '', dur: fd.cook ? 20 : 12 }, 'Comendo ' + lower)(ok, no), S.hold(null)], 'Preparando ' + lower);
    } else if (k === 'comer') {
      Seq.run([S.walk('geladeira'), S.take(id), S.hold('pacote'), atTable() ? S.walk('mesa_jantar') : S.wait(0), S.act('comer', { food: id, taken: true, where: atTable() ? 'mesa' : '' }, 'Comendo ' + lower), S.hold(null)], 'Comendo');
    } else if (k === 'beber') {
      Seq.run([S.walk('geladeira'), S.take(id), S.hold('copo'), S.act('comer', { food: id, taken: true }, 'Bebendo ' + lower), S.hold(null)], 'Bebendo');
    } else {
      const m = obj('cafeteira') ? 'cafeteira' : 'fogao';
      Seq.run([S.walk('geladeira'), S.hold('pacote'), S.walk(m), S.hold(null), S.act('cafe', {}, 'Passando café'), S.hold('caneca'), S.wait(900), S.hold(null)], 'Café');
    }
  };

  // ---------- geladeira ----------
  UI.fridge = filter => {
    const L = SL.Life; const day = SL.Clock.day();
    const list = L.stockList().filter(s => !filter || filter(s.food)).sort((a, b) => a.food.name.localeCompare(b.food.name));
    const m = UI.modal({ title: filter ? 'O que preparar?' : 'Geladeira', icon: 'fridge', cls: 'game', sub: filter ? 'Itens que vão ao fogo' : L.fridgeUsed() + ' de ' + L.fridgeCap() + ' espaços ocupados',
      html: list.length ? `<div class="fridge">${list.map(s => { const k = how(s.food); const [lb, ic] = HOW[k]; const exp = s.exp > 9000 ? '' : s.exp - day <= 1 ? '<span class="bad">vence amanhã</span>' : 'vence em ' + (s.exp - day) + ' dias'; return `<div class="fr-i"><span class="fr-ic">${UI.ic(ic, 18)}</span><div class="grow"><b>${U.esc(s.food.name)}</b><small class="muted">${s.n}x${exp ? ' · ' + exp : ''}</small></div><button class="btn ${k === 'preparar' ? 'primary' : 'ok'}" data-eat="${s.food.id}">${lb}</button></div>`; }).join('')}</div>`
        : '<div class="empty">Nada aqui. Compre no mercado da cidade ou peça comida pelo iFood no celular.</div>',
      buttons: [{ label: 'Cancelar' }] });
    m.body.addEventListener('click', e => { const b = e.target.closest('[data-eat]'); if (!b) return; m.close(); UI.consume(b.dataset.eat); });
  };

  // ---------- opções de cada objeto ----------
  // kit de luz: liga e desliga de verdade (ilumina o cômodo na casa e melhora a imagem da câmera na live)
  HUD.addLuz = add => {
    const G = SL.G; const lz = SL.Equip.item('iluminacao'); if (!lz) return;
    const on = G.home.luzOn !== false;
    add(on ? 'Desligar a luz' : 'Ligar a luz', 'light', () => { G.home.luzOn = !on; SL.audio.play('click'); SL.bus.emit('equip'); UI.toast({ title: lz.name, text: on ? 'Luz desligada. A câmera fica mais escura.' : 'Luz ligada. Imagem da câmera melhor.', icon: 'light' }); }, lz.name);
  };
  // botão de trapaça da cozinha (para o dono testar as mecânicas)
  HUD.xitMenu = add => {
    const G = SL.G; const f = G.flags; const ok = (t, x) => { SL.audio.play('cash'); UI.toast({ title: t, text: x, icon: 'sparkle' }); SL.bus.emit('money'); SL.bus.emit('equip'); };
    add('+1.000 seguidores em todas as redes', 'users', () => { ['pulso', 'vision', 'clipz', 'connect'].forEach(k => { G.ch[k].f += 1000; }); ok('Trapaça', '+1.000 seguidores na Twitch, YouTube, TikTok e Instagram.'); });
    add('+R$ 100 mil', 'money', () => { SL.Econ.add(100000, 'outros', 'Trapaça'); ok('Trapaça', '+R$ 100.000 na conta.'); });
    add('PC e peças no último', 'cpu', () => { ['pc_pro', 'cpu_9', 'gpu_4', 'ram_64', 'ssd_3', 'fonte_3', 'cooler_3'].forEach(id => { const it = D.equipById(id); if (!it) return; G.equip.owned[id] = { cond: 100, t: G.time.t }; delete G.equip.broken[id]; G.equip.setup[it.slot] = id; }); ok('Trapaça', 'Workstation Titã X com Core i9, RTX 4090, 64 GB e tudo no máximo.'); });
    add('Virar afiliado(a) da Twitch', 'star', () => { const P = G.ch.pulso; if (P.afil) return UI.toast({ title: 'Trapaça', text: 'Você já é afiliado(a).' }); P.afil = true; P.f = Math.max(P.f, 50); ok('Trapaça', 'Agora você é afiliado(a): anúncios e inscrições liberados.'); }, G.ch.pulso.afil ? 'já é' : '', G.ch.pulso.afil);
    add((f.xitSemCansaco ? 'Desligar' : 'Ligar') + ' sem cansaço', 'sleep', () => { f.xitSemCansaco = !f.xitSemCansaco; SL.Life.xit(); ok('Trapaça', 'Sem cansaço ' + (f.xitSemCansaco ? 'ligado.' : 'desligado.')); }, f.xitSemCansaco ? 'ligado' : 'desligado');
    add((f.xitSemFome ? 'Desligar' : 'Ligar') + ' sem fome e sede', 'food', () => { f.xitSemFome = !f.xitSemFome; SL.Life.xit(); ok('Trapaça', 'Sem fome e sede ' + (f.xitSemFome ? 'ligado.' : 'desligado.')); }, f.xitSemFome ? 'ligado' : 'desligado');
    add('Puxar um acontecimento da história', 'flag', () => { const ev = SL.Historia && SL.Historia.comecar(); if (!ev) UI.toast({ title: 'Trapaça', text: 'Nenhuma história disponível agora (precisa de mais seguidores).' }); });
  };
  HUD.objectActions = o => {
    const G = SL.G; const L = SL.Life; const it = G.home.items; const out = [];
    const life = (id, data, label) => () => L.start(id, data, label ? { label } : undefined);
    const add = (label, icon, fn, sub, dis, why) => out.push({ label, icon, fn, sub, disabled: !!dis, why });
    switch (o.kind) {
      case 'porta': add('Sair de casa', 'door', () => SL.City.goOutside()); break;
      case 'geladeira': add('Ver geladeira', 'fridge', () => UI.fridge()); break;
      case 'fogao': add('Cozinhar', 'stove', () => UI.fridge(f => how(f) === 'preparar')); if (L.foodCount('cafe') && !it.cafeteira) add('Passar café', 'coffee', () => UI.consume('cafe')); break;
      case 'cafeteira': add('Passar café', 'coffee', () => UI.consume('cafe'), L.foodCount('cafe') + ' doses', !L.foodCount('cafe'), 'Sem café'); break;
      case 'pia': add('Beber água', 'drink', life('beber')); break;
      case 'cama': add('Dormir', 'sleep', life('dormir', {})); add('Cochilar', 'sleep', life('cochilar'), '1 hora'); break;
      case 'mesa': add('Usar o computador', 'laptop', () => UI.openPC()); if (SL.Equip.item('iluminacao')) HUD.addLuz(add); break;
      case 'chuveiro': add('Tomar banho', 'shower', life('banho'), '15 min'); break;
      case 'pia_b': add('Lavar o rosto', 'hygiene', life('escovar', {}, 'Lavando o rosto')); break;
      case 'vaso': add('Usar o banheiro', 'hygiene', life('vaso'), '5 min'); break;
      case 'sofa': add('Descansar', 'sofa', life('descansar'), '30 min'); if (it.tv) add('Ver TV', 'tv', life('tv'), '1 hora'); break;
      case 'tv': if (it.tv) add('Ver TV', 'tv', life('tv'), '1 hora'); if (G.equip.setup.console && it.tv) add('Jogar videogame', 'gamepad', life('videogame'), '1 hora'); if (!it.tv) add('Precisa de uma TV', 'tv', null, '', true); break;
      case 'armario': add('Limpar a casa', 'broom', life('limpar'), 'sujeira ' + Math.round(G.home.dirt) + '%'); break;
      case 'guarda': add('Trocar de roupa', 'user', () => HUD.lookDialog(false)); break;
      case 'mesa_jantar': if (G.flags.mealReady) add('Comer o pedido', 'food', () => Seq.run([S.walk('mesa_jantar'), S.act('comer_pedido')], 'Comendo')); else add('Mesa vazia', 'info', null, 'peça comida no iFood', true); break;
      case 'bike': add('Pedalar', 'bike', life('bike'), '40 min'); break;
      case 'estudio': if (!G.home.studio) add('Construir o estúdio', 'sparkle', () => UI.confirm('Construir estúdio', 'A obra custa ' + U.money(D.STUDIO_COST) + ' e deixa as suas lives com cenário, som e imagem muito melhores.', () => UI.err(SL.Home.buildStudio()), 'Construir'), U.money0(D.STUDIO_COST)); else { add('Usar o estúdio', 'live', () => UI.openPC()); HUD.addLuz(add); } break;
      case 'chroma': { const on = G.home.chromaOn !== false; add(on ? 'Tirar o fundo virtual da live' : 'Usar o fundo virtual na live', 'image', () => { G.home.chromaOn = !on; SL.audio.play('click'); UI.toast({ title: 'Chroma key', text: on ? 'A câmera da live mostra o pano verde.' : 'A câmera da live troca o verde por um fundo limpo.' + (SL.Equip.item('iluminacao') && G.home.luzOn !== false ? '' : ' Ligue a luz para o recorte ficar bom.'), icon: 'image' }); }); HUD.addLuz(add); break; }
      case 'luz': HUD.addLuz(add); break;
      case 'xit': HUD.xitMenu(add); break;
      default: if (o.deco != null) add('Vender', 'coin', () => SL.Home.removeDeco(o.deco), '25% do valor');
    }
    return out;
  };
  HUD.openObjectMenu = o => {
    const G = SL.G; if (Seq.busy()) return;
    if (G.act && G.act.id !== 'usar_pc') return HUD.busyHint();
    const opts = HUD.objectActions(o); if (!opts.length) return;
    const p = SL.HomeScene.nearPos() || SL.HomeScene.charScreen();
    UI.pie(p.x, p.y, o.label, opts);
  };
  // só dá para usar o que está ao alcance: chegue perto e aperte E (ou toque no botão E)
  HUD.interactNear = () => {
    if (UI._ctx) return UI.closeCtx();
    const o = SL.HomeScene.near(); if (!o) return;
    SL.audio.play('click'); HUD.openObjectMenu(o);
  };
  // botão E que acompanha o móvel mais perto
  HUD.ICONE_OBJ = { cama: 'sleep', mesa: 'laptop', geladeira: 'fridge', fogao: 'stove', pia: 'drink', cafeteira: 'coffee', chuveiro: 'shower', vaso: 'hygiene', pia_b: 'hygiene', sofa: 'sofa', tv: 'tv', armario: 'broom', guarda: 'user', mesa_jantar: 'food', bike: 'bike', porta: 'door', luz: 'light', estudio: 'live', chroma: 'image', xit: 'sparkle' };
  let promptEl = null;
  HUD.prompt = () => {
    const G = SL.G; if (!promptEl) { promptEl = document.createElement('button'); promptEl.className = 'e-prompt'; promptEl.innerHTML = '<kbd>E</kbd><i class="ep-ic"></i><span class="ep-t"><small></small><b></b></span>'; promptEl.onclick = e => { e.stopPropagation(); HUD.interactNear(); }; }
    const host = $('#stage-ui'); if (promptEl.parentNode !== host) host.appendChild(promptEl);
    const o = G && G.loc.area === 'casa' && !UI._ctx && !Seq.busy() && !(G.act && G.act.id !== 'usar_pc') ? SL.HomeScene.near() : null;
    const p = o && SL.HomeScene.nearPos();
    if (!o || !p) { promptEl.hidden = true; return; }
    promptEl.hidden = false;
    if (promptEl._id !== o.id + o.label) {   // muda só quando o móvel muda: ícone, nome e a primeira ação
      promptEl._id = o.id + o.label; const acts = HUD.objectActions(o).filter(a => !a.disabled);
      promptEl.querySelector('.ep-ic').innerHTML = UI.ic(HUD.ICONE_OBJ[o.kind] || (acts[0] && acts[0].icon) || 'hand', 14);
      promptEl.querySelector('b').textContent = o.label; promptEl.querySelector('small').textContent = acts.length ? acts[0].label + (acts.length > 1 ? ' e mais ' + (acts.length - 1) : '') : 'Ver';
    }
    promptEl.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(-50%, -100%)`;
  };
  SL.HomeScene.onExit = () => { const o = obj('porta'); if (o) HUD.openObjectMenu(o); };

  // pedido do iFood comido na mesa (vira uma atividade curta)
  SL.Life.ACT.comer_pedido = { id: 'comer_pedido', label: 'Comendo o pedido', icon: 'food', speed: 2, dur: 15, fx: {}, start: () => { if (!SL.G.flags.mealReady) return 'Nenhum pedido esperando.'; },
    end: (a, ok) => { if (ok) { SL.Rel.eatDelivery(); SL.G.flags.ate = 1; } } };
})(window.SL);
