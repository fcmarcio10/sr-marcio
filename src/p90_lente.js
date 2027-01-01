/* ============================ LENTE: borrão de velocidade e desfoque de fundo ============================ */
// Os dois são feitos na placa de vídeo por cima da imagem pronta. Sem placa (ou no Médio e no Baixo) a imagem fica como era.

/* ---------- 1) borrão de velocidade (motion blur) ---------- */
// Como numa câmera de verdade: o que anda em relação à câmera deixa um rastro curto. O seu carro anda junto com a câmera, por isso fica nítido;
// prédio alto passa mais rápido que o chão e borra mais; carro do trânsito borra no rumo dele. Não mexe na câmera: nada treme.
const GL_BORRAO = GL_MAPA + `in vec2 uv; out vec4 o; uniform sampler2D uC,uG; uniform vec2 uVel; uniform vec4 uEu,uB[12]; uniform vec2 uBv[12]; uniform vec2 uPasso; uniform vec3 uF; // uF = nítido perto, longe, força perto
bool dentro(vec2 w,vec4 b,float m){ vec2 d=w-b.xy; float c=cos(b.z),s=sin(b.z); d=abs(vec2(c*d.x+s*d.y,c*d.y-s*d.x)); return d.x<b.w+m&&d.y<b.w*.46+m; }
void main(){ vec2 w=mundo(uv); vec4 G=textureLod(uG,uv,0.); float z=G.w>.5?G.z:0.; if(dentro(w,uEu,1.5)&&z<20.){ o=vec4(0.); return; } vec2 v=-uVel*(1.+z*PAR);
  if(z<20.) for(int i=0;i<12;i++){ if(uB[i].w<=0.) break; if(dentro(w,uB[i],1.)){ v=uBv[i]-uVel; break; } }
  v*=mix(uF.z,1.,smoothstep(uF.x,uF.y,length(w-uEu.xy))); vec2 d=v*uPasso; float px=length(d*vec2(textureSize(uC,0))); if(px<.7){ o=vec4(0.); return; }
  vec3 s=vec3(0.); float n=0.; for(int i=0;i<15;i++){ float t=(float(i)-7.)/14.; vec2 q=uv+d*t; if(dentro(w+v*t,uEu,2.)) continue; s+=textureLod(uC,q,0.).rgb; n++; } // o carro não suja o rastro
  float a=smoothstep(.7,1.6,px); if(n<.5) a=0.; o=vec4(s/max(n,1.)*a,a); }`;
/* ---------- 2) desfoque de fundo (depth of field) ---------- */
// Só quando você não está dirigindo: menu, telas abertas por cima do jogo e câmera de cinema. O foco fica no carro (ou no lugar mostrado).
const GL_FOCO = GL_MAPA + `in vec2 uv; out vec4 o; uniform sampler2D uC,uG; uniform vec4 uO; uniform vec2 uPx; // uO = foco x, y, tamanho do desfoque, raio nítido
float cr(vec2 u){ vec4 G=textureLod(uG,u,0.); float z=G.w>.5?G.z:0.; vec2 w=mundo(u); return uO.z*clamp(smoothstep(uO.w,uO.w*4.2,length(w-uO.xy))+z*.0045,0.,1.); }
void main(){ float r=cr(uv); vec3 c=textureLod(uC,uv,0.).rgb; if(r<.6){ o=vec4(0.); return; } vec3 s=c; float n=1.;
  for(int i=1;i<56;i++){ float a=float(i)*2.39996,q=sqrt(float(i)/56.)*r; vec2 u=uv+vec2(cos(a),sin(a))*q*uPx; vec3 k=textureLod(uC,u,0.).rgb; float l=dot(k,vec3(.3,.59,.11)),p=smoothstep(q-1.5,q+.5,cr(u))*(1.+5.*l*l*l*l); s+=k*p; n+=p; } // luz forte vira bolinha, como em lente de verdade; o que está nítido não escorre
  float a=smoothstep(.6,1.8,r); o=vec4(s/n*a,a); }`;
