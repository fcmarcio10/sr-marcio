// Recursos da cidade: produção, consumo, estoques, comércio exterior e logística por caminhão.
// Nada aparece do nada: cada tonelada sai de um estoque, viaja num caminhão de verdade pelas ruas
// (e pontes) e só entra no destino quando o caminhão chega. Exportar só o que existe em estoque.
import { G } from '../core/state.js';
import { MODEL_BY_ID } from '../buildings/catalog.js';
import { ST_OK, ST_OBRA } from '../buildings/buildings.js';
import { Traffic } from '../agents/traffic.js';
import * as THREE from 'three';
import { Net, connectedToOutside, updateComponents } from '../roads/pathfinding.js';
import { S, solarFactor } from './services.js';
import { addMoney, canAfford } from './economy.js';
import { Bus } from '../core/util.js';

// preço base (R$ por unidade) no mercado de fora
export const RES = {
  trigo: { nome: 'Trigo', un: 't', preco: 1450, grupo: 'agro' },
  milho: { nome: 'Milho', un: 't', preco: 950, grupo: 'agro' },
  soja: { nome: 'Soja', un: 't', preco: 2150, grupo: 'agro' },
  cana: { nome: 'Cana-de-açúcar', un: 't', preco: 150, grupo: 'agro' },
  madeira: { nome: 'Madeira', un: 'm³', preco: 390, grupo: 'bruto' },
  pedra: { nome: 'Pedra', un: 't', preco: 95, grupo: 'bruto' },
  areia: { nome: 'Areia', un: 'm³', preco: 115, grupo: 'bruto' },
  ferro: { nome: 'Minério de ferro', un: 't', preco: 540, grupo: 'bruto' },
  carvao: { nome: 'Carvão', un: 't', preco: 720, grupo: 'bruto' },
  petroleo: { nome: 'Petróleo', un: 'm³', preco: 2700, grupo: 'bruto' },
  aco: { nome: 'Aço', un: 't', preco: 4300, grupo: 'prod' },
  alimentos: { nome: 'Alimentos', un: 't', preco: 4900, grupo: 'prod' },
  materiais: { nome: 'Materiais de construção', un: 't', preco: 980, grupo: 'prod' },
  industrializados: { nome: 'Produtos industrializados', un: 't', preco: 9200, grupo: 'prod' },
  combustiveis: { nome: 'Combustíveis', un: 'm³', preco: 5300, grupo: 'prod' },
  energia: { nome: 'Energia elétrica', un: 'MWh', preco: 420, grupo: 'rede' },
  agua: { nome: 'Água potável', un: 'm³', preco: 6, grupo: 'rede' }
};
export const CARGA = Object.keys(RES).filter((k) => RES[k].grupo !== 'rede');
const CAP_CAMINHAO = 18;        // toneladas por caminhão grande
const CAP_VUC = 6;              // caminhão pequeno de entrega para as lojas
const MAX_VIAGENS = 36;         // caminhões de carga ao mesmo tempo
const FRETE_KM = 2.6;           // R$ por tonelada por km
// consumo de cada morador por dia
const PER_CAPITA = { alimentos: 0.0011, industrializados: 0.00022, combustiveis: 0.00028 };

const zero = () => Object.fromEntries(CARGA.map((k) => [k, 0]));
export function novoDia() { return { prod: zero(), cons: zero(), imp: zero(), exp: zero(), impValor: 0, expValor: 0, frete: 0, viagens: 0, entregas: 0 }; }

