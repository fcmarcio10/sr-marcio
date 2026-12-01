// Mobilidade: cada viagem tem motivo, origem, destino, meio de transporte, rota, previsão de chegada
// e estado. A chegada tem efeito de verdade: o trabalhador entra no serviço (presença conta na
// produção), quem vai às compras paga do bolso da família, o estoque da loja baixa e a receita sobe.
// Uma amostra das viagens aparece na tela (carros, motos, pedestres, ônibus); as outras andam no
// tempo calculado (mesma origem, destino e duração), então tudo continua coerente longe da câmera.
import { GRID, TILE, ROAD_TYPES, DX, DZ } from '../core/config.js';
import { G, cx, cz } from '../core/state.js';
import { MODEL_BY_ID } from '../buildings/catalog.js';
import { ST_OK } from '../buildings/buildings.js';
import { isIntersection, isBridge, linkTo } from '../roads/roads.js';
import { Net } from '../roads/pathfinding.js';
import { Pop } from './population.js';
import { Rec, RES } from './recursos.js';
import { addMoney } from './economy.js';
import { hash1 } from '../core/util.js';

export const MOTIVO = { 1: 'trabalho', 2: 'casa', 3: 'escola', 4: 'compras', 5: 'lazer', 6: 'padaria', 7: 'procurar emprego', 8: 'farmácia', 9: 'academia', 10: 'restaurante' };
const SALARIO = { ind: [70, 95, 125, 170], com: [65, 85, 110, 150], off: [90, 120, 170, 260], pub: [80, 105, 140, 210] };
const TAXA_VENDA = 0.06;   // imposto municipal sobre as vendas do comércio
const agoraMin = () => G.day * 1440 + G.minute;

// tipos de comércio e o que cada um vende ao cliente
const MERCADO = new Set(['mercadinho', 'supermercado', 'atacadista', 'hortifruti', 'acougue', 'mercado_rede', 'hipermercado']);
const COMIDA = new Set(['padaria', 'lanchonete', 'restaurante', 'pizzaria', 'churrascaria', 'boteco', 'sorveteria', 'cafeteria']);
const FARMACIA = new Set(['farmacia', 'farmacia_rede', 'drogaria']);
export function tipoLoja(m) {
  if (m.g && m.g.t === 'posto') return 'posto';
  if (FARMACIA.has(m.key)) return 'farmacia';
  if (COMIDA.has(m.key)) return m.key === 'padaria' ? 'padaria' : 'comida';
  if (MERCADO.has(m.key) || /mercad/.test(m.key)) return 'mercado';
  if (/academia/.test(m.key)) return 'academia';
  return 'loja';
}
// porta da construção: no meio da fachada virada para a rua de acesso (o pedestre some ali, não na parede)
export function portaDe(b) {
  if (b.acc < 0) return [b.wx, b.wz];
  const ax = cx(b.acc % GRID), az = cz((b.acc / GRID) | 0);
  const dx = ax - b.wx, dz = az - b.wz;
  const hw = b.w * TILE / 2, hd = b.d * TILE / 2;
  if (Math.abs(dx) / hw > Math.abs(dz) / hd) return [b.wx + Math.sign(dx) * (hw - 0.6), b.wz + Math.max(-hd + 2, Math.min(hd - 2, dz * 0.3))];
  return [b.wx + Math.max(-hw + 2, Math.min(hw - 2, dx * 0.3)), b.wz + Math.sign(dz) * (hd - 0.6)];
}

