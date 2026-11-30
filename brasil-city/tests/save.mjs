import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1000, height: 700 } });
await p.addInitScript((pr) => { if (!localStorage.getItem('brasil-city-config-v2')) localStorage.setItem('brasil-city-config-v2', JSON.stringify({ preset: pr })); }, process.env.PRESET || 'baixa');
p.on('pageerror', e => console.log('PAGEERR '+e.message));
await p.goto('http://localhost:5173/');
await p.waitForFunction(() => (window.__frames||0) > 3, null, { timeout: 60000 });
await p.click('[data-act=nova]'); await p.click('[data-act=criar]');
await p.waitForFunction(() => window.__bc.Game.running, null, { timeout: 60000 });
await p.evaluate(() => { const { G, roads, growth, Sim } = window.__bc; const row = Math.floor(G.highwayTiles[0]/128);
  const road = (x0,z0,x1,z1,t) => { const pts = roads.lPath(x0,z0,x1,z1); const ev = roads.evaluateRoad(pts,t); roads.buildRoad(pts,t,ev); };
  road(60,row-1,60,row-14,2); road(52,row-5,68,row-5,1);
  for (let z=row-9; z<=row-2; z++) for (let x=53;x<=67;x++) growth.setZone(x,z, x<60?1:4);
  for (let m=0;m<700;m++) Sim.minute();
  G.money = 555; });
await p.click('#tb-right [data-w=config]'); await p.click('#windows [data-act=close]');
await p.keyboard.press('Control+KeyS'); await p.waitForTimeout(1500);
console.log(await p.evaluate(() => document.getElementById('notices').innerText));
const r = await p.evaluate(async () => {
  const { G, Storage, roads } = window.__bc;
  try { await Storage.save(); } catch (e) { return 'ERRO ' + e.message + ' ' + e.name; }
  const l = await Storage.list();
  return JSON.stringify(l.map(x => x.meta));
});
console.log(r);
await b.close();
