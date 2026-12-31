// freio de mão com drift: solta a traseira sem matar a velocidade, segura de lado, endireita ao soltar, nunca roda sozinho; em linha reta freia como antes
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/wrapped.html'); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 90000 });
  await p.click('[data-act="play"]'); await p.waitForFunction(() => Game.carregando === false, null, { timeout: 60000 });
  const r = await p.evaluate(() => {
    window.requestAnimationFrame = () => 0; Traffic.cars.length = 0; Weather.rain = Weather.wet = 0; Events.spawnT = 1e9; World.bumps.length = 0; World.buracos.length = 0; const D = 1 / 120, G = 57.3;
    let chao = SF.ROAD; groundAt = () => chao; const I = (a) => Object.assign({ thr: false, brk: false, steer: 0, hb: false }, a);
    const novo = (id, v) => { player.setCar(id); player.collide = () => 0; player.collideDynamic = () => 0; player.place(3000, 4000, 0); player.vx = v / 0.3; player.thr = player.pe = player.drift = player.launchT = 0; player.prevThr = 1; Profile.fuel = 100; Profile.damage = 0; };
    const ang = () => -Math.atan2(-player.vx * Math.sin(player.a) + player.vy * Math.cos(player.a), player.vx * Math.cos(player.a) + player.vy * Math.sin(player.a)) * G;
    const vai = (o, s) => { let mx = 0, mn = 999; for (let i = 0; i < s * 120; i++) { player.update(D, I(o)); player.x = 3000; player.y = 4000; const q = player.speed > 60 ? ang() : 0; mx = Math.max(mx, Math.abs(q)); mn = Math.min(mn, Math.abs(q)); } return [mx, mn]; };
    const manobra = (id, v, sup, wet) => {
      chao = sup; Weather.wet = wet || 0; novo(id, v); vai({ thr: true, steer: 1, hb: true }, 0.35); const a1 = ang(), v1 = player.speed * 0.3, r1 = player.a * G;
      vai({ thr: true, steer: 1 }, 0.6); const a0 = player.a; const m = vai({ thr: true, steer: 1 }, 1.2); const v2 = player.speed * 0.3, giro = (player.a - a0) * G / 1.2, a2 = ang();
      let t = 0; while (Math.abs(ang()) > 4 && t < 3) { player.update(D, I({ thr: true })); player.x = 3000; player.y = 4000; t += D; }
      const fim = player.a; vai({ thr: true }, 1); return { puxou: +a1.toFixed(0), segura: +a2.toFixed(0), min: +m[1].toFixed(0), max: +m[0].toFixed(0), kmh: [v, Math.round(v1), Math.round(v2)], grausPorS: Math.round(giro), endireitaEm: +t.toFixed(2), sobra: +((player.a - fim) * G).toFixed(1) };
    };
    const o = { asfalto60: manobra('pampeiro', 60, SF.ROAD), asfalto90: manobra('pampeiro', 90, SF.ROAD), asfalto120: manobra('pampeiro', 120, SF.ROAD), chuva90: manobra('pampeiro', 90, SF.ROAD, 1), terra80: manobra('pampeiro', 80, SF.DIRT), lama70: manobra('pampeiro', 70, SF.DIRT, 1) };
    o.carros = {}; for (const c of CARS) o.carros[c.id] = manobra(c.id, 90, SF.ROAD);
    chao = SF.ROAD; Weather.wet = 0;
    // esquerda é o espelho da direita
    novo('pampeiro', 90); vai({ thr: true, steer: -1, hb: true }, 0.35); vai({ thr: true, steer: -1 }, 1); o.esquerda = +ang().toFixed(0);
    // volante contra endireita mais depressa que solto
    const sai = (st) => { novo('pampeiro', 90); vai({ thr: true, steer: 1, hb: true }, 0.35); vai({ thr: true, steer: 1 }, 0.8); let t = 0; while (ang() > 4 && t < 3) { player.update(D, I({ thr: true, steer: st })); player.x = 3000; player.y = 4000; t += D; } return +t.toFixed(2); };
    o.solto = sai(0); o.contra = sai(-1);
    // linha reta: igual ao de antes
    const reto = (lig) => { AJUSTE.drift.ligado = lig; novo('pampeiro', 100); let t = 0; while (player.speed > 2 && t < 5) { player.update(D, I({ hb: true })); player.x = 3000; t += D; } return +t.toFixed(2); };
    o.retoAntes = reto(false); o.retoAgora = reto(true);
    // segurando o freio de mão e virando: não passa do limite, para no fim
    novo('pampeiro', 100); const m = vai({ steer: 1, hb: true }, 6); o.segurou = { max: +m[0].toFixed(0), giro: Math.round(player.a * G), vel: Math.round(player.speed * 0.3) };
    // curva normal sem freio de mão não entra em drift
    novo('pampeiro', 110); vai({ thr: true, steer: 1 }, 2); o.semFreio = player.dr;
    return o;
  });
  for (const [k, v] of Object.entries(r)) if (k !== 'carros') console.log(k, JSON.stringify(v)); for (const [k, v] of Object.entries(r.carros)) console.log('  ', k, JSON.stringify(v));
  let ok = r.semFreio === 0 && r.retoAntes === r.retoAgora && r.contra < r.solto && Math.abs(r.esquerda + r.asfalto90.segura) < 4 && r.segurou.max < 80 && r.segurou.vel < 12;
  for (const q of [r.asfalto60, r.asfalto90, r.asfalto120, r.chuva90, r.terra80, r.lama70, ...Object.values(r.carros)]) { const bom = q.max < 70 && q.min > 20 && q.endireitaEm < 1.1 && Math.abs(q.sobra) < 12 && q.kmh[1] > q.kmh[0] * 0.65 && q.kmh[2] <= Math.max(q.kmh[0], 66) * 1.08; if (!bom) console.log('<<', JSON.stringify(q)); ok = ok && bom; }
  console.log(ok && !errs.length ? 'OK: freio de mão com drift\nno errors' : 'FALHOU ' + errs.join('\n')); await b.close(); process.exit(ok ? 0 : 1);
})().catch((e) => { console.log(e); process.exit(1); });
