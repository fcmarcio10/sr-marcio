// Catálogo das construções: cada modelo tem receita própria (formato, telhado, fachada, peças).
// cat: casa | resid | com | corp | ind | pub | util | lazer
// zonas: em quais zonas o modelo pode nascer sozinho. w = riqueza (1 popular, 2 médio, 3 alto padrão)
import { TILE } from '../core/config.js';
import CRIATTO from './criatto_registro.json';

export const MODELS = [];
const byKey = {};
let NEXT = 1;
function M(cat, key, nome, zonas, w, lw, ld, g, extra = {}) {
  const m = { id: NEXT++, cat, key, nome, zonas, wealth: w, w: lw, d: ld, g, ...extra };
  MODELS.push(m); byKey[key] = m;
  return m;
}

// ===================== CASAS (35) =====================
M('casa', 'casa_tijolo', 'Casa de tijolo sem reboco', [1], 1, 1, 1, { t: 'casa', tijolo: true, roof: 'shed-f', bw: 7.5, bd: 7.5, muro: 'none', caixa: true, varal: true });
M('casa', 'casa_amianto', 'Casa térrea com telha de amianto', [1], 1, 1, 1, { t: 'casa', roof: 'shed-b', roofCol2: '#9a9c9a', bw: 8, bd: 8, muro: 'baixo', antena: true });
M('casa', 'casa_varanda_simples', 'Casa térrea com varanda', [1], 1, 1, 1, { t: 'casa', roof: 'gable-x', varanda: true, muro: 'grade', bw: 8.5, bd: 7.5 });
M('casa', 'casa_laje', 'Casa de laje com caixa-d\'água', [1], 1, 1, 1, { t: 'casa', roof: 'laje', muro: 'alto', bw: 9, bd: 8, parabolica: true });
M('casa', 'casa_puxadinho', 'Casa com puxadinho nos fundos', [1], 1, 1, 1, { t: 'casa', roof: 'gable-z', puxadinho: true, varal: true, muro: 'baixo', bw: 7.5, bd: 7 });
M('casa', 'casa_cohab', 'Casa de conjunto habitacional', [1], 1, 1, 1, { t: 'casa', roof: 'gable-x', bw: 7, bd: 7, muro: 'none', gramado: true, jardim: true });
M('casa', 'casa_obra', 'Casa com laje e ferragem aparente', [1], 1, 1, 1, { t: 'casa', roof: 'laje-obra', bw: 9, bd: 8, muro: 'alto', grades: true });
M('casa', 'geminada_dupla', 'Casas geminadas (duas)', [1], 1, 1, 1, { t: 'geminada', n: 2, muro: true });
M('casa', 'geminada_fileira', 'Casas geminadas em fileira (três)', [1], 1, 1, 1, { t: 'geminada', n: 3, roofAlt: true });
M('casa', 'casa_madeira', 'Casa de madeira', [1], 1, 1, 1, { t: 'casa', roof: 'gable-z', wall: '#9a6b47', bw: 7.5, bd: 7.5, muro: 'cerca', varanda: true, frame: '#f2efe6' }, { regioes: ['sul', 'norte'] });
M('casa', 'casa_palafita', 'Casa elevada (palafita)', [1], 1, 1, 1, { t: 'casa', roof: 'gable-x', palafita: true, varanda: 'alpendre', bw: 8, bd: 7, muro: 'none', wall: '#a8d8c8' }, { regioes: ['norte'] });
M('casa', 'casa_garagem_lado', 'Casa com garagem coberta', [1], 2, 1, 1, { t: 'casa', roof: 'gable-x', garagem: 'lado', garagemX: 4.6, bw: 8, bx: -2, bd: 8, muro: 'grade', carro: true });
M('casa', 'casa_garagem_laje', 'Casa com garagem e terraço', [1], 2, 1, 1, { t: 'casa', roof: 'hip', garagem: 'laje', garagemX: 4.8, bw: 8, bx: -2, bd: 8, muro: 'none' });
M('casa', 'casa_quatro_aguas', 'Casa de quatro águas', [1], 2, 1, 1, { t: 'casa', roof: 'hip', muro: 'baixo', jardim: true, bw: 9, bd: 8.5 });
M('casa', 'casa_alpendre', 'Casa com alpendre', [1], 2, 1, 1, { t: 'casa', roof: 'hip', varanda: 'alpendre', bw: 9.5, bd: 7.5, muro: 'baixo' });
M('casa', 'sobrado_geminado', 'Sobrados geminados', [1, 2], 2, 1, 1, { t: 'geminada', n: 2, fl: 2, muro: true, vaga: true });
M('casa', 'sobrado_sacada', 'Sobrado com sacada', [1], 2, 1, 1, { t: 'sobrado', sacada: true, roof: 'gable-x' });
M('casa', 'sobrado_garagem', 'Sobrado com garagem', [1], 2, 1, 1, { t: 'sobrado', garagem: true, roof: 'hip', bwk: 0.62 });
M('casa', 'sobrado_esquina', 'Sobrado com térreo recuado', [1], 2, 1, 1, { t: 'sobrado', recuo: true, roof: 'gable-z', sacada: true });
M('casa', 'casa_churrasqueira', 'Casa com quintal e churrasqueira', [1], 2, 1, 1, { t: 'casa', roof: 'gable-x', churrasqueira: true, varal: true, arvore: true, bw: 8, bd: 6.5, bz: 2.2, muro: 'alto' });
M('casa', 'casa_solar', 'Casa com aquecedor solar', [1], 2, 1, 1, { t: 'casa', roof: 'hip', solar: true, bw: 9, bd: 8, muro: 'grade', garagem: 'frente' });
M('casa', 'casa_telhado_laje', 'Casa com telhado sobre a laje', [1], 2, 1, 1, { t: 'casa', roof: 'laje-telha', bw: 9, bd: 8.5, muro: 'baixo', caixa: true });
M('casa', 'casa_colonial', 'Casa colonial', [1], 2, 1, 1, { t: 'casa', roof: 'gable-x', wall: '#f3efe2', frame: '#2e6f9e', varanda: true, bw: 10, bd: 7, muro: 'baixo', muroCol: '#f3efe2' });
M('casa', 'casa_moderna_laje', 'Casa moderna de laje', [1], 3, 1, 1, { t: 'casa', roof: 'laje', wall: '#eeeae2', bw: 10, bd: 8.5, muro: 'alto', muroCol: '#5b5f63', portaoCol: '#3a3d40', ar: true, jardim: true });
M('casa', 'casa_borboleta', 'Casa moderna com telhado borboleta', [1], 3, 1, 1, { t: 'casa', roof: 'butterfly', bw: 10, bd: 8, muro: 'grade', gramado: true, jardim: true });
M('casa', 'casa_piscina', 'Casa com piscina', [1], 3, 1, 1, { t: 'casa', roof: 'hip', piscina: true, bw: 9.5, bd: 6.5, bz: 2.4, muro: 'alto', gramado: true });
M('casa', 'sobrado_alto_padrao', 'Sobrado de alto padrão', [1], 3, 1, 1, { t: 'sobrado', sacada: 'larga', vidro: true, roof: 'hip', gramado: true, ar: true });
M('casa', 'casa_condominio', 'Casa de condomínio', [1], 3, 1, 1, { t: 'casa', roof: 'hip', muro: 'none', gramado: true, jardim: true, garagem: 'frente', bw: 10, bd: 8.5 });
M('casa', 'sobrado_terraco', 'Sobrado moderno com terraço', [1], 3, 1, 1, { t: 'sobrado', roof: 'laje', terraco: true, sacada: true, vidro: true, muro: 'alto', solar: true });
M('casa', 'sobrado_triplex', 'Sobrado de três pavimentos', [1, 2], 2, 1, 1, { t: 'sobrado', fl: 3, roof: 'gable-x', sacada: true, bwk: 0.66 });
M('casa', 'casas_vila', 'Casas de vila', [1], 1, 1, 1, { t: 'geminada', n: 4, roof: 'laje' });
M('casa', 'casa_dois_lotes', 'Casa em terreno duplo', [1], 3, 2, 1, { t: 'casa', roof: 'hip', bw: 14, bd: 8, piscina: true, piscinaX: -5, garagem: 'lado', garagemX: 10, muro: 'alto', gramado: true });
M('casa', 'casa_muro_alto', 'Casa com muro alto e portão de chapa', [1], 2, 1, 1, { t: 'casa', roof: 'gable-x', muro: 'alto', bw: 9, bd: 8, grades: true, parabolica: true });
M('casa', 'casa_edicula', 'Casa com edícula', [1], 2, 1, 1, { t: 'casa', roof: 'gable-z', puxadinho: true, churrasqueira: true, bw: 8.5, bd: 7, bz: 1.5, muro: 'grade' });
M('casa', 'casa_grades', 'Casa térrea com grades nas janelas', [1], 1, 1, 1, { t: 'casa', roof: 'hip', grades: true, muro: 'grade', bw: 8.5, bd: 8 });

