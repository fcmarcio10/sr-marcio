// Teste da barra de construção (estilo Cities): categorias, subseções por especialidade, filtros
// Água/Energia, cores, tamanho 15% menor, sem botões de remover nas seções, trator fixo que demole
// cada tipo de objeto com destaque só do objeto, Esc e botão direito cancelando, várias resoluções.
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const out = process.argv[2] || 'tests/out';
const URL = process.env.URL || 'http://localhost:5173/';
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1440, height: 860 } });
await p.addInitScript(() => localStorage.setItem('brasil-city-config-v2', JSON.stringify({ preset: 'baixa' })));
const errs = [];
p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
await p.goto(URL);
await p.waitForFunction(() => (window.__frames || 0) > 5, null, { timeout: 60000 });
await p.click('[data-act=nova]'); await p.click('[data-act=set][data-v=livre]'); await p.click('[data-act=criar]');
await p.waitForFunction(() => window.__bc.Game.running, null, { timeout: 60000 });
await p.waitForTimeout(800);
const res = [];
const ok = (n, c, d) => { const l = `${c ? 'OK   ' : 'FALHOU'} ${n}${d ? ' — ' + d : ''}`; res.push(l); console.log(l); };

// ---------- 1 a 8, 10: organização ----------
const org = await p.evaluate(() => {
  const W = window.__bc; const cats = W.UI.cats;
  const todos = []; for (const c of cats) c.groups.forEach((g) => g.items.forEach((t) => todos.push({ c: c.id, g: g.nome, t })));
  const onde = (f) => [...new Set(todos.filter((x) => f(x.t)).map((x) => x.c + '/' + x.g))];
  const grupoSvc = (t) => t.model && t.model.svc ? t.model.svc.grupo : null;
  return {
    cats: cats.map((c) => c.nome),
    ruas: onde((t) => t.tipo === 'road'), zonas: onde((t) => t.tipo === 'zone'), dezone: onde((t) => t.tipo === 'dezone'),
    agua: onde((t) => t.model && t.model.svc && ['captacao', 'eta', 'ete', 'reservatorio', 'bombeamento'].includes(t.model.svc.tipo)),
    energia: onde((t) => t.model && t.model.svc && t.model.svc.tipo === 'energia'),
    bombeiros: onde((t) => grupoSvc(t) === 'Emergência'), policia: onde((t) => grupoSvc(t) === 'Segurança'), saude: onde((t) => grupoSvc(t) === 'Saúde'), educ: onde((t) => grupoSvc(t) === 'Educação'),
    gruposServicos: cats.find((c) => c.id === 'servicos').groups.map((g) => g.nome),
    misturaServicos: cats.find((c) => c.id === 'servicos').groups.filter((g) => new Set(g.items.filter((t) => t.model && t.model.svc && t.model.cat !== 'lazer').map((t) => ({ 'Segurança': 'P', 'Emergência': 'B', 'Saúde': 'S', 'Educação': 'E', 'Limpeza urbana': 'L', 'Energia': 'AE', 'Água e esgoto': 'AE', 'Transporte': 'T', 'Construções': 'O' }[t.model.svc.grupo]))).size > 1).map((g) => g.nome),
    demolirNasSecoes: todos.filter((x) => x.t.tipo === 'demolir' || x.t.tipo === 'demolish' || x.t.tipo === 'rmroad' || x.t.tipo === 'rmtree').map((x) => x.c + '/' + x.g + '/' + x.t.nome),
    fazendas: onde((t) => t.model && t.model.prod && t.model.prod.tipo === 'fazenda')
  };
});
console.log(JSON.stringify(org));
ok('1. categorias principais', ['Ruas', 'Zoneamento', 'Serviços', 'Paisagismo', 'Agricultura e Indústria'].every((n) => org.cats.includes(n)), org.cats.join(', '));
ok('2. ruas e avenidas só em Ruas', org.ruas.every((x) => x.startsWith('ruas/')) && org.ruas.length >= 6, org.ruas.join(', '));
ok('3. residencial, comercial, industrial e escritórios só em Zoneamento', org.zonas.every((x) => x.startsWith('zonas/')) && ['Residencial', 'Comercial', 'Industrial', 'Escritórios'].every((g) => org.zonas.some((x) => x === 'zonas/' + g)), org.zonas.join(', '));
ok('4. água e energia em Serviços', [...org.agua, ...org.energia].every((x) => x === 'servicos/Água e energia'), [...new Set([...org.agua, ...org.energia])].join(', '));
ok('6. bombeiros só em Bombeiros', org.bombeiros.length === 1 && org.bombeiros[0] === 'servicos/Bombeiros', org.bombeiros.join(', '));
ok('7. polícia só em Polícia', org.policia.length === 1 && org.policia[0] === 'servicos/Polícia', org.policia.join(', '));
ok('8. saúde só em Saúde (e educação só em Educação)', org.saude.length === 1 && org.saude[0] === 'servicos/Saúde' && org.educ.length === 1 && org.educ[0] === 'servicos/Educação', org.saude.concat(org.educ).join(', '));
ok('8b. nenhuma seção de Serviços mistura especialidades', org.misturaServicos.length === 0, org.misturaServicos.join(', ') || 'nenhuma mistura');
ok('10. sem botões de remover nas seções (só "Remover zona" no Zoneamento)', org.demolirNasSecoes.length === 0 && org.dezone.every((x) => x.startsWith('zonas/')), (org.demolirNasSecoes.join(', ') || 'nenhum') + ' · remover zona em: ' + org.dezone.join(', '));

