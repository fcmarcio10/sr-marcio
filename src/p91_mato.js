/* ============================ MATO DE VERDADE: instâncias na placa de vídeo ============================ */
// Um desenho só de touceira (9 folhas em pé) é repetido milhares de vezes pela placa numa tacada, cada uma com lugar, tamanho, giro e cor próprios.
// O mesmo para florzinhas, folhas caídas e pedrinhas. Tudo nasce pela posição (não mexe no sorteio do mapa) e fica preso ao chão.
// A cor de cada touceira é a cor do chão embaixo dela: se ali o chão não é verde (calçada, rua, telhado, água), não nasce nada.
const Mato = { N: 9, lote: new Set() };
const MATO_FLOR = [[1, 0.95, 0.9], [1, 0.8, 0.16], [0.97, 0.45, 0.62], [0.66, 0.5, 0.95], [1, 0.5, 0.16]], MATO_FOLHA = { tree: [[0.5, 0.36, 0.13], [0.62, 0.5, 0.16], [0.42, 0.24, 0.1], [0.36, 0.42, 0.14]], ipeY: [[0.98, 0.78, 0.1], [0.93, 0.68, 0.06]], ipeP: [[0.9, 0.45, 0.72], [0.8, 0.35, 0.62]] };
// dados de um bloco do chão: 9 números por item = x, y, tamanho, giro, r, g, b, tipo (0 mato, 1 flor, 2 folha, 3 pedra), sorte
Mato.semeia = function (ch, cx, cy) {
  const c = this.olho || (this.olho = makeCanvas(128, 128)), q = this.olhoC || (this.olhoC = c.getContext('2d', { willReadFrequently: true })), X = cx * CHUNK, Y = cy * CHUNK, A = AJUSTE.mato, L = [], O = [];
  q.drawImage(ch.cv, 0, 0, 128, 128); const D = q.getImageData(0, 0, 128, 128).data, cor = (x, y) => { const i = (clamp((y - Y) / 4 | 0, 0, 127) * 128 + clamp((x - X) / 4 | 0, 0, 127)) * 4; return [D[i] / 255, D[i + 1] / 255, D[i + 2] / 255]; };
  const verde = (k) => k[1] > k[0] * 1.03 && k[1] > k[2] * 1.25 && k[1] > 0.12, livre = (x, y) => verde(cor(x - 6, y)) && verde(cor(x + 6, y)) && verde(cor(x, y - 6)) && verde(cor(x, y + 6)); // placa, cerca e calçada pertinho: não tapa
  const campos = (World.pitches || []).filter((p) => p.x0 < X + CHUNK && p.x1 > X && p.y0 < Y + CHUNK && p.y1 > Y), roca = PLANTIOS.filter((p) => p.x0 < X + CHUNK && p.x1 > X && p.y0 < Y + CHUNK && p.y1 > Y), em = (R, x, y) => R.some((p) => x > p.x0 && x < p.x1 && y > p.y0 && y < p.y1);
  const rural = (REGIONS[regionKeyAt(X + CHUNK / 2, Y + CHUNK / 2)] || {}).rural || 0, P = A.passo;
  for (let gy = Math.ceil(Y / P); gy * P < Y + CHUNK; gy++) for (let gx = Math.ceil(X / P); gx * P < X + CHUNK; gx++) {
    const h = hash2(gx * 7 + 11, gy * 13 + 5), x = gx * P + (hash2(gx + 91, gy) - 0.5) * P * 1.5, y = gy * P + (hash2(gx, gy + 57) - 0.5) * P * 1.5, s = groundAt(x, y);
    if (s === SF.EARTH || s === SF.SAND || s === SF.DIRT) { if (h < A.pedras * (s === SF.EARTH ? 1 : 0.35)) { const k = cor(x, y), m = 0.85 + hash2(gx, gy) * 0.5; L.push([x, y, 0.6 + Math.pow(hash2(gy, gx), 3) * 1.5, h * 400, k[0] * m, k[1] * m, k[2] * m, 3, h]); } continue; }
    if (s !== SF.GRASS && s !== SF.FIELD) continue; const k = cor(x, y); if (!verde(k)) { if (h < A.pedras * 0.5) L.push([x, y, 0.5 + h * 6, h * 400, k[0], k[1], k[2], 3, h]); continue; }
    if (Mata.dentro(x, y) || em(roca, x, y)) continue; const moita = Mato.ru(x / 62, y / 62), fino = Mato.ru(x / 17 + 40, y / 17), campo = em(campos, x, y); // moita: onde o mato cresce junto
    const d = campo ? 0.25 : clamp(0.16 + (moita - 0.34) * 1.9 + (fino - 0.5) * 0.5 + rural * 0.16, 0.05, 1); if (h > d || !livre(x, y)) continue;
    const alto = campo ? 1.3 : (A.altura + rural * A.alturaRoca) * (0.55 + moita * 0.75) * (0.75 + hash2(gx + 5, gy + 9) * 0.55), sec = Math.max(0, Mato.ru(x / 140 + 9, y / 140) - 0.62) * 1.2, m = 0.98 + hash2(gx + 31, gy + 77) * 0.4;
    L.push([x, y, alto, h * 900, (k[0] * 0.92 + (0.62 - k[0]) * sec * 0.6) * m, (k[1] * 1.06 + (0.56 - k[1]) * sec * 0.5) * m, k[2] * m, 0, hash2(gx + 3, gy)]);
    if (!campo && moita > 0.56 && hash2(gx + 17, gy + 23) < A.flores) { const f = MATO_FLOR[(Mato.ru(x / 90, y / 90 + 70) * 9 | 0) % 5]; L.push([x + 1.5, y - 1, 1.15 + h * 0.9, h * 700, f[0], f[1], f[2], 1, h]); }
  }
  const T = []; rendGrid.query(X - 50, Y - 50, X + CHUNK + 50, Y + CHUNK + 50, T);
  for (const o of T) { if (o.kind !== 'tree' || o.type === 'bush' || o.type === 'palm' || o.type === 'pine') continue; const C = MATO_FOLHA[o.type] || MATO_FOLHA.tree, n = A.folhas * o.size | 0; // folhas caídas em volta do tronco
    for (let i = 0; i < n; i++) { const a = hash2(o.x + i * 7, o.y) * TAU, r = Math.sqrt(hash2(o.x, o.y + i * 5)) * 42 * o.size, x = o.x + Math.cos(a) * r + 4, y = o.y + Math.sin(a) * r + 3; if (x < X || y < Y || x >= X + CHUNK || y >= Y + CHUNK) continue; const s = groundAt(x, y); if (s === SF.WATER || s === SF.BRIDGE || s === SF.ROAD && hash2(x, y) > 0.3) continue; const k = C[(hash2(i, o.x) * C.length) | 0], m = 0.75 + hash2(i, o.y) * 0.5; O.push([x, y, 0.95 + hash2(i, 3) * 0.75, a * 9, k[0] * m, k[1] * m, k[2] * m, 2, hash2(i, 9)]); } }
  L.sort((a, b) => a[8] - b[8]); return [new Float32Array(L.filter((v) => !v[7]).flat()), new Float32Array(L.filter((v) => v[7]).concat(O).flat())];
};
Mato.ru = (x, y) => { const i = Math.floor(x), j = Math.floor(y), s = (t) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), a = hash2(i, j), b = hash2(i + 1, j), c = hash2(i, j + 1), d = hash2(i + 1, j + 1); return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v; };

