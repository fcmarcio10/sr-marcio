// Junta tudo: cena 3D, mapa, simulação e o laço principal do jogo.
import * as THREE from 'three';
import { GRID, ZONES, GRAPHICS_PRESETS } from './core/config.js';
import { G, idx } from './core/state.js';
import { Bus, hexToRgb } from './core/util.js';
import { initRenderer, updateSky, fitShadow, R, applyGraphics } from './engine/renderer.js';
import { initCamera, updateCamera, Cam, centerOn } from './engine/camera.js';
import { U } from './engine/materials.js';
import { TerrainRenderer } from './world/terrainmesh.js';
import { RoadRenderer } from './roads/roadmesh.js';
import { Roads } from './roads/roads.js';
import { BRender } from './buildings/buildings.js';
import { Props } from './env/props.js';
import { FX, Weather } from './env/fx.js';
import { Traffic } from './agents/traffic.js';
import { Peds } from './agents/peds.js';
import { Sim } from './sim/sim.js';
import { S } from './sim/services.js';
import { Incidents } from './sim/incidents.js';
import { Pop } from './sim/population.js';
import { addMoney } from './sim/economy.js';

export const Game = {
  settings: null, terrain: null, roads: null, running: false, last: 0, frames: 0, fps: 60, fpsAcc: 0, fpsN: 0,
  zoneDirty: true, onFrame: [], started: false,
  loadSettings() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem('brasil-city-graficos') || 'null'); } catch (_) { s = null; }
    const preset = (s && s.preset) || 'media';
    this.settings = Object.assign({ preset }, GRAPHICS_PRESETS[preset === 'personalizada' ? 'media' : preset], s || {});
    return this.settings;
  },
  saveSettings() { try { localStorage.setItem('brasil-city-graficos', JSON.stringify(this.settings)); } catch (_) { /* sem armazenamento */ } },
  initEngine() {
    if (this.started) return;
    this.started = true;
    this.loadSettings();
    initRenderer(document.getElementById('view'), this.settings);
    initCamera(R.camera, R.renderer.domElement);
    this.terrain = new TerrainRenderer(R.scene);
    this.roads = new RoadRenderer(R.scene);
    BRender.init(R.scene, this.settings);
    Bus.on('roads-changed', () => { Props.markDirty(); S.dirtyNet = true; S.dirtyCov = true; });
    Bus.on('building-added', (b) => { S.dirtyNet = true; S.dirtyCov = true; Props.markDirty(); this.terrain.markTile(b.x, b.z); FX.cranesDirty = true; });
    Bus.on('building-removed', ({ b }) => { S.dirtyNet = true; S.dirtyCov = true; Props.markDirty(); this.terrain.markTile(b.x, b.z); BRender.dirty = true; FX.cranesDirty = true; });
    Bus.on('building-done', () => { BRender.dirty = true; FX.cranesDirty = true; });
    Bus.on('stops-changed', () => Props.markDirty());
    Bus.on('maps-updated', () => { if (this.mapsN++ % 6 === 0) this.roads && Roads.dirtyChunks.size === 0 && this.refreshSidewalks(); });
    this.mapsN = 0;
    Bus.on('spend', ({ valor, motivo }) => addMoney(-valor, motivo || 'Obras'));
    requestAnimationFrame((t) => this.loop(t));
  },
  // monta a cena para a cidade atual (nova ou carregada)
  buildWorld() {
    // limpa o que havia
    Traffic.init(R.scene, this.settings);
    Peds.init(R.scene, this.settings);
    BRender.clear();
    this.terrain.buildAll();
    for (let c = 0; c < this.roads.meshes.length; c++) Roads.dirtyChunks.add(c);
    this.roads.update(999);
    Props.init(R.scene, this.settings);
    FX.init(R.scene, this.settings);
    Incidents.clear();
    this.zoneDirty = true;
    Sim.init(this.settings);
    BRender.update(R.camera.position, 0, true);
    Props.update(Cam.target, true);
    this.running = true;
  },
  refreshSidewalks() { for (let c = 0; c < this.roads.meshes.length; c++) Roads.dirtyChunks.add(c); },
  applySettings() {
    applyGraphics(this.settings);
    BRender.settings = this.settings; Traffic.settings = this.settings; Peds.settings = this.settings; Props.settings = this.settings; Sim.settings = this.settings; FX.settings = this.settings;
    BRender.dirty = true; Props.markDirty();
    this.saveSettings();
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
  loop(t) {
    requestAnimationFrame((tt) => this.loop(tt));
    const now = t / 1000;
    let dt = this.last ? now - this.last : 0.016;
    this.last = now;
    if (dt > 0.1) dt = 0.1;
    this.fpsAcc += dt; this.fpsN++;
    if (this.fpsAcc > 1) { this.fps = this.fpsN / this.fpsAcc; this.fpsAcc = 0; this.fpsN = 0; }
    updateCamera(dt);
    if (!this.running) { R.renderer.render(R.scene, R.camera); this.frames++; window.__frames = this.frames; return; }
    try {
      Sim.tick(dt);
    } catch (e) { console.error(e); }
    U.uTime.value = now;
    updateSky(G.minute + Sim.acc, Cam.target, G.region, Weather);
    fitShadow(Cam.dist);
    this.roads.update(3);
    this.terrain.update(2);
    if (this.zoneDirty) this.updateZoneTex();
    BRender.update(R.camera.position, now);
    Props.update(Cam.target);
    Props.frame();
    Traffic.render(R.camera.position);
    Peds.render(R.camera.position);
    FX.update(dt, Cam.target, Sim.speed);
    if (FX.cranesDirty) { FX.cranesDirty = false; FX.updateCranes(); }
    for (const f of this.onFrame) f(dt, now);
    R.renderer.render(R.scene, R.camera);
    this.frames++;
    window.__frames = this.frames;
  },
  focus(x, z, dist) { centerOn(x, z, dist); },
  get pop() { return Pop.count; }
};
export { THREE, idx };
