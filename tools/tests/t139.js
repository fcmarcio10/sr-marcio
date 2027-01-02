// t139: placa de vídeo (WebGL ligado à força com window.__gpu): cada parte muda a imagem, sem erro nem aviso, e cai sozinha para o jeito antigo. "node t139.js a" ou "b" roda só uma metade
const { chromium } = require('playwright');
(async () => {
  const so = process.argv[2] || 'ab', b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 640, height: 400 } }), errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { const t = m.text(); if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall|willReadFrequently|software WebGL|CONTEXT_LOST/i.test(t)) errs.push(t.slice(0, 300)); });
  await p.addInitScript(() => { window.__gpu = true; }); await p.goto('file://' + process.cwd() + '/wrapped.html'); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 120000 });
  await p.click('[data-act="play"]'); await p.waitForFunction(() => Game.carregando === false, null, { timeout: 120000 });
  const r = await p.evaluate((so) => {
    window.requestAnimationFrame = () => 0; Events.spawnT = 1e9; const c = {}, info = {}, G = AJUSTE.gpu, N = canvas.width * canvas.height * 4; G.aux = 0;
    const cena = (x, y, a, t, w, nev) => { Traffic.cars.length = 0; Animals.list.length = 0; Particles.list.length = 0; Profile.time = t; Weather.rain = w; Weather.wet = w; Dia.update(); player.place(x, y, a); for (let i = 0; i < 60; i++) updateCamera(0.1); Cam.dark = 0.84 * Dia.noite; forceGround = true; for (let i = 0; i < 3; i++) { Dia.nevoa = nev || 0; render(); } };
    const foto = () => { frameNo++; render(); return ctx.getImageData(0, 0, canvas.width, canvas.height).data; };
    const dif = (parte) => { const a = foto(); G[parte] = false; const q = foto(); G[parte] = true; let m = 0, s = 0, sa = 0; for (let i = 0; i < N; i += 16) { const d = Math.abs(a[i] - q[i]) + Math.abs(a[i + 1] - q[i + 1]) + Math.abs(a[i + 2] - q[i + 2]); s += d; if (d > 12) m++; sa += a[i] + a[i + 1] + a[i + 2]; } return { muda: +(m / (N / 16)).toFixed(3), luz: +(sa / (N / 16) / 3).toFixed(1), d: +(s / (N / 16)).toFixed(2) }; };
    c['placa ligada'] = Gpu.on('chao') && Gpu.on('brilho') && !Gpu.erro;
    if (so.includes('a')) {
      cena(1900, 1600, -0.3, 1380, 0); info.chaoN = dif('chao'); c['relevo de noite'] = info.chaoN.d > 0.2; c['brilho'] = (info.brilho = dif('brilho')).d > 0.2; info.carros = dif('carros'); c['verniz'] = info.carros.d > 0.02;
      cena(2000, 1585, 0.4, 1040, 0); info.chaoD = dif('chao'); c['relevo de dia'] = info.chaoD.d > 0.2; info.sombra = dif('sombras'); c['mapa de sombras'] = info.sombra.muda > 0.005;
      cena(1900, 1600, -0.3, 1380, 1); info.refN = dif('reflexo'); c['reflexo de noite'] = info.refN.d > 0.03; cena(5799, 7878, 1.5, 900, 0); info.refD = dif('reflexo'); c['reflexo no rio'] = info.refD.d > 0.02; c['espelho desfeito'] = ESPELHO === 1 && !EM_BATCH.on && WS_BASE.ctx === ctx;
      c['nada estoura nem apaga'] = [info.chaoN, info.refN].every((q) => q.luz > 6 && q.luz < 90) && info.chaoD.luz > 40 && info.chaoD.luz < 200;
    }
    if (so.includes('b')) {
      // partículas: andam, quicam sem entrar no chão, somem; pausa não mexe
      cena(2000, 1585, 0, 720, 0); const g = Gpu.gl, le = () => { const d = new Float32Array(PGPU.N * 16); g.bindBuffer(g.ARRAY_BUFFER, PGPU.b[PGPU.a].buf); g.getBufferSubData(g.ARRAY_BUFFER, 0, d); const L = []; for (let i = 0; i < d.length; i += 16) if (d[i + 3] > 0) if (Math.hypot(d[i] - 2000, d[i + 1] - 1585) < 190) L.push([...d.slice(i, i + 16)]); return L; };
      const roda = (n) => { for (let i = 0; i < n; i++) { Game.time += 1 / 40; Particles.update(1 / 40); Particles.draw(ctx); } };
      for (let i = 0; i < 20; i++) { Particles.emit('smoke', 2000, 1585, 5, 5, 1.5, 6); Particles.emit('spark', 2000, 1585, i * 8 - 80, 60, 0.8, 2); Particles.emit('water', 2000, 1585, 30, 0, 0.5, 2); } roda(1); const A = le(); roda(8); const B = le(); Particles.draw(ctx); const C = le(); info.part = [A.length, B.length];
      c['nascem'] = A.length > 150; c['andam'] = B.some((q, i) => A[i] && Math.abs(q[0] - A[i][0]) > 1); c['números certos'] = B.every((q) => q.every(isFinite) && q[2] >= 0 && Math.hypot(q[0] - 2000, q[1] - 1585) < 200); c['pausado não anda'] = B.length === C.length && B[0][0] === C[0][0]; roda(110); c['somem'] = le().length === 0;
      // todas as horas, chuva, neblina, gráficos e telas sem erro
      for (const q of ['media', 'ultra', 'baixa', 'alta']) { Settings.quality = q; resize(); clearChunks(); for (const [t, w, n] of [[385, 0, 0.6], [720, 1, 0], [1380, 0.4, 0.8]]) { cena(2000, 1585, 0.3, t, w, n); Particles.batida(2000, 1585, 1); render(); } if (q === 'media') c['Médio: só o leve'] = Gpu.on('chao') && !Gpu.on('brilho'); if (q === 'baixa') c['Baixo sem placa'] = !Gpu.on('chao'); }
      const er = g.getError(); info.gl = er; c['sem erro da placa'] = er === 0 && !Gpu.erro;
      // alívio automático e queda da placa no meio do jogo
      Gpu.alivia(); const semDef = !Gpu.on('definicao') && Gpu.on('reflexo'); Gpu.alivia(); c['alivia um por vez'] = semDef && !Gpu.on('reflexo') && Gpu.on('sombras') && Gpu.on('brilho'); Settings.quality = 'ultra'; resize(); c['volta tudo'] = Gpu.on('reflexo'); Settings.quality = 'alta'; resize();
      const chao = Gpu.normal; Gpu.normal = () => { throw new Error('teste'); }; const w0 = console.warn; console.warn = () => 0; render(); console.warn = w0; Gpu.normal = chao; c['erro: segue sem a placa'] = !Gpu.gl && !Gpu.on('chao'); for (const t of [720, 1380]) cena(2000, 1585, 0.3, t, 1); const f = foto(); let s = 0; for (let i = 0; i < N; i += 64) s += f[i]; c['imagem continua'] = s > 1000;
    }
    return { c, info };
  }, so);
  console.log(JSON.stringify(r.info)); const ruim = Object.keys(r.c).filter((k) => !r.c[k]); console.log(!ruim.length && !errs.length ? 'OK: placa de vídeo\nno errors' : 'FALHOU ' + ruim.join(', ') + ' ' + [...new Set(errs)].join('\n')); await b.close(); process.exit(ruim.length || errs.length ? 1 : 0);
})().catch((e) => { console.log('FALHOU', e.message); process.exit(1); });
