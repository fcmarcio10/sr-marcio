// Lista de ferramentas da barra de construção.
import { ROAD_TYPES, ZONES } from '../core/config.js';
import { MODELS, MODEL } from '../buildings/catalog.js';
import { ICON } from './icons.js';

const svcIcon = { 'Energia': ICON.energia, 'Água e esgoto': ICON.agua, 'Saúde': ICON.saude, 'Educação': ICON.educacao, 'Segurança': ICON.policia, 'Emergência': ICON.bombeiros, 'Limpeza urbana': ICON.lixo, 'Construções': ICON.construcoes, 'Transporte': ICON.onibus, 'Paisagismo': ICON.arvore };
const svcCor = { 'Energia': '#d49a12', 'Água e esgoto': '#2a78c8', 'Saúde': '#d8433f', 'Educação': '#7b5cc8', 'Segurança': '#2c4f8a', 'Emergência': '#c0392b', 'Limpeza urbana': '#8a6d3b', 'Construções': '#5a7a8a', 'Transporte': '#1e88a5', 'Paisagismo': '#3f8f3a' };

const placeTool = (m) => ({ id: 'p_' + m.key, tipo: 'place', model: m, nome: m.nome, preco: m.custo, cor: svcCor[m.svc.grupo] || '#557', icon: svcIcon[m.svc.grupo] || ICON.construcoes, desc: descSvc(m) });
function descSvc(m) {
  const s = m.svc;
  const tam = `${m.w}x${m.d} lotes`;
  if (s.tipo === 'energia') return `Gera ${s.mw} MW${s.solar ? ' (só de dia)' : s.vento ? ' (conforme o vento)' : ''}. Energia chega pelas ruas e linhas. ${tam}.`;
  if (s.tipo === 'subestacao') return `Estende a rede elétrica por mais ${s.alcance} lotes.`;
  if (s.tipo === 'captacao') return s.perto_agua ? `Capta ${s.m3} m³/dia. Precisa ficar perto de rio, lagoa ou mar. ${tam}.` : `Água do subsolo: ${s.m3} m³/dia, em qualquer lugar. Bom para começar a cidade.`;
  if (s.tipo === 'eta') return `Trata ${s.m3} m³/dia de água. Sem tratamento a saúde piora.`;
  if (s.tipo === 'ete') return `Trata ${s.m3} m³/dia de esgoto. Sem ela o esgoto vai para o rio.`;
  if (s.tipo === 'reservatorio') return `Leva a água mais longe pela rede (${s.alcance} lotes).`;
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
  if (s.tipo === 'estacionamento') return `${s.vagas} vagas de estacionamento.`;
  return '';
}