export const Rec = {
  hoje: novoDia(), ontem: null, viagens: [], ver: 0, ultimaHora: -1, aviso: {},
  preco: {}, // preço de hoje no mercado local
  init() {
    if (!G.rec) G.rec = { hist: [], transito: [], expHoje: zero(), impHoje: zero() };
    // carga que estava na estrada quando o jogo foi salvo volta para a origem
    for (const t of G.rec.transito || []) { const b = G.buildings.get(t.de); if (b) addEst(b, t.res, t.q); }
    G.rec.transito = [];
    this.viagens = [];
    this.hoje = novoDia();
    this.ontem = G.rec.hist.length ? G.rec.hist[G.rec.hist.length - 1] : null;
    for (const b of G.buildings.values()) iniciaPredio(b);
    this.precos();
  },
  // ---------- preços: base de fora x oferta e procura da cidade ----------
  precos() {
    const h = this.ontem || this.hoje;
    for (const k of CARGA) {
      const base = RES[k].preco;
      const of = (h.prod[k] || 0) + (h.imp[k] || 0), pr = (h.cons[k] || 0) + (h.exp[k] || 0);
      const local = base * (1 + 0.3 * Math.tanh(((pr - of) / (pr + of + 20)) * 2));
      this.preco[k] = Math.round(local);
    }
  },
  // quem paga quanto para vender lá fora: quanto mais a cidade vende no dia, menos pagam
  precoExport(k) { const ja = G.rec.expHoje[k] || 0; return RES[k].preco * 0.9 / (1 + ja / 400); },
  precoImport(k) { const ja = G.rec.impHoje[k] || 0; return RES[k].preco * 1.12 * (1 + ja / 600); },
  // ---------- relógio ----------
  hora() {
    updateComponents();
    this.limpaSaidas();
    produzir(1 / 24);
    vendasDoComercio(1 / 24);
    obrasPedemMateriais();
    this.despacha();
    combustivelTermo(1 / 24);
    this.ver++;
  },
  dia() {
    const d = this.hoje;
    d.dia = G.day;
    G.rec.hist.push(d); if (G.rec.hist.length > 60) G.rec.hist.shift();
    this.ontem = d; this.hoje = novoDia();
    G.rec.expHoje = zero(); G.rec.impHoje = zero();
    this.precos();
  },
  limpaSaidas() {
    // viagens cujo caminhão sumiu sem avisar (ex.: rua demolida) devolvem a carga
    this.viagens = this.viagens.filter((v) => {
      if (v.veh && v.veh.dead && !v.fim) { devolve(v); return false; }
      return !v.fim;
    });
    G.rec.transito = this.viagens.filter((v) => v.de).map((v) => ({ de: v.de, res: v.res, q: v.q }));
  },
  // ---------- despacho dos caminhões ----------
  despacha() {
    const fora = saida();
    const blds = [...G.buildings.values()].filter((b) => b.st === ST_OK && b.acc >= 0);
    const prods = [], fabricas = [], armazens = [], lojas = [], privadas = [];
    for (const b of blds) {
      const m = MODEL_BY_ID(b.m);
      if (m.prod) {
        if (m.prod.tipo === 'armazem') armazens.push(b);
        else if (m.prod.tipo === 'fabrica') fabricas.push(b);
        prods.push(b);
      } else if (m.jobType === 'ind' && !m.svc) privadas.push(b);
      else if (lojaRecebe(m)) lojas.push(b);
      else if (m.svc && m.svc.combustivel) fabricas.push(b);
    }
    let livres = MAX_VIAGENS - this.viagens.length;
    const comp = (b) => Net.comp[b.acc];
    // 1) fábricas pedem insumos (do armazém, de quem produz ou de fora)
    for (const f of fabricas) {
      if (livres <= 0) break;
      for (const [k, q] of Object.entries(entradas(f))) {
        if (livres <= 0) break;
        const tem = (f.est[k] || 0) + chegando(f, k);
        const cap = capDe(f);
        if (tem >= q * 1.5 || tem >= cap * 0.6) continue;
        const quer = Math.min(CAP_CAMINHAO, cap * 0.7 - tem);
        if (quer < 2) continue;
        const fonte = melhorFonte(k, f, [...armazens, ...prods], quer * 0.5);
        if (fonte) { if (this.envia(fonte, f, k, Math.min(quer, fonte.est[k]), 'caminhao')) livres--; }
        else if (fora >= 0 && Net.comp[fora] === comp(f)) { if (this.importa(f, k, quer)) livres--; }
      }
    }
    // 2) quem produz manda o que juntou: para a fábrica que precisa, para o armazém ou para fora
    for (const p of [...prods, ...privadas]) {
      if (livres <= 0) break;
      const m = MODEL_BY_ID(p.m);
      if (m.prod && m.prod.tipo === 'armazem') continue;
      for (const k of Object.keys(p.est || {})) {
        const q = p.est[k];
        if (q < Math.min(CAP_CAMINHAO, capDe(p) * 0.5)) continue;
        const carga = Math.min(CAP_CAMINHAO, q);
        const dest = melhorDestino(k, p, fabricas, armazens, carga);
        if (dest) { if (this.envia(p, dest, k, carga, 'caminhao')) livres--; }
        else if (fora >= 0 && Net.comp[fora] === comp(p) && (q >= capDe(p) * 0.8 || RES[k].grupo !== 'prod' || !lojas.length)) { if (this.exporta(p, k, carga)) livres--; }
        if (livres <= 0) break;
      }
    }
    // 3) armazém cheio demais exporta a sobra
    for (const a of armazens) {
      if (livres <= 0) break;
      const tot = totalEst(a), cap = capDe(a);
      if (tot < cap * 0.85 || fora < 0 || Net.comp[fora] !== comp(a)) continue;
      const k = Object.keys(a.est).sort((x, y) => a.est[y] - a.est[x])[0];
      if (k && a.est[k] >= 4) { if (this.exporta(a, k, Math.min(CAP_CAMINHAO, a.est[k]))) livres--; }
    }
    // 4) lojas e postos pedem mercadoria (centro de distribuição > fábrica > indústria do bairro > de fora)
    lojas.sort((a, b) => abastK(a) - abastK(b));
    const fontesLoja = [...armazens, ...prods, ...privadas];
    for (const l of lojas) {
      if (livres <= 0) break;
      for (const k of lojaProdutos(MODEL_BY_ID(l.m))) {
        const tem = (l.est[k] || 0) + chegando(l, k), cap = capLoja(l, k);
        if (tem > cap * 0.35) continue;
        const quer = Math.min(CAP_VUC, cap - tem);
        if (quer < 0.3) continue;
        const fonte = melhorFonte(k, l, fontesLoja, Math.min(quer, 1));
        if (fonte) { if (this.envia(fonte, l, k, Math.min(quer, fonte.est[k]), 'entrega')) livres--; }
        else if (fora >= 0 && Net.comp[fora] === comp(l)) { if (this.importa(l, k, quer, true)) livres--; }
        if (livres <= 0) break;
      }
    }
  },
  // ---------- uma viagem ----------
  envia(de, para, k, q, tipo) {
    q = Math.round(q * 10) / 10;
    if (q <= 0 || (de.est[k] || 0) < q - 1e-6) return false;
    const v = { de: de.id, para: para.id, res: k, q, tipo, t0: G.day * 1440 + G.minute };
    const veh = Traffic.spawn(tipo, de.acc, para.acc, { kind: 'carga', color: corCarga(k), park: true, onArrive: (vv, abort) => this.chega(v, abort) });
    if (!veh) return false;
    de.est[k] -= q;
    para.vem = para.vem || {}; para.vem[k] = (para.vem[k] || 0) + q;
    v.veh = veh; veh.carga = { res: k, q };
    this.viagens.push(v); this.hoje.viagens++;
    return true;
  },
  exporta(de, k, q) {
    q = Math.min(q, de.est[k] || 0);
    if (q < 1) return false;
    const fora = saida(); if (fora < 0) return false;
    const v = { de: de.id, para: null, fora: true, res: k, q, tipo: 'caminhao', t0: G.day * 1440 + G.minute };
    const veh = Traffic.spawn('caminhao', de.acc, fora, { kind: 'carga', color: corCarga(k), park: false, onArrive: (vv, abort) => this.chega(v, abort) });
    if (!veh) return false;
    de.est[k] -= q;
    v.veh = veh; v.km = (veh.path ? veh.path.length : 20) * 0.014;
    this.viagens.push(v); this.hoje.viagens++;
    return true;
  },
  importa(para, k, q, privado = false) {
    const fora = saida(); if (fora < 0) return false;
    q = Math.round(q * 10) / 10;
    const preco = this.precoImport(k) * q;
    if (!privado && !canAfford(preco)) { this.avisa('dinheiro', 'Sem dinheiro para comprar insumos de fora. As fábricas vão parar.'); return false; }
    const v = { de: null, para: para.id, fora: true, imp: true, res: k, q, tipo: privado ? 'entrega' : 'caminhao', privado, t0: G.day * 1440 + G.minute };
    const veh = Traffic.spawn(v.tipo, fora, para.acc, { kind: 'carga', color: corCarga(k), park: true, onArrive: (vv, abort) => this.chega(v, abort) });
    if (!veh) return false;
    v.km = (veh.path ? veh.path.length : 20) * 0.014;
    const frete = q * v.km * FRETE_KM;
    // a prefeitura paga o que compra para as fábricas dela; as lojas pagam do próprio bolso
    if (!privado) addMoney(-(preco + frete), 'Importação de insumos');
    G.rec.impHoje[k] = (G.rec.impHoje[k] || 0) + q;
    this.hoje.imp[k] += q; this.hoje.impValor += preco; this.hoje.frete += frete;
    para.vem = para.vem || {}; para.vem[k] = (para.vem[k] || 0) + q;
    v.veh = veh; veh.carga = { res: k, q };
    this.viagens.push(v); this.hoje.viagens++;
    return true;
  },
  chega(v, abort) {
    if (v.fim) return;
    v.fim = true;
    const para = v.para ? G.buildings.get(v.para) : null;
    if (para && para.vem) para.vem[v.res] = Math.max(0, (para.vem[v.res] || 0) - v.q);
    if (abort) { devolve(v); return; }
    if (v.fora && !v.imp) {
      // vendeu lá fora: só agora o dinheiro entra (a carga chegou na saída da cidade)
      const preco = this.precoExport(v.res) * v.q;
      const frete = v.q * (v.km || 1) * FRETE_KM;
      addMoney(preco - frete, 'Exportação de produtos');
      G.rec.expHoje[v.res] = (G.rec.expHoje[v.res] || 0) + v.q;
      this.hoje.exp[v.res] += v.q; this.hoje.expValor += preco; this.hoje.frete += frete;
      this.hoje.entregas++;
      return;
    }
    if (!para) { devolve(v); return; }
    addEst(para, v.res, v.q);
    if (v.privado) para.importado = (para.importado || 0) + v.q;
    this.hoje.entregas++;
    Bus.emit('carga-entregue', v);
  },
  avisa(chave, txt) {
    const h = G.day * 24 + Math.floor(G.minute / 60);
    if (this.aviso[chave] && h - this.aviso[chave] < 12) return;
    this.aviso[chave] = h;
    Bus.emit('notice', { tipo: 'aviso', txt });
  },
  // ---------- resumos para os painéis ----------
  estoques() {
    const t = zero();
    for (const b of G.buildings.values()) if (b.est) for (const k of Object.keys(b.est)) if (t[k] !== undefined) t[k] += b.est[k];
    return t;
  },
  emTransito() { const t = zero(); for (const v of this.viagens) if (!v.fim) t[v.res] += v.q; return t; },
  resumo() {
    const est = this.estoques(), tr = this.emTransito(), d = this.ontem || this.hoje, h = this.hoje;
    const frac = G.minute / 1440;
    const linhas = CARGA.map((k) => {
      // ontem completo; se ainda não houve um dia inteiro, projeta o de hoje
      const f = this.ontem ? 1 : Math.max(0.05, frac);
      const g = (o) => (this.ontem ? d[o][k] : h[o][k] / f);
      return { k, ...RES[k], prod: g('prod'), cons: g('cons'), imp: g('imp'), exp: g('exp'), est: est[k], transito: tr[k], preco: this.preco[k] || RES[k].preco };
    });
    const bal = (this.ontem ? d.expValor - d.impValor : (h.expValor - h.impValor));
    return { linhas, balanca: bal, impValor: this.ontem ? d.impValor : h.impValor, expValor: this.ontem ? d.expValor : h.expValor, viagens: this.viagens.length };
  }
};

