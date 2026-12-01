import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 760 } });
await p.addInitScript((pr) => { if (!localStorage.getItem('brasil-city-config-v2')) localStorage.setItem('brasil-city-config-v2', JSON.stringify({ preset: pr })); }, process.env.PRESET || 'baixa');
const errs = []; p.on('pageerror', e => errs.push('PAGEERR '+e.message+' '+(e.stack||'').split('\n').slice(0,3).join(' | ')));
await p.addInitScript(() => { window.__seed = 4242; });
await p.goto('http://localhost:5173/');
await p.waitForFunction(() => (window.__frames||0) > 3, null, { timeout: 60000 });
await p.click('[data-act=nova]'); await p.click('[data-act=set][data-v=livre]'); await p.click('[data-act=criar]');
await p.waitForFunction(() => window.__bc.Game.running, null, { timeout: 60000 });
const c = await p.evaluate(() => {
  const { G, roads, growth, bld, cat, Sim, Transit } = window.__bc;
  Sim.setSpeed(0);
  const row = Math.floor(G.highwayTiles[0]/128);
  const road = (x0,z0,x1,z1,t) => { const pts = roads.lPath(x0,z0,x1,z1); const ev = roads.evaluateRoad(pts,t); if (!ev.bad.length) roads.buildRoad(pts,t,ev); };
  const X0 = 30, X1 = 60, Z0 = row-25, Z1 = row-1;
  for (let x = X0; x <= X1; x += 6) road(x, Z1, x, Z0, x === 42 ? 3 : 1);
  for (let z = Z1-6; z >= Z0; z -= 6) road(X0, z, X1, z, z === Z1-12 ? 3 : 2);
  for (let z = Z0; z <= Z1; z++) for (let x = X0; x <= X1; x++) growth.setZone(x, z, Math.abs(x-42)<4 && Math.abs(z-(Z1-12))<5 ? 5 : ((x+z)%4===0 ? 4 : x < 42 ? 1 : (z < Z1-8 ? 2 : 6)));
  for (const [k] of [['termeletrica'],['eta'],['ete'],['escola_municipal'],['ubs'],['bombeiros'],['delegacia'],['aterro'],['praca'],['estacionamento']]) { let ok=false; for (let z=Z0-6; z<Z1 && !ok; z++) for (let x=X0-6; x<X1+6 && !ok; x++) { const m=cat.MODEL(k); const r=bld.canPlace(m,x,z); if (r.ok) { bld.placeBuilding(m,x,z,r.face,{pronto:true}); ok=true; } } }
  let best = null;
  for (let z=Z0; z<Z1; z++) for (let x=X1; x<128; x++) if (G.water[z*128+x]) { const d = x - X1; if (!best || d < best[2]) best = [x, z, d]; }
  if (best) { road(X1, best[1], best[0]-3, best[1], 2); const m=cat.MODEL('captacao'); let ok=false; for (let z=best[1]-3; z<best[1]+3 && !ok; z++) for (let x=best[0]-10; x<best[0] && !ok; x++) { const r=bld.canPlace(m,x,z); if (r.ok) { bld.placeBuilding(m,x,z,r.face,{pronto:true}); ok=true; } } }
  for (let k=0;k<3;k++) for (const r of [['reservatorio']]) { let ok=false; for (let z=Z0; z<Z1 && !ok; z+=4) for (let x=X0+k*10; x<X1 && !ok; x++) { const m=cat.MODEL('reservatorio'); const rr=bld.canPlace(m,x,z); if (rr.ok) { bld.placeBuilding(m,x,z,rr.face,{pronto:true}); ok=true; } } }
  const st = [[42, Z1-3],[42, Z1-15],[36, Z1-12],[54, Z1-12],[48, Z1-21]];
  for (const [x,z] of st) Transit.addStop(z*128+x);
  Transit.createLine(st.map(([x,z]) => z*128+x));
  for (let m=0;m<60*30;m++) Sim.minute();
  G.minute = 7*60+10;
  window.__bc.Trips.schedule();
  return { x: 42, z: Z1-12, pop: window.__bc.Pop.count };
});
console.log(JSON.stringify(c));
await p.evaluate(({x, z}) => { const { Game, G, cat } = window.__bc; const hs = [...G.buildings.values()].filter(b => cat.MODEL_BY_ID(b.m).cat === 'casa' && b.st === 1); const h = hs[Math.floor(hs.length/2)] || { wx: 0, wz: 0 }; Game.focus(h.wx, h.wz, 70); window.__bc.Sim.setSpeed(1); }, c);
await p.waitForTimeout(9000);
await p.screenshot({ path: 'tests/out/st0-casas.png' });
await p.evaluate(({x, z}) => { const { Game, G, cat } = window.__bc; const hs = [...G.buildings.values()].filter(b => ['resid','com','corp'].includes(cat.MODEL_BY_ID(b.m).cat) && b.st === 1); const h = hs[Math.floor(hs.length/3)] || { wx: 0, wz: 0 }; Game.focus(h.wx, h.wz, 90); }, c);
await p.waitForTimeout(9000);
await p.screenshot({ path: 'tests/out/st0-predios.png' });
await p.evaluate(({x, z}) => { window.__bc.Game.focus((x+0.5)*window.__bc.TILE-64*window.__bc.TILE+20, (z+0.5)*window.__bc.TILE-64*window.__bc.TILE+10, 110); }, c);
await p.waitForTimeout(6000);
const st = await p.evaluate(() => { const { Traffic, Peds, Inter, Incidents } = window.__bc; return { cars: Traffic.list.length, peds: Peds.list.length, esperando: Peds.list.filter(p=>p.waiting).length, atravessando: Peds.list.filter(p=>p.crossing).length, noPonto: Peds.list.filter(p=>p.state==='stop').length, onibus: Traffic.list.filter(v=>v.kind==='bus').length, sinais: [...Inter.values()].filter(I=>I.ctrl===1).length, stats: Traffic.stats, inc: Incidents.stats }; });
console.log(JSON.stringify(st));
await p.screenshot({ path: 'tests/out/st1-rua.png' });
await p.evaluate(() => { window.__bc.G.minute = 19*60+40; });
await p.waitForTimeout(8000);
await p.screenshot({ path: 'tests/out/st2-noite.png' });
console.log(errs.join('\n') || 'sem erros');
await b.close();