export function buildCategories() {
  const roads = Object.values(ROAD_TYPES).map((t) => ({ id: 'r_' + t.key, tipo: 'road', road: t.id, nome: t.nome, preco: t.cost, unidade: '/lote', cor: '#4a5560', icon: ICON.vias, desc: `${t.lanes.length * 2} faixas, ${t.speed} km/h. Pontes: atravesse a água em linha reta (4x o preço).` }));
  const svcGroups = ['Energia', 'Água e esgoto', 'Saúde', 'Educação', 'Segurança', 'Emergência', 'Limpeza urbana'];
  const svc = svcGroups.map((g) => ({ nome: g, items: MODELS.filter((m) => m.svc && m.svc.grupo === g && (m.cat === 'pub' || m.cat === 'util')).map(placeTool) }));
  svc[0].items.push({ id: 'power', tipo: 'power', nome: 'Linha de energia', preco: 60, unidade: '/lote', cor: '#d49a12', icon: ICON.energia, desc: 'Leva energia por terrenos sem rua. Arraste para desenhar.' });
  return [
    { id: 'vias', nome: 'Vias', icon: ICON.vias, groups: [
      { nome: 'Vias', items: roads },
      { nome: 'Trânsito', items: [
        { id: 'oneway', tipo: 'oneway', nome: 'Mão única', preco: 0, cor: '#4a5560', icon: ICON.sentido, desc: 'Arraste no sentido desejado. Clique numa via de mão única para voltar à mão dupla.' },
        { id: 'ctrl', tipo: 'ctrl', nome: 'Cruzamento: semáforo, PARE ou rotatória', preco: 0, cor: '#4a5560', icon: ICON.semaforo, desc: 'Clique num cruzamento para trocar: automático, semáforo temporizado, semáforo inteligente, PARE, rotatória.' },
        { id: 'bump', tipo: 'bump', nome: 'Lombada', preco: 300, cor: '#c8a018', icon: ICON.lombada, desc: 'Reduz a velocidade dos carros (menos ruído e acidentes).' }
      ] },
      { nome: 'Remover', items: [{ id: 'rmroad', tipo: 'rmroad', nome: 'Remover via', preco: 0, cor: '#8a3a3a', icon: ICON.demolir, desc: 'Arraste sobre as vias para remover.' }] }
    ] },
    { id: 'zonas', nome: 'Zoneamento', icon: ICON.zonas, groups: [
      { nome: 'Residencial', items: [1, 2, 3].map(zoneTool) },
      { nome: 'Comércio e serviços', items: [4, 5, 7, 8].map(zoneTool) },
      { nome: 'Indústria', items: [6].map(zoneTool) },
      { nome: 'Área pública', items: [9].map(zoneTool) },
      { nome: 'Remover', items: [{ id: 'dezone', tipo: 'dezone', nome: 'Remover zona', preco: 0, cor: '#555', icon: ICON.demolir, desc: 'Arraste para tirar o zoneamento.' }] }
    ] },
    { id: 'servicos', nome: 'Serviços', icon: ICON.servicos, groups: svc },
    { id: 'construcoes', nome: 'Construções', icon: ICON.construcoes, groups: [{ nome: 'Edifícios públicos', items: MODELS.filter((m) => m.svc && m.svc.grupo === 'Construções').map(placeTool) }] },
    { id: 'transporte', nome: 'Transporte', icon: ICON.transporte, groups: [{ nome: 'Ônibus', items: [
      { id: 'stop', tipo: 'stop', nome: 'Ponto de ônibus com abrigo', preco: 2500, cor: '#1e88a5', icon: ICON.ponto, desc: 'Clique numa rua (não pode na rodovia). Clique de novo para remover.' },
      { id: 'line', tipo: 'line', nome: 'Criar linha de ônibus', preco: 0, cor: '#1e88a5', icon: ICON.linha, desc: 'Clique nos pontos na ordem da linha e aperte Enter para concluir. Cada ônibus custa R$ 520/dia.' },
      ...MODELS.filter((m) => m.svc && m.svc.grupo === 'Transporte').map(placeTool)
    ] }] },
    { id: 'paisagismo', nome: 'Paisagismo', icon: ICON.paisagismo, groups: [
      { nome: 'Lazer', items: MODELS.filter((m) => m.cat === 'lazer' && m.svc.grupo === 'Paisagismo').map(placeTool) },
      { nome: 'Natureza', items: [
        { id: 'tree', tipo: 'tree', nome: 'Plantar árvores', preco: 30, unidade: '/lote', cor: '#3f8f3a', icon: ICON.arvore, desc: 'Arraste para plantar árvores da região. Diminuem o ruído e a poluição.' },
        { id: 'rmtree', tipo: 'rmtree', nome: 'Remover árvores', preco: 10, unidade: '/lote', cor: '#6a5a3a', icon: ICON.demolir, desc: 'Arraste para remover árvores.' }
      ] },
      { nome: 'Terraplenagem', items: [
        { id: 't_subir', tipo: 'terra', modo: 'subir', nome: 'Subir terreno', preco: 180, unidade: '/lote', cor: '#7a6a4a', icon: ICON.terra, desc: 'Clique e arraste para levantar o terreno.' },
        { id: 't_descer', tipo: 'terra', modo: 'descer', nome: 'Rebaixar terreno', preco: 180, unidade: '/lote', cor: '#7a6a4a', icon: ICON.terra, desc: 'Clique e arraste para rebaixar (pode criar lagos).' },
        { id: 't_plano', tipo: 'terra', modo: 'plano', nome: 'Aplainar terreno', preco: 150, unidade: '/lote', cor: '#7a6a4a', icon: ICON.terra, desc: 'Arraste a partir de um ponto para deixar tudo na mesma altura.' }
      ] }
    ] },
    { id: 'demolir', nome: 'Demolir', icon: ICON.demolir, groups: [{ nome: 'Demolição', items: [
      { id: 'demolish', tipo: 'demolish', nome: 'Demolir tudo na área', preco: 500, unidade: '/construção', cor: '#8a3a3a', icon: ICON.demolir, desc: 'Construções, vias, árvores, linhas e pontos. Moradores tentam se mudar para outra casa.' },
      { id: 'demolishB', tipo: 'demolish', soPredios: true, nome: 'Demolir só construções', preco: 500, unidade: '/construção', cor: '#8a3a3a', icon: ICON.casa, desc: 'Remove só as construções, mantendo vias e árvores.' }
    ] }] }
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
