// t141: sons gravados de motor, pneu e batida: todas as gravações abrem, cada carro com a família certa, a mistura e o tom acompanham o giro,
// silêncio no carregamento e na pausa, pneu só canta no asfalto escorregando, batida escolhida pela força e volta aos sons antigos com som.ligado = false.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); const p = await b.newPage({ viewport: { width: 700, height: 420 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/wrapped.html');
  await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 90000 });
  const ok = {}; const conf = (n, v, d) => { ok[n] = !!v; console.log((v ? 'ok ' : 'XX ') + n, d === undefined ? '' : JSON.stringify(d)); };
  await p.evaluate(() => { const U = AudioSys.update; window.__q = null; window.__mudo = []; AudioSys.update = function (q) { if (Game.carregando) { U.call(this, q); __mudo.push([!!q.active, Motor.alvo || 0]); return; } U.call(this, window.__q ? Object.assign({}, q, { raspa: false }, window.__q) : q); }; });
  await p.click('[data-act="play"]');
  await p.waitForFunction(() => Game.mode === 'play' && Game.carregando === false, null, { timeout: 60000 });
  conf('silencio_carregando', await p.evaluate(() => __mudo.length > 0 && __mudo.every((m) => !m[0] && m[1] === 0)));
  const nomes = await p.evaluate(() => Object.keys(VOICE_CLIPS).filter((k) => /^(mot|bat|pneu)_/.test(k)));
  await p.waitForFunction((n) => n.every((k) => Ambiente.buf[k]), nomes, { timeout: 30000 }).catch(() => {});
  conf('gravacoes_abrem', await p.evaluate((n) => n.length === 18 && n.every((k) => Ambiente.buf[k]), nomes), nomes.length);
  // emenda: no ponto em que a volta recomeça, o som tem de continuar igual (gravado com a mesma beirada dos dois lados)
  const emenda = await p.evaluate(() => {
    const L = [...Object.values(MOTOR_FAM).flat().map((m) => [m[0], m[2]]), ...Object.entries(SOM_VOLTA)], r = {};
    for (const [k, v] of L) { const B = Ambiente.buf[k], d = B.getChannelData(0), a = Math.round(SOM_A * B.sampleRate), e = Math.round((SOM_A + v) * B.sampleRate), n = Math.round(0.03 * B.sampleRate); let xy = 0, xx = 0, yy = 0; for (let i = 0; i < n; i++) { xy += d[a + i] * d[e + i]; xx += d[a + i] ** 2; yy += d[e + i] ** 2; } r[k] = +(xy / Math.sqrt(xx * yy)).toFixed(2); if (B.duration < SOM_A + v) r[k] = -9; }
    return r;
  });
  conf('emenda_lisa', Object.values(emenda).every((v) => v > 0.85), emenda);
  conf('familias', await p.evaluate(() => CARS.every((c) => Motor.familia(c) === (['gas', 'guincho', 'cacamba', 'bau', 'tanker'].includes(c.id) ? 'diesel' : ['camarote', 'brasa'].includes(c.id) ? 'v8' : 'c4'))));
  const med = (q, ms) => p.evaluate(async ([q, ms]) => { window.__q = q; await new Promise((k) => setTimeout(k, ms)); return { fam: Motor.fam, W: Motor.voz.map((v) => +v.g.gain.value.toFixed(2)), r: Motor.voz.map((v) => +v.s.playbackRate.value.toFixed(2)), out: +Motor.out.gain.value.toFixed(3), ant: +AudioSys.eOut.gain.value.toFixed(4), canta: Motor.laco.pneu_canta ? +Motor.laco.pneu_canta.g.gain.value.toFixed(3) : 0, terra: Motor.laco.pneu_terra ? +Motor.laco.pneu_terra.g.gain.value.toFixed(3) : 0, sint: +AudioSys.sGain.gain.value.toFixed(4) + +AudioSys.gGain.gain.value.toFixed(4) }; }, [q, ms]);
  const base = { active: true, rpm: 900, thr: 0, speed: 0, slip: 0, surfaceRough: 0, paved: true, pitch: 1, cyl: 4, fam: 'c4' };
  const a = await med(base, 900), m = await med({ ...base, rpm: 3500, thr: 0.6, speed: 200 }, 900), h = await med({ ...base, rpm: 6000, thr: 1, speed: 400 }, 900);
  conf('marcha_lenta', a.W[0] > 0.95 && a.W[2] < 0.05 && a.ant < 0.002, a); conf('giro_medio', m.W[1] > 0.95, m); conf('giro_alto', h.W[2] > 0.95 && h.out > a.out * 1.3, h);
  conf('tom_certo', Math.abs(a.r[0] - 900 / 855) < 0.05 && Math.abs(h.r[2] - 6000 / 5970) < 0.05);
  const v8 = await med({ ...base, fam: 'v8', cyl: 6, pitch: 0.72, rpm: 5500, thr: 1 }, 1000), di = await med({ ...base, fam: 'diesel', cyl: 6, pitch: 0.55, rpm: 5000, thr: 1 }, 1000);
  conf('v8', v8.fam === 'v8' && v8.W[2] > 0.95, v8); conf('caminhao', di.fam === 'diesel' && di.W.length === 2 && di.W[1] > 0.95 && di.r[1] < 1.1, di);
  const reta = await med({ ...base, speed: 400, slip: 0.2 }, 700), drift = await med({ ...base, speed: 300, slip: 1 }, 700), roca = await med({ ...base, speed: 300, slip: 1, paved: false, surfaceRough: 1 }, 1100);
  conf('pneu', reta.canta < 0.01 && drift.canta > 0.08 && roca.canta < 0.02 && roca.terra > 0.04 && drift.sint < 0.01 && roca.sint < 0.01, { reta: reta.canta, drift: drift.canta, roca: [roca.canta, roca.terra] });
  const par = await med({ ...base, active: false, slip: 1, speed: 300 }, 900); conf('parado_mudo', par.out < 0.003 && par.canta < 0.003, par);
  const bat = await p.evaluate(() => { const q = (f) => { Motor.n = {}; f(); return Object.keys(Motor.n).join(); }; return [q(() => AudioSys.crash(0.2)), q(() => AudioSys.crash(0.5)), q(() => AudioSys.crash(0.5)), q(() => AudioSys.crash(1)), q(() => AudioSys.breakSnd('wood', 0.5)), q(() => AudioSys.breakSnd('lamp', 0.5)), q(() => AudioSys.breakSnd('plastic', 0.5))]; });
  conf('batidas', bat[0] === 'bat_leve' && bat[1] !== bat[2] && /^bat_media/.test(bat[1]) && /^bat_media/.test(bat[2]) && bat[3] === 'bat_forte' && bat[4] === 'bat_madeira' && bat[5] === 'bat_metal' && bat[6] === '', bat);
  // dirigindo de verdade: acelera e o giro muda a mistura sozinho
  const real = await p.evaluate(async () => { window.__q = null; Profile.tut = 99; Events.spawnT = 1e9; const e = new KeyboardEvent('keydown', { code: 'ArrowUp', key: 'ArrowUp' }); const s = []; window.dispatchEvent(e); for (let i = 0; i < 12; i++) { await new Promise((k) => setTimeout(k, 250)); s.push([Math.round(player.rpm), Motor.pesoAgora.map((v) => +v.toFixed(1)).join('/')]); } window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowUp', key: 'ArrowUp' })); return s; });
  conf('dirigindo', new Set(real.map((s) => s[1])).size >= 3, real);
  const vol = await p.evaluate(async () => { AJUSTE.som.ligado = false; window.__q = { active: true, rpm: 3000, thr: 1, speed: 300, slip: 1, paved: true, surfaceRough: 0 }; await new Promise((k) => setTimeout(k, 900)); const r = [Motor.out.gain.value, AudioSys.eOut.gain.value, AudioSys.sGain.gain.value]; AJUSTE.som.ligado = true; return r.map((v) => +v.toFixed(3)); });
  conf('volta_ao_antigo', vol[0] < 0.005 && vol[1] > 0.1 && vol[2] > 0.05, vol);
  const ruins = Object.keys(ok).filter((k) => !ok[k]); if (errs.length) console.log('ERROS', errs);
  console.log(ruins.length || errs.length ? 'FALHOU ' + ruins.join(', ') : 'no errors'); await b.close(); process.exit(ruins.length || errs.length ? 1 : 0);
})();
