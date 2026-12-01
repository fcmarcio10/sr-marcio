import { TILE } from '../core/config.js';
// Lista de ferramentas da barra de construção.
import { ROAD_TYPES, ZONES } from '../core/config.js';
import { MODELS, MODEL } from '../buildings/catalog.js';
import { ICON } from './icons.js';

const svcIcon = { 'Energia': ICON.energia, 'Água e esgoto': ICON.agua, 'Saúde': ICON.saude, 'Educação': ICON.educacao, 'Segurança': ICON.policia, 'Emergência': ICON.bombeiros, 'Limpeza urbana': ICON.lixo, 'Construções': ICON.construcoes, 'Transporte': ICON.onibus, 'Paisagismo': ICON.arvore };
const svcCor = { 'Energia': '#d49a12', 'Água e esgoto': '#2a78c8', 'Saúde': '#d8433f', 'Educação': '#7b5cc8', 'Segurança': '#2c4f8a', 'Emergência': '#c0392b', 'Limpeza urbana': '#8a6d3b', 'Construções': '#5a7a8a', 'Transporte': '#1e88a5', 'Paisagismo': '#3f8f3a' };

const fmtN = (n) => Math.round(n).toLocaleString('pt-BR');
const prodCor = { 'Agricultura': '#7ab648', 'Extração': '#9a7a4a', 'Indústria': '#c07a2a', 'Logística': '#e67e22' };
const prodTool = (m) => ({ id: 'p_' + m.key, tipo: 'place', model: m, nome: m.nome, preco: m.custo, cor: prodCor[m.svc.grupo] || '#557', icon: m.prod.tipo === 'fazenda' ? ICON.arvore : ICON.fabrica, desc: descProd(m) });
const prodTools = (g, f = () => true) => MODELS.filter((m) => m.prod && m.svc.grupo === g && f(m)).map(prodTool);
function descProd(m) {
  const P = m.prod, n = (o) => Object.entries(o).map(([k, q]) => `${q} ${RES_UN[k] || 't'} de ${RES_NOME[k] || k}`).join(' e ');
  const base = `${m.w}x${m.d} lotes, ${m.jobs} empregos.`;
  if (P.tipo === 'fazenda') return `Planta, cuida e colhe ${n(Object.fromEntries(Object.entries(P.sai).map(([k, q]) => [k, q * P.ciclo])))} a cada ${P.ciclo} dia${P.ciclo > 1 ? 's' : ''}. Usa água e energia. ${base}`;
  if (P.tipo === 'extracao') return `Tira ${n(P.sai)} por dia.${P.perto_agua ? ' Precisa ficar na beira da água.' : ''} ${base}`;
  if (P.tipo === 'fabrica') return `Transforma ${n(P.entra)} em ${n(P.sai)} por dia. Sem insumo, energia ou água, para. ${base}`;
  return `Guarda até ${P.cap} t. Recebe e despacha caminhões.${P.distribui ? ' Abastece as lojas.' : ''} ${base}`;
}
const RES_NOME = { trigo: 'trigo', milho: 'milho', soja: 'soja', cana: 'cana', madeira: 'madeira', pedra: 'pedra', areia: 'areia', ferro: 'minério de ferro', carvao: 'carvão', petroleo: 'petróleo', aco: 'aço', alimentos: 'alimentos', materiais: 'materiais de construção', industrializados: 'produtos industrializados', combustiveis: 'combustíveis' };
const RES_UN = { madeira: 'm³', areia: 'm³', petroleo: 'm³', combustiveis: 'm³' };
const placeTool = (m) => ({ id: 'p_' + m.key, tipo: 'place', model: m, nome: m.nome, preco: m.custo, cor: svcCor[m.svc.grupo] || '#557', icon: svcIcon[m.svc.grupo] || ICON.construcoes, desc: descSvc(m) });
function descSvc(m) {
  const s = m.svc;
  const tam = `${m.w}x${m.d} lotes`;
  if (s.tipo === 'energia') return `Gera ${s.mw} MW${s.solar ? ' (só de dia)' : s.vento ? ' (conforme o vento)' : s.combustivel ? ' queimando carvão (compra de fora se faltar)' : ''}${s.perto_agua ? '. Precisa ficar na beira de rio ou lagoa' : ''}. A energia vai por todas as ruas ligadas, sem fios. ${tam}.`;
  if (s.tipo === 'subestacao') return 'Não é mais necessária: a energia vai por todas as ruas ligadas.';
  if (s.tipo === 'captacao') return s.perto_agua ? `Capta ${s.m3} m³/dia. Precisa ficar perto de rio, lagoa ou mar e precisa de energia. ${tam}.` : `Água do subsolo: ${s.m3} m³/dia, em qualquer lugar. Precisa de energia. Bom para começar a cidade.`;
  if (s.tipo === 'bombeamento') return `Bombeia mais ${fmtN(s.m3)} m³/dia dos reservatórios para a rede nas horas de maior consumo. Precisa de energia.`;
  if (s.tipo === 'eta') return `Trata ${s.m3} m³/dia de água. Sem tratamento a saúde piora.`;
  if (s.tipo === 'ete') return `Trata ${s.m3} m³/dia de esgoto. Sem ela o esgoto vai para o rio.`;
  if (s.tipo === 'reservatorio') return `Guarda ${fmtN(s.cap)} m³ da água que sobra e solta quando falta (até ${fmtN(s.vazao)} m³/dia).`;
  if (s.tipo === 'saude') return `Atende ${s.cap} pessoas num raio de ${s.raio} lotes pelas ruas${s.veiculos ? `, ${s.veiculos} ambulâncias` : ''}.`;
  if (s.tipo === 'educacao') return `${['Educação infantil', 'Ensino fundamental', 'Ensino médio', 'Ensino superior'][s.nivel]}: ${s.cap} vagas, raio de ${s.raio} lotes.`;
  if (s.tipo === 'policia') return `Cobre ${s.cap} pessoas, raio de ${s.raio} lotes, ${s.veiculos} viaturas.`;
  if (s.tipo === 'bombeiros') return `Raio de ${s.raio} lotes, ${s.veiculos} caminhões.`;
  if (s.tipo === 'aterro') return `Recebe ${s.capTotal.toLocaleString('pt-BR')} t de lixo, ${s.veiculos} caminhões de coleta.`;
  if (s.tipo === 'coleta') return `${s.veiculos} caminhões de coleta. Precisa de aterro ou usina para descarregar.`;
  if (s.tipo === 'incinerador') return `Queima ${s.capDia} t/dia e tem ${s.veiculos} caminhões. Polui o ar.`;
  if (s.tipo === 'parque') return `Lazer para quem mora num raio de ${s.raio} lotes. Valoriza o bairro.`;
  if (s.tipo === 'lazer') return `Lazer e cultura num raio de ${s.raio} lotes.`;
  if (s.tipo === 'admin') return 'Sede do governo municipal. Valoriza o centro e melhora a satisfação.';
  if (s.tipo === 'terminal') return 'Ponto de integração de ônibus. Melhora o transporte do bairro.';
  if (s.tipo === 'rodoviaria') return 'Ônibus intermunicipais: traz visitantes e movimenta o comércio.';
  if (s.tipo === 'estacionamento') return `Estacionamento público${s.tarifa ? ` com tarifa de R$ ${s.tarifa}` : ''}. As vagas desenhadas são usadas pelos carros da cidade.`;
  return '';
}

