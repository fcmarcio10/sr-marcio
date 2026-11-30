import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1000, height: 700 } });
await p.addInitScript((pr) => { if (!localStorage.getItem('brasil-city-config-v2')) localStorage.setItem('brasil-city-config-v2', JSON.stringify({ preset: pr })); }, process.env.PRESET || 'baixa');
const errs = [];
p.on('pageerror', e => errs.push('PAGEERR '+e.message+' '+(e.stack||'').split('\n').slice(0,4).join(' | ')));
await p.goto('http://localhost:5173/');
await p.waitForFunction(() => (window.__frames||0) > 3, null, { timeout: 60000 });
await p.click('[data-act=nova]'); await p.click('[data-act=set][data-v=livre]'); await p.click('[data-act=criar]');
await p.waitForFunction(() => window.__bc.Game.running, null, { timeout: 60000 });
const res = await p.evaluate((mode) => {
  const { roads, G, Traffic, Inter, Sim, bld, cat } = window.__bc;
  Sim.setSpeed(0);
  const row = Math.floor(G.highwayTiles[0] / 128);
  const road = (x0,z0,x1,z1,t) => { const pts = roads.lPath(x0,z0,x1,z1); const ev = roads.evaluateRoad(pts,t); roads.buildRoad(pts,t,ev); };
  const cx = 40;
  for (let k=1;k<=5;k++) road(cx-20, row-k*5, cx+20, row-k*5, k===3?3:1);
  for (let k=-4;k<=4;k++) road(cx+k*5, row-1, cx+k*5, row-25, k===0?3:1);
  // pega lotes de via aleatórios e cria viagens
  const tiles = []; for (let i=0;i<128*128;i++) if (G.road[i] && G.road[i]!==5) tiles.push(i);
  let spawned = 0;
  const log = [];
  const T0 = performance.now();
  const dt = 0.05;
  const per = []; let lastA = 0;
  for (let step=0; step<24000; step++) {
    if (step % 1200 === 0) { per.push(Traffic.stats.arrived - lastA); lastA = Traffic.stats.arrived; }
    if (step % 10 === 0 && Traffic.list.length < 220) {
      const a = tiles[Math.floor(Math.random()*tiles.length)], c = tiles[Math.floor(Math.random()*tiles.length)];
      if (Traffic.spawn(['popular','sedan','caminhao','onibus','moto'][spawned%5], a, c, {})) spawned++;
    }
    window.__bc.Sim.tick ? null : null;
    // semáforos e trânsito
    window.__bc.Traffic.update(dt);
    window.__updSig && window.__updSig(dt);
    for (const v of Traffic.list) if (v.stuck > 35 && !v.logged) {
      v.logged = true;
      const I = v.reqI >= 0 ? Inter.get(v.reqI) : null;
      const seg = v.seg;
      log.push([v.type, v.why || (I ? 'req?' : 'gap'), seg.inter ? 'inInter' : seg.turn ? 'turn' : seg.end ? 'end' : seg.start ? 'start' : 'str', I ? I.ctrl : -1, v.whyV ? (v.whyV.stuck>20?'otherStuck':'otherMoving')+':'+(v.whyV.why||'') : '', I ? I.inside.size : 0].join(' '));
    }
  }
  const cnt = {}; for (const l of log) { const k = l.split(' ').slice(1,3).join(' '); cnt[k] = (cnt[k]||0)+1; } const hist = {}; for (const v of Traffic.list) { const k = (v.speed>1?'mov':'stop')+':'+(v.why||'-')+':'+(v.waitRed?'R':'')+(v.blocker?'B':''); hist[k]=(hist[k]||0)+1; } const ctrl={}; for (const I of Inter.values()) ctrl[I.ctrl]=(ctrl[I.ctrl]||0)+1; const chains = []; const desc = (v) => `${v.id}:${v.type}@${v.seg.i}${v.seg.inter?'I':''}${v.seg.turn?'T':''}${v.seg.start?'S':''}${v.seg.end?'E':''} in${v.seg.inSide} out${v.seg.outSide} s${v.s.toFixed(1)}/${v.seg.len.toFixed(1)} sp${v.speed.toFixed(1)} why:${v.why||''} next:${v.nseg?(v.nseg.i+(v.nseg.inter?'I':'')+' '+v.nseg.inSide+'>'+v.nseg.outSide):'-'} gr:${v.granted}`;
  for (const v0 of Traffic.list.slice(0,6)) { let v = v0; const seen = new Set(); const ch = []; for (let k=0;k<12 && v && !seen.has(v);k++) { seen.add(v); ch.push(desc(v)); v = v.why ? v.whyV : v.blocker; } if (v && seen.has(v)) ch.push('CICLO->'+v.id); chains.push(ch.join('\n   ')); }
  const I6 = Inter.get(6706); const sig = I6 ? {ph: I6.phase, t: I6.t.toFixed(1), ctrl: I6.ctrl, inside: [...I6.inside].map(v=>v.id+':'+v.type+':'+v.seg.i+':'+(v.seg.inter?'I':'')+v.s.toFixed(1)+':'+v.why+(v.blocker?'B'+v.blocker.id:'')), ped: I6.ped, appr: [...I6.approach.keys()].map(v=>v.id)} : null;
  return { sig, per, chains, hist, ctrl, cnt, spawned, alive: Traffic.list.length, stats: Traffic.stats, ms: Math.round(performance.now()-T0) };
});
console.log(res.chains.join('\n')); delete res.chains; console.log(JSON.stringify(res));
console.log(errs.join('\n'));
await b.close();
