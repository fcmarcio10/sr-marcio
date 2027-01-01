// t140: lente (borrão de velocidade, desfoque), mato em instâncias, formas dos prédios e rolagem suave. "node t140.js a" (placa) ou "b" (o resto)
const { chromium } = require('playwright');
(async () => {
  const so = process.argv[2] || 'ab', errs = [], ruim = []; const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  const abre = async (gpu) => { const p = await b.newPage({ viewport: { width: 640, height: 400 } }); p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|willReadFrequently|readback|software WebGL/.test(m.text()))) errs.push(m.text()); }); if (gpu) await p.addInitScript(() => { window.__gpu = true; }); await p.goto('file://' + process.cwd() + '/wrapped.html'); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 90000 }); return p; };
  const ve = (c) => { for (const k in c) { console.log(c[k] ? 'ok  ' : 'RUIM', k); if (!c[k]) ruim.push(k); } };
  const joga = async (p) => { await p.click('[data-act="play"]'); await p.waitForFunction(() => Game.carregando === false, null, { timeout: 90000 }); };
  if (so.includes('a')) {
    const p = await abre(true); await joga(p);
    ve(await p.evaluate(() => {
      window.requestAnimationFrame = () => 0; const c = {}, W = canvas.width, H = canvas.height; Events.spawnT = 1e9; Traffic.cars.length = 0; Animals.list.length = 0;
      const vai = (x, y, a) => { Traffic.cars.length = 0; Profile.time = 720; Weather.rain = Weather.wet = 0; Dia.update(); player.place(x, y, a); for (let i = 0; i < 60; i++) updateCamera(0.1); Dia.nevoa = 0; Lente.vx = Lente.vy = 0; forceGround = true; render(); };
      const foto = () => { render(); return ctx.getImageData(0, 0, W, H).data; }, dif = (q, r, f) => { let n = 0, s = 0; for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (f(x, y)) { const i = (y * W + x) * 4; s += Math.abs(q[i] - r[i]) + Math.abs(q[i + 1] - r[i + 1]) + Math.abs(q[i + 2] - r[i + 2]); n++; } return s / n; };
      vai(800, 6221, 0); AJUSTE.gpu.mato = false; const v = (k) => { player.vx = k / 0.3; player.vy = 0; player.speed = k / 0.3; Lente.vx = k / 0.3; Lente.vy = 0; }, g0 = Game.time;
      const parado = foto(), longe = (x, y) => Math.hypot(x - W / 2, y - H / 2) > H * 0.35 && y < H * 0.9; v(130); Settings.borrao = 'nao'; const sem = foto(); Settings.borrao = 'suave'; const leve = foto(); Settings.borrao = 'forte'; const forte = foto(); Settings.borrao = 'suave';
      const s1 = dif(sem, leve, longe), s2 = dif(sem, forte, longe); c['correndo, o lado borra (' + s1.toFixed(1) + ')'] = s1 > 0.8; c['forte borra mais (' + s2.toFixed(1) + ')'] = s2 > s1 * 1.15;
      const z = Cam.zoom * RS, px = W / 2 + (player.x - Cam.x) * z, py = H / 2 + (player.y - Cam.y) * z; c['o carro fica nítido'] = dif(sem, forte, (x, y) => Math.abs(x - px) < 12 * z && Math.abs(y - py) < 4 * z) < 0.5;
      v(30); const dev = foto(); Settings.borrao = 'nao'; c['devagar não borra'] = dif(dev, foto(), () => 1) < 0.2; Settings.borrao = 'suave'; v(0); Lente.f = 0;
      Settings.quality = 'media'; c['no Médio desliga'] = !Gpu.on('borrao') && !Gpu.on('mato') && !Gpu.on('foco'); Settings.quality = 'alta';
      c['dirigindo não desfoca'] = Lente.alvo() === null; Screens.open('screen-settings'); c['tela aberta desfoca'] = !!Lente.alvo(); for (let i = 0; i < 12; i++) { Lente.t = performance.now() / 1000 - 0.1; render(); } c['foco chega'] = Lente.f > 0.8; Screens.closeAll(); Lente.f = 0;
      AJUSTE.gpu.mato = true; vai(6000, 3400, 0); render(); const n = Mato.n, com = foto(); AJUSTE.gpu.mato = false; const d = dif(com, foto(), () => 1); AJUSTE.gpu.mato = true; c['mato aparece (' + n + ' peças, ' + d.toFixed(1) + ')'] = n > 3000 && d > 2;
      let fora = 0, tot = 0; for (const [k, ch] of chunks) { const [a] = Mato.semeia(ch, k % 1000, Math.floor(k / 1000)), e = Mato.semeia(ch, k % 1000, Math.floor(k / 1000))[0]; if (a.length !== e.length || a[0] !== e[0]) fora += 1e6; for (let i = 0; i < a.length; i += 9) { tot++; const s = groundAt(a[i], a[i + 1]); if (s !== SF.GRASS && s !== SF.FIELD) fora++; } } c['capim só na grama e sempre igual (' + tot + ')'] = fora === 0 && tot > 1000;
      c['placa sem erro'] = !Gpu.erro; return c;
    })); await p.close();
  }
  if (so.includes('b')) {
    const p = await abre(false);
    ve(await p.evaluate(() => {
      const c = {}, V = World.buildings.filter((b) => b.vols); c['muitas formas (' + V.length + ')'] = V.length > 200;
      c['partes cabem na construção'] = V.every((b) => b.vols.every((t) => t.x0 >= b.x0 - 0.1 && t.x1 <= b.x1 + 0.1 && t.y0 >= b.y0 - 0.1 && t.y1 <= b.y1 + 0.1 && t.z1 <= b.h + 0.1 && t.h > 3)); c['altura máxima mantida'] = V.every((b) => Math.max(...b.vols.map((t) => t.z1)) >= b.h * 0.99);
      c['loja com letreiro não muda'] = V.every((b) => !b.sign && !b.party && b.empena === undefined); c['telhado de loja sem triângulo preto'] = World.buildings.filter((b) => b.sign && b.roofType === 'hip' && b.style === 'colonial').every((b) => { const r = roofSprite(b), a = r.getContext('2d').getImageData(8, r.height / 2 | 0, 1, 1).data; return a[0] > 60; });
      const ordem = []; const b = V.find((q) => q.vols.length === 2 && !q.vols[1].z0 && Math.abs(q.vols[0].cx - q.vols[1].cx) > 5); Formas.passa(b, 5, 0, (t) => ordem.push(t.cx)); c['pinta a parte de trás primeiro'] = ordem[0] > ordem[1]; return c;
    }));
    await p.click('[data-act="settings"]').catch(() => p.evaluate(() => Screens.open('screen-settings'))); await p.click('[data-tab="video"]');
    ve(await p.evaluate(() => { const r = [...document.querySelectorAll('.set-row')].find((x) => x.querySelector('[data-seg="borrao"]')), s = r.querySelector('span'); r.querySelector('[data-v="nao"]').click(); const ok = Settings.borrao === 'nao'; r.querySelector('[data-v="suave"]').click(); return { 'botão do borrão funciona': ok && Settings.borrao === 'suave', 'nome não corta': s.scrollWidth <= s.clientWidth + 1 }; }));
    await p.evaluate(() => Screens.back()); await joga(p); await p.evaluate(() => { Teclas.fecha(); Garage.sel = Profile.current; Screens.open('screen-garage'); }); await p.waitForFunction(() => document.querySelectorAll('#garage-list .rola').length > 5, null, { timeout: 15000 }).catch(() => 0); await p.waitForTimeout(1300);
    const fora = () => p.evaluate(() => { const L = $('garage-list'), r = L.getBoundingClientRect(); let vis = 0, esc = 0; for (const d of L.querySelectorAll('.gcard')) { const q = d.getBoundingClientRect(), dentro = q.bottom > r.top + 20 && q.top < r.bottom - 30; if (d.classList.contains('rola')) esc++; if (dentro && getComputedStyle(d).opacity < 0.9) vis++; } return { esc, vis, n: L.querySelectorAll('.gcard').length }; });
    const a = await fora(); await p.evaluate(() => { $('garage-list').scrollTop = 500; }); await p.waitForTimeout(1100); const m = await fora(); await p.evaluate(() => { $('garage-list').scrollTop = 1e5; }); await p.waitForTimeout(1300); await p.evaluate(() => { $('garage-list').scrollTop = 1e5; }); await p.waitForTimeout(900); const z = await fora();
    ve({ 'carros de baixo esperam a rolagem': a.esc > 5 && a.vis === 0, 'rolou: apareceram': m.esc < a.esc && m.vis === 0, 'fim da lista: nada invisível': z.vis === 0 });
    ve(await p.evaluate(async () => { Garage.select('besouro'); await new Promise((r) => setTimeout(r, 60)); const L = $('garage-list'), r = L.getBoundingClientRect(); return { 'escolher carro não pisca a lista': [...L.querySelectorAll('.gcard')].every((d) => { const q = d.getBoundingClientRect(); return q.top > r.bottom - 8 || q.bottom < r.top || !d.classList.contains('rola'); }) }; })); await p.close();
  }
  console.log(ruim.length || errs.length ? 'FALHOU ' + JSON.stringify([ruim, errs.slice(0, 4)]) : 'no errors'); await b.close();
})();
