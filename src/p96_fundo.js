/* ============================ FUNDO DA ÁGUA: REFRAÇÃO E CÁUSTICA ============================ */
// Refração: a luz entorta ao sair da água; por isso o azulejo da piscina e a areia do raso balançam com as ondinhas.
// Cáustica: cada ondinha é uma lente, que junta a luz do sol em fios claros no fundo. Tudo preso ao mapa; ajustes nos blocos 30 e 31 do p0_ajustes.js.
const Fundo = { q: [], qf: -1 };
Fundo.refrata = () => AJUSTE.refracao.ligado && Settings.quality !== 'baixa';
Fundo.clareia = () => AJUSTE.caustica.ligado && Settings.quality !== 'baixa';
Fundo.luz = () => (Fundo.clareia() ? Dia.sol * Dia.comSol() * lerp(1, 0.55, Dia.dourada()) : 0); // sol baixo entra de lado: desenho mais fraco
/* ---------- o que existe no fundo (pintado uma vez, junto com o chão) ---------- */
Fundo.piscina = function (g, x0, y0, x1, y1) {
  if (!AJUSTE.refracao.ligado) return false; const w = x1 - x0, h = y1 - y0;
  g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
  for (let x = x0, i = 0; x < x1; x += 4, i++) for (let y = y0, j = 0; y < y1; y += 4, j++) { const k = hash2(x0 + i * 7, y0 + j * 13); if (k < 0.4) continue; g.fillStyle = k > 0.8 ? 'rgba(190,240,250,0.13)' : k > 0.6 ? 'rgba(10,80,120,0.12)' : 'rgba(120,215,235,0.1)'; g.fillRect(x, y, 4, 4); }
  g.strokeStyle = 'rgba(225,248,252,0.3)'; g.lineWidth = 0.35; g.beginPath(); for (let x = x0 + 4; x < x1; x += 4) { g.moveTo(x, y0); g.lineTo(x, y1); } for (let y = y0 + 4; y < y1; y += 4) { g.moveTo(x0, y); g.lineTo(x1, y); } g.stroke();
  g.fillStyle = 'rgba(14,70,120,0.5)'; if (w > h) { const n = Math.max(1, Math.round(h / 22)); for (let i = 0; i < n; i++) g.fillRect(x0 + 7, y0 + h * (i + 0.5) / n - 0.9, w - 14, 1.8); } else { const n = Math.max(1, Math.round(w / 22)); for (let i = 0; i < n; i++) g.fillRect(x0 + w * (i + 0.5) / n - 0.9, y0 + 7, 1.8, h - 14); } // faixa do fundo
  const so = g.createLinearGradient(0, y0, 0, y0 + 6); so.addColorStop(0, 'rgba(5,45,75,0.45)'); so.addColorStop(1, 'rgba(5,45,75,0)'); g.fillStyle = so; g.fillRect(x0, y0, w, 6); // parede
  const sl = g.createLinearGradient(x0, 0, x0 + 5, 0); sl.addColorStop(0, 'rgba(5,45,75,0.35)'); sl.addColorStop(1, 'rgba(5,45,75,0)'); g.fillStyle = sl; g.fillRect(x0, y0, 5, h);
  g.fillStyle = 'rgba(235,250,252,0.55)'; for (let i = 0; i < 3; i++) g.fillRect(x1 - 4.5 - i * 3, y1 - 13, 1.1, 10); // escadinha
  g.restore(); return true;
};
Fundo.mar = function (g, x0, x1) { // areia clara, marolas de areia, conchas, pedras e algas; some no fundo e no porto
  if (!AJUSTE.refracao.ligado || x0 >= 7860) return; const R = AJUSTE.refracao.raso, Y = SEA_Y, xa = x0, xb = Math.min(x1, 7800);
  const d = g.createLinearGradient(0, Y, 0, Y + R); d.addColorStop(0, 'rgba(176,204,172,0.85)'); d.addColorStop(0.28, 'rgba(112,184,178,0.66)'); d.addColorStop(0.62, 'rgba(56,138,156,0.4)'); d.addColorStop(1, 'rgba(40,108,142,0)'); g.fillStyle = d; g.fillRect(xa, Y, xb - xa, R);
  g.lineCap = 'round'; for (let y = Y + 9, i = 0; y < Y + R * 0.8; y += 5.5, i++) { const a = 1 - (y - Y) / (R * 0.8); g.strokeStyle = i & 1 ? `rgba(236,232,196,${(0.24 * a).toFixed(3)})` : `rgba(52,98,98,${(0.2 * a).toFixed(3)})`; g.lineWidth = 1.5; g.beginPath(); for (let x = Math.floor(xa / 8) * 8 - 8; x <= xb + 8; x += 8) { const yy = y + Math.sin(x * 0.045 + i * 1.3) * 1.8 + Math.sin(x * 0.013 + i) * 3; x < xa ? g.moveTo(x, yy) : g.lineTo(x, yy); } g.stroke(); }
  for (let i = Math.floor((xa - 20) / 9); i * 9 < xb + 20; i++) { const s = hash2(i, 961); if (s > 0.55) continue; const x = i * 9 + hash2(i, 962) * 8, p = hash2(i, 963), y = Y + 14 + p * R * 0.72, a = 1 - p * 0.75, r = 1 + hash2(i, 964) * 2.6; g.globalAlpha = a;
    if (s < 0.3) { g.fillStyle = 'rgba(40,62,62,0.5)'; g.beginPath(); g.ellipse(x + 0.8, y + 1, r * 1.15, r * 0.85, s * 9, 0, TAU); g.fill(); g.fillStyle = s < 0.15 ? '#7d8a7e' : '#a39a80'; g.beginPath(); g.ellipse(x, y, r, r * 0.75, s * 9, 0, TAU); g.fill(); }
    else if (s < 0.4) { g.fillStyle = '#efe6d2'; g.beginPath(); g.arc(x, y, 1.1, 0, TAU); g.fill(); }
    else if (p > 0.3) { g.strokeStyle = 'rgba(30,84,62,0.6)'; g.lineWidth = 1; g.beginPath(); for (let k = 0; k < 6; k++) { const q = hash2(i * 6 + k, 965) * TAU, L = 3 + hash2(i * 6 + k, 966) * 4; g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(q) * L * 0.6 + 1.5, y + Math.sin(q) * L * 0.6, x + Math.cos(q) * L, y + Math.sin(q) * L); } g.stroke(); } }
  g.globalAlpha = 1; VidaMar.fundo(g, xa, xb); // pedras, corais, ouriços e estrelas
};
/* ---------- a conta da cáustica ---------- */
// Cada ondinha vira um centro que passeia devagar; a luz se junta nas divisas entre vizinhos, formando a rede de fios claros do fundo de piscina.
// Duas redes de tamanhos diferentes se cruzam. Os passeios dão voltas inteiras, então o desenho emenda nas bordas e no tempo sem aparecer a costura.
Fundo.CICLO = 18; Fundo.QD = 48; Fundo.PX = 176; // segundos até repetir, quadros, pontos
Fundo.centros = function (n, s, t) { // onde está cada centro neste instante (com uma volta a mais em cada lado)
  const C = new Float32Array((n + 2) * (n + 2) * 2); for (let j = -1; j <= n; j++) for (let i = -1; i <= n; i++) { const u = (i + n) % n, v = (j + n) % n, h = hash2(u + s, v + s * 3), k = hash2(u + s * 5, v + s * 7), w = ((h > 0.5 ? 1 : -1) * (1 + Math.floor(k * 3)) * t + k) * TAU, r = 0.36 * (0.5 + h / 2), q = ((j + 1) * (n + 2) + i + 1) * 2; C[q] = i + 0.5 + Math.cos(w) * r + (k - 0.5) * 0.25; C[q + 1] = j + 0.5 + Math.sin(w) * r + (h - 0.5) * 0.25; } return C;
};
Fundo.rede = function (C, n, x, y) { // x, y em casas da rede (n casas até repetir)
  const cx = Math.floor(x), cy = Math.floor(y); let a = 99, b = 99; for (let j = 0; j < 3; j++) for (let i = 0, q = ((cy + j) * (n + 2) + cx) * 2; i < 3; i++, q += 2) { const u = C[q] - x, v = C[q + 1] - y, d = u * u + v * v; if (d < a) { b = a; a = d; } else if (d < b) b = d; }
  return Math.exp((Math.sqrt(a) - Math.sqrt(b)) * 7) * Math.min(1, a * 2.1);
};
Fundo.quadro = function (n) { // um quadro pronto (jeito sem placa de vídeo)
  const C = this.cq || (this.cq = []); if (C[n]) return C[n]; const N = this.PX, c = makeCanvas(N, N), g = c.getContext('2d'), im = g.createImageData(N, N), d = im.data, t = n / this.QD, A = this.centros(7, 11, t), B = this.centros(5, 37, t);
  for (let y = 0, q = 0; y < N; y++) for (let x = 0; x < N; x++, q += 4) { d[q] = 214; d[q + 1] = 255; d[q + 2] = 236; d[q + 3] = 255 * clamp(this.rede(A, 7, x / N * 7, y / N * 7) * 0.85 + this.rede(B, 5, x / N * 5, y / N * 5) * 0.5, 0, 1); }
  g.putImageData(im, 0, 0); return (C[n] = c);
};
/* ---------- placa de vídeo ---------- */
const GL_FUNDO = GL_MAPA + GL_RUIDO + `in vec2 uv; out vec4 o; uniform sampler2D uChao,uTipo; uniform vec4 uP[12],uR,uC; uniform float uT; // uR = entorta piscina, mar, raso, ligado; uC = cáustica piscina, mar, rio, tamanho
vec2 inc(vec2 w){ vec2 q=w+(vec2(ru(w*.05),ru(w*.05+40.))-.5)*16.; return vec2(cos(q.x*.31+uT*1.7)*.5+cos(q.x*.17-q.y*.23+uT*1.2)*.4,cos(q.y*.29-uT*1.5)*.5+cos(q.y*.19+q.x*.21-uT*1.35)*.4)+(vec2(ru(w*.35+uT*.8),ru(w*.35+70.-uT*.7))-.5)*.7; }
float rede(vec2 p,float n,float s,float t){ vec2 c=floor(p); float a=9.,b=9.; for(int j=-1;j<2;j++) for(int i=-1;i<2;i++){ vec2 k=c+vec2(i,j),m=mod(k,n); float h=hs(m+s),q=hs(m.yx*1.7+s*3.1),w=((h>.5?1.:-1.)*(1.+floor(q*3.))*t+q)*6.2831853,d=length(k+.5+vec2(cos(w),sin(w))*.36*(.5+h*.5)+(vec2(q,h)-.5)*.25-p); if(d<a){ b=a; a=d; } else b=min(b,d); } return exp((a-b)*7.)*min(1.,a*a*2.1); }
float caus(vec2 w){ vec2 p=w/uC.w; float t=fract(uT/${Fundo.CICLO}.); return min(1.,rede(p*7.,7.,11.,t)*.85+rede(p*5.,5.,37.,t)*.5); }
float pisc(vec2 w){ float m=0.; for(int i=0;i<12;i++){ if(uP[i].z<=uP[i].x) break; vec2 q=min(w-uP[i].xy,uP[i].zw-w); m=max(m,clamp(min(q.x,q.y)*2.,0.,1.)); } return m; }
bool agua(vec2 w){ return int(texture(uTipo,w/vec2(${WORLD_W}.,${WORLD_H}.)).r*255.+.5)==4; }
float beira(vec2 w){ return w.y-${SEA_Y}.-4.-sin(w.x*.02)*4.-sin(w.x*.053)*2.; } // distância da beira do mar
void main(){ vec2 w=mundo(uv); float P=pisc(w),b=beira(w),M=0.,Rr=0.; if(P<=0.){ if(!agua(w)){ o=vec4(0.); return; } if(w.y>${SEA_Y}.-2.) M=smoothstep(0.,7.,b)*(1.-smoothstep(7700.,7800.,w.x)); else { float r=135.+sin(w.y*.0021+.5)*22.-abs(w.x-(5450.+sin(w.y*.00105)*140.+sin(w.y*.0029+1.3)*45.)); Rr=smoothstep(2.,10.,r)*(1.-smoothstep(14.,52.,r)); } }
  float raso=M*(1.-smoothstep(uR.z*.35,uR.z,b)); if(P+raso+Rr<=.002){ o=vec4(0.); return; }
  vec2 n=inc(w),k=w+n*(P*uR.x+raso*uR.y)*uR.w; if(P>0.?pisc(k)<.9:beira(k)<1.) k=w; // não puxa a borda nem a areia seca para dentro da água
  float a=uR.w*max(P,raso); vec3 c=texture(uChao,vec2((k.x-uV.x)/(uV.z-uV.x),1.-(k.y-uV.y)/(uV.w-uV.y))).rgb;
  vec2 q=k+(vec2(ru(w*.016),ru(w*.016+90.))-.5)*34.*(1.-P); float fo=P*uC.x+M*(1.-smoothstep(uR.z*.2,uR.z*.95,b))*uC.y+Rr*uC.z, L=fo>.002?caus(q)*fo:0.; if(P<=0.) L*=.55+.9*ru(w*.03+uT*.04);
  o=vec4(c*a+vec3(.84,1.,.92)*L*(1.-c*.45),a); }`;