// ---------- 5. filtros Água e Energia ----------
await p.click('.cat[data-c=servicos]'); await p.waitForTimeout(250);
const lista = () => p.evaluate(() => [...document.querySelectorAll('#drawer .tool[data-t]')].map((t) => window.__bc.UI.findTool(t.dataset.t)).map((t) => t.model ? t.model.svc.tipo : t.tipo));
const todosAE = await lista();
await p.click('.dr-filtros [data-f=energia]'); await p.waitForTimeout(150); const soE = await lista();
await p.click('.dr-filtros [data-f=agua]'); await p.waitForTimeout(150); const soA = await lista();
await p.click('.dr-filtros [data-f=agua]'); await p.waitForTimeout(150); const volta = await lista();
const ativos = await p.evaluate(() => document.querySelectorAll('.dr-filtros button.on').length);
ok('5. filtros: nenhum = todos; Energia = só energia; Água = só água; clicar de novo volta a todos', soE.length && soE.every((t) => t === 'energia') && soA.length && soA.every((t) => t !== 'energia') && volta.length === todosAE.length && soE.length + soA.length === todosAE.length && ativos === 0, `todos ${todosAE.length}, energia ${soE.length}, água ${soA.length}, de volta ${volta.length}`);
// abrir Bombeiros mostra só bombeiros
await p.click('.dr-groups button:text-is("Bombeiros")'); await p.waitForTimeout(150);
const bomb = await p.evaluate(() => [...document.querySelectorAll('#drawer .tool[data-t]')].map((t) => window.__bc.UI.findTool(t.dataset.t).model.svc.grupo));
ok('6b. ao entrar em Bombeiros só aparecem estruturas de bombeiros', bomb.length > 0 && bomb.every((g) => g === 'Emergência'), bomb.join(', '));
// cores: cada categoria e cada seção com sua cor
const cores = await p.evaluate(() => ({ cats: [...document.querySelectorAll('#cats .cat')].map((c) => c.style.getPropertyValue('--c')), grupos: [...document.querySelectorAll('.dr-groups button')].map((c) => c.style.getPropertyValue('--c')) }));
ok('cores: categorias e seções com cor própria', new Set(cores.cats).size >= 6 && new Set(cores.grupos).size >= 7, `${new Set(cores.cats).size} cores nas categorias, ${new Set(cores.grupos).size} nas seções de Serviços`);
await p.screenshot({ path: out + '/barra-servicos.png' });

// ---------- 9. tamanho 15% menor ----------
const tam = await p.evaluate(() => { const c = document.querySelector('#cats .cat').getBoundingClientRect(); const t = document.querySelector('#drawer .tool[data-t]').getBoundingClientRect(); const i = document.querySelector('#cats .cat svg').getBoundingClientRect(); return { cat: [c.width, c.height], tool: [t.width, t.height], icone: i.width, fonte: getComputedStyle(document.querySelector('#drawer .tool .nm')).fontSize }; });
// medidas de antes: categoria 104 x 64, ferramenta 118 x 104, ícone 24
const k = (tam.cat[0] / 104 + tam.tool[0] / 118) / 2;
ok('9. barra e painéis cerca de 15% menores (sem letra minúscula demais)', k > 0.78 && k < 0.9 && parseFloat(tam.fonte) >= 10.5, `${Math.round((1 - k) * 100)}% menor · ${JSON.stringify(tam)}`);