// ---------- estoques de cada construção ----------
function iniciaPredio(b) {
  const m = MODEL_BY_ID(b.m);
  if (!b.est && (m.prod || lojaRecebe(m) || (m.jobType === 'ind' && !m.svc) || (m.svc && m.svc.combustivel))) {
    b.est = {};
    // lojas abrem com um pouco de mercadoria e a termelétrica com carvão para alguns dias
    if (lojaRecebe(m)) for (const k of lojaProdutos(m)) b.est[k] = capLoja(b, k) * 0.6;
    if (m.svc && m.svc.combustivel) b.est[m.svc.combustivel] = 80;
  }
  if (m.prod && m.prod.tipo === 'fazenda' && b.ciclo === undefined) b.ciclo = 0.1;
}
function addEst(b, k, q) { b.est = b.est || {}; b.est[k] = (b.est[k] || 0) + q; }
function totalEst(b) { let t = 0; for (const k in b.est || {}) t += b.est[k]; return t; }
function chegando(b, k) { return (b.vem && b.vem[k]) || 0; }
export function capDe(b) {
  const m = MODEL_BY_ID(b.m);
  if (m.prod) return m.prod.cap;
  if (m.svc && m.svc.combustivel) return 200;
  if (m.jobType === 'ind') return 30 + m.jobs * 0.6;
  return 10;
}
function devolve(v) {
  const de = v.de ? G.buildings.get(v.de) : null;
  if (de) addEst(de, v.res, v.q);
  else if (v.imp && !v.privado) { /* carga comprada que se perdeu: vira prejuízo */ }
}
function saida() {
  if (!G.highwayTiles || !G.highwayTiles.length) return -1;
  const a = G.highwayTiles[0];
  return connectedToOutside(a) ? a : -1;
}
function corCarga(k) {
  return new THREE.Color({ soja: 0xc9a227, milho: 0xe0b030, trigo: 0xd8b860, cana: 0x5a8a3a, madeira: 0x8a6440, pedra: 0x9a968c, areia: 0xd2bd8c, ferro: 0x8a4a32, carvao: 0x333333, petroleo: 0x222428, aco: 0x7a8188, alimentos: 0xf2f2ee, materiais: 0xc05030, industrializados: 0x2e6fb0, combustiveis: 0xe8e8e8 }[k] || 0xeeeeee);
}
export function entradas(b) {
  const m = MODEL_BY_ID(b.m);
  if (m.prod && m.prod.entra) return m.prod.entra;
  if (m.svc && m.svc.combustivel) return { [m.svc.combustivel]: m.svc.mw * 24 * m.svc.queima * 0.12 };
  return {};
}
// ---------- lojas ----------
const POSTOS = new Set(['posto', 'posto_rede']);
function lojaRecebe(m) { return m.jobType === 'com' && !m.svc && m.jobs > 0; }
function lojaProdutos(m) {
  if (m.g && m.g.t === 'posto') return ['combustiveis'];
  if (m.g && m.g.t === 'grande') return ['alimentos', 'industrializados'];
  return m.jobs > 12 ? ['alimentos', 'industrializados'] : ['alimentos'];
}
function capLoja(b, k) {
  const m = MODEL_BY_ID(b.m);
  const base = k === 'combustiveis' ? 12 : k === 'industrializados' ? 0.6 + m.jobs * 0.05 : 1 + m.jobs * 0.22;
  return base;
}
function abastK(b) { const m = MODEL_BY_ID(b.m); let t = 0, n = 0; for (const k of lojaProdutos(m)) { t += (b.est[k] || 0) / capLoja(b, k); n++; } return n ? t / n : 1; }
void POSTOS;

