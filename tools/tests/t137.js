// céu HDR, raios e luz dinâmica: farol para na parede e no carro, caminho livre igual, céu muda com a hora, reflexo acha prédio, liso ao andar, desligado e Baixo sem nada
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1000, height: 600 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file://' + process.cwd() + '/wrapped.html'); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 90000 });
  await p.click('[data-act="play"]'); await p.waitForFunction(() => Game.carregando === false, null, { timeout: 60000 });
  const r = await p.evaluate(() => {
    window.requestAnimationFrame = () => 0; Events.spawnT = 1e9; const c = {}, info = {};
    const cena = (x, y, a, t, wet) => { Traffic.cars.length = 0; Animals.list.length = 0; Profile.time = t; Weather.rain = 0; Weather.wet = wet || 0; Dia.update(); Dia.nevoa = 0; player.place(x, y, a); for (let i = 0; i < 60; i++) updateCamera(0.1); forceGround = true; for (let i = 0; i < 6; i++) render(); };
    const luz = (x, y) => { const g = lctx.getImageData(Math.round(lightCanvas.width / 2 + (x - Cam.x) * Cam.zoom * LS), Math.round(lightCanvas.height / 2 + (y - Cam.y) * Cam.zoom * LS), 1, 1).data; return g[0] + g[1] + g[2]; };
    const poeCarro = (x, y, a) => { const k = new AICar(World.edges.find((e) => !e.bridge && e.T.id === 'avenue'), 1, 200, 0, 'sedan'); k.x = x; k.y = y; k.a = a; Traffic.cars.push(k); return k; };
    // carro na frente do farol, na roça escura
    const X = 6900, Y = 4218; cena(X, Y, 0, 1380); const livre = luz(X + 200, Y), perto = luz(X + 60, Y); poeCarro(X + 110, Y, Math.PI / 2); render(); const tapado = luz(X + 170, Y), pertoT = luz(X + 60, Y);
    AJUSTE.raios.ligado = false; render(); const semRaio = luz(X + 170, Y); Traffic.cars.length = 0; render(); const velho = luz(X + 200, Y); AJUSTE.raios.ligado = true;
    info.farol = { livre, velho, perto, pertoT, tapado, semRaio }; c['livre igual'] = Math.abs(livre - velho) < 6; c['carro segura a luz'] = tapado < semRaio - 25; c['antes do carro continua'] = pertoT >= perto - 6;
    // parede
    const W = World.buildings.find((q) => q.x1 - q.x0 > 80 && q.h > 20 && !World.buildings.some((o) => o !== q && o.x0 < q.x0 && o.x1 > q.x0 - 130 && o.y0 < q.cy + 60 && o.y1 > q.cy - 60)); const P = (colGrid, Raio.leque(W.x0 - 60, W.cy, 0, 360, null)); const meio = P.hits.filter((h) => Math.abs(h[3]) < 0.02); c['parede'] = meio.length > 0 && meio.every((h) => h[2] <= 61); info.parede = meio.map((h) => h[2] | 0).slice(0, 3);
    // raio x conta exata em cenas sorteadas: nada além do retângulo mais perto
    let ruim = 0; const R = mulberry32(9); for (let i = 0; i < 400; i++) { _rOb.length = 0; const hx = 5 + R() * 20, hy = 5 + R() * 20, a = R() * 6, cx = 60 + R() * 60, cy = (R() - 0.5) * 60; _rOb.push({ cx, cy, hx, hy, c: Math.cos(a), s: Math.sin(a) }); const g = (R() - 0.5), dx = Math.cos(g), dy = Math.sin(g), t = Raio.solta(0, 0, dx, dy, 300); let q = 300; for (let d = 0; d < 300; d += 0.25) { const ux = dx * d - cx, uy = dy * d - cy; if (Math.abs(ux * Math.cos(a) + uy * Math.sin(a)) <= hx && Math.abs(-ux * Math.sin(a) + uy * Math.cos(a)) <= hy) { q = d; break; } } if (Math.abs(q - t) > 0.6 && !(q === 300 || t === 300)) ruim++; } c['conta do raio'] = ruim === 0;
    // liso: andando de meio em meio passo, a luz num ponto não pula
    let salto = 0; cena(1500, 8060, 1.35, 1380); for (let i = 0; i < 40; i++) { player.a += 0.004; render(); const d = lctx.getImageData(0, 0, lightCanvas.width, lightCanvas.height).data; let s = 0; for (let k = 0; k < d.length; k += 16) s += d[k]; s /= d.length / 16; if (i > 1) salto = Math.max(salto, Math.abs(s - info._s)); info._s = s; } info.salto = +salto.toFixed(2); c['sem piscar'] = salto < 2;
    // poste com casa na frente
    const L = World.lights.filter((l) => l.lamp).slice(0, 400); let com = 0; for (const l of L) { l.rt = undefined; Raio.feitas = 0; if (Raio.lampada(l, lightHex(l.col), 0.78)) com++; } info.postes = com + '/' + L.length; c['postes com sombra'] = com > 20;
    // céu
    const ceu = (t) => { Profile.time = t; Dia.update(); Ceu.agora(); let m = 0, nan = 0; for (const v of Ceu.mapa) { if (!(v >= 0)) nan++; m = Math.max(m, v); } return { m: +m.toFixed(1), nan, md: Ceu.media.map((v) => +v.toFixed(3)) }; };
    const d = ceu(720), f = ceu(1065), n = ceu(1380); info.ceu = { d, f, n }; c['sol HDR'] = d.m > 20; c['céu sem erro'] = d.nan + f.nan + n.nan === 0; c['céu azul de dia'] = d.md[2] > d.md[0]; c['tarde quente'] = f.md[0] / f.md[2] > d.md[0] / d.md[2] * 1.2; c['noite escura'] = n.md[1] < d.md[1] * 0.25; c['lua'] = n.m > 3;
    // reflexo acha o prédio: mesma lataria longe e encostada na parede
    Profile.time = 720; Dia.update(); Ceu.agora(); const le = (x, y) => { const Q = Raio.reflexo(player.m, 'lataria', x, y, 0, 2), D = Q.im.data; let s = 0; for (let i = 0; i < Q.L.length; i += 7) s += D[Q.L[i]] + D[Q.L[i] + 1] + D[Q.L[i] + 2]; return s / (Q.L.length / 7); }; const T = World.buildings.reduce((m, q) => (q.h > m.h ? q : m)); const campo = le(X, Y), rua = le(T.x0 - 16, T.cy); info.reflexo = [campo | 0, rua | 0]; c['reflexo acha prédio'] = Math.abs(campo - rua) > 8;
    // freio pinta o chão atrás
    cena(X, Y, 0, 1380); const k = poeCarro(X, Y + 90, 0); k.braking = false; k.v = 60; for (let i = 0; i < 20; i++) render(); const cor = () => { const g = lctx.getImageData(Math.round(lightCanvas.width / 2 + (k.x - 46 - Cam.x) * Cam.zoom * LS), Math.round(lightCanvas.height / 2 + (k.y - Cam.y) * Cam.zoom * LS), 1, 1).data; return g[0] - g[2]; }; const s0 = cor(); k.braking = true; for (let i = 0; i < 20; i++) render(); info.freio = [s0, cor()]; c['freio ilumina'] = info.freio[1] > s0 + 15;
    // peso
    const mede = () => { const q = performance.now(); for (let i = 0; i < 12; i++) render(); ctx.getImageData(0, 0, 1, 1); return (performance.now() - q) / 12; }; cena(2000, 1585, 0.3, 1380); for (let i = 0; i < 6; i++) poeCarro(2000 + i * 60 - 150, 1500 + (i % 2) * 90, i); mede(); let on = 1e9, of = 1e9; for (let i = 0; i < 3; i++) { on = Math.min(on, mede()); AJUSTE.raios.ligado = AJUSTE.ceu.ligado = false; of = Math.min(of, mede()); AJUSTE.raios.ligado = AJUSTE.ceu.ligado = true; } info.ms = [+on.toFixed(1), +of.toFixed(1)]; c['leve'] = on < of * 1.5 + 6;
    // Baixo: nada roda; chuva, Médio e Ultra sem erro
    Settings.quality = 'baixa'; resize(); clearChunks(); Raio.usados = 0; cena(2000, 1585, 0.3, 1380, 1); c['Baixo sem raios'] = Raio.usados === 0; for (const q of ['media', 'ultra']) { Settings.quality = q; resize(); clearChunks(); cena(2000, 1585, 0.3, 1380, 1); cena(2000, 1585, 0.3, 720, 1); } c['Ultra com raios'] = Raio.usados > 0;
    delete info._s; return { c, info };
  });
  console.log(JSON.stringify(r.info)); const ruim = Object.keys(r.c).filter((k) => !r.c[k]); console.log(!ruim.length && !errs.length ? 'OK: céu e raios\nno errors' : 'FALHOU ' + ruim.join(', ') + ' ' + errs.join('\n')); await b.close(); process.exit(ruim.length || errs.length ? 1 : 0);
})().catch((e) => { console.log(e); process.exit(1); });
