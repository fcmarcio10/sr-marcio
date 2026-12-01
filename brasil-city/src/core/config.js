// Constantes gerais do Brasil City.
export const TILE = 16;            // tamanho de um lote/quadradinho da grade, em metros
export const GRID = 128;           // grade de 128 x 128 lotes (1,8 km de lado)
export const SECTOR = 16;          // setores de 16 x 16 lotes (para expandir a cidade)
export const SECTORS = GRID / SECTOR;
export const WORLD = GRID * TILE;
export const HALF = WORLD / 2;
export const WATER_LEVEL = 0;      // altura da água (rio, lagoa, mar)

// Tempo: 1 minuto do jogo dura 0,25 s na velocidade normal (um dia = 6 min).
export const SEC_PER_GAME_MIN = 0.25;
export const MIN_PER_DAY = 1440;

// Direções da grade: 0 Norte (-z), 1 Leste (+x), 2 Sul (+z), 3 Oeste (-x)
export const DX = [0, 1, 0, -1];
export const DZ = [-1, 0, 1, 0];
export const OPP = [2, 3, 0, 1];

// Tipos de via. lanes = deslocamento de cada faixa a partir do centro (mão dupla: dos dois lados).
// Larguras na escala do jogo (lote de 16 m): faixas de ~3 m, vaga paralela de 2,2 m, calçada de ~2,5 m.
// vagas: { lados: [+1/-1] (+1 = lado +x numa rua norte-sul, +z numa leste-oeste), d0: onde começa a faixa
// de estacionamento (do meio da pista), larg: largura, tipo: 'paralela' | 'inclinada', carga: áreas de
// carga e descarga, so: 'carga' (todas de carga) }
export const ROAD_TYPES = {
  1: { id: 1, key: 'rua', nome: 'Rua residencial com estacionamento dos dois lados', asphalt: 11.0, lanes: [1.6], speed: 30, cost: 150, upkeep: 0.9, cap: 1, cls: 1, sidewalk: true, color: '#7a7f86', vagas: { lados: [1, -1], d0: 3.2, larg: 2.2, tipo: 'paralela' } },
  2: { id: 2, key: 'coletora', nome: 'Rua coletora', asphalt: 11.8, lanes: [1.9], vagas: { lados: [1, -1], d0: 3.8, larg: 2.1, tipo: 'paralela' }, speed: 40, cost: 200, upkeep: 1.2, cap: 1.3, cls: 2, sidewalk: true, color: '#8b8f96' },
  3: { id: 3, key: 'avenida', nome: 'Avenida sem estacionamento', asphalt: 12.0, lanes: [1.5, 4.5], speed: 50, cost: 380, upkeep: 2.2, cap: 2.2, cls: 3, sidewalk: true, color: '#a3a7ad' },
  4: { id: 4, key: 'grande', nome: 'Grande avenida', asphalt: 13.6, lanes: [2.1, 5.1], speed: 60, cost: 560, upkeep: 3.2, cap: 2.6, cls: 4, sidewalk: true, median: 1.2, color: '#c4c8cc' },
  6: { id: 6, key: 'estrada', nome: 'Estrada rural', asphalt: 7.4, lanes: [1.85], speed: 60, cost: 150, upkeep: 0.7, cap: 1.1, cls: 2, sidewalk: false, rural: true, color: '#9a8f78' },
  5: { id: 5, key: 'rodovia', nome: 'Rodovia', asphalt: 13.0, lanes: [1.75, 5.0], speed: 80, cost: 700, upkeep: 3.6, cap: 3, cls: 5, sidewalk: false, color: '#e0c060' },
  7: { id: 7, key: 'rua_sem', nome: 'Rua residencial sem estacionamento', asphalt: 7.0, lanes: [1.75], speed: 30, cost: 120, upkeep: 0.8, cap: 1, cls: 1, sidewalk: true, color: '#7a7f86' },
  8: { id: 8, key: 'rua_v1', nome: 'Rua residencial com estacionamento de um lado', asphalt: 11.0, lanes: [1.6], speed: 30, cost: 140, upkeep: 0.9, cap: 1, cls: 1, sidewalk: true, color: '#7a7f86', vagas: { lados: [1], d0: 3.2, larg: 2.2, tipo: 'paralela' } },
  9: { id: 9, key: 'comercial', nome: 'Rua comercial com estacionamento', asphalt: 11.4, lanes: [1.7], speed: 30, cost: 190, upkeep: 1.1, cap: 1.2, cls: 2, sidewalk: true, color: '#8b8f96', vagas: { lados: [1, -1], d0: 3.4, larg: 2.2, tipo: 'paralela', carga: true } },
  10: { id: 10, key: 'rua_45', nome: 'Rua com vagas inclinadas', asphalt: 13.2, lanes: [1.5], speed: 30, cost: 200, upkeep: 1.1, cap: 1, cls: 2, sidewalk: true, color: '#8b8f96', vagas: { lados: [1, -1], d0: 3.0, larg: 3.6, tipo: 'inclinada' } },
  11: { id: 11, key: 'av_v', nome: 'Avenida com estacionamento lateral', asphalt: 14.4, lanes: [1.3, 3.9], speed: 50, cost: 460, upkeep: 2.6, cap: 2.0, cls: 3, sidewalk: true, color: '#a3a7ad', vagas: { lados: [1, -1], d0: 5.2, larg: 2.0, tipo: 'paralela' } },
  12: { id: 12, key: 'rua_carga', nome: 'Rua com áreas de carga e descarga', asphalt: 11.4, lanes: [1.7], speed: 30, cost: 170, upkeep: 1.0, cap: 1.1, cls: 2, sidewalk: true, color: '#8b8f96', vagas: { lados: [1, -1], d0: 3.4, larg: 2.4, tipo: 'paralela', so: 'carga' } }
};
export const BRIDGE_COST_MULT = 4;

