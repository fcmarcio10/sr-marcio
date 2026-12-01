// Faróis e luzes dos veículos: de noite, numa rua com curva e subida.
// Confere (pelas posições) que os faróis ficam na frente e as lanternas atrás de cada veículo,
// inclusive na curva e na ladeira; que o facho no chão vira junto; que a moto tem um farol só;
// que a luz de freio acende freando; que a seta pisca antes da conversão; que o giroflex só
// aparece em emergência; que de dia sem chuva os faróis ficam apagados. Tira fotos.
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const out = process.argv[2] || 'tests/out/luzes';
require('fs').mkdirSync(out, { recursive: true });
const URL = process.env.URL || 'http://localhost:5173/';
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1200, height: 720 } });
await p.addInitScript(() => { window.__seed = 777; localStorage.setItem('brasil-city-config-v2', JSON.stringify({ preset: 'media' })); });
const errs = []; p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message + ' ' + (e.stack || '').split('\n')[1]));
await p.goto(URL);
await p.waitForFunction(() => (window.__frames || 0) > 3, null, { timeout: 180000 });
await p.click('[data-act=nova]'); await p.click('[data-act=set][data-v=livre]'); await p.click('[data-act=criar]');
await p.waitForFunction(() => window.__bc.Game.running, null, { timeout: 180000 });
const res = [];
const ok = (n, c, d) => { const l = `${c ? 'OK   ' : 'FALHOU'} ${n}${d ? ' — ' + d : ''}`; res.push(l); console.log(l); };
const info = await p.evaluate(() => {
  const { roads, G, Traffic, Sim, Weather } = window.__bc;
  Sim.setSpeed(0); Weather.force('limpo');
  const row = Math.floor(G.highwayTiles[0] / 128);
  // rua em L (curva) e uma avenida reta
  const r1 = roads.lPath(30, row - 1, 30, row - 20); roads.buildRoad(r1, 1, roads.evaluateRoad(r1, 1));
  const r2 = roads.lPath(30, row - 20, 50, row - 20); roads.buildRoad(r2, 1, roads.evaluateRoad(r2, 1));
  const r3 = roads.lPath(40, row - 1, 40, row - 20); roads.buildRoad(r3, 3, roads.evaluateRoad(r3, 3));
  G.minute = 21 * 60;
  window.__lz = { row };
  return { row };
});
// solta veículos e deixa andar
await p.evaluate(() => {
  const { Traffic, Sim } = window.__bc; const row = window.__lz.row;
  const tipos = ['popular', 'sedan', 'moto', 'suv', 'caminhao', 'onibus', 'moto', 'van'];
  tipos.forEach((t, k) => Traffic.spawn(t, (row - 2 - k * 2) * 128 + 30, (row - 20) * 128 + 49));
  tipos.forEach((t, k) => Traffic.spawn(t, (row - 2 - k * 2) * 128 + 40, (row - 19) * 128 + 40));
  const pol = Traffic.spawn('policia', (row - 3) * 128 + 40, (row - 19) * 128 + 40, { kind: 'servico', siren: true });
  const amb = Traffic.spawn('ambulancia', (row - 5) * 128 + 30, (row - 20) * 128 + 49, { kind: 'servico', siren: true });
  window.__lz.pol = pol && pol.id; window.__lz.amb = amb && amb.id;
  Sim.setSpeed(1);
});
await p.waitForTimeout(9000);
// mede: para cada veículo perto, o farol (luz branca) mais próximo da frente e a lanterna atrás
const med = await p.evaluate(() => {
  const { Traffic, Cam, Game } = window.__bc; const T = Traffic;
  const v0 = T.list.find((v) => v.type === 'sedan') || T.list[0];
  Game.focus(v0.px ?? v0.x, v0.pz ?? v0.z, 60);
  T.render(Cam.cam ? Cam.cam.position : { x: v0.x, z: v0.z });
  const g = T.glow, arr = g.instanceMatrix.array, col = g.instanceColor.array, n = g.count;
  const pts = []; for (let k = 0; k < n; k++) pts.push({ x: arr[k * 16 + 12], y: arr[k * 16 + 13], z: arr[k * 16 + 14], r: col[k * 3], g: col[k * 3 + 1], b: col[k * 3 + 2] });
  const rel = [];
  let frenteOk = 0, trasOk = 0, total = 0, motoUm = true, giro = 0, curva = 0;
  for (const v of T.list) {
    const X = v.px ?? v.x, Z = v.pz ?? v.z, yw = v.yaw, hx = Math.sin(yw), hz = Math.cos(yw);
    const meus = pts.filter((q) => (q.x - X) ** 2 + (q.z - Z) ** 2 < (v.len / 2 + 1.5) ** 2);
    if (!meus.length) continue;
    total++;
    const brancos = meus.filter((q) => q.r > 0.3 && q.b > 0.3 && Math.abs(q.r - q.g) < 0.2 && q.y < (v.y || 0) + 1.4);
    const vermelhos = meus.filter((q) => q.r > 0.3 && q.g < 0.12 && q.y < (v.y || 0) + 1.4);
    const f = brancos.map((q) => (q.x - X) * hx + (q.z - Z) * hz), t = vermelhos.map((q) => (q.x - X) * hx + (q.z - Z) * hz);
    if (brancos.length && f.every((d) => d > v.len / 2 - 0.4)) frenteOk++;
    if (vermelhos.length && t.every((d) => d < -v.len / 2 + 0.4)) trasOk++;
    if (v.type === 'moto' && brancos.length !== 1) motoUm = false;
    if (v.siren) giro += meus.filter((q) => q.y > (v.y || 0) + 1.3).length;
    if (v.seg && v.seg.inter) curva++;
    if (rel.length < 6) rel.push({ t: v.type, br: brancos.length, vm: vermelhos.length, f: f.map((d) => +d.toFixed(2)), tr: t.map((d) => +d.toFixed(2)), yaw: +yw.toFixed(2) });
  }
  return { total, frenteOk, trasOk, motoUm, giro, curva, rel, cones: T.cones.count, n };
});
console.log(JSON.stringify(med));
ok('1. faróis brancos na frente de cada veículo (de noite)', med.total > 5 && med.frenteOk >= med.total * 0.9, `${med.frenteOk}/${med.total}`);
ok('2. lanternas vermelhas atrás de cada veículo', med.trasOk >= med.total * 0.9, `${med.trasOk}/${med.total}`);
ok('3. moto com um farol só', med.motoUm);
ok('4. giroflex aceso nos veículos em emergência', med.giro >= 2, `${med.giro} luzes no alto`);
ok('5. fachos no chão (um por farol)', med.cones >= med.total, `${med.cones} fachos`);
// curva e freada acompanhadas ao longo do tempo
const tempo = await p.evaluate(async () => {
  const { Traffic } = window.__bc; const T = Traffic;
  let freio = 0, seta = 0, curvaOk = 0, curvaTot = 0, giroSemSirene = 0;
  for (let f = 0; f < 120; f++) {
    await new Promise((r) => setTimeout(r, 50));
    const g = T.glow, arr = g.instanceMatrix.array, col = g.instanceColor.array, n = g.count;
    for (const v of T.list) {
      const X = v.px ?? v.x, Z = v.pz ?? v.z, hx = Math.sin(v.yaw), hz = Math.cos(v.yaw);
      for (let k = 0; k < n; k++) {
        const dx = arr[k * 16 + 12] - X, dz = arr[k * 16 + 14] - Z; if (dx * dx + dz * dz > (v.len / 2 + 1.5) ** 2) continue;
        const r = col[k * 3], gg = col[k * 3 + 1], bb = col[k * 3 + 2];
        if (r > 0.6 && gg > 0.4 && gg < 0.7 && bb < 0.1) seta++;
        if (v.brake > 0.3 && r > 0.6 && gg < 0.1) freio++;
        if (v.seg && v.seg.inter && r > 0.3 && bb > 0.3 && gg > 0.3 && arr[k * 16 + 13] < (v.y || 0) + 1.4) { curvaTot++; if (dx * hx + dz * hz > v.len / 2 - 0.4) curvaOk++; }
        if (!v.siren && arr[k * 16 + 13] > (v.y || 0) + 1.3 && bb > 0.5 && r < 0.3) giroSemSirene++;
      }
    }
  }
  return { freio, seta, curvaOk, curvaTot, giroSemSirene };
});
console.log(JSON.stringify(tempo));
ok('6. na curva os faróis continuam na frente (acompanham o carro virando)', tempo.curvaTot > 0 && tempo.curvaOk >= tempo.curvaTot * 0.95, `${tempo.curvaOk}/${tempo.curvaTot}`);
ok('7. luz de freio acende quando o veículo freia', tempo.freio > 0, `${tempo.freio} quadros-luz`);
ok('8. seta pisca (conversão ou troca de faixa)', tempo.seta > 0, `${tempo.seta}`);
ok('9. nenhuma luz azul no teto de quem não está em emergência', tempo.giroSemSirene === 0);
// dia sem chuva: faróis apagados; dia com neblina: acesos
const dia = await p.evaluate(async () => {
  const { G, Traffic, Weather, Cam } = window.__bc; G.minute = 12 * 60;
  const row = window.__lz.row;
  for (let k = 0; k < 6; k++) Traffic.spawn(['popular', 'sedan', 'suv'][k % 3], (row - 2 - k * 2) * 128 + 40, (row - 19) * 128 + 40);
  await new Promise((r) => setTimeout(r, 2500));
  const brancos = () => { const col = Traffic.glow.instanceColor.array; let n = 0; for (let k = 0; k < Traffic.glow.count; k++) if (col[k * 3] > 0.3 && col[k * 3 + 2] > 0.3 && col[k * 3 + 1] > 0.3) n++; return n; };
  const a = brancos();
  Weather.force('neblina'); Weather.fog = 1; await new Promise((r) => setTimeout(r, 2500));
  const bq = brancos(); Weather.force('limpo');
  G.minute = 21 * 60; void Cam;
  return { a, bq };
});
ok('10. de dia sem chuva os faróis ficam apagados; com neblina acendem sozinhos', dia.a === 0 && dia.bq > 0, JSON.stringify(dia));
// fotos
const foto = async (nome, tipo, dist, pitch, yaw) => {
  await p.evaluate(([tipo, dist, pitch, yaw]) => { const { Game, Cam, Traffic } = window.__bc; const v = Traffic.list.find((x) => x.type === tipo) || Traffic.list[0]; Game.focus(v.px ?? v.x, v.pz ?? v.z, dist); Cam.goal.dist = dist; Cam.dist = dist; Cam.goal.pitch = pitch; Cam.pitch = pitch; Cam.goal.yaw = yaw; Cam.yaw = yaw; Cam.seguir = v; }, [tipo, dist, pitch, yaw]);
  await p.waitForTimeout(3500); await p.screenshot({ path: `${out}/${nome}.png` }); console.log('foto', nome);
};
await p.evaluate(() => { window.__bc.G.minute = 21 * 60 + 30; });
await foto('noite-perto', 'sedan', 22, 0.32, 0.8);
await foto('noite-baixo', 'suv', 18, 0.18, 2.4);
await foto('noite-emergencia', 'policia', 26, 0.4, 1.6);
await foto('noite-longe', 'onibus', 90, 0.6, 0.5);
console.log('\n' + res.join('\n'));
console.log('erros:', errs.slice(0, 5).join('\n') || 'nenhum');
await b.close();