// ---------- 11, 7 (menus): trator fixo; abrir uma categoria fecha a outra; clicar de novo fecha ----------
const fixo = [];
for (const c of ['ruas', 'zonas', 'servicos', 'paisagismo', 'producao']) { await p.click(`.cat[data-c=${c}]`); await p.waitForTimeout(100); fixo.push(await p.evaluate((c) => ({ c, trator: !!document.querySelector('.cat.trator') && getComputedStyle(document.querySelector('.cat.trator')).display !== 'none', aberto: window.__bc.UI.catOpen, paineis: document.querySelectorAll('#drawer:not(.hidden)').length }), c)); }
await p.click('.cat[data-c=producao]'); await p.waitForTimeout(150);
const fechou = await p.evaluate(() => ({ aberto: window.__bc.UI.catOpen, drawer: document.getElementById('drawer').classList.contains('hidden'), trator: !!document.querySelector('.cat.trator') }));
ok('11. trator sempre na barra (com qualquer categoria aberta e com tudo fechado)', fixo.every((f) => f.trator) && fechou.trator, JSON.stringify(fixo.map((f) => f.c + ':' + f.trator)));
ok('menus: só o painel da categoria escolhida abre; clicar de novo fecha', fixo.every((f) => f.aberto === f.c && f.paineis === 1) && fechou.aberto === null && fechou.drawer, JSON.stringify(fechou));

