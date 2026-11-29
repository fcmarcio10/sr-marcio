// Teste de ponta a ponta do Streamer Life (Playwright, abrindo o index.html direto do disco).
// Verifica: criação, tempo, necessidades, casa, compras, live (público, chat, memória), vídeos, redes,
// contas, relacionamentos, eventos, salvamento e recarga do navegador. Uso: node tests/teste_completo.js [pasta_fotos]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const out = process.argv[2] || path.join(__dirname, 'shots');
fs.mkdirSync(out, { recursive: true });
const results = []; const errors = [];
const ok = (name, cond, info) => { results.push({ name, ok: !!cond, info }); console.log((cond ? 'PASSOU ' : 'FALHOU ') + name + (info !== undefined ? ' -> ' + JSON.stringify(info) : '')); };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 820 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('pageerror: ' + e.message + ' | ' + (e.stack || '').split('\n')[1]));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const shot = async n => page.screenshot({ path: path.join(out, n + '.png') });
  // fecha as janelas abertas de cima para baixo (eventos com decisão escolhem a primeira opção)
  const fechaJanelas = async () => {
    for (let i = 0; i < 8; i++) {
      const top = await page.$('#modals .modal-bg:last-child'); if (!top) return;
      const ch = await top.$('.choice[data-c]'); if (ch) { await ch.click(); await page.waitForTimeout(250); }
      const bt = await top.$('.mf .btn.primary'); if (bt) { await bt.click().catch(() => {}); await page.waitForTimeout(250); } else if (!ch) { await page.keyboard.press('Escape'); await page.waitForTimeout(200); }
    }
  };
  const url = 'file://' + path.join(__dirname, '..', 'index.html');
  await page.goto(url); await ev(() => localStorage.clear()); await page.reload(); await page.waitForTimeout(400);

  // 0. menu inicial simples
  ok('menu inicial: Jogar, Opções, Créditos e Sair com o streamer ao fundo', await ev(() => [...document.querySelectorAll('#scr-title .tm-menu .mb')].map(b => b.textContent).join(',') === 'Jogar,Opções,Créditos,Sair' && document.querySelector('#scr-title canvas.bg').width > 0));
  await shot('00_menu');
  await page.click('[data-m="creditos"]'); await page.waitForTimeout(200);
  ok('créditos com o botão CRIADOR (Instagram marciomotta.777)', await ev(() => { const a = document.querySelector('.modal [data-criador]'); return !!a && /CRIADOR/.test(a.textContent) && a.href === 'https://www.instagram.com/marciomotta.777/' && a.target === '_blank' && !/código|feito|ElevenLabs/i.test(document.querySelector('.modal').textContent); }));
  await shot('00a_creditos'); await page.click('.modal .mf .btn.primary'); await page.waitForTimeout(150);
  ok('superchat sem voz: 190 frases em texto (zoeira, jogo, assunto, recado, pedido, elogio, desafio, pergunta) e só o som de chegada', await ev(() => SL.Live.SUPERCHATS.length === 190 && SL.Live.SUPERCHATS.filter(x => x.z === 3).length === 80 && !SL.Live.scTexto({ t: 'Bora no {g}' }).includes('{g}') && SL.Live.SUPERCHATS.every(x => !SL.SONS[x.id]) && !!SL.SONS.sc_som && SL.Live.SUPERCHATS.filter(x => x.z === 1).length === 40 && SL.Live.SUPERCHATS.filter(x => x.z === 2).length === 40));
  await page.click('[data-m="config"]'); await page.waitForTimeout(200);
  ok('opções em abas (Som, Tela, Jogo, Controles, Acessibilidade, Desempenho, Dados) com volume geral, música e efeitos', await ev(() => document.querySelectorAll('.op-abas button').length === 7 && !!document.querySelector('[data-sl=sfx]') && !document.querySelector('[data-sl=vozes]') && document.querySelectorAll('.op-corpo .tgl').length >= 3 && document.querySelectorAll('.op-corpo input[type=range]').length >= 3));
  await page.click('[data-aba="tela"]'); await page.click('[data-cor="azul"]'); await page.waitForTimeout(150);
  ok('cor de destaque muda o jogo todo', await ev(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() === '#3b82f6'));
  await page.click('[data-aba="dados"]'); await page.click('[data-op="padrao"]'); await page.click('.modal .mf .btn.danger'); await page.waitForTimeout(150);
  ok('voltar ao padrão', await ev(() => SL.settings.cor === 'roxo'));
  await shot('00b_opcoes'); await page.click('[data-back]'); await page.waitForTimeout(200);
  // 1. criação de personagem
  await page.click('[data-m="jogar"]'); await page.click('[data-m="novo"]');
  await page.fill('#f-name', 'Teste'); await page.click('[data-g="m"]');
  await page.fill('#f-ch', 'CanalDoTeste'); await page.fill('#f-us', 'canal.teste');
  await page.click('[data-hair="3"]'); await page.click('[data-acc="1"]');
  await page.click('[data-diff="normal"]');
  await page.click('[data-go]'); await page.waitForTimeout(300);
  ok('criação de personagem', await ev(() => !!SL.G && SL.G.player.channel === 'CanalDoTeste' && SL.G.player.look.hair === 3 && SL.G.player.look.acc === 1));
  await page.click('.modal .mf .btn.primary'); await page.waitForTimeout(300);
  ok('nova partida começa em casa às 9h', await ev(() => SL.G.loc.area === 'casa' && SL.Clock.fmtTime(SL.G.time.t) === '09:00' && SL.G.money === 2400), await ev(() => SL.Clock.fmtStamp(SL.G.time.t)));
  ok('salvamento automático da partida nova', await ev(() => !!localStorage.getItem('streamerlife_save_1')));

  // 2. passagem do tempo e necessidades
  const t0 = await ev(() => SL.G.time.t);
  await page.waitForTimeout(2500);
  const t1 = await ev(() => SL.G.time.t);
  ok('sem relógio: parado em casa o tempo não passa', t1 === t0 && await ev(() => document.querySelector('#hud .speeds').hidden && !document.querySelector('#hud .hc-time')), t1 - t0);
  ok('topo mostra a próxima meta com prêmio', await ev(() => { const m = SL.Goals.atual(); const b = document.querySelector('#hud .hud-meta b'); return !!m && !!b && b.textContent === m.g.title && m.g.r > 0; }), await ev(() => document.querySelector('#hud .hud-meta').textContent));
  await ev(() => SL.Life.start('banho')); await page.waitForTimeout(1500);
  ok('fazendo alguma coisa o tempo anda', await ev(t => SL.G.time.t > t, t0), await ev(t => SL.G.time.t - t, t0));
  await ev(() => { if (SL.G.act) SL.Life.stop(true); });
  const before = await ev(() => Object.assign({}, SL.G.needs));
  await ev(() => SL.debug.skip(180));
  const after = await ev(() => Object.assign({}, SL.G.needs));
  ok('necessidades caem com o tempo (fome, sede e cansaço)', after.fome < before.fome && after.sede < before.sede && after.energia < before.energia, { fome: [before.fome, after.fome].map(Math.round) });

  // 3. casa: clicar na geladeira, ver o que tem e preparar (pega, cozinha no fogão, leva à mesa e come)
  await ev(() => { SL.HomeScene.placeAt('mesa_jantar'); SL.HomeScene.focus(); }); await page.waitForTimeout(300);
  const fr = await ev(() => { const o = SL.HomeScene.objects().find(x => x.id === 'geladeira'); const r = document.getElementById('cv-world').getBoundingClientRect(); const p = SL.HomeScene.tileToScreen(o.x + 0.5, o.y + 0.6); return { x: r.left + p.x, y: r.top + p.y }; });
  await page.mouse.click(fr.x, fr.y);
  ok('clicar no móvel de longe não abre o menu (precisa ir até lá)', await ev(() => !document.querySelector('.pie')));
  const perto = await page.waitForFunction(() => SL.HomeScene.near() && SL.HomeScene.near().id === 'geladeira', null, { timeout: 9000 }).catch(() => null);
  await page.waitForTimeout(200);
  ok('chegando perto aparece o nome do móvel com a tecla E', !!perto && await ev(() => { const e = document.querySelector('.e-prompt'); return e && !e.hidden && /Frigobar|Geladeira/.test(e.textContent); }));
  await page.keyboard.press('e');
  const menu = await page.waitForSelector('.pie-o', { timeout: 3000 }).catch(() => null); ok('apertar E abre as opções do móvel', !!menu);
  const pieTxt = await ev(() => [...document.querySelectorAll('.pie-o')].map(b => b.textContent.trim()));
  ok('menu da geladeira: ver geladeira e cancelar', pieTxt.length === 2 && /Ver geladeira/.test(pieTxt[0]) && /Cancelar/.test(pieTxt[1]), pieTxt);
  if (menu) await shot('05_menu_geladeira');
  await page.click('.pie-o:not(.cancel)'); await page.waitForSelector('.fr-i', { timeout: 3000 });
  const fomeAntes = await ev(() => SL.G.needs.fome);
  await page.click('.fr-i [data-eat="miojo"]');
  let travado = false;
  for (let i = 0; i < 120; i++) { await page.waitForTimeout(200); const st = await ev(() => ({ busy: SL.Seq.busy(), locked: document.getElementById('hud').classList.contains('locked') })); if (st.busy && st.locked) travado = true; if (!st.busy) break; }
  ok('preparar trava os botões e termina comendo à mesa', travado && await ev(() => !SL.Seq.busy()));
  ok('comer aumenta a fome', await ev(f => SL.G.needs.fome > f && SL.G.flags.ate, fomeAntes), await ev(() => Math.round(SL.G.needs.fome)));
  ok('vaso sanitário tem ação e o banho/vaso usam censura', await ev(() => { const v = SL.HomeScene.objects().find(x => x.id === 'vaso'); const a = SL.HUD.objectActions(v); return a.length > 0 && /banheiro/i.test(a[0].label) && !!SL.Life.ACT.vaso; }));

  // 4. computador e loja (entrega no dia seguinte)
  await page.click('[data-h="pc"]'); await page.waitForSelector('#overlay-pc:not([hidden])', { timeout: 9000 }).catch(() => null);
  ok('computador abre', await ev(() => !document.getElementById('overlay-pc').hidden));
  await page.click('.dicon[data-app="loja"]'); await page.waitForTimeout(400);
  ok('Mercado Livre abre na página inicial com os mais vendidos e a busca', await ev(() => !!document.querySelector('.win .ml-busca input') && /Mais vendidos/.test(document.querySelector('.win .ml-body').textContent) && !document.querySelector('.win [data-v^="poster"]')));
  await page.click('.win .ml-atalhos [data-act="cat"][data-v="av"]'); await page.waitForTimeout(200);
  await page.click('.win [data-act="slot"][data-v="microfone"]');
  const dinAntes = await ev(() => SL.G.money);
  await page.click('.win [data-act="buy"][data-v="mic_usb"]'); await page.waitForTimeout(300);
  ok('depois de comprar, o botão fica cinza ("A caminho") e não compra de novo', await ev(() => { const row = document.querySelector('.win .ml-card[data-v="mic_usb"]'); const b = row && row.querySelector('.ml-bts .btn'); return !!b && b.disabled && /A caminho/.test(b.textContent) && !row.querySelector('[data-act="buy"]'); }));
  await page.fill('.win .ml-busca input', 'teclado mecanico'); await page.press('.win .ml-busca input', 'Enter'); await page.waitForTimeout(250);
  ok('busca encontra produtos pelo nome (sem acento), tela simples', await ev(() => document.querySelectorAll('.win .ml-card').length >= 2 && [...document.querySelectorAll('.win .ml-card .ml-nome')].every(n => /mecânico/i.test(n.textContent)) && !document.querySelector('.win .ml-filtros') && !!document.querySelector('.win .ml-ctrl select')));
  ok('compra online agenda entrega', await ev(d => SL.G.equip.deliveries.some(x => x.id === 'mic_usb') && SL.G.money < d, dinAntes));
  await shot('06_pc_loja');
  await ev(() => { SL.debug.skip(60 * 26); SL.debug.fill(); });
  ok('entrega chega e equipa', await ev(() => SL.G.equip.setup.microfone === 'mic_usb'));

  // 4a. jogos com nome oficial, capas e placa do YouTube
  ok('jogos com nomes oficiais e capa desenhada', await ev(() => ['FIFA 27', 'Fortnite', 'Minecraft', 'Tetris', 'Forza Horizon 6', 'GTA 6'].every(n => SL.D.games.some(g => g.name === n)) && SL.D.games.every(g => SL.Capa.img(g.id).width === 240)));
  ok('placa de prata do YouTube com 100 mil inscritos (vai para a parede do escritório)', await ev(() => { const f = SL.G.ch.vision.f; SL.G.ch.vision.f = 100000; SL.Goals.check(); const ok = !!(SL.G.placas && SL.G.placas.prata) && !SL.G.placas.ouro && SL.HomeScene.objects().some(o => o.kind === 'placa'); SL.G.ch.vision.f = f; return ok; }));
  await page.waitForTimeout(700); await fechaJanelas();

  // 4b. peças do PC e app da Twitch
  ok('peças do PC somam desempenho (só em PC de mesa)', await ev(() => { const a = SL.Equip.stats().perf; SL.G.equip.owned.gpu_2 = { cond: 100, t: 0 }; SL.G.equip.setup.gpu = 'gpu_2'; const nb = SL.Equip.stats().perf; const tinha = SL.G.equip.setup.computador; SL.G.equip.owned.pc_entrada = { cond: 100, t: 0 }; SL.G.equip.setup.computador = 'pc_entrada'; const d = SL.Equip.stats().perf; SL.G.equip.setup.computador = tinha; delete SL.G.equip.setup.gpu; delete SL.G.equip.owned.gpu_2; delete SL.G.equip.owned.pc_entrada; return nb === a && d === 42 + 15; }));
  await page.click('.dicon[data-app="loja"]'); await page.waitForTimeout(300); await page.click('.win [data-act="tab"][data-t="pecas"]'); await page.waitForTimeout(300);
  ok('loja tem a aba Peças do PC com foto de cada peça', await ev(() => document.querySelectorAll('.win .pc-pecas .pc-peca').length === 6 && document.querySelectorAll('.win canvas[data-foto^="equip|cpu_"]').length === 4));
  await ev(() => document.querySelectorAll('.win [data-close]').forEach(x => x.click()));
  await page.click('.dicon[data-app="twitch"]'); await page.waitForTimeout(300); await page.click('.win [data-act="tab"][data-t="conquistas"]'); await page.waitForTimeout(300);
  ok('app da Twitch com o caminho para afiliado (4 requisitos) e parceiro', await ev(() => document.querySelectorAll('.win .tw-cam').length === 2 && document.querySelectorAll('.win .tw-cam:first-child .tw-req').length === 4));
  await ev(() => document.querySelectorAll('.win [data-close]').forEach(x => x.click()));

  // 5. primeira live
  await ev(() => { SL.debug.toHour(20); SL.debug.fill(); });
  await page.click('.dicon[data-app="pulso"]'); await page.waitForTimeout(400);
  await page.click('.win [data-act="game"][data-g="xeque"]');
  await page.fill('#lv-title', 'Primeira live! Desafio de Chess.com até vencer');
  await shot('07_pulso_setup');
  await page.click('.win [data-act="start"]'); await page.waitForTimeout(600);
  ok('live começa e estúdio abre', await ev(() => !!SL.Live.cur && !document.getElementById('overlay-live').hidden));
  await page.click('#lv-dock [data-lw="banco"]'); await page.waitForTimeout(300);
  ok('app do banco abre numa janelinha dentro da live (a live não minimiza)', await ev(() => !!document.querySelector('#overlay-live .lv-win .lv-win-b .app') && !document.getElementById('overlay-live').hidden && !!SL.Live.cur));
  await page.click('#lv-dock [data-lw="anuncios"]'); await page.waitForTimeout(300);
  ok('trocar para Anúncios na mesma janelinha', await ev(() => document.querySelectorAll('#overlay-live .lv-win').length === 1 && /Anúncios/.test(document.querySelector('#overlay-live .lv-win-h').textContent)));
  await page.click('#overlay-live .lv-win [data-lwx]'); await page.waitForTimeout(150);
  ok('anúncios trancados até virar afiliado(a) da Twitch', await ev(() => { const P = SL.G.ch.pulso; const a0 = P.afil; P.afil = false; const e = SL.Live.ad(30); const h = document.createElement('div'); SL.Apps.anuncios.render(h, { st: {}, render() {} }); const tr = /Anúncios trancados/.test(h.innerHTML); P.afil = true; return !!e && tr; }));
  await ev(() => { const L = SL.Live.cur; L.lastAd = L.min; }); await page.waitForTimeout(700);
  await page.click('[data-la="ad"]'); await page.waitForTimeout(250);
  const adTravado = await ev(() => document.querySelector('#overlay-live .ctx .opt').disabled && /Configurar anúncios/.test(document.querySelector('#overlay-live .ctx').textContent));
  await ev(() => { const L = SL.Live.cur; L.lastAd = L.min - 30; }); await page.waitForTimeout(900);
  ok('menu de anúncios aberto libera sozinho quando acaba a espera (sem fechar e abrir)', adTravado && await ev(() => !document.querySelector('#overlay-live .ctx .opt').disabled));
  await page.keyboard.press('Escape'); await page.mouse.click(5, 300); await page.waitForTimeout(150);
  ok('anúncios automáticos do app (60 s, 6 por hora) passam sozinhos', await ev(() => { const LV = SL.Live, L = LV.cur; const c = LV.autoCfg(); c.on = true; c.seg = 60; c.porHora = 6; L.ev.ad = null; L.lastAd = null; L.adHist = []; if (L.min < LV.AD_PRIMEIRO) L.min = LV.AD_PRIMEIRO; const n0 = (SL.G.ch.pulso.ads || []).length; LV.autoMinute(); const ok1 = (SL.G.ch.pulso.ads || []).length === n0 + 1 && SL.G.ch.pulso.ads[0].s === 60; L.ev.ad = null; LV.autoMinute(); const ok2 = (SL.G.ch.pulso.ads || []).length === n0 + 1; L.lastAd = L.min - 30; L.ev.ad = null; return ok1 && ok2; }));
  ok('fechar a janelinha da live', await ev(() => !document.querySelector('#overlay-live .lv-win')));
  let answered = 0, welcomed = 0;
  for (let i = 0; i < 24; i++) {
    if (i >= 12) break;
    await ev(() => { Object.assign(SL.G.needs, { fome: 95, sede: 95, energia: 98 }); SL.debug.skip(8); SL.G.needs.sono = Math.max(SL.G.needs.sono, 60); });
    await page.waitForTimeout(350);
    const tenta = async sel => { const l = page.locator(sel).first(); if (!(await l.count())) return false; return l.click({ timeout: 1500 }).then(() => true).catch(() => false); };
    if (await tenta('#lv-pend [data-pa="ans"]')) answered++;
    if (await tenta('#lv-pend [data-pa="welcome"]')) welcomed++;
  }
  await page.waitForTimeout(1200);
  const comentario = page.locator('#lv-chat .cm[data-m]:not(.sys):not(.follow):not(.sub):not(.streamer):not(.donation):not(.mod):not(.superchat)');
  // o chat segue o ritmo do público (poucas pessoas = poucas mensagens na tela): espera aparecer um comentário
  await page.waitForFunction(() => document.querySelectorAll('#lv-chat .cm[data-m]:not(.sys):not(.follow):not(.sub):not(.streamer):not(.donation):not(.mod):not(.superchat)').length > 0, null, { timeout: 30000 }).catch(() => null);
  if (await comentario.count()) { await comentario.last().click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(250); }
  const popOk = await ev(() => !!document.querySelector('.viewer-pop [data-p="rep"]'));
  if (popOk) { await page.click('.viewer-pop [data-p="rep"]'); await page.waitForTimeout(200); }
  ok('clicar num comentário abre as respostas e responde no chat', popOk && await ev(() => SL.Live.cur.chat.some(m => m.kind === 'streamer' || m.streamer || /@/.test(m.text || m.raw || ''))));
  await page.click('.taskbar [data-live]'); await page.waitForTimeout(200);
  const minim = await ev(() => document.getElementById('overlay-live').hidden && !!SL.Live.cur);
  await page.click('.taskbar [data-live]'); await page.waitForTimeout(200);
  ok('live minimiza pela barra de tarefas e volta', minim && await ev(() => !document.getElementById('overlay-live').hidden));
  // anúncios de 30, 60 ou 120 segundos: dinheiro vai para o saldo da Twitch (repasse de segunda)
  await ev(() => { const L = SL.Live.cur; SL.Live.autoCfg().on = false; L.ev.ad = null; L.lastAd = L.min - 30; });
  await page.click('#lv-actions [data-la="ad"]'); await page.waitForTimeout(250);
  const opAds = await ev(() => document.querySelectorAll('#overlay-live .ctx .opt').length);
  const balAntes = await ev(() => [SL.G.ch.pulso.bal, (SL.G.ch.pulso.ads || []).length]);
  await page.click('#overlay-live .ctx .opt[data-i="0"]'); await page.waitForTimeout(300);
  ok('rodar um intervalo pelo botão da live paga no saldo da Twitch no saldo da Twitch', opAds === 2 && await ev(b => SL.G.ch.pulso.bal >= b[0] && (SL.G.ch.pulso.ads || []).length === b[1] + 1 && (SL.Live.cur.viewers < 1 || SL.G.ch.pulso.bal > b[0]), balAntes));
  ok('chat no ritmo do público (poucas pessoas, chat calmo)', await ev(() => { const L = SL.Live.cur; const o = L.viewers; L.viewers = 5; const r = SL.LiveUI.chatRate(L); SL.settings.chatCap = 3; const c = SL.LiveUI.chatRate(L); SL.settings.chatCap = 6; L.viewers = o; return r < 0.3 && c < r; }));
  // 3 velocidades em todo lugar; levantar do PC com a live no ar e voltar
  ok('velocidades (pausa, normal, 3x) só aparecem com a live no ar', await ev(() => document.querySelectorAll('#lv-ctl [data-speed]').length === 3 && !document.querySelector('.taskbar .tb-speeds').hidden));
  // momento de decisão: 2 botões com tempo; arriscar vira momento forte (ou fracasso engraçado) e o público grita
  await ev(() => { const L = SL.Live.cur; L.momento = null; L.momEm = L.min + 1; SL.debug.skip(1); });
  await page.waitForTimeout(400);
  const mom = await ev(() => { const el = document.getElementById('lv-mom'); return { vis: !!el && !el.hidden, bt: el ? el.querySelectorAll('[data-mom]').length : 0, t: el ? el.textContent : '' }; });
  ok('momento de decisão aparece na tela da live com 2 botões', mom.vis && mom.bt === 2, mom);
  await shot('08a_momento');
  if (mom.bt) await page.click('#lv-mom [data-mom="a"]');
  await page.waitForTimeout(300);
  ok('arriscar vira momento da live (sem voz: só superchat fala)', await ev(() => { const L = SL.Live.cur; return !L.momento && !!L.momRes && L.best.some(m => /^Arriscou/.test(m.txt)) && !SL.audio.voz && !Object.keys(SL.SONS).some(k => /^(bg|pb)_/.test(k)); }));
  ok('sem escolher, o momento some sozinho (joga seguro)', await ev(() => { const L = SL.Live.cur; L.momEm = L.min + 1; SL.debug.skip(1); const tinha = !!L.momento; if (L.momento) L.momento.gasto = 99999; return tinha; }) && await page.waitForFunction(() => !SL.Live.cur.momento, null, { timeout: 3000 }).then(() => true).catch(() => false));
  await page.click('.taskbar [data-sair]'); await page.waitForTimeout(400);
  ok('sair do PC com a live no ar: ela continua e aparece a janelinha da live', await ev(() => !SL.UI.pcOpen() && !!SL.Live.cur && SL.Live.cur.away && !document.querySelector('#hud .hud-live').hidden));
  await ev(() => SL.debug.skip(5));
  await page.click('#hud .hud-live [data-h="voltarpc"]'); await page.waitForSelector('#overlay-live:not([hidden])', { timeout: 9000 }).catch(() => null);
  ok('voltar ao PC retoma a live', await ev(() => SL.UI.pcOpen() && !SL.Live.cur.away && !!SL.G.act && SL.G.act.id === 'live'));
  await shot('08_live');
  const L1 = await ev(() => { const L = SL.Live.cur; return { min: L.min, viewers: L.viewers, peak: L.peak, msgs: L.stats.msgs, chatDom: document.querySelectorAll('#lv-chat .cm').length, att: L.att.size, intents: [...new Set(L.chat.map(m => m.intent).filter(Boolean))], moments: L.moments.length }; });
  ok('público chega na live', L1.peak >= 1, L1);
  ok('chat tem mensagens na tela', L1.chatDom > 3 && L1.msgs > 5, { dom: L1.chatDom, msgs: L1.msgs });
  ok('mensagens contextuais (momentos do jogo e saudações)', L1.intents.includes('greet') && (L1.intents.includes('moment') || L1.moments > 0), L1.intents);
  ok('chat conversa sozinho (respostas entre espectadores) e sem o Bigode falando', await ev(() => { const L = SL.Live.cur; for (let i = 0; i < 40 && !L.chat.some(m => m.intent === 'conversa'); i++) { L.min++; SL.ConversasChat.minuto(L); } return true; }) && await ev(() => SL.Live.cur.chat.some(m => m.intent === 'conversa' && m.target) && !SL.Live.cur.chat.some(m => m.kind === 'mod')), await ev(() => SL.Live.cur.chat.filter(m => m.intent === 'conversa').length));
  ok('modos do chat: só emojis (até doação vira emoji), só membros e assuntos próprios do chat', await ev(() => { const LV = SL.Live, L = LV.cur, G = SL.G; const afil = G.ch.pulso.afil; G.ch.pulso.afil = true; const ids = [...L.present.keys()]; if (ids.length < 3) { G.ch.pulso.afil = afil; return true; }
    LV.setChatMode('emotes'); const n0 = L.chat.length; for (let i = 0; i < 6; i++) { L.min++; LV.minute && LV.minute(); SL.ConversasChat.minuto(L); } LV.donate(SL.Viewers.byId(ids[0]), 20, 'mensagem com texto');
    const ok1 = L.chat.slice(n0).filter(m => m.vid && m.kind !== 'streamer').every(m => /^(:[a-z]+:\s?)+$/.test((m.raw || '').trim()));
    const v = SL.Viewers.byId(ids[1]); const sub0 = v.sub; v.sub = SL.Clock.day() + 30; LV.setChatMode('membros'); const n1 = L.chat.length; for (let i = 0; i < 6; i++) { L.min++; SL.ConversasChat.minuto(L); LV.pushMsg(SL.Chat.msg(SL.Viewers.byId(ids[2]), 'oi gente', { kind: 'msg' })); }
    const ok2 = L.chat.slice(n1).filter(m => m.vid && m.kind === 'msg').every(m => SL.Viewers.byId(m.vid).sub);
    LV.setChatMode('todos'); v.sub = sub0; G.ch.pulso.afil = afil; L.conversas = []; let assunto = false; for (let i = 0; i < 80 && !assunto; i++) { SL.ConversasChat.puxaAssunto(L, ids.map(SL.Viewers.byId).filter(Boolean), SL.Live.ctx()); assunto = L.conversas.some(c => c.tema); }
    return ok1 && ok2 && assunto; }));
  ok('live simples: só Desafio, Anúncios, Chat (e Patrocínio com contrato)', await ev(() => { const t = [...document.querySelectorAll('#lv-actions .lbtn span')].map(s => s.textContent); return t.length <= 4 && t.includes('Desafio') && t.some(x => x.startsWith('Anúncios')) && !t.includes('Conversar') && !t.includes('Piada'); }));
  await ev(() => { window.__vozes = []; const o = SL.audio.superchat; SL.audio.superchat = id => { window.__vozes.push(id); o(id); }; const L = SL.Live.cur; const v = SL.Viewers.byId([...L.present.keys()][0]); SL.Live.donate(v, 3, ''); });
  await page.waitForTimeout(300);
  ok('doação abaixo de R$ 5 não tem voz', await ev(() => window.__vozes.length === 0));
  await ev(() => { const L = SL.Live.cur; const v = SL.Viewers.byId([...L.present.keys()][0]); SL.Live.donate(v, 5, ''); });
  await page.waitForTimeout(800);
  ok('superchat com som e destaque no chat (sem voz)', await ev(() => window.__vozes.length >= 1 && /^sc_/.test(window.__vozes[0]) && !!document.querySelector('#lv-chat .cm.superchat') && !!(SL.SONS && SL.SONS.sc_som)));
  await page.click('[data-la="end"]'); await page.waitForTimeout(200); await page.click('#overlay-live .ctx .opt[data-i="0"]'); await page.waitForTimeout(600);
  ok('resumo da live aparece', await ev(() => !!document.querySelector('#sum-ch')));
  ok('resumo da live: próximos passos (Instagram e vídeo)', await ev(() => document.querySelectorAll('[data-prox]').length >= 2 && !document.querySelector('[data-prox="agenda"]')));
  ok('cortes automáticos no TikTok e no YouTube quando a live acaba', await ev(() => { const s = SL.G.lives[SL.G.lives.length - 1]; return s.cortes && s.cortes.length === 2 && SL.G.videos.filter(v => v.auto && v.status === 'publicado').length === 2 && document.querySelectorAll('.modal [data-ver]').length === 2; }), await ev(() => (SL.G.lives[SL.G.lives.length - 1].cortes || []).map(c => c.plat + ': ' + c.title)));
  ok('ganhos da live ficam a receber e caem no dia 21 do calendário', await ev(() => {
    const s = SL.G.lives[SL.G.lives.length - 1]; const C = SL.Calendario; const antes = SL.G.money, pend = C.totalPendente();
    if (!(s.pendente > 0) || !(pend > 0)) return false;
    const c = C.hoje(); c.d = C.DIA_PAGAMENTO - 1; SL.bus.emit('acordou');
    return C.hoje().d === C.DIA_PAGAMENTO && SL.G.ch.pulso.bal === 0 && Math.abs(SL.G.money - antes - pend) < 0.05 && SL.G.pagamentos.length >= 1;
  }));
  await shot('09_resumo_live');
  await page.click('.modal .mf .btn.primary');
  const after1 = await ev(() => ({ lives: SL.G.lives.length, f: SL.G.ch.pulso.f, known: SL.G.viewers.list.length, raw: SL.G.raw.length, visited: SL.G.viewers.list.filter(v => v.m.v >= 1).length }));
  ok('live registrada, seguidores e material bruto', after1.lives === 1 && after1.f >= 1 && after1.raw >= 1, after1);

  // 6. segunda e terceira lives: memória dos espectadores
  for (let k = 0; k < 2; k++) {
    await ev(() => { SL.debug.skip(60 * 23); SL.debug.toHour(20); SL.debug.fill(); });
    await ev(() => SL.Live.start({ game: 'xeque', title: 'Voltamos! Chess.com com o chat', desc: 'todo dia às 20h', quality: '720p', planned: 90, announce: true }));
    for (let i = 0; i < 9; i++) await ev(() => { Object.assign(SL.G.needs, { fome: 95, sede: 95, energia: 98 }); SL.debug.skip(10); SL.G.needs.sono = Math.max(SL.G.needs.sono, 60); if (!SL.Live.cur) return; const L = SL.Live.cur; const q = L.questions.find(x => !x.done); if (q) SL.Live.answer(q.msgId, SL.Chat.ANSWERS[q.type][0].id); });
    await ev(() => SL.LiveUI.finish());
    await page.waitForTimeout(300); await fechaJanelas();
  }
  // sair de casa com a live no ar: pergunta e encerra
  await ev(() => { SL.debug.fill(); SL.Live.start({ game: 'xeque', title: 'Teste de saída', quality: '720p', planned: 60 }); });
  await page.waitForTimeout(400);
  await page.click('.taskbar [data-sair]'); await page.waitForTimeout(300);
  await ev(() => SL.City.goOutside()); await page.waitForTimeout(250);
  const pergunta = await ev(() => /live/i.test((document.querySelector('.modal') || {}).textContent || ''));
  await page.click('.modal .mf .btn.danger'); await page.waitForTimeout(500);
  ok('sair de casa com a live no ar pergunta e encerra a live', pergunta && await ev(() => !SL.Live.cur && SL.G.loc.area === 'cidade'));
  { const bb = await page.$('.modal .mf .btn.primary'); if (bb) await bb.click(); }
  await ev(() => { SL.G.lives.pop(); SL.City.enter('casa'); SL.UI.openPC(); }); await page.waitForTimeout(300);
  const mem = await ev(() => {
    const rec = SL.G.viewers.list.filter(v => v.m.v >= 2);
    const greetsReturn = SL.G.lives.length;
    return { recorrentes: rec.length, exemplo: rec.slice(0, 3).map(v => ({ u: v.u, visitas: v.m.v, loy: Math.round(v.loy), rep: v.m.rep, notas: v.m.notes.map(n => SL.Viewers.noteText(n)) })), lives: greetsReturn, f: SL.G.ch.pulso.f };
  });
  ok('espectadores voltam e são lembrados (memória individual)', mem.recorrentes >= 2, mem);
  // confere frase de retorno gerada para um recorrente
  const retorno = await ev(() => { const v = SL.G.viewers.list.find(x => x.m.v >= 2 && !x.npc); if (!v) return null; const m = SL.Chat.say(v, 'greet', { s: 'Teste', g: 'Xeque', cat: 'Xadrez' }); return m && m.raw; });
  ok('saudação de quem volta é diferente da de primeira vez', !!retorno && !/primeira vez/i.test(retorno), retorno);

  // 7. vídeos dentro do app: corte da live no TikTok (gravação pronta → Editar → Rápida → Editando → título, descrição e hashtags → publicar)
  await ev(() => { SL.debug.fill(); SL.G.time.speed = 3; });
  await page.click('.dicon[data-app="clipz"]'); await page.waitForTimeout(400);
  await page.click('.win [data-act="criar"][data-k="corte"]'); await page.waitForTimeout(300);
  await page.click('.criar [data-raw]'); await page.waitForTimeout(200);
  ok('gravação da live aparece pronta com o botão Editar', await ev(() => !!document.querySelector('.criar [data-editar]')));
  await page.click('.criar [data-editar]'); await page.waitForTimeout(150);
  ok('Editar mostra Rápida, Normal e Caprichada', await ev(() => document.querySelectorAll('.criar [data-level]').length === 3));
  await page.click('.criar [data-level="rapida"]'); await page.waitForTimeout(400);
  ok('caixa de carregamento Editando', await ev(() => /Editando/.test(document.querySelector('.criar .cv-wait') ? document.querySelector('.criar .cv-wait').textContent : '')));
  await shot('10_editando');
  await page.waitForSelector('.criar [data-publicar]', { timeout: 120000 });
  ok('3 opções de título e descrição e 5 hashtags', await ev(() => document.querySelectorAll('.criar [data-pick="titulo"]').length === 3 && document.querySelectorAll('.criar [data-pick="descricao"]').length === 3 && document.querySelectorAll('.criar .cv-tag').length === 5));
  await page.click('.criar [data-pick="titulo"][data-i="0"]'); await page.click('.criar [data-pick="descricao"][data-i="0"]');
  for (let i = 0; i < 5; i++) { const t = page.locator('.criar .cv-tag:not(.on):not([disabled])').first(); if (await t.count()) await t.click(); }
  ok('no máximo 3 hashtags', await ev(() => document.querySelectorAll('.criar .cv-tag.on').length === 3));
  await shot('11_configurar_video');
  await page.click('.criar [data-publicar]'); await page.waitForTimeout(300);
  ok('vídeo publicado e nota de cada escolha', await ev(() => SL.G.videos.some(v => !v.auto && v.status === 'publicado') && document.querySelectorAll('.criar .cv-row').length >= 5));
  ok('criar vídeo sem a opção de vlog (falar com a câmera)', await ev(() => !SL.Videos.TYPES.vlog || !document.querySelector('[data-game="opiniao"]')));
  ok('vídeo publicado traz público para a próxima live', await ev(() => SL.Videos.buzz().k > 0));
  await page.click('.criar [data-fim]'); await ev(() => { SL.G.time.speed = 1; });
  await ev(() => SL.debug.skip(60 * 30));
  const vid = await ev(() => { const v = SL.G.videos[0]; return { views: Math.round(v.views), likes: Math.round(v.likes), ctr: v.ctr, ret: v.ret, comments: v.comments.length, hist: v.hist.length }; });
  ok('algoritmo distribui o vídeo (visualizações ao longo do tempo)', vid.views > 0 && vid.hist >= 1, vid);

  await page.waitForTimeout(300); await fechaJanelas();
  // 8. redes sociais: post no Connect pela interface
  await page.click('.dicon[data-app="connect"]'); await page.waitForTimeout(300);
  await page.click('.win [data-act="tab"][data-t="publicar"]'); await page.click('.win [data-act="topic"][data-v="pergunta"]');
  await page.click('.win [data-act="post"]'); await page.waitForTimeout(200);
  ok('post publicado no Connect', await ev(() => SL.G.posts.length >= 1));
  await ev(() => SL.debug.skip(60 * 12));
  const post = await ev(() => { const p = SL.G.posts[0]; return { reach: Math.round(p.reach), likes: Math.round(p.likes), comments: p.comments.length }; });
  ok('post recebe alcance e curtidas', post.reach > 0 && post.likes > 0, post);
  ok('feed vivo com outros criadores', await ev(() => SL.G.feed.filter(f => f.author !== 'me').length > 10 && SL.G.feed.some(f => f.plat === 'pulso')), await ev(() => SL.G.feed.length));
  await page.waitForTimeout(300); await fechaJanelas();
  await page.click('.win [data-act="tab"][data-t="feed"]'); await page.waitForTimeout(300); await shot('12_connect_feed');

  // 9. contas e banco
  await ev(() => { SL.debug.money(3000); const d = SL.Clock.day(); SL.debug.skip(((SL.Clock.dayForDayOfMonth(d, 10) - d) * 1440) + 600); SL.debug.fill(); });
  await fechaJanelas(); await ev(() => { if (!SL.UI.pcOpen()) SL.UI.openPC(); });
  const bank = await ev(() => ({ paid: SL.G.ledger.some(l => /Aluguel/.test(l.desc) && l.v < 0), money: SL.G.money, pend: SL.Econ.pending().length }));
  ok('aluguel pago no vencimento (débito automático)', bank.paid, bank);
  await page.waitForTimeout(300); await fechaJanelas();
  await page.click('.dicon[data-app="banco"]'); await page.waitForTimeout(300); await shot('13_banco');

  await page.waitForTimeout(300); await fechaJanelas();
  await ev(() => { SL.G.needs.fome = 10; }); await page.waitForTimeout(800);
  ok('com fome o PC desliga e avisa para cuidar da saúde', await ev(() => !SL.UI.pcOpen() && /saúde/.test(document.querySelector('.modal') ? document.querySelector('.modal').textContent : '')));
  await fechaJanelas(); await ev(() => SL.UI.openPC()); await page.waitForTimeout(300);
  ok('com fome o PC não liga', await ev(() => !SL.UI.pcOpen() && !!SL.Life.pcBloqueio()));
  await fechaJanelas(); await ev(() => SL.debug.fill());
  // 10. cidade, lugar e relacionamento
  await ev(() => { SL.UI.closePC(); if (SL.G.act) SL.Life.stop(false); SL.debug.fill(); SL.debug.toHour(10); SL.debug.fill(); });
  await ev(() => { SL.City.goOutside(); SL.City.travel('cafeteria', 'onibus'); });
  await page.waitForTimeout(300); await shot('14_cidade_viagem');
  await ev(() => SL.debug.skip(60));
  ok('viagem até a cafeteria', await ev(() => SL.G.loc.area === 'local' && SL.G.loc.place === 'cafeteria'), await ev(() => SL.G.loc));
  await page.waitForTimeout(500); await shot('15_cafeteria');
  const relAntes = await ev(() => SL.G.rel.bia.aff);
  await ev(() => SL.HUD.talk('bia')); await page.waitForTimeout(300);
  await page.click('.modal [data-ta="chat"]'); await page.waitForTimeout(200); await page.click('.modal [data-ta="vida"]'); await page.waitForTimeout(200);
  await shot('16_conversa');
  ok('conversa muda a relação e fica na memória', await ev(a => SL.G.rel.bia.met && SL.G.rel.bia.aff !== a && SL.G.rel.bia.hist.length >= 2, relAntes), await ev(() => ({ aff: SL.G.rel.bia.aff, stage: SL.G.rel.bia.stage })));
  await page.keyboard.press('Escape'); await ev(() => document.querySelectorAll('.modal-bg').forEach(m => m.remove()));

  // 11. evento com decisão
  await ev(() => SL.Events.trigger('fake_news', { text: '@canal.teste vai parar com o canal' }));
  await page.waitForTimeout(700);
  ok('evento abre decisão e pausa o tempo', await ev(() => !!document.querySelector('.choice[data-c]') && SL.Clock.held()));
  await shot('17_evento');
  await page.click('.choice[data-c="desmentir"]'); await page.waitForTimeout(200); await page.click('.modal .mf .btn.primary');
  ok('decisão registrada no histórico', await ev(() => SL.G.events.log.some(e => e.id === 'fake_news') && !SL.Clock.held()));

  // 12. celular
  await page.keyboard.press('c'); await page.waitForTimeout(300); await shot('18_celular');
  ok('celular abre com apps', await ev(() => document.querySelectorAll('#overlay-phone .app-grid .dicon').length >= 10));
  await page.click('#overlay-phone [data-app="stats"]'); await page.waitForTimeout(300); await shot('19_celular_carreira');
  await page.click('[data-pclose]');

  // 12b. resumo da semana, chuva e cenário da casa na câmera
  await ev(() => { document.querySelectorAll('.modal-bg').forEach(m => m.remove()); SL.G.resumo = SL.Goals.semana(SL.Clock.day()); SL.G.flags.chuva = 1; });
  await page.waitForSelector('.modal', { timeout: 3000 }).catch(() => null);
  ok('resumo da semana aparece sozinho', await ev(() => /Resumo da semana/.test((document.querySelector('.modal') || {}).textContent || '') && !SL.G.resumo));
  await shot('19a_resumo_semana');
  await ev(() => document.querySelectorAll('.modal-bg').forEach(m => m.remove()));
  ok('chuva: som de fundo sem erro', await ev(() => { try { SL.audio.ambiente({ chuva: true, fora: false, teclado: true, live: false }); return true; } catch (e) { return false; } }));
  ok('Agenda saiu (sem dias e horários)', await ev(() => !SL.Apps.calendario));

  // 13. todos os apps abrem sem erro
  const appErr = await ev(() => { const bad = []; Object.keys(SL.Apps).forEach(id => { const el = document.createElement('div'); try { const ctx = { app: id, args: {}, st: {}, mode: 'pc', host: el, render() {}, rr() {} }; SL.Apps[id].render(el, ctx); if (SL.Apps[id].render && el.innerHTML.includes('Erro')) bad.push(id); } catch (e) { bad.push(id + ': ' + e.message); } }); return bad; });
  ok('todos os apps renderizam', appErr.length === 0, appErr);
  ok('app Anúncios: escolher 30/60/120 s e quantos por hora fica salvo', await ev(() => { const c = SL.Live.autoCfg(); const ant = JSON.stringify(c); const ctx = { render() {} }; SL.Apps.anuncios.act('seg', { v: '120' }, ctx); SL.Apps.anuncios.act('hora', { v: '3' }, ctx); const ok = c.seg === 120 && c.porHora === 3 && SL.G.ch.pulso.autoAd === c && SL.Live.adCada() === 20; Object.assign(c, JSON.parse(ant)); return ok; }));
  ok('botão de trapaça da cozinha: seguidores, dinheiro, peças, sem cansaço e sem fome', await ev(() => { const G = SL.G; const s0 = JSON.stringify({ ch: G.ch, money: G.money, equip: G.equip, flags: G.flags, needs: G.needs }); const tem = SL.HomeScene.objects().some(o => o.id === 'xit'); const acts = SL.HUD.objectActions({ kind: 'xit' }); const f0 = G.ch.pulso.f, m0 = G.money; acts[0].fn(); acts[1].fn(); acts[2].fn(); acts[4].fn(); acts[5].fn(); G.needs.fome = 5; G.needs.energia = 5; SL.bus.emit('tick:minute', G.time.t); const ok = tem && G.ch.pulso.f === f0 + 1000 && G.money >= m0 + 100000 && G.equip.setup.gpu === 'gpu_4' && G.needs.fome === 100 && G.needs.energia === 100; const o = JSON.parse(s0); Object.assign(G, { money: o.money }); Object.assign(G.ch, o.ch); Object.assign(G.equip, o.equip); G.flags = o.flags; Object.assign(G.needs, o.needs); return ok; }));
  // casa: luz liga/desliga de verdade, imóvel comprado fica na lista, estúdio com chroma só depois da obra
  ok('kit de luz liga e desliga (muda a imagem da câmera)', await ev(() => { const G = SL.G; const ant = G.equip.setup.iluminacao; G.equip.setup.iluminacao = 'luz_ring'; G.home.luzOn = true; const on = SL.Equip.stats().light; const acts = SL.HUD.objectActions({ kind: 'luz' }); acts[0].fn(); const off = SL.Equip.stats().light; const r = acts[0].label === 'Desligar a luz' && on === 50 && off === 8 && G.home.luzOn === false; G.home.luzOn = true; G.equip.setup.iluminacao = ant; return r; }));
  ok('casa comprada aparece na hora em Seus imóveis e dá para voltar de graça', await ev(() => { const G = SL.G; const din = G.money, casa0 = G.home.id; G.money += 2000000; const r1 = SL.Home.moveTo('apto', true); const comp = SL.Home.compradas().includes('apto'); const html = SL.Apps.loja.imoveis(); const r2 = SL.Home.moveTo('kitnet', false); const m = G.money; const r3 = SL.Home.moveTo('apto', false); const ok = !r1 && comp && /Seus imóveis/.test(html) && !r2 && !r3 && G.money === m && G.home.owned; G.home.id = casa0; G.home.owned = false; G.home.compradas = []; G.money = din; SL.HomeScene.build(); return ok; }));
  ok('jogos da live sem repetir: Street Fighter, LoL, Stardew, Resident Evil e GTA desenham cenas e acontecimentos sem erro', await ev(() => { const cv = document.createElement('canvas'); cv.width = 320; cv.height = 180; const c = cv.getContext('2d'); const e = tp => ({ type: tp, at: SL.G.time.t }); const casos = [['luta', { r: [1, 1], opp: 'X', w: 0, last: [e('round_win'), e('combo')] }], ['moba', { k: 2, d: 1, t: 4, edge: 1, last: [e('team_win'), e('morte')] }], ['moba', { k: 2, d: 1, t: 4, edge: 1, last: [e('epic')] }], ['fazenda', { dayN: 90, gold: 1, last: [e('festival')] }], ['terror', { ch: 2, prog: 0, deaths: 2, last: [e('jumpscare'), e('perseguicao')] }], ['gta', { lvl: 2, boss: 1, area: 1, last: [e('chefe_ok')] }]]; casos.forEach(([g, s]) => { for (let t = 0; t < 120; t += 7.3) SL.Preview.GAMES[g](c, 320, 180, s, t, {}); }); return true; }));
  ok('história do canal: 6 histórias com continuação e aba História', await ev(() => { const G = SL.G; ['pulso', 'vision', 'clipz', 'connect'].forEach(k => G.ch[k].f += 3000); const t0 = G.time.t; const ev0 = SL.Historia.comecar('hist_treta'); const r = SL.Events.choose(ev0.uid, 'classe'); G.time.t += 4 * 1440; SL.bus.emit('tick:hour'); const paz = G.events.pending.find(x => x.id === 'hist_paz'); if (paz) SL.Events.choose(paz.uid, 'desculpa'); G.time.t = t0; ['pulso', 'vision', 'clipz', 'connect'].forEach(k => G.ch[k].f -= 3000); return !!r && !!paz && SL.Historia.linha().length >= 2 && Object.keys(SL.Events.DEF).filter(k => /^hist_/.test(k)).length === 13; }));
  ok('Meu Canal: raid, collab, torneio, loja, visual, equipe e rival', await ev(() => { const G = SL.G, X = SL.Extras; const m0 = G.money, l0 = JSON.stringify(G.player.look); SL.Econ.add(5000, 'outros', 't'); const ok1 = X.inscrever('t_sf') === null && X.abrirProduto('caneca') === null && X.mudar('shirt', '#ef4444') === null && X.contratar('mod') === null && SL.Live.temBigode(); X.rivalDia(); const ok2 = X.rival().f > 0 && X.raidAlvos().length === 4 && typeof X.mandarRaid('c_lua', { avg: 5 }) === 'number'; G.canal = null; G.player.look = JSON.parse(l0); G.money = m0; return ok1 && ok2 && !!SL.Apps.meucanal; }));
  ok('última casa: estúdio no lugar do escritório, PC dentro dele e chroma só depois da obra', await ev(() => { const G = SL.G; const h0 = G.home.id, s0 = G.home.studio; G.home.id = 'casa'; G.home.studio = false; SL.HomeScene.build(); const o1 = SL.HomeScene.objects(); const rooms = SL.HomeScene.comodos().map(r => r.id); const semChroma = !o1.some(o => o.id === 'chroma'); G.home.studio = true; SL.HomeScene.build(); const o2 = SL.HomeScene.objects(); const mesa = o2.find(o => o.id === 'mesa'); const est = SL.HomeScene.comodos().find(r => r.id === 'estudio'); const ok = !rooms.includes('escritorio') && semChroma && o2.some(o => o.id === 'chroma') && mesa.x >= est.x && mesa.x < est.x + est.w && o2.filter(o => o.id === 'mesa').length === 1; G.home.id = h0; G.home.studio = s0; SL.HomeScene.build(); return ok; }));

  // 14. salvar, fechar o navegador e continuar
  await ev(() => { if (SL.G.act) SL.Life.stop(false); SL.G.time.speed = 0; });
  const snap = await ev(() => ({ t: SL.G.time.t, f: SL.G.ch.pulso.f, viewers: SL.G.viewers.list.length, vids: SL.G.videos.length, money: Math.round(SL.G.money), mem: SL.G.viewers.list.filter(v => v.m.v >= 2).map(v => v.u + ':' + v.m.v).slice(0, 5) }));
  const err = await ev(() => SL.Save.write('2'));
  ok('salvamento manual no espaço 2', err === null, err);
  const size = await ev(() => (localStorage.getItem('streamerlife_save_2') || '').length);
  ok('arquivo comprimido pequeno', size > 1000 && size < 600000, size);
  await page.close();
  const page2 = await ctx.newPage();
  page2.on('pageerror', e => errors.push('pageerror(2): ' + e.message));
  await page2.goto(url); await page2.waitForTimeout(400);
  await page2.click('[data-m="jogar"]'); await page2.click('[data-m="carregar"]'); await page2.waitForTimeout(200);
  await page2.screenshot({ path: path.join(out, '20_carregar.png') });
  await page2.click('[data-load="2"]'); await page2.waitForTimeout(500);
  const snap2 = await page2.evaluate(() => ({ t: SL.G.time.t, f: SL.G.ch.pulso.f, viewers: SL.G.viewers.list.length, vids: SL.G.videos.length, money: Math.round(SL.G.money), mem: SL.G.viewers.list.filter(v => v.m.v >= 2).map(v => v.u + ':' + v.m.v).slice(0, 5) }));
  ok('carregar depois de reabrir o navegador restaura tudo', JSON.stringify(snap) === JSON.stringify(snap2), { snap, snap2 });
  const semBackup = await page2.evaluate(() => !SL.Save.exportStr && !SL.Screens.exportDialog);
  ok('sem exportar/importar (só salvamentos do jogo)', semBackup);
  await page2.waitForTimeout(300); await page2.screenshot({ path: path.join(out, '21_depois_de_carregar.png') });

  console.log('\nErros no console: ' + (errors.length ? '\n' + errors.slice(0, 15).join('\n') : 'nenhum'));
  const fails = results.filter(r => !r.ok).length;
  console.log(`\n${results.length - fails}/${results.length} verificações passaram.`);
  await browser.close();
  process.exit(fails || errors.length ? 1 : 0);
})().catch(e => { console.error('ERRO NO TESTE', e); process.exit(2); });