export const Mob = {
  ativas: new Map(), agenda: new Map(), nextId: 1, vagasRua: new Map(),
  hoje: null, ontem: null,
  init() {
    this.ativas = new Map(); this.agenda = new Map(); this.vagasRua = new Map();
    if (!G.familias) G.familias = {};
    this.hoje = this.novoDia(); this.ontem = G.mobOntem || null;
    for (const b of G.buildings.values()) { b._pres = null; b.presentes = 0; }
  },
  novoDia() { return { iniciadas: 0, chegadas: 0, porMotivo: {}, porModo: { pe: 0, carro: 0, moto: 0, onibus: 0 }, tempoSoma: 0, tempoN: 0, compras: 0, valorCompras: 0, semProduto: 0, semVaga: 0, trocouLoja: 0, desvios: 0, atrasos: 0 }; },
  familia(hh) {
    let f = G.familias[hh];
    if (!f) { f = G.familias[hh] = { saldo: 500, ult: {} }; }
    return f;
  },
  // ---------- começa uma viagem ----------
  inicia(c, tipo, de, para, modo, extra = {}) {
    // a viagem anterior desta pessoa termina antes da nova começar (nada fica pendurado)
    const velha = this.porPessoa(c);
    if (velha) this.chegou(velha, true);
    const dist = Math.abs(para.x - de.x) + Math.abs(para.z - de.z);
    const cong = this.congestao || 0;
    const vel = modo === 'carro' || modo === 'carona' ? 9 * (1 - cong * 0.6) : modo === 'moto' ? 10 * (1 - cong * 0.35) : modo === 'onibus' ? 6 * (1 - cong * 0.5) : 1.3;
    const min = Math.max(2, dist * 1.25 * TILE / vel / 60 + (modo === 'onibus' ? 8 : 0) + (modo === 'carro' || modo === 'carona' ? 2 : 0));
    const rec = { id: this.nextId++, c, tipo, motivo: MOTIVO[tipo] || '', de: de.id, para: para.id, modo, inicio: agoraMin(), eta: agoraMin() + Math.round(min), dist, estado: 'a caminho', visual: false, tent: 0, ...extra };
    this.ativas.set(rec.id, rec);
    this.agendar(rec, rec.eta);
    const H = this.hoje;
    H.iniciadas++; H.porMotivo[rec.motivo] = (H.porMotivo[rec.motivo] || 0) + 1; H.porModo[modo === 'onibus' ? 'onibus' : modo === 'pe' ? 'pe' : modo]++;
    // custo da viagem para a família: passagem, combustível
    const f = this.familia(Pop.hh[c]);
    if (modo === 'onibus') f.saldo -= 4.5;
    else if (modo === 'carro') f.saldo -= dist * TILE / 1000 * 0.9;
    else if (modo === 'moto') f.saldo -= dist * TILE / 1000 * 0.35;
    // saiu do trabalho: deixa de estar presente
    if (tipo === 2 || tipo === 4 || tipo === 10) { const w = G.buildings.get(de.id); if (w && w._pres && w._pres.delete(c)) w.presentes = w._pres.size; }
    return rec;
  },
  agendar(rec, min) { let l = this.agenda.get(min); if (!l) { l = []; this.agenda.set(min, l); } l.push(rec.id); },
  porPessoa(c) { for (const r of this.ativas.values()) if (r.c === c && !r.fim) return r; return null; },
  // ---------- chegada (do agente na tela ou pelo tempo calculado) ----------
  chegou(rec, forcado = false) {
    if (!rec || rec.fim) return;
    if (rec.aoFim) { const f = rec.aoFim; rec.aoFim = null; f(); }
    const para = G.buildings.get(rec.para);
    if (!para) { this.fecha(rec, 'destino sumiu'); return; }
    if (rec.tipo === 1) {
      // entrou no trabalho
      (para._pres ||= new Set()).add(rec.c); para.presentes = para._pres.size;
      para.chegHoje = (para.chegHoje || 0) + 1;
      if (rec.entrada !== undefined && agoraMin() % 1440 > rec.entrada + 20) { para.atrasosHoje = (para.atrasosHoje || 0) + 1; this.hoje.atrasos++; }
    } else if ([4, 6, 8, 10, 9].includes(rec.tipo)) {
      // compra mesmo se a próxima viagem já começou (a pessoa passou na loja antes)
      const r = this.compra(rec, para);
      if (r === 'semProduto' && rec.tent < 1 && !forcado) {
        // sem mercadoria: procura outra loja do mesmo tipo
        const alt = this.escolheLoja(rec.c, rec.tipo, para, para.id);
        if (alt) { this.hoje.trocouLoja++; rec.tent++; rec.de = para.id; rec.para = alt.id; rec.estado = 'indo a outra loja'; rec.visual = false; const d = Math.abs(alt.x - para.x) + Math.abs(alt.z - para.z); rec.eta = agoraMin() + Math.max(3, Math.round(d * 1.25 * TILE / 6 / 60)); this.agendar(rec, rec.eta); return; }
      }
    }
    this.fecha(rec, forcado ? 'encerrada' : 'chegou');
  },
  fecha(rec, estado) {
    rec.fim = true; rec.estado = estado;
    this.ativas.delete(rec.id);
    const dur = agoraMin() - rec.inicio;
    this.hoje.chegadas++;
    if (rec.tipo === 1 && dur > 0) { this.hoje.tempoSoma += dur; this.hoje.tempoN++; }
  },
  // ---------- compra de verdade: estoque, dinheiro da família, receita da loja ----------
  compra(rec, loja) {
    const m = MODEL_BY_ID(loja.m);
    const tipo = tipoLoja(m);
    const c = rec.c, hh = Pop.hh[c];
    const f = this.familia(hh);
    const membros = Math.max(1, rec.membros || 1);
    const dia = G.day;
    const pedido = [];
    const dias = (k) => Math.max(1, Math.min(8, dia - (f.ult[k] ?? (dia - 3))));
    if (tipo === 'mercado') { pedido.push(['alimentos', membros * 1.1 * dias('alimentos'), 1.3]); if ((loja.est || {}).industrializados !== undefined) pedido.push(['industrializados', membros * 0.22 * dias('industrializados'), 1.35]); }
    else if (tipo === 'padaria') pedido.push(['alimentos', 0.9 * membros, 2.2]);
    else if (tipo === 'comida') pedido.push(['alimentos', 0.6, 3.6]);
    else if (tipo === 'farmacia') pedido.push(['industrializados', 0.15, 4.0]);
    else if (tipo === 'posto') pedido.push(['combustiveis', 30, 1.25]);
    else if (tipo === 'academia') { const v = 6; loja.receitaHoje = (loja.receitaHoje || 0) + v; loja.clientesHoje = (loja.clientesHoje || 0) + 1; f.saldo -= v; return 'ok'; }
    else pedido.push(['industrializados', 0.4, 1.8]);
    let gasto = 0, pediu = 0, levou = 0;
    for (const [k, kg, markup] of pedido) {
      const preco = (Rec.preco[k] || RES[k].preco) / 1000 * markup * (1 + 0.12 * (m.wealth - 1)); // R$ por kg (ou litro)
      let q = kg / 1000; // toneladas
      const tem = (loja.est && loja.est[k]) || 0;
      pediu += q;
      q = Math.min(q, tem);
      // só leva o que cabe no bolso
      const podeGastar = Math.max(0, f.saldo + 300);
      q = Math.min(q, podeGastar / Math.max(0.001, preco * 1000));
      if (q <= 1e-6) continue;
      loja.est[k] = tem - q;
      Rec.hoje.cons[k] += q;
      const v = q * 1000 * preco;
      gasto += v; levou += q;
      if (tipo === 'mercado') f.ult[k] = dia;
    }
    loja.clientesHoje = (loja.clientesHoje || 0) + 1;
    const ok = pediu > 0 ? levou / pediu : 1;
    loja.abast = loja.abast === undefined ? ok : loja.abast * 0.85 + ok * 0.15;
    if (levou <= 1e-6) { loja.faltasHoje = (loja.faltasHoje || 0) + 1; this.hoje.semProduto++; return 'semProduto'; }
    f.saldo -= gasto;
    loja.receitaHoje = (loja.receitaHoje || 0) + gasto;
    loja.caixa = (loja.caixa || 0) + gasto * (1 - TAXA_VENDA);
    addMoney(gasto * TAXA_VENDA, 'Imposto sobre vendas');
    this.hoje.compras++; this.hoje.valorCompras += gasto;
    return 'ok';
  },
  // ---------- escolha da loja: distância, preço, estoque, preferência e bolso ----------
  escolheLoja(c, tipo, perto, evita = -1) {
    const lista = this.lojasPorTipo(tipo);
    if (!lista.length) return null;
    const f = this.familia(Pop.hh[c]);
    const pobre = Pop.wealth[c] <= 1 || f.saldo < 150;
    const seed = Pop.seed[c];
    let best = null, bs = 1e9;
    const n = Math.min(lista.length, 14);
    for (let k = 0; k < n; k++) {
      const b = lista.length <= 14 ? lista[k] : lista[Math.floor(hash1(seed * 13 + G.day * 7 + k, c) * lista.length)];
      if (b.id === evita || b.acc < 0) continue;
      const m = MODEL_BY_ID(b.m);
      const d = Math.abs(b.x - perto.x) + Math.abs(b.z - perto.z);
      if (d > 70) continue;
      const caro = (m.wealth - 1) * (pobre ? 0.9 : 0.15);
      const sem = b.abast !== undefined && b.abast < 0.3 ? 1.5 : 0;
      const gosto = hash1(seed, b.id) * 1.2;             // cada um tem as lojas de que gosta mais
      const grande = m.g && m.g.t === 'grande' ? -0.4 : 0; // mais variedade
      const s = d / TILE + caro + sem + gosto + grande;
      if (s < bs) { bs = s; best = b; }
    }
    return best;
  },
  _lojas: null, _lojasVer: -1,
  lojasPorTipo(tipo) {
    if (this._lojasVer !== G.nextBld) {
      this._lojasVer = G.nextBld;
      const L = { mercado: [], padaria: [], comida: [], farmacia: [], academia: [], loja: [], posto: [], lazer: [] };
      for (const b of G.buildings.values()) {
        if (b.st !== ST_OK) continue;
        const m = MODEL_BY_ID(b.m);
        if (m.jobType === 'com' && !m.svc) L[tipoLoja(m)].push(b);
        if ((m.cat === 'lazer' && m.svc && m.svc.tipo === 'parque') || (m.cat === 'pub' && m.svc && m.svc.tipo === 'lazer')) L.lazer.push(b);
      }
      this._lojas = L;
    }
    const L = this._lojas;
    const map = { 4: 'mercado', 6: 'padaria', 8: 'farmacia', 9: 'academia', 10: 'comida', 5: 'lazer' };
    const k = map[tipo] || 'loja';
    if (L[k].length) return L[k];
    if (k === 'padaria') return L.mercado.length ? L.mercado : L.comida;
    if (k === 'mercado') return L.loja;
    return L.loja;
  },
  // ---------- estacionamento: estacionamento público, vaga na rua, garagem ----------
  capRua(i) {
    const T = ROAD_TYPES[G.road[i]];
    if (!T || !T.sidewalk || isIntersection(i) || isBridge(i)) return 0;
    return T.cls <= 2 ? 4 : T.cls === 3 ? 2 : 0;
  },
  procuraVaga(dest, lotes) {
    // 1) estacionamento a até 5 lotes; 2) vaga na rua a até 3 lotes do acesso; 3) mais longe (até 6)
    for (const lot of lotes) {
      const vag = MODEL_BY_ID(lot.m).svc.vagas;
      if ((lot.occ || 0) < vag && Math.abs(lot.x - dest.x) + Math.abs(lot.z - dest.z) <= 5) { lot.occ = (lot.occ || 0) + 1; lot.usedToday = (lot.usedToday || 0) + 1; return { lot: lot.id, tile: lot.acc }; }
    }
    const m = MODEL_BY_ID(dest.m);
    if (m.g && (m.g.t === 'grande' || m.g.carros)) return { garagem: true, tile: dest.acc }; // estacionamento próprio do lugar
    if (m.households) return { garagem: true, tile: dest.acc };
    for (const raio of [3, 6]) {
      const t = this.vagaRuaPerto(dest.acc, raio);
      if (t >= 0) { this.vagasRua.set(t, (this.vagasRua.get(t) || 0) + 1); return { rua: t, tile: t }; }
    }
    return null;
  },
  vagaRuaPerto(ini, raio) {
    if (ini < 0) return -1;
    const vis = new Map([[ini, 0]]), q = [ini];
    while (q.length) {
      const i = q.shift(); const d = vis.get(i);
      if (this.capRua(i) > (this.vagasRua.get(i) || 0)) return i;
      if (d >= raio) continue;
      for (let k = 0; k < 4; k++) { if (!linkTo(i, k)) continue; const j = i + DZ[k] * GRID + DX[k]; if (!vis.has(j)) { vis.set(j, d + 1); q.push(j); } }
    }
    return -1;
  },
  liberaVaga(v) {
    if (!v) return;
    if (v.lot) { const lot = G.buildings.get(v.lot); if (lot) lot.occ = Math.max(0, (lot.occ || 1) - 1); }
    if (v.rua !== undefined) { const n = (this.vagasRua.get(v.rua) || 1) - 1; if (n > 0) this.vagasRua.set(v.rua, n); else this.vagasRua.delete(v.rua); }
  },
  // ---------- relógio ----------
  minuto() {
    const t = agoraMin();
    const l = this.agenda.get(t);
    if (l) {
      this.agenda.delete(t);
      for (const id of l) {
        const rec = this.ativas.get(id);
        if (!rec || rec.fim) continue;
        // na tela: espera o agente chegar (com folga); sem agente: chega no tempo calculado
        if (rec.visual && t < rec.eta + 240) { this.agendar(rec, t + 30); continue; }
        if (rec.eta !== t && rec.eta > t) continue;
        this.chegou(rec);
      }
    }
    // a cada hora, os agendamentos esquecidos (minutos que passaram em saltos) são resolvidos
    if (G.minute % 60 === 0) for (const [k, ids] of this.agenda) if (k < t) { this.agenda.delete(k); for (const id of ids) { const r = this.ativas.get(id); if (r && !r.fim && (!r.visual || t > r.eta + 240)) this.chegou(r); else if (r && !r.fim) this.agendar(r, t + 30); } }
  },
  dia() {
    // salários entram na conta das famílias; frequência do dia vira a produtividade de amanhã
    for (let c = 0; c < Pop.n; c++) {
      if (!Pop.alive[c]) continue;
      const w = Pop.work[c];
      const f = this.familia(Pop.hh[c]);
      if (w >= 0) { const b = G.buildings.get(w); const jt = b ? MODEL_BY_ID(b.m).jobType : 'com'; f.saldo += (SALARIO[jt] || SALARIO.com)[Pop.edu[c]] * (b && b.freq !== undefined ? 0.6 + 0.4 * b.freq : 1); }
      else if (Pop.age[c] === 4) f.saldo += 55; // aposentadoria
    }
    for (const f of Object.values(G.familias)) f.saldo = Math.min(f.saldo, 30000);
    for (const b of G.buildings.values()) {
      if (b.esperados) b.freq = Math.min(1, (b.chegHoje || 0) / b.esperados);
      b.ontem = { chegadas: b.chegHoje || 0, esperados: b.esperados || 0, atrasos: b.atrasosHoje || 0, receita: b.receitaHoje || 0, clientes: b.clientesHoje || 0, faltas: b.faltasHoje || 0 };
      b.chegHoje = 0; b.esperados = 0; b.atrasosHoje = 0; b.receitaHoje = 0; b.clientesHoje = 0; b.faltasHoje = 0;
    }
    this.ontem = this.hoje; G.mobOntem = this.hoje; this.hoje = this.novoDia();
  },
  // resumo para o painel
  resumo() {
    let trab = 0, compras = 0, outras = 0, entregas = 0, carga = 0;
    for (const r of this.ativas.values()) { if (r.tipo === 1) trab++; else if ([4, 6, 8, 10].includes(r.tipo)) compras++; else outras++; }
    for (const v of Rec.viagens) if (!v.fim) { entregas++; carga += v.q; }
    const H = this.hoje, O = this.ontem || H;
    return { ativas: this.ativas.size, trab, compras, outras, entregas, carga, H, O, tempo: O.tempoN ? O.tempoSoma / O.tempoN : (H.tempoN ? H.tempoSoma / H.tempoN : 0) };
  }
};
void Net;
