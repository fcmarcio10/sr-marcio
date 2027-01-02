/* ============================ RENDERIZAÇÃO ============================ */
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false }); // tela opaca: o navegador não precisa misturar com a página
const lightCanvas = document.createElement('canvas');
const lctx = lightCanvas.getContext('2d');
const glowCanvas = document.createElement('canvas');
const gctx = glowCanvas.getContext('2d');
let RS = 1, LS = 0.5, SCREEN_W = 1, SCREEN_H = 1;
let RS_MAX = 1;
/* Nitidez automática: se os quadros começam a atrasar (abaixo de ~57 FPS), a tela desenha com um pouco menos de pontos
   (quase não se nota) até voltar aos 60; quando sobra folga, volta a nitidez aos poucos. Nunca mexe no jogo em si. */
// desligada nos testes e nos gravadores de vídeo (navegador controlado), que precisam da imagem sempre igual
const AutoRes = { k: 1, n: 0, lentos: 0, trab: 0, t: 0, espera: 3, teto: 1, off: !!navigator.webdriver, min: AJUSTE.nitidez.minimo };
AutoRes.quadro = function (dtReal, trabalhoMs, cap) {
  if (this.off || document.hidden || dtReal > 0.25) return; // aba escondida ou volta de pausa: não conta
  this.n++; this.t += dtReal; this.trab += trabalhoMs; if (dtReal > Math.max(1 / 50, cap ? 1.25 / cap : 0)) this.lentos++;
  this.espera -= dtReal;
  if (this.t < 2) return;
  const fracLento = this.lentos / this.n, trabMedio = this.trab / this.n;
  let nk = this.k;
  if (this.espera <= 0 && fracLento > 0.25 && this.k > this.min) { nk = Math.max(this.min, this.k - 0.1); this.teto = Math.min(this.teto, this.k); this.espera = 3; } // atrasando: baixa um degrau
  else if (this.espera <= 0 && fracLento > 0.25 && Game.state === 'playing' && Gpu.alivia()) this.espera = 4; // já no mínimo e ainda atrasando: tira um efeito da placa de vídeo
  else if (this.espera <= 0 && fracLento < 0.03 && trabMedio < 7 && this.k < 1) { nk = Math.min(1, this.k + 0.05); if (nk >= this.teto) nk = this.k; this.espera = 8; } // folga: sobe devagar (sem passar do degrau que já travou)
  this.n = this.lentos = this.trab = this.t = 0;
  if (nk !== this.k && Game.state === 'playing') { this.k = nk; resize(); }
};
const Cam = { x: 1000, y: 2700, zoom: 1, quick: 1, view: { x0: 0, y0: 0, x1: 0, y1: 0 }, dark: 0.84, menuTarget: null, menuT: 0 };
const PAR = 1 / 1700;
const SQ = 1;      // visão de cima (sem achatamento vertical)
const TILT_H = 0;  // sem inclinação extra: só a paralaxe 2.5D a partir do centro da tela (a vista 3/4 foi testada e voltou, nov/2026)

function resize() {
  SCREEN_W = window.innerWidth; SCREEN_H = window.innerHeight;
  const dpr = window.devicePixelRatio || 1;
  RS = altaQ() ? Math.min(dpr, 2) : Settings.quality === 'baixa' ? Math.min(dpr, 1) * 0.7 : Math.min(dpr, 1.25);
  // tela com mais pontos do que o monitor (reduzida na hora de mostrar); se pesar, a nitidez automática volta aos pontos do monitor
  const base = RS, mais = navigator.webdriver && !window.__tela ? 1 : AJUSTE.nitidez.tela[Settings.quality] || 1;
  RS = Math.max(base, Math.min(base * mais, 2, Math.sqrt(AJUSTE.nitidez.telaMax / Math.max(1, SCREEN_W * SCREEN_H)))); AutoRes.min = AJUSTE.nitidez.minimo * base / RS;
  if (AutoRes.q !== Settings.quality) { AutoRes.q = Settings.quality; AutoRes.k = 1; AutoRes.teto = 1; if (typeof Gpu !== 'undefined') Gpu.leve = {}; } // trocou o gráfico: começa do zero
  RS_MAX = RS; RS = Math.max(Math.min(RS, 0.75), RS * AutoRes.k); // nitidez automática para segurar 60 FPS
  canvas.width = Math.round(SCREEN_W * RS); canvas.height = Math.round(SCREEN_H * RS);
  // a camada de luz é toda suave: resolução menor não muda o visual e alivia muito
  LS = altaQ() ? 0.5 : Settings.quality === 'baixa' ? 0.28 : 0.42;
  lightCanvas.width = Math.ceil(SCREEN_W * LS); lightCanvas.height = Math.ceil(SCREEN_H * LS);
  glowCanvas.width = lightCanvas.width; glowCanvas.height = lightCanvas.height;
  if (typeof wsClear === 'function') wsClear();
}
function screenZoomBase() { return clamp(Math.min(SCREEN_W, SCREEN_H * 1.45) / 1250, 0.62, 1.5); }

function updateCamera(dt) {
  Tremida.update(dt);
  let tx, ty, sp = 0;
  if (Game.state === 'menu' || !player) {
    Cam.menuT -= dt;
    if (!Cam.menuTarget || !Cam.menuTarget.alive || Cam.menuT <= 0) {
      const city = Traffic.cars.filter((c) => c.x < 4600 && c.y < 5300 && c.model !== 'tractor');
      Cam.menuTarget = pick(city.length ? city : Traffic.cars) || null; Cam.menuT = 14;
    }
    if (MenuCar.on) { // menu animado: segue o seu carro rodando pela cidade, com a câmera passeando devagar em volta dele
      const T = Game.time;
      const vw = Math.max(200, (Cam.view.x1 - Cam.view.x0) || 1200); // o menu fica à esquerda: o carro aparece no lado direito da tela
      tx = MenuCar.x - vw * 0.2 + Math.cos(MenuCar.a) * 50 + Math.sin(T * 0.11) * 60; ty = MenuCar.y + Math.sin(MenuCar.a) * 50 + Math.cos(T * 0.08) * 45; sp = MenuCar.v;
    } else if (Cam.menuTarget) { tx = Cam.menuTarget.x + Math.cos(Cam.menuTarget.a) * 60; ty = Cam.menuTarget.y + Math.sin(Cam.menuTarget.a) * 60; sp = Cam.menuTarget.v; }
    else { tx = 1756; ty = 1260; }
    const k = 1 - Math.exp(-1.6 * dt);
    Cam.x += (tx - Cam.x) * k; Cam.y += (ty - Cam.y) * k;
    Cam.zoom = lerp(Cam.zoom, screenZoomBase() * (MenuCar.on ? 1.12 + Math.sin(Game.time * 0.07) * 0.1 : 0.95), 1 - Math.exp(-1.2 * dt));
  } else {
    sp = player.speed;
    // olha para onde o carro vai estar daqui a pouco: segue a curva que ele está fazendo e recolhe na freada;
    // o olhar é suavizado à parte, então frear, bater ou virar de repente não dá tranco na tela
    const C = AJUSTE.camera, bico = clamp(sp * 0.08, 0, 26) * (player.vf < -5 ? -1 : 1); // de ré olha para trás
    Cam.gira = (Cam.gira || 0) + (clamp(player.yawR || 0, -1.8, 1.8) * Math.min(1, sp / 60) - (Cam.gira || 0)) * (1 - Math.exp(-C.entra * dt)); // o giro entra macio
    let fx = player.vx, fy = player.vy, T = 0.32;
    if (C.antecipa) {
      T = C.olha * (1 - C.freio * (player.peFreio || 0));
      const q = Cam.gira * C.olha * C.curva, a = Math.abs(q) < 0.001 ? 1 : Math.sin(q) / q, b = Math.abs(q) < 0.001 ? 0 : (1 - Math.cos(q)) / q;
      fx = player.vx * a - player.vy * b; fy = player.vy * a + player.vx * b;
    }
    let lx = fx * T + Math.cos(player.a) * bico, ly = fy * T + Math.sin(player.a) * bico;
    if (C.antecipa) { // o carro nunca vai para perto da beira da tela (freia macio perto do limite)
      const r = Math.hypot(lx / (C.limite[0] * SCREEN_W / Cam.zoom / 2), ly / (C.limite[1] * SCREEN_H / Cam.zoom / 2));
      if (r > 0.01) { const m = Math.tanh(r) / r; lx *= m; ly *= m; }
    } else { const ll = Math.hypot(lx, ly); if (ll > 210) { lx *= 210 / ll; ly *= 210 / ll; } }
    if (C.antecipa) { // o olhar gira junto com o carro (senão chega atrasado e mostra o lado de fora da curva)
      const g = Cam.gira * dt, c = Math.cos(g), s = Math.sin(g), ox = Cam.lx || 0, oy = Cam.ly || 0; Cam.lx = ox * c - oy * s; Cam.ly = ox * s + oy * c;
    }
    const kl = 1 - Math.exp(-C.macia * dt);
    Cam.lx = (Cam.lx || 0) + (lx - (Cam.lx || 0)) * kl; Cam.ly = (Cam.ly || 0) + (ly - (Cam.ly || 0)) * kl;
    tx = player.x + Cam.lx; ty = player.y + Cam.ly;
    const k = 1 - Math.exp(-C.segue * dt);
    Cam.x += (tx - Cam.x) * k; Cam.y += (ty - Cam.y) * k;
    // empurrão da batida: vai para o lado da pancada e volta uma vez só, sem balançar (mola sem repique, conta exata em qualquer FPS)
    if (Cam.kx || Cam.ky || Cam.kvx || Cam.kvy) {
      const w = C.mola, e = Math.exp(-w * dt);
      for (const [p, v] of [['kx', 'kvx'], ['ky', 'kvy']]) { const x0 = Cam[p] || 0, B = (Cam[v] || 0) + w * x0; Cam[p] = (x0 + B * dt) * e; Cam[v] = (B - w * (x0 + B * dt)) * e; }
      if (Math.abs(Cam.kx) + Math.abs(Cam.ky) + Math.abs(Cam.kvx) + Math.abs(Cam.kvy) < 0.05) Cam.kx = Cam.ky = Cam.kvx = Cam.kvy = 0;
    }
    // correndo, a câmera sobe um pouco (nunca passa de CAM_MIN); volta devagar ao parar
    const pct = Math.max(CAM_MIN, (Settings.zoom || 140) * (1 - clamp(sp / (700 * AJUSTE.motor.velocidade), 0, 1) * 0.22));
    const target = screenZoomBase() * (pct / 100);
    Cam.zoom = lerp(Cam.zoom, target, 1 - Math.exp(-(target < Cam.zoom ? C.abre : C.fecha) * dt));
  }
  Cam.flash = (Cam.flash || 0) * Math.exp(-5 * dt);
  const rk = regionKeyAt(Cam.x, Cam.y), RG = REGIONS[rk];
  // noite um pouco mais clara que antes: na cidade a luz dos bairros clareia o céu; na roça, o luar
  let dk = clamp(1 - 0.81 * (1 - (RG.dark * 1.15 - RG.rural * 0.09)), 0.5, 0.95); // mais 10% escura (nov/2026)
  const tm = Profile.time % 1440;
  const deep = tm >= 60 && tm < 240 ? 0.025 : 0;
  const k = 1 - Math.exp(-1.2 * dt);
  Cam.dark = lerp(Cam.dark, (dk + deep) * Dia.noite, Game.mode === 'play' ? k : 1); // de dia o céu clareia (p75_dia.js)
  Cam.city = lerp(Cam.city === undefined ? RG.city : Cam.city, RG.city, k); // tom do céu: roxo-alaranjado na cidade, azul de luar na roça
}

/* ---------- chão pré-renderizado ---------- */
const CHUNK = 512;
const chunks = new Map();
let frameNo = 0;
const _bq = [];
// guarda pelo menos os blocos da tela + um anel em volta (senão fica refazendo chão o tempo todo)
function maxChunks() {
  const v = Cam.view, need = v && v.x1 > v.x0 ? (Math.ceil((v.x1 - v.x0) / CHUNK) + 3) * (Math.ceil((v.y1 - v.y0) / CHUNK) + 3) + 6 : 30;
  return Math.max(need, Settings.quality === 'baixa' ? 24 : altaQ() ? 30 : 46);
}
// um bloco pode ser pintado de uma vez (renderChunk) ou aos poucos, alguns milésimos por quadro (blocoAnda), para não travar
function blocoComeca(cx, cy) {
  const K = pontos('chao'), cv = makeCanvas(CHUNK * K, CHUNK * K), g = cv.getContext('2d'), X = cx * CHUNK, Y = cy * CHUNK, L = [];
  bakeGrid.query(X, Y, X + CHUNK - 1, Y + CHUNK - 1, _bq);
  for (const it of _bq) if (!(it.x1 < X || it.x0 > X + CHUNK || it.y1 < Y || it.y0 > Y + CHUNK)) L.push(it);
  L.sort((a, b) => a.z - b.z || a.o - b.o);
  g.scale(K, K); g.translate(-X, -Y);
  return { cx, cy, cv, g, L, i: -1 };
}
function blocoAnda(J, ms) {
  const X = J.cx * CHUNK, Y = J.cy * CHUNK, g = J.g, t = performance.now(), antes = CHUNK_BOX; CHUNK_BOX = { x0: X, y0: Y, x1: X + CHUNK, y1: Y + CHUNK };
  if (J.i < 0) { if (Proc.on()) { g._pats = {}; Proc.bloco(g, X, Y); } g.fillStyle = pat(g, 'grass'); g.fillRect(X, Y, CHUNK, CHUNK); J.i = 0; }
  while (J.i < J.L.length) {
    if (ms && performance.now() - t > ms) { CHUNK_BOX = antes; return null; }
    try { J.L[J.i++].fn(g); } catch (err) { console.warn('bake', err); }
  }
  g._pats = null; CHUNK_BOX = antes; // solta as texturas deste bloco (já estão pintadas nele)
  if (blocoAgora === J) blocoAgora = null;
  return blocoGuarda(J);
}
let blocoAgora = null; const refazer = new Set(); // bloco sendo pintado aos poucos e blocos com objeto quebrado para repintar
function renderChunk(cx, cy) { const k = cy * 1000 + cx; refazer.delete(k); return blocoAnda(blocoAgora && blocoAgora.k === k ? blocoAgora : blocoComeca(cx, cy)); }
function blocoGuarda(J) {
  const ch = { cv: J.cv, used: frameNo };
  chunks.set(J.cy * 1000 + J.cx, ch);
  if (chunks.size > maxChunks()) {
    let oldK = null, oldU = Infinity;
    for (const [k, v] of chunks) if (v.used < oldU) { oldU = v.used; oldK = k; }
    if (oldK !== null) chunks.delete(oldK);
  }
  return ch;
}
function drawGround(view, force) {
  const x0 = Math.max(0, Math.floor(view.x0 / CHUNK)), x1 = Math.min(Math.ceil(WORLD_W / CHUNK) - 1, Math.floor(view.x1 / CHUNK));
  const y0 = Math.max(0, Math.floor(view.y0 / CHUNK)), y1 = Math.min(Math.ceil(WORLD_H / CHUNK) - 1, Math.floor(view.y1 / CHUNK));
  let budget = force ? 999 : 2;
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
    let ch = chunks.get(cy * 1000 + cx);
    if (!ch && budget > 0) { ch = renderChunk(cx, cy); budget--; }
    if (ch) { ch.used = frameNo; ctx.drawImage(ch.cv, cx * CHUNK, cy * CHUNK, CHUNK + 0.7, CHUNK + 0.7); }
    else { ctx.fillStyle = '#16210f'; ctx.fillRect(cx * CHUNK, cy * CHUNK, CHUNK, CHUNK); }
  }
  if (force) { for (const k of [...refazer]) if (chunks.has(k)) renderChunk(k % 1000, Math.floor(k / 1000)); refazer.clear(); return; }
  // pré-carrega um anel ao redor da tela, aos poucos, começando pelo lado para onde o carro vai
  let melhor = null, nota = -Infinity;
  for (let cy = y0 - 1; cy <= y1 + 1; cy++) for (let cx = x0 - 1; cx <= x1 + 1; cx++) {
    if (cx < 0 || cy < 0 || cx * CHUNK >= WORLD_W || cy * CHUNK >= WORLD_H) continue;
    const k = cy * 1000 + cx, ch = chunks.get(k); if (ch) { ch.used = frameNo; continue; }
    const n = player ? ((cx + 0.5) * CHUNK - Cam.x) * player.vx + ((cy + 0.5) * CHUNK - Cam.y) * player.vy : 0; if (n > nota) { nota = n; melhor = [cx, cy, k]; }
  }
  if (budget < 2) return; // este quadro já pintou um bloco inteiro
  if (!blocoAgora) {
    const r = refazer.values().next().value; if (r !== undefined) { refazer.delete(r); if (chunks.has(r)) melhor = [r % 1000, Math.floor(r / 1000), r]; }
    if (melhor) { blocoAgora = blocoComeca(melhor[0], melhor[1]); blocoAgora.k = melhor[2]; }
  }
  if (blocoAgora) blocoAnda(blocoAgora, 5);
}
function clearChunks() { chunks.clear(); blocoAgora = null; refazer.clear(); for (const b of World.buildings) { b.roof = b.glowSign = null; if (b.vols) for (const t of b.vols) t.roof = null; } } // trocou o gráfico: chão e telhados na nitidez nova

