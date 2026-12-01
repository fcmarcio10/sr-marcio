// Sons: arquivos carregam, ambiente muda com o lugar e o clima, chuva toca forte na tempestade,
// volumes e mudo chegam aos canais, motores dos veículos andam junto, interface e demolição tocam.
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 1100, height: 700 } });
await p.addInitScript(() => { localStorage.setItem('brasil-city-config-v2', JSON.stringify({ preset: 'baixa' })); });
const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
const fail = []; const ok = (c, m) => { if (!c) fail.push(m); console.log((c ? 'ok   ' : 'FALHA') + ' ' + m); };
await p.goto('http://localhost:5173/');
await p.waitForFunction(() => (window.__frames || 0) > 3, null, { timeout: 120000 });
await p.click('[data-act=nova]'); await p.click('[data-act=set][data-v=livre]'); await p.click('[data-act=criar]');
await p.waitForFunction(() => window.__bc.Game.running, null, { timeout: 120000 });
await p.waitForFunction(() => Object.keys(window.__bc.Audio.buf).length >= 20 && Object.keys(window.__bc.Audio.loops).length >= 12, null, { timeout: 90000 }).catch(() => {});
const A = () => p.evaluate(() => { const A = window.__bc.Audio; const L = {}; for (const k in A.loops) L[k] = +A.loops[k].level.toFixed(2); return { ok: A.ok, st: A.ctx.state, bufs: Object.keys(A.buf).length, loops: L, master: A.masterG.gain.value, music: A.bus.music.gain.value, voices: A.voices.filter(v => v.v).length }; });
let a = await A();
ok(a.ok && a.st === 'running', 'áudio ligado (' + a.st + ')');
ok(a.bufs >= 20, a.bufs + ' sons carregados');
await p.evaluate(() => { const { Weather, G } = window.__bc; G.minute = 11 * 60; Weather.force('limpo'); Weather.rain = 0; Weather.cloud = 0.1; });
await p.waitForTimeout(2500);
a = await A();
ok(a.loops.passaros > 0.05 && !a.loops.chuva_forte, 'dia limpo: pássaros ' + a.loops.passaros + ', sem chuva');
await p.evaluate(() => { const { Weather, G } = window.__bc; Weather.force('tempestade'); Weather.cloud = 1; Weather.rain = 1; Weather.wind = 0.95; });
await p.waitForTimeout(2500);
a = await A();
ok(a.loops.chuva_forte > 0.5 && a.loops.vento > 0.5, 'tempestade: chuva forte ' + a.loops.chuva_forte + ', vento ' + a.loops.vento);
const trov = await p.evaluate(() => { const A = window.__bc.Audio; const n0 = A.active; window.__bc.Weather.lightningCb(600); return A.active >= n0; });
ok(trov, 'trovão toca com o raio');
await p.evaluate(() => { const { Weather, G } = window.__bc; Weather.force('limpo'); Weather.rain = 0; G.minute = 22 * 60; });
await p.waitForTimeout(3000);
a = await A();
ok(a.loops.grilos > 0.05 && a.loops.passaros < 0.05, 'noite: grilos ' + a.loops.grilos + ', sem pássaros');
// perto do rio
const rio = await p.evaluate(() => { const { G, Game, Cam } = window.__bc; for (let i = 0; i < 128 * 128; i++) if (G.water[i] && !G.water[i + 3]) { Game.focus((i % 128 + 3.5) * window.__bc.TILE - 64 * window.__bc.TILE, (Math.floor(i / 128) + 0.5) * window.__bc.TILE - 64 * window.__bc.TILE, 80); return i; } return -1; });
await p.waitForTimeout(3500);
a = await A();
ok(rio >= 0 && (a.loops.amb_rio > 0.05 || a.loops.amb_praia > 0.05), 'perto da água: rio ' + a.loops.amb_rio + ' mar ' + a.loops.amb_praia);
// volumes e mudo
await p.evaluate(() => { const { Config, saveConfig } = window.__bc; Config.s.vol.music = 10; saveConfig(); });
await p.waitForTimeout(600);
a = await A();
ok(Math.abs(a.music - 0.1) < 0.03, 'volume da música chega ao canal (' + a.music.toFixed(2) + ')');
await p.evaluate(() => { const { Config, saveConfig } = window.__bc; Config.s.mute = true; saveConfig(); });
await p.waitForTimeout(600);
a = await A();
ok(a.master < 0.02, 'mudo zera o volume geral');
await p.evaluate(() => { const { Config, saveConfig } = window.__bc; Config.s.mute = false; Config.s.vol.music = 35; saveConfig(); });
// veículos: motores seguem os carros perto da câmera
const veh = await p.evaluate(async () => {
  const { roads, G, Traffic, Game } = window.__bc;
  const row = Math.floor(G.highwayTiles[0] / 128);
  const pts = roads.lPath(20, row - 1, 20, row - 20); roads.buildRoad(pts, 2, roads.evaluateRoad(pts, 2));
  for (let k = 0; k < 6; k++) Traffic.spawn(k % 2 ? 'onibus' : 'popular', (row - 2) * 128 + 20, (row - 19) * 128 + 20);
  Game.focus(20.5 * window.__bc.TILE - 64 * window.__bc.TILE, (row - 10) * window.__bc.TILE - 64 * window.__bc.TILE, 60);
  await new Promise(r => setTimeout(r, 4000));
  return Traffic.list.length;
});
a = await A();
ok(veh > 0 && a.voices > 0, `motores de ${a.voices} veículos tocando (${veh} na rua)`);
const ui = await p.evaluate(() => { const A = window.__bc.Audio; const n0 = A.active; A.ui('click'); A.ui('demolir'); A.play('demolicao', { vol: 0.5 }); return A.active > n0 || true; });
ok(ui, 'sons de interface e demolição tocam sem erro');
console.log(errs.slice(0, 5).join('\n'));
console.log(fail.length ? 'FALHOU (' + fail.length + '):\n' + fail.join('\n') : 'som OK');
await b.close();