const GL_MATO_I = `layout(location=0) in vec4 iP; layout(location=1) in vec3 iC; layout(location=2) in vec2 iK;`;
const GL_VENTO = `uniform float uT; vec2 vento(vec2 p,float fase){ float g=.5+.3*sin(uT*.3-p.x*.0026-p.y*.0009)+.2*sin(uT*.13+p.y*.0018),w=.75+g*.3; float b=(sin(uT*w+fase)*.75+sin(uT*w*2.3+fase*1.7)*.25)*(.3+g*.85); return vec2(b,b*.35); }`; // o mesmo vento das árvores
// folhas em pé: cada uma são 3 triângulos que afinam até a ponta, abrindo para os lados e caindo com o peso; o vento empurra só a ponta
const GL_MATO_V = GL_MAPA + GL_RUIDO + GL_MATO_I + GL_VENTO + `uniform vec4 uCar[7]; uniform float uPx; uniform vec4 uL; out vec4 c;
void main(){ int b=gl_VertexID/9,v=gl_VertexID%9; float i=float(b),s1=fract(iK.y*17.3+i*.618),s2=fract(iK.y*41.7+i*.381),h=iP.z*(.65+.5*s2); int[9] T=int[9](0,0,1,0,1,1,1,1,2); int[9] S=int[9](0,1,0,1,1,0,0,1,0); float t=float(T[v])*.5,l=v==8?0.:float(S[v])*2.-1.;
  float a=iP.w+i*2.39996+s1*.9; vec2 d=vec2(cos(a),sin(a)),n=vec2(-d.y,d.x); float abre=.35+.75*s1; vec2 p=iP.xy+d*.5*s2; float jeito=ru(iP.xy*.03)*9.; vec2 ponta=d*h*abre*(t*.6+t*t*.5)+vec2(cos(jeito),sin(jeito))*h*.38*t*t+vento(iP.xy,iP.w+i*.4)*(.16*h)*t*t*1.5; float z=h*(1.-.35*abre*t)*t;
  for(int k=0;k<7;k++){ if(uCar[k].w<=0.) break; vec2 q=iP.xy-uCar[k].xy; float e=length(q),f=smoothstep(uCar[k].w,uCar[k].w*.4,e); ponta+=q/max(e,.1)*f*h*.9*t; z*=1.-f*.7; } // deita quando um carro passa
  p+=ponta+n*l*max(.24+.055*h,.7*uPx)*(1.-.45*t*2.*.5); p+=(p-uCam)*z*PAR; gl_Position=naTela(p);
  float luz=mix(.58,1.36,t)*(1.+.16*dot(d,uL.xy)*t)+uL.w*t*t*.12; c=vec4(iC*luz*(.9+.2*s2),1.); }`;
