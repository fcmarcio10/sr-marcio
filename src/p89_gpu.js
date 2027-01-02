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
Gpu.on = function (parte) { if (!this.tentou) this.liga(); return !!this.gl && AJUSTE.gpu.ligado && Settings.quality !== 'baixa' && (!parte || (!!AJUSTE.gpu[parte] && !this.leve[parte] && !(ALTO_SO[parte] && !altaQ()))); };
Gpu.EXTRA = []; // programas dos arquivos seguintes (lente, mato)
const ALTO_SO = { reflexo: 1, brilho: 1, particulas: 1 }; // no Médio: só chão, carros e sombras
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
  g.bindFramebuffer(g.FRAMEBUFFER, a ? a.fb : null); g.viewport(0, 0, a ? a.w : canvas.width, a ? a.h : canvas.height); g.disable(g.BLEND); g.disable(g.DEPTH_TEST); g.bindVertexArray(this.vao); for (let i = 0; i < 6; i++) { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, null); } // solta as texturas do passo anterior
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
Gpu.corSol = () => { const o = Dia.dourada(), Q = AJUSTE.dia; return Ar.puxa([0, 1, 2].map((i) => lerp([255, 244, 224][i], Q.corDourada[i], o) / 255), 'sol', AJUSTE.ar.sol); };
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
  if (ch.nm && ch.nmDe === ch.cv) return ch.nm; const g = this.gl, s = Math.min(1024, ch.cv.width), f = this.fonte = this.tex({ t: this.fonte, fonte: ch.cv, mip: true });
  const t = this.tex({ w: s, h: s, mip: true }), fb = this.fbN || (this.fbN = g.createFramebuffer()); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); g.viewport(0, 0, s, s); g.disable(g.BLEND); g.disable(g.DEPTH_TEST); g.bindVertexArray(this.vao);
  this.usa('normal', GL_TELA, GL_NORMAL); this.u({ uTex: f, uTipo: this.tipo, uO: [cx * CHUNK, cy * CHUNK], uB: CHUNK }); this.cheia(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.generateMipmap(g.TEXTURE_2D);
  ch.nm = t; ch.nmDe = ch.cv; (this.nms || (this.nms = new Set())).add(ch); if (this.nms.size > maxChunks() + 8) for (const c of this.nms) if (frameNo - c.used > 60) { g.deleteTexture(c.nm); c.nm = null; this.nms.delete(c); } return t;
};
const GL_CHAO_V = GL_MAPA + `uniform vec3 uO; out vec2 w; out vec2 uv; void main(){ uv=vec2(gl_VertexID&1,gl_VertexID>>1); w=uO.xy+uv*uO.z; gl_Position=naTela(w); }`;
const GL_CHAO = GL_MAPA + GL_PBR + GL_LUZES + `in vec2 w; in vec2 uv; out vec4 o; uniform sampler2D uNm; uniform vec4 uSol; uniform vec3 uCorSol; uniform vec4 uF; uniform sampler2D uTipo; uniform float uAg; // força, molhado, brilho, noite; uAg = a partir de onde o clarão do sol na água é segurado
void main(){ vec4 t=texture(uNm,uv); vec3 n=normalize(vec3((t.rg*2.-1.)*5.*uF.x*(1.-uF.y*.7),1.)),v=normalize(vec3((uCam-w)*PAR,1.)); float duro=1.-smoothstep(.76,.9,t.a),mol=uF.y*mix(.25,1.,duro),r=clamp(mix(t.a,.3,mol*.85),.24,1.); n=normalize(mix(n,vec3(0,0,1),mol*.35*duro));
  vec3 cima=difusa(vec3(0,0,1)),lado=difusa(n); float amb=uF.w*.3+uSol.a*.55; vec3 chato=cima/dot(cima,vec3(.333))*amb,rel=chato*clamp(lado/cima,.4,1.8),esp=vec3(0.); vec3 f0=vec3(mix(.035,.05,mol)); // luz do céu: cada grão pega a cor do lado do céu para onde aponta
  if(uSol.a>0.){ float a=uSol.a; chato+=uCorSol*a*uSol.z; rel+=uCorSol*a*max(dot(n,uSol.xyz),0.); esp+=uCorSol*a*ggx(n,v,uSol.xyz,r)*fres(f0,dot(v,normalize(v+uSol.xyz)))*1.4; if(int(texture(uTipo,w/vec2(${WORLD_W}.,${WORLD_H}.)).r*255.+.5)==4){ vec3 b=1.-exp(-esp*uF.z*3.),x=max(b-uAg,0.); esp=-log(max(1.-min(b,vec3(uAg))-x/(1.+x*6.),.001))/max(uF.z*3.,.001); } } // só o clarão do sol na água; o resto fica igual
  for(int i=0;i<uN;i++){ vec2 d=uLp[i].xy-w; float dl=length(d); float a=alcance(i,w,d,dl); if(a<=.003) continue; vec3 l=normalize(vec3(d,uLp[i].z)); float z=max(l.z,.22); chato+=uLc[i].rgb*a*z; rel+=uLc[i].rgb*a*clamp(dot(n,l)+z-l.z,0.,1.4); esp+=uLc[i].rgb*a*ggx(n,v,l,r)*fres(f0,dot(v,normalize(v+l)))*3.; }
  vec3 m=clamp(rel/max(chato,vec3(.002)),.42,1.9); float base=t.b,ne=clamp(dot(m,vec3(.3,.59,.11)),0.,2.); float k=smoothstep(.0,.06,dot(chato,vec3(.333))); // sem luz, sem relevo
  vec3 bri=1.-exp(-esp*uF.z*3.); float esc=max(0.,1.-ne)*k; vec3 cl=max(m-1.,0.)*base*k*.9+bri; o=vec4(min(cl,vec3(1.)),clamp(esc,0.,.6)); }`;
Gpu.chao = function (ctx, view) {
  if (!this.on('chao') || !this.quadro(view)) return false; const g = this.gl, A = AJUSTE.gpu, x0 = Math.max(0, Math.floor(view.x0 / CHUNK)), x1 = Math.floor(view.x1 / CHUNK), y0 = Math.max(0, Math.floor(view.y0 / CHUNK)), y1 = Math.floor(view.y1 / CHUNK), L = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const c = chunks.get(y * 1000 + x); if (c) L.push([x, y, this.normal(c, x, y)]); }
  this.vai(); this.usa('chao', GL_CHAO_V, GL_CHAO); this.u({ ...this.comum, uSol: this.sol(), uCorSol: this.corSol(), uF: [A.relevo, Weather.wet || 0, A.brilhoChao, clamp(Cam.dark / 0.5, 0, 1)], uTipo: this.tipo, uAg: A.clarao });
  for (const [x, y, t] of L) { this.u({ uNm: t, uO: [x * CHUNK, y * CHUNK, CHUNK] }); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }
  this.cola(ctx); return true;
};

