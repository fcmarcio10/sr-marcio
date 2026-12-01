import { TILE as TILE } from '../core/config.js';
// Janelas da Administração: Recursos, Agricultura, Indústria, Energia, Água e Transporte/trânsito.
// Só abrem quando escolhidas no menu (nada fica fixo na tela).
import { GRID, ROAD_TYPES } from '../core/config.js';
import { G, cx, cz } from '../core/state.js';
import { fmtMoney, fmtInt, fmtPct } from '../core/util.js';
import { MODEL_BY_ID } from '../buildings/catalog.js';
import { ST_OK, ST_OBRA } from '../buildings/buildings.js';
import { S } from '../sim/services.js';
import { Rec, RES, CARGA } from '../sim/recursos.js';
import { Net } from '../roads/pathfinding.js';
import { isBridge } from '../roads/roads.js';
import { Traffic } from '../agents/traffic.js';
import { Peds } from '../agents/peds.js';
import { Econ } from '../sim/economy.js';
import { Mob, MOTIVO } from '../sim/mobilidade.js';
import { Rotas } from '../env/rotas.js';
import { Trips } from '../sim/trips.js';
import { Pop } from '../sim/population.js';

const pct = (v) => fmtPct(v, 0);
const n1 = (v) => (Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString('pt-BR');
const bar = (v, col) => `<div class="bar"><i style="width:${Math.round(Math.max(0, Math.min(1, v)) * 100)}%;${col ? 'background:' + col : ''}"></i></div>`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function abas(win, tab, lista) {
  return '<div class="tabs">' + lista.map(([k, n]) => `<button data-act="tab" data-tab="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('') + '</div>';
}
function tabela(cab, linhas, vazio = 'Nada por aqui ainda.') {
  if (!linhas.length) return `<div class="muted" style="padding:10px 2px">${vazio}</div>`;
  return `<table class="tb"><thead><tr>${cab.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${linhas.map((l) => `<tr>${l.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
const predios = (f) => [...G.buildings.values()].filter((b) => f(MODEL_BY_ID(b.m), b));
const ir = (b) => `<button class="lnk" data-act="goto" data-x="${cx(b.x + b.w / 2 - 0.5)}" data-z="${cz(b.z + b.d / 2 - 0.5)}">${esc(MODEL_BY_ID(b.m).nome)}</button>`;
const estStr = (b) => Object.entries(b.est || {}).filter(([, q]) => q >= 0.05).map(([k, q]) => `${n1(q)} ${RES[k].un} ${RES[k].nome.toLowerCase()}`).join(', ') || '—';
const efStr = (b) => b.st === ST_OBRA ? 'Em obra' : `${pct(b.efic ?? b.ritmo ?? 0)}${b.motivo ? ' · ' + esc(b.motivo) : ''}`;
const FASE = (f) => f < 0.06 ? 'Palhada' : f < 0.14 ? 'Preparo do solo' : f < 0.22 ? 'Plantio' : f < 0.85 ? 'Crescendo' : 'Madura';

export const PainelEco = {
  w_recursos() {
    const tab = ['prod', 'cons', 'est', 'imp', 'exp'].includes(this.tab) ? this.tab : 'prod';
    const R = Rec.resumo();
    let h = '<h2>Recursos da cidade</h2><div class="sub">Tudo o que a cidade produz, gasta, guarda, compra e vende. Os números são de ontem (ou a projeção de hoje).</div>';
    h += abas('recursos', tab, [['prod', 'Produção'], ['cons', 'Consumo'], ['est', 'Estoques'], ['imp', 'Importações'], ['exp', 'Exportações']]);
    h += `<div class="kv"><div>Balança comercial</div><div class="${R.balanca >= 0 ? 'pos' : 'neg'}">${R.balanca >= 0 ? '+' : ''}${fmtMoney(R.balanca)}/dia</div><div>Caminhões de carga na rua</div><div>${R.viagens}</div></div>`;
    const L = R.linhas;
    const un = (l, v) => `${n1(v)} ${l.un}`;
    if (tab === 'prod') h += tabela(['Recurso', 'Produzido/dia', 'Consumido/dia', 'Saldo', 'Preço'], L.filter((l) => l.prod || l.cons).map((l) => [l.nome, un(l, l.prod), un(l, l.cons), `<span class="${l.prod - l.cons >= 0 ? 'pos' : 'neg'}">${n1(l.prod - l.cons)}</span>`, fmtMoney(l.preco) + '/' + l.un]), 'Nada sendo produzido ainda. Construa fazendas, minas ou fábricas em Construção.');
    if (tab === 'cons') h += tabela(['Recurso', 'Consumido/dia', 'Produzido aqui', 'Comprado de fora'], L.filter((l) => l.cons || l.imp).map((l) => [l.nome, un(l, l.cons), un(l, l.prod), un(l, l.imp)]), 'Ainda não houve consumo registrado.');
    if (tab === 'est') h += tabela(['Recurso', 'Em estoque', 'Na estrada', 'Preço médio', 'Valor guardado'], L.filter((l) => l.est >= 0.05 || l.transito).map((l) => [l.nome, un(l, l.est), un(l, l.transito), fmtMoney(l.preco), fmtMoney(l.est * l.preco)]), 'Nenhum estoque ainda.');
    if (tab === 'imp') h += `<div class="kv"><div>Gasto com importações</div><div>${fmtMoney(R.impValor)}/dia</div></div>` + tabela(['Recurso', 'Comprado/dia', 'Preço de compra'], L.filter((l) => l.imp).map((l) => [l.nome, un(l, l.imp), fmtMoney(Rec.precoImport(l.k)) + '/' + l.un]), 'Nada comprado de fora. As compras chegam pela rodovia.');
    if (tab === 'exp') h += `<div class="kv"><div>Receita das exportações</div><div>${fmtMoney(R.expValor)}/dia</div></div>` + tabela(['Recurso', 'Vendido/dia', 'Preço lá fora agora'], L.filter((l) => l.exp || l.est >= 1).map((l) => [l.nome, un(l, l.exp), fmtMoney(Rec.precoExport(l.k)) + '/' + l.un]), 'Nada vendido ainda. Só sai o que estiver em estoque, de caminhão, pela rodovia.');
    // energia e água também aparecem como recursos
    h += `<div class="sec">Energia e água</div><div class="kv"><div>${RES.energia.nome}</div><div>${n1(S.power.served * 24)} de ${n1(S.power.supply * 24)} MWh/dia</div><div>${RES.agua.nome}</div><div>${fmtInt(S.water.used || 0)} de ${fmtInt(S.water.supply)} m³/dia</div></div>`;
    return [h, 'wide'];
  },
  w_agricultura() {
    const tab = ['faz', 'plant', 'silo', 'arm'].includes(this.tab) ? this.tab : 'faz';
    let h = '<h2>Agricultura</h2>';
    h += abas('agricultura', tab, [['faz', 'Fazendas'], ['plant', 'Plantações'], ['silo', 'Silos'], ['arm', 'Armazéns']]);
    const faz = predios((m) => m.prod && m.prod.tipo === 'fazenda');
    if (tab === 'faz') h += tabela(['Fazenda', 'Trabalhadores', 'Energia', 'Água', 'Estoque', 'Eficiência'], faz.map((b) => { const m = MODEL_BY_ID(b.m); return [ir(b), `${b.workers || 0}/${m.jobs}`, b.pw ? 'Sim' : '<span class="neg">Não</span>', b.wa ? 'Sim' : '<span class="neg">Não</span>', estStr(b), efStr(b)]; }), 'Nenhuma fazenda. Construção > Agricultura.');
    if (tab === 'plant') h += tabela(['Fazenda', 'Fase', 'Progresso', 'Próxima safra', 'Safras'], faz.map((b) => { const m = MODEL_BY_ID(b.m); const P = m.prod; return [ir(b), FASE(b.ciclo || 0), bar(b.ciclo || 0, '#7ab648'), Object.entries(P.sai).map(([k, q]) => `${n1(q * P.ciclo)} ${RES[k].un} ${RES[k].nome.toLowerCase()}`).join(', '), b.safras || 0]; }), 'Nenhuma plantação.');
    const arm = (f) => predios((m) => m.prod && m.prod.tipo === 'armazem' && f(m));
    const linhaArm = (b) => { const m = MODEL_BY_ID(b.m); let t = 0; for (const k in b.est || {}) t += b.est[k]; return [ir(b), `${n1(t)} de ${fmtInt(m.prod.cap)} t`, bar(t / m.prod.cap, '#e0b030'), estStr(b)]; };
    if (tab === 'silo') h += tabela(['Silo', 'Ocupado', '', 'Conteúdo'], arm((m) => m.g.tipo === 'silo').map(linhaArm), 'Nenhum silo. Os grãos vão direto para as fábricas ou para fora.');
    if (tab === 'arm') h += tabela(['Armazém', 'Ocupado', '', 'Conteúdo'], arm((m) => m.g.tipo !== 'silo').map(linhaArm), 'Nenhum armazém.');
    return [h, 'wide'];
  },
  w_industria() {
    const tab = ['fab', 'prod', 'cad', 'log'].includes(this.tab) ? this.tab : 'fab';
    let h = '<h2>Indústria</h2>';
    h += abas('industria', tab, [['fab', 'Fábricas'], ['prod', 'Produção'], ['cad', 'Cadeias produtivas'], ['log', 'Logística']]);
    const fab = predios((m) => m.prod && (m.prod.tipo === 'fabrica' || m.prod.tipo === 'extracao'));
    if (tab === 'fab') h += tabela(['Fábrica', 'Trabalhadores', 'Energia', 'Água', 'Eficiência'], fab.map((b) => { const m = MODEL_BY_ID(b.m); return [ir(b), `${b.workers || 0}/${m.jobs}`, b.pw ? 'Sim' : '<span class="neg">Não</span>', b.wa ? 'Sim' : '<span class="neg">Não</span>', efStr(b)]; }), 'Nenhuma fábrica ou mina. Construção > Indústria e extração.');
    if (tab === 'prod') h += tabela(['Fábrica', 'Insumos', 'Produz', 'Estoque', 'Valor/dia', 'Custo/dia'], fab.map((b) => { const m = MODEL_BY_ID(b.m); const P = m.prod; const r = b.ritmo ?? 0; return [ir(b), P.entra ? Object.entries(P.entra).map(([k, q]) => `${n1(q * r)} ${RES[k].nome.toLowerCase()}`).join(', ') : '—', Object.entries(P.sai).map(([k, q]) => `${n1(q * r)} ${RES[k].un} ${RES[k].nome.toLowerCase()}`).join(', '), estStr(b), fmtMoney(b.receitaDia || 0), fmtMoney(b.custoDia || 0)]; }), 'Sem produção.');
    if (tab === 'cad') {
      const tem = (key) => predios((m, b) => m.key === key && b.st === ST_OK).length;
      const cadeias = [
        ['Trigo', 'fazenda_trigo', 'Indústria alimentícia', 'ind_alimenticia', 'Alimentos', 'Comércio'],
        ['Milho', 'fazenda_milho', 'Processamento de milho', 'proc_graos', 'Alimentos', 'Comércio'],
        ['Cana-de-açúcar', 'fazenda_cana', 'Usina de açúcar e etanol', 'usina_etanol', 'Combustíveis e alimentos', 'Postos e comércio'],
        ['Madeira', 'madeireira', 'Serraria', 'serraria', 'Materiais de construção', 'Construtoras (obras)'],
        ['Pedra e areia', 'pedreira', 'Fábrica de cimento', 'fab_cimento', 'Materiais de construção', 'Construtoras (obras)'],
        ['Areia e pedra', 'areal', 'Fábrica de materiais', 'fab_materiais', 'Materiais de construção', 'Construtoras (obras)'],
        ['Ferro e carvão', 'mina_ferro', 'Siderúrgica', 'siderurgica', 'Aço', 'Fábrica de produtos'],
        ['Aço e madeira', 'siderurgica', 'Fábrica de produtos', 'fab_produtos', 'Produtos industrializados', 'Comércio'],
        ['Petróleo', 'poco_petroleo', 'Refinaria', 'refinaria', 'Combustíveis', 'Postos']
      ];
      const ok = (n) => n ? `<span class="pos">${n} funcionando</span>` : '<span class="muted">nenhuma</span>';
      h += tabela(['Matéria-prima', 'Quem produz', 'Fábrica', 'Produto', 'Para onde vai'], cadeias.map(([mp, k1, fn, k2, pr, dest]) => [mp, ok(tem(k1)), `${fn}<br>${ok(tem(k2))}`, pr, dest]));
      h += '<div class="muted" style="margin-top:6px">Sem a matéria-prima na cidade, a fábrica compra de fora (se houver ligação com a rodovia e dinheiro em caixa).</div>';
    }
    if (tab === 'log') {
      const vs = Rec.viagens.filter((v) => !v.fim);
      const nome = (id) => { const b = G.buildings.get(id); return b ? esc(MODEL_BY_ID(b.m).nome) : '—'; };
      h += `<div class="kv"><div>Caminhões na rua</div><div>${vs.length}</div><div>Viagens hoje</div><div>${Rec.hoje.viagens}</div><div>Entregas concluídas hoje</div><div>${Rec.hoje.entregas}</div><div>Frete pago hoje</div><div>${fmtMoney(Rec.hoje.frete)}</div></div>`;
      h += tabela(['Carga', 'De', 'Para'], vs.slice(0, 40).map((v) => [`${n1(v.q)} ${RES[v.res].un} ${RES[v.res].nome.toLowerCase()}`, v.de ? nome(v.de) : 'Fora da cidade (rodovia)', v.para ? nome(v.para) : 'Fora da cidade (exportação)']), 'Nenhum caminhão de carga na rua agora.');
    }
    return [h, 'wide'];
  },
  w_energia() {
    const tab = ['ger', 'dem', 'abs', 'def'].includes(this.tab) ? this.tab : 'ger';
    let h = '<h2>Energia</h2><div class="sub">A energia vai por todas as ruas e pontes ligadas, sem fios e sem limite de distância. Cada rede de ruas separada tem a própria energia.</div>';
    h += abas('energia', tab, [['ger', 'Geração'], ['dem', 'Demanda'], ['abs', 'Abastecimento'], ['def', 'Déficit']]);
    const P = S.power;
    const us = predios((m) => m.svc && m.svc.tipo === 'energia');
    if (tab === 'ger') h += `<div class="kv"><div>Gerando agora</div><div>${n1(P.supply)} MW</div></div>` + tabela(['Usina', 'Gerando', 'Capacidade', 'Manutenção', 'Ligada à rede'], us.map((b) => { const m = MODEL_BY_ID(b.m); return [ir(b), `${n1(b.mwNow || 0)} MW`, `${m.svc.mw} MW${m.svc.solar ? ' (sol)' : m.svc.vento ? ' (vento)' : m.svc.combustivel ? ' (carvão)' : ''}`, fmtMoney(m.manut) + '/dia', b.rede >= 0 ? 'Sim' : '<span class="neg">Sem rua</span>']; }), 'Nenhuma usina. Construção > Infraestrutura > Energia.');
    const porTipo = () => { const t = { 0: 0, 1: 0, 2: 0, 3: 0 }; for (const b of G.buildings.values()) { if (b.rede < 0 || b.st !== ST_OK) continue; const m = MODEL_BY_ID(b.m); if (m.svc && m.svc.tipo === 'energia') continue; t[prio(m)] += (m.kw + (m.svc ? 30 : 0) + (m.prod ? m.prod.kw : 0)) / 1000; } return t; };
    if (tab === 'dem') { const t = porTipo(); h += `<div class="kv"><div>Pedido total</div><div>${n1(P.demand)} MW</div><div>Serviços essenciais</div><div>${n1(t[0])} MW</div><div>Moradias</div><div>${n1(t[1])} MW</div><div>Comércio e serviços</div><div>${n1(t[2])} MW</div><div>Indústria e produção</div><div>${n1(t[3])} MW</div></div>`; }
    if (tab === 'abs' || tab === 'def') {
      const redes = [...(S.redes || new Map()).values()].filter((r) => r.n > 0).sort((a, b) => b.dem - a.dem);
      const sem = [...G.buildings.values()].filter((b) => b.st === ST_OK && !b.pw && !(MODEL_BY_ID(b.m).svc && MODEL_BY_ID(b.m).svc.tipo === 'energia')).length;
      if (tab === 'abs') h += `<div class="kv"><div>Entregue</div><div>${n1(P.served)} de ${n1(P.demand)} MW pedidos</div><div>Construções sem energia</div><div>${sem}</div></div>` + tabela(['Rede de ruas', 'Construções', 'Geração', 'Pedido', 'Atendido'], redes.map((r, k) => [`Rede ${k + 1}`, r.n, `${n1(r.mw)} MW`, `${n1(r.dem)} MW`, r.dem ? pct(Math.min(1, r.servido / r.dem)) : '—']));
      else {
        const falta = redes.filter((r) => r.dem > r.mw + 0.01);
        h += `<div class="kv"><div>Déficit total</div><div class="${P.deficit > 0 ? 'neg' : 'pos'}">${n1(P.deficit)} MW</div></div>`;
        h += falta.length ? tabela(['Rede', 'Falta', 'Quem fica sem energia primeiro'], falta.map((r, k) => [`Rede ${k + 1}`, `${n1(r.dem - r.mw)} MW`, 'Indústria, depois comércio, depois casas. Hospitais, bombeiros, polícia e água ficam por último.'])) : '<div class="pos" style="padding:8px 2px">Sem falta de energia.</div>';
      }
    }
    return [h, 'wide'];
  },
  w_agua() {
    const tab = ['cap', 'trat', 'prod', 'cons', 'abs'].includes(this.tab) ? this.tab : 'cap';
    let h = '<h2>Água</h2><div class="sub">A água vai pelos canos de todas as ruas e pontes ligadas. As estações precisam de energia para bombear.</div>';
    h += abas('agua', tab, [['cap', 'Captação'], ['trat', 'Tratamento'], ['prod', 'Produção'], ['cons', 'Consumo'], ['abs', 'Abastecimento']]);
    const W = S.water;
    const tipo = (t) => predios((m) => m.svc && m.svc.tipo === t);
    if (tab === 'cap') h += tabela(['Estação', 'Captando', 'Capacidade', 'Energia'], tipo('captacao').map((b) => { const m = MODEL_BY_ID(b.m); return [ir(b), `${fmtInt(b.m3Now || 0)} m³/dia`, `${fmtInt(m.svc.m3)} m³/dia`, b.pw ? 'Sim' : '<span class="neg">Não (parada)</span>']; }), 'Nenhuma captação. Construção > Infraestrutura > Água e esgoto.');
    if (tab === 'trat') h += `<div class="kv"><div>Água tratada</div><div>${pct(W.treated)}</div><div>Esgoto tratado</div><div>${pct(W.sewageTreated)}</div></div>` + tabela(['Estação', 'Capacidade', 'Energia'], [...tipo('eta'), ...tipo('ete')].map((b) => { const m = MODEL_BY_ID(b.m); return [ir(b), `${fmtInt(m.svc.m3)} m³/dia`, b.pw ? 'Sim' : '<span class="neg">Não</span>']; }), 'Sem estações de tratamento: a água chega sem tratar e a saúde piora.');
    if (tab === 'prod') h += `<div class="kv"><div>Produção</div><div>${fmtInt(W.supply)} m³/dia</div><div>Reservatórios</div><div>${fmtInt(W.estoque || 0)} de ${fmtInt(W.estoqueCap || 0)} m³</div></div>` + tabela(['Reservatório', 'Guardado', ''], tipo('reservatorio').map((b) => { const m = MODEL_BY_ID(b.m); return [ir(b), `${fmtInt(b.estoque || 0)} / ${fmtInt(m.svc.cap)} m³`, bar((b.estoque || 0) / m.svc.cap, '#2a78c8')]; }), 'Sem reservatórios: a sobra de água não é guardada.');
    if (tab === 'cons') h += `<div class="kv"><div>Pedido</div><div>${fmtInt(W.demand)} m³/dia</div><div>Entregue</div><div>${fmtInt(W.used || 0)} m³/dia</div></div>`;
    if (tab === 'abs') {
      const redes = [...(S.redes || new Map()).values()].filter((r) => r.n > 0).sort((a, b) => b.wdem - a.wdem);
      h += `<div class="kv"><div>Déficit de água</div><div class="${W.deficit > 1 ? 'neg' : 'pos'}">${fmtInt(W.deficit || 0)} m³/dia</div></div>` + tabela(['Rede de ruas', 'Produção', 'Reservatório', 'Pedido', 'Atendido'], redes.map((r, k) => [`Rede ${k + 1}`, `${fmtInt(r.agua)} m³/dia`, `${fmtInt(r.guardado || 0)} m³`, `${fmtInt(r.wdem)} m³/dia`, r.wdem ? pct(Math.min(1, (r.usado || 0) / r.wdem)) : '—']));
    }
    return [h, 'wide'];
  },
  w_mobilidade() {
    const tab = ['geral', 'trab', 'compras', 'entregas', 'mapa'].includes(this.tab) ? this.tab : 'geral';
    const R = Mob.resumo();
    const H = R.H, O = R.O;
    let h = '<h2>Mobilidade e rotas</h2><div class="sub">Cada viagem tem motivo, origem, destino e rota pelas ruas, calçadas e pontes.</div>';
    h += abas('mobilidade', tab, [['geral', 'Resumo'], ['trab', 'Trabalhadores'], ['compras', 'Compras'], ['entregas', 'Entregas'], ['mapa', 'Rotas no mapa']]);
    const pend = Math.max(0, Trips.n - Trips.ptr);
    const vis = Traffic.list.filter((v) => v.trip).length + Peds.list.filter((p) => p.trip).length;
    if (tab === 'geral') {
      const M = H.porModo, tot = Math.max(1, M.pe + M.carro + M.moto + M.onibus);
      h += `<div class="grid2"><div class="kv"><div>Viagens em andamento</div><div>${fmtInt(R.ativas)}</div><div>Na tela agora</div><div>${fmtInt(vis)} pessoas e veículos</div><div>Viagens que ainda vão sair hoje</div><div>${fmtInt(pend)}</div><div>Viagens feitas hoje</div><div>${fmtInt(H.chegadas)}</div><div>Tempo médio casa-trabalho</div><div>${Math.round(R.tempo)} min</div><div>Congestionamento médio</div><div>${pct(Econ.congestion)}</div><div>Desvios por trânsito</div><div>${fmtInt(Traffic.stats.desviosCong || 0)}</div></div>`;
      h += `<div class="kv"><div>A pé</div><div>${pct(M.pe / tot)}</div><div>De carro</div><div>${pct(M.carro / tot)}</div><div>De moto</div><div>${pct(M.moto / tot)}</div><div>De ônibus</div><div>${pct(M.onibus / tot)}</div><div>Passageiros de ônibus hoje</div><div>${fmtInt(G.stats.busRidersToday || 0)}</div><div>Sem vaga para estacionar</div><div>${fmtInt(H.semVaga)}</div></div></div>`;
      h += tabela(['Motivo', 'Viagens hoje'], Object.entries(H.porMotivo).sort((a, b) => b[1] - a[1]).map(([k, n]) => [k, fmtInt(n)]));
    }
    if (tab === 'trab') {
      const emp = predios((m, b) => m.jobs > 0 && b.st === ST_OK && (b.workers || 0) > 0).sort((a, b) => (b.workers || 0) - (a.workers || 0)).slice(0, 30);
      h += `<div class="kv"><div>Trabalhadores a caminho agora</div><div>${fmtInt(R.trab)}</div><div>Atrasos hoje</div><div>${fmtInt(H.atrasos)}</div><div>Empregados na cidade</div><div>${fmtInt(Pop.stats.workers || 0)}</div></div>`;
      h += tabela(['Lugar', 'Vagas', 'Contratados', 'Presentes', 'Ausentes', 'Frequência de ontem'], emp.map((b) => { const m = MODEL_BY_ID(b.m); return [ir(b), m.jobs, b.workers || 0, b.presentes || 0, Math.max(0, (b.workers || 0) - (b.presentes || 0)), b.freq !== undefined ? pct(b.freq) : '—']; }));
    }
    if (tab === 'compras') {
      const lojas = predios((m, b) => m.jobType === 'com' && !m.svc && b.st === ST_OK).sort((a, b) => (b.receitaHoje || 0) - (a.receitaHoje || 0)).slice(0, 30);
      h += `<div class="kv"><div>Pessoas indo às compras agora</div><div>${fmtInt(R.compras)}</div><div>Compras feitas hoje</div><div>${fmtInt(H.compras)} (${fmtMoney(H.valorCompras)})</div><div>Clientes que não acharam o produto</div><div>${fmtInt(H.semProduto)}</div><div>Trocaram de loja</div><div>${fmtInt(H.trocouLoja)}</div></div>`;
      h += tabela(['Loja', 'Clientes hoje', 'Vendas hoje', 'Estoque', 'Sem produto'], lojas.map((b) => [ir(b), b.clientesHoje || 0, fmtMoney(b.receitaHoje || 0), estStr(b), b.faltasHoje || 0]));
    }
    if (tab === 'entregas') {
      const vs = Rec.viagens.filter((v) => !v.fim);
      const nome = (id) => { const b = G.buildings.get(id); return b ? esc(MODEL_BY_ID(b.m).nome) : '—'; };
      h += `<div class="kv"><div>Veículos de entrega na rua</div><div>${vs.length}</div><div>Mercadoria sendo levada</div><div>${n1(R.carga)} t</div><div>Entregas concluídas hoje</div><div>${fmtInt(Rec.hoje.entregas)}</div><div>Combustível e frete hoje</div><div>${fmtMoney(Rec.hoje.frete)}</div></div>`;
      const nomeV = { van: 'Van', entrega: 'Caminhão pequeno', caminhao: 'Caminhão grande', picape: 'Caminhonete' };
      h += tabela(['Veículo', 'Carga', 'Saiu de', 'Destino', 'Estado'], vs.slice(0, 40).map((v) => [nomeV[v.tipo] || v.tipo + (v.refrigerado ? ' refrigerado' : ''), `${n1(v.q)} t ${RES[v.res].nome.toLowerCase()}`, v.de ? nome(v.de) : 'Rodovia', v.paradas ? `${v.paradas.length} lojas (parada ${Math.min(v.idx + 1, v.paradas.length)})` : v.para ? nome(v.para) : 'Exportação', esc(v.estado || 'a caminho')]), 'Nenhuma entrega na rua agora.');
    }
    if (tab === 'mapa') {
      h += `<div class="row" style="margin:8px 0"><button class="btn ${Rotas.camada ? 'on' : ''}" data-act="rotas">${Rotas.camada ? 'Esconder' : 'Mostrar'} as rotas no mapa</button></div>`;
      h += '<div class="kv"><div style="color:#ff8c1a">Laranja</div><div>Entregas de mercadorias</div><div style="color:#4a8cff">Azul</div><div>Trabalhadores</div><div style="color:#40d95a">Verde</div><div>Compras, padaria, farmácia, restaurante</div><div style="color:#ffd826">Amarelo</div><div>Ônibus</div><div style="color:#d9d9d9">Cinza</div><div>Escola, lazer e outras</div></div>';
      h += '<div class="muted" style="margin-top:6px">Clique num carro, caminhão ou pessoa para ver só a rota dela, com a origem e o destino marcados.</div>';
      h += `<div class="sec">Modo diagnóstico do trânsito</div><div class="row" style="margin:6px 0"><button class="btn ${Rotas.diag ? 'on' : ''}" data-act="diag">${Rotas.diag ? 'Desligar' : 'Ligar'} o modo diagnóstico</button></div>`;
      h += '<div class="kv"><div style="color:#4de666">Verde</div><div>Circulando</div><div style="color:#4dccff">Azul-claro</div><div>Aproximando-se do cruzamento / reduzindo</div><div style="color:#ffd633">Amarelo</div><div>Cruzamento reservado, convertendo ou saindo</div><div style="color:#ff3333">Vermelho</div><div>Aguardando o semáforo</div><div style="color:#ff8c1a">Laranja</div><div>Aguardando passagem (outro veículo, pedestre, sem espaço)</div><div style="color:#bf73ff">Roxo</div><div>Mudando de faixa</div><div style="color:#ff33ff">Rosa</div><div>Recuperando bloqueio</div><div>Poste alto e anel vermelho</div><div>Parado há muito tempo (a altura cresce com o tempo parado)</div></div>';
      h += `<div class="kv" style="margin-top:6px"><div>Ciclos desfeitos</div><div>${fmtInt(Traffic.stats.ciclos || 0)}</div><div>Destravados dentro do cruzamento</div><div>${fmtInt(Traffic.stats.destravouCruz || 0)}</div><div>Retirados por 30 s parados</div><div>${fmtInt(Traffic.stats.removidosParados || 0)}</div></div>`;
    }
    void MOTIVO;
    return [h, 'wide'];
  },
  w_transito() {
    const tab = ['cong', 'fluxo', 'linhas', 'pontes'].includes(this.tab) ? this.tab : 'cong';
    let h = '<h2>Transporte e trânsito</h2>';
    h += abas('transito', tab, [['cong', 'Congestionamentos'], ['fluxo', 'Fluxo'], ['linhas', 'Linhas'], ['pontes', 'Estado das pontes']]);
    if (tab === 'cong') {
      const pts = [];
      for (let i = 0; i < GRID * GRID; i++) if (G.road[i] && Net.congestion[i] > 0.45) pts.push(i);
      pts.sort((a, b) => Net.congestion[b] - Net.congestion[a]);
      h += `<div class="kv"><div>Congestionamento médio</div><div>${pct(Econ.congestion)}</div><div>Veículos na rua</div><div>${Traffic.list.length}</div><div>Retirados por ficarem parados 30 s</div><div>${Traffic.stats.removidosParados || 0}</div></div>`;
      h += tabela(['Onde', 'Lentidão', 'Tipo de via'], pts.slice(0, 15).map((i) => [`<button class="lnk" data-act="goto" data-x="${cx(i % GRID)}" data-z="${cz((i / GRID) | 0)}">Ir para o ponto</button>`, pct(Net.congestion[i]), ROAD_TYPES[G.road[i]].nome]), 'Nenhum ponto congestionado agora.');
    }
    if (tab === 'fluxo') {
      const t = { car: 0, carga: 0, onibus: 0, servico: 0 };
      for (const v of Traffic.list) { if (v.kind === 'carga') t.carga++; else if (v.type === 'onibus') t.onibus++; else if (v.kind === 'servico') t.servico++; else t.car++; }
      const S2 = Traffic.stats;
      h += `<div class="kv"><div>Carros</div><div>${t.car}</div><div>Caminhões de carga</div><div>${t.carga}</div><div>Ônibus</div><div>${t.onibus}</div><div>Serviços (ambulância, polícia, lixo...)</div><div>${t.servico}</div><div>Pedestres</div><div>${Peds.list.length}</div><div>Chegaram ao destino</div><div>${fmtInt(S2.arrived)}</div><div>Precisaram mudar de caminho</div><div>${fmtInt(S2.rerouted || 0)}</div></div>`;
    }
    if (tab === 'linhas') h += tabela(['Linha', 'Pontos', 'Ônibus', 'Passageiros ontem'], G.lines.map((l) => [esc(l.nome), l.stops.length, l.buses, fmtInt(l.stats.ontem || 0)]), 'Nenhuma linha de ônibus.');
    if (tab === 'pontes') {
      // agrupa os lotes de ponte em pontes inteiras
      const vis = new Set(), pontes = [];
      for (let i = 0; i < GRID * GRID; i++) {
        if (!G.road[i] || !isBridge(i) || vis.has(i)) continue;
        const q = [i]; vis.add(i); let n = 0, cong = 0, flow = 0;
        while (q.length) { const j = q.pop(); n++; cong = Math.max(cong, Net.congestion[j]); flow += Net.flow[j] || 0; for (const d of [1, -1, GRID, -GRID]) { const k = j + d; if (k >= 0 && k < GRID * GRID && G.road[k] && isBridge(k) && !vis.has(k)) { vis.add(k); q.push(k); } } }
        pontes.push({ i, n, cong, flow: flow / n, tipo: ROAD_TYPES[G.road[i]].nome, comp: Net.comp[i] });
      }
      const redeOk = (c) => { const r = S.redes && S.redes.get(c); return r ? `${r.mw > 0 ? 'energia' : 'sem energia'} · ${r.agua > 0 || r.guardado > 0 ? 'água' : 'sem água'}` : '—'; };
      h += tabela(['Ponte', 'Tamanho', 'Tipo', 'Movimento', 'Passa pela ponte'], pontes.map((p, k) => [`<button class="lnk" data-act="goto" data-x="${cx(p.i % GRID)}" data-z="${cz((p.i / GRID) | 0)}">Ponte ${k + 1}</button>`, `${p.n * TILE} m`, p.tipo, pct(p.cong), redeOk(p.comp)]), 'Nenhuma ponte. Para fazer uma, desenhe a via atravessando a água em linha reta.');
    }
    return [h, 'wide'];
  }
};
function prio(m) {
  if (m.svc && ['saude', 'bombeiros', 'policia', 'captacao', 'eta', 'ete', 'bombeamento', 'reservatorio', 'admin'].includes(m.svc.tipo)) return 0;
  if (m.households) return 1;
  if (m.jobType === 'com' || m.jobType === 'off' || m.cat === 'pub' || m.cat === 'lazer') return 2;
  return 3;
}
void CARGA;
