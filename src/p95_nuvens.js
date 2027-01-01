/* ============================ AR, NUVENS E ÁGUA DE VERDADE ============================ */
// Quatro coisas que o céu e a água fazem: a cor do céu pela física do ar (Ar), a sombra das nuvens passando na cidade (Nuvens),
// o espelho da água que muda com o ângulo (Fres) e as ondas de Gerstner (Ondas). Tudo preso ao mapa; valores nos blocos 25 a 28 do p0_ajustes.js.

/* ---------- espalhamento atmosférico ---------- */
// O azul do céu e o dourado da tarde saem da conta do ar: moléculas espalham mais o azul (Rayleigh), poeira e umidade espalham para a frente (Mie).
// Com o sol baixo a luz atravessa muito mais ar, perde o azul e chega dourada. Feito numa tabela pequena, refeita conforme a hora.
const Ar = { NZ: 24, NA: 17, tab: null, key: null, sol: [1, 1, 1], alto: [0.2, 0.44, 1], beira: [1, 0.9, 0.8] };
Ar.on = () => AJUSTE.ar.ligado && Settings.quality !== 'baixa';
const AR_R = [0.0058, 0.0135, 0.0331], AR_O = [0.00065, 0.00188, 0.00008]; // por km: moléculas e ozônio
Ar.altura = function (h) { const s = Math.sin(Math.PI * (h - 6) / 12); return s * (s > 0 ? 78 : 35) * Math.PI / 180; }; // altura do sol (18h = no horizonte)
Ar.caminho = (sen) => { const g = clamp(90 - Math.asin(clamp(sen, -1, 1)) * 180 / Math.PI, 0, 92); return 1 / (Math.cos(g * Math.PI / 180) + 0.50572 * Math.pow(96.07995 - g, -1.6364)); }; // quantas atmosferas a luz atravessa
Ar.passa = function (sen, alt, out) { // o que sobra da luz do sol na altura "alt" (km)
  const m = this.caminho(sen), mie = 0.0044 * AJUSTE.ar.nevoa, a = 8 * Math.exp(-alt / 8) * m, b = 1.2 * Math.exp(-alt / 1.2) * m * mie, z = 8 * m;
  for (let k = 0; k < 3; k++) out[k] = Math.exp(-(a * AR_R[k] + b + z * AR_O[k])); return out;
};
const _arT = [0, 0, 0];
Ar.olha = function (z, cs, sen, out) { // luz espalhada numa direção: z = altura do olhar, cs = cosseno do ângulo até o sol
  const R = 6371, topo = 60, D = Math.min(600, -R * z + Math.sqrt(R * R * z * z + 2 * R * topo + topo * topo)), n = 10, mie = 0.0044 * AJUSTE.ar.nevoa, pr = 0.0597 * (1 + cs * cs), g = 0.76, pm = 0.1194 * (1 - g * g) * (1 + cs * cs) / ((2 + g * g) * Math.pow(1 + g * g - 2 * g * cs, 1.5));
  out[0] = out[1] = out[2] = 0; let t0 = 0, dr = 0, dm = 0;
  for (let i = 0; i < n; i++) { const t1 = D * Math.pow((i + 1) / n, 2), dt = t1 - t0, t = (t0 + t1) / 2, h = Math.sqrt(R * R + t * t + 2 * R * t * z) - R, r = Math.exp(-h / 8) * dt, m = Math.exp(-h / 1.2) * dt; t0 = t1;
    this.passa(sen, h, _arT); for (let k = 0; k < 3; k++) out[k] += _arT[k] * Math.exp(-(AR_R[k] * (dr + r / 2) + mie * 1.1 * (dm + m / 2))) * (AR_R[k] * pr * r + mie * pm * m); dr += r; dm += m; }
  for (let k = 0; k < 3; k++) out[k] = out[k] + 0.045 * AR_R[k] / AR_R[2] * Math.max(0, out[2]) ; // um pouco de luz que bate duas vezes
  return out;
};
Ar.calc = function () { // refaz a tabela quando a hora anda (meio minuto do jogo)
  const k = Math.round(Dia.hora() * 120) + '|' + AJUSTE.ar.nevoa; if (k === this.key) return; this.key = k;
  const T = this.tab || (this.tab = new Float32Array(this.NZ * this.NA * 3)), sen = Math.sin(this.altura(Dia.hora())), cS = Math.sqrt(1 - sen * sen), o = [0, 0, 0]; let soma = 0, peso = 0; const A = [0, 0, 0], B = [0, 0, 0]; let pa = 0, pb = 0;
  for (let j = 0, q = 0; j < this.NZ; j++) { const z = Math.sin((j + 0.5) / this.NZ * Math.PI / 2), c = Math.sqrt(1 - z * z);
    for (let i = 0; i < this.NA; i++, q += 3) { this.olha(z, clamp(z * sen + c * cS * Math.cos(i / (this.NA - 1) * Math.PI), -1, 1), sen, o); o[1] = Math.min(o[1], (o[0] + o[2]) * 0.5); for (let m = 0; m < 3; m++) { T[q + m] = o[m]; if (z > 0.5) A[m] += o[m]; else if (z < 0.35) B[m] += o[m]; } if (z > 0.5) pa++; else if (z < 0.35) pb++; soma += Math.min(1, o[0] * 0.3 + o[1] * 0.59 + o[2] * 0.11) * c; peso += c; } }
  const gan = 0.66 / Math.max(1e-6, soma / peso); for (let i = 0; i < T.length; i++) T[i] = 1.25 * (1 - Math.exp(-T[i] * gan * 1.25)); // o olho se acostuma: a claridade continua a da hora, a cor é a da física
  const um = (v) => { const m = Math.max(...v, 1e-9); return v.map((q) => q / m); }; this.alto = um(A.map((v) => v / pa)); this.beira = um(B.map((v) => v / pb)); this.passa(Math.max(sen, 0.02), 0, o); this.sol = um(o);
};
Ar.le = function (x, y, z, E, out) { // cor do céu (sem nuvem) numa direção
  const H = Math.hypot(x, y) || 1e-6, S = Math.hypot(E.sx, E.sy) || 1e-6, az = Math.acos(clamp((x * E.sx + y * E.sy) / H / S, -1, 1)) / Math.PI * (this.NA - 1), el = clamp(Math.asin(clamp(z, 0, 1)) / (Math.PI / 2) * this.NZ - 0.5, 0, this.NZ - 1.001), i = Math.min(this.NA - 2, az | 0), j = el | 0, u = az - i, v = el - j, T = this.tab, q = (j * this.NA + i) * 3, w = this.NA * 3;
  for (let k = 0; k < 3; k++) out[k] = lerp(lerp(T[q + k], T[q + 3 + k], u), lerp(T[q + w + k], T[q + w + 3 + k], u), v);
};
// cores de mão (escolhidas para o jogo) puxadas para a cor da física
Ar.puxa = function (cor, fis, k) { if (!this.on()) return cor; this.calc(); const m = Math.max(...cor), f = this[fis]; return cor.map((v, i) => lerp(v, f[i] * m, k)); };

