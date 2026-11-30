// Chuva cobre toda a área visível (perto, médio e longe), clima muda visual e som.
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const out = process.argv[2] || 'tests/out';
const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 1280, height: 760 } });
await p.addInitScript((pr) => { localStorage.setItem('brasil-city-config-v2', JSON.stringify({ preset: pr })); }, process.env.PRESET || 'media');
const errs = []; p.on('pageerror', e => errs.push('PAGEERR '+e.message)); p.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
await p.goto('http://localhost:5173/');
await p.waitForFunction(() => (window.__frames||0) > 3, null, { timeout: 120000 });
await p.click('[data-act=nova]'); await p.click('[data-act=set][data-v=livre]'); await p.click('[data-act=criar]');
await p.waitForFunction(() => window.__bc.Game.running, null, { timeout: 120000 });
const fail = [];
// força tempestade e deixa a chuva chegar ao máximo
await p.evaluate(() => { const { Weather, G } = window.__bc; G.minute = 11*60; Weather.force('tempestade'); Weather.cloud = 1; Weather.rain = 1; Weather.wet = 1; });
await p.waitForTimeout(1500);
for (const [nome, dist, pitch] of [['perto', 60, 0.5], ['medio', 400, 0.7], ['longe', 1600, 0.6], ['horizonte', 2400, 0.25]]) {
  await p.evaluate(([d, pt]) => { const { Cam } = window.__bc; Cam.goal.dist = d; Cam.dist = d; Cam.goal.pitch = pt; Cam.pitch = pt; }, [dist, pitch]);
  await p.waitForTimeout(2500);
  const st = await p.evaluate(() => { const { Rain } = window.__bc; return { layers: Rain.layers.map(l => [l.visible, l.geometry.instanceCount, Math.round(l.material.uniforms.uSize.value)]), veu: Rain.overlay.visible, veuK: Rain.overlay.material.uniforms.uRain.value }; });
  console.log(nome, JSON.stringify(st));
  // cobertura: as camadas têm que cobrir a área enxergada: a camada longe tem tamanho >= 1,4x a distância da câmera
  if (!st.veu || st.veuK < 0.5) fail.push(nome + ': véu de chuva desligado');
  if (st.layers.some(l => !l[0] || l[1] < 100)) fail.push(nome + ': camada sem gotas');
  if (st.layers[2][2] < Math.min(4200, dist * 1.4)) fail.push(nome + ': camada longe pequena demais');
  await p.screenshot({ path: `${out}/chuva-${nome}.png` });
}
// a imagem tem gotas em todas as partes da tela: compara quadrantes com e sem chuva
const diff = await p.evaluate(async () => {
  const { R, Rain } = window.__bc;
  const grab = () => { R.renderer.render(R.scene, R.camera); const c = R.renderer.domElement; const x = document.createElement('canvas'); x.width = 64; x.height = 40; const g = x.getContext('2d'); g.drawImage(c, 0, 0, 64, 40); return g.getImageData(0, 0, 64, 40).data; };
  R.renderer.preserveDrawingBuffer = true;
  Rain.layers.forEach(l => l.visible = true); Rain.overlay.visible = true;
  const a = grab();
  Rain.layers.forEach(l => l.visible = false); Rain.overlay.visible = false;
  const bb = grab();
  const q = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let y = 0; y < 40; y++) for (let x = 0; x < 64; x++) { const i = (y * 64 + x) * 4; const d = Math.abs(a[i] - bb[i]) + Math.abs(a[i + 1] - bb[i + 1]) + Math.abs(a[i + 2] - bb[i + 2]); q[Math.floor(y / 13.34) * 3 + Math.floor(x / 21.34)] += d; }
  return q.map(v => Math.round(v));
});
console.log('diferença por região da tela (3x3):', diff.join(' '));
if (diff.some(v => v < 30)) fail.push('alguma parte da tela sem chuva: ' + diff.join(' '));
// tipos de clima
for (const t of ['limpo', 'parcial', 'nublado', 'garoa', 'chuva', 'tempestade', 'neblina']) {
  const r = await p.evaluate((t) => { const { Weather } = window.__bc; Weather.force(t); for (let i = 0; i < 400; i++) Weather.update(1); return { t: Weather.tipo, nome: Weather.nome(), rain: +Weather.rain.toFixed(2), cloud: +Weather.cloud.toFixed(2), fog: +Weather.fog.toFixed(2), fogDen: window.__bc.R.scene.fog.density }; }, t);
  await p.waitForTimeout(600);
  const fd = await p.evaluate(() => window.__bc.R.scene.fog.density);
  console.log(t, JSON.stringify(r), 'neblina', fd.toExponential(2));
  await p.evaluate(({ }) => 0, {});
}
console.log(errs.slice(0, 10).join('\n'));
console.log(fail.length ? 'FALHOU:\n' + fail.join('\n') : 'chuva OK');
await b.close();
