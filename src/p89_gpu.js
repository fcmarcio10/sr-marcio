/* ============================ PLACA DE VÍDEO (WebGL 2) ============================ */
// O jogo continua desenhado como sempre; esta parte liga a placa de vídeo e soma por cima o que só ela faz: relevo e material ponto a ponto,
// céu iluminando as coisas, mapa de sombras, reflexo, ar iluminado, brilho sem limite (HDR) e milhares de partículas.
// Sem placa de vídeo (ou no gráfico Baixo) tudo volta sozinho para o jeito de antes, feito no processador.
const Gpu = { gl: null, cv: null, tentou: false, prog: {}, q: 0 };
Gpu.liga = function () {
  this.tentou = true; if (!AJUSTE.gpu.ligado) return;
  const c = makeCanvas(16, 16), g = c.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!g) return;
  const i = g.getExtension('WEBGL_debug_renderer_info'), nome = String(g.getParameter(i ? i.UNMASKED_RENDERER_WEBGL : g.RENDERER)); this.nome = nome;
  if (/swiftshader|llvmpipe|software|basic render/i.test(nome) && !window.__gpu) return; // placa de vídeo de mentira (feita no processador): o jeito antigo é mais leve
  if (!g.getExtension('EXT_color_buffer_float')) return; g.getExtension('OES_texture_float_linear');
  c.addEventListener('webglcontextlost', () => { this.gl = null; }); // a placa caiu no meio do jogo: segue no jeito antigo
  this.cv = c; this.gl = g; this.vao = g.createVertexArray();
};
Gpu.on = function (parte) { if (!this.tentou) this.liga(); return !!this.gl && AJUSTE.gpu.ligado && Settings.quality !== 'baixa' && (!parte || !!AJUSTE.gpu[parte]); };
Gpu.usa = function (nome, vs, fs, volta) { // liga um programa da placa (monta na primeira vez)
  const g = this.gl; let P = this.prog[nome];
  if (!P) {
    const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]]) { const h = g.createShader(t); g.shaderSource(h, '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;\n' + s); g.compileShader(h); g.attachShader(p, h); if (!g.getShaderParameter(h, g.COMPILE_STATUS) && !g.isContextLost()) { console.error('gpu ' + nome + ': ' + g.getShaderInfoLog(h)); this.gl = null; throw new Error('gpu ' + nome + ' ' + g.getShaderInfoLog(h)); } }
    if (volta) g.transformFeedbackVaryings(p, volta, g.INTERLEAVED_ATTRIBS); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS) && !g.isContextLost()) { this.gl = null; throw new Error('gpu ' + nome + ' ' + g.getProgramInfoLog(p)); }
    P = this.prog[nome] = { p, u: {} }; let un = 0; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const a = g.getActiveUniform(p, i), n = a.name.replace('[0]', ''); P.u[n] = { l: g.getUniformLocation(p, a.name), t: a.type, n: a.size, un: a.type === g.SAMPLER_2D ? un++ : 0 }; }
  }
  g.useProgram(P.p); this.at = P; return P;
};
Gpu.u = function (o) { const g = this.gl; for (const k in o) { const U = this.at.u[k], v = o[k]; if (!U || v === undefined) continue; if (U.t === g.SAMPLER_2D) { g.activeTexture(g.TEXTURE0 + U.un); g.bindTexture(g.TEXTURE_2D, v); g.uniform1i(U.l, U.un); } else if (U.t === g.INT) g.uniform1i(U.l, v); else if (U.t === g.FLOAT) U.n > 1 ? g.uniform1fv(U.l, v) : g.uniform1f(U.l, v); else if (U.t === g.FLOAT_VEC2) g.uniform2fv(U.l, v); else if (U.t === g.FLOAT_VEC3) g.uniform3fv(U.l, v); else g.uniform4fv(U.l, v); } };
Gpu.tex = function (o) { // textura: de um desenho (fonte) ou vazia (w, h, formato)
  const g = this.gl, t = o.t || g.createTexture(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, !!o.vira); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!o.pre); g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
  if (o.fonte) g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, o.fonte); else { const F = { RGBA8: [g.RGBA, g.UNSIGNED_BYTE], R8: [g.RED, g.UNSIGNED_BYTE], RGBA16F: [g.RGBA, g.FLOAT], RGBA32F: [g.RGBA, g.FLOAT], DEPTH_COMPONENT24: [g.DEPTH_COMPONENT, g.UNSIGNED_INT] }[o.f || 'RGBA8']; g.texImage2D(g.TEXTURE_2D, 0, g[o.f || 'RGBA8'], o.w, o.h, 0, F[0], F[1], o.d || null); }
  if (!o.t || o.w || o.mip) { const f = o.perto ? g.NEAREST : g.LINEAR; g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, f); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, o.mip ? g.LINEAR_MIPMAP_LINEAR : f); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, o.rep ? g.REPEAT : g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, o.rep === 1 ? g.REPEAT : g.CLAMP_TO_EDGE); }
  if (o.mip && (o.d || o.fonte)) g.generateMipmap(g.TEXTURE_2D); return t;
};
Gpu.alvo = function (id, w, h, f, prof, perto) { // tela escondida da placa, do tamanho pedido
  const g = this.gl, A = this.alvos || (this.alvos = {}); let a = A[id]; if (a && a.w === w && a.h === h) return a;
  if (a) { g.deleteFramebuffer(a.fb); g.deleteTexture(a.t); if (a.z) g.deleteRenderbuffer(a.z); } a = A[id] = { w, h, t: this.tex({ w, h, f, perto }), fb: g.createFramebuffer() }; g.bindFramebuffer(g.FRAMEBUFFER, a.fb);
  if (f === 'DEPTH_COMPONENT24') { g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, a.t, 0); g.drawBuffers([g.NONE]); g.readBuffer(g.NONE); } else g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, a.t, 0);
  if (prof) { a.z = g.createRenderbuffer(); g.bindRenderbuffer(g.RENDERBUFFER, a.z); g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH_COMPONENT24, w, h); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, a.z); }
  return a;
};
Gpu.vai = function (a, limpa) { // desenha em: tela escondida "a" ou (sem "a") na tela da placa, que depois é colada no jogo
  const g = this.gl; if (!a && (this.cv.width !== canvas.width || this.cv.height !== canvas.height)) { this.cv.width = canvas.width; this.cv.height = canvas.height; }
  g.bindFramebuffer(g.FRAMEBUFFER, a ? a.fb : null); g.viewport(0, 0, a ? a.w : canvas.width, a ? a.h : canvas.height); g.disable(g.BLEND); g.disable(g.DEPTH_TEST); g.bindVertexArray(this.vao);
  if (limpa !== false) { g.clearColor(...(limpa || [0, 0, 0, 0])); g.clear(g.COLOR_BUFFER_BIT); }
};
Gpu.cheia = function () { this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); }; // um triângulo que cobre a tela
Gpu.cola = function (ctx, op, a) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = op || 'source-over'; ctx.globalAlpha = a === undefined ? 1 : a; ctx.drawImage(this.cv, 0, 0); ctx.restore(); };
// pedaços de programa usados por todos
const GL_TELA = `out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;
const GL_MAPA = `uniform vec4 uV; uniform vec2 uCam; const float PAR=${PAR}; vec2 mundo(vec2 uv){ return vec2(mix(uV.x,uV.z,uv.x),mix(uV.w,uV.y,uv.y)); } vec4 naTela(vec2 w){ return vec4((w.x-uV.x)/(uV.z-uV.x)*2.-1.,1.-(w.y-uV.y)/(uV.w-uV.y)*2.,0.,1.); }`;
const GL_RUIDO = `float hs(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } float ru(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); } float fb(vec2 p){ return ru(p)*.5+ru(p*2.03+17.)*.27+ru(p*4.1+31.)*.15+ru(p*8.3+47.)*.08; }`;
// física do brilho: GGX + Smith + Fresnel, e o céu HDR como fonte de luz (quanto mais áspero, mais borrado o céu que ele reflete)
const GL_PBR = `const float PI=3.14159265; uniform sampler2D uCeu; uniform vec4 uSH[4]; // céu resumido em 4 números por cor (harmônicos esféricos): luz macia vinda de cada lado
vec3 difusa(vec3 n){ return max(uSH[0].rgb+uSH[1].rgb*n.x+uSH[2].rgb*n.y+uSH[3].rgb*n.z,vec3(.004)); }
vec3 ceu(vec3 d,float rug){ d.z=max(d.z,.02); d=normalize(d); return textureLod(uCeu,vec2(atan(d.y,d.x)/(2.*PI),clamp(asin(min(d.z,1.))/(PI*.5),.02,.98)),rug*5.).rgb; }
float ggx(vec3 n,vec3 v,vec3 l,float r){ float nl=dot(n,l); if(nl<=0.) return 0.; vec3 h=normalize(v+l); float nh=max(dot(n,h),0.),nv=max(dot(n,v),.05),a=r*r,a2=a*a,q=nh*nh*(a2-1.)+1.,k=(r+1.)*(r+1.)/8.; return min(a2/(PI*q*q)/((nl*(1.-k)+k)*(nv*(1.-k)+k))*.25*nl,60.); }
vec3 fres(vec3 f0,float c){ return f0+(1.-f0)*pow(clamp(1.-c,0.,1.),5.); }`;
const GL_LUZES = `const int NL=32; uniform int uN; uniform vec4 uLp[NL]; uniform vec4 uLc[NL]; uniform vec4 uLd[NL];
float alcance(int i,vec2 w,vec2 d,float dl){ if(uLc[i].a>.5){ float f=-dot(d,uLd[i].xy),s=abs(d.x*uLd[i].y-d.y*uLd[i].x); return f<=0.||f>uLd[i].z?0.:smoothstep(.46,.1,s/(f+6.))*(1.-f/uLd[i].z)*smoothstep(0.,14.,f); } float k=1.-dl/uLp[i].w; return k<=0.?0.:k*k*(3.-2.*k); }`;
/* o que muda a cada quadro e serve para todas as partes */
Gpu.quadro = function (view) {
  if (!this.on()) return false; if (this.qf === frameNo) return true; this.qf = frameNo; const g = this.gl; this.comum = { uV: [view.x0, view.y0, view.x1, view.y1], uCam: [Cam.x, Cam.y] };
  if (!this.tipo) this.tipo = this.tex({ f: 'R8', w: GW, h: GH, d: new Uint8Array(ground), perto: true });
  if (!Ceu.pronto) Ceu.agora(); if (!this.ceu || Ceu.vez !== this.ceuVez) { this.ceuVez = Ceu.vez; const n = Ceu.W * Ceu.H, d = this.ceuD || (this.ceuD = new Float32Array(n * 4)); const H = this.sh = new Float32Array(16); for (let i = 0; i < n; i++) { const az = (i % Ceu.W) / Ceu.W * TAU, el = (((i / Ceu.W) | 0) + 0.5) / Ceu.H * Math.PI / 2, ce = Math.cos(el), q = ce / Ceu.W / Ceu.H * Math.PI / 2, e = [1, 2 * Math.cos(az) * ce, 2 * Math.sin(az) * ce, 2 * Math.sin(el)]; for (let m = 0; m < 4; m++) for (let k = 0; k < 3; k++) H[m * 4 + k] += Math.min(3, Ceu.mapa[i * 3 + k]) * q * e[m]; d[i * 4] = Ceu.mapa[i * 3]; d[i * 4 + 1] = Ceu.mapa[i * 3 + 1]; d[i * 4 + 2] = Ceu.mapa[i * 3 + 2]; d[i * 4 + 3] = 1; } this.ceu = this.tex({ t: this.ceu, f: 'RGBA16F', w: Ceu.W, h: Ceu.H, d, mip: true, rep: 2 }); }
  this.comum.uCeu = this.ceu; this.comum.uSH = this.sh; this.luzes(view); return true;
};
Gpu.sol = function () { const l = 1 / Math.hypot(Sol.dx, Sol.dy, 1); return Sol.a > 0.02 ? [-Sol.dx * l, -Sol.dy * l, l, Sol.a] : [0, 0, 1, 0]; };
Gpu.corSol = () => { const o = Dia.dourada(), Q = AJUSTE.dia; return [0, 1, 2].map((i) => lerp([255, 244, 224][i], Q.corDourada[i], o) / 255); };
const _gq = [];
Gpu.luzes = function (view) { // as 32 luzes que mais importam na tela
  const A = [], n = clamp(Cam.dark / 0.5, 0, 1), T = Game.time; if (n > 0.03) {
    lightGrid.query(view.x0 - 120, view.y0 - 120, view.x1 + 120, view.y1 + 120, _gq);
    for (const L of _gq) { if (L.refl || L.fountain || Pbr.apagada(L) || L.i < 0.05) continue; const fora = Math.max(0, view.x0 - L.x, L.x - view.x1, view.y0 - L.y, L.y - view.y1); if (fora > L.r) continue; const c = this.rgb(lightHex(L.col)), i = L.i * (L.flick && Math.sin(T * 23 + L.seed * 50) + Math.sin(T * 7.3 + L.seed * 9) > 1.2 ? 0.25 : 1) * n; A.push([i * (1 - fora / L.r * 0.7) * (L.lamp ? 1.2 : 1), L.x, L.y, L.lamp ? 60 : L.flood || L.canopy ? 85 : 26, L.r, c[0] * i, c[1] * i, c[2] * i, 0, 0, 0, 0, L.lamp ? 1 : 0]); }
    const F = AJUSTE.noite.farol, fc = this.rgb(typeof F === 'string' ? F : '#fff1cf'), farol = (c, k, len, p) => { const I = carLightsInfo(c); if (k > 0.02 && inView(view, c.x, c.y, len)) A.push([p, I.fx, I.fy, 8, len, fc[0] * k * n, fc[1] * k * n, fc[2] * k * n, 1, I.ca, I.sa, len, 0]); };
    if (player && Game.state !== 'menu') farol(player, Math.max(playerLamp(-1), playerLamp(1)), player.highBeam ? 520 : 360, 9); else if (MenuCar.on) farol(MenuCar, 1, 300, 9); for (const c of Traffic.cars) farol(c, 0.85, 250, 5);
  }
  A.sort((a, b) => b[0] - a[0]); const N = Math.min(32, A.length), P = new Float32Array(128), C = new Float32Array(128), D = new Float32Array(128); A.slice(0, N).forEach((l, i) => { P.set(l.slice(1, 5), i * 4); C.set(l.slice(5, 9), i * 4); D.set(l.slice(9, 13), i * 4); }); Object.assign(this.comum, { uN: N, uLp: P, uLc: C, uLd: D });
};
Gpu.rgb = function (h) { const M = this._rgb || (this._rgb = {}); return M[h] || (M[h] = hexToRgb(h).map((v) => v / 255)); };

/* ---------- 1) chão: mapa de normais + material (PBR) + luz do céu ---------- */
// Cada bloco do chão ganha um mapa de normais (para onde cada grão aponta), tirado do próprio desenho (paralelepípedo, rachadura, bueiro, meio-fio)
// e do tipo de piso (asfalto, terra, areia, grama). A placa ilumina ponto a ponto com o sol, os postes, os faróis e a cor do céu.
const GL_NORMAL = `in vec2 uv; out vec4 o; uniform sampler2D uTex,uTipo; uniform vec2 uO; uniform float uB;` + GL_RUIDO + `
float lu(vec2 p){ return dot(textureLod(uTex,p,1.).rgb,vec3(.3,.59,.11)); }
float pedra(vec2 p){ vec2 i=floor(p); float m=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 c=i+vec2(x,y); vec2 q=c+vec2(hs(c),hs(c+9.))-p; float r=.12+.3*hs(c+4.); m=max(m,sqrt(max(0.,r*r-dot(q,q)))); } return m; }
float alt(vec2 w,int t){ // nada menor que um ponto do bloco: grão miúdo demais vira chiado
  if(t==1||t==5) return ru(w*.75)*.1+pedra(w*.6)*.14; if(t==2||t==6) return ru(w*.6)*.07; if(t==4) return 0.;
  if(t==3||t==8) return fb(w*.1)*1.5+pedra(w*.22)*.9; if(t==9){ float q=fb(w*.04)*9.; return sin(w.y*.5+w.x*.13+q)*.24+ru(w*.6)*.12; }
  return fb(w*.09)*1.3; }
