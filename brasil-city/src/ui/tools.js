// Ferramentas: arrastar ruas, pintar zonas, colocar construções, demolir, mão única, semáforos,
// pontos e linhas de ônibus, árvores, terraplenagem e inspeção (clique para ver informações).
import * as THREE from 'three';
import { GRID, TILE, ROAD_TYPES, ZONES, DX, DZ } from '../core/config.js';
import { G, idx, inb, cx, cz, toTile, tileH, heightAt, isUnlocked, updateWaterTile } from '../core/state.js';
import { Bus, fmtMoney } from '../core/util.js';
import { pickGround, getRay, Cam } from '../engine/camera.js';
import { R } from '../engine/renderer.js';
import { U, makeBuildingMaterial } from '../engine/materials.js';
import { lPath, evaluateRoad, buildRoad, removeRoad, isIntersection, ctrlMode, F_CTRL, F_B7, F_BUMP, F_ONEWAY, oneWay, markDirty, Roads, isBridge } from '../roads/roads.js';
import { roadSurfaceH } from '../roads/roadmesh.js';
import { canPlace, placeBuilding, removeBuilding, footprint, BRender, buildingAt } from '../buildings/buildings.js';
import { buildModelGeometry } from '../buildings/procgen.js';
import { setZone, canZone } from '../sim/growth.js';
import { Pop } from '../sim/population.js';
import { addMoney, canAfford } from '../sim/economy.js';
import { Transit } from '../agents/transit.js';
import { Traffic } from '../agents/traffic.js';
import { Peds } from '../agents/peds.js';
import { Objectives } from '../sim/objectives.js';
import { terraform } from '../world/terrain.js';
import { S } from '../sim/services.js';
import { Props } from '../env/props.js';

const FACE_ROT = [Math.PI, Math.PI / 2, 0, -Math.PI / 2];