Gpu.EXTRA.push(['fundo', GL_TELA, GL_FUNDO]);
Fundo.naTela = function (v) { if (this.qf !== frameNo) { this.qf = frameNo; this.q = PISCINAS.filter((p) => p.x1 > v.x0 && p.x0 < v.x1 && p.y1 > v.y0 && p.y0 < v.y1).slice(0, 12); } return this.q; };
Fundo.placa = function (ctx, view, P, luz) {
  const g = Gpu.gl, A = AJUSTE.caustica, R = AJUSTE.refracao, r = new Float32Array(48); P.forEach((p, i) => r.set([p.x0, p.y0, p.x1, p.y1], i * 4)); const t = Gpu.sobe('agua', canvas);
  Gpu.vai(); Gpu.usa('fundo', GL_TELA, GL_FUNDO); Gpu.u({ ...Gpu.comum, uChao: t, uTipo: Gpu.tipo, uP: r, uR: [R.piscina, R.mar, R.raso, this.refrata() ? 1 : 0], uC: [A.piscina * luz, A.mar * luz, A.rio * luz, A.tamanho], uT: Game.time * A.ritmo }); Gpu.cheia(); Gpu.cola(ctx);
};
/* ---------- sem placa: o pedaço de água é redesenhado em tirinhas que vão e voltam, e a cáustica é um desenho pronto ---------- */
Fundo.tiras = function (ctx, view, x0, y0, x1, y1, f) {
  x0 = Math.max(x0, view.x0); x1 = Math.min(x1, view.x1); const Y0 = y0; y0 = Math.max(y0, view.y0); y1 = Math.min(y1, view.y1); if (x1 - x0 < 3 || y1 - y0 < 2) return;
  const zx = canvas.width / (view.x1 - view.x0), zy = canvas.height / (view.y1 - view.y0), sx = Math.floor((x0 - view.x0) * zx), sy = Math.floor((y0 - view.y0) * zy), w = Math.min(canvas.width - sx, Math.ceil((x1 - x0) * zx)), h = Math.min(canvas.height - sy, Math.ceil((y1 - y0) * zy)); if (w < 2 || h < 2) return;
  const c = this.cv || (this.cv = makeCanvas(w, h)); if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); } const g = c.getContext('2d'); g.globalCompositeOperation = 'copy'; g.drawImage(canvas, sx, sy, w, h, 0, 0, w, h); g.globalCompositeOperation = 'source-over';
  const T = Game.time * AJUSTE.caustica.ritmo, p = Math.max(2, Math.round(zy * 1.2)); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (let y = 0; y < h; y += p) { const my = view.y0 + (sy + y) / zy, d = (Math.sin(my * 0.31 + T * 1.7) * 0.6 + Math.sin(my * 0.17 - T * 1.2) * 0.4) * f(my - Y0) * zx, hh = Math.min(p, h - y); ctx.drawImage(c, 0, y, w, hh, sx + d, sy + y, w, hh); }
  ctx.restore();
};
Fundo.pinta = function (ctx, x0, y0, x1, y1, a) { // cáustica: mistura dois quadros vizinhos
  if (a < 0.01) return; const A = AJUSTE.caustica, u = ((Game.time * A.ritmo / this.CICLO) % 1 + 1) % 1 * this.QD, i = Math.floor(u), q = u - i, s = A.tamanho / this.PX; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.scale(s, s);
  for (const [n, k] of [[i, 1 - q], [(i + 1) % this.QD, q]]) { const c = this.quadro(n); ctx.globalAlpha = Math.min(1, a * k); ctx.fillStyle = c._p || (c._p = ctx.createPattern(c, 'repeat')); ctx.fillRect(x0 / s, y0 / s, (x1 - x0) / s, (y1 - y0) / s); } ctx.restore();
};
Fundo.desenha = function (ctx, view) {
  const re = this.refrata(), luz = this.luz(); if (!re && luz < 0.01) return; const P = this.naTela(view), mar = view.y1 > SEA_Y && view.x0 < 7800; if (!P.length && !mar && !Ondas.temAgua(view)) return;
  if (Gpu.on('fundo') && Gpu.quadro(view)) { try { return this.placa(ctx, view, P, luz); } catch (e) { Gpu.cai(e); } }
  const A = AJUSTE.caustica, R = AJUSTE.refracao;
  // piscina na sombra do prédio: quase sem desenho
  for (const p of P) { ctx.save(); ctx.beginPath(); ctx.rect(p.x0, p.y0, p.x1 - p.x0, p.y1 - p.y0); ctx.clip(); if (re) this.tiras(ctx, view, p.x0, p.y0, p.x1, p.y1, (d) => R.piscina * 0.8 * Math.min(1, d / 4, (p.y1 - p.y0 - d) / 4)); this.pinta(ctx, p.x0, p.y0, p.x1, p.y1, A.piscina * luz * (luz > 0.01 ? lerp(0.3, 1, Contorno.noSol((p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2)) : 0)); ctx.restore(); }
  if (mar) { const x0 = Math.max(0, view.x0), x1 = Math.min(7800, view.x1), y0 = SEA_Y + 2, y1 = Math.min(WORLD_H, SEA_Y + R.raso); if (x1 > x0) { ctx.save(); ctx.beginPath(); ctx.moveTo(x0, y1); for (let x = x0; x <= x1 + 8; x += 8) ctx.lineTo(Math.min(x, x1), SEA_Y + 6 + Math.sin(x * 0.02) * 4 + Math.sin(x * 0.053) * 2); ctx.lineTo(x1, y1); ctx.closePath(); ctx.clip();
    if (re) this.tiras(ctx, view, x0, y0, x1, y1, (d) => R.mar * 0.7 * clamp(d / 12, 0, 1) * clamp(1.15 - d / R.raso, 0, 1)); for (let y = y0; y < y1; y += 8) this.pinta(ctx, x0, y, x1, Math.min(y1, y + 8), A.mar * luz * 0.8 * clamp((y - y0) / 14, 0.15, 1) * clamp(1.05 - (y - y0) / (R.raso * 0.85), 0, 1)); ctx.restore(); } }
};
{ const f = Agua.desenhaChao; Agua.desenhaChao = function (ctx, view) { Fundo.desenha(ctx, view); f.call(this, ctx, view); }; } // primeiro o fundo, depois as ondas por cima
