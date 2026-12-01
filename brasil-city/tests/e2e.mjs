import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const out = process.argv[2] || 'tests/out';
const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1440, height: 860 } });
await p.addInitScript((pr) => { if (!localStorage.getItem('brasil-city-config-v2')) localStorage.setItem('brasil-city-config-v2', JSON.stringify({ preset: pr })); }, process.env.PRESET || 'baixa');
const errs = [];
p.on('console', m => { if (m.type()==='error') errs.push('console: '+m.text()); });
p.on('pageerror', e => errs.push('PAGEERR '+e.message+' '+(e.stack||'').split('\n').slice(0,3).join(' | ')));
await p.goto('http://localhost:5173/');
await p.waitForFunction(() => (window.__frames||0) > 5, null, { timeout: 60000 });
await p.screenshot({ path: out + '/01-menu.png' });
await p.click('[data-act=nova]');
await p.click('[data-act=set][data-v=livre]');
await p.click('[data-act=criar]');
await p.waitForFunction(() => window.__bc.Game.running, null, { timeout: 60000 });
await p.waitForTimeout(1500);
await p.screenshot({ path: out + '/02-inicio.png' });
// monta uma cidade pelo código (mesmas funções das ferramentas)
const info = await p.evaluate(() => {
  const { roads, bld, cat, growth, G, Game } = window.__bc;
  const hw = G.highwayTiles; const row = Math.floor(hw[0] / 128);
  const road = (x0,z0,x1,z1,t) => { const pts = roads.lPath(x0,z0,x1,z1); const ev = roads.evaluateRoad(pts,t); if (ev.bad.length) return ev.bad[0]; roads.buildRoad(pts,t,ev); return 'ok'; };
  const log = [];
  // grade de ruas ao norte da rodovia
  const cx = 40;
  log.push(road(cx, row-1, cx, row-30, 3));
  for (let k=1;k<=5;k++) log.push(road(cx-14, row-k*5, cx+14, row-k*5, k===3?2:1));
  log.push(road(cx-14, row-1, cx-14, row-25, 1));
  log.push(road(cx+14, row-1, cx+14, row-25, 1));
  log.push(road(cx-7, row-5, cx-7, row-25, 1));
  log.push(road(cx+7, row-5, cx+7, row-25, 1));
  // zonas
  const zone = (x0,z0,x1,z1,z) => { for (let zz=z0; zz<=z1; zz++) for (let x=x0; x<=x1; x++) growth.setZone(x,zz,z); };
  zone(cx-13, row-24, cx-1, row-11, 1);
  zone(cx+1, row-24, cx+13, row-16, 2);
  zone(cx+1, row-14, cx+13, row-11, 4);
  zone(cx-13, row-9, cx-1, row-2, 6);
  zone(cx+1, row-9, cx+13, row-2, 4);
  Game.zoneDirty = true;
  // serviços
  const place = (key, x, z) => { const m = cat.MODEL(key); const r = bld.canPlace(m, x, z); if (!r.ok) return key+':'+r.motivo; const b = bld.placeBuilding(m, x, z, r.face, {}); b.prog = 0.95; return key+':ok'; };
  // procura lugares livres na beira da rua
  const tryPlace = (key) => { for (let z=row-30; z<row+8; z++) for (let x=cx-30; x<cx+30; x++) { const m=cat.MODEL(key); const r=bld.canPlace(m,x,z); if (r.ok) { const b=bld.placeBuilding(m,x,z,r.face,{}); b.prog=0.95; return key+':ok@'+x+','+z; } } return key+':sem lugar'; };
  for (const k of ['termeletrica','escola_municipal','ubs','delegacia','bombeiros','aterro','escola_estadual','praca','eta','ete']) log.push(tryPlace(k));
  // captação perto do rio: liga uma rua da cidade até a margem mais próxima
  let cap = 'cap?';
  const m = cat.MODEL('captacao');
  let best = null;
  for (let z=row-30; z<row; z++) for (let x=cx; x<128; x++) { if (G.water[z*128+x]) { const d = Math.abs(x-cx)+Math.abs(z-(row-12)); if (!best || d < best[2]) best = [x,z,d]; } }
  if (best) {
    const [wx, wz] = best;
    road(cx+14, row-12, wx-4, row-12, 2);
    for (let z=row-15; z<row-8; z++) for (let x=wx-12; x<wx; x++) { const r=bld.canPlace(m,x,z); if (r.ok) { const b=bld.placeBuilding(m,x,z,r.face,{}); b.prog=0.95; cap='captacao ok@'+x+','+z; z=999; break; } }
  }
  log.push(cap);
  // reservatório para levar a água mais longe
  log.push(tryPlace('reservatorio'));
  log.push(tryPlace('reservatorio'));
  // pontos e linha de ônibus
  const { Transit } = window.__bc;
  const stops = [[cx, row-3],[cx, row-12],[cx, row-22],[cx-14, row-20],[cx+14, row-20],[cx+14, row-8]];
  for (const [x,z] of stops) Transit.addStop(z*128+x);
  const l = Transit.createLine(stops.map(([x,z])=>z*128+x));
  log.push('linha '+l.nome+' '+l.buses);
  // semáforo e rotatória
  return log;
});
console.log(info.join('\n'));
await p.waitForTimeout(1000);
// pula tempo direto na simulação (sem esperar o desenho)
for (let k=0;k<10;k++) {
  const st = await p.evaluate(() => { const { Pop, G, Traffic, Peds, S, Econ, Trips, Sim } = window.__bc;
    for (let m=0;m<180;m++) { Sim.minute(); if (m%5===0) { Trips.update(0.2, Sim.settings, 3); Traffic.update(0.6); Peds.update(0.6); } }
    return { dia: G.day, hora: (G.minute/60).toFixed(1), pop: Pop.count, bld: G.buildings.size, carros: Traffic.list.length, peds: Peds.list.length, pw: S.power.supply.toFixed(1)+'/'+S.power.demand.toFixed(2), agua: Math.round(S.water.used)+'/'+S.water.supply, dem: Object.values(Econ.demand).map(v=>v.toFixed(2)).join(' '), money: Math.round(G.money), trips: Trips.today.total, emp: Pop.stats.workers+'/'+Pop.stats.workforce, hap: Econ.avgHap.toFixed(2), tr: JSON.stringify(Traffic.stats), bus: G.stats.busRidersToday||0, inc: JSON.stringify(window.__bc.Incidents.stats), cong: Econ.congestion.toFixed(2) }; });
  console.log(JSON.stringify(st));
}
await p.evaluate(() => { const { G } = window.__bc; const hw = G.highwayTiles; const row = Math.floor(hw[0]/128); window.__bc.Game.focus((40+0.5)*window.__bc.TILE-64*window.__bc.TILE, (row-12)*window.__bc.TILE-64*window.__bc.TILE, 260); });
await p.evaluate(() => window.__bc.Sim.setSpeed(1));
await p.waitForTimeout(12000);
await p.screenshot({ path: out + '/03-cidade.png' });
await p.evaluate(() => { const { G } = window.__bc; const row = Math.floor(G.highwayTiles[0]/128); window.__bc.Game.focus((44+0.5)*window.__bc.TILE-64*window.__bc.TILE, (row-14)*window.__bc.TILE-64*window.__bc.TILE, 95); });
await p.waitForTimeout(6000);
await p.screenshot({ path: out + '/04-perto.png' });
await p.evaluate(() => { window.__bc.G.minute = 20*60+30; });
await p.evaluate(() => { const { G } = window.__bc; const row = Math.floor(G.highwayTiles[0]/128); window.__bc.Game.focus((40+0.5)*window.__bc.TILE-64*window.__bc.TILE, (row-12)*window.__bc.TILE-64*window.__bc.TILE, 300); });
await p.waitForTimeout(7000);
await p.screenshot({ path: out + '/05-noite.png' });
const st = await p.evaluate(() => { const { Traffic, G, Transit } = window.__bc; return { buses: Traffic.list.filter(v=>v.kind==='bus').map(v=>v.load+'/'+v.pi+'/'+v.path.length), lines: G.lines.map(l=>l.ok+':'+l.stats.hoje), stops: [...G.stops.values()].map(s=>Object.values(s.wait).reduce((a,b)=>a+b,0)) }; });
console.log(JSON.stringify(st));
console.log(errs.slice(0,20).join('\n'));
await b.close();
