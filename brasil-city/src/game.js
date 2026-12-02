// Junta tudo: cena 3D, mapa, simulação, clima, chuva, sons e o laço principal do jogo.
import { Lavouras } from './env/lavouras.js';
import { Rotas } from './env/rotas.js';
import { Captacao } from './env/captacao.js';
import { Frota } from './sim/frota.js';
import * as THREE from 'three';
import { GRID, ZONES, TILE, HALF } from './core/config.js';
import { G, idx, heightAt } from './core/state.js';
import { Bus, hexToRgb } from './core/util.js';
import { Config, loadConfig, saveConfig, onConfig } from './core/settings.js';
import { initRenderer, updateSky, fitShadow, R, applyGraphics, render } from './engine/renderer.js';
import { initCamera, updateCamera, Cam, centerOn } from './engine/camera.js';
import { U } from './engine/materials.js';
import { TerrainRenderer } from './world/terrainmesh.js';
import { RoadRenderer } from './roads/roadmesh.js';
import { Roads } from './roads/roads.js';
import { BRender, ST_OBRA } from './buildings/buildings.js';
import { Criatto } from './buildings/criatto.js';
import { MODEL_BY_ID } from './buildings/catalog.js';
import { Props } from './env/props.js';
import { FX } from './env/fx.js';
import { Weather } from './env/weather.js';
import { Rain } from './env/rain.js';
import { Audio } from './audio/audio.js';
import { Traffic } from './agents/traffic.js';
import { Peds } from './agents/peds.js';
import { Sim } from './sim/sim.js';
import { S } from './sim/services.js';
import { Incidents } from './sim/incidents.js';
import { Pop } from './sim/population.js';
import { addMoney } from './sim/economy.js';

const FPS_CAPS = { 30: 30, 60: 60, 90: 90, 120: 120, 0: 0 };