// ===================== PRÉDIOS RESIDENCIAIS (21) =====================
M('resid', 'predinho_3', 'Predinho de três andares', [2], 1, 1, 1, { t: 'predio', fl: 3, muro: 'grade', faixas: 1 });
M('resid', 'conjunto_popular', 'Conjunto habitacional popular', [2], 1, 2, 1, { t: 'predio', fl: 4, forma: 'H', bwk: 0.85, muro: 'grade', escadaExterna: false, faixas: 2 });
M('resid', 'predio_escada', 'Prédio com escada externa', [2], 1, 1, 1, { t: 'predio', fl: 3, escadaExterna: true, bwk: 0.6, muro: 'baixo' });
M('resid', 'predio_sacadas_4', 'Edifício de quatro andares com sacadas', [2], 2, 1, 1, { t: 'predio', fl: 4, sacadas: 'alternadas', muro: 'grade' });
M('resid', 'condominio_blocos', 'Condomínio de blocos', [2], 1, 2, 2, { t: 'condominio', blocos: 4, fl: 4, quadra: true, parquinho: true });
M('resid', 'condominio_casas', 'Condomínio fechado de casas', [1, 2], 3, 2, 2, { t: 'condominio', casas: true, blocos: 4, fl: 1, bw: 9, bd: 8, piscina: true }, { hh: 4 });
M('resid', 'edificio_L', 'Edifício em L', [2, 3], 2, 2, 2, { t: 'predio', fl: 7, forma: 'L', sacadas: 'todas', garagens: 1, guarita: true });
M('resid', 'edificio_medio', 'Edifício de médio padrão', [2], 2, 1, 1, { t: 'predio', fl: 8, sacadas: 'todas', garagens: 1, bwk: 0.75 });
M('resid', 'residencial_pilotis', 'Residencial sobre pilotis', [2], 2, 1, 1, { t: 'predio', fl: 6, pilotis: true, faixas: 1, muro: 'grade' });
M('resid', 'edificio_piscina', 'Edifício com garagem e piscina', [3], 3, 2, 1, { t: 'predio', fl: 10, garagens: 2, piscina: true, guarita: true, sacadas: 'todas', vidro: true });
M('resid', 'torre_15', 'Torre residencial de 15 andares', [3], 3, 1, 1, { t: 'predio', fl: 15, sacadas: 'todas', vidro: true, garagens: 1, bwk: 0.7 });
M('resid', 'torre_20_coroa', 'Torre de 20 andares com cobertura', [3], 3, 2, 2, { t: 'predio', fl: 20, garagens: 2, sacadas: 'todas', vidro: true, coroa: 'vidro', bwk: 0.5, bdk: 0.5, piscina: true, guarita: true });
M('resid', 'torre_25', 'Torre de 25 andares com heliponto', [3], 3, 2, 2, { t: 'predio', fl: 25, garagens: 2, sacadas: 'alternadas', heliponto: true, bwk: 0.48, bdk: 0.48, guarita: true });
M('resid', 'torres_gemeas_res', 'Torres gêmeas residenciais', [3], 2, 2, 2, { t: 'predio', fl: 18, forma: 'duas', dif: 3, garagens: 1, sacadas: 'alternadas', guarita: true });
M('resid', 'edificio_escalonado', 'Edifício escalonado', [3], 3, 1, 1, { t: 'predio', fl: 12, forma: 'escalonado', sacadas: 'todas', vidro: true });
M('resid', 'condominio_vertical', 'Condomínio vertical de seis blocos', [3], 2, 2, 2, { t: 'condominio', blocos: 6, fl: 9, bw: 7, bd: 7, piscina: false, quadra: true });
M('resid', 'studios', 'Apartamentos compactos (estúdios)', [3], 2, 1, 1, { t: 'predio', fl: 12, bwk: 0.62, faixas: 1, ar: true, win: [1, 1.8, 2.9, 0] });
M('resid', 'misto_lojas', 'Edifício de uso misto', [7], 2, 1, 1, { t: 'predio', fl: 6, lojas: true, muro: false, bwk: 0.9, bdk: 0.72, bz: 0.6 }, { jobsCom: 10 });
M('resid', 'misto_galeria', 'Edifício misto com galeria', [7, 5], 2, 2, 1, { t: 'predio', fl: 10, lojas: true, muro: false, bwk: 0.9, bdk: 0.7, bz: 0.8, sacadas: 'alternadas' }, { jobsCom: 24 });
M('resid', 'predio_telhado', 'Prédio com telhado de quatro águas', [2], 2, 1, 1, { t: 'predio', fl: 5, telhado: true, faixas: 1, muro: 'grade' });
M('resid', 'torre_32', 'Torre de 32 andares', [3], 3, 2, 2, { t: 'predio', fl: 32, garagens: 3, sacadas: 'todas', vidro: true, coroa: 'vidro', bwk: 0.46, bdk: 0.46, guarita: true, piscina: true });

