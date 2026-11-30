import * as THREE from 'three';
import { resetState, G, idx } from '../src/core/state.js';
import { GRAPHICS_PRESETS } from '../src/core/config.js';
import { generateTerrain } from '../src/world/terrain.js';
import { TerrainRenderer } from '../src/world/terrainmesh.js';
import { initRenderer, updateSky, R } from '../src/engine/renderer.js';
import { initCamera, updateCamera, Cam } from '../src/engine/camera.js';
import { RoadRenderer } from '../src/roads/roadmesh.js';
import { lPath, evaluateRoad, buildRoad } from '../src/roads/roads.js';
import { MODELS } from '../src/buildings/catalog.js';
import { BRender, canPlace, placeBuilding } from '../src/buildings/buildings.js';
import { U } from '../src/engine/materials.js';
const params = new URLSearchParams(location.search);
resetState({ region: params.get('r') || 'sudeste', scenario: params.get('s') || 'interior', mode: 'livre', seed: 1234 });
generateTerrain();
const set = GRAPHICS_PRESETS.media;
initRenderer(document.getElementById('c'), set);
initCamera(R.camera, R.renderer.domElement);
const tr = new TerrainRenderer(R.scene); tr.buildAll();
const rr = new RoadRenderer(R.scene);
const road = (x0,z0,x1,z1,t)=>{ const p=lPath(x0,z0,x1,z1); const ev=evaluateRoad(p,t); buildRoad(p,t,ev); return ev; };
const c=64;
for (let k=0;k<5;k++) road(c-20, c-20+k*6, c+10, c-20+k*6, k==2?3:1);
for (let k=0;k<6;k++) road(c-20+k*6, c-20, c-20+k*6, c+10, k==3?4:2);
road(c+10,c-20,c+10,c+10,3);
rr.rebuildAll();
BRender.init(R.scene, set);
let mi=0, placed=0;
const list = MODELS.filter(m=>m.w*m.d<=6);
for (let z=c-22; z<c+12; z++) for (let x=c-22; x<c+12; x++) {
  if (G.road[idx(x,z)] || G.bld[idx(x,z)]>=0) continue;
  for (let t=0;t<list.length;t++){ const m=list[(mi+t)%list.length]; const r=canPlace(m,x,z); if(r.ok){ const b=placeBuilding(m,x,z,r.face,{pronto:true}); b.pw=true; mi=(mi+t+1)%list.length; placed++; break; } }
}
window.__placed=placed;
Cam.goal.x = (c-64)*14-50; Cam.goal.z=(c-64)*14-60; Cam.goal.dist=+params.get('d')||260; Cam.goal.pitch=+params.get('p')||0.75; Cam.goal.yaw=+params.get('y')||0.6;
const minute = +(params.get('t')||600);
let last=performance.now();
function loop(){ const now=performance.now(); const dt=Math.min(0.05,(now-last)/1000); last=now;
  updateCamera(dt); updateSky(minute, Cam.target, G.region, {rain:0}); U.uTime.value=now/1000;
  BRender.update(R.camera.position, now/1000);
  R.renderer.render(R.scene,R.camera); window.__frames=(window.__frames||0)+1; requestAnimationFrame(loop);}
loop();
