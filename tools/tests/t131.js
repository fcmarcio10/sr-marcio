// noite: sombra azul (nunca preta nem cinza), luz pinta o chão com a cor dela, nada estoura em branco, um pouco mais escura que antes; dia igual; reflexo da chuva fora dos telhados
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1000, height: 600 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/wrapped.html'); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 90000 });
  await p.click('[data-act="play"]'); await p.waitForFunction(() => Game.carregando === false, null, { timeout: 60000 });
  const r = await p.evaluate(() => {
    window.requestAnimationFrame = () => 0; Events.spawnT = 1e9; Traffic.cars.length = 0; Animals.list.length = 0; const o = {};
    const cena = (x, y, t, wet) => {
      Profile.time = t; Weather.rain = Weather.wet = wet || 0; Dia.update(); player.place(x, y, 0); Cam.city = undefined; for (let i = 0; i < 80; i++) updateCamera(0.1); Dia.nevoa = 0; forceGround = true; for (let i = 0; i < 12; i++) render();
      const d = ctx.getImageData(0, 0, canvas.width, canvas.height).data, N = d.length / 4; let R = 0, G = 0, B = 0, br = 0, pr = 0; for (let i = 0; i < d.length; i += 4) { R += d[i]; G += d[i + 1]; B += d[i + 2]; const l = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; if (l > 245) br++; if (l < 6) pr++; }
      return { r: R / N, g: G / N, b: B / N, luz: +((0.3 * R + 0.59 * G + 0.11 * B) / N).toFixed(1), branco: +(br / N * 100).toFixed(2), preto: +(pr / N * 100).toFixed(1) };
    };
    const L = [['centro', 2000, 1585, 1380], ['favela', 1500, 8100, 1380], ['roca', 6900, 4218, 1380], ['rodovia', 800, 6221, 1380], ['dia', 2000, 1585, 720]];
    for (const m of [false, true]) { AJUSTE.noite.multiplica = m; const q = o[m ? 'agora' : 'antes'] = {}; for (const [n, x, y, t] of L) q[n] = cena(x, y, t); }
    // poste âmbar deixa o chão mais quente que um branco
    const pos = (col) => World.lights.find((l) => l.lamp && l.col === col && regionKeyAt(l.x, l.y) === 'centro'); const cor = (l) => { cena(l.x, l.y, 1380); const g = lctx.getImageData(Math.round(lightCanvas.width / 2 + (l.x - Cam.x) * Cam.zoom * LS), Math.round(lightCanvas.height / 2 + (l.y - Cam.y) * Cam.zoom * LS), 1, 1).data; return [g[0], g[1], g[2]]; };
    if (World.lights) { const a = pos('sodium') || pos('warm'), w = pos('white'); o.ambar = a && cor(a); o.branca = w && cor(w); }
    cena(2000, 1585, 1380, 1); o.telhados = _lq.filter((l) => l.telhado).length;
    Settings.quality = 'baixa'; resize(); o.baixa = cena(2000, 1585, 1380); Settings.quality = 'ultra'; resize(); o.ultra = cena(2000, 1585, 1380); return o;
  });
  const { antes: A, agora: N } = r; for (const k in A) console.log(k, 'antes', JSON.stringify(A[k]), 'agora', JSON.stringify(N[k])); console.log('ambar', r.ambar, 'branca', r.branca, 'telhados', r.telhados, 'baixa', r.baixa.luz, 'ultra', r.ultra.luz);
  const c = {}; for (const k of ['centro', 'favela', 'roca', 'rodovia']) { c[k + ' escura'] = N[k].luz < A[k].luz && N[k].luz > A[k].luz * 0.7; c[k + ' sem preto'] = N[k].preto < 1; c[k + ' sem estourar'] = N[k].branco <= A[k].branco; } c['azul'] = N.roca.b > N.roca.r * 1.3; c['dia'] = Math.abs(N.dia.luz - A.dia.luz) < 8;
  c['cor da luz'] = !r.ambar || !r.branca || r.ambar[0] - r.ambar[2] > r.branca[0] - r.branca[2] + 40; c['telhado'] = r.telhados > 0; c['baixa'] = r.baixa.luz > 20;
  const ruim = Object.keys(c).filter((k) => !c[k]); console.log(!ruim.length && !errs.length ? 'OK: noite\nno errors' : 'FALHOU ' + ruim.join(', ') + ' ' + errs.join('\n')); await b.close(); process.exit(ruim.length ? 1 : 0);
})().catch((e) => { console.log(e); process.exit(1); });