const Lente = { vx: 0, vy: 0, px: 0, py: 0, f: 0, t: 0, x: 0, y: 0 };
Lente.borrao = () => (Gpu.on('borrao') && AJUSTE.borrao[Settings.borrao]) || 0;
Lente.anda = function (dt) { // velocidade da câmera, lisa (sem contar o empurrão e a tremida da batida)
  const dx = Cam.x - this.px, dy = Cam.y - this.py; this.px = Cam.x; this.py = Cam.y; if (dt < 0.001) return; const k = 1 - Math.exp(-14 * dt);
  if (Math.hypot(dx, dy) > 150) { this.vx = this.vy = 0; return; } this.vx += (dx / dt - this.vx) * k; this.vy += (dy / dt - this.vy) * k; // salto de lugar (reposicionar, cena nova) não borra
};
{ const u = updateCamera; updateCamera = function (dt) { u(dt); Lente.anda(dt); }; }
Lente.alvo = function () { // onde focar e quanto: [x, y, força]
  const s = Screens.current; if (typeof Apresenta !== 'undefined' && Apresenta.on) return [Cam.x, Cam.y, 0.75]; if (Game.carregando) return null;
  if (Game.state === 'menu' && MenuCar.on) return [MenuCar.x, MenuCar.y, s === 'screen-main' || !s ? 0.8 : 1.3];
  return player && Game.state === 'paused' ? [player.x, player.y, 1] : null;
};
Lente.desenha = function (ctx, view) {
  const t = performance.now() / 1000, dt = clamp(t - this.t, 0, 0.1); this.t = t; const D = Gpu.on('foco') ? this.alvo() : null; if (D) { this.x = D[0]; this.y = D[1]; } this.f += ((D ? D[2] : 0) - this.f) * (1 - Math.exp(-6 * dt)); // entra e sai macio
  const C = [1 / canvas.width, 1 / canvas.height], copia = () => Gpu.sobe('tela', canvas);
  if (this.f > 0.03 && Gpu.on('foco') && Gpu.quadro(view)) { const G = Gpu.alturas(view), T = copia(); Gpu.vai(); Gpu.usa('foco', GL_TELA, GL_FOCO); Gpu.u({ ...Gpu.comum, uC: T, uG: G.t, uO: [this.x, this.y, AJUSTE.foco.tamanho * this.f * canvas.height / 1080, AJUSTE.foco.nitido], uPx: C }); Gpu.cheia(); Gpu.cola(ctx); return 'foco'; }
  const k = this.borrao(), v = Math.hypot(this.vx, this.vy), A = AJUSTE.borrao; if (!k || Game.state !== 'playing' || !player) return ''; const f = suave(A.comeca[0], A.comeca[1], v * 0.3) * k / 1000; if (f * v < 0.3) return ''; // f = tempo de obturador, em segundos
  if (!Gpu.quadro(view)) return ''; const G = Gpu.alturas(view), T = copia(), B = new Float32Array(48), V = new Float32Array(24); let n = 0; for (const c of Traffic.cars) if (n < 12 && inView(view, c.x, c.y, 60)) { B.set([c.x, c.y, c.a, c.m.L / 2], n * 4); V.set([Math.cos(c.a) * (c.v || 0) * f, Math.sin(c.a) * (c.v || 0) * f], n * 2); n++; }
  Gpu.vai(); Gpu.usa('borrao', GL_TELA, GL_BORRAO); Gpu.u({ ...Gpu.comum, uC: T, uG: G.t, uVel: [this.vx * f, this.vy * f], uEu: [player.x, player.y, player.a, player.m.L / 2], uB: B, uBv: V, uPasso: [1 / (view.x1 - view.x0), -1 / (view.y1 - view.y0)], uF: [A.perto[0], A.perto[1], A.perto[2]] }); Gpu.cheia(); Gpu.cola(ctx); return 'borrao';
};
{ const f = Lente.desenha; Lente.desenha = function (...a) { if (!Gpu.on()) { this.f = 0; return ''; } try { return f.apply(this, a); } catch (e) { Gpu.cai(e); return ''; } }; }
ALTO_SO.borrao = ALTO_SO.foco = 1; Gpu.EXTRA.push(['borrao', GL_TELA, GL_BORRAO], ['foco', GL_TELA, GL_FOCO]);
