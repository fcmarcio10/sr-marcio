import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const out = 'tests/out';
const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 1440, height: 860 } });
const p = await ctx.newPage();
await p.addInitScript((pr) => { if (!localStorage.getItem('brasil-city-config-v2')) localStorage.setItem('brasil-city-config-v2', JSON.stringify({ preset: pr })); }, process.env.PRESET || 'baixa');
const errs = [];
p.on('console', m => { if (m.type()==='error') errs.push('console: '+m.text()); });
p.on('pageerror', e => errs.push('PAGEERR '+e.message+' '+(e.stack||'').split('\n').slice(0,3).join(' | ')));
await p.addInitScript(() => { window.__seed = 777; });
await p.goto('http://localhost:5173/');
await p.waitForFunction(() => (window.__frames||0) > 3, null, { timeout: 60000 });
await p.click('[data-act=nova]');
await p.fill('#f-name', 'Teste Interface');
await p.click('[data-act=set][data-v=sul]');
await p.click('[data-act=criar]');
await p.waitForFunction(() => window.__bc.Game.running, null, { timeout: 60000 });
await p.evaluate(() => window.__bc.Sim.setSpeed(0));
// câmera de cima sobre a rodovia
const row = await p.evaluate(() => Math.floor(window.__bc.G.highwayTiles[0] / 128));
await p.evaluate((row) => { const { Game } = window.__bc; Game.focus((60+0.5)*window.__bc.TILE-64*window.__bc.TILE, (row-7)*window.__bc.TILE-64*window.__bc.TILE, 400); }, row);
await p.keyboard.press('KeyV');
await p.waitForTimeout(3500);
const scr = async (x, z) => await p.evaluate(([x, z]) => window.__bc.screenOf(x, z), [x, z]);
const drag = async (a, c) => { const A = await scr(...a), C = await scr(...c); await p.mouse.move(A[0], A[1]); await p.mouse.down(); await p.mouse.move((A[0]+C[0])/2, (A[1]+C[1])/2, { steps: 4 }); await p.mouse.move(C[0], C[1], { steps: 4 }); await p.waitForTimeout(150); await p.mouse.up(); await p.waitForTimeout(200); };
// 1) estrada pela barra de ferramentas
await p.click('.cat[data-c=ruas]');
await p.click('.tool[data-t=r_coletora]');
await drag([60, row-1], [60, row-14]);
await p.click('.tool[data-t=r_rua]');
await drag([52, row-5], [68, row-5]);
await drag([52, row-10], [68, row-10]);
const roadsOk = await p.evaluate((row) => { const G = window.__bc.G; return [G.road[(row-8)*128+60], G.road[(row-5)*128+55], G.road[(row-10)*128+66]]; }, row);
console.log('ruas', roadsOk, 'tela', await scr(52, row-10), await scr(68, row-10));
await p.screenshot({ path: out + '/u0-ruas.png' });
// 2) zonas
await p.click('.cat[data-c=zonas]');
await p.click('.tool[data-t=z_rb]');
await drag([53, row-6], [59, row-9]);
await p.click('.dr-groups [data-g="1"]');
await p.click('.tool[data-t=z_cb]');
await drag([61, row-6], [67, row-9]);
const zonesOk = await p.evaluate((row) => { const G = window.__bc.G; return [G.zone[(row-7)*128+55], G.zone[(row-7)*128+64]]; }, row);
console.log('zonas', zonesOk);
// 3) posto de saúde pelo menu de serviços
await p.click('.cat[data-c=servicos]');
await p.click('.dr-groups button:text-is("Saúde")');
await p.click('.tool[data-t=p_ubs]');
let A = await scr(55, row-11);
await p.mouse.move(A[0], A[1], { steps: 3 }); await p.waitForTimeout(200);
await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(300);
console.log('dica:', (await p.evaluate(() => document.getElementById('tooltip').innerText)).replace(/\n/g, ' | '));
const ubs = await p.evaluate(() => [...window.__bc.G.buildings.values()].filter(b => window.__bc.cat.MODEL_BY_ID(b.m).key === 'ubs').length);
console.log('ubs', ubs);
await p.screenshot({ path: out + '/u1-ferramentas.png' });
await p.keyboard.press('Escape');
// 4) roda um pouco e clica numa construção
await p.evaluate(() => { const { Sim, Trips, Traffic, Peds } = window.__bc; for (let m=0;m<600;m++) Sim.minute(); });
await p.waitForTimeout(800);
const target = await p.evaluate(() => { const b = [...window.__bc.G.buildings.values()].find(b => b.st === 1 && b.residents); return b ? [b.x, b.z] : null; });
if (target) { A = await scr(...target); await p.mouse.click(A[0], A[1]); await p.waitForTimeout(500); }
const infoTxt = await p.evaluate(() => document.getElementById('info').innerText.slice(0, 200));
console.log('info:', infoTxt.replace(/\n/g, ' | '));
await p.screenshot({ path: out + '/u2-info.png' });
// 5) janelas
for (const w of ['orcamento', 'stats', 'transporte', 'metas', 'camadas', 'expandir', 'config']) {
  // as janelas abrem pela categoria Administração (e as configurações pelo botão de cima)
  if (w === 'config') await p.click('#tb-right [data-w=config]');
  else {
    const [gn, t] = { orcamento: ['Economia', 'w_orcamento'], stats: ['Estatísticas', 'w_stats'], transporte: ['Serviços', 'w_transporte'], metas: ['Estatísticas', 'w_metas'], camadas: ['Informações', 'w_camadas'], expandir: ['Informações', 'w_expandir'] }[w];
    if (await p.evaluate(() => window.__bc.UI.catOpen !== 'admin')) await p.click('.cat[data-c=admin]');
    await p.click(`.dr-groups button:text-is("${gn}")`); await p.click(`.tool[data-t=${t}]`);
  }
  await p.waitForTimeout(250);
  const t = await p.evaluate(() => document.querySelector('#windows .win h2')?.textContent);
  console.log('janela', w, t);
  if (w === 'stats') { for (const tab of ['din','emp','mob','srv']) { await p.click(`[data-tab=${tab}]`); await p.waitForTimeout(100); } }
  if (w === 'camadas') { await p.click('[data-act=layer][data-id=valor]'); await p.waitForTimeout(300); await p.screenshot({ path: out + '/u3-camada.png' }); await p.click('[data-act=layer][data-id=valor]'); }
  await p.click('#windows [data-act=close]');
}
// 6) salvar e carregar
await p.keyboard.press('Control+KeyS');
await p.waitForFunction(() => document.getElementById('notices').innerText.includes('Cidade salva'), null, { timeout: 30000 });
const before = await p.evaluate(() => ({ pop: window.__bc.Pop.count, b: window.__bc.G.buildings.size, money: Math.round(window.__bc.G.money), id: window.__bc.G.id }));
await p.reload();
await p.waitForFunction(() => (window.__frames||0) > 3, null, { timeout: 60000 });
const menuTxt = await p.evaluate(() => document.getElementById('menu').innerText);
console.log('menu:', menuTxt.replace(/\n/g,' | ').slice(0,200));
await p.click('[data-act=continuar]');
await p.waitForFunction(() => window.__bc.Game.running, null, { timeout: 60000 });
const after = await p.evaluate(() => ({ pop: window.__bc.Pop.count, b: window.__bc.G.buildings.size, money: Math.round(window.__bc.G.money), id: window.__bc.G.id }));
console.log('antes', JSON.stringify(before), 'depois', JSON.stringify(after));
// renomear e excluir pela lista
await p.click('#tb-menu'); await p.waitForTimeout(200);
await p.click('[data-act=carregar]'); await p.waitForTimeout(400);
await p.waitForSelector('.saves', { timeout: 20000 });
console.log('lista:', (await p.evaluate(() => document.querySelector('.saves').innerText)).replace(/\n/g,' | ').slice(0,200));
await p.screenshot({ path: out + '/u4-lista.png' });
console.log('ERROS:', errs.length ? errs.join('\n') : 'nenhum');
await b.close();