/* ---------- 2) carros: tinta + camada de verniz + ambiente refletido ---------- */
// Cada carro é iluminado ponto a ponto: a tinta (com flocos de metal na metálica) e, por cima dela, o verniz transparente, que é outra superfície
// com o próprio reflexo. O que aparece no verniz e no vidro é o céu HDR, os prédios (com janelas acesas) e as copas em volta, achados por raio.
const GL_CARRO_V = `uniform vec4 uT; uniform vec2 uTela; out vec2 uv; void main(){ uv=vec2(gl_VertexID&1,gl_VertexID>>1); vec2 p=uT.xy+uv*uT.zw; gl_Position=vec4(p/uTela*2.-1.,0.,1.); gl_Position.y=-gl_Position.y; }`;
const GL_CARRO = GL_MAPA + GL_PBR + GL_LUZES + GL_RUIDO + `in vec2 uv; out vec4 o; uniform sampler2D uN1,uM1; uniform vec4 uP,uSol,uMat,uB[8],uBc[8],uA[6]; uniform vec2 uG; uniform vec3 uCorSol; uniform vec4 uE; uniform int uNoite;
// uP = x,y,cos,sen; uMat = metal,aspereza,verniz,flocos; uE = limpo,amassado,brilho,luz das janelas
vec3 volta(vec3 p,vec3 r,float rug){ float t=1e9; int h=-1; float f=0.;
  for(int i=0;i<8;i++){ if(uBc[i].a<=0.) break; vec2 a=(uB[i].xy-p.xy)/r.xy,b=(uB[i].zw-p.xy)/r.xy,mi=min(a,b),ma=max(a,b); float t0=max(mi.x,mi.y),t1=min(min(ma.x,ma.y),(uBc[i].a-p.z)/r.z); if(t0>0.&&t0<t1&&t0<t){ t=t0; h=i; f=mi.x>mi.y?1.:2.; } }
  float ar=-1.; for(int i=0;i<6;i++){ if(uA[i].w<=0.) break; vec3 c=uA[i].xyz-p; float b=dot(c,r),d=dot(c,c)-b*b,R=uA[i].w; if(b>0.&&b<t&&d<R*R){ t=b; ar=1.-d/(R*R); } }
  vec3 amb=difusa(vec3(0,0,1)); float sol=uSol.a;
  if(ar>=0.){ vec3 q=p+r*t; return vec3(.11,.2,.06)*(amb*.9+uCorSol*sol*1.1)*(.55+.9*ru(q.xy*.5+q.z*.4)); }
  if(h>=0){ vec3 q=p+r*t; vec2 e=vec2(f<1.5?q.y:q.x,q.z)/13.,c=floor(e),k=fract(e); float lado=max(0.,f<1.5?-sign(r.x)*uSol.x:-sign(r.y)*uSol.y); vec3 w=uBc[h].rgb*(amb*.75+uCorSol*sol*lado*1.7); float bl=.02+rug*.3; // rua embaixo escurece o pé da parede
    float v=smoothstep(.25-bl,.25+bl,k.x)*smoothstep(.78+bl,.78-bl,k.x)*smoothstep(.3-bl,.3+bl,k.y)*smoothstep(.8+bl,.8-bl,k.y)*step(q.z,uBc[h].a-5.); vec3 jan=hs(c+uB[h].xy)>.58?vec3(3.4,2.1,.95)*uE.w+w*.35:w*.4+amb*.12; return mix(w*mix(.55,1.,clamp(q.z/40.,0.,1.)),jan,v); }
  return min(ceu(r,rug),vec3(6.)); }
void main(){ vec4 m=texture(uM1,uv); float cob=max(m.r,max(m.g,m.b)); if(m.a<.02||cob<.02){ o=vec4(0.); return; } vec2 l0=(uv-.5)*uG; vec3 n=texture(uN1,uv).xyz*2.-1.;
  if(uE.y>0.){ vec2 q=l0*.32; n.xy+=(vec2(ru(q+vec2(.4,0)),ru(q+vec2(0,.4)))-ru(q))*uE.y*1.8; } // lataria amassada: o reflexo entorta
  vec3 n1=normalize(vec3(n.xy,max(n.z,.05))); float R=mix(mix(uMat.y,.14,m.g),.2,m.b),met=mix(uMat.x*(1.-m.g),1.,m.b); vec2 fl=floor(l0*2.6); vec3 nf=normalize(n1+vec3((vec2(hs(fl),hs(fl+7.))-.5)*uMat.w*m.r,0.));
  vec2 c=uP.zw; vec3 N=vec3(c.x*n1.x-c.y*n1.y,c.y*n1.x+c.x*n1.y,n1.z),F=vec3(c.x*nf.x-c.y*nf.y,c.y*nf.x+c.x*nf.y,nf.z); vec3 p=vec3(uP.xy+vec2(c.x*l0.x-c.y*l0.y,c.y*l0.x+c.x*l0.y),9.),V=normalize(vec3((uCam-p.xy)*PAR,1.));
  float ver=uMat.z>0.?1.-m.b:m.g,nv=clamp(dot(N,V),0.,1.),fv=.04+.96*pow(1.-nv,5.); vec3 f0=vec3(mix(.045,.7,met)),luz=vec3(0.); // verniz: índice 1,5 (4% de frente, 100% de lado)
  if(uNoite==0){ luz+=uCorSol*uSol.a*(ggx(F,V,uSol.xyz,R)*fres(f0,dot(V,normalize(V+uSol.xyz)))*(1.-fv*ver)+ver*ggx(N,V,uSol.xyz,max(uMat.z,.11))*.05*6.)*1.6; }
  else for(int i=0;i<uN;i++){ vec3 d=vec3(uLp[i].xy-p.xy,uLp[i].z-9.); float dl=length(d.xy),a=alcance(i,p.xy,d.xy,dl); if(a<=.004) continue; vec3 l=normalize(d); luz+=uLc[i].rgb*a*(ggx(F,V,l,R)*fres(f0,dot(V,normalize(V+l)))*(1.-fv*ver)+ver*ggx(N,V,l,max(uMat.z,.11))*.05*5.)*5.; }
  vec3 rN=reflect(-V,N); rN.z=max(rN.z,.03); vec3 e1=volta(p,normalize(rN),.05),e2=met>.02?ceu(reflect(-V,F),R)*f0*met:vec3(0.);
  float esp=clamp((fv-.022)*mix(2.6,6.4,m.g)+m.b*.55+met*m.r*.05,0.,.85)*max(ver,m.b); // quanto espelha: vidro e beiradas muito, meio da pintura pouco
  vec3 am=e1*esp*(uNoite==1?1.5:1.)+e2*(uNoite==1?.3:.22); float S=uE.x*cob*m.a; vec3 cor=(luz*uE.z+am)*S; cor=1.-exp(-cor*1.25); float al=uNoite==1?max(cor.r,max(cor.g,cor.b)):clamp(esp*.75*S,0.,.8); o=vec4(min(cor,vec3(max(al,max(cor.r,max(cor.g,cor.b))))),max(al,max(cor.r,max(cor.g,cor.b))*.999)); }`;
Gpu.modelo = function (m) { // mapas do carro com o dobro de detalhe: normais, material e transparência
  const T = this.mods || (this.mods = new Map()); let r = T.get(m.id); if (r) return r; const K = Pbr.K, Q = Pbr.mapas; Pbr.K = 5; Pbr.mapas = new Map(); const M = Pbr.mapa(m); Pbr.K = K; Pbr.mapas = Q; const n = M.w * M.h, a = new Uint8Array(n * 4), b = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) a[i * 4 + k] = M.N[i * 3 + k] * 127.5 + 127.5; a[i * 4 + 3] = 255; const q = M.mat[i]; if (q) b[i * 4 + q - 1] = 255; b[i * 4 + 3] = M.A[i * 4 + 3]; }
  r = { w: M.w / 5, h: M.h / 5, n: this.tex({ w: M.w, h: M.h, d: a, mip: true }), m: this.tex({ w: M.w, h: M.h, d: b, mip: true }) }; T.set(m.id, r); return r;
};
Gpu.carros = function (view) { // ilumina todos os carros da tela de uma vez, num mosaico que depois é colado carro por carro
  this.feitos = null; if (!this.on('carros') || !this.quadro(view) || !Pbr.on()) return; const L = [], A = AJUSTE.pbr, dia = Dia.sol, noi = clamp((Cam.dark - 0.2) / 0.5, 0, 1);
  const poe = (c0, m, x, y, a, kit, dirt, dano) => { if (m.kind === 'moto' || m.kind === 'tractor' || !inView(view, x, y, 60)) return; L.push({ id: x + '|' + y, park: c0.model && !c0.m ? c0 : null, m, x, y, a: Math.atan2(Math.sin(a) * SQ, Math.cos(a)), fin: Pbr.acab({ kit }), limpo: (1 - clamp(dirt || 0, 0, 1) * 0.75) * (1 - clamp(dano || 0, 0, 1) * 0.35), dano: clamp(dano || 0, 0, 1) }); };
  if (player && Game.state !== 'menu') poe(player, player.m, player.x, player.y, player.a, carKit(player.car.id), Profile.dirt, (Profile.damage || 0) / 100); if (MenuCar.on && Game.state === 'menu') poe(MenuCar, MenuCar.m, MenuCar.x, MenuCar.y, MenuCar.a, MenuCar.kit);
  for (const c of Traffic.cars) { const Z = c.zones; poe(c, c.m, c.x, c.y, c.a, null, 0, Z ? Math.max(Z.f || 0, Z.r || 0, Z.l || 0, Z.rt || 0) : 0); } for (const u of Police.units) poe(u, VMODELS.police, u.x, u.y, u.a);
  const nd = L.length; for (const p of PARKED) if (inView(view, p.x, p.y, 30)) { poe(p, VMODELS[p.model], p.x, p.y, p.a); if (L.length - nd > 40) break; }
  if (!L.length) return; const K = Math.min(5, Cam.zoom * RS * 1.1), W = canvas.width, H = canvas.height, F = this.feitos = new Map(); let x = 0, y = 0, lin = 0;
  this.vai(); this.usa('carro', GL_CARRO_V, GL_CARRO); this.u({ ...this.comum, uTela: [W, H], uSol: this.sol(), uCorSol: this.corSol() }); const g = this.gl;
  for (const c of L) { const M = this.modelo(c.m), w = Math.ceil(M.w * K), h = Math.ceil(M.h * K), q = A[c.fin], { B, A: V } = Raio.perto(c.x, c.y), b = new Float32Array(32), bc = new Float32Array(32), av = new Float32Array(24);
    B.slice(0, 8).forEach((o, i) => { b.set([o.x0, o.y0, o.x1, o.y1], i * 4); bc.set([...o._rgb, o.h], i * 4); }); V.slice(0, 6).forEach((t, i) => av.set([t.x, t.y, (t.h || 40) * 0.85, 20 * (t.size || 1)], i * 4));
    const f = { K, w, h, park: c.park, a: c.a }; for (const n of [0, 1]) { if (n ? noi < 0.05 : dia < 0.05) continue; if (x + w > W) { x = 0; y += lin; lin = 0; } if (y + h > H) break;
      this.u({ uT: [x, y, w, h], uG: [M.w, M.h], uN1: M.n, uM1: M.m, uP: [c.x, c.y, Math.cos(c.a), Math.sin(c.a)], uMat: [q.metal, q.aspero, q.verniz || 0, c.fin === 'metalica' ? 0.22 : c.fin === 'lataria' ? 0.05 : 0], uB: b, uBc: bc, uA: av, uE: [c.limpo, c.dano, n ? A.noite * 1.3 : A.brilho * 1.25, Dia.noite > 0.35 ? 1 : 0], uNoite: n }); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); f[n] = [x, y]; x += w; lin = Math.max(lin, h); }
    F.set(c.id, f); }
  const m = this.mosaico || (this.mosaico = makeCanvas(W, H)); if (m.width !== W || m.height !== H) { m.width = W; m.height = H; } const h = Math.min(H, y + lin), t = m.getContext('2d'); t.globalCompositeOperation = 'copy'; if (h) t.drawImage(this.cv, 0, 0, W, h, 0, 0, W, h);
};
Gpu.carro = function (ctx, id, noite, f) { // cola o carro pronto (o ctx já está no lugar e no ângulo dele); false = não foi feito
  const F = this.feitos && this.feitos.get(id), p = F && F[noite]; if (!F) return false; if (!p || f < 0.02) return true; const w = F.w / F.K, h = F.h / F.K; ctx.globalAlpha = Math.min(1, f); if (noite) ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(this.mosaico, p[0], p[1], F.w, F.h, -w / 2, -h / 2, w, h); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; return true;
};
Gpu.parados = function (ctx, noite, n) { // carro estacionado: pintado no chão, mas o reflexo dele é feito na hora
  if (!this.feitos) return; for (const [k, f] of this.feitos) if (f.park) { const p = f.park, c = noite ? Pbr.coberto(p.x, p.y) : 1; if (!c) continue; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); this.carro(ctx, k, noite, c * n); ctx.restore(); }
};