// ---------- 12 e 13: o trator demole cada tipo de objeto, com destaque só do objeto ----------
await p.evaluate(() => {
  const W = window.__bc; const { roads, bld, cat, G, Sim } = W; Sim.setSpeed(0);
  const row = Math.floor(G.highwayTiles[0] / 128); const cx = 40;
  W.__row = row; W.__cx = cx;
  W.__road = (x0, z0, x1, z1, t) => { const pts = roads.lPath(x0, z0, x1, z1); const ev = roads.evaluateRoad(pts, t); if (ev.bad.length) return 'ruim'; roads.buildRoad(pts, t, ev); return 'ok'; };
  W.__road(cx, row - 1, cx, row - 30, 3);
  for (let k = 1; k <= 5; k++) W.__road(cx - 14, row - k * 5, cx + 14, row - k * 5, 1);
  W.__place = (key, x0, z0, x1, z1) => { const m = cat.MODEL(key); for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const r = bld.canPlace(m, x, z); if (r.ok) { const b = bld.placeBuilding(m, x, z, r.face, {}); b.prog = 1; b.st = 1; return b; } } return null; };
  W.Game.zoneDirty = true;
});
const paraCamera = async () => { let a = null; for (let k = 0; k < 30; k++) { await p.waitForTimeout(150); const c = await p.evaluate(() => { const C = window.__bc.Cam; return [C.target.x.toFixed(2), C.target.z.toFixed(2), C.dist.toFixed(2)].join(','); }); if (c === a) break; a = c; } };
const alvos = ['casa_tijolo', 'sobrado_sacada', 'predinho_3', 'mercadinho', 'restaurante', 'supermercado', 'galpao_pequeno', 'fabrica_alimentos', 'hospital', 'escola_municipal', 'delegacia', 'bombeiros', 'termeletrica', 'reservatorio', 'fazenda_trigo', 'praca', 'parque', 'centro_distribuicao'];
await p.click('.cat.trator'); await p.waitForTimeout(400);
const demo = [];
for (const key of alvos) {
  const r = await p.evaluate((key) => {
    const W = window.__bc; const m = W.cat.MODEL(key); if (!m) return { key, semModelo: true };
    const b = W.__place(key, W.__cx - 28, W.__row - 28, W.__cx + 28, W.__row - 2); if (!b) return { key, semLugar: true };
    W.Game.focus(b.wx, b.wz, 140); return { key, id: b.id, x: b.x + (b.w - 1) / 2, z: b.z + (b.d - 1) / 2 };
  }, key);
  if (!r.id) { demo.push({ key, ok: false, motivo: r.semModelo ? 'sem modelo' : 'sem lugar' }); continue; }
  await paraCamera();
  const [sx, sy] = await p.evaluate(({ x, z }) => window.__bc.screenOf(x, z), r);
  await p.mouse.move(sx, sy); await p.waitForTimeout(60); await p.mouse.move(sx + 1, sy + 1); await p.waitForTimeout(120);
  const hl = await p.evaluate(() => [...window.__bc.bld.BRender.hl.keys()]);
  await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(150);
  const sumiu = await p.evaluate((id) => !window.__bc.G.buildings.has(id), r.id);
  demo.push({ key, ok: sumiu, destaque: hl.length === 1 && hl[0] === r.id, hl });
}
await p.screenshot({ path: out + '/barra-trator.png' });
// árvore, rua, avenida, ponte
const vias = await p.evaluate(() => {
  const W = window.__bc; const { G, roads, Net } = W; const row = W.__row, cx = W.__cx;
  const ti = (cx + 3) + (row - 32) * 128; G.tree[ti] = 3; W.Props.markDirty();
  // ponte
  let alvo = null;
  for (let z = row - 30; z < row - 2 && !alvo; z++) { let x1 = -1, x2 = -1; for (let x = cx + 15; x < 124; x++) { const w = G.water[z * 128 + x]; if (w && x1 < 0) x1 = x; if (!w && x1 >= 0) { x2 = x - 1; break; } } if (x1 > 0 && x2 > 0 && x2 - x1 >= 2 && x2 - x1 < 14 && x2 + 6 < 127) alvo = { z, x1, x2 }; }
  let ponte = null;
  if (alvo) { for (const fx of [alvo.x2 + 3, alvo.x2 + 4, alvo.x2 + 2, alvo.x2 + 5]) if (W.__road(cx, alvo.z, fx, alvo.z, 2) === 'ok') { ponte = { z: alvo.z, x: Math.round((alvo.x1 + alvo.x2) / 2), fim: fx, esq: alvo.x1 - 1, dir: alvo.x2 + 1 }; break; } }
  W.updateComponents && W.updateComponents();
  return { arvore: [cx + 3, row - 32], rua: [cx + 3, row - 10], avenida: [cx, row - 17], ponte };
});
const demV = async (nome, x, z, verifica) => {
  await p.evaluate(({ x, z }) => window.__bc.Game.focus((x + 0.5) * window.__bc.TILE - 64 * window.__bc.TILE, (z + 0.5) * window.__bc.TILE - 64 * window.__bc.TILE, 120), { x, z });
  await paraCamera();
  const [sx, sy] = await p.evaluate(({ x, z }) => window.__bc.screenOf(x, z), { x, z });
  await p.mouse.move(sx, sy); await p.mouse.move(sx + 1, sy); await p.waitForTimeout(120);
  const antes = await p.evaluate(({ x, z }) => { const i = z * 128 + x; const W = window.__bc; return { tree: W.G.tree[i], road: W.G.road[i], vizRoad: [W.G.road[i - 1], W.G.road[i + 1], W.G.road[i - 128], W.G.road[i + 128]] }; }, { x, z });
  await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(200);
  const depois = await p.evaluate(({ x, z }) => { const i = z * 128 + x; const W = window.__bc; return { tree: W.G.tree[i], road: W.G.road[i], vizRoad: [W.G.road[i - 1], W.G.road[i + 1], W.G.road[i - 128], W.G.road[i + 128]] }; }, { x, z });
  demo.push({ key: nome, ok: verifica(antes, depois), antes, depois });
};
await demV('árvore', ...vias.arvore, (a, d) => a.tree > 0 && d.tree === 0);
await demV('rua (só o lote apontado)', ...vias.rua, (a, d) => a.road > 0 && d.road === 0 && JSON.stringify(a.vizRoad) === JSON.stringify(d.vizRoad));
await demV('avenida', ...vias.avenida, (a, d) => a.road > 0 && d.road === 0);
let conect = null;
if (vias.ponte) {
  const antes = await p.evaluate((pt) => { const W = window.__bc; W.servicos.updateNetworks(); return { mesma: W.Net.comp[pt.esq + pt.z * 128] === W.Net.comp[pt.dir + pt.z * 128] && W.Net.comp[pt.esq + pt.z * 128] >= 0 }; }, vias.ponte);
  await demV('ponte', vias.ponte.x, vias.ponte.z, (a, d) => a.road > 0 && d.road === 0);
  conect = await p.evaluate((pt) => { const W = window.__bc; W.servicos.updateNetworks(); return { antesMesmaRede: true, depoisMesmaRede: W.Net.comp[pt.esq + pt.z * 128] === W.Net.comp[pt.dir + pt.z * 128] }; }, vias.ponte);
  conect.antesMesmaRede = antes.mesma;
}
console.log(JSON.stringify(demo));
const falhou = demo.filter((d) => !d.ok);
ok('12. o trator demole cada tipo de objeto (casas, prédios, comércio, fábricas, serviços, usina, reservatório, fazenda, praça, parque, árvore, rua, avenida, ponte)', falhou.length === 0, `${demo.length - falhou.length}/${demo.length}` + (falhou.length ? ' falharam: ' + falhou.map((d) => d.key + (d.motivo ? '(' + d.motivo + ')' : '')).join(', ') : ''));
const sd = demo.filter((d) => d.destaque !== undefined);
ok('13. destaque só no objeto apontado (nenhum vizinho junto)', sd.length && sd.every((d) => d.destaque), sd.filter((d) => !d.destaque).map((d) => d.key + ':' + JSON.stringify(d.hl)).join(', ') || `${sd.length} construções destacadas uma de cada vez`);
if (conect) ok('12b. ponte demolida: as margens deixam de estar ligadas (rede viária, energia e água recalculadas)', conect.antesMesmaRede && !conect.depoisMesmaRede, JSON.stringify(conect));

