// t146: fios caindo com o poste (presos nas pontas, comprimento, chão, descanso), bandeirinhas livres, telhado sem nada em cima de nada, caixa d'água com altura
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1000, height: 640 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/wrapped.html');
  await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 90000 });
  await p.click('[data-act="play"]'); await p.waitForFunction(() => Game.carregando === false && Game.state === 'playing', null, { timeout: 60000 });
  const r = await p.evaluate(() => {
    window.requestAnimationFrame = () => 0; Profile.tut = 99; Events.spawnT = 1e9; const R = {};
    const fios = World.tall.filter((t) => t.kind === 'fio'), F = World.tall.filter((t) => t.kind === 'flags' && !t.removed), q = [];
    R.soltos = fios.filter((f) => f.x1 !== f.a.x || f.y2 !== f.b.y).length; R.fios = fios.length; R.flags = F.length;
    R.tapadas = F.filter((f) => !Bandeiras.livre(rendGrid.query(Math.min(f.x1, f.x2) - 120, Math.min(f.y1, f.y2) - 120, Math.max(f.x1, f.x2) + 120, Math.max(f.y1, f.y2) + 120, q), f.x1, f.y1, f.x2, f.y2)).length;
    // telhados: caixas dentro da laje e longe da placa, do painel e entre si
    let cx = 0, ruim = 0;
    for (const b0 of World.buildings) for (const t of b0.vols || [b0]) {
      roofSprite(t); const w = t.x1 - t.x0, h = t.y1 - t.y0;
      for (const c of t.caixas) { cx++; if (c.x - c.r < 0 || c.y - c.r < 0 || c.x + c.r > w || c.y + c.r > h) ruim++; for (const d of t.caixas) if (d !== c && Math.hypot(d.x - c.x, d.y - c.y) < c.r + d.r) ruim++;
        if (t === b0 && t.topo) { const T = topoGeo(t); if (Math.abs(c.x - T.cx + t.x0) < T.W / 2 + c.r && Math.abs(c.y - T.cy + t.y0) < T.H / 2 + c.r) ruim++; } }
      t.roof = null;
    }
    R.caixas = cx; R.caixasRuins = ruim;
    // derruba postes em 8 direções e confere o fio
    const P = World.tall.filter((t) => t.kind === 'lamp' && t.fios && t.fios.length === 2); R.casos = [];
    for (let k = 0; k < 8; k++) {
      const l = P[Math.floor(P.length * (k + 0.5) / 8)], c = []; if (l.down !== undefined) continue; player.place(l.x, l.y + 400, 0); player.vx = player.vy = 0; Cam.x = l.x; Cam.y = l.y; render();
      const antes = l.fios.map((s) => Fios.corda(s, 0).n[7].slice(0, 3)); colGrid.query(l.x - 5, l.y - 5, l.x + 5, l.y + 5, c);
      breakObject(c.find((x) => x.brk && x.brk.obj === l), Math.cos(k * 0.785) * 200, Math.sin(k * 0.785) * 200, 200, l.x, l.y);
      let pulo = 0, longe = 0, estica = 0; l.fios.forEach((s, i) => { pulo = Math.max(pulo, Math.hypot(...[0, 1, 2].map((j) => s.sim.W[0].n[7][j] - antes[i][j]))); });
      for (let i = 0; i < 1300; i++) { Game.time += 1 / 120; Fios.update(1 / 120); if (i % 100 === 0) render(); }
      let solto = 0, acima = 0, baixa = 0, meio = 0, tipo = [], dorme = true, nan = false, preso = 0;
      for (const s of l.fios) { dorme = dorme && s.sim.dorme; for (const w of s.sim.W) { const n = w.n; meio = Math.max(meio, n[7][2]); // nada parado no ar: preso nas duas pontas fica na reta entre elas ou abaixo; arrebentado, o meio está no chão
        const A0 = w.a ? n[0][2] : 0, B0 = w.b ? n[n.length - 1][2] : 0; if (!(w.a && w.b)) solto = Math.max(solto, n[7][2]); else for (let i = 0; i < n.length; i++) acima = Math.max(acima, n[i][2] - lerp(A0, B0, i / (n.length - 1)));
        baixa = Math.max(baixa, Math.min(w.a ? A0 : n[0][2], w.b ? B0 : n[n.length - 1][2])); tipo.push(+!!w.a + +!!w.b);
        for (let i = 0; i < n.length; i++) { if (!n[i].every(isFinite)) nan = true; if (i) estica = Math.max(estica, Math.hypot(n[i][0] - n[i - 1][0], n[i][1] - n[i - 1][1], n[i][2] - n[i - 1][2]) / w.seg); longe = Math.max(longe, Bandeiras.dist(n[i][0], n[i][1], s.x1, s.y1, s.x2, s.y2)); }
        for (const [e, i] of [['a', 0], ['b', n.length - 1]]) if (w[e]) { const t = Fios.ponta(s[e], w.w); preso = Math.max(preso, Math.hypot(n[i][0] - t[0], n[i][1] - t[1], n[i][2] - t[2])); } } }
      R.casos.push({ solto: +solto.toFixed(1), acima: +acima.toFixed(1), baixa: +baixa.toFixed(1), pontas: tipo.join(''), pulo: +pulo.toFixed(2), meio: +meio.toFixed(1), estica: +estica.toFixed(2), longe: Math.round(longe), preso: +preso.toFixed(2), dorme, nan });
    }
    // o carro passando por cima arrasta o fio
    const s = P.find((l) => l.down !== undefined).fios[0], n = s.sim.W[0].n.find((v) => v[2] < 1), x0 = n[0]; player.x = n[0]; player.y = n[1]; player.vx = 300; player.vy = 0; Object.defineProperty(player, 'speed', { value: 300, configurable: true, writable: true });
    for (let i = 0; i < 10; i++) Fios.update(1 / 120); R.arrasta = +(n[0] - x0).toFixed(1);
    return R;
  });
  console.log(JSON.stringify(r));
  const ok = r.fios > 200 && !r.soltos && !r.tapadas && r.flags > 55 && r.caixas > 200 && !r.caixasRuins && r.casos.length >= 7 && r.casos.every((c) => c.pulo < 0.1 && c.solto < 2 && c.acima < 2 && c.baixa < 2 && c.estica < 1.15 && c.longe < 110 && c.preso < 0.1 && c.dorme && !c.nan) && r.arrasta > 0.5;
  console.log(ok && !errs.length ? 'OK: fios, bandeirinhas e telhados' : 'FALHOU'); console.log(errs.join('\n') || 'no errors'); await b.close();
})();