/* ---------- 3) mapa de sombras do sol + mapa alfa das folhas ---------- */
// A cena é desenhada da posição do sol guardando a altura de quem tapa a luz; depois cada ponto da tela (chão, parede, telhado, copa) pergunta se
// tem alguém mais alto no caminho. As folhas usam o mapa alfa do desenho delas: a luz passa pelos buracos. Quanto mais alto o objeto, mais macia a beira.
const GL_GEO_V = `layout(location=0) in vec2 aP; layout(location=1) in vec3 aW; layout(location=2) in vec2 aU; uniform vec4 uV; out vec3 w; out vec2 uv;
void main(){ w=aW; uv=aU; gl_Position=vec4((aP.x-uV.x)/(uV.z-uV.x)*2.-1.,1.-(aP.y-uV.y)/(uV.w-uV.y)*2.,1.-aW.z/200.,1.); }`;
const GL_GEO = `in vec3 w; in vec2 uv; out vec4 o; uniform sampler2D uAlfa; uniform int uFolha; uniform float uTipoG;` + GL_RUIDO + `
void main(){ if(uFolha>0){ float a=texture(uAlfa,uv).a; if(a<.55) discard; if(uFolha>1&&ru(uv*17.+floor(w.z))>.74-.12*length(uv-.5)) discard; } o=vec4(w,uTipoG); }`;
const GL_SOMBRA = GL_MAPA + `in vec2 uv; out vec4 o; uniform sampler2D uZ,uG; uniform vec4 uSm; uniform vec2 uS; uniform vec3 uCor; uniform vec2 uK; uniform sampler2D uNu; uniform vec4 uNv; // uNv = nuvens: andou x, y, tamanho, força; uSm = janela do sol; uK = força, maciez
vec3 nuvem(float sb){ return uNv.w<.01?vec3(1.):mix(vec3(1.),texture(uNu,(mundo(uv)-uNv.xy)/uNv.z).rgb,uNv.w*(1.-.75*sb)); } // onde já é sombra de prédio, a nuvem quase não muda
float alto(vec2 g){ vec2 t=vec2((g.x-uSm.x)/(uSm.z-uSm.x),1.-(g.y-uSm.y)/(uSm.w-uSm.y)); return (1.-textureLod(uZ,t,0.).r)*400.; }
void main(){ vec4 p=texelFetch(uG,ivec2(gl_FragCoord.xy),0); float forca=1.; if(p.w<.5) p=vec4(mundo(uv),0.,0.); else if(p.w>1.5&&p.w<2.5) forca=.72; else if(p.w>2.5) forca=.6; float z=p.z+(p.w>2.5?7.:2.2); vec2 g=p.xy+uS*p.z;
  float zb=0.,n=0.; for(int i=0;i<10;i++){ float a=float(i)*2.4,r=sqrt((float(i)+.5)/10.)*7.*uK.y; float q=alto(g+vec2(cos(a),sin(a))*r); if(q>z){ zb+=q; n++; } } if(n<.5){ o=vec4(nuvem(0.),1.); return; } // ninguém tapando
  float raio=clamp((zb/n-p.z)*.055,.45,7.)*uK.y,s=0.; for(int i=0;i<28;i++){ float a=float(i)*2.39996,r=sqrt((float(i)+.5)/28.)*raio; s+=step(z,alto(g+vec2(cos(a),sin(a))*r)); }
  o=vec4(mix(vec3(1.),uCor,s/28.*forca*uK.x)*nuvem(s/28.),1.); }`;
