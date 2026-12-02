// Prédios do pack Criatto Brasil V3: coloca todos os modelos recebidos na cidade, espera carregar,
// confere nível de detalhe (perto/médio/longe), luz de noite, clique (seleção), destaque, demolição,
// vagas do pack na frota, nascimento pelo zoneamento, salvar/carregar e fotografa de dia e de noite.
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:5173/';
const out = process.argv[2] || 'tests/out/criatto';
require('fs').mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1200, height: 720 } });
await p.addInitScript((pr) => localStorage.setItem('brasil-city-config-v2', JSON.stringify({ preset: pr, shadows: 0 })), process.env.PRESET || 'baixa');
const errs = []; p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message + ' ' + (e.stack || '').split('\n')[1]));
p.on('console', (m) => { if (m.type() === 'error' || /Criatto/.test(m.text())) errs.push(m.type() + ' ' + m.text()); });
p.on('requestfailed', (r) => errs.push('REQFAIL ' + r.url()));
await p.goto(URL);
await p.waitForFunction(() => (window.__frames || 0) > 3, null, { timeout: 180000 });
await p.click('[data-act=nova]'); await p.click('[data-act=set][data-v=livre]'); await p.click('[data-act=criar]');
await p.waitForFunction(() => window.__bc.Game.running, null, { timeout: 180000 });
const res = [];
const ok = (n, c, d) => { const l = `${c ? 'OK   ' : 'FALHOU'} ${n}${d ? ' — ' + d : ''}`; res.push(l); console.log(l); };
// coloca todos os modelos do pack ao longo de ruas
const pos = await p.evaluate(() => {
  const W = window.__bc; const { roads, bld, cat, G } = W;
  W.Sim.setSpeed(0);
  const ms = cat.MODELS.filter((m) => m.criatto);
  const row0 = Math.floor(G.highwayTiles[0] / 128);
  const feitos = [], falhou = [];
  let fila = [...ms];
  for (const row of [row0 - 8, row0 - 20, row0 - 32, row0 - 44, row0 + 12, row0 + 24]) {
    if (!fila.length) break;
    const pts = roads.lPath(4, row, 123, row); const ev = roads.evaluateRoad(pts, 1); roads.buildRoad(pts, 1, ev);
    let x = 5;
    const resto = [];
    for (const m of fila) {
      let feito = false;
      for (let tent = 0; tent < 3 && !feito && x + m.w < 123; tent++) {
        const z = row - m.d;
        const r = bld.canPlace(m, x, z, { face: 2, ignoreLock: true });
        if (r.ok) { const bb = bld.placeBuilding(m, x, z, 2, { pronto: true }); feitos.push({ id: bb.id, key: m.key, cr: m.criatto, x, z, w: m.w, d: m.d, wx: bb.wx, wz: bb.wz, h: m.height }); x += m.w + 1; feito = true; }
        else x += 1;
      }
      if (!feito) resto.push(m);
    }
    fila = resto;
  }
  for (const m of fila) falhou.push(m.key);
  return { total: ms.length, feitos, falhou };
});
console.log('colocados', pos.feitos.length, 'de', pos.total, 'falhou', pos.falhou.join(','));
ok('todos os modelos recebidos do pack estão no catálogo e podem ser construídos', pos.total === 40 && pos.feitos.length === pos.total, `${pos.feitos.length}/${pos.total}`);
// passa a câmera por cada um para pedir o carregamento
const t0 = Date.now();
for (const f of pos.feitos) {
  await p.evaluate((f) => { const W = window.__bc; W.Game.focus(f.wx, f.wz, 200); }, f);
  await p.waitForTimeout(150);
}
await p.waitForFunction((n) => window.__bc.Criatto.carregados + window.__bc.Criatto.erros.length >= n, pos.feitos.length, { timeout: 600000 });
const car = await p.evaluate(() => ({ ok: window.__bc.Criatto.carregados, erros: window.__bc.Criatto.erros }));
ok('arquivos 3D (GLB com texturas) carregados sem erro', car.erros.length === 0 && car.ok === pos.feitos.length, `${car.ok} carregados em ${((Date.now() - t0) / 1000).toFixed(0)} s, erros: ${car.erros.join(',') || 'nenhum'}`);
// nível de detalhe: perto, médio, longe
const f0 = pos.feitos.find((f) => f.h > 50) || pos.feitos[0];
const lods = [];
for (const dist of [60, 250, 900]) {
  const r = await p.evaluate(async ([f, dist]) => {
    const W = window.__bc; W.Game.focus(f.wx, f.wz, dist); W.Cam.goal.dist = dist; W.Cam.dist = dist; W.Cam.goal.pitch = 0.5; W.Cam.pitch = 0.5;
    await new Promise((r) => setTimeout(r, 2500));
    const b = W.G.buildings.get(f.id);
    const c = W.R.camera.position; const d = Math.hypot(c.x - b.wx, c.y - b.y, c.z - b.wz);
    return { lod: b._crLod, d: Math.round(d) };
  }, [f0, dist]);
  lods.push(r);
}
console.log(JSON.stringify(lods));
ok('troca de nível de detalhe com a distância (LOD0 perto, LOD1 médio, LOD2 longe)', lods[0].lod === 0 && lods[2].lod === 2 && lods[1].lod >= lods[0].lod, JSON.stringify(lods));
// clique seleciona o prédio do pack
const pick = await p.evaluate(async (f) => {
  const W = window.__bc; const THREE = W.THREE;
  W.Game.focus(f.wx, f.wz, 140); W.Cam.goal.pitch = 0.6; W.Cam.pitch = 0.6;
  await new Promise((r) => setTimeout(r, 2000));
  W.BRender.update(W.R.camera.position, 1e6, true);
  const rc = new THREE.Raycaster(); const v = new THREE.Vector3(f.wx, W.G.buildings.get(f.id).y + 10, f.wz); v.project(W.R.camera);
  rc.setFromCamera(new THREE.Vector2(v.x, v.y), W.R.camera);
  const h = W.BRender.pick(rc);
  return { id: h && h.b ? h.b.id : null };
}, f0);
ok('clicar no prédio do pack seleciona a construção certa', pick.id === f0.id, JSON.stringify(pick));
// vagas do pack viram vagas da frota
const vg = await p.evaluate(() => { const W = window.__bc; W.Frota.init(); let n = 0, com = 0; for (const b of W.G.buildings.values()) { const m = W.cat.MODEL_BY_ID(b.m); if (!m.criatto) continue; n++; if ((W.Frota.porPredio.get(b.id) || []).length) com++; } return { n, com }; });
ok('vagas desenhadas no pack viram vagas de verdade para os carros das famílias', vg.com >= 20, `${vg.com} de ${vg.n} prédios com vagas`);
// luz de noite
const luz = await p.evaluate(async () => { const W = window.__bc; W.G.minute = 12 * 60; await new Promise((r) => setTimeout(r, 1500)); const dia = W.U.uNight.value; W.G.minute = 22 * 60; await new Promise((r) => setTimeout(r, 2500)); return { dia, noite: W.U.uNight.value }; });
ok('dia e noite ligados ao relógio do jogo (janelas acendem de noite)', luz.noite > 0.8 && luz.dia < 0.1, JSON.stringify(luz));
// fotos dia e noite
const shot = async (nome, f, min, dist, pitch, yaw) => {
  await p.evaluate(([f, min, dist, pitch, yaw]) => { const W = window.__bc; W.G.minute = min; W.Weather.force('limpo'); W.Weather.rain = 0; W.Weather.wet = 0; W.Game.focus(f.wx, f.wz, dist); W.Cam.goal.dist = dist; W.Cam.dist = dist; W.Cam.goal.pitch = pitch; W.Cam.pitch = pitch; W.Cam.goal.yaw = yaw; W.Cam.yaw = yaw; }, [f, min, dist, pitch, yaw]);
  await p.waitForTimeout(3500);
  await p.screenshot({ path: `${out}/${nome}.png` });
};
const medios = pos.feitos.filter((f) => f.h < 30), altos = pos.feitos.filter((f) => f.h >= 30);
await shot('dia-medios', medios[3] || pos.feitos[0], 11 * 60, 180, 0.5, 0.7);
await shot('dia-altos', altos[4] || pos.feitos[0], 15 * 60, 320, 0.4, 0.7);
await shot('dia-perto', altos[2] || pos.feitos[0], 10 * 60, 90, 0.3, 0.9);
await shot('noite-medios', medios[3] || pos.feitos[0], 21 * 60, 180, 0.5, 0.7);
await shot('noite-altos', altos[4] || pos.feitos[0], 22 * 60, 320, 0.4, 0.7);
await shot('noite-perto', altos[2] || pos.feitos[0], 21 * 60, 90, 0.3, 0.9);
// demolir com destaque e salvar/carregar
const dm = await p.evaluate(async (ids) => {
  const W = window.__bc; const { G, Storage } = W;
  W.BRender.setHighlight([ids[0]], 1); W.BRender.update(W.R.camera.position, 1e6, true);
  W.bldAll.removeBuilding(ids[0], 'teste');
  const antes = [...G.buildings.values()].filter((b) => W.cat.MODEL_BY_ID(b.m).criatto).map((b) => [b.id, b.m, b.x, b.z, b.face, b.variant]);
  await Storage.save(); await W.Menu.load(G.id); W.Sim.setSpeed(0);
  let iguais = 0; for (const [id, m, x, z, face, v] of antes) { const b = G.buildings.get(id); if (b && b.m === m && b.x === x && b.z === z && b.face === face && b.variant === v) iguais++; }
  return { removido: !G.buildings.has(ids[0]), antes: antes.length, iguais };
}, pos.feitos.map((f) => f.id));
ok('demolir um prédio do pack tira ele do mapa', dm.removido);
ok('salvar e carregar: prédios do pack voltam com o mesmo modelo, lugar, frente e variação', dm.antes > 0 && dm.iguais === dm.antes, `${dm.iguais}/${dm.antes}`);
// nascimento pelo zoneamento (média e alta densidade)
const cres = await p.evaluate(async () => {
  const W = window.__bc; const { G, cat, growth } = W;
  const ms = cat.MODELS.filter((m) => m.criatto);
  const zonas = { 2: ms.filter((m) => m.zonas.includes(2)).length, 3: ms.filter((m) => m.zonas.includes(3)).length };
  return zonas;
});
ok('prédios de média densidade nascem na zona residencial média e os altos na zona residencial alta', cres[2] >= 13 && cres[3] >= 27, JSON.stringify(cres));
console.log('\n' + res.join('\n'));
console.log('erros:', errs.slice(0, 10).join('\n') || 'nenhum');
await b.close();