/* ---------- sombra das nuvens ---------- */
// As mesmas nuvens que a lataria e as poças refletem fazem sombra na cidade: manchas grandes, de beira macia, andando devagar com o vento.
// Ficam presas ao mapa (não andam com a câmera). Nenhuma nuvem passa na frente da câmera: taparia a rua.
const Nuvens = { N: 512, F: null, key: null, feita: -1 };
Nuvens.on = () => AJUSTE.nuvens.ligado && Settings.quality !== 'baixa';
Nuvens.campo = function () { return this.F || (this.F = Proc.ruido(this.N, 6, 4, 88)); };
Nuvens.cobre = () => lerp(0.03, -0.15, hash2(Profile.dia === undefined ? 5 : Profile.dia | 0, 51)) - (AJUSTE.nuvens.quantas - 1) * 0.25; // uns dias mais abertos, outros com mais nuvem
Nuvens.vento = function () { const V = AJUSTE.nuvens.vento; return [Game.time * V[0], Game.time * V[1]]; };
Nuvens.forca = () => (Nuvens.on() ? AJUSTE.nuvens.sombra * Dia.sol * Dia.comSol() : 0); // chovendo, o céu inteiro já está fechado
Nuvens.em = function (x, y) { // 0 = no sol, 1 = embaixo da nuvem
  const F = this.campo(), N = this.N, V = this.vento(), T = AJUSTE.nuvens.tamanho, u = ((x - V[0]) / T * N | 0) & (N - 1), v = ((y - V[1]) / T * N | 0) & (N - 1), c = this.cobre(); return suave(c, c + AJUSTE.nuvens.beira, F[v * N + u]);
};
Nuvens.tela = function () { // o desenho das sombras (cor que multiplica), refeito só quando vira o dia
  const A = AJUSTE.nuvens, c = this.cobre(), k = [c.toFixed(3), A.beira, A.cor].join(); if (k === this.key) return this.cv; this.key = k; this.vez = (this.vez || 0) + 1;
  const F = this.campo(), N = this.N, cv = this.cv || (this.cv = makeCanvas(N, N)), g = cv.getContext('2d'), im = g.createImageData(N, N), d = im.data;
  for (let i = 0, q = 0; i < F.length; i++, q += 4) { const s = suave(c, c + A.beira, F[i]); for (let m = 0; m < 3; m++) d[q + m] = lerp(255, A.cor[m], s); d[q + 3] = 255; } g.putImageData(im, 0, 0); this.pat = null; return cv;
};
Nuvens.desenha = function (ctx, view) { // sem placa de vídeo (com ela, a conta vai junto com a sombra dos prédios: ver Gpu.sombra)
  const f = this.forca(); if (f < 0.01 || this.feita === frameNo) return; const cv = this.tela(), T = AJUSTE.nuvens.tamanho, s = T / this.N, V = this.vento(), p = this.pat || (this.pat = ctx.createPattern(cv, 'repeat')), ox = V[0] % T, oy = V[1] % T;
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = f; ctx.fillStyle = p; ctx.translate(ox, oy); ctx.scale(s, s); ctx.fillRect((view.x0 - ox) / s, (view.y0 - oy) / s, (view.x1 - view.x0) / s, (view.y1 - view.y0) / s); ctx.restore();
};
Nuvens.textura = function (g) { const c = this.tela(); if (this.texV !== this.vez || this.texG !== g) { this.texV = this.vez; this.t = Gpu.tex({ t: this.texG === g ? this.t : null, fonte: c, rep: 1 }); this.texG = g; } return this.t; };

