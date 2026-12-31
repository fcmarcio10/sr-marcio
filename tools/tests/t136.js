// pedras e montes: a batida encosta no desenho; plantação não cobre o aterro; materiais PBR (brilho segue a luz, liga/desliga)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1000, height: 640 } }), errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/wrapped.html'); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 90000 });
  await p.click('[data-act="play"]'); await p.waitForFunction(() => Game.carregando === false, null, { timeout: 60000 });
  const R = await p.evaluate(() => {
    window.requestAnimationFrame = () => 0; const F = [], ok = (c, t) => { if (!c) F.push(t); }; let pior = 0;
    ok(Rocha.lista.length === 16, 'são 7 pedras e 9 montes: ' + Rocha.lista.length);
    for (const o of Rocha.lista) for (let i = 0; i < 32; i++) {
      const an = i / 32 * TAU, [bx, by] = Rocha.contorno(o, an), d = Math.hypot(bx, by), ux = bx / d, uy = by / d; let bateu = null;
      for (let s = d + 40; s > 0 && bateu === null; s -= 0.5) { // só as bolinhas da própria pedra contam
        const x = o.x + ux * s, y = o.y + uy * s, r = player.m.W / 2 * 0.98, sp = player.m.L / 2 - player.m.W / 2;
        if (o.cols.some((c) => [-sp, 0, sp].some((k) => Math.hypot(x + ux * k - c.x, y + uy * k - c.y) < r + c.r))) bateu = s - player.m.L / 2 - d;
      }
      ok(bateu !== null, 'pedra sem batida ' + o.x + ',' + o.y); if (bateu !== null) { pior = Math.max(pior, Math.abs(bateu)); }
      const tr = World.tall.find((t) => t.kind === 'tree' && t.col && t.col.tag !== 'none' && Math.hypot(t.x - o.x, t.y - o.y) < o.r * 0.7); ok(!tr, 'árvore dentro da pedra');
    }
    ok(pior < 4, 'batida longe do desenho: ' + pior.toFixed(1));
    // carro de verdade para no monte do aterro
    const m = Rocha.lista.find((o) => o.tipo === 'terra'); player.place(m.x, m.y + 80, -Math.PI / 2); player.vy = -150; for (let i = 0; i < 60; i++) stepPlay(1 / 60); ok(player.y > m.y + 20, 'carro subiu no monte');
    // copa da plantação fora do aterro
    const cc = Relevo.casca(Math.floor(6980 / CHUNK), Math.floor(5110 / CHUNK)), cv = cc && (cc.c || cc.cv || cc); if (cv && cv.getContext) { const K = cv.width / CHUNK, g = cv.getContext('2d'), x = 6980 % CHUNK, y = 5110 % CHUNK, d = g.getImageData(x * K, y * K, 20, 20).data; let s = 0; for (let i = 3; i < d.length; i += 4) s += d[i]; ok(s === 0, 'plantação por cima do aterro'); }
    // brilho: muda de lado com a luz, fosco brilha menos
    const lado = (az, fin) => { const c = Pbr.brilho(VMODELS.compacto, fin || 'lataria', az, 2, 'sol'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let s = 0, w = 0, mx = 0; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const a = d[(y * c.width + x) * 4 + 3]; s += a; w += a * (y - c.height / 2); mx = Math.max(mx, a); } return [w / s, mx]; };
    ok(lado(8)[0] > 1 && lado(24)[0] < -1, 'brilho não segue a luz ' + lado(8)[0] + ' ' + lado(24)[0]); ok(lado(8, 'fosco')[1] < lado(8)[1], 'fosco tão brilhante quanto a pintura');
    player.place(1945, 1610, 0.3); const foto = (t, on) => { AJUSTE.pbr.ligado = on; Profile.time = t; Weather.rain = 0; Weather.wet = 0; Dia.update(); Dia.nevoa = 0; for (let i = 0; i < 40; i++) updateCamera(0.1); render(); const c = document.querySelector('canvas'), q = Math.round(c.width * 0.05); return c.getContext('2d').getImageData(c.width / 2 - q, c.height / 2 - q, q * 2, q * 2).data; };
    Traffic.cars.length = 0;
    for (const t of [540, 1380]) { const A = foto(t, false), B = foto(t, true); let d = 0; for (let i = 0; i < A.length; i++) d += Math.abs(A[i] - B[i]); d /= A.length; ok(d > 0.2, 'brilho não aparece às ' + t / 60 + 'h: ' + d); }
    return { pior, F };
  });
  console.log('maior distância entre batida e desenho:', R.pior.toFixed(1)); for (const f of R.F) console.log('FALHOU', f);
  console.log(errs.concat(R.F).join('\n') || 'no errors'); await b.close();
})();
