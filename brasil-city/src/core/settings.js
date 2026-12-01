// Configurações do jogo (gráficos, áudio, indicadores), salvas automaticamente no navegador.
export const PRESETS = {
  baixa: { vehQ: 'baixa', vehLights: 'perto', renderScale: 0.75, maxRes: 1080, shadows: 0, drawDist: 900, lod: 'baixo', textures: 'baixa', ao: false, reflections: 'off', water: 'baixa', vegetation: 0.45, weatherFx: 'baixa', lighting: 'baixa', aa: 'off', fog: true, motionBlur: false, dof: false, maxCars: 140, maxPeds: 140 },
  media: { vehQ: 'media', vehLights: 'perto', renderScale: 1.0, maxRes: 1440, shadows: 1024, drawDist: 1500, lod: 'medio', textures: 'media', ao: false, reflections: 'simples', water: 'media', vegetation: 0.7, weatherFx: 'media', lighting: 'media', aa: 'fxaa', fog: true, motionBlur: false, dof: false, maxCars: 260, maxPeds: 260 },
  alta: { vehQ: 'alta', vehLights: 'todas', renderScale: 1.0, maxRes: 2160, shadows: 2048, drawDist: 2300, lod: 'alto', textures: 'alta', ao: true, reflections: 'alta', water: 'alta', vegetation: 0.9, weatherFx: 'alta', lighting: 'alta', aa: 'msaa', fog: true, motionBlur: false, dof: false, maxCars: 380, maxPeds: 380 },
  ultra: { vehQ: 'alta', vehLights: 'todas', renderScale: 1.25, maxRes: 4320, shadows: 4096, drawDist: 3200, lod: 'ultra', textures: 'alta', ao: true, reflections: 'alta', water: 'alta', vegetation: 1.0, weatherFx: 'alta', lighting: 'alta', aa: 'msaa', fog: true, motionBlur: false, dof: false, maxCars: 520, maxPeds: 520 }
};
export const LOD_DIST = { baixo: 350, medio: 650, alto: 1000, ultra: 1500 };
export const VOL_KEYS = ['master', 'music', 'carros', 'motos', 'caminhoes', 'onibus', 'sirenes', 'urbano', 'natureza', 'weather', 'construcao', 'sfx', 'ui'];

const KEY = 'brasil-city-config-v2';
export function defaults() {
  return {
    preset: 'alta', ...PRESETS.alta, fpsCap: 60,
    vol: { master: 80, music: 35, carros: 70, motos: 65, caminhoes: 70, onibus: 70, sirenes: 60, urbano: 70, natureza: 70, weather: 75, construcao: 65, sfx: 75, ui: 60 }, mute: false,
    showFps: false, showMem: false, showObjs: false, showVeh: false, showPeds: false,
    clima: 'auto', minimap: false
  };
}
export const Config = { s: null, listeners: [] };
export function loadConfig() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) { s = null; }
  const d = defaults();
  // volumes antigos (um só de veículos e um de ambiente) viram os canais separados
  if (s && s.vol && s.vol.vehicles !== undefined && s.vol.carros === undefined) { for (const k of ['carros', 'motos', 'caminhoes', 'onibus']) s.vol[k] = s.vol.vehicles; }
  if (s && s.vol && s.vol.ambient !== undefined && s.vol.urbano === undefined) { s.vol.urbano = s.vol.ambient; s.vol.natureza = s.vol.ambient; }
  Config.s = s ? { ...d, ...(PRESETS[s.preset] || {}), ...s, vol: { ...d.vol, ...(s.vol || {}) } } : d;
  derive(Config.s);
  return Config.s;
}
// valores que o motor usa, derivados das escolhas
export function derive(s) {
  s.lodDist = LOD_DIST[s.lod] || 650;
  s.trees = s.vegetation;
  s.lightDecals = s.lighting !== 'baixa';
  s.pixelRatio = s.renderScale;
  s.antialias = false;
  return s;
}
export function saveConfig() {
  derive(Config.s);
  try { localStorage.setItem(KEY, JSON.stringify(Config.s)); } catch (_) { /* sem armazenamento */ }
  for (const f of Config.listeners) f(Config.s);
}
export function applyPreset(name) {
  Object.assign(Config.s, PRESETS[name]);
  Config.s.preset = name;
  saveConfig();
}
export function resetConfig() {
  Config.s = derive(defaults());
  saveConfig();
}
export function onConfig(f) { Config.listeners.push(f); }
