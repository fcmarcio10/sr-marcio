// tela com 1,5x mais pontos que o monitor (e volta se pesar), definição sem mudar a cor, círculo do Pagode de Domingo na guia e botões do mapa do celular
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => { window.__tela = true; });
  await p.goto('file://' + process.cwd() + '/wrapped.html'); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 90000 });
  await p.click('[data-act="play"]'); await p.waitForFunction(() => Game.carregando === false && Game.state === 'playing', null, { timeout: 60000 });
  const c = await p.evaluate(() => {
    Teclas.fecha(); Events.spawnT = 1e9; const o = {};
    o['tela 1,5x no Alto'] = canvas.width === 1920 && canvas.height === 1080;
    for (const [q, k] of [['ultra', 1.5], ['media', 1], ['baixa', 0.7]]) { Settings.quality = q; resize(); o['tela no ' + q] = Math.abs(canvas.width - 1280 * k) < 2; } Settings.quality = 'alta'; resize();
    AutoRes.off = false; for (let i = 0; i < 60 * 30; i++) AutoRes.quadro(1 / 30, 20); o['pesou: volta quase aos pontos do monitor'] = canvas.width < 1280 * 0.9 && canvas.width > 1280 * 0.8; AutoRes.off = true; AutoRes.k = 1; AutoRes.teto = 1; resize();
    const W = window.innerWidth; window.innerWidth = 3840; window.innerHeight = 2160; resize(); o['monitor 4K não passa do teto'] = canvas.width * canvas.height <= 3840 * 2160 * 1.001; window.innerWidth = W; window.innerHeight = 720; resize();
    Cor.aplica(); const k = Cor.el.children[2].getAttribute('kernelMatrix').split(' ').map(Number); o['definição soma 1 (cor média igual)'] = k.length === 9 && Math.abs(k.reduce((a, v) => a + v, 0) - 1) < 0.002 && k[4] > 1.5;
    const s = World.shops.find((q) => q.name === 'Bar da Bagunça'), h = World.buildings.find((q) => q.sign === 'PAGODE DE DOMINGO'); o['círculo em frente ao quiosque'] = Math.abs(s.x - h.cx) < 1 && h.y0 - s.y < 75 && groundAt(s.x, s.y) === SF.ROAD && groundAt(s.x, s.y + 32) !== SF.ROAD;
    Profile.time = 21 * 60; Traffic.cars.length = 0; player.place(s.x, s.y - 8, 0); player.vx = player.vy = 0; return o;
  });
  await p.waitForTimeout(600); c['E entra no bar'] = await p.evaluate(() => !!Act.prompt && /Bar da Bagunça/.test(Act.prompt.text));
  await p.keyboard.press('KeyQ'); await p.waitForTimeout(500); await p.click('[data-app="mapa"]'); await p.waitForTimeout(500);
  const cabe = () => p.evaluate(() => { const cx = document.querySelector('#ph-map-dests').parentElement, r = cx.getBoundingClientRect(), bs = [...document.querySelectorAll('.pd-b')]; return bs.length === 6 && cx.scrollHeight <= cx.clientHeight + 1 && bs.every((e) => { const q = e.getBoundingClientRect(), t = e.querySelector('span'); return q.bottom <= r.bottom + 0.5 && t.scrollWidth <= t.clientWidth; }); });
  c['6 botões cabem inteiros'] = await cabe();
  const z = () => p.evaluate(() => MapState.phone.z); const z0 = await z(); await p.click('.ph-mapbox [data-mz="in"]'); const z1 = await z(); await p.click('.ph-mapbox [data-mz="out"]'); const z2 = await z(); c['aproxima e afasta'] = z1 > z0 && z2 < z1;
  await p.evaluate(() => { MapState.phone.cx = 100; MapState.phone.follow = false; }); await p.click('.ph-mapbox [data-mz="me"]'); c['centraliza em você'] = await p.evaluate(() => Math.abs(MapState.phone.cx - player.x) < 20);
  for (const [n, t] of [['Garagem', 'Minha garagem'], ['Posto', 'Posto mais próximo'], ['Oficina', 'Oficina do Seu Zé'], ['Moquecaria', 'Moquecaria'], ['Lugar novo', 'Lugar novo mais perto'], ['Percurso', 'Percurso: ']]) {
    await p.click(`.pd-b:has-text("${n}")`); c['destino ' + n] = (await p.evaluate(([n, t]) => Act.waypoint && Act.waypoint.label.startsWith(t) && document.querySelector('.pd-b.sel').textContent === n, [n, t])) && await cabe();
  }
  await p.click('.pd-x'); c['X tira o destino'] = await p.evaluate(() => !Act.waypoint && !document.querySelector('.pd-b.sel') && !document.querySelector('.pd-x')) && await cabe();
  await p.click('.ph-mapbox [data-act2="map-full"]'); await p.waitForTimeout(300); c['abre o mapa grande com os botões dele'] = await p.evaluate(() => Screens.current === 'screen-map' && document.querySelectorAll('#map-dests button').length >= 6);
  const ruim = Object.keys(c).filter((k) => !c[k]); for (const k in c) console.log(c[k] ? 'ok ' : 'XX ', k);
  console.log(!ruim.length && !errs.length ? 'OK: nitidez da tela, círculo e mapa do celular\nno errors' : 'FALHOU ' + ruim.join(', ') + ' ' + errs.join('\n')); await b.close(); process.exit(ruim.length ? 1 : 0);
})().catch((e) => { console.log('FALHOU', e); process.exit(1); });