// ===================== COMÉRCIO (27) =====================
M('com', 'mercadinho', 'Mercadinho de bairro', [4, 7], 1, 1, 1, { t: 'loja', portaEnrolar: true, cor: '#c0392b', caixa: true });
M('com', 'padaria', 'Padaria', [4, 7], 1, 1, 1, { t: 'loja', toldo: '#b8322a', cor: '#8a4b23', mesas: true, forno: true });
M('com', 'farmacia', 'Farmácia', [4, 7], 2, 1, 1, { t: 'loja', cruz: true, cor: '#1f9e4a', wall: '#f3f3ef', marquise: true, ar: true });
M('com', 'lanchonete', 'Lanchonete e pastelaria', [4, 7], 1, 1, 1, { t: 'loja', toldo: '#e6b520', cor: '#c0392b', mesas: true });
M('com', 'boteco', 'Bar e boteco', [4, 7], 1, 1, 1, { t: 'loja', portaEnrolar: true, cor: '#e6b520', corTexto: '#202224', mesas: true, vitrine: false });
M('com', 'restaurante', 'Restaurante', [4], 2, 1, 1, { t: 'loja', telhado: true, vasos: true, cor: '#7d3c98', bdk: 0.62 });
M('com', 'pizzaria', 'Pizzaria', [4], 2, 1, 1, { t: 'loja', toldo: '#1f7a3a', cor: '#b8322a', forno: true, vasos: true });
M('com', 'loja_roupas', 'Loja de roupas', [4, 7], 2, 1, 1, { t: 'loja', fl: 2, cor: '#d0507a', marquise: true }, { hhMisto: 2 });
M('com', 'material_construcao', 'Loja de material de construção', [4, 6], 1, 2, 1, { t: 'loja', portaEnrolar: true, cor: '#e67e22', bdk: 0.6, vagas: true });
M('com', 'oficina', 'Oficina mecânica', [4, 6], 1, 1, 1, { t: 'loja', portaEnrolar: true, elevador: true, cor: '#2c3e50', vitrine: false, bdk: 0.58 });
M('com', 'salao', 'Salão de beleza', [4, 7], 2, 1, 1, { t: 'loja', fl: 2, vasos: true, cor: '#9b59b6' }, { hhMisto: 2 });
M('com', 'acougue', 'Açougue', [4, 7], 1, 1, 1, { t: 'loja', portaEnrolar: true, cor: '#922b21', wall: '#f2f2ee' });
M('com', 'hortifruti', 'Hortifrúti (sacolão)', [4], 1, 1, 1, { t: 'loja', toldo: '#27ae60', vasos: true, cor: '#27ae60', portaEnrolar: true });
M('com', 'petshop', 'Pet shop', [4], 2, 1, 1, { t: 'loja', marquise: true, cor: '#2e86c1', vasos: true });
M('com', 'eletro', 'Loja de eletrodomésticos', [4, 7], 2, 2, 1, { t: 'loja', fl: 2, marquise: true, cor: '#1f4f9e', letreiroW: 14 }, { hhMisto: 4 });
M('com', 'supermercado', 'Supermercado', [4, 5], 2, 2, 2, { t: 'grande', fh: 7, carros: 6, cor: '#c0392b', corMarquise: '#c0392b', letreiroW: 12 });
M('com', 'atacadao', 'Atacadista', [5], 1, 3, 2, { t: 'grande', fh: 9, telhado: 'arco', carga: true, carros: 8, cor: '#e67e22', bwk: 0.9, letreiroW: 18 });
M('com', 'posto', 'Posto de combustível', [4, 5], 2, 2, 1, { t: 'posto', cor: '#1f6fb5', cor2: '#e6b520' });
M('com', 'concessionaria', 'Concessionária de veículos', [5], 3, 2, 1, { t: 'grande', fh: 7.5, vitrineCarros: true, fachadaVidro: true, cor: '#1a1a1a', bdk: 0.5, bz: -2.5 });
M('com', 'academia', 'Academia', [4, 5], 2, 2, 1, { t: 'grande', fh: 4.5, fl: 2, janelas: true, fachadaVidro: true, cor: '#e67e22', bdk: 0.62, carros: 3 });
M('com', 'loja_departamento', 'Loja de departamentos', [5], 2, 2, 2, { t: 'grande', fh: 5.5, fl: 3, janelas: true, cor: '#b8322a', torre: true, corAlt: true, carros: 5 });
M('com', 'shopping', 'Shopping center', [5], 3, 3, 3, { t: 'grande', fh: 6, fl: 3, recuoAndar: 3, domo: true, torre: true, cor: '#7d3c98', bwk: 0.88, bdk: 0.6, carros: 12, letreiroW: 16 });
M('com', 'galeria', 'Galeria comercial', [4, 7], 2, 2, 1, { t: 'loja', fl: 2, marquise: true, cor: '#16a085', letreiroW: 10 }, { hhMisto: 3 });
M('com', 'lava_rapido', 'Lava-rápido', [4], 1, 1, 1, { t: 'loja', portaEnrolar: true, toldo: '#2e86c1', cor: '#2e86c1', vitrine: false });
M('com', 'hotel', 'Hotel', [5], 3, 1, 1, { t: 'escritorio', fl: 10, fh: 3.2, fachada: 'grade', cor: '#dcd2c0', logo: '#8e2b2b', bwk: 0.75 });
M('com', 'farmacia_rede', 'Drogaria de rede', [5, 4], 2, 2, 1, { t: 'grande', fh: 5, cor: '#1f9e4a', fachadaVidro: true, bdk: 0.55, carros: 3 });
M('com', 'churrascaria', 'Churrascaria rodízio', [4, 5], 2, 2, 1, { t: 'loja', telhado: true, cor: '#8a2a1a', vasos: true, bdk: 0.6, vagas: true });

// ===================== ESCRITÓRIOS (16) =====================
M('corp', 'salas_comerciais', 'Edifício de salas comerciais', [8, 5], 2, 1, 1, { t: 'escritorio', fl: 6, fachada: 'fita', cor: '#d8d2c4' });
M('corp', 'escritorio_70', 'Edifício de escritórios dos anos 70', [8], 2, 1, 1, { t: 'escritorio', fl: 10, fachada: 'faixas', cor: '#a9a59a' });
M('corp', 'torre_azul', 'Torre de vidro azul', [8], 3, 1, 1, { t: 'escritorio', fl: 16, fachada: 'pele', vidro: '#3d6f9a' });
M('corp', 'torre_espelhada', 'Torre espelhada bronze', [8], 3, 1, 1, { t: 'escritorio', fl: 20, fachada: 'pele', vidro: '#7a6448' });
M('corp', 'edificio_brises', 'Edifício com brises', [8], 2, 1, 1, { t: 'escritorio', fl: 8, fachada: 'brise', cor: '#e8e2d4' });
M('corp', 'torre_cilindrica', 'Torre cilíndrica', [8], 3, 2, 2, { t: 'escritorio', fl: 22, forma: 'cilindro', fachada: 'pele', vidro: '#4f7f8f', embasamento: 1, jardim: true });
M('corp', 'torre_escalonada', 'Torre escalonada', [8], 3, 2, 2, { t: 'escritorio', fl: 24, forma: 'escalonada', fachada: 'pele', vidro: '#5a7a8c', cor: '#c8c4b8', jardim: true });
M('corp', 'centro_empresarial', 'Centro empresarial de duas torres', [8, 5], 3, 2, 2, { t: 'escritorio', fl: 18, forma: 'gemeas', dif: 4, fachada: 'pele', vidro: '#3d5f7a', embasamento: 1 });
M('corp', 'sede_banco', 'Sede de banco', [8], 3, 1, 1, { t: 'escritorio', fl: 12, pilotis: true, fachada: 'pilares', cor: '#d4cfc0', logo: '#1f4f9e' });
M('corp', 'torre_heliponto', 'Torre corporativa com heliponto', [8], 3, 2, 2, { t: 'escritorio', fl: 28, fachada: 'pele', vidro: '#2f4f66', heliponto: true, bwk: 0.55, bdk: 0.55, embasamento: 1 });
M('corp', 'corporativo_misto', 'Edifício corporativo com embasamento', [8, 5], 2, 2, 1, { t: 'escritorio', fl: 10, embasamento: 2, fachada: 'fita', cor: '#cfc8b8', bwk: 0.6, bdk: 0.6 });
M('corp', 'business_park', 'Parque empresarial', [8], 2, 2, 2, { t: 'escritorio', fl: 3, fh: 4, fachada: 'grade', cor: '#e0dcd2', bwk: 0.8, bdk: 0.6, jardim: true });
M('corp', 'torre_torcida', 'Torre torcida', [8], 3, 2, 2, { t: 'escritorio', fl: 30, forma: 'torcida', fachada: 'pele', vidro: '#5b8aa0', bwk: 0.5, bdk: 0.5, embasamento: 1 });
M('corp', 'centro_financeiro', 'Centro financeiro', [8], 3, 2, 2, { t: 'escritorio', fl: 34, fachada: 'pele', vidro: '#36505f', coroa: 'piramide', bwk: 0.5, bdk: 0.5, embasamento: 2, embCor: '#b8b2a4' });
M('corp', 'torre_antena', 'Torre corporativa com antena', [8], 3, 2, 2, { t: 'escritorio', fl: 40, fachada: 'pele', vidro: '#2b3f52', coroa: 'antena', bwk: 0.46, bdk: 0.46, embasamento: 1 });
M('corp', 'coworking', 'Prédio antigo restaurado (coworking)', [8, 7], 2, 1, 1, { t: 'escritorio', fl: 4, fachada: 'pilares', cor: '#b0613f', bwk: 0.85 });