/* ---------- telhados ---------- */
const telhados = [];
function roofSprite(b) {
  b.roofU = frameNo; if (b.roof) return b.roof;
  const w = Math.ceil(b.x1 - b.x0), h = Math.ceil(b.y1 - b.y0), K = pontos('telhado');
  const c = makeCanvas(w * K, h * K), g = c.getContext('2d'); g.scale(K, K); telhados.push(b);
  if (telhados.length > (altaQ() ? 300 : 420)) { telhados.sort((p, q) => p.roofU - q.roofU); for (const t of telhados.splice(0, 120)) if (t !== b && frameNo - t.roofU > 120) t.roof = null; else telhados.push(t); } // solta os que não aparecem faz tempo
  const R = mulberry32(b.seed);
  const rc = b.roofColor, occ = []; // occ: cantos já ocupados (nada fica por cima de nada)
  b.caixas = []; // caixas d'água: desenhadas com altura a cada quadro (caixasDoTelhado)
  const livre = (x0, y0, x1, y1) => x0 >= 3 && y0 >= 3 && x1 <= w - 3 && y1 <= h - 3 && occ.every((o) => x1 <= o[0] || x0 >= o[2] || y1 <= o[1] || y0 >= o[3]);
  const cantos = (i, x0, y0, x1, y1) => { const L = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]; return [0, 1, 2, 3].map((k) => L[(i + k) % 4]); };
  if (b.sign) { const P = placaLoja(b, w, h, g); occ.push([P.x - 3, P.y - 3, P.x + P.w + 3, P.y + P.h + 3]); } // o lugar da placa e do painel fica livre
  if (b.topo) { const T = topoGeo(b), X = T.cx - b.x0, Y = T.cy - b.y0; occ.push([X - T.W / 2 - 8, Y - T.H / 2 - 8, X + T.W / 2 + 8, Y + T.H / 2 + 8]); }
  const pronto = Formas.telhado(b, g, w, h, R);
  if (!pronto) switch (b.roofType) {
    case 'hip': case 'gable': case 'gableV': case 'tower': {
      g.fillStyle = rc; g.fillRect(0, 0, w, h);
      const alongX = b.roofType === 'gableV' ? false : b.roofType === 'tower' ? null : w >= h;
      if (b.roofType === 'tower') {
        const faces = [[[0, 0], [w, 0], [w / 2, h / 2]], [[w, 0], [w, h], [w / 2, h / 2]], [[w, h], [0, h], [w / 2, h / 2]], [[0, h], [0, 0], [w / 2, h / 2]]];
        const sh = [0.12, -0.12, -0.3, 0.02];
        faces.forEach((f, i) => { g.fillStyle = shade(rc, sh[i]); g.beginPath(); g.moveTo(f[0][0], f[0][1]); g.lineTo(f[1][0], f[1][1]); g.lineTo(f[2][0], f[2][1]); g.closePath(); g.fill(); });
        if (b.cross) { g.strokeStyle = '#f0e6c8'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(w / 2, h / 2 - 9); g.lineTo(w / 2, h / 2 + 9); g.moveTo(w / 2 - 5, h / 2 - 3); g.lineTo(w / 2 + 5, h / 2 - 3); g.stroke(); }
        break;
      }
      const hip = b.roofType === 'hip';
      let faces;
      if (alongX) {
        const r0 = hip ? h / 2 : 0, r1 = hip ? w - h / 2 : w;
        faces = [
          { p: [[0, 0], [w, 0], [r1, h / 2], [r0, h / 2]], s: 0.1, dir: 'h' },
          { p: [[0, h], [w, h], [r1, h / 2], [r0, h / 2]], s: -0.28, dir: 'h' },
          { p: [[0, 0], [r0, h / 2], [0, h]], s: -0.05, dir: 'v' },
          { p: [[w, 0], [r1, h / 2], [w, h]], s: -0.18, dir: 'v' },
        ];
      } else {
        const r0 = hip ? w / 2 : 0, r1 = hip ? h - w / 2 : h;
        faces = [
          { p: [[0, 0], [0, h], [w / 2, r1], [w / 2, r0]], s: 0.02, dir: 'v' },
          { p: [[w, 0], [w, h], [w / 2, r1], [w / 2, r0]], s: -0.22, dir: 'v' },
          { p: [[0, 0], [w / 2, r0], [w, 0]], s: 0.12, dir: 'h' },
          { p: [[0, h], [w / 2, r1], [w, h]], s: -0.3, dir: 'h' },
        ];
      }
      for (const f of faces) {
        g.save();
        g.beginPath(); g.moveTo(f.p[0][0], f.p[0][1]); for (let i = 1; i < f.p.length; i++) g.lineTo(f.p[i][0], f.p[i][1]); g.closePath();
        g.fillStyle = shade(rc, f.s); g.fill(); g.clip();
        g.strokeStyle = 'rgba(0,0,0,0.16)'; g.lineWidth = 1;
        g.beginPath();
        if (f.dir === 'h') for (let y = 2; y < h; y += 3.2) { g.moveTo(0, y); g.lineTo(w, y); }
        else for (let x = 2; x < w; x += 3.2) { g.moveTo(x, 0); g.lineTo(x, h); }
        g.stroke();
        g.fillStyle = 'rgba(0,0,0,0.07)';
        for (let i = 0; i < 6; i++) g.fillRect(R() * w, R() * h, 6 + R() * 10, 3 + R() * 4);
        g.restore();
      }
      g.strokeStyle = shade(rc, 0.3); g.lineWidth = 1.6; g.beginPath();
      if (alongX) { const r0 = hip ? h / 2 : 0, r1 = hip ? w - h / 2 : w; g.moveTo(r0, h / 2); g.lineTo(r1, h / 2); if (hip) { g.moveTo(0, 0); g.lineTo(r0, h / 2); g.lineTo(0, h); g.moveTo(w, 0); g.lineTo(r1, h / 2); g.lineTo(w, h); } }
      else { const r0 = hip ? w / 2 : 0, r1 = hip ? h - w / 2 : h; g.moveTo(w / 2, r0); g.lineTo(w / 2, r1); if (hip) { g.moveTo(0, 0); g.lineTo(w / 2, r0); g.lineTo(w, 0); g.moveTo(0, h); g.lineTo(w / 2, r1); g.lineTo(w, h); } }
      g.stroke();
      g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 1.5; g.strokeRect(0.75, 0.75, w - 1.5, h - 1.5);
      if (b.style === 'church') { g.fillStyle = '#f0e6c8'; g.fillRect(w / 2 - 1.2, 8, 2.4, 14); g.fillRect(w / 2 - 5, 12, 10, 2.4); }
      break;
    }
    case 'corrugated': case 'container': {
      g.fillStyle = rc; g.fillRect(0, 0, w, h);
      const alongX = w < h;
      for (let i = 0; i < (alongX ? w : h); i += 4) { g.fillStyle = i % 8 ? shade(rc, 0.12) : shade(rc, -0.15); if (alongX) g.fillRect(i, 0, 2, h); else g.fillRect(0, i, w, 2); }
      if (b.roofType === 'corrugated' && w > 60 && h > 60) {
        g.fillStyle = 'rgba(220,235,240,0.35)';
        for (let k = 1; k < 4; k++) { if (alongX) g.fillRect(4, h * k / 4 - 4, w - 8, 8); else g.fillRect(w * k / 4 - 4, 4, 8, h - 8); }
      }
      g.fillStyle = 'rgba(0,0,0,0.12)'; for (let i = 0; i < 5; i++) g.fillRect(R() * w, R() * h, 10 + R() * 20, 6 + R() * 8);
      g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1.5; g.strokeRect(0.75, 0.75, w - 1.5, h - 1.5);
      break;
    }
    case 'laje': {
      g.fillStyle = rc; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(0,0,0,0.1)'; for (let i = 0; i < 10; i++) { g.beginPath(); g.ellipse(R() * w, R() * h, 4 + R() * 10, 3 + R() * 6, R() * 3, 0, TAU); g.fill(); }
      if (R() < 0.45) {
        const bw = w * (0.3 + R() * 0.3), bx = R() < 0.5 ? 0 : w - bw;
        g.fillStyle = '#a65a36'; g.fillRect(bx, 0, bw, h);
        g.fillStyle = 'rgba(60,25,10,0.5)';
        for (let y = 0; y < h; y += 4) for (let x = bx + ((y / 4) % 2) * 4; x < bx + bw; x += 8) g.fillRect(x, y, 1, 4);
        for (let y = 0; y < h; y += 4) g.fillRect(bx, y, bw, 0.8);
      }
      g.strokeStyle = shade(rc, -0.35); g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3);
      const k0 = (R() < 0.5 ? 0 : 1) + (R() < 0.5 ? 0 : 2);
      for (const [tx, ty] of cantos(k0, 14, 14, w - 14, h - 14)) if (livre(tx - 10, ty - 10, tx + 10, ty + 10)) { occ.push([tx - 12, ty - 12, tx + 12, ty + 12]); b.caixas.push({ x: tx, y: ty, r: 7.8, cor: '#3b7fc4' }); break; }
      if (R() < 0.6) for (const [ax, ay] of cantos(k0 + 1, 8, 8, w - 18, h - 18)) if (livre(ax, ay, ax + 10, ay + 10)) { occ.push([ax - 1, ay - 1, ax + 11, ay + 11]); antenaTV(g, ax, ay); break; }
      break;
    }
    case 'amianto': {
      g.fillStyle = rc; g.fillRect(0, 0, w, h);
      const alongX = w < h;
      for (let i = 0; i < (alongX ? w : h); i += 3) { g.fillStyle = i % 6 ? shade(rc, 0.1) : shade(rc, -0.18); if (alongX) g.fillRect(i, 0, 1.5, h); else g.fillRect(0, i, w, 1.5); }
      g.fillStyle = 'rgba(0,0,0,0.12)'; for (let i = 0; i < 3; i++) { if (alongX) g.fillRect(0, h * (i + 1) / 4, w, 1); else g.fillRect(w * (i + 1) / 4, 0, 1, h); }
      g.fillStyle = 'rgba(60,70,40,0.25)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(R() * w, R() * h, 3 + R() * 7, 2 + R() * 4, 0, 0, TAU); g.fill(); }
      if (R() < 0.4) { g.fillStyle = '#7d5a3a'; g.fillRect(R() * (w - 10), R() * (h - 4), 10, 2); }
      g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 1.2; g.strokeRect(0.6, 0.6, w - 1.2, h - 1.2);
      break;
    }
    case 'tijolo': {
      g.fillStyle = '#8f8b84'; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(0,0,0,0.1)'; for (let i = 0; i < 8; i++) { g.beginPath(); g.ellipse(R() * w, R() * h, 3 + R() * 8, 2 + R() * 5, 0, 0, TAU); g.fill(); }
      // segundo andar em obra (tijolo baiano aparente)
      const bw = w * (0.45 + R() * 0.3), bh = h * (0.5 + R() * 0.3), bx = R() < 0.5 ? 0 : w - bw, by = R() < 0.5 ? 0 : h - bh;
      occ.push([bx, by, bx + bw, by + bh]);
      g.fillStyle = '#b5603a'; g.fillRect(bx, by, bw, bh);
      g.fillStyle = 'rgba(70,25,10,0.55)';
      for (let yy = by; yy < by + bh; yy += 4) { g.fillRect(bx, yy, bw, 0.8); for (let xx = bx + ((yy - by) / 4 % 2) * 4; xx < bx + bw; xx += 8) g.fillRect(xx, yy, 0.8, 4); }
      g.strokeStyle = '#6a2e18'; g.lineWidth = 2; g.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);
      // ferros de espera nos cantos
      g.fillStyle = '#3a2a22';
      for (const [px, py] of [[2, 2], [w - 4, 2], [2, h - 4], [w - 4, h - 4], [bx + bw / 2, 2]]) { g.fillRect(px, py, 1.6, 1.6); g.fillRect(px + 2.5, py, 1.6, 1.6); g.fillRect(px, py + 2.5, 1.6, 1.6); }
      g.fillStyle = '#c06a40'; for (let i = 0; i < 6; i++) g.fillRect(w * 0.6 + (i % 3) * 3.4, h * 0.7 + Math.floor(i / 3) * 2.4, 3, 2);
      g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
      break;
    }
    case 'bleacher': {
      for (let i = 0; i < w; i += 5) { g.fillStyle = i % 10 ? '#9a9a9a' : '#6a6a6a'; g.fillRect(i, 0, 5, h); }
      break;
    }
    case 'deck': {
      for (let i = 0; i < Math.max(w, h); i += 5) { g.fillStyle = hash2(i, 9) < 0.5 ? '#7a5434' : '#6a4628'; if (w > h) g.fillRect(i, 0, 4.4, h); else g.fillRect(0, i, w, 4.4); }
      g.strokeStyle = '#4a321e'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
      break;
    }
    default: {
      g.fillStyle = rc; g.fillRect(0, 0, w, h);
      g.fillStyle = shade(rc, 0.07); g.fillRect(4, 4, w - 8, h - 8);
      g.fillStyle = 'rgba(0,0,0,0.08)'; for (let i = 0; i < w * h / 500; i++) g.fillRect(R() * w, R() * h, 1.5, 1.5);
      g.strokeStyle = shade(rc, -0.35); g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3);
      const big = b.h > 60;
      const n = Math.floor(w * h / (big ? 4000 : 6000));
      const T = mulberry32((b.seed | 0) + 99); let cx = 0;
      if (big && w > 70 && h > 70 && R() < 0.5 && livre(w / 2 - 20, h / 2 - 20, w / 2 + 20, h / 2 + 20)) {
        g.strokeStyle = 'rgba(230,230,220,0.7)'; g.lineWidth = 2;
        occ.push([w / 2 - 20, h / 2 - 20, w / 2 + 20, h / 2 + 20]);
        g.beginPath(); g.arc(w / 2, h / 2, 18, 0, TAU); g.stroke();
        g.font = 'bold 20px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(230,230,220,0.7)'; g.fillText('H', w / 2, h / 2 + 1);
      }
      if (big && R() < 0.6) for (const [ax, ay] of cantos(1, 14, 14, w - 14, h - 16)) if (livre(ax - 11, ay - 2, ax + 5, ay + 13)) { // antena com a luz vermelha
        occ.push([ax - 12, ay - 3, ax + 6, ay + 14]); g.strokeStyle = '#888'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax - 10, ay + 12); g.moveTo(ax - 4, ay + 4); g.lineTo(ax + 3, ay + 8); g.stroke(); b.antenna = [ax, ay]; break; }
      for (let i = 0; i < n; i++) {
        const kind = R(), W2 = kind < 0.55 ? 14 : 18, H2 = kind < 0.55 ? 11 : kind < 0.8 ? 18 : 14; let x = 0, y = 0, ok = false;
        for (let t = 0; t < 12 && !ok; t++) { x = 6 + T() * (w - W2 - 12); y = 6 + T() * (h - H2 - 12); ok = livre(x, y, x + W2, y + H2); } // nada em cima de nada
        if (!ok || (kind >= 0.55 && kind < 0.8 && ++cx > 2)) continue;
        occ.push([x - 2, y - 2, x + W2 + 2, y + H2 + 2]);
        if (kind < 0.55) {
          g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x + 2, y + 2, 12, 9);
          g.fillStyle = '#b8b8b2'; g.fillRect(x, y, 12, 9); g.fillStyle = '#5a5a58'; g.beginPath(); g.arc(x + 6, y + 4.5, 3, 0, TAU); g.fill();
        } else if (kind < 0.8) b.caixas.push({ x: x + 9, y: y + 9, r: 7.8, cor: '#6d8cab' });
        else {
          g.fillStyle = shade(rc, -0.15); g.fillRect(x, y, 16, 12);
          g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x, y + 10, 16, 2);
        }
      }
    }
  }
  Proc.telhado(g, b, w, h);
  // detalhes de laje: antena parabólica e varal de roupas
  const kd = (R() < 0.5 ? 2 : 3) - (R() < 0.5 ? 0 : 2);
  if (b.dish && !pronto && w > 22 && h > 22) for (const [dx, dy] of cantos(kd, 10, 10, w - 10, h - 10)) {
    if (!livre(dx - 6.5, dy - 6.5, dx + 6.5, dy + 6.5)) continue;
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(dx + 1.5, dy + 1.5, 5.5, 0, TAU); g.fill();
    occ.push([dx - 7, dy - 7, dx + 7, dy + 7]);
    g.fillStyle = '#d8d8d2'; g.beginPath(); g.arc(dx, dy, 5.5, 0, TAU); g.fill();
    g.fillStyle = '#a8a8a2'; g.beginPath(); g.arc(dx + 1, dy + 1, 3.2, 0, TAU); g.fill();
    g.fillStyle = '#555'; g.fillRect(dx - 0.6, dy - 0.6, 1.2, 1.2); break;
  }
  const vx0 = w * 0.15, vx1 = w * 0.85; let vy = 0; // varal: a altura da laje em que não passa por cima de nada (telhado inclinado não tem varal)
  if (b.varal && !pronto && w > 30 && h > 24 && (!b.roofType || b.roofType === 'laje' || b.roofType === 'flat')) for (let t = 0, v0 = R() * 0.5; t < 9 && !vy; t++) { const y = h * (0.2 + (v0 + t * 0.07) % 0.6); if (livre(vx0 - 2, y - 2, vx1 + 2, y + 8)) vy = y; }
  if (vy) {
    occ.push([vx0 - 2, vy - 2, vx1 + 2, vy + 9]); // varal com roupa
    g.strokeStyle = 'rgba(40,40,40,0.8)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(vx0, vy); g.lineTo(vx1, vy); g.stroke();
    const clothes = ['#e63946', '#f1f1f1', '#3a86ff', '#f4c430', '#2bb24c', '#ff7f11', '#8338ec'];
    for (let x = vx0 + 2; x < vx1 - 5; x += 6 + R() * 3) { g.fillStyle = clothes[(R() * clothes.length) | 0]; g.fillRect(x, vy, 4 + R() * 2, 4 + R() * 3); }
  }
  detalhesBR(b, g, w, h, occ);
  if (b.sign) { // placa de fachada: painel escuro com faixa na cor da loja e letra branca (perto da frente)
    const P = placaLoja(b, w, h, g);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); rrect(g, P.x + 1.5, P.y + 2, P.w, P.h, 2.5); g.fill();
    g.fillStyle = '#15181e'; g.beginPath(); rrect(g, P.x, P.y, P.w, P.h, 2.5); g.fill();
    g.fillStyle = b.signColor; g.fillRect(P.x + 2, P.y + P.h - 3, P.w - 4, 1.8);
    g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 0.8; g.beginPath(); rrect(g, P.x + 0.5, P.y + 0.5, P.w - 1, P.h - 1, 2.5); g.stroke();
    g.fillStyle = '#f4f4f0'; g.fillText(b.sign, P.x + P.w / 2, P.y + P.h / 2 - 0.8);
  }
  b.roof = c;
  return c;
}
function antenaTV(g, x, y) { // antena de TV vista de cima: haste e varetas
  g.strokeStyle = '#4b4e53'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 1, y + 9); g.lineTo(x + 9, y + 1);
  for (const [t, l] of [[0.15, 3.4], [0.45, 2.7], [0.75, 2]]) { const X = x + 1 + 8 * t, Y = y + 9 - 8 * t; g.moveTo(X - l * 0.7, Y - l * 0.7); g.lineTo(X + l * 0.7, Y + l * 0.7); } g.stroke();
}
// detalhes brasileiros no telhado (sorteio próprio de cada casa; só onde está livre, nunca em cima de outra coisa)
function detalhesBR(b, g, w, h, occ) {
  if (b.sign || b.party || w < 34 || h < 30) return;
  const Q = mulberry32((b.seed | 0) + 4242);
  const livre = (x0, y0, x1, y1) => x0 >= 2 && y0 >= 2 && x1 <= w - 2 && y1 <= h - 2 && occ.every((o) => x1 <= o[0] || x0 >= o[2] || y1 <= o[1] || y0 >= o[3]);
  const poe = (bw, bh, fn) => { // tenta os cantos e o meio das beiradas
    const spots = [[4, 4], [w - 4 - bw, 4], [4, h - 4 - bh], [w - 4 - bw, h - 4 - bh], [w / 2 - bw / 2, 4], [w / 2 - bw / 2, h - 4 - bh]];
    const k0 = (Q() * spots.length) | 0;
    for (let i = 0; i < spots.length; i++) { const [x, y] = spots[(k0 + i) % spots.length]; if (livre(x, y, x + bw, y + bh)) { occ.push([x - 1, y - 1, x + bw + 1, y + bh + 1]); fn(x, y); return true; } }
    return false;
  };
  const sombra = (x, y, ww, hh) => { g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(x + 1.5, y + 1.5, ww, hh); };
  if (b.roofType === 'laje') {
    // tanque de lavar roupa
    if (Q() < 0.55) poe(11, 8, (x, y) => { sombra(x, y, 11, 8); g.fillStyle = '#e9e6dd'; g.fillRect(x, y, 11, 8); g.fillStyle = '#9fb2b8'; g.fillRect(x + 1.5, y + 1.5, 5, 5); g.fillStyle = '#c9c5bb'; g.fillRect(x + 7.5, y + 1.5, 2, 5); });
    // cadeiras de plástico brancas e mesinha
    if (Q() < 0.5) poe(18, 10, (x, y) => {
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.arc(x + 10, y + 6, 4.5, 0, TAU); g.fill();
      g.fillStyle = '#f4f2ea'; g.beginPath(); g.arc(x + 9, y + 5, 4.2, 0, TAU); g.fill();
      for (const cx of [x + 1, x + 14]) { g.fillStyle = '#ecebe4'; g.fillRect(cx, y + 2, 3.6, 3.6); g.fillStyle = '#d5d3ca'; g.fillRect(cx, y + 1, 3.6, 1.3); }
      g.fillStyle = '#c99a2e'; g.fillRect(x + 8, y + 4, 2, 2.6); // garrafa na mesa
    });
    // vasos de planta (samambaia e comigo-ninguém-pode)
    const nv = Q() < 0.6 ? 2 + ((Q() * 2) | 0) : 0;
    for (let i = 0; i < nv; i++) poe(6, 6, (x, y) => { g.fillStyle = '#9a5532'; g.beginPath(); g.arc(x + 3, y + 3, 2.8, 0, TAU); g.fill(); g.fillStyle = i % 2 ? '#3f8a3a' : '#2f7a2e'; g.beginPath(); for (let k = 0; k < 5; k++) { const a = k * 1.256 + Q(); g.moveTo(x + 3, y + 3); g.ellipse(x + 3 + Math.cos(a) * 2, y + 3 + Math.sin(a) * 2, 2.4, 1.1, a, 0, TAU); } g.fill(); });
  } else if (b.roofType === 'amianto') {
    // pneu velho e tijolos segurando a telha contra o vento
    const np = 1 + ((Q() * 3) | 0);
    for (let i = 0; i < np; i++) poe(8, 8, (x, y) => { g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.arc(x + 5, y + 5, 4, 0, TAU); g.fill(); g.strokeStyle = '#1d1d1f'; g.lineWidth = 2.4; g.beginPath(); g.arc(x + 4, y + 4, 2.8, 0, TAU); g.stroke(); });
    const nt = 2 + ((Q() * 3) | 0);
    for (let i = 0; i < nt; i++) poe(5, 3, (x, y) => { g.fillStyle = '#b0583a'; g.fillRect(x, y, 5, 3); g.fillStyle = 'rgba(60,20,10,0.5)'; g.fillRect(x, y + 2.2, 5, 0.8); });
  } else if (b.roofType === 'hip' || b.roofType === 'gable' || b.roofType === 'gableV') {
    // telhas trocadas (mais novas) e limo perto da calha
    for (let i = 0; i < 3 + ((Q() * 4) | 0); i++) { const x = 6 + Q() * (w - 16), y = 6 + Q() * (h - 14); if (!livre(x, y, x + 5, y + 3)) continue; g.fillStyle = shade(b.roofColor, 0.22); g.fillRect(x, y, 5, 3); }
    g.fillStyle = 'rgba(55,75,40,0.22)'; for (let i = 0; i < 4; i++) { const x = Q() * (w - 12); g.beginPath(); g.ellipse(x + 6, Q() < 0.5 ? 3 : h - 3, 6, 2, 0, 0, TAU); g.fill(); }
  } else if ((b.roofType === 'flat' || !b.roofType) && b.h > 40) {
    // prédio: caixa d'água de fibra azul em cima
if (b.caixas.length < 2) poe(18, 18, (x, y) => { b.caixas.push({ x: x + 9, y: y + 9, r: 7.8, cor: '#2f78c8' }); });
    // laje de prédio de verdade: casa de máquinas do elevador, condensadoras de ar, placas solares e antena
    poe(24, 18, (x, y) => { g.fillStyle = 'rgba(0,0,0,0.32)'; g.fillRect(x + 3, y + 4, 22, 16); g.fillStyle = shade(b.wall || '#cfcac0', -0.12); g.fillRect(x, y, 22, 16); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x, y, 22, 2); g.fillStyle = '#3a3e45'; g.fillRect(x + 8, y + 12, 6, 4); });
    const nc = 2 + Math.floor(Q() * 4);
    for (let k = 0; k < nc; k++) poe(11, 9, (x, y) => { g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x + 1.5, y + 2, 10, 8); g.fillStyle = '#d4d6d8'; g.fillRect(x, y, 10, 8); g.strokeStyle = '#6d7277'; g.lineWidth = 0.7; g.beginPath(); g.arc(x + 5, y + 4, 2.8, 0, TAU); g.moveTo(x + 2.2, y + 4); g.lineTo(x + 7.8, y + 4); g.stroke(); });
    if (w > 70 && Q() < 0.6) poe(30, 18, (x, y) => { g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x + 2, y + 2, 30, 18); g.fillStyle = '#1d3a63'; g.fillRect(x, y, 30, 18); g.strokeStyle = 'rgba(160,200,240,0.55)'; g.lineWidth = 0.6; g.beginPath(); for (let k = 1; k < 5; k++) { g.moveTo(x + k * 6, y); g.lineTo(x + k * 6, y + 18); } g.moveTo(x, y + 9); g.lineTo(x + 30, y + 9); g.stroke(); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x, y, 30, 4); });
    if (Q() < 0.5) poe(8, 8, (x, y) => { g.strokeStyle = '#8c9096'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 4, y + 8); g.lineTo(x + 4, y); g.moveTo(x, y + 2); g.lineTo(x + 8, y + 2); g.moveTo(x + 1, y + 5); g.lineTo(x + 7, y + 5); g.stroke(); });
  }
}
// tamanho e lugar da placa no telhado (mesma conta para o desenho e para o brilho de noite)
function placaLoja(b, w, h, g) {
  const fs = clamp(Math.min((w - 16) / (b.sign.length * 0.5), h * 0.22), 6, 13);
  g.font = `700 ${fs}px "BRND Cond", "Arial Narrow", "Segoe UI", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const tw = Math.min(w - 8, g.measureText(b.sign).width + 14), ph = fs + 9;
  const py = b.front === 'S' ? h - ph - 5 : b.front === 'N' ? 5 : (h - ph) / 2;
  return { x: (w - tw) / 2, y: py, w: tw, h: ph, fs };
}
function signGlow(b) {
  if (b.glowSign) return b.glowSign;
  const w = Math.ceil(b.x1 - b.x0) + 20, h = Math.ceil(b.y1 - b.y0) + 20;
  const K = pontos('telhado'), c = makeCanvas(w * K, h * K), g = c.getContext('2d');
  g.scale(K, K); g.translate(10, 10);
  const P = placaLoja(b, w - 20, h - 20, g);
  // de noite: a faixa e a letra acendem (brilho suave na cor da loja), nada de neon gigante
  g.shadowColor = b.signColor; g.shadowBlur = 6 * K; g.fillStyle = b.signColor; g.fillRect(P.x + 2, P.y + P.h - 3, P.w - 4, 1.8);
  g.globalAlpha = 0.55; g.fillText(b.sign, P.x + P.w / 2, P.y + P.h / 2 - 0.8);
  g.shadowBlur = 0; g.globalAlpha = 0.5; g.fillStyle = '#ffffff'; g.fillText(b.sign, P.x + P.w / 2, P.y + P.h / 2 - 0.8);
  b.glowSign = c;
  return c;
}

/* ---------- prédios em 2.5D ---------- */
function bldOffset(b) {
  let ox = (b.cx - Cam.x) * b.h * PAR, oy = (b.cy - Cam.y) * b.h * PAR;
  const m = b.h * 0.85, l = Math.hypot(ox, oy);
  if (l > m) { ox *= m / l; oy *= m / l; }
  return [ox, oy - b.h * TILT_H];
}
/* ---------- paredes prontas ("adesivos") ----------
   Parede de construção pequena (casinhas da comunidade, lojinhas) é pintada uma vez numa imagem
   com janelas, porta, tijolo e sombra, e a cada quadro só é colada inclinada no lugar certo.
   Paredes iguais (mesma cor, tamanho, lado e janelas acesas) usam a mesma imagem, então quase
   não se pinta nada novo enquanto você anda. O desenho é o mesmo de antes. */
let WS_BAKE = 1, WS_LEN = 0, WS_K = 1.6, WS_CHECK = 0;
const WS_H = 96, WS_MAX = 260, WS_CACHE = new Map();
const WS_BASE = { ctx: null, z: 1, zs: 1, tx: 0, ty: 0 };
function wallFlickT(b) { return Math.floor(Game.time * 0.5 + ((b.seed * 0.618) % 1)); }
function wsUse(ctx, b) { return ctx === WS_BASE.ctx && b.x1 - b.x0 <= WS_MAX && b.y1 - b.y0 <= WS_MAX; }
function wsClear() { WS_CACHE.clear(); WS_K = (RS >= 1.5 ? 2.5 : 1.6) * (altaQ() ? AJUSTE.nitidez.parede : 1); }
// o que muda o desenho da parede: estilo, cor, lado, tamanho, andares, porta, tijolo e quais janelas estão acesas
// (janelas e porta ficam em proporção ao comprimento: o que importa é quantas cabem, não o tamanho exato)
const WS_LINES = { warehouse: 1, barn: 1, container: 1, shed: 1 };
function wallKey(b, side, len, Lb) {
  const ws = WIN_STYLES[b.style];
  let k = b.style + '|' + b.wall + '|' + side + '|' + Lb + (b.front === side ? 'F' : '') + (b.brick ? 'B' : '') + (b.vidro ? 'V' + Math.floor(b.h / 15) : '') + (b.empena !== undefined ? 'E' + b.empena + b.x0 : '') + (b.fach ? 'f' + b.fach + (b.seed & 255) : '') + (b.cego === side ? 'C' : '');
  if (WS_LINES[b.style]) k += '|' + Math.floor(len / 5);
  if (b.style === 'colonial') k += '|' + (b.seed % 2) + Math.floor(len / 18);
  if (b.style === 'apart') k += '|' + Math.floor(b.h / 15);
  if (!ws || (ws === 3 && b.front === side)) return k + (ws ? '|' + Math.floor(len / 24) : '');
  let floors, cols;
  if (ws === 1) { floors = b.h > 40 ? 2 : 1; cols = Math.max(1, Math.floor(len / 30)); }
  else if (ws === 4) { floors = 2; cols = Math.max(1, Math.floor(len / 18)); }
  else if (ws === 2) { floors = Math.max(1, Math.floor(b.h / 15)); cols = Math.max(1, Math.floor(len / 15)); }
  else { floors = 1; cols = Math.max(1, Math.floor(len / 24)); }
  const tf = wallFlickT(b), sc = side.charCodeAt(0);
  let bits = '';
  for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) {
    const hsh = hash2(b.seed + f * 131 + c * 7, sc);
    let on = hsh < b.lit;
    if (hsh < 0.04) on = hash2(b.seed + tf, c) < 0.7;
    if (on && Dia.apaga && Dia.desligada(b.seed + f * 131 + c * 7 + sc * 3)) on = false; // apagou com o dia
    bits += on ? '1' : '0';
  }
  return k + '|' + floors + 'x' + cols + '|' + bits + (Dia.sol > 0.5 ? 'D' : '');
}
function wallFast(ctx, b, ax, ay, bx, by, ox, oy, side) {
  const len = Math.hypot(bx - ax, by - ay), Lb = Math.max(8, Math.round(len / 8) * 8);
  const key = wallKey(b, side, len, Lb);
  let E = WS_CACHE.get(key);
  if (!E) {
    const W = Math.ceil(Lb * WS_K), cv = makeCanvas(W, WS_H), g = cv.getContext('2d');
    WS_BAKE = WS_K; WS_LEN = len; drawWall(g, b, 0, 0, W, 0, 0, WS_H, side); WS_BAKE = 1; WS_LEN = 0;
    E = { cv, u: 0 }; WS_CACHE.set(key, E);
  }
  E.u = frameNo;
  // canto do adesivo: (0,0) = chão no ponto a; eixo u ao longo da parede; eixo v subindo (ox, oy)
  const B = WS_BASE, W = E.cv.width, m11 = (bx - ax) / W, m12 = (by - ay) / W, m21 = ox / WS_H, m22 = oy / WS_H;
  ctx.setTransform(B.z * m11, B.zs * m12, B.z * m21, B.zs * m22, B.z * ax + B.tx, B.zs * ay + B.ty);
  ctx.drawImage(E.cv, 0, 0);
  ctx.setTransform(B.z, 0, 0, B.zs, B.tx, B.ty);
}
// libera adesivos que não aparecem faz tempo
function wsTrim() {
  if (WS_CACHE.size < 2000 || frameNo < WS_CHECK) return;
  WS_CHECK = frameNo + 120;
  for (const [k, E] of WS_CACHE) if (frameNo - E.u > 90) WS_CACHE.delete(k);
}
// brilho do poste já com o núcleo branco somado (mesma conta da luz: soma)
const LAMP_GLOW = new Map();
function lampGlowSprite(hex) {
  let c = LAMP_GLOW.get(hex);
  if (!c) { c = makeCanvas(64, 64); const g = c.getContext('2d'); g.globalCompositeOperation = 'lighter'; g.drawImage(glowSprite(hex), 0, 0, 64, 64); g.drawImage(glowSprite('#ffffff'), 22, 22, 20, 20); LAMP_GLOW.set(hex, c); }
  return c;
}
// o objeto aparece na tela? (com a inclinação 2.5D, que nunca passa de 0,9x a altura) — fora da tela não desenha nada
function tallVisible(o, v) {
  if (o.removed) return false;
  if (o.kind === 'bld') { const m = o.h * 1.1 + (o.sign ? 60 : 6); return !(o.x1 + m < v.x0 || o.x0 - m > v.x1 || o.y1 + m < v.y0 || o.y0 - m > v.y1); }
  if (o.kind === 'tree') { const m = 34 * o.size + o.h * 1.15; return o.x + m > v.x0 && o.x - m < v.x1 && o.y + m > v.y0 && o.y - m < v.y1; }
  if (o.kind === 'lamp') { const m = o.h * 1.15 + 18; return Math.max(o.x, o.hx) + m > v.x0 && Math.min(o.x, o.hx) - m < v.x1 && Math.max(o.y, o.hy) + m > v.y0 && Math.min(o.y, o.hy) - m < v.y1; }
  return true;
}
const FAVELA_RK = { feurosa: 1, carapina: 1, novarosa: 1, flexal: 1, saopedro: 1, terravermelha: 1 };
const EM_BATCH = { on: false, norm: null, big: null, n: 0 };
const WIN_STYLES = { house: 1, farmhouse: 1, office: 2, tower: 2, church: 2, apart: 2, colonial: 4, shop: 3, workshop: 3, garage: 3, kiosk: 3 };
function wallWindows(ctx, b, ax, ay, bx, by, ox, oy, side, emissive) {
  const ws = WIN_STYLES[b.style];
  if (!ws) return;
  const ext = Math.hypot(ox, oy);
  if (ext < 2.2) return;
  const len = WS_LEN || Math.hypot(bx - ax, by - ay);
  let floors, cols;
  if (ws === 1) { floors = b.h > 40 ? 2 : 1; cols = Math.max(1, Math.floor(len / 30)); }
  else if (ws === 4) { floors = 2; cols = Math.max(1, Math.floor(len / 18)); }
  else if (ws === 2) { floors = Math.max(1, Math.floor(b.h / 15)); cols = Math.max(1, Math.floor(len / 15)); }
  else { floors = 1; cols = Math.max(1, Math.floor(len / 24)); }
  if (b.cego === side) return; // parede colada em outra parte da construção
  const ex = bx - ax, ey = by - ay;
  const front = b.front === side;
  const big = ws === 3 && front;
  // luz das janelas: vai tudo para um caminho só, pintado de uma vez no fim (luz somada não depende da ordem)
  const lit = emissive ? null : new Path2D(), dark = emissive ? null : new Path2D(), em = emissive ? (EM_BATCH.on ? (big ? EM_BATCH.big : EM_BATCH.norm) : new Path2D()) : null;
  const tflick = wallFlickT(b);
  let nLit = 0, nDark = 0;
  const wins = !emissive && WS_BAKE > 1 ? [] : null; // janelas para o detalhe (só quando a parede é desenhada no adesivo)
  for (let f = 0; f < floors; f++) {
    const f0 = big ? 0.08 : (f + 0.28) / floors, f1 = big ? 0.62 : (f + 0.74) / floors;
    for (let c = 0; c < cols; c++) {
      const s0 = (c + (big ? 0.08 : 0.24)) / cols, s1 = (c + (big ? 0.92 : 0.76)) / cols;
      const hsh = hash2(b.seed + f * 131 + c * 7, side.charCodeAt(0));
      let on = big ? true : hsh < b.lit;
      if (on && Dia.apaga && Dia.desligada(b.seed + f * 131 + c * 7 + side.charCodeAt(0) * 3)) on = false; // apagou com o dia
      if (!big && hsh < 0.04) on = hash2(b.seed + tflick, c) < 0.7;
      const P = emissive ? (on ? em : null) : (on ? lit : dark);
      if (!P) continue;
      if (on) nLit++; else nDark++;
      if (wins) wins.push([s0, s1, f0, f1, on, hsh]);
      P.moveTo(ax + ex * s0 + ox * f0, ay + ey * s0 + oy * f0);
      P.lineTo(ax + ex * s1 + ox * f0, ay + ey * s1 + oy * f0);
      P.lineTo(ax + ex * s1 + ox * f1, ay + ey * s1 + oy * f1);
      P.lineTo(ax + ex * s0 + ox * f1, ay + ey * s0 + oy * f1);
      P.closePath();
    }
  }
  // só pinta se tiver janela daquele tipo (parede sem janela acesa não gasta nada)
  if (emissive) { if (nLit) { if (EM_BATCH.on) EM_BATCH.n++; else { ctx.fillStyle = big ? 'rgba(255,214,150,0.5)' : 'rgba(255,186,105,0.55)'; ctx.fill(em); } } }
  else {
    if (nDark) { ctx.fillStyle = Dia.sol > 0.5 ? '#4d6680' : '#18202b'; ctx.fill(dark); } // de dia o vidro apagado reflete o céu
    if (nLit) { ctx.fillStyle = big ? '#f3dcb0' : '#f0c47a'; ctx.fill(lit); }
    if (wins && wins.length) janelasDetalhe(ctx, b, ax, ay, ex, ey, ox, oy, wins, big);
  }
  if (!emissive && ws !== 2 && front && !big) {
    const s0 = 0.45, s1 = 0.55;
    ctx.fillStyle = '#3a2a1e';
    ctx.beginPath(); ctx.moveTo(ax + ex * s0, ay + ey * s0); ctx.lineTo(ax + ex * s1, ay + ey * s1); ctx.lineTo(ax + ex * s1 + ox * 0.75, ay + ey * s1 + oy * 0.75); ctx.lineTo(ax + ex * s0 + ox * 0.75, ay + ey * s0 + oy * 0.75); ctx.closePath(); ctx.fill();
  }
}
// janela "de verdade" (desenhada uma vez no adesivo da parede): cada uma é uma salinha com profundidade —
// paredes laterais, parede do fundo mais clara, luminária, móvel ou cortina, caixilho em cruz, peitoril e,
// apagada, o vidro com reflexo. Ar-condicionado em algumas janelas e varanda nos prédios residenciais.
function janelasDetalhe(ctx, b, ax, ay, ex, ey, ox, oy, wins, big) {
  const P = (s, f) => [ax + ex * s + ox * f, ay + ey * s + oy * f];
  const quad = (path, s0, s1, f0, f1) => { const a = P(s0, f0), b2 = P(s1, f0), c = P(s1, f1), d = P(s0, f1); path.moveTo(a[0], a[1]); path.lineTo(b2[0], b2[1]); path.lineTo(c[0], c[1]); path.lineTo(d[0], d[1]); path.closePath(); };
  const fundoL = new Path2D(), fundoD = new Path2D(), lado = new Path2D(), movel = new Path2D(), luz = new Path2D(), cortA = new Path2D(), cortB = new Path2D(), reflexo = new Path2D(), ar = new Path2D(), caix = new Path2D(), peit = new Path2D();
  for (const [s0, s1, f0, f1, on, h] of wins) {
    const ds = (s1 - s0), df = (f1 - f0), is0 = s0 + ds * 0.2, is1 = s1 - ds * 0.2, if0 = f0 + df * 0.22, if1 = f1 - df * 0.12;
    // paredes laterais da sala (perspectiva: o fundo é menor que a abertura)
    const a = P(s0, f0), b2 = P(s1, f0), c = P(s1, f1), d = P(s0, f1), ia = P(is0, if0), ib = P(is1, if0), ic = P(is1, if1), id = P(is0, if1);
    lado.moveTo(a[0], a[1]); lado.lineTo(ia[0], ia[1]); lado.lineTo(id[0], id[1]); lado.lineTo(d[0], d[1]); lado.closePath();
    lado.moveTo(b2[0], b2[1]); lado.lineTo(ib[0], ib[1]); lado.lineTo(ic[0], ic[1]); lado.lineTo(c[0], c[1]); lado.closePath();
    quad(on ? fundoL : fundoD, is0, is1, if0, if1);
    if (on) {
      const tipo = (h * 97 | 0) % 4;
      if (tipo === 0) quad(movel, is0 + (is1 - is0) * 0.1, is0 + (is1 - is0) * 0.7, if0, if0 + (if1 - if0) * 0.35); // sofá
      else if (tipo === 1) quad(movel, is0 + (is1 - is0) * 0.6, is0 + (is1 - is0) * 0.85, if0, if0 + (if1 - if0) * 0.75); // estante
      else if (tipo === 2) { quad(movel, is0 + (is1 - is0) * 0.42, is0 + (is1 - is0) * 0.58, if0, if0 + (if1 - if0) * 0.55); quad(movel, is0 + (is1 - is0) * 0.38, is0 + (is1 - is0) * 0.62, if0 + (if1 - if0) * 0.55, if0 + (if1 - if0) * 0.75); } // pessoa
      const l = P((is0 + is1) / 2, if1 - (if1 - if0) * 0.08); luz.moveTo(l[0] + 1.6, l[1]); luz.arc(l[0], l[1], 1.6, 0, TAU);
      if ((h * 53 | 0) % 3 === 0) { const C = (h * 31 | 0) % 2 ? cortA : cortB; quad(C, s0, s0 + ds * 0.22, f0, f1); quad(C, s1 - ds * 0.22, s1, f0, f1); } // cortina
    } else quad(reflexo, s0 + ds * 0.15, s0 + ds * 0.35, f0 + df * 0.1, f1 - df * 0.1); // reflexo no vidro
    // caixilho em cruz e peitoril
    const m1 = P((s0 + s1) / 2, f0), m2 = P((s0 + s1) / 2, f1), h1 = P(s0, (f0 + f1) / 2 + df * 0.1), h2 = P(s1, (f0 + f1) / 2 + df * 0.1);
    if (!big) { caix.moveTo(m1[0], m1[1]); caix.lineTo(m2[0], m2[1]); caix.moveTo(h1[0], h1[1]); caix.lineTo(h2[0], h2[1]); }
    caix.moveTo(a[0], a[1]); caix.lineTo(b2[0], b2[1]); caix.lineTo(c[0], c[1]); caix.lineTo(d[0], d[1]); caix.closePath();
    const pa = P(s0 - ds * 0.06, f0 - df * 0.04), pb = P(s1 + ds * 0.06, f0 - df * 0.04); peit.moveTo(pa[0], pa[1]); peit.lineTo(pb[0], pb[1]);
    if (!big && (b.style === 'apart' || b.style === 'office') && (h * 71 | 0) % 5 === 0) quad(ar, s1 + ds * 0.08, s1 + ds * 0.5, f0, f0 + df * 0.35); // ar-condicionado
  }
  ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.fill(lado);
  ctx.fillStyle = '#ffe3ae'; ctx.fill(fundoL);
  ctx.fillStyle = Dia.sol > 0.5 ? '#6f8aa6' : '#223040'; ctx.fill(fundoD);
  ctx.fillStyle = 'rgba(70,45,30,0.75)'; ctx.fill(movel);
  ctx.fillStyle = '#fff7dc'; ctx.fill(luz);
  ctx.fillStyle = 'rgba(190,60,50,0.7)'; ctx.fill(cortA); ctx.fillStyle = 'rgba(240,235,220,0.75)'; ctx.fill(cortB);
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fill(reflexo);
  ctx.fillStyle = '#d9d9d4'; ctx.fill(ar);
  ctx.strokeStyle = 'rgba(30,30,32,0.85)'; ctx.lineWidth = WS_BAKE * 0.55; ctx.stroke(caix);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = WS_BAKE * 0.7; ctx.stroke(peit);
  // varandas dos prédios residenciais: laje clara e guarda-corpo em cada andar, em uma de cada duas colunas
  if (b.style === 'apart') {
    const lajes = new Path2D(), grade = new Path2D(), F = new Set(wins.map((w) => w[2]));
    for (const [s0, s1, f0, f1] of wins) {
      if (Math.round(s0 * 100) % 2) continue;
      const ds = s1 - s0, df = f1 - f0; quad(lajes, s0 - ds * 0.15, s1 + ds * 0.15, f0 - df * 0.18, f0 - df * 0.04);
      for (let k = 0; k <= 4; k++) { const q1 = P(s0 - ds * 0.15 + (ds * 1.3) * k / 4, f0 - df * 0.04), q2 = P(s0 - ds * 0.15 + (ds * 1.3) * k / 4, f0 + df * 0.3); grade.moveTo(q1[0], q1[1]); grade.lineTo(q2[0], q2[1]); }
      const t1 = P(s0 - ds * 0.15, f0 + df * 0.3), t2 = P(s1 + ds * 0.15, f0 + df * 0.3); grade.moveTo(t1[0], t1[1]); grade.lineTo(t2[0], t2[1]);
    }
    ctx.fillStyle = 'rgba(245,242,232,0.85)'; ctx.fill(lajes);
    ctx.strokeStyle = 'rgba(40,40,44,0.7)'; ctx.lineWidth = WS_BAKE * 0.45; ctx.stroke(grade);
  }
}
// fachada de vidro espelhado (prédio chique): degradê do chão ao céu, reflexo diagonal, montantes e lajes
function vidroFachada(ctx, b, ax, ay, bx, by, ox, oy) {
  const P = (s, f) => [ax + (bx - ax) * s + ox * f, ay + (by - ay) * s + oy * f];
  const quad = (s0, s1, f0, f1) => { const a = P(s0, f0), b2 = P(s1, f0), c = P(s1, f1), d = P(s0, f1); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b2[0], b2[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); };
  const g0 = P(0, 0), g1 = P(0, 1), gr = ctx.createLinearGradient(g0[0], g0[1], g1[0], g1[1]);
  const dia = Dia.sol > 0.5;
  gr.addColorStop(0, shade(b.wall, -0.35)); gr.addColorStop(0.6, b.wall); gr.addColorStop(1, dia ? '#a9cbe0' : shade(b.wall, 0.1));
  ctx.fillStyle = gr; quad(0, 1, 0.02, 1); ctx.fill();
  // reflexo do céu e dos prédios em frente (faixas diagonais claras)
  ctx.fillStyle = dia ? 'rgba(255,255,255,0.16)' : 'rgba(170,200,230,0.07)';
  for (const [s, l] of [[0.12, 0.1], [0.45, 0.05], [0.7, 0.14]]) { const a = P(s, 0.05), b2 = P(s + l, 0.05), c = P(s + l + 0.18, 0.98), d = P(s + 0.18, 0.98); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b2[0], b2[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); ctx.fill(); }
  // montantes verticais e lajes de cada andar
  const len = WS_LEN || Math.hypot(bx - ax, by - ay), cols = Math.max(2, Math.floor(len / 9)), floors = Math.max(2, Math.floor(b.h / 12));
  ctx.strokeStyle = 'rgba(20,28,36,0.55)'; ctx.lineWidth = WS_BAKE * 0.5; ctx.beginPath();
  for (let c = 1; c < cols; c++) { const a = P(c / cols, 0.02), d = P(c / cols, 1); ctx.moveTo(a[0], a[1]); ctx.lineTo(d[0], d[1]); }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(235,240,245,0.35)'; ctx.lineWidth = WS_BAKE * 0.6; ctx.beginPath();
  for (let f = 1; f < floors; f++) { const a = P(0, f / floors), d = P(1, f / floors); ctx.moveTo(a[0], a[1]); ctx.lineTo(d[0], d[1]); }
  ctx.stroke();
  // base de pedra escura (térreo)
  ctx.fillStyle = 'rgba(30,30,34,0.85)'; quad(0, 1, 0, 0.05); ctx.fill();
}
const SIDE_SHADE = { N: 0.04, W: -0.08, S: -0.3, E: -0.4 };
function drawWall(ctx, b, ax, ay, bx, by, ox, oy, side) {
  ctx.fillStyle = shade(b.wall, SIDE_SHADE[side]);
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(bx + ox, by + oy); ctx.lineTo(ax + ox, ay + oy); ctx.closePath(); ctx.fill();
  if (b.style === 'warehouse' || b.style === 'barn' || b.style === 'container' || b.style === 'shed') {
    ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = WS_BAKE; ctx.beginPath();
    const n = Math.floor((WS_LEN || Math.hypot(bx - ax, by - ay)) / 5);
    for (let i = 1; i < n; i++) { const t = i / n; ctx.moveTo(ax + (bx - ax) * t, ay + (by - ay) * t); ctx.lineTo(ax + (bx - ax) * t + ox, ay + (by - ay) * t + oy); }
    ctx.stroke();
    if (b.front === side || b.style === 'barn') {
      ctx.fillStyle = 'rgba(20,16,12,0.75)';
      const s0 = 0.35, s1 = 0.65;
      ctx.beginPath(); ctx.moveTo(ax + (bx - ax) * s0, ay + (by - ay) * s0); ctx.lineTo(ax + (bx - ax) * s1, ay + (by - ay) * s1); ctx.lineTo(ax + (bx - ax) * s1 + ox * 0.7, ay + (by - ay) * s1 + oy * 0.7); ctx.lineTo(ax + (bx - ax) * s0 + ox * 0.7, ay + (by - ay) * s0 + oy * 0.7); ctx.closePath(); ctx.fill();
    }
  } else {
    if (b.brick) {
      ctx.strokeStyle = 'rgba(70,25,10,0.4)'; ctx.lineWidth = WS_BAKE > 1 ? 1.6 : 0.7; ctx.beginPath();
      for (let f = 0.12; f < 1; f += 0.11) { ctx.moveTo(ax + ox * f, ay + oy * f); ctx.lineTo(bx + ox * f, by + oy * f); }
      ctx.stroke();
    }
    if (b.vidro) { vidroFachada(ctx, b, ax, ay, bx, by, ox, oy); return; }
    if (b.fach && b.cego !== side) Formas.fachada(ctx, b, ax, ay, bx, by, ox, oy);
    wallWindows(ctx, b, ax, ay, bx, by, ox, oy, side, false);
    if (b.empena !== undefined && (side === 'N' || side === 'S')) empenaPinta(ctx, b, ax, ay, bx, by, ox, oy, side); // propaganda pintada na parede
    if (b.style === 'tijolo') vaosTijolo(ctx, b, ax, ay, bx, by, ox, oy, side); // casa sem reboco: vãos sem janela nem porta
    if (b.style === 'colonial') {
      // janelas coloniais com venezianas coloridas
      ctx.fillStyle = b.seed % 2 ? '#2f6b4a' : '#2d4f7a';
      const n = Math.max(1, Math.floor((WS_LEN || Math.hypot(bx - ax, by - ay)) / 18)), ex = bx - ax, ey = by - ay;
      for (let f = 0; f < 2; f++) for (let c = 0; c < n; c++) for (const sd of [0.14, 0.72]) {
        const s0 = (c + sd) / n, s1 = s0 + 0.12 / n, f0 = (f + 0.2) / 2, f1 = (f + 0.8) / 2;
        ctx.beginPath(); ctx.moveTo(ax + ex * s0 + ox * f0, ay + ey * s0 + oy * f0); ctx.lineTo(ax + ex * s1 + ox * f0, ay + ey * s1 + oy * f0); ctx.lineTo(ax + ex * s1 + ox * f1, ay + ey * s1 + oy * f1); ctx.lineTo(ax + ex * s0 + ox * f1, ay + ey * s0 + oy * f1); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.moveTo(ax + ox * 0.98, ay + oy * 0.98); ctx.lineTo(bx + ox * 0.98, by + oy * 0.98); ctx.lineTo(bx + ox * 0.9, by + oy * 0.9); ctx.lineTo(ax + ox * 0.9, ay + oy * 0.9); ctx.closePath(); ctx.fill();
    }
    if (b.style === 'apart') {
      // sacadas com grade por andar
      const fl = Math.max(1, Math.floor(b.h / 15));
      ctx.strokeStyle = 'rgba(235,235,225,0.55)'; ctx.lineWidth = WS_BAKE > 1 ? 1.6 : 1; ctx.beginPath();
      for (let f = 1; f <= fl; f++) { const ff = (f - 0.18) / fl; ctx.moveTo(ax + ox * ff, ay + oy * ff); ctx.lineTo(bx + ox * ff, by + oy * ff); }
      ctx.stroke();
    }
  }
  if (b.style === 'garage' && b.front === side) {
    ctx.fillStyle = '#5c6470';
    const s0 = 0.12, s1 = 0.88;
    ctx.beginPath(); ctx.moveTo(ax + (bx - ax) * s0, ay + (by - ay) * s0); ctx.lineTo(ax + (bx - ax) * s1, ay + (by - ay) * s1); ctx.lineTo(ax + (bx - ax) * s1 + ox * 0.78, ay + (by - ay) * s1 + oy * 0.78); ctx.lineTo(ax + (bx - ax) * s0 + ox * 0.78, ay + (by - ay) * s0 + oy * 0.78); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(bx + ox * 0.08, by + oy * 0.08); ctx.lineTo(ax + ox * 0.08, ay + oy * 0.08); ctx.closePath(); ctx.fill();
}
function drawBuilding(ctx, b) {
  const [ox, oy] = bldOffset(b);
  const { x0, y0, x1, y1 } = b;
  let alpha = 1;
  if (b.alphaNear && player && player.x > x0 + ox - 10 && player.x < x1 + ox + 10 && player.y > y0 + oy - 10 && player.y < y1 + oy + 10) alpha = 0.72; // só um leve transparente (antes 0.4)
  if (alpha < 1) ctx.globalAlpha = alpha;
  Formas.passa(b, ox, oy, (t, bx, by, tx, ty) => { // cada parte da construção, da de trás para a da frente
    const dw = wsUse(ctx, t) ? wallFast : drawWall, rx = t.x0 + bx + tx, ry = t.y0 + by + ty, rw = t.x1 - t.x0, rh = t.y1 - t.y0;
    Formas.pe(ctx, t, bx, by); Formas.paredes(t, bx, by, tx, ty, (...a) => dw(ctx, t, ...a), ox, oy);
    ctx.drawImage(roofSprite(t), rx, ry, rw, rh); Pbr.telhado(ctx, t, rx, ry, rw, rh); caixasDoTelhado(ctx, t, rx, ry);
  });
  if (b.party) drawParty(ctx, b, x0 + ox, y0 + oy);
  if (alpha < 1) ctx.globalAlpha = 1;
}
// churrasco na laje
function partySetup(b) {
  const w = b.x1 - b.x0, h = b.y1 - b.y0, R = mulberry32(b.seed + 7);
  const P = { people: [], grill: [w * (R() < 0.5 ? 0.2 : 0.8), h * (R() < 0.5 ? 0.25 : 0.75)], bulbs: [] };
  const n = 4 + ((R() * 4) | 0);
  const cols = ['#e63946', '#f7d000', '#3a86ff', '#f1f1f1', '#2bb24c', '#ff7f11', '#8338ec', '#14213d'];
  for (let i = 0; i < n; i++) P.people.push({ type: 'person', x: 8 + R() * (w - 16), y: 8 + R() * (h - 16), a: R() * TAU, v: 0, phase: 0, seed: R(), dance: true, state: 'idle',
    col: cols[(R() * cols.length) | 0], skin: ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#5a3a22'][(R() * 5) | 0], hair: '#1a1410', pants: ['#2b3a55', '#1d1d1f', '#3a5a7a'][(R() * 3) | 0] });
  const bc = ['#ff4d4d', '#ffd23a', '#3cff8f', '#4cc9f0', '#ff6fb5'];
  for (let i = 0; i <= 8; i++) { const t = i / 8; P.bulbs.push([4 + t * (w - 8), h * 0.5 + Math.sin(t * Math.PI) * h * 0.18 - h * 0.18, bc[i % bc.length]]); }
  b.partyD = P; return P;
}
function drawParty(ctx, b, X, Y) {
  const P = b.partyD || partySetup(b);
  ctx.save(); ctx.translate(X, Y);
  // varal de lâmpadas
  ctx.strokeStyle = 'rgba(30,30,30,0.8)'; ctx.lineWidth = 0.7; ctx.beginPath();
  P.bulbs.forEach(([x, y], i) => { if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.stroke();
  for (const [x, y, c] of P.bulbs) { ctx.fillStyle = c; ctx.fillRect(x - 1.2, y - 1.2, 2.4, 2.4); }
  // churrasqueira e caixa de isopor
  const [gx, gy] = P.grill;
  ctx.fillStyle = '#2a2a2a'; ctx.fillRect(gx - 6, gy - 3.5, 12, 7);
  ctx.fillStyle = (Game.time * 3) % 1 < 0.5 ? '#ff6a1a' : '#ff8a2a'; ctx.fillRect(gx - 5, gy - 2.5, 10, 5);
  ctx.strokeStyle = '#777'; ctx.lineWidth = 0.6; ctx.beginPath(); for (let i = -4; i <= 4; i += 2) { ctx.moveTo(gx + i, gy - 2.5); ctx.lineTo(gx + i, gy + 2.5); } ctx.stroke();
  ctx.fillStyle = '#f2f2ee'; ctx.fillRect(gx + (gx > 30 ? -16 : 9), gy - 3, 7, 5); ctx.fillStyle = '#3a86ff'; ctx.fillRect(gx + (gx > 30 ? -16 : 9), gy - 3, 7, 1.4);
  if (Settings.quality !== 'baixa') for (const pp of P.people) drawAnimal(ctx, pp);
  ctx.restore();
  if (chance(0.06)) Particles.emit('smoke', b.x0 + gx, b.y0 + gy, rnd(-6, 6), rnd(-14, -4), rnd(1.2, 2), 4);
}
function drawBuildingEmissive(ctx, b) {
  const [ox, oy] = bldOffset(b);
  const { x0, y0, x1, y1 } = b;
  Formas.passa(b, ox, oy, (t, bx, by, tx, ty) => {
    Formas.paredes(t, bx, by, tx, ty, (...a) => wallWindows(ctx, t, ...a, true), ox, oy);
    if (t !== b && t.antenna && t.roof && (Game.time + t.seed * 0.001) % 1.6 < 0.5) ctx.drawImage(glowSprite('#ff3b3b'), t.x0 + bx + tx + t.antenna[0] - 9, t.y0 + by + ty + t.antenna[1] - 9, 18, 18);
  });
  if (b.sign) { const gs = signGlow(b); ctx.globalAlpha = 0.9; ctx.drawImage(gs, x0 + ox - 10, y0 + oy - 10, Math.ceil(x1 - x0) + 20, Math.ceil(y1 - y0) + 20); ctx.globalAlpha = 1; }
  if (b.party && b.partyD) {
    const P = b.partyD;
    ctx.globalAlpha = 0.85;
    for (let i = 0; i < P.bulbs.length; i++) { const [x, y, c] = P.bulbs[i]; if ((i + Math.floor(Game.time * 2)) % 3) ctx.drawImage(glowSprite(c), x0 + ox + x - 6, y0 + oy + y - 6, 12, 12); }
    ctx.drawImage(glowSprite('#ff7a1a'), x0 + ox + P.grill[0] - 14, y0 + oy + P.grill[1] - 14, 28, 28);
    ctx.globalAlpha = 1;
  }
  if (b.antenna && b.roof) {
    const on = (Game.time + b.seed * 0.001) % 1.6 < 0.5;
    if (on) { const s = glowSprite('#ff3b3b'); ctx.drawImage(s, x0 + ox + b.antenna[0] - 9, y0 + oy + b.antenna[1] - 9, 18, 18); }
  }
}

/* ---------- objetos altos ---------- */
function offAt(x, y, h) {
  const ox = (x - Cam.x) * h * PAR * ESPELHO, oy = (y - Cam.y) * h * PAR * ESPELHO - h * TILT_H; // ESPELHO: ver o reflexo planar em p89_gpu.js
  return [ox, oy];
}
const FLAG_COLS = ['#e63946', '#f4c430', '#2a9d8f', '#3a86ff', '#ff7f11', '#8338ec', '#f1f1f1', '#2bb24c'];
function drawTall(ctx, o) {
  switch (o.kind) {
    case 'bld': drawBuilding(ctx, o); if (o.topo) desenhaTopo(ctx, o); break;
    case 'tree': {
      if (o.removed) break;
      if (o.down !== undefined) {
        const spr2 = treeSprite(o.type, o.v), S2 = 64 * o.size * (o.type === 'bush' ? 0.55 : 1);
        ctx.strokeStyle = '#3a2a1c'; ctx.lineWidth = 3 * o.size; ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(o.x + Math.cos(o.down) * S2 * 0.4, o.y + Math.sin(o.down) * S2 * 0.4); ctx.stroke();
        ctx.save(); ctx.translate(o.x + Math.cos(o.down) * S2 * 0.55, o.y + Math.sin(o.down) * S2 * 0.55); ctx.rotate(o.down); ctx.globalAlpha = 0.95;
        ctx.drawImage(spr2, -S2 * 0.45, -S2 * 0.32, S2 * 0.9, S2 * 0.64); ctx.restore(); ctx.globalAlpha = 1;
        break;
      }
      const [ox0, oy] = offAt(o.x, o.y, o.h);
      const bv = Vento.bal(o.x, o.y, o.x * 0.05 + o.y * 0.03, (o.type === 'bush' ? 1.1 : 1.8) * o.size), ox = ox0 + bv; // balança com o vento (rajadas passando)
      const spr = treeSprite(o.type, o.v);
      const S = 64 * o.size * (o.type === 'bush' ? 0.55 : 1);
      let a = 1;
      if (player && Game.state !== 'menu') { const d = Math.hypot(player.x - o.x - ox, player.y - o.y - oy); if (d < S * 0.32) a = 0.7; }
      if (a < 1) ctx.globalAlpha = a;
      if (o.type !== 'bush' && Math.hypot(ox, oy) > 3) { ctx.strokeStyle = '#3a2a1c'; ctx.lineWidth = 3 * o.size; ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(o.x + ox * 0.8, o.y + oy * 0.8); ctx.stroke(); }
      ctx.drawImage(spr, o.x + ox - S / 2, o.y + oy + bv * 0.3 - S / 2, S, S);
      Folha.dia(ctx, o, o.x + ox, o.y + oy + bv * 0.3, S, a); // sol atravessando as folhas
      if (a < 1) ctx.globalAlpha = 1;
      break;
    }
    case 'lamp': {
      if (o.down !== undefined) {
        const L = o.h * 0.85, ex = o.x + Math.cos(o.down) * L, ey = o.y + Math.sin(o.down) * L;
        ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(o.x + 2, o.y + 3); ctx.lineTo(ex + 2, ey + 3); ctx.stroke();
        ctx.strokeStyle = '#4a4d52'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.fillStyle = '#3a3d42'; ctx.beginPath(); ctx.ellipse(ex, ey, 6, 3.5, o.down, 0, TAU); ctx.fill();
        ctx.fillStyle = '#5a5d62'; ctx.beginPath(); ctx.arc(o.x, o.y, 2.6, 0, TAU); ctx.fill();
        break;
      }
      const [ox, oy] = offAt(o.hx, o.hy, o.h);
      const [bx2, by2] = offAt(o.x, o.y, o.h);
      ctx.strokeStyle = '#4a4d52'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(o.x + bx2, o.y + by2);
      if (o.style === 'arm') ctx.lineTo(o.hx + ox, o.hy + oy);
      ctx.stroke();
      // brilho no lado iluminado do poste (parece um tubo redondo)
      ctx.strokeStyle = 'rgba(190,198,210,0.55)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(o.x - 0.8, o.y - 0.4); ctx.lineTo(o.x + bx2 - 0.8, o.y + by2 - 0.4); ctx.stroke();
      if (o.style === 'globe') { ctx.fillStyle = o.broken ? '#555' : '#eef3ff'; ctx.beginPath(); ctx.arc(o.hx + ox, o.hy + oy, 4.5, 0, TAU); ctx.fill(); }
      else { ctx.fillStyle = '#5c6066'; ctx.beginPath(); ctx.ellipse(o.hx + ox, o.hy + oy, 6, 3.5, Math.atan2(o.hy - o.y, o.hx - o.x), 0, TAU); ctx.fill(); if (o.broken) { ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(o.hx + ox, o.hy + oy, 2.2, 0, TAU); ctx.fill(); } } // lâmpada acesa: o brilho por cima já mostra
      break;
    }
    case 'tlight': {
      if (o.down !== undefined) { drawFallen(ctx, o, '#3a3d42', (x, y) => { ctx.fillStyle = '#16181b'; ctx.fillRect(x - 4, y - 4, 8, 8); }); break; }
      const [ox, oy] = offAt(o.hx, o.hy, o.h);
      const [px, py] = offAt(o.x, o.y, o.h);
      ctx.strokeStyle = '#3a3d42'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(o.x + px, o.y + py); ctx.lineTo(o.hx + ox, o.hy + oy); ctx.stroke();
      ctx.save(); ctx.translate(o.hx + ox, o.hy + oy); ctx.rotate(o.a);
      ctx.fillStyle = '#16181b'; ctx.fillRect(-4, -8, 8, 16);
      const st = lightState(o.node, o.axis, Game.time);
      const cols = [['R', '#ff3b30', -5], ['Y', '#ffb000', 0], ['G', '#2bff7a', 5]];
      for (const [k, c, yy] of cols) { ctx.fillStyle = st === k ? c : '#2a2c30'; ctx.beginPath(); ctx.arc(0, yy, 2, 0, TAU); ctx.fill(); }
      ctx.restore();
      break;
    }
    case 'sign': {
      if (o.down !== undefined) { drawFallen(ctx, o, '#8a8d92', (x, y) => { ctx.fillStyle = '#c8241c'; ctx.beginPath(); ctx.arc(x, y, 5, 0, TAU); ctx.fill(); }); break; }
      const [ox, oy] = offAt(o.x, o.y, o.h);
      ctx.strokeStyle = '#8a8d92'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(o.x + ox, o.y + oy); ctx.stroke();
      ctx.save(); ctx.translate(o.x + ox, o.y + oy);
      ctx.fillStyle = '#c8241c'; ctx.beginPath();
      for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; ctx.lineTo(Math.cos(a) * 6, Math.sin(a) * 6); }
      ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.8; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.fillRect(-3.5, -0.7, 7, 1.4);
      ctx.restore();
      break;
    }
    case 'canopy': {
      const [ox, oy] = offAt(o.cx, o.cy, o.h);
      const w = o.x1 - o.x0, h = o.y1 - o.y0, X = o.x0 + ox, Y = o.y0 + oy;
      // colunas (com sombra e base)
      ctx.strokeStyle = '#c9c9c2'; ctx.lineWidth = 6; ctx.beginPath();
      for (const [px, py] of [[o.x0 + 14, o.y0 + 14], [o.x1 - 14, o.y0 + 14], [o.x0 + 14, o.y1 - 14], [o.x1 - 14, o.y1 - 14]]) { ctx.moveTo(px, py); ctx.lineTo(px + ox, py + oy); }
      ctx.stroke();
      ctx.save();
      // carro embaixo da cobertura: abre um recorte em volta dele (o resto continua inteiro)
      // (círculo pequeno em volta do carro fica só um pouco transparente)
      const embaixo = player && Game.state !== 'menu' && player.x > X - 30 && player.x < X + w + 30 && player.y > Y - 30 && player.y < Y + h + 30;
      for (let passe = embaixo ? 0 : 1; passe < 2; passe++) {
      ctx.save();
      if (embaixo) { ctx.beginPath(); if (passe === 1) { ctx.rect(X - 2, Y - 2, w + 4, h + 4); ctx.moveTo(player.x + 26, player.y); ctx.arc(player.x, player.y, 26, 0, TAU, true); ctx.clip('evenodd'); } else { ctx.arc(player.x, player.y, 26, 0, TAU); ctx.clip(); ctx.globalAlpha = 0.6; } }
      // sombra própria (o telhado é mais alto que tudo em volta)
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(X + 5, Y + 7, w, h);
      // telhado: chapa branca com leve degradê e painéis de luz embutidos
      const gr = ctx.createLinearGradient(X, Y, X, Y + h); gr.addColorStop(0, '#f4f4f0'); gr.addColorStop(1, '#d9d9d3'); ctx.fillStyle = gr; ctx.fillRect(X, Y, w, h);
      ctx.fillStyle = 'rgba(0,0,0,0.06)'; for (let x = X + 24; x < X + w - 14; x += 24) ctx.fillRect(x, Y + 12, 1.2, h - 24);
      ctx.fillStyle = 'rgba(255,255,240,0.55)'; for (let x = X + 40; x < X + w - 30; x += 60) for (const yy of [Y + 26, Y + h - 34]) ctx.fillRect(x - 10, yy, 20, 8);
      // faixa da marca (testeira) em volta, com friso branco
      ctx.fillStyle = o.color; ctx.fillRect(X, Y, w, 11); ctx.fillRect(X, Y + h - 11, w, 11); ctx.fillRect(X, Y, 9, h); ctx.fillRect(X + w - 9, Y, 9, h);
      ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.fillRect(X, Y + 11, w, 1.5); ctx.fillRect(X, Y + h - 12.5, w, 1.5);
      // logo redondo no meio (estrela ou gota) e o nome pequeno na testeira
      const lx = X + w / 2, ly = Y + h / 2;
      ctx.fillStyle = o.color; ctx.beginPath(); ctx.arc(lx, ly, 20, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); // gota de combustível (sem estrela)
      ctx.moveTo(lx, ly - 12); ctx.bezierCurveTo(lx + 3, ly - 6, lx + 9, ly - 1, lx + 9, ly + 4); ctx.arc(lx, ly + 4, 9, 0, Math.PI); ctx.bezierCurveTo(lx - 9, ly - 1, lx - 3, ly - 6, lx, ly - 12); ctx.closePath(); ctx.fill();
      ctx.fillStyle = o.color; ctx.beginPath(); ctx.arc(lx - 3, ly + 5, 2.5, 0, TAU); ctx.fill();
      ctx.font = '800 9px "Segoe UI", Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
      ctx.fillText(o.name.toUpperCase(), X + w / 2, Y + 6); ctx.fillText(o.name.toUpperCase(), X + w / 2, Y + h - 5.5);
      ctx.restore();
      }
      ctx.restore();
      break;
    }
    case 'totem': {
      const [ox, oy] = offAt(o.x, o.y, o.h);
      ctx.strokeStyle = '#6a6d72'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(o.x + ox, o.y + oy); ctx.stroke();
      const X = o.x + ox, Y = o.y + oy;
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(X - 15, Y - 25, 34, 52);
      ctx.fillStyle = '#16181c'; ctx.fillRect(X - 18, Y - 28, 36, 54);
      ctx.fillStyle = o.color; ctx.fillRect(X - 18, Y - 28, 36, 14);
      ctx.fillStyle = '#fff'; ctx.font = '900 8px "Segoe UI", Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('POSTO', X, Y - 21);
      ctx.font = '700 6px "Segoe UI", Arial, sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#cfd3da';
      ctx.fillText('GAS', X - 15, Y - 7); ctx.fillText('ETA', X - 15, Y + 5); ctx.fillText('DIE', X - 15, Y + 17);
      ctx.textAlign = 'right'; ctx.font = '800 7px "Segoe UI", Arial, sans-serif'; ctx.fillStyle = '#ffd23f';
      ctx.fillText('5,89', X + 15, Y - 7); ctx.fillText('4,19', X + 15, Y + 5); ctx.fillText('6,02', X + 15, Y + 17);
      break;
    }
    case 'fio': Fios.desenha(ctx, o); break;
    case 'flags': {
      const [aox, aoy] = offAt(o.x1, o.y1, o.h), [box, boy] = offAt(o.x2, o.y2, o.h);
      const x0 = o.x1 + aox, y0 = o.y1 + aoy, x1 = o.x2 + box, y1 = o.y2 + boy;
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 + 12;
      ctx.strokeStyle = 'rgba(30,26,22,0.8)'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke();
      const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(3, Math.floor(L / 9));
      // junta as bandeirinhas da mesma cor numa pincelada só (8 em vez de uma por bandeirinha)
      const cols = FLAG_COLS, so = o.seed * 8 | 0;
      for (let k = 0; k < cols.length; k++) {
        let any = false;
        ctx.beginPath();
        for (let i = 1; i < n; i++) {
          if ((i + so) % cols.length !== k) continue;
          const t = i / n, u = 1 - t;
          const px = u * u * x0 + 2 * u * t * cx + t * t * x1, py = u * u * y0 + 2 * u * t * cy + t * t * y1;
          const t2 = (i + 0.6) / n, u2 = 1 - t2;
          const qx = u2 * u2 * x0 + 2 * u2 * t2 * cx + t2 * t2 * x1, qy = u2 * u2 * y0 + 2 * u2 * t2 * cy + t2 * t2 * y1;
          const sw = Math.sin(Game.time * 3 + i + o.seed * 9) * 1.2;
          ctx.moveTo(px, py); ctx.lineTo(qx, qy); ctx.lineTo((px + qx) / 2 + sw, (py + qy) / 2 + 6); ctx.closePath(); any = true;
        }
        if (any) { ctx.fillStyle = cols[k]; ctx.fill(); }
      }
      break;
    }
    case 'stall': {
      if (o.down !== undefined) { const fr = ['#ffcf3a', '#e63946', '#7cc24a', '#ff8a2a']; for (let i = 0; i < 16; i++) { ctx.fillStyle = fr[i % 4]; ctx.beginPath(); ctx.arc(o.x + Math.cos(o.down + i) * (6 + i * 1.8), o.y + Math.sin(o.down + i * 1.7) * (4 + i), 1.6, 0, TAU); ctx.fill(); } ctx.save(); ctx.translate(o.x + Math.cos(o.down) * 16, o.y + Math.sin(o.down) * 16); ctx.rotate(o.down + 0.6); for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#f2f2ea' : o.c; ctx.fillRect(-15 + i * 5, -6, 5, 12); } ctx.restore(); break; }
      const [ox, oy] = offAt(o.x, o.y, o.h);
      ctx.fillStyle = '#6a4a2a'; ctx.fillRect(o.x - 12, o.y - 7, 24, 14);
      const fr = ['#ffcf3a', '#e63946', '#7cc24a', '#ff8a2a', '#a35bd6'];
      for (let i = 0; i < 12; i++) { ctx.fillStyle = fr[(i + o.seed) % fr.length]; ctx.beginPath(); ctx.arc(o.x - 9 + (i % 6) * 3.6, o.y - 3 + Math.floor(i / 6) * 5, 1.6, 0, TAU); ctx.fill(); }
      ctx.save(); ctx.translate(o.x + ox, o.y + oy);
      for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#f2f2ea' : o.c; ctx.fillRect(-15 + i * 5, -10, 5, 20); }
      ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(-15, 8, 30, 2);
      ctx.restore();
      break;
    }
    case 'grill': {
      if (o.down !== undefined) { ctx.save(); ctx.translate(o.x + Math.cos(o.down) * 8, o.y + Math.sin(o.down) * 8); ctx.rotate(o.down + 1.2); ctx.fillStyle = '#7a7d82'; ctx.fillRect(-9, -5, 18, 10); ctx.restore(); ctx.fillStyle = '#ff6a2a'; for (let i = 0; i < 8; i++) ctx.fillRect(o.x + Math.cos(o.down + i) * (4 + i * 2), o.y + Math.sin(o.down + i * 1.3) * (3 + i * 1.5), 1.6, 1.6); break; }
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(o.x - 7, o.y - 3, 17, 10);
      ctx.fillStyle = '#7a7d82'; ctx.fillRect(o.x - 9, o.y - 5, 18, 10);
      ctx.fillStyle = '#1a1a1a'; ctx.fillRect(o.x - 8, o.y - 4, 16, 8);
      const fl = 0.6 + 0.4 * Math.sin(Game.time * 9 + o.x);
      ctx.fillStyle = `rgba(255,${90 + fl * 60 | 0},30,0.9)`; ctx.fillRect(o.x - 7, o.y - 3, 14, 6);
      ctx.strokeStyle = '#8a5a34'; ctx.lineWidth = 1;
      ctx.beginPath(); for (let i = -6; i <= 6; i += 3) { ctx.moveTo(o.x + i, o.y - 7); ctx.lineTo(o.x + i, o.y + 7); } ctx.stroke();
      ctx.fillStyle = '#5a2a1a'; for (let i = -6; i <= 6; i += 3) { ctx.fillRect(o.x + i - 1, o.y - 2.5, 2, 1.6); ctx.fillRect(o.x + i - 1, o.y + 1, 2, 1.6); }
      ctx.fillStyle = '#333'; ctx.fillRect(o.x - 11, o.y + 5, 3, 3); ctx.fillRect(o.x + 8, o.y + 5, 3, 3);
      break;
    }
    case 'radar': {
      if (o.down !== undefined) { drawFallen(ctx, o, '#6a6d72', (x, y) => { ctx.fillStyle = '#2a2d33'; ctx.fillRect(x - 6, y - 5, 12, 10); ctx.fillStyle = '#1d4fa0'; ctx.fillRect(x - 7, y + 5, 14, 6); }); break; }
      const [ox, oy] = offAt(o.x, o.y, o.h);
      ctx.strokeStyle = '#6a6d72'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(o.x + ox, o.y + oy); ctx.stroke();
      ctx.fillStyle = '#2a2d33'; ctx.fillRect(o.x + ox - 6, o.y + oy - 5, 12, 10);
      ctx.fillStyle = '#0c0e12'; ctx.beginPath(); ctx.arc(o.x + ox, o.y + oy, 2.6, 0, TAU); ctx.fill();
      ctx.fillStyle = '#1d4fa0'; ctx.fillRect(o.x + ox - 7, o.y + oy - 14, 14, 8);
      ctx.fillStyle = '#fff'; ctx.font = '800 6px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(o.lim), o.x + ox, o.y + oy - 10);
      break;
    }
    case 'phone': {
      if (o.down !== undefined) { drawFallen(ctx, o, '#5a5d62', (x, y) => { ctx.fillStyle = o.col; ctx.beginPath(); ctx.ellipse(x, y, 7, 6, o.down, 0, TAU); ctx.fill(); }); break; }
      const [ox, oy] = offAt(o.x, o.y, o.h);
      ctx.strokeStyle = '#5a5d62'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(o.x + ox, o.y + oy + 4); ctx.stroke();
      const hx = o.x + ox, hy = o.y + oy;
      const gr = ctx.createRadialGradient(hx - 2, hy - 3, 1, hx, hy, 8);
      gr.addColorStop(0, shade(o.col, 0.35)); gr.addColorStop(1, shade(o.col, -0.25));
      ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(hx, hy, 7, 8, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(hx, hy + 2.5, 4.2, 4, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#c9c9c4'; ctx.fillRect(hx - 1.5, hy + 1, 3, 3.5);
      break;
    }
    case 'busstop': {
      if (o.down !== undefined) { ctx.save(); ctx.translate(o.x + Math.cos(o.down) * 10, o.y + Math.sin(o.down) * 10); ctx.rotate(o.a + 0.4); ctx.fillStyle = '#3a3d42'; ctx.fillRect(-23, -7, 46, 14); ctx.fillStyle = '#2a6fd1'; ctx.fillRect(-23, -7, 10, 14); ctx.restore(); ctx.fillStyle = 'rgba(190,220,240,0.7)'; for (let i = 0; i < 18; i++) ctx.fillRect(o.x + (hash2(i, 3) - 0.5) * 50, o.y + (hash2(i, 4) - 0.5) * 30, 1.6, 1.6); break; }
      const [ox, oy] = offAt(o.x, o.y, o.h);
      ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.a);
      ctx.fillStyle = '#5a5d62'; ctx.fillRect(-20, -5, 2, 2); ctx.fillRect(18, -5, 2, 2);
      ctx.restore();
      ctx.save(); ctx.translate(o.x + ox, o.y + oy); ctx.rotate(o.a);
      ctx.fillStyle = 'rgba(120,170,210,0.55)'; ctx.fillRect(-23, -7, 46, 14);
      ctx.strokeStyle = '#3a3d42'; ctx.lineWidth = 1.5; ctx.strokeRect(-23, -7, 46, 14);
      ctx.fillStyle = '#2a6fd1'; ctx.fillRect(-23, -7, 10, 14);
      ctx.restore();
      break;
    }
    case 'watertower': { // reservatório da cidade: pernas de aço, corpo redondo com altura e tampa
      const fb = 0.36, [ox, oy] = offAt(o.x, o.y, o.h * fb), [tx, ty] = offAt(o.x, o.y, o.h), q = [[-30, -30], [30, -30], [30, 30], [-30, 30]], p = (dx, dy, t) => [o.x + dx * (1 - 0.25 * t) + ox * t, o.y + dy * (1 - 0.25 * t) + oy * t];
      ctx.strokeStyle = '#7a7d80'; ctx.lineWidth = 4; ctx.beginPath(); for (const [dx, dy] of q) { ctx.moveTo(o.x + dx, o.y + dy); ctx.lineTo(...p(dx, dy, 1)); } ctx.stroke();
      ctx.lineWidth = 1.5; ctx.beginPath(); for (const t of [0.3, 0.6]) { q.forEach(([dx, dy], i) => (i ? ctx.lineTo(...p(dx, dy, t)) : ctx.moveTo(...p(dx, dy, t)))); ctx.closePath(); } ctx.stroke();
      cilindro(ctx, o.x + ox, o.y + oy, o.x + tx, o.y + ty, o.r, '#a9b2ba');
      ctx.font = '800 12px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#2f6396'; ctx.fillText('ÁGUA', o.x + tx, o.y + ty + o.r * 0.66);
      break;
    }
    case 'rock': Rocha.desenha(ctx, o); break;
    case 'crane': {
      // guindaste de porto: 4 pernas, pórtico no alto e a lança apontando para o mar
      const [ox, oy] = offAt(o.x, o.y, o.h), legs = [[-16, -16], [16, -16], [16, 16], [-16, 16]];
      ctx.strokeStyle = '#d98a1a'; ctx.lineWidth = 3;
      ctx.beginPath(); for (const [dx, dy] of legs) { ctx.moveTo(o.x + dx, o.y + dy); ctx.lineTo(o.x + dx + ox, o.y + dy + oy); } ctx.stroke();
      ctx.lineWidth = 1.4; ctx.beginPath(); for (const t of [0.35, 0.7]) { ctx.moveTo(o.x - 16 + ox * t, o.y - 16 + oy * t); ctx.lineTo(o.x + 16 + ox * t, o.y + 16 + oy * t); ctx.moveTo(o.x + 16 + ox * t, o.y - 16 + oy * t); ctx.lineTo(o.x - 16 + ox * t, o.y + 16 + oy * t); } ctx.stroke();
      const ca = Math.cos(o.a), sa = Math.sin(o.a), tx = o.x + ox, ty = o.y + oy;
      ctx.fillStyle = '#f0a020'; ctx.fillRect(tx - 22, ty - 22, 44, 44);
      ctx.fillStyle = '#2a2d33'; ctx.fillRect(tx - 10, ty - 14, 20, 14);
      ctx.strokeStyle = '#f0a020'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(tx - ca * 40, ty - sa * 40); ctx.lineTo(tx + ca * o.len, ty + sa * o.len); ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); for (let t = 20; t < o.len; t += 14) { ctx.moveTo(tx + ca * t - sa * 3, ty + sa * t + ca * 3); ctx.lineTo(tx + ca * (t + 7) + sa * 3, ty + sa * (t + 7) - ca * 3); } ctx.stroke();
      ctx.strokeStyle = '#333'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(tx + ca * o.len * 0.75, ty + sa * o.len * 0.75); ctx.lineTo(o.x + ca * o.len * 0.75, o.y + sa * o.len * 0.75); ctx.stroke();
      o.lightAt = [tx + ca * o.len, ty + sa * o.len];
      break;
    }
    case 'silo': {
      const [ox, oy] = offAt(o.x, o.y, o.h);
      const tx = o.x + ox, ty = o.y + oy, r = o.r;
      const ang = Math.atan2(oy, ox) + Math.PI / 2;
      ctx.fillStyle = '#9aa0a4';
      ctx.beginPath(); ctx.moveTo(o.x + Math.cos(ang) * r, o.y + Math.sin(ang) * r); ctx.lineTo(tx + Math.cos(ang) * r, ty + Math.sin(ang) * r);
      ctx.lineTo(tx - Math.cos(ang) * r, ty - Math.sin(ang) * r); ctx.lineTo(o.x - Math.cos(ang) * r, o.y - Math.sin(ang) * r); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.15)'; ctx.lineWidth = 1;
      for (let t = 0.1; t < 1; t += 0.12) { ctx.beginPath(); ctx.arc(o.x + ox * t, o.y + oy * t, r, ang, ang + Math.PI); ctx.stroke(); }
      const gr = ctx.createRadialGradient(tx - 10, ty - 10, 3, tx, ty, r);
      gr.addColorStop(0, '#e2e6e8'); gr.addColorStop(1, '#8a9094');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(tx, ty, r, 0, TAU); ctx.fill();
      ctx.fillStyle = '#6a7074'; ctx.beginPath(); ctx.arc(tx, ty, 5, 0, TAU); ctx.fill();
      break;
    }
    case 'windmill': {
      const [ox, oy] = offAt(o.x, o.y, o.h);
      ctx.strokeStyle = '#8a8d90'; ctx.lineWidth = 2;
      ctx.beginPath(); for (const [dx, dy] of [[-8, -8], [8, -8], [-8, 8], [8, 8]]) { ctx.moveTo(o.x + dx, o.y + dy); ctx.lineTo(o.x + ox, o.y + oy); } ctx.stroke();
      ctx.save(); ctx.translate(o.x + ox, o.y + oy); ctx.rotate(Game.time * 1.8);
      for (let i = 0; i < 12; i++) { ctx.rotate(TAU / 12); ctx.fillStyle = i % 2 ? '#c9ccd0' : '#a8acb0'; ctx.beginPath(); ctx.moveTo(2, -1.5); ctx.lineTo(19, -4); ctx.lineTo(19, 2); ctx.lineTo(2, 1.5); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = '#5a5d60'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, TAU); ctx.fill();
      ctx.restore();
      break;
    }
    case 'flood': {
      const [ox, oy] = offAt(o.x, o.y, o.h);
      ctx.strokeStyle = '#5a5d62'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(o.x + ox, o.y + oy); ctx.stroke();
      ctx.save(); ctx.translate(o.x + ox, o.y + oy); ctx.rotate(Math.atan2(o.ty - o.y, o.tx - o.x));
      ctx.fillStyle = '#2a2c30'; ctx.fillRect(-4, -9, 8, 18);
      ctx.fillStyle = '#f4f6ff'; for (let i = -6; i <= 6; i += 4) ctx.fillRect(1, i - 1.2, 3, 2.4);
      ctx.restore();
      break;
    }
    case 'billboard': desenhaOutdoor(ctx, o); break;
  }
}
function drawFallen(ctx, o, poleCol, head) {
  const L = o.h * 0.85, bx = o.x, by = o.y, ex = bx + Math.cos(o.down) * L, ey = by + Math.sin(o.down) * L;
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(bx + 2, by + 3); ctx.lineTo(ex + 2, ey + 3); ctx.stroke();
  ctx.strokeStyle = poleCol; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ex, ey); ctx.stroke();
  head(ex, ey);
}
function drawTallEmissive(ctx, o) {
  if (o.kind === 'crane' && o.lightAt && (Game.time + o.seed * 3) % 1.4 < 0.5) { const g = glowSprite('#ff3b3b'); ctx.drawImage(g, o.lightAt[0] - 10, o.lightAt[1] - 10, 20, 20); return; }
  switch (o.kind) {
    case 'bld': drawBuildingEmissive(ctx, o); if (o.topo) topoLuz(ctx, o); break;
    case 'lamp': {
      if (o.broken) { if (o.light && o.light.dieAt && Game.time < o.light.dieAt && Math.random() < 0.5) { const [ox, oy] = offAt(o.hx, o.hy, o.h); ctx.drawImage(glowSprite('#ffffff'), o.hx + ox - 8, o.hy + oy - 8, 16, 16); } return; }
      if (Dia.apaga && Dia.posteApagado(o.hx * 7 + o.hy * 13)) break; // de dia o poste fica apagado
      const [ox, oy] = offAt(o.hx, o.hy, o.h);
      ctx.drawImage(lampGlowSprite(lightHex(o.col)), o.hx + ox - 16, o.hy + oy - 16, 32, 32); // luz + núcleo branco juntos
      // mariposas rodando a lâmpada: só em 30% dos postes das favelas
      if (o.moth === undefined) o.moth = !!FAVELA_RK[regionKeyAt(o.x, o.y)] && hash2(o.x | 0, o.y | 0) < 0.3;
      if (o.moth && Settings.quality !== 'baixa') { ctx.fillStyle = 'rgba(255,240,200,0.75)'; for (let i = 0; i < 3; i++) { const a = Game.time * (3 + i) + i * 2.1 + o.x * 0.01; ctx.fillRect(o.hx + ox + Math.cos(a) * (7 + i * 3), o.hy + oy + Math.sin(a * 1.3) * (6 + i * 2), 1.2, 1.2); } }
      break;
    }
    case 'tlight': {
      if (o.down !== undefined) break;
      const [ox, oy] = offAt(o.hx, o.hy, o.h);
      const st = lightState(o.node, o.axis, Game.time);
      const c = st === 'R' ? '#ff3b30' : st === 'Y' ? '#ffb000' : '#2bff7a';
      const yy = st === 'R' ? -5 : st === 'Y' ? 0 : 5;
      const px = o.hx + ox - Math.sin(o.a) * yy, py = o.hy + oy + Math.cos(o.a) * yy;
      ctx.drawImage(glowSprite(c), px - 10, py - 10, 20, 20);
      break;
    }
    case 'totem': {
      const [ox, oy] = offAt(o.x, o.y, o.h);
      // os preços em LED brilham por cima dos números da placa (mesmo lugar)
      ctx.fillStyle = 'rgba(255,210,63,0.55)'; ctx.font = '800 7px "Segoe UI", Arial, sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillText('5,89', o.x + ox + 15, o.y + oy - 7); ctx.fillText('4,19', o.x + ox + 15, o.y + oy + 5); ctx.fillText('6,02', o.x + ox + 15, o.y + oy + 17);
      ctx.globalAlpha = 0.45; ctx.drawImage(glowSprite(lightHex(o.color)), o.x + ox - 30, o.y + oy - 30, 60, 60); ctx.globalAlpha = 1;
      break;
    }
    case 'canopy': {
      const [ox, oy] = offAt(o.cx, o.cy, o.h);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      for (let x = o.x0 + 40; x < o.x1 - 20; x += 60) for (const yy of [o.y0 + 30, o.y1 - 30]) ctx.fillRect(x + ox - 10, yy + oy - 2, 20, 4);
      break;
    }
    case 'watertower': {
      if (Game.time % 2 < 0.6) { const [ox, oy] = offAt(o.x, o.y, o.h + 6); ctx.drawImage(glowSprite('#ff2a2a'), o.x + ox - 16, o.y + oy - 16, 32, 32); }
      break;
    }
    case 'flood': {
      const [ox, oy] = offAt(o.x, o.y, o.h);
      ctx.drawImage(glowSprite('#e8f0ff'), o.x + ox - 22, o.y + oy - 22, 44, 44);
      break;
    }
    case 'billboard': outdoorLuz(ctx, o); break;
    case 'grill': {
      if (o.down !== undefined) break;
      ctx.globalAlpha = 0.5 + 0.2 * Math.sin(Game.time * 9 + o.x); ctx.drawImage(glowSprite('#ff7a2a'), o.x - 18, o.y - 18, 36, 36); ctx.globalAlpha = 1;
      break;
    }
    case 'radar': {
      if (o.down !== undefined) break;
      const [ox, oy] = offAt(o.x, o.y, o.h);
      ctx.drawImage(glowSprite('#ff2a2a'), o.x + ox + 3, o.y + oy - 6, 5, 5);
      const fl = Game.time - o.last;
      if (fl < 0.25) { ctx.globalAlpha = 1 - fl * 4; ctx.drawImage(glowSprite('#ffffff'), o.x + ox - 90, o.y + oy - 90, 180, 180); ctx.globalAlpha = 1; }
      break;
    }
    case 'flags': {
      if (!o.bulbs) break;
      const [aox, aoy] = offAt(o.x1, o.y1, o.h), [box, boy] = offAt(o.x2, o.y2, o.h);
      const x0 = o.x1 + aox, y0 = o.y1 + aoy, x1 = o.x2 + box, y1 = o.y2 + boy;
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 + 12;
      const spr = glowSprite('#ffc46a'), n = Math.max(3, Math.floor(Math.hypot(x1 - x0, y1 - y0) / 18));
      for (let i = 1; i < n; i++) {
        const t = i / n, u = 1 - t;
        const px = u * u * x0 + 2 * u * t * cx + t * t * x1, py = u * u * y0 + 2 * u * t * cy + t * t * y1;
        ctx.globalAlpha = 0.7 + 0.3 * Math.sin(Game.time * 2 + i); ctx.drawImage(spr, px - 5, py - 5, 10, 10);
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'busstop': {
      const [ox, oy] = offAt(o.x, o.y, o.h);
      ctx.globalAlpha = 0.5; ctx.drawImage(glowSprite('#cfe0ff'), o.x + ox - 20, o.y + oy - 20, 40, 40); ctx.globalAlpha = 1;
      break;
    }
  }
}

/* ---------- iluminação ---------- */
const _lq = [], _rq = [];
/* ---------- clima: garoa, temporal e pista molhada ---------- */
const Weather = { rain: 0, target: 0, wet: 0, timer: 45, drops: [], ripples: [], thunderT: 15 };
Weather.label = function () { return this.rain > 0.6 ? 'Chuva forte' : this.rain > 0.15 ? 'Garoa' : this.wet > 0.2 ? 'Pista molhada' : ''; };
Weather.update = function (dt) {
  const m = Settings.weather || 'auto';
  if (m === 'limpo') this.target = 0;
  else if (m === 'chuva') this.target = 0.85;
  else {
    this.timer -= dt;
    if (this.timer <= 0) {
      const prev = this.target, r = Math.random();
      const cedo = Dia.hora() >= 4 && Dia.hora() < 8; // de manhãzinha a garoa é mais comum
      this.target = cedo ? (r < 0.4 ? 0 : r < 0.88 ? 0.3 : 0.9) : (r < 0.5 ? 0 : r < 0.78 ? 0.35 : 0.9);
      this.timer = this.target ? rnd(77, 165) : rnd(90, 200); // chuva 10% mais longa
      if (Game.mode === 'play') {
        if (this.target > 0.2 && prev < 0.2) toast(this.target > 0.6 ? 'Temporal chegando' : 'Começou a garoar', 'Pista molhada: o carro escorrega mais e demora mais para frear.', 'info');
        else if (this.target < 0.1 && prev > 0.2) toast('A chuva parou', 'O asfalto ainda fica molhado por um tempo.', 'info');
      }
    }
  }
  // a chuva chega devagar (uns 40 s até engrossar) e o chão vai molhando atrás dela, aos poucos (uns 50 s); seca em ~70 s
  this.rain += clamp(this.target - this.rain, -dt / 15, dt / 40);
  if (this.rain > this.wet) this.wet = Math.min(this.rain, this.wet + dt / 50 * (0.3 + this.rain));
  else this.wet = Math.max(this.rain, this.wet - dt / 70);
  // relâmpago e trovão no temporal
  if (this.rain > 0.6) { this.thunderT -= dt; if (this.thunderT <= 0) { this.thunderT = rnd(14, 32); Cam.flash = Math.max(Cam.flash, 0.55); const d = rnd(0.4, 2); setTimeout(() => AudioSys.thunder(d), d * 1000); } }
  // gotas na tela (espaço da tela)
  const want = Math.round(this.rain * (Settings.quality === 'baixa' ? 81 : ultraQ() ? 945 : altaQ() ? 378 : 216)); // Ultra: 2,5x mais gotas
  // câmera olhando de cima: a gota cai na direção do chão, então na tela ela "afunda" em direção ao centro,
  // encolhendo e ficando mais fina até bater no chão (onde vira respingo)
  const newDrop = (d, z) => { const R = Math.hypot(SCREEN_W, SCREEN_H) * 0.62; d.a = Math.random() * TAU; d.r = Math.sqrt(Math.random()) * R; d.z = z; d.life = rnd(0.3, 0.55); d.l = rnd(0.025, 0.055); return d; };
  while (this.drops.length < want) this.drops.push(newDrop({}, Math.random()));
  if (this.drops.length > want) this.drops.length = want;
  this.wind = lerp(this.wind || 0, Math.sin(Game.time * 0.13) * 0.6 + this.rain * 0.4, 1 - Math.exp(-dt * 0.5));
  for (const d of this.drops) { d.z -= dt / d.life; if (d.z <= 0) newDrop(d, 1); }
  // respingos no chão (espaço do mundo)
  if (Settings.quality !== 'baixa' && this.rain > 0.05) {
    const v = Cam.view, n = this.rain * (altaQ() ? 95 : 60) * dt;
    for (let i = 0; i < n || (Math.random() < n - Math.floor(n) && i < n + 1); i++) {
      const x = rnd(v.x0, v.x1), y = rnd(v.y0, v.y1), g = groundAt(x, y);
      if (g === SF.WATER) this.ripples.push({ x, y, t: 0, a: Math.random() * TAU }); // gota só faz anel na água (rio e mar); no chão, nada
    }
  }
  for (const r of this.ripples) r.t += dt;
  if (this.ripples.length) this.ripples = this.ripples.filter((r) => r.t < 0.45);
  if (this.ripples.length > 160) this.ripples.splice(0, this.ripples.length - 160);
  AudioSys.rainSet && AudioSys.rainSet(this.rain);
  Ultra.update(dt); // respingos no chão (só Ultra)
};
// poças: aparecem na chuva no asfalto (junto ao meio-fio) e nas trilhas da estrada de terra
Weather.puddleGrid = null;
Weather.buildPuddles = function () {
  const G = new Map(), C = 400, R = mulberry32(4242);
  const put = (p) => { const k = Math.floor(p.x / C) + ',' + Math.floor(p.y / C); if (!G.has(k)) G.set(k, []); G.get(k).push(p); };
  for (const e of World.edges) {
    if (e.bridge) continue;
    const dirt = e.T.id === 'dirt', step = dirt ? 150 : 280;
    for (let s = 40 + R() * step; s < e.len - 40; s += step * (0.6 + R() * 0.8)) {
      const side = R() < 0.5 ? -1 : 1;
      const lat = dirt ? side * (11 + R() * 14) : side * (e.hw - 9 - R() * 12);
      const x = e.h ? e.a.x + s : e.a.x - lat, y = e.h ? e.a.y + lat : e.a.y + s;
      const along = (dirt ? 14 : 16) + R() * 18, across = 6 + R() * 6;
      if (hash2(x | 0, y | 0) < 0.1) continue; // 10% menos poças
      if (PARKED.some((c) => Math.abs(c.x - x) < 36 && Math.abs(c.y - y) < 36)) continue; // nunca embaixo (ou em cima) de carro estacionado
      put({ x, y, rx: e.h ? along : across, ry: e.h ? across : along, mud: dirt, cool: 0, ph: R() * 10 });
    }
  }
  this.puddleGrid = G; this.puddleCell = C;
};
Weather.puddlesNear = function (x0, y0, x1, y1, out) {
  out.length = 0; if (!this.puddleGrid) return out;
  const C = this.puddleCell;
  for (let cx = Math.floor(x0 / C); cx <= Math.floor(x1 / C); cx++) for (let cy = Math.floor(y0 / C); cy <= Math.floor(y1 / C); cy++) { const a = this.puddleGrid.get(cx + ',' + cy); if (a) for (const p of a) out.push(p); }
  return out;
};
const _pq = [];
Weather.drawPuddles = function (ctx, view) {
  if (this.wet < 0.05) return;
  if (!this.puddleGrid) this.buildPuddles();
  const k = clamp((this.wet - 0.05) / 0.4, 0, 1), T = Game.time;
  this.puddlesNear(view.x0 - 40, view.y0 - 40, view.x1 + 40, view.y1 + 40, _pq);
  for (const p of _pq) {
    if (ultraQ()) { Ultra.poca(ctx, p, k, T); if (p.wave > 0) { const t = 1 - p.wave; ctx.strokeStyle = `rgba(210,225,245,${(0.6 * p.wave).toFixed(3)})`; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx * (0.4 + t), p.ry * (0.4 + t), 0, 0, TAU); ctx.stroke(); } continue; }
    ctx.globalAlpha = k;
    ctx.fillStyle = p.mud ? 'rgba(52,34,20,0.75)' : 'rgba(16,22,32,0.7)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, TAU); ctx.fill();
    Ceu.poca(ctx, p, p.rx, p.ry, k); ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, TAU); // céu refletido
    ctx.strokeStyle = p.mud ? 'rgba(120,90,60,0.5)' : 'rgba(150,170,200,0.35)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = 'rgba(210,225,245,0.18)'; ctx.beginPath(); ctx.ellipse(p.x - p.rx * 0.2 + Math.sin(T * 0.7 + p.ph) * p.rx * 0.18, p.y - p.ry * 0.25, p.rx * 0.45, p.ry * 0.25, 0, 0, TAU); ctx.fill();
    // gotas caindo na poça: anéis
    if (this.rain > 0.1) { const t = ((T * (0.8 + this.rain) + p.ph) % 1); ctx.strokeStyle = `rgba(200,215,235,${(0.5 * (1 - t) * this.rain).toFixed(3)})`; ctx.beginPath(); ctx.ellipse(p.x + Math.sin(p.ph * 7) * p.rx * 0.4, p.y + Math.cos(p.ph * 5) * p.ry * 0.3, 1 + t * 5, (1 + t * 5) * 0.7, 0, 0, TAU); ctx.stroke(); }
    // ondas depois de você passar
    if (p.wave > 0) { const t = 1 - p.wave; ctx.strokeStyle = `rgba(210,225,245,${(0.6 * p.wave).toFixed(3)})`; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx * (0.4 + t), p.ry * (0.4 + t), 0, 0, TAU); ctx.stroke(); }
  }
  ctx.globalAlpha = 1;
};
// passar na poça: espirra água (ou barro), faz barulho e puxa um pouco o carro
Weather.updatePlayer = function (dt, pl) {
  if (!this.puddleGrid || this.wet < 0.15 || !pl) return;
  this.puddlesNear(pl.x - 60, pl.y - 60, pl.x + 60, pl.y + 60, _pq);
  for (const p of _pq) {
    if (p.wave > 0) p.wave = Math.max(0, p.wave - dt * 1.2);
    p.cool -= dt;
    const dx = (pl.x - p.x) / (p.rx + 8), dy = (pl.y - p.y) / (p.ry + 8);
    if (dx * dx + dy * dy > 1 || p.cool > 0) continue;
    const sp = pl.speed; if (sp < 30) continue;
    p.cool = 0.6; p.wave = 1;
    const n = Math.min(17, 4 + sp / 28); // espirro 35% mais leve
    for (let i = 0; i < n; i++) {
      const a = Math.atan2(pl.vy, pl.vx) + (chance(0.5) ? 1 : -1) * rnd(1.1, 1.9), v = rnd(60, 140) + sp * 0.25;
      Particles.emit(p.mud ? 'mud' : 'water', pl.x + rnd(-8, 8), pl.y + rnd(-8, 8), Math.cos(a) * v, Math.sin(a) * v, rnd(0.35, 0.7), p.mud ? 3 : 3.5);
    }
    AudioSys.noise(0.35, p.mud ? 700 : 1900, 0.7, clamp(sp / 900, 0.05, 0.22), 'engine', 'bandpass');
    pl.vx *= 0.96; pl.vy *= 0.96;
    if (sp > 260) pl.spin += rnd(-0.5, 0.5) * this.wet; // aquaplanagem leve
    if (p.mud && pl.rodas) { // só as rodas que caíram na poça pegam barro
      const W = pl.rodas(), wm = pl.wmud || (pl.wmud = [0, 0, 0, 0]);
      for (let k = 0; k < 4; k++) { const ex = (W[k * 2] - p.x) / (p.rx + 2), ey = (W[k * 2 + 1] - p.y) / (p.ry + 2); if (ex * ex + ey * ey <= 1) wm[k] = Math.min(1, wm[k] + 0.3); }
      pl.mud = Math.max(wm[0], wm[1], wm[2], wm[3]);
    }
    if (p.mud) { Profile.dirt = clamp(Profile.dirt + 0.04, 0, 1); }
    Pancada.camera(-pl.vx, -pl.vy, AJUSTE.camera.lombada * 0.4 * Math.min(1, sp / 300));
  }
};
Weather.drawRipples = function (ctx, view) {
  if (!this.ripples.length) return;
  // anel que abre na água parada / no asfalto molhado
  ctx.strokeStyle = 'rgba(200,215,235,0.5)'; ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (const r of this.ripples) { if (r.barro || !inView(view, r.x, r.y, 10)) continue; const k = r.t / 0.45, rr = 1 + k * 6; ctx.moveTo(r.x + rr, r.y); ctx.ellipse(r.x, r.y, rr, rr * 0.6, 0, 0, TAU); }
  ctx.globalAlpha = 0.6; ctx.stroke();
  ctx.globalAlpha = 1;
};
Weather.drawDrops = function (ctx) {
  if (!this.drops.length) return;
  ctx.setTransform(RS, 0, 0, RS, 0, 0);
  const cx = SCREEN_W / 2, cy = SCREEN_H / 2, wx = (this.wind || 0) * 60;
  // névoa da chuva (o ar fica cinza-azulado) e três camadas de gotas: longe (finas e apagadas), meio e perto (mais longas e claras)
  ctx.fillStyle = `rgba(150,165,185,${(0.07 * this.rain).toFixed(3)})`; ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  const CAM = [[0, 0.34, 'rgba(170,188,215,0.16)', 0.7], [0.34, 0.67, 'rgba(190,205,230,0.24)', 1], [0.67, 1.01, 'rgba(215,228,245,0.34)', 1.35]];
  for (const [z0, z1, cor, lw] of CAM) {
    ctx.strokeStyle = cor; ctx.lineWidth = lw;
    ctx.beginPath();
    for (const d of this.drops) {
      if (d.z < z0 || d.z >= z1) continue;
      const k = 0.55 + 0.45 * d.z; // perto da câmera = mais longe do centro
      const ca = Math.cos(d.a), sa = Math.sin(d.a);
      const x = cx + ca * d.r * k + wx * (1 - d.z), y = cy + sa * d.r * k;
      const tl = Math.max(5, d.r * d.l) * (0.5 + d.z * 1.1); // rastro apontando para fora (de onde a gota veio)
      ctx.moveTo(x, y); ctx.lineTo(x + ca * tl - wx * 0.08, y + sa * tl);
    }
    ctx.stroke();
  }
  if (ultraQ()) Ultra.gotasPerto(ctx, this.drops, cx, cy, wx);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
};
const Fireflies = { list: [] };
function updateFireflies(dt) {
  const R = REGIONS[regionKeyAt(Cam.x, Cam.y)];
  const want = R.rural > 0.5 && Settings.quality !== 'baixa' ? (altaQ() ? 85 : 45) : 0;
  // vagalumes só na área da tela (antes ficavam espalhados bem além dela)
  const v = Cam.view, hw = v && v.x1 > v.x0 ? (v.x1 - v.x0) / 2 + 40 : 900, hh = v && v.x1 > v.x0 ? (v.y1 - v.y0) / 2 + 40 : 600;
  const wantN = Math.round(want * Math.min(1, (hw * hh) / (900 * 600))); // mesma quantidade por pedaço de tela
  while (Fireflies.list.length < wantN) Fireflies.list.push({ x: Cam.x + rnd(-hw, hw), y: Cam.y + rnd(-hh, hh), ph: rnd(TAU), vx: rnd(-8, 8), vy: rnd(-8, 8) });
  if (Fireflies.list.length > wantN) Fireflies.list.length = wantN;
  for (const f of Fireflies.list) {
    f.ph += dt; f.x += (f.vx + Math.sin(f.ph * 0.7) * 6) * dt; f.y += (f.vy + Math.cos(f.ph * 0.9) * 6) * dt;
    if (Math.abs(f.x - Cam.x) > hw + 60 || Math.abs(f.y - Cam.y) > hh + 60) { f.x = Cam.x + rnd(-hw, hw); f.y = Cam.y + rnd(-hh, hh); }
  }
}
// força do farol do jogador: frente amassada deixa o farol fraco e piscando
function headlightK() {
  const zf = Profile.zones ? Profile.zones.f : 0;
  if (zf < 0.35) return 1;
  let k = 1 - (zf - 0.35) / 0.65 * 0.75;
  if (zf > 0.65) { const T = Game.time, f = Math.sin(T * 17.3) + Math.sin(T * 5.1 + 1.7) + Math.sin(T * 41 + 0.4) * 0.6; if (f > 1.5) k *= 0.3; }
  return clamp(k, 0.2, 1);
}
// farol de cada lado (s = -1 esquerdo, 1 direito): lado muito amassado apaga aquele farol
// nunca apagam os dois: no máximo um farol para, o outro fica fraquinho
function playerLamp(s) {
  const LK = CarLife.lampK(); if (LK <= 0) return 0; // farol desligado (J) ou bateria arriada
  return playerLampBase(s) * LK;
}
function playerLampBase(s) {
  const Z = Profile.zones || {};
  const dmg = (q) => Math.max(q < 0 ? Z.l || 0 : Z.rt || 0, q < 0 ? Z.fL || 0 : Z.fR || 0);
  const me = dmg(s), other = dmg(-s), f = Z.f || 0;
  // qual lado apagaria: o mais amassado (empate: o esquerdo)
  const worst = me > other || (me === other && s < 0);
  const off = (me > 0.82 || f > 0.97) && worst;
  if (off) return 0;
  let k = headlightK() * (me > 0.55 ? 0.7 : 1);
  if (me > 0.82 || f > 0.97) k = Math.min(k, 0.4); // o farol que sobrou, também amassado, fica fraquinho
  return Math.max(k, 0.22);
}
function carLightsInfo(c, isPlayer) {
  const m = c.m, as = Math.atan2(Math.sin(c.a) * SQ, Math.cos(c.a)), ca = Math.cos(as), sa = Math.sin(as);
  const hl = m.L / 2, hw = Math.max(0, m.W / 2 - 4);
  const cy = c.y - vehLift(m) / SQ;
  return { ca, sa, fx: c.x + ca * hl, fy: cy + sa * hl / SQ, rx: c.x - ca * hl, ry: cy - sa * hl / SQ, nx: -sa * hw, ny: ca * hw / SQ };
}
let luzJa = false; // tela trocou de lugar de uma vez: as sombras dos postes saem todas neste quadro
function lightPass(view, cx, cy) {
  const lw = lightCanvas.width, lh = lightCanvas.height;
  const zl = Cam.zoom * LS;
  lctx.setTransform(1, 0, 0, 1, 0, 0);
  lctx.globalCompositeOperation = 'source-over';
  lctx.globalAlpha = 1;
  // escuridão da noite numa pincelada só: 'copy' substitui o quadro anterior (antes ela se acumulava e todo canto
  // sem poste ficava preto) e o degradê já escurece as bordas da tela (vinheta)
  const cty = clamp(Cam.city === undefined ? 0.5 : Cam.city, 0, 1), au = Dia.aurora, dk = clamp(Cam.dark + au * 0.12, 0, 0.95);
  // luar azulado na roça, céu roxo-alaranjado na cidade; no amanhecer e no fim de tarde o céu fica laranja-rosado
  const cr = Math.round(lerp(20 - 4 * cty, 170, au)), cg = Math.round(lerp(32 - 16 * cty, 80, au)), cb = Math.round(lerp(66 - 24 * cty, 60, au));
  const NT = AJUSTE.noite, MU = NT.multiplica, LF = MU ? clamp(dk / 0.5, 0, 1) : 1; // de dia a luz da lâmpada não aparece no chão (antes o farol sujava o asfalto de marrom)
  if (MU) { // cor que multiplica a cena: branco de dia, azul funda de noite, alaranjada no amanhecer e no fim de tarde
    const q = clamp(dk / 0.88, 0, 1), P = AJUSTE.dia.novo ? Dia.corCeu() : [235, 150, 118], C = [0, 1, 2].map((i) => lerp(255, lerp(lerp(NT.roca[i], NT.cidade[i], cty) * 255, P[i], au), q)), cor = (m) => `rgb(${C.map((v) => Math.round(v * m)).join()})`, bq = 1 - (1 - NT.beira) * q;
    if (Settings.quality !== 'baixa') {
      const gr = lctx.createRadialGradient(lw / 2, lh / 2, lh * 0.3, lw / 2, lh / 2, Math.hypot(lw, lh) * 0.55);
      gr.addColorStop(0, cor(1)); gr.addColorStop(0.55, cor(lerp(1, bq, 0.2))); gr.addColorStop(1, cor(bq)); lctx.fillStyle = gr;
    } else lctx.fillStyle = cor(1);
  } else if (Settings.quality !== 'baixa') {
    const gr = lctx.createRadialGradient(lw / 2, lh / 2, lh * 0.3, lw / 2, lh / 2, Math.hypot(lw, lh) * 0.55);
    gr.addColorStop(0, `rgba(${cr},${cg},${cb},${dk.toFixed(3)})`);
    gr.addColorStop(0.55, `rgba(${cr},${cg},${cb},${(dk + (1 - dk) * 0.08).toFixed(3)})`);
    gr.addColorStop(1, `rgba(${cr >> 1},${cg >> 1},${cb >> 1},${(dk + (1 - dk) * 0.5).toFixed(3)})`);
    lctx.fillStyle = gr;
  } else lctx.fillStyle = `rgba(${cr},${cg},${cb},${dk.toFixed(3)})`;
  lctx.globalCompositeOperation = 'copy';
  lctx.fillRect(0, 0, lw, lh);
  lctx.globalCompositeOperation = MU ? 'source-over' : 'destination-out'; // luz: pinta com a cor da lâmpada (ou, no jeito antigo, fura o véu)
  const FACHO = MU ? luzSprite(CONE, NT.farol, 1) : CONE, VOLTA = MU ? luzSprite(LSPR, NT.farol, 1) : LSPR;
  lctx.setTransform(zl, 0, 0, zl * SQ, lw / 2 - cx * zl, lh / 2 - cy * zl * SQ);
  lightGrid.query(view.x0 - 260, view.y0 - 260, view.x1 + 260, view.y1 + 260, _lq);
  const T = Game.time, RT = MU && LF > 0.02 && Raio.on(); Raio.feitas = 0; Raio.limpa();
  for (const L of _lq) {
    let i = L.i;
    if (L.dieAt) { if (T > L.dieAt) continue; i *= Math.random() < 0.5 ? 0.1 : 1; }
    if (Dia.apaga && (L.lamp ? Dia.posteApagado(L.x * 7 + L.y * 13) : Dia.desligada(L.x * 7 + L.y * 13))) continue; // de manhã as luzes apagam uma a uma (e acendem de tardinha)
    if (L.flick) { const f = Math.sin(T * 23 + L.seed * 50) + Math.sin(T * 7.3 + L.seed * 9); i *= f > 1.2 ? 0.25 : 1; }
    lctx.globalAlpha = MU ? Math.min(1, i * NT.luz) * LF : i;
    lctx.drawImage((RT && Raio.lampada(L, lightHex(L.col), NT.corDaLuz, luzJa)) || (MU ? luzSprite(LSPR, lightHex(L.col), NT.corDaLuz) : LSPR), L.x - L.r, L.y - L.r, L.r * 2, L.r * 2);
  }
  const cone = (c, len, alpha) => {
    const I = carLightsInfo(c), P = LF > 0.02 ? Raio.farol(c, 0, I.fx, I.fy, c.a, len) : null; // raios: o facho para no que encontra
    lctx.save(); if (P) lctx.clip(P); lctx.translate(I.fx, I.fy); lctx.rotate(c.a); lctx.globalAlpha = alpha * LF;
    lctx.drawImage(FACHO, -4, -len / 4, len, len / 2);
    lctx.restore(); if (P) Raio.volta(lctx, P, LF * 0.8);
    lctx.globalAlpha = alpha * 0.6 * LF;
    lctx.drawImage(VOLTA, c.x - 34, c.y - 34, 68, 68);
  };
  for (const c of Traffic.cars) {
    if (c.x < view.x0 - 400 || c.x > view.x1 + 400 || c.y < view.y0 - 400 || c.y > view.y1 + 400) continue;
    cone(c, c.big ? 300 : 250, 0.85);
  }
  if (MenuCar.on && Game.state === 'menu') cone(MenuCar, 300, 0.9);
  Events.drawLights(lctx, view);
  for (const u of Police.units) { if (!inView(view, u.x, u.y, 400)) continue; cone(u, 280, 0.85); lctx.globalAlpha = 0.5; lctx.drawImage(LSPR, u.x - 120, u.y - 120, 240, 240); }
  if (player && Game.state !== 'menu') {
    // um facho saindo de cada farol, na posição real da lâmpada
    const I = carLightsInfo(player), base = player.highBeam ? 520 : 360, voltas = [];
    for (const s of [-1, 1]) {
      const k = playerLamp(s); if (k <= 0.01) continue;
      const len = base * (0.45 + 0.55 * k);
      const P = LF > 0.02 ? Raio.farol(player, s, I.fx + I.nx * s, I.fy + I.ny * s, player.a + s * 0.03, len) : null; voltas.push([P, k]);
      lctx.save(); if (P) lctx.clip(P); lctx.translate(I.fx + I.nx * s, I.fy + I.ny * s); lctx.rotate(player.a + s * 0.03); lctx.globalAlpha = Math.min(1, 0.72 * k * (MU ? NT.farolForca : 1)) * LF;
      lctx.drawImage(FACHO, -2, -len * 0.21, len, len * 0.42);
      lctx.restore();
    }
    for (const [P, k] of voltas) Raio.volta(lctx, P, k * LF * 0.7);
    lctx.globalAlpha = (CarLife.lightsOn() ? 0.22 : 0.1) + (carKit(player.car.id).neon ? 0.18 : 0); lctx.drawImage(LSPR, player.x - 105, player.y - 105, 210, 210); // brilho em volta do carro (60% mais fraco)
  }
  if (MU) Raio.dinamica(lctx, view, LF); // freio, ré, seta e semáforo
  lctx.globalAlpha = 1;
  lctx.globalCompositeOperation = 'source-over';
  lctx.setTransform(1, 0, 0, 1, 0, 0);
}
function glowPass(view, cx, cy) {
  // camada de brilho colorido em baixa resolução (poças de luz e cones)
  const gw = glowCanvas.width, gh = glowCanvas.height, zl = Cam.zoom * LS;
  gctx.setTransform(1, 0, 0, 1, 0, 0);
  gctx.globalCompositeOperation = 'source-over'; gctx.globalAlpha = 1;
  gctx.clearRect(0, 0, gw, gh);
  gctx.globalCompositeOperation = 'lighter';
  gctx.setTransform(zl, 0, 0, zl * SQ, gw / 2 - cx * zl, gh / 2 - cy * zl * SQ);
  const T = Game.time;
  for (const L of _lq) {
    if (L.x < view.x0 - L.r || L.x > view.x1 + L.r || L.y < view.y0 - L.r || L.y > view.y1 + L.r) continue;
    let i = L.i;
    if (L.dieAt) { if (T > L.dieAt) continue; i *= Math.random() < 0.5 ? 0.1 : 1; }
    if (Dia.apaga && (L.lamp ? Dia.posteApagado(L.x * 7 + L.y * 13) : Dia.desligada(L.x * 7 + L.y * 13))) continue; // de manhã as luzes apagam uma a uma (e acendem de tardinha)
    if (L.flick) { const f = Math.sin(T * 23 + L.seed * 50) + Math.sin(T * 7.3 + L.seed * 9); i *= f > 1.2 ? 0.2 : 1; }
    const a = (L.shop ? 0.36 : L.canopy ? 0.14 : L.flood ? 0.12 : 0.21) * i;
    gctx.globalAlpha = a;
    gctx.drawImage(glowSprite(lightHex(L.col)), L.x - L.r * 0.85, L.y - L.r * 0.85, L.r * 1.7, L.r * 1.7);
  }
  // pista molhada (0.2.0, mais forte): cada luz da rua reflete num risco comprido e tremido no asfalto,
  // e os faróis e lanternas de todos os carros refletem no chão molhado (branco na frente, vermelho atrás)
  if (Weather.wet > 0.05 && Settings.quality !== 'baixa') {
    const W = Weather.wet;
    for (const L of _lq) {
      if (L.refl || L.canopy || (L.dieAt && T > L.dieAt) || L.x < view.x0 - 40 || L.x > view.x1 + 40 || L.y < view.y0 - 140 || L.y > view.y1) continue;
      if (Dia.apaga && (L.lamp ? Dia.posteApagado(L.x * 7 + L.y * 13) : Dia.desligada(L.x * 7 + L.y * 13))) continue;
      if (L.telhado === undefined) L.telhado = World.buildings.some((b) => L.x > b.x0 && L.x < b.x1 && L.y + 50 > b.y0 && L.y + 50 < b.y1); // o reflexo cairia em cima de um telhado
      if (L.telhado) continue;
      const spr = glowSprite(lightHex(L.col)), tr = Math.sin(T * 1.7 + L.seed * 9) * 1.5;
      gctx.globalAlpha = 0.36 * W * L.i; gctx.drawImage(spr, L.x - 10 + tr, L.y + 4, 20, 120);
      gctx.globalAlpha = 0.2 * W * L.i; gctx.drawImage(spr, L.x - 4 - tr, L.y + 30, 8, 80); // miolo mais forte, quebrado pela água
    }
    const reflete = (c, frente, tras) => {
      const ca = Math.cos(c.a), sa = Math.sin(c.a), L2 = c.m.L / 2;
      gctx.save(); gctx.translate(c.x, c.y); gctx.rotate(c.a);
      if (frente > 0) { gctx.globalAlpha = 0.3 * W * frente; gctx.drawImage(glowSprite('#fff1cf'), L2, -12, 90, 24); }
      if (tras > 0) { gctx.globalAlpha = 0.32 * W * tras; gctx.drawImage(glowSprite('#ff2a1e'), -L2 - 46, -9, 46, 18); }
      gctx.restore();
    };
    for (const c of Traffic.cars) if (inView(view, c.x, c.y, 160)) reflete(c, 1, c.braking || c.v < 3 ? 1.3 : 0.7);
    if (player && Game.state !== 'menu') { const kf = Math.max(playerLamp(1), playerLamp(-1)); reflete(player, kf * (player.highBeam ? 1.3 : 1), player.braking ? 1.3 : 0.7); }
  }
  // reflexos das luzes na água
  for (const L of _lq) {
    if (!L.refl || (L.dieAt && T > L.dieAt) || L.y + L.refl < view.y0 - 100 || L.y > view.y1) continue;
    const spr = glowSprite(lightHex(L.col));
    for (let k = 0; k < 3; k++) {
      const yy = L.y + L.refl + k * 26, sh = Math.sin(T * 2.2 + k * 1.7 + L.seed * 20);
      gctx.globalAlpha = (0.32 - k * 0.08) * L.i;
      gctx.drawImage(spr, L.x - 16 + sh * 4, yy - 28, 32, 56);
    }
  }
  const cone = (c, len, a) => {
    const I = carLightsInfo(c);
    gctx.globalAlpha = a;
    const P = Cam.dark > 0.05 ? Raio.farol(c, 0, I.fx, I.fy, c.a, len) : null;
    gctx.save(); if (P) gctx.clip(P); gctx.translate(I.fx, I.fy); gctx.rotate(c.a);
    gctx.drawImage(CONE, -4, -len / 4, len, len / 2);
    gctx.restore();
  };
  for (const c of Traffic.cars) if (inView(view, c.x, c.y, 300)) cone(c, c.big ? 300 : 250, 0.07);
  if (MenuCar.on && Game.state === 'menu') cone(MenuCar, 300, 0.07);
  // giroflex pintando a rua de azul e vermelho
  for (const u of Police.units) { if (!inView(view, u.x, u.y, 260)) continue; const ph = Math.floor(T * 7 + u.id * 10) % 2; gctx.globalAlpha = 0.28; gctx.drawImage(glowSprite(ph ? '#ff2a2a' : '#2a6aff'), u.x - 200, u.y - 200, 400, 400); }
  if (player && Game.state !== 'menu') {
    const I = carLightsInfo(player), base = player.highBeam ? 520 : 360;
    for (const s of [-1, 1]) {
      const k = playerLamp(s); if (k <= 0.01) continue;
      const len = base * (0.45 + 0.55 * k);
      const P = Cam.dark > 0.05 ? Raio.farol(player, s, I.fx + I.nx * s, I.fy + I.ny * s, player.a + s * 0.03, len) : null;
      gctx.globalAlpha = 0.08 * k; gctx.save(); if (P) gctx.clip(P); gctx.translate(I.fx + I.nx * s, I.fy + I.ny * s); gctx.rotate(player.a + s * 0.03);
      gctx.drawImage(CONE, -2, -len * 0.21, len, len * 0.42); gctx.restore();
    }
  }
  for (const o of _talls) {
    if (o.kind !== 'tlight') continue;
    const st = lightState(o.node, o.axis, T);
    gctx.globalAlpha = 0.18; gctx.drawImage(glowSprite(st === 'R' ? '#ff3b30' : st === 'Y' ? '#ffb000' : '#2bff7a'), o.hx - 40, o.hy - 40, 80, 80);
  }
  gctx.globalAlpha = 1;
  gctx.globalCompositeOperation = 'source-over';
}
function emissivePass(view, talls) {
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.3 + 0.7 * Dia.noite; // letreiros e janelas acesas fracos de dia
  const T = Game.time;
  EM_BATCH.on = true; EM_BATCH.norm = new Path2D(); EM_BATCH.big = new Path2D(); EM_BATCH.n = 0;
  for (const o of talls) drawTallEmissive(ctx, o);
  EM_BATCH.on = false;
  if (EM_BATCH.n) { ctx.fillStyle = 'rgba(255,186,105,0.55)'; ctx.fill(EM_BATCH.norm); ctx.fillStyle = 'rgba(255,214,150,0.5)'; ctx.fill(EM_BATCH.big); }
  // veículos
  const tail = glowSprite('#ff2a1e'), head = glowSprite('#fff1cf'), amber = glowSprite('#ffa520'), white = glowSprite('#ffffff');
  const carGlow = (c, brake, rev, blink, isPlayer) => {
    const I = carLightsInfo(c);
    const Z = isPlayer ? Profile.zones : c.zones;
    const brokeF = (s) => Z && (Z.f > 0.85 || (Z.f > 0.6 && s < 0)), brokeR = (s) => Z && (Z.r > 0.85 || (Z.r > 0.6 && s < 0));
    if (isPlayer) for (const s of [1, -1]) { const k = playerLamp(s); if (k <= 0.01) continue; ctx.globalAlpha = 0.95 * (0.25 + 0.75 * k); ctx.drawImage(head, I.fx + I.nx * s - 9, I.fy + I.ny * s - 9, 18, 18); }
    else { ctx.globalAlpha = 0.95; for (const s of [1, -1]) if (!brokeF(s)) ctx.drawImage(head, I.fx + I.nx * s - 9, I.fy + I.ny * s - 9, 18, 18); }
    const tr = brake ? 15 : 9;
    ctx.globalAlpha = brake ? 1 : 0.7;
    for (const s of [1, -1]) if (!brokeR(s)) ctx.drawImage(tail, I.rx + I.nx * s - tr, I.ry + I.ny * s - tr, tr * 2, tr * 2);
    if (brake) { ctx.globalAlpha = 0.25; ctx.drawImage(tail, I.rx - 30, I.ry - 30, 60, 60); }
    if (rev) { ctx.globalAlpha = 0.8; for (const s of [1, -1]) ctx.drawImage(white, I.rx + I.nx * s * 0.5 - 7, I.ry + I.ny * s * 0.5 - 7, 14, 14); }
    if (blink && (T * 2.6) % 1 < 0.5) {
      ctx.globalAlpha = 0.9;
      const s = blink;
      ctx.drawImage(amber, I.fx + I.nx * s * 1.2 - 8, I.fy + I.ny * s * 1.2 - 8, 16, 16);
      ctx.drawImage(amber, I.rx + I.nx * s * 1.2 - 8, I.ry + I.ny * s * 1.2 - 8, 16, 16);
    }
    if (c.model === 'police') {
      const ph = Math.floor(T * 7) % 2;
      ctx.globalAlpha = 0.95;
      ctx.drawImage(glowSprite(ph ? '#ff2a2a' : '#2a6aff'), c.x - 14, c.y - 14, 28, 28);
      ctx.globalAlpha = 0.25; ctx.drawImage(glowSprite(ph ? '#ff2a2a' : '#2a6aff'), c.x - 60, c.y - 60, 120, 120);
    }
    if (c.model === 'taxi') { ctx.globalAlpha = 0.8; ctx.drawImage(amber, c.x - 7, c.y - 7, 14, 14); }
    if (c.model === 'bus') { ctx.globalAlpha = 0.6; ctx.drawImage(amber, I.fx - I.ca * 4 - 10, I.fy - I.sa * 4 - 10, 20, 20); }
  };
  if (MenuCar.on && Game.state === 'menu') carGlow(MenuCar, MenuCar.v < 90, false, 0, false);
  for (const c of Traffic.cars) {
    if (c.x < view.x0 - 300 || c.x > view.x1 + 300 || c.y < view.y0 - 300 || c.y > view.y1 + 300) continue;
    const nearNode = c.state === 'turn' || (c.sEnd - c.s) < 150;
    carGlow(c, c.braking || c.hitT > 0 || c.v < 3, false, c.lcBlink || (nearNode ? c.blink : 0), false);
  }
  if (player && Game.state !== 'menu') {
    const nk = carKit(player.car.id).neon;
    if (nk) { const f = 0.8 + 0.12 * Math.sin(T * 9); ctx.globalAlpha = 0.95 * f; const gs = glowSprite(nk), R = player.m.L * 1.55; ctx.save(); ctx.translate(player.x, player.y); ctx.rotate(player.a); ctx.drawImage(gs, -R, -R * 0.62, R * 2, R * 1.24); ctx.restore(); ctx.globalAlpha = 1; }
    carGlow(player, player.braking || key.hb(), player.rev, 0, true);
  }
  for (const u of Police.units) { const ph = Math.floor(T * 7 + u.id * 10) % 2; ctx.globalAlpha = 0.95; ctx.drawImage(glowSprite(ph ? '#ff2a2a' : '#2a6aff'), u.x - 14, u.y - 14, 28, 28); ctx.globalAlpha = 0.3; ctx.drawImage(glowSprite(ph ? '#ff2a2a' : '#2a6aff'), u.x - 70, u.y - 70, 140, 140); ctx.globalAlpha = 1; }
  Events.drawGlow(ctx, view);
  if (Socorro.job && Socorro.job.car && (Game.time * 2.2) % 1 < 0.5) { const J = Socorro.job; ctx.globalAlpha = 0.9; const s = glowSprite('#ffa520'); ctx.drawImage(s, J.x - 22, J.y - 22, 44, 44); ctx.globalAlpha = 1; }
  // animais (olhos de coruja)
  for (const an of Animals.list) {
    if (an.type !== 'owl' || an.blinkT < 0) continue;
    if (an.x < view.x0 || an.x > view.x1 || an.y < view.y0 || an.y > view.y1) continue;
    ctx.globalAlpha = 0.9; ctx.drawImage(glowSprite('#ffd84a'), an.x - 6, an.y - 6, 12, 12);
  }
  // vaga-lumes
  for (const f of Fireflies.list) {
    const a = Math.max(0, Math.sin(f.ph * 2.2)) ** 3;
    if (a < 0.05) continue;
    ctx.globalAlpha = a * 0.9; ctx.drawImage(glowSprite('#d8ff6a'), f.x - 5, f.y - 5, 10, 10);
  }
  ctx.globalAlpha = 1;
  Particles.drawEmissive(ctx);
  for (const f of World.fountains) {
    if (!inView(view, f.x, f.y, 60)) continue;
    for (let i = 0; i < 3; i++) { const ph = ((T * 0.6 + i / 3) % 1); ctx.globalAlpha = (1 - ph) * 0.35; ctx.strokeStyle = '#bff0ff'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(f.x, f.y, 6 + ph * 26, 0, TAU); ctx.stroke(); }
  }
  ctx.globalAlpha = 1;
  drawMarkersEmissive(view);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

/* ---------- marcadores de atividade ---------- */
function ring(x, y, r, hex, a, w) {
  ctx.globalAlpha = a; ctx.strokeStyle = hex; ctx.lineWidth = w || 3;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
}
function inView(view, x, y, m) { return x > view.x0 - m && x < view.x1 + m && y > view.y0 - m && y < view.y1 + m; }
function drawMarkersEmissive(view) {
  if (!player || Game.state === 'menu') return;
  const T = Game.time, pulse = 0.5 + 0.5 * Math.sin(T * 4);
  // GPS
  if (Act.gps && Act.gps.pts.length > 1) {
    const pts = Act.gps.pts;
    ctx.globalAlpha = 0.5; ctx.fillStyle = '#5be38f';
    let acc = (T * 60) % 40, drawn = 0;
    for (let i = 1; i < pts.length && drawn < 30; i++) {
      const ax = pts[i - 1][0], ay = pts[i - 1][1], bx = pts[i][0], by = pts[i][1];
      const L = Math.hypot(bx - ax, by - ay); if (L < 1) continue;
      const ux = (bx - ax) / L, uy = (by - ay) / L, ang = Math.atan2(uy, ux);
      for (let s = acc; s < L; s += 40) {
        const x = ax + ux * s, y = ay + uy * s;
        const d = Math.hypot(x - player.x, y - player.y);
        if (d > 650) { drawn = 99; break; }
        if (d < 40) continue;
        ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
        ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-4, -5); ctx.lineTo(-1, 0); ctx.lineTo(-4, 5); ctx.closePath(); ctx.fill();
        ctx.restore(); drawn++;
      }
      acc = (acc - L) % 40; if (acc < 0) acc += 40;
    }
  }
  // comércios
  for (const s of World.shops) {
    if (!inView(view, s.x, s.y, 80)) continue;
    let col = '#ff8a3d', r = 26;
    if (s.kind === 'garagem') col = '#5be38f';
    else if (s.kind === 'posto') col = '#ffb000';
    else if (s.kind === 'oficina') col = '#59e0ff';
    else if (!lojaAberta(s)) { col = '#7d8590'; r = 22; } // fechada agora
    else if (s.pickup && !Act.delivery) { col = '#ffd24a'; r = 32; }
    ring(s.x, s.y, r + pulse * 4, col, 0.55, 3);
    ctx.globalAlpha = 0.35; ctx.drawImage(glowSprite(col), s.x - r * 1.6, s.y - r * 1.6, r * 3.2, r * 3.2);
    if (s.pickup && !Act.delivery && lojaAberta(s)) {
      ctx.globalAlpha = 0.9; ctx.fillStyle = '#ffd24a';
      const bob = Math.sin(T * 3) * 3 - r - 16;
      ctx.fillRect(s.x - 7, s.y - 7 + bob, 14, 12); ctx.fillStyle = '#7a5a1a'; ctx.fillRect(s.x - 7, s.y - 2 + bob, 14, 1.5); ctx.fillRect(s.x - 0.75, s.y - 7 + bob, 1.5, 12);
    }
  }
  // destino da entrega / frete / corrida
  const tg = currentTarget();
  if (tg && (tg.kind === 'delivery' || tg.kind === 'ride')) {
    const d = tg;
    if (inView(view, d.x, d.y, 120)) {
      ctx.globalAlpha = 0.5; ctx.drawImage(glowSprite('#ffd24a'), d.x - 70, d.y - 70, 140, 140);
      ring(d.x, d.y, 44 + pulse * 8, '#ffd24a', 0.8, 4);
      ring(d.x, d.y, 26, '#fff3b0', 0.6, 2);
    }
  }
  // percursos
  if (!Act.race) {
    for (const r of World.races) {
      if (!inView(view, r.start[0], r.start[1], 80)) continue;
      ring(r.start[0], r.start[1], 40 + pulse * 5, '#59e0ff', 0.7, 4);
      ctx.globalAlpha = 0.8;
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { ctx.fillStyle = (i + j) % 2 ? '#ffffff' : '#59e0ff'; ctx.fillRect(r.start[0] - 12 + i * 6, r.start[1] - 9 + j * 6, 6, 6); }
    }
  } else {
    const R = Act.race;
    for (let i = R.idx; i < Math.min(R.r.pts.length, R.idx + 2); i++) {
      const p = R.r.pts[i], last = i === R.r.pts.length - 1;
      if (!inView(view, p[0], p[1], 120)) continue;
      const main = i === R.idx;
      ctx.globalAlpha = main ? 0.55 : 0.2; ctx.drawImage(glowSprite(last ? '#ffffff' : '#59e0ff'), p[0] - 90, p[1] - 90, 180, 180);
      ring(p[0], p[1], 80, last ? '#ffffff' : '#59e0ff', main ? 0.85 : 0.3, main ? 5 : 3);
    }
  }
  // vaga
  if (Act.parkSpot) {
    const s = Act.parkSpot;
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a);
    const prog = Act.parkHold > 0 ? Act.parkHold / 1.2 : 0;
    const ok = Act.parkHold > 0 || Act.parkLock === s.id;
    ctx.globalAlpha = 0.7 + pulse * 0.2; ctx.strokeStyle = ok ? '#5be38f' : '#5b8cff'; ctx.lineWidth = 2.5;
    ctx.strokeRect(-s.l / 2, -s.w / 2, s.l, s.w);
    ctx.globalAlpha = 0.25; ctx.fillStyle = ok ? '#5be38f' : '#5b8cff'; ctx.fillRect(-s.l / 2, -s.w / 2, s.l * Math.max(prog, 0.08), s.w);
    ctx.restore();
    ctx.globalAlpha = 0.85; ctx.fillStyle = '#cfe0ff'; ctx.font = '800 16px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('P', s.x, s.y);
  }
  ctx.globalAlpha = 1;
}

/* ---------- quadro principal ---------- */
const _talls = [];
let forceGround = true;
function render() {
  frameNo++;
  const _P = window.__PROF; let _pt = _P ? performance.now() : 0; const pm = (k) => { if (_P) { const t = performance.now(); _P[k] = (_P[k] || 0) + t - _pt; _pt = t; } };
  const W = canvas.width, Hh = canvas.height;
  const z = Cam.zoom * RS;
  const cx = Cam.x + (Cam.kx || 0) + (Cam.tx || 0), cy = Cam.y + (Cam.ky || 0) + (Cam.ty || 0); // empurrão e tremida da batida (dirigindo normal nunca treme)
  const vw = W / z, vh = Hh / (z * SQ);
  const view = Cam.view; view.x0 = cx - vw / 2; view.y0 = cy - vh / 2; view.x1 = cx + vw / 2; view.y1 = cy + vh / 2;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  ctx.fillStyle = '#0a1008'; ctx.fillRect(0, 0, W, Hh);
  pm('clear');
  ctx.setTransform(z, 0, 0, z * SQ, W / 2 - cx * z, Hh / 2 - cy * z * SQ);
  WS_BASE.ctx = ctx; WS_BASE.z = z; WS_BASE.zs = z * SQ; WS_BASE.tx = W / 2 - cx * z; WS_BASE.ty = Hh / 2 - cy * z * SQ; wsTrim();
  ctx.imageSmoothingEnabled = true;
  Ceu.atualiza(); // céu HDR da hora
  luzJa = forceGround; drawGround(view, forceGround); forceGround = false;
  Relevo.chao(ctx, view); // copa das plantações por cima do chão (paralaxe)
  bordaFora(ctx, view); // além da borda: mata e mar continuam (por cima do chão que passa da borda)
  pm('ground');
  Agua.desenhaChao(ctx, view); // rio correndo, ondas do mar e chão molhado
  Juncao.molhado(ctx, view); // encontro do asfalto com a terra na chuva: barro e poça
  Mata.chao(ctx, view); // vento nas copas da mata, plantação balançando e tufos de mato nos campos
  if (!Gpu.chao(ctx, view)) Pbr.piso(ctx, view); Gpu.carros(view); Gpu.parados(ctx, 0, Dia.sol); // mapa de normais do chão na placa de vídeo (ou, sem ela, os grãos do asfalto molhado perto dos postes)
  Mato.desenha(ctx, view, luzJa); // capim, flores, folhas e pedrinhas (instâncias na placa)
  Ultra.molhando(ctx, view); // Ultra: o chão vai molhando aos poucos quando a chuva chega
  Relevo.buracos(ctx, view);
  Weather.drawPuddles(ctx, view);
  Skids.draw(ctx, view);
  Gpu.reflexo(ctx, view, false); // prédios, árvores e postes espelhados na água
  Weather.drawRipples(ctx, view);
  Ultra.respingos(ctx, view); // Ultra: gotas batendo no chão
  if (!Gpu.on('chao')) Relevo.farol(ctx); // o farol raspa no relevo do chão
  Debris.draw(ctx, view);
  Atropelo.desenhaSangue(ctx, view);
  Colecao.desenha(ctx, view); // panelas de barro e placas de zoeira
  Sol.calc(); Sombras.chao(ctx, view); // sombras pelo sol: pessoas, bichos, bancos, mesas... (no formato de cada um)
  drawDynShadows(ctx, view);
  pm('decals');
  // veículos e animais
  if (World.caidos) for (const o of World.caidos) if (inView(view, o.x, o.y, 90)) { // derrubados ficam no chão, embaixo dos carros
    const tq = o.caiT !== undefined ? (Game.time - o.caiT) / 0.6 : 9;
    if (tq < 1.6) { // tombando: cai acelerando (como coisa pesada) e dá um quiquinho no chão
      const q = Math.min(1, tq), f = Math.sin(q * q * Math.PI / 2) * (tq > 1 ? 1 - 0.05 * Math.sin((tq - 1) * 16) * (1.6 - tq) / 0.6 : 1);
      ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.down); ctx.scale(Math.max(0.05, f), 1); ctx.rotate(-o.down); ctx.translate(-o.x, -o.y); drawTall(ctx, o); ctx.restore();
    } else drawTall(ctx, o);
  }
  Fios.chao(ctx, view); // fios dos postes derrubados
  for (const an of Animals.list) if (an.type !== 'owl' && !an.morto && !an.oculto && inView(view, an.x, an.y, 30)) drawAnimal(ctx, an);
  Atropelo.desenhaCorpos(ctx, view);
  if (Settings.quality !== 'baixa') Peladas.draw(ctx, view);
  Embarque.draw(ctx, view); // passageiro entrando ou saindo do carro
  pm('animals');
  for (const c of Traffic.cars) {
    if (!inView(view, c.x, c.y, 80)) continue;
    drawVehicle(ctx, c.m, c.color, c.x, c.y, c.a, { steer: c.svS !== undefined ? c.svS : c.steerVis, roll: c.roll, pitch: c.pitch, lean: c.lean, brake: c.braking || c.v < 3, box: c.box, zones: c.zones });
  }
  Events.draw(ctx, view);
  for (const u of Police.units) if (inView(view, u.x, u.y, 80)) drawVehicle(ctx, VMODELS.police, '#f2f2ee', u.x, u.y, u.a, { roll: 0, brake: u.v < 30 });
  // (o caminhão do Seu Zé agora é desenhado junto com o trânsito: é um carro do trânsito com rota)
  if (Game.state === 'menu') MenuCar.desenha(ctx, view);
  if (player && Game.state !== 'menu') {
    drawVehicle(ctx, player.m, player.color, player.x, player.y, player.a, { steer: (player.steerV === undefined ? player.steer : player.steerV) * 1.4, roll: player.roll, lean: player.lean, pitch: player.pitch, brake: player.braking || key.hb(), rev: player.rev, eu: true, dirt: Profile.dirt, damage: Profile.damage, cargo: !!Act.delivery || !!(Act.ride && Act.ride.type === 'mudanca' && Act.ride.stage === 'drive'), zones: Profile.zones, tow: player.car.job === 'guincho' && Act.delivery && Act.delivery.stage === 'deliver', towColor: Act.delivery && Act.delivery.color, boxText: player.car.job === 'bau' ? 'LEVA-E-TRAZ' : null, kit: carKit(player.car.id) });
  }
  if (player && Game.state !== 'menu') {
    const D = Act.delivery;
    if (D && D.type === 'guincho' && D.stage === 'pickup' && inView(view, D.pick.x, D.pick.y, 60)) drawVehicle(ctx, VMODELS.quadrado, D.color, D.pick.x, D.pick.y, 0.4, { parked: true, zones: { f: 0.9, r: 0, l: 0.3, rt: 0 } });
    if (Act.ride && Act.ride.stage === 'pickup' && inView(view, Act.ride.pick.x, Act.ride.pick.y, 40)) drawAnimal(ctx, Embarque.esperando(Act.ride)); // vira para o carro que chega
    if (Act.race && Act.race.racha && Act.race.count <= 0) {
      const g = rachaGhostPos(Act.race);
      ctx.globalAlpha = 0.85; drawVehicle(ctx, VMODELS.muscle, '#e63946', g[0] - Math.sin(g[2]) * 30, g[1] + Math.cos(g[2]) * 30, g[2], { roll: Game.time * 40 }); ctx.globalAlpha = 1;
      ctx.font = 'italic 800 11px Arial'; ctx.textAlign = 'center'; ctx.fillStyle = '#ff9a9a'; ctx.fillText(Act.race.r.rival, g[0], g[1] - 6);
    }
  }
  Particles.draw(ctx);
  Agua.respingosCarro(ctx, view);
  Mata.copa(ctx, view); // copas na borda da mata (por cima do carro que encosta nela)
  if (!Gpu.sombraOn()) Dia.sombrasSol(ctx, view); // sombra dos prédios pelo sol (direção e tamanho pela hora)
  Sombras.altos(ctx, view); // árvores, postes, semáforos, outdoors... (some quando o objeto cai)
  pm('vehicles');
  // objetos altos ordenados por distância à câmera (longe primeiro)
  rendGrid.query(view.x0 - 170, view.y0 - 170, view.x1 + 170, view.y1 + 170, _rq);
  _talls.length = 0;
  for (const o of _rq) { if (!tallVisible(o, view)) continue; const ox = o.cx !== undefined ? o.cx : o.x, oy = o.cy !== undefined ? o.cy : o.y; o._d = (ox - cx) * (ox - cx) + (oy - cy) * (oy - cy);
    if (o.kind === 'flags' || o.kind === 'fio') o._d = (Math.sqrt(Math.max((o.x1 - cx) ** 2 + (o.y1 - cy) ** 2, (o.x2 - cx) ** 2 + (o.y2 - cy) ** 2)) + 30) ** 2; // fio e bandeirinha: sempre por baixo dos postes e das copas que ficam ao longo deles
    _talls.push(o); }
  _talls.sort((a, b) => b._d - a._d);
  pm('tallsQuery');
  for (const o of _talls) if (o.down === undefined) drawTall(ctx, o);
  Gpu.sombra(ctx, view); // mapa de sombras do sol (chão, paredes, telhados e copas)
  pm('talls');
  Nuvens.desenha(ctx, view); // sombra das nuvens passando
  Events.drawTop(ctx, view);
  for (const an of Animals.list) if (an.type === 'owl' && inView(view, an.x, an.y, 30)) drawAnimal(ctx, an);
  // escuridão + luzes
  if (Weather.wet > 0.02) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgba(18,30,52,${(0.2 * Weather.wet).toFixed(3)})`; ctx.fillRect(0, 0, W, Hh); ctx.setTransform(z, 0, 0, z * SQ, W / 2 - cx * z, Hh / 2 - cy * z * SQ); }
  lightPass(view, cx, cy);
  pm('lightPass');
  const lowQ = Settings.quality === 'baixa';
  if (!lowQ) glowPass(view, cx, cy); // na baixa: sem a camada de brilho colorido
  pm('glowPass');
  if (altaQ() && !Gpu.on('brilho')) {
    // bloom: espalha o brilho na própria camada de baixa resolução (barato) antes de ir para a tela
    const gw = glowCanvas.width, gh = glowCanvas.height;
    if (!window._bloomC) { window._bloomC = document.createElement('canvas'); window._bloomX = window._bloomC.getContext('2d'); }
    const bc = window._bloomC, bx = window._bloomX, bw = Math.ceil(gw / 4), bh = Math.ceil(gh / 4);
    if (bc.width !== bw || bc.height !== bh) { bc.width = bw; bc.height = bh; }
    bx.clearRect(0, 0, bw, bh); bx.drawImage(glowCanvas, 0, 0, bw, bh); // reduzir = desfocar
    gctx.setTransform(1, 0, 0, 1, 0, 0); gctx.globalCompositeOperation = 'lighter'; gctx.globalAlpha = 0.52;
    gctx.drawImage(bc, -gw * 0.02, -gh * 0.02, gw * 1.04, gh * 1.04);
    gctx.globalAlpha = 1; gctx.globalCompositeOperation = 'source-over';
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingQuality = 'low';
  if (AJUSTE.noite.multiplica) ctx.globalCompositeOperation = 'multiply'; // as cores do chão continuam ali, só mais escuras
  ctx.drawImage(lightCanvas, 0, 0, W, Hh); ctx.globalCompositeOperation = 'source-over';
  if (AJUSTE.noite.multiplica) { // luar: um azul bem fraco, só de noite
    const q = clamp(Cam.dark / 0.88, 0, 1) * (1 - Dia.aurora) * lerp(1, 0.6, clamp(Cam.city || 0, 0, 1)), L = AJUSTE.noite.luar;
    if (q > 0.03) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgb(${L.map((v) => Math.round(v * q)).join()})`; ctx.fillRect(0, 0, W, Hh); ctx.globalCompositeOperation = 'source-over'; }
  }
  pm('compLight');
  if (!lowQ) {
    ctx.globalCompositeOperation = AJUSTE.noite.multiplica ? 'screen' : 'lighter'; ctx.globalAlpha = (0.25 + 0.75 * Dia.noite) * (AJUSTE.noite.multiplica ? AJUSTE.noite.brilho : 1); // de dia o brilho quase some
    ctx.drawImage(glowCanvas, 0, 0, W, Hh); ctx.globalAlpha = 1;
  pm('compGlow');

    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.setTransform(z, 0, 0, z * SQ, W / 2 - cx * z, Hh / 2 - cy * z * SQ);
  Pbr.noite(ctx, view); // postes e letreiros brilhando na lataria
  Gpu.reflexo(ctx, view, true); // janelas, postes e semáforos acesos espelhados no molhado
  emissivePass(view, _talls);
  Agua.luar(ctx, view); // espuma do mar e brilho do rio por cima da escuridão (luar)
  pm('emissive');
  Weather.drawDrops(ctx);
  pm('drops');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  Dia.luzSol(ctx, W, Hh); // luz quente do sol de dia
  Dia.saturacao();
  Dia.desenhaNeblina(ctx, W, Hh); // neblina na roça de madrugada
  if (!Gpu.final(ctx, view)) Vol.desenha(ctx, view, cx, cy, W, Hh); // luz aparecendo no ar
  Lente.desenha(ctx, view); // borrão de velocidade e fundo desfocado
  Praia.desenha(ctx, W, Hh); // carro voltando do mar para a areia
  if (Cam.flash > 0.01) { ctx.fillStyle = `rgba(255,255,255,${(Cam.flash * 0.6).toFixed(3)})`; ctx.fillRect(0, 0, W, Hh); }
}

/* ---------- mapa (minimapa e mapa grande) ---------- */
let MAPIMG = null;
// cores das ruas no mapa e no GPS: avenida e rodovia mais claras, rua comum cinza, terra marrom apagado
const MAPA_RUA = { highway: '#d2d5d8', avenue: '#c4c8cc', street: '#9ba0a6', road: '#9ba0a6', dirt: '#86765e' };
const MAP_S = 0.1;
function buildMapImage() {
  const c = makeCanvas(GW, GH), g = c.getContext('2d');
  const img = g.createImageData(GW, GH), d = img.data;
  // estilo simples (0.2.0): chão escuro e liso, água azul apagada, prédios só um pouco mais claros e ruas claras por cima.
  // Ordem: GRASS, ROAD, SIDEWALK, DIRT, WATER, BRIDGE, PAVED, FIELD, EARTH, SAND
  const COLS = [[50, 58, 52], [150, 154, 158], [64, 68, 72], [96, 84, 68], [54, 84, 110], [150, 154, 158], [64, 68, 72], [56, 64, 52], [78, 70, 58], [112, 106, 88]];
  for (let i = 0; i < GW * GH; i++) { const col = COLS[ground[i]] || COLS[0]; d[i * 4] = col[0]; d[i * 4 + 1] = col[1]; d[i * 4 + 2] = col[2]; d[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0);
  g.fillStyle = 'rgb(42,52,44)';
  colGrid.query(0, 0, WORLD_W, WORLD_H, _q);
  for (const o of _q) if (o.tag === 'forest') g.fillRect(o.x0 * MAP_S - 1.4, o.y0 * MAP_S - 1.4, (o.x1 - o.x0) * MAP_S + 2.8, (o.y1 - o.y0) * MAP_S + 2.8);
  g.fillStyle = '#4b5056';
  for (const b of World.buildings) { g.fillRect(b.x0 * MAP_S, b.y0 * MAP_S, (b.x1 - b.x0) * MAP_S, (b.y1 - b.y0) * MAP_S); }
  g.lineCap = 'round';
  for (const e of World.edges) {
    const w = e.T.id === 'avenue' || e.T.id === 'highway' ? 3.4 : e.T.id === 'dirt' ? 1.6 : 2.3;
    g.lineWidth = w;
    g.strokeStyle = MAPA_RUA[e.T.id] || MAPA_RUA.street;
    g.beginPath(); g.moveTo(e.a.x * MAP_S, e.a.y * MAP_S); g.lineTo(e.b.x * MAP_S, e.b.y * MAP_S); g.stroke();
  }
  MAPIMG = c;
}
function mapIcon(g, x, y, kind, s) {
  s = s || 1;
  const col = { job: '#ffcc2e', shop: '#ff8a3d', race: '#59e0ff', park: '#5b8cff', poi: '#c56bff', gps: '#22d17a', home: '#22d17a', fuel: '#ff9a1f', repair: '#59e0ff', unknown: 'rgba(197,107,255,0.55)', event: '#ff5ad1' }[kind] || '#fff';
  // marcador redondo com aro escuro e um símbolo desenhado dentro
  g.fillStyle = 'rgba(5,7,11,0.85)'; g.beginPath(); g.arc(x, y, 5.8 * s, 0, TAU); g.fill();
  g.fillStyle = col; g.beginPath(); g.arc(x, y, 4.5 * s, 0, TAU); g.fill();
  const u = 0.62 * s; g.save(); g.translate(x, y); g.scale(u, u);
  g.fillStyle = '#0b0d12'; g.strokeStyle = '#0b0d12'; g.lineWidth = 1.3; g.lineCap = 'round'; g.lineJoin = 'round';
  switch (kind) {
    case 'home': g.beginPath(); g.moveTo(-4, 0); g.lineTo(0, -4); g.lineTo(4, 0); g.lineTo(2.8, 0); g.lineTo(2.8, 3.6); g.lineTo(-2.8, 3.6); g.lineTo(-2.8, 0); g.closePath(); g.fill(); break;
    case 'fuel': g.fillRect(-3.4, -3.6, 4.2, 7.4); g.fillStyle = col; g.fillRect(-2.6, -2.8, 2.6, 2); g.strokeStyle = '#0b0d12'; g.beginPath(); g.moveTo(0.8, -1); g.lineTo(2.6, -1); g.lineTo(2.6, 2.4); g.lineTo(3.6, 2.4); g.lineTo(3.6, -2.4); g.stroke(); break;
    case 'repair': g.lineWidth = 1.8; g.beginPath(); g.moveTo(-3, 3); g.lineTo(1.2, -1.2); g.stroke(); g.beginPath(); g.arc(2, -2, 2, 0.6, 5.2); g.stroke(); break;
    case 'job': g.fillRect(-3.5, -2.6, 7, 6); g.fillStyle = col; g.fillRect(-0.6, -2.6, 1.2, 2.6); break;
    case 'shop': g.fillRect(-3.2, -1.4, 6.4, 5); g.lineWidth = 1.2; g.beginPath(); g.arc(0, -1.4, 1.9, Math.PI, 0); g.stroke(); break;
    case 'race': g.fillRect(-3, -4, 1, 8); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2 === 0) g.fillRect(-2 + i * 1.8, -4 + j * 1.8, 1.8, 1.8); g.strokeRect(-2, -4, 5.4, 3.6); break;
    case 'park': g.font = '900 8px "BRND Cond", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', 0, 0.6); break;
    case 'poi': g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 1.8 : 4.2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); break;
    case 'event': g.fillRect(-0.9, -3.8, 1.8, 5); g.beginPath(); g.arc(0, 3.1, 1, 0, TAU); g.fill(); break;
    case 'unknown': g.font = '900 8px "BRND Cond", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 0, 0.6); break;
    case 'gps': g.beginPath(); g.arc(0, 0, 1.8, 0, TAU); g.fill(); break;
  }
  g.restore();
}
// ícone pronto (imagem) por tipo e tamanho: colar 1 imagem em vez de redesenhar 5 a 9 formas por quadro
const ICON_CACHE = new Map();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ICON_CACHE.clear()); // P e ? usam a fonte do jogo
function mapIconSprite(kind, s, px) {
  const key = kind + '|' + s + '|' + px.toFixed(2);
  let c = ICON_CACHE.get(key);
  if (!c) {
    const r = Math.ceil(6 * s * px) + 2; c = makeCanvas(r * 2, r * 2);
    const g = c.getContext('2d'); g.translate(r, r); g.scale(px, px); mapIcon(g, 0, 0, kind, s);
    ICON_CACHE.set(key, c);
  }
  return c;
}
function shopIconKind(s) { return s.kind === 'garagem' ? 'home' : s.kind === 'posto' ? 'fuel' : s.kind === 'oficina' ? 'repair' : s.pickup && !Act.delivery ? 'job' : 'shop'; }
const mmCanvas = document.getElementById('minimap'), mm = mmCanvas.getContext('2d');
function drawMinimap() {
  if (!MAPIMG || !player) return;
  const S = mmCanvas.width, k = S / 220;
  const R = Math.round(1250 / 1.2); // 20% mais perto da cidade
  const scale = (S / 2) / R;
  mm.setTransform(1, 0, 0, 1, 0, 0);
  mm.fillStyle = '#36546e'; mm.fillRect(0, 0, S, S);
  mm.save();
  mm.beginPath(); mm.arc(S / 2, S / 2, S / 2, 0, TAU); mm.clip();
  mm.translate(S / 2, S / 2);
  const rot = Settings.minimapRotate ? -player.a - Math.PI / 2 : 0;
  mm.rotate(rot);
  mm.scale(scale, scale);
  mm.translate(-player.x, -player.y);
  mm.imageSmoothingEnabled = true;
  mm.drawImage(MAPIMG, 0, 0, WORLD_W, WORLD_H);
  if (Act.gps) {
    mm.strokeStyle = '#ffcc2e'; mm.lineWidth = 5 / scale * k * 0.5; mm.lineJoin = 'round';
    mm.beginPath(); Act.gps.pts.forEach((p, i) => (i ? mm.lineTo(p[0], p[1]) : mm.moveTo(p[0], p[1]))); mm.stroke();
  }
  const ic = (x, y, kind) => { const sp = mapIconSprite(kind, 1.1, k * 1.05); mm.save(); mm.translate(x, y); mm.rotate(-rot); mm.scale(1 / scale, 1 / scale); mm.drawImage(sp, -sp.width / 2, -sp.height / 2); mm.restore(); };
  for (const s of World.shops) ic(s.x, s.y, shopIconKind(s));
  if (Socorro.job) ic(Socorro.job.x, Socorro.job.y, 'repair');
  { const ep = Events.mapPoint(); if (ep) ic(ep[0], ep[1], 'event'); }
  for (const u of Police.units) { mm.save(); mm.translate(u.x, u.y); mm.rotate(-rot); const s = 1 / scale * k; mm.fillStyle = Math.floor(Game.time * 6) % 2 ? '#ff3b30' : '#2a6aff'; mm.beginPath(); mm.arc(0, 0, 6 * s, 0, TAU); mm.fill(); mm.strokeStyle = '#fff'; mm.lineWidth = 1.5 * s; mm.stroke(); mm.restore(); }
  if (!Act.race) for (const r of World.races) ic(r.start[0], r.start[1], 'race');
  // (vagas de estacionar não aparecem mais no GPS: menos coisa na tela)
  for (const p of World.pois) if (Profile.discovered.includes(p.id)) ic(p.x, p.y, 'poi');
  const t = currentTarget();
  if (t) ic(t.x, t.y, 'gps');
  mm.restore();
  // seta do jogador
  mm.save(); mm.translate(S / 2, S / 2); mm.rotate(player.a + rot);
  mm.fillStyle = '#ffffff'; mm.strokeStyle = '#000'; mm.lineWidth = 2 * k;
  mm.beginPath(); mm.moveTo(9 * k, 0); mm.lineTo(-6 * k, -6 * k); mm.lineTo(-3 * k, 0); mm.lineTo(-6 * k, 6 * k); mm.closePath(); mm.stroke(); mm.fill();
  mm.restore();
  if (!Settings.minimapRotate) {
    mm.fillStyle = '#ffcc2e'; mm.font = `800 ${13 * k}px "BRND Cond", Arial`; mm.textAlign = 'center'; mm.fillText('N', S / 2, 17 * k);
  }
}
/* ---------- mapa estilo app de celular: arrastar, zoom e destinos ---------- */
const MAP_LABELS = [['BARRA DO JURURUZINHO', 5450, 7300], ['JARDIM CAMBURISO', 6900, 7800], ['PORTO DO TUBARÃO BANGUELA', 8150, 6900], ['ORLA DE CAMBURISO', 6700, 8905], ['CENTRÃO', 1600, 1150], ['DISTRITO DA GAMBIARRA', 3650, 700], ['VILA SEM PRESSA', 1150, 4100], ['ALFAVILA', 3400, 4700], ['RIO JURURU', 5450, 5000], ['SÍTIO BOTA FÉ', 7500, 2600], ['FAZENDA MUUUITO LONGE', 7700, 5000], ['RODOVIA BR-101 E POUCO', 4200, 6370], ['FEIO ROSA', 1150, 7350], ['JARDIM CARA-PINTADA', 3300, 7350], ['NOVA PROSA DA PENA', 1300, 8400], ['FLEXÃO', 3600, 8400]];
class MapView {
  constructor(canvas, st) {
    this.c = canvas; this.g = canvas.getContext('2d'); this.st = st; // st: {cx, cy, z} compartilhado
    const P = new Map(); let down = null, moved = false, pinch0 = null;
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]);
      if (P.size === 1) { down = [e.clientX, e.clientY, this.st.cx, this.st.cy]; moved = false; }
      if (P.size === 2) { const [a, b] = [...P.values()]; pinch0 = [Math.hypot(a[0] - b[0], a[1] - b[1]), this.st.z]; moved = true; }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!P.has(e.pointerId)) return; P.set(e.pointerId, [e.clientX, e.clientY]);
      if (P.size === 2 && pinch0) { const [a, b] = [...P.values()]; this.setZoom(pinch0[1] * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch0[0]); this.draw(); return; }
      if (!down) return;
      const dx = e.clientX - down[0], dy = e.clientY - down[1];
      if (Math.abs(dx) + Math.abs(dy) > 5) moved = true;
      if (moved) { this.st.cx = clamp(down[2] - dx / this.st.z, 0, WORLD_W); this.st.cy = clamp(down[3] - dy / this.st.z, 0, WORLD_H); this.st.follow = false; this.draw(); }
    });
    const up = (e) => {
      P.delete(e.pointerId); if (P.size < 2) pinch0 = null;
      if (down && !moved && P.size === 0 && e.type === 'pointerup' && e.button === 0) { const w = this.toWorld(e.clientX, e.clientY); mapSetWaypoint(w[0], w[1], 'ponto marcado no mapa'); }
      if (P.size === 0) down = null;
    };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const w0 = this.toWorld(e.clientX, e.clientY);
      this.setZoom(this.st.z * Math.exp(-e.deltaY * 0.0015));
      const w1 = this.toWorld(e.clientX, e.clientY);
      this.st.cx = clamp(this.st.cx + w0[0] - w1[0], 0, WORLD_W); this.st.cy = clamp(this.st.cy + w0[1] - w1[1], 0, WORLD_H); this.st.follow = false;
      this.draw();
    }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); if (Act.waypoint) { Act.waypoint = null; Act.gps = null; AudioSys.back(); renderMapDests(); drawBigMap(); } });
  }
  minZ() { const r = this.c.getBoundingClientRect(); return Math.min(r.width / WORLD_W, r.height / WORLD_H) * 0.9; }
  setZoom(z) { this.st.z = clamp(z, this.minZ(), 0.24); }
  toWorld(clx, cly) { const r = this.c.getBoundingClientRect(); return [this.st.cx + (clx - r.left - r.width / 2) / this.st.z, this.st.cy + (cly - r.top - r.height / 2) / this.st.z]; }
  zoomBy(f) { this.setZoom(this.st.z * f); this.draw(); }
  center() { if (player) { this.st.cx = player.x; this.st.cy = player.y; this.st.follow = true; } this.draw(); }
  draw() {
    if (!MAPIMG || !this.c.isConnected) return;
    const c = this.c, g = this.g, r = c.getBoundingClientRect();
    if (r.width < 4) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const Wp = Math.round(r.width * dpr), Hp = Math.round(r.height * dpr);
    if (c.width !== Wp || c.height !== Hp) { c.width = Wp; c.height = Hp; }
    if (!this.st.z) { this.st.z = this.minZ(); this.st.cx = WORLD_W / 2; this.st.cy = WORLD_H / 2; }
    if (this.st.z < this.minZ()) this.st.z = this.minZ();
    if (this.st.follow && player) { this.st.cx = player.x; this.st.cy = player.y; }
    const z = this.st.z, s = z * dpr, k = 1 / z; // k: unidades do mundo por px de tela
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = this.st.fundo || '#36546e'; g.fillRect(0, 0, Wp, Hp);
    g.setTransform(s, 0, 0, s, Wp / 2 - this.st.cx * s, Hp / 2 - this.st.cy * s);
    g.imageSmoothingEnabled = true;
    g.drawImage(MAPIMG, 0, 0, WORLD_W, WORLD_H);
    // vista visível em coordenadas do mundo
    const x0 = this.st.cx - r.width / 2 * k - 200, x1 = this.st.cx + r.width / 2 * k + 200, y0 = this.st.cy - r.height / 2 * k - 200, y1 = this.st.cy + r.height / 2 * k + 200;
    const vis = (e) => Math.max(e.a.x, e.b.x) > x0 && Math.min(e.a.x, e.b.x) < x1 && Math.max(e.a.y, e.b.y) > y0 && Math.min(e.a.y, e.b.y) < y1;
    const RW = { highway: 1, avenue: 0.9, street: 0.75, road: 0.75, dirt: 0.55 };
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const e of World.edges) {
      if (!vis(e)) continue;
      const id = e.T.id, w = Math.max((RW[id] || 0.7) * 3.2 * k, e.T.w * 0.62);
      g.lineWidth = w;
      g.strokeStyle = MAPA_RUA[id] || MAPA_RUA.street;
      g.beginPath(); g.moveTo(e.a.x, e.a.y); g.lineTo(e.b.x, e.b.y); g.stroke();
    }
    // nomes de rua de perto
    if (z > 0.35) { // nomes de rua só bem de perto (mapa mais limpo)
      g.font = `700 ${9 * k}px "BRND Cond", Arial`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const seen = new Set();
      for (const e of World.edges) {
        if (!e.name || !vis(e) || e.len < 260 || seen.has(e.name + (e.h ? 'h' : 'v') + Math.round((e.h ? e.a.y : e.a.x) / 50))) continue;
        const mx = (e.a.x + e.b.x) / 2, my = (e.a.y + e.b.y) / 2;
        if (mx < x0 + 200 || mx > x1 - 200 || my < y0 + 200 || my > y1 - 200) continue;
        seen.add(e.name + (e.h ? 'h' : 'v') + Math.round((e.h ? e.a.y : e.a.x) / 50));
        g.save(); g.translate(mx, my); if (!e.h) g.rotate(Math.PI / 2);
        g.lineWidth = 3 * k; g.strokeStyle = 'rgba(5,7,11,0.85)'; g.strokeText(e.name.toUpperCase(), 0, 0); g.fillStyle = '#e9edf5'; g.fillText(e.name.toUpperCase(), 0, 0);
        g.restore();
      }
    }
    // parte da cidade ainda não explorada fica escura (abre por onde o carro passa)
    if (this.st.nevoaLeve) { g.globalAlpha = 0.45; Nevoa.desenha(g); g.globalAlpha = 1; } else Nevoa.desenha(g); // na pausa a névoa fica mais clara (é só o fundo)
    // bairros
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const ls = clamp(11 * k, 34, 160); // nomes de bairro menores (nov/2026)
    g.font = `600 ${ls * 0.8}px "BRND Cond", Arial, sans-serif`; g.lineJoin = 'round';
    g.globalAlpha = z > 0.12 ? 0.35 : 0.8;
    const boxes = [];
    for (const [t, x, y] of MAP_LABELS) {
      const words = t.split(' '), lines = [];
      if (t.length > 13 && words.length > 1) { let best = 1, bd = 1e9; for (let i = 1; i < words.length; i++) { const d = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length); if (d < bd) { bd = d; best = i; } } lines.push(words.slice(0, best).join(' '), words.slice(best).join(' ')); } else lines.push(t);
      const lh = ls * 1.02, w = Math.max(...lines.map((l) => g.measureText(l).width)), h = lh * lines.length;
      const bx = { x0: x - w / 2, x1: x + w / 2, y0: y - h / 2, y1: y + h / 2 };
      if (boxes.some((o) => bx.x0 < o.x1 && bx.x1 > o.x0 && bx.y0 < o.y1 && bx.y1 > o.y0)) continue;
      boxes.push(bx);
      lines.forEach((l, i) => { const ly = y - h / 2 + lh * (i + 0.5); g.fillStyle = '#ffffff'; g.fillText(l, x, ly); });
    }
    g.globalAlpha = 1;
    // rota do GPS (azul, como app de mapa)
    if (Act.gps) {
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); Act.gps.pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
      g.strokeStyle = 'rgba(5,7,11,0.9)'; g.lineWidth = 9 * k; g.stroke(); g.strokeStyle = '#ffcc2e'; g.lineWidth = 5.5 * k; g.stroke();
    }
    const ic = (x, y, kind) => { if (x < x0 || x > x1 || y < y0 || y > y1 || !Nevoa.aberto(x, y)) return; const sp = mapIconSprite(kind, 1.2, k * 1.35); g.drawImage(sp, x - sp.width / 2, y - sp.height / 2); };
    for (const p of World.pois) if (Profile.discovered.includes(p.id)) ic(p.x, p.y, 'poi'); // sem os "?" e sem as vagas: mapa mais limpo
    for (const r2 of World.races) ic(r2.start[0], r2.start[1], 'race');
    for (const s2 of World.shops) ic(s2.x, s2.y, shopIconKind(s2));
    { const ep = Events.mapPoint(); if (ep) ic(ep[0], ep[1], 'event'); }
    if (z > 0.3) { // nome das lojas só bem de perto
      g.font = `700 ${9 * k}px "BRND Cond", Arial`; g.textBaseline = 'alphabetic';
      for (const s2 of World.shops) if (s2.x > x0 && s2.x < x1 && s2.y > y0 && s2.y < y1 && Nevoa.aberto(s2.x, s2.y)) { g.lineWidth = 3 * k; g.strokeStyle = 'rgba(8,12,18,0.85)'; g.strokeText(s2.name, s2.x, s2.y - 12 * k); g.fillStyle = '#ffe2c4'; g.fillText(s2.name, s2.x, s2.y - 12 * k); }
      for (const p of World.pois) if (Profile.discovered.includes(p.id)) { g.lineWidth = 3 * k; g.strokeStyle = 'rgba(8,12,18,0.85)'; g.strokeText(p.name, p.x, p.y - 12 * k); g.fillStyle = '#ecd6ff'; g.fillText(p.name, p.x, p.y - 12 * k); }
    }
    // destino: alfinete vermelho
    if (Act.waypoint) {
      const w = Act.waypoint;
      g.save(); g.translate(w.x, w.y); g.scale(k, k);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(0, 1, 6, 2.5, 0, 0, TAU); g.fill();
      g.fillStyle = '#ff3b4a'; g.strokeStyle = '#05070b'; g.lineWidth = 2.4;
      g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-11, -13, -11, -28, 0, -28); g.bezierCurveTo(11, -28, 11, -13, 0, 0); g.fill(); g.stroke();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(0, -19, 4, 0, TAU); g.fill();
      g.restore();
    }
    // você: seta branca com contorno e brilho pulsando
    if (player) {
      const t = performance.now() / 1000;
      g.save(); g.translate(player.x, player.y); g.scale(k, k);
      g.fillStyle = 'rgba(255,204,46,0.22)'; g.beginPath(); g.arc(0, 0, 15 + Math.sin(t * 3) * 3, 0, TAU); g.fill();
      g.rotate(player.a);
      g.beginPath(); g.moveTo(13, 0); g.lineTo(-9, -9); g.lineTo(-4, 0); g.lineTo(-9, 9); g.closePath();
      g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = '#05070b'; g.stroke(); g.fillStyle = '#ffffff'; g.fill();
      g.restore();
    }
    // escala
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const m = 100 * k * 0.09; // metros em 100 px
    const nice = [10, 20, 50, 100, 200, 500, 1000, 2000].find((v) => v >= m * 0.6) || 2000, px = nice / (k * 0.09);
    g.fillStyle = 'rgba(5,7,11,0.75)'; g.fillRect(10, r.height - 26, px + 12, 18);
    g.fillStyle = '#ffcc2e'; g.fillRect(16, r.height - 13, px, 3);
    g.font = '700 11px "BRND Cond", Arial'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(nice >= 1000 ? nice / 1000 + ' km' : nice + ' m', 16, r.height - 15);
  }
}
function mapSetWaypoint(x, y, label) {
  if (Game.mode !== 'play') return;
  if (!label && !Nevoa.aberto(x, y)) { AudioSys.error(); toast('Área não explorada', 'Ainda não dá pra marcar destino aí. Explore a cidade (ou siga as missões) para abrir o mapa.', 'info'); return; }
  x = clamp(x, 0, WORLD_W); y = clamp(y, 0, WORLD_H);
  const ne = nearestEdge(x, y);
  const px = ne.e.h ? ne.e.a.x + ne.s : ne.e.a.x, py = ne.e.h ? ne.e.a.y : ne.e.a.y + ne.s;
  Act.waypoint = { x: px, y: py, label }; Act.gpsT = 0; Act.gps = player ? navRota(player.x, player.y, px, py) : null;
  AudioSys.click(); renderMapDests(); drawBigMap();
}
function buildMapLegend() {
  const box = document.getElementById('map-legend'); if (!box || box.dataset.ok) return;
  const items = [['you', 'Você'], ['home', 'Garagem'], ['job', 'Entregas'], ['fuel', 'Posto'], ['repair', 'Oficina'], ['event', 'Eventos'], ['dest', 'Destino']]; // legenda curta
  box.innerHTML = '';
  for (const [kind, label] of items) {
    const sp = document.createElement('span'), c = document.createElement('canvas'); c.width = c.height = 36; const g = c.getContext('2d'); g.scale(2, 2);
    if (kind === 'you') { g.translate(9, 9); g.beginPath(); g.moveTo(7, 0); g.lineTo(-5, -5); g.lineTo(-2, 0); g.lineTo(-5, 5); g.closePath(); g.lineWidth = 2.4; g.strokeStyle = '#05070b'; g.lineJoin = 'round'; g.stroke(); g.fillStyle = '#fff'; g.fill(); }
    else if (kind === 'route') { g.lineCap = 'round'; g.strokeStyle = '#05070b'; g.lineWidth = 6; g.beginPath(); g.moveTo(3, 13); g.lineTo(15, 5); g.stroke(); g.strokeStyle = '#ffcc2e'; g.lineWidth = 3.5; g.stroke(); }
    else if (kind === 'dest') { g.translate(9, 16); g.scale(0.5, 0.5); g.fillStyle = '#ff3b4a'; g.strokeStyle = '#05070b'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-11, -13, -11, -28, 0, -28); g.bezierCurveTo(11, -28, 11, -13, 0, 0); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, -19, 4, 0, TAU); g.fill(); }
    else mapIcon(g, 9, 9, kind, 1.45);
    sp.appendChild(c); sp.appendChild(document.createTextNode(label)); box.appendChild(sp);
  }
  box.dataset.ok = '1';
}
const MC_ICO = (d) => `<svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${d}</g></svg>`;
const MAP_CTRLS = '<button class="mc-b mc-exp" data-act2="map-full" title="Abrir o mapa em tela cheia">' + MC_ICO('<path d="M14 5h5v5M10 19H5v-5M19 5l-6 6M5 19l6-6"/>') + '</button>' +
  '<button class="mc-b mc-eu" data-mz="me" title="Centralizar em você">' + MC_ICO('<circle cx="12" cy="12" r="6"/><path d="M12 2.5V6M12 18v3.5M2.5 12H6M18 12h3.5"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/>') + '</button>' +
  '<div class="mc-z"><button data-mz="in" title="Aproximar">' + MC_ICO('<path d="M12 5.5v13M5.5 12h13"/>') + '</button><button data-mz="out" title="Afastar">' + MC_ICO('<path d="M5.5 12h13"/>') + '</button></div>';
function mapCtrl(v, k) { if (k === 'in') v.zoomBy(1.5); else if (k === 'out') v.zoomBy(1 / 1.5); else v.center(); AudioSys.tone(1100, 0.03, 'sine', 0.04, 'ui'); }
const MapState = { full: { cx: 0, cy: 0, z: 0, follow: true }, phone: { cx: 0, cy: 0, z: 0.055, follow: true } };
const bigCanvas = document.getElementById('bigmap');
let bigMap = null, phoneMap = null;
function drawBigMap() {
  if (!bigMap) bigMap = new MapView(bigCanvas, MapState.full);
  buildMapLegend();
  { const el = document.getElementById('map-region'); if (el && player) el.textContent = (REGIONS[regionKeyAt(player.x, player.y)] || {}).name || ''; }
  if (Screens.current === 'screen-map') bigMap.draw();
  if (phoneMap && Screens.current === 'screen-phone') phoneMap.draw();
}

/* ---------- velocímetro ---------- */
const spCanvas = document.getElementById('speedo'), spx = spCanvas.getContext('2d');
let SPEEDO_KEY = '';
function drawSpeedo() {
  if (!player) return;
  // só redesenha quando muda alguma coisa que aparece (parado, não gasta nada)
  const chave = Math.round(player.speed * 0.3) + '|' + Math.round(player.rpm / 60) + '|' + player.gear + '|' + (player.speed < 4 && !key.up()) + '|' + !!player.highBeam + '|' + spCanvas.width;
  if (chave === SPEEDO_KEY) return; SPEEDO_KEY = chave;
  const W = spCanvas.width, H = spCanvas.height, k = W / 220;
  spx.setTransform(1, 0, 0, 1, 0, 0); spx.clearRect(0, 0, W, H);
  spx.scale(k, k);
  const cx = 110, cy = 84, R = 72;
  const kmh = player.speed * 0.3;
  const a0 = Math.PI * 0.8, a1 = Math.PI * 2.2;
  const maxK = 240;
  spx.lineCap = 'round';
  spx.strokeStyle = 'rgba(255,255,255,0.08)'; spx.lineWidth = 9;
  spx.beginPath(); spx.arc(cx, cy, R, a0, a1); spx.stroke();
  const f = clamp(kmh / maxK, 0, 1);
  const gr = spx.createLinearGradient(30, 0, 190, 0); gr.addColorStop(0, '#22d17a'); gr.addColorStop(0.55, '#ffcc2e'); gr.addColorStop(1, '#ff4a3a');
  spx.strokeStyle = gr; spx.lineWidth = 9;
  if (f > 0.002) { spx.beginPath(); spx.arc(cx, cy, R, a0, a0 + (a1 - a0) * f); spx.stroke(); }
  spx.lineCap = 'butt';
  for (const big of [true, false]) { // risquinhos grandes e pequenos: uma pincelada cada grupo
    spx.strokeStyle = big ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.25)'; spx.lineWidth = big ? 2 : 1;
    spx.beginPath();
    for (let v = 0; v <= maxK; v += 20) {
      if ((v % 40 === 0) !== big) continue;
      const a = a0 + (a1 - a0) * v / maxK;
      spx.moveTo(cx + Math.cos(a) * (R - 12), cy + Math.sin(a) * (R - 12)); spx.lineTo(cx + Math.cos(a) * (R - (big ? 20 : 16)), cy + Math.sin(a) * (R - (big ? 20 : 16)));
    }
    spx.stroke();
  }
  const rf = clamp((player.rpm - 600) / 6400, 0, 1);
  spx.strokeStyle = rf > 0.85 ? '#ff5f7a' : 'rgba(255,255,255,0.45)'; spx.lineWidth = 3;
  spx.beginPath(); spx.arc(cx, cy, R - 30, a0 + 0.5, a0 + 0.5 + (a1 - a0 - 1) * rf); spx.stroke();
  spx.fillStyle = '#ffffff'; spx.textAlign = 'center'; spx.textBaseline = 'middle';
  spx.font = '48px "BRND Anton", Impact, sans-serif'; spx.fillStyle = '#05070b'; spx.fillText(Math.round(kmh), cx + 2, cy - 3); spx.fillStyle = '#ffffff'; spx.fillText(Math.round(kmh), cx, cy - 5);
  spx.font = '700 12px "BRND Cond", Arial'; spx.fillStyle = 'rgba(255,255,255,0.6)'; spx.fillText('KM/H', cx, cy + 19);
  const gear = player.gear === -1 ? 'R' : player.speed < 4 && !key.up() ? 'N' : String(player.gear);
  spx.font = '22px "BRND Anton", Impact, sans-serif'; spx.fillStyle = gear === 'R' ? '#ff5f7a' : '#ffcc2e'; spx.fillText(gear, cx, cy + 43);
  spx.font = '700 10px "BRND Cond", Arial'; spx.fillStyle = 'rgba(255,255,255,0.45)'; spx.fillText('MARCHA', cx, cy + 60);
  if (player.highBeam) { spx.fillStyle = '#59e0ff'; spx.font = '800 12px "BRND Cond", Arial'; spx.fillText('FAROL ALTO', cx, 12); }
}
