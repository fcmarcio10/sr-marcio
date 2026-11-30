// Metas do modo carreira: população, emprego, mobilidade, satisfação e contas no azul.
import { G } from '../core/state.js';
import { Pop } from './population.js';
import { Econ } from './economy.js';
import { Bus, fmtInt, fmtMoney } from '../core/util.js';

const lastDays = (n) => G.history.slice(-n);
export const GOALS = [
  { id: 'p250', nome: 'Primeiros moradores', desc: 'Chegue a 250 habitantes.', meta: () => [Pop.count, 250], premio: 40000, libera: 'Comércio de alta densidade e uso misto' },
  { id: 'agua', nome: 'Água na torneira', desc: 'Tenha captação e tratamento de água atendendo a cidade.', meta: () => [G.stats.waterOk ? 1 : 0, 1], premio: 30000 },
  { id: 'p1000', nome: 'Vila virou cidade', desc: 'Chegue a 1.000 habitantes.', meta: () => [Pop.count, 1000], premio: 80000, libera: 'Residencial de alta densidade, escritórios e UPA' },
  { id: 'escola', nome: 'Toda criança na escola', desc: 'Com pelo menos 100 crianças e adolescentes, mantenha 85% deles matriculados.', meta: () => { const s = Pop.stats; const kids = s.byAge[0] + s.byAge[1]; return [kids >= 100 ? (1 - s.unschooled / Math.max(1, kids)) * 100 : 0, 85]; }, premio: 60000 },
  { id: 'onibus', nome: 'Ônibus lotado', desc: 'Transporte 300 passageiros de ônibus em um dia.', meta: () => [Math.max(G.stats.busRidersToday || 0, ...(lastDays(3).map((h) => h.bus_r || 0)), 0), 300], premio: 70000 },
  { id: 'p2500', nome: 'Cidade média', desc: 'Chegue a 2.500 habitantes.', meta: () => [Pop.count, 2500], premio: 150000, libera: 'Hospital, faculdade e rodoviária' },
  { id: 'desemp', nome: 'Pleno emprego', desc: 'Com mais de 2.000 habitantes, mantenha o desemprego abaixo de 8%.', meta: () => { const s = Pop.stats; const u = s.workforce ? s.unemployed / s.workforce : 1; return [Pop.count >= 2000 ? Math.round((1 - u) * 100) : 0, 92]; }, premio: 120000 },
  { id: 'contas', nome: 'Contas no azul', desc: 'Feche 5 dias seguidos com saldo positivo.', meta: () => { let n = 0; for (const h of lastDays(5)) if (h.inc >= h.exp) n++; return [n, 5]; }, premio: 100000 },
  { id: 'feliz', nome: 'Gente feliz', desc: 'Com mais de 3.000 habitantes, chegue a 70% de satisfação.', meta: () => [Pop.count >= 3000 ? Math.round(Econ.avgHap * 100) : 0, 70], premio: 150000 },
  { id: 'p6000', nome: 'Polo regional', desc: 'Chegue a 6.000 habitantes.', meta: () => [Pop.count, 6000], premio: 300000, libera: 'Universidade federal, teatro e batalhão' },
  { id: 'mobilidade', nome: 'Trânsito que flui', desc: 'Com mais de 5.000 habitantes, mantenha o congestionamento abaixo de 25% por um dia.', meta: () => [Pop.count >= 5000 ? Math.round((1 - Econ.congestion) * 100) : 0, 75], premio: 200000 },
  { id: 'p12000', nome: 'Capital do interior', desc: 'Chegue a 12.000 habitantes.', meta: () => [Pop.count, 12000], premio: 500000 },
  { id: 'p25000', nome: 'Metrópole', desc: 'Chegue a 25.000 habitantes.', meta: () => [Pop.count, 25000], premio: 1000000 }
];

export const Objectives = {
  done(id) { return G.objectives.done.includes(id); },
  check(daily) {
    if (G.mode !== 'carreira') return;
    for (const g of GOALS) {
      if (this.done(g.id)) continue;
      const [v, t] = g.meta();
      if (v >= t) {
        G.objectives.done.push(g.id);
        G.money += g.premio;
        G.finance.today.inc['Prêmios de metas'] = (G.finance.today.inc['Prêmios de metas'] || 0) + g.premio;
        Bus.emit('notice', { tipo: 'bom', txt: `Meta cumprida: ${g.nome}! Prêmio de ${fmtMoney(g.premio)}.${g.libera ? ' Liberado: ' + g.libera + '.' : ''}`, grande: true });
        Bus.emit('goal', g);
      }
    }
    void daily;
  },
  // o que está liberado no modo carreira (por população)
  popReq(model) {
    if (G.mode !== 'carreira') return 0;
    return (model.svc && model.svc.pop) || 0;
  },
  zoneLocked(z) {
    if (G.mode !== 'carreira') return null;
    if ((z === 5 || z === 7) && !this.done('p250')) return 'Libera com 250 habitantes';
    if ((z === 3 || z === 8) && !this.done('p1000')) return 'Libera com 1.000 habitantes';
    return null;
  },
  progressText(g) { const [v, t] = g.meta(); return `${fmtInt(Math.min(v, t))} / ${fmtInt(t)}`; }
};
