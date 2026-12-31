// direção com peso: volta do volante e assentar da traseira graduais, sem perder o controle (compara com o jeito antigo na mesma manobra)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/wrapped.html'); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 90000 });
  await p.click('[data-act="play"]'); await p.waitForFunction(() => Game.carregando === false, null, { timeout: 60000 });
  const r = await p.evaluate(() => {
    window.requestAnimationFrame = () => 0; Traffic.cars.length = 0; Weather.rain = Weather.wet = 0; const D = 1 / 120, novo = Object.assign({}, AJUSTE.direcao), G = 57.3, o = {};
    const velho = { vira: [1.9, 1.9], volta: [4.2, 4.2], inercia: false, resposta: [1, 1], balanco: 1, aderencia: [17, 17], chiado: 110, inclina: 1500 };
    const inp = (steer, thr) => ({ thr: !!thr, brk: false, steer, hb: false });
    player.collide = () => 0; player.collideDynamic = () => 0; groundAt = () => SF.ROAD; World.bumps.length = 0;
    const ini = (k) => { player.place(3000, 4000, 0); player.vx = k / 0.3; player.drift = 0; player.launchT = 0; player.lean = 0; player.slip = 0; Profile.damage = 0; Profile.fuel = 100; };
    const lado = () => -player.vx * Math.sin(player.a) + player.vy * Math.cos(player.a);
    for (const [nome, cfg] of [['antes', velho], ['agora', novo]]) {
      AJUSTE.direcao = cfg; const q = o[nome] = {};
      for (const k of [40, 80, 120]) {
        // curva cheia por 0,8 s e solta
        ini(k); let ym = 0; for (let i = 0; i < 96; i++) { player.update(D, inp(1, 1)); ym = Math.max(ym, player.yaw); }
        const y0 = player.yaw, desl = Math.abs(Math.atan2(lado(), player.vf)) * G, lean = Math.abs(player.lean); let n = 0, volta = 0, cauda = 0, chiou = player.slip;
        for (let i = 0; i < 180; i++) { player.update(D, inp(0, 1)); if (Math.abs(player.yaw) > y0 * 0.1) n = i; volta = Math.min(volta, player.yaw); if (Math.abs(lado()) > 6) cauda = i; }
        // toque rápido (troca de faixa): 0,2 s para um lado
        ini(k); for (let i = 0; i < 24; i++) player.update(D, inp(1, 1)); for (let i = 0; i < 120; i++) player.update(D, inp(0, 1)); const toque = player.a * G;
        // esquina de 90 graus: espaço usado
        ini(k); let i = 0; while (player.a < Math.PI / 2 && i++ < 600) player.update(D, inp(1, 0)); const esq = Math.round(player.x - 3000);
        q[k] = { endireitaEm: +(n * D).toFixed(2), traseiraAssenta: +(cauda * D).toFixed(2), passaDoPonto: +(-volta / y0 * 100).toFixed(1), derrapa: +desl.toFixed(0), giroPorS: Math.round(ym * G), inclina: +lean.toFixed(2), chiado: +chiou.toFixed(2), toqueGraus: +toque.toFixed(1), esquina90: esq, velNaEsquina: Math.round(player.speed * 0.3) };
      }
    }
    AJUSTE.direcao = novo; ini(120); for (let i = 0; i < 600; i++) player.update(D, inp(0, 1)); o.reto = +Math.abs(player.a * G).toFixed(3);
    player.place(3000, 4000, 0); for (let i = 0; i < 240; i++) player.update(D, inp(1, 0)); o.parado = +Math.abs(player.a * G).toFixed(3);
    return o;
  });
  for (const k of ['antes', 'agora']) for (const v of [40, 80, 120]) console.log(k, v, JSON.stringify(r[k][v]));
  console.log('reto', r.reto, 'parado', r.parado);
  const A = r.antes, N = r.agora; let ok = r.reto === 0 && r.parado === 0;
  for (const v of [40, 80, 120]) ok = ok && N[v].endireitaEm > A[v].endireitaEm * 1.5 && N[v].endireitaEm < 0.45 && N[v].passaDoPonto < 12 && Math.abs(N[v].esquina90 / A[v].esquina90 - 1) < 0.25 && N[v].derrapa < 28;
  console.log(ok && !errs.length ? 'OK: direção com peso\nno errors' : 'FALHOU ' + errs.join('\n')); await b.close(); process.exit(ok ? 0 : 1);
})().catch((e) => { console.log(e); process.exit(1); });
