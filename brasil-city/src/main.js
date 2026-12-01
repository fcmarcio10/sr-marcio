// Ponto de entrada do Brasil City.
import { Game } from './game.js';
import { UI } from './ui/ui.js';
import { Menu } from './ui/menu.js';
import { G, resetState } from './core/state.js';
import { generateTerrain } from './world/terrain.js';
import { Pop } from './sim/population.js';
import { Cam } from './engine/camera.js';

Promise.resolve().then(() => {
  resetState({ region: 'sudeste', scenario: 'interior', mode: 'livre', seed: 2026 });
  generateTerrain();
  Pop.init(1024);
  Game.initEngine();
  // fundo do menu: o terreno girando devagar
  Game.terrain.buildAll();
  Game.roads.rebuildAll();
  Cam.goal.dist = 900; Cam.goal.pitch = 0.55;
  Game.onFrame.length = 0;
  UI.init(Game);
  Menu.init(Game, UI);
  let spin = true;
  const spinFn = () => { if (!Game.running && spin) { Cam.goal.yaw += 0.0007; requestAnimationFrame(spinFn); } else spin = false; };
  requestAnimationFrame(spinFn);
});

// para testes automatizados
window.__bc = { Game, UI, Menu, G };
import * as roads from './roads/roads.js';
import * as bld from './buildings/buildings.js';
import * as cat from './buildings/catalog.js';
import * as growth from './sim/growth.js';
import { Sim } from './sim/sim.js';
import { S } from './sim/services.js';
import { Econ } from './sim/economy.js';
import { Traffic, Inter } from './agents/traffic.js';
import { Peds } from './agents/peds.js';
import { Transit } from './agents/transit.js';
import { Incidents } from './sim/incidents.js';
import { Trips } from './sim/trips.js';
import { Tools } from './ui/tools.js';
import { Storage } from './save/storage.js';
import { Net } from './roads/pathfinding.js';
import { updateSignals } from './agents/traffic.js';
window.__updSig = updateSignals;
Object.assign(window.__bc, { roads, bld, cat, growth, Sim, S, Econ, Traffic, Inter, Peds, Transit, Incidents, Trips, Tools, Storage, Pop, Net });
import { R } from './engine/renderer.js';
import * as THREE from 'three';
window.__bc.R = R;
import { Rec, RES } from './sim/recursos.js';
import { Lavouras } from './env/lavouras.js';
import * as servicos from './sim/services.js';
import { buildWalk } from './agents/peds.js';
import { findPath } from './roads/pathfinding.js';
import { Mob } from './sim/mobilidade.js';
import { Rotas } from './env/rotas.js';
import { Windows } from './ui/panels.js';
window.__bc.updateSignals = updateSignals; window.__bc.Mob = Mob; window.__bc.Rotas = Rotas; window.__bc.Windows = Windows;
Object.assign(window.__bc, { Rec, RES, Lavouras, servicos, buildWalk, findPath });
// posição na tela de um lote (para testes com o mouse)
window.__bc.screenOf = (x, z) => { const v = new THREE.Vector3((x + 0.5) * 14 - 896, 0, (z + 0.5) * 14 - 896); v.y = window.__bc.roadH ? window.__bc.roadH(v.x, v.z) : 0; v.project(R.camera); return [(v.x + 1) / 2 * window.innerWidth, (1 - v.y) / 2 * window.innerHeight]; };
import { roadSurfaceH } from './roads/roadmesh.js';
window.__bc.roadH = roadSurfaceH;
import { Weather } from './env/weather.js';
import { Rain } from './env/rain.js';
import { Audio } from './audio/audio.js';
import { Config, saveConfig, applyPreset, resetConfig } from './core/settings.js';
import { FX } from './env/fx.js';
import { Cam as Cam2 } from './engine/camera.js';
Object.assign(window.__bc, { Weather, Rain, Audio, Config, saveConfig, applyPreset, resetConfig, FX, Cam: Cam2 });
import { Luzes } from './env/luzes.js';
import { Props } from './env/props.js';
import { U as UNI } from './engine/materials.js';
Object.assign(window.__bc, { Luzes, Props, U: UNI });
