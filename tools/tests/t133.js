// texturas procedurais: não se repetem, sem emenda entre blocos do chão, mesma cor média de antes, sempre iguais, sem mexer no sorteio do mapa, blocos leves; desligado volta ao chão antigo
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1000, height: 600 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'warning' && /bake/.test(m.text())) errs.push(m.text()); });
  await p.goto('file://' + process.cwd() + '/wrapped.html'); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 90000 });
  await p.click('[data-act="play"]'); await p.waitForFunction(() => Game.carregando === false, null, { timeout: 60000 });
  const r = await p.evaluate(() => {
    window.requestAnimationFrame = () => 0; const o = {}, A = AJUSTE.procedural, dado = (cv) => cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    // cor média de cada material igual à antiga
    o.cor = Math.max(...Object.keys(Proc.MAT).map((k) => { const a = Proc.media(Proc.textura(k)), v = Proc.media(PSRC[k]); return Math.max(...a.map((q, i) => Math.abs(q - v[i]))); })).toFixed(2);
    const pinta = (X, Y, nome) => { const c = makeCanvas(CHUNK, CHUNK), g = c.getContext('2d'); g.translate(-X, -Y); g._pats = {}; Proc.bloco(g, X, Y); g.fillStyle = pat(g, nome); g.fillRect(X, Y, CHUNK, CHUNK); return dado(c); };
    const S = CHUNK, dif = (a, xa, d, xb) => { let s = 0; for (let y = 0; y < S; y++) for (let c = 0; c < 3; c++) s += Math.abs(a[(y * S + xa) * 4 + c] - d[(y * S + xb) * 4 + c]); return s / S / 3; };
    o.emenda = {}; o.repete = {};
    for (const nome of ['pasture', 'asphalt', 'dirt', 'grass']) { const a = pinta(5120, 3584, nome), d = pinta(5632, 3584, nome); let dentro = 0; for (let x = 103; x < 343; x += 8) dentro += dif(a, x, a, x + 1) / 30; /* mesma posição do fio do capim que a emenda (511 -> 0) */ o.emenda[nome] = +(dif(a, S - 1, d, 0) / dentro).toFixed(2); let q = 0; for (let i = 0; i < a.length; i += 4) q += Math.abs(a[i] - d[i]); o.repete[nome] = +(q / (S * S)).toFixed(1); }
    // rua virada (desenhada com giro) usa a mesma textura alinhada ao mapa
    { const c = makeCanvas(S, S), g = c.getContext('2d'); g.translate(-5120, -3584); g._pats = {}; Proc.bloco(g, 5120, 3584); g.save(); g.translate(5120 + S, 3584); g.rotate(Math.PI / 2); g.fillStyle = pat(g, 'asphalt'); g.fillRect(0, 0, S, S); g.restore(); const u = dado(c), v = pinta(5120, 3584, 'asphalt'); let m = 0; for (let i = 0; i < u.length; i += 97) m = Math.max(m, Math.abs(u[i] - v[i])); o.virada = m; }
    // o mesmo bloco sai sempre igual, e nada disso gasta o sorteio do mapa
    const velho = RNG; let gasto = 0; RNG = () => { gasto++; return velho(); }; const h = (cv) => { let s = 0; const d = dado(cv); for (let i = 0; i < d.length; i += 13) s = (s * 31 + d[i]) | 0; return s; };
    const L = [[3, 3], [13, 8], [2, 15], [6, 5], [13, 7], [3, 15]]; o.igual = L.every(([x, y]) => h(renderChunk(x, y).cv) === h(renderChunk(x, y).cv)); o.sorteio = gasto; RNG = velho;
    const mede = () => { const t = []; for (let k = 0; k < 4; k++) for (const [x, y] of L) { const t0 = performance.now(), c = renderChunk(x, y); c.cv.getContext('2d').getImageData(0, 0, 1, 1); if (k) t.push(performance.now() - t0); } t.sort((a, b) => a - b); return [+t[t.length >> 1].toFixed(1), +t[t.length - 1].toFixed(1)]; };
    o.ms = mede(); const a = h(renderChunk(13, 8).cv); A.ligado = false; o.msAntes = mede(); o.muda = h(renderChunk(13, 8).cv) !== a; A.ligado = true;
    const F = Proc.F, T = Proc.T; Proc.F = null; Proc.T = {}; Proc.suj = null; const t0 = performance.now(); for (const k in Proc.MAT) Proc.textura(k); Proc.sujeira(); o.preparo = Math.round(performance.now() - t0);
    return o;
  });
  for (const [k, v] of Object.entries(r)) console.log(k, JSON.stringify(v));
  const c = { cor: +r.cor < 1.5, emenda: Object.values(r.emenda).every((v) => v < 1.35), repete: Object.values(r.repete).every((v) => v > 1.5), virada: r.virada <= 2, igual: r.igual, sorteio: r.sorteio === 0, leve: r.ms[0] < 160, muda: r.muda };
  const ruim = Object.keys(c).filter((k) => !c[k]); console.log(!ruim.length && !errs.length ? 'OK: texturas procedurais\nno errors' : 'FALHOU ' + ruim.join(', ') + ' ' + errs.join('\n')); await b.close(); process.exit(ruim.length ? 1 : 0);
})().catch((e) => { console.log(e); process.exit(1); });
