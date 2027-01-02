/* ============================ VEÍCULOS DO JOGADOR ============================ */
const CARS = [
  { id: 'pampeiro', name: 'Gou Quadrado 1.6', model: 'quadrado', price: 0, max: 418, acc: 118, brk: 330, steer: 1.0, grip: 1.0, pitch: 1.0, cyl: 4, fuel: 1.0, desc: 'O hatch quadradinho dos anos 80 que todo brasileiro já teve, ou já empurrou. Faróis retangulares, grade de frisos e valentia de sobra.' },
  { id: 'besouro', name: 'Besourão 1300', model: 'besouro', price: 2800, max: 392, acc: 104, brk: 300, steer: 1.05, grip: 0.96, pitch: 1.22, cyl: 4, fuel: 0.9, desc: 'Motor a ar lá atrás, para-lamas redondos e faróis de sapo. Não corre, mas sobe qualquer ladeira de Vila Véia.' },
  { id: 'tropeiro', name: 'Kombão Lotação', model: 'van', price: 4500, max: 352, acc: 92, brk: 285, steer: 0.9, grip: 0.93, pitch: 0.82, cyl: 4, fuel: 1.15, cargo: 1.25, desc: 'Furgão de motor traseiro, frente em V e duas cores. O xodó das feiras e das mudanças: entregas rendem 25% a mais.' },
  { id: 'escada', name: 'Unidade com Escadinha', model: 'escada', price: 5500, max: 425, acc: 121, brk: 330, steer: 1.08, grip: 1.0, pitch: 1.06, cyl: 4, fuel: 0.85, cargo: 1.1, desc: 'Hatch caixote de teto alto com a famosa escada no teto. Pau pra toda obra: entregas rendem 10% a mais.' },
  { id: 'sertaneja', name: 'Saveirão do Peão', model: 'pickup', price: 3500, max: 446, acc: 128, brk: 320, steer: 0.96, grip: 1.04, pitch: 0.9, cyl: 4, fuel: 1.1, offroad: true, job: 'pickup', desc: 'Picape de cabine simples: o veículo de trabalho mais barato. Faz fretes pelo app Fretes e quase não perde velocidade na terra.' },
  { id: 'cometa', name: 'Santinha 2.0', model: 'santana', price: 12500, max: 508, acc: 146, brk: 370, steer: 1.0, grip: 1.05, pitch: 0.95, cyl: 4, fuel: 1.05, desc: 'Sedã quadradão de quatro portas, o carro do tio no domingo. Firme e confortável na BR-101.' },
  { id: 'bravo', name: 'Escoltinha XR3 Turbo', model: 'sport', price: 19000, max: 575, acc: 186, brk: 420, steer: 1.12, grip: 1.13, pitch: 1.12, cyl: 4, fuel: 1.2, desc: 'Hatch esportivo dos anos 90 com faixas, aerofólio e escapamento que acorda a rua inteira.' },
  { id: 'gas', name: 'Botijão 1113', model: 'gas', price: 7000, max: 330, acc: 86, brk: 270, steer: 0.84, grip: 0.92, pitch: 0.62, cyl: 6, fuel: 1.5, job: 'gas', desc: 'Caminhãozinho de gás com a musiquinha clássica. Entrega botijão de casa em casa pelo app Fretes.' },
  { id: 'guincho', name: 'Carguinho Guincho', model: 'guincho', price: 10000, max: 360, acc: 92, brk: 285, steer: 0.82, grip: 0.95, pitch: 0.6, cyl: 6, fuel: 1.6, job: 'guincho', desc: 'Plataforma para rebocar carros quebrados até a oficina do Seu Zé.' },
  { id: 'cacamba', name: 'Caçambão 113', model: 'cacamba', price: 12000, max: 320, acc: 80, brk: 260, steer: 0.78, grip: 0.95, pitch: 0.55, cyl: 6, fuel: 1.8, offroad: true, job: 'cacamba', desc: 'Recolhe entulho das obras da cidade e leva para o aterro.' },
  { id: 'bau', name: 'Acelerado Baú', model: 'bau', price: 16000, max: 350, acc: 84, brk: 270, steer: 0.76, grip: 0.95, pitch: 0.55, cyl: 6, fuel: 1.9, job: 'bau', desc: 'Caminhão baú que abastece mercados, bares e restaurantes. Fretes longos e bem pagos.' },
  { id: 'tanker', name: 'Tancão R440', model: 'tanker', price: 24000, max: 340, acc: 76, brk: 250, steer: 0.72, grip: 0.95, pitch: 0.5, cyl: 6, fuel: 2.1, job: 'tanker', desc: 'Caminhão-tanque que abastece os postos. O frete que mais paga, e o mais pesado de manobrar.' },
  // (0.2.0) carros novos
  { id: 'mimo', name: 'Mimo 1.0', model: 'compacto', brand: 'fia', price: 3200, max: 405, acc: 112, brk: 320, steer: 1.12, grip: 0.98, pitch: 1.15, cyl: 4, fuel: 0.75, desc: 'O menorzinho da cidade: estaciona em qualquer vaga e quase não bebe. Na subida, reza.' },
  { id: 'celtinha', name: 'Celtinha 1.0', model: 'hatch', price: 6500, max: 440, acc: 126, brk: 335, steer: 1.06, grip: 1.0, pitch: 1.1, cyl: 4, fuel: 0.85, desc: 'Hatch popular de duas portas, simples e econômico. O primeiro carro de meia cidade.' },
  { id: 'paraty', name: 'Paratinha Perua', model: 'perua', price: 9000, max: 455, acc: 124, brk: 330, steer: 0.98, grip: 1.0, pitch: 0.95, cyl: 4, fuel: 1.0, cargo: 1.2, desc: 'Perua de porta-malas enorme. Cabe a família, o cachorro e a mudança da sogra.' },
  { id: 'corolinha', name: 'Corolinha XEi', model: 'sedan', brand: 'toyoda', price: 16000, max: 495, acc: 140, brk: 370, steer: 1.0, grip: 1.06, pitch: 0.98, cyl: 4, fuel: 1.0, desc: 'Sedã confortável e que não quebra nunca. Silencioso por dentro, valorizado na revenda.' },
  { id: 'ecosporte', name: 'Ecosporte 4x4', model: 'suv', brand: 'fort', price: 22000, max: 470, acc: 136, brk: 350, steer: 0.94, grip: 1.08, pitch: 0.9, cyl: 4, fuel: 1.25, offroad: true, desc: 'Utilitário alto com tração nas quatro rodas. Encara a estrada de terra e a lama da roça.' },
  { id: 'civilzinho', name: 'Civilzinho Si', model: 'cupe', brand: 'ronda', price: 27000, max: 560, acc: 165, brk: 410, steer: 1.15, grip: 1.14, pitch: 1.25, cyl: 4, fuel: 1.15, desc: 'Cupê de motor girador: grita lá em cima e faz curva como se tivesse trilho.' },
  { id: 'camarote', name: 'Camarote SS V8', model: 'esportivo', brand: 'chevrole', price: 52000, max: 645, acc: 198, brk: 420, steer: 1.02, grip: 1.1, pitch: 0.72, cyl: 8, fuel: 1.7, desc: 'Esportivo americano de oito cilindros. Ronco de oito cilindros e arrancada forte. O mais caro de encher o tanque.' },
  { id: 'brasa', name: 'Opalha 6C', model: 'muscle', price: 35000, max: 632, acc: 196, brk: 385, steer: 0.95, grip: 0.98, pitch: 0.78, cyl: 6, fuel: 1.4, desc: 'O sedã clássico de seis canecos, para-choques cromados e teto de vinil. Ronco grave e força de sobra.' },
];
for (const c of CARS) { const M = AJUSTE.motor; c.max = Math.round(c.max * M.velocidade); if (c.max * 0.3 <= M.lentos.ate) c.max = Math.round(c.max * M.lentos.mais); } // vale na direção, na garagem e nas fichas
const PALETTE = ['#c0392b', '#e8e8e8', '#1f2a44', '#2e86de', '#f1c40f', '#27ae60', '#16181d', '#8e9aa6', '#e67e22', '#7d3c98', '#6d4c3a', '#ff6fa5'];
const UPGRADES = [
  { id: 'motor', name: 'Motor', desc: 'Aceleração +10%/nível', base: [350, 800, 1600] },
  { id: 'cambio', name: 'Câmbio', desc: 'Velocidade máx. +5%/nível', base: [300, 700, 1400] },
  { id: 'freio', name: 'Freios', desc: 'Frenagem +12%/nível', base: [250, 550, 1100] },
  { id: 'pneu', name: 'Pneus', desc: 'Aderência e direção', base: [300, 650, 1300] },
];
// marcas inventadas, na zoeira (nenhuma marca real)
// marcas "quase" reais, na zoeira (paródias com trocadilho, sem logotipos)
const BRANDS = {
  volks: { name: 'Povowagen', color: '#59a8ff', slogan: 'O carro do povo. Parcela do povo também.' },
  fia: { name: 'Fiapo', color: '#ff4d4d', slogan: 'Pequeno por fora, apertado por dentro.' },
  fort: { name: 'Fordaço', color: '#4f8cff', slogan: 'Forte que nem pão dormido.' },
  chevrole: { name: 'Chevrolata', color: '#ffd23a', slogan: 'Encontre o seu (no ferro-velho).' },
  toyoda: { name: 'Toyoca', color: '#ff6b6b', slogan: 'Dura mais que a sogra.' },
  ronda: { name: 'Hondura', color: '#ff3b30', slogan: 'Cabe em qualquer vão do trânsito.' },
  merces: { name: 'Mercadão-Benz', color: '#c9ccd2', slogan: 'Caminhão de fé, abençoado pela Nossa Senhora das Mercês.' },
  escania: { name: 'Scânio', color: '#ff9f1c', slogan: 'Bruto na subida, manso no posto.' },
  varmete: { name: 'Valmato', color: '#3cb371', slogan: 'Puxa até mudança de sogra.' },
};
const MODEL_BRAND = { quadrado: 'volks', besouro: 'volks', van: 'volks', pickup: 'volks', santana: 'volks', escada: 'fia', hatch: 'chevrole', police: 'chevrole', muscle: 'chevrole', sedan: 'toyoda', taxi: 'toyoda', sport: 'fort', guincho: 'fort', moto: 'ronda', gas: 'merces', bau: 'merces', bus: 'merces', truck: 'escania', tanker: 'escania', cacamba: 'escania', tractor: 'varmete' };
function brandOf(model, c) { return BRANDS[(c && c.brand) || MODEL_BRAND[model] || 'volks']; }
function carFullName(c) { return brandOf(c.model, c).name + ' ' + c.name; }
function carById(id) { return CARS.find((c) => c.id === id) || CARS[0]; }
function carCfg(id) {
  if (!Profile.cars[id]) Profile.cars[id] = { color: PALETTE[CARS.findIndex((c) => c.id === id) % PALETTE.length], up: { motor: 0, cambio: 0, freio: 0, pneu: 0 } };
  return Profile.cars[id];
}
function upgradeCost(carId, upId, lvl) {
  const car = carById(carId), u = UPGRADES.find((x) => x.id === upId);
  return Math.round(u.base[lvl] * (1 + car.price / 16000) / 10) * 10;
}
function carStats(id) {
  const c = carById(id), u = carCfg(id).up;
  const low = carCfg(id).kit && carCfg(id).kit.low ? 1.04 : 1;
  return { max: c.max * (1 + 0.05 * u.cambio), acc: c.acc * (1 + 0.1 * u.motor), brk: c.brk * (1 + 0.12 * u.freio), grip: c.grip * (1 + 0.07 * u.pneu) * low, steer: c.steer * (1 + 0.04 * u.pneu), rev: 135 };
}

