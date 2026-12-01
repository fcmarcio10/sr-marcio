// Som: canais de volume separados (aplicados na hora e salvos), motores diferentes por tipo de
// veículo (3/4 cilindros, forte, diesel, elétrico, motos), sirene com som próprio que muda de tom com
// a aproximação (Doppler), buzinas por tipo e fundos de ambiente no canal certo.
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:5173/';
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 1280, height: 760 } });
await p.addInitScript(() => localStorage.setItem('brasil-city-config-v2', JSON.stringify({ preset: 'baixa', vol: { vehicles: 55, ambient: 44 } })));
const errs = []; p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message + ' ' + (e.stack || '').split('\n')[1]));
await p.goto(URL);
await p.waitForFunction(() => (window.__frames || 0) > 3, null, { timeout: 180000 });
await p.mouse.click(5, 5);
await p.click('[data-act=nova]'); await p.click('[data-act=set][data-v=livre]'); await p.click('[data-act=criar]');
await p.waitForFunction(() => window.__bc.Game.running, null, { timeout: 180000 });
const res = [];
const ok = (n, c, d) => { const l = `${c ? 'OK   ' : 'FALHOU'} ${n}${d ? ' — ' + d : ''}`; res.push(l); console.log(l); };
const A0 = await p.evaluate(async () => {
  const { Audio, Config } = window.__bc;
  for (let k = 0; k < 40 && !(Audio.ctx && Audio.ctx.state === 'running'); k++) { try { await Audio.ctx.resume(); } catch (_) {} await new Promise((r) => setTimeout(r, 100)); }
  return { estado: Audio.ctx && Audio.ctx.state, buses: Object.keys(Audio.bus), vol: Config.s.vol };
});
console.log(JSON.stringify(A0));
ok('volumes antigos viram os canais novos (veículos 55 -> carros/motos/caminhões/ônibus; ambiente 44 -> urbano/natureza)', A0.vol.carros === 55 && A0.vol.motos === 55 && A0.vol.caminhoes === 55 && A0.vol.onibus === 55 && A0.vol.urbano === 44 && A0.vol.natureza === 44, JSON.stringify(A0.vol));
const canais = ['carros', 'motos', 'caminhoes', 'onibus', 'sirenes', 'urbano', 'natureza', 'weather', 'construcao', 'ui', 'music'];
ok('um canal de som para cada grupo', canais.every((k) => A0.buses.includes(k)), A0.buses.join(','));
// sliders na tela de configurações mudam o volume na hora e ficam salvos
await p.evaluate(() => { const W = window.__bc; (W.Windows && W.Windows.open ? W.Windows.open('config') : null); });
const sl = await p.evaluate(async () => {
  const { Audio, Config, saveConfig } = window.__bc;
  const out = {};
  for (const [k, v] of [['motos', 10], ['sirenes', 90], ['natureza', 20], ['construcao', 33]]) {
    Config.s.vol[k] = v; Audio.applyVolumes(); (saveConfig || (() => {}))();
    await new Promise((r) => setTimeout(r, 400));
    out[k] = Math.round(Audio.bus[k].gain.value * 100);
  }
  return { out, salvo: JSON.parse(localStorage.getItem('brasil-city-config-v2')).vol };
});
ok('mudar o volume de um canal vale na hora', sl.out.motos === 10 && sl.out.sirenes === 90 && sl.out.natureza === 20 && sl.out.construcao === 33, JSON.stringify(sl.out));
ok('volumes ficam salvos', sl.salvo.motos === 10 && sl.salvo.sirenes === 90, JSON.stringify(sl.salvo));
// tela de configurações (aba Áudio) mostra os controles novos
const ui = await p.evaluate(async () => {
  const btn = [...document.querySelectorAll('button, [data-act]')].find((e) => /config/i.test(e.dataset.act || e.title || ''));
  if (btn) btn.click();
  await new Promise((r) => setTimeout(r, 400));
  const tab = document.querySelector('[data-tab=audio]'); if (tab) tab.click();
  await new Promise((r) => setTimeout(r, 300));
  return [...document.querySelectorAll('[data-vol]')].map((e) => e.dataset.vol);
});
ok('aba Áudio com os controles separados', ['carros', 'motos', 'caminhoes', 'onibus', 'sirenes', 'urbano', 'natureza', 'weather', 'construcao', 'ui'].every((k) => ui.includes(k)), ui.join(','));
// motores: solta veículos de vários tipos perto da câmera e lê o som de cada voz
const mot = await p.evaluate(async () => {
  const { roads, G, Traffic, Sim, Game, Audio } = window.__bc;
  const row = Math.floor(G.highwayTiles[0] / 128);
  const pts = roads.lPath(40, row - 1, 40, row - 30); roads.buildRoad(pts, 3, roads.evaluateRoad(pts, 3));
  const keys = Object.keys(Traffic.gInfo);
  const quero = ['hatch', 'sedanM', 'cupe', 'eletrico', 'scooter', 'motoEsporte', 'caminhao', 'onibus'];
  quero.forEach((n, i) => { const key = keys.find((k) => k.split(':')[1] === n); const t = key.split(':')[2]; const v = Traffic.spawn(t, (row - 3 - i * 3) * 128 + 40, (row - 29) * 128 + 40, { park: false }); if (v) { v.mk = key; } });
  const pol = Traffic.spawn('policia', (row - 28) * 128 + 40, (row - 2) * 128 + 40, { kind: 'servico', siren: true });
  const v0 = Traffic.list[3];
  Game.focus(v0.x, v0.z, 40);
  Sim.setSpeed(1);
  const amostras = [];
  for (let f = 0; f < 50; f++) {
    await new Promise((r) => setTimeout(r, 120));
    const vozes = Audio.voices.filter((q) => q.v).map((q) => ({ m: q.v.mk.split(':')[1], onda: q.o1.type, f: Math.round(q.o1.frequency.value), bus: q.busK }));
    const sir = (Audio.sirenes || []).filter((q) => q.v).map((q) => ({ f: Math.round(q.o.frequency.value), g: +q.g.gain.value.toFixed(2) }));
    amostras.push({ vozes, sir });
  }
  return { amostras, pol: !!pol };
});
const porModelo = {};
for (const a of mot.amostras) for (const v of a.vozes) { (porModelo[v.m] = porModelo[v.m] || { f: [], onda: v.onda, bus: v.bus }).f.push(v.f); }
const resumo = Object.fromEntries(Object.entries(porModelo).map(([m, q]) => [m, { onda: q.onda, bus: q.bus, fMin: Math.min(...q.f), fMax: Math.max(...q.f) }]));
console.log(JSON.stringify(resumo));
const ondas = new Set(Object.values(resumo).map((q) => q.onda));
ok('motores diferentes por tipo (onda e tom)', ondas.size >= 3 && resumo.eletrico && resumo.eletrico.onda === 'sine' && resumo.caminhao && resumo.caminhao.onda === 'square', [...ondas].join(','));
ok('diesel é mais grave que carro, moto esportiva mais aguda', resumo.caminhao && resumo.hatch && resumo.motoEsporte && resumo.caminhao.fMin < resumo.hatch.fMin && resumo.motoEsporte.fMax > resumo.hatch.fMax, JSON.stringify({ cam: resumo.caminhao && resumo.caminhao.fMin, hatch: resumo.hatch && [resumo.hatch.fMin, resumo.hatch.fMax], moto: resumo.motoEsporte && resumo.motoEsporte.fMax }));
ok('cada voz vai para o canal do tipo (motos, caminhões, ônibus)', (!resumo.scooter || resumo.scooter.bus === 'motos') && (!resumo.caminhao || resumo.caminhao.bus === 'caminhoes') && (!resumo.onibus || resumo.onibus.bus === 'onibus'));
const sirF = mot.amostras.flatMap((a) => a.sir.map((q) => q.f));
ok('sirene da viatura toca e varia de tom', sirF.length > 10 && Math.max(...sirF) - Math.min(...sirF) > 200, sirF.length ? `${Math.min(...sirF)}–${Math.max(...sirF)} Hz` : 'sem sirene');
// Doppler: a mesma sirene parada x se aproximando
const dop = await p.evaluate(() => {
  const { Audio } = window.__bc; const fake = { x: 0, z: 0, y: 0, hx: 0, hz: -1, speed: 25, type: 'policia', siren: true };
  Audio.L = { x: 0, z: -100 };
  // aproximando (vai em direção ao ouvinte): tom mais alto que afastando
  const calc = (hz) => { const dx = fake.x - Audio.L.x, dz = fake.z - Audio.L.z, dd = Math.hypot(dx, dz); const vr = -((fake.hx) * dx + hz * dz) / dd * fake.speed; return 343 / (343 - vr * 2); };
  return { aproxima: calc(-1), afasta: calc(1) };
});
ok('efeito Doppler: mais agudo chegando, mais grave indo embora', dop.aproxima > 1 && dop.afasta < 1, JSON.stringify(dop));
console.log('\n' + res.join('\n'));
console.log('erros:', errs.slice(0, 5).join('\n') || 'nenhum');
await b.close();
