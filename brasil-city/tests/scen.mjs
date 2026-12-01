import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const [reg, sc, name] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 760 } });
await p.addInitScript((pr) => { if (!localStorage.getItem('brasil-city-config-v2')) localStorage.setItem('brasil-city-config-v2', JSON.stringify({ preset: pr })); }, process.env.PRESET || 'baixa');
const errs = []; p.on('pageerror', e => errs.push('PAGEERR '+e.message));
await p.addInitScript(() => { window.__seed = 99; });
await p.goto('http://localhost:5173/');
await p.waitForFunction(() => (window.__frames||0) > 3, null, { timeout: 60000 });
await p.click('[data-act=nova]'); await p.click(`[data-act=set][data-v=${reg}]`); await p.click(`[data-act=set][data-v=${sc}]`); await p.click('[data-act=set][data-v=livre]'); await p.click('[data-act=criar]');
await p.waitForFunction(() => window.__bc.Game.running, null, { timeout: 60000 });
const info = await p.evaluate(() => {
  const { G, roads, growth, bld, cat, Sim } = window.__bc;
  Sim.setSpeed(0);
  const hw = G.highwayTiles; const mid = hw[Math.floor(hw.length/2)];
  const hx = mid % 128, hz = Math.floor(mid/128);
  const vertical = G.scenario === 'litoral';
  const road = (x0,z0,x1,z1,t) => { const pts = roads.lPath(x0,z0,x1,z1); const ev = roads.evaluateRoad(pts,t); if (!ev.bad.length) roads.buildRoad(pts,t,ev); return ev.bad.length ? ev.bad[0][2] : 'ok'; };
  const log = [];
  // bairro pequeno encostado na rodovia
  for (let k = -3; k <= 3; k++) {
    if (vertical) log.push(road(hx-1, hz+k*5, hx-20, hz+k*5, 1)); else log.push(road(hx+k*5, hz-1, hx+k*5, hz-20, 1));
  }
  if (vertical) { log.push(road(hx-10, hz-15, hx-10, hz+15, 2)); log.push(road(hx-20, hz-15, hx-20, hz+15, 1)); }
  else { log.push(road(hx-15, hz-10, hx+15, hz-10, 2)); log.push(road(hx-15, hz-20, hx+15, hz-20, 1)); }
  for (let z = hz-22; z <= hz+22; z++) for (let x = hx-22; x <= hx+22; x++) growth.setZone(x, z, ((x+z)>>3)%4===0 ? 4 : ((x>>4)%3===0 ? 2 : 1));
  const tryPlace = (key) => { for (let z=hz-22; z<hz+22; z++) for (let x=hx-22; x<hx+22; x++) { const m=cat.MODEL(key); const r=bld.canPlace(m,x,z); if (r.ok) { bld.placeBuilding(m,x,z,r.face,{pronto:true}); return 'ok'; } } return 'sem lugar'; };
  for (const k of ['usina_solar','eolica','eta','escola_municipal','ubs','praca']) log.push(k+':'+tryPlace(k));
  for (let z=0; z<128; z++) for (let x=0; x<128; x++) { const m=cat.MODEL('captacao'); if (Math.abs(x-hx)+Math.abs(z-hz) > 45) continue; const r=bld.canPlace(m,x,z); if (r.ok) { bld.placeBuilding(m,x,z,r.face,{pronto:true}); x=999; z=999; log.push('captacao ok'); } }
  for (let m=0;m<1440;m++) Sim.minute();
  return { log: log.join(','), pop: window.__bc.Pop.count, bld: G.buildings.size, hx, hz };
});
console.log(JSON.stringify(info));
await p.evaluate(({hx, hz}) => { const { Game, G } = window.__bc; G.minute = 16*60; Game.focus((hx+0.5)*window.__bc.TILE-64*window.__bc.TILE - (G.scenario==='litoral'?140:0), (hz+0.5)*window.__bc.TILE-64*window.__bc.TILE - (G.scenario==='litoral'?0:140), 520); window.__bc.Sim.setSpeed(1); }, info);
await p.waitForTimeout(9000);
await p.screenshot({ path: `tests/out/s-${name}.png` });
console.log(errs.join('\n') || 'sem erros');
await b.close();
