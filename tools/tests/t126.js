// batidas com peso: cada força é diferente, raspar segue, forte para e gira, pausa curtinha, câmera sem tremer, carro batido escorrega e depois endireita
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/wrapped.html'); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 90000 });
  await p.click('[data-act="play"]'); await p.waitForFunction(() => Game.carregando === false, null, { timeout: 60000 });
  const r = await p.evaluate(() => {
    window.requestAnimationFrame = () => 0; Events.spawnT = 1e9; VoicePlayer.stop(); const o = {};
    const W = addRectCol(900, 6140, 2000, 6150, 'bld'), D = 1 / 120, I = (a) => Object.assign({ thr: false, brk: false, steer: 0, hb: false }, a);
    // ang = inclinação do carro em relação a "de frente"
    const bate = (kmh, graus, thr) => {
      const a = -Math.PI / 2 + graus / 57.3, v = kmh / 0.3; Traffic.cars.length = 0; Profile.damage = 0; Profile.zones = { f: 0, r: 0, l: 0, rt: 0 }; Pancada.t = Pancada.volta = 0;
      player.place(1550, 6205, a); player.vx = Math.cos(a) * v; player.vy = Math.sin(a) * v; player.spin = player.tonto = player.impactCd = 0; Cam.kx = Cam.ky = Cam.kvx = Cam.kvy = 0;
      let raspou = null, hit = null, n = 0, vmin = 9e9, volta = 0;
      let ant = 0, perdeu = 0; while (n++ < 240) { if (raspou === null) ant = player.speed * 0.3; player.update(D, I({ thr })); if (!hit && player.impactCd > 0) hit = { pausa: +Pancada.t.toFixed(3), empurrao: +(Math.hypot(Cam.kvx, Cam.kvy) / (AJUSTE.camera.mola * Math.E)).toFixed(1), tremida: Cam.shake || 0 }; if (raspou === null && player.vy > -1) { raspou = Math.round(player.speed * 0.3); perdeu = Math.round(ant - raspou); } if (hit) { volta = Math.min(volta, -player.vy); vmin = Math.min(vmin, player.speed); if (hit.n === undefined) { hit.n = n; hit.logo = Math.round(player.speed * 0.3); } } }
      return Object.assign(hit || {}, { depois: raspou, perdeu, volta: +(-volta * 0.3).toFixed(1), giro: Math.round((player.a - a) * 57.3), dano: Math.round(Profile.damage) });
    };
    o.frente = {}; for (const k of [40, 80, 120]) o.frente[k] = bate(k, 25, false);
    o.raspa = bate(80, 78, false); o.raspaForte = bate(120, 70, false);
    W.dead = true;
    // carro do trânsito pego de lado: escorrega, fica torto e endireita andando
    Traffic.cars.length = 0; const e = World.edges.find((q) => q.h && q.a.y === 6200 && q.len > 500 && !q.bridge), c = new AICar(e, 1, 0, e.len * 0.4, 'hatch'); Traffic.cars.push(c);
    c.v = 0; c.pose(); const y0 = c.y; player.place(c.x + 14, c.y - 60, Math.PI / 2); player.vx = 0; player.vy = 260; player.impactCd = 0;
    let des = 0, yaw = 0; for (let i = 0; i < 180; i++) { player.update(D, I({})); c.update(D, Game.time += D); des = Math.max(des, Math.abs(c.y - y0)); yaw = Math.max(yaw, Math.abs(c.yaw || 0)); }
    player.place(500, 500, 0); for (let i = 0; i < 1200; i++) c.update(D, Game.time += D);
    o.outro = { escorregou: +des.toFixed(1), girouGraus: +(yaw * 57.3).toFixed(1), tortoDepois: +((c.yaw || 0) * 57.3).toFixed(2), foraDaFaixa: +Math.hypot(c.ox, c.oy).toFixed(1) };
    // duração da pausa no relógio: 120 km/h
    Traffic.cars.length = 0; Pancada.t = Pancada.volta = 0; Pancada.bate(1); let perdido = 0; for (let i = 0; i < 60; i++) perdido += (1 - Pancada.ritmo(1 / 60)) / 60; o.pausaTotal = +perdido.toFixed(3);
    return o;
  });
  console.log(JSON.stringify(r, null, 1));
  const F = r.frente, ok = F[40].pausa < F[80].pausa && F[80].pausa < F[120].pausa && F[120].tremida === 0 && F[40].empurrao < F[120].empurrao && Math.abs(F[120].giro) > Math.abs(F[40].giro) && r.raspa.perdeu < 10 && r.raspaForte.perdeu < 25 && r.outro.escorregou > 6 && r.outro.girouGraus > 1 && Math.abs(r.outro.tortoDepois) < 0.5 && r.pausaTotal < 0.2;
  console.log(ok && !errs.length ? 'OK: batidas com peso\nno errors' : 'FALHOU ' + errs.join('\n')); await b.close(); process.exit(ok ? 0 : 1);
})().catch((e) => { console.log(e); process.exit(1); });
