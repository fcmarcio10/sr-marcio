// Clima global: céu limpo, parcialmente nublado, nublado, garoa, chuva, tempestade e neblina.
// Muda devagar, afeta nuvens, luz, neblina, chão molhado, trânsito e sons.
import { G } from '../core/state.js';
import { mulberry32 } from '../core/util.js';

export const TIPOS = {
  limpo: { nome: 'Céu limpo', nuvem: 0.08, chuva: 0, nevoa: 0, vento: 0.15 },
  parcial: { nome: 'Parcialmente nublado', nuvem: 0.42, chuva: 0, nevoa: 0, vento: 0.25 },
  nublado: { nome: 'Nublado', nuvem: 0.82, chuva: 0, nevoa: 0.1, vento: 0.35 },
  garoa: { nome: 'Chuva fraca', nuvem: 0.88, chuva: 0.22, nevoa: 0.25, vento: 0.3 },
  chuva: { nome: 'Chuva moderada', nuvem: 0.95, chuva: 0.55, nevoa: 0.35, vento: 0.45 },
  tempestade: { nome: 'Tempestade', nuvem: 1.0, chuva: 1.0, nevoa: 0.55, vento: 0.95, raios: true },
  neblina: { nome: 'Neblina', nuvem: 0.6, chuva: 0, nevoa: 1.0, vento: 0.05 }
};
// chance de cada tempo por região (soma não precisa dar 1)
const CHANCE = {
  sudeste: { limpo: 4, parcial: 4, nublado: 2, garoa: 1.5, chuva: 1.2, tempestade: 0.6, neblina: 0.5 },
  sul: { limpo: 3, parcial: 3, nublado: 3, garoa: 2, chuva: 1.5, tempestade: 0.6, neblina: 1.5 },
  centrooeste: { limpo: 6, parcial: 3, nublado: 1.5, garoa: 0.6, chuva: 1, tempestade: 0.8, neblina: 0.3 },
  norte: { limpo: 2.5, parcial: 3, nublado: 2.5, garoa: 1.5, chuva: 2.5, tempestade: 1.5, neblina: 0.6 }
};

export const Weather = {
  tipo: 'limpo', alvo: 'limpo', rng: mulberry32(8), next: 30,
  rain: 0, cloud: 0.1, fog: 0, wind: 0.2, wet: 0, flash: 0, windDir: [0.8, 0.6], forced: null,
  lightningCb: null,
  force(t) { this.forced = t === 'auto' ? null : t; if (this.forced) { this.alvo = this.forced; this.tipo = this.forced; } },
  pick() {
    const tab = CHANCE[G.region] || CHANCE.sudeste;
    const h = G.minute / 60;
    const w = { ...tab };
    if (h > 3 && h < 8) w.neblina *= 3;                    // neblina de madrugada
    if (G.region === 'norte' && h > 13 && h < 18) { w.chuva *= 2; w.tempestade *= 2; } // chuva da tarde
    // transição natural: do tempo atual para vizinhos
    const viz = { limpo: ['parcial', 'neblina', 'limpo'], parcial: ['limpo', 'nublado', 'parcial'], nublado: ['parcial', 'garoa', 'chuva', 'nublado'], garoa: ['nublado', 'chuva', 'garoa'], chuva: ['garoa', 'tempestade', 'nublado', 'chuva'], tempestade: ['chuva'], neblina: ['limpo', 'parcial', 'nublado'] }[this.tipo];
    let tot = 0; for (const k of viz) tot += w[k];
    let r = this.rng() * tot;
    for (const k of viz) { r -= w[k]; if (r <= 0) return k; }
    return viz[0];
  },
  // dt em minutos do jogo
  update(dtMin) {
    if (this.forced) this.alvo = this.forced;
    else {
      this.next -= dtMin;
      if (this.next <= 0) { this.alvo = this.pick(); this.next = 50 + this.rng() * 160; }
    }
    this.tipo = this.alvo;
    const T = TIPOS[this.alvo];
    const k = Math.min(1, dtMin * 0.03);
    this.cloud += (T.nuvem - this.cloud) * k;
    // a chuva só começa quando o céu já fechou
    const rainT = this.cloud > 0.75 ? T.chuva : 0;
    this.rain += (rainT - this.rain) * Math.min(1, dtMin * 0.04);
    if (this.rain < 0.005) this.rain = 0;
    this.fog += (T.nevoa - this.fog) * k;
    this.wind += (T.vento - this.wind) * k;
    // chão molha com a chuva e seca devagar
    if (this.rain > 0.05) this.wet = Math.min(1, this.wet + dtMin * 0.02 * (0.4 + this.rain));
    else this.wet = Math.max(0, this.wet - dtMin * 0.006);
    // raios na tempestade
    if (T.raios && this.rain > 0.7 && this.rng() < dtMin * 0.025) {
      this.flash = 1;
      if (this.lightningCb) this.lightningCb(400 + this.rng() * 2500);
    }
  },
  frame(dt) {
    this.flash = Math.max(0, this.flash - dt * 4);
    const a = performance.now() / 9000;
    this.windDir = [Math.cos(a * 0.3) * 0.8 + 0.4, Math.sin(a * 0.2) * 0.6 + 0.3];
  },
  nome() { return TIPOS[this.tipo].nome; },
  save() { return { tipo: this.tipo, rain: this.rain, cloud: this.cloud, fog: this.fog, wet: this.wet, next: this.next }; },
  load(d) { if (!d) return; Object.assign(this, d); this.alvo = d.tipo || 'limpo'; }
};
