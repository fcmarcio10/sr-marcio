import { Frota } from '../sim/frota.js';
// Painel de informações (construção, via, pessoa, veículo) e janelas (orçamento, estatísticas,
// transporte, metas, expansão, configurações).
import { RES } from '../sim/recursos.js';
import { PainelEco } from './painelEconomia.js';
import { Rotas } from '../env/rotas.js';
import { GRID, ROAD_TYPES, ZONES, SECTORS, SECTOR, TILE, HALF, REGIONS, SCENARIOS } from '../core/config.js';
import { G, idx, cx, cz, tileH } from '../core/state.js';
import { fmtMoney, fmtInt, fmtPct, Bus } from '../core/util.js';
import { MODEL_BY_ID, CAT_NOMES } from '../buildings/catalog.js';
import { ST_OBRA, ST_OK, ST_ABAND, ST_FOGO, ST_RUINA, removeBuilding } from '../buildings/buildings.js';
import { Pop, AGE_NOMES, EDU_NOMES } from '../sim/population.js';
import { S, covOf } from '../sim/services.js';
import { Econ, addMoney, canAfford } from '../sim/economy.js';
import { Net } from '../roads/pathfinding.js';
import { conn, oneWay, isIntersection, isBridge, hasBump, effectiveCtrl, dirName } from '../roads/roads.js';
import { Trips } from '../sim/trips.js';
import { Transit } from '../agents/transit.js';
import { Traffic, estadoIA, MOTIVO_PARADA } from '../agents/traffic.js';
import { Incidents } from '../sim/incidents.js';
import { GOALS, Objectives } from '../sim/objectives.js';
import { Overlay } from './overlays.js';
import { ICON } from './icons.js';
import { ctrlName } from './tools.js';
import { Config, saveConfig, applyPreset, resetConfig, PRESETS } from '../core/settings.js';
import { Audio } from '../audio/audio.js';
import { TIPOS } from '../env/weather.js';
import { centerOn } from '../engine/camera.js';

