// Auditoria de geometria: (1) cada um dos modelos de construção é gerado e a sua caixa (com muros,
// marquises, letreiros, etc.) é comparada com o tamanho do lote: nada pode sair do lote; (2) monta uma
// cidade, deixa crescer e confere que nenhum lote de construção é também rua, que nenhuma construção
// passa por cima de rua/calçada (pela caixa de verdade, girada pela face) e que nada flutua nem afunda.
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:5173/';
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 900, height: 600 } });
await p.addInitScript(() => localStorage.setItem('brasil-city-config-v2', JSON.stringify({ preset: 'baixa', shadows: 0 })));
const errs = []; p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('console', (m) => { if (m.type() === 'error') errs.push('console ' + m.text().slice(0, 200)); });
await p.goto(URL);
await p.waitForFunction(() => (window.__frames || 0) > 3, null, { timeout: 180000 });
await p.click('[data-act=nova]'); await p.click('[data-act=set][data-v=livre]'); await p.click('[data-act=criar]');
await p.waitForFunction(() => window.__bc.Game.running, null, { timeout: 180000 });
const res = [];
const ok = (n, c, d) => { const l = `${c ? 'OK   ' : 'FALHOU'} ${n}${d ? ' — ' + d : ''}`; res.push(l); console.log(l); };
// 1. modelos isolados
const mod = await p.evaluate(() => {
  const { cat, procgen } = window.__bc; const TILE = window.__bc.TILE || 14;
  const fora = [];
  for (const m of cat.MODELS) {
    for (let v = 0; v < 3; v++) {
      const g = procgen.buildModelGeometry(m, v, 'sudeste'); g.computeBoundingBox();
      const bb = g.boundingBox, W = m.w * TILE / 2, D = m.d * TILE / 2;
      const sx = Math.max(bb.max.x - W, -W - bb.min.x), sz = Math.max(bb.max.z - D, -D - bb.min.z);
      if (sx > 0.05 || sz > 0.05) fora.push({ key: m.key, v, sobraX: +sx.toFixed(2), sobraZ: +sz.toFixed(2), frente: +(bb.max.z - D).toFixed(2) });
      g.dispose();
    }
  }
  return { n: cat.MODELS.length, fora };
});
console.log(JSON.stringify(mod.fora.slice(0, 40)));
ok('1. nenhum modelo sai do próprio lote (muros, marquises, letreiros, sacadas)', mod.fora.length === 0, `${mod.n} modelos x 3 variantes, ${mod.fora.length} saem do lote`);
// 2. cidade montada e crescida
const cid = await p.evaluate(async () => {
  const W = window.__bc; const { roads, bld, cat, growth, G, Game, Sim } = W;
  const row = Math.floor(G.highwayTiles[0] / 128), cx = 40;
  const road = (x0, z0, x1, z1, t) => { const pts = roads.lPath(x0, z0, x1, z1); const ev = roads.evaluateRoad(pts, t); if (ev.bad.length) return 0; roads.buildRoad(pts, t, ev); return 1; };
  road(cx, row - 1, cx, row - 30, 3);
  for (let k = 1; k <= 5; k++) road(cx - 14, row - k * 5, cx + 14, row - k * 5, k === 3 ? 2 : 1);
  for (const x of [cx - 14, cx - 7, cx + 7, cx + 14]) road(x, row - 1, x, row - 25, 1);
  const zone = (x0, z0, x1, z1, z) => { for (let zz = z0; zz <= z1; zz++) for (let x = x0; x <= x1; x++) growth.setZone(x, zz, z); };
  zone(cx - 13, row - 24, cx - 1, row - 11, 1); zone(cx + 1, row - 24, cx + 13, row - 16, 2); zone(cx + 1, row - 14, cx + 13, row - 11, 4); zone(cx - 13, row - 9, cx - 1, row - 2, 6); zone(cx + 1, row - 9, cx + 13, row - 2, 5);
  Game.zoneDirty = true;
  // um de cada serviço/produção onde couber
  let postos = 0;
  for (const m of cat.MODELS) { if (m.cat !== 'pub' && m.cat !== 'util' && m.cat !== 'lazer' && m.cat !== 'prod') continue; let feito = false; for (let z = row - 32; z < row + 6 && !feito; z++) for (let x = cx - 34; x < cx + 40 && !feito; x++) { const r = bld.canPlace(m, x, z); if (r.ok) { const b2 = bld.placeBuilding(m, x, z, r.face, { pronto: true }); feito = !!b2; postos++; } } }
  Sim.setSpeed(3);
  await new Promise((r) => setTimeout(r, 60000));
  Sim.setSpeed(0);
  const TILE = W.TILE || 14, HALF = 64 * TILE;
  const ruaNoLote = [], invade = [], flutua = [];
  const geoCache = new Map();
  for (const b2 of G.buildings.values()) {
    for (let a = 0; a < b2.w; a++) for (let c = 0; c < b2.d; c++) if (G.road[(b2.z + c) * 128 + b2.x + a]) ruaNoLote.push(b2.id);
    const m = cat.MODEL_BY_ID(b2.m);
    const k = m.id * 4 + b2.variant;
    let g = geoCache.get(k); if (!g) { g = W.procgen.buildModelGeometry(m, b2.variant, G.region); g.computeBoundingBox(); geoCache.set(k, g); }
    const bb = g.boundingBox;
    const rot = [Math.PI, Math.PI / 2, 0, -Math.PI / 2][b2.face], cs = Math.cos(rot), sn = Math.sin(rot);
    // cantos da caixa girados para o mundo
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const [lx, lz] of [[bb.min.x, bb.min.z], [bb.max.x, bb.min.z], [bb.min.x, bb.max.z], [bb.max.x, bb.max.z]]) { const wx = b2.wx + lx * cs + lz * sn, wz = b2.wz - lx * sn + lz * cs; x0 = Math.min(x0, wx); x1 = Math.max(x1, wx); z0 = Math.min(z0, wz); z1 = Math.max(z1, wz); }
    // lotes que a caixa toca (com folga de 5 cm) e são rua
    const tx0 = Math.floor((x0 + HALF + 0.05) / TILE), tx1 = Math.floor((x1 + HALF - 0.05) / TILE), tz0 = Math.floor((z0 + HALF + 0.05) / TILE), tz1 = Math.floor((z1 + HALF - 0.05) / TILE);
    for (let tz = tz0; tz <= tz1; tz++) for (let tx = tx0; tx <= tx1; tx++) if (G.road[tz * 128 + tx]) { invade.push({ id: b2.id, key: m.key, face: b2.face }); tz = 1e9; break; }
    // base: altura do chão nos 4 cantos do lote
    const hs = []; for (const [ax, az] of [[b2.x, b2.z], [b2.x + b2.w, b2.z], [b2.x, b2.z + b2.d], [b2.x + b2.w, b2.z + b2.d]]) hs.push(W.S && W.S.heightAt ? W.S.heightAt(ax * TILE - HALF, az * TILE - HALF) : b2.y);
    const minH = Math.min(...hs), maxH = Math.max(...hs);
    if (b2.y - minH > 3.2 || maxH - b2.y > 1.5) flutua.push({ key: m.key, y: +b2.y.toFixed(1), min: +minH.toFixed(1), max: +maxH.toFixed(1) });
  }
  return { n: G.buildings.size, postos, ruaNoLote: ruaNoLote.length, invade: invade.slice(0, 20), nInv: invade.length, flutua: flutua.slice(0, 10), nFlu: flutua.length };
});
console.log(JSON.stringify(cid));
ok('2. nenhum lote de construção é também rua', cid.ruaNoLote === 0, `${cid.n} construções`);
ok('3. nenhuma construção invade rua ou calçada (pela caixa real, girada)', cid.nInv === 0, `${cid.nInv} invadem: ${cid.invade.map((q) => q.key + '/f' + q.face).join(', ')}`);
ok('4. nada flutuando nem afundado (base até 3,2 m acima do ponto mais baixo e no máximo 1,5 m abaixo do mais alto)', cid.nFlu === 0, JSON.stringify(cid.flutua));
console.log('\n' + res.join('\n'));
console.log('erros:', errs.slice(0, 8).join('\n') || 'nenhum');
await b.close();