// ===================== INDÚSTRIA E LOGÍSTICA (16) =====================
M('ind', 'galpao_pequeno', 'Galpão pequeno', [6], 1, 1, 1, { t: 'industria', telhado: 'duas', h: 6, docas: 1, bwk: 0.8, bdk: 0.62 });
M('ind', 'serralheria', 'Serralheria', [6], 1, 1, 1, { t: 'industria', telhado: 'duas', h: 5.5, docas: 1, pilhas: 3, cor: '#9aa3a8', bdk: 0.5, bz: -2.5 });
M('ind', 'galpao_metalico', 'Galpão de estrutura metálica', [6], 1, 2, 1, { t: 'industria', telhado: 'arco', h: 7, docas: 2, cor: '#d0ccc2' });
M('ind', 'fabrica_serra', 'Fábrica com telhado dente de serra', [6], 2, 2, 2, { t: 'industria', telhado: 'serra', h: 8, docas: 2, escritorio: true });
M('ind', 'fabrica_chamine', 'Fábrica com chaminés', [6], 1, 2, 2, { t: 'industria', telhado: 'duas', h: 9, chamines: 2, tijolo: true, docas: 2 }, { poluicao: 3 });
M('ind', 'centro_logistico', 'Centro logístico', [6], 2, 3, 2, { t: 'industria', telhado: 'plano', h: 11, docas: 6, caminhoes: 3, bwk: 0.85, bdk: 0.5, bz: -4, cor: '#e2e0da' });
M('ind', 'armazem_arco', 'Armazém em arco', [6], 1, 2, 2, { t: 'industria', telhado: 'arco', h: 8, docas: 3, cor: '#c4c0b6' });
M('ind', 'fabrica_alimentos', 'Fábrica de alimentos', [6], 2, 2, 2, { t: 'industria', telhado: 'duas', h: 9, silos: 3, escritorio: true, docas: 2, cor: '#efe9dc' });
M('ind', 'industria_quimica', 'Indústria química', [6], 2, 2, 2, { t: 'industria', telhado: 'plano', h: 8, tanques: 3, chamines: 1, cor: '#d8d8d0' }, { poluicao: 4 });
M('ind', 'metalurgica', 'Metalúrgica', [6], 1, 3, 2, { t: 'industria', telhado: 'serra', h: 10, chamines: 1, pilhas: 6, docas: 3, cor: '#9c9a94', esteira: true }, { poluicao: 4 });
M('ind', 'cervejaria', 'Cervejaria', [6], 2, 2, 2, { t: 'industria', telhado: 'duas', h: 9, tanques: 2, escritorio: true, docas: 2, tijolo: true });
M('ind', 'textil', 'Indústria têxtil', [6], 1, 3, 2, { t: 'industria', telhado: 'serra', h: 7.5, docas: 2, escritorio: true, bwk: 0.9, cor: '#e8e2d2' });
M('ind', 'moveis', 'Fábrica de móveis', [6], 1, 2, 1, { t: 'industria', telhado: 'duas', h: 7, pilhas: 5, docas: 1, cor: '#c8b89a' });
M('ind', 'grafica', 'Gráfica', [6, 4], 2, 2, 1, { t: 'industria', telhado: 'plano', h: 7, escritorio: true, docas: 1, cor: '#e8e8e2' });
M('ind', 'olaria', 'Olaria (cerâmica)', [6], 1, 2, 1, { t: 'industria', telhado: 'duas', h: 5.5, forno: true, tijolo: true, pilhas: 4, bwk: 0.55, bz: -2 }, { poluicao: 2 });
M('ind', 'transportadora', 'Transportadora', [6], 1, 2, 2, { t: 'industria', telhado: 'plano', h: 8, docas: 4, caminhoes: 4, bdk: 0.45, bz: -6 });

