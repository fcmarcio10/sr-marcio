// motor, marchas e freio: cada marcha puxa diferente, a troca "respira", o freio enche aos poucos; 0 a 100, velocidade máxima e espaço de freada parecidos nos 20 carros
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/wrapped.html'); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 90000 });
  await p.click('[data-act="play"]'); await p.waitForFunction(() => Game.carregando === false, null, { timeout: 60000 });
  const r = await p.evaluate(() => {
    window.requestAnimationFrame = () => 0; Traffic.cars.length = 0; Weather.rain = Weather.wet = 0; Events.spawnT = 1e9; const D = 1 / 120, novo = Object.assign({}, AJUSTE.motor);
    const velho = Object.assign({}, novo, { marchas: false, acelerador: 1e9, motorSegura: [1, 1, 1, 1, 1], freioComeca: 1, freioForca: 1 });
    const I = (a) => Object.assign({ thr: false, brk: false, steer: 0, hb: false }, a);
    groundAt = () => SF.ROAD; World.bumps.length = 0; World.buracos.length = 0; const out = [];
    let hist = null;
    for (const c of CARS) {
      const l = { id: c.id };
      for (const [n, cfg] of [['a', velho], ['n', novo]]) {
        AJUSTE.motor = cfg; player.setCar(c.id); player.collide = () => 0; player.collideDynamic = () => 0; const ini = (v) => { player.place(3000, 4000, 0); player.vx = v; player.pe = player.peFreio = player.drift = player.launchT = player.prevThr = 0; player.thr = 0; Profile.fuel = 100; Profile.damage = 0; };
        const T = (o, fim, mx) => { let t = 0, x = 0; while (t < mx && !fim()) { player.update(D, I(o)); player.x = 3000; x += player.speed * D; t += D; } return [t, x]; };
        ini(0); l[n + '60'] = T({ thr: true }, () => player.speed >= 200, 30)[0]; l[n + '100'] = l[n + '60'] + T({ thr: true }, () => player.speed >= 333, 30)[0];
        T({ thr: true }, () => false, 25); l[n + 'max'] = player.speed * 0.3;
        ini(333); player.gearAnt = 5; const f = T({ brk: true }, () => player.vf <= 1, 8); l[n + 'freia'] = f[1] / player.m.L;
        if (c.id === 'pampeiro' && n === 'n') { ini(0); hist = []; let v = 0; for (let i = 0; i < 480; i++) { player.update(D, I({ thr: true })); player.x = 3000; if (i % 6 === 5) { hist.push([Math.round(player.speed * 0.3), player.gear, Math.round((player.speed - v) / 0.05)]); v = player.speed; } } }
      }
      out.push(l);
    }
    AJUSTE.motor = novo; return { out, hist };
  });
  let ok = true; const f = (x) => x.toFixed(2);
  for (const l of r.out) { const q = l.n100 / l.a100, bom = Math.abs(q - 1) < 0.08 && Math.abs(l.nmax - l.amax) < 1 && Math.abs(l.nfreia / l.afreia - 1) < 0.12; ok = ok && bom; console.log(l.id.padEnd(12), '0-60', f(l.a60), f(l.n60), '| 0-100', f(l.a100), f(l.n100), '| max', Math.round(l.amax), Math.round(l.nmax), '| freia', f(l.afreia), f(l.nfreia), bom ? '' : '<<'); }
  console.log('km/h,marcha,força:', r.hist.slice(0, 80).map((h) => h.join('/')).join(' '));
  const g = (m) => { const v = r.hist.filter((h) => h[1] === m).map((h) => h[2]); return Math.max(...v); };
  ok = ok && g(1) > g(3) * 1.2 && r.hist.some((h, i) => i && h[2] < r.hist[i - 1][2] * 0.5);
  console.log(ok && !errs.length ? 'OK: marchas e freio\nno errors' : 'FALHOU ' + errs.join('\n')); await b.close(); process.exit(ok ? 0 : 1);
})().catch((e) => { console.log(e); process.exit(1); });