/* ---------- Fresnel: quanto mais de lado se olha, mais a água espelha ---------- */
// De cima a água deixa ver o fundo; para as beiras da tela (e na encosta da onda virada para longe) vira espelho. A vista é de cima,
// então o ângulo é aumentado (fresnel.angulo) para o efeito aparecer sem exagero.
const Fres = {};
Fres.conta = function (dx, dy) { const A = AJUSTE.fresnel; if (!A.ligado) return 1; const t = Math.min(1.45, Math.atan(Math.hypot(dx, dy) * PAR) * A.angulo); return A.meio + (A.beira - A.meio) * Math.min(1, Math.pow(1 - Math.cos(t), 5) * 2.4); };
Fres.k = (x, y) => Fres.conta(x - Cam.x, y - Cam.y);
const GL_FRES = `uniform vec4 uFr; float espelha(vec2 d,vec2 n){ if(uFr.w<.5) return 1.; float t=min(1.45,atan(length(d)*PAR)*uFr.z); vec3 v=vec3(d/max(length(d),1e-3)*sin(t),cos(t)); float c=clamp(dot(v,normalize(vec3(n,1.))),0.,1.); return mix(uFr.x,uFr.y,min(1.,pow(1.-c,5.)*2.4)); }`; // d = do ponto até a câmera

