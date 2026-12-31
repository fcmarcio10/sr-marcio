// dia: sol igual na tela toda (sem degradê preso na câmera), mais claro que antes sem estourar, sombra azulada que mantém o desenho do chão, sombra comprida cedo e à tarde, céu dourado → rosa → roxo, chuva apaga o sol, farol não suja o chão de dia, noite igual
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1000, height: 600 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/wrapped.html'); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 90000 });
  await p.click('[data-act="play"]'); await p.waitForFunction(() => Game.carregando === false, null, { timeout: 60000 });
  const r = await p.evaluate(() => {
    window.requestAnimationFrame = () => 0; Events.spawnT = 1e9; Traffic.cars.length = 0; Animals.list.length = 0; const o = {}, D = AJUSTE.dia;
    const hora = (t, chuva) => { Profile.time = t; Weather.rain = chuva || 0; Weather.wet = 0; Dia.nevoa = 0; Dia.update(); Dia.nevoa = 0; };
    const cena = (t, chuva) => { hora(t, chuva); player.place(2000, 1585, 0); for (let i = 0; i < 60; i++) updateCamera(0.1); Dia.nevoa = 0; forceGround = true; for (let i = 0; i < 6; i++) render(); const d = ctx.getImageData(0, 0, canvas.width, canvas.height).data, N = d.length / 4; let R = 0, G = 0, B = 0, br = 0; for (let i = 0; i < d.length; i += 4) { R += d[i]; G += d[i + 1]; B += d[i + 2]; if (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2] > 245) br++; } return { cor: [R, G, B].map((v) => Math.round(v / N)), luz: +((0.3 * R + 0.59 * G + 0.11 * B) / N).toFixed(1), branco: +(br / N * 100).toFixed(2) }; };
    for (const m of [false, true]) { D.novo = m; o[m ? 'agora' : 'antes'] = { meio: cena(720), tarde: cena(1050), noite: cena(1380) }; }
    o.chuva = cena(720, 1);
    // sol sozinho sobre um cinza: os quatro cantos e o meio iguais
    const c = document.createElement('canvas'); c.width = 200; c.height = 120; const g = c.getContext('2d'); const pt = (x, y) => [...g.getImageData(x, y, 1, 1).data].slice(0, 3);
    hora(720); g.fillStyle = 'rgb(60,60,60)'; g.fillRect(0, 0, 200, 120); Dia.luzSol(g, 200, 120); o.sol = [pt(2, 2), pt(197, 2), pt(100, 60), pt(2, 117), pt(197, 117)];
    // sombra sobre dois tons de chão: azulada e com os dois tons ainda diferentes
    g.fillStyle = 'rgb(200,200,200)'; g.fillRect(0, 0, 100, 120); g.fillStyle = 'rgb(100,100,100)'; g.fillRect(100, 0, 100, 120); const P = new Path2D(); P.rect(20, 20, 160, 80); sombraFill(g, P, 0.36); o.sombra = [pt(60, 60), pt(140, 60)];
    // peças da sombra que se cruzam não deixam furo claro
    o.furo = [[30, 9], [-30, 9], [30, -9], [-30, -9]].map(([sx, sy]) => { g.fillStyle = 'rgb(200,200,200)'; g.fillRect(0, 0, 200, 120); const Q = new Path2D(); sbSeg(Q, 100, 60, 100 + sx, 60 + sy, 20); sbCirc(Q, 100 + sx, 60 + sy, 14); sbArrasta(Q, sbRet(100, 60, 20, 16, 0.3), sx, sy); sombraFill(g, Q, 0.36); return [0, 0.25, 0.5, 0.75, 1].every((k) => pt(Math.round(100 + sx * k), Math.round(60 + sy * k))[0] < 110); });
    o.comp = [390, 540, 720, 960, 1050].map((t) => { hora(t); Sol.calc(); return +Math.hypot(Sol.dx, Sol.dy).toFixed(2); }); hora(720, 1); Sol.calc(); o.sombraChuva = +Sol.a.toFixed(2);
    o.ceu = [1035, 1090, 1145].map((t) => { hora(t); return Dia.corCeu().map(Math.round); });
    // de dia o farol não muda a camada de luz
    hora(720); player.place(2000, 1585, 0); render(); const y = lightCanvas.height / 2 | 0; o.farol = [...lctx.getImageData(Math.round(lightCanvas.width / 2 + (player.x + 90 - Cam.x) * Cam.zoom * LS), Math.round(lightCanvas.height / 2 + (player.y - Cam.y) * Cam.zoom * LS), 1, 1).data].slice(0, 3);
    return o;
  });
  for (const [k, v] of Object.entries(r)) console.log(k, JSON.stringify(v));
  const { antes: A, agora: N } = r, S = r.sombra, c = { furo: r.furo.every(Boolean), claro: N.meio.luz > A.meio.luz * 1.05 && N.meio.branco < A.meio.branco + 1, igual: r.sol.every((q) => q.every((v, i) => Math.abs(v - r.sol[0][i]) < 2)) && r.sol[0][0] > 65, azul: S[0][2] > S[0][0] * 1.3 && S[0][0] > S[1][0] * 1.7, comprida: r.comp[0] > r.comp[2] * 3 && r.comp[4] > r.comp[2] * 2, chuva: r.chuva.luz < N.meio.luz && r.sombraChuva < 0.3,
    ceu: r.ceu[0][0] > r.ceu[2][0] && r.ceu[0][2] < r.ceu[0][0] && r.ceu[2][2] > r.ceu[2][0], farol: r.farol.every((v) => v > 250), noite: Math.abs(N.noite.luz - A.noite.luz) < 0.5, dourado: N.tarde.cor[0] - N.tarde.cor[2] > N.meio.cor[0] - N.meio.cor[2] };
  const ruim = Object.keys(c).filter((k) => !c[k]); console.log(!ruim.length && !errs.length ? 'OK: dia e sombras\nno errors' : 'FALHOU ' + ruim.join(', ') + ' ' + errs.join('\n')); await b.close(); process.exit(ruim.length ? 1 : 0);
})().catch((e) => { console.log(e); process.exit(1); });
