// movimento liso: o carro não treme em relação à câmera em telas de 60, 75, 120 e 144 Hz; a física fica igual
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/wrapped.html'); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 90000 });
  await p.click('[data-act="play"]'); await p.waitForFunction(() => Game.carregando === false, null, { timeout: 60000 });
  const r = await p.evaluate(() => {
    window.requestAnimationFrame = () => 0; // o teste chama os quadros na mão, no ritmo de cada tela
    Settings.fpsCap = '0'; Cheats.semCarros = true; Events.spawnT = 1e9; Settings.weather = 'limpo';
    const rr = render; let xs = null; render = function () { if (xs) xs.push([(player.x - Cam.x) * Cam.zoom, player.x, Cam.kx || 0]); };
    player.collide = () => 0; player.collideDynamic = () => 0;
    let agora = performance.now() + 1000; const out = {}, fim = {};
    for (const liso of [false, true]) for (const hz of [60, 75, 120, 144]) {
      AJUSTE.movimento.liso = liso; Traffic.cars.length = 0; player.place(800, 6221, 0); player.vx = 333; Cam.x = 800; Cam.y = 6221; Cam.lx = Cam.ly = 0; accT = 0; lastT = agora;
      const up = player.update; player.update = function (dt) { up.call(this, dt, { thr: false, brk: false, steer: 0, hb: false }); this.vx = 333; this.vy = 0; this.y = 6221; this.a = 0; };
      xs = []; for (let f = 0; f < hz * 3; f++) { agora += 1000 / hz; Traffic.cars.length = 0; frame(agora); }
      delete player.update; const u = xs.slice(-hz); let m = 0; for (let i = 1; i < u.length; i++) m = Math.max(m, Math.abs(u[i][0] - u[i - 1][0]));
      out[(liso ? 'depois ' : 'antes ') + hz + 'Hz'] = +m.toFixed(2); fim[liso + '' + hz] = Math.round(player.x);
    }
    // teletransporte não desliza e pausar não dá pulinho
    AJUSTE.movimento.liso = true; player.vx = 333; xs = []; agora += 1000 / 75; frame(agora); agora += 1000 / 75; frame(agora);
    const a = xs[1][1]; Screens.open('screen-pause'); agora += 1000 / 75; frame(agora); const pulo = Math.abs(xs[2][1] - a); Screens.closeAll();
    render = rr; const t0 = performance.now(); for (let i = 0; i < 3000; i++) { Liso.guarda(); Liso.poe(0.5); Liso.tira(); }
    return { out, fim, pulo, msPorPasso: +((performance.now() - t0) / 3000).toFixed(4) };
  });
  console.log(JSON.stringify(r));
  const D = Object.entries(r.out).filter(([k]) => k.startsWith('depois')).every(([, v]) => v < 0.1), F = [60, 75, 120, 144].every((h) => Math.abs(r.fim['true' + h] - r.fim['false' + h]) <= 3);
  if (!D || !F || r.pulo > 0.01 || errs.length) { console.log('FALHOU', errs.join('\n')); process.exitCode = 1; } else console.log('OK: movimento liso em qualquer tela, física igual\nno errors');
  await b.close();
})().catch((e) => { console.log(e); process.exit(1); });