let player = null;
const _cq = [];
const MARCHAS = AJUSTE.motor.limites; // limite de cada marcha (parte da velocidade máxima do carro)
class Player {
  constructor(id) {
    this.x = 0; this.y = 0; this.a = 0; this.vx = 0; this.vy = 0; this.px = 0; this.py = 0;
    this.steer = 0; this.roll = 0; this.lean = 0; this.spin = 0; this.rpm = 900; this.gear = 1;
    this.slip = 0; this.braking = false; this.rev = false; this.highBeam = false; this.thr = 0;
    this.impactCd = 0; this.vf = 0; this.yaw = 0; this.surface = SF.ROAD; this.lastRear = null;
    this.setCar(id);
  }
  setCar(id) { this.car = carById(id); this.m = VMODELS[this.car.model]; this.recalc(); }
  recalc() { this.st = carStats(this.car.id); if (typeof Cheats !== 'undefined' && Cheats.turbo) this.st = Object.assign({}, this.st, { max: this.st.max * 1.5, acc: this.st.acc * 1.6, brk: this.st.brk * 1.3 }); this.color = carCfg(this.car.id).color; }
  get speed() { return Math.hypot(this.vx, this.vy); }
  place(x, y, a) { this.x = this.px = x; this.y = this.py = y; this.a = a; this.vx = this.vy = 0; this.steer = 0; this.spin = 0; this.yawR = this.yawV = 0; this.tonto = 0; this.gearAnt = 1; this.trocaT = 0; this.dr = 0; this.lastRear = null; }
  // posição das 4 rodas: traseira esq., traseira dir., dianteira esq., dianteira dir. (lista reaproveitada)
  rodas() {
    const c = Math.cos(this.a), s = Math.sin(this.a), L = this.m.L * 0.3, ox = -s * (this.m.W / 2 - 3), oy = c * (this.m.W / 2 - 3), W = this._rodas || (this._rodas = new Float32Array(8));
    const rx = this.x - c * L, ry = this.y - s * L, fx = this.x + c * L, fy = this.y + s * L;
    W[0] = rx + ox; W[1] = ry + oy; W[2] = rx - ox; W[3] = ry - oy; W[4] = fx + ox; W[5] = fy + oy; W[6] = fx - ox; W[7] = fy - oy;
    return W;
  }
  update(dt, inp) {
    const st = this.st, c = Math.cos(this.a), s = Math.sin(this.a);
    let vf = this.vx * c + this.vy * s, vl = -this.vx * s + this.vy * c;
    this.surface = groundAt(this.x, this.y);
    const surf = SURF[this.surface];
    const offK = this.car.offroad ? 0.4 : 1;
    const paved = this.surface === SF.ROAD || this.surface === SF.BRIDGE || this.surface === SF.PAVED || this.surface === SF.SIDEWALK;
    const muddyS = this.surface === SF.DIRT || this.surface === SF.EARTH;
    const wetK = Math.min(0.85, Weather.wet * (paved ? 0.28 : muddyS ? 0.3 : 0.12) + (Events.cur ? Events.slipAt(this.x, this.y) : 0)); // barro escorrega mais que asfalto molhado; casca de banana mais ainda
    const drag = surf.drag * offK * (1 + (muddyS ? Weather.wet * 0.6 : 0)), gripS = (this.car.offroad ? lerp(1, surf.grip, 0.45) : surf.grip) * (1 - wetK) * CarLife.gripK();
    const brkW = 1 - 0.22 * Weather.wet;
    let maxS = st.max * (1 - Profile.damage / 100 * 0.3), acc = st.acc;
    // barro molhado: patina na saída, a traseira escorrega fácil e o carro “nada” de lado
    const mudS = muddyS ? Weather.wet : 0;
    acc *= 1 - 0.35 * mudS;
    if (Profile.fuel <= 0) { maxS *= 0.3; acc *= 0.3; }
    { const LM = CarLife.mod(); maxS *= LM.max; acc *= LM.acc; } // pneus, óleo e bateria
    // nunca trava de vez: no fundo do poço (sem gasolina, lataria pocada ou bateria arriada) se arrasta a 5%
    const wreck = CarLife.stalled || (Profile.fuel <= 0 && Profile.damage >= 95);
    if (wreck || maxS < st.max * 0.05) { maxS = st.max * 0.05; acc = Math.max(acc, st.acc * 0.25); }
    if (this.tonto > 0) { this.tonto -= dt; acc *= 0.2; } // logo depois de uma pancada forte: motor sem força e volante mole
    // marchas: cada uma tem a sua força; na troca o motor fica um instante sem puxar (o carro dá aquela "respirada")
    const MT = AJUSTE.motor, mg = clamp((this.gearAnt || 1) - 1, 0, 4);
    if (this.trocaT > 0) this.trocaT -= dt;
    this.pe = inp.thr ? Math.min(1, Math.max(this.pe || 0, 0.35) + MT.acelerador * dt) : 0; // pé no acelerador: a força entra aos poucos
    this.peFreio = inp.brk || (inp.thr && vf < -8) ? Math.min(1, Math.max(this.peFreio || 0, MT.freioComeca) + (1 - MT.freioComeca) / MT.freioEnche * dt) : 0;
    const frK = this.peFreio * MT.freioForca;
    let acM = acc;
    if (MT.marchas && vf >= 0) {
      const lo = MARCHAS[mg], hi = MARCHAS[mg + 1], q = clamp((vf / Math.max(1, st.max) - lo) / (hi - lo), 0, 1);
      acM = acc * MT.geral * MT.forca[mg] * (1 + MT.curva * (Math.sin(Math.PI * (0.15 + q * 0.8)) - 0.68)) * (this.trocaT > 0 ? 0.08 : 1) * this.pe;
    }
    if (this.dr > 0) acM *= lerp(1, AJUSTE.drift.motor, this.dr);
    this.braking = false;
    // arrancada: pneu patina ao sair forte com o carro parado
    if (inp.thr && !this.prevThr && !inp.brk && Math.abs(vf) < 60 && (surf.grip > 0.75 || mudS > 0.3)) this.launchT = 0.5 + st.acc / 650 + mudS * 0.7;
    if (!inp.thr || inp.brk) this.launchT = 0;
    if (this.launchT > 0) this.launchT -= dt;
    if (inp.thr && !inp.brk) {
      if (vf < -8) { vf += st.brk * brkW * frK * dt; this.braking = true; if (vf > 0) vf = 0; }
      else { const k = clamp(vf / maxS, 0, 1); vf += acM * (1.08 - k * k) * (this.launchT > 0 ? 0.82 : 1) * dt; }
    } else if (inp.brk) {
      if (vf > 8) { vf -= st.brk * brkW * frK * dt; this.braking = true; if (vf < 0) vf = 0; }
      else { const revMax = st.rev * Math.min(1, maxS / st.max); vf -= acc * 0.75 * dt; if (vf < -revMax) vf = -revMax; } // ré também fica fraca com o carro fraco (sem gasolina, batido, pneu, óleo, bateria)
    } else {
      const eb = (38 + Math.abs(vf) * 0.22) * (vf > 0 ? MT.motorSegura[mg] : 1) * dt; // freio-motor: segura mais nas marchas baixas
      vf = Math.abs(vf) <= eb ? 0 : vf - Math.sign(vf) * eb;
    }
    // drift: nariz para dentro da curva em relação ao caminho do carro (graus em radianos; o sinal é o lado)
    const DR = AJUSTE.drift, ang0 = vf > 0 ? -Math.atan2(vl, vf) : 0, rapido = Math.hypot(vf, vl);
    {
      const dentro = inp.steer * (Math.abs(ang0) > 0.1 ? Math.sign(ang0) : Math.sign(inp.steer)); // 1 = virando para dentro, -1 = contra
      const comeca = inp.hb && vf > 0 && rapido > DR.minimo && (Math.abs(inp.steer) > 0.2 || Math.abs(ang0) > 0.17);
      const segue = this.dr > 0 && inp.thr && !inp.brk && dentro > 0.2 && Math.abs(ang0) > 0.12 && rapido > DR.minimo * 0.8;
      if (!DR.ligado || vf <= 0) this.dr = 0;
      else if (comeca || segue) this.dr = Math.min(1, (this.dr || 0) + DR.entra * dt);
      else this.dr = Math.max(0, (this.dr || 0) - DR.sai * dt);
      this.drDentro = dentro;
    }
    if (inp.hb) { const hb = lerp(260, DR.freia, this.dr) * dt; vf = Math.abs(vf) <= hb ? 0 : vf - Math.sign(vf) * hb; }
    vf -= vf * drag * dt;
    if (vf > maxS) vf -= (vf - maxS) * Math.min(1, 3 * dt);
    this.vf = vf;
    // direção progressiva e sensível à velocidade
    const target = inp.steer * 0.42 * st.steer / (1 + Math.abs(vf) / 330) * (this.tonto > 0 ? 0.4 : 1);
    const AD = AJUSTE.direcao, vq = clamp(Math.abs(vf) / 433, 0, 1), vk = (d) => d[0] + (d[1] - d[0]) * vq;
    const rate = Math.abs(target) > Math.abs(this.steer) && Math.sign(target) === Math.sign(this.steer || target) ? vk(AD.vira) : vk(AD.volta);
    this.steer += clamp(target - this.steer, -rate * dt, rate * dt);
    const wb = this.m.L * 0.62;
    let yaw = vf / wb * Math.tan(this.steer);
    const latMax = 980 * st.grip * gripS;
    const ylim = latMax / Math.max(60, Math.abs(vf));
    yaw = clamp(yaw, -ylim, ylim);
    // derrapagem: curva fechada em alta velocidade faz a traseira escorregar
    const sMax = 0.42 * st.steer / (1 + Math.abs(vf) / 330);
    const frac = Math.abs(this.steer) / Math.max(0.01, sMax);
    const dStart = 210 - 140 * mudS, dRange = 250 - 120 * mudS;
    const drift = vf > 0 ? clamp((vf - dStart) / dRange, 0, 1) * clamp(frac * (1.5 + mudS) - 0.45, 0, 1) * (this.car.offroad ? 0.7 : 1) : 0;
    this.drift = lerp(this.drift || 0, drift, 1 - Math.exp(-6 * dt));
    if (inp.hb && Math.abs(vf) > 40) yaw *= 1 + 0.28 * (1 - this.dr);
    yaw *= 1 + 0.22 * this.drift;
    // no drift o carro busca um ângulo: segura de lado sem rodar, e o volante solto ou contra endireita
    let gd = 0;
    if (this.dr > 0) {
      gd = DR.curva * lerp(1, gripS, 0.5);
      const alvo = this.drDentro > 0 ? lerp(DR.anguloSolto, ((inp.hb ? DR.anguloFreio : DR.angulo) + clamp((st.acc / 130 - 1) * 1.6, -1, 1) * DR.porCarro) * vk(DR.porVelocidade), Math.min(1, this.drDentro)) : lerp(DR.anguloSolto, -4, Math.min(1, -this.drDentro));
      const la = Math.abs(ang0) > 0.1 ? Math.sign(ang0) : Math.sign(inp.steer);
      const yd = clamp(gd * Math.sin(ang0) * Math.cos(ang0) + DR.controle * (la * alvo / 57.3 - ang0), -3.4, 3.4);
      yaw = lerp(yaw, yd, this.dr);
    }
    // inércia: o giro do carro persegue o volante como uma mola pesada (começa macio e, ao soltar, a traseira ainda assenta)
    if (AD.inercia && Math.abs(vf) > 12) {
      const w = vk(AD.resposta), fk = clamp((Math.abs(vf) - 12) / 40, 0, 1);
      this.yawV = (this.yawV || 0) + ((yaw - (this.yawR || 0)) * w * w - 2 * AD.balanco * w * (this.yawV || 0)) * dt;
      this.yawR = (this.yawR || 0) + this.yawV * dt;
      yaw = lerp(yaw, this.yawR, fk); // quase parado: segue o volante direto
    } else { this.yawR = yaw; this.yawV = 0; }
    this.yaw = yaw;
    let g = (inp.hb ? 3.4 : vk(AD.aderencia) * (1 - 0.64 * this.drift)) * st.grip * gripS * (1 - 0.55 * mudS);
    // no barro o carro dá umas escorregadas de lado sozinho
    if (mudS > 0.2 && Math.abs(vf) > 40) { this.mudWob = (this.mudWob || 0) + (rnd(-1, 1) * 3 - (this.mudWob || 0) * 1.5) * dt; vl += this.mudWob * mudS * Math.min(1, Math.abs(vf) / 250) * 60 * dt; }
    if (this.drift > 0.05) vl += Math.sign(yaw) * this.drift * Math.abs(vf) * 0.55 * dt;
    if (this.dr > 0) { // de lado: o pneu desvia o caminho do carro em vez de só comer velocidade
      g = lerp(g, gd, this.dr);
      const v2 = vf * vf + vl * vl, l2 = vl * Math.exp(-g * dt), q = Math.sqrt(Math.max(0, v2 - l2 * l2));
      vf = lerp(q, vf, lerp(1, DR.perda, this.dr)); vl = l2; this.vf = vf;
    } else vl *= Math.exp(-g * dt);
    this.steerV = this.steer + (this.dr > 0 ? clamp(Math.atan2(vl, Math.max(1, vf)), -0.6, 0.6) * DR.contraVolante * this.dr : 0); // rodas da frente contra o escorregão (visual)
    this.slip = clamp(Math.abs(vl) / AD.chiado + (this.braking && Math.abs(vf) > 200 ? 0.35 : 0) + (inp.hb && Math.abs(vf) > 70 ? 0.45 : 0) + this.drift * 0.4 + (this.launchT > 0 ? 0.9 : 0), 0, 1.2);
    this.vx = c * vf - s * vl; this.vy = s * vf + c * vl;
    this.a += (yaw + this.spin) * dt;
    this.spin *= Math.exp(-(this.tonto > 0 ? 3.2 : 5) * dt);
    this.px = this.x; this.py = this.y;
    this.x += this.vx * dt; this.y += this.vy * dt;
    let impact = this.collide();
    impact = Math.max(impact, this.collideDynamic());
    this.agua = 0;
    if (this.inWater()) {
      if (this.y > SAND_Y - 40 && Agua.pontaY(this.x)) { // praia: o carro entra devagar (no porto e no píer bate, para não cair na água) (a água segura); entrou inteiro, volta para a areia (Praia.volta)
        // quanto do carro está coberto pela água: quanto mais fundo, mais ele perde velocidade (começa a boiar)
        const f = this.fracAgua(); this.agua = f;
        const k = Math.exp(-(0.8 + 5.5 * f * f) * dt); this.vx *= k; this.vy *= k;
        // limite de velocidade na água (velocímetro): pisou na água ~11 km/h, no meio ~8, coberto ~5 (chega rapidinho)
        { const lim = (11 - 6 * Math.min(1, f / 0.8)) / 0.3, sp = Math.hypot(this.vx, this.vy); if (f > 0 && sp > lim) { const q = lim + (sp - lim) * Math.exp(-9 * dt); this.vx *= q / sp; this.vy *= q / sp; } }
        // boiando: balança devagar e a correnteza empurra de leve para o lado
        if (f > 0.4) { this.spin += Math.sin(Game.time * 1.3 + this.x * 0.01) * 0.25 * f * dt; this.vx += Math.sin(Game.time * 0.7) * 6 * f * dt; }
        Praia.naAgua = f >= 0.75; // com 75% do carro coberto entra a contagem 3, 2, 1 (Praia.update)
      } else { this.x = this.px; this.y = this.py; impact = Math.max(impact, this.speed * 0.6); this.vx *= -0.25; this.vy *= -0.25; } // rio: bate
    }
    this.impactCd -= dt;
    if (impact > 70 && this.impactCd <= 0) onPlayerImpact(impact);
    // visuais e consumo
    this.roll += vf * dt * 0.35;
    this.lean = lerp(this.lean, clamp(-yaw * vf / AD.inclina, -1, 1), 1 - Math.exp(-8 * dt));
    // carroceria mergulha na freada e senta na arrancada (só visual: o corpo anda um pouco sobre as rodas)
    { const ac = (vf - (this.vfAnt === undefined ? vf : this.vfAnt)) / Math.max(dt, 0.001); this.vfAnt = vf; this.pitch = lerp(this.pitch || 0, clamp(ac / MT.mergulho, -1, 1), 1 - Math.exp(-9 * dt)); }
    this.rev = vf < -3 && inp.brk;
    this.thr = lerp(this.thr, inp.thr ? (this.trocaT > 0 ? MT.alivio : 1) : 0, 1 - Math.exp(-(this.trocaT > 0 ? 14 : 10) * dt));
    const sp = Math.abs(vf);
    const f0 = Profile.fuel;
    Profile.fuel = Math.max(0, Profile.fuel - (0.022 + this.thr * 0.16 * (0.4 + Math.min(1, sp / 400) * 0.6)) * this.car.fuel * dt);
    if (f0 > 15 && Profile.fuel <= 15) toast('Combustível na reserva', 'Procure um posto: Posto Tanque Cheio, no Centrão, ou Posto Estrela Cadente, na BR-101.', 'bad');
    if (f0 > 0 && Profile.fuel <= 0) toast('Tanque vazio!', 'O motor engasga, mas ainda dá para chegar devagar a um posto.', 'bad');
    Profile.dirt = clamp(Profile.dirt + surf.dirt * dt * clamp(sp / 200, 0, 1.5), 0, 1);
    Profile.distance += sp * dt;
    // câmbio automático (para o som e o painel)
    const bounds = MARCHAS;
    const fr = sp / Math.max(1, st.max);
    let gear = clamp(this.gearAnt || 1, 1, 5); while (gear < 5 && fr > bounds[gear]) gear++;
    while (gear > 1 && fr < bounds[gear - 1] * (this.thr > 0.5 ? MT.reduzPisando : MT.reduz)) gear--; // só reduz bem depois de perder velocidade: não fica trocando para lá e para cá
    if (gear > (this.gearAnt || 1) && this.thr > 0.5 && vf > 30) { if (AudioSys.ok) AudioSys.noise(0.045, 500, 1, 0.032, 'engine', 'lowpass'); this.trocaT = MT.troca; }
    this.gearAnt = gear;
    this.gear = vf < -3 ? -1 : gear;
    const hi = bounds[gear];
    let rpmT = sp < 6 ? 850 + this.thr * 1600 : 1300 + clamp(fr / hi, 0, 1.06) * MT.giro; // como câmbio de verdade: o giro segue a velocidade, e a marcha nova só baixa ele um pouco
    if (vf < -3) rpmT = 1200 + sp / st.rev * 3000;
    if (this.launchT > 0) rpmT = Math.max(rpmT, 5200);
    const tr = this.trocaT > 0 && this.launchT <= 0; if (tr) rpmT *= 1 - MT.sente; // embreagem: uma respirada curta na troca
    this.rpm = lerp(this.rpm, rpmT, 1 - Math.exp(-(tr ? 14 : rpmT < this.rpm ? 6 : 9) * dt));
    // marcas de pneu e fumaça
    if (this.launchT > 0 && chance(0.5)) {
      const bx = this.x - c * this.m.L * 0.32, by = this.y - s * this.m.L * 0.32, ox2 = -s * (this.m.W / 2 - 2), oy2 = c * (this.m.W / 2 - 2);
      Particles.emit(this.surface === SF.ROAD || this.surface === SF.PAVED ? 'smoke' : 'dust', bx + (chance(0.5) ? ox2 : -ox2) - c * 6, by + (chance(0.5) ? oy2 : -oy2) - s * 6, -c * 40 + rnd(-18, 18), -s * 40 + rnd(-18, 18), rnd(1, 1.8), 8);
    }
    if ((this.slip > 0.45 && sp > 60) || (this.braking && sp > 240) || (this.launchT > 0 && this.surface !== SF.WATER)) {
      const rx = this.x - c * this.m.L * 0.3, ry = this.y - s * this.m.L * 0.3;
      const ox = -s * (this.m.W / 2 - 2.5), oy = c * (this.m.W / 2 - 2.5);
      if (this.lastRear) Skids.add(this.lastRear[0], this.lastRear[1], rx + ox, ry + oy, this.lastRear[2], this.lastRear[3], rx - ox, ry - oy, this.surface);
      this.lastRear = [rx + ox, ry + oy, rx - ox, ry - oy];
      const asf = this.surface === SF.ROAD || this.surface === SF.PAVED || this.surface === SF.BRIDGE, forte = asf && this.slip > 0.6 && sp > 120;
      if (forte) for (const sd of [1, -1]) Particles.emit('smoke', rx + sd * ox, ry + sd * oy, -this.vx * 0.06 + rnd(-14, 14), -this.vy * 0.06 + rnd(-14, 14), rnd(1.1, 2), rnd(5, 8)); // drift: fumaça das duas rodas de trás
      if (chance(0.35)) Particles.emit(this.surface === SF.ROAD || this.surface === SF.PAVED ? 'smoke' : 'dust', rx + (chance(0.5) ? ox : -ox), ry + (chance(0.5) ? oy : -oy), -this.vx * 0.1 + rnd(-10, 10), -this.vy * 0.1 + rnd(-10, 10), rnd(0.8, 1.4), 6);
    } else this.lastRear = null;
    // terra, grama e areia: as rodas de trás deixam sulco por onde passam e levantam poeira/areia acelerando
    {
      const solo = this.surface === SF.GRASS || this.surface === SF.EARTH || this.surface === SF.DIRT || this.surface === SF.SAND || this.surface === SF.FIELD;
      const Wr = this.rodas(), tr = this.trilha || (this.trilha = [null, null]);
      // cada roda só marca quando ELA está no chão de terra/areia/grama (na calçada, no cimento e no asfalto não marca nada)
      const soloEm = (x, y) => { const g = groundAt(x, y); return g === SF.GRASS || g === SF.EARTH || g === SF.DIRT || g === SF.SAND || g === SF.FIELD; };
      if (sp > 20) for (let k = 0; k < 2; k++) {
        const wx = Wr[k * 2], wy = Wr[k * 2 + 1], L = tr[k];
        if (!soloEm(wx, wy)) { tr[k] = null; continue; }
        if (!L) tr[k] = [wx, wy]; else if (Math.hypot(wx - L[0], wy - L[1]) > 7) { if (soloEm((wx + L[0]) / 2, (wy + L[1]) / 2)) Skids.add1(L[0], L[1], wx, wy, 'sulco'); L[0] = wx; L[1] = wy; }
      } else tr[0] = tr[1] = null;
      if (solo && this.thr > 0.6 && (sp < 260 || this.slip > 0.4) && chance(0.55 + (this.launchT > 0 ? 0.4 : 0))) {
        const k = chance(0.5) ? 0 : 1, areia = this.surface === SF.SAND;
        Particles.emit(areia ? 'areia' : 'dust', Wr[k * 2] + rnd(-3, 3), Wr[k * 2 + 1] + rnd(-3, 3), -c * rnd(40, 90) + rnd(-25, 25), -s * rnd(40, 90) + rnd(-25, 25), rnd(0.6, 1.2), areia ? rnd(2.5, 4) : rnd(3, 5));
        // grãos (areia e terra) jogados para trás pela roda que patina
        const ng = areia ? 3 : Weather.wet > 0.3 ? 0 : 1;
        for (let i = 0; i < ng; i++) { const P = Particles.emitir('grao', Wr[k * 2], Wr[k * 2 + 1], -c * rnd(70, 150) + rnd(-40, 40), -s * rnd(70, 150) + rnd(-40, 40), rnd(0.25, 0.5), rnd(0.9, 1.6)); if (P) P.c = areia ? '#d9c58f' : '#7d5f3e'; }
      }
    }
    // pneu junta barro na estrada de terra (muito mais na chuva) e larga o rastro no começo do asfalto
    // cada roda junta o próprio barro e só ela marca o asfalto depois (a roda que ficou na grama ou no asfalto não marca)
    const muddy = this.surface === SF.DIRT || this.surface === SF.EARTH || this.surface === SF.FIELD;
    const W = this.rodas(), wm = this.wmud || (this.wmud = [0, 0, 0, 0]), wl = this.wlast || (this.wlast = [null, null, null, null]);
    if (sp > 8) for (let k = 0; k < 4; k++) {
      const wx = W[k * 2], wy = W[k * 2 + 1], g = groundAt(wx, wy);
      if ((g === SF.DIRT || g === SF.EARTH || g === SF.FIELD) && sp > 10) wm[k] = Math.min(1, wm[k] + dt * (0.25 + Weather.wet * 0.9));
      if (wm[k] > 0.02 && (g === SF.ROAD || g === SF.PAVED || g === SF.BRIDGE || g === SF.SIDEWALK)) {
        const L = wl[k];
        if (!L) wl[k] = [wx, wy];
        else if (Math.hypot(wx - L[0], wy - L[1]) > 3) { Skids.add1(L[0], L[1], wx, wy, 'mud'); L[0] = wx; L[1] = wy; }
        wm[k] = Math.max(0, wm[k] - sp * dt * 0.0042); // ~240 unidades de rastro
      } else wl[k] = null;
    } else wl[0] = wl[1] = wl[2] = wl[3] = null;
    this.mud = Math.max(wm[0], wm[1], wm[2], wm[3]);
    if (muddy && Weather.wet > 0.3) Profile.dirt = clamp(Profile.dirt + dt * 0.02 * Weather.wet * clamp(sp / 150, 0, 1.5), 0, 1);
    // spray de água atrás das rodas na pista molhada
    if (Weather.wet > 0.25 && sp > 140 && paved && chance(0.35 * Weather.wet)) Particles.emit('water', this.x - c * this.m.L * 0.45 + rnd(-6, 6), this.y - s * this.m.L * 0.45 + rnd(-6, 6), -this.vx * 0.12 + rnd(-20, 20), -this.vy * 0.12 + rnd(-20, 20), rnd(0.3, 0.6), 3);
    if (sp > 70 && (this.surface === SF.DIRT || this.surface === SF.EARTH || this.surface === SF.FIELD || this.surface === SF.SAND) && chance(clamp((sp - 70) / 260, 0.15, 0.8))) {
      // nuvem que sai das duas rodas de trás, fica no ar e vai abrindo atrás do carro (mais alta e mais comprida quanto mais rápido)
      const W2 = this.rodas(), k = chance(0.5) ? 0 : 1, areia = this.surface === SF.SAND;
      Particles.emit(areia ? 'areia' : 'dust', W2[k * 2] - c * 5 + rnd(-3, 3), W2[k * 2 + 1] - s * 5 + rnd(-3, 3), -this.vx * 0.12 + rnd(-12, 12), -this.vy * 0.12 + rnd(-12, 12), rnd(1.1, 2.2) * clamp(sp / 250, 0.7, 1.4), rnd(5, 8));
    }
    if (this.surface === SF.BRIDGE && sp > 40) { this.tabuaD = (this.tabuaD || 0) + sp * dt; if (this.tabuaD > 26) { this.tabuaD = 0; AudioSys.tabua(clamp(sp / 400, 0.3, 1)); } } // tábuas da ponte batendo
    let onB = false;
    for (const b of World.bumps) if (this.x > b.x0 && this.x < b.x1 && this.y > b.y0 && this.y < b.y1) { onB = true; break; }
    if (onB && !this.onBump && sp > 80) {
      Pancada.camera(-this.vx, -this.vy, AJUSTE.camera.lombada * Math.min(1, sp / 300)); AudioSys.thud(); if (sp > 260) { Profile.damage = Math.min(100, Profile.damage + 0.6); }
      // rebaixado raspa o fundo na lombada
      if (carKit(this.car.id).low) { for (let i = 0; i < 14; i++) Particles.emit('spark', this.x + rnd(-8, 8), this.y + rnd(-8, 8), -this.vx * 0.3 + rnd(-90, 90), -this.vy * 0.3 + rnd(-90, 90), rnd(0.2, 0.45), 2); AudioSys.noise(0.25, 3200, 2, 0.08, 'engine', 'bandpass'); Profile.damage = Math.min(100, Profile.damage + 0.3); }
    }
    this.onBump = onB;
    // buraco no asfalto: a roda que cai nele faz o carro tremer um pouquinho
    if (sp > 40 && World.buracos.length) {
      const W = this.rodas();
      for (const b of World.buracos) {
        if (Math.abs(b.x - this.x) > 40 || Math.abs(b.y - this.y) > 40 || Game.time - b.t < 0.5) continue;
        for (let k = 0; k < 4; k++) if ((W[k * 2] - b.x) ** 2 + (W[k * 2 + 1] - b.y) ** 2 < b.r * b.r) {
          b.t = Game.time; Pancada.camera(-this.vx, -this.vy, AJUSTE.camera.lombada * 0.5 * Math.min(1, sp / 300));
          AudioSys.noise(0.12, 260, 1.2, clamp(sp / 1400, 0.04, 0.16), 'engine', 'lowpass'); // tum! baixinho
          if (sp > 330) Profile.damage = Math.min(100, Profile.damage + 0.15);
          break;
        }
      }
    }
    // efeitos: fumaça do capô amassado, escapamento e estouro no escape
    const Zf = Profile.zones ? Profile.zones.f : 0;
    if (Zf > 0.45 && !this.lampWarn) { this.lampWarn = true; toast('Farol avariado', 'A frente amassada deixou o farol fraco. Conserte na Oficina do Seu Zé.', 'bad'); }
    if (Zf < 0.2) this.lampWarn = false;
    for (const sd of [-1, 1]) {
      const off = playerLampBase(sd) <= 0.01, key = sd < 0 ? 'lampOffL' : 'lampOffR';
      if (off && !this[key] && Game.state === 'playing') toast('Farol ' + (sd < 0 ? 'esquerdo' : 'direito') + ' apagou', 'Esse lado amassou demais. A Oficina do Seu Zé troca a lâmpada.', 'bad');
      this[key] = off;
    }
    if (Zf > 0.62 && chance(0.06 + (Zf - 0.62) * 0.5)) Particles.emit(Zf > 0.85 ? 'smoke' : 'steam', this.x + c * this.m.L * 0.38, this.y + s * this.m.L * 0.38, rnd(-10, 10), rnd(-10, 10), rnd(0.8, 1.6), 4);
    if (this.thr > 0.6 && chance(0.12)) Particles.emit('exhaust', this.x - c * this.m.L * 0.52, this.y - s * this.m.L * 0.52, -c * 30 + rnd(-8, 8), -s * 30 + rnd(-8, 8), rnd(0.4, 0.8), 2.5);
    if (this.prevThr > 0.8 && !inp.thr && (this.rpm > 4900 || sp * 0.3 > 90) && sp > 120 && chance(0.8)) { this.estalos = 2 + Math.floor(Math.random() * 3); this.estaloT = 0; }
    if (this.estalos > 0 && !inp.thr) {
      this.estaloT -= dt;
      if (this.estaloT <= 0) {
        this.estalos--; this.estaloT = rnd(0.06, 0.15);
        Particles.emit('flame', this.x - c * this.m.L * 0.55, this.y - s * this.m.L * 0.55, -c * 60 + rnd(-15, 15), -s * 60 + rnd(-15, 15), rnd(0.1, 0.2), 5);
        if (AudioSys.ok && !Motor.solta('mot_estalo', AJUSTE.som.estalo * (carKit(this.car.id).exhaust ? 1.6 : 1) * rnd(0.7, 1))) { AudioSys.noise(0.05, rnd(700, 1300), 1, 0.2 * (carKit(this.car.id).exhaust ? 1.6 : 1), 'engine', 'lowpass'); AudioSys.tone(rnd(60, 90), 0.06, 'square', 0.09, 'engine'); }
      }
    } else if (inp.thr) this.estalos = 0;
    this.prevThr = inp.thr ? 1 : 0;
    if (this.scrapeT > 0) { this.scrapeT -= dt; if (!(Motor.ligado() && Ambiente.buf.bat_raspa) && chance(0.25)) AudioSys.noise(0.08, 3400, 3, 0.05, 'engine', 'bandpass'); }
    if (Profile.damage > 84 && chance(0.15)) Particles.emit('smoke', this.x + c * this.m.L * 0.35, this.y + s * this.m.L * 0.35, rnd(-8, 8), rnd(-8, 8), rnd(0.8, 1.5), 5);
  }
  circleOffsets() {
    const r = this.m.W / 2, span = this.m.L / 2 - r;
    return [-span, 0, span];
  }
  collide() {
    const m = this.m, r = m.W / 2 * 0.98;
    const c = Math.cos(this.a), s = Math.sin(this.a);
    const ks = this.circleOffsets();
    let impact = 0;
    colGrid.query(this.x - m.L, this.y - m.L, this.x + m.L, this.y + m.L, _cq);
    if (!_cq.length) return 0;
    for (let iter = 0; iter < 3; iter++) {
      let any = false;
      for (const k of ks) {
        let cx = this.x + c * k, cy = this.y + s * k;
        for (let i = 0; i < _cq.length; i++) {
          const o = _cq[i];
          if (o.dead) continue;
          let nx, ny, pen;
          if (o.t === 0) {
            const qx = clamp(cx, o.x0, o.x1), qy = clamp(cy, o.y0, o.y1);
            const dx = cx - qx, dy = cy - qy, d2 = dx * dx + dy * dy;
            if (d2 >= r * r) continue;
            if (d2 > 1e-6) { const d = Math.sqrt(d2); nx = dx / d; ny = dy / d; pen = r - d; }
            else {
              const l = cx - o.x0, rr = o.x1 - cx, t = cy - o.y0, b = o.y1 - cy, mn = Math.min(l, rr, t, b);
              if (mn === l) { nx = -1; ny = 0; pen = l + r; } else if (mn === rr) { nx = 1; ny = 0; pen = rr + r; } else if (mn === t) { nx = 0; ny = -1; pen = t + r; } else { nx = 0; ny = 1; pen = b + r; }
            }
          } else {
            const dx = cx - o.x, dy = cy - o.y, d2 = dx * dx + dy * dy, R = r + o.r;
            if (d2 >= R * R) continue;
            const d = Math.sqrt(d2) || 0.001; nx = dx / d; ny = dy / d; pen = R - d;
          }
          if (o.brk) {
            const vb = this.vx * nx + this.vy * ny;
            if (-vb > 70) { breakObject(o, this.vx, this.vy, -vb, cx - nx * r, cy - ny * r); this.vx *= 0.82; this.vy *= 0.82; Profile.damage = Math.min(100, Profile.damage + 0.8); if (Profile.zones) Profile.zones.f = Math.min(1, Profile.zones.f + 0.05); continue; }
          }
          this.x += nx * pen; this.y += ny * pen; cx += nx * pen; cy += ny * pen; any = true;
          const vn = this.vx * nx + this.vy * ny;
          // raspando na parede: faíscas e chiado
          const vtan = Math.abs(-this.vx * ny + this.vy * nx);
          const verde = o.tag === 'forest' || o.tag === 'tree', mole = verde || o.tag === 'terra';
          if (verde && vtan > 100 && chance(0.4)) Particles.emit('leaf', cx - nx * r + rnd(-6, 6), cy - ny * r + rnd(-6, 6), rnd(-50, 50), rnd(-50, 50), rnd(0.6, 1.2), 2); // raspando na mata: folhas, sem faísca
          if (!mole && vtan > 140 && vn > -60) { if (chance(0.5)) Particles.emit('spark', cx - nx * r, cy - ny * r, -this.vx * 0.3 + rnd(-60, 60), -this.vy * 0.3 + rnd(-60, 60), rnd(0.15, 0.35), 2); this.scrapeT = 0.12; }
          if (vn < 0) {
            const B = AJUSTE.batida, fb = Pancada.forca(-vn), e = lerp(B.quiqueFraco, B.quiqueForte, Math.pow(fb, 0.6)); // batida forte quica menos (a lataria amassa e segura)
            const deLado = vtan / (vtan - vn + 1); // 1 = raspando de lado, 0 = de frente
            const jx = -(1 + e) * vn * nx, jy = -(1 + e) * vn * ny;
            this.vx += jx; this.vy += jy;
            const tx = -ny, ty = nx, vt = this.vx * tx + this.vy * ty, jn = -(1 + e) * vn;
            const atr = clamp(Math.abs(vt), 0, jn * lerp(B.atritoDeFrente, B.atritoDeLado, deLado)) * Math.sign(vt); // atrito proporcional à pancada
            this.vx -= tx * atr; this.vy -= ty * atr;
            const tau = (c * k) * jy - (s * k) * jx;
            this.spin = clamp(this.spin + tau * B.giro * (0.2 + fb) * (1 - 0.7 * deLado), -B.giroMax, B.giroMax);
            if (-vn > impact) { impact = -vn; this.hitX = cx - nx * r; this.hitY = cy - ny * r; this.hitTag = o.tag; }
          }
        }
      }
      if (!any) break;
    }
    return impact;
  }
  collideDynamic() {
    const m = this.m, r = m.W / 2;
    const c = Math.cos(this.a), s = Math.sin(this.a);
    const ks = this.circleOffsets();
    let impact = 0;
    for (const ai of Traffic.cars.concat(Police.units)) {
      const dx0 = ai.x - this.x, dy0 = ai.y - this.y;
      if (dx0 * dx0 + dy0 * dy0 > 160 * 160) continue;
      const ac = Math.cos(ai.a), as = Math.sin(ai.a), ar = ai.m.W / 2;
      const aks = ai.circles;
      for (const k of ks) {
        let cx = this.x + c * k, cy = this.y + s * k;
        for (const ak of aks) {
          const ox = ai.x + ac * ak, oy = ai.y + as * ak;
          const dx = cx - ox, dy = cy - oy, d2 = dx * dx + dy * dy, R = r + ar;
          if (d2 >= R * R) continue;
          const d = Math.sqrt(d2) || 0.001, nx = dx / d, ny = dy / d, pen = R - d;
          const share = ai.mass / (ai.mass + 1); // o mais pesado empurra mais
          this.x += nx * pen * share; this.y += ny * pen * share; cx += nx * pen * share; cy += ny * pen * share;
          ai.ox -= nx * pen * (1 - share); ai.oy -= ny * pen * (1 - share);
          const avx = ac * ai.v, avy = as * ai.v;
          const vn = (this.vx - avx) * nx + (this.vy - avy) * ny;
          // raspando de lado no outro carro: faísca
          const vtr = (this.vx - avx) * -ny + (this.vy - avy) * nx;
          if (Math.abs(vtr) > 120 && vn > -80 && chance(0.4)) { Particles.emit('spark', cx - nx * r, cy - ny * r, -this.vx * 0.2 + rnd(-60, 60), -this.vy * 0.2 + rnd(-60, 60), rnd(0.15, 0.3), 2); this.scrapeT = 0.12; }
          if (vn < 0) {
            const B = AJUSTE.batida, fb = Pancada.forca(-vn), e = lerp(B.quiqueFraco, B.quiqueForte, Math.pow(fb, 0.6));
            this.vx -= (1 + e) * vn * nx * share; this.vy -= (1 + e) * vn * ny * share;
            this.vx -= -ny * vtr * 0.12 * share; this.vy -= nx * vtr * 0.12 * share; // atrito entre as latarias
            // o outro carro: empurrado pela batida (por trás anda, de frente freia) e gira se pegou fora do centro
            const fwd = (-nx * ac + -ny * as) * -vn * (1 + e) * (1 - share);
            ai.v = clamp(ai.v + fwd * 0.9, 0, ai.vmax || 400);
            const bx = (cx - nx * r) - ai.x, by = (cy - ny * r) - ai.y, alav = bx * ac + by * as; // ponto da batida ao longo do carro dele
            ai.yaw = clamp((ai.yaw || 0) + (alav * (-nx * -as + -ny * ac)) * -vn * B.outroGira * (1 - share), -0.9, 0.9);
            const tau = (c * k) * (-vn * ny) - (s * k) * (-vn * nx);
            this.spin = clamp(this.spin + tau * B.giro * 0.6 * share * (0.2 + fb), -B.giroMax, B.giroMax);
            if (-vn > impact) { impact = -vn; this.hitX = cx - nx * r; this.hitY = cy - ny * r; }
            ai.hit(-vn, -nx, -ny);
            if (-vn > 70 && !ai.isUnit) { if (ai.model === 'police') Police.crime('Bateu na viatura', 2, ai.x, ai.y, true); else if (-vn > 110) Police.crime('Batida na frente da polícia', 1, ai.x, ai.y); }
          }
        }
      }
    }
    for (const an of Animals.list) {
      if (an.type === 'owl' || an.morto || an.oculto) continue; // corpo atropelado fica parado no lugar (o carro passa por cima)
      const dx0 = an.x - this.x, dy0 = an.y - this.y;
      if (dx0 * dx0 + dy0 * dy0 > 80 * 80) continue;
      for (const k of ks) {
        const cx = this.x + c * k, cy = this.y + s * k;
        const dx = an.x - cx, dy = an.y - cy, d2 = dx * dx + dy * dy, R = r + an.r;
        if (d2 >= R * R) continue;
        const d = Math.sqrt(d2) || 0.001, nx = dx / d, ny = dy / d, pen = R - d;
        const heavy = an.type === 'cow' || an.type === 'horse'; // boi e cavalo seguram o carro
        an.x += nx * pen * (heavy ? 0.4 : 1); an.y += ny * pen * (heavy ? 0.4 : 1);
        if (heavy) { this.x -= nx * pen * 0.6; this.y -= ny * pen * 0.6; this.vx *= 0.97; this.vy *= 0.97; }
        an.scare(this.x, this.y, true);
      }
    }
    return impact;
  }
  // parte do carro coberta pela água (0 a 1), por uma grade de 5 x 3 pontos na carroceria
  fracAgua() {
    const c = Math.cos(this.a), s = Math.sin(this.a), hl = this.m.L / 2, hw = this.m.W / 2;
    let n = 0;
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const u = (i / 4 - 0.5) * 2 * hl, v = (j / 2 - 0.5) * 2 * hw; if (groundAt(this.x + c * u - s * v, this.y + s * u + c * v) === SF.WATER) n++; }
    return n / 15;
  }
  todoNaAgua() {
    const c = Math.cos(this.a), s = Math.sin(this.a), hl = this.m.L / 2, hw = this.m.W / 2;
    // o meio do carro e pelo menos 3 dos 4 cantos na água (perto da borda do mapa o mar é raso e não cabe o carro todo)
    if (groundAt(this.x, this.y) !== SF.WATER) return false;
    let n = 0; for (const [u, v] of [[hl, hw], [hl, -hw], [-hl, hw], [-hl, -hw]]) if (groundAt(this.x + c * u - s * v, this.y + s * u + c * v) === SF.WATER) n++;
    return n >= 3;
  }
  inWater() {
    const c = Math.cos(this.a), s = Math.sin(this.a), hl = this.m.L / 2 - 3, hw = this.m.W / 2 - 3;
    for (const [u, v] of [[hl, hw], [hl, -hw], [-hl, hw], [-hl, -hw], [0, 0]]) {
      if (groundAt(this.x + c * u - s * v, this.y + s * u + c * v) === SF.WATER) return true;
    }
    return false;
  }
}

