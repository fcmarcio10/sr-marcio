// Interface nova: HUD enxuto, 4 categorias, Demolir em todas, Configurações (salvas e aplicadas), indicadores e demolição com confirmação.
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const out = process.argv[2] || 'tests/out';
const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 1440, height: 860 } });
const p = await ctx.newPage();
await p.addInitScript((pr) => { if (!localStorage.getItem('brasil-city-config-v2')) localStorage.setItem('brasil-city-config-v2', JSON.stringify({ preset: pr })); }, 'baixa');
p.setDefaultTimeout(150000); // sem placa de vídeo, um quadro em Alta pode levar vários segundos
const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message + ' ' + (e.stack||'').split('\n')[1])); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
const fail = []; const ok = (c, m) => { if (!c) fail.push(m); console.log((c ? 'ok   ' : 'FALHA') + ' ' + m); };
await p.goto('http://localhost:5173/');
await p.waitForFunction(() => (window.__frames || 0) > 3, null, { timeout: 120000 });
await p.click('[data-act=nova]'); await p.click('[data-act=set][data-v=livre]'); await p.click('[data-act=criar]');
await p.waitForFunction(() => window.__bc.Game.running, null, { timeout: 120000 });
await p.waitForTimeout(800);
// HUD
const hud = await p.evaluate(() => [...document.querySelectorAll('#topbar > *')].filter(e => getComputedStyle(e).display !== 'none').map(e => e.id || e.className));
console.log('topo:', hud.join(', '));
ok(!hud.includes('tb-unemp') && !hud.includes('tb-hap') && hud.some(h => h.includes('tb-demand')), 'HUD com demanda R/C/I e sem desemprego/satisfação');
const barra = await p.evaluate(() => { const r = document.getElementById('topbar').getBoundingClientRect(); return { esq: r.left, dir: innerWidth - r.right }; });
ok(Math.abs(barra.esq - barra.dir) < 4, 'barra de cima centralizada (' + Math.round(barra.esq) + '/' + Math.round(barra.dir) + ')');
ok(await p.isVisible('#tb-money') && await p.isVisible('#tb-pop') && await p.isVisible('#tb-balance') && await p.isVisible('#tb-clock') && await p.isVisible('#tb-speed'), 'HUD com dinheiro, população, saldo, data/hora e velocidade');
ok(!(await p.isVisible('#mapbox')), 'minimapa escondido por padrão');
const cats = await p.$$eval('#cats .cat span', (e) => e.map(x => x.textContent));
ok(cats.join('|') === 'Ruas|Zoneamento|Serviços|Paisagismo|Agricultura e Indústria|Administração|Demolir', 'categorias: ' + cats.join(', '));
// nenhuma seção tem botão próprio de demolir: só o trator fixo na barra (e "Remover zona" no Zoneamento)
const sections = await p.evaluate(() => window.__bc.UI.cats.flatMap(c => c.groups.map(g => [c.nome, g.nome, g.items.some(t => t.tipo === 'demolir' || t.tipo === 'rmtree')])));
ok(sections.every(([, , has]) => !has), 'nenhuma seção com botão de demolir próprio');
for (const c of ['ruas', 'zonas', 'servicos', 'paisagismo', 'producao', 'admin']) {
  await p.click(`[data-c=${c}]`); await p.waitForTimeout(400);
  await p.screenshot({ path: `${out}/i-${c}.png` });
  const n = await p.$$eval('#drawer .tool', (e) => e.length);
  ok(n > 0, `painel ${c} abre com ${n} itens`);
}
// Administração abre janelas reais
await p.click('[data-c=admin]').catch(()=>{}); await p.waitForTimeout(200);
if (!(await p.isVisible('#drawer'))) await p.click('[data-c=admin]');
await p.click('#drawer .tool[data-t=w_orcamento]'); await p.waitForTimeout(300);
ok(await p.evaluate(() => window.__bc.UI.info && document.querySelector('#windows .win h2')?.textContent.includes('Orçamento')), 'Administração > Economia abre o orçamento');
await p.keyboard.press('Escape');
// Configurações
await p.click('#tb-right [data-w=config]'); await p.waitForTimeout(300);
for (const t of ['graficos', 'audio', 'jogo', 'indicadores', 'controles']) { await p.click(`[data-act=ctab][data-tab=${t}]`); await p.waitForTimeout(150); await p.screenshot({ path: `${out}/i-config-${t}.png` }); }
await p.click('[data-act=ctab][data-tab=graficos]');
await p.click('[data-act=preset][data-v=alta]'); await p.waitForTimeout(800);
let st = await p.evaluate(() => ({ preset: window.__bc.Config.s.preset, sh: window.__bc.R.renderer.shadowMap.enabled, map: window.__bc.R.sun.shadow.mapSize.x, ao: !!window.__bc.R.passes.ao, draw: window.__bc.Traffic.settings.drawDist }));
ok(st.preset === 'alta' && st.sh && st.map === 2048 && st.ao && st.draw === 2300, 'preset Alta aplicado no motor ' + JSON.stringify(st));
await p.selectOption('select[data-cfg=shadows]', '0'); await p.waitForTimeout(500);
st = await p.evaluate(() => ({ preset: window.__bc.Config.s.preset, sh: window.__bc.R.renderer.shadowMap.enabled, cast: window.__bc.R.sun.castShadow }));
ok(st.preset === 'personalizada' && !st.sh && !st.cast, 'desligar sombras aplica na hora e vira personalizada');
await p.selectOption('select[data-cfg=fpsCap]', '30'); await p.waitForTimeout(2500);
const fps30 = await p.evaluate(() => window.__bc.Game.fps);
ok(fps30 <= 33, 'limite de 30 FPS respeitado (' + fps30.toFixed(1) + ')');
await p.click('[data-act=preset][data-v=baixa]'); await p.waitForTimeout(500);
await p.click('[data-act=ctab][data-tab=audio]');
await p.$eval('input[data-vol=music]', (e) => { e.value = 12; e.dispatchEvent(new Event('input', { bubbles: true })); });
ok(await p.evaluate(() => window.__bc.Config.s.vol.music === 12), 'volume da música muda');
await p.click('[data-act=mute]');
ok(await p.evaluate(() => window.__bc.Config.s.mute === true), 'botão mudo');
await p.click('[data-act=mute]');
await p.click('[data-act=ctab][data-tab=indicadores]');
for (const k of ['showFps', 'showMem', 'showObjs', 'showVeh', 'showPeds']) await p.click(`input[data-cfg=${k}] + i`);
await p.waitForTimeout(1200);
const perf = await p.textContent('#perf');
ok(await p.isVisible('#perf') && /FPS/.test(perf) && /Memória/.test(perf) && /Objetos/.test(perf) && /Veículos/.test(perf) && /Pedestres/.test(perf), 'indicadores: ' + perf.replace(/\s+/g, ' '));
await p.click('[data-act=ctab][data-tab=jogo]');
await p.selectOption('select[data-cfg=clima]', 'tempestade'); await p.waitForTimeout(400);
ok(await p.evaluate(() => window.__bc.Weather.tipo === 'tempestade'), 'clima escolhido nas configurações');
await p.selectOption('select[data-cfg=clima]', 'limpo');
await p.click('input[data-cfg=minimap] + i'); await p.waitForTimeout(300);
ok(await p.isVisible('#mapbox'), 'liga o minimapa');
await p.click('input[data-cfg=minimap] + i');
// salvo e restaurado ao reabrir
const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('brasil-city-config-v2')));
ok(saved.vol.music === 12 && saved.showFps === true && saved.fpsCap == 30, 'configurações salvas no navegador');
const p2 = await ctx.newPage();
await p2.goto('http://localhost:5173/'); await p2.waitForFunction(() => (window.__frames || 0) > 3, null, { timeout: 120000 });
const re = await p2.evaluate(() => ({ m: window.__bc.Config.s.vol.music, f: window.__bc.Config.s.showFps, c: window.__bc.Config.s.fpsCap }));
ok(re.m === 12 && re.f && re.c == 30, 'configurações voltam ao reabrir o jogo');
await p2.close();
await p.click('[data-act=reset]'); await p.waitForTimeout(400);
ok(await p.evaluate(() => window.__bc.Config.s.vol.music === 35 && window.__bc.Config.s.preset === 'alta' && !window.__bc.Config.s.showFps), 'restaurar padrão');
await p.evaluate(() => { window.__bc.applyPreset('baixa'); window.__bc.Config.s.fpsCap = 60; window.__bc.saveConfig(); });
await p.keyboard.press('Escape');
// demolição: monta uma rua com casas e demole só residências
const setup = await p.evaluate(() => {
  const { roads, cat, bld, G } = window.__bc;
  const row = Math.floor(G.highwayTiles[0] / 128);
  const pts = roads.lPath(30, row - 1, 30, row - 14); const ev = roads.evaluateRoad(pts, 1); roads.buildRoad(pts, 1, ev);
  const placed = [];
  for (const key of ['casa_terrea', 'padaria']) {
    const m = cat.MODELS.find(q => q.key === key) || cat.MODELS.find(q => q.cat === (key === 'padaria' ? 'com' : 'casa'));
    for (let z = row - 12; z < row - 2 && placed.length < (key === 'padaria' ? 2 : 1); z++) { const r = bld.canPlace(m, 31, z); if (r.ok) { const b = bld.placeBuilding(m, 31, z, r.face, { pronto: true }); b.st = 1; b.prog = 1; placed.push([b.id, m.cat, 31, z]); } }
  }
  window.__bc.Game.focus((31 + 0.5) * window.__bc.TILE - 64 * window.__bc.TILE, (row - 7) * window.__bc.TILE - 64 * window.__bc.TILE, 140);
  return { row, placed };
});
console.log('montado', JSON.stringify(setup));
await p.waitForTimeout(1500);
const [hid, hcat, hx, hz] = setup.placed[0];
const [cid, ccat, cxx, czz] = setup.placed[1];
await p.click('.cat.trator'); await p.waitForTimeout(400);
ok(await p.evaluate(() => document.body.classList.contains('demolindo')), 'cursor de demolição ativo (trator)');
// passa o mouse no comércio: só ele fica em destaque
let [sx, sy] = await p.evaluate(([x, z]) => window.__bc.screenOf(x, z), [cxx, czz]);
await p.mouse.move(sx, sy); await p.mouse.move(sx + 1, sy); await p.waitForTimeout(300);
ok(await p.evaluate(([c, h]) => window.__bc.bld.BRender.hl.get(c) === 1 && !window.__bc.bld.BRender.hl.has(h), [cid, hid]), 'trator destaca só o comércio apontado');
[sx, sy] = await p.evaluate(([x, z]) => window.__bc.screenOf(x, z), [hx, hz]);
await p.mouse.move(sx, sy); await p.mouse.move(sx + 1, sy); await p.waitForTimeout(300);
ok(await p.evaluate((id) => window.__bc.bld.BRender.hl.get(id) === 1 && window.__bc.bld.BRender.hl.size === 1, hid), 'casa em destaque vermelho ao passar o mouse (só ela)');
const money0 = await p.evaluate(() => window.__bc.G.money);
await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(400);
const after = await p.evaluate(([h, c]) => ({ h: window.__bc.G.buildings.has(h), c: window.__bc.G.buildings.has(c), money: window.__bc.G.money }), [hid, cid]);
ok(!after.h && after.c && after.money < money0, `clique demole só a casa, comércio fica, custo cobrado (${Math.round(money0 - after.money)})`);
// rua: o trator remove o lote apontado
// lote de rua que aparece na tela sem nenhum prédio na frente (com a câmera inclinada, um prédio pode tapar a rua)
const ri = await p.evaluate((row) => { const W = window.__bc; for (let z = row - 13; z < row - 2; z++) { if (!W.G.road[z * 128 + 30]) continue; const [sx, sy] = W.screenOf(30, z); const ray = new W.THREE.Raycaster(); const v = new W.THREE.Vector2(sx / innerWidth * 2 - 1, -(sy / innerHeight) * 2 + 1); ray.setFromCamera(v, W.R.camera); if (!W.bld.BRender.pick(ray)) return z; } return -1; }, setup.row);
[sx, sy] = await p.evaluate(([x, z]) => window.__bc.screenOf(x, z), [30, ri]);
await p.mouse.move(sx, sy); await p.mouse.move(sx + 1, sy); await p.waitForTimeout(900);
console.log('trator via', ri, sx, sy, JSON.stringify(await p.evaluate(() => { const T = window.__bc.Tools; const s2 = T.tratorSel; return { tool: T.tool && T.tool.tipo, n: s2 && s2.n, ids: s2 && s2.ids.length, tiles: s2 && s2.tiles.slice(0, 3), hover: T.hover || null }; })));
await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(1200);
ok(await p.evaluate(([z]) => !window.__bc.G.road[z * 128 + 30], [ri]), 'trator remove a via');
await p.keyboard.press('Escape'); await p.waitForTimeout(100);
ok(await p.evaluate(() => !window.__bc.Tools.tool), 'Esc larga o trator');
await p.screenshot({ path: `${out}/i-depois.png` });
console.log(errs.slice(0, 10).join('\n'));
console.log(fail.length ? 'FALHOU (' + fail.length + '):\n' + fail.join('\n') : 'interface OK');
await b.close();
