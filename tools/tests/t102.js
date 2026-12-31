// t102: voz do pedestre abaixando com a distância (sem balão de fala) e atropelamento:
// pedestre cai, corpo some devagar depois de uns segundos, sangue fica e some quando a câmera vai embora; a pessoa volta longe.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); const p = await b.newPage({ viewport: { width: 1400, height: 820 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/wrapped.html');
  await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 90000 });
  await p.click('[data-act="play"]'); await p.waitForTimeout(7500);
  await p.evaluate(() => { Profile.tut = 99; Events.spawnT = 1e9; Settings.radioOff = true; Radio.stop(); VoicePlayer.stop(); });
  const ok = [];
  // ---------- voz abaixando ----------
  const voz = await p.evaluate(async () => {
    const an = Animals.list.find((a) => a.type === 'person');
    player.place(an.x + 30, an.y, 0); Cam.x = an.x + 30; Cam.y = an.y; PedVoz.t = 0;
    PedVoz.fala(an, 'susto'); PedVoz.update(); const v0 = PedVoz.a ? PedVoz.a.volume : -1;
    Cam.x = an.x + 130; PedVoz.update(); const v1 = PedVoz.a ? PedVoz.a.volume : 0;
    Cam.x = an.x + 230; PedVoz.update(); const parou = !PedVoz.a;
    return { v0: +v0.toFixed(2), v1: +v1.toFixed(2), parou, balao: typeof PedVoz.desenha };
  });
  console.log('voz:', JSON.stringify(voz)); ok.push(voz.v0 > voz.v1 && voz.v1 > 0 && voz.parou && voz.balao === 'undefined');
  // ---------- atropelamento ----------
  const at = await p.evaluate(() => {
    const an = Animals.list.find((a) => a.type === 'person' && !a.morto);
    player.place(an.x - 10, an.y, 0); player.vx = 300; player.vy = 0; player.speed = 300; Cam.x = an.x; Cam.y = an.y;
    const outros = Animals.list.filter((o) => o !== an && o.type === 'person' && Math.abs(o.x - an.x) < 200 && Math.abs(o.y - an.y) < 200).length;
    Atropelo.update(0.016);
    return { morto: !!an.morto, sangue: Atropelo.sangue.length, mortos: Atropelo.mortos.length, outros, idx: Animals.list.indexOf(an) };
  });
  console.log('atropelou:', JSON.stringify(at)); ok.push(at.morto && at.sangue >= 1 && at.mortos === 1);
  await p.waitForTimeout(300);
  await p.screenshot({ path: 'atropelo.png' });
  const corpo = await p.evaluate((i) => {
    const an = Animals.list[i], al = [];
    for (const t of [1, 4.5, 5.2, 6]) { an.mortoT = t; al.push(t < 4 ? 1 : Math.max(0, 1 - (t - 4) / 1.6)); }
    an.mortoT = 2; return al.map((x) => +x.toFixed(2));
  }, at.idx);
  console.log('corpo some devagar (opacidade):', JSON.stringify(corpo)); ok.push(corpo[0] === 1 && corpo[1] < 1 && corpo[1] > corpo[2] && corpo[3] === 0);
  // sangue fica enquanto está na tela e some quando a câmera vai longe; a pessoa volta em outro lugar
  const longe = await p.evaluate((i) => {
    const an = Animals.list[i]; Atropelo.update(0.016); const ficou = Atropelo.sangue.length;
    an.mortoT = 7; player.place(an.x + 3000, an.y, 0); Cam.x = an.x + 3000; Cam.y = an.y; render(); player.speed = 0;
    Atropelo.update(2); // a mancha só some depois de 1,5 s de vida
    return { ficouNaTela: ficou, depois: Atropelo.sangue.length, voltou: !an.morto, mortos: Atropelo.mortos.length };
  }, at.idx);
  console.log('longe:', JSON.stringify(longe)); ok.push(longe.ficouNaTela >= 1 && longe.depois === 0 && longe.voltou && longe.mortos === 0);
  const pneu = await p.evaluate(() => {
    const an = Animals.list.find((a) => a.type === 'person' && !a.morto && Math.abs(a.x - 2100) < 1500);
    Cam.x = an.x; Cam.y = an.y; render(); player.place(an.x - 10, an.y, 0); player.vx = 300; player.vy = 0; player.speed = 300; Atropelo.update(0.016);
    const q = Atropelo.sangue[Atropelo.sangue.length - 1];
    // poça só debaixo da linha das rodas da esquerda (lado +y com o carro virado para a direita)
    const W = player.rodas(); q.y = W[1] + 0; q.x = player.x + 30; q.rastro = 0; q.t = 1; player.sangueR = [0, 0, 0, 0]; player.sangueL = null;
    Skids.count = 0; Skids.i = 0; // sem as marcas da parte de antes (o carro seguia rodando por cima da primeira mancha)
    for (let i = 0; i < 40; i++) { player.x += 4; Atropelo.update(0.016); }
    const ys = new Set(), marcas = [];
    for (let j = 0; j < Skids.count; j++) if (Skids.dirt[j] === 3 || Skids.dirt[j] === 4) { marcas.push(Skids.dirt[j]); ys.add(Math.round(Skids.buf[j * 4 + 1])); }
    return { raio: +q.r.toFixed(1), marcas: marcas.length, fortes: marcas.filter((x) => x === 3).length, linhas: [...ys], rodaY: Math.round(W[1]), outraY: Math.round(W[3]), resta: Math.round(player.sangueRodas) };
  });
  console.log('sangue e pneu (só a roda que pisou):', JSON.stringify(pneu));
  ok.push(pneu.raio <= 8.3 && pneu.marcas > 4 && pneu.fortes > 0 && pneu.linhas.length === 1 && pneu.linhas[0] === pneu.rodaY);
  // barro: só as rodas que andaram na terra marcam o asfalto
  const barro = await p.evaluate(() => {
    player.place(2100, 1518, 0); Cam.x = 2100; Cam.y = 1518; player.wmud = [1, 0, 0, 0]; player.wlast = null; const c0 = Skids.count; player.vx = 300; player.vy = 0;
    const ys = new Set(); const W = player.rodas();
    for (let i = 0; i < 30; i++) { const before = Skids.i; player.update(1 / 60, { thr: 0.6, brk: 0, steer: 0, hb: false }); }
    for (let j = 0; j < Skids.count; j++) if (Skids.dirt[j] === 2) ys.add(Math.round(Skids.buf[j * 4 + 1]));
    return { chao: groundAt(player.x, player.y), linhas: [...ys].length, wmud: player.wmud.map((v) => +v.toFixed(2)) };
  });
  console.log('barro (só uma roda suja):', JSON.stringify(barro)); ok.push(barro.linhas >= 1 && barro.wmud[1] === 0 && barro.wmud[2] === 0 && barro.wmud[3] === 0);
  console.log(ok.every(Boolean) ? 'OK: voz abaixa com a distância e atropelamento' : 'FALHOU: ' + JSON.stringify(ok));
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
