// câmera: olha para dentro da curva, mostra mais à frente, recolhe na freada, empurrão único e macio na batida, nenhuma tremida
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/wrapped.html'); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 90000 });
  await p.click('[data-act="play"]'); await p.waitForFunction(() => Game.carregando === false, null, { timeout: 60000 });
  const r = await p.evaluate(() => {
    window.requestAnimationFrame = () => 0; Traffic.cars.length = 0; Weather.rain = Weather.wet = 0; Events.spawnT = 1e9; World.bumps.length = World.buracos.length = 0; groundAt = () => SF.ROAD;
    player.collide = () => 0; player.collideDynamic = () => 0; const I = (a) => Object.assign({ thr: false, brk: false, steer: 0, hb: false }, a);
    const novo = (id, v, a) => { player.setCar(id); player.place(3000, 4000, a || 0); player.vx = Math.cos(player.a) * v / 0.3; player.vy = Math.sin(player.a) * v / 0.3; player.thr = player.pe = player.drift = 0; Profile.fuel = 100; Profile.damage = 0; Cam.x = 3000; Cam.y = 4000; Cam.gira = Cam.lx = Cam.ly = Cam.kx = Cam.ky = Cam.kvx = Cam.kvy = 0; };
    // roda n segundos e devolve: distância do carro ao meio (à frente e para o lado de dentro), maior distância em fração da meia tela e o maior solavanco (mudança de velocidade da câmera entre quadros)
    const vai = (o, s, hz) => { hz = hz || 60; let mx = 0, my = 0, sol = 0, px = null, vx, vy, ox, oy; for (let i = 0; i < s * hz; i++) { for (let k = 0; k < 120 / hz; k++) player.update(1 / 120, I(o)); updateCamera(1 / hz); const X = Cam.x + Cam.kx, Y = Cam.y + Cam.ky; if (px !== null) { const a = (X - ox) * hz, c = (Y - oy) * hz; if (vx !== undefined) sol = Math.max(sol, Math.hypot(a - vx, c - vy)); vx = a; vy = c; } px = ox = X; oy = Y; mx = Math.max(mx, Math.abs(X - player.x) * Cam.zoom / 640); my = Math.max(my, Math.abs(Y - player.y) * Cam.zoom / 360); }
      const dx = Cam.x - player.x, dy = Cam.y - player.y, h = Math.atan2(player.vy, player.vx); return { frente: Math.round(dx * Math.cos(h) + dy * Math.sin(h)), dentro: Math.round(-dx * Math.sin(h) + dy * Math.cos(h)), mx: +mx.toFixed(2), my: +my.toFixed(2), solavanco: +sol.toFixed(1), zoom: Math.round(Cam.zoom / screenZoomBase() * 100) }; };
    const o = {}; const casos = (nome) => { const q = o[nome] = {};
      novo('pampeiro', 80); q.reta = vai({ thr: true }, 4); novo('pampeiro', 60); vai({ thr: true }, 1.5); q.curva = vai({ thr: true, steer: 0.5 }, 1); novo('pampeiro', 60); vai({ thr: true }, 1.5); q.curvaE = vai({ thr: true, steer: -0.5 }, 1);
      novo('pampeiro', 90); vai({ thr: true }, 2); q.freia = vai({ brk: true }, 0.5); novo('pampeiro', 0); q.re = vai({ brk: true }, 3); };
    AJUSTE.camera.antecipa = false; casos('antes'); AJUSTE.camera.antecipa = true; casos('agora');
    o.rapido = {}; for (const [n, a] of [['lado', 0], ['cima', -Math.PI / 2], ['baixo', Math.PI / 2]]) { novo('camarote', 145, a); o.rapido[n] = vai({ thr: true }, 4); }
    novo('camarote', 130); vai({ thr: true }, 1); o.drift = vai({ thr: true, steer: 1, hb: true }, 1);
    // empurrão: começa macio, vai até a força pedida e volta sem passar para o outro lado, igual em 60 e 144 Hz
    o.empurrao = [60, 144].map((hz) => { novo('pampeiro', 0); Pancada.camera(1, 0, 14); let mx = 0, mn = 0, pri = 0; for (let i = 0; i < hz; i++) { updateCamera(1 / hz); if (!i) pri = Cam.kx; mx = Math.max(mx, Cam.kx); mn = Math.min(mn, Cam.kx); } return { max: +mx.toFixed(1), volta: +mn.toFixed(2), sobra: Cam.kx }; });
    for (let i = 0; i < 9; i++) Pancada.camera(1, 0, 14); o.muitos = +(Cam.kvx / (AJUSTE.camera.mola * Math.E)).toFixed(1); Cam.kvx = 0;
    // parada com paredão, e correndo reto na velocidade máxima: a tela desenhada não treme
    novo('camarote', 145); vai({ thr: true }, 4); let ys = []; for (let i = 0; i < 90; i++) { player.update(1 / 120, I({ thr: true })); player.update(1 / 120, I({ thr: true })); updateCamera(1 / 60); render(); ys.push((Cam.view.y0 + Cam.view.y1) / 2); } o.treme = +(Math.max(...ys) - Math.min(...ys)).toFixed(3);
    carKit(player.car.id).sound = 1; novo('camarote', 0); Som.on = true; vai({}, 3); ys = []; for (let i = 0; i < 120; i++) { Som.update(1 / 60); updateCamera(1 / 60); render(); ys.push((Cam.view.x0 + Cam.view.x1) / 2); } o.paredao = +(Math.max(...ys) - Math.min(...ys)).toFixed(3); o.somLigado = Som.on;
    return o;
  });
  for (const [k, v] of Object.entries(r)) if (k === 'antes' || k === 'agora') for (const [c, q] of Object.entries(v)) console.log(k, c, JSON.stringify(q)); else console.log(k, JSON.stringify(v));
  const A = r.antes, N = r.agora, E = r.empurrao, c = { frente: N.reta.frente > A.reta.frente, curva: N.curva.dentro > 0 && Math.abs(N.curva.dentro + N.curvaE.dentro) < 3, freia: N.freia.frente < N.reta.frente, re: N.re.frente > 0,
    tela: Object.values(r.rapido).concat(r.drift).every((q) => q.mx < 0.45 && q.my < 0.42), macio: r.drift.solavanco < 30 && N.curva.solavanco < 12 && N.freia.solavanco < 12, zoom: Object.values(r.rapido).every((q) => q.zoom >= 120 && q.zoom <= 145),
    empurrao: E.every((e) => Math.abs(e.max - 14) < 0.5 && e.volta === 0 && e.sobra < 0.05), muitos: r.muitos <= 18, treme: r.treme < 0.05 && r.paredao < 0.05 && r.somLigado };
  const ruim = Object.keys(c).filter((k) => !c[k]); console.log(!ruim.length && !errs.length ? 'OK: câmera\nno errors' : 'FALHOU ' + ruim.join() + ' ' + errs.join('\n')); await b.close(); process.exit(ruim.length ? 1 : 0);
})().catch((e) => { console.log(e); process.exit(1); });
