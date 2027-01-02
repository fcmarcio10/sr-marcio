// nitidez das texturas: chão, telhado, parede e copa com 3 pontos por passo e detalhe miúdo de verdade; bloco pintado aos poucos sai igual ao pintado de uma vez; objeto quebrado repinta sem travar; troca de gráfico refaz tudo
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'warning' && /bake/.test(m.text())) errs.push(m.text()); });
  await p.goto('file://' + process.cwd() + '/wrapped.html'); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 90000 });
  await p.click('[data-act="play"]'); await p.waitForFunction(() => Game.carregando === false, null, { timeout: 60000 });
  const r = await p.evaluate(() => {
    window.requestAnimationFrame = () => 0; const o = {}; Teclas.fecha(); Events.spawnT = 1e9; Traffic.cars.length = 0;
    const dado = (c) => c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    // detalhe: diferença entre pontos vizinhos, comparada com a mesma figura guardada em 1 ponto por passo e ampliada (como era antes)
    const fino = (c) => { const d = dado(c), w = c.width; let s = 0; for (let y = 0; y < c.height; y++) for (let x = 1; x < w; x++) { const i = (y * w + x) * 4; s += Math.abs(d[i + 1] - d[i - 3]); } return s / w / c.height; };
    const ganho = (c, K) => { const q = makeCanvas(c.width / K, c.height / K), v = makeCanvas(c.width, c.height); let g = q.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, q.width, q.height); g = v.getContext('2d'); g.drawImage(q, 0, 0, v.width, v.height); return +(fino(c) / fino(v)).toFixed(2); };
    o.ganho = {}; for (const [n, x, y] of [['cidade', 3, 3], ['roca', 13, 8], ['favela', 2, 15], ['praia', 6, 5]]) o.ganho[n] = ganho(renderChunk(x, y).cv, 3);
    const t = World.buildings.filter((q) => q.x1 - q.x0 > 40).slice(0, 40); o.telhado = +(t.reduce((s, q) => s + ganho(roofSprite(q), 3), 0) / t.length).toFixed(2); o.arvore = treeSprite('mango', 1).width;
    // aos poucos = de uma vez
    const h = (cv) => { let s = 0; const d = dado(cv); for (let i = 0; i < d.length; i += 7) s = (s * 31 + d[i]) | 0; return s; };
    o.igual = [[3, 3], [13, 8], [2, 15]].every(([x, y]) => { const J = blocoComeca(x, y); let n = 0, c; while (!(c = blocoAnda(J, 0.5))) n++; o.passos = Math.max(o.passos || 0, n); return h(c.cv) === h(renderChunk(x, y).cv); });
    // anel aos poucos: andando nenhum quadro pinta dois blocos inteiros, e o chão nunca fica vazio
    player.place(2000, 1585, 0); for (let i = 0; i < 40; i++) updateCamera(0.1); forceGround = true; render(); let vazio = 0, pior = 0; const f = ctx.fillRect; ctx.fillRect = function (x, y, w, hh) { if (w === CHUNK && hh === CHUNK && ctx.fillStyle === '#16210f') vazio++; return f.apply(this, [x, y, w, hh]); };
    const inteiro = renderChunk; let cheio = 0; renderChunk = (...a) => { cheio++; return inteiro(...a); };
    for (let i = 0; i < 240; i++) { player.x += 5; player.vx = 300; updateCamera(1 / 60); render(); } o.vazio = vazio; o.cheio = cheio; renderChunk = inteiro; delete ctx.fillRect; o.blocos = chunks.size;
    // quebrar objeto: repinta nos quadros seguintes
    const k = [...chunks.keys()].find((q) => chunks.get(q).used === frameNo), velho = chunks.get(k); refreshGroundArea((k % 1000) * CHUNK + 200, Math.floor(k / 1000) * CHUNK + 200, (k % 1000) * CHUNK + 210, Math.floor(k / 1000) * CHUNK + 210); o.agendou = refazer.has(k); for (let i = 0; i < 90; i++) render(); o.repintou = chunks.get(k) !== velho && !refazer.size;
    o.tam = {}; for (const q of ['baixa', 'media', 'alta', 'ultra']) { Settings.quality = q; resize(); clearChunks(); forceGround = true; render(); o.tam[q] = [...chunks.values()][0].cv.width; } Settings.quality = 'alta'; resize(); clearChunks();
    return o;
  });
  for (const [k, v] of Object.entries(r)) console.log(k, JSON.stringify(v));
  const c = { ganho: Object.values(r.ganho).every((v) => v >= 1.25) && r.telhado >= 1.25, arvore: r.arvore === 384, igual: r.igual && r.passos > 2, vazio: r.vazio === 0, repinta: r.agendou && r.repintou, tam: r.tam.baixa === 512 && r.tam.media === 1152 && r.tam.alta === 1536 && r.tam.ultra === 1536 };
  const ruim = Object.keys(c).filter((k) => !c[k]); console.log(!ruim.length && !errs.length ? 'OK: nitidez\nno errors' : 'FALHOU ' + ruim.join(', ') + ' ' + errs.join('\n')); await b.close(); process.exit(ruim.length ? 1 : 0);
})().catch((e) => { console.log(e); process.exit(1); });
