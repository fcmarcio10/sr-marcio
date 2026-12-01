// Câmera de construtor de cidades: arrastar, girar, inclinar, aproximar e vista de cima.
import * as THREE from 'three';
import { HALF, WORLD } from '../core/config.js';
import { heightAt } from '../core/state.js';
import { clamp, lerp } from '../core/util.js';

export const Cam = {
  target: new THREE.Vector3(0, 0, 0),
  dist: 420, yaw: Math.PI * 0.25, pitch: 0.95,
  goal: { dist: 420, yaw: Math.PI * 0.25, pitch: 0.95, x: 0, z: 0 },
  top: false, keys: {}, dragging: null, camera: null, dom: null,
  minDist: 7, maxDist: 2200, onFrame: null
};

export function initCamera(camera, dom) {
  Cam.camera = camera; Cam.dom = dom;
  dom.addEventListener('contextmenu', (e) => e.preventDefault());
  // toque: um dedo arrasta o mapa (sem ferramenta), dois dedos aproximam e giram
  const touches = new Map();
  let pinch = null;
  dom.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') {
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size === 2) { const [a, b] = [...touches.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), ang: Math.atan2(b.y - a.y, b.x - a.x), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; Cam.touchBusy = true; }
      else if (touches.size === 1 && (!Cam.canTouchPan || Cam.canTouchPan())) { Cam.dragging = { b: 1, x: e.clientX, y: e.clientY, touch: true }; }
      return;
    }
    if (e.button === 2 || e.button === 1) {
      Cam.dragging = { b: e.button, x: e.clientX, y: e.clientY, shift: e.shiftKey };
      dom.setPointerCapture(e.pointerId);
    }
  });
  dom.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' && touches.has(e.pointerId)) {
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size === 2 && pinch) {
        const [a, b] = [...touches.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y), ang = Math.atan2(b.y - a.y, b.x - a.x), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        Cam.goal.dist = clamp(Cam.goal.dist * pinch.d / Math.max(10, d), Cam.minDist, Cam.maxDist);
        Cam.goal.yaw += (ang - pinch.ang);
        pan(-(mx - pinch.mx), -(my - pinch.my), 1);
        pinch = { d, ang, mx, my };
        return;
      }
    }
    const d = Cam.dragging; if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    d.x = e.clientX; d.y = e.clientY;
    if (d.b === 2 && !d.shift) {
      Cam.goal.yaw -= dx * 0.006;
      if (!Cam.top) Cam.goal.pitch = clamp(Cam.goal.pitch + dy * 0.005, 0.25, 1.52);
    } else {
      pan(-dx, -dy, 1);
    }
  });
  const end = (e) => {
    if (e.pointerType === 'touch') { touches.delete(e.pointerId); if (touches.size < 2) { pinch = null; setTimeout(() => { Cam.touchBusy = false; }, 50); } }
    if (Cam.dragging) { Cam.dragging = null; try { dom.releasePointerCapture(e.pointerId); } catch (_) { /* nada */ } }
  };
  dom.addEventListener('pointerup', end);
  dom.addEventListener('pointercancel', end);
  dom.addEventListener('wheel', (e) => {
    e.preventDefault();
    const k = Math.exp(Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY), 120) * 0.0016);
    Cam.goal.dist = clamp(Cam.goal.dist * k, Cam.minDist, Cam.maxDist);
  }, { passive: false });
  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
    Cam.keys[e.code] = true;
  });
  window.addEventListener('keyup', (e) => { Cam.keys[e.code] = false; });
  window.addEventListener('blur', () => { Cam.keys = {}; });
}

function pan(dx, dy, scale) {
  const s = Cam.dist * 0.0016 * scale;
  const cs = Math.cos(Cam.yaw), sn = Math.sin(Cam.yaw);
  // direita da tela e "para cima" da tela no chão
  Cam.goal.x += (dx * cs + dy * sn) * s;
  Cam.goal.z += (-dx * sn + dy * cs) * s;
  clampGoal();
}
function clampGoal() {
  const m = HALF + 100;
  Cam.goal.x = clamp(Cam.goal.x, -m, m);
  Cam.goal.z = clamp(Cam.goal.z, -m, m);
}

export function setTopView(on) {
  Cam.top = on;
  if (on) { Cam.savedPitch = Cam.goal.pitch; Cam.goal.pitch = 1.5; }
  else Cam.goal.pitch = Cam.savedPitch || 0.95;
}
export function centerOn(x, z, dist) {
  Cam.goal.x = x; Cam.goal.z = z;
  if (dist) Cam.goal.dist = dist;
}