/* ============================ TRÁFEGO (IA) ============================ */
const Traffic = { cars: [], idc: 1, timer: 0, cum: null, total: 0 };
function trafficRush() { return Dia.movimento(); } // horários de pico de verdade (p75_dia.js)
// área rural: 60% menos movimento que na cidade
function ruralFactor(x, y) { const R = REGIONS[regionKeyAt(x, y)]; return 1 - 0.8 * clamp((R.rural - 0.3) / 0.5, 0, 1); }
function lightState(n, axis, now) {
  const t = (now + n.light.off) % 15;
  if (axis === 'H') return t < 6 ? 'G' : t < 7.5 ? 'Y' : 'R';
  return t >= 8 && t < 13 ? 'G' : t >= 13 && t < 14.5 ? 'Y' : 'R';
}
function wpick(list) {
  let tot = 0; for (const it of list) tot += it[1];
  let r = rnd(tot);
  for (const it of list) { r -= it[1]; if (r <= 0) return it[0]; }
  return list[0][0];
}
function trafficModelFor(e) {
  switch (e.T.id) {
    case 'dirt': return wpick([['pickup', 4.5], ['tractor', 2.6], ['truck', 1.0], ['cacamba', 0.4], ['quadrado', 0.9], ['besouro', 0.7], ['moto', 0.9]]);
    case 'highway': return wpick([['truck', 1.5], ['bau', 1.4], ['tanker', 0.8], ['gas', 0.5], ['cacamba', 0.6], ['bus', 1.2], ['santana', 2], ['sedan', 1.5], ['quadrado', 1.5], ['escada', 1.2], ['hatch', 1], ['pickup', 2], ['van', 0.8], ['sport', 0.4], ['police', 0.5]]);
    case 'road': return wpick([['pickup', 4], ['tractor', 1.4], ['truck', 1.6], ['bau', 0.7], ['cacamba', 0.5], ['gas', 0.3], ['quadrado', 1], ['santana', 0.8], ['besouro', 0.6], ['moto', 0.6]]);
    case 'avenue': return wpick([['quadrado', 2.5], ['escada', 2], ['besouro', 1.2], ['hatch', 1.5], ['santana', 2], ['sedan', 1.5], ['taxi', 1.5], ['bus', 1.1], ['pickup', 1.2], ['van', 1], ['sport', 0.5], ['truck', 0.4], ['moto', 1.8], ['police', 0.6]]);
    default: return wpick([['gas', 0.35], ['quadrado', 3], ['escada', 2.5], ['besouro', 2], ['hatch', 1.5], ['santana', 2], ['sedan', 1], ['taxi', 1], ['pickup', 1.5], ['van', 1.2], ['sport', 0.5], ['moto', 2.2], ['police', 0.35]]);
  }
}
class AICar {
  constructor(e, dir, s, lane, model) {
    this.id = Traffic.idc++;
    this.m = VMODELS[model]; this.model = model;
    this.horn = model === 'moto' ? 'moto' : model === 'tractor' ? 'trator' : model === 'bus' ? 'onibus' : VMODELS[model].kind === 'truck' ? 'caminhao' : model === 'besouro' || model === 'van' ? pick(['fusquinha', 'fusquinha', 'dupla']) : model === 'sport' || model === 'muscle' ? pick(['esportivo', 'musical']) : pick(['dupla', 'dupla', 'fina', 'fina', 'musical', 'esportivo']);
    this.big = this.m.kind === 'truck' || model === 'bus';
    this.color = model === 'taxi' || model === 'police' ? '#f2f2ee' : model === 'bus' ? pick(['#2a6fd1', '#d13a2a', '#1f9a5a', '#e0a020']) : model === 'tractor' ? pick(['#2e8b3a', '#c0392b', '#2e5fae']) : pick(CAR_COLORS);
    this.box = pick(['#d9d6cc', '#e8e8e8', '#c9c3b5', '#d07a2a', '#5a7aa0']);
    this.mass = this.big ? 6 : model === 'tractor' ? 3 : model === 'moto' ? 0.7 : 1.6;
    this.vmax = this.m.kind === 'truck' ? 235 : model === 'bus' ? 190 : model === 'tractor' ? 70 : model === 'van' ? 205 : 1e9;
    this.acc = this.big ? 70 : model === 'tractor' ? 45 : model === 'moto' ? 190 : rnd(120, 160);
    this.turnV = this.big ? 55 : model === 'tractor' ? 40 : model === 'moto' ? 92 : 82;
    this.mul = rnd(0.85, 1.1);
    const r = this.m.W / 2, span = Math.max(0, this.m.L / 2 - r);
    const n = Math.max(2, Math.ceil(this.m.L / (this.m.W * 1.1)));
    this.circles = []; for (let i = 0; i < n; i++) this.circles.push(-span + 2 * span * i / (n - 1));
    this.alive = true; this.wait = 0; this.ghost = 0; this.hitT = 0; this.ox = 0; this.oy = 0; this.honkT = rnd(1, 3);
    this.roll = 0; this.state = 'edge'; this.blink = 0; this.braking = false; this.v = 0;
    if (this.big) lane = 1;
    this.setEdge(e, dir, lane);
    this.s = clamp(s, this.sStart, this.sEnd);
    this.v = this.cruise * 0.8;
    this.chooseNext();
    this.pose();
  }
  setEdge(e, dir, lane) {
    this.e = e; this.dir = dir;
    this.from = dir > 0 ? e.a : e.b; this.to = dir > 0 ? e.b : e.a;
    this.dx = e.dx * dir; this.dy = e.dy * dir;
    this.lane = Math.min(lane, e.T.lanes.length - 1);
    this.off = e.T.lanes[this.lane];
    this.sStart = dir > 0 ? e.clearA : e.clearB;
    this.sEnd = Math.max(this.sStart, e.len - (dir > 0 ? e.clearB : e.clearA));
    this.cruise = Math.min(e.T.speed * this.mul, this.vmax);
    this.committed = false;
    this.offT = this.off; this.offV = 0; this.overtake = 0; this.lcBlink = 0;
  }
  edgePos(s) { return [this.from.x + this.dx * s - this.dy * this.off, this.from.y + this.dy * s + this.dx * this.off]; }
  allowed(e) {
    if (e.closed) return false;
    if (this.model === 'bus' && e.T.id === 'dirt') return false;
    if (this.model === 'tractor' && (e.T.id === 'highway' || e.T.id === 'avenue' || e.T.id === 'street')) return false;
    if (this.m.kind === 'truck' && e.T.id === 'street' && chance(0.7)) return false;
    return true;
  }
  chooseNext() {
    if (this.rota && this.guia()) return; // carro com destino (Seu Zé; no futuro a polícia): segue a rota pelas ruas
    const n = this.to;
    let opts = n.edges.filter((x) => x !== this.e && this.allowed(x));
    if (!opts.length) opts = n.edges.filter((x) => x !== this.e && !x.closed);
    let ne, nd;
    if (!opts.length) { ne = this.e; nd = -this.dir; }
    else {
      const weighted = opts.map((x) => { const d = x.a === n ? 1 : -1; const dot = this.dx * x.dx * d + this.dy * x.dy * d; return [x, dot > 0.5 ? 2.3 : 1]; });
      ne = wpick(weighted); nd = ne.a === n ? 1 : -1;
    }
    this.defineNext(ne, nd);
  }
  // (0.2.0) segue uma rota de cruzamentos (navNos) até a rua do destino; recalcula sozinho se saiu dela
  guia() {
    const R = this.rota;
    // já está na rua do destino e no sentido certo: não recalcula (antes ele passava direto de quem estava fora da pista e dava a volta no quarteirão)
    if (this.e === R.alvoE && (!R.nos || R.dirFinal === this.dir) && (this.dir > 0 ? R.alvoS : R.alvoE.len - R.alvoS) - 34 > this.s) { R.dirFinal = this.dir; R.nos = R.nos || []; return false; }
    let i = R.nos ? R.nos.indexOf(this.to) : -1;
    if (i < 0) { const nr = navNos(this.to, this.e, R.alvoE, R.alvoS); if (!nr) return false; R.nos = nr.nos; R.dirFinal = nr.dirFinal; i = 0; }
    let ne;
    if (i < R.nos.length - 1) ne = navArestaEntre(this.to, R.nos[i + 1]);
    else ne = R.alvoE.a === this.to || R.alvoE.b === this.to ? R.alvoE : null;
    if (!ne || ne.closed) return false;
    this.defineNext(ne, ne.a === this.to ? 1 : -1);
    return true;
  }
  defineNext(ne, nd) {
    const ox = ne.dx * nd, oy = ne.dy * nd;
    const dot = this.dx * ox + this.dy * oy, cross = this.dx * oy - this.dy * ox;
    this.turnType = dot > 0.5 ? 'straight' : dot < -0.5 ? 'uturn' : cross > 0 ? 'right' : 'left';
    let lane = this.lane;
    if (ne.T.lanes.length > 1) { if (this.big) lane = 1; else if (this.turnType === 'right') lane = 1; else if (this.turnType === 'left') lane = 0; else lane = this.lane; } else lane = 0;
    this.next = { e: ne, dir: nd, lane };
    this.blink = this.turnType === 'right' ? 1 : this.turnType === 'left' || this.turnType === 'uturn' ? -1 : 0;
  }
  exitBlocked() {
    const N = this.next;
    for (const o of Traffic.cars) {
      if (o === this || o.state !== 'edge' || o.e !== N.e || o.dir !== N.dir) continue;
      if (o.s - o.sStart < this.m.L + 26 && o.v < 60) return true;
    }
    if (player && Game.state !== 'menu') {
      const T = this.planTurn();
      for (let i = 2; i < T.pts.length - 1; i++) { const q = T.pts[i]; if (Math.hypot(q[0] - player.x, q[1] - player.y) < player.m.W * 0.5 + 14) return true; }
    }
    return false;
  }
  planTurn() {
    if (this.plan && this.plan.e === this.e && this.plan.dir === this.dir && this.plan.ne === this.next.e && this.plan.nd === this.next.dir && this.plan.off === this.off) return this.plan;
    const p0 = this.edgePos(this.sEnd);
    const N = this.next, ne = N.e, nd = N.dir;
    const ox = ne.dx * nd, oy = ne.dy * nd;
    const off = ne.T.lanes[Math.min(N.lane, ne.T.lanes.length - 1)];
    const s0 = nd > 0 ? ne.clearA : ne.clearB;
    const n = this.to;
    const p3 = [n.x + ox * s0 - oy * off, n.y + oy * s0 + ox * off];
    let k1, k2;
    if (this.turnType === 'uturn') { k1 = 45; k2 = 45; }
    else if (this.turnType === 'straight') { k1 = k2 = Math.hypot(p3[0] - p0[0], p3[1] - p0[1]) / 3; }
    else { k1 = Math.max(4, ((p3[0] - p0[0]) * this.dx + (p3[1] - p0[1]) * this.dy) * 0.55); k2 = Math.max(4, ((p3[0] - p0[0]) * ox + (p3[1] - p0[1]) * oy) * 0.55); }
    const c1 = [p0[0] + this.dx * k1, p0[1] + this.dy * k1], c2 = [p3[0] - ox * k2, p3[1] - oy * k2];
    let len = 0, lx = p0[0], ly = p0[1];
    const pts = [p0];
    for (let i = 1; i <= 12; i++) { const q = bez(p0, c1, c2, p3, i / 12); len += Math.hypot(q[0] - lx, q[1] - ly); lx = q[0]; ly = q[1]; pts.push(q); }
    this.plan = { e: this.e, dir: this.dir, ne, nd, off: this.off, p0, c1, c2, p3, len: Math.max(len, 1), pts, node: n };
    return this.plan;
  }
  conflicts(n) {
    // dois trajetos dentro do cruzamento que passam a menos de ~22px um do outro não entram juntos
    if (!n.active) n.active = new Set();
    const A = this.planTurn().pts;
    for (const o of n.active) {
      if (o === this || !o.alive) { if (!o.alive) n.active.delete(o); continue; }
      if (o.e === this.e && o.dir === this.dir && o.lane === this.lane) continue; // mesma fila: segue atrás
      const B = (o.state === 'turn' ? o.turn : o.plan);
      if (!B) continue;
      const tStart = o.state === 'turn' ? Math.floor(o.turn.t * 12) : 0;
      for (const p of A) for (let j = tStart; j < B.pts.length; j++) { const q = B.pts[j]; const dx = p[0] - q[0], dy = p[1] - q[1]; if (dx * dx + dy * dy < 22 * 22) return true; }
    }
    return false;
  }
  laneClear(off2, back, fwd) {
    const nx = -this.dy, ny = this.dx;
    const test = (ox, oy) => {
      const al = (ox - this.x) * this.dx + (oy - this.y) * this.dy;
      if (al < back || al > fwd) return true;
      const lat = (ox - this.from.x) * nx + (oy - this.from.y) * ny;
      return Math.abs(lat - off2) > 20;
    };
    for (const o of Traffic.cars) if (o !== this && !test(o.x, o.y)) return false;
    if (player && Game.state !== 'menu' && !test(player.x, player.y)) return false;
    return true;
  }
  tryPass() {
    const T = this.e.T, bl = this.blocker;
    const bv = bl === player ? player.speed : (bl.v || 0);
    if (bv > this.cruise - 12) return;
    if (T.lanes.length > 1 && !this.big) {
      const L2 = 1 - this.lane, off2 = T.lanes[L2];
      if (this.laneClear(off2, -70, 120)) { this.lane = L2; this.offT = off2; this.lcT = 3.5; }
      else this.lcT = 0.6;
    } else if (T.lanes.length === 1 && (bl === player || (bl instanceof AICar && (bl.hitT > 0 || bl.hold))) && this.wait > 1.8 && this.overtake <= 0 && bv < 25) {
      const off2 = -T.lanes[0];
      if (this.laneClear(off2, -40, 280)) { this.offT = off2; this.overtake = 4; this.lcT = 6; }
      else this.lcT = 1;
    }
  }
  // o jogador está no cruzamento ou vai entrar nele agora (fazendo a conversão): espera ele passar
  jogadorNoCruzamento(n) {
    if (!player || Game.state === 'menu' || Game.mode !== 'play') return false;
    const dentro = (x, y) => Math.abs(x - n.x) < n.hx + 2 && Math.abs(y - n.y) < n.hy + 2;
    if (dentro(player.x, player.y)) return true;
    if (player.speed > 25) for (const t of [0.35, 0.7, 1.1]) if (dentro(player.x + player.vx * t, player.y + player.vy * t)) return true;
    return false;
  }
  canEnter(remain, now) {
    const n = this.to;
    if (this.exitBlocked()) return false;
    if (this.jogadorNoCruzamento(n)) { this.esperaJog = 0.6; return false; } // percebe você e espera concluir a conversão
    if (this.esperaJog > 0) return false; // depois que você passou, ainda dá um tempinho antes de arrancar
    if (n.light) {
      const st = lightState(n, this.e.h ? 'H' : 'V', now);
      const go = st === 'G' || (st === 'Y' && remain < 25);
      if (go && this.conflicts(n)) return false;
      if (go && (this.turnType === 'left' || this.turnType === 'uturn')) {
        for (const o of Traffic.cars) {
          if (o === this || o.e.h !== this.e.h || o.dir === this.dir || o.turnType === 'left') continue;
          if (o.state === 'edge' && o.to === n && o.sEnd - o.s < 150 && o.v > 10) return false;
          if (o.state === 'turn' && o.turn.node === n && o.turnType === 'straight') return false;
        }
      }
      return go;
    }
    if (n.edges.length >= 3) return !this.conflicts(n);
    return true;
  }
  startTurn() {
    const P = this.planTurn();
    this.turn = { p0: P.p0, c1: P.c1, c2: P.c2, p3: P.p3, len: P.len, pts: P.pts, t: 0, node: P.node };
    if (!P.node.active) P.node.active = new Set();
    P.node.active.add(this);
    this.state = 'turn';
  }
  finishTurn() {
    const n = this.turn.node;
    if (n.active) n.active.delete(this);
    this.plan = null;
    this.setEdge(this.next.e, this.next.dir, this.next.lane);
    this.s = this.sStart; this.state = 'edge';
    this.chooseNext();
  }
  hit(imp, nx, ny) {
    addZoneDamage(this.zones || (this.zones = { f: 0, r: 0, l: 0, rt: 0 }), this, this.x - nx * 20, this.y - ny * 20, gravidade(imp)); // NPC amassa pela mesma regra
    this.hitT = Math.max(this.hitT, 0.8 + Math.min(2, imp / 250));
    const k = Math.min(10, imp * 0.03) / this.mass * 1.6;
    this.ox += nx * k; this.oy += ny * k;
    // pancada de verdade: escorrega para longe e vai parando (quem é pesado quase não sai do lugar)
    if (imp > 90) { const f = Math.min(170, imp * AJUSTE.batida.outroDesliza) / this.mass; this.evx = clamp((this.evx || 0) + nx * f, -170, 170); this.evy = clamp((this.evy || 0) + ny * f, -170, 170); }
    if (imp > 60) this.honkT = Math.min(this.honkT, 0.3);
  }
  scanAhead() {
    const look = 34 + this.v * 1.15 + this.m.L / 2;
    const c = Math.cos(this.a), s = Math.sin(this.a);
    const lat = this.state === 'turn' ? 14 : 13;
    let best = 1e9; this.blocker = null;
    const check = (o, ox, oy, oL, oW) => {
      const rx = ox - this.x, ry = oy - this.y;
      const f = rx * c + ry * s;
      if (f <= 0 || f > look + oL / 2) return;
      const l = -rx * s + ry * c;
      if (Math.abs(l) > lat + oW * 0.5) return;
      const g = f - this.m.L / 2 - oL / 2;
      if (g < best) { best = g; this.blocker = o; }
    };
    for (const o of Traffic.cars) {
      if (o === this) continue;
      // modo fantasma (para destravar ciclos no cruzamento) nunca atravessa a fila da própria faixa
      const sameQueue = this.state === 'edge' && o.state === 'edge' && o.e === this.e && o.dir === this.dir && Math.abs(o.off - this.off) < 12;
      if (this.ghost > 0 && !sameQueue) { // fantasma (destrava ciclo) ainda para antes de encostar: nunca passa por dentro de outro carro
        const rx = o.x - this.x, ry = o.y - this.y, f = rx * c + ry * s, l = Math.abs(-rx * s + ry * c), g = f - this.m.L / 2 - o.m.L / 2;
        if (f > 0 && l < (this.m.W + o.m.W) * 0.5 + 2 && g < 4 && g < best) { best = g; this.blocker = o; }
        continue;
      }
      if (this.state === 'turn' && o.state === 'edge' && o.e !== this.next.e && Math.abs(angDiff(o.a, this.a)) > 0.9) continue; // parado na faixa de retenção da outra rua
      check(o, o.x, o.y, o.m.L, o.m.W);
    }
    // fazendo a curva: olha o caminho da curva (não só reto para a frente), para não atravessar quem parou no cruzamento
    if (this.state === 'turn' && this.turn && this.turn.pts) {
      const P = this.turn.pts, i0 = Math.min(P.length - 1, Math.ceil(this.turn.t * (P.length - 1)) + 1);
      let along = 0, lx = this.x, ly = this.y;
      for (let i = i0; i < P.length && along < look; i++) {
        along += Math.hypot(P[i][0] - lx, P[i][1] - ly); lx = P[i][0]; ly = P[i][1];
        for (const o of Traffic.cars) {
          if (o === this) continue;
          const d = Math.hypot(o.x - lx, o.y - ly); if (d > (this.m.W + o.m.W) * 0.5 + o.m.L * 0.35) continue;
          const g = along - this.m.L / 2 - o.m.L / 2; if (g < best) { best = Math.max(0, g); this.blocker = o; }
        }
      }
    }
    // o jogador é visto de mais longe e com folga lateral maior: os carros mantêm distância de você
    if (player && Game.state !== 'menu') {
      const m = this.state === 'edge' ? 1 : 0; check(player, player.x, player.y, player.m.L + 26 * m, player.m.W + 12 * m);
      // onde você vai estar daqui a pouco (entrando na frente dele): ele já tira o pé, sem acelerar contra você
      if (player.speed > 30 && Game.mode === 'play') for (const t of [0.45, 0.9]) check(player, player.x + player.vx * t, player.y + player.vy * t, player.m.L + 10, player.m.W + 8);
    }
    if (this.ghost <= 0 && this.animalGhost <= 0) for (const an of Animals.list) if (an.onRoad && !an.morto && !an.oculto) check(an, an.x, an.y, an.r * 2, an.r * 2);
    if (Events.cur) Events.blocksAhead(this, check);
    return best;
  }
  update(dt, now) {
    let target = this.cruise * (1 - 0.15 * Weather.wet); // na chuva todo mundo vai mais devagar
    if (this.yieldT > 0) { this.yieldT -= dt; target *= 0.35; } // ouviu a sirene: encosta e deixa passar
    if (Events.slow && Events.slowAt(this.x, this.y)) target = Math.min(target, 75); // blitz: todo mundo passa devagar
    const gap = this.scanAhead();
    // rua fechada por evento (festa, carreta tombada): dá meia-volta
    if (this.blocker && this.blocker === Events.cur && this.state === 'edge' && this.v < 5 && this.wait > 2.5) {
      const e = this.e, s = this.s, ox = this.x, oy = this.y;
      if (this.to.active) this.to.active.delete(this);
      this.setEdge(e, -this.dir, 0); this.s = clamp(e.len - s, this.sStart, this.sEnd);
      this.v = 0; this.wait = 0; this.chooseNext(); this.pose();
      this.ox = ox - this.x; this.oy = oy - this.y; this.pose();
    }
    if (this.state === 'edge') {
      const remain = this.sEnd - this.s;
      if (this.turnType !== 'straight') target = Math.min(target, this.turnV + remain * 0.9);
      const firstInLine = !(gap < remain + 4 && this.blocker instanceof AICar && this.blocker.state === 'edge' && this.blocker.e === this.e);
      // cansou de esperar na faixa de retenção sem ser sinal vermelho: escolhe outro caminho
      if (!this.committed && firstInLine && this.wait > 8 && remain < 30 && !(this.to.light && lightState(this.to, this.e.h ? 'H' : 'V', now) !== 'G')) {
        const old = this.next.e; this.chooseNext(); if (this.next.e === old && this.to.edges.length > 2) this.chooseNext();
        this.plan = null; this.wait = 3;
      }
      if (!this.committed && firstInLine && remain < 40 + this.v * 0.9) {
        if (this.canEnter(remain, now)) { this.committed = true; if (!this.to.active) this.to.active = new Set(); this.planTurn(); this.to.active.add(this); }
        else { target = Math.min(target, Math.max(0, (remain - 2) * 2.2)); this.atLight = !!this.to.light; }
      }
    } else target = this.turnType === 'straight' ? this.cruise : this.turnV;
    if (gap < 1e9) {
      const bl = this.blocker;
      let bv = 0;
      if (bl === player) bv = Math.max(0, player.vx * Math.cos(this.a) + player.vy * Math.sin(this.a));
      else if (bl instanceof AICar) bv = Math.max(0, bl.v * Math.cos(bl.a - this.a));
      const keep = (bl === player ? 34 : 14) + this.v * 0.18; // distância de segurança cresce com a velocidade (mais longe atrás de você)
      target = Math.min(target, Math.max(0, bv + (gap - keep) * 1.1), Math.max(0, (gap - keep * 0.5) * 3));
    }
    // ultrapassagem / troca de faixa
    this.lcT = (this.lcT || 0) - dt;
    if (this.state === 'edge' && gap < 110 && this.blocker && !(this.blocker instanceof Animal) && this.lcT <= 0 && this.sEnd - this.s > 170) this.tryPass();
    if (this.overtake > 0) {
      this.overtake -= dt;
      const passed = player && ((player.x - this.x) * this.dx + (player.y - this.y) * this.dy) < -this.m.L - 10;
      if (this.overtake <= 0 || passed || this.sEnd - this.s < 120 || !this.laneClear(this.offT, 0, 140)) { this.overtake = 0; this.offT = this.e.T.lanes[this.lane]; }
    }
    // mantém a direita: na avenida, depois de ultrapassar, volta para a faixa da direita quando ela está livre
    this.dirT = (this.dirT || 0) + dt;
    if (this.state === 'edge' && this.e.T.lanes.length > 1 && this.lane === 1 && !this.big && this.lcT <= 0 && this.dirT > 2.5 && this.sEnd - this.s > 200 && this.turnType !== 'right') {
      this.dirT = 0;
      if ((!this.blocker || gap > 160) && this.laneClear(this.e.T.lanes[0], -60, 90)) { this.lane = 0; this.offT = this.e.T.lanes[0]; this.lcT = 3; }
    }
    // desvio leve: se você está meio dentro da faixa à frente, ele se afasta um pouco dentro da pista
    this.nudge = (this.nudge || 0) * Math.exp(-2 * dt);
    if (player && this.state === 'edge' && Game.state !== 'menu') {
      const rx = player.x - this.x, ry = player.y - this.y, f = rx * this.dx + ry * this.dy;
      if (f > 0 && f < 60 + this.v * 1.2) {
        const l = -rx * this.dy + ry * this.dx, room = 8;
        if (Math.abs(l) < 34 && Math.abs(l) > 6) { const nd = clamp(-Math.sign(l) * (34 - Math.abs(l)) * 0.5, -room, room); if (this.e.T.lanes.length === 1 || this.laneClear(this.offT + nd, -40, 80)) this.nudge = nd; }
      }
    }
    const dOff = this.offT + this.nudge + (this.yieldT > 0 && this.e.T.lanes.length === 1 ? 9 : 0) - this.off;
    // troca de faixa como carro de verdade: anda de lado só andando para frente (no máximo ~18° de esterço)
    // e entra e sai da diagonal aos poucos; parado não desliza de lado
    const latMax = Math.min(42, Math.max(3, this.v * 0.32));
    const latAlvo = clamp(dOff * 2.4, -latMax, latMax);
    this.offV = (this.offV || 0) + clamp(latAlvo - (this.offV || 0), -70 * dt, 70 * dt);
    if (Math.abs(dOff) < 0.15 && Math.abs(this.offV) < 1) this.offV = 0;
    this.off += clamp(this.offV * dt, -Math.abs(dOff), Math.abs(dOff));
    this.lcBlink = Math.abs(dOff) > 2 ? (dOff > 0 ? 1 : -1) : 0;
    if (this.hitT > 0) { this.hitT -= dt; target = 0; }
    if (this.hold) target = 0; // parado de propósito (Seu Zé atendendo)
    if (this.paraE && this.state === 'edge' && this.e === this.paraE && this.dir === this.paraDir) target = Math.min(target, Math.max(0, (this.paraEm - this.s) * 1.4)); // encosta no ponto certo
    this.ghost -= dt;
    if (this.v < 5 && target < 5) this.wait += dt; else this.wait = Math.max(0, this.wait - dt * 2);
    if (this.wait > 4 && gap < 1e9 && this.ghost <= 0 && this.blockCycle()) { this.ghost = 2; this.wait = 0; }
    // bicho na pista: buzina, espanta e, se não sair, contorna
    this.animalGhost = (this.animalGhost || 0) - dt;
    if (this.blocker instanceof Animal && this.v < 5) {
      this.animalWait = (this.animalWait || 0) + dt;
      if (this.animalWait > 1.2 && this.blocker.state !== 'flee') this.blocker.scare(this.x, this.y, true);
      if (this.animalWait > 3) { this.animalGhost = 2; this.animalWait = 0; }
    } else this.animalWait = 0;
    if (this.v > 8) this.atLight = false;
    if (this.esperaJog > 0) this.esperaJog -= dt;
    this.honkT -= dt;
    if (this.honkT <= 0) {
      this.honkT = rnd(2.5, 4.5);
      if (player && Game.state === 'playing' && ((this.blocker === player && (this.wait > 2 || (gap < 26 && this.v > 70))) || this.hitT > 0)) {
        const d = Math.hypot(this.x - player.x, this.y - player.y), pan = (this.x - player.x) / 500;
        AudioSys.aiHorn(d, this.horn, pan, this.wait > 6);
        this.honking = this.wait > 6 ? 0.9 : 0.4;
      }
    }
    if (this.honking > 0) this.honking -= dt;
    // tempo de reação de motorista: parado, demora um pouquinho para arrancar quando a frente libera
    if (this.v < 3 && target > 20) { if (this.reacT === -1 || this.reacT === undefined) this.reacT = 0.25 + Math.random() * 0.5; if (this.reacT > 0) { this.reacT -= dt; target = 0; } }
    else if (this.v >= 3) this.reacT = -1;
    this.braking = target < this.v - 5;
    // aceleração com peso: forte no começo e diminuindo perto da velocidade de cruzeiro; na terra e na chuva o pneu segura menos
    const naTerra = this.state === 'edge' ? !this.e.T.asphalt : !!this.dirtTurn;
    if (this.v < target) { const q = this.v / Math.max(40, this.cruise); this.v = Math.min(target, this.v + this.acc * (1 - 0.55 * q * q) * (naTerra ? 0.72 : 1) * (1 - 0.18 * Weather.wet) * dt); this.decS = 0; }
    else {
      // freada progressiva: o pé vai apertando (sem parar seco) e solta no fim, a não ser que precise frear de verdade
      const falta = this.v - target, urg = gap < 1e8 && gap < this.v * 0.45 + 6;
      let dec = this.hitT > 0 ? 600 : urg ? 460 : clamp(falta * 2.4 + 70, 70, 400);
      if (target < 1 && this.v < 30 && !urg) dec = Math.max(45, this.v * 5); // encostando: termina a freada macia
      dec *= naTerra ? 0.8 : 1;
      this.decS = dec > (this.decS || 0) ? lerp(this.decS || 0, dec, 1 - Math.exp(-14 * dt)) : dec;
      if (urg || this.hitT > 0) this.decS = dec;
      this.v = Math.max(target, this.v - this.decS * dt);
    }
    if (this.state === 'edge') {
      this.s += this.v * dt;
      if (this.s >= this.sEnd) { if (this.committed) this.startTurn(); else { this.s = this.sEnd; this.v = 0; } }
    } else {
      this.turn.t += this.v * dt / this.turn.len;
      if (this.turn.t >= 1) this.finishTurn();
    }
    { const vk = Math.exp(-(0.15 + this.v * 0.018) * dt); this.ox *= vk; this.oy *= vk; } // empurrado: volta para a faixa só andando (parado não escorrega de lado)
    if (this.yaw) { this.yaw *= Math.exp(-Math.min(1.8, this.v * 0.03) * dt); if (Math.abs(this.yaw) < 0.002) this.yaw = 0; } // torto da batida: endireita andando
    if (this.evx || this.evy) { // escorregando depois da pancada: para em parede, muro ou outro carro
      const nx = this.x + this.evx * dt * 3, ny = this.y + this.evy * dt * 3;
      let livre = !emParede(nx, ny, this.m.W / 2);
      if (livre) for (const o of Traffic.cars) if (o !== this && Math.hypot(o.x - nx, o.y - ny) < (o.m.W + this.m.W) * 0.62 + 8 && Math.hypot(o.x - nx, o.y - ny) < Math.hypot(o.x - this.x, o.y - this.y)) { livre = false; break; }
      if (livre) { this.ox += this.evx * dt; this.oy += this.evy * dt; const q = Math.exp(-3.6 * dt); this.evx *= q; this.evy *= q; if (Math.abs(this.evx) + Math.abs(this.evy) < 2) this.evx = this.evy = 0; }
      else this.evx = this.evy = 0;
    }
    this.roll += this.v * dt * 0.35;
    // poeira levantada na estrada de terra
    if (this.v > 50 && (this.state === 'edge' ? this.e.T.id === 'dirt' : this.dirtTurn) && chance(dt * 9)) {
      const v = Cam.view;
      if (v && this.x > v.x0 - 60 && this.x < v.x1 + 60 && this.y > v.y0 - 60 && this.y < v.y1 + 60) {
        const c = Math.cos(this.a), s = Math.sin(this.a), L = this.m.L * 0.5;
        Particles.emit('dust', this.x - c * L + rnd(-6, 6), this.y - s * L + rnd(-6, 6), -c * this.v * 0.12, -s * this.v * 0.12, rnd(0.9, 1.7), 8);
      }
    }
    this.pose();
    // marcas de pneu dos carros do trânsito na terra, areia, grama e lama (só perto da tela; somem sozinhas como as do jogador)
    if (this.v > 12 && Settings.quality !== 'baixa') {
      const v = Cam.view;
      if (v && this.x > v.x0 - 120 && this.x < v.x1 + 120 && this.y > v.y0 - 120 && this.y < v.y1 + 120) {
        const c = Math.cos(this.a), s = Math.sin(this.a), L = this.m.L * 0.3, oxw = -s * (this.m.W / 2 - 3), oyw = c * (this.m.W / 2 - 3), T = this.trilha || (this.trilha = [null, null]);
        for (let k = 0; k < 2; k++) {
          const wx = this.x - c * L + (k ? oxw : -oxw), wy = this.y - s * L + (k ? oyw : -oyw), g = groundAt(wx, wy);
          if (!(g === SF.DIRT || g === SF.EARTH || g === SF.SAND || g === SF.FIELD || g === SF.GRASS)) { T[k] = null; continue; }
          const P = T[k]; if (!P) T[k] = [wx, wy]; else if (Math.abs(wx - P[0]) + Math.abs(wy - P[1]) > 8) { Skids.add1(P[0], P[1], wx, wy, 'sulco'); P[0] = wx; P[1] = wy; }
        }
      } else if (this.trilha) this.trilha[0] = this.trilha[1] = null;
    }
    // carroceria como a do jogador: a roda vira aos poucos, o bico abaixa na freada e sobe na arrancada, inclina na curva
    if (dt > 0) {
      this.svS = lerp(this.svS || 0, this.steerVis || 0, 1 - Math.exp(-6 * dt));
      const ac = (this.v - (this.vAnt === undefined ? this.v : this.vAnt)) / dt; this.vAnt = this.v;
      this.pitch = lerp(this.pitch || 0, clamp(ac / 700, -1, 1), 1 - Math.exp(-6 * dt));
      const giro = angDiff(this.aAnt === undefined ? this.a : this.aAnt, this.a) / dt; this.aAnt = this.a;
      this.lean = lerp(this.lean || 0, clamp(-giro * this.v / 1500, -1, 1), 1 - Math.exp(-7 * dt));
    }
  }
  pose() {
    if (this.state === 'edge') {
      const p = this.edgePos(this.s);
      this.x = p[0] + this.ox; this.y = p[1] + this.oy;
      const ang = clamp(Math.atan2(this.offV || 0, Math.max(this.v, 20)), -0.42, 0.42); // bico virado para a faixa nova
      this.a = Math.atan2(this.dy, this.dx) + ang + (this.yaw || 0); // gira um pouco depois de uma batida
      this.steerVis = clamp(ang * 2.2, -0.5, 0.5);
    } else {
      const T = this.turn, p = bez(T.p0, T.c1, T.c2, T.p3, T.t), d = bezD(T.p0, T.c1, T.c2, T.p3, T.t);
      this.x = p[0] + this.ox; this.y = p[1] + this.oy; this.a = Math.atan2(d[1], d[0]);
      this.steerVis = this.turnType === 'right' ? 0.35 : this.turnType === 'straight' ? 0 : -0.35;
    }
  }
  blockCycle() {
    const b = this.blocker;
    if (b instanceof AICar && b.state === 'edge' && this.state === 'edge' && b.e === this.e && b.dir === this.dir) return false; // fila normal, não é ciclo
    let o = this.blocker, k = 0;
    while (o && o !== player && o instanceof AICar && k < 5) { if (o === this) return true; o = o.blocker; k++; }
    return false;
  }
  release() {
    this.alive = false;
    for (const n of [this.to, this.from]) if (n.active) n.active.delete(this);
    if (this.turn && this.turn.node.active) this.turn.node.active.delete(this);
  }
}
function bez(p0, c1, c2, p3, t) {
  const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [a * p0[0] + b * c1[0] + c * c2[0] + d * p3[0], a * p0[1] + b * c1[1] + c * c2[1] + d * p3[1]];
}
function bezD(p0, c1, c2, p3, t) {
  const u = 1 - t;
  return [3 * u * u * (c1[0] - p0[0]) + 6 * u * t * (c2[0] - c1[0]) + 3 * t * t * (p3[0] - c2[0]), 3 * u * u * (c1[1] - p0[1]) + 6 * u * t * (c2[1] - c1[1]) + 3 * t * t * (p3[1] - c2[1])];
}
Traffic.prepare = function () {
  let acc = 0;
  this.cum = World.edges.map((e) => (acc += e.len));
  this.total = acc;
};
Traffic.randomEdge = function () {
  const r = rnd(this.total);
  let lo = 0, hi = this.cum.length - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (this.cum[mid] < r) lo = mid + 1; else hi = mid; }
  return World.edges[lo];
};
/* ---------- trânsito só em volta da tela (estilo jogo de mundo aberto) ----------
   Carro nasce logo fora da borda da tela e entra andando. Carro que fica fora da tela por alguns
   segundos é apagado. Fora da tela, quem ainda existe é calculado 4x menos vezes. Se um trecho já
   está cheio (engarrafamento), não chega carro novo ali. */