Gpu.lista = function () { const v = []; return { v, tri(a, b, c) { v.push(...a, ...b, ...c); }, quad(a, b, c, d) { v.push(...a, ...b, ...c, ...a, ...c, ...d); } }; };
Gpu.solta = function (v) { // manda os triângulos para a placa e desenha
  const g = this.gl; if (!v.length) return; if (!this.geo) { this.geo = g.createVertexArray(); this.geoB = g.createBuffer(); g.bindVertexArray(this.geo); g.bindBuffer(g.ARRAY_BUFFER, this.geoB); for (const [i, n, o] of [[0, 2, 0], [1, 3, 8], [2, 2, 20]]) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, g.FLOAT, false, 28, o); } }
  g.bindVertexArray(this.geo); g.bindBuffer(g.ARRAY_BUFFER, this.geoB); g.bufferData(g.ARRAY_BUFFER, new Float32Array(v), g.DYNAMIC_DRAW); g.drawArrays(g.TRIANGLES, 0, v.length / 7);
};
Gpu.folha = function (o) { const F = this.fol || (this.fol = new Map()), k = o.type + o.v; let t = F.get(k); if (!t) { t = this.tex({ fonte: treeSprite(o.type, o.v), mip: true }); F.set(k, t); } return t; };
Gpu.arvores = function (L, modo) { // copas agrupadas por desenho; modo 2 = sombra (com buracos entre as folhas), 1 = na tela
  const M = new Map(); for (const [o, f] of L) { const k = o.type + o.v; if (!M.has(k)) M.set(k, [o, []]); f(M.get(k)[1]); } for (const [, [o, v]] of M) { this.u({ uAlfa: this.folha(o), uFolha: modo, uTipoG: 3 }); this.solta(v); }
};
Gpu.copa = function (o) { const b = o.type === 'bush'; return { S: 64 * o.size * (b ? 0.55 : 1), v: Vento.bal(o.x, o.y, o.x * 0.05 + o.y * 0.03, (b ? 1.1 : 1.8) * o.size) }; };
// altura de tudo que aparece na tela (serve para sombras, luz no ar e partículas)
Gpu.alturas = function (view) {
  if (this.af === frameNo) return this.G; this.af = frameNo; this.vG = this.comum.uV; const g = this.gl, A = this.G = this.alvo('G', canvas.width, canvas.height, 'RGBA32F', false, true), T = [];
  this.vai(A); this.usa('geo', GL_GEO_V, GL_GEO); this.u({ uV: this.comum.uV }); let Q = this.lista(); const solta = () => { if (Q.v.length) { this.u({ uFolha: 0, uTipoG: tipo }); this.solta(Q.v); Q = this.lista(); } }; let tipo = 1; const troca = (t) => { if (t !== tipo) { solta(); tipo = t; } };
  for (const o of _talls) { if (o.down !== undefined || o.removed) continue;
    if (o.kind === 'bld' || o.kind === 'canopy') { const h = o.h, [ox, oy] = o.kind === 'bld' ? bldOffset(o) : offAt(o.cx, o.cy, h), { x0, y0, x1, y1 } = o, pa = (ax, ay, bx, by) => Q.quad([ax, ay, ax, ay, 0, 0, 0], [bx, by, bx, by, 0, 0, 0], [bx + ox, by + oy, bx, by, h, 0, 0], [ax + ox, ay + oy, ax, ay, h, 0, 0]);
      if (o.vols) { Formas.passa(o, ox, oy, (t, bx, by, tx, ty) => { const a = t.z0, c = t.z1, k = [bx + tx, by + ty]; troca(2); Formas.paredes(t, 0, 0, tx, ty, (ax, ay, qx, qy) => Q.quad([ax + bx, ay + by, ax, ay, a, 0, 0], [qx + bx, qy + by, qx, qy, a, 0, 0], [qx + k[0], qy + k[1], qx, qy, c, 0, 0], [ax + k[0], ay + k[1], ax, ay, c, 0, 0]), ox, oy); troca(1); const p = (x, y) => [x + k[0], y + k[1], x, y, c, 0, 0]; Q.quad(p(t.x0, t.y0), p(t.x1, t.y0), p(t.x1, t.y1), p(t.x0, t.y1)); }); continue; }
      if (o.kind === 'bld') { troca(2); if (ox > 0.3) pa(x0, y0, x0, y1); else if (ox < -0.3) pa(x1, y0, x1, y1); if (oy > 0.3) pa(x0, y0, x1, y0); else if (oy < -0.3) pa(x0, y1, x1, y1); }
      troca(1); Q.quad([x0 + ox, y0 + oy, x0, y0, h, 0, 0], [x1 + ox, y0 + oy, x1, y0, h, 0, 0], [x1 + ox, y1 + oy, x1, y1, h, 0, 0], [x0 + ox, y1 + oy, x0, y1, h, 0, 0]); }
    else if (o.kind === 'watertower' || o.kind === 'silo') { troca(1); const r = o.r || 14, h = o.h || 60, [a, b] = offAt(o.x, o.y, h), p = (i) => { const x = Math.cos(i / 12 * TAU) * r, y = Math.sin(i / 12 * TAU) * r; return [o.x + a + x, o.y + b + y, o.x + x, o.y + y, h, 0, 0]; }; for (let i = 0; i < 12; i++) Q.tri([o.x + a, o.y + b, o.x, o.y, h, 0, 0], p(i), p(i + 1)); }
    else if (o.kind === 'tree') { solta(); const { S, v } = this.copa(o), [a, b] = offAt(o.x, o.y, o.h), cx = o.x + a + v, cy = o.y + b + v * 0.3, s = S / 2, z = o.h * 0.95; this.arvores([[o, (q) => { const p = (i, j) => [cx + i * s, cy + j * s, o.x + v + i * s, o.y + v * 0.3 + j * s, z, i / 2 + 0.5, j / 2 + 0.5]; q.push(...p(-1, -1), ...p(1, -1), ...p(1, 1), ...p(-1, -1), ...p(1, 1), ...p(-1, 1)); }]], 1); } }
  solta(); return A;
};
Gpu.mapaSol = function (view) { // a cena vista do sol: guarda a altura do que tapa cada raio
  const g = this.gl, sx = Sol.dx, sy = Sol.dy, H = 210, N = 2048, q = [], passo = 80, w = Math.ceil((view.x1 - view.x0 + Math.abs(sx) * H + 40) / passo) * passo, h = Math.ceil((view.y1 - view.y0 + Math.abs(sy) * H + 40) / passo) * passo, tx = w / N, ty = h / N; // anda de ponto em ponto: a sombra não treme
  const x0 = Math.floor((Math.min(view.x0, view.x0 + sx * H) - 20) / tx) * tx, y0 = Math.floor((Math.min(view.y0, view.y0 + sy * H) - 20) / ty) * ty, V = this.solV = [x0, y0, x0 + w, y0 + h], Z = this.alvo('sol', N, N, 'DEPTH_COMPONENT24', false, true);
  this.vai(Z, false); g.enable(g.DEPTH_TEST); g.depthFunc(g.LESS); g.clearDepth(1); g.clear(g.DEPTH_BUFFER_BIT); this.usa('geo', GL_GEO_V, GL_GEO); this.u({ uV: V });
  const Q = this.lista(), A = [], P = (x, y, z) => [x + sx * z, y + sy * z, x, y, z, 0, 0], seg = (ax, ay, az, bx, by, bz, l) => { const a = P(ax, ay, az), b = P(bx, by, bz), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / d * l / 2, ny = (b[0] - a[0]) / d * l / 2, m = (p, k) => [p[0] + nx * k, p[1] + ny * k, ...p.slice(2)]; Q.quad(m(a, 1), m(b, 1), m(b, -1), m(a, -1)); };
  const poli = (L, z0, z1) => { for (let i = 1; i < L.length - 1; i++) Q.tri(P(...L[0], z1), P(...L[i], z1), P(...L[i + 1], z1)); if (z1 > z0) L.forEach((p, i) => { const n = L[(i + 1) % L.length]; Q.quad(P(...p, z0), P(...n, z0), P(...n, z1), P(...p, z1)); }); };
  const ret = (x, y, l, a, r) => { const c = Math.cos(r || 0), s = Math.sin(r || 0); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + c * i * l / 2 - s * j * a / 2, y + s * i * l / 2 + c * j * a / 2]); }, disco = (x, y, r) => Array.from({ length: 10 }, (_, i) => [x + Math.cos(i / 10 * TAU) * r, y + Math.sin(i / 10 * TAU) * r]);
  rendGrid.query(V[0] - Math.abs(sx) * H, V[1] - Math.abs(sy) * H, V[2] + Math.abs(sx) * H, V[3] + Math.abs(sy) * H, q);
  for (const o of q) { if (o.down !== undefined || o.removed) continue; const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0);
    switch (o.kind) {
      case 'bld': if (o.vols) { for (const t of o.vols) poli([[t.x0, t.y0], [t.x1, t.y0], [t.x1, t.y1], [t.x0, t.y1]], t.z0, t.z1); break; } if (o.h >= 8) poli([[o.x0, o.y0], [o.x1, o.y0], [o.x1, o.y1], [o.x0, o.y1]], 0, o.h); break;
      case 'canopy': poli([[o.x0, o.y0], [o.x1, o.y0], [o.x1, o.y1], [o.x0, o.y1]], o.h - 5, o.h); break;
      case 'tree': { const { S, v } = this.copa(o), z = o.h * 0.95, h = S / 2; A.push([o, (L) => { const p = (i, j) => [o.x + v + i * h + sx * z, o.y + v * 0.3 + j * h + sy * z, o.x, o.y, z, i / 2 + 0.5, j / 2 + 0.5]; L.push(...p(-1, -1), ...p(1, -1), ...p(1, 1), ...p(-1, -1), ...p(1, 1), ...p(-1, 1)); }]); if (o.type !== 'bush') seg(o.x, o.y, 0, o.x + v * 0.8, o.y, z * 0.8, 2.6 * o.size); break; }
      case 'lamp': seg(o.x, o.y, 0, o.x, o.y, o.h, 2.4); if (o.style === 'arm') { seg(o.x, o.y, o.h, o.hx, o.hy, o.h, 2); poli(ret(o.hx, o.hy, 11, 6, Math.atan2(o.hy - o.y, o.hx - o.x)), o.h, o.h); } else poli(disco(o.x, o.y, 4), o.h, o.h); break;
      case 'tlight': seg(o.x, o.y, 0, o.x, o.y, o.h, 2.2); seg(o.x, o.y, o.h, o.hx, o.hy, o.h, 2); poli(ret(o.hx, o.hy, 5, 12, o.a), o.h - 6, o.h); break;
      case 'billboard': for (const k of [-0.3, 0.3]) seg(o.x + c * OD_PW * k, o.y + s * OD_PW * k, 0, o.x + c * OD_PW * k, o.y + s * OD_PW * k, o.h, 2.6); poli(ret(o.x, o.y, OD_PW, 3, o.rot), o.h, o.h + OD_PH * 0.9); break;
      case 'busstop': poli(ret(o.x, o.y, 46, 14, o.a), o.h - 2, o.h); for (const k of [-19, 19]) { const x = o.x + Math.cos(o.a) * k, y = o.y + Math.sin(o.a) * k; seg(x, y, 0, x, y, o.h, 1.6); } break;
      case 'phone': seg(o.x, o.y, 0, o.x, o.y, o.h, 1.8); poli(disco(o.x, o.y, 6), o.h, o.h); break;
      case 'flood': seg(o.x, o.y, 0, o.x, o.y, o.h, 2.6); break;
      case 'watertower': case 'silo': poli(disco(o.x, o.y, o.r || 14), o.kind === 'silo' ? 0 : (o.h || 60) * 0.55, o.h || 60); if (o.kind !== 'silo') seg(o.x, o.y, 0, o.x, o.y, (o.h || 60) * 0.55, (o.r || 14) * 0.9); break;
    } }
  this.u({ uFolha: 0, uTipoG: 1 }); this.solta(Q.v); this.arvores(A, 2); g.disable(g.DEPTH_TEST); return Z;
};
Gpu.sombraOn = function () { return Sol.a > 0.02 && this.on('sombras'); };
Gpu.sombra = function (ctx, view) {
  const a = 0.36 * Dia.sol * SOMBRA_K() * Dia.comSol(); if (!this.sombraOn() || !this.quadro(view)) return; const Z = this.mapaSol(view), G = this.alturas(view), D = AJUSTE.dia;
  this.vai(); this.usa('sombra', GL_TELA, GL_SOMBRA); this.u({ ...this.comum, uZ: Z.t, uG: G.t, uSm: this.solV, uS: [Sol.dx, Sol.dy], uCor: Ar.puxa(D.corDaSombra, 'alto', AJUSTE.ar.sombra).map((v) => v / 255), uK: [Math.min(0.9, a / 0.36 * D.sombra), AJUSTE.gpu.maciez], uNu: Nuvens.textura(this.gl), uNv: [...Nuvens.vento().map((v) => v % AJUSTE.nuvens.tamanho), AJUSTE.nuvens.tamanho, Nuvens.forca()] }); this.cheia(); Nuvens.feita = frameNo; this.cola(ctx, 'multiply');
};

