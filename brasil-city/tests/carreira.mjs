import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 760 } });
await p.addInitScript((pr) => { if (!localStorage.getItem('brasil-city-config-v2')) localStorage.setItem('brasil-city-config-v2', JSON.stringify({ preset: pr })); }, process.env.PRESET || 'baixa');
const errs = []; p.on('pageerror', e => errs.push('PAGEERR '+e.message+' '+(e.stack||'').split('\n').slice(0,3).join(' | ')));
await p.addInitScript(() => { window.__seed = 31337; });
await p.goto('http://localhost:5173/');
await p.waitForFunction(() => (window.__frames||0) > 3, null, { timeout: 60000 });
await p.click('[data-act=nova]'); await p.click('[data-act=criar]');
await p.waitForFunction(() => window.__bc.Game.running, null, { timeout: 60000 });
const r0 = await p.evaluate(() => {
  const { G, roads, growth, bld, cat, Sim, Econ } = window.__bc;
  Sim.setSpeed(0);
  const spend = (v, c) => window.__bc.Econ && null;
  const row = Math.floor(G.highwayTiles[0]/128);
  const log = [];
  const road = (x0,z0,x1,z1,t) => { const pts = roads.lPath(x0,z0,x1,z1); const ev = roads.evaluateRoad(pts,t); if (ev.bad.length) return ev.bad[0][2]; roads.buildRoad(pts,t,ev); G.money -= ev.cost; return 'ok '+ev.cost; };
  // só a área inicial (setores do centro)
  for (let x = 50; x <= 76; x += 6) log.push(road(x, row-1, x, row-18, x===62?2:1));
  for (let z = row-6; z >= row-18; z -= 6) log.push(road(50, z, 76, z, 1));
  for (let z = row-18; z <= row-1; z++) for (let x = 50; x <= 76; x++) growth.setZone(x, z, z > row-6 ? 6 : (x > 68 ? 4 : 1));
  const place = (key) => { for (let z=row-9; z<row+10; z++) for (let x=56; x<80; x++) { const m=cat.MODEL(key); const r=bld.canPlace(m,x,z); if (r.ok) { bld.placeBuilding(m,x,z,r.face,{}); G.money -= m.custo; return key+' ok'; } } return key+' sem lugar'; };
  for (const k of ['eolica','eolica','poco','poco','ubs']) log.push(place(k));
  log.push('dinheiro '+Math.round(G.money));
  return log.join(' | ');
});
console.log(r0);
for (let d = 0; d < 6; d++) {
  const st = await p.evaluate(() => { const { G, Sim, Pop, Econ, S } = window.__bc; for (let m=0;m<720;m++) Sim.minute(); return { dia: G.day, h: G.minute/60|0, pop: Pop.count, money: Math.round(G.money), hrSaldo: Math.round((Econ.hourly.inc||0)-(Econ.hourly.exp||0)), metas: G.objectives.done.join(','), energia: S.power.served.toFixed(1)+'/'+S.power.supply.toFixed(1), hap: Econ.avgHap.toFixed(2), desemp: (Pop.stats.unemployed/Math.max(1,Pop.stats.workforce)).toFixed(2), dem: Object.values(Econ.demand).map(v=>v.toFixed(2)).join(' '), attr: (Econ.attract||0).toFixed(2), bloq: JSON.stringify(window.__bc.growth.Growth.blocked), zonas: (() => { const c = {}; for (const b of G.buildings.values()) { const k = (b.zone||'s')+':'+b.st; c[k]=(c[k]||0)+1; } return JSON.stringify(c); })(), vagas: JSON.stringify(Econ.jobs.freeByType), aguaB: [...G.buildings.values()].filter(b=>b.residents&&b.wa).length+'/'+[...G.buildings.values()].filter(b=>b.residents).length }; });
  console.log(JSON.stringify(st));
}
const worst = await p.evaluate(() => { const { G, S, cat, Pop } = window.__bc; const l = [...G.buildings.values()].filter(b=>b.residents||b.st===2).sort((a,b)=>a.hap-b.hap).slice(0,4); return l.map(b => { const i=b.z*128+b.x; const c = window.__bc.S.bCov.get(b.id)||{}; return { m: cat.MODEL_BY_ID(b.m).key, st: b.st, hap: b.hap.toFixed(2), pw: b.pw, wa: b.wa, se: b.se, saude: (c.saude||0).toFixed(2), pol: G.pollution[i].toFixed(2), cri: G.crime[i].toFixed(2), noi: G.noise[i].toFixed(2), lixo: (b.lixo||0).toFixed(1), acc: b.acc, crimeLvl: (b.crimeLvl||0).toFixed(2), res: b.residents, emp: b._res ? b._res.filter(q=>Pop.work[q]>=0).length : 0 }; }); });
console.log(JSON.stringify(worst));
console.log(errs.join('\n') || 'sem erros');
await b.close();