const TR_RING = 240;      // faixa em volta da tela onde os carros nascem e existem (pequena)
const TR_GONE = 7;        // segundos fora da tela até o carro sumir (0.2.0: era 2,5 e o carro sumia antes de dar para alcançar)
const TR_EMBORA = 520;    // indo embora, só some depois de passar disso da beira da tela (era logo na beira)
const TR_FICA = 950;      // longe disso da tela o carro some de qualquer jeito
const TR_SLOW = 1 / 30;   // passo do cálculo fora da tela (30 vezes por segundo, em vez de 120)
// quantos carros cabem na faixa (mesma sensação de rua movimentada na tela)
function trafficTarget(view) {
  const dens = altaQ() ? 2.4 : Settings.quality === 'baixa' ? 1.6 : 2; // carros por milhão de unidades²
  const area = (view.x1 - view.x0 + TR_RING * 2) * (view.y1 - view.y0 + TR_RING * 2) / 1e6;
  const k = Cam && Cam.x !== undefined ? ruralFactor(Cam.x, Cam.y) : 1;
  const mov = trafficRush().k; // de dia e no pico cabem mais carros; de madrugada, poucos
  return clamp(Math.round(dens * area * Math.min(1.35, mov) * k), k < 0.7 ? 1 : 2, mov > 1.3 ? 11 : 9);
}
function trInView(c, v, m) { return c.x > v.x0 - m && c.x < v.x1 + m && c.y > v.y0 - m && c.y < v.y1 + m; }
// ruas que passam perto da tela
Traffic.nearEdges = [];
Traffic.scanEdges = function (v) {
  const x0 = v.x0 - TR_RING, y0 = v.y0 - TR_RING, x1 = v.x1 + TR_RING, y1 = v.y1 + TR_RING, L = this.nearEdges;
  L.length = 0; this.nearMax = 0;
  for (const e of World.edges) {
    if (e.closed) continue;
    const ex0 = Math.min(e.a.x, e.b.x), ex1 = Math.max(e.a.x, e.b.x), ey0 = Math.min(e.a.y, e.b.y), ey1 = Math.max(e.a.y, e.b.y);
    if (ex1 < x0 || ex0 > x1 || ey1 < y0 || ey0 > y1) continue;
    L.push(e); if (e.len > this.nearMax) this.nearMax = e.len;
  }
};
// tenta pôr um carro na faixa em volta da tela (ou na tela também, quando ninguém está vendo ainda)
Traffic.spawnRing = function (v, inside) {
  const L = this.nearEdges; if (!L.length) return null;
  const fast = player && Game.state === 'playing' && player.speed > 140;
  for (let t = 0; t < 30; t++) {
    const e = L[(Math.random() * L.length) | 0];
    if (rnd(this.nearMax) > e.len) continue; // rua comprida recebe mais carro
    if (e.closed) continue;
    const dir = chance(0.5) ? 1 : -1;
    const sStart = dir > 0 ? e.clearA : e.clearB, sEnd = e.len - (dir > 0 ? e.clearB : e.clearA);
    if (sEnd - sStart < 80) continue;
    const s = rnd(sStart + 20, sEnd - 20);
    const fx = dir > 0 ? e.a : e.b, dx = e.dx * dir, dy = e.dy * dir;
    const lane = e.T.lanes.length > 1 ? (chance(0.5) ? 1 : 0) : 0, off = e.T.lanes[lane];
    const x = fx.x + dx * s - dy * off, y = fx.y + dy * s + dx * off;
    if (x < v.x0 - TR_RING || x > v.x1 + TR_RING || y < v.y0 - TR_RING || y > v.y1 + TR_RING) continue;
    if (!inside && x > v.x0 - 70 && x < v.x1 + 70 && y > v.y0 - 70 && y < v.y1 + 70) continue; // nunca aparece do nada na tela
    // correndo: carro novo nasce na frente, não atrás
    if (fast && (x - player.x) * player.vx + (y - player.y) * player.vy < 0 && chance(0.8)) continue;
    // de preferência já vindo em direção à tela (senão ele vai embora antes de alguém ver)
    if (!inside && (((v.x0 + v.x1) / 2 - x) * dx + ((v.y0 + v.y1) / 2 - y) * dy) < 0) continue; // nunca nasce indo embora
    // trecho cheio (engarrafamento): não manda mais carro pra lá
    let ok = true, perto = 0;
    for (const o of this.cars) { const ax = Math.abs(o.x - x), ay = Math.abs(o.y - y); if (ax < 90 && ay < 90) { ok = false; break; } if (ax < 260 && ay < 260 && ++perto >= 2) { ok = false; break; } }
    if (player && Math.abs(player.x - x) < 120 && Math.abs(player.y - y) < 120) ok = false;
    if (!ok) continue;
    if ((e.T.id === 'dirt' || e.T.id === 'road') && !chance(0.3)) continue; // estradas da roça recebem bem menos
    const car = new AICar(e, dir, s, lane, trafficModelFor(e));
    if (!car.allowed(e)) { car.release(); continue; }
    car.hideT = 0; car.simT = 0; // (off = faixa e acc = aceleração do carro: não mexer)
    this.cars.push(car);
    return car;
  }
  return null;
};
Traffic.fill = function (cx, cy) {
  const fica = this.cars.filter((c) => c.ze); // o caminhão do Seu Zé continua (não é trânsito comum)
  for (const c of this.cars) if (!c.ze) c.release();
  this.cars.length = 0; this.cars.push(...fica);
  for (const n of World.nodes) n.res = null;
  // ainda não tem nada na tela: pode pôr carro em qualquer lugar perto
  const v = Cam.view && Cam.view.x1 > Cam.view.x0 ? Cam.view : { x0: cx - 700, y0: cy - 400, x1: cx + 700, y1: cy + 400 };
  const w = (v.x1 - v.x0) / 2, h = (v.y1 - v.y0) / 2, vv = { x0: cx - w, y0: cy - h, x1: cx + w, y1: cy + h };
  this.scanEdges(vv);
  const mx = typeof Cheats !== 'undefined' && Cheats.semCarros ? 0 : trafficTarget(vv); // trapaça Ruas vazias
  for (let i = 0; i < mx * 3 && this.cars.length < mx; i++) this.spawnRing(vv, true);
  this.timer = 0;
};
Traffic.update = function (dt, now, cx, cy, view) {
  const v = view && view.x1 > view.x0 ? view : Cam.view;
  // na tela (e logo antes de entrar): cálculo completo; fora: 4x menos vezes
  for (const c of this.cars) {
    if (trInView(c, v, 160)) { if (c.simT) { c.update(c.simT + dt, now); c.simT = 0; } else c.update(dt, now); c.hideT = 0; }
    else { c.simT = (c.simT || 0) + dt; if (c.simT >= TR_SLOW) { c.update(c.simT, now); c.simT = 0; } if (!trInView(c, v, 40)) c.hideT = (c.hideT || 0) + dt; }
  }
  // vigia anti-travamento: carro parado tempo demais sem ser por sinal vermelho nem pelo jogador
  for (const c of this.cars) {
    if (c.wait < 13) continue;
    let o = c, light = false, k = 0;
    while (o && k < 10) { if (o === player) { light = true; break; } if (o.atLight) { light = true; break; } o = o.blocker instanceof AICar ? o.blocker : null; k++; }
    if (light) continue;
    if (!trInView(c, v, 60) && !c.ze) { c.release(); c.dead = true; continue; }
    c.ghost = 2; c.animalGhost = 2; c.wait = 0;
  }
  // some: saiu da tela indo embora, ficou fora da tela uns segundos ou saiu da área onde os carros nascem
  const mx0 = (v.x0 + v.x1) / 2, my0 = (v.y0 + v.y1) / 2;
  for (const c of this.cars) {
    if (c.dead || c.ze) continue;
    const longe = !trInView(c, v, TR_EMBORA), indoEmbora = longe && (c.x - mx0) * Math.cos(c.a) + (c.y - my0) * Math.sin(c.a) > 0;
    if (indoEmbora || c.hideT > TR_GONE || !trInView(c, v, TR_FICA)) { c.release(); c.dead = true; }
  }
  if (this.cars.some((c) => c.dead)) this.cars = this.cars.filter((c) => !c.dead);
  this.timer -= dt;
  if (this.timer <= 0) {
    this.timer = 0.25;
    this.scanEdges(v);
    const mx = trafficTarget(v);
    // poucos na tela de cada vez: com a tela já movimentada, não manda mais
    let vis = 0; for (const c of this.cars) if (!c.ze && trInView(c, v, 0)) vis++;
    const visMax = Settings.quality === 'baixa' ? 3 : altaQ() ? 5 : 4;
    let n = 0;
    let naFaixa = 0; for (const c of this.cars) if (!c.ze && trInView(c, v, TR_RING + 30)) naFaixa++; // quem já saiu para longe não ocupa lugar
    while (!(typeof Cheats !== 'undefined' && Cheats.semCarros) && naFaixa < mx && this.cars.length < mx + 4 && vis < visMax && n++ < 2) if (this.spawnRing(v, false)) naFaixa++; else break;
    // menos carros fora do pico: tira um por vez, dos que estão fora da tela
    if (this.cars.length > mx + 4 || (naFaixa > mx && this.cars.length > mx)) {
      let far = -1, fd = 0;
      this.cars.forEach((c, i) => { if (c.ze || trInView(c, v, 80)) return; const d = Math.hypot(c.x - cx, c.y - cy); if (d > fd) { fd = d; far = i; } });
      if (far >= 0) { this.cars[far].release(); this.cars.splice(far, 1); }
    }
  }
};