/* ---------- 4) reflexo planar: o chão molhado, as poças, o rio e o mar espelham a cena ---------- */
// A cena é desenhada de cabeça para baixo, como se continuasse embaixo do chão (é assim que um espelho deitado funciona), numa tela à parte.
// A placa de vídeo cola esse desenho só onde tem água, entortando com as ondinhas e borrando conforme a aspereza do piso.
let ESPELHO = 1; // 1 = normal; negativo = desenhando a cena espelhada (usado em offAt)
const glEspelho = () => GL_MAPA + GL_RUIDO + GL_FRES + GL_ONDA + `in vec2 uv; out vec4 o; uniform sampler2D uR,uTipo,uPo,uG; uniform vec4 uQ,uC[14]; uniform vec2 uD; uniform float uT; uniform int uNoite; // uQ = molhado, força, chuva, ondas
void main(){ vec2 w=mundo(uv); if(uNoite==1&&texelFetch(uG,ivec2(gl_FragCoord.xy),0).w>.5){ o=vec4(0.); return; } // de noite vem por último: não passa por cima de prédio, copa nem carro
  float livre=1.; if(uNoite==1) for(int i=0;i<14;i++){ if(uC[i].w<=0.) break; vec2 d=w-uC[i].xy; float c=cos(uC[i].z),s=sin(uC[i].z); d=abs(vec2(c*d.x+s*d.y,c*d.y-s*d.x))-vec2(uC[i].w,11.); livre=min(livre,smoothstep(-1.,1.5,max(d.x,d.y))); }
  float po=texture(uPo,uv).r; int t=int(texture(uTipo,w/vec2(${WORLD_W}.,${WORLD_H}.)).r*255.+.5); float k=0.,lod=1.,on=0.;
  if(t==4){ k=.62; lod=1.2; on=2.4; } else { float m=uQ.x; k=t==1||t==5?m*.42:t==2||t==6?m*.3:0.; lod=2.6-m*.7; on=.8; float fino=.75+.5*ru(w*.09); k*=fino; if(po>.02){ k=mix(k,.85,po); lod=mix(lod,.3,po); on=mix(on,1.1,po); } }
  k*=uQ.y*livre; if(k<.01){ o=vec4(0.); return; }
  vec2 q=t==4?vec2(w.x*.06+uT*.35,w.y*.13-uT*.5):po>.02?w*.22+uT*.4:w*.5; float e=.6; vec2 n=vec2(ru(q+vec2(e,0))-ru(q-vec2(e,0)),ru(q+vec2(0,e))-ru(q-vec2(0,e))); if(uQ.z>.02&&(t==4||po>.02)) n+=(vec2(ru(w*.5+uT*3.),ru(w*.5+40.-uT*3.))-.5)*uQ.z*.8;
  if(t==4&&uOn.y+uOn.w>.001) n=-onda(w,forcaOnda(w)).xy*.9+n*.35; k=min(.97,k*espelha(uCam-w,n*.5)); // a crista entorta o reflexo; de lado espelha mais
  vec4 c=vec4(0.); for(int i=0;i<5;i++){ float f=float(i)-2.; vec2 s=uv+(n*on*3.+vec2(0.,f*lod*.9))*uD; c+=textureLod(uR,s,lod)*(3.-abs(f)); } c/=9.; o=c*k; }`;
Gpu.temAgua = function (v) { for (let y = v.y0; y <= v.y1; y += 45) for (let x = v.x0; x <= v.x1; x += 45) if (groundAt(x, y) === SF.WATER) return true; return false; };
Gpu.tela2 = function (id, view, r) { // tela 2D auxiliar na mesma posição da câmera
  const w = Math.ceil(canvas.width * r), h = Math.ceil(canvas.height * r), c = this[id] || (this[id] = makeCanvas(w, h)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const g = c.getContext('2d'), z = w / (view.x1 - view.x0); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h); g.setTransform(z, 0, 0, z, -view.x0 * z, -view.y0 * z); g._z = z; return g;
};
Gpu.sobe = function (id, c, mip) { const T = this.subidas || (this.subidas = {}); return (T[id] = this.tex({ t: T[id], fonte: c, vira: true, pre: true, mip })); }; // manda uma tela 2D para a placa
Gpu.reflexo = function (ctx, view, noite) {
  if (!this.on('reflexo') || !altaQ() || !this.quadro(view)) return; const A = AJUSTE.gpu, wet = clamp(Weather.wet || 0, 0, 1), T = Game.time;
  if (!noite) { this.temRef = wet > 0.06 || this.temAgua(view); if (this.temRef) { const m = this.tela2('poC', view, 0.5); m.fillStyle = '#000'; m.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0); m.fillStyle = '#fff';
    if (wet > 0.06 && Weather.puddleGrid) { Weather.puddlesNear(view.x0 - 40, view.y0 - 40, view.x1 + 40, view.y1 + 40, _pq); const s = ultraQ() ? 0.35 + 0.65 * clamp(wet / 0.7, 0, 1) : 1; m.globalAlpha = clamp((wet - 0.05) / 0.4, 0, 1); m.beginPath(); for (const p of _pq) { if (p.mud) continue; m.moveTo(p.x + p.rx * s, p.y); m.ellipse(p.x, p.y, p.rx * s * 0.97, p.ry * s * 0.97, 0, 0, TAU); } m.fill(); } this.sobe('po', this.poC); } }
  if (!this.temRef) return; const n = clamp((Cam.dark - 0.05) / 0.4, 0, 1); if (noite && n < 0.03) return;
  const g = this.tela2('refC', view, 0.5), L = [], al = A.alcance; rendGrid.query(view.x0 - 170, view.y0 - 170, view.x1 + 170, view.y1 + 170, L); for (const o of L) o._e = Math.hypot((o.cx === undefined ? o.x : o.cx) - Cam.x, (o.cy === undefined ? o.y : o.cy) - Cam.y); L.sort((a, b) => b._e - a._e);
  const B0 = { ...WS_BASE }; Object.assign(WS_BASE, { ctx: g, z: g._z, zs: g._z, tx: -view.x0 * g._z, ty: -view.y0 * g._z }); ESPELHO = -al; EM_BATCH.on = !!noite; EM_BATCH.norm = new Path2D(); EM_BATCH.big = new Path2D(); EM_BATCH.n = 0; if (noite) g.globalCompositeOperation = 'lighter';
  try { for (const o of L) { if (o.down !== undefined || o.removed) continue;
    if (o.kind === 'bld') { ESPELHO = 1; let [ox, oy] = bldOffset(o); ESPELHO = -al; const nx = ox, ny = oy; Formas.passa(o, -ox * al, -oy * al, (t, bx, by, tx, ty) => Formas.paredes(t, bx, by, tx, ty, noite ? (...a) => wallWindows(g, t, ...a, true) : (...a) => (wsUse(g, t) ? wallFast : drawWall)(g, t, ...a), nx, ny), ox, oy); } // as paredes viradas para a câmera, crescendo para baixo do chão
    else if (noite) { if (o.kind === 'lamp' || o.kind === 'tlight' || o.kind === 'totem' || o.kind === 'flood' || o.kind === 'billboard') { drawTallEmissive(g, o); g.globalAlpha = 1; g.globalCompositeOperation = 'lighter'; } }
    else if (o.kind === 'tree' || o.kind === 'lamp' || o.kind === 'tlight' || o.kind === 'busstop' || o.kind === 'canopy') { g.save(); drawTall(g, o); g.restore(); } } } finally { ESPELHO = 1; EM_BATCH.on = false; Object.assign(WS_BASE, B0); }
  if (noite && EM_BATCH.n) { g.fillStyle = 'rgba(255,186,105,0.95)'; g.fill(EM_BATCH.norm); g.fillStyle = 'rgba(255,214,150,0.9)'; g.fill(EM_BATCH.big); }
  const R = this.sobe('ref', this.refC, true), C = new Float32Array(56), G = noite ? this.alturas(view) : null; if (noite) { let i = 0; const c1 = (c) => { if (i < 14 && inView(view, c.x, c.y, 60)) C.set([c.x, c.y, c.a, c.m.L / 2], 4 * i++); }; if (player && Game.state !== 'menu') c1(player); else if (MenuCar.on) c1(MenuCar); Traffic.cars.forEach(c1); }
  this.vai(); this.usa('espelho', GL_TELA, glEspelho()); this.u({ ...this.comum, ...Ondas.comum(), uR: R, uTipo: this.tipo, uPo: this.subidas.po, uG: G ? G.t : this.tipo, uQ: [suave(0.05, 0.7, wet), A.forcaReflexo * (noite ? 1.5 * n : 1), Weather.rain || 0, 1], uC: C, uD: [1 / (view.x1 - view.x0), 1 / (view.y1 - view.y0)], uT: T, uNoite: noite ? 1 : 0 }); this.cheia(); this.cola(ctx, noite ? 'screen' : 'source-over');
};

/* ---------- 5) partículas na placa de vídeo ---------- */
// Até 24 mil ao mesmo tempo. Cada uma guarda lugar, velocidade, altura, cor e idade na memória da placa, e é ela quem calcula peso, vento em
// redemoinho, quique no chão e na parede e o empurrão do ar do seu carro. O jogo só avisa onde nascem.
const GL_PART = `layout(location=0) in vec4 a0; layout(location=1) in vec4 a1; layout(location=2) in vec4 a2; layout(location=3) in vec4 a3;`; // lugar+vida, velocidade+vida toda, tamanho+tipo+sorte+transparência, cor
const GL_ANDA = GL_MAPA + GL_RUIDO + GL_PART + `uniform float uDt,uT; uniform vec4 uCar; uniform sampler2D uG; uniform int uTemG; out vec4 b0; out vec4 b1; out vec4 b2; out vec4 b3;
void main(){ b0=a0; b1=a1; b2=a2; b3=a3; gl_Position=vec4(2.); gl_PointSize=1.; if(a0.w<=0.||uDt<=0.) return; int t=int(a2.y+.5); vec3 p=a0.xyz,v=a1.xyz; float s=a2.z; b0.w=a0.w-uDt;
  if(t==0||t==4){ vec2 q=p.xy*.016+vec2(uT*.13,s*3.); float e=.35; vec2 rd=vec2(ru(q+vec2(0,e))-ru(q-vec2(0,e)),ru(q-vec2(e,0))-ru(q+vec2(e,0)))*(t==0?46.:90.); vec2 ar=rd+vec2(8.,3.)*(.7+.5*sin(uT*.4)); vec2 d=p.xy-uCar.xy; ar+=uCar.zw*.55*exp(-dot(d,d)/900.); // o ar gira, venta e vai atrás do carro
    v.xy+=(ar-v.xy)*(1.-exp(-uDt*1.7)); v.z=mix(v.z,t==0?5.:14.,uDt); b2.x=a2.x+uDt*(t==0?a2.x*.55+3.:0.); }
  else { v.xy*=exp(-uDt*(t==1?1.5:1.1)); v.z-=260.*uDt; }
  vec3 n=p+v*uDt; if(n.z<0.){ n.z=0.; float q=t==1?.45:t==3?.2:0.; v.z=-v.z*q; v.xy*=.6; if(t==2) b0.w=min(b0.w,.1); }
  if(uTemG==1&&t!=0){ vec2 c=(n.xy-uV.xy)/(uV.zw-uV.xy); if(c.x>0.&&c.x<1.&&c.y>0.&&c.y<1.){ vec4 g=textureLod(uG,vec2(c.x,1.-c.y),0.); if(g.w>.5&&g.w<2.5&&g.z>n.z+4.){ n.xy=p.xy; v.xy*=-.4; } } } // bateu na parede: volta
  b0.xyz=n; b1.xyz=v; }`;