// Zonas
export const ZONES = {
  0: { id: 0, nome: 'Sem zona', cor: '#000000' },
  1: { id: 1, key: 'rb', nome: 'Residencial baixa densidade', curto: 'Res. baixa', cor: '#5fc46a', tipo: 'res', dens: 1 },
  2: { id: 2, key: 'rm', nome: 'Residencial média densidade', curto: 'Res. média', cor: '#2f9e44', tipo: 'res', dens: 2 },
  3: { id: 3, key: 'ra', nome: 'Residencial alta densidade', curto: 'Res. alta', cor: '#1b6e2c', tipo: 'res', dens: 3 },
  4: { id: 4, key: 'cb', nome: 'Comercial', curto: 'Comercial', cor: '#4a8fe0', tipo: 'com', dens: 1 },
  5: { id: 5, key: 'ca', nome: 'Comercial alta densidade', curto: 'Com. alta', cor: '#2456b8', tipo: 'com', dens: 3 },
  6: { id: 6, key: 'in', nome: 'Industrial', curto: 'Industrial', cor: '#e0b030', tipo: 'ind', dens: 1 },
  7: { id: 7, key: 'mx', nome: 'Uso misto', curto: 'Uso misto', cor: '#b05fd0', tipo: 'mix', dens: 2 },
  8: { id: 8, key: 'es', nome: 'Escritórios', curto: 'Escritórios', cor: '#38b8c8', tipo: 'off', dens: 2 },
  9: { id: 9, key: 'pu', nome: 'Área pública (praças e lazer)', curto: 'Área pública', cor: '#9adf6a', tipo: 'pub', dens: 1 }
};

