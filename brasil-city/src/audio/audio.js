// Áudio do jogo: ambiente gravado (chuva, cidade, pássaros, grilos, vento, obra, comércio, indústria,
// rio, mar, mata), motores dos veículos com som 3D (mais baixo quando longe, esquerda/direita),
// buzinas, freios, trovões, sons de interface e de construção e uma trilha suave gerada na hora.
import { Config } from '../core/settings.js';

const FILES = import.meta.glob('./sons/*.mp3', { eager: true, query: '?url', import: 'default' });
const URL_OF = {};
for (const [k, v] of Object.entries(FILES)) URL_OF[k.split('/').pop().replace('.mp3', '')] = v;

const LOOPS = ['chuva_fraca', 'chuva_media', 'chuva_forte', 'cidade', 'passaros', 'grilos', 'vento', 'obra', 'comercio', 'industria', 'amb_rio', 'amb_praia', 'amb_mata', 'amb_roca'];
const LOOP_BUS = { chuva_fraca: 'weather', chuva_media: 'weather', chuva_forte: 'weather', vento: 'weather', cidade: 'urbano', comercio: 'urbano', industria: 'urbano', obra: 'construcao', passaros: 'natureza', grilos: 'natureza', amb_rio: 'natureza', amb_praia: 'natureza', amb_mata: 'natureza', amb_roca: 'natureza' };
// canal de som de cada tipo de veículo
const BUS_VEIC = { moto: 'motos', caminhao: 'caminhoes', entrega: 'caminhoes', lixo: 'caminhoes', bombeiros: 'caminhoes', onibus: 'onibus' };
// motor de cada modelo: 3 ou 4 cilindros, forte, diesel, elétrico, moto de um cilindro ou de vários
const PERFIL = {
  c3: { base: 52, harm: 1.5, onda: 'sawtooth', lp: 480, gan: 0.26, marcha: 11 },
  c4: { base: 46, harm: 2.0, onda: 'sawtooth', lp: 540, gan: 0.27, marcha: 12 },
  forte: { base: 38, harm: 2.0, onda: 'sawtooth', lp: 700, gan: 0.34, marcha: 15 },
  diesel: { base: 30, harm: 1.5, onda: 'square', lp: 260, gan: 0.42, marcha: 8 },
  dieselG: { base: 24, harm: 1.5, onda: 'square', lp: 210, gan: 0.5, marcha: 7 },
  eletrico: { base: 180, harm: 1.0, onda: 'sine', lp: 2400, gan: 0.1, marcha: 999, eletrico: true },
  moto1: { base: 62, harm: 2.0, onda: 'square', lp: 1200, gan: 0.28, marcha: 9 },
  motoPop: { base: 74, harm: 2.01, onda: 'sawtooth', lp: 1400, gan: 0.3, marcha: 12 },
  motoMulti: { base: 110, harm: 2.0, onda: 'sawtooth', lp: 2200, gan: 0.3, marcha: 18 },
  custom: { base: 34, harm: 0.5, onda: 'square', lp: 420, gan: 0.36, marcha: 12 }
};
function perfilDe(v) {
  const n = (v.mk || '').split(':')[1] || '';
  if (n === 'eletrico') return PERFIL.eletrico;
  if (v.type === 'moto') return n === 'scooter' || n === 'cinquentinha' ? PERFIL.moto1 : n === 'motoEsporte' || n === 'bigTrail' ? PERFIL.motoMulti : n === 'motoCustom' ? PERFIL.custom : PERFIL.motoPop;
  if (['caminhao', 'onibus', 'lixo', 'bombeiros'].includes(v.type)) return n.startsWith('carreta') || n === 'onibusArticulado' || n === 'betoneira' || n === 'basculante' ? PERFIL.dieselG : PERFIL.diesel;
  if (['entrega', 'van', 'ambulancia'].includes(v.type) || n === 'picapeTrab' || n === 'picapeCD' || n === 'jipe') return PERFIL.diesel;
  if (n === 'hatchEsporte' || n === 'cupe' || n === 'sedanG' || n === 'policiaSuv' || n === 'suvG') return PERFIL.forte;
  if (n === 'hatch' || n === 'hatchMini' || n === 'hatch2' || n === 'hatchTaxi') return PERFIL.c3;
  return PERFIL.c4;
}

