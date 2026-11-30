// Camadas de informação pintadas sobre o mapa: valor do terreno, poluição, trânsito, energia, água,
// cobertura de saúde, educação, segurança, bombeiros, lixo, lazer e satisfação.
import { GRID } from '../core/config.js';
import { G } from '../core/state.js';
import { U } from '../engine/materials.js';
import { Net } from '../roads/pathfinding.js';
import { S, covOf } from '../sim/services.js';
import { MODEL_BY_ID } from '../buildings/catalog.js';
import { clamp } from '../core/util.js';

export const LAYERS = [
  { id: 'valor', nome: 'Valor do terreno', baixo: 'Baixo', alto: 'Alto' },
  { id: 'transito', nome: 'Trânsito (congestionamento)', baixo: 'Livre', alto: 'Parado', ruim: true },
  { id: 'energia', nome: 'Energia', baixo: 'Sem energia', alto: 'Com energia' },
  { id: 'agua', nome: 'Água', baixo: 'Sem água', alto: 'Com água' },
  { id: 'saude', nome: 'Saúde (cobertura)', baixo: 'Sem atendimento', alto: 'Atendido' },
  { id: 'educacao', nome: 'Educação (escolas)', baixo: 'Sem escola', alto: 'Com escola' },
  { id: 'policia', nome: 'Segurança (polícia)', baixo: 'Sem polícia', alto: 'Com polícia' },
  { id: 'bombeiros', nome: 'Bombeiros', baixo: 'Longe', alto: 'Perto' },
  { id: 'lixo', nome: 'Lixo acumulado', baixo: 'Limpo', alto: 'Sujo', ruim: true },
  { id: 'lazer', nome: 'Lazer', baixo: 'Pouco', alto: 'Muito' },
  { id: 'poluicao', nome: 'Poluição', baixo: 'Pouca', alto: 'Muita', ruim: true },
  { id: 'crime', nome: 'Criminalidade', baixo: 'Baixa', alto: 'Alta', ruim: true },
  { id: 'ruido', nome: 'Ruído', baixo: 'Silencioso', alto: 'Barulhento', ruim: true },
  { id: 'satisfacao', nome: 'Satisfação', baixo: 'Insatisfeitos', alto: 'Satisfeitos' },
  { id: 'transporte', nome: 'Transporte público', baixo: 'Sem ônibus', alto: 'Ônibus perto' }
];

// cores: vermelho -> amarelo -> verde
function ramp(t, bad) {
  t = clamp(t, 0, 1);
  if (bad) t = 1 - t;
  const r = t < 0.5 ? 0.92 : 0.92 - (t - 0.5) * 2 * 0.72;
  const g = t < 0.5 ? 0.22 + t * 2 * 0.62 : 0.84;
  const b = 0.2;
  return [r, g, b];
}

export const Overlay = {
  mode: null, t: 0, highlight: null,
  set(mode) {
    this.mode = mode;
    U.uOverlayOn.value = mode ? 1 : 0;
    if (mode) this.update(true);
  },
  update(force) {
    if (!this.mode) return;
    const now = performance.now();
    if (!force && now - this.t < 900) return;
    this.t = now;
    const tex = U.uOverlay.value, d = tex.image.data;
    const mode = this.mode;
    const L = LAYERS.find((l) => l.id === mode);
    const put = (i, rgb, a = 255) => { const o = i * 4; d[o] = rgb[0] * 255; d[o + 1] = rgb[1] * 255; d[o + 2] = rgb[2] * 255; d[o + 3] = a; };
    const neutral = [0.55, 0.57, 0.6];
    // primeiro o chão (lotes vazios)
    for (let i = 0; i < GRID * GRID; i++) {
      let v = null;
      if (mode === 'valor') v = G.landValue[i];
      else if (mode === 'poluicao') v = G.pollution[i];
      else if (mode === 'crime') v = G.crime[i];
      else if (mode === 'ruido') v = G.noise[i];
      else if (mode === 'transito') v = G.road[i] ? Net.congestion[i] : null;
      else if (mode === 'energia') v = G.road[i] || G.misc[i] === 1 ? (S.powerTile[i] > 0 ? 1 : 0) : null;
      else if (mode === 'agua') v = G.road[i] ? (S.waterTile[i] > 0 ? 1 : 0) : null;
      if (v === null) put(i, G.water[i] ? [0.25, 0.4, 0.55] : neutral);
      else put(i, ramp(v, L.ruim));
    }
    // construções pela cobertura
    for (const b of G.buildings.values()) {
      const m = MODEL_BY_ID(b.m);
      const c = covOf(b);
      let v = null;
      if (mode === 'energia') v = b.pw ? 1 : 0;
      else if (mode === 'agua') v = b.wa ? (b.se ? 1 : 0.6) : 0;
      else if (mode === 'saude') v = m.households ? c.saude : null;
      else if (mode === 'educacao') v = m.households ? Math.max(c.educ[0], c.educ[1]) * 0.6 + c.educ[2] * 0.4 : null;
      else if (mode === 'policia') v = c.policia;
      else if (mode === 'bombeiros') v = c.bombeiros;
      else if (mode === 'lixo') v = Math.min(1, (b.lixo || 0) / 14);
      else if (mode === 'lazer') v = m.households ? c.lazer : null;
      else if (mode === 'satisfacao') v = m.svc ? null : b.hap;
      else if (mode === 'transporte') v = m.households || m.jobs ? (b.busNear ? 1 : 0.1) : null;
      if (v === null) continue;
      const col = ramp(v, L && L.ruim);
      for (let a = 0; a < b.w; a++) for (let q = 0; q < b.d; q++) put((b.z + q) * GRID + b.x + a, col);
    }
    // destaque: construções atendidas por um serviço selecionado
    if (this.highlight) {
      const list = S.cov.get(this.highlight) || [];
      for (const { b } of list) for (let a = 0; a < b.w; a++) for (let q = 0; q < b.d; q++) put((b.z + q) * GRID + b.x + a, [0.25, 0.75, 1.0]);
      const hb = G.buildings.get(this.highlight);
      if (hb) for (let a = 0; a < hb.w; a++) for (let q = 0; q < hb.d; q++) put((hb.z + q) * GRID + hb.x + a, [1, 0.9, 0.2]);
    }
    tex.needsUpdate = true;
  },
  showCoverage(bid) {
    this.highlight = bid;
    if (!this.mode) { this.mode = 'cobertura'; U.uOverlayOn.value = 1; }
    this.update(true);
  },
  clearCoverage() { this.highlight = null; if (this.mode === 'cobertura') this.set(null); else this.update(true); }
};
LAYERS.push({ id: 'cobertura', nome: 'Área atendida', oculto: true });