// ===================== PÚBLICOS E INSTITUCIONAIS (17) =====================
const PUB = (key, nome, w, d, g, svc) => M('pub', key, nome, [], 2, w, d, g, { svc });
PUB('creche', 'Creche municipal', 1, 1, { t: 'publico', tipo: 'creche', cor: '#f6e7b0' }, { tipo: 'educacao', nivel: 0, cap: 120, raio: 14, custo: 60000, manut: 500, grupo: 'Educação' });
PUB('escola_municipal', 'Escola municipal (fundamental)', 2, 2, { t: 'publico', tipo: 'escola', cor: '#f0e0b8', coberta: true }, { tipo: 'educacao', nivel: 1, cap: 650, raio: 22, custo: 150000, manut: 1500, grupo: 'Educação' });
PUB('escola_estadual', 'Escola estadual (ensino médio)', 2, 2, { t: 'publico', tipo: 'escola', cor: '#dfe8f0', corPlaca: '#1f6f3a', fl: 2 }, { tipo: 'educacao', nivel: 2, cap: 800, raio: 30, custo: 210000, manut: 1900, grupo: 'Educação' });
PUB('faculdade', 'Faculdade particular', 2, 1, { t: 'publico', tipo: 'faculdade' }, { tipo: 'educacao', nivel: 3, cap: 1200, raio: 45, custo: 320000, manut: 2400, grupo: 'Educação', pop: 2500 });
PUB('universidade', 'Universidade federal', 3, 3, { t: 'publico', tipo: 'universidade', cor: '#e8e0cc' }, { tipo: 'educacao', nivel: 3, cap: 4200, raio: 70, custo: 900000, manut: 6500, grupo: 'Educação', pop: 6000 });
PUB('ubs', 'Posto de saúde (UBS)', 1, 1, { t: 'publico', tipo: 'ubs' }, { tipo: 'saude', cap: 2200, raio: 20, custo: 110000, manut: 1100, veiculos: 0, grupo: 'Saúde' });
PUB('upa', 'UPA 24 horas', 2, 1, { t: 'publico', tipo: 'upa' }, { tipo: 'saude', cap: 5000, raio: 30, custo: 260000, manut: 2300, veiculos: 2, grupo: 'Saúde', pop: 1000 });
PUB('hospital', 'Hospital regional', 3, 2, { t: 'publico', tipo: 'hospital' }, { tipo: 'saude', cap: 16000, raio: 48, custo: 700000, manut: 6200, veiculos: 4, grupo: 'Saúde', pop: 3000 });
PUB('delegacia', 'Delegacia de polícia', 1, 1, { t: 'publico', tipo: 'delegacia' }, { tipo: 'policia', cap: 5000, raio: 24, custo: 140000, manut: 1500, veiculos: 2, grupo: 'Segurança' });
PUB('batalhao', 'Batalhão da Polícia Militar', 2, 2, { t: 'publico', tipo: 'batalhao' }, { tipo: 'policia', cap: 15000, raio: 40, custo: 420000, manut: 3800, veiculos: 5, grupo: 'Segurança', pop: 4000 });
PUB('bombeiros', 'Quartel do Corpo de Bombeiros', 2, 1, { t: 'publico', tipo: 'bombeiros' }, { tipo: 'bombeiros', cap: 12000, raio: 34, custo: 170000, manut: 1700, veiculos: 3, grupo: 'Emergência' });
PUB('prefeitura', 'Prefeitura municipal', 2, 2, { t: 'publico', tipo: 'prefeitura' }, { tipo: 'admin', cap: 0, raio: 30, custo: 300000, manut: 1800, grupo: 'Construções', unico: true });
PUB('rodoviaria', 'Rodoviária', 3, 2, { t: 'publico', tipo: 'rodoviaria', cor: '#e8e4d8' }, { tipo: 'rodoviaria', cap: 0, raio: 40, custo: 380000, manut: 1600, grupo: 'Transporte', pop: 2000 });
PUB('terminal', 'Terminal de ônibus urbano', 2, 2, { t: 'publico', tipo: 'terminal', cor: '#e8e4d8' }, { tipo: 'terminal', cap: 0, raio: 30, custo: 220000, manut: 1200, grupo: 'Transporte' });
PUB('ginasio', 'Ginásio poliesportivo', 2, 2, { t: 'publico', tipo: 'ginasio', cor: '#e8e0cc' }, { tipo: 'lazer', cap: 6000, raio: 30, custo: 200000, manut: 1200, grupo: 'Construções', lazer: 0.35 });
PUB('centro_cultural', 'Centro cultural', 2, 1, { t: 'publico', tipo: 'cultural' }, { tipo: 'lazer', cap: 5000, raio: 32, custo: 180000, manut: 1000, grupo: 'Construções', lazer: 0.3, pop: 1500 });
PUB('biblioteca', 'Biblioteca pública', 1, 1, { t: 'publico', tipo: 'biblioteca', cor: '#e6dcc6' }, { tipo: 'lazer', cap: 3000, raio: 24, custo: 90000, manut: 600, grupo: 'Construções', lazer: 0.2, edu: 0.1 });
PUB('teatro', 'Teatro municipal', 2, 1, { t: 'publico', tipo: 'teatro' }, { tipo: 'lazer', cap: 8000, raio: 40, custo: 340000, manut: 1500, grupo: 'Construções', lazer: 0.45, pop: 5000 });

// ===================== UTILIDADES =====================
const UT = (key, nome, w, d, g, svc) => M('util', key, nome, [], 2, w, d, g, { svc });
UT('termeletrica', 'Usina termelétrica', 3, 3, { t: 'utilidade', tipo: 'termo' }, { tipo: 'energia', mw: 30, combustivel: 'carvao', queima: 0.4, custo: 260000, manut: 3200, grupo: 'Energia', poluicao: 6 });
UT('usina_solar', 'Usina solar', 3, 2, { t: 'utilidade', tipo: 'solar' }, { tipo: 'energia', mw: 12, solar: true, custo: 210000, manut: 900, grupo: 'Energia' });
UT('eolica', 'Torre eólica', 1, 1, { t: 'utilidade', tipo: 'eolica', semFundacao: false }, { tipo: 'energia', mw: 3.2, vento: true, custo: 70000, manut: 300, grupo: 'Energia' });
UT('subestacao', 'Subestação de energia', 1, 1, { t: 'utilidade', tipo: 'subestacao' }, { tipo: 'subestacao', custo: 45000, manut: 250, grupo: 'Energia', oculto: true });
UT('captacao', 'Estação de captação de água', 2, 1, { t: 'utilidade', tipo: 'captacao' }, { tipo: 'captacao', m3: 3500, custo: 90000, manut: 700, grupo: 'Água e esgoto', perto_agua: true });
UT('poco', 'Poço artesiano', 1, 1, { t: 'utilidade', tipo: 'poco' }, { tipo: 'captacao', m3: 700, custo: 22000, manut: 180, grupo: 'Água e esgoto' });
UT('eta', 'Estação de tratamento de água (ETA)', 2, 2, { t: 'utilidade', tipo: 'eta' }, { tipo: 'eta', m3: 4500, custo: 170000, manut: 1300, grupo: 'Água e esgoto' });
UT('ete', 'Estação de tratamento de esgoto (ETE)', 2, 2, { t: 'utilidade', tipo: 'ete' }, { tipo: 'ete', m3: 4000, custo: 190000, manut: 1400, grupo: 'Água e esgoto' });
UT('reservatorio', 'Reservatório elevado', 1, 1, { t: 'utilidade', tipo: 'reservatorio' }, { tipo: 'reservatorio', cap: 6000, vazao: 2500, custo: 40000, manut: 200, grupo: 'Água e esgoto' });
UT('aterro', 'Aterro sanitário', 3, 3, { t: 'utilidade', tipo: 'aterro' }, { tipo: 'aterro', capTotal: 250000, veiculos: 3, raio: 60, custo: 70000, manut: 800, grupo: 'Limpeza urbana', poluicao: 3 });
UT('coleta', 'Garagem de coleta de lixo', 2, 1, { t: 'utilidade', tipo: 'coleta' }, { tipo: 'coleta', veiculos: 4, raio: 45, custo: 80000, manut: 900, grupo: 'Limpeza urbana' });
UT('incinerador', 'Usina de reciclagem e incineração', 2, 2, { t: 'utilidade', tipo: 'incinerador' }, { tipo: 'incinerador', capDia: 6000, veiculos: 2, raio: 50, custo: 340000, manut: 2200, grupo: 'Limpeza urbana', poluicao: 4 });

