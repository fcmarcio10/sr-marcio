// motor, marchas e freio: velocidade máxima = a original x AJUSTE.motor.velocidade (e +15% nos que não passam de 100), marchas que duram, troca que "respira", freada parecida; metas e tempos acompanham
const { chromium } = require('playwright');
const ANTES = { pampeiro: 125.4, besouro: 117.6, tropeiro: 105.6, escada: 127.5, sertaneja: 133.8, cometa: 152.4 }; // km/h antes da redução (conferência por amostra)
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/wrapped.html'); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 90000 });
  await p.click('[data-act="play"]'); await p.waitForFunction(() => Game.carregando === false, null, { timeout: 60000 });
  const r = await p.evaluate(() => {
    window.requestAnimationFrame = () => 0; Traffic.cars.length = 0; Weather.rain = Weather.wet = 0; Events.spawnT = 1e9; const D = 1 / 120;
    const I = (a) => Object.assign({ thr: false, brk: false, steer: 0, hb: false }, a);
    groundAt = () => SF.ROAD; World.bumps.length = 0; World.buracos.length = 0; const out = [];
    for (const c of CARS) {
      player.setCar(c.id); player.collide = () => 0; player.collideDynamic = () => 0; const st = Object.assign({}, player.st, { max: c.max, acc: c.acc }); player.st = st;
      const ini = (v) => { player.place(3000, 4000, 0); player.vx = v; player.pe = player.peFreio = player.drift = player.launchT = player.prevThr = 0; player.thr = 0; Profile.fuel = 100; Profile.damage = 0; };
      ini(0); const M = {}; let t = 0, t60 = 0, dips = 0, queda = 1, gA = 1, rA = 900, tA = -9, v0 = 0, a0 = 0; while (t < 60) { player.update(D, I({ thr: true })); player.x = 3000; t += D; if (!M[player.gear]) M[player.gear] = t; if (player.gear > gA) { rA = player.rpm; tA = t; } gA = player.gear; if (t - tA < 0.7) queda = Math.min(queda, player.rpm / rA); if (!t60 && player.speed >= 200) t60 = t; const a = player.speed - v0; if (a0 > 0.05 && a < a0 * 0.4) dips++; a0 = a; v0 = player.speed; }
      const max = player.speed * 0.3; ini(Math.min(300, c.max)); const k = player.speed; player.gearAnt = 5; let x = 0; while (player.vf > 1) { player.update(D, I({ brk: true })); x += player.vf * D; player.x = 3000; }
      out.push({ id: c.id, nome: c.name, max: +max.toFixed(1), t60: +t60.toFixed(2), marchas: [2, 3, 4, 5].map((g) => M[g] ? +M[g].toFixed(1) : null), trocas: dips, queda: +queda.toFixed(2), freia: +(x / player.m.L).toFixed(1), de: Math.round(k * 0.3) });
    }
    return { out, v: AJUSTE.motor.velocidade, metas: [META_VEL(150), META_VEL(180)], ouro: World.races.map((q) => +(q.len / q.gold).toFixed(0)), racha: World.rachas.map((q) => +(q.len / q.rivalTime).toFixed(0)) };
  });
  let ok = r.out.length === 20; for (const l of r.out) { const m = l.marchas, d = [m[0], m[1] - m[0], m[2] - m[1], m[3] - m[2]], bom = m.every((x) => x) && m[3] > 8 && m[3] < 16 && d.every((x) => x > 1.3) && l.queda > 0.55 && l.queda < 0.72 /* dá para sentir, mas a troca não derruba o giro: sem 'vrum, vrum, vrum' */ && l.trocas >= 3 && (!ANTES[l.id] || Math.abs(l.max - ANTES[l.id] * r.v * (ANTES[l.id] * r.v <= 100 ? 1.15 : 1)) < 1.5); ok = ok && bom; console.log(l.nome.padEnd(28), String(Math.round(l.max)).padStart(3), 'km/h | 0-60', l.t60, '| entra 2ª,3ª,4ª,5ª em', m.join(' '), '| giro na troca', l.queda, '| freia', l.freia, bom ? '' : '<<'); }
  console.log('metas', r.metas, 'ouro', r.ouro.join(), 'racha', r.racha.join());
  const mx = Math.max(...r.out.map((l) => l.max)); ok = ok && r.metas[1] < mx && r.metas[0] < mx;
  console.log(ok && !errs.length ? 'OK: marchas, velocidade e freio\nno errors' : 'FALHOU ' + errs.join('\n')); await b.close(); process.exit(ok ? 0 : 1);
})().catch((e) => { console.log(e); process.exit(1); });