const ST_NOMES = { [ST_OBRA]: 'Em obra', [ST_OK]: 'Funcionando', [ST_ABAND]: 'Abandonada', [ST_FOGO]: 'Pegando fogo', [ST_RUINA]: 'Em ruínas' };
const RIQ = ['', 'Popular', 'Médio padrão', 'Alto padrão'];
const pct = (v) => fmtPct(v, 0);
const tag = (ok, txt, mid) => `<span class="tag ${ok ? 'ok' : mid ? 'mid' : 'bad'}">${txt}</span>`;
const bar = (v, col) => `<div class="bar"><i style="width:${Math.round(Math.max(0, Math.min(1, v)) * 100)}%;${col ? 'background:' + col : ''}"></i></div>`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export const Info = {
  el: null, cur: null, timer: 0,
  init() {
    this.el = document.getElementById('info');
    this.el.addEventListener('click', (e) => {
      const a = e.target.closest('[data-act]');
      if (!a) return;
      const act = a.dataset.act;
      if (act === 'close') this.close();
      else if (act === 'cov') { const id = +a.dataset.id; if (Overlay.highlight === id) Overlay.clearCoverage(); else Overlay.showCoverage(id); this.refresh(); }
      else if (act === 'demolir') { const b = G.buildings.get(+a.dataset.id); if (b && canAfford(500)) { Pop.evict(b, true); removeBuilding(b.id); addMoney(-500, 'Demolição'); this.close(); } }
      else if (act === 'cit') this.citizen(+a.dataset.id);
      else if (act === 'bld') { const b = G.buildings.get(+a.dataset.id); if (b) { this.building(b); centerOn(b.wx, b.wz); } }
      else if (act === 'veh') { const t = +a.dataset.k; const st = this.cur && this.cur.b; if (st) { st.vehAdd = t; } }
    });
  },
  show(kind, html, data) {
    this.cur = { kind, ...data };
    this.el.innerHTML = `<button class="close" data-act="close">${ICON.fechar}</button>` + html;
    this.el.classList.remove('hidden');
  },
  close() { this.el.classList.add('hidden'); this.cur = null; Rotas.seleciona(null); if (Overlay.highlight) Overlay.clearCoverage(); },
  refresh() {
    if (!this.cur) return;
    const c = this.cur;
    if (c.kind === 'b') { const b = G.buildings.get(c.b.id); if (b) this.building(b, true); else this.close(); }
    else if (c.kind === 'r') this.road(c.i, true);
    else if (c.kind === 'c') this.citizen(c.c, true);
    else if (c.kind === 'a') { const ag = c.v || c.p; if (ag && !ag.dead) this.agent(c.v ? { v: c.v } : { p: c.p }); }
  },
  tick(dt) { this.timer += dt; if (this.timer > 1) { this.timer = 0; if (this.cur) this.refresh(); } },
  building(b, keep) {
    const m = MODEL_BY_ID(b.m);
    const c = covOf(b);
    const lv = G.landValue[idx(b.x, b.z)];
    let h = `<h2>${esc(m.nome)}</h2><div class="sub">${CAT_NOMES[m.cat]}${b.zone ? ' · ' + ZONES[b.zone].nome : ''}</div>`;
    const util = m.cat !== 'lazer' && !(m.svc && ['energia', 'subestacao'].includes(m.svc.tipo));
    if (m.prod && b.motivo) h += '';
    h += `<div>${tag(b.st === ST_OK, ST_NOMES[b.st], b.st === ST_OBRA)}${util ? (b.pw ? tag(true, 'Energia') : tag(false, 'Sem energia')) + (b.wa ? tag(true, 'Água') : tag(false, 'Sem água')) + (b.wa ? (b.se ? tag(true, 'Esgoto tratado') : tag(false, 'Esgoto sem tratamento', true)) : '') : ''}${b.acc < 0 ? tag(false, 'Sem acesso por rua') : ''}</div>`;
    if (b.st === ST_OBRA) h += `<div class="kv"><div>Obra</div><div>${pct(b.prog)}</div></div>${bar(b.prog, '#f2c230')}`;
    h += '<div class="kv">';
    h += `<div>Tamanho</div><div>${b.w}x${b.d} lotes · ${Math.round(m.height)} m</div>`;
    if (!m.svc) {
      const valor = m.valor * (0.6 + lv * 0.9) * (b.st === ST_ABAND ? 0.4 : 1);
      h += `<div>Valor do imóvel</div><div>${fmtMoney(valor)}</div>`;
      h += `<div>Padrão</div><div>${RIQ[m.wealth]}</div>`;
      h += `<div>Valor do terreno</div><div>${pct(lv)}</div>`;
    } else h += `<div>Custo de manutenção</div><div>${fmtMoney(m.manut * (G.budget[budgetKey(m.svc.tipo)] || 100) / 100)}/dia</div>`;
    if (m.households) h += `<div>Famílias</div><div>${b.residentsHH || 0} / ${m.households}</div><div>Moradores</div><div>${b.residents || 0}</div>`;
    if (m.jobs) {
      const pres = b.presentes || 0, cont = b.workers || 0;
      h += `<div>Vagas de emprego</div><div>${m.jobs}</div><div>Funcionários contratados</div><div>${cont}</div><div>Presentes agora</div><div>${pres}</div><div>Ausentes agora</div><div>${Math.max(0, cont - pres)}</div>`;
      if (b.freq !== undefined) h += `<div>Frequência de ontem</div><div>${pct(b.freq)}${b.ontem && b.ontem.atrasos ? ' · ' + b.ontem.atrasos + ' atrasos' : ''}</div>`;
      if (cont < m.jobs) h += `<div>Precisa contratar</div><div>${m.jobs - cont}</div>`;
    }
    if (m.jobType === 'com' && !m.svc && b.receitaHoje !== undefined) h += `<div>Clientes hoje</div><div>${b.clientesHoje || 0}${b.ontem ? ' (ontem ' + b.ontem.clientes + ')' : ''}</div><div>Vendas hoje</div><div>${fmtMoney(b.receitaHoje || 0)}</div>${b.faltasHoje ? `<div>Clientes sem produto</div><div>${b.faltasHoje}</div>` : ''}${b.entregasHoje ? `<div>Entregas recebidas hoje</div><div>${b.entregasHoje}</div>` : ''}`;
    if (m.jobType === 'com' && !m.svc) h += `<div>Movimento de clientes</div><div>${pct(Math.min(1, b.sales ?? 0))}</div><div>Prateleiras abastecidas</div><div>${pct(b.abast ?? 1)}</div>` + (b.est ? Object.entries(b.est).map(([k, q]) => `<div>Estoque de ${RES[k].nome.toLowerCase()}</div><div>${fmtN1(q)} ${RES[k].un}</div>`).join('') : '');
    if (m.jobType === 'ind' && !m.svc && b.est) h += `<div>Produtos prontos</div><div>${fmtN1(b.est.industrializados || 0)} t</div>`;
    h += '</div>';
    if (!m.svc) {
      h += `<div class="sec">Satisfação ${pct(b.hap)}</div>${bar(b.hap, b.hap < 0.35 ? '#ef5350' : b.hap < 0.55 ? '#ffa726' : '#2fbf71')}`;
      h += '<div class="kv">';
      h += `<div>Saúde</div><div>${c.saude > 0.2 ? 'Atendido' : 'Sem posto por perto'}</div>`;
      if (m.households) { const kids = (b._res || []).filter((q) => Pop.age[q] <= 1); const inS = kids.filter((q) => Pop.school[q] >= 0).length; h += `<div>Crianças na escola</div><div>${kids.length ? inS + ' de ' + kids.length : '—'}</div>`; }
      h += `<div>Polícia</div><div>${c.policia > 0.2 ? 'Atendido' : 'Sem cobertura'}</div>`;
      h += `<div>Bombeiros</div><div>${c.bombeiros > 0.2 ? 'Atendido' : 'Longe'}</div>`;
      h += `<div>Lazer</div><div>${pct(Math.min(1, c.lazer))}</div>`;
      h += `<div>Lixo acumulado</div><div>${(b.lixo || 0).toFixed(0)} kg${c.lixo > 0.1 ? '' : ' (sem coleta)'}</div>`;
      h += `<div>Criminalidade</div><div>${pct(b.crimeLvl || G.crime[idx(b.x, b.z)])}</div>`;
      h += `<div>Poluição</div><div>${pct(G.pollution[idx(b.x, b.z)])}</div>`;
      h += `<div>Ruído</div><div>${pct(G.noise[idx(b.x, b.z)])}</div>`;
      h += `<div>Ônibus por perto</div><div>${b.busNear ? 'Sim' : 'Não'}</div>`;
      h += '</div>';
    } else {
      const s = m.svc;
      if (m.prod) h += prodInfo(b, m);
      h += `<div class="sec">${m.prod ? 'Rede' : 'Serviço'}</div><div class="kv">`;
      const R = S.redes && S.redes.get(b.rede);
      if (m.prod) h += `<div>Energia pedida</div><div>${fmtN1(m.prod.kw * (b.ritmo ?? 1) + m.kw)} kW</div><div>Água pedida</div><div>${fmtInt(m.prod.agua || 0)} m³/dia</div>`;
      if (s.tipo === 'energia') h += `<div>Gerando agora</div><div>${fmtN1(b.mwNow || 0)} de ${s.mw} MW</div><div>Rede desta rua</div><div>${R ? fmtN1(R.servido) + ' usados de ' + fmtN1(R.mw) + ' MW' : 'sem ligação por rua'}</div>` + (s.combustivel ? `<div>Carvão no pátio</div><div>${fmtN1((b.est && b.est.carvao) || 0)} t</div>` : '');
      if (s.tipo === 'captacao') h += `<div>Captando</div><div>${fmtInt(b.m3Now || 0)} de ${fmtInt(s.m3)} m³/dia</div><div>Consumo da rede</div><div>${R ? fmtInt(R.wdem) : 0} m³/dia</div>`;
      if (s.tipo === 'reservatorio') h += `<div>Água guardada</div><div>${fmtInt(b.estoque || 0)} de ${fmtInt(s.cap)} m³</div>${''}<div>Vazão máxima</div><div>${fmtInt(s.vazao)} m³/dia</div>`;
      if (s.tipo === 'bombeamento') h += `<div>Bombeamento</div><div>${b.pw ? fmtInt(s.m3) : 0} m³/dia</div>`;
      if (s.tipo === 'eta' || s.tipo === 'ete') h += `<div>Capacidade</div><div>${fmtInt(s.m3)} m³/dia</div><div>${s.tipo === 'eta' ? 'Água tratada' : 'Esgoto tratado'}</div><div>${pct(s.tipo === 'eta' ? S.water.treated : S.water.sewageTreated)}</div>`;
      if (s.tipo === 'educacao') h += `<div>Alunos</div><div>${b.students || 0} / ${s.cap}</div><div>Ocupação</div><div>${pct((b.students || 0) / s.cap)}</div><div>Alcance</div><div>${s.raio} lotes pelas ruas</div>`;
      if (['saude', 'policia', 'bombeiros'].includes(s.tipo)) h += `<div>Capacidade</div><div>${fmtInt(s.cap)} pessoas</div><div>Uso</div><div>${pct(b.svcUse || 0)}</div><div>Alcance</div><div>${s.raio} lotes pelas ruas</div>`;
      if (s.veiculos) h += `<div>Veículos em serviço</div><div>${b.vehOut || 0} / ${s.veiculos}</div>`;
      if (s.tipo === 'saude') { const r = Incidents.avgResp('saude'); h += `<div>Tempo de resposta</div><div>${r ? Math.round(r) + ' min' : '—'}</div>`; }
      if (s.tipo === 'bombeiros') { const r = Incidents.avgResp('fogo'); h += `<div>Tempo de resposta</div><div>${r ? Math.round(r) + ' min' : '—'}</div>`; }
      if (s.tipo === 'policia') { const r = Incidents.avgResp('crime'); h += `<div>Tempo de resposta</div><div>${r ? Math.round(r) + ' min' : '—'}</div>`; }
      if (s.tipo === 'aterro') h += `<div>Ocupado</div><div>${pct((b.fill || 0) / s.capTotal)}</div>`;
      if (s.tipo === 'parque' || s.tipo === 'lazer') h += `<div>Alcance</div><div>${s.raio} lotes</div>`;
      if (s.tipo === 'estacionamento') { const oc = Frota.ocupacao(b.id); h += `<div>Capacidade</div><div>${oc.total} vagas</div><div>Ocupadas</div><div>${oc.ocupadas}</div><div>Livres</div><div>${oc.livres}</div><div>Ocupação</div><div>${oc.total ? Math.round(oc.ocupadas / oc.total * 100) : 0}%</div><div>Carros que pararam hoje</div><div>${b.usedToday || 0}</div><div>Receita hoje</div><div>R$ ${Math.round(b.receitaHoje || 0)} (tarifa R$ ${s.tarifa || 3})</div><div>Manutenção</div><div>R$ ${s.manut}/mês</div>`; }
      const n = (S.cov.get(b.id) || []).length;
      if (n) h += `<div>Construções no alcance</div><div>${n}</div>`;
      h += '</div>';
      if (S.cov.get(b.id)) h += `<div class="row"><button class="btn" data-act="cov" data-id="${b.id}">${ICON.camadas}${Overlay.highlight === b.id ? 'Esconder' : 'Ver'} área atendida</button></div>`;
    }
    // moradores e trabalhadores
    if (b._res && b._res.length) {
      h += '<div class="sec">Moradores</div><div class="list">';
      for (const q of b._res.slice(0, 30)) h += `<div class="it" data-act="cit" data-id="${q}"><span>${esc(Pop.name(q))}</span><span>${AGE_NOMES[Pop.age[q]]} · ${occupation(q)}</span></div>`;
      if (b._res.length > 30) h += `<div class="it"><span>e mais ${b._res.length - 30}</span><span></span></div>`;
      h += '</div>';
    }
    if (b._wrk && b._wrk.length && !b._res?.length) {
      h += '<div class="sec">Trabalhadores</div><div class="list">';
      for (const q of b._wrk.slice(0, 20)) h += `<div class="it" data-act="cit" data-id="${q}"><span>${esc(Pop.name(q))}</span><span>${EDU_NOMES[Pop.edu[q]]}</span></div>`;
      h += '</div>';
    }
    h += `<div class="row"><button class="btn danger" data-act="demolir" data-id="${b.id}">${ICON.demolir}Demolir (R$ 500)</button></div>`;
    this.show('b', h, { b });
    void keep;
  },
  road(i, keep) {
    const T = ROAD_TYPES[G.road[i]];
    const flow = Net.flow[i], cong = Net.congestion[i];
    const lanes = oneWay(i) && !isIntersection(i) ? T.lanes.length * 2 : T.lanes.length * 2;
    let h = `<h2>${T.nome}</h2><div class="sub">${isBridge(i) ? 'Ponte · ' : ''}${isIntersection(i) ? 'Cruzamento' : conn(i) === 5 || conn(i) === 10 ? 'Trecho reto' : 'Curva ou fim de rua'}</div>`;
    h += '<div class="kv">';
    h += `<div>Faixas</div><div>${lanes}</div>`;
    h += `<div>Sentido</div><div>${oneWay(i) && !isIntersection(i) ? 'Mão única para o ' + dirName(oneWay(i) - 1) : 'Mão dupla'}</div>`;
    h += `<div>Velocidade máxima</div><div>${T.speed} km/h</div>`;
    h += `<div>Velocidade média</div><div>${Net.speedAvg[i] ? Math.round(Net.speedAvg[i] * T.speed) + ' km/h' : '—'}</div>`;
    h += `<div>Fluxo estimado</div><div>${fmtInt(flow)} veículos/h</div>`;
    h += `<div>Congestionamento</div><div>${pct(cong)}</div>`;
    if (isIntersection(i)) h += `<div>Controle</div><div>${ctrlName(i)} (${['', 'semáforo', 'PARE', 'rotatória'][effectiveCtrl(i)] || ''})</div>`;
    if (hasBump(i)) h += '<div>Lombada</div><div>Sim</div>';
    h += `<div>Manutenção</div><div>${fmtMoney(T.upkeep * (isBridge(i) ? 4 : 1))}/dia</div>`;
    h += '</div>';
    h += `<div class="sec">Congestionamento</div>${bar(cong, cong > 0.6 ? '#ef5350' : cong > 0.3 ? '#ffa726' : '#2fbf71')}`;
    if (G.stops.has(i)) { const s = G.stops.get(i); const w = Object.values(s.wait).reduce((a, b) => a + b, 0); h += `<div class="sec">Ponto de ônibus</div><div class="kv"><div>Pessoas esperando</div><div>${w}</div><div>Embarques</div><div>${fmtInt(s.served)}</div><div>Linhas</div><div>${G.lines.filter((l) => l.stops.includes(i)).map((l) => l.nome).join(', ') || 'Nenhuma'}</div></div>`; }
    this.show('r', h, { i });
    void keep;
  },
  citizen(c, keep) {
    if (!Pop.alive[c]) { this.close(); return; }
    const home = G.buildings.get(Pop.home[c]);
    const work = Pop.work[c] >= 0 ? G.buildings.get(Pop.work[c]) : null;
    const sch = Pop.school[c] >= 0 ? G.buildings.get(Pop.school[c]) : null;
    let h = `<h2>${esc(Pop.name(c))}</h2><div class="sub">${AGE_NOMES[Pop.age[c]]} · ${occupation(c)}</div><div class="kv">`;
    h += `<div>Escolaridade</div><div>${EDU_NOMES[Pop.edu[c]]}</div>`;
    h += `<div>Renda da família</div><div>${['', 'Baixa', 'Média', 'Alta'][Pop.wealth[c]]}</div>`;
    h += `<div>Tem carro</div><div>${Pop.car[c] ? 'Sim' : 'Não'}</div>`;
    h += `<div>Satisfação</div><div>${Pop.hap[c]}%</div>`;
    h += '</div><div class="sec">Lugares</div><div class="list">';
    if (home) h += `<div class="it" data-act="bld" data-id="${home.id}"><span>Mora em</span><span>${esc(MODEL_BY_ID(home.m).nome)}</span></div>`;
    if (work) h += `<div class="it" data-act="bld" data-id="${work.id}"><span>Trabalha em</span><span>${esc(MODEL_BY_ID(work.m).nome)}</span></div>`;
    if (sch) h += `<div class="it" data-act="bld" data-id="${sch.id}"><span>Estuda em</span><span>${esc(MODEL_BY_ID(sch.m).nome)}</span></div>`;
    h += '</div>';
    if (work && home) { const d = Math.abs(work.x - home.x) + Math.abs(work.z - home.z); h += `<div class="kv"><div>Distância casa-trabalho</div><div>${(d * TILE / 1000).toFixed(1).replace('.', ',')} km</div></div>`; }
    this.show('c', h, { c });
    void keep;
  },
  agent({ v, p }) {
    let h;
    const trip = v ? v.trip : p.trip;
    const rec = trip && trip.rec;
    Rotas.seleciona(v ? { v } : { p });
    const nomeB = (id) => { const b = G.buildings.get(id); return b ? MODEL_BY_ID(b.m).nome : '—'; };
    const agora = G.day * 1440 + G.minute;
    if (v) {
      const tipos = { popular: 'Carro popular', sedan: 'Sedã', suv: 'SUV', picape: 'Caminhonete', moto: 'Moto', van: 'Van de entrega', entrega: 'Caminhão pequeno', caminhao: 'Caminhão grande', onibus: 'Ônibus urbano', policia: 'Viatura da polícia', ambulancia: 'Ambulância', bombeiros: 'Caminhão de bombeiros', lixo: 'Caminhão de lixo' };
      const cg = v.carga, vg = cg && cg.viagem;
      h = `<h2>${tipos[v.type]}${cg && cg.refrigerado ? ' refrigerado' : ''}</h2><div class="sub">${v.kind === 'bus' ? (G.lines.find((l) => l.id === v.line)?.nome || 'Linha') + ` · ${v.load || 0} passageiros` : v.kind === 'carga' ? 'Transporte de mercadorias' : v.kind === 'servico' ? (v.siren ? 'Em atendimento de emergência' : 'Em serviço') : 'Viagem particular'}</div><div class="kv">`;
      h += `<div>Velocidade</div><div>${Math.round(v.speed * 3.6)} km/h</div>`;
      const prox = v.path[Math.min(v.path.length - 1, v.pi + 1)];
      h += `<div>Próximo ponto</div><div>lote ${prox % GRID}, ${(prox / GRID) | 0}</div>`;
      h += `<div>Faltam</div><div>${Math.max(0, v.path.length - v.pi)} lotes · uns ${Math.max(1, Math.round((v.path.length - v.pi) * TILE / Math.max(3, v.speed || 6)))} s</div>`;
      if (cg) {
        h += `<div>Carga</div><div>${(cg.q * 1000).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} kg de ${RES[cg.res] ? RES[cg.res].nome.toLowerCase() : cg.res}${cg.capacidade ? ' (cabe ' + cg.capacidade.toLocaleString('pt-BR') + ' kg)' : ''}</div>`;
        if (vg) {
          h += `<div>Saiu de</div><div>${vg.de ? esc(nomeB(vg.de)) : 'Fora da cidade (rodovia)'}</div>`;
          if (vg.paradas) h += `<div>Paradas</div><div>${Math.min(vg.idx + 1, vg.paradas.length)} de ${vg.paradas.length}</div>` + vg.paradas.map((q, k) => `<div>${k + 1}. ${esc(nomeB(q.b.id))}</div><div>${(q.q * 1000).toFixed(0)} kg ${q.ok ? '· entregue' : k === vg.idx ? '· próxima' : ''}</div>`).join('');
          else h += `<div>Vai para</div><div>${vg.para ? esc(nomeB(vg.para)) : 'Fora da cidade (exportação)'}</div>`;
          h += `<div>Estado</div><div>${esc(vg.estado || (v.dwell > 0 ? 'descarregando' : 'a caminho'))}</div>`;
        }
      }
      h += `<div>Estado</div><div>${estadoIA(v)}</div>`;
      if (v.why && MOTIVO_PARADA[v.why] && v.speed < 1) h += `<div>Motivo da parada</div><div>${MOTIVO_PARADA[v.why]}</div>`;
      if ((v.paradoReal || 0) > 1) h += `<div>Parado há</div><div>${Math.round(v.paradoReal)} s (de verdade)</div>`;
      if (v.desviou) h += `<div>Desvios de trânsito</div><div>${v.desviou}</div>`;
      if (v.stuck > 3) h += `<div>Parado há</div><div>${Math.round(v.stuck)} s</div>`;
      h += '</div>';
    } else {
      h = `<h2>Pedestre</h2><div class="sub">${p.waiting ? 'Esperando para atravessar na faixa' : p.state === 'stop' ? 'Esperando o ônibus' : p.crossing ? 'Atravessando na faixa' : 'Caminhando pela calçada'}</div>`;
    }
    if (trip) {
      const from = G.buildings.get(trip.from), to = G.buildings.get(trip.to);
      h += `<div class="sec">Viagem</div><div class="list"><div class="it" data-act="cit" data-id="${trip.c}"><span>${esc(Pop.name(trip.c))}</span><span>${Trips.tname(trip.type)}</span></div>`;
      if (from) h += `<div class="it" data-act="bld" data-id="${from.id}"><span>Origem</span><span>${esc(MODEL_BY_ID(from.m).nome)}</span></div>`;
      if (to) h += `<div class="it" data-act="bld" data-id="${to.id}"><span>Destino</span><span>${esc(MODEL_BY_ID(to.m).nome)}</span></div>`;
      h += '</div>';
      if (rec) h += `<div class="kv"><div>Meio de transporte</div><div>${{ pe: 'A pé', carro: 'Carro', moto: 'Moto', onibus: 'Ônibus', carona: 'Carona ou lotação' }[rec.modo] || rec.modo}</div><div>Estado</div><div>${esc(rec.estado)}</div><div>Chegada prevista</div><div>${rec.fim ? 'chegou' : rec.eta > agora ? 'em ' + (rec.eta - agora) + ' min' : 'agora'}</div>${rec.vaga ? `<div>Estacionamento</div><div>${rec.vaga.tipo === 'publico' ? 'estacionamento público' : rec.vaga.tipo === 'rua' ? 'vaga na rua' : rec.vaga.sub === 'garagem' || rec.vaga.sub === 'interna' ? 'garagem de casa' : 'vaga do lugar'}</div>` : ''}</div>`;
    }
    h += '<div class="muted" style="margin-top:6px">A rota aparece no mapa: laranja entregas, azul trabalho, verde compras.</div>';
    this.show('a', h, v ? { v } : { p });
  },
  tile(x, z) {
    const i = idx(x, z);
    let h = `<h2>Terreno</h2><div class="sub">Lote ${x}, ${z}</div><div class="kv">`;
    h += `<div>Altura</div><div>${tileH(x, z).toFixed(1).replace('.', ',')} m</div>`;
    h += `<div>Zona</div><div>${G.zone[i] ? ZONES[G.zone[i]].nome : 'Sem zona'}</div>`;
    h += `<div>Valor do terreno</div><div>${pct(G.landValue[i])}</div>`;
    h += `<div>Poluição</div><div>${pct(G.pollution[i])}</div>`;
    if (G.misc[i] === 2) h += '<div>Área de preservação</div><div>Sim</div>';
    if (G.water[i]) h += '<div>Água</div><div>Rio, lagoa ou mar</div>';
    h += '</div>';
    this.show('t', h, {});
  }
};
function occupation(c) {
  if (Pop.school[c] >= 0) return 'Estudante';
  if (Pop.work[c] >= 0) { const b = G.buildings.get(Pop.work[c]); const m = b ? MODEL_BY_ID(b.m) : null; return m ? ({ com: 'Comércio', off: 'Escritório', ind: 'Indústria', pub: 'Serviço público' }[m.jobType] || 'Trabalhador') : 'Trabalhador'; }
  const a = Pop.age[c];
  if (a === 4) return 'Aposentado';
  if (a <= 1) return 'Fora da escola';
  return 'Desempregado';
}
const fmtN1 = (v) => (Math.round(v * 10) / 10).toLocaleString('pt-BR');
const FASES = (f) => f < 0.06 ? 'Colheita feita: palhada' : f < 0.14 ? 'Preparo do solo' : f < 0.22 ? 'Plantio' : f < 0.85 ? 'Crescendo' : 'Pronta para colher';
function prodInfo(b, m) {
  const P = m.prod;
  let h = '<div class="sec">Produção</div>';
  const ef = b.efic ?? b.ritmo ?? 0;
  if (P.tipo !== 'armazem') h += `${bar(ef, ef > 0.7 ? '#2fbf71' : ef > 0.3 ? '#ffa726' : '#ef5350')}<div class="kv"><div>Eficiência</div><div>${pct(ef)}${b.motivo ? ' · ' + esc(b.motivo) : ''}</div>`;
  else h += '<div class="kv">';
  if (P.tipo === 'fazenda') h += `<div>Lavoura</div><div>${FASES(b.ciclo || 0)} (${pct(b.ciclo || 0)})</div><div>Safra</div><div>${Object.entries(P.sai).map(([k, q]) => fmtInt(q * P.ciclo) + ' ' + RES[k].un + ' de ' + RES[k].nome.toLowerCase()).join(', ')} a cada ${P.ciclo} dia${P.ciclo > 1 ? 's' : ''}</div><div>Safras colhidas</div><div>${b.safras || 0}</div>`;
  if (P.entra) h += `<div>Insumos</div><div>${Object.entries(P.entra).map(([k, q]) => fmtInt(q) + ' ' + RES[k].un + '/dia de ' + RES[k].nome.toLowerCase()).join(', ')}</div>`;
  if (P.sai && P.tipo !== 'fazenda') h += `<div>Produz</div><div>${Object.entries(P.sai).map(([k, q]) => fmtInt(q) + ' ' + RES[k].un + '/dia de ' + RES[k].nome.toLowerCase()).join(', ')} (no máximo)</div>`;
  if (P.aceita) h += `<div>Guarda</div><div>${P.aceita.map((k) => RES[k].nome.toLowerCase()).join(', ')}</div>`;
  let tot = 0; for (const k in b.est || {}) tot += b.est[k];
  h += `<div>Estoque</div><div>${fmtN1(tot)} de ${fmtInt(P.cap)} t</div>`;
  for (const [k, q] of Object.entries(b.est || {})) if (q >= 0.05) h += `<div>· ${RES[k].nome}</div><div>${fmtN1(q)} ${RES[k].un}</div>`;
  for (const [k, q] of Object.entries(b.vem || {})) if (q >= 0.05) h += `<div>· chegando ${RES[k].nome.toLowerCase()}</div><div>${fmtN1(q)} ${RES[k].un}</div>`;
  if (b.receitaDia !== undefined) h += `<div>Valor produzido</div><div>${fmtMoney(b.receitaDia)}/dia</div><div>Custo (insumos e manutenção)</div><div>${fmtMoney(b.custoDia || 0)}/dia</div>`;
  h += '</div>';
  return h;
}
function budgetKey(t) {
  return { producao: 'producao', bombeamento: 'agua', energia: 'energia', subestacao: 'energia', captacao: 'agua', eta: 'agua', ete: 'agua', reservatorio: 'agua', saude: 'saude', educacao: 'educacao', policia: 'seguranca', bombeiros: 'bombeiros', aterro: 'limpeza', coleta: 'limpeza', incinerador: 'limpeza', parque: 'lazer', lazer: 'lazer', terminal: 'transporte', rodoviaria: 'transporte' }[t] || 'lazer';
}