function melhorFonte(k, para, lista, minimo) {
  let best = null, bd = 1e9;
  const c = Net.comp[para.acc];
  for (const b of lista) {
    if (b === para || !b.est || (b.est[k] || 0) < minimo || Net.comp[b.acc] !== c) continue;
    const m = MODEL_BY_ID(b.m);
    // armazém de produto pronto e centro de distribuição têm preferência
    const pref = m.prod && m.prod.tipo === 'armazem' ? 0.6 : 1;
    const d = (Math.abs(b.x - para.x) + Math.abs(b.z - para.z)) * pref;
    if (d < bd) { bd = d; best = b; }
  }
  return best;
}
function melhorDestino(k, de, fabricas, armazens, q) {
  let best = null, bd = 1e9;
  const c = Net.comp[de.acc];
  for (const f of fabricas) {
    const e = entradas(f)[k];
    if (!e || Net.comp[f.acc] !== c) continue;
    const tem = (f.est[k] || 0) + chegando(f, k);
    if (tem + q > capDe(f)) continue;
    const d = Math.abs(f.x - de.x) + Math.abs(f.z - de.z);
    if (d < bd) { bd = d; best = f; }
  }
  if (best) return best;
  for (const a of armazens) {
    const m = MODEL_BY_ID(a.m);
    if (a === de || !m.prod.aceita.includes(k) || Net.comp[a.acc] !== c) continue;
    let vem = 0; for (const x in a.vem || {}) vem += a.vem[x];
    if (totalEst(a) + vem + q > m.prod.cap * 0.95) continue;
    const d = Math.abs(a.x - de.x) + Math.abs(a.z - de.z);
    if (d < bd) { bd = d; best = a; }
  }
  return best;
}