/* ---------- ondas de Gerstner ---------- */
// Na onda de verdade cada gota anda em círculo: a água se junta na crista (fina) e se espalha no vale (largo). A onda grande chega na praia
// no mesmo ritmo de antes (as cristas de Agua.mar são as dela); por cima correm três menores. No porto é mais mansa e no rio quase lisa.
const Ondas = { S: [[41, 0.35, 0.16], [23, -0.5, 0.14], [13, 0.9, 0.1]] }; // tamanho, lado para onde vira, força
Ondas.on = () => AJUSTE.ondas.ligado && Settings.quality !== 'baixa';
Ondas.fase = (x) => Game.time / 8 + Math.sin(x * 0.0021) * 0.35 + Math.sin(x * 0.0007 + 1.3) * 0.2; // a mesma de Agua.mar e Agua.pontaY
Ondas.tabela = function () { // inclinação e aperto da crista ao longo de uma onda
  const Q = AJUSTE.ondas.crista; if (this.q === Q) return this.T; this.q = Q; const T = this.T = new Float32Array(1024); for (let i = 0; i < 512; i++) { const f = i / 512 * TAU; let a = f; for (let k = 0; k < 30; k++) a = f + Q * Math.sin(a); T[i * 2] = -Math.sin(a) / (1 - Q * Math.cos(a)); T[i * 2 + 1] = Math.cos(a); } return T;
};
Ondas.forca = function (x, y) { // [onda grande, ondas menores] em cada água
  const A = AJUSTE.ondas; if (y >= SEA_Y - 2) { if (x > 8180 && x < 8790 && y > 8988 && y < 9172) return [0, 0]; const p = suave(7700, 7860, x), e = suave(2, 16, y - SEA_Y), d = 1 - suave(0, 320, y - WORLD_H); return [A.mar * lerp(1, A.porto, p) * e * d * (1 - 0.35 * suave(90, 220, y - SEA_Y)), A.mar * lerp(1, A.porto * 1.3, p) * e * d]; }
  const b = riverHW(y) - Math.abs(x - riverCX(y)); return b > 0 ? [0, A.rio * suave(0, 20, b)] : [0, A.rio * 0.5];
};
const GL_ONDA = `uniform vec4 uOn; uniform float uOT; uniform vec3 uOs[3]; uniform sampler2D uEs; uniform float uEl; // uOn = crista, mar, porto, rio
vec2 ger(float f,float Q){ float a=f; for(int i=0;i<6;i++) a=f+Q*sin(a); return vec2(-sin(a)/(1.-Q*cos(a)),cos(a)); }
vec2 forcaOnda(vec2 w){ const float SY=${SEA_Y}.; if(w.y>=SY-2.){ if(w.x>8180.&&w.x<8790.&&w.y>8988.&&w.y<9172.) return vec2(0.); float p=smoothstep(7700.,7860.,w.x),e=smoothstep(2.,16.,w.y-SY),d=1.-smoothstep(0.,320.,w.y-${WORLD_H}.); return vec2(uOn.y*mix(1.,uOn.z,p)*(1.-.35*smoothstep(90.,220.,w.y-SY)),uOn.y*mix(1.,uOn.z*1.3,p))*e*d; }
  float cx=5450.+sin(w.y*.00105)*140.+sin(w.y*.0029+1.3)*45.,b=135.+sin(w.y*.0021+.5)*22.-abs(w.x-cx); return b>0.?vec2(0.,uOn.w*smoothstep(0.,20.,b)):vec2(0.,uOn.w*.5); }
vec4 onda(vec2 w,vec2 F){ // inclinação (x, y), altura, aperto da crista
  vec2 n=vec2(0.); float h=0.,j=0.; if(F.x>.001){ float fs=uOT/8.+sin(w.x*.0021)*.35+sin(w.x*.0007+1.3)*.2,u=1.-(w.y-${SEA_Y}.-4.)/120.; vec2 g=ger((fs-.55*u)*3.*6.2831853,uOn.x); n+=vec2(.07*sin(w.x*.02),1.)*g.x*.3*F.x; h+=g.y*F.x; j+=smoothstep(.75,1.,g.y)*F.x; }
  vec2 tr=(vec2(ru(w*.021),ru(w*.021+33.))-.5)*38.; // entorta as ondas menores: sem isso formam um xadrez
  if(uEl>.5){ bool rio=w.y<${SEA_Y}.-2.; vec2 q=w+tr; if(rio) q.y=-q.y; vec4 A=texture(uEs,q/256.); vec2 m=mat2(.848,.53,-.53,.848)*q; vec4 B=texture(uEs,m/417.+.37); // o mesmo mar em dois tamanhos, um virado: não aparece repetição
    vec2 s=A.xy*.8+(B.xy*mat2(.848,.53,-.53,.848))*.62; if(rio) s.y=-s.y; float c=A.w*.8+B.w*.6; n+=s*(1.+.3*clamp(c,-1.5,2.))*F.y; h+=(A.z*.8+B.z*.62)*F.y; j+=smoothstep(1.5,3.,c)*F.y; }
  else for(int i=0;i<3;i++){ float k=6.2831853/uOs[i].x,a=uOs[i].y; vec2 d=vec2(sin(a),-cos(a)); if(w.y<${SEA_Y}.-2.) d=vec2(sin(a)*.8,cos(a)); float f=k*dot(w+tr*(1.-float(i)*.25)+vec2(sin(w.y*.021+float(i))*7.,sin(w.x*.017+float(i)*2.)*6.),d)-sqrt(98.*k)*.55*uOT; vec2 g=ger(f,uOn.x*.75); n+=d*g.x*uOs[i].z*F.y*1.4; h+=g.y*uOs[i].z*F.y; j+=smoothstep(.8,1.,g.y)*uOs[i].z*F.y; }
  return vec4(n,h,j); }`;
