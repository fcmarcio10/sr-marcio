/* ============================ MOTOR, PNEU E BATIDA GRAVADOS ============================
   Gravações feitas para o jogo (audio/mot_*, pneu_*, bat_*; preparadas por tools/som/prepara.py).
   Cada família de motor tem 2 ou 3 gravações em giros diferentes: o jogo mistura as duas mais próximas do giro
   do carro e acerta o tom. Os sons feitos no computador (AudioSys) continuam como reserva: tocam enquanto a gravação
   não está pronta ou com AJUSTE.som.ligado = false. */
const MOTOR_FAM = { // [gravação, giro em que foi gravada, tamanho da volta em segundos (impresso pelo prepara.py)]
  c4: [['mot_4_baixo', 855, 2.66504], ['mot_4_medio', 3570, 2.62808], ['mot_4_alto', 5970, 3.96358]],
  v8: [['mot_v8_baixo', 700, 3.05271], ['mot_v8_medio', 3200, 3.22496], ['mot_v8_alto', 5500, 3.32233]],
  diesel: [['mot_die_baixo', 650, 2.26217], ['mot_die_alto', 2190, 2.34425]],
};
const SOM_VOLTA = { pneu_canta: 1.87454, pneu_terra: 2.57075, bat_raspa: 2.53971 };
const SOM_A = 0.1; // a volta começa aqui (pula o silêncio que o mp3 põe no começo)
const Motor = { fila: null, filaT: 0, voz: null, fam: null, mix: 0, laco: {}, n: {}, vez: 0 };
Motor.ligado = () => AJUSTE.som.ligado && AudioSys.ok;
Motor.familia = (car) => (car.cyl || 4) < 6 ? 'c4' : car.pitch < 0.65 ? 'diesel' : 'v8';
// prepara as gravações aos poucos, primeiro as do carro do jogador
Motor.prepara = function (fam) {
  if (!this.fila) this.fila = [...MOTOR_FAM[fam].map((m) => m[0]), ...Object.keys(VOICE_CLIPS).filter((k) => /^(bat|pneu|mot)_/.test(k))];
  const t = AudioSys.ctx.currentTime;
  while (this.fila.length && Ambiente.pedido[this.fila[0]]) this.fila.shift();
  if (this.fila.length && t >= this.filaT) { this.filaT = t + 0.08; Ambiente.pronto(this.fila.shift()); }
};
Motor.repete = function (clip, volta, dest) {
  const b = Ambiente.pronto(clip); if (!b) return null;
  const c = AudioSys.ctx, s = c.createBufferSource(), g = AudioSys.gain(0, dest);
  s.buffer = b; s.loop = true; s.loopStart = SOM_A; s.loopEnd = SOM_A + volta; s.connect(g); s.start(0, SOM_A + Math.random() * volta * 0.9);
  return { s, g };
};
// quanto de cada gravação para este giro: só as duas vizinhas, com a soma da força sempre igual
Motor.pesos = function (M, rpm) {
  const W = M.map(() => 0); let i = 0;
  while (i < M.length - 2 && rpm > M[i + 1][1]) i++;
  let k = clamp(Math.log(rpm / M[i][1]) / Math.log(M[i + 1][1] / M[i][1]), 0, 1);
  k = clamp((k - 0.2) / 0.6, 0, 1); k = k * k * (3 - 2 * k); // perto de cada giro toca só a gravação dele
  W[i] = Math.cos(k * Math.PI / 2); W[i + 1] = Math.sin(k * Math.PI / 2);
  return W;
};
// giro do painel -> giro da gravação (motor a diesel trabalha entre 650 e 2.600)
Motor.giro = (fam, rpm) => fam === 'diesel' ? 650 + Math.max(0, rpm - 850) * 0.345 : Math.max(600, rpm);
Motor.troca = function (fam) { // troca de carro: monta as vozes da outra família
  const M = MOTOR_FAM[fam], A = AudioSys;
  if (!M.every((m) => Ambiente.pronto(m[0]))) return false;
  const c = A.ctx, t = c.currentTime;
  if (!this.out) { this.out = A.gain(0, A.bus.engine); this.corpo = A.filt('lowpass', 900, 0.5, this.out); }
  if (this.voz) for (const v of this.voz) { v.g.gain.setTargetAtTime(0, t, 0.05); v.s.stop(t + 0.4); }
  this.voz = M.map((m) => this.repete(m[0], m[2], this.corpo)); this.fam = fam;
  return true;
};
Motor.volume = function (nome, alvo, rate, dt1) { // loops de pneu e raspão: ligam na primeira vez que precisam
  let L = this.laco[nome];
  if (!L) { if (alvo < 0.002) return !!Ambiente.buf[nome]; L = this.repete(nome, SOM_VOLTA[nome], AudioSys.bus.engine); if (!L) return false; this.laco[nome] = L; }
  const t = AudioSys.ctx.currentTime;
  L.alvo = alvo; L.g.gain.setTargetAtTime(alvo, t, dt1); L.s.playbackRate.setTargetAtTime(rate, t, 0.08);
  return true;
};
// devolve quais partes já são gravadas: o AudioSys cala o som de computador delas
Motor.update = function (p, on, canta, terra) {
  const R = this.r || (this.r = { motor: 0, canta: false, terra: false });
  if (!this.ligado()) { // desligado no ajuste: cala as gravações
    if (this.out) this.out.gain.setTargetAtTime(0, AudioSys.ctx.currentTime, 0.05);
    for (const k in this.laco) this.laco[k].g.gain.setTargetAtTime(0, AudioSys.ctx.currentTime, 0.05);
    R.motor = 0; R.canta = R.terra = false; return R;
  }
  const S = AJUSTE.som, t = AudioSys.ctx.currentTime, fam = p.fam || 'c4', load = p.thr;
  this.prepara(fam);
  if (this.fam !== fam) this.troca(fam);
  R.motor = this.fam === fam ? 1 : 0; // a outra família ainda não está pronta: fica o som de computador
  if (this.out) {
    const M = MOTOR_FAM[this.fam], rpm = this.giro(this.fam, p.rpm), W = this.pesos(M, rpm), rr = clamp(p.rpm / 7000, 0, 1);
    const tom = Math.pow(p.pitch / (this.fam === 'c4' ? 1 : this.fam === 'v8' ? 0.72 : 0.56), S.tomCarro);
    this.pesoAgora = W; this.tomAgora = tom;
    for (let i = 0; i < M.length; i++) {
      this.voz[i].g.gain.setTargetAtTime(W[i], t, 0.05);
      this.voz[i].s.playbackRate.setTargetAtTime(clamp(rpm / M[i][1] * tom, 0.3, 4), t, 0.03);
    }
    this.corpo.frequency.setTargetAtTime(S.abafado + load * S.aberto + p.rpm * 0.35, t, 0.07); // pé no fundo: o som abre
    this.alvo = on * R.motor * S.motor * (0.17 + load * 0.6 + rr * 0.55);
    this.out.gain.setTargetAtTime(this.alvo, t, 0.06);
  }
  const v = clamp(p.speed / 600, 0, 1);
  R.canta = this.volume('pneu_canta', on * canta * S.canta, 0.9 + v * 0.22 + Math.sin(t * 1.7) * 0.03, canta > 0 ? 0.04 : 0.09);
  R.terra = this.volume('pneu_terra', on * terra * S.terra, 0.75 + v * 0.5, 0.1);
  this.volume('bat_raspa', on && p.raspa ? S.raspa * clamp(p.speed / 250, 0.25, 1) : 0, 0.85 + v * 0.3, p.raspa ? 0.03 : 0.07);
  return R;
};
// som solto (batida, estalo): cada toque sai um pouco diferente
Motor.solta = function (clip, vol, tom) {
  if (!this.ligado()) return false;
  const b = Ambiente.pronto(clip); if (!b) return false;
  const c = AudioSys.ctx, s = c.createBufferSource(); s.buffer = b; s.playbackRate.value = (tom || 1) * (0.92 + Math.random() * 0.16);
  s.connect(AudioSys.gain(vol, AudioSys.bus.engine)); s.start(); this.n[clip] = (this.n[clip] || 0) + 1;
  return true;
};
Motor.batida = function (i) {
  const V = AJUSTE.som.batida;
  if (i < 0.38) return this.solta('bat_leve', V * (0.05 + i));
  if (i < 0.78) return this.solta(this.vez++ % 2 ? 'bat_media2' : 'bat_media', V * (0.25 + i * 0.75));
  return this.solta('bat_forte', V * (0.35 + i * 0.65));
};
Motor.quebra = function (mat, k) {
  const clip = mat === 'wood' ? 'bat_madeira' : mat === 'lamp' || mat === 'metal' || !mat ? 'bat_metal' : null;
  return clip ? this.solta(clip, AJUSTE.som.quebra * k * (mat === 'wood' ? 0.55 : 1), mat === 'lamp' ? 0.85 : 1) : false; // plástico, borracha e barro: som de computador
};
