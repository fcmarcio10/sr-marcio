// relevo (displacement imitado): copa da plantação anda por cima do chão na conta dos prédios, buraco com fundo que anda ao contrário, farol raspando no chão só de noite e preso ao mapa, textura com a mesma cor média e sem emenda; no Baixo e desligado some
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1000, height: 600 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'warning' && /bake/.test(m.text())) errs.push(m.text()); });
  await p.goto('file://' + process.cwd() + '/wrapped.html'); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 90000 });
  await p.click('[data-act="play"]'); await p.waitForFunction(() => Game.carregando === false, null, { timeout: 60000 });
  const r = await p.evaluate(() => {
    window.requestAnimationFrame = () => 0; const o = {}, A = AJUSTE.relevo; Teclas.fecha(); Events.spawnT = 1e9; Traffic.cars.length = 0;
    o.cor = Math.max(...Object.keys(Proc.MAT).map((k) => { const a = Proc.media(Proc.textura(k)), v = Proc.media(PSRC[k]); return Math.max(...a.map((q, i) => Math.abs(q - v[i]))); }));
    // copa da soja: grava onde cada pedaço é desenhado
    const D = PLANTIOS.find((d) => d.type === 'soy'); o.plantios = PLANTIOS.length;
    const visita = (x, y, t) => { Profile.time = t; Weather.rain = Weather.wet = 0; Dia.update(); Dia.nevoa = 0; player.place(x, y, 0); for (let i = 0; i < 40; i++) updateCamera(0.1); forceGround = true; render(); };
    visita(D.x0 + 500, D.y1 - 100, 720); const grava = () => { const L = [], f = ctx.drawImage; ctx.drawImage = function (...a) { L.push(a); return f.apply(this, a); }; Relevo.chao(ctx, Cam.view); delete ctx.drawImage; return L; };
    const L = grava(), k = 1 + Relevo.ALT.soy * PAR; o.camadas = L.length; o.escala = L.some((a) => Math.abs(a[7] / a[3] * pontos('chao') - k) < 1e-6) && L.every((a) => Object.values(Relevo.ALT).some((h) => Math.abs(a[7] / a[3] * pontos('chao') - 1 - h * PAR) < 1e-6));
    // pedaços vizinhos encostam (sem fresta nem sobra)
    o.fresta = Math.max(0, ...L.map((a) => { const v = L.find((c) => c !== a && Math.abs(c[6] - a[6]) < 0.01 && Math.abs(c[5] - (a[5] + a[7])) < 6); return v ? Math.abs(v[5] - (a[5] + a[7])) : 0; }));
    Settings.quality = 'baixa'; o.baixa = grava().length; Settings.quality = 'alta'; A.ligado = false; o.desligado = grava().length; A.ligado = true;
    // buraco: fundo anda com a câmera
    const q = World.buracos[0]; visita(q.x - 60, q.y, 720); const foto = (dx) => { Cam.x = q.x + dx; Cam.y = q.y; forceGround = true; render(); const z = Cam.zoom * RS, d = ctx.getImageData(Math.round(canvas.width / 2 - dx * z - 20), Math.round(canvas.height / 2 - 14), 40, 28).data; let s = 0, m = 0; for (let i = 0; i < d.length; i += 4) { const e = Math.max(0, 70 - d[i]); s += e * ((i / 4) % 40); m += e; } return s / m; };
    o.buraco = +(foto(-260) - foto(260)).toFixed(2); o.buracos = World.buracos.length;
    // farol: só de noite, forte na terra, fraco no asfalto
    const E = World.edges.filter((e) => e.h && e.len > 700), terra = E.find((e) => !e.T.asphalt), asf = E.find((e) => e.T.asphalt && !e.bridge), forca = (e, t) => { visita(e.a.x + 300, e.a.y + e.T.lanes[0], t); Relevo.forca = 0; for (let i = 0; i < 80; i++) { Relevo.farol(ctx); } return +Relevo.forca.toFixed(2); };
    o.farol = { terra: forca(terra, 1380), asfalto: forca(asf, 1380), dia: forca(terra, 720) };
    // lados opostos: o que acende de um lado escurece do outro
    const a1 = Relevo.luzLado(0).getContext('2d').getImageData(0, 0, 256, 256).data, a2 = Relevo.luzLado(8).getContext('2d').getImageData(0, 0, 256, 256).data; let op = 0, n = 0; for (let i = 0; i < a1.length; i += 4) if (a1[i + 3] > 40) { n++; if ((a1[i] > 100) !== (a2[i] > 100)) op++; } o.oposto = +(op / n).toFixed(3);
    const mede = () => { const t = []; visita(terra.a.x + 300, terra.a.y + terra.T.lanes[0], 1380); for (let i = 0; i < 40; i++) { const t0 = performance.now(); render(); ctx.getImageData(0, 0, 1, 1); t.push(performance.now() - t0); } return +t.sort((a, b) => a - b)[20].toFixed(1); }; o.ms = mede(); A.ligado = false; o.msSem = mede(); A.ligado = true;
    return o;
  });
  for (const [k, v] of Object.entries(r)) console.log(k, JSON.stringify(v));
  const c = { cor: r.cor < 1.5, copa: r.camadas > 0 && r.escala && r.fresta < 0.01, some: r.baixa === 0 && r.desligado === 0, buraco: Math.abs(r.buraco) > 0.5, farol: r.farol.terra > 0.7 && r.farol.asfalto < 0.5 && r.farol.asfalto > 0.05 && r.farol.dia < 0.01, oposto: r.oposto > 0.98, leve: r.ms < r.msSem * 1.35 + 4 };
  const ruim = Object.keys(c).filter((k) => !c[k]); console.log(!ruim.length && !errs.length ? 'OK: relevo\nno errors' : 'FALHOU ' + ruim.join(', ') + ' ' + errs.join('\n')); await b.close(); process.exit(ruim.length ? 1 : 0);
})().catch((e) => { console.log(e); process.exit(1); });