const GL_PINTA_V = GL_MAPA + GL_PART + `uniform int uModo; uniform float uPx; out vec2 q; flat out vec4 cor; flat out vec4 inf; void main(){ q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; int t=int(a2.y+.5); bool acesa=t==1||t==4; if(a0.w<=0.||acesa!=(uModo==1)){ gl_Position=vec4(2.); return; }
  float k=a0.w/a1.w; vec2 c=a0.xy+(a0.xy-uCam)*a0.z*PAR,d; if(t==0){ float a=a2.z*6.28+(a2.z-.5)*(a1.w-a0.w)*1.6,s=sin(a),o=cos(a); d=mat2(o,s,-s,o)*q*a2.x*1.55; }
  else if(t==4) d=q*1.6; else { vec2 r=a1.xy*(1.+a0.z*PAR)+(a0.xy-uCam)*a1.z*PAR; float l=length(r)+.01; r/=l; float L=t==1?clamp(l*.026,1.,8.):t==2?clamp(l*.022,.8,5.):a2.x*.5,W=max(t==1?.42*(.5+.5*k):t==2?a2.x*.24:a2.x*.5,uPx); d=r*q.x*L-r*L+vec2(-r.y,r.x)*q.y*W; }
  gl_Position=naTela(c+d); cor=vec4(a3.rgb,a2.w); inf=vec4(k,a2.z,float(t),a1.w); }`;
const GL_PINTA = GL_RUIDO + `in vec2 q; flat in vec4 cor; flat in vec4 inf; out vec4 o; uniform int uModo; uniform float uF; uniform vec3 uL; void main(){ float k=inf.x,r=length(q); int t=int(inf.z+.5);
  if(uModo==1){ if(r>1.) discard; vec3 c=t==4?vec3(1.,.36,.06)*(.7+.3*sin(inf.y*90.+k*40.)):mix(vec3(.9,.12,.02),mix(vec3(1.,.5,.12),vec3(1.,.9,.66),smoothstep(.55,.95,k)),smoothstep(.1,.55,k)); c*=pow(1.-r*.9,1.3)*uF*smoothstep(0.,.2,k); o=vec4(c,0.); return; }
  if(t==0){ if(r>1.) discard; float n=fb(q*2.1+inf.y*50.),e=.12+(1.-k)*.5,a=smoothstep(e,e+.6,(1.-r)*1.1+(n-.5)*1.7)*(1.-r*r); a*=cor.a*min(1.,(1.-k)*7.)*k; vec3 nn=normalize(vec3(q+(vec2(fb(q*2.1+inf.y*50.+vec2(.2,0)),fb(q*2.1+inf.y*50.+vec2(0,.2)))-n)*-3.,1.)); o=vec4(min(cor.rgb*(.82+.26*dot(nn,uL)),vec3(1.))*a,a); return; } // volume: um lado claro e outro escuro, rasgando com o tempo
  float a=cor.a*smoothstep(1.,.5,r)*min(1.,k*2.); o=vec4(min(cor.rgb+(t==2?.35*smoothstep(.4,0.,length(q-vec2(.5,-.3))):0.),vec3(1.))*a,a); }`;
const PGPU = { N: 24000, i: 0, fila: [], T: 0, vivo: 0, tipo: { smoke: 0, steam: 0, exhaust: 0, dust: 0, areia: 0, spark: 1, water: 2, mud: 2, grao: 3, brasa: 4 } };
PGPU.on = () => Gpu.on('particulas') && AJUSTE.particulas.ligado;
PGPU.monta = function () {
  const g = Gpu.gl; this.b = [0, 1].map(() => { const buf = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, buf); g.bufferData(g.ARRAY_BUFFER, this.N * 64, g.DYNAMIC_COPY); const mk = (div) => { const v = g.createVertexArray(); g.bindVertexArray(v); g.bindBuffer(g.ARRAY_BUFFER, buf); for (let i = 0; i < 4; i++) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, 4, g.FLOAT, false, 64, i * 16); g.vertexAttribDivisor(i, div); } return v; }; return { buf, anda: mk(0), pinta: mk(1) }; });
  g.bindVertexArray(Gpu.vao); this.tf = g.createTransformFeedback(); this.a = 0;
};
{ // toda partícula que o jogo solta entra na fila (a cor e o rumo ainda podem mudar neste quadro)
  const antes = Particles.emit; Particles.emit = function (type, ...a) { const n = this.list.length, u = this.list[n - 1]; antes.call(this, type, ...a); const p = this.list[this.list.length - 1]; if (p && p !== u && PGPU.tipo[p.type] !== undefined && Gpu.gl && PGPU.on()) PGPU.fila.push(p); };
}
PGPU.anda = function (view) {
  const g = Gpu.gl; if (!this.b) this.monta(); const F = this.fila, r = Math.random, m = ultraQ() ? 1.5 : 1, D = []; const dt = clamp(Game.time - this.T, 0, 0.05); this.T = Game.time;
  for (const p of F) { const t = this.tipo[p.type], N = Particles.NUVEM[p.type], n = Math.max(1, Math.round((t === 0 ? 4 : 3) * m * AJUSTE.gpu.quantas)), c = Gpu.rgb(p.type === 'dust' && p.c || (N ? N[1] : p.type === 'mud' ? '#4e3220' : p.type === 'grao' ? p.c || '#d8c48e' : '#c6dfee')); p.gpu = true;
    for (let i = 0; i < n; i++) { const e = t === 0 ? p.size * 0.9 : 1.2, esp = t === 0 ? 9 : t === 1 ? 46 : 16, l = p.life * (0.7 + r() * 0.6), q = i ? 1 : 0; D.push(p.x + (r() - 0.5) * 2 * e, p.y + (r() - 0.5) * 2 * e, p.z || (t === 0 ? 2 : 0), l, p.vx * (1 - q * r() * 0.35) + (r() - 0.5) * 2 * esp * q, p.vy * (1 - q * r() * 0.35) + (r() - 0.5) * 2 * esp * q, (p.vz || 0) * (1 - q * r() * 0.5), l, t === 0 ? p.size * (0.65 + r() * 0.4) : p.size * (0.7 + r() * 0.5), t, r(), t === 0 ? N[0] * 0.4 : t === 2 ? (p.type === 'mud' ? 0.85 : 0.55) : 0.9, c[0], c[1], c[2], 0); this.vivo = Math.max(this.vivo, Game.time + l + 0.1); } }
  F.length = 0; if (this.vivo < Game.time) return false; if (this.vivo - Game.time > 30) this.vivo = Game.time + 5; const A = this.b[this.a], B = this.b[1 - this.a];
  if (D.length) { g.bindBuffer(g.ARRAY_BUFFER, A.buf); const n = Math.min(D.length / 16, this.N), d = new Float32Array(D.slice(0, n * 16)), k = Math.min(n, this.N - this.i); g.bufferSubData(g.ARRAY_BUFFER, this.i * 64, d.subarray(0, k * 16)); if (n > k) g.bufferSubData(g.ARRAY_BUFFER, 0, d.subarray(k * 16)); this.i = (this.i + n) % this.N; }
  const G = Gpu.G; Gpu.vai(Gpu.alvo('um', 1, 1), false); Gpu.usa('anda', GL_ANDA, 'out vec4 o; void main(){ o=vec4(0.); }', ['b0', 'b1', 'b2', 'b3']); const c = Game.state === 'menu' ? null : player; Gpu.u({ uV: Gpu.vG || Gpu.comum.uV, uDt: dt, uT: Game.time % 1000, uCar: c ? [c.x, c.y, c.vx || 0, c.vy || 0] : [1e6, 0, 0, 0], uG: G ? G.t : Gpu.tipo, uTemG: G ? 1 : 0 });
  g.bindVertexArray(A.anda); g.bindBuffer(g.ARRAY_BUFFER, null); g.enable(g.RASTERIZER_DISCARD); g.bindTransformFeedback(g.TRANSFORM_FEEDBACK, this.tf); g.bindBufferBase(g.TRANSFORM_FEEDBACK_BUFFER, 0, B.buf); g.beginTransformFeedback(g.POINTS); g.drawArrays(g.POINTS, 0, this.N); g.endTransformFeedback(); g.bindBufferBase(g.TRANSFORM_FEEDBACK_BUFFER, 0, null); g.bindTransformFeedback(g.TRANSFORM_FEEDBACK, null); g.disable(g.RASTERIZER_DISCARD); g.bindVertexArray(Gpu.vao); this.a = 1 - this.a; return true;
};
PGPU.pinta = function (modo, f) { // 0 = fumaça, poeira, água e terra; 1 = faísca e brasa (acesas)
  const g = Gpu.gl, s = Gpu.sol(); Gpu.usa('pinta', GL_PINTA_V, GL_PINTA); Gpu.u({ ...Gpu.comum, uModo: modo, uF: f || 1, uPx: 0.55 / (Cam.zoom * RS), uL: s[3] ? s.slice(0, 3) : [-0.45, -0.5, 0.74] }); g.enable(g.BLEND); g.blendFunc(g.ONE, modo ? g.ONE : g.ONE_MINUS_SRC_ALPHA); g.bindVertexArray(this.b[this.a].pinta); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, this.N); g.disable(g.BLEND); g.bindVertexArray(Gpu.vao);
};
{ const d = Particles.draw, e = Particles.drawEmissive, sem = function (f, ctx) { const L = this.list; if (!PGPU.on()) return f.call(this, ctx); this.list = L.filter((p) => !p.gpu); f.call(this, ctx); this.list = L; };
  Particles.draw = function (ctx) { sem.call(this, d, ctx); if (!PGPU.on() || !Gpu.quadro(Cam.view)) return; const v = PGPU.anda(Cam.view); if (v) { Gpu.vai(); PGPU.pinta(0); Gpu.cola(ctx); } PGPU.tem = v; };
  Particles.drawEmissive = function (ctx) { sem.call(this, e, ctx); }; }