const GL_MAR = GL_MAPA + GL_RUIDO + GL_PBR + GL_LUZES + GL_FRES + GL_ONDA + `in vec2 uv; out vec4 o; uniform sampler2D uTipo; uniform vec4 uSol; uniform vec3 uCorSol; uniform vec3 uK; // espuma, brilho, noite
void main(){ vec2 w=mundo(uv); if(int(texture(uTipo,w/vec2(${WORLD_W}.,${WORLD_H}.)).r*255.+.5)!=4){ o=vec4(0.); return; } vec2 F=forcaOnda(w); F.y*=.55+.9*ru(w*.013+vec2(uOT*.05,0.)); if(F.x+F.y<.002){ o=vec4(0.); return; }
  vec4 W=onda(w,F); vec2 mi=vec2(ru(w*.3+uOT*.7)-ru(w*.3+7.-uOT*.6),ru(w*.34+31.+uOT*.5)-ru(w*.34+60.-uOT*.8))*.22*min(1.,F.y*.9+.12); vec3 n=normalize(vec3(-(W.xy+mi),1.)),v=normalize(vec3((uCam-w)*PAR,1.));
  float dia=uSol.a; vec3 L=normalize(vec3(uSol.xy*1.6,uSol.z)); float lado=dot(n.xy,L.xy); // encosta virada para o sol clareia, a outra escurece
  vec3 luz=difusa(vec3(0.,0.,1.)); vec3 cl=vec3(0.); float esc=0.; float rel=lado*(.35+.75*dia)+W.z*.05; cl+=max(rel,0.)*vec3(.34,.62,.66)*min(luz*1.1,vec3(1.)); esc+=clamp(-rel*.9,0.,.5);
  cl+=smoothstep(.35,1.,W.z)*vec3(.03,.16,.15)*min(luz,vec3(1.))*min(1.,F.x+F.y*.5); // luz atravessando a crista: verde-água
  vec3 d=reflect(-v,n); float e=espelha(uCam-w,-(W.xy+mi)*.6); vec3 cu=1.-exp(-ceu(vec3(d.xy*2.2,d.z),.35)*.9); float a=clamp((e-.5)*.45,0.,.3)*min(1.,F.x+F.y+.3); cl=cl*(1.-a)+cu*a*.85; esc=1.-(1.-esc)*(1.-a*.55); // o azul do fundo continua aparecendo (senão o céu dourado da tarde deixa o mar marrom)
  vec3 es=vec3(0.); if(dia>0.) es+=uCorSol*dia*ggx(normalize(vec3(n.xy*1.5,n.z)),v,normalize(vec3(uSol.xy,uSol.z)),.2)*.02*min(1.,F.x+F.y*.5+.12);
  for(int i=0;i<uN;i++){ vec2 q=uLp[i].xy-w; float dl=length(q),k=alcance(i,w,q,dl); if(k<=.003) continue; es+=uLc[i].rgb*k*ggx(n,v,normalize(vec3(q,uLp[i].z)),.24)*.05; }
  cl+=(1.-exp(-es*uK.y))*(1.-esc*.5); float fo=W.w*smoothstep(.42,.75,ru(w*.16+vec2(0.,uOT*.25))*.6+ru(w*.5)*.4)*uK.x; fo=clamp(fo,0.,.6); vec3 br=min(luz*1.3,vec3(.95)); cl=cl*(1.-fo)+br*fo; esc=1.-(1.-esc)*(1.-fo); // espuma só onde a crista aperta
  o=vec4(min(cl,vec3(1.)),clamp(esc,0.,1.)); }`;