// ---------------- janelas ----------------
export const Windows = {
  el: null, open: null, ui: null,
  init(ui) {
    this.ui = ui;
    this.el = document.getElementById('windows');
    this.el.addEventListener('input', (e) => this.onInput(e));
    this.el.addEventListener('change', (e) => { if (e.target.type === 'range' && e.target.dataset.cfg) this.onInput(e); });
    this.el.addEventListener('click', (e) => this.onClick(e));
  },
  toggle(id) { if (this.open === id) this.close(); else this.show(id); },
  close() { this.el.innerHTML = ''; this.open = null; this.ui.syncButtons(); },
  show(id, arg) {
    this.open = id; this.arg = arg;
    this.render();
    this.ui.syncButtons();
  },
  render() {
    const id = this.open;
    if (!id) return;
    const f = this['w_' + id];
    if (!f) return;
    const [html, cls] = f.call(this);
    const scroll = this.el.firstChild ? this.el.firstChild.scrollTop : 0;
    this.el.innerHTML = `<div class="win panel ${cls || ''}"><button class="close" data-act="close">${ICON.fechar}</button>${html}</div>`;
    this.el.firstChild.scrollTop = scroll;
    if (this.after) { this.after(); this.after = null; }
  },
  refresh() { if (this.open && !this.el.contains(document.activeElement) || (document.activeElement && document.activeElement.type !== 'range')) this.render(); },
  onInput(e) {
    const t = e.target;
    if (t.dataset.tax) { G.taxes[t.dataset.tax] = +t.value; t.parentElement.lastElementChild.textContent = t.value + '%'; }
    if (t.dataset.bud) { G.budget[t.dataset.bud] = +t.value; t.parentElement.lastElementChild.textContent = t.value + '%'; S.dirtyCov = true; S.dirtyNet = true; }
    if (t.dataset.cfg) {
      const st = Config.s, k = t.dataset.cfg;
      let v = t.type === 'checkbox' ? t.checked : t.value;
      if (t.dataset.num) v = +v;
      if (k === 'preset') { if (v !== 'personalizada') applyPreset(v); else { st.preset = v; saveConfig(); } }
      else { st[k] = v; if (t.dataset.gfx2) st.preset = 'personalizada'; saveConfig(); }
      Audio.ui('click');
      if (t.type !== 'range' || e.type === 'change') this.render(); else { const o = t.parentElement.lastElementChild; if (o && t.dataset.fmt) o.textContent = FMT[t.dataset.fmt](v); }
    }
    if (t.dataset.vol) {
      Config.s.vol[t.dataset.vol] = +t.value; saveConfig();
      t.parentElement.lastElementChild.textContent = t.value + '%';
    }
    if (t.dataset.linename) { const l = G.lines.find((q) => q.id === +t.dataset.linename); if (l) l.nome = t.value; }
  },
  onClick(e) {
    const a = e.target.closest('[data-act]');
    if (!a) return;
    const act = a.dataset.act;
    if (act === 'close') this.close();
    else if (act === 'tab') { this.tab = a.dataset.tab; Audio.ui('click'); this.render(); }
    else if (act === 'ctab') { this.ctab = a.dataset.tab; Audio.ui('click'); this.render(); }
    else if (act === 'preset') { applyPreset(a.dataset.v); Audio.ui('ok'); this.render(); }
    else if (act === 'reset') { resetConfig(); Audio.ui('ok'); this.ui.notice('Configurações restauradas para o padrão.', 'info'); this.render(); }
    else if (act === 'mute') { Config.s.mute = !Config.s.mute; saveConfig(); this.render(); }
    else if (act === 'loan') {
      const v = +a.dataset.v;
      G.loans.push({ valor: v, juros: v >= 1000000 ? 0.025 : 0.02, dias: 0 }); G.money += v;
      G.finance.today.inc['Empréstimos'] = (G.finance.today.inc['Empréstimos'] || 0) + v;
      this.ui.notice(`Empréstimo de ${fmtMoney(v)} contratado.`, 'info'); this.render();
    } else if (act === 'payloan') {
      const L = G.loans[+a.dataset.k];
      if (L && G.money >= L.valor) { G.money -= L.valor; G.loans.splice(+a.dataset.k, 1); G.finance.today.exp['Pagamento de empréstimo'] = (G.finance.today.exp['Pagamento de empréstimo'] || 0) + L.valor; this.render(); }
      else this.ui.notice('Dinheiro insuficiente para quitar.', 'ruim');
    } else if (act === 'buses') {
      const l = G.lines.find((q) => q.id === +a.dataset.id);
      if (l) { l.buses = Math.max(0, Math.min(20, l.buses + +a.dataset.d)); if (+a.dataset.d < 0) { const vs = Traffic.list.filter((v) => v.line === l.id); if (vs.length > l.buses) Traffic.finish(vs[vs.length - 1], true); } this.render(); }
    } else if (act === 'rmline') { Transit.removeLine(+a.dataset.id); this.render(); }
    else if (act === 'newline') { this.close(); this.ui.selectTool('line'); }
    else if (act === 'showline') { const l = G.lines.find((q) => q.id === +a.dataset.id); if (l && l.stops.length) { const i = l.stops[0]; centerOn(cx(i % GRID), cz((i / GRID) | 0), 500); } }
    else if (act === 'buy') {
      const k = +a.dataset.k;
      const price = sectorPrice();
      if (!canAfford(price)) this.ui.notice('Dinheiro insuficiente para comprar esta área.', 'ruim');
      else { G.unlocked[k] = 1; addMoney(-price, 'Compra de área'); this.ui.notice('Nova área comprada! A cidade pode crescer para lá.', 'bom'); this.render(); }
    } else if (act === 'goto') { centerOn(+a.dataset.x, +a.dataset.z, 600); }
    else if (act === 'diag') { Rotas.diag = !Rotas.diag; Rotas.t = 1; this.render(); }
    else if (act === 'rotas') { Rotas.camada = !Rotas.camada; Rotas.t = 1; this.render(); }
    else if (act === 'layer') { this.ui.setOverlay(a.dataset.id === this.ui.overlay ? null : a.dataset.id); }
  },
  w_orcamento() {
    const T = G.taxes, Bd = G.budget;
    const tax = (k, n) => `<div class="slider"><span>${n}</span><input type="range" min="0" max="25" step="1" value="${T[k]}" data-tax="${k}"><span>${T[k]}%</span></div>`;
    const bud = (k, n) => `<div class="slider"><span>${n}</span><input type="range" min="50" max="150" step="5" value="${Bd[k]}" data-bud="${k}"><span>${Bd[k]}%</span></div>`;
    const y = G.finance.yesterday, td = G.finance.today;
    const rows = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div>${esc(k)}</div><div>${fmtMoney(v)}</div>`).join('') || '<div class="muted">Nada ainda</div><div></div>';
    const hr = Econ.hourly;
    let h = `<h2>Orçamento da prefeitura</h2><div class="sub">Impostos mais altos arrecadam mais, mas espantam moradores e empresas. Verbas abaixo de 100% reduzem o alcance e a capacidade dos serviços.</div>`;
    h += `<div class="kv" style="max-width:460px"><div>Dinheiro em caixa</div><div>${fmtMoney(G.money)}</div><div>Saldo por hora (agora)</div><div style="color:${(hr.inc - hr.exp) >= 0 ? '#7fe0a8' : '#ff9a98'}">${fmtMoney((hr.inc || 0) - (hr.exp || 0))}</div><div>Saldo de ontem</div><div>${fmtMoney(G.finance.lastIncome - G.finance.lastExpense)}</div></div>`;
    h += `<div class="grid2"><div><div class="sec">Impostos</div>${tax('res', 'Residencial')}${tax('com', 'Comercial')}${tax('ind', 'Industrial')}${tax('off', 'Escritórios')}</div>`;
    h += `<div><div class="sec">Verbas dos serviços</div>${bud('energia', 'Energia')}${bud('agua', 'Água e esgoto')}${bud('saude', 'Saúde')}${bud('educacao', 'Educação')}${bud('seguranca', 'Segurança')}${bud('bombeiros', 'Bombeiros')}${bud('limpeza', 'Limpeza urbana')}${bud('transporte', 'Transporte')}${bud('lazer', 'Lazer e cultura')}${bud('vias', 'Manutenção das vias')}</div></div>`;
    h += `<div class="grid2"><div><div class="sec">Receitas de hoje</div><div class="kv">${rows(td.inc)}</div><div class="sec">Receitas de ontem</div><div class="kv">${rows(y.inc)}</div></div><div><div class="sec">Despesas de hoje</div><div class="kv">${rows(td.exp)}</div><div class="sec">Despesas de ontem</div><div class="kv">${rows(y.exp)}</div></div></div>`;
    h += '<div class="sec">Empréstimos</div>';
    if (G.loans.length) h += '<div class="list">' + G.loans.map((L, k) => `<div class="it"><span>${fmtMoney(L.valor)} · juros ${(L.juros * 100).toFixed(1).replace('.', ',')}% ao mês</span><span><button class="btn" data-act="payloan" data-k="${k}">Quitar</button></span></div>`).join('') + '</div>';
    if (!G.unlimited && G.loans.length < 3) h += `<div class="row"><button class="btn" data-act="loan" data-v="100000">Pegar R$ 100 mil</button><button class="btn" data-act="loan" data-v="500000">Pegar R$ 500 mil</button><button class="btn" data-act="loan" data-v="1000000">Pegar R$ 1 milhão</button></div>`;
    return [h];
  },
  w_stats() {
    const tab = this.tab || 'pop';
    const tabs = [['pop', 'População'], ['din', 'Finanças'], ['emp', 'Emprego'], ['mob', 'Mobilidade'], ['srv', 'Serviços']];
    let h = '<h2>Estatísticas da cidade</h2>';
    h += '<div class="tabs">' + tabs.map(([k, n]) => `<button data-act="tab" data-tab="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('') + '</div>';
    const st = Pop.stats;
    if (tab === 'pop') {
      h += `<div class="grid2"><div class="kv"><div>População</div><div>${fmtInt(Pop.count)}</div>${AGE_NOMES.map((n, k) => `<div>${n}s</div><div>${fmtInt(st.byAge[k])}</div>`).join('')}<div>Estudantes</div><div>${fmtInt(st.students)}</div><div>Fora da escola (0-17)</div><div>${fmtInt(st.unschooled)}</div></div>`;
      h += `<div class="kv">${EDU_NOMES.map((n, k) => `<div>${n}</div><div>${fmtInt(st.byEdu[k])}</div>`).join('')}<div>Famílias de renda baixa</div><div>${fmtInt(st.byWealth ? st.byWealth[1] : 0)}</div><div>Renda média</div><div>${fmtInt(st.byWealth ? st.byWealth[2] : 0)}</div><div>Renda alta</div><div>${fmtInt(st.byWealth ? st.byWealth[3] : 0)}</div></div></div>`;
      h += '<canvas class="chart" id="ch1"></canvas>';
      this.after = () => chart('ch1', [['pop', '#2fbf71', 'População']]);
    } else if (tab === 'din') {
      h += `<div class="kv"><div>Receita de ontem</div><div>${fmtMoney(G.finance.lastIncome)}</div><div>Despesa de ontem</div><div>${fmtMoney(G.finance.lastExpense)}</div><div>Exportação de mercadorias</div><div>${fmtInt(Econ.goods.export)} t/dia</div><div>Importação de mercadorias</div><div>${fmtInt(Econ.goods.import)} t/dia</div></div>`;
      h += '<canvas class="chart" id="ch1"></canvas><canvas class="chart" id="ch2" style="margin-top:8px"></canvas>';
      this.after = () => { chart('ch1', [['money', '#f2c230', 'Caixa']]); chart('ch2', [['inc', '#2fbf71', 'Receitas'], ['exp', '#ef5350', 'Despesas']]); };
    } else if (tab === 'emp') {
      const J = Econ.jobs;
      h += `<div class="grid2"><div class="kv"><div>Pessoas em idade de trabalhar</div><div>${fmtInt(st.workforce)}</div><div>Empregados</div><div>${fmtInt(st.workers)}</div><div>Desempregados</div><div>${fmtInt(st.unemployed)}</div><div>Taxa de desemprego</div><div>${pct(st.workforce ? st.unemployed / st.workforce : 0)}</div></div>`;
      h += `<div class="kv"><div>Vagas no comércio</div><div>${fmtInt(J.byType.com)} (${fmtInt(J.freeByType.com)} livres)</div><div>Vagas na indústria</div><div>${fmtInt(J.byType.ind)} (${fmtInt(J.freeByType.ind)} livres)</div><div>Vagas em escritórios</div><div>${fmtInt(J.byType.off)} (${fmtInt(J.freeByType.off)} livres)</div><div>Vagas no serviço público</div><div>${fmtInt(J.byType.pub)} (${fmtInt(J.freeByType.pub)} livres)</div></div></div>`;
      h += '<canvas class="chart" id="ch1"></canvas>';
      this.after = () => chart('ch1', [['unemp', '#ef5350', 'Desemprego', true], ['hap', '#2fbf71', 'Satisfação', true]]);
    } else if (tab === 'mob') {
      const tr = Trips.today;
      const tot = tr.car + tr.bus + tr.walk || 1;
      h += `<div class="kv"><div>Viagens hoje</div><div>${fmtInt(tr.total)}</div><div>De carro</div><div>${pct(tr.car / tot)}</div><div>De ônibus</div><div>${pct(tr.bus / tot)}</div><div>A pé</div><div>${pct(tr.walk / tot)}</div><div>Viagens sem como ir</div><div>${fmtInt(tr.fail)}</div><div>Tempo médio até o trabalho</div><div>${Math.round(tr.commuteN ? tr.commuteSum / tr.commuteN : G.stats.lastCommute || 0)} min</div><div>Congestionamento médio</div><div>${pct(Econ.congestion)}</div><div>Veículos na tela</div><div>${Traffic.list.length} (cada um representa ~${Math.max(1, Math.round(Trips.rate.car / Math.max(0.05, Traffic.list.length / 40)))} viagens)</div><div>Veículos que travaram e desistiram</div><div>${Traffic.stats.despawnedStuck}</div></div>`;
      h += '<canvas class="chart" id="ch1"></canvas>';
      this.after = () => chart('ch1', [['car', '#4a8fe0', 'Carro'], ['bus', '#f2c230', 'Ônibus'], ['walk', '#2fbf71', 'A pé']]);
    } else {
      h += `<div class="grid2"><div class="kv"><div>Energia</div><div>${S.power.served.toFixed(1)} de ${S.power.supply.toFixed(1)} MW (pedido ${S.power.demand.toFixed(1)})</div><div>Água</div><div>${fmtInt(S.water.used || 0)} de ${fmtInt(S.water.supply)} m³ (pedido ${fmtInt(S.water.demand)})</div><div>Água tratada</div><div>${pct(S.water.treated)}</div><div>Esgoto tratado</div><div>${pct(S.water.sewageTreated)}</div></div>`;
      h += `<div class="kv"><div>Incêndios</div><div>${Incidents.stats.fogo}</div><div>Emergências médicas</div><div>${Incidents.stats.saude}</div><div>Ocorrências policiais</div><div>${Incidents.stats.crime}</div><div>Atendidas</div><div>${Incidents.stats.atendidos}</div><div>Sem atendimento a tempo</div><div>${Incidents.stats.perdidos}</div><div>Lixo coletado hoje</div><div>${fmtInt(S.garbage.collectedToday || 0)} kg</div></div></div>`;
      h += '<canvas class="chart" id="ch1"></canvas>';
      this.after = () => chart('ch1', [['pol', '#a1887f', 'Poluição', true], ['cri', '#ef5350', 'Criminalidade', true], ['cong', '#ffa726', 'Congestionamento', true]]);
    }
    return [h];
  },
  w_transporte() {
    let h = '<h2>Transporte público</h2><div class="sub">Crie pontos nas ruas e depois linhas ligando bairros, comércio e indústria. As pessoas usam o ônibus quando há ponto perto de casa e do destino.</div>';
    h += `<div class="kv"><div>Pontos de ônibus</div><div>${G.stops.size}</div><div>Passageiros hoje</div><div>${fmtInt(G.stats.busRidersToday || 0)}</div><div>Ônibus circulando</div><div>${Traffic.list.filter((v) => v.kind === 'bus').length}</div></div>`;
    h += `<div class="row"><button class="btn pri" data-act="newline">${ICON.linha}Criar nova linha</button></div>`;
    for (const l of G.lines) {
      const buses = Traffic.list.filter((v) => v.line === l.id);
      const load = buses.reduce((s, v) => s + (v.load || 0), 0);
      h += `<div class="sec" style="color:${l.cor}">${esc(l.nome)}</div>`;
      h += `<div class="kv"><div>Pontos</div><div>${l.stops.length}</div><div>Ônibus</div><div><button class="btn" data-act="buses" data-id="${l.id}" data-d="-1">${ICON.menos}</button> ${l.buses} <button class="btn" data-act="buses" data-id="${l.id}" data-d="1">${ICON.mais}</button></div><div>Passageiros hoje / ontem</div><div>${fmtInt(l.stats.hoje)} / ${fmtInt(l.stats.ontem)}</div><div>A bordo agora</div><div>${load}</div><div>Intervalo entre ônibus</div><div>${l.buses ? 'um a cada ~' + Math.max(1, Math.round(Transit.cycleMin(l) / l.buses)) + ' s' : '—'}</div><div>Custo</div><div>${fmtMoney(l.buses * 520)}/dia</div><div>Situação</div><div>${l.ok ? 'Operando' : 'Sem caminho entre os pontos'}</div></div>`;
      h += `<div class="row"><button class="btn" data-act="showline" data-id="${l.id}">Ver no mapa</button><button class="btn danger" data-act="rmline" data-id="${l.id}">Remover linha</button></div>`;
    }
    return [h];
  },
  w_metas() {
    let h = '<h2>Metas da carreira</h2>';
    if (G.mode !== 'carreira') h += '<div class="sub">No modo livre não há metas. Construa à vontade!</div>';
    else {
      h += '<div class="sub">Cumpra as metas para ganhar prêmios em dinheiro e liberar novas construções.</div>';
      for (const g of GOALS) {
        const done = Objectives.done(g.id);
        h += `<div class="goal ${done ? 'done' : ''}"><div class="gi">${done ? ICON.ok : ICON.metas}</div><div><b>${g.nome}</b><small>${g.desc}${g.libera ? ' Libera: ' + g.libera + '.' : ''}</small></div><div class="gp">${done ? 'Cumprida' : Objectives.progressText(g)}<br>${fmtMoney(g.premio)}</div></div>`;
      }
    }
    return [h];
  },
  w_expandir() {
    const price = sectorPrice();
    let h = `<h2>Expandir a cidade</h2><div class="sub">Compre áreas vizinhas para construir. Próxima área: <b>${fmtMoney(price)}</b>.</div>`;
    h += `<div style="display:grid;grid-template-columns:repeat(${SECTORS},1fr);gap:3px;max-width:420px;margin:10px auto">`;
    for (let k = 0; k < SECTORS * SECTORS; k++) {
      const sx = k % SECTORS, sz = (k / SECTORS) | 0;
      const own = G.unlocked[k];
      const adj = !own && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const x = sx + a, z = sz + b; return x >= 0 && z >= 0 && x < SECTORS && z < SECTORS && G.unlocked[z * SECTORS + x]; });
      const wx = (sx + 0.5) * SECTOR * TILE - HALF, wz = (sz + 0.5) * SECTOR * TILE - HALF;
      h += `<button class="btn ${own ? 'pri' : ''}" style="height:44px;padding:0;${!own && !adj ? 'opacity:.35' : ''}" ${adj ? `data-act="buy" data-k="${k}"` : `data-act="goto" data-x="${wx}" data-z="${wz}"`} title="${own ? 'Sua área' : adj ? 'Comprar' : 'Compre uma área vizinha antes'}">${own ? ICON.ok : adj ? ICON.mais : ''}</button>`;
    }
    h += '</div>';
    return [h, 'small'];
  },
  w_camadas() {
    let h = '<h2>Camadas de informação</h2><div class="sub">Veja a cidade por dentro.</div><div class="opts" style="grid-template-columns:1fr 1fr">';
    for (const L of this.ui.layers) { if (L.oculto) continue; h += `<button class="opt ${this.ui.overlay === L.id ? 'on' : ''}" data-act="layer" data-id="${L.id}"><b>${L.nome}</b></button>`; }
    h += '</div>';
    return [h, 'small'];
  },
  w_config() {
    const st = Config.s;
    const tab = this.ctab || 'graficos';
    const tabs = [['graficos', 'Gráficos'], ['audio', 'Áudio'], ['jogo', 'Jogo'], ['indicadores', 'Indicadores'], ['controles', 'Controles']];
    let h = '<h2>Configurações</h2><div class="sub">Tudo muda na hora e fica salvo neste navegador.</div>';
    h += '<div class="tabs">' + tabs.map(([k, n]) => `<button data-act="ctab" data-tab="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('') + '</div>';
    const opt = (k, list, g = true) => `<select data-cfg="${k}" ${g ? 'data-gfx2="1"' : ''} ${typeof st[k] === 'number' ? 'data-num="1"' : ''}>${list.map(([v, n]) => `<option value="${v}" ${String(st[k]) === String(v) ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
    const row = (n, ctl, dica = '') => `<div class="cfg-row"><div><b>${n}</b>${dica ? `<small>${dica}</small>` : ''}</div><div>${ctl}</div></div>`;
    const rg = (k, a, b, s2, fmt) => `<div class="cfg-rg"><input type="range" min="${a}" max="${b}" step="${s2}" value="${st[k]}" data-cfg="${k}" data-num="1" data-gfx2="1" data-fmt="${fmt}"><span>${FMT[fmt](st[k])}</span></div>`;
    const chk = (k, g = true) => `<label class="sw"><input type="checkbox" data-cfg="${k}" ${g ? 'data-gfx2="1"' : ''} ${st[k] ? 'checked' : ''}><i></i></label>`;
    const NQ = [['baixa', 'Baixa'], ['media', 'Média'], ['alta', 'Alta']];
    if (tab === 'graficos') {
      h += row('Qualidade geral', `<div class="seg">${[['baixa', 'Baixa'], ['media', 'Média'], ['alta', 'Alta'], ['ultra', 'Ultra']].map(([v, n]) => `<button data-act="preset" data-v="${v}" class="${st.preset === v ? 'on' : ''}">${n}</button>`).join('')}${st.preset === 'personalizada' ? '<span class="muted" style="margin-left:8px">Personalizada</span>' : ''}</div>`);
      h += '<div class="sec">Imagem</div>';
      h += row('Escala da resolução', rg('renderScale', 0.5, 1.5, 0.05, 'pct'), 'Menos que 100% fica mais leve e menos nítido');
      h += row('Resolução máxima', opt('maxRes', [[720, '720p'], [1080, '1080p'], [1440, '1440p'], [2160, '4K'], [4320, '8K']]));
      h += row('Antisserrilhado', opt('aa', [['off', 'Desligado'], ['fxaa', 'FXAA (leve)'], ['msaa', 'MSAA 4x']]));
      h += row('Limite de quadros por segundo', opt('fpsCap', [[30, '30'], [60, '60'], [90, '90'], [120, '120'], [0, 'Sem limite']], false));
      h += '<div class="sec">Distância e detalhe</div>';
      h += row('Distância de desenho', rg('drawDist', 600, 4000, 100, 'm'), 'Prédios, árvores, carros, postes e luzes');
      h += row('Qualidade das construções', opt('lod', [['baixo', 'Baixa'], ['medio', 'Média'], ['alto', 'Alta'], ['ultra', 'Ultra']]), 'Até onde os prédios aparecem completos, com janelas, sacadas e detalhes');
      h += row('Qualidade dos veículos', opt('vehQ', NQ), 'Até onde aparecem rodas girando, vidros com interior e detalhes');
      h += row('Luzes dos veículos', opt('vehLights', [['off', 'Desligadas'], ['perto', 'Só perto da câmera'], ['todas', 'Todas']]), 'Faróis, lanternas, freio, setas e giroflex');
      h += row('Texturas e relevo fino', opt('textures', NQ));
      h += row('Densidade da vegetação', rg('vegetation', 0.2, 1, 0.05, 'pct'));
      h += '<div class="sec">Luz e sombras</div>';
      h += row('Sombras', opt('shadows', [[0, 'Desligadas'], [1024, 'Baixas'], [2048, 'Altas'], [4096, 'Muito altas']]));
      h += row('Iluminação', opt('lighting', [['baixa', 'Simples'], ['media', 'Com brilho'], ['alta', 'Completa']]), 'Brilho das luzes, faróis e janelas à noite');
      h += row('Oclusão de ambiente', chk('ao'), 'Cantos e encontros mais escuros, mais realista');
      h += row('Reflexos', opt('reflections', [['off', 'Desligados'], ['simples', 'Simples'], ['alta', 'Altos']]), 'Céu refletido em vidros, carros e chão molhado');
      h += row('Qualidade da água', opt('water', NQ));
      h += '<div class="sec">Clima e efeitos</div>';
      h += row('Efeitos de clima', opt('weatherFx', NQ), 'Quantidade de gotas de chuva e respingos');
      h += row('Neblina de distância', chk('fog'));
      h += row('Desfoque de movimento', chk('motionBlur'), 'Opcional');
      h += row('Profundidade de campo', chk('dof'), 'Opcional: desfoca o que está longe do centro');
      h += '<div class="sec">Simulação na tela</div>';
      h += row('Veículos na tela (máximo)', rg('maxCars', 60, 700, 10, 'n'));
      h += row('Pedestres na tela (máximo)', rg('maxPeds', 60, 800, 10, 'n'));
    } else if (tab === 'audio') {
      const vol = (k, n) => row(n, `<div class="cfg-rg"><input type="range" min="0" max="100" step="1" value="${st.vol[k]}" data-vol="${k}"><span>${st.vol[k]}%</span></div>`);
      h += row('Som', `<button class="btn ${st.mute ? 'danger' : ''}" data-act="mute">${st.mute ? 'Mudo: ligar o som' : 'Deixar mudo'}</button>`);
      h += vol('master', 'Volume geral') + vol('music', 'Música');
      h += '<div class="sec">Veículos</div>' + vol('carros', 'Carros') + vol('motos', 'Motos') + vol('caminhoes', 'Caminhões') + vol('onibus', 'Ônibus') + vol('sirenes', 'Sirenes');
      h += '<div class="sec">Ambiente</div>' + vol('urbano', 'Ambiente urbano') + vol('natureza', 'Natureza') + vol('weather', 'Clima (chuva, vento, trovão)') + vol('construcao', 'Construção e demolição');
      h += '<div class="sec">Outros</div>' + vol('sfx', 'Efeitos') + vol('ui', 'Interface');
      h += `<div class="sub">${Audio.ok ? (Audio.ctx.state === 'running' ? 'Som funcionando.' : 'O som começa depois do primeiro clique na página.') : 'Este navegador não toca sons.'}</div>`;
    } else if (tab === 'jogo') {
      h += row('Clima', `<select data-cfg="clima">${[['auto', 'Automático (muda sozinho)'], ...Object.entries(TIPOS).map(([k, t]) => [k, 'Sempre: ' + t.nome])].map(([v, n]) => `<option value="${v}" ${st.clima === v ? 'selected' : ''}>${n}</option>`).join('')}</select>`);
      h += row('Minimapa', chk('minimap', false), 'Mapa pequeno no canto da tela');
    } else if (tab === 'indicadores') {
      h += '<div class="sub">Mostra números de desempenho num canto da tela.</div>';
      h += row('Quadros por segundo (FPS)', chk('showFps', false));
      h += row('Memória estimada', chk('showMem', false));
      h += row('Objetos desenhados', chk('showObjs', false));
      h += row('Veículos ativos', chk('showVeh', false));
      h += row('Pedestres ativos', chk('showPeds', false));
    } else {
      h += '<div class="kv">';
      h += '<div>Mover a câmera</div><div>W A S D, setas, ou botão do meio</div><div>Girar e inclinar</div><div>Botão direito + arrastar, Q / E, R / F</div><div>Aproximar</div><div>Roda do mouse, + / -</div><div>Vista de cima</div><div>Tecla V</div><div>Centralizar na cidade</div><div>Tecla Home</div><div>Velocidade</div><div>Espaço pausa, 1, 2, 3</div><div>Girar construção</div><div>Tecla T</div><div>Confirmar demolição</div><div>Enter</div><div>Cancelar ferramenta</div><div>Esc ou botão direito</div>';
      h += '</div>';
      h += '<div class="sec">Créditos</div><div class="sub">Prédios e veículos modelados pelo próprio jogo. Efeitos sonoros: ElevenLabs e sintetizados no jogo. Fonte: Barlow (licença OFL).</div>';
    }
    h += '<div class="row" style="margin-top:14px"><button class="btn" data-act="reset">Restaurar padrão</button></div>';
    return [h, 'w-config'];
  }
};
const FMT = { pct: (v) => Math.round(v * 100) + '%', m: (v) => v + ' m', n: (v) => v };
function sectorPrice() { let n = 0; for (const v of G.unlocked) n += v; return Math.round(60000 * Math.pow(Math.max(1, n - 3), 1.35)); }

// gráfico de linhas simples
function chart(id, series) {
  const cv = document.getElementById(id);
  if (!cv) return;
  const w = cv.clientWidth, h = cv.clientHeight, dpr = window.devicePixelRatio || 1;
  cv.width = w * dpr; cv.height = h * dpr;
  const x = cv.getContext('2d');
  x.scale(dpr, dpr);
  const data = G.history;
  x.fillStyle = '#a7b3be'; x.font = '12px Barlow, sans-serif';
  if (data.length < 2) { x.fillText('Os gráficos aparecem depois do primeiro dia.', 12, 24); return; }
  let mx = -1e9, mn = 1e9;
  for (const [k] of series) for (const d of data) { mx = Math.max(mx, d[k] || 0); mn = Math.min(mn, d[k] || 0); }
  if (series[0][3]) { mn = 0; mx = Math.max(mx, 0.01); }
  if (mx === mn) mx = mn + 1;
  const pad = 30;
  x.strokeStyle = 'rgba(255,255,255,.08)';
  for (let k = 0; k <= 4; k++) { const y = pad / 2 + (h - pad) * k / 4; x.beginPath(); x.moveTo(pad, y); x.lineTo(w - 6, y); x.stroke(); }
  series.forEach(([k, col, name, isPct], si) => {
    x.strokeStyle = col; x.lineWidth = 2; x.beginPath();
    data.forEach((d, i) => { const px = pad + (w - pad - 6) * i / (data.length - 1), py = pad / 2 + (h - pad) * (1 - ((d[k] || 0) - mn) / (mx - mn)); if (i) x.lineTo(px, py); else x.moveTo(px, py); });
    x.stroke();
    x.fillStyle = col; x.fillText(name, pad + 6 + si * 120, 14);
    void isPct;
  });
  x.fillStyle = '#73808c';
  const fm = (v) => series[0][3] ? Math.round(v * 100) + '%' : Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(1) + 'mi' : Math.abs(v) >= 1e3 ? (v / 1e3).toFixed(0) + 'mil' : Math.round(v);
  x.fillText(fm(mx), 2, pad / 2 + 4); x.fillText(fm(mn), 2, h - pad / 2);
  x.fillText('Dia ' + data[0].d, pad, h - 2); x.fillText('Dia ' + data[data.length - 1].d, w - 48, h - 2);
}
Object.assign(Windows, PainelEco);
export { REGIONS, SCENARIOS, Bus };