// Identidades regionais
export const REGIONS = {
  sudeste: {
    nome: 'Sudeste', desc: 'Lajes, sobrados, caixas-d\'água azuis, muros altos e prédios no centro.',
    grass: [0.36, 0.52, 0.24], grass2: [0.45, 0.56, 0.27], soil: [0.55, 0.42, 0.30],
    walls: ['#e8dcc8', '#f1e6d2', '#d9c2a3', '#c8d6e0', '#f2d7a8', '#e6b98f', '#b8c9a8', '#e3a87c', '#f3efe6', '#cfcfcf', '#d4886a', '#9fb8c8'],
    roofs: ['#b5532d', '#a8472a', '#8e3b22', '#9a9a95', '#7d7f80'],
    lajeBias: 0.55, telhaBias: 0.45, trees: ['ipe_amarelo', 'sibipiruna', 'palmeira_imperial', 'mangueira', 'jacaranda', 'figueira'],
    fogDay: 0.0012, sky: [0.55, 0.72, 0.92]
  },
  sul: {
    nome: 'Sul', desc: 'Telhados mais inclinados, casas de madeira e alvenaria, araucárias e clima frio.',
    grass: [0.30, 0.50, 0.28], grass2: [0.36, 0.55, 0.32], soil: [0.45, 0.33, 0.26],
    walls: ['#f2ede4', '#e9d8c0', '#c9b493', '#b97f5c', '#8c5a3c', '#dfe6ea', '#f5f0e0', '#a7b8a0', '#d7c0a0', '#e8c9a8', '#c0c8d0', '#9a6b4b'],
    roofs: ['#7a2e22', '#6e3424', '#5a5d61', '#8a3a28', '#404548'],
    lajeBias: 0.25, telhaBias: 0.75, steep: 1.45, trees: ['araucaria', 'araucaria', 'pinheiro', 'ipe_roxo', 'cinamomo', 'figueira'],
    fogDay: 0.0018, sky: [0.60, 0.70, 0.82]
  },
  centrooeste: {
    nome: 'Centro-Oeste', desc: 'Avenidas largas, terra vermelha, ipês e árvores do cerrado, prédios modernos.',
    grass: [0.50, 0.52, 0.26], grass2: [0.58, 0.55, 0.30], soil: [0.66, 0.36, 0.22],
    walls: ['#f3eee6', '#e8d6bc', '#d7b48a', '#c99f7a', '#e9e4da', '#bfc7cc', '#f0c98a', '#d9a066', '#e2d0b0', '#a8b4b8', '#cf8a5a', '#f6f1e8'],
    roofs: ['#b05a32', '#a24e2c', '#8f8f8a', '#6d7072', '#c06a3a'],
    lajeBias: 0.6, telhaBias: 0.4, trees: ['ipe_amarelo', 'ipe_roxo', 'pequizeiro', 'buriti', 'cagaita', 'palmeira_imperial'],
    fogDay: 0.0009, sky: [0.58, 0.74, 0.95]
  },
  norte: {
    nome: 'Norte', desc: 'Calor úmido, varandas, casas elevadas e coloridas, mangueiras e açaizeiros.',
    grass: [0.24, 0.50, 0.20], grass2: [0.30, 0.56, 0.22], soil: [0.52, 0.36, 0.24],
    walls: ['#f2e2a0', '#9fd6c8', '#f0a8a0', '#a8c8f0', '#f6f0e2', '#e0c090', '#b8e0a0', '#f5c870', '#d8a8d8', '#e8e8e0', '#7fc0b0', '#f09060'],
    roofs: ['#a84a2a', '#9a9a92', '#7f8486', '#b0583a', '#5f7f6a'],
    lajeBias: 0.4, telhaBias: 0.6, stilts: true, trees: ['mangueira', 'acai', 'acai', 'castanheira', 'seringueira', 'buriti'],
    fogDay: 0.0016, sky: [0.60, 0.76, 0.92]
  }
};

export const SCENARIOS = {
  interior: { nome: 'Interior', desc: 'Planície com um rio cortando a cidade e pequenas colinas.' },
  litoral: { nome: 'Litoral', desc: 'Praia de um lado, mar aberto e um rio desaguando no oceano.' },
  morros: { nome: 'Morros', desc: 'Vale entre morros, com um rio e uma lagoa. Construa nas partes planas.' }
};

export const GRAPHICS_PRESETS = {
  baixa: { pixelRatio: 0.75, shadows: 0, drawDist: 700, lodDist: 300, maxCars: 140, maxPeds: 140, trees: 0.5, lightDecals: false, antialias: false },
  media: { pixelRatio: 1.0, shadows: 1024, drawDist: 1100, lodDist: 560, maxCars: 260, maxPeds: 260, trees: 0.8, lightDecals: true, antialias: true },
  alta: { pixelRatio: 1.5, shadows: 2048, drawDist: 1700, lodDist: 850, maxCars: 420, maxPeds: 420, trees: 1.0, lightDecals: true, antialias: true }
};
