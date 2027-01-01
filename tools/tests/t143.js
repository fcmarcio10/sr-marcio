// luz de contorno, cáustica, refração e luz atravessando a folha: node t143.js a (sem placa de vídeo) | b (com a placa simulada)
const { chromium } = require('playwright'); const M = process.argv[2] || 'a';
(async () => {
  const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 480, height: 270 } }); const E = [];
  p.on('pageerror', (e) => E.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' || /placa de v/.test(m.text())) E.push(m.text()); });
  if (M === 'b') await p.addInitScript(() => { window.__gpu = true; });
  await p.goto('file://' + __dirname + '/wrapped.html'); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 90000 }); await p.click('[data-act="play"]'); await p.waitForFunction(() => Game.carregando === false, null, { timeout: 90000 });
  const R = await p.evaluate((M) => {
    window.requestAnimationFrame = () => 0; Settings.quality = 'alta'; resize(); Events.spawnT = 1e9; const r = [], ok = (n, v, x) => r.push([!!v, n, x]); let T0 = 100;
    const cena = (x, y, t, px, py, w) => { Traffic.cars.length = 0; Animals.list.length = 0; Particles.list.length = 0; Profile.time = t; Weather.rain = Weather.wet = w || 0; Dia.update(); player.place(px, py, 0.5); for (let i = 0; i < 40; i++) updateCamera(0.1); Cam.x = x; Cam.y = y; };
    const foto = () => { Game.time = T0; render(); Game.time = T0; render(); const c = makeCanvas(canvas.width, canvas.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(canvas, 0, 0); return g.getImageData(0, 0, c.width, c.height); };
    const difere = (A, B) => { let n = 0, q = 0, fora = 0, mx = 0, s = 0; const V = worldView(), w = A.width, h = A.height; for (let i = 0; i < A.data.length; i += 4) { const d = Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]); mx = Math.max(mx, d); s += d; if (d > 12) { n++; const x = V.x0 + (i / 4 % w) / w * (V.x1 - V.x0), y = V.y0 + Math.floor(i / 4 / w) / h * (V.y1 - V.y0); if (groundAt(x, y) !== SF.WATER) fora++; if (Math.hypot(x - player.x, y - player.y) > 45) q++; } } return { n, fora, q, mx, s }; };
    const worldView = () => { const z = Cam.zoom, w = canvas.width / ((canvas.width / 480) * z); return { x0: Cam.x - w / 2, x1: Cam.x + w / 2, y0: Cam.y - w * canvas.height / canvas.width / 2, y1: Cam.y + w * canvas.height / canvas.width / 2 }; };
    const dif = (...k) => { const A = foto(); for (const q of k) AJUSTE[q].ligado = false; const B = foto(); for (const q of k) AJUSTE[q].ligado = true; return difere(A, B); };
    // 1) contorno
    cena(2000, 1585, 1380, 2000, 1585); let d = dif('contorno'); ok('contorno: aparece de noite', d.n > 15, d); ok('contorno: só no carro', d.q === 0, d); ok('contorno: fino', d.n < 900, d);
    const m = player.m, a = Contorno.mascara(m, 0), g = a.getContext('2d').getImageData(0, 0, a.width, a.height).data; let fr = 0, tr = 0; for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) { const v = g[(y * a.width + x) * 4 + 3]; x > a.width / 2 ? fr += v : tr += v; } ok('contorno: luz da frente acende só a frente', fr > 10 * (tr + 1), [fr, tr]);
    cena(2000, 1585, 1000, 2000, 1585); d = dif('contorno'); const sol = d.s; ok('contorno: aparece com o sol da tarde', d.n > 8, d); cena(2000, 1585, 1000, 2000, 1585, 1); d = dif('contorno'); ok('contorno: quase some de dia na chuva', d.s < sol * 0.35, [d.s, sol]);
    // 2 e 3) fundo da água
    ok('piscinas registradas', PISCINAS.length > 10, PISCINAS.length); const P = PISCINAS.reduce((a, q) => (q.x1 - q.x0) * (q.y1 - q.y0) > (a.x1 - a.x0) * (a.y1 - a.y0) ? q : a), px = (P.x0 + P.x1) / 2, py = (P.y0 + P.y1) / 2;
    cena(px, py, 720, px, py + 130); d = dif('caustica'); ok('cáustica: piscina de dia', d.n > 60, d); ok('cáustica: não sai da piscina', M === 'b' || d.fora < d.n * 0.08, d); // com a placa o espelho e o brilho mexem um pouco em volta
    AJUSTE.caustica.ligado = false; d = dif('refracao'); ok('refração: piscina', d.n > 40, d); AJUSTE.caustica.ligado = true;
    { AJUSTE.caustica.ligado = false; const A = foto(); T0 += 0.9; const B = foto(); T0 -= 0.9; d = difere(A, B); ok('refração: o azulejo balança com o tempo', d.n > 10, d); AJUSTE.caustica.ligado = true; }
    cena(px, py, 60, px, py + 130); d = dif('caustica'); ok('cáustica: nada de noite', d.n === 0, d);
    cena(6200, SEA_Y + 40, 720, 6200, SAND_Y - 60); d = dif('caustica'); ok('cáustica: mar raso', d.n > 100, d); ok('cáustica: não pinta a areia', M === 'b' || d.fora < d.n * 0.08, d); d = dif('refracao'); ok('refração: mar raso', d.n > 60, d);
    cena(8400, SEA_Y + 60, 720, 8400, SAND_Y - 60); d = dif('caustica', 'refracao'); ok('porto: nada', d.n < 30, d);
    { const c = Fundo.quadro(0), x = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, N = c.width; let s = 0, t = 0; for (let y = 0; y < N; y++) { s += Math.abs(x[(y * N) * 4 + 3] - x[(y * N + N - 1) * 4 + 3]); t += Math.abs(x[(y * N + 50) * 4 + 3] - x[(y * N + 51) * 4 + 3]); } ok('cáustica: emenda sem costura', s < t * 2.5 + 300, [s, t]); const A = Fundo.centros(7, 11, 0), B = Fundo.centros(7, 11, 1); ok('cáustica: volta ao começo sem pulo', A.every((v, i) => Math.abs(v - B[i]) < 1e-3)); const t0 = performance.now(); Fundo.cq = []; for (let i = 0; i < 6; i++) Fundo.quadro(i); ok('cáustica: quadro rápido de preparar', (performance.now() - t0) / 6 < 40, (performance.now() - t0) / 6); }
    // 4) folha
    const L = []; rendGrid.query(0, 0, 9000, 9000, L); const tr4 = L.filter((o) => o.kind === 'tree' && o.type !== 'bush' && o.type !== 'pine' && !o.removed && o.x > 500 && o.y > 500 && o.x < 8500 && o.y < 8500); let o = null, bn = -1; for (const q of tr4.filter((_, i) => i % 9 === 0)) { const n = tr4.filter((w) => Math.hypot(w.x - q.x, w.y - q.y) < 90).length; if (n > bn) { bn = n; o = q; } }
    cena(o.x, o.y, 1010, o.x + 400, o.y); d = dif('folha'); const tarde = d.s; ok('folha: acesa no fim de tarde', d.n > 60, d); cena(o.x, o.y, 720, o.x + 400, o.y); d = dif('folha'); ok('folha: mais fraca ao meio-dia', d.s < tarde * 0.8, [d.s, tarde]); cena(o.x, o.y, 1010, o.x + 400, o.y, 1); d = dif('folha'); ok('folha: quase some na chuva', d.s < tarde * 0.35, [d.s, tarde]);
    lightGrid.query(0, 0, 9000, 9000, L); let po = null; for (const q of tr4) { const l = L.find((l) => l.lamp && Math.hypot(l.x - q.x, l.y - q.y) < 32); if (l && q.y > 800 && q.y < 3000) { po = q; break; } } if (po) { cena(po.x, po.y, 1380, po.x + 400, po.y); d = dif('folha'); ok('folha: de noite perto do poste', d.n > 15, d); }
    // Baixo não tem; presa ao mapa
    Settings.quality = 'baixa'; resize(); for (const [x, y, t] of [[2000, 1585, 1380], [px, py, 720], [o.x, o.y, 1010]]) { cena(x, y, t, x, y + 60); const A = Contorno.on(), B = Fundo.refrata(), C = Fundo.clareia(), D = Folha.on(); ok('Baixo: desligado', !A && !B && !C && !D); d = dif('contorno', 'caustica', 'refracao', 'folha'); ok('Baixo: imagem igual', d.n === 0, d); } Settings.quality = 'alta'; resize();
    for (const q of ['media', 'ultra']) { Settings.quality = q; resize(); cena(px, py, 720, px, py + 60); render(); cena(2000, 1585, 1380, 2000, 1585); render(); }
    if (M === 'b') ok('placa: ligada e sem queda', Gpu.on('fundo') || (Settings.quality = 'alta', Gpu.on('fundo')), String(Gpu.erro)); return r;
  }, M);
  let f = 0; for (const [v, n, x] of R) { if (!v) f++; console.log(v ? 'ok    ' : 'FALHOU', n, x === undefined ? '' : JSON.stringify(x)); }
  for (const e of new Set(E)) { f++; console.log('FALHOU', e.slice(0, 300)); } await b.close(); console.log(f ? 'FALHOU ' + f : 'no errors'); process.exit(f ? 1 : 0);
})().catch((e) => { console.log('FALHOU', e.message); process.exit(1); });