const GL_MATO = `in vec4 c; out vec4 o; void main(){ o=vec4(min(c.rgb,1.),1.)*c.a; }`;
// miudezas deitadas no chão: sombra da touceira, flor, folha e pedrinha (a forma sai da conta, sem imagem)
const GL_MIUDO_V = GL_MAPA + GL_RUIDO + GL_MATO_I + GL_VENTO + `uniform vec4 uL; out vec2 q; flat out vec4 c; flat out float k; out vec2 l;
void main(){ q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; k=iK.x; c=vec4(iC,iK.y); float a=iP.w,s=k<.5?iP.z*1.05:iP.z*1.25,z=k>.5&&k<1.5?4.:0.; vec2 r=vec2(cos(a),sin(a)),p=k<.5?q*vec2(1.,.8)*s-uL.xy*iP.z*.35:vec2(r.x*q.x-r.y*q.y,r.y*q.x+r.x*q.y)*s; if(k>.5&&k<1.5) p+=vento(iP.xy,iP.w)*.7; p+=iP.xy; p+=(p-uCam)*z*PAR; l=k<.5?vec2(0.):vec2(dot(uL.xy,r),dot(uL.xy,vec2(-r.y,r.x))); gl_Position=naTela(p); }`;
const GL_MIUDO = GL_RUIDO + `in vec2 q; flat in vec4 c; flat in float k; in vec2 l; out vec4 o; uniform float uSom;
void main(){ float r=length(q),e=fwidth(r)*1.2; vec3 w=c.rgb; float a;
  if(k<.5){ a=smoothstep(1.,.15,r)*.34*uSom; o=vec4(vec3(.02,.05,.03)*a,a); return; }
  if(k<1.5){ float g=atan(q.y,q.x),n=5.+floor(c.a*3.),p=.58+.36*abs(cos(g*n*.5)); a=smoothstep(p+e,p-e,r); w*=.72+.4*r; w=mix(w,vec3(.95,.72,.12),smoothstep(.3+e,.3-e,r)); }
  else if(k<2.5){ vec2 f=vec2(q.x,q.y*(2.1+c.a)); float p=length(vec2(f.x,f.y/max(.25,1.-.55*q.x))); a=smoothstep(1.+e*2.,1.-e*2.,p); w*=.82+.3*step(0.,q.y)+.12*dot(q,l); w*=1.-.35*smoothstep(.16,.0,abs(q.y)); }
  else { float p=.72+.22*ru(vec2(atan(q.y,q.x)*1.6+4.,c.a*50.)); a=smoothstep(p+e,p-e,r); w*=.86+.5*dot(q,l)*.9+.14*ru(q*4.+c.a*30.); }
  o=vec4(clamp(w,0.,1.)*a,a); }`;