// ferramenta de demolição de cada categoria (filtro pelo tipo do que pode ser removido)
const DEMO_DESC = {
  res: 'Casas, sobrados e prédios de moradia. Os moradores tentam mudar para outra casa.',
  com: 'Lojas, comércios, escritórios e prédios corporativos.',
  ind: 'Galpões, fábricas e indústrias.',
  pub: 'Escolas, postos de saúde, delegacias, bombeiros e prédios públicos.',
  infra: 'Usinas, estações de água e esgoto e aterros.',
  transp: 'Ruas, avenidas, pontes, pontos de ônibus, terminais e estacionamentos.',
  paisag: 'Árvores, praças, parques, quadras e campos.'
};
export const demolirTool = (f, nome) => ({ id: 'd_' + f, tipo: 'demolir', filtro: f, nome: 'Demolir: ' + nome, preco: 0, cor: '#8a3a3a', icon: ICON.demolir, desc: 'Clique ou arraste para escolher. ' + DEMO_DESC[f] + ' Confirme com Enter ou no botão.' });
const win = (w, nome, icon, desc, extra = {}) => ({ id: 'w_' + w + (extra.tab || ''), tipo: 'janela', janela: w, nome, preco: 0, cor: '#3a4a5a', icon, desc, ...extra });
const sec = (label, items) => items.map((t, k) => (k === 0 ? { ...t, sec: label } : t));