export const Tools = {
  tool: null, down: null, hover: null, ghost: null, ghostKey: '', face: undefined, preview: null, lineStops: [], lineObj: null,
  game: null, ui: null, dom: null,
  init(game, ui) {
    this.game = game; this.ui = ui;
    const dom = R.renderer.domElement;
    this.dom = dom;
    Cam.canTouchPan = () => !this.tool;
    // marcador de lotes (prévia de ruas e linhas)
    const g = new THREE.BoxGeometry(TILE * 0.96, 0.5, TILE * 0.96);
    const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.38, depthWrite: false });
    this.preview = new THREE.InstancedMesh(g, m, 600);
    this.preview.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(600 * 3), 3);
    this.preview.count = 0; this.preview.frustumCulled = false; this.preview.renderOrder = 8;
    R.scene.add(this.preview);
    this.ghostMat = makeBuildingMaterial();
    this.ghostMat.transparent = true; this.ghostMat.opacity = 0.72;
    dom.addEventListener('pointerdown', (e) => this.onDown(e));
    dom.addEventListener('pointermove', (e) => this.onMove(e));
    window.addEventListener('pointerup', (e) => this.onUp(e));
    dom.addEventListener('pointerleave', () => { this.ui.tip(null); U.uHover.value.set(-1, -1, -1, -1); });
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
      if (e.code === 'Escape') { if (this.tool) { this.set(null); e.stopPropagation(); } }
      if (e.code === 'KeyT' && this.ghost) { this.rotate(); }
      if (e.code === 'Enter' && this.tool && this.tool.tipo === 'line') this.finishLine();
    });
  },
  set(tool) {
    if (this.tool && this.tool.tipo === 'line') this.clearLine();
    this.tool = tool; this.down = null; this.face = undefined;
    this.preview.count = 0;
    if (this.ghost) { R.scene.remove(this.ghost); this.ghost = null; this.ghostKey = ''; }
    U.uGridOn.value = tool ? 1 : 0;
    U.uZoneOn.value = tool && (tool.tipo === 'zone' || tool.tipo === 'dezone') ? 0.75 : 0.28;
    U.uHover.value.set(-1, -1, -1, -1);
    this.ui.tip(null);
    this.ui.toolChanged(tool);
  },
  rotate() {
    const fs = [2, 1, 0, 3];
    const cur = this.face === undefined ? 2 : this.face;
    this.face = fs[(fs.indexOf(cur) + 1) % 4];
    this.onMove(this.lastEv || { clientX: 0, clientY: 0 });
  },
  tileFromEvent(e) {
    const p = pickGround(e.clientX, e.clientY);
    if (!p) return null;
    const x = toTile(p.x), z = toTile(p.z);
    if (!inb(x, z)) return null;
    return { x, z, p };
  },
  onDown(e) {
    if (e.button !== 0 || Cam.touchBusy) return;
    const t = this.tileFromEvent(e);
    if (!t) return;
    if (!this.tool) { this.inspect(e, t); return; }
    this.down = t;
    if (this.tool.tipo === 'terra') { this.terraTarget = tileH(t.x, t.z); this.terraLast = null; this.applyTerra(t); }
    this.onMove(e);
  },
  onMove(e) {
    this.lastEv = e;
    if (!this.tool || Cam.dragging) return;
    const t = this.tileFromEvent(e);
    if (!t) { this.ui.tip(null); return; }
    this.hover = t;
    const tool = this.tool;
    const ty = tool.tipo;
    let tipHtml = '';
    if (ty === 'road' || ty === 'power' || ty === 'oneway' || ty === 'rmroad') {
      const a = this.down || t;
      const pts = lPath(a.x, a.z, t.x, t.z);
      if (ty === 'road') {
        const ev = evaluateRoad(pts, tool.road);
        const badSet = new Set(ev.bad.map(([x, z]) => idx(x, z)));
        this.showPath(pts, (i) => badSet.has(i) ? 0xff4040 : ev.bridges.has(i) ? 0x40a0ff : 0x40e080);
        const pontes = ev.bridges.size ? ` · ${ev.bridges.size} de ponte` : '';
        tipHtml = `<b>${ROAD_TYPES[tool.road].nome}</b><br>${pts.length} lotes${pontes} · ${fmtMoney(ev.cost)}` + (ev.bad.length ? `<br><span class="bad">${ev.bad[0][2]}</span>` : '') + (!canAfford(ev.cost) ? '<br><span class="bad">Dinheiro insuficiente</span>' : '');
      } else if (ty === 'power') {
        const cost = pts.filter(([x, z]) => this.powerOk(x, z)).length * 60;
        this.showPath(pts, (i) => this.powerOk(i % GRID, (i / GRID) | 0) ? 0xf0c040 : (G.road[i] ? 0x8090a0 : 0xff4040));
        tipHtml = `<b>Linha de energia</b><br>${fmtMoney(cost)}`;
      } else if (ty === 'oneway') {
        this.showPath(pts, (i) => G.road[i] && !isIntersection(i) ? 0x40c0ff : 0x777777);
        tipHtml = this.down ? '<b>Mão única</b> no sentido do arraste' : '<b>Mão única</b><br>Arraste no sentido do trânsito. Clique numa via de mão única para desfazer.';
      } else {
        this.showPath(pts, (i) => G.road[i] ? 0xff5050 : 0x777777);
        tipHtml = '<b>Remover via</b>';
      }
    } else if (ty === 'zone' || ty === 'dezone' || ty === 'demolish' || ty === 'tree' || ty === 'rmtree') {
      const a = this.down || t;
      const x0 = Math.min(a.x, t.x), x1 = Math.max(a.x, t.x), z0 = Math.min(a.z, t.z), z1 = Math.max(a.z, t.z);
      U.uHover.value.set(x0, z0, x1, z1);
      const col = ty === 'zone' ? ZONES[tool.zone].cor : ty === 'tree' ? '#40c060' : ty === 'dezone' ? '#888888' : '#ff4040';
      U.uHoverColor.value.set(col);
      if (ty === 'zone') {
        const lock = Objectives.zoneLocked(tool.zone);
        tipHtml = `<b>${ZONES[tool.zone].nome}</b><br>${(x1 - x0 + 1) * (z1 - z0 + 1)} lotes` + (lock ? `<br><span class="bad">${lock}</span>` : '');
      } else if (ty === 'demolish') {
        const n = this.countBuildings(x0, z0, x1, z1);
        tipHtml = `<b>${tool.nome}</b><br>${n} construções · ${fmtMoney(n * 500)}`;
      } else if (ty === 'tree') tipHtml = `<b>Plantar árvores</b><br>${fmtMoney(this.countFree(x0, z0, x1, z1) * 30)}`;
      else tipHtml = `<b>${tool.nome}</b>`;
    } else if (ty === 'place') {
      const m = tool.model;
      let res = canPlace(m, t.x, t.z, { face: this.face });
      if (!res.ok && this.face === undefined) res = canPlace(m, t.x, t.z);
      const face = res.ok ? res.face : (this.face ?? 2);
      this.showGhost(m, t.x, t.z, face, res.ok);
      const req = Objectives.popReq(m);
      const unique = m.svc.unico && [...G.buildings.values()].some((b) => b.m === m.id);
      tipHtml = `<b>${m.nome}</b><br>${fmtMoney(m.custo)} · ${fmtMoney(m.manut)}/dia` + (!res.ok ? `<br><span class="bad">${res.motivo}</span>` : '') + (req > Pop.count ? `<br><span class="bad">Precisa de ${req.toLocaleString('pt-BR')} habitantes</span>` : '') + (unique ? '<br><span class="bad">A cidade só pode ter uma</span>' : '') + (!canAfford(m.custo) ? '<br><span class="bad">Dinheiro insuficiente</span>' : '') + '<br><span class="muted">T: girar</span>';
    } else if (ty === 'stop' || ty === 'bump' || ty === 'ctrl') {
      const i = idx(t.x, t.z);
      U.uHover.value.set(t.x, t.z, t.x, t.z);
      U.uHoverColor.value.set(G.road[i] ? '#40c0ff' : '#ff4040');
      if (ty === 'ctrl') tipHtml = isIntersection(i) ? `<b>Cruzamento</b><br>Atual: ${ctrlName(i)}<br>Clique para trocar` : 'Escolha um cruzamento';
      else if (ty === 'stop') tipHtml = G.stops.has(i) ? '<b>Remover ponto</b>' : (G.road[i] && G.road[i] !== 5 ? '<b>Ponto de ônibus</b><br>R$ 2.500' : '<span class="bad">Escolha uma rua (não pode na rodovia)</span>');
      else tipHtml = G.road[i] ? (G.roadFlags[i] & F_BUMP ? '<b>Remover lombada</b>' : '<b>Lombada</b> · R$ 300') : 'Escolha uma via';
    } else if (ty === 'line') {
      const i = idx(t.x, t.z);
      U.uHover.value.set(t.x, t.z, t.x, t.z);
      U.uHoverColor.value.set(G.stops.has(i) ? '#40e080' : '#888888');
      tipHtml = `<b>Nova linha</b> · ${this.lineStops.length} pontos<br>${G.stops.has(i) ? 'Clique para incluir este ponto' : 'Clique nos pontos de ônibus'}<br><span class="muted">Enter: concluir · Esc: cancelar</span>`;
    } else if (ty === 'terra') {
      U.uHover.value.set(t.x, t.z, t.x, t.z);
      U.uHoverColor.value.set('#c0a060');
      tipHtml = `<b>${tool.nome}</b><br>Altura: ${tileH(t.x, t.z).toFixed(1).replace('.', ',')} m`;
      if (this.down) this.applyTerra(t);
    }
    this.ui.tip(tipHtml, e.clientX, e.clientY);
  },
  onUp(e) {
    if (e.button !== 0 || !this.down || !this.tool) { this.down = null; return; }
    const a = this.down; this.down = null;
    const t = this.tileFromEvent(e) || this.hover;
    if (!t) return;
    const tool = this.tool, ty = tool.tipo;
    if (ty === 'road') {
      const pts = lPath(a.x, a.z, t.x, t.z);
      const ev = evaluateRoad(pts, tool.road);
      if (ev.bad.length) { this.ui.notice(ev.bad[0][2], 'aviso'); }
      else if (!canAfford(ev.cost)) this.ui.notice('Dinheiro insuficiente para esta via.', 'ruim');
      else if (ev.okTiles.length) {
        buildRoad(pts, tool.road, ev);
        addMoney(-ev.cost, 'Construção de vias');
        for (const i of ev.okTiles) { const id = G.bld[i]; void id; }
        this.game.zoneDirty = true;
      }
      this.preview.count = 0;
    } else if (ty === 'power') {
      const pts = lPath(a.x, a.z, t.x, t.z).filter(([x, z]) => this.powerOk(x, z));
      const cost = pts.length * 60;
      if (!canAfford(cost)) this.ui.notice('Dinheiro insuficiente.', 'ruim');
      else { for (const [x, z] of pts) { G.misc[idx(x, z)] = 1; G.tree[idx(x, z)] = 0; G.zone[idx(x, z)] = 0; } addMoney(-cost, 'Energia (linhas)'); S.dirtyNet = true; this.game.zoneDirty = true; Bus.emit('roads-changed'); }
      this.preview.count = 0;
    } else if (ty === 'oneway') {
      const pts = lPath(a.x, a.z, t.x, t.z);
      if (pts.length === 1) {
        const i = idx(t.x, t.z);
        if (G.road[i] && oneWay(i)) { G.roadFlags[i] &= ~F_ONEWAY; markDirty(i); Roads.version++; Bus.emit('roads-changed'); }
      } else {
        for (let k = 0; k < pts.length; k++) {
          const [x, z] = pts[k]; const i = idx(x, z);
          if (!G.road[i] || isIntersection(i)) continue;
          const nx = k < pts.length - 1 ? pts[k + 1] : null, px = k > 0 ? pts[k - 1] : null;
          let d;
          if (nx) d = nx[0] > x ? 1 : nx[0] < x ? 3 : nx[1] > z ? 2 : 0;
          else d = x > px[0] ? 1 : x < px[0] ? 3 : z > px[1] ? 2 : 0;
          G.roadFlags[i] = (G.roadFlags[i] & ~F_ONEWAY) | (d + 1);
          markDirty(i);
        }
        Roads.version++; Bus.emit('roads-changed');
        this.ui.notice('Mão única criada. Os carros vão recalcular as rotas.', 'info');
      }
      this.preview.count = 0;
    } else if (ty === 'rmroad') {
      for (const [x, z] of lPath(a.x, a.z, t.x, t.z)) removeRoad(idx(x, z));
      this.preview.count = 0;
    } else if (ty === 'zone' || ty === 'dezone') {
      if (ty === 'zone') { const lock = Objectives.zoneLocked(tool.zone); if (lock) { this.ui.notice(lock, 'aviso'); U.uHover.value.set(-1, -1, -1, -1); return; } }
      const x0 = Math.min(a.x, t.x), x1 = Math.max(a.x, t.x), z0 = Math.min(a.z, t.z), z1 = Math.max(a.z, t.z);
      let n = 0;
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (setZone(x, z, ty === 'zone' ? tool.zone : 0)) n++;
      if (n) { this.game.zoneDirty = true; Bus.emit('zones-changed'); }
      U.uHover.value.set(-1, -1, -1, -1);
    } else if (ty === 'demolish') {
      const x0 = Math.min(a.x, t.x), x1 = Math.max(a.x, t.x), z0 = Math.min(a.z, t.z), z1 = Math.max(a.z, t.z);
      this.demolishRect(x0, z0, x1, z1, tool.soPredios);
      U.uHover.value.set(-1, -1, -1, -1);
    } else if (ty === 'tree' || ty === 'rmtree') {
      const x0 = Math.min(a.x, t.x), x1 = Math.max(a.x, t.x), z0 = Math.min(a.z, t.z), z1 = Math.max(a.z, t.z);
      let n = 0;
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        const i = idx(x, z);
        if (ty === 'tree') { if (!G.road[i] && G.bld[i] < 0 && !G.water[i] && !G.tree[i] && isUnlocked(x, z) && G.misc[i] !== 1) { G.tree[i] = 1 + ((x * 7 + z * 13) % 6); n++; } }
        else if (G.tree[i] && G.misc[i] !== 2) { G.tree[i] = 0; n++; }
      }
      const cost = n * (ty === 'tree' ? 30 : 10);
      if (n) { addMoney(-cost, 'Paisagismo'); Props.markDirty(); Bus.emit('trees-changed'); }
      U.uHover.value.set(-1, -1, -1, -1);
    } else if (ty === 'place') {
      const m = tool.model;
      let res = canPlace(m, t.x, t.z, { face: this.face });
      if (!res.ok && this.face === undefined) res = canPlace(m, t.x, t.z);
      const req = Objectives.popReq(m);
      if (req > Pop.count) this.ui.notice(`${m.nome} precisa de ${req.toLocaleString('pt-BR')} habitantes.`, 'aviso');
      else if (m.svc.unico && [...G.buildings.values()].some((b) => b.m === m.id)) this.ui.notice('A cidade só pode ter uma ' + m.nome.toLowerCase() + '.', 'aviso');
      else if (!res.ok) this.ui.notice(res.motivo, 'aviso');
      else if (!canAfford(m.custo)) this.ui.notice('Dinheiro insuficiente.', 'ruim');
      else {
        const [tw, td] = footprint(m, res.face);
        for (let q = 0; q < tw; q++) for (let r = 0; r < td; r++) G.zone[idx(t.x + q, t.z + r)] = 0;
        const b = placeBuilding(m, t.x, t.z, res.face, { pronto: m.cat === 'lazer' });
        if (m.cat !== 'lazer') b.prog = 0.05;
        addMoney(-m.custo, 'Construção: ' + (m.svc.grupo || 'serviços'));
        this.game.zoneDirty = true;
      }
    } else if (ty === 'stop') {
      const i = idx(t.x, t.z);
      if (G.stops.has(i)) Transit.removeStop(i);
      else if (!G.road[i] || G.road[i] === 5) this.ui.notice('O ponto precisa ficar numa rua ou avenida (não na rodovia).', 'aviso');
      else if (!canAfford(2500)) this.ui.notice('Dinheiro insuficiente.', 'ruim');
      else { Transit.addStop(i); addMoney(-2500, 'Transporte'); }
    } else if (ty === 'bump') {
      const i = idx(t.x, t.z);
      if (G.road[i] && !isIntersection(i) && !isBridge(i)) {
        if (G.roadFlags[i] & F_BUMP) G.roadFlags[i] &= ~F_BUMP;
        else if (canAfford(300)) { G.roadFlags[i] |= F_BUMP; addMoney(-300, 'Construção de vias'); }
        markDirty(i);
      }
    } else if (ty === 'ctrl') {
      const i = idx(t.x, t.z);
      if (isIntersection(i)) {
        // automático -> semáforo -> semáforo inteligente -> PARE -> rotatória -> automático
        const mode = ctrlMode(i), smart = (G.roadFlags[i] & F_B7) !== 0;
        let nm, ns = false;
        if (mode === 0) nm = 1; else if (mode === 1 && !smart) { nm = 1; ns = true; } else if (mode === 1) nm = 2; else if (mode === 2) nm = 3; else nm = 0;
        G.roadFlags[i] = (G.roadFlags[i] & ~(F_CTRL | F_B7)) | (nm << 4) | (ns ? F_B7 : 0);
        markDirty(i); Roads.version++; Bus.emit('roads-changed');
        this.ui.notice('Cruzamento: ' + ctrlName(i), 'info');
      }
    } else if (ty === 'line') {
      const i = idx(t.x, t.z);
      if (G.stops.has(i)) {
        if (this.lineStops.length > 1 && i === this.lineStops[0]) this.finishLine();
        else if (!this.lineStops.includes(i)) { this.lineStops.push(i); this.drawLine(); }
      }
    }
  },
  powerOk(x, z) { const i = idx(x, z); return inb(x, z) && !G.road[i] && G.bld[i] < 0 && !G.water[i] && G.misc[i] !== 1 && isUnlocked(x, z); },
  countBuildings(x0, z0, x1, z1) { const s = new Set(); for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const id = G.bld[idx(x, z)]; if (id >= 0) s.add(id); } return s.size; },
  countFree(x0, z0, x1, z1) { let n = 0; for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const i = idx(x, z); if (!G.road[i] && G.bld[i] < 0 && !G.tree[i] && !G.water[i]) n++; } return n; },
  demolishRect(x0, z0, x1, z1, soPredios) {
    const ids = new Set();
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const id = G.bld[idx(x, z)]; if (id >= 0) ids.add(id); }
    let moved = 0, left = 0;
    const cost = ids.size * 500;
    if (!canAfford(cost)) { this.ui.notice('Dinheiro insuficiente para demolir.', 'ruim'); return; }
    for (const id of ids) {
      const b = G.buildings.get(id);
      const r = Pop.evict(b, true); moved += r.moved; left += r.left;
      removeBuilding(id);
    }
    if (cost) addMoney(-cost, 'Demolição');
    if (!soPredios) {
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        const i = idx(x, z);
        if (G.stops.has(i)) Transit.removeStop(i);
        if (G.road[i] && !G.highwayTiles?.includes(i)) removeRoad(i);
        else if (G.road[i] && G.highwayTiles?.includes(i) && G.road[i] === 5) { /* a rodovia federal não pode ser removida */ }
        if (G.misc[i] === 1) { G.misc[i] = 0; S.dirtyNet = true; }
        if (G.tree[i] && G.misc[i] !== 2) G.tree[i] = 0;
      }
      Bus.emit('roads-changed');
    }
    if (ids.size) this.ui.notice(`${ids.size} construções demolidas.${moved ? ' ' + moved + ' pessoas mudaram de casa.' : ''}${left ? ' ' + left + ' saíram da cidade.' : ''}`, 'info');
    this.game.zoneDirty = true;
  },
  applyTerra(t) {
    const k = t.x + ',' + t.z;
    if (this.terraLast === k && this.tool.modo !== 'plano') return;
    this.terraLast = k;
    const i = idx(t.x, t.z);
    if (G.road[i] || G.bld[i] >= 0 || !isUnlocked(t.x, t.z)) return;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (inb(t.x + a, t.z + b) && (G.road[idx(t.x + a, t.z + b)] || G.bld[idx(t.x + a, t.z + b)] >= 0) && (a || b)) { /* vizinhos com obra: suaviza menos */ }
    if (!canAfford(this.tool.preco)) return;
    const ch = terraform(t.x, t.z, this.tool.modo, this.terraTarget);
    if (ch > 0.01) {
      addMoney(-this.tool.preco, 'Terraplenagem');
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (inb(t.x + a, t.z + b)) { updateWaterTile(t.x + a, t.z + b); markDirty(idx(t.x + a, t.z + b)); }
      this.game.terrain.markTile(t.x, t.z);
      Roads.version++;
      Props.markDirty();
    }
  },
  showPath(pts, colorFn) {
    const m = this.preview;
    let k = 0;
    for (const [x, z] of pts) {
      if (k >= 600) break;
      const i = idx(x, z);
      const y = Math.max(roadSurfaceH(cx(x), cz(z)), 0.3) + 0.4;
      _o.position.set(cx(x), y, cz(z)); _o.rotation.set(0, 0, 0); _o.scale.set(1, 1, 1); _o.updateMatrix();
      m.setMatrixAt(k, _o.matrix);
      _c.setHex(colorFn(i)); m.setColorAt(k, _c);
      k++;
    }
    m.count = k; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
  },
  showGhost(m, x, z, face, ok) {
    const key = m.id + ':' + face;
    if (this.ghostKey !== m.id + '') {
      if (this.ghost) R.scene.remove(this.ghost);
      const geo = buildModelGeometry(m, 0, G.region);
      this.ghost = new THREE.Mesh(geo, this.ghostMat);
      this.ghost.renderOrder = 9;
      R.scene.add(this.ghost);
      this.ghostKey = m.id + '';
    }
    void key;
    const [tw, td] = footprint(m, face);
    let h = -1e9;
    for (let a = 0; a < tw; a++) for (let b = 0; b < td; b++) if (inb(x + a, z + b)) h = Math.max(h, tileH(x + a, z + b));
    this.ghost.position.set(cx(x) + (tw - 1) * TILE / 2, Math.max(h, 0.2) + 0.05, cz(z) + (td - 1) * TILE / 2);
    this.ghost.rotation.y = FACE_ROT[face];
    this.ghostMat.emissive = this.ghostMat.emissive || new THREE.Color();
    this.ghostMat.emissive.setHex(ok ? 0x0a4a20 : 0x6a0a0a);
    U.uHover.value.set(x, z, x + tw - 1, z + td - 1);
    U.uHoverColor.value.set(ok ? '#40e080' : '#ff4040');
  },
  // ----- linhas de ônibus -----
  drawLine() {
    if (this.lineObj) { R.scene.remove(this.lineObj); this.lineObj.geometry.dispose(); }
    const pts = this.lineStops.map((i) => new THREE.Vector3(cx(i % GRID), roadSurfaceH(cx(i % GRID), cz((i / GRID) | 0)) + 3, cz((i / GRID) | 0)));
    if (pts.length < 2) return;
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    this.lineObj = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xffd040 }));
    R.scene.add(this.lineObj);
  },
  clearLine() {
    this.lineStops = [];
    if (this.lineObj) { R.scene.remove(this.lineObj); this.lineObj.geometry.dispose(); this.lineObj = null; }
  },
  finishLine() {
    if (this.lineStops.length < 2) { this.ui.notice('Uma linha precisa de pelo menos 2 pontos.', 'aviso'); return; }
    const l = Transit.createLine(this.lineStops);
    this.ui.notice(`${l.nome} criada com ${l.stops.length} pontos e ${l.buses} ônibus.`, 'bom');
    this.clearLine();
    this.set(null);
    this.ui.openWindow('transporte');
  },
  // ----- inspeção -----
  inspect(e, t) {
    const ray = getRay(e.clientX, e.clientY);
    // veículos e pedestres perto do ponto clicado
    let best = null, bd = 4;
    for (const v of Traffic.list) { const d = Math.hypot(v.x - t.p.x, v.z - t.p.z); if (d < bd) { bd = d; best = { v }; } }
    for (const p of Peds.list) { const d = Math.hypot(p.x - t.p.x, p.z - t.p.z); if (d < Math.min(bd, 2.2)) { bd = d; best = { p }; } }
    const hit = BRender.pick(ray);
    if (hit && hit.b && (!best || hit.dist < ray.ray.origin.distanceTo(t.p) - 2)) { this.ui.info.building(hit.b); return; }
    if (best) { this.ui.info.agent(best); return; }
    const b = buildingAt(t.x, t.z);
    if (b) { this.ui.info.building(b); return; }
    const i = idx(t.x, t.z);
    if (G.road[i]) { this.ui.info.road(i); return; }
    this.ui.info.tile(t.x, t.z);
  }
};
function ctrlName(i) {
  const m = ctrlMode(i), smart = (G.roadFlags[i] & F_B7) !== 0;
  return ['Automático', smart ? 'Semáforo inteligente' : 'Semáforo temporizado', 'PARE (preferencial)', 'Rotatória'][m];
}
const _o = new THREE.Object3D(), _c = new THREE.Color();
export { ctrlName, heightAt, DX, DZ, canZone };
