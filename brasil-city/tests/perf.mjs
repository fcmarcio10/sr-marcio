import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 760 } });
await p.addInitScript((pr) => { if (!localStorage.getItem('brasil-city-config-v2')) localStorage.setItem('brasil-city-config-v2', JSON.stringify({ preset: pr })); }, process.env.PRESET || 'baixa');
const errs = [];
p.on('pageerror', e => errs.push('PAGEERR '+e.message+' '+(e.stack||'').split('\n').slice(0,3).join(' | ')));
p.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
await p.addInitScript(() => { window.__seed = 4242; });
await p.goto('http://localhost:5173/');
await p.waitForFunction(() => (window.__frames||0) > 3, null, { timeout: 60000 });
await p.click('[data-act=nova]'); await p.click('[data-act=set][data-v=livre]'); await p.click('[data-act=criar]');
await p.waitForFunction(() => window.__bc.Game.running, null, { timeout: 60000 });
const setup = await p.evaluate(() => {
  const { G, roads, growth, bld, cat, Sim, Transit } = window.__bc;
  Sim.setSpeed(0);
  const row = Math.floor(G.highwayTiles[0]/128);
  const road = (x0,z0,x1,z1,t) => { const pts = roads.lPath(x0,z0,x1,z1); const ev = roads.evaluateRoad(pts,t); if (!ev.bad.length) roads.buildRoad(pts,t,ev); return ev.bad.length; };
  let bad = 0;
  // grade de ruas de 60x40 lotes ao norte da rodovia, quadras de 6
  const X0 = 14, X1 = 74, Z0 = row-42, Z1 = row-1;
  for (let x = X0; x <= X1; x += 6) bad += road(x, Z1, x, Z0, (x-X0) % 24 === 0 ? 3 : 1);
  for (let z = Z1-5; z >= Z0; z -= 6) bad += road(X0, z, X1, z, (Z1-z) % 18 === 5 ? 4 : 2);
  // zonas variadas por bairro
  const pick = (x, z) => { const bx = Math.floor((x-X0)/12), bz = Math.floor((Z1-z)/12); const k = (bx*3+bz*7) % 9; return [1,1,2,4,3,5,6,7,8][k]; };
  for (let z = Z0; z <= Z1; z++) for (let x = X0; x <= X1; x++) growth.setZone(x, z, pick(x, z));
  const tryPlace = (key, n=1) => { let c=0; for (let z=Z0; z<Z1 && c<n; z+=3) for (let x=X0; x<X1 && c<n; x+=5) { const m=cat.MODEL(key); const r=bld.canPlace(m,x,z); if (r.ok) { const b=bld.placeBuilding(m,x,z,r.face,{pronto:true}); c++; } } return c; };
  const placed = {};
  for (const [k, n] of [['termeletrica',3],['subestacao',4],['escola_municipal',4],['escola_estadual',2],['ubs',5],['hospital',1],['delegacia',3],['bombeiros',2],['aterro',1],['coleta',2],['eta',3],['ete',3],['reservatorio',5],['parque',2],['praca',6],['universidade',1],['prefeitura',1],['estacionamento',3],['terminal',1]]) placed[k] = tryPlace(k, n);
  // captação: fonte de água "virtual" perto do rio
  for (let z=0; z<128; z++) for (let x=0; x<128; x++) { const m=cat.MODEL('captacao'); if (placed.cap >= 3) break; const r=bld.canPlace(m,x,z); if (r.ok) { bld.placeBuilding(m,x,z,r.face,{pronto:true}); placed.cap=(placed.cap||0)+1; } }
  // pontos e linhas
  const stops = []; for (let x = X0; x <= X1; x += 12) for (let z = Z1-5; z >= Z0; z -= 12) { const i = z*128+x+3; if (G.road[i]) { Transit.addStop(i); stops.push(i); } }
  for (let k=0;k<3;k++) Transit.createLine(stops.filter((_,j)=>j%3===k));
  return { bad, placed, stops: stops.length };
});
console.log('montagem', JSON.stringify(setup));
// simula vários dias medindo o tempo
for (let d = 0; d < 8; d++) {
  const r = await p.evaluate(() => {
    const { Sim, Trips, Traffic, Peds, G, Pop, Econ, S } = window.__bc;
    const t0 = performance.now(); let worst = 0;
    for (let m = 0; m < 720; m++) { const a = performance.now(); Sim.minute(); const dt = performance.now() - a; if (dt > worst) worst = dt; if (m % 4 === 0) { Trips.update(0.2, Sim.settings, 3); Traffic.update(0.15); Peds.update(0.15); } }
    const ms = performance.now() - t0;
    return { dia: G.day, h: (G.minute/60).toFixed(0), pop: Pop.count, bld: G.buildings.size, msPorMin: (ms/720).toFixed(2), pior: worst.toFixed(0), carros: Traffic.list.length, peds: Peds.list.length, desemp: (Pop.stats.unemployed/Math.max(1,Pop.stats.workforce)).toFixed(2), hap: Econ.avgHap.toFixed(2), energia: S.power.served.toFixed(1)+'/'+S.power.supply.toFixed(0), agua: Math.round(S.water.used)+'/'+S.water.supply, money: Math.round(G.money), dem: Object.values(Econ.demand).map(v=>v.toFixed(2)).join(' ') };
  });
  console.log(JSON.stringify(r));
}
// desenho: mede quadros com a câmera sobre a cidade
const fr = await p.evaluate(async () => {
  const { G, Game, R, Sim } = window.__bc;
  const row = Math.floor(G.highwayTiles[0]/128);
  Game.focus((44+0.5)*window.__bc.TILE-64*window.__bc.TILE, (row-20)*window.__bc.TILE-64*window.__bc.TILE, 420);
  Sim.setSpeed(1);
  await new Promise(r => setTimeout(r, 4000));
  const f0 = window.__frames, t0 = performance.now();
  await new Promise(r => setTimeout(r, 6000));
  const info = R.renderer.info;
  return { fps: ((window.__frames - f0) / ((performance.now()-t0)/1000)).toFixed(1), calls: info.render.calls, tris: info.render.triangles, geos: info.memory.geometries };
});
console.log('desenho (sem placa de vídeo)', JSON.stringify(fr));
await p.screenshot({ path: 'tests/out/p1-grande.png' });
console.log(errs.slice(0,10).join('\n') || 'sem erros');
await b.close();
