// Áudio do jogo: ambiente gravado (chuva, cidade, pássaros, grilos, vento, obra, comércio, indústria,
// rio, mar, mata), motores dos veículos com som 3D (mais baixo quando longe, esquerda/direita),
// buzinas, freios, trovões, sons de interface e de construção e uma trilha suave gerada na hora.
import { Config } from '../core/settings.js';

const FILES = import.meta.glob('./sons/*.mp3', { eager: true, query: '?url', import: 'default' });
const URL_OF = {};
for (const [k, v] of Object.entries(FILES)) URL_OF[k.split('/').pop().replace('.mp3', '')] = v;

const LOOPS = ['chuva_fraca', 'chuva_media', 'chuva_forte', 'cidade', 'passaros', 'grilos', 'vento', 'obra', 'comercio', 'industria', 'amb_rio', 'amb_praia', 'amb_mata', 'amb_roca'];
const LOOP_BUS = { chuva_fraca: 'weather', chuva_media: 'weather', chuva_forte: 'weather', vento: 'weather' };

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
    for (const k of ['music', 'sfx', 'ambient', 'vehicles', 'weather', 'ui']) { const g = c.createGain(); g.connect(this.masterG); this.bus[k] = g; }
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
    for (const k of Object.keys(this.bus)) this.bus[k].gain.setTargetAtTime((v[k] ?? 70) / 100, t, 0.05);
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
      case 'demolir': if (!this.play('demolicao', { vol: 0.7, gap: 300 })) this.noise(0.6, 300, 0.5, 0.4, 'sfx', 'lowpass'); break;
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
    g.connect(p); p.connect(this.bus.vehicles);
    o1.start(); o2.start(); ns.start(0, Math.random());
    return { o1, o2, lp, g, ng, nf, p, v: null };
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
      for (const v of pick) if (!this.voices.some((q) => q.v === v)) { const free = this.voices.find((q) => !q.v); if (free) free.v = v; }
      // buzina de quem está preso, freio de ônibus, carro passando rente
      for (const [d, v] of near.slice(0, 14)) {
        if (v.stuck > 5 && !v.honked && Math.random() < 0.08) { v.honked = true; this.play('buzina', { pos: { x: v.x, y: v.y + 1, z: v.z }, vol: 0.5, gap: 1500, bus: 'vehicles', ref: 25 }); }
        if (v.speed > 1) v.honked = false;
        if (v.type === 'onibus' && v.dwell > 2.5 && !v.hissed) { v.hissed = true; this.play('freio_onibus', { pos: { x: v.x, y: v.y + 1, z: v.z }, vol: 0.45, gap: 1200, bus: 'vehicles', ref: 20 }); }
        if (!v.dwell) v.hissed = false;
        if (d < 30 * 30 && v.speed > 11 && !v.passou && L.h < 70) {
          v.passou = true;
          const s = v.type === 'moto' ? 'sfx_moto' : v.type === 'caminhao' || v.type === 'lixo' || v.type === 'bombeiros' ? 'sfx_caminhao' : v.type === 'onibus' ? 'sfx_onibus' : 'sfx_carro';
          this.play(s, { pos: { x: v.x, y: v.y, z: v.z }, vol: 0.5, gap: 900, bus: 'vehicles', ref: 18 });
        }
      }
    }
    for (const voice of this.voices) {
      const v = voice.v;
      if (!v) { voice.g.gain.setTargetAtTime(0, t, 0.15); continue; }
      voice.p.positionX.setTargetAtTime(v.x, t, 0.05); voice.p.positionY.setTargetAtTime(v.y + 0.8, t, 0.05); voice.p.positionZ.setTargetAtTime(v.z, t, 0.05);
      const heavy = v.type === 'caminhao' || v.type === 'onibus' || v.type === 'lixo' || v.type === 'bombeiros';
      const moto = v.type === 'moto';
      const sp = v.speed || 0;
      const acc = Math.max(0, (sp - (v._lsp || sp)) / Math.max(0.016, dt));
      v._lsp = sp;
      // giro: sobe com a velocidade em "marchas"
      const gearTop = heavy ? 9 : moto ? 14 : 12;
      const g = sp % gearTop / gearTop;
      const base = heavy ? 34 : moto ? 70 : 48;
      const rpm = base * (1 + (sp < 0.3 ? 0 : 0.55 + g * 0.9)) + acc * (heavy ? 4 : 8);
      voice.o1.frequency.setTargetAtTime(rpm, t, 0.08);
      voice.o2.frequency.setTargetAtTime(rpm * (moto ? 2.01 : 0.5), t, 0.08);
      voice.lp.frequency.setTargetAtTime((heavy ? 260 : moto ? 1300 : 520) + sp * 25 + acc * 40, t, 0.1);
      voice.g.gain.setTargetAtTime(heavy ? 0.5 : moto ? 0.32 : 0.28, t, 0.2);
      voice.ng.gain.setTargetAtTime(Math.min(0.6, sp / 25) * (rain > 0.2 ? 1.8 : 1), t, 0.2);
      voice.nf.frequency.setTargetAtTime(rain > 0.2 ? 2600 : 900, t, 0.5);
    }
  },
  updateListener(pos, fwd) {
    if (!this.ok) return;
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
    if (s.dawn && Math.random() < 0.004 && s.green > 0.2) this.play('sfx_galo', { vol: 0.35, gap: 30000, bus: 'ambient' });
    if (night > 0.8 && Math.random() < 0.002 && s.green > 0.3) this.play('sfx_coruja', { vol: 0.25, gap: 40000, bus: 'ambient' });
  }
};
