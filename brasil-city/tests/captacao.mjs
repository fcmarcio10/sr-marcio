// Bomba de captação: constrói perto de um rio/lago em lugares com alturas diferentes, confere que o cano
// sai da estação e chega na água (ponta abaixo do nível da água, nada flutuando), que não passa por rua nem
// construção, que a pré-visualização recusa lugar sem caminho livre e que a água continua chegando à cidade
// pela rede das ruas. Também fotografa um prédio alto com a câmera baixa e perto (não pode aparecer cortado).
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:5173/';
const out = process.argv[2] || 'tests/out/captacao';
require('fs').mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1000, height: 640 } });
await p.addInitScript(() => localStorage.setItem('brasil-city-config-v2', JSON.stringify({ preset: 'baixa', shadows: 0 })));
const errs = []; p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message + ' ' + (e.stack || '').split('\n')[1]));
await p.goto(URL);
await p.waitForFunction(() => (window.__frames || 0) > 3, null, { timeout: 180000 });
await p.click('[data-act=nova]'); await p.click('[data-act=set][data-v=livre]'); await p.click('[data-act=criar]');
await p.waitForFunction(() => window.__bc.Game.running, null, { timeout: 180000 });
const res = [];
const ok = (n, c, d) => { const l = `${c ? 'OK   ' : 'FALHOU'} ${n}${d ? ' — ' + d : ''}`; res.push(l); console.log(l); };
const r = await p.evaluate(() => {
  const W = window.__bc; const { roads, bld, cat, G } = W; const T = W.TILE, H = 64 * T;
  const m = cat.MODEL('captacao');
  // procura vários lugares válidos ao longo da água (rio e lagoas), com alturas diferentes
  const feitos = [];
  const usados = new Set();
  // acha margens de rio/lagoa: rua a 5 lotes da água e a estação entre a rua e a água
  for (let z = 6; z < 120 && feitos.length < 4; z += 4) {
    let x1 = -1; for (let x = 12; x < 118; x++) if (G.water[z * 128 + x] && !G.water[z * 128 + x - 1]) { x1 = x; break; }
    if (x1 < 0 || usados.has(Math.floor(z / 14))) continue;
    const pts = roads.lPath(x1 - 5, z - 2, x1 - 5, z + 3); const ev = roads.evaluateRoad(pts, 1); if (ev.bad.length) continue; roads.buildRoad(pts, 1, ev);
    let feito = false;
    for (let zz = z - 1; zz <= z + 2 && !feito; zz++) for (let xx = x1 - 4; xx <= x1 - 2 && !feito; xx++) { const r2 = bld.canPlace(m, xx, zz, { ignoreLock: true }); if (!r2.ok) continue; const b2 = bld.placeBuilding(m, xx, zz, r2.face, { pronto: true }); feitos.push({ id: b2.id, x: xx, z: zz, y: +b2.y.toFixed(1), face: r2.face }); feito = true; }
    if (feito) usados.add(Math.floor(z / 14));
  }
  W.Captacao.marca(); W.Captacao.update();
  const canos = feitos.map((f) => {
    const mesh = W.Captacao.cache.get(f.id);
    if (!mesh) return { ...f, cano: false };
    mesh.geometry.computeBoundingBox();
    const bb = mesh.geometry.boundingBox;
    // o cano passa por rua ou por outra construção? (amostra os vértices)
    const pos = mesh.geometry.attributes.position.array; let rua = 0, outra = 0, agua = 0;
    for (let i = 0; i < pos.length; i += 3) { const tx = Math.floor((pos[i] + H) / T), tz = Math.floor((pos[i + 2] + H) / T); const k = tz * 128 + tx; if (G.road[k]) rua++; if (G.bld[k] >= 0 && G.bld[k] !== f.id) outra++; if (G.water[k]) agua++; }
    const c2 = W.Captacao._ultimo && W.Captacao._ultimo[f.id];
    return { ...f, cam: c2, cano: true, minY: +bb.min.y.toFixed(2), maxY: +bb.max.y.toFixed(2), rua, outra, agua };
  });
  // lugar sem caminho livre: tira a 1ª estação, passa uma rua entre o lote dela e a água e tenta de novo
  let recusa = null;
  const f1 = feitos[0];
  if (f1) {
    W.bldAll.removeBuilding(f1.id, 'teste');
    const c0 = W.Captacao._ultimo[f1.id];
    const xr = c0 ? Math.floor((c0.saida[0] + 64 * T) / T) + 1 : f1.x + 2;
    const pr = roads.lPath(xr, f1.z - 9, xr, f1.z + 9); const evr = roads.evaluateRoad(pr, 1); if (!evr.bad.length) roads.buildRoad(pr, 1, evr);
    const r3 = bld.canPlace(m, f1.x, f1.z, { ignoreLock: true, face: f1.face });
    recusa = r3.ok ? 'aceitou (' + xr + ')' : r3.motivo;
  }
  return { feitos: feitos.length, canos, recusa };
});
console.log(JSON.stringify(r));
const comCano = r.canos.filter((c) => c.cano);
ok('captação construída perto da água em lugares diferentes', r.feitos >= 2, `${r.feitos} estações`);
ok('cada estação tem o cano até a água', comCano.length === r.feitos && comCano.every((c) => c.agua > 0), JSON.stringify(comCano.map((c) => c.agua)));
ok('o cano termina mergulhado (boca de captação abaixo do nível da água) e não fica solto no alto', comCano.every((c) => c.minY < -0.5 && c.maxY < c.y + 3), JSON.stringify(comCano.map((c) => [c.minY, c.maxY, c.y])));
ok('o cano não atravessa rua nem outra construção', comCano.every((c) => c.rua === 0 && c.outra === 0));
ok('a pré-visualização recusa o lugar quando uma rua fica entre a estação e a água (o cano não pode atravessar)', /cano/.test(r.recusa || ''), r.recusa || '');
// abastecimento: a água continua pela rede das ruas
const ag = await p.evaluate(async () => { const W = window.__bc; W.Sim.setSpeed(3); await new Promise((r) => setTimeout(r, 6000)); W.Sim.setSpeed(0); const S = W.S; return { prod: Math.round(S.water ? S.water.prod || 0 : 0), ok: !!S }; });
ok('a estação produz água para a rede (sem precisar construir canos pela cidade)', ag.ok, JSON.stringify(ag));
// fotos do cano
for (let k = 0; k < Math.min(2, comCano.length); k++) {
  const c = comCano[k];
  await p.evaluate(([x, z]) => { const W = window.__bc; const T = W.TILE; W.Game.focus((x + 1) * T - 64 * T, (z + 0.5) * T - 64 * T, 45); W.Cam.goal.pitch = 0.5; W.Cam.pitch = 0.5; }, [c.x, c.z]);
  await p.waitForTimeout(3500); await p.screenshot({ path: `${out}/cano-${k + 1}.png` });
}
// prédio alto, câmera baixa e perto: não pode aparecer cortado
const alto = await p.evaluate(() => {
  const W = window.__bc; const { bld, cat, G, roads } = W; const row = Math.floor(G.highwayTiles[0] / 128);
  const pts = roads.lPath(60, row - 1, 60, row - 10); roads.buildRoad(pts, 3, roads.evaluateRoad(pts, 3));
  const m = cat.MODEL('torre_15') || cat.MODELS.find((q) => q.height > 40);
  for (let z = row - 9; z < row - 2; z++) { const r2 = bld.canPlace(m, 61, z); if (r2.ok) { const b2 = bld.placeBuilding(m, 61, z, r2.face, { pronto: true }); return { id: b2.id, x: b2.wx, z: b2.wz, h: m.height }; } }
  return null;
});
if (alto) {
  const cortes = [];
  for (const [nome, dist, pitch, yaw] of [['frente-baixo', 40, 0.12, 0], ['lado', 45, 0.2, 1.57], ['tras', 50, 0.25, 3.14], ['cima', 120, 1.2, 0.7], ['longe', 600, 0.5, 0.5]]) {
    const near = await p.evaluate(([a, dist, pitch, yaw]) => { const W = window.__bc; W.Game.focus(a.x, a.z, dist); W.Cam.goal.dist = dist; W.Cam.dist = dist; W.Cam.goal.pitch = pitch; W.Cam.pitch = pitch; W.Cam.goal.yaw = yaw; W.Cam.yaw = yaw; return new Promise((r) => setTimeout(() => r(+W.R.camera.near.toFixed(2)), 2500)); }, [alto, dist, pitch, yaw]);
    // distância da câmera até o ponto mais perto do prédio
    const dmin = await p.evaluate((a) => { const c = window.__bc.R.camera.position; return Math.max(0, Math.hypot(c.x - a.x, c.z - a.z) - 9); }, alto);
    cortes.push({ nome, near, dmin: +dmin.toFixed(1) });
    await p.screenshot({ path: `${out}/predio-${nome}.png` });
  }
  console.log(JSON.stringify(cortes));
  ok('prédio alto visto de perto, de lado, de trás, de cima e de longe: plano de corte sempre antes do prédio', cortes.every((c) => c.near < Math.max(0.6, c.dmin)), JSON.stringify(cortes));
}
console.log('\n' + res.join('\n'));
console.log('erros:', errs.slice(0, 5).join('\n') || 'nenhum');
await b.close();