export const Audio = {
  ctx: null, ok: false, bus: {}, buf: {}, loops: {}, voices: [], last: {}, active: 0, levels: {}, music: null,
  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { this.ctx = new AC(); } catch (_) { return; }
    const c = this.ctx;
    this.out = c.createDynamicsCompressor();
    this.out.threshold.value = -14; this.out.ratio.value = 3;
    this.out.connect(c.destination);
    this.masterG = c.createGain(); this.masterG.connect(this.out);
    for (const k of ['music', 'sfx', 'ui', 'weather', 'urbano', 'natureza', 'construcao', 'carros', 'motos', 'caminhoes', 'onibus', 'sirenes']) { const g = c.createGain(); g.connect(this.masterG); this.bus[k] = g; }
    // nomes antigos usados em chamadas: ambiente geral = urbano; veículos = carros
    this.bus.ambient = this.bus.urbano; this.bus.vehicles = this.bus.carros;
    // filtro geral para "abafar" quando a câmera está muito alta
    this.applyVolumes();
    this.ok = true;
    this.loadAll();
    const resume = () => { if (c.state !== 'running') c.resume(); };
    window.addEventListener('pointerdown', resume, { passive: true });
    window.addEventListener('keydown', resume);
  },
  applyVolumes() {
    if (!this.ctx) return;
    const v = Config.s.vol, t = this.ctx.currentTime;
    this.masterG.gain.setTargetAtTime(Config.s.mute ? 0 : v.master / 100, t, 0.05);
    for (const k of ['music', 'sfx', 'ui', 'weather', 'urbano', 'natureza', 'construcao', 'carros', 'motos', 'caminhoes', 'onibus', 'sirenes']) this.bus[k].gain.setTargetAtTime((v[k] ?? 70) / 100, t, 0.05);
  },
  async loadAll() {
    const names = Object.keys(URL_OF);
    for (const n of names) {
      try {
        const r = await fetch(URL_OF[n]);
        const ab = await r.arrayBuffer();
        this.buf[n] = await this.ctx.decodeAudioData(ab);
        // o fundo começa a tocar assim que o arquivo dele chega (não espera os outros)
        if (LOOPS.includes(n) && !this.loops[n]) this.makeLoop(n);
      } catch (_) { /* som indisponível: segue sem ele */ }
    }
  },
  makeLoop(n) {
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = this.buf[n]; src.loop = true;
    src.loopStart = 0.06; src.loopEnd = src.buffer.duration - 0.06;
    const g = c.createGain(); g.gain.value = 0;
    src.connect(g); g.connect(this.bus[LOOP_BUS[n] || 'ambient']);
    // começa num ponto qualquer para os sons não andarem juntos
    src.start(0, Math.random() * src.buffer.duration);
    this.loops[n] = { src, g, level: 0 };
  },
  setLoop(n, v) {
    const L = this.loops[n]; if (!L) return;
    v = Math.max(0, Math.min(1.2, v));
    if (Math.abs(v - L.level) < 0.004) return;
    L.level = v;
    L.g.gain.setTargetAtTime(v, this.ctx.currentTime, 0.8);
  },
  // som solto (gravação), opcionalmente posicionado no mundo
  play(n, opts = {}) {
    if (!this.ok || !this.buf[n]) return null;
    const now = performance.now();
    const minGap = opts.gap ?? 120;
    if (this.last[n] && now - this.last[n] < minGap) return null;
    if (this.active > 10) return null;
    this.last[n] = now;
    const c = this.ctx;
    const src = c.createBufferSource(); src.buffer = this.buf[n];
    src.playbackRate.value = opts.rate || (0.94 + Math.random() * 0.12);
    const g = c.createGain(); g.gain.value = opts.vol ?? 1;
    src.connect(g);
    let node = g;
    if (opts.pos) { const p = this.panner(opts.pos, opts.ref || 30); g.connect(p); node = p; }
    node.connect(this.bus[opts.bus || 'sfx']);
    this.active++;
    src.onended = () => { this.active--; };
    src.start(c.currentTime + (opts.delay || 0));
    return src;
  },
  panner(pos, ref) {
    const p = this.ctx.createPanner();
    p.panningModel = 'equalpower'; p.distanceModel = 'inverse';
    p.refDistance = ref; p.rolloffFactor = 1.3; p.maxDistance = 3000;
    p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z;
    return p;
  },
  // ---------- sons sintetizados de interface e construção ----------
  tone(freqs, dur, type = 'sine', vol = 0.2, bus = 'ui', glide = 0) {
    if (!this.ok) return;
    const c = this.ctx, t = c.currentTime;
    freqs.forEach((f, k) => {
      const o = c.createOscillator(); o.type = type;
      o.frequency.setValueAtTime(f, t + k * dur * 0.6);
      if (glide) o.frequency.exponentialRampToValueAtTime(f * glide, t + k * dur * 0.6 + dur);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t + k * dur * 0.6);
      g.gain.exponentialRampToValueAtTime(vol, t + k * dur * 0.6 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + k * dur * 0.6 + dur);
      o.connect(g); g.connect(this.bus[bus]);
      o.start(t + k * dur * 0.6); o.stop(t + k * dur * 0.6 + dur + 0.05);
    });
  },
  noise(dur, freq, q, vol, bus = 'sfx', type = 'bandpass') {
    if (!this.ok) return;
    const c = this.ctx, t = c.currentTime;
    if (!this.nb) { const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.nb = b; }
    const s = c.createBufferSource(); s.buffer = this.nb;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.bus[bus]);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  },
  ui(kind) {
    const now = performance.now();
    if (this.last['ui_' + kind] && now - this.last['ui_' + kind] < 90) return;
    this.last['ui_' + kind] = now;
    switch (kind) {
      case 'click': this.tone([1300], 0.05, 'sine', 0.08); break;
      case 'tool': this.tone([660, 990], 0.07, 'triangle', 0.09); break;
      case 'open': this.noise(0.18, 1800, 0.8, 0.06, 'ui'); this.tone([520], 0.08, 'sine', 0.05); break;
      case 'close': this.noise(0.14, 1100, 0.8, 0.05, 'ui'); break;
      case 'ok': this.tone([784, 1175], 0.12, 'sine', 0.1); break;
      case 'erro': this.tone([220, 196], 0.13, 'square', 0.04); break;
      case 'alerta': this.tone([880, 660, 880], 0.12, 'triangle', 0.09); break;
      case 'meta': this.tone([523, 659, 784, 1047], 0.18, 'sine', 0.1); break;
      case 'via': this.noise(0.35, 220, 0.7, 0.35, 'sfx', 'lowpass'); this.noise(0.2, 3500, 0.5, 0.05); break;
      case 'construcao': this.noise(0.25, 160, 0.9, 0.45, 'sfx', 'lowpass'); this.tone([310, 470], 0.09, 'triangle', 0.05, 'sfx'); break;
      case 'instalar': this.tone([180, 360], 0.12, 'sawtooth', 0.04, 'sfx', 0.7); this.noise(0.15, 2500, 2, 0.06); break;
      case 'zona': this.tone([440, 554], 0.06, 'sine', 0.05); break;
      case 'demolir': if (!this.play('demolicao', { vol: 0.7, gap: 300, bus: 'construcao' })) this.noise(0.6, 300, 0.5, 0.4, 'construcao', 'lowpass'); break;
    }
  },
  // ---------- motores dos veículos (sintetizados, 3D) ----------
  makeVoice() {
    const c = this.ctx;
    const o1 = c.createOscillator(); o1.type = 'sawtooth';
    const o2 = c.createOscillator(); o2.type = 'square';
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 400; lp.Q.value = 2;
    const g1 = c.createGain(); g1.gain.value = 0.5; const g2 = c.createGain(); g2.gain.value = 0.25;
    o1.connect(g1); o2.connect(g2); g1.connect(lp); g2.connect(lp);
    // ruído de pneu
    if (!this.nb) this.noise(0.01, 100, 1, 0.0001);
    const ns = c.createBufferSource(); ns.buffer = this.nb; ns.loop = true;
    const nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 900; nf.Q.value = 0.6;
    const ng = c.createGain(); ng.gain.value = 0;
    ns.connect(nf); nf.connect(ng);
    const g = c.createGain(); g.gain.value = 0;
    lp.connect(g); ng.connect(g);
    const p = this.panner({ x: 0, y: 0, z: 0 }, 14);
    g.connect(p); p.connect(this.bus.carros);
    o1.start(); o2.start(); ns.start(0, Math.random());
    return { o1, o2, lp, g, ng, nf, p, v: null, busK: 'carros' };
  },
  // escolhe os veículos mais perto do ouvinte e atualiza som de motor, buzina, freio e passagem
  updateVehicles(list, L, dt, rain) {
    if (!this.ok || this.ctx.state !== 'running') return;
    const maxV = Config.s.lighting === 'baixa' ? 5 : 9;
    while (this.voices.length < maxV) this.voices.push(this.makeVoice());
    const t = this.ctx.currentTime;
    this.vt = (this.vt || 0) + dt;
    if (this.vt > 0.25) {
      this.vt = 0;
      const near = [];
      for (const v of list) { const d = (v.x - L.x) ** 2 + (v.z - L.z) ** 2; if (d < 260 * 260) near.push([d, v]); }
      near.sort((a, b) => a[0] - b[0]);
      const pick = near.slice(0, maxV).map((q) => q[1]);
      for (const voice of this.voices) if (voice.v && (voice.v.dead || !pick.includes(voice.v))) voice.v = null;
      for (const v of pick) if (!this.voices.some((q) => q.v === v)) {
        const free = this.voices.find((q) => !q.v);
        if (!free) continue;
        free.v = v; free.pf = perfilDe(v);
        const bk = BUS_VEIC[v.type] || 'carros';
        if (bk !== free.busK) { free.p.disconnect(); free.p.connect(this.bus[bk]); free.busK = bk; }
        free.o1.type = free.pf.onda; free.o2.type = free.pf.eletrico ? 'sine' : 'square';
      }
      // sirenes: até 3 vozes próprias (vai-e-vem para ambulância e bombeiros, "yelp" rápido para a polícia)
      const comSirene = near.filter((q) => q[1].siren && !q[1].dead && q[0] < 700 * 700).slice(0, 3).map((q) => q[1]);
      this.sirenes = this.sirenes || [];
      while (this.sirenes.length < 3) this.sirenes.push(this.makeSirene());
      for (const sv of this.sirenes) if (sv.v && (sv.v.dead || !comSirene.includes(sv.v))) sv.v = null;
      for (const v of comSirene) if (!this.sirenes.some((q) => q.v === v)) { const f = this.sirenes.find((q) => !q.v); if (f) { f.v = v; f.t0 = t; } }
      for (const [d, v] of near.slice(0, 20)) {
        // porta do ônibus abrindo no ponto (chiado do ar e batida), freio a ar dos pesados parando
        if (v.type === 'onibus' && v.dwell > 0 && !v.portaAb) { v.portaAb = true; this.porta(v); }
        if (!v.dwell) v.portaAb = false;
        const pesado = v.type === 'caminhao' || v.type === 'onibus' || v.type === 'lixo' || v.type === 'bombeiros';
        if (pesado && v.brake > 0.5 && v.speed < 3 && v.speed > 0.3 && !v.ar && d < 160 * 160) { v.ar = true; this.ar(v); }
        if (v.speed > 5) v.ar = false;
        // buzina de cada tipo (curta e só de vez em quando, de quem espera há tempo)
        if (v.stuck > 6 && !v.buzinou && Math.random() < 0.05 && d < 200 * 200) { v.buzinou = true; this.buzina(v); }
        if (v.speed > 1) v.buzinou = false;
      }
      // buzina de quem está preso, freio de ônibus, carro passando rente
      for (const [d, v] of near.slice(0, 14)) {
        if (v.type === 'onibus' && v.dwell > 2.5 && !v.hissed) { v.hissed = true; this.play('freio_onibus', { pos: { x: v.x, y: v.y + 1, z: v.z }, vol: 0.45, gap: 1200, bus: 'onibus', ref: 20 }); }
        if (!v.dwell) v.hissed = false;
        if (d < 30 * 30 && v.speed > 11 && !v.passou && L.h < 70) {
          v.passou = true;
          const s = v.type === 'moto' ? 'sfx_moto' : v.type === 'caminhao' || v.type === 'lixo' || v.type === 'bombeiros' ? 'sfx_caminhao' : v.type === 'onibus' ? 'sfx_onibus' : 'sfx_carro';
          this.play(s, { pos: { x: v.x, y: v.y, z: v.z }, vol: 0.5, gap: 900, bus: BUS_VEIC[v.type] || 'carros', ref: 18 });
        }
      }
    }
    for (const voice of this.voices) {
      const v = voice.v;
      if (!v) { voice.g.gain.setTargetAtTime(0, t, 0.15); continue; }
      voice.p.positionX.setTargetAtTime(v.x, t, 0.05); voice.p.positionY.setTargetAtTime(v.y + 0.8, t, 0.05); voice.p.positionZ.setTargetAtTime(v.z, t, 0.05);
      const pf = voice.pf || PERFIL.c4;
      const sp = v.speed || 0;
      const acc = (sp - (v._lsp ?? sp)) / Math.max(0.016, dt);
      v._lsp = sp;
      const carga = Math.max(0, Math.min(1, acc / 2.5)), freando = acc < -0.8 || v.brake > 0.3;
      // efeito Doppler aproximado: velocidade de aproximação em relação ao ouvinte
      const dx = v.x - (this.L ? this.L.x : 0), dz = v.z - (this.L ? this.L.z : 0), dd = Math.hypot(dx, dz) || 1;
      const vr = -((v.hx || 0) * dx + (v.hz || 0) * dz) / dd * sp;
      const dop = Math.max(0.85, Math.min(1.18, 343 / (343 - vr * 3)));
      let rpm;
      if (pf.eletrico) rpm = pf.base + sp * 38;                         // zumbido que sobe com a velocidade
      else {
        // marchas: o giro sobe dentro de cada marcha e cai na troca; marcha lenta parado
        const g = sp < 0.3 ? 0 : (sp % pf.marcha) / pf.marcha;
        if (v._mg !== undefined && g < v._mg - 0.5 && sp > 2) v._troca = 0.25;  // trocou de marcha
        v._mg = g; v._troca = Math.max(0, (v._troca || 0) - dt);
        rpm = pf.base * (1 + (sp < 0.3 ? 0 : 0.5 + g * 0.95)) * (1 + carga * 0.12) * (v._troca > 0 ? 0.88 : 1);
      }
      voice.o1.frequency.setTargetAtTime(rpm * dop, t, 0.07);
      voice.o2.frequency.setTargetAtTime(rpm * pf.harm * dop, t, 0.07);
      // acelerando o som abre (mais agudo e forte); tirando o pé ou freando fica abafado (freio motor)
      voice.lp.frequency.setTargetAtTime(pf.lp * (freando ? 0.7 : 1) + sp * 22 + carga * pf.lp * 0.6, t, 0.1);
      voice.g.gain.setTargetAtTime(pf.gan * (freando ? 0.7 : 1) * (0.85 + carga * 0.3) * (sp < 0.3 && pf.eletrico ? 0.2 : 1), t, 0.2);
      // pneu: chiado que cresce com a velocidade; no molhado vira um som de água espirrando
      voice.ng.gain.setTargetAtTime(Math.min(0.6, sp / 25) * (rain > 0.2 ? 1.8 : 1) * (pf.eletrico ? 1.4 : 1), t, 0.2);
      voice.nf.frequency.setTargetAtTime(rain > 0.2 ? 2600 : 900, t, 0.5);
    }
    // sirenes
    for (const sv of this.sirenes || []) {
      const v = sv.v;
      if (!v) { sv.g.gain.setTargetAtTime(0, t, 0.1); continue; }
      sv.p.positionX.setTargetAtTime(v.x, t, 0.05); sv.p.positionY.setTargetAtTime(v.y + 2, t, 0.05); sv.p.positionZ.setTargetAtTime(v.z, t, 0.05);
      const dx = v.x - (this.L ? this.L.x : 0), dz = v.z - (this.L ? this.L.z : 0), dd = Math.hypot(dx, dz) || 1;
      const vr = -((v.hx || 0) * dx + (v.hz || 0) * dz) / dd * (v.speed || 0);
      const dop = Math.max(0.88, Math.min(1.14, 343 / (343 - vr * 2)));
      const tt = t - sv.t0;
      let f;
      if (v.type === 'policia') f = 700 + 550 * Math.abs(Math.sin(tt * Math.PI * 3.2));      // yelp
      else if (v.type === 'bombeiros') f = 520 + 380 * (0.5 - 0.5 * Math.cos(tt * Math.PI / 2.2)); // vai-e-vem lento
      else f = (Math.floor(tt / 0.55) % 2 ? 960 : 770);                                       // dois tons (ambulância)
      sv.o.frequency.setTargetAtTime(f * dop, t, 0.02);
      sv.g.gain.setTargetAtTime(0.22, t, 0.1);
    }
  },
  makeSirene() {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = 'sawtooth';
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
    const g = c.createGain(); g.gain.value = 0;
    const p = this.panner({ x: 0, y: 0, z: 0 }, 40);
    o.connect(lp); lp.connect(g); g.connect(p); p.connect(this.bus.sirenes);
    o.start();
    return { o, g, p, v: null, t0: 0 };
  },
  // buzina: carro (dois tons), moto (fininha), caminhão e ônibus (grave e longa)
  buzina(v) {
    if (!this.ok) return;
    const c = this.ctx, t = c.currentTime;
    const pesado = ['caminhao', 'onibus', 'lixo', 'bombeiros'].includes(v.type);
    const fr = v.type === 'moto' ? [520, 0] : pesado ? [185, 233] : [392, 494];
    const dur = pesado ? 0.8 : v.type === 'moto' ? 0.25 : 0.35;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.setValueAtTime(0.25, t + dur - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = pesado ? 1400 : 2600;
    const p = this.panner({ x: v.x, y: v.y + 1, z: v.z }, 25);
    lp.connect(g); g.connect(p); p.connect(this.bus[BUS_VEIC[v.type] || 'carros']);
    for (const f of fr) if (f) { const o = c.createOscillator(); o.type = 'square'; o.frequency.value = f; o.connect(lp); o.start(t); o.stop(t + dur + 0.05); }
  },
  // chiado do freio a ar (caminhão e ônibus)
  ar(v) { this.ruido3d(v, 0.55, 3200, 0.8, 0.22, 'highpass', BUS_VEIC[v.type] || 'caminhoes'); },
  // porta do ônibus: chiado do ar e a batida da porta
  porta(v) {
    this.ruido3d(v, 0.4, 2600, 0.7, 0.18, 'highpass', 'onibus');
    setTimeout(() => this.ruido3d(v, 0.08, 220, 1.2, 0.3, 'lowpass', 'onibus'), 380);
  },
  ruido3d(v, dur, freq, q, vol, tipo, busK) {
    if (!this.ok) return;
    const c = this.ctx, t = c.currentTime;
    if (!this.nb) this.noise(0.01, 100, 1, 0.0001);
    const s = c.createBufferSource(); s.buffer = this.nb;
    const f = c.createBiquadFilter(); f.type = tipo; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = this.panner({ x: v.x, y: v.y + 1, z: v.z }, 20);
    s.connect(f); f.connect(g); g.connect(p); p.connect(this.bus[busK]);
    s.start(t, Math.random() * 0.5, dur + 0.05);
  },
  updateListener(pos, fwd) {
    if (!this.ok) return;
    this.L = pos;
    const l = this.ctx.listener, t = this.ctx.currentTime;
    if (l.positionX) {
      l.positionX.setTargetAtTime(pos.x, t, 0.05); l.positionY.setTargetAtTime(pos.y, t, 0.05); l.positionZ.setTargetAtTime(pos.z, t, 0.05);
      l.forwardX.setTargetAtTime(fwd.x, t, 0.05); l.forwardY.setTargetAtTime(0, t, 0.05); l.forwardZ.setTargetAtTime(fwd.z, t, 0.05);
      l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
    } else { l.setPosition(pos.x, pos.y, pos.z); l.setOrientation(fwd.x, 0, fwd.z, 0, 1, 0); }
  },
  thunder(dist) {
    // trovão: chega depois do clarão, mais grave e baixo quando longe
    const delay = Math.min(6, dist / 340);
    this.play('trovao', { vol: Math.max(0.25, 1 - dist / 3000), rate: 0.8 + Math.random() * 0.25, delay, bus: 'weather', gap: 2500 });
  },
  // ---------- trilha suave gerada (acordes de piano elétrico e baixo, estilo bossa calma) ----------
  startMusic() {
    if (!this.ok || this.music) return;
    const c = this.ctx;
    const prog = [[62, 66, 69, 73], [67, 71, 74, 77], [64, 67, 71, 74], [69, 73, 76, 79], [62, 66, 69, 73], [59, 62, 66, 69], [64, 67, 71, 74], [57, 61, 64, 67]];
    const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
    const rev = c.createConvolver();
    const len = c.sampleRate * 2.2, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    rev.buffer = ir;
    const wet = c.createGain(); wet.gain.value = 0.35; rev.connect(wet); wet.connect(this.bus.music);
    const dry = c.createGain(); dry.gain.value = 0.6; dry.connect(this.bus.music); dry.connect(rev);
    let step = 0;
    const beat = 60 / 72;
    let next = c.currentTime + 0.5;
    const note = (f, t0, dur, vol, type = 'sine') => {
      const o = c.createOscillator(); o.type = type; o.frequency.value = f;
      const m = c.createOscillator(); m.frequency.value = f * 2; const mg = c.createGain(); mg.gain.value = f * 0.6; m.connect(mg); mg.connect(o.frequency);
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(dry); o.start(t0); m.start(t0); o.stop(t0 + dur + 0.1); m.stop(t0 + dur + 0.1);
    };
    const tick = () => {
      while (next < c.currentTime + 1.5) {
        const ch = prog[Math.floor(step / 4) % prog.length];
        const b = step % 4;
        // ritmo sincopado de bossa: acorde em tempos deslocados
        if (b === 0 || b === 2) ch.forEach((m, k) => note(hz(m), next + (b === 2 ? beat * 0.5 : 0) + k * 0.012, beat * 1.6, 0.035));
        if (b === 0) note(hz(ch[0] - 24), next, beat * 1.5, 0.09, 'triangle');
        if (b === 2) note(hz(ch[2] - 24), next + beat * 0.5, beat * 1.2, 0.07, 'triangle');
        if (Math.random() < 0.35) note(hz(ch[1 + Math.floor(Math.random() * 3)] + 12), next + beat * 0.75, beat * 0.9, 0.02);
        next += beat; step++;
      }
    };
    this.music = setInterval(tick, 400);
  },
  // ---------- mistura do ambiente conforme o lugar, a hora e o clima ----------
  updateAmbient(s) {
    if (!this.ok) return;
    const day = s.day, night = 1 - day, rain = s.rain, near = s.near;
    const zoom = s.zoom;              // 0 perto do chão .. 1 muito alto
    const closeK = 1 - zoom * 0.7;
    this.setLoop('passaros', day * (1 - rain) * (0.25 + s.green * 0.9) * closeK * (s.dawn ? 1.4 : 1) * 0.8);
    this.setLoop('grilos', night * (1 - rain * 0.9) * (0.35 + s.green * 0.8) * closeK * 0.7);
    this.setLoop('cidade', Math.min(1, 0.12 + s.urban * 0.9) * (0.5 + zoom * 0.6) * (0.6 + day * 0.4));
    this.setLoop('comercio', near.com * day * closeK * (1 - rain * 0.6) * 0.9);
    this.setLoop('obra', near.obra * closeK * (s.hour > 6.5 && s.hour < 18 ? 1 : 0.1) * 0.8);
    this.setLoop('industria', near.ind * closeK * 0.7);
    this.setLoop('amb_rio', near.rio * closeK * 0.7);
    this.setLoop('amb_praia', near.mar * closeK * 0.8);
    this.setLoop('amb_mata', near.mata * day * closeK * 0.6);
    this.setLoop('amb_roca', near.mata * night * closeK * 0.5);
    this.setLoop('vento', 0.12 + s.wind * 0.7 + zoom * 0.25);
    this.setLoop('chuva_fraca', rain > 0.02 ? Math.min(1, rain * 4) * (rain < 0.45 ? 1 : 0.4) * 0.8 : 0);
    this.setLoop('chuva_media', rain > 0.25 ? Math.min(1, (rain - 0.25) * 3) * (rain < 0.75 ? 1 : 0.5) * 0.8 : 0);
    this.setLoop('chuva_forte', rain > 0.6 ? Math.min(1, (rain - 0.6) * 3) * 0.9 : 0);
    if (s.dawn && Math.random() < 0.004 && s.green > 0.2) this.play('sfx_galo', { vol: 0.35, gap: 30000, bus: 'natureza' });
    if (night > 0.8 && Math.random() < 0.002 && s.green > 0.3) this.play('sfx_coruja', { vol: 0.25, gap: 40000, bus: 'natureza' });
  }
};