export function updateCamera(dt) {
  const k = Cam.keys;
  const sp = 900 * dt * (k.ShiftLeft || k.ShiftRight ? 2.2 : 1);
  let mx = 0, my = 0;
  if (k.KeyW || k.ArrowUp) my -= 1;
  if (k.KeyS || k.ArrowDown) my += 1;
  if (k.KeyA || k.ArrowLeft) mx -= 1;
  if (k.KeyD || k.ArrowRight) mx += 1;
  if (mx || my) pan(mx * sp, my * sp, 1);
  if (k.KeyQ) Cam.goal.yaw += 1.6 * dt;
  if (k.KeyE) Cam.goal.yaw -= 1.6 * dt;
  if (k.KeyR && !Cam.top) Cam.goal.pitch = clamp(Cam.goal.pitch + 0.9 * dt, 0.25, 1.52);
  if (k.KeyF && !Cam.top) Cam.goal.pitch = clamp(Cam.goal.pitch - 0.9 * dt, 0.25, 1.52);
  if (k.Equal || k.NumpadAdd) Cam.goal.dist = clamp(Cam.goal.dist * (1 - dt * 1.5), Cam.minDist, Cam.maxDist);
  if (k.Minus || k.NumpadSubtract) Cam.goal.dist = clamp(Cam.goal.dist * (1 + dt * 1.5), Cam.minDist, Cam.maxDist);

  const a = 1 - Math.exp(-dt * 10);
  Cam.dist = lerp(Cam.dist, Cam.goal.dist, a);
  Cam.yaw = lerp(Cam.yaw, Cam.goal.yaw, a);
  Cam.pitch = lerp(Cam.pitch, Cam.goal.pitch, a);
  Cam.target.x = lerp(Cam.target.x, Cam.goal.x, a);
  Cam.target.z = lerp(Cam.target.z, Cam.goal.z, a);
  const gh = Math.max(0, heightAt(Cam.target.x, Cam.target.z));
  Cam.target.y = lerp(Cam.target.y, gh, a);

  const c = Cam.camera;
  // de perto a câmera vai deitando sozinha (vê as fachadas e os carros de lado); de longe fica como o jogador deixou
  const perto = Cam.top ? 0 : Math.max(0, Math.min(1, (140 - Cam.dist) / 125));
  const pEf = Cam.pitch + (Math.min(Cam.pitch, 0.24) - Cam.pitch) * perto * perto * 0.85;
  Cam.pitchEf = pEf;
  const cp = Math.cos(pEf), sp2 = Math.sin(pEf);
  c.position.set(
    Cam.target.x + Math.sin(Cam.yaw) * cp * Cam.dist,
    Cam.target.y + sp2 * Cam.dist,
    Cam.target.z + Math.cos(Cam.yaw) * cp * Cam.dist
  );
  // não deixa a câmera entrar no chão
  const floor = heightAt(c.position.x, c.position.z) + Math.max(1.6, Math.min(6, Cam.dist * 0.08));
  if (c.position.y < floor) c.position.y = floor;
  c.lookAt(Cam.target);
  c.far = Math.max(3000, Cam.dist * 4 + WORLD);
  c.updateProjectionMatrix();
}

// Raio do mouse até o chão (marcha sobre a altura do terreno)
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
export function pickGround(clientX, clientY) {
  const rect = Cam.dom.getBoundingClientRect();
  ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
  ray.setFromCamera(ndc, Cam.camera);
  const o = ray.ray.origin, d = ray.ray.direction;
  if (d.y > -0.001) return null;
  let t = 0, step = Math.max(2, Cam.dist / 120);
  let prev = o.y - heightAt(o.x, o.z);
  for (let i = 0; i < 2000; i++) {
    t += step;
    const px = o.x + d.x * t, py = o.y + d.y * t, pz = o.z + d.z * t;
    const diff = py - Math.max(-0.4, heightAt(px, pz));
    if (diff < 0) {
      let a = t - step, b = t;
      for (let k = 0; k < 18; k++) {
        const m = (a + b) / 2;
        const qx = o.x + d.x * m, qy = o.y + d.y * m, qz = o.z + d.z * m;
        if (qy - Math.max(-0.4, heightAt(qx, qz)) < 0) b = m; else a = m;
      }
      return new THREE.Vector3(o.x + d.x * b, o.y + d.y * b, o.z + d.z * b);
    }
    prev = diff;
    if (t > 12000) break;
  }
  void prev;
  return null;
}
export function getRay(clientX, clientY) {
  const rect = Cam.dom.getBoundingClientRect();
  ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
  ray.setFromCamera(ndc, Cam.camera);
  return ray;
}