/* ============================ ANIMAIS ============================ */
// aproxima um valor do alvo com limite de subida e de descida (aceleração e freada suaves)
// aparência de cada pedestre (0.2.0): homem ou mulher, altura, cabelo, roupa e mochila
const ROUPA_COR = ['#e63946', '#3a86ff', '#2a9d8f', '#f1f1f1', '#22223b', '#ff7f11', '#8338ec', '#2bb24c', '#b5838d', '#14213d', '#d62828', '#f4a261', '#6d597a', '#ffd6a5', '#90be6d', '#577590', '#e9c46a', '#264653', '#ef476f', '#118ab2'];
function vistePessoa(a, mulher) {
  const R = () => Math.random();
  a.mulher = mulher;
  a.esc = (0.91 + R() * 0.16) * (mulher ? 0.95 : 1); // altura/porte dentro do normal
  a.cabelo = mulher ? pick(['longo', 'longo', 'rabo', 'coque', 'black', 'curto', 'longo']) : pick(['curto', 'curto', 'raspado', 'bone', 'careca', 'black', 'curto']);
  if (R() < 0.12) a.hair = pick(['#9a9a96', '#cfcfca']); // grisalho
  if (mulher && R() < 0.2) a.hair = pick(['#8a3a1a', '#d8b060', '#5a2a14']);
  a.roupa = mulher ? pick(['lisa', 'lisa', 'vestido', 'vestido', 'listrada', 'jaqueta', 'regata']) : pick(['lisa', 'lisa', 'listrada', 'jaqueta', 'regata', 'time']);
  a.col = pick(ROUPA_COR); a.col2 = pick(ROUPA_COR); a.bone = pick(ROUPA_COR);
  a.mochila = R() < 0.18 ? pick(['#1d1d1f', '#2b3a55', '#7a2a2a', '#3a5a3a', '#c8a040']) : null;
}
// roupa vista de cima (camiseta, listrada, jaqueta aberta, regata, vestido, camisa de time)
function roupaPessoa(ctx, an) {
  const R = an.roupa || 'lisa';
  if (R === 'vestido') { ctx.fillStyle = an.col; ctx.beginPath(); ctx.ellipse(-0.3, 0, 3.4, 4.6, 0, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.beginPath(); ctx.ellipse(-1.2, 0, 2.2, 3.8, 0, 0, TAU); ctx.fill(); return; }
  ctx.fillStyle = R === 'time' ? '#f7d000' : an.col; ctx.beginPath(); ctx.ellipse(0, 0, 2.6, 4.4, 0, 0, TAU); ctx.fill();
  if (R === 'time') { ctx.fillStyle = '#1f9a48'; ctx.fillRect(-2.2, -0.6, 4.4, 1.2); }
  else if (R === 'listrada') { ctx.fillStyle = an.col2; for (const y of [-3, -1, 1, 3]) ctx.fillRect(-2.2, y - 0.45, 4.4, 0.9); }
  else if (R === 'jaqueta') { ctx.fillStyle = an.col2; ctx.beginPath(); ctx.ellipse(0, -2.2, 2.6, 2.3, 0, Math.PI, TAU); ctx.ellipse(0, 2.2, 2.6, 2.3, 0, 0, Math.PI); ctx.fill(); }
  else if (R === 'regata') { ctx.fillStyle = an.skin; ctx.beginPath(); ctx.arc(0, -3.9, 1, 0, TAU); ctx.arc(0, 3.9, 1, 0, TAU); ctx.fill(); }
}
// cabelo visto de cima (curto, raspado, boné, careca, black, longo, rabo de cavalo, coque)
function cabeloPessoa(ctx, an) {
  const C = an.cabelo || 'curto';
  ctx.fillStyle = an.hair;
  switch (C) {
    case 'careca': ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.arc(0.1, -0.6, 0.8, 0, TAU); ctx.fill(); return;
    case 'raspado': ctx.globalAlpha *= 0.55; ctx.beginPath(); ctx.arc(0.2, 0, 2.2, Math.PI * 0.45, Math.PI * 1.55); ctx.fill(); ctx.globalAlpha /= 0.55; return;
    case 'bone': ctx.fillStyle = an.bone || '#22223b'; ctx.beginPath(); ctx.arc(0.3, 0, 2.35, 0, TAU); ctx.fill(); ctx.beginPath(); rrect(ctx, 1.6, -1.6, 2.4, 3.2, 1); ctx.fill(); return;
    case 'black': ctx.beginPath(); ctx.arc(-0.1, 0, 2.9, Math.PI * 0.35, Math.PI * 1.65); ctx.fill(); return;
    case 'longo': ctx.beginPath(); ctx.arc(0, 0, 2.35, Math.PI * 0.45, Math.PI * 1.55); ctx.ellipse(-2.3, 0, 1.9, 2.5, 0, 0, TAU); ctx.fill(); return;
    case 'rabo': ctx.beginPath(); ctx.arc(0, 0, 2.3, Math.PI * 0.5, Math.PI * 1.5); ctx.ellipse(-3, 0, 1.4, 0.9, 0, 0, TAU); ctx.fill(); return;
    case 'coque': ctx.beginPath(); ctx.arc(0, 0, 2.3, Math.PI * 0.5, Math.PI * 1.5); ctx.arc(-2.2, 0, 1.25, 0, TAU); ctx.fill(); return;
    default: ctx.beginPath(); ctx.arc(0, 0, 2.3, Math.PI * 0.5, Math.PI * 1.5); ctx.fill();
  }
}
// pedestre decide o que fazer: andar pela calçada num sentido (como quem vai a algum lugar), parar olhando o celular
// ou conversar com quem está parado do lado
function pessoaDecide(a) {
  const R = a.rect, w = R[2] - R[0], h = R[3] - R[1], r = Math.random();
  if (r < 0.62) {
    a.state = 'walk'; a.t = 14;
    if (Math.max(w, h) > Math.min(w, h) * 2.5) { // faixa comprida (calçada): segue no mesmo sentido, às vezes volta
      if (!a.sentido || Math.random() < 0.18) a.sentido = Math.random() < 0.5 ? -1 : 1;
      const longX = w > h, cur = longX ? a.x : a.y, lo = longX ? R[0] : R[1], hi = longX ? R[2] : R[3];
      let alvo = cur + a.sentido * (70 + Math.random() * 220);
      if (alvo < lo + 4 || alvo > hi - 4) { a.sentido = -a.sentido; alvo = cur + a.sentido * (70 + Math.random() * 220); }
      alvo = clamp(alvo, lo + 2, hi - 2);
      const meio = longX ? (R[1] + R[3]) / 2 : (R[0] + R[2]) / 2, larg = (longX ? h : w) * 0.3, lat = meio + (Math.random() - 0.5) * larg;
      a.tx = longX ? alvo : lat; a.ty = longX ? lat : alvo;
    } else { a.tx = R[0] + Math.random() * w; a.ty = R[1] + Math.random() * h; }
    return;
  }
  a.state = 'idle'; a.t = 2 + Math.random() * 5;
  if (a.dance) return;
  // alguém parado perto: param para conversar, um de frente para o outro
  for (const o of Animals.list) {
    if (o === a || o.type !== 'person' || o.oculto || o.morto || o.state !== 'idle' || o.v > 1) continue;
    const dx = o.x - a.x, dy = o.y - a.y; if (Math.abs(dx) > 20 || Math.abs(dy) > 20) continue;
    a.a = Math.atan2(dy, dx); o.a = a.a + Math.PI; a.acao = o.acao = 'conversa'; a.t = o.t = 5 + Math.random() * 6; return;
  }
  if (Math.random() < 0.35) { a.acao = 'celular'; a.t = 3 + Math.random() * 6; }
}
// desvia de parede, muro e de outra pessoa na frente (contorna em vez de atravessar)
function pessoaDesvia(a, ta) {
  const livre = (ang) => { const px = a.x + Math.cos(ang) * 8, py = a.y + Math.sin(ang) * 8; return !emParede(px, py, a.r); };
  if (!livre(ta)) { for (const d of [0.6, -0.6, 1.2, -1.2, 1.9, -1.9]) if (livre(ta + d)) return ta + d; a.state = 'idle'; a.t = 0.5 + Math.random(); return ta + Math.PI; }
  for (const o of Animals.list) { // outra pessoa logo à frente: passa do lado
    if (o === a || o.type !== 'person' || o.oculto || o.morto) continue;
    const dx = o.x - a.x, dy = o.y - a.y; if (Math.abs(dx) > 11 || Math.abs(dy) > 11) continue;
    const f = dx * Math.cos(ta) + dy * Math.sin(ta), l = -dx * Math.sin(ta) + dy * Math.cos(ta);
    if (f > 0 && f < 11 && Math.abs(l) < 5) return ta + (l > 0 ? -0.5 : 0.5);
  }
  return ta;
}
function aproxima(v, alvo, sobe, desce) { return v < alvo ? Math.min(alvo, v + sobe) : Math.max(alvo, v - desce); }
// quanto a pessoa/bicho está andando (0 parado, 1 no passo normal, mais que 1 correndo): mexe pernas, braços e a sombra igual
function passoK(an) { return an.v > 0.3 ? clamp(an.v / ((an.P && an.P.walk) || 20), 0, 1.15) : 0; }
// quanto está correndo (0 andando, 1 correndo de verdade): passada mais comprida e braços dobrados puxando junto do corpo
function correK(an) { return an.v > 0.3 ? clamp((an.v / ((an.P && an.P.walk) || 20) - 1.25) / 1.1, 0, 1) : 0; }
// balanço das pernas e braços (o mesmo no desenho e na sombra)
function passada(an) { const pk = passoK(an); return pk > 0.04 ? Math.sin(an.phase) * Math.min(1, pk) * (1 + correK(an) * 0.75) : 0; }
const _qp = [];
function emParede(x, y, r) {
  colGrid.query(x - r, y - r, x + r, y + r, _qp);
  for (const c of _qp) if (c.t === 0 && (c.tag === 'bld' || c.tag === 'wall') && c.x1 > x - r && c.x0 < x + r && c.y1 > y - r && c.y0 < y + r) return true;
  return false;
}
const Animals = { list: [], soundT: 3 };
const ANIMAL = {
  cow: { r: 9, walk: 12, flee: 55, scare: 110 },
  horse: { r: 8, walk: 22, flee: 95, scare: 130 },
  chicken: { r: 2.5, walk: 16, flee: 70, scare: 90 },
  dog: { r: 4.5, walk: 38, flee: 120, scare: 120 },
  capybara: { r: 5, walk: 9, flee: 40, scare: 70 },
  owl: { r: 2.5, walk: 0, flee: 0, scare: 0 },
  person: { r: 4, walk: 20, flee: 85, scare: 95 },
};
class Animal {
  constructor(type, rect) {
    this.type = type; this.rect = rect; this.P = ANIMAL[type]; this.r = this.P.r;
    this.x = rnd(rect[0], rect[2]); this.y = rnd(rect[1], rect[3]);
    if (type === 'owl') {
      const side = rndi(0, 3);
      if (side === 0) this.y = rect[1]; else if (side === 1) this.y = rect[3]; else if (side === 2) this.x = rect[0]; else this.x = rect[2];
    }
    this.a = rnd(TAU); this.state = 'idle'; this.t = rnd(0, 3); this.tx = this.x; this.ty = this.y;
    this.phase = rnd(TAU); this.seed = rnd(); this.v = 0; this.onRoad = false; this.blinkT = rnd(2, 6);
    if (type === 'person') {
      this.col = chance(0.15) ? '#f7d000' : pick(['#e63946', '#3a86ff', '#2a9d8f', '#f1f1f1', '#22223b', '#ff7f11', '#8338ec', '#2bb24c', '#b5838d', '#14213d', '#d62828']);
      this.skin = pick(['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#5a3a22', '#ffdbac']);
      this.hair = pick(['#1a1410', '#2a1a10', '#4a2e1a', '#8a6a3a', '#d8c08a', '#1a1410']);
      this.pants = pick(['#2b3a55', '#1d1d1f', '#5a4a3a', '#3a5a7a', '#3b5b8a', '#c8b89a', '#4a4a50', '#6a3a2a']);
      vistePessoa(this, Math.random() < 0.5); // (sorteio à parte: não muda onde os bichos e pedestres nascem)
    }
    this.col = this.col || (type === 'cow' ? pick(['#ece7dc', '#ece7dc', '#8a5a3a', '#2a2420']) : type === 'horse' ? pick(['#6a4026', '#3a2618', '#d8cfc0', '#8a5a34']) : type === 'chicken' ? pick(['#f2efe6', '#b56a2a', '#3a2a1e']) : type === 'dog' ? pick(['#c98a3a', '#c98a3a', '#2a2420', '#e8e0d0', '#7a5a3a']) : '#7a5a3c');
  }
  scare(px, py, hard) {
    if (this.type === 'owl' || this.morto) return;
    // cachorro não late mais (pedido do dono: o latido somava com outros sons e chiava)
    if (this.cruza) { this.cruzaV = 1; return; } // atravessando: apressa o passo e termina de atravessar
    this.state = 'flee'; this.t = hard ? 2.2 : 1.6;
    let a = Math.atan2(this.y - py, this.x - px) + rnd(-0.5, 0.5);
    // pessoa foge para o lado, saindo do caminho do carro (e não correndo na frente dele)
    if (this.type === 'person' && player && px === player.x && player.speed > 30) {
      const vx = player.vx / player.speed, vy = player.vy / player.speed, lado = Math.sign((this.x - px) * -vy + (this.y - py) * vx) || 1;
      a = Math.atan2(vx * lado, -vy * lado) + rnd(-0.3, 0.3);
    }
    this.tx = clamp(this.x + Math.cos(a) * 160, this.rect[0], this.rect[2]);
    this.ty = clamp(this.y + Math.sin(a) * 160, this.rect[1], this.rect[3]);
  }
  // atravessar a rua (como gente de verdade): para na beira, olha para os dois lados, atravessa e fica do outro lado
  vaiCruzar() {
    const w = this.rect[2] - this.rect[0], h = this.rect[3] - this.rect[1];
    if (Math.min(w, h) > 30) return false; // só quem anda numa calçada (faixa estreita)
    const ne = nearestEdge(this.x, this.y); if (!ne) return false;
    const e = ne.e; if (!e.T.asphalt || !e.T.sw || e.bridge || e.T.id === 'highway') return false;
    const cy = e.h ? e.a.y : e.a.x, eu = e.h ? this.y : this.x, lado = Math.sign(eu - cy) || 1;
    if (Math.abs(eu - cy) < e.hw) return false;
    const R = this.rect, M = e.h ? [R[0], 2 * cy - R[3], R[2], 2 * cy - R[1]] : [2 * cy - R[2], R[1], 2 * cy - R[0], R[3]];
    // só quem está na calçada desta rua (faixa comprida ao longo dela, colada no asfalto)
    const ao = e.h ? [R[1], R[3]] : [R[0], R[2]], dist0 = Math.min(Math.abs(ao[0] - cy), Math.abs(ao[1] - cy));
    if ((e.h ? R[2] - R[0] : R[3] - R[1]) < 60 || dist0 < e.hw - 2 || dist0 > e.hw + (e.T.sw || 0) + 4) return false;
    // do outro lado tem que ter calçada livre (nada de parede no caminho)
    for (const k of [0.1, 0.5, 0.9]) { const px = e.h ? M[0] + (M[2] - M[0]) * k : (M[0] + M[2]) / 2, py = e.h ? (M[1] + M[3]) / 2 : M[1] + (M[3] - M[1]) * k; if (emParede(px, py, 4)) return false; const g = groundAt(px, py); if (g !== SF.SIDEWALK && g !== SF.PAVED) return false; }
    const bx = e.h ? this.x : cy + lado * (e.hw + 3), by = e.h ? cy + lado * (e.hw + 3) : this.y; // beira da calçada
    const fx = e.h ? this.x : cy - lado * (e.hw + 8), fy = e.h ? cy - lado * (e.hw + 8) : this.y; // outro lado
    if (emParede(fx, fy, 4) || emParede(bx, by, 4)) return false;
    this.cruza = { fase: 0, bx, by, fx, fy, M, e, h: e.h, olhaT: 0, espera: 0 }; this.cruzaV = 0; this.state = 'walk'; this.t = 30;
    return true;
  }
  cruzaPasso(dt) {
    const C = this.cruza; if (!C) return false;
    const vai = (tx, ty, spd) => { const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy); if (d < 2) { this.v = Math.max(0, this.v - spd * 6 * dt); return true; } this.a += clamp(angDiff(this.a, Math.atan2(dy, dx)), -6 * dt, 6 * dt); this.v = aproxima(this.v, Math.min(spd, d * 3 + 6), spd * 4 * dt, spd * 6 * dt); const k = Math.min(d, this.v * dt) / d; this.x += dx * k; this.y += dy * k; return false; };
    if (C.fase === 0) { if (vai(C.bx, C.by, this.P.walk)) { C.fase = 1; C.olhaT = 0; } }
    else if (C.fase === 1) {
      // olha para um lado e para o outro; só vai quando não vem carro perto
      this.v = Math.max(0, this.v - this.P.walk * 6 * dt); C.olhaT += dt; C.espera += dt;
      const ang = (C.h ? 0 : Math.PI / 2) + (Math.floor(C.olhaT / 0.7) % 2 ? Math.PI : 0); this.a += clamp(angDiff(this.a, ang), -5 * dt, 5 * dt);
      const vem = (o, v) => { const dl = C.h ? Math.abs(o.x - this.x) : Math.abs(o.y - this.y), dc = C.h ? Math.abs(o.y - C.by) : Math.abs(o.x - C.bx); return dc < C.e.hw + 20 && dl < 70 + v * 1.6; };
      let livre = !(player && vem(player, player.speed));
      for (const c of Traffic.cars) if (livre && vem(c, c.v || 0)) livre = false;
      if (livre && C.olhaT > 1.2) C.fase = 2;
      else if (C.espera > 14) { this.cruza = null; this.state = 'idle'; this.t = rnd(1, 3); } // desistiu
    } else if (C.fase === 2) {
      if (vai(C.fx, C.fy, this.cruzaV ? this.P.flee * 0.8 : this.P.walk * 1.35)) { this.rect = C.M; this.cruza = null; this.cruzaV = 0; this.state = 'idle'; this.t = rnd(1, 4); }
    }
    const g = groundAt(this.x, this.y); this.onRoad = g === SF.ROAD || g === SF.DIRT || g === SF.BRIDGE;
    return true;
  }
  update(dt) {
    if (this.morto) return; // atropelado: o corpo fica parado (Atropelo cuida)
    this.phase += dt * (this.v > 0.5 ? 6 + this.v * 0.12 : 1.5); // o passo acompanha a velocidade (acelerando, as pernas vão mais rápido)
    if (this.type === 'owl') { this.blinkT -= dt; if (this.blinkT < -0.15) this.blinkT = rnd(2, 6); return; }
    if (player && Game.state === 'playing') {
      const d = Math.hypot(player.x - this.x, player.y - this.y);
      const sp = player.speed;
      if (d < this.P.scare && sp > 50 && this.state !== 'flee') { this.scare(player.x, player.y, false); if (this.type === 'person' && sp > 110 && d < 53.6 && chance(0.6)) PedVoz.fala(this, 'susto'); }
      if (d < 260 && AudioSys.hornOn && this.state !== 'flee') { this.scare(player.x, player.y, false); if (this.type === 'person' && d < 112.8 && chance(0.5)) PedVoz.fala(this, 'buzina'); }
      if (this.type === 'person' && d < 62 && sp > 30 && player.surface === SF.SIDEWALK) PedVoz.fala(this, 'calcada'); // distâncias 6% e depois mais 40% menores (pedido do dono)
    }
    this.t -= dt;
    if (this.type === 'person' && this.state !== 'flee' && !this.cruza) { // carro do trânsito vindo rente: sai da frente
      this.olhaT = (this.olhaT || 0) - dt;
      if (this.olhaT <= 0) { this.olhaT = 0.3; for (const c of Traffic.cars) if (c.v > 25 && Math.abs(c.x - this.x) < 26 && Math.abs(c.y - this.y) < 26) { this.scare(c.x, c.y, false); this.acao = null; break; } }
    }
    if (this.acao === 'conversa' && Game.state === 'playing' && Math.random() < dt * 0.9) { const d = Math.hypot(this.x - Cam.x, this.y - Cam.y); if (d < 230) AudioSys.papo(clamp(1 - d / 230, 0.1, 1)); } // conversa baixinha de quem está batendo papo
    if (this.type === 'person' && this.cruzaPasso(dt)) return;
    if (this.state === 'idle' || this.state === 'graze') {
      if (this.v > 0) { // freia aos poucos (o último passo ainda leva para frente)
        this.v = Math.max(0, this.v - this.P.walk * 5 * dt);
        const ox = this.x, oy = this.y; this.x = clamp(this.x + Math.cos(this.a) * this.v * dt, this.rect[0], this.rect[2]); this.y = clamp(this.y + Math.sin(this.a) * this.v * dt, this.rect[1], this.rect[3]);
        if (emParede(this.x, this.y, this.r) && !emParede(ox, oy, this.r)) { this.x = ox; this.y = oy; this.v = 0; }
      }
      // parado: acompanha com o olhar o carro que passa perto
      if (this.type === 'person' && player && player.speed > 25 && Math.abs(player.x - this.x) < 140 && Math.abs(player.y - this.y) < 140) this.a += clamp(angDiff(this.a, Math.atan2(player.y - this.y, player.x - this.x)), -3 * dt, 3 * dt);
      if (this.t <= 0 && this.type === 'person' && !this.dance && chance(0.14) && this.vaiCruzar()) return;
      if (this.t <= 0 && this.type === 'person') { this.acao = null; pessoaDecide(this); }
      else if (this.t <= 0) {
        if (chance(0.55)) { this.state = 'walk'; this.tx = rnd(this.rect[0], this.rect[2]); this.ty = rnd(this.rect[1], this.rect[3]); this.t = 8; }
        else { this.state = (this.type === 'cow' || this.type === 'horse' || this.type === 'chicken' || this.type === 'capybara') && chance(0.6) ? 'graze' : 'idle'; this.t = rnd(2, 6); }
      }
    } else {
      const spd = this.state === 'flee' ? this.P.flee : this.P.walk;
      const dx = this.tx - this.x, dy = this.ty - this.y, d = Math.hypot(dx, dy);
      if (d < 4 || this.t <= 0) { this.state = 'idle'; this.t = rnd(1, 4); }
      else {
        let ta = Math.atan2(dy, dx);
        if (this.type === 'person') ta = pessoaDesvia(this, ta);
        const err = angDiff(this.a, ta), fuga = this.state === 'flee';
        this.a += clamp(err, -(fuga ? 7 : 4) * dt, (fuga ? 7 : 4) * dt);
        // ganha velocidade aos poucos (no susto, arranca rápido), diminui chegando e anda mais devagar enquanto vira
        const alvo = Math.min(spd, d * 2.2 + 5) * (0.5 + 0.5 * Math.max(0, Math.cos(err)));
        this.v = aproxima(this.v, alvo, (fuga ? this.P.flee * 4 : this.P.walk * 3) * dt, this.P.flee * 5 * dt);
        const ox = this.x, oy = this.y;
        this.x += Math.cos(this.a) * this.v * dt; this.y += Math.sin(this.a) * this.v * dt;
        this.x = clamp(this.x, this.rect[0], this.rect[2]); this.y = clamp(this.y, this.rect[1], this.rect[3]);
        // ninguém atravessa parede de casa, quiosque ou muro (quem já nasceu dentro consegue sair)
        if (emParede(this.x, this.y, this.r) && !emParede(ox, oy, this.r)) { this.x = ox; this.y = oy; this.state = 'idle'; this.t = rnd(0.5, 2); this.v = 0; }
      }
    }
    const g = groundAt(this.x, this.y);
    this.onRoad = g === SF.ROAD || g === SF.DIRT || g === SF.BRIDGE;
  }
}
Animals.build = function () {
  RNG = mulberry32(777);
  this.list.length = 0;
  // 35% menos pedestres (os boleiros da pelada são à parte)
  for (const d of World.animalsDef) for (let i = 0, n = d.type === 'person' ? Math.round(d.n * 0.65) : d.n; i < n; i++) { const a = new Animal(d.type, d.rect); if (d.look) Object.assign(a, d.look); this.list.push(a); }
};
// só mexe quem está na tela ou bem perto dela (o resto fica parado, ninguém vê)
function nearView(x, y, m) { const v = Cam.view; return v && v.x1 > v.x0 ? x > v.x0 - m && x < v.x1 + m && y > v.y0 - m && y < v.y1 + m : Math.abs(x - Cam.x) < 1200 && Math.abs(y - Cam.y) < 900; }
Animals.update = function (dt, cx, cy) {
  // gente na rua conforme a hora (de dia mais, de madrugada pouca); só some ou aparece fora da tela
  const dens = Dia.pedestres();
  for (const a of this.list) {
    if (a.type === 'person' && !a.morto) { if (a.pk === undefined) a.pk = Math.random(); if (!nearView(a.x, a.y, 260)) a.oculto = a.pk > dens; }
    if (!a.oculto && nearView(a.x, a.y, 220)) a.update(dt);
  }
  for (const s of World.sparkers) if (Game.time < s.until && nearView(s.x, s.y, 60)) for (let i = 0; i < 2; i++) Particles.emit('spark', s.x, s.y, rnd(-160, 160), rnd(-160, 160), rnd(0.2, 0.5), 2);
  for (const g of World.geysers) if (Game.time < g.until && nearView(g.x, g.y, 60) && chance(0.7)) Particles.emit('water', g.x + rnd(-2, 2), g.y + rnd(-2, 2), rnd(-70, 70), rnd(-70, 70), rnd(0.5, 1.1), 2);
  for (const g of World.grills) if (g.down === undefined && nearView(g.x, g.y, 80) && chance(dt * 6)) Particles.emit('smoke', g.x + rnd(-4, 4), g.y + rnd(-3, 3), rnd(-6, 6), rnd(-14, -4), rnd(1.2, 2.2), 4);
  this.soundT -= dt;
  if (this.soundT <= 0 && Game.state === 'playing') {
    const rk = regionKeyAt(cx, cy), R = REGIONS[rk];
    this.soundT = R.rural > 0.5 ? rnd(5, 10) : rnd(4, 8);
    if (Ambiente.sorteia(rk, R, cx, cy)) return; // som gravado do lugar (bichos, carros, gente); sintetizado enquanto não carrega
    const r = rnd();
    // (0.2.0) sem mugido nem coruja inventados: bicho só faz barulho pelo Ambiente, quando existe um perto; à noite, sapo na beira do rio
    if ((rk === 'rio' || R.rural > 0.6) && Dia.noite > 0.5 && r < 0.4) AudioSys.frog();
    else { if (r < 0.5) { /* sem sirene */ } else if (r < 0.7) AudioSys.aiHorn(rnd(500, 850), pick(Object.keys(HORNS)), rnd(-0.8, 0.8)); }
  }
};
/* ---------- pelada nos campos de várzea ---------- */
const Peladas = { list: [] };
Peladas.build = function () {
  this.list.length = 0;
  const kits = [['#f7d000', '#f1f1f1'], ['#e63946', '#14213d'], ['#2bb24c', '#f1f1f1'], ['#3a86ff', '#ff7f11']];
  World.pitches.forEach((P, k) => {
    const kit = kits[k % kits.length], pl = [];
    for (let i = 0; i < 10; i++) {
      const team = i % 2, a = new Animal('person', [P.x0, P.y0, P.x1, P.y1]);
      a.col = kit[team]; a.team = team; a.state = 'idle'; a.roupa = 'lisa'; a.mochila = null; a.acao = null; // uniforme do time
      const row = Math.floor(i / 2);
      a.hx = lerp(P.x0 + 14, P.x1 - 14, ((row * 0.37 + team * 0.21) % 1));
      a.hy = team ? lerp(P.cy, P.y1 - 18, (row % 3) / 2.5 + 0.1) : lerp(P.y0 + 18, P.cy, 1 - ((row % 3) / 2.5 + 0.1));
      if (row === 4) { a.hx = P.cx; a.hy = team ? P.y1 - 10 : P.y0 + 10; a.keeper = true; a.col = team ? '#222' : '#9b5de5'; }
      a.x = a.hx; a.y = a.hy; pl.push(a);
    }
    this.list.push({ P, pl, bx: P.cx, by: P.cy, bvx: 0, bvy: 0, cd: 0, cel: 0, score: [0, 0] });
  });
};
Peladas.update = function (dt, cx, cy) {
  for (const G of this.list) {
    const P = G.P;
    if (!nearView(P.cx, P.cy, 300 + Math.max(P.x1 - P.x0, P.y1 - P.y0) / 2)) continue;
    pelada(G, P, dt);
  }
};
// uma pelada de verdade (0.2.0): quem pega a bola conduz com toquinhos para o gol, passa quando chega marcação,
// chuta de perto, o goleiro acompanha e pula na bola, o time sem a bola marca e volta, e todo mundo reage ao gol e ao chute pra fora
function pelada(G, P, dt) {
  G.cd -= dt; if (G.volta > 0) G.volta -= dt;
  const pl = G.pl, dentro = (x, y) => [clamp(x, P.x0 + 2, P.x1 - 2), clamp(y, P.y0 - 4, P.y1 + 4)];
  for (const p of pl) { if (p.chute > 0) p.chute -= dt; }
  // comemoração do gol: quem fez corre junto e pula; quem tomou põe a mão na cabeça e volta devagar
  if (G.cel > 0) {
    G.cel -= dt;
    for (const p of pl) {
      const fez = p.team === G.lastTeam, tx = fez ? G.festaX + Math.cos(p.seed * 9) * 10 : p.hx, ty = fez ? G.festaY + Math.sin(p.seed * 9) * 8 : p.hy;
      corrigeJogador(p, tx, ty, fez ? 62 : 22, dt, G);
      p.dance = fez && Math.hypot(p.x - tx, p.y - ty) < 14;
      if (!fez && !p.reacao) p.reacao = { tipo: 'lamenta', t: Game.time };
    }
    if (G.cel <= 0) { G.bx = P.cx; G.by = P.cy; G.bvx = G.bvy = 0; G.bz = 0; G.bvz = 0; G.volta = 2.6; G.dono = null; for (const p of pl) { p.dance = false; p.reacao = null; } }
    return;
  }
  // bola: rola, freia na grama, quica e bate nos limites do campinho
  G.bx += G.bvx * dt; G.by += G.bvy * dt;
  const fr = Math.exp(-(G.bz > 0 ? 0.25 : 1.15) * dt); G.bvx *= fr; G.bvy *= fr;
  if (G.bz > 0 || G.bvz > 0) { G.bvz -= 420 * dt; G.bz = (G.bz || 0) + G.bvz * dt; if (G.bz < 0) { G.bz = 0; G.bvz = Math.abs(G.bvz) > 40 ? -G.bvz * 0.42 : 0; } }
  G.giro = (G.giro || 0) + Math.hypot(G.bvx, G.bvy) * dt / 2.3;
  if (G.bx < P.x0) { G.bx = P.x0; G.bvx = Math.abs(G.bvx) * 0.6; } else if (G.bx > P.x1) { G.bx = P.x1; G.bvx = -Math.abs(G.bvx) * 0.6; }
  for (const [gy, side] of [[P.gy0, 0], [P.gy1, 1]]) {
    const past = side ? G.by > gy - 6 : G.by < gy + 6; if (!past) continue;
    if (Math.abs(G.bx - P.cx) < 20 && G.bz < 14) { // gol!
      G.lastTeam = side ? 0 : 1; G.score[G.lastTeam]++; G.cel = 3.2; G.dono = null; G.festaX = clamp(G.bx, P.x0 + 20, P.x1 - 20); G.festaY = side ? gy - 30 : gy + 30;
      if (player && Math.hypot(player.x - P.cx, player.y - P.cy) < 600) AudioSys.torcida(clamp(1 - Math.hypot(player.x - P.cx, player.y - P.cy) / 600, 0.2, 1)); // galera gritando gol
    } else { // pra fora / na trave: volta e o time lamenta
      G.by = side ? gy - 6 : gy + 6; G.bvy = -G.bvy * 0.5; G.dono = null;
      if (G.ultimoChute && Game.time - G.ultimoChute.t < 2) for (const p of pl) if (p.team === G.ultimoChute.team && !p.keeper && Math.random() < 0.5) p.reacao = { tipo: 'lamenta', t: Game.time };
    }
  }
  // o carro do jogador chuta a bola e espanta a galera
  if (player) {
    const d = Math.hypot(player.x - G.bx, player.y - G.by);
    if (d < 16 && player.speed > 10 && !(G.bz > 6)) { const a = Math.atan2(G.by - player.y, G.bx - player.x), sp = 120 + player.speed * 0.8; G.bvx = Math.cos(a) * sp; G.bvy = Math.sin(a) * sp; G.bvz = Math.min(160, sp * 0.35); G.dono = null; }
  }
  // bola parada sem ninguém: conta o tempo (passou de 0,8 s, quem está perto domina mesmo sem encostar; nunca fica todo mundo travado em volta)
  G.parada = !G.dono && Math.hypot(G.bvx, G.bvy) < 8 && !(G.bz > 2) && !(G.volta > 0) ? (G.parada || 0) + dt : 0;
  // quem está com a bola (conduzindo)
  let dono = G.dono;
  if (dono && (Math.hypot(dono.x - G.bx, dono.y - G.by) > 12 || G.bz > 3)) dono = G.dono = null;
  // perto da bola de cada time (o que vai nela), olhando onde ela vai estar
  const prevX = G.bx + G.bvx * 0.35, prevY = G.by + G.bvy * 0.35, near = [null, null], nd = [1e9, 1e9];
  for (const p of pl) { if (p.keeper) continue; const d = Math.hypot(p.x - prevX, p.y - prevY); if (d < nd[p.team]) { nd[p.team] = d; near[p.team] = p; } }
  for (const p of pl) {
    const ataca = p.team ? -1 : 1, golY = p.team ? P.gy0 : P.gy1; // time 0 ataca para baixo
    let tx, ty, spd;
    if (G.volta > 0) { tx = p.hx; ty = p.hy; spd = 42; }
    else if (p === dono) { // conduz para o gol, com um zigue-zague leve
      tx = P.cx + Math.sin(Game.time * 0.9 + p.seed * 7) * 30; ty = golY; spd = 48;
    } else if (p.keeper) { // goleiro acompanha a bola na linha e sai um pouco quando ela chega perto
      const minhaLinha = p.team ? P.gy1 : P.gy0, perto = Math.abs(G.by - minhaLinha) < 90;
      tx = clamp(G.bx, P.cx - 18, P.cx + 18); ty = minhaLinha + (p.team ? -1 : 1) * (perto ? 14 : 6); spd = perto ? 60 : 35;
    } else if (p === near[0] || p === near[1]) { // vai na bola (ou dá o bote em quem está com ela)
      tx = prevX; ty = prevY; spd = dono && dono.team !== p.team ? 64 : 60; p.vaiNaBola = true;
    } else { // se posiciona: acompanha o lance, os do time com a bola abrem para receber, os outros marcam
      const comBola = dono && dono.team === p.team;
      tx = p.hx + (G.bx - P.cx) * 0.5; ty = p.hy + (G.by - P.cy) * 0.4 + (comBola ? ataca * 34 : -ataca * 10); spd = comBola ? 44 : 36;
    }
    if (player) { const dx = p.x - player.x, dy = p.y - player.y, d = Math.hypot(dx, dy); if (d < 70) { tx = p.x + dx / d * 60; ty = p.y + dy / d * 60; spd = 85; } }
    if (!(p === near[0] || p === near[1]) || G.volta > 0 || p === dono) p.vaiNaBola = false;
    [tx, ty] = dentro(tx, ty);
    corrigeJogador(p, tx, ty, spd, dt, G);
    // pegar a bola: domina com a bola baixa
    if (!dono && G.cd <= 0 && !(G.volta > 0) && !(G.bz > 3) && Math.hypot(p.x - G.bx, p.y - G.by) < (G.parada > 0.8 ? 12 : 7.5)) {
      if (p.keeper) { goleiroRepoe(G, p, P); continue; }
      dono = G.dono = p; G.bvx *= 0.2; G.bvy *= 0.2; G.decide = 1.2 + Math.random() * 1.8;
    }
    // bote: quem marca chega em quem está com a bola e às vezes rouba (a bola espirra)
    if (dono && p !== dono && p.team !== dono.team && !p.keeper && G.cd <= 0 && Math.hypot(p.x - dono.x, p.y - dono.y) < 8.5) {
      G.cd = 0.7;
      if (Math.random() < 0.4) { const a = Math.atan2(G.by - p.y, G.bx - p.x) + (Math.random() - 0.5); G.bvx = Math.cos(a) * 90; G.bvy = Math.sin(a) * 90; dono = G.dono = null; p.chute = 0.2; }
    }
  }
  // goleiro pula na bola chutada que vem no gol dele
  for (const k of pl) {
    if (!k.keeper) continue;
    const linha = k.team ? P.gy1 : P.gy0, vem = k.team ? G.bvy > 80 : G.bvy < -80;
    if (vem && Math.abs(G.by - linha) < 34 && Math.abs(G.bx - k.x) < 26 && !k.pulou) {
      k.pulou = 0.5; k.reacao = { tipo: 'susto', t: Game.time };
      if (Math.random() < 0.5) { goleiroRepoe(G, k, P); } // pegou!
    }
    if (k.pulou > 0) k.pulou -= dt; else k.pulou = 0;
  }
  // a bola acompanha os pés de quem conduz (toquinhos), e ele decide: passa, chuta ou segue
  if (dono) {
    const fx = dono.x + Math.cos(dono.a) * 4.5, fy = dono.y + Math.sin(dono.a) * 4.5;
    G.bvx = (fx - G.bx) * 9; G.bvy = (fy - G.by) * 9;
    G.decide -= dt;
    const golY = dono.team ? P.gy0 : P.gy1, dGol = Math.abs(golY - dono.y);
    let marcado = false; for (const o of pl) if (o.team !== dono.team && !o.keeper && Math.hypot(o.x - dono.x, o.y - dono.y) < 16) marcado = true;
    if (dGol < 130 && Math.random() < dt * (dGol < 80 ? 6 : 2.5)) chuta(G, dono, P.cx + (Math.random() - 0.5) * 30, golY, 210 + Math.random() * 60, true);
    else if ((marcado && Math.random() < dt * 1.8) || G.decide <= 0) {
      const ataca = dono.team ? -1 : 1, livres = pl.filter((m) => m.team === dono.team && m !== dono && !m.keeper);
      let melhor = null, mv = -1e9;
      for (const m of livres) { let v = (m.y - dono.y) * ataca * 0.6 - Math.hypot(m.x - dono.x, m.y - dono.y) * 0.25; for (const o of pl) if (o.team !== dono.team && Math.hypot(o.x - m.x, o.y - m.y) < 14) v -= 40; if (v > mv) { mv = v; melhor = m; } }
      if (melhor && (marcado || Math.random() < 0.6)) { const d = Math.hypot(melhor.x - dono.x, melhor.y - dono.y); chuta(G, dono, melhor.x + melhor.pvx * 0.4, melhor.y + (melhor.pvy || 0) * 0.4, clamp(70 + d * 1.5, 90, 200), false); }
      else G.decide = 0.8 + Math.random() * 1.4;
    }
  }
}
function chuta(G, p, tx, ty, forca, aoGol) {
  const a = Math.atan2(ty - G.by, tx - G.bx) + (Math.random() - 0.5) * (aoGol ? 0.22 : 0.12);
  G.bvx = Math.cos(a) * forca; G.bvy = Math.sin(a) * forca; G.bvz = forca > 190 ? (forca - 150) * 1.1 : 0;
  G.cd = 0.45; G.dono = null; p.chute = 0.28; p.a = a; G.ultimoChute = { team: p.team, t: Game.time };
  const d = Math.hypot(G.bx - Cam.x, G.by - Cam.y); if (d < 520 && Game.state === 'playing') AudioSys.chute(clamp(1 - d / 520, 0.1, 1) * (forca > 190 ? 1 : 0.6)); // som do chute
}
function goleiroRepoe(G, k, P) { // goleiro segura e repõe a bola longe, para um companheiro
  const alvo = P.cx + (Math.random() - 0.5) * 120, ty = P.cy + (k.team ? 30 : -30);
  G.bx = k.x; G.by = k.y + (k.team ? -6 : 6); G.bz = 0; chuta(G, k, alvo, ty, 200 + Math.random() * 40, false);
}
// jogador corre com peso: acelera, freia e faz a curva (velocidade como vetor); vira o corpo para onde corre
function corrigeJogador(p, tx, ty, spd, dt, G) {
  const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
  const s = Math.min(spd, p.vaiNaBola ? d * 7 + 14 : d * 2.6), wx = d > 0.1 ? dx / d * s : 0, wy = d > 0.1 ? dy / d * s : 0, ac = 230 * dt;
  p.pvx = p.pvx || 0; p.pvy = p.pvy || 0;
  const ex = wx - p.pvx, ey = wy - p.pvy, el = Math.hypot(ex, ey); if (el > ac) { p.pvx += ex / el * ac; p.pvy += ey / el * ac; } else { p.pvx = wx; p.pvy = wy; }
  // não trombam: afastam um pouco de quem está colado (quem disputa a bola pode chegar junto, ombro a ombro)
  const raio = p.vaiNaBola && Math.hypot(p.x - G.bx, p.y - G.by) < 16 ? 3.2 : 5.5;
  for (const o of G.pl) { if (o === p) continue; const ox = p.x - o.x, oy = p.y - o.y, od = Math.hypot(ox, oy); if (od > 0.1 && od < raio) { const k = (raio - od) / raio * 240 * dt; p.pvx += ox / od * k; p.pvy += oy / od * k; } }
  p.x += p.pvx * dt; p.y += p.pvy * dt; p.v = Math.hypot(p.pvx, p.pvy);
  if (p.chute > 0) {} else if (p.v > 4) p.a += clamp(angDiff(p.a, Math.atan2(p.pvy, p.pvx)), -8 * dt, 8 * dt);
  else p.a += clamp(angDiff(p.a, Math.atan2(G.by - p.y, G.bx - p.x)), -5 * dt, 5 * dt);
  p.phase += dt * (p.v > 0.5 ? 6 + p.v * 0.12 : 1.5);
  if (p.reacao && Game.time - p.reacao.t > 1.6) p.reacao = null;
}
Peladas.draw = function (ctx, view) {
  for (const G of this.list) {
    if (!inView(view, G.P.cx, G.P.cy, 400)) continue;
    for (const p of G.pl) drawAnimal(ctx, p);
    const bz = G.bz || 0, by = G.by - bz * 0.55, rr = 2.3 * (1 + bz * 0.004);
    ctx.fillStyle = `rgba(0,0,0,${(0.35 * (1 - Math.min(0.6, bz / 80))).toFixed(3)})`; ctx.beginPath(); ctx.arc(G.bx + 1.2 + bz * 0.25, G.by + 1.5 + bz * 0.12, 2.4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f8f8f4'; ctx.beginPath(); ctx.arc(G.bx, by, rr, 0, TAU); ctx.fill();
    const gr = G.giro || 0, ga = Math.atan2(G.bvy || 0.001, G.bvx || 0.001), off = Math.cos(gr) * 1.2; // gomo preto girando no sentido da bola
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(G.bx + Math.cos(ga) * off, by + Math.sin(ga) * off, 0.85, 0, TAU); ctx.fill();
  }
};
// escala de cada bicho no desenho (comprimento, largura), para ficar no tamanho certo perto das pessoas e dos carros
// (carro ~4 m; vaca e cavalo ~2,4 m de comprido, vaca mais larga que o cavalo; capivara ~1,2 m; cachorro médio; galinha e coruja pequenas)
const ESCALA_BICHO = { cow: [1, 0.6], horse: [1, 0.68], chicken: [0.72, 0.72], dog: [0.8, 0.68], capybara: [0.8, 0.68], owl: [0.75, 0.75] };
function drawAnimal(ctx, an) {
  const aas = Math.atan2(Math.sin(an.a) * SQ, Math.cos(an.a));
  ctx.save(); ctx.translate(an.x, an.y); ctx.scale(1, 1 / SQ); ctx.rotate(aas);
  { const E = ESCALA_BICHO[an.type]; if (E) ctx.scale(E[0], E[1]); } // tamanho de verdade perto da gente e dos carros
  const pk = passoK(an), walk = pk ? Math.sin(an.phase) * Math.min(1, pk) : 0;
  const graze = an.state === 'graze';
  switch (an.type) {
    case 'person': {
      const dancing = (an.dance && an.v < 1) || an.danceUntil > Game.time;
      const ck = correK(an), sw = pk > 0.04 ? passada(an) * 2.4 * (an.mulher ? 0.85 : 1) : dancing ? Math.sin(Game.time * 9 + an.seed * 20) * 2.6 : 0;
      if (dancing) ctx.rotate(Math.sin(Game.time * 4.5 + an.seed * 9) * 0.35);
      if (an.esc && an.esc !== 1) ctx.scale(an.esc, an.esc); // altura e porte de cada um
      // reação quando fala (PedVoz): susto dá um pulinho; calçada, sacode o braço; buzina e paredão, mão no ouvido
      const re = an.reacao && Game.time - an.reacao.t < 1.8 && correK(an) < 0.3 ? an.reacao : null, rk2 = re ? Game.time - re.t : 0;
      if (re && re.tipo === 'susto') { const pulo = 1 + 0.25 * Math.max(0, Math.sin(rk2 * 11)) * (1 - rk2 / 1.8); ctx.scale(pulo, pulo); }
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(1.5, 2, 4, 5, 0, 0, TAU); ctx.fill();
      // pernas: cada uma vai ao contrário do braço do mesmo lado (como gente de verdade)
      ctx.fillStyle = an.pants; ctx.beginPath(); ctx.rect(-1.3 - sw * 0.55, -2.6, 2.6 + Math.abs(sw) * 0.15, 1.8); ctx.rect(-1.3 + sw * 0.55, 0.8, 2.6 + Math.abs(sw) * 0.15, 1.8); ctx.fill();
      if (ck > 0.2) { ctx.fillStyle = '#1a1a1e'; ctx.beginPath(); ctx.rect(1.2 - sw * 0.55 + Math.abs(sw) * 0.15, -2.5, 0.9, 1.6); ctx.rect(1.2 + sw * 0.55 + Math.abs(sw) * 0.15, 0.9, 0.9, 1.6); ctx.fill(); } // tênis aparecendo na passada
      if (an.chute > 0) { ctx.fillStyle = an.pants; ctx.fillRect(1.2, 0.5, 3.8, 1.7); ctx.fillStyle = '#1a1a1e'; ctx.fillRect(4.8, 0.4, 1.4, 1.9); } // perna esticada no chute
      // mãos: uma reação (susto, punho, mão no ouvido) troca as mãos normais, nunca soma; correndo a reação não entra (os braços vão junto)
      const re0 = an.reacao && Game.time - an.reacao.t < 1.8 && ck < 0.3 ? an.reacao : null;
      ctx.fillStyle = an.skin; ctx.beginPath();
      if (an.pulou > 0) { ctx.arc(0.6, -6.2, 1.2, 0, TAU); ctx.arc(0.6, 6.2, 1.2, 0, TAU); } // goleiro esticado pulando na bola
      else if (!re0) { const yb = 4.6 - ck * 1.1, fb = ck * 0.9; ctx.arc(sw + fb, -yb, 1.2, 0, TAU); ctx.arc(-sw + fb, yb, 1.2, 0, TAU); } // correndo: braço dobrado, perto do corpo else if (re0.tipo === 'calcada') ctx.arc(-sw, 4.6, 1.2, 0, TAU); // a outra mão continua normal
      ctx.fill();
      // na chuva: uns de guarda-chuva, outros de capa de chuva com capuz (os boleiros da pelada não ligam)
      const rk = ((an.seed || 0.37) * 7.31) % 1, wetP = Weather.rain > 0.12 && an.team === undefined && !an.seuze;
      const umb = wetP && rk < 0.55, coat = wetP && rk >= 0.55 && rk < 0.88;
      const coatCol = coat ? ['#f4d03f', '#9ccfe0', '#d64541', '#2c3e70', '#3e9b5a'][Math.floor(rk * 97) % 5] : null;
      if (an.mochila && !coat) { ctx.fillStyle = an.mochila; ctx.beginPath(); rrect(ctx, -4.4, -2.4, 2.4, 4.8, 1); ctx.fill(); }
      if (coat) { ctx.fillStyle = coatCol; ctx.beginPath(); ctx.ellipse(0, 0, 3, 4.9, 0, 0, TAU); ctx.fill(); }
      else roupaPessoa(ctx, an);
      ctx.fillStyle = an.skin; ctx.beginPath(); ctx.arc(0.5, 0, 2.2, 0, TAU); ctx.fill();
      if (coat) { ctx.fillStyle = shade(coatCol, -0.12); ctx.beginPath(); ctx.arc(-0.3, 0, 2.6, Math.PI * 0.35, Math.PI * 1.65); ctx.fill(); }
      else cabeloPessoa(ctx, an);
      if (an.acao === 'celular' && an.v < 1) { ctx.fillStyle = an.skin; ctx.beginPath(); ctx.arc(3.2, 0.8, 1, 0, TAU); ctx.fill(); ctx.fillStyle = '#16181d'; ctx.fillRect(3.4, -0.2, 1.4, 2.2); ctx.fillStyle = 'rgba(150,200,255,0.8)'; ctx.fillRect(3.6, 0, 1, 1.6); } // olhando o celular
      if (re) {
        ctx.fillStyle = an.skin; ctx.beginPath();
        if (re.tipo === 'susto') { ctx.arc(3.6, -4, 1.2, 0, TAU); ctx.arc(3.6, 4, 1.2, 0, TAU); } // mãos para frente
        else if (re.tipo === 'calcada') { ctx.arc(4.2 + Math.sin(rk2 * 20) * 1.4, -3.6, 1.3, 0, TAU); } // punho sacudindo
        else { ctx.arc(0.6, -2.7, 1.1, 0, TAU); ctx.arc(0.6, 2.7, 1.1, 0, TAU); } // mãos no ouvido
        ctx.fill();
      }
      if (umb) {
        const uc = ['#1a1a1e', '#c0392b', '#2e86de', '#f1c40f', '#8e44ad', '#16a085', '#ff6fa5', '#e67e22'][Math.floor(rk * 131) % 8];
        ctx.save(); ctx.translate(1.2, 0.4); ctx.rotate(Game.time * 0.3 * (an.v > 0 ? 1 : 0.2) + rk * 6);
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.arc(1.2, 1.2, 7.2, 0, TAU); ctx.fill();
        ctx.fillStyle = uc; ctx.beginPath(); for (let i = 0; i <= 8; i++) { const a = i / 8 * TAU, r = i % 2 ? 6.4 : 7.2; i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(r, 0); } ctx.closePath(); ctx.fill();
        ctx.strokeStyle = shade(uc, -0.35); ctx.lineWidth = 0.5; ctx.beginPath(); for (let i = 0; i < 8; i += 2) { const a = i / 8 * TAU; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 7.2, Math.sin(a) * 7.2); } ctx.stroke();
        ctx.fillStyle = shade(uc, 0.4); ctx.beginPath(); ctx.arc(0, 0, 0.9, 0, TAU); ctx.fill();
        ctx.restore();
      }
      if (an.seuze) { ctx.fillStyle = '#c8302a'; ctx.beginPath(); ctx.arc(0.2, 0, 2.4, -Math.PI * 0.5, Math.PI * 0.5); ctx.fill(); ctx.fillStyle = '#f0f0ea'; ctx.fillRect(2.1, -1, 0.9, 2); }
      break;
    }
    case 'cow': case 'horse': {
      const horse = an.type === 'horse';
      const L = horse ? 13 : 13, W = horse ? 5.5 : 7.5;
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(3, 4, L + 2, W + 1.5, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#2a2420'; ctx.beginPath();
      for (const [lx, ly, ph] of [[8, -W + 0.5, 0], [8, W - 0.5, Math.PI], [-8, -W + 0.5, Math.PI], [-8, W - 0.5, 0]]) ctx.rect(lx + Math.sin(an.phase + ph) * (an.v ? 2 : 0) - 1.5, ly - 1.2, 3, 2.4);
      ctx.fill();
      ctx.fillStyle = an.col; ctx.beginPath(); ctx.ellipse(0, 0, L, W, 0, 0, TAU); ctx.fill();
      if (!horse && an.col === '#ece7dc') {
        ctx.fillStyle = '#26211e';
        ctx.beginPath(); for (let i = 0; i < 4; i++) { const ex = -8 + hash2(i, an.seed * 100 | 0) * 15, rx = 2.5 + hash2(i, 3) * 2; ctx.moveTo(ex + rx, (hash2(i + 9, an.seed * 100 | 0) - 0.5) * W * 1.3); ctx.ellipse(ex, (hash2(i + 9, an.seed * 100 | 0) - 0.5) * W * 1.3, rx, 2 + hash2(i, 4) * 1.5, 0, 0, TAU); } ctx.fill();
      }
      if (horse) { ctx.fillStyle = shade(an.col, -0.45); ctx.fillRect(2, -1, 11, 2); }
      const hx = graze ? L + 3 + Math.sin(an.phase * 0.5) * 1 : L + 2;
      ctx.fillStyle = horse ? shade(an.col, -0.1) : (an.col === '#ece7dc' ? '#e2dccf' : an.col);
      ctx.beginPath(); ctx.ellipse(hx, 0, horse ? 6 : 5, horse ? 2.6 : 3.8, 0, 0, TAU); ctx.fill();
      if (!horse) { ctx.fillStyle = '#d8b8a8'; ctx.beginPath(); ctx.ellipse(hx + 3.5, 0, 2, 2.6, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#ddd2b8'; ctx.fillRect(hx - 2, -5.5, 1.5, 2.5); ctx.fillRect(hx - 2, 3, 1.5, 2.5); }
      ctx.strokeStyle = horse ? shade(an.col, -0.5) : '#3a3028'; ctx.lineWidth = horse ? 2 : 1.2;
      ctx.beginPath(); ctx.moveTo(-L, 0); ctx.quadraticCurveTo(-L - 4, Math.sin(an.phase * 0.7) * 3, -L - 7, Math.sin(an.phase * 0.7 + 1) * 4); ctx.stroke();
      break;
    }
    case 'chicken': {
      const peck = graze ? Math.max(0, Math.sin(an.phase * 2)) * 2 : 0;
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.arc(1, 1.5, 3.5, 0, TAU); ctx.fill();
      ctx.fillStyle = an.col; ctx.beginPath(); ctx.ellipse(0, 0, 3.6, 2.6, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(3 + peck, 0, 1.7, 0, TAU); ctx.fill();
      ctx.fillStyle = '#d82a1a'; ctx.fillRect(2.5 + peck, -0.6, 1.4, 1.2);
      ctx.fillStyle = '#e8a020'; ctx.fillRect(4.5 + peck, -0.5, 1.2, 1);
      break;
    }
    case 'dog': {
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(2, 2.5, 8, 4, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = shade(an.col, -0.3); ctx.beginPath();
      for (const [lx, ly, ph] of [[4, -3, 0], [4, 3, Math.PI], [-4, -3, Math.PI], [-4, 3, 0]]) ctx.rect(lx + Math.sin(an.phase + ph) * (an.v ? 1.8 : 0) - 1, ly - 0.9, 2, 1.8);
      ctx.fill();
      ctx.fillStyle = an.col; ctx.beginPath(); ctx.ellipse(0, 0, 6.5, 3.2, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(6.5, 0, 2.8, 0, TAU); ctx.fill();
      ctx.fillStyle = shade(an.col, -0.35); ctx.beginPath(); ctx.ellipse(5.5, -2.6, 1.6, 1, 0.5, 0, TAU); ctx.ellipse(5.5, 2.6, 1.6, 1, -0.5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#1a1412'; ctx.fillRect(8.8, -0.6, 1.2, 1.2);
      ctx.strokeStyle = an.col; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-10, Math.sin(an.phase * (an.state === 'flee' ? 1 : 2.5)) * 3); ctx.stroke();
      break;
    }
    case 'capybara': {
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(2, 2.5, 9.5, 5.5, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = an.col; ctx.beginPath(); ctx.ellipse(0, 0, 8.5, 5.2, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = shade(an.col, 0.08); ctx.beginPath(); ctx.ellipse(-1, -1, 5, 2.5, 0, 0, TAU); ctx.fill();
      const hx = graze ? 9.5 : 8.5;
      ctx.fillStyle = shade(an.col, -0.12); ctx.beginPath(); rrect(ctx, hx - 3, -3, 6.5, 6, 2.5); ctx.fill();
      ctx.fillStyle = '#2a1e14'; ctx.fillRect(hx + 2.5, -1.5, 1, 1); ctx.fillRect(hx + 2.5, 0.5, 1, 1);
      ctx.fillRect(hx - 2.5, -3.6, 1.6, 1.2); ctx.fillRect(hx - 2.5, 2.4, 1.6, 1.2);
      break;
    }
    case 'owl':
      ctx.rotate(-aas);
      ctx.fillStyle = '#5a4430'; ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#c9b08a'; ctx.beginPath(); ctx.arc(0, -0.5, 2.4, 0, TAU); ctx.fill();
      break;
  }
  ctx.restore();
}

/* ============================ PARTÍCULAS E MARCAS ============================ */
function altaQ() { return Settings.quality === 'alta' || Settings.quality === 'ultra'; } // Ultra = Alta + sol e sombras mais fortes
function ultraQ() { return Settings.quality === 'ultra'; }
// cor da poeira conforme o chão: terra batida, terra vermelha, pasto seco e areia
function corPoeira(g) { return g === SF.EARTH ? '#93633f' : g === SF.SAND ? '#e3cf9a' : g === SF.FIELD || g === SF.GRASS ? '#a99c72' : '#a0805a'; }
// nuvem de poeira pronta (degradê redondo, sem borda): uma imagem por cor
const _puff = new Map();
function puffSprite(col) {
  let c = _puff.get(col);
  if (!c) {
    c = makeCanvas(48, 48); const g = c.getContext('2d'), gr = g.createRadialGradient(24, 24, 0, 24, 24, 24);
    gr.addColorStop(0, col); gr.addColorStop(0.45, col + 'b0'); gr.addColorStop(0.75, col + '40'); gr.addColorStop(1, col + '00');
    g.fillStyle = gr; g.fillRect(0, 0, 48, 48); _puff.set(col, c);
  }
  return c;
}
const Particles = {
  list: [],
  emit(type, x, y, vx, vy, life, size) {
    if (Settings.quality === 'baixa') return; // gráfico baixo: sem partículas
    if (type === 'dust' && Weather.wet > 0.3) { type = 'mud'; size = Math.min(size, 3.5); life *= 0.55; } // na chuva não levanta poeira: espirra barro
    const max = ultraQ() ? 800 : altaQ() ? 560 : 320;
    if (this.list.length >= max) this.list.shift();
    const P = { type, x, y, vx, vy, life, max: life, size };
    if (type === 'dust') P.c = corPoeira(groundAt(x, y)); // poeira com a cor do chão de onde saiu
    this.list.push(P);
  },
  emitir(type, x, y, vx, vy, life, size) { const n = this.list.length; this.emit(type, x, y, vx, vy, life, size); return this.list.length > n || (n && this.list[this.list.length - 1].type === type) ? this.list[this.list.length - 1] : null; },
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life -= dt;
      if (p.life <= 0) { this.list.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      const k = p.type === 'spark' ? 2.5 : p.type === 'leaf' ? 1.4 : p.type === 'hubcap' ? 0.9 : p.type === 'water' ? 1.2 : 1.8;
      if (p.type === 'hubcap') p.rot = (p.rot || 0) + dt * 12;
      p.vx *= Math.exp(-k * dt); p.vy *= Math.exp(-k * dt);
      if (p.type === 'grao') { p.size = Math.max(0.6, p.size - dt * 0.6); continue; } // grão de areia: voa e cai, não cresce
      if (p.type !== 'spark') p.size += dt * (p.type === 'dust' ? 11 + 10 * (p.life / p.max) : p.type === 'areia' ? 7 : p.type === 'mud' ? 1.5 : p.type === 'water' ? 6 : 10);
      if (p.type === 'dust' || p.type === 'areia') { p.x += dt * 7; p.y += dt * 2.5; } // a nuvem vai devagar com o vento
    }
  },
  draw(ctx) {
    const U = ultraQ();
    for (const p of this.list) {
      const t = p.life / p.max;
      if (p.type === 'spark' || p.type === 'flame') continue;
      if (p.type === 'hubcap') { ctx.globalAlpha = Math.min(1, t * 3); ctx.fillStyle = '#c9ccd2'; ctx.beginPath(); ctx.arc(p.x, p.y, 3.4, 0, TAU); ctx.fill(); ctx.strokeStyle = '#6a6d72'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(p.x + Math.cos(p.rot) * 3, p.y + Math.sin(p.rot) * 3); ctx.lineTo(p.x - Math.cos(p.rot) * 3, p.y - Math.sin(p.rot) * 3); ctx.stroke(); continue; }
      if (p.type === 'leaf') {
        if (U) { const g = (p.max - p.life) * 7 + p.x * 0.1; ctx.globalAlpha = t; ctx.save(); ctx.translate(p.x + Math.sin(g) * 1.5, p.y); ctx.rotate(g); ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(g * 0.7))); ctx.fillStyle = ((p.x | 0) & 1) ? '#4f8a34' : '#6b9a3a'; ctx.beginPath(); ctx.ellipse(0, 0, 1.8, 1.1, 0, 0, TAU); ctx.fill(); ctx.restore(); continue; } // Ultra: folha girando e virando no ar
        ctx.globalAlpha = t; ctx.fillStyle = '#3f7a2e'; ctx.fillRect(p.x, p.y, 2.4, 1.6); continue;
      }
      if (U && (p.type === 'steam' || p.type === 'exhaust' || p.type === 'smoke')) { // Ultra: fumaça macia, escura saindo e clareando ao subir
        const a = Math.min(1, (1 - t) * 8) * t * (p.type === 'steam' ? 0.42 : p.type === 'exhaust' ? 0.24 : 0.36), c = p.type === 'steam' ? '#eef2f6' : p.type === 'exhaust' ? '#9a9a9e' : '#cfd0d4';
        if (a > 0.01) { ctx.globalAlpha = a; const s2 = p.size * 1.5; ctx.drawImage(puffSprite(c), p.x - s2, p.y - s2, s2 * 2, s2 * 2); }
        continue;
      }
      if (U && (p.type === 'water' || p.type === 'mud')) { // Ultra: gota com brilho (água) ou torrão com miolo escuro (barro)
        ctx.globalAlpha = t * (p.type === 'mud' ? 0.8 : 0.55); ctx.fillStyle = p.type === 'mud' ? '#4e3220' : '#b9d6e6'; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * 0.8, 0, TAU); ctx.fill();
        ctx.fillStyle = p.type === 'mud' ? '#2e1c10' : '#f2f8ff'; ctx.beginPath(); ctx.arc(p.x - p.size * 0.25, p.y - p.size * 0.25, p.size * 0.3, 0, TAU); ctx.fill(); continue;
      }
      if (p.type === 'steam' || p.type === 'exhaust') { ctx.globalAlpha = t * (p.type === 'steam' ? 0.35 : 0.18); ctx.fillStyle = p.type === 'steam' ? '#f0f4f8' : '#9a9a9a'; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill(); continue; }
      if (p.type === 'dust' || p.type === 'areia') { // nuvem macia (sem borda dura): aparece rápido e some devagar
        const a = Math.min(1, (1 - t) * 6) * t * t * (p.type === 'dust' ? 0.7 : 0.55), sp = puffSprite(p.type === 'areia' ? '#e6d3a0' : p.c || '#9a7e5a');
        if (a > 0.01) { ctx.globalAlpha = a; ctx.drawImage(sp, p.x - p.size * 1.4, p.y - p.size * 1.4, p.size * 2.8, p.size * 2.8); }
        continue;
      }
      if (p.type === 'grao') { ctx.globalAlpha = Math.min(1, t * 2) * 0.9; ctx.fillStyle = p.c || '#d8c48e'; ctx.fillRect(p.x, p.y, p.size, p.size); continue; }
      ctx.globalAlpha = t * (p.type === 'mud' ? 0.75 : p.type === 'water' ? 0.45 : 0.28);
      ctx.fillStyle = p.type === 'dust' ? '#9a7e5a' : p.type === 'areia' ? '#e3cf9a' : p.type === 'mud' ? '#4e3220' : p.type === 'water' ? '#b9d6e6' : '#c8c8c8';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill(); // (uma por uma: a fumaça fica mais densa onde se sobrepõe)
    }
    ctx.globalAlpha = 1;
  },
  drawEmissive(ctx) {
    const P = new Path2D();
    for (const p of this.list) {
      if (p.type !== 'spark') continue;
      P.moveTo(p.x, p.y); P.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
    }
    if (ultraQ()) { ctx.strokeStyle = 'rgba(255,140,40,0.35)'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.stroke(P); ctx.strokeStyle = '#fff2c0'; ctx.lineWidth = 0.9; ctx.stroke(P); } // Ultra: faísca com brilho laranja em volta e miolo quase branco
    ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 1.6; ctx.stroke(P);
    for (const p of this.list) if (p.type === 'flame') { ctx.globalAlpha = p.life / p.max; ctx.drawImage(glowSprite('#ff8a2a'), p.x - 9, p.y - 9, 18, 18); }
    ctx.globalAlpha = 1;
  },
};
const Skids = {
  N: 1600, buf: new Float32Array(1600 * 4), t: new Float32Array(1600), dirt: new Uint8Array(1600), i: 0, count: 0,
  add(ax, ay, bx, by, cx, cy, dx, dy, surf) {
    for (const [x0, y0, x1, y1] of [[ax, ay, bx, by], [cx, cy, dx, dy]]) {
      const j = this.i;
      this.buf[j * 4] = x0; this.buf[j * 4 + 1] = y0; this.buf[j * 4 + 2] = x1; this.buf[j * 4 + 3] = y1;
      this.t[j] = Game.time; this.dirt[j] = surf === 'sangue' ? 3 : surf === 'sangue2' ? 4 : surf === 'mud' ? 2 : surf === SF.ROAD || surf === SF.PAVED || surf === SF.BRIDGE ? 0 : 1;
      this.i = (j + 1) % this.N; this.count = Math.min(this.N, this.count + 1);
    }
  },
  // uma marca só (de uma roda)
  add1(x0, y0, x1, y1, surf) {
    const j = this.i;
    this.buf[j * 4] = x0; this.buf[j * 4 + 1] = y0; this.buf[j * 4 + 2] = x1; this.buf[j * 4 + 3] = y1;
    this.t[j] = Game.time; this.dirt[j] = surf === 'sangue' ? 3 : surf === 'sangue2' ? 4 : surf === 'mud' ? 2 : surf === 'sulco' ? 5 : 1;
    this.i = (j + 1) % this.N; this.count = Math.min(this.N, this.count + 1);
  },
  draw(ctx, view) {
    if (!this.count) return;
    // sulco do pneu na grama, terra e areia: borda clara levantada e fundo escuro (parece relevo), some em 60 s
    ctx.lineCap = 'round';
    for (let bucket = 0; bucket < 3; bucket++) {
      const lo = bucket * 20, hi = lo + 20, k = 1 - bucket * 0.3;
      const P = new Path2D(); let any = false;
      for (let j = 0; j < this.count; j++) {
        if (this.dirt[j] !== 5) continue;
        const age = Game.time - this.t[j]; if (age < lo || age >= hi) continue;
        const x = this.buf[j * 4], y = this.buf[j * 4 + 1];
        if (x < view.x0 - 20 || x > view.x1 + 20 || y < view.y0 - 20 || y > view.y1 + 20) continue;
        P.moveTo(x, y); P.lineTo(this.buf[j * 4 + 2], this.buf[j * 4 + 3]); any = true;
      }
      if (!any) continue;
      ctx.save(); ctx.translate(-0.9, -0.9); ctx.strokeStyle = `rgba(255,248,225,${0.13 * k})`; ctx.lineWidth = 5; ctx.stroke(P); ctx.restore();
      ctx.save(); ctx.translate(0.9, 1.1); ctx.strokeStyle = `rgba(0,0,0,${0.16 * k})`; ctx.lineWidth = 4.4; ctx.stroke(P); ctx.restore();
      ctx.strokeStyle = `rgba(48,34,18,${0.34 * k})`; ctx.lineWidth = 3.2; ctx.stroke(P);
    }
    ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    for (let bucket = 0; bucket < 3; bucket++) {
      const lo = bucket * 15, hi = lo + 15;
      ctx.strokeStyle = `rgba(14,14,16,${0.42 - bucket * 0.12})`;
      ctx.beginPath();
      let any = false;
      for (let j = 0; j < this.count; j++) {
        const age = Game.time - this.t[j];
        if (age < lo || age >= hi || this.dirt[j] >= 2) continue;
        const x = this.buf[j * 4], y = this.buf[j * 4 + 1];
        if (x < view.x0 - 20 || x > view.x1 + 20 || y < view.y0 - 20 || y > view.y1 + 20) continue;
        ctx.moveTo(x, y); ctx.lineTo(this.buf[j * 4 + 2], this.buf[j * 4 + 3]); any = true;
      }
      if (any) ctx.stroke();
    }
    // rastro de barro dos pneus no asfalto (some devagar)
    ctx.lineWidth = 4.2;
    for (let bucket = 0; bucket < 3; bucket++) {
      const lo = bucket * 20, hi = lo + 20;
      ctx.strokeStyle = `rgba(78,50,30,${0.75 - bucket * 0.2})`;
      ctx.beginPath(); let any = false;
      for (let j = 0; j < this.count; j++) {
        if (this.dirt[j] !== 2) continue;
        const age = Game.time - this.t[j];
        if (age < lo || age >= hi) continue;
        const x = this.buf[j * 4], y = this.buf[j * 4 + 1];
        if (x < view.x0 - 20 || x > view.x1 + 20 || y < view.y0 - 20 || y > view.y1 + 20) continue;
        ctx.moveTo(x, y); ctx.lineTo(this.buf[j * 4 + 2], this.buf[j * 4 + 3]); any = true;
      }
      if (any) ctx.stroke();
    }
    // pneu que passou no sangue (forte no começo, fraco depois; some com o tempo)
    for (const [tipo, al] of [[3, 0.62], [4, 0.3]]) {
      ctx.lineWidth = 3; ctx.strokeStyle = `rgba(120,10,12,${al})`; ctx.beginPath(); let any = false;
      for (let j = 0; j < this.count; j++) {
        if (this.dirt[j] !== tipo || Game.time - this.t[j] > 40) continue;
        const x = this.buf[j * 4], y = this.buf[j * 4 + 1];
        if (x < view.x0 - 20 || x > view.x1 + 20 || y < view.y0 - 20 || y > view.y1 + 20) continue;
        ctx.moveTo(x, y); ctx.lineTo(this.buf[j * 4 + 2], this.buf[j * 4 + 3]); any = true;
      }
      if (any) ctx.stroke();
    }
    ctx.lineCap = 'butt';
  },
};