// ===================== LAZER =====================
const LZ = (key, nome, w, d, g, svc, zonas = [9]) => M('lazer', key, nome, zonas, 1, w, d, g, { svc });
LZ('praca', 'Praça', 1, 1, { t: 'lazer', tipo: 'praca', semFundacao: true }, { tipo: 'parque', lazer: 0.25, raio: 8, custo: 15000, manut: 80, grupo: 'Paisagismo' });
LZ('praca_coreto', 'Praça com coreto', 2, 2, { t: 'lazer', tipo: 'coreto', semFundacao: true }, { tipo: 'parque', lazer: 0.45, raio: 12, custo: 45000, manut: 200, grupo: 'Paisagismo' });
LZ('parque', 'Parque municipal', 3, 3, { t: 'lazer', tipo: 'parque', semFundacao: true }, { tipo: 'parque', lazer: 0.8, raio: 18, custo: 120000, manut: 500, grupo: 'Paisagismo' });
LZ('quadra', 'Quadra poliesportiva', 1, 1, { t: 'lazer', tipo: 'quadra', semFundacao: true }, { tipo: 'parque', lazer: 0.22, raio: 9, custo: 20000, manut: 90, grupo: 'Paisagismo' });
LZ('campo', 'Campo de futebol de várzea', 2, 1, { t: 'lazer', tipo: 'campo', semFundacao: true }, { tipo: 'parque', lazer: 0.3, raio: 11, custo: 25000, manut: 100, grupo: 'Paisagismo' });
LZ('academia_livre', 'Academia ao ar livre', 1, 1, { t: 'lazer', tipo: 'academia', semFundacao: true }, { tipo: 'parque', lazer: 0.18, raio: 8, custo: 12000, manut: 60, grupo: 'Paisagismo' });
LZ('estacionamento', 'Estacionamento', 1, 1, { t: 'lazer', tipo: 'estacionamento', semFundacao: true }, { tipo: 'estacionamento', vagas: 10, custo: 18000, manut: 50, grupo: 'Transporte' }, []);

// ===================== NOVOS (sempre no fim, para não trocar o número dos modelos salvos) =====================
UT('hidreletrica', 'Usina hidrelétrica', 3, 2, { t: 'utilidade', tipo: 'hidro' }, { tipo: 'energia', mw: 55, custo: 560000, manut: 2100, grupo: 'Energia', perto_agua: true });
UT('bombeamento', 'Estação de bombeamento', 1, 1, { t: 'utilidade', tipo: 'bomba' }, { tipo: 'bombeamento', m3: 5000, custo: 38000, manut: 260, grupo: 'Água e esgoto' });

// ===================== PRODUÇÃO: fazendas, extração, fábricas e armazéns (da prefeitura) =====================
// prod.sai/entra: toneladas (ou m³) por dia a 100%; ciclo: dias da lavoura; cap: estoque do lugar
const PR = (key, nome, w, d, g, prod, svc) => M('prod', key, nome, [], 2, w, d, g, { prod, svc: { tipo: 'producao', ...svc } });
PR('fazenda_soja', 'Fazenda de soja', 5, 4, { t: 'fazenda', cultura: 'soja' }, { tipo: 'fazenda', sai: { soja: 34 }, ciclo: 2, cap: 160, kw: 25, agua: 60, func: 10 }, { custo: 95000, manut: 420, grupo: 'Agricultura' });
PR('fazenda_milho', 'Fazenda de milho', 5, 4, { t: 'fazenda', cultura: 'milho' }, { tipo: 'fazenda', sai: { milho: 40 }, ciclo: 2, cap: 180, kw: 25, agua: 70, func: 10 }, { custo: 90000, manut: 400, grupo: 'Agricultura' });
PR('fazenda_trigo', 'Fazenda de trigo', 5, 4, { t: 'fazenda', cultura: 'trigo' }, { tipo: 'fazenda', sai: { trigo: 30 }, ciclo: 2, cap: 150, kw: 22, agua: 55, func: 10 }, { custo: 90000, manut: 400, grupo: 'Agricultura' });
PR('fazenda_cana', 'Canavial', 5, 4, { t: 'fazenda', cultura: 'cana' }, { tipo: 'fazenda', sai: { cana: 120 }, ciclo: 3, cap: 480, kw: 20, agua: 90, func: 12 }, { custo: 85000, manut: 380, grupo: 'Agricultura' });
PR('fazenda_horta', 'Fazenda de alimentos (hortaliças e frutas)', 4, 3, { t: 'fazenda', cultura: 'horta' }, { tipo: 'fazenda', sai: { alimentos: 9 }, ciclo: 1, cap: 40, kw: 18, agua: 80, func: 14 }, { custo: 70000, manut: 380, grupo: 'Agricultura' });
PR('silo', 'Silos de grãos', 2, 2, { t: 'armazem', tipo: 'silo' }, { tipo: 'armazem', aceita: ['soja', 'milho', 'trigo'], cap: 900, kw: 30, func: 4 }, { custo: 60000, manut: 260, grupo: 'Agricultura' });
PR('armazem_agricola', 'Armazém agrícola', 2, 2, { t: 'armazem', tipo: 'agricola' }, { tipo: 'armazem', aceita: ['soja', 'milho', 'trigo', 'cana', 'alimentos', 'madeira'], cap: 700, kw: 20, func: 5 }, { custo: 55000, manut: 240, grupo: 'Agricultura' });
PR('madeireira', 'Reflorestamento e madeireira', 4, 4, { t: 'fazenda', cultura: 'eucalipto' }, { tipo: 'fazenda', sai: { madeira: 18 }, ciclo: 3, cap: 140, kw: 20, agua: 15, func: 10 }, { custo: 80000, manut: 380, grupo: 'Extração' });
PR('pedreira', 'Pedreira', 3, 3, { t: 'extracao', tipo: 'pedreira' }, { tipo: 'extracao', sai: { pedra: 26 }, cap: 160, kw: 160, agua: 20, func: 14 }, { custo: 120000, manut: 650, grupo: 'Extração', poluicao: 3 });
PR('areal', 'Areal (extração de areia)', 3, 2, { t: 'extracao', tipo: 'areal' }, { tipo: 'extracao', sai: { areia: 24 }, cap: 140, kw: 90, agua: 10, func: 10, perto_agua: true }, { custo: 85000, manut: 480, grupo: 'Extração', perto_agua: true });
PR('mina_ferro', 'Mina de ferro', 3, 3, { t: 'extracao', tipo: 'ferro' }, { tipo: 'extracao', sai: { ferro: 20 }, cap: 160, kw: 260, agua: 40, func: 18 }, { custo: 240000, manut: 1100, grupo: 'Extração', poluicao: 4 });
PR('mina_carvao', 'Mina de carvão', 3, 3, { t: 'extracao', tipo: 'carvao' }, { tipo: 'extracao', sai: { carvao: 16 }, cap: 140, kw: 220, agua: 30, func: 18 }, { custo: 220000, manut: 1000, grupo: 'Extração', poluicao: 5 });
PR('poco_petroleo', 'Poços de petróleo', 3, 2, { t: 'extracao', tipo: 'petroleo' }, { tipo: 'extracao', sai: { petroleo: 18 }, cap: 160, kw: 180, agua: 20, func: 10 }, { custo: 300000, manut: 1200, grupo: 'Extração', poluicao: 3 });
PR('ind_alimenticia', 'Indústria alimentícia (moinho de trigo)', 2, 2, { t: 'industriaProd', telhado: 'duas', h: 9, silos: 3, escritorio: true, docas: 2, cor: '#efe9dc', logo: '#c0392b' }, { tipo: 'fabrica', entra: { trigo: 12 }, sai: { alimentos: 9 }, cap: 120, kw: 320, agua: 60, func: 30 }, { custo: 160000, manut: 800, grupo: 'Indústria' });
PR('proc_graos', 'Processamento de milho', 2, 2, { t: 'industriaProd', telhado: 'arco', h: 8, silos: 4, docas: 2, cor: '#e6dcc2' }, { tipo: 'fabrica', entra: { milho: 14 }, sai: { alimentos: 8 }, cap: 120, kw: 260, agua: 50, func: 24 }, { custo: 140000, manut: 700, grupo: 'Indústria' });
PR('usina_etanol', 'Usina de açúcar e etanol', 3, 2, { t: 'industriaProd', telhado: 'duas', h: 10, tanques: 3, chamines: 1, docas: 2, cor: '#e2ddd0', bagaco: true }, { tipo: 'fabrica', entra: { cana: 60 }, sai: { combustiveis: 5, alimentos: 4 }, cap: 260, kw: 120, agua: 140, func: 34 }, { custo: 280000, manut: 1300, grupo: 'Indústria', poluicao: 3 });
PR('serraria', 'Serraria', 2, 2, { t: 'industriaProd', telhado: 'duas', h: 7, pilhas: 6, docas: 1, cor: '#c8b89a', toras: true }, { tipo: 'fabrica', entra: { madeira: 16 }, sai: { materiais: 12 }, cap: 120, kw: 240, agua: 10, func: 22 }, { custo: 110000, manut: 560, grupo: 'Indústria' });
PR('fab_cimento', 'Fábrica de cimento', 3, 2, { t: 'industriaProd', telhado: 'plano', h: 12, chamines: 1, docas: 2, cor: '#cfccc4', forno_rot: true, silosAltos: 3 }, { tipo: 'fabrica', entra: { pedra: 20, areia: 6 }, sai: { materiais: 22 }, cap: 200, kw: 620, agua: 40, func: 36 }, { custo: 320000, manut: 1500, grupo: 'Indústria', poluicao: 5 });
PR('fab_materiais', 'Fábrica de materiais de construção', 2, 2, { t: 'industriaProd', telhado: 'serra', h: 8, pilhas: 6, docas: 2, cor: '#d8cfc0' }, { tipo: 'fabrica', entra: { areia: 12, pedra: 6 }, sai: { materiais: 15 }, cap: 140, kw: 300, agua: 50, func: 28 }, { custo: 150000, manut: 760, grupo: 'Indústria' });
PR('siderurgica', 'Siderúrgica', 3, 3, { t: 'industriaProd', telhado: 'serra', h: 14, chamines: 3, docas: 3, cor: '#9c9a94', altoForno: true }, { tipo: 'fabrica', entra: { ferro: 16, carvao: 8 }, sai: { aco: 11 }, cap: 220, kw: 900, agua: 120, func: 60 }, { custo: 520000, manut: 2600, grupo: 'Indústria', poluicao: 7 });
PR('refinaria', 'Refinaria de petróleo', 3, 3, { t: 'industriaProd', telhado: 'plano', h: 7, tanques: 3, chamines: 1, docas: 2, cor: '#d8d8d0', torres: true }, { tipo: 'fabrica', entra: { petroleo: 18 }, sai: { combustiveis: 14 }, cap: 220, kw: 700, agua: 90, func: 44 }, { custo: 600000, manut: 2900, grupo: 'Indústria', poluicao: 6 });
PR('fab_produtos', 'Fábrica de produtos industrializados', 2, 2, { t: 'industriaProd', telhado: 'serra', h: 9, escritorio: true, docas: 3, cor: '#e4e2dc', logo: '#2e6fb0' }, { tipo: 'fabrica', entra: { aco: 5, madeira: 3 }, sai: { industrializados: 6 }, cap: 100, kw: 520, agua: 30, func: 46 }, { custo: 260000, manut: 1300, grupo: 'Indústria' });
PR('centro_distribuicao', 'Centro de distribuição', 3, 2, { t: 'industriaProd', telhado: 'plano', h: 11, docas: 6, caminhoes: 3, bwk: 0.85, bdk: 0.5, bz: -4, cor: '#e2e0da', logo: '#e67e22', escritorio: true }, { tipo: 'armazem', aceita: ['alimentos', 'industrializados', 'materiais', 'combustiveis', 'aco'], cap: 1200, kw: 160, agua: 10, func: 30, distribui: true }, { custo: 180000, manut: 900, grupo: 'Logística' });
PR('galpao_logistico', 'Galpão logístico', 2, 2, { t: 'industriaProd', telhado: 'arco', h: 9, docas: 4, cor: '#d4d0c6' }, { tipo: 'armazem', aceita: ['trigo', 'milho', 'soja', 'cana', 'madeira', 'pedra', 'areia', 'ferro', 'carvao', 'petroleo', 'alimentos', 'materiais', 'industrializados', 'combustiveis', 'aco'], cap: 800, kw: 90, agua: 5, func: 16, distribui: true }, { custo: 120000, manut: 600, grupo: 'Logística' });