// ---------- produção de cada hora ----------
export function motivoParada(b) { return b.motivo || ''; }
function produzir(dt) {
  const H = Rec.hoje;
  for (const b of G.buildings.values()) {
    const m = MODEL_BY_ID(b.m);
    if (b.st !== ST_OK) { if (m.prod) { b.ritmo = 0; b.motivo = b.st === ST_OBRA ? 'Em construção' : 'Parada'; } continue; }
    if (!b.est) iniciaPredio(b);
    if (m.prod) {
      const P = m.prod;
      if (P.tipo === 'armazem') { b.ritmo = b.pw ? 1 : 0.5; b.motivo = b.pw ? '' : 'Sem energia: carga e descarga mais lenta'; continue; }
      // trabalhadores, energia e água
      const trab = Math.min(1, (b.workers || 0) / Math.max(1, m.jobs));
      let r = trab, motivo = '';
      if (trab < 0.05) motivo = 'Sem trabalhadores';
      if (!b.pw) { r = 0; motivo = 'Sem energia'; }
      else if (!b.wa) { r *= P.tipo === 'fazenda' ? 0.25 : 0.35; motivo = motivo || 'Sem água: produção reduzida'; }
      const cap = P.cap;
      if (P.tipo === 'fazenda') {
        // a lavoura cresce; na colheita a safra inteira entra no estoque
        const chuva = G.clima && G.clima.wet ? 1.05 : 1;
        const fase0 = b.ciclo || 0;
        let fase = fase0 + dt / P.ciclo * r * chuva;
        if (fase >= 1) {
          const safra = Object.entries(P.sai);
          const total = safra.reduce((a, [, q]) => a + q * P.ciclo, 0);
          if (totalEst(b) + total * 0.5 > cap) { fase = 0.999; motivo = 'Silo da fazenda cheio: esperando caminhão'; r = 0; }
          else {
            for (const [k, q] of safra) { const v = q * P.ciclo; addEst(b, k, v); H.prod[k] += v; }
            fase = 0;
            b.safras = (b.safras || 0) + 1;
          }
        }
        b.ciclo = fase;
        b.ritmo = r; b.motivo = motivo; b.efic = r;
        continue;
      }
      // extração e fábricas: o quanto dá para produzir nesta hora
      let k2 = r;
      if (totalEst(b) >= cap * 0.98) { k2 = 0; motivo = 'Estoque cheio: esperando caminhão'; }
      const ent = P.entra || {};
      for (const [k, q] of Object.entries(ent)) {
        const precisa = q * dt * k2;
        if (precisa <= 0) continue;
        const tem = b.est[k] || 0;
        if (tem < precisa) { const f = tem / precisa; if (f < k2 / (k2 || 1)) { k2 *= f; motivo = `Falta ${RES[k].nome.toLowerCase()}`; } }
      }
      for (const [k, q] of Object.entries(ent)) { const v = q * dt * k2; b.est[k] = Math.max(0, (b.est[k] || 0) - v); H.cons[k] += v; }
      for (const [k, q] of Object.entries(P.sai)) { const v = q * dt * k2; addEst(b, k, v); H.prod[k] += v; }
      b.ritmo = k2; b.efic = k2; b.motivo = k2 > 0.97 ? '' : motivo || (k2 < 1 ? 'Poucos trabalhadores' : '');
      b.receitaDia = Object.entries(P.sai).reduce((a, [k, q]) => a + q * k2 * (Rec.preco[k] || RES[k].preco), 0);
      b.custoDia = Object.entries(ent).reduce((a, [k, q]) => a + q * k2 * (Rec.preco[k] || RES[k].preco), 0) + (m.manut || 0);
      continue;
    }
    // indústria particular do bairro: transforma trabalho em produtos industrializados
    if (m.jobType === 'ind' && !m.svc) {
      const q = (b.workers || 0) * 0.016 * (b.pw ? 1 : 0.3) * (b.wa ? 1 : 0.7) * dt;
      if (totalEst(b) < capDe(b)) { addEst(b, 'industrializados', q); H.prod.industrializados += q; }
    }
  }
}
// ---------- consumo da população nas lojas ----------
function vendasDoComercio(dt) {
  const H = Rec.hoje;
  let moradores = 0;
  for (const b of G.buildings.values()) moradores += b.residents || 0;
  moradores += (G.stats.visitors || 0) * 0.2;
  const lojas = [];
  const peso = {};
  for (const b of G.buildings.values()) {
    const m = MODEL_BY_ID(b.m);
    if (b.st !== ST_OK || !lojaRecebe(m)) continue;
    if (!b.est) iniciaPredio(b);
    lojas.push(b);
    for (const k of lojaProdutos(m)) peso[k] = (peso[k] || 0) + m.jobs * (b.sales ?? 0.7);
  }
  let pedido = 0, vendido = 0;
  for (const b of lojas) {
    const m = MODEL_BY_ID(b.m);
    let pb = 0, vb = 0;
    for (const k of lojaProdutos(m)) {
      const total = moradores * PER_CAPITA[k] * dt;
      const parte = peso[k] ? total * m.jobs * (b.sales ?? 0.7) / peso[k] : 0;
      const v = Math.min(parte, b.est[k] || 0);
      b.est[k] = (b.est[k] || 0) - v;
      H.cons[k] += v;
      pb += parte; vb += v;
    }
    pedido += pb; vendido += vb;
    // abastecimento da loja: suaviza para não pular de hora em hora
    const a = pb > 0 ? vb / pb : 1;
    b.abast = b.abast === undefined ? a : b.abast * 0.7 + a * 0.3;
  }
  Rec.abastCidade = pedido > 0 ? vendido / pedido : 1;
}
// ---------- obras compram materiais de construção ----------
function obrasPedemMateriais() {
  const fontes = [];
  for (const b of G.buildings.values()) {
    if (b.st !== ST_OK || !b.est || (b.est.materiais || 0) < 2 || b.acc < 0) continue;
    const m = MODEL_BY_ID(b.m);
    if (m.prod) fontes.push(b);
  }
  for (const b of G.buildings.values()) {
    if (b.st !== ST_OBRA || b.matPedido || b.acc < 0) continue;
    const m = MODEL_BY_ID(b.m);
    const precisa = Math.max(1.5, Math.min(18, m.w * m.d * (m.floors || 1) * 0.9));
    b.matPedido = true;
    const f = melhorFonte('materiais', b, fontes, Math.min(precisa, 2));
    if (f && Rec.viagens.length < MAX_VIAGENS) {
      const q = Math.min(precisa, f.est.materiais);
      if (Rec.envia(f, b, 'materiais', q, q > CAP_VUC ? 'caminhao' : 'entrega')) {
        // a obra gasta o material assim que ele chega
        b.matQ = q;
      }
    } else {
      // sem material na cidade, a construtora compra de fora (conta como importação, paga pela construtora)
      Rec.hoje.imp.materiais += precisa; Rec.hoje.cons.materiais += precisa;
      Rec.hoje.impValor += precisa * Rec.precoImport('materiais');
    }
  }
}
Bus.on('carga-entregue', (v) => {
  const b = G.buildings.get(v.para);
  if (b && v.res === 'materiais' && b.matQ && b.st === ST_OBRA) {
    const q = Math.min(b.est.materiais || 0, b.matQ);
    b.est.materiais -= q; Rec.hoje.cons.materiais += q;
    b.prog = Math.min(0.97, b.prog + 0.08); // material na obra acelera a construção
    b.matQ = 0;
  }
});
// ---------- termelétrica queima carvão ----------
function combustivelTermo(dt) {
  for (const b of G.buildings.values()) {
    const m = MODEL_BY_ID(b.m); const s = m.svc;
    if (!s || !s.combustivel || b.st !== ST_OK) continue;
    if (!b.est) iniciaPredio(b);
    const mwh = (b.mwNow || 0) * 24 * dt;
    const precisa = mwh * s.queima * 0.12;
    const tem = b.est[s.combustivel] || 0;
    const usa = Math.min(tem, precisa);
    b.est[s.combustivel] = tem - usa;
    Rec.hoje.cons[s.combustivel] += usa;
    const f = precisa > 0 ? usa / precisa : 1;
    const ok = tem - usa > 0.5 ? 1 : Math.max(0.0, f);
    if (Math.abs((b.combOk ?? 1) - ok) > 0.05) S.dirtyNet = true;
    b.combOk = ok;
    if (ok < 0.5) Rec.avisa('carvao', 'A termelétrica está sem carvão. Ligue a cidade à rodovia para comprar de fora ou construa uma mina de carvão.');
  }
}
void solarFactor;