/* ---------- 6) materiais emissivos + brilho HDR + luz volumétrica ---------- */
// Tudo que tem luz própria (lâmpada, farol, freio, semáforo, letreiro, janela, faísca) entra numa imagem com força de verdade, muito acima do branco.
// A sobra de luz se espalha em 6 tamanhos de brilho, como numa lente, e no fim é comprimida (nada estoura). O ar é somado em fatias de altura.
const GL_LUZ = `in vec3 w; in vec2 uv; out vec4 o; void main(){ float r=length(uv); if(r>1.) discard; o=vec4(w*(exp(-r*r*9.)+.12*(1.-r)*(1.-r)),1.); }`;
const GL_LUZ_V = `layout(location=0) in vec2 aP; layout(location=1) in vec3 aW; layout(location=2) in vec2 aU; uniform vec4 uV; out vec3 w; out vec2 uv; void main(){ w=aW; uv=aU; gl_Position=vec4((aP.x-uV.x)/(uV.z-uV.x)*2.-1.,1.-(aP.y-uV.y)/(uV.w-uV.y)*2.,0.,1.); }`;
const GL_AR = GL_MAPA + GL_RUIDO + GL_LUZES + `in vec2 uv; out vec4 o; uniform sampler2D uG,uZ,uFac; uniform vec4 uSm,uAr; uniform vec2 uS; uniform vec3 uCorSol; uniform float uT; // uAr = postes, farol, sol, neblina
float alto(vec2 g){ vec2 t=vec2((g.x-uSm.x)/(uSm.z-uSm.x),1.-(g.y-uSm.y)/(uSm.w-uSm.y)); return (1.-textureLod(uZ,t,0.).r)*400.; }
void main(){ vec2 w=mundo(uv); vec4 G=textureLod(uG,uv,0.); float z0=G.w>.5?G.z:0.; vec3 c=vec3(0.);
  if(uAr.x>0.){ for(int k=0;k<6;k++){ float z=4.+float(k)*11.; if(z<z0) continue; vec2 p=uCam+(w-uCam)/(1.+PAR*z); float den=.35+1.3*smoothstep(.25,.75,fb(p*.017+vec2(uT*.035,z*.02))); vec3 s=vec3(0.); // só o ar acima do telhado: a luz não atravessa prédio
      for(int i=0;i<uN;i++){ if(uLc[i].a>.5) continue; float h=uLp[i].z; bool poste=uLd[i].w>.5; float d=length(p-uLp[i].xy); if(d>uLp[i].w) continue; if(poste){ if(z>h) continue; float r=(h-z)*1.25+5.; s+=uLc[i].rgb*smoothstep(r,r*.25,d)*(9./(r+5.)); } else { float e=length(vec2(d,z-h)); s+=uLc[i].rgb*.35*exp(-e*e/420.); } }
      c+=s*den; } c*=uAr.x*.2; c+=texture(uFac,uv).rgb*uAr.y*(.72+.5*smoothstep(.2,.8,fb(w*.012+vec2(uT*.03,0.)))); }
  if(uAr.z>0.){ vec2 d=normalize(uS+1e-5); float lit=0.,n=0.,j=hs(floor(w*1.5)); for(int k=0;k<14;k++){ float z=(float(k)+j)*9.; if(z<z0) continue; vec2 g=uCam+(w-uCam)/(1.+PAR*z)+uS*z; n++; if(alto(g)>z+3.) continue; vec2 q=vec2(dot(g,vec2(-d.y,d.x))*.03,dot(g,d)*.0035+uT*.01); lit+=smoothstep(.46,.78,fb(q)+.1*uAr.w); } c+=uCorSol*lit/14.*uAr.z; } // cada fatia pergunta ao mapa de sombras se o sol chega ali
  o=vec4(c,1.); }`;
const GL_FINAL = GL_MAPA + GL_RUIDO + `in vec2 uv; out vec4 o; uniform sampler2D uE,uAr2; uniform vec4 uB; uniform vec2 uPx; uniform float uT; // uB = brilho, pó, exposição, -
vec3 b(float l){ vec2 e=uPx*exp2(l); vec3 s=textureLod(uE,uv,l).rgb*4.; s+=(textureLod(uE,uv+vec2(e.x,0),l).rgb+textureLod(uE,uv-vec2(e.x,0),l).rgb+textureLod(uE,uv+vec2(0,e.y),l).rgb+textureLod(uE,uv-vec2(0,e.y),l).rgb)*2.; s+=textureLod(uE,uv+e,l).rgb+textureLod(uE,uv-e,l).rgb+textureLod(uE,uv+vec2(e.x,-e.y),l).rgb+textureLod(uE,uv-vec2(e.x,-e.y),l).rgb; return s/16.; }
void main(){ vec3 c=(b(1.)*.3+b(2.)*.34+b(3.)*.4+b(4.)*.42+b(5.)*.36+b(6.)*.28)*uB.x; vec3 a=vec3(0.); for(int i=0;i<5;i++) a+=texture(uAr2,uv+(i==0?vec2(0.):vec2(i<3?float(i)*2.-3.:0.,i<3?0.:float(i)*2.-7.))*uPx).rgb; a/=5.;
  if(uB.y>0.){ vec2 w=mundo(uv); float s=0.; for(int k=0;k<2;k++){ float C=k==0?23.:37.; vec2 g=w/C+float(k)*9.,i=floor(g),h=vec2(hs(i),hs(i+31.)); vec2 m=i+.5+.38*vec2(sin(uT*(.2+h.x*.3)+h.x*40.),cos(uT*(.17+h.y*.3)+h.y*40.)); float d=length(g-m)*C; s+=smoothstep(.95,.2,d)*(.4+.6*sin(uT*(.6+h.y)+h.x*30.)*.5+.3); } a+=a*s*5.*uB.y; } // pó só aparece dentro da luz
  c=1.-exp(-(c+a)*uB.z); c+=(hs(gl_FragCoord.xy)-.5)/255.; c=max(c,0.); o=vec4(c,max(c.r,max(c.g,c.b))); }`;