export const Game = {
  terrain: null, roads: null, running: false, last: 0, frames: 0, fps: 60, fpsAcc: 0, fpsN: 0,
  zoneDirty: true, onFrame: [], started: false, lastDraw: 0, ambT: 0, amb: null,
  get settings() { return Config.s; },
  loadSettings() { return loadConfig(); },
  saveSettings() { saveConfig(); },
  initEngine() {
    if (this.started) return;
    this.started = true;
    loadConfig();
    initRenderer(document.getElementById('view'), Config.s);
    this.gfxKey = null;
    initCamera(R.camera, R.renderer.domElement);
    this.terrain = new TerrainRenderer(R.scene);
    this.roads = new RoadRenderer(R.scene);
    BRender.init(R.scene, Config.s);
    Rain.init(R.scene, R.camera);
    Audio.init();
    Weather.force(Config.s.clima);
    Weather.lightningCb = (d) => { R.flashLight.intensity = 6; Audio.thunder(d); };
    onConfig(() => this.applySettings(true));
    Bus.on('roads-changed', () => { Captacao.marca(); Frota.ruasMudaram(); Props.markDirty(); S.dirtyNet = true; S.dirtyCov = true; });
    Bus.on('building-added', (b) => { Captacao.marca(); S.dirtyNet = true; S.dirtyCov = true; Props.markDirty(); for (let a = 0; a < b.w; a++) for (let c = 0; c < b.d; c++) this.terrain.markTile(b.x + a, b.z + c); FX.cranesDirty = true; });
    Bus.on('building-removed', ({ b, reason }) => {
      Captacao.marca(); Frota.tira(b.id); S.dirtyNet = true; S.dirtyCov = true; Props.markDirty(); this.terrain.markTile(b.x, b.z); BRender.dirty = true; FX.cranesDirty = true;
      if (reason === 'demolida' && FX.group) FX.dust(b.wx, b.y, b.wz, Math.max(b.w, b.d));
    });
    Bus.on('building-done', () => { BRender.dirty = true; FX.cranesDirty = true; });
    Bus.on('stops-changed', () => Props.markDirty());
    Bus.on('maps-updated', () => { if (this.mapsN++ % 6 === 0) this.roads && Roads.dirtyChunks.size === 0 && this.refreshSidewalks(); });
    this.mapsN = 0;
    Bus.on('spend', ({ valor, motivo }) => addMoney(-valor, motivo || 'Obras'));
    requestAnimationFrame((t) => this.loop(t));
  },
  // monta a cena para a cidade atual (nova ou carregada)
  buildWorld() {
    const s = Config.s;
    Traffic.init(R.scene, s);
    Peds.init(R.scene, s);
    BRender.clear();
    this.terrain.buildAll();
    for (let c = 0; c < this.roads.meshes.length; c++) Roads.dirtyChunks.add(c);
    this.roads.update(999);
    Props.init(R.scene, s);
    Lavouras.init(R.scene);
    Rotas.init(R.scene);
    Captacao.init(R.scene);
    FX.init(R.scene, s);
    Incidents.clear();
    this.zoneDirty = true;
    Sim.init(s);
    BRender.update(R.camera.position, 0, true);
    Props.update(Cam.target, true);
    if (Config.s.clima !== 'auto') Weather.force(Config.s.clima);
    this.running = true;
  },
  refreshSidewalks() { for (let c = 0; c < this.roads.meshes.length; c++) Roads.dirtyChunks.add(c); },
  // aplica as configurações na hora (fromConfig = já foram salvas)
  applySettings(fromConfig = false) {
    const s = Config.s;
    // só refaz os gráficos quando algo de gráfico mudou (volume, indicadores e minimapa não pesam)
    const gk = ['renderScale', 'maxRes', 'shadows', 'textures', 'ao', 'reflections', 'water', 'lighting', 'aa', 'fog', 'motionBlur', 'dof'].map((k) => s[k]).join('|');
    if (gk !== this.gfxKey) { this.gfxKey = gk; applyGraphics(s); }
    BRender.settings = s; Traffic.settings = s; Peds.settings = s; Props.settings = s; Sim.settings = s; FX.settings = s;
    BRender.dirty = true; BRender.lastSort = -1; Props.markDirty();
    Audio.applyVolumes();
    Weather.force(s.clima);
    if (!fromConfig) saveConfig();
    Bus.emit('config', s);
  },
  updateZoneTex() {
    const tex = U.uZones.value, d = tex.image.data;
    for (let i = 0; i < GRID * GRID; i++) {
      const z = G.zone[i];
      const o = i * 4;
      if (!z) { d[o + 3] = 0; continue; }
      const [r, g, b] = hexToRgb(ZONES[z].cor);
      d[o] = r * 255; d[o + 1] = g * 255; d[o + 2] = b * 255;
      d[o + 3] = G.bld[i] >= 0 ? 0 : 200;
    }
    tex.needsUpdate = true;
    this.zoneDirty = false;
  },
  // o que existe em volta do ponto que a câmera olha (para os sons de ambiente)
  ambientAround(x, z) {
    const tx = Math.floor((x + HALF) / TILE), tz = Math.floor((z + HALF) / TILE);
    const R0 = 14;
    let n = 0, com = 0, obra = 0, ind = 0, wat = 0, tree = 0, bld = 0, road = 0;
    for (let b = -R0; b <= R0; b += 2) for (let a = -R0; a <= R0; a += 2) {
      const X = tx + a, Z = tz + b;
      if (X < 0 || Z < 0 || X >= GRID || Z >= GRID) continue;
      const i = idx(X, Z); n++;
      const w = 1 / (1 + (a * a + b * b) / 40);
      if (G.water[i]) wat += w;
      if (G.tree[i]) tree += w;
      if (G.road[i]) road += w;
      const id = G.bld[i];
      if (id >= 0) {
        const B = G.buildings.get(id);
        if (B) {
          bld += w;
          const m = MODEL_BY_ID(B.m);
          if (B.st === ST_OBRA) obra += w;
          else if (m.cat === 'com' || m.cat === 'corp') com += w;
          else if (m.cat === 'ind' || m.cat === 'util') ind += w;
        }
      }
    }
    const k = 1 / Math.max(1, n * 0.35);
    const c = (v) => Math.min(1, v * k * 2.2);
    const sea = G.scenario === 'litoral' && wat * k > 0.5;
    return { com: c(com), obra: Math.min(1, obra * k * 6), ind: c(ind), rio: sea ? 0 : c(wat), mar: sea ? c(wat) : 0, mata: c(tree * 0.6), green: Math.min(1, tree * k), urban: Math.min(1, (bld + road * 0.5) * k * 1.4) };
  },
  loop(t) {
    requestAnimationFrame((tt) => this.loop(tt));
    // limite de quadros por segundo (30/60/90/120/sem limite)
    const cap = FPS_CAPS[Config.s.fpsCap] ?? 60;
    if (cap > 0 && this.lastDraw && t - this.lastDraw < 1000 / cap - 1.5) return;
    this.lastDraw = t;
    const now = t / 1000;
    let dt = this.last ? now - this.last : 0.016;
    this.last = now;
    if (dt > 0.1) dt = 0.1;
    this.fpsAcc += dt; this.fpsN++;
    if (this.fpsAcc > 0.5) { this.fps = this.fpsN / this.fpsAcc; this.fpsAcc = 0; this.fpsN = 0; }
    updateCamera(dt);
    // plano de corte perto acompanha o zoom: mais precisão de profundidade (sem "chuvisco" nas janelas)
    // plano de corte perto: longe só quando a câmera está bem acima de tudo (prédio mais alto da cidade);
    // perto de prédios altos ou com a câmera baixa ele fica pequeno, senão o prédio aparece cortado
    if (!this._altT || now - this._altT > 1) { this._altT = now; let mx = 20; for (const b of G.buildings.values()) { const m = MODEL_BY_ID(b.m); if (m && m.height > mx) mx = m.height; } this._maxAlt = mx + 15; }
    const folga = R.camera.position.y - heightAt(R.camera.position.x, R.camera.position.z) - (this._maxAlt || 60);
    const nearP = Math.min(40, Math.max(0.5, Math.min(Cam.dist * 0.04, folga * 0.5)));
    if (Math.abs(R.camera.near - nearP) > nearP * 0.08) { R.camera.near = nearP; R.camera.updateProjectionMatrix(); }
    U.uTime.value = now;
    if (!this.running) {
      Weather.frame(dt);
      updateSky(G.minute || 600, Cam.target, G.region || 'sudeste', Weather, Cam.dist);
      render(); this.frames++; window.__frames = this.frames; return;
    }
    try {
      Sim.tick(dt);
    } catch (e) { console.error(e); }
    Weather.frame(dt);
    updateSky(G.minute + Sim.acc, Cam.target, G.region, Weather, Cam.dist);
    fitShadow(Cam.dist);
    this.roads.update(3);
    this.terrain.update(2);
    if (this.zoneDirty) this.updateZoneTex();
    BRender.update(R.camera.position, now);
    Criatto.noite();
    Props.update(Cam.target);
    Captacao.update();
    Props.frame();
    Lavouras.update(dt);
    Rotas.update(dt);
    Traffic.render(R.camera.position);
    Peds.render(R.camera.position);
    FX.update(dt, Cam.target, Sim.speed);
    if (FX.cranesDirty) { FX.cranesDirty = false; FX.updateCranes(); }
    Rain.update(dt, R.camera, Cam.target, Cam.dist, R.night, Config.s.weatherFx === 'baixa' ? 'baixa' : Config.s.weatherFx === 'media' ? 'media' : 'alta');
    R.flashLight.intensity = Math.max(0, R.flashLight.intensity - dt * 30);
    this.updateAudio(dt);
    for (const f of this.onFrame) f(dt, now);
    render();
    this.frames++;
    window.__frames = this.frames;
  },
  updateAudio(dt) {
    if (!Audio.ok) return;
    const tg = Cam.target;
    const h = Math.min(Cam.dist * 0.35, 120);
    _fwd.set(tg.x - R.camera.position.x, 0, tg.z - R.camera.position.z).normalize();
    Audio.updateListener({ x: tg.x, y: tg.y + h, z: tg.z }, _fwd);
    Audio.updateVehicles(Traffic.list, { x: tg.x, z: tg.z, h }, dt, Weather.rain);
    this.ambT -= dt;
    if (this.ambT <= 0 || !this.amb) { this.ambT = 0.5; this.amb = this.ambientAround(tg.x, tg.z); }
    const hour = (G.minute || 0) / 60;
    const a = this.amb;
    Audio.updateAmbient({
      day: R.day, rain: Weather.rain, near: a, zoom: Math.min(1, Math.max(0, (Cam.dist - 60) / 900)),
      green: a.green, urban: a.urban, hour, dawn: hour > 4.5 && hour < 6.8, wind: Weather.wind
    });
  },
  focus(x, z, dist) { centerOn(x, z, dist); },
  get pop() { return Pop.count; }
};
const _fwd = new THREE.Vector3();
export { THREE, idx };