// ---------- estacionamentos públicos (dez/2026; sempre no fim do catálogo: o número do modelo fica salvo) ----------
// layout: 'patio' (vagas de bico com corredor), 'motos', 'caminhoes', 'predio' (edifício-garagem, vagas internas)
LZ('estac_bairro', 'Estacionamento de bairro', 2, 1, { t: 'lazer', tipo: 'estacionamento2', layout: 'patio', semFundacao: true }, { tipo: 'estacionamento', vagas: 0, tarifa: 4, custo: 32000, manut: 90, grupo: 'Transporte' }, []);
LZ('estac_comercial', 'Estacionamento comercial médio', 2, 2, { t: 'lazer', tipo: 'estacionamento2', layout: 'patio', arvores: true, semFundacao: true }, { tipo: 'estacionamento', vagas: 0, tarifa: 6, custo: 60000, manut: 160, grupo: 'Transporte' }, []);
LZ('estac_grande', 'Grande estacionamento público', 3, 3, { t: 'lazer', tipo: 'estacionamento2', layout: 'patio', arvores: true, semFundacao: true }, { tipo: 'estacionamento', vagas: 0, tarifa: 6, custo: 120000, manut: 320, grupo: 'Transporte' }, []);
LZ('edificio_garagem', 'Edifício-garagem', 2, 2, { t: 'lazer', tipo: 'estacionamento2', layout: 'predio', andares: 5 }, { tipo: 'estacionamento', vagas: 0, tarifa: 8, custo: 240000, manut: 520, grupo: 'Transporte' }, []);
LZ('estac_motos', 'Estacionamento de motos', 1, 1, { t: 'lazer', tipo: 'estacionamento2', layout: 'motos', semFundacao: true }, { tipo: 'estacionamento', vagas: 0, tarifa: 2, custo: 12000, manut: 30, grupo: 'Transporte' }, []);
LZ('patio_caminhoes', 'Pátio de caminhões', 3, 2, { t: 'lazer', tipo: 'estacionamento2', layout: 'caminhoes', semFundacao: true }, { tipo: 'estacionamento', vagas: 0, tarifa: 15, custo: 90000, manut: 240, grupo: 'Transporte' }, []);