// Cores de cada categoria (ícones, seleção e detalhes)
export const CORES = {
  ruas: '#7d93ad', zonas: '#5fc46a', servicos: '#e0b030', paisagismo: '#4f9a43', producao: '#9a9a3a', admin: '#8a9aaa',
  'Energia': '#e8b923', 'Água': '#2fb8d0', 'Saúde': '#7fd67f', 'Polícia': '#3a5aa8', 'Bombeiros': '#d8433f', 'Educação': '#4a8fe0',
  'Lixo': '#a08a5a', 'Transporte': '#1e9bb5', 'Outros serviços': '#8a8fb0', 'Agricultura': '#8f9a3a', 'Indústria': '#d0802a'
};
export function buildCategories() {
  const RT = Object.values(ROAD_TYPES);
  const rt = (key) => RT.find((t) => t.key === key);
  const roadT = (t, extra = {}) => ({ id: 'r_' + t.key + (extra.sufixo || ''), tipo: 'road', road: t.id, nome: extra.nome || t.nome, preco: t.cost * (extra.ponte ? 4 : 1), unidade: '/lote', cor: CORES.ruas, icon: extra.icon || (t.rural ? ICON.estrada : ICON.vias), desc: extra.desc || `${t.lanes.length * 2} faixas de circulação, pista de ${t.asphalt.toFixed(1)} m${t.sidewalk ? ` e calçadas de ${((TILE - t.asphalt) / 2).toFixed(1)} m` : ''}, ${t.speed} km/h.${t.vagas ? (t.vagas.so === 'carga' ? ' Áreas de carga e descarga nos dois lados.' : ` Vagas ${t.vagas.tipo === 'inclinada' ? 'inclinadas' : 'paralelas'} ${t.vagas.lados.length > 1 ? 'dos dois lados' : 'de um lado'}${t.vagas.carga ? ', com carga e descarga' : ''}.`) : (t.sidewalk ? ' Sem estacionamento.' : ' Sem calçada.')} Arraste para desenhar.` });
  const svc = (g) => MODELS.filter((m) => m.svc && !m.svc.oculto && g(m)).map((m) => ({ ...placeTool(m), cor: CORES[grupoServico(m)] || '#557' }));
  const grupoServico = (m) => { const g = m.svc.grupo; return g === 'Segurança' ? 'Polícia' : g === 'Emergência' ? 'Bombeiros' : g === 'Limpeza urbana' ? 'Lixo' : g === 'Construções' ? 'Outros serviços' : g === 'Água e esgoto' ? 'Água' : g; };
  const porGrupo = (g) => svc((m) => (m.cat === 'pub' || m.cat === 'util') && grupoServico(m) === g);
  const lazer = MODELS.filter((m) => m.cat === 'lazer' && m.svc.grupo === 'Paisagismo');
  const transp = MODELS.filter((m) => m.svc && m.svc.grupo === 'Transporte');
  const dezone = { id: 'dezone', tipo: 'dezone', nome: 'Remover zona', preco: 0, cor: '#6a6a6a', icon: ICON.zonas, desc: 'Arraste para tirar o zoneamento (não derruba nada).' };
  const ctrl = (modo, nome, icon, desc) => ({ id: 'ctrl_' + modo, tipo: 'ctrl', modo, nome, preco: 0, cor: CORES.ruas, icon, desc });
  const zt = (z) => ({ ...zoneTool(z), cor: ZONES[z].cor });
  const agua = porGrupo('Água').map((t) => ({ ...t, filtro: 'agua' }));
  const energia = porGrupo('Energia').map((t) => ({ ...t, filtro: 'energia' }));
  return [
    { id: 'ruas', nome: 'Ruas', icon: ICON.vias, cor: CORES.ruas, groups: [
      { nome: 'Ruas', cor: CORES.ruas, items: [roadT(rt('rua'), { nome: 'Rua com vagas dos dois lados' }), roadT(rt('rua_v1'), { nome: 'Rua com vagas de um lado' }), roadT(rt('rua_sem'), { nome: 'Rua sem estacionamento' }), roadT(rt('comercial')), roadT(rt('rua_45')), roadT(rt('rua_carga')), { ...roadT(rt('coletora'), { nome: 'Rua de mão dupla (coletora)' }) }] },
      { nome: 'Mão única', cor: CORES.ruas, items: [{ id: 'oneway', tipo: 'oneway', nome: 'Tornar mão única', preco: 0, cor: CORES.ruas, icon: ICON.sentido, desc: 'Arraste no sentido desejado sobre uma via existente. Clique numa via de mão única para voltar à mão dupla.' }] },
      { nome: 'Avenidas', cor: CORES.ruas, items: [roadT(rt('av_v')), roadT(rt('avenida'))] },
      { nome: 'Grandes avenidas', cor: CORES.ruas, items: [roadT(rt('grande'))] },
      { nome: 'Rodovias', cor: CORES.ruas, items: [roadT(rt('rodovia'))] },
      { nome: 'Estradas rurais', cor: CORES.ruas, items: [roadT(rt('estrada'))] },
      { nome: 'Pontes', cor: CORES.ruas, items: ['rua', 'coletora', 'avenida', 'grande', 'rodovia', 'estrada'].map((k) => roadT(rt(k), { sufixo: '_ponte', ponte: true, nome: 'Ponte de ' + rt(k).nome.toLowerCase(), icon: ICON.ponte, desc: 'Desenhe atravessando a água em linha reta (até 14 lotes). Custa 4 vezes o lote da via.' })) },
      { nome: 'Rotatórias', cor: CORES.ruas, items: [ctrl(3, 'Rotatória', ICON.rotatoria, 'Clique num cruzamento para fazer uma rotatória.')] },
      { nome: 'Cruzamentos', cor: CORES.ruas, items: [
        ctrl(1, 'Semáforo', ICON.semaforo, 'Clique num cruzamento: semáforo com tempo fixo.'),
        ctrl(4, 'Semáforo inteligente', ICON.semaforo, 'Clique num cruzamento: o tempo de cada lado segue a fila de carros.'),
        ctrl(2, 'PARE', ICON.semaforo, 'Clique num cruzamento: a rua menor para e dá a preferência.'),
        ctrl(0, 'Automático', ICON.semaforo, 'Clique num cruzamento para o jogo escolher sozinho.'),
        { id: 'bump', tipo: 'bump', nome: 'Lombada', preco: 300, cor: CORES.ruas, icon: ICON.lombada, desc: 'Reduz a velocidade dos carros (menos ruído e acidentes).' }
      ] }
    ] },
    { id: 'zonas', nome: 'Zoneamento', icon: ICON.zonas, cor: CORES.zonas, groups: [
      { nome: 'Residencial', cor: ZONES[1].cor, items: [zt(1), zt(2), zt(3), dezone] },
      { nome: 'Comercial', cor: ZONES[4].cor, items: [zt(4), zt(5), zt(7), dezone] },
      { nome: 'Industrial', cor: ZONES[6].cor, items: [zt(6), dezone] },
      { nome: 'Escritórios', cor: ZONES[8].cor, items: [zt(8), dezone] },
      { nome: 'Área pública', cor: ZONES[9].cor, items: [zt(9), dezone] }
    ] },
    { id: 'servicos', nome: 'Serviços', icon: ICON.servicos, cor: CORES.servicos, groups: [
      { nome: 'Água e energia', cor: CORES['Energia'], filtros: [['energia', 'Energia', ICON.energia, CORES['Energia']], ['agua', 'Água', ICON.agua, CORES['Água']]], items: [...energia, ...agua] },
      { nome: 'Saúde', cor: CORES['Saúde'], items: porGrupo('Saúde') },
      { nome: 'Polícia', cor: CORES['Polícia'], items: porGrupo('Polícia') },
      { nome: 'Bombeiros', cor: CORES['Bombeiros'], items: porGrupo('Bombeiros') },
      { nome: 'Educação', cor: CORES['Educação'], items: porGrupo('Educação') },
      { nome: 'Lixo', cor: CORES['Lixo'], items: porGrupo('Lixo') },
      { nome: 'Transporte', cor: CORES['Transporte'], items: [
        { id: 'stop', tipo: 'stop', nome: 'Ponto de ônibus', preco: 2500, cor: CORES['Transporte'], icon: ICON.ponto, desc: 'Clique numa rua (não pode na rodovia). Clique de novo para remover o ponto.' },
        { id: 'line', tipo: 'line', nome: 'Criar linha de ônibus', preco: 0, cor: CORES['Transporte'], icon: ICON.linha, desc: 'Clique nos pontos na ordem da linha e aperte Enter para concluir. Cada ônibus custa R$ 520/dia.' },
        ...transp.map((m) => ({ ...placeTool(m), cor: CORES['Transporte'] })),
        win('transporte', 'Linhas de ônibus', ICON.onibus, 'Lista das linhas, ônibus e passageiros.', { cor: CORES['Transporte'] })
      ] },
      { nome: 'Outros serviços', cor: CORES['Outros serviços'], items: porGrupo('Outros serviços') }
    ] },
    { id: 'paisagismo', nome: 'Paisagismo', icon: ICON.paisagismo, cor: CORES.paisagismo, groups: [
      { nome: 'Árvores', cor: CORES.paisagismo, items: [
        { id: 'tree', tipo: 'tree', nome: 'Plantar árvores', preco: 30, unidade: '/lote', cor: CORES.paisagismo, icon: ICON.arvore, desc: 'Arraste para plantar árvores da região. Diminuem o ruído e a poluição.' },
        { id: 'mata', tipo: 'tree', mata: true, nome: 'Mata fechada', preco: 45, unidade: '/lote', cor: CORES.paisagismo, icon: ICON.arvore, desc: 'Árvores grandes e juntas. Bom para beira de rio e encostas.' }
      ] },
      { nome: 'Arbustos e jardins', cor: CORES.paisagismo, items: [{ id: 'flora', tipo: 'tree', flora: true, nome: 'Arbustos e flores', preco: 20, unidade: '/lote', cor: CORES.paisagismo, icon: ICON.paisagismo, desc: 'Arbustos, palmeiras pequenas e árvores floridas da região.' }] },
      { nome: 'Grama e terreno', cor: '#7a6a4a', items: [
        { id: 't_plano', tipo: 'terra', modo: 'plano', nome: 'Aplainar (gramado)', preco: 150, unidade: '/lote', cor: '#7a6a4a', icon: ICON.terra, desc: 'Arraste a partir de um ponto para deixar tudo na mesma altura, com grama.' },
        { id: 't_subir', tipo: 'terra', modo: 'subir', nome: 'Subir terreno', preco: 180, unidade: '/lote', cor: '#7a6a4a', icon: ICON.terra, desc: 'Clique e arraste para levantar o terreno.' },
        { id: 't_descer', tipo: 'terra', modo: 'descer', nome: 'Rebaixar terreno', preco: 180, unidade: '/lote', cor: '#7a6a4a', icon: ICON.terra, desc: 'Clique e arraste para rebaixar (pode criar lagos).' }
      ] },
      { nome: 'Praças', cor: CORES.paisagismo, items: lazer.filter((m) => m.g.tipo === 'praca' || m.g.tipo === 'coreto').map((m) => ({ ...placeTool(m), cor: CORES.paisagismo })) },
      { nome: 'Parques', cor: CORES.paisagismo, items: lazer.filter((m) => m.g.tipo === 'parque' || m.g.tipo === 'campo' || m.g.tipo === 'quadra').map((m) => ({ ...placeTool(m), cor: CORES.paisagismo })) },
      { nome: 'Bancos e decoração', cor: CORES.paisagismo, items: lazer.filter((m) => !['praca', 'coreto', 'parque', 'campo', 'quadra'].includes(m.g.tipo)).map((m) => ({ ...placeTool(m), cor: CORES.paisagismo })) }
    ] },
    { id: 'producao', nome: 'Agricultura e Indústria', icon: ICON.trigo, cor: CORES.producao, groups: [
      { nome: 'Fazendas e plantações', cor: CORES['Agricultura'], items: prodTools('Agricultura', (m) => m.prod.tipo === 'fazenda').map((t) => ({ ...t, cor: CORES['Agricultura'] })) },
      { nome: 'Silos e armazéns', cor: CORES['Agricultura'], items: prodTools('Agricultura', (m) => m.prod.tipo === 'armazem').map((t) => ({ ...t, cor: CORES['Agricultura'] })) },
      { nome: 'Extração', cor: '#9a7a4a', items: prodTools('Extração').map((t) => ({ ...t, cor: '#9a7a4a' })) },
      { nome: 'Fábricas', cor: CORES['Indústria'], items: prodTools('Indústria').map((t) => ({ ...t, cor: CORES['Indústria'] })) },
      { nome: 'Galpões e logística', cor: CORES['Indústria'], items: prodTools('Logística').map((t) => ({ ...t, cor: CORES['Indústria'] })) }
    ] },
    { id: 'admin', nome: 'Administração', icon: ICON.orcamento, cor: CORES.admin, painel: true, groups: ADMIN() }
  ];
}
// Ferramenta única de demolição (trator), sempre na barra
export const TRATOR = { id: 'trator', tipo: 'trator', nome: 'Trator de demolição', preco: 0, cor: '#e8b923', icon: ICON.trator, desc: 'Passe o mouse sobre o que quer demolir e clique. Arraste sobre ruas ou árvores para remover vários lotes. Botão direito ou Esc cancela.' };
function ADMIN() {
  return [
      { nome: 'Economia', items: [win('orcamento', 'Orçamento e impostos', ICON.orcamento, 'Receitas, despesas, impostos e empréstimos.')] },
      { nome: 'Recursos', items: [
        win('recursos', 'Produção', ICON.stats, 'O que a cidade produz por dia.', { tab: 'prod' }), win('recursos', 'Consumo', ICON.stats, 'O que a cidade gasta por dia.', { tab: 'cons' }),
        win('recursos', 'Estoques', ICON.stats, 'O que está guardado e o que está na estrada.', { tab: 'est' }), win('recursos', 'Importações', ICON.stats, 'O que a cidade compra de fora.', { tab: 'imp' }),
        win('recursos', 'Exportações', ICON.stats, 'O que a cidade vende para fora e a balança comercial.', { tab: 'exp' })
      ] },
      { nome: 'Agricultura', items: [
        win('agricultura', 'Fazendas', ICON.arvore, 'Fazendas, trabalhadores e eficiência.', { tab: 'faz' }), win('agricultura', 'Plantações', ICON.arvore, 'Fase de cada lavoura e próxima safra.', { tab: 'plant' }),
        win('agricultura', 'Silos', ICON.fabrica, 'Grãos guardados.', { tab: 'silo' }), win('agricultura', 'Armazéns', ICON.fabrica, 'Armazéns agrícolas.', { tab: 'arm' })
      ] },
      { nome: 'Indústria', items: [
        win('industria', 'Fábricas', ICON.fabrica, 'Fábricas e minas: trabalhadores, energia, água e eficiência.', { tab: 'fab' }), win('industria', 'Produção', ICON.fabrica, 'Insumos, produtos, estoque, valor e custo.', { tab: 'prod' }),
        win('industria', 'Cadeias produtivas', ICON.fabrica, 'Da matéria-prima ao produto final.', { tab: 'cad' }), win('industria', 'Logística', ICON.onibus, 'Caminhões de carga e entregas.', { tab: 'log' })
      ] },
      { nome: 'Energia', items: [
        win('energia', 'Geração', ICON.energia, 'Usinas e quanto geram.', { tab: 'ger' }), win('energia', 'Demanda', ICON.energia, 'Quanto cada tipo de construção pede.', { tab: 'dem' }),
        win('energia', 'Abastecimento', ICON.energia, 'Cada rede de ruas e quanto recebe.', { tab: 'abs' }), win('energia', 'Déficit', ICON.energia, 'Onde falta e quem fica sem energia.', { tab: 'def' })
      ] },
      { nome: 'Água', items: [
        win('agua', 'Captação', ICON.agua, 'Estações de captação e poços.', { tab: 'cap' }), win('agua', 'Tratamento', ICON.agua, 'ETA e ETE.', { tab: 'trat' }),
        win('agua', 'Produção', ICON.agua, 'Produção e reservatórios.', { tab: 'prod' }), win('agua', 'Consumo', ICON.agua, 'Quanto a cidade pede.', { tab: 'cons' }),
        win('agua', 'Abastecimento', ICON.agua, 'Cada rede de ruas e quanto recebe.', { tab: 'abs' })
      ] },
      { nome: 'Mobilidade e rotas', items: [
        win('mobilidade', 'Resumo', ICON.onibus, 'Viagens em andamento, meios de transporte, tempo médio e congestionamento.', { tab: 'geral' }), win('mobilidade', 'Trabalhadores', ICON.emprego, 'Contratados, presentes, ausentes e frequência em cada lugar.', { tab: 'trab' }),
        win('mobilidade', 'Compras', ICON.loja || ICON.construcoes, 'Clientes, vendas, estoque e falta de produtos nas lojas.', { tab: 'compras' }), win('mobilidade', 'Entregas', ICON.fabrica, 'Vans e caminhões de entrega na rua e suas paradas.', { tab: 'entregas' }),
        win('mobilidade', 'Rotas no mapa', ICON.camadas, 'Liga ou desliga as linhas das rotas no mapa (desligado por padrão).', { tab: 'mapa' })
      ] },
      { nome: 'Transporte e trânsito', items: [
        win('transito', 'Congestionamentos', ICON.semaforo, 'Pontos mais lentos da cidade.', { tab: 'cong' }), win('transito', 'Fluxo', ICON.semaforo, 'Veículos e pedestres na rua.', { tab: 'fluxo' }),
        win('transito', 'Linhas', ICON.onibus, 'Linhas de ônibus.', { tab: 'linhas' }), win('transito', 'Estado das pontes', ICON.vias, 'Movimento das pontes e o que passa por elas.', { tab: 'pontes' })
      ] },
      { nome: 'População', items: [win('stats', 'População', ICON.pessoas, 'Habitantes, idade, estudo e mudanças.', { tab: 'pop' }), win('stats', 'Empregos e demanda', ICON.emprego, 'Desemprego, vagas e demanda de cada zona.', { tab: 'emp' })] },
      { nome: 'Serviços', items: [win('stats', 'Serviços', ICON.servicos, 'Energia, água, saúde, educação, segurança e lixo.', { tab: 'srv' }), win('transporte', 'Transporte público', ICON.onibus, 'Linhas de ônibus e passageiros.')] },
      { nome: 'Estatísticas', items: [win('stats', 'Estatísticas', ICON.stats, 'Gráficos da cidade ao longo do tempo.'), win('metas', 'Metas', ICON.metas, 'Objetivos da carreira e marcos da cidade.')] },
      { nome: 'Informações', items: [win('camadas', 'Camadas de informação', ICON.camadas, 'Mapas de energia, água, trânsito, poluição, crime, valor do terreno...'), win('expandir', 'Expandir a cidade', ICON.expandir, 'Comprar novas áreas do mapa.')] }
  ];
}
function zoneTool(z) {
  const Z = ZONES[z];
  return { id: 'z_' + Z.key, tipo: 'zone', zone: z, nome: Z.nome, preco: 0, cor: Z.cor, icon: z <= 3 ? ICON.casa : z === 6 ? ICON.fabrica : z === 8 ? ICON.escritorio : z === 9 ? ICON.arvore : ICON.loja, desc: zoneDesc(z) };
}
function zoneDesc(z) {
  return {
    1: 'Casas térreas, sobrados e geminadas.', 2: 'Prédios pequenos e condomínios. Precisa de água e energia.', 3: 'Torres de apartamentos. Precisa de água, energia e valorização.',
    4: 'Lojas, mercadinhos, padarias, farmácias.', 5: 'Shoppings, atacadistas, concessionárias, hotéis.', 6: 'Galpões, fábricas e logística. Gera empregos e poluição.',
    7: 'Lojas no térreo e apartamentos em cima.', 8: 'Edifícios corporativos. Precisa de gente com estudo.', 9: 'A prefeitura faz praças, quadras e campos aqui (paga pela cidade).'
  }[z];
}
export { MODEL };