void main(){ vec2 w=uO+uv*uB; int t=int(texture(uTipo,(w+(vec2(ru(w*.35),ru(w*.35+50.))-.5)*7.)/vec2(${WORLD_W}.,${WORLD_H}.)).r*255.+.5);
  const float e=.9; float K=t==1||t==5?1.3:t==2||t==6?1.25:t==4?0.:t==3||t==8?2.2:1.7; vec2 d=e/vec2(uB); // desenho claro = alto, escuro = fundo
  vec2 g=vec2(lu(uv+vec2(d.x,0))-lu(uv-vec2(d.x,0)),lu(uv+vec2(0,d.y))-lu(uv-vec2(0,d.y))); g=g/(1.+length(g)*7.)*K/(2.*e)*1.5; // beirada forte (faixa pintada, carro parado) não vira um degrau
  g+=vec2(alt(w+vec2(e,0),t)-alt(w-vec2(e,0),t),alt(w+vec2(0,e),t)-alt(w-vec2(0,e),t))/(2.*e);
  float r=t==1||t==5?.72:t==2||t==6?.66:t==9?.86:t==4?.1:.95; o=vec4(clamp(-g*.5,-1.,1.)*.5+.5,lu(uv),clamp(r+(ru(w*.8)-.5)*.12,0.,1.)); }`;
Gpu.normal = function (ch, cx, cy) { // mapa de normais do bloco (feito uma vez, quando o bloco aparece)
  if (ch.nm && ch.nmDe === ch.cv) return ch.nm; const g = this.gl, s = ch.cv.width, f = this.fonte = this.tex({ t: this.fonte, fonte: ch.cv, mip: true });
  const t = this.tex({ w: s, h: s, mip: true }), fb = this.fbN || (this.fbN = g.createFramebuffer()); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); g.viewport(0, 0, s, s); g.disable(g.BLEND); g.disable(g.DEPTH_TEST); g.bindVertexArray(this.vao);
  this.usa('normal', GL_TELA, GL_NORMAL); this.u({ uTex: f, uTipo: this.tipo, uO: [cx * CHUNK, cy * CHUNK], uB: CHUNK }); this.cheia(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.generateMipmap(g.TEXTURE_2D);
  ch.nm = t; ch.nmDe = ch.cv; (this.nms || (this.nms = new Set())).add(ch); if (this.nms.size > maxChunks() + 8) for (const c of this.nms) if (frameNo - c.used > 60) { g.deleteTexture(c.nm); c.nm = null; this.nms.delete(c); } return t;
};
const GL_CHAO_V = GL_MAPA + `uniform vec3 uO; out vec2 w; out vec2 uv; void main(){ uv=vec2(gl_VertexID&1,gl_VertexID>>1); w=uO.xy+uv*uO.z; gl_Position=naTela(w); }`;
const GL_CHAO = GL_MAPA + GL_PBR + GL_LUZES + `in vec2 w; in vec2 uv; out vec4 o; uniform sampler2D uNm; uniform vec4 uSol; uniform vec3 uCorSol; uniform vec4 uF; // força, molhado, brilho, noite
void main(){ vec4 t=texture(uNm,uv); vec3 n=normalize(vec3((t.rg*2.-1.)*5.*uF.x*(1.-uF.y*.45),1.)),v=normalize(vec3((uCam-w)*PAR,1.)); float duro=1.-smoothstep(.76,.9,t.a),mol=uF.y*mix(.25,1.,duro),r=clamp(mix(t.a,.3,mol*.85),.24,1.); n=normalize(mix(n,vec3(0,0,1),mol*.35*duro));
  vec3 cima=difusa(vec3(0,0,1)),lado=difusa(n); float amb=uF.w*.3+uSol.a*.55; vec3 chato=cima/dot(cima,vec3(.333))*amb,rel=chato*clamp(lado/cima,.4,1.8),esp=vec3(0.); vec3 f0=vec3(mix(.035,.05,mol)); // luz do céu: cada grão pega a cor do lado do céu para onde aponta
  if(uSol.a>0.){ float a=uSol.a; chato+=uCorSol*a*uSol.z; rel+=uCorSol*a*max(dot(n,uSol.xyz),0.); esp+=uCorSol*a*ggx(n,v,uSol.xyz,r)*fres(f0,dot(v,normalize(v+uSol.xyz)))*1.4; }
  for(int i=0;i<uN;i++){ vec2 d=uLp[i].xy-w; float dl=length(d); float a=alcance(i,w,d,dl); if(a<=.003) continue; vec3 l=normalize(vec3(d,uLp[i].z)); float z=max(l.z,.22); chato+=uLc[i].rgb*a*z; rel+=uLc[i].rgb*a*clamp(dot(n,l)+z-l.z,0.,1.4); esp+=uLc[i].rgb*a*ggx(n,v,l,r)*fres(f0,dot(v,normalize(v+l)))*3.; }
  vec3 m=clamp(rel/max(chato,vec3(.002)),.42,1.9); float base=t.b,ne=clamp(dot(m,vec3(.3,.59,.11)),0.,2.); float k=smoothstep(.0,.06,dot(chato,vec3(.333))); // sem luz, sem relevo
  float esc=max(0.,1.-ne)*k; vec3 cl=max(m-1.,0.)*base*k*.9+(1.-exp(-esp*uF.z*3.)); o=vec4(min(cl,vec3(1.)),clamp(esc,0.,.6)); }`;
Gpu.chao = function (ctx, view) {
  if (!this.on('chao') || !this.quadro(view)) return false; const g = this.gl, A = AJUSTE.gpu, x0 = Math.max(0, Math.floor(view.x0 / CHUNK)), x1 = Math.floor(view.x1 / CHUNK), y0 = Math.max(0, Math.floor(view.y0 / CHUNK)), y1 = Math.floor(view.y1 / CHUNK), L = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const c = chunks.get(y * 1000 + x); if (c) L.push([x, y, this.normal(c, x, y)]); }
  this.vai(); this.usa('chao', GL_CHAO_V, GL_CHAO); this.u({ ...this.comum, uSol: this.sol(), uCorSol: this.corSol(), uF: [A.relevo, Weather.wet || 0, A.brilhoChao, clamp(Cam.dark / 0.5, 0, 1)] });
  for (const [x, y, t] of L) { this.u({ uNm: t, uO: [x * CHUNK, y * CHUNK, CHUNK] }); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }
  this.cola(ctx); return true;
};