Ondas.comum = function () { const A = AJUSTE.ondas, F = AJUSTE.fresnel; return { uOn: [A.crista, this.on() ? A.mar : 0, A.porto, this.on() ? A.rio : 0], uOT: Game.time, uOs: this.S.flat(), uEs: Espectro.textura(), uEl: Espectro.on() ? 1 : 0, uFr: [F.meio, F.beira, F.angulo, F.ligado ? 1 : 0] }; };
Ondas.placa = function (ctx, view) { Gpu.vai(); Gpu.usa('mar', GL_TELA, GL_MAR); Gpu.u({ ...Gpu.comum, ...this.comum(), uTipo: Gpu.tipo, uSol: Gpu.sol(), uCorSol: Gpu.corSol(), uK: [AJUSTE.ondas.espuma, AJUSTE.ondas.brilho, clamp(Cam.dark / 0.5, 0, 1)] }); Gpu.cheia(); Gpu.cola(ctx); return true; };
Ondas.temAgua = function (v) { if (v.y1 > SEA_Y - 4) return true; const y = (v.y0 + v.y1) / 2; return Math.abs(riverCX(y) - (v.x0 + v.x1) / 2) < (v.x1 - v.x0) / 2 + 210; };
Ondas.desenha = function (ctx, view) {
  if (!this.on() || !this.temAgua(view)) return; if (Gpu.on('ondas') && Gpu.quadro(view)) { try { return this.placa(ctx, view); } catch (e) { Gpu.cai(e); } }
  // sem a placa: a mesma conta numa tela pequena (um ponto a cada 4 passos do mapa, sempre nos mesmos lugares)
  const P = 4, y0 = Math.floor(view.y0 / P), y1 = Math.ceil(view.y1 / P); let x0 = Math.floor(view.x0 / P), x1 = Math.ceil(view.x1 / P); if (view.y1 < SEA_Y - 4) { const c = riverCX((view.y0 + view.y1) / 2); x0 = Math.max(x0, Math.floor((c - 240) / P)); x1 = Math.min(x1, Math.ceil((c + 240) / P)); } const w = x1 - x0 + 1, h = y1 - y0 + 1; if (w < 2) return;
  const cv = this.cv || (this.cv = makeCanvas(w, h)); if (cv.width < w || cv.height < h) { cv.width = Math.max(w, cv.width); cv.height = Math.max(h, cv.height); } const g = cv.getContext('2d'), im = g.createImageData(w, h), d = im.data, T = this.tabela(), t = Game.time, lx = Sol.a > 0.02 ? -Math.sign(Sol.dx || 1) * 0.5 : 0.35, ly = -0.8, A = AJUSTE.ondas, K = this.S.map(([l, a, f]) => { const k = TAU / l; return [k, Math.sin(a), -Math.cos(a), Math.sqrt(98 * k) * 0.55 * t, f]; }), M = 512 / TAU, E = Espectro.on() ? Espectro.agora() : null;
  const cX = new Float32Array(w * 4); for (let i = 0; i < w; i++) { const x = (x0 + i) * P; cX[i * 4] = (this.fase(x) % 1 + 1) * 1536; for (let m = 0; m < 3; m++) cX[i * 4 + 1 + m] = Math.sin(x * 0.017 + m * 2) * 6; } // contas que só dependem da coluna
  for (let j = 0; j < h; j++) { const y = (y0 + j) * P, mar = y >= SEA_Y - 2, yg = Math.min(y, WORLD_H - 1), fy = 0.55 * (1 - (y - SEA_Y - 4) / 120) * 1536, r0 = Math.sin(y * 0.021) * 7, r1 = Math.sin(y * 0.021 + 1) * 7, r2 = Math.sin(y * 0.021 + 2) * 7;
    for (let i = 0, q = j * w * 4; i < w; i++, q += 4) { const x = (x0 + i) * P; if (x < 1 || x >= WORLD_W || yg < 0 || ground[(yg / GC | 0) * GW + (x / GC | 0)] !== SF.WATER) continue; const [a, b] = this.forca(x, y); if (a + b < 0.002) continue; let nx = 0, ny = 0, al = 0, es = 0;
      if (a > 0.001) { const f = (cX[i * 4] - fy + 15360 | 0) & 511, c = T[f * 2 + 1]; ny = T[f * 2] * 0.3 * a; al = c * a; if (c > 0.75) es = (c - 0.75) * 4 * a; }
      if (E) { const Y = mar ? y : -y, p = (((Y >> 2) & 63) * 64 + ((x >> 2) & 63)) * 4, U = (x * 0.848 - Y * 0.53) / 6.5 + 24, V = (x * 0.53 + Y * 0.848) / 6.5 + 24, u = Math.floor(U), v = Math.floor(V), fu = U - u, fv = V - v, r0 = ((v & 63) * 64 + (u & 63)) * 4, r1 = ((v & 63) * 64 + (u + 1 & 63)) * 4, r2 = ((v + 1 & 63) * 64 + (u & 63)) * 4, r3 = ((v + 1 & 63) * 64 + (u + 1 & 63)) * 4, k0 = (1 - fu) * (1 - fv), k1 = fu * (1 - fv), k2 = (1 - fu) * fv, k3 = fu * fv, e0 = E[r0] * k0 + E[r1] * k1 + E[r2] * k2 + E[r3] * k3, e1 = E[r0 + 1] * k0 + E[r1 + 1] * k1 + E[r2 + 1] * k2 + E[r3 + 1] * k3, e2 = E[r0 + 2] * k0 + E[r1 + 2] * k1 + E[r2 + 2] * k2 + E[r3 + 2] * k3, e3 = E[r0 + 3] * k0 + E[r1 + 3] * k1 + E[r2 + 3] * k2 + E[r3 + 3] * k3, sx = e0 * 0.848 + e1 * 0.53, sy = -e0 * 0.53 + e1 * 0.848, c = E[p + 3] * 0.8 + e3 * 0.6, w2 = (1 + 0.3 * clamp(c, -1.5, 2)) * b; nx += (E[p] * 0.8 + sx * 0.62) * w2; ny += (mar ? 1 : -1) * (E[p + 1] * 0.8 + sy * 0.62) * w2; al += (E[p + 2] * 0.8 + e2 * 0.62) * b; if (c > 1.5) es += Math.min(1, (c - 1.5) / 1.5) * b * AJUSTE.espectro.espuma; }
      else for (let m = 0; m < 3; m++) { const k = K[m], dx = mar ? k[1] : k[1] * 0.8, dy = mar ? k[2] : -k[2], f = ((k[0] * ((x + (m === 0 ? r0 : m === 1 ? r1 : r2)) * dx + (y + cX[i * 4 + 1 + m]) * dy) - k[3]) * M | 0) & 511, s = T[f * 2] * k[4] * b * 1.1; nx += dx * s; ny += dy * s; al += T[f * 2 + 1] * k[4] * b; }
      const r = -(nx * lx + ny * ly) + al * 0.05; if (r > 0) { d[q] = 150; d[q + 1] = 205; d[q + 2] = 215; d[q + 3] = 255 * Math.min(0.5, r * 0.5 + (es ? es * A.espuma * 0.5 * hash2(x, y) : 0)); } else { d[q] = 4; d[q + 1] = 20; d[q + 2] = 40; d[q + 3] = 255 * Math.min(0.4, -r * 0.8); } } }
  g.putImageData(im, 0, 0); ctx.drawImage(cv, 0, 0, w, h, x0 * P - P / 2, y0 * P - P / 2, w * P, h * P);
};
Gpu.EXTRA.push(['mar', GL_TELA, GL_MAR]);
{ const f = Agua.desenhaChao; Agua.desenhaChao = function (ctx, view) { Ondas.desenha(ctx, view); f.call(this, ctx, view); }; }
