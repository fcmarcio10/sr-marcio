// Barra inferior fixa e ícones novos: abre ruas, zoneamento, energia, água, polícia, bombeiros,
// saúde, educação e uma seção com poucos itens; confere que a barra não muda de tamanho nem de
// lugar, que as vagas vazias aparecem, que os ícones têm o mesmo tamanho e ficam centrados e que
// o trator não sai do lugar.
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const out = process.argv[2] || 'tests/out';
const URL = process.env.URL || 'http://localhost:5173/';
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1440, height: 860 } });
await p.addInitScript(() => localStorage.setItem('brasil-city-config-v2', JSON.stringify({ preset: 'baixa' })));
const errs = [];
p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
await p.goto(URL);
await p.waitForFunction(() => (window.__frames || 0) > 5, null, { timeout: 60000 });
await p.click('[data-act=nova]'); await p.click('[data-act=set][data-v=livre]'); await p.click('[data-act=criar]');
await p.waitForFunction(() => window.__bc.Game.running, null, { timeout: 60000 });
await p.waitForTimeout(800);
const res = [];
const ok = (n, c, d) => { const l = `${c ? 'OK   ' : 'FALHOU'} ${n}${d ? ' — ' + d : ''}`; res.push(l); console.log(l); };

const medir = () => p.evaluate(() => {
  const R = (el) => { const r = el.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10) / 10); };
  const dr = document.getElementById('drawer');
  const slots = [...dr.querySelectorAll('.dr-items .tool')];
  const cheios = slots.filter((s) => s.dataset.t);
  const icones = cheios.map((s) => { const sw = s.querySelector('.sw').getBoundingClientRect(); const ic = s.querySelector('.mini').getBoundingClientRect(); return { w: Math.round(ic.width), h: Math.round(ic.height), dx: Math.round((ic.x + ic.width / 2) - (sw.x + sw.width / 2)), dy: Math.round((ic.y + ic.height / 2) - (sw.y + sw.height / 2)), mini: !!s.querySelector('.mini'), foto: !!s.querySelector('img.foto') }; });
  const tam = slots.map((s) => { const r = s.getBoundingClientRect(); return Math.round(r.width) + 'x' + Math.round(r.height); });
  const vaz = slots.filter((s) => s.classList.contains('vazio'));
  return { drawer: R(dr), items: R(dr.querySelector('.dr-items')), topo: R(dr.querySelector('.dr-topo')), cats: R(document.getElementById('cats')), trator: R(document.querySelector('.cat.trator')), n: slots.length, cheios: cheios.length, vazios: vaz.length, vazioVisivel: vaz.length ? getComputedStyle(vaz[0]).visibility === 'visible' && vaz[0].getBoundingClientRect().width > 50 : true, tamanhos: [...new Set(tam)], icones, textoCabe: cheios.every((s) => s.querySelector('.nm').scrollHeight <= s.querySelector('.nm').clientHeight + 2 || getComputedStyle(s.querySelector('.nm')).webkitLineClamp === '2') };
});
const abrir = async (cat, grupo, filtro) => {
  if (await p.evaluate(() => window.__bc.UI.catOpen) !== cat) await p.click(`.cat[data-c=${cat}]`);
  if (grupo) await p.click(`.dr-groups button:text-is("${grupo}")`);
  if (filtro !== undefined) { const at = await p.evaluate(() => { const b = document.querySelector('.dr-filtros button.on'); return b ? b.dataset.f : null; }); if (at !== filtro) { if (filtro) await p.click(`.dr-filtros [data-f=${filtro}]`); else if (at) await p.click(`.dr-filtros [data-f=${at}]`); } }
  await p.waitForTimeout(250);
  return medir();
};
const casos = [
  ['1. ruas', 'ruas', null], ['2. zoneamento', 'zonas', 'Residencial'], ['3. energia', 'servicos', 'Água e energia', 'energia'], ['4. água', 'servicos', 'Água e energia', 'agua'],
  ['5. polícia', 'servicos', 'Polícia'], ['6. bombeiros', 'servicos', 'Bombeiros'], ['7. saúde', 'servicos', 'Saúde'], ['8. educação', 'servicos', 'Educação'],
  ['9. poucos itens (rotatórias)', 'ruas', 'Rotatórias'], ['zoneamento industrial', 'zonas', 'Industrial'], ['paisagismo', 'paisagismo', 'Árvores'], ['agricultura e indústria', 'producao', 'Fábricas'], ['administração', 'admin', 'Recursos']
];
const M = [];
for (const [nome, cat, grupo, filtro] of casos) { const m = await abrir(cat, grupo, filtro); M.push({ nome, ...m }); }
await p.click('.dr-filtros [data-f=agua]').catch(() => {});
console.log(M.map((m) => `${m.nome}: ${m.cheios} itens + ${m.vazios} vazios · barra ${m.drawer.join(',')}`).join('\n'));
const ref = M[0];
const igual = (a, b2) => a.every((v, i) => Math.abs(v - b2[i]) < 0.6);
for (const m of M.slice(0, 9)) ok(m.nome + ': abre com a barra do mesmo tamanho e no mesmo lugar', igual(m.drawer, ref.drawer) && igual(m.items, ref.items) && m.n === ref.n, `${m.cheios} itens, ${m.vazios} vazios`);
ok('10. a barra fica exatamente do mesmo tamanho em todas as categorias', M.every((m) => igual(m.drawer, ref.drawer) && igual(m.topo, ref.topo) && igual(m.items, ref.items)), JSON.stringify([...new Set(M.map((m) => m.drawer.join(',')))]));
const poucos = M.find((m) => m.nome.startsWith('9.'));
ok('11. com poucos itens, as vagas vazias continuam visíveis (sem quebrar o grid)', poucos.vazios > 0 && poucos.vazioVisivel && poucos.cheios + poucos.vazios === ref.n && poucos.tamanhos.length === 1, `${poucos.cheios} itens + ${poucos.vazios} vagas vazias, ${poucos.tamanhos.join(' / ')}`);
const ics = M.flatMap((m) => m.icones);
const tamIc = [...new Set(ics.map((i) => i.w + 'x' + i.h))];
ok('12. ícones: todos desenhados, mesmo tamanho e centrados no botão; botões iguais', ics.every((i) => i.mini) && tamIc.length === 1 && ics.every((i) => Math.abs(i.dx) <= 1 && Math.abs(i.dy) <= 1) && M.every((m) => m.tamanhos.length === 1 && m.tamanhos[0] === ref.tamanhos[0]), `${ics.length} ícones, tamanho ${tamIc.join(',')}, botões ${[...new Set(M.flatMap((m) => m.tamanhos))].join(',')}`);
ok('13. o trator fica parado no mesmo lugar em todas as categorias', M.every((m) => igual(m.trator, ref.trator) && igual(m.cats, ref.cats)), JSON.stringify(ref.trator));
// 14. trocar de categoria muitas vezes, medindo a cada quadro (nada encolhe nem pula)
const saltos = await p.evaluate(async () => {
  const dr = document.getElementById('drawer');
  const tam = new Set(); let quadros = 0;
  const ordem = ['ruas', 'servicos', 'zonas', 'paisagismo', 'producao', 'admin', 'ruas', 'zonas'];
  for (const c of ordem) {
    if (window.__bc.UI.catOpen !== c) document.querySelector(`.cat[data-c=${c}]`).click();
    for (let f = 0; f < 6; f++) { await new Promise((r) => requestAnimationFrame(r)); const r = dr.getBoundingClientRect(); if (!dr.classList.contains('hidden')) { tam.add(Math.round(r.width) + 'x' + Math.round(r.height) + '@' + Math.round(r.x)); quadros++; } }
  }
  return { tamanhos: [...tam], quadros };
});
ok('14. trocando de categoria (medindo quadro a quadro) a barra não encolhe nem deforma', saltos.tamanhos.length === 1, JSON.stringify(saltos));
// muitas construções: páginas com setas, mesmo tamanho
const pag = await p.evaluate(async () => {
  const U = window.__bc.UI;
  if (U.catOpen !== 'admin') document.querySelector('.cat[data-c=admin]').click();
  const cat = U.cats.find((c) => c.id === 'admin');
  // seção com mais itens que vagas (se houver), senão encolhe a janela até paginar
  return { maxItens: Math.max(...U.cats.flatMap((c) => c.groups.map((g) => g.items.length))), vagas: U.slotsPorPagina(), grupos: cat.groups.length };
});
await p.setViewportSize({ width: 820, height: 760 }); await p.waitForTimeout(400);
if (await p.evaluate(() => window.__bc.UI.catOpen) !== 'servicos') await p.click('.cat[data-c=servicos]');
await p.click('.dr-groups button:text-is("Água e energia")'); await p.waitForTimeout(200);
const fon = await p.evaluate(() => { const b = document.querySelector('.dr-filtros button.on'); return b ? b.dataset.f : null; });
if (fon) await p.click(`.dr-filtros [data-f=${fon}]`);
await p.waitForTimeout(250);
const pg1 = await medir();
const temSeta = await p.evaluate(() => !document.querySelector('.dr-pag').classList.contains('off'));
if (temSeta) { await p.click('.dr-pag [data-pg="1"]'); await p.waitForTimeout(200); }
const pg2 = await medir();
await p.screenshot({ path: out + '/barrafixa-pequena.png' });
ok('muitos itens numa tela pequena: passam em páginas (setas) sem mudar o tamanho da barra', temSeta && igual(pg1.drawer, pg2.drawer) && pg1.n === pg2.n && pg2.cheios > 0, JSON.stringify({ ...pag, p1: pg1.cheios + '+' + pg1.vazios, p2: pg2.cheios + '+' + pg2.vazios }));
await p.setViewportSize({ width: 1440, height: 860 }); await p.waitForTimeout(300);
for (const [c, g, arq] of [['servicos', 'Água e energia', 'energia'], ['ruas', 'Cruzamentos', 'ruas'], ['producao', 'Fazendas e plantações', 'producao']]) {
  if (await p.evaluate(() => window.__bc.UI.catOpen) !== c) await p.click(`.cat[data-c=${c}]`);
  await p.click(`.dr-groups button:text-is("${g}")`); await p.waitForTimeout(250);
  await p.screenshot({ path: `${out}/icones-${arq}.png`, clip: { x: 200, y: 600, width: 1040, height: 260 } });
}
console.log('\n' + res.join('\n'));
console.log('\nerros:', errs.slice(0, 8).join('\n') || 'nenhum');
await b.close();