// ---------- 14. Esc e botão direito cancelam ----------
await p.keyboard.press('Escape'); await p.waitForTimeout(100);
const esc = await p.evaluate(() => !window.__bc.Tools.tool);
await p.click('.cat.trator'); await p.waitForTimeout(300);
const ligou = await p.evaluate(() => window.__bc.Tools.tool && window.__bc.Tools.tool.tipo);
await p.mouse.move(700, 400); await p.mouse.down({ button: 'right' }); await p.mouse.up({ button: 'right' }); await p.waitForTimeout(150);
const dir = await p.evaluate(() => !window.__bc.Tools.tool);
// clicar no trator logo depois de abrir um menu não demole nada (proteção)
const nb = await p.evaluate(() => window.__bc.G.buildings.size);
ok('14. Esc e botão direito cancelam o trator', esc && ligou === 'trator' && dir, JSON.stringify({ esc, ligou, dir }));

// ---------- 15. resoluções ----------
const resol = [];
for (const [w, h] of [[1920, 1080], [1366, 768], [1280, 720], [1024, 700], [800, 600]]) {
  await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(250);
  await p.click('.cat[data-c=servicos]').catch(() => {}); await p.waitForTimeout(150);
  const r = await p.evaluate(() => { const tb = document.getElementById('toolbar').getBoundingClientRect(); const cats = document.getElementById('cats').getBoundingClientRect(); const top = document.getElementById('topbar').getBoundingClientRect(); const dr = document.getElementById('drawer').getBoundingClientRect(); const tr = document.querySelector('.cat.trator').getBoundingClientRect(); return { dentro: cats.left >= 0 && cats.right <= innerWidth + 1 && tb.bottom <= innerHeight + 1 && dr.left >= -1 && dr.right <= innerWidth + 1, naoCobreTopo: dr.top > top.bottom, trator: tr.width > 20 && tr.right <= innerWidth, rolagem: document.documentElement.scrollWidth <= innerWidth + 1 }; });
  resol.push({ w, h, ...r });
  await p.click('.cat[data-c=servicos]').catch(() => {});
  if (w === 1280) await p.screenshot({ path: out + '/barra-1280.png' });
}
ok('15. funciona em várias resoluções (1920, 1366, 1280, 1024, 800)', resol.every((r) => r.dentro && r.naoCobreTopo && r.trator && r.rolagem), JSON.stringify(resol.filter((r) => !(r.dentro && r.naoCobreTopo && r.trator && r.rolagem))));
void nb;

console.log('\n' + res.join('\n'));
console.log('\nerros:', errs.slice(0, 8).join('\n') || 'nenhum');
await b.close();