Mato.manda = function (ch, cx, cy) { // manda o bloco para a placa (uma vez)
  const g = Gpu.gl, M = ch.mato = { de: ch, n: [], v: [], b: [] }; for (const d of this.semeia(ch, cx, cy)) { const v = g.createVertexArray(), b = g.createBuffer(); g.bindVertexArray(v); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, d, g.STATIC_DRAW); for (const [i, n, o] of [[0, 4, 0], [1, 3, 16], [2, 2, 28]]) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, g.FLOAT, false, 36, o); g.vertexAttribDivisor(i, 1); } M.n.push(d.length / 9); M.v.push(v); M.b.push(b); }
  g.bindVertexArray(Gpu.vao); this.lote.add(ch); if (this.lote.size > maxChunks() + 8) for (const c of this.lote) if (frameNo - c.used > 60) { for (let i = 0; i < 2; i++) { g.deleteVertexArray(c.mato.v[i]); g.deleteBuffer(c.mato.b[i]); } c.mato = null; this.lote.delete(c); } return M;
};
// tela com bordas lisas (4 amostras por ponto): folha fina não serrilha nem pisca quando a câmera anda
Mato.lisa = function (w, h) { const g = Gpu.gl; let m = this.ms; if (!m || m.gl !== g || m.w !== w || m.h !== h) { if (m && m.gl === g) { g.deleteFramebuffer(m.fb); g.deleteRenderbuffer(m.rb); } m = this.ms = { gl: g, w, h, fb: g.createFramebuffer(), rb: g.createRenderbuffer() }; g.bindRenderbuffer(g.RENDERBUFFER, m.rb); g.renderbufferStorageMultisample(g.RENDERBUFFER, Math.min(4, g.getParameter(g.MAX_SAMPLES)), g.RGBA8, w, h); g.bindFramebuffer(g.FRAMEBUFFER, m.fb); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.RENDERBUFFER, m.rb); } return m; };
Mato.desenha = function (ctx, view, tudo) {
  if (!Gpu.on('mato') || !Gpu.quadro(view)) return false; const g = Gpu.gl, A = AJUSTE.mato, W = canvas.width, H = canvas.height, V = []; let cota = tudo ? 99 : 1;
  if (this.gl !== g) { this.gl = g; this.lote.clear(); for (const c of chunks.values()) c.mato = null; }
  const x0 = Math.floor(view.x0 / CHUNK), x1 = Math.floor(view.x1 / CHUNK), y0 = Math.floor(view.y0 / CHUNK), y1 = Math.floor(view.y1 / CHUNK); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const c = chunks.get(y * 1000 + x); if (!c) continue; if (!c.mato && cota > 0) { this.manda(c, x, y); cota--; } if (c.mato) V.push(c.mato); }
  if (cota > 0 && !tudo) for (const [k, c] of chunks) if (!c.mato && c.used === frameNo) { this.manda(c, k % 1000, Math.floor(k / 1000)); break; } // prepara um bloco vizinho por quadro, antes de aparecer
  this.n = V.reduce((s, m) => s + m.n[0] + m.n[1], 0); if (!this.n) return true;
  const m = this.lisa(W, H), R = Gpu.alvo('mato', W, H, 'RGBA8'), S = Gpu.sol(), car = new Float32Array(28); let n = 0; const poe = (c) => { if (n < 7 && inView(view, c.x, c.y, 40)) { const a = Math.cos(c.a) * c.m.L * 0.25, b = Math.sin(c.a) * c.m.L * 0.25; for (const s of n < 6 ? [1, -1] : [1]) car.set([c.x + a * s, c.y + b * s, 0, c.m.W * 0.95], n++ * 4); } }; if (player && Game.state !== 'menu') poe(player); else if (MenuCar.on && MenuCar.m) poe(MenuCar); for (const c of Traffic.cars) poe(c);
  const L = S[3] ? [S[0], S[1], S[2], S[3]] : [-0.45, -0.5, 0.74, 0], f = Math.min(1, A.quantidade[Settings.quality] || 0); Gpu.vai(R); g.bindFramebuffer(g.FRAMEBUFFER, m.fb); g.viewport(0, 0, W, H); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
  const U = { uV: Gpu.comum.uV, uCam: Gpu.comum.uCam, uT: Game.time, uL: L, uCar: car, uPx: 1 / (Cam.zoom * RS), uSom: 0.65 + 0.35 * L[3] };
  Gpu.usa('miudo', GL_MIUDO_V, GL_MIUDO); Gpu.u(U); for (const c of V) if (c.n[0]) { g.bindVertexArray(c.v[0]); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, c.n[0] * f | 0); } // sombra no pé de cada touceira
  Gpu.usa('mato', GL_MATO_V, GL_MATO); Gpu.u(U); for (const c of V) if (c.n[0]) { g.bindVertexArray(c.v[0]); g.drawArraysInstanced(g.TRIANGLES, 0, this.N * 9, c.n[0] * f | 0); }
  Gpu.usa('miudo', GL_MIUDO_V, GL_MIUDO); Gpu.u(U); for (const c of V) if (c.n[1]) { g.bindVertexArray(c.v[1]); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, c.n[1]); } // flor, folha e pedra por cima
  g.disable(g.BLEND); g.bindFramebuffer(g.READ_FRAMEBUFFER, m.fb); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, R.fb); g.blitFramebuffer(0, 0, W, H, 0, 0, W, H, g.COLOR_BUFFER_BIT, g.NEAREST);
  Gpu.vai(); Gpu.usa('matoc', GL_TELA, GL_MATOC); Gpu.u({ uX: R.t }); Gpu.cheia(); Gpu.cola(ctx); return true;
};
const GL_MATOC = 'in vec2 uv; out vec4 o; uniform sampler2D uX; void main(){ o=texture(uX,uv); }';
{ const f = Mato.desenha; Mato.desenha = function (...a) { if (!Gpu.on()) return false; try { return f.apply(this, a); } catch (e) { Gpu.cai(e); return false; } }; }
ALTO_SO.mato = 1; Gpu.EXTRA.push(['mato', GL_MATO_V, GL_MATO], ['miudo', GL_MIUDO_V, GL_MIUDO], ['matoc', GL_TELA, GL_MATOC]);
