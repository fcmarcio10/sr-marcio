// t109: colecionáveis (30 panelas, 15 placas), apps Coleção e Recordes em abas e sem texto cortado, prêmio ao completar
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 820 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/wrapped.html');
  await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 90000 });
  await p.click('[data-act="play"]'); await p.waitForTimeout(7500);
  const r = await p.evaluate(() => {
    Profile.tut = 99; Events.spawnT = 1e9; VoicePlayer.stop(); Screens.closeAll();
    const regs = new Set(Colecao.panelas.map((q) => q.reg));
    const naRua = Colecao.panelas.concat(Colecao.placas).filter((q) => { const g = groundAt(q.x, q.y); return g === SF.ROAD || g === SF.DIRT || g === SF.WATER || areaBlocked(q.x - 3, q.y - 3, q.x + 3, q.y + 3); }).length;
    // pega uma panela passando por cima
    const q = Colecao.panelas[0], m0 = Profile.money; player.place(q.x, q.y, 0); Colecao.t = 0; Colecao.update(0.016);
    const pegou = !!Profile.col.p[0];
    // completa as panelas: prêmio
    for (const x of Colecao.panelas) Profile.col.p[x.id] = '20:00'; Colecao.premio('p');
    return { panelas: Colecao.panelas.length, placas: Colecao.placas.length, bairros: regs.size, naRua, pegou, ganhou: Profile.money - m0 };
  });
  await p.waitForTimeout(1500);
  const premio = await p.evaluate(() => Profile.money);
  // app Coleção: duas abas, nada de Câmera, nenhum texto cortado; salvamento antigo com fotos não atrapalha
  await p.evaluate(() => { Profile.col.f = { praca: '20:00' }; Profile.col.s[2] = '20:00'; });
  await p.keyboard.press('KeyQ'); await p.waitForTimeout(300);
  const cam = await p.$$eval('#phone-body [data-app="camera"]', (L) => L.length);
  const cortado = () => p.evaluate(() => [...document.querySelectorAll('#phone-body *')].filter((e) => !e.children.length && e.clientWidth && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
  await p.click('#phone-nav-home'); await p.waitForTimeout(200);
  await (await p.$('.phone')).screenshot({ path: 'cel_home.png' });
  await p.click('#phone-body [data-app="colecao"]'); await p.waitForTimeout(300);
  await (await p.$('.phone')).screenshot({ path: 'cel_colecao.png' });
  const A = await p.evaluate(() => [document.querySelector('.col-topo b').textContent, document.querySelectorAll('.li-gr').length]), ruim = await cortado();
  await p.click('[data-coltab="s"]'); await p.waitForTimeout(200);
  const B = await p.evaluate(() => [document.querySelector('.col-topo b').textContent, document.querySelectorAll('.placa-gr').length]); ruim.push(...await cortado());
  await p.click('#phone-nav-home'); await p.click('#phone-body [data-app="recordes"]'); await p.waitForTimeout(200);
  const Rr = []; for (const k of ['p', 'r']) { await p.click(`[data-rectab="${k}"]`); await p.waitForTimeout(200); Rr.push(await p.evaluate(() => [document.querySelectorAll('.rc-card').length, document.querySelectorAll('.li-gr.eu').length])); ruim.push(...await cortado()); }
  const nr = await p.evaluate(() => [World.races.length, World.rachas.length]);
  console.log(JSON.stringify({ r, premioDepois: premio, cam, A, B, Rr, ruim }));
  const ok = r.panelas === 30 && r.placas === 15 && r.bairros >= 10 && r.naRua === 0 && r.pegou && !cam && A[0].startsWith('30') && A[1] === r.bairros && B[0].startsWith('1') && B[1] === 2 && Rr[0].join() === nr[0] + ',' + nr[0] && Rr[1].join() === nr[1] + ',' + nr[1] && !ruim.length;
  console.log(ok ? 'OK: colecionáveis' : 'FALHOU');
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