// ===================== CRIATTO BRASIL V3 (modelos 3D prontos, sempre no fim do catálogo) =====================
// Cada modelo do pack vira um item próprio, na ordem em que entrou no registro (ordem fixa: o número do
// modelo fica salvo na cidade, então modelos de volumes novos sempre entram depois). O lote é o número de lotes de 16 m mais perto do tamanho real;
// se o prédio for um pouco maior que o lote, ele é reduzido por igual (no máximo 18%) para caber.
// Enquanto o arquivo 3D carrega, aparece o prédio desenhado pelo jogo (g) com o mesmo tamanho.
for (const r of Object.values(CRIATTO.modelos).sort((a, b) => a.ordem - b.ordem)) {
  const [fw, fd] = r.area_m;
  const lote = (v) => { const n = Math.max(1, Math.round(v / TILE)); return (n * TILE - 1) / v >= 0.82 ? n : n + 1; };
  const lw = lote(fw), ld = lote(fd);
  const escala = Math.min(1, (lw * TILE - 1) / fw, (ld * TILE - 1) / fd);
  const alta = r.densidade === 'high';
  const fl = r.andares || Math.max(3, Math.round(r.altura_m / 3));
  const riqueza = alta ? 3 : (r.altura_m < 15 ? 1 : 2);
  const zonas = alta ? [3] : (r.altura_m > 20 ? [2, 3] : [2]);
  M('resid', 'cr_' + r.id, r.nome.replace(' — original', ''), zonas, riqueza, lw, ld,
    { t: 'predio', fl: Math.max(2, Math.round(r.altura_m * escala / 3)), bwk: Math.min(0.95, fw * escala / (lw * TILE)), bdk: Math.min(0.95, fd * escala / (ld * TILE)), sacadas: 'todas', muro: 'grade' },
    { criatto: r.id, crEscala: +escala.toFixed(3), crAltura: r.altura_m * escala, crAndares: fl, hhReal: r.moradias || 0 });
}

// ---------- capacidades derivadas ----------
for (const m of MODELS) {
  const g = m.g;
  // capacidade (moradias, empregos) pela área de referência de 14 m por lote: o lote maior (16 m) não muda o equilíbrio da cidade
  const area = m.w * m.d * 14 * 14; void TILE;
  m.households = 0; m.jobs = 0; m.jobType = null;
  m.floors = g.fl || 1;
  if (m.cat === 'casa') {
    m.households = g.t === 'geminada' ? (g.n || 2) : 1;
    if (m.key === 'casa_dois_lotes') m.households = 1;
  } else if (m.cat === 'resid') {
    if (g.t === 'condominio') m.households = m.hh || (g.blocos || 4) * (g.fl || 4) * (g.casas ? 1 : 4);
    else {
      const fp = area * (g.bwk || 0.72) * (g.bdk || 0.6);
      const per = Math.max(2, Math.round(fp / (m.wealth === 3 ? 110 : m.wealth === 2 ? 75 : 55)));
      const mult = g.forma === 'H' ? 0.8 : g.forma === 'duas' ? 0.85 : 1;
      m.households = Math.round(per * g.fl * mult * (g.lojas ? 0.85 : 1));
    }
    // modelo pronto do pack: moradias informadas pelo pack; sem a informação, estimativa pela área e andares reais
    if (m.criatto) {
      const r = CRIATTO.modelos[m.criatto];
      m.households = m.hhReal || Math.max(4, Math.round(r.area_m[0] * r.area_m[1] * m.crEscala * m.crEscala * 0.55 / (m.wealth === 3 ? 120 : 80) * m.crAndares));
    }
    if (m.jobsCom) { m.jobs = m.jobsCom; m.jobType = 'com'; }
  } else if (m.cat === 'com') {
    const fl = g.fl || 1;
    if (g.t === 'grande') m.jobs = Math.round(area * (g.bwk || 0.85) * (g.bdk || 0.62) * fl / 38);
    else if (g.t === 'posto') m.jobs = 9;
    else if (g.t === 'escritorio') m.jobs = Math.round(area * 0.55 * g.fl / 45);
    else m.jobs = Math.round(Math.max(3, area * 0.6 / 28));
    m.jobType = 'com';
    m.households = m.hhMisto || 0;
    m.floors = fl;
  } else if (m.cat === 'corp') {
    const fp = area * (g.bwk || 0.7) * (g.bdk || 0.7) * (g.forma === 'cilindro' ? 0.78 : g.forma === 'escalonada' ? 0.75 : 1);
    m.jobs = Math.round(fp * g.fl / 16);
    m.jobType = 'off';
  } else if (m.cat === 'ind') {
    m.jobs = Math.round(area * (g.bwk || 0.82) * (g.bdk || 0.6) / 48);
    m.jobType = 'ind';
  } else if (m.cat === 'pub' || m.cat === 'util') {
    const s = m.svc;
    m.jobs = Math.round(s.manut / 55);
    m.jobType = 'pub';
    m.custo = s.custo; m.manut = s.manut;
  } else if (m.cat === 'prod') {
    m.jobs = m.prod.func; m.jobType = 'ind';
    m.custo = m.svc.custo; m.manut = m.svc.manut;
  } else if (m.cat === 'lazer') {
    m.jobs = m.key === 'parque' ? 6 : 1; m.jobType = 'pub';
    m.custo = m.svc.custo; m.manut = m.svc.manut;
  }
  // altura aproximada (para nível de detalhe)
  const fh = g.fh || (m.cat === 'corp' ? 3.6 : 2.9);
  m.height = (g.fl || 1) * fh + (g.garagens || 0) * 2.8 + (g.pilotis ? 3.5 : 0) + (m.cat === 'casa' ? 2 : 3);
  if (g.t === 'industria' || g.t === 'industriaProd') m.height = (g.h || 7) + 2.5;
  if (g.t === 'fazenda') m.height = 9;
  if (g.t === 'extracao') m.height = 14;
  if (g.t === 'armazem') m.height = 20;
  if (g.t === 'grande') m.height = (g.fh || 6) * (g.fl || 1) + 2;
  if (g.t === 'utilidade' || g.t === 'publico') m.height = 10;
  if (g.t === 'lazer') m.height = 2;
  if (m.criatto) { m.height = m.crAltura; m.floors = m.crAndares; }
  // consumo de energia (kW) e água (m³/dia)
  const wk = [0, 1.6, 2.6, 4.2][m.wealth];
  m.kw = m.households * wk + m.jobs * (m.jobType === 'ind' ? 2.4 : m.jobType === 'off' ? 1.1 : 0.8);
  m.agua = m.households * 0.45 + m.jobs * (m.jobType === 'ind' ? 0.35 : 0.08);
  m.valor = Math.round((m.households * [0, 60000, 180000, 520000][m.wealth] + m.jobs * 22000) * (m.cat === 'casa' ? 1 : 0.9));
  m.lixo = m.households * 1.0 + m.jobs * (m.jobType === 'ind' ? 1.2 : 0.4);
}

export const MODEL = (key) => byKey[key];
export const MODEL_BY_ID = (id) => MODELS[id - 1];
export const COUNTS = () => {
  const c = {};
  for (const m of MODELS) c[m.cat] = (c[m.cat] || 0) + 1;
  return c;
};
export const CAT_NOMES = { casa: 'Residência', resid: 'Edifício residencial', com: 'Comércio', corp: 'Escritórios', ind: 'Indústria e logística', pub: 'Edifício público', util: 'Serviço de utilidade pública', prod: 'Produção da prefeitura', lazer: 'Lazer e áreas públicas' };