Gpu.emissivos = function (view) { // junta tudo que tem luz própria: desenho (janelas, letreiros) + pontos com força HDR
  const g = this.gl, A = AJUSTE.gpu.emissivos, n = 0.12 + 0.88 * Dia.noite, W = Math.ceil(canvas.width / 2), H = Math.ceil(canvas.height / 2), T = Game.time, e = this.tela2('emC', view, 0.5); e.globalCompositeOperation = 'lighter';
  EM_BATCH.on = true; EM_BATCH.norm = new Path2D(); EM_BATCH.big = new Path2D(); EM_BATCH.n = 0; for (const o of _talls) if (o.kind !== 'lamp' && o.kind !== 'tlight') { drawTallEmissive(e, o); e.globalAlpha = 1; e.globalCompositeOperation = 'lighter'; } EM_BATCH.on = false; if (EM_BATCH.n) { e.fillStyle = 'rgba(255,186,105,0.55)'; e.fill(EM_BATCH.norm); e.fillStyle = 'rgba(255,214,150,0.5)'; e.fill(EM_BATCH.big); }
  Particles.drawEmissive(e); Events.drawEmissive && Events.drawEmissive(e, view);
  const Q = this.lista(), p = (x, y, r, hex, f) => { if (f < 0.02 || !inView(view, x, y, r + 40)) return; const c = this.rgb(hex).map((v) => v * f), k = (i, j) => [x + i * r, y + j * r, ...c, i, j]; Q.quad(k(-1, -1), k(1, -1), k(1, 1), k(-1, 1)); };
  const carro = (c, eu, freia, pisca, re) => { if (!inView(view, c.x, c.y, 60)) return; const I = carLightsInfo(c), Z = (eu ? Profile.zones : c.zones) || {}, dia = 0.35 + 0.65 * n; for (const s of [-1, 1]) { p(I.fx + I.nx * s, I.fy + I.ny * s, 7, '#fff1cf', A.farol * dia * (eu ? playerLamp(s) : Z.f > 0.85 ? 0 : 0.9)); if (!(Z.r > 0.85)) p(I.rx + I.nx * s, I.ry + I.ny * s, freia ? 7 : 5, '#ff1c10', A.freio * dia * (freia ? 1 : 0.28)); if (re) p(I.rx + I.nx * s * 0.5, I.ry + I.ny * s * 0.5, 5, '#ffffff', A.freio * 0.6); }
    if (pisca && (T * 2.6) % 1 < 0.5) for (const [x, y] of [[I.fx, I.fy], [I.rx, I.ry]]) p(x + I.nx * pisca * 1.2, y + I.ny * pisca * 1.2, 6, '#ff9a14', A.freio * 0.8); };
  for (const c of Traffic.cars) carro(c, false, c.braking || c.hitT > 0 || c.v < 3, c.lcBlink || (c.state === 'turn' || c.sEnd - c.s < 150 ? c.blink : 0)); if (player && Game.state !== 'menu') carro(player, true, player.braking || key.hb(), 0, player.rev); else if (MenuCar.on) carro(MenuCar, false, MenuCar.v < 90, 0);
  for (const o of _talls) { if (o.down !== undefined) continue; if (o.kind === 'lamp' && !o.broken && !(Dia.apaga && Dia.posteApagado(o.hx * 7 + o.hy * 13))) { const [a, b] = offAt(o.hx, o.hy, o.h); p(o.hx + a, o.hy + b, 9, lightHex(o.col), A.poste); } else if (o.kind === 'tlight') { const [a, b] = offAt(o.hx, o.hy, o.h), s = lightState(o.node, o.axis, T), y = s === 'R' ? -5 : s === 'Y' ? 0 : 5; p(o.hx + a - Math.sin(o.a) * y, o.hy + b + Math.cos(o.a) * y, 6, s === 'R' ? '#ff2418' : s === 'Y' ? '#ffa800' : '#1cff6a', A.semaforo * (0.4 + 0.6 * n)); } }
  if (n > 0.3 && this.feitos) { e.globalAlpha = 1; for (const [k, f] of this.feitos) { if (!f[1]) continue; const [x, y] = k.split('|').map(Number), a = f.a, c = Pbr.coberto(x, y); if (!c) continue; e.save(); e.translate(x, y); e.rotate(a); this.carro(e, k, 1, 0.5 * c); e.restore(); } } // brilho da lataria também transborda
  const t = this.sobe('em', this.emC), E = this.alvoMip('E', W, H); this.vai(E); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); this.usa('copia', GL_TELA, 'in vec2 uv; out vec4 o; uniform sampler2D uX; uniform float uF; void main(){ vec3 c=texture(uX,uv).rgb; o=vec4(c*c*uF,1.); }'); this.u({ uX: t, uF: A.letreiro * (0.3 + 0.7 * Dia.noite) }); this.cheia();
  this.usa('luz', GL_LUZ_V, GL_LUZ); this.u({ uV: this.comum.uV }); this.solta(Q.v); g.disable(g.BLEND); if (PGPU.tem && PGPU.on()) PGPU.pinta(1, A.faisca); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, E.t); g.generateMipmap(g.TEXTURE_2D); return E;
};
Gpu.alvoMip = function (id, w, h) { const g = this.gl, a = this.alvo(id, w, h, 'RGBA16F'); if (!a.mip) { a.mip = 1; g.bindTexture(g.TEXTURE_2D, a.t); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); } return a; };
Gpu.fachos = function (view) { // desenho dos fachos de farol, já recortados pelos raios (atrás de obstáculo o ar fica escuro)
  const g = this.tela2('facC', view, 0.5), CO = luzSprite(CONE, AJUSTE.noite.farol, 1); g.globalCompositeOperation = 'lighter'; const f = (P, x, y, a, len, k) => { g.save(); if (P) g.clip(P); g.translate(x, y); g.rotate(a); g.globalAlpha = Math.min(1, k); g.drawImage(CO, -4, -len / 4, len, len / 2); g.globalAlpha = Math.min(1, k * 0.9); g.drawImage(CO, -4, -len * 0.11, len * 1.04, len * 0.22); g.restore(); };
  for (const c of Traffic.cars) if (inView(view, c.x, c.y, 300)) { const I = carLightsInfo(c), len = c.big ? 300 : 250; f(Raio.farol(c, 0, I.fx, I.fy, c.a, len), I.fx, I.fy, c.a, len, 0.8); }
  if (MenuCar.on && Game.state === 'menu') { const I = carLightsInfo(MenuCar); f(Raio.farol(MenuCar, 0, I.fx, I.fy, MenuCar.a, 300), I.fx, I.fy, MenuCar.a, 300, 0.8); }
  if (player && Game.state !== 'menu') { const I = carLightsInfo(player), base = player.highBeam ? 520 : 360; for (const s of [-1, 1]) { const k = playerLamp(s); if (k <= 0.01) continue; const len = base * (0.45 + 0.55 * k), x = I.fx + I.nx * s, y = I.fy + I.ny * s, a = player.a + s * 0.03; f(Raio.farol(player, s, x, y, a, len), x, y, a, len, 0.55 * k); } }
  return this.sobe('fac', this.facC);
};
Gpu.final = function (ctx, view) {
  if (!this.on('brilho') || !this.quadro(view)) return false; const g = this.gl, A = AJUSTE.volumetrica, B = AJUSTE.gpu, nev = clamp(Dia.nevoa || 0, 0, 1), chu = clamp(Weather.rain || 0, 0, 1), noi = clamp((Cam.dark - 0.1) / 0.5, 0, 1), W = Math.ceil(canvas.width / 2), H = Math.ceil(canvas.height / 2);
  const G = this.alturas(view), E = this.emissivos(view), o = Dia.sol > 0.04 ? Dia.dourada() : 0, sol = this.sombraOn() ? Dia.sol * Dia.comSol() * A.sol * (o * 0.34 + nev * 0.24 * (0.3 + 0.7 * o)) : 0, ar = Vol.on() ? (A.ar + A.neblina * nev + A.chuva * chu) * noi : 0, V = this.alvo('ar', W, H, 'RGBA16F');
  const fac = ar > 0.01 ? this.fachos(view) : this.tipo; this.vai(V); if (Vol.on() && (ar > 0.01 || sol > 0.01)) { this.usa('ar', GL_TELA, GL_AR); this.u({ ...this.comum, uG: G.t, uZ: sol > 0.01 ? this.alvos.sol.t : this.tipo, uFac: fac, uSm: this.solV || [0, 0, 1, 1], uS: [Sol.dx, Sol.dy], uCorSol: this.corSol(), uAr: [ar * A.postes * 1.5, ar * 1.1, sol > 0.01 ? sol : 0, nev], uT: Game.time % 1000 }); this.cheia(); }
  this.vai(); this.usa('final', GL_TELA, GL_FINAL); this.u({ ...this.comum, uE: E.t, uAr2: V.t, uB: [B.brilhoHDR, A.poeirinha * (0.25 + 0.75 * noi), B.exposicao, 0], uPx: [1 / W, 1 / H], uT: Game.time % 1000 }); this.cheia(); if (PGPU.tem && PGPU.on()) PGPU.pinta(1, 1.1); this.cola(ctx, 'screen'); return true;
};

/* ---------- segurança ---------- */
Gpu.cai = function (e) { this.erro = e; this.gl = null; console.warn('placa de vídeo: voltando ao jeito antigo', e && e.message); }; // qualquer problema na placa: o jogo segue desenhado pelo processador
for (const k of ['quadro', 'chao', 'carros', 'carro', 'parados', 'sombra', 'reflexo', 'final']) { const f = Gpu[k]; Gpu[k] = function (...a) { if (!this.on()) return false; try { return f.apply(this, a); } catch (e) { this.cai(e); return false; } }; }
for (const k of ['anda', 'pinta']) { const f = PGPU[k]; PGPU[k] = function (...a) { if (!Gpu.gl) return false; try { return f.apply(this, a); } catch (e) { Gpu.cai(e); return false; } }; }
Gpu.aquece = function () { // monta todos os programas logo ao abrir, para não travar na primeira chuva ou na primeira batida
  for (const [n, v, f, t] of [['normal', GL_TELA, GL_NORMAL], ['chao', GL_CHAO_V, GL_CHAO], ['carro', GL_CARRO_V, GL_CARRO], ['geo', GL_GEO_V, GL_GEO], ['sombra', GL_TELA, GL_SOMBRA], ['espelho', GL_TELA, glEspelho()], ['pinta', GL_PINTA_V, GL_PINTA], ['anda', GL_ANDA, 'out vec4 o; void main(){ o=vec4(0.); }', ['b0', 'b1', 'b2', 'b3']], ['luz', GL_LUZ_V, GL_LUZ], ['ar', GL_TELA, GL_AR], ['final', GL_TELA, GL_FINAL], ...this.EXTRA]) this.usa(n, v, f, t);
};
{ const l = Gpu.liga; Gpu.liga = function () { l.call(this); if (this.gl) try { this.aquece(); } catch (e) { this.cai(e); } }; }
// computador que não aguenta: depois da nitidez automática chegar no mínimo, tira uma parte pesada de cada vez (trocar o gráfico traz tudo de volta)
Gpu.leve = {}; Gpu.alivia = function () { const k = ['definicao', 'reflexo', 'sombras', 'borrao', 'brilho', 'mato', 'fundo', 'ondas', 'chao', 'particulas', 'carros', 'foco'].find((q) => this.on(q)); if (!k) return false; this.leve[k] = 1; return true; };
