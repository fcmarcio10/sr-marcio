// Chuva sobre toda a área visível: três camadas de gotas presas ao mundo (perto, meio e longe da
// câmera), que se repetem sem emenda quando a câmera anda, véu de chuva na tela inteira e
// respingos no chão perto da câmera. Inclinação pelo vento.
import * as THREE from 'three';
import { Weather } from './weather.js';
import { roadSurfaceH } from '../roads/roadmesh.js';

const VS = /* glsl */`
attribute vec4 aSeed;
uniform vec3 uCenter; uniform float uSize; uniform float uHeight; uniform float uTime; uniform float uSpeed;
uniform vec2 uWind; uniform float uLen; uniform float uWidth;
varying float vA; varying vec2 vUv;
void main(){
  vec3 b = aSeed.xyz * vec3(uSize, uHeight, uSize);
  float x0 = uCenter.x - uSize*0.5, z0 = uCenter.z - uSize*0.5;
  float fall = mod(b.y - uTime*uSpeed*(0.85 + 0.3*aSeed.w), uHeight);
  vec3 p = vec3(x0 + mod(b.x - x0 + uWind.x*uTime*uSpeed*0.25, uSize), uCenter.y - uHeight*0.45 + fall, z0 + mod(b.z - z0 + uWind.y*uTime*uSpeed*0.25, uSize));
  vec3 dir = normalize(vec3(uWind.x*0.25, -1.0, uWind.y*0.25));
  vec3 toCam = normalize(cameraPosition - p);
  vec3 side = normalize(cross(dir, toCam));
  float L = uLen * (0.7 + 0.6*aSeed.w);
  vec3 wp = p + side * position.x * uWidth - dir * position.y * L;
  float d = length(p.xz - uCenter.xz) / (uSize*0.5);
  vA = (1.0 - smoothstep(0.65, 1.0, d)) * smoothstep(0.0, 0.08, fall/uHeight);
  vUv = position.xy + vec2(0.5, 0.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;
const FS = /* glsl */`
uniform float uOpacity; uniform vec3 uColor;
varying float vA; varying vec2 vUv;
void main(){
  float e = 1.0 - abs(vUv.x - 0.5)*2.0;
  float a = uOpacity * vA * e * smoothstep(0.0, 0.3, vUv.y) * (1.0 - vUv.y*0.4);
  if (a < 0.003) discard;
  gl_FragColor = vec4(uColor, a);
}`;

function layer(count) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
  const s = new Float32Array(count * 4);
  for (let i = 0; i < s.length; i++) s[i] = Math.random();
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(s, 4));
  g.instanceCount = count;
  const m = new THREE.ShaderMaterial({
    vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false,
    uniforms: { uCenter: { value: new THREE.Vector3() }, uSize: { value: 100 }, uHeight: { value: 80 }, uTime: { value: 0 }, uSpeed: { value: 28 }, uWind: { value: new THREE.Vector2() }, uLen: { value: 1.2 }, uWidth: { value: 0.03 }, uOpacity: { value: 0.5 }, uColor: { value: new THREE.Color(0.75, 0.8, 0.88) } }
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false; mesh.renderOrder = 20;
  mesh.userData.max = count;
  return mesh;
}

export const Rain = {
  layers: [], overlay: null, splash: null, splashes: [], quality: 'alta',
  init(scene, camera) {
    this.dispose(scene);
    this.camera = camera;
    this.layers = [layer(5000), layer(7000), layer(9000)];
    for (const l of this.layers) scene.add(l);
    // véu de chuva sobre a tela inteira (garante chuva em toda parte, mesmo bem longe)
    const om = new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false,
      uniforms: { uTime: { value: 0 }, uRain: { value: 0 }, uWind: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uLight: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy*0.5+0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform float uTime; uniform float uRain; uniform float uWind; uniform vec2 uRes; uniform float uLight; varying vec2 vUv;
        float h(float n){ return fract(sin(n)*43758.5453); }
        void main(){
          vec2 p = vUv * vec2(uRes.x/uRes.y, 1.0);
          p.x += p.y * uWind * 0.18;
          float a = 0.0;
          for (int k = 0; k < 3; k++) {
            float sc = 90.0 + float(k)*70.0;
            float col = floor(p.x * sc);
            float off = h(col + float(k)*17.0);
            float y = fract(p.y * (1.2 + float(k)*0.6) + uTime * (1.6 + off) + off*7.0);
            float streak = smoothstep(0.0, 0.05, y) * (1.0 - smoothstep(0.05, 0.16, y));
            float w = 1.0 - smoothstep(0.0, 0.5, abs(fract(p.x*sc) - 0.5)*2.0);
            a += streak * w * step(0.55 - uRain*0.4, h(col*3.1 + float(k)));
          }
          gl_FragColor = vec4(vec3(0.82, 0.86, 0.92) * uLight, a * 0.075 * uRain);
        }`
    });
    this.overlay = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), om);
    this.overlay.frustumCulled = false; this.overlay.renderOrder = 999;
    scene.add(this.overlay);
    // respingos (anéis) no chão perto da câmera
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d');
    x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineWidth = 4; x.beginPath(); x.arc(32, 32, 26, 0, Math.PI * 2); x.stroke();
    const tex = new THREE.CanvasTexture(c);
    const sg = new THREE.PlaneGeometry(1, 1); sg.rotateX(-Math.PI / 2);
    this.splash = new THREE.InstancedMesh(sg, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, color: 0xcfd8e0, opacity: 0.35 }), 500);
    this.splash.frustumCulled = false; this.splash.count = 0; this.splash.renderOrder = 6;
    scene.add(this.splash);
    this.splashes = [];
  },
  dispose(scene) {
    for (const l of this.layers) { scene.remove(l); l.geometry.dispose(); l.material.dispose(); }
    if (this.overlay) scene.remove(this.overlay);
    if (this.splash) scene.remove(this.splash);
    this.layers = [];
  },
  update(dt, cam, target, dist, night, quality) {
    const rain = Weather.rain;
    const on = rain > 0.01;
    const qk = quality === 'baixa' ? 0.35 : quality === 'media' ? 0.65 : 1;
    const t = performance.now() / 1000;
    const w = Weather.windDir, wk = 0.15 + Weather.wind * 1.1;
    const light = 0.35 + (1 - night) * 0.65 + Weather.flash * 0.8;
    const cfg = [
      { c: cam.position, size: 90, h: 70, len: 1.1, wid: 0.025, op: 0.55 },
      { c: cam.position.clone().lerp(target, 0.4), size: Math.max(260, dist * 0.6), h: Math.max(160, dist * 0.45), len: 2.6, wid: 0.07, op: 0.42 },
      { c: target, size: Math.min(4200, Math.max(900, dist * 1.9)), h: Math.max(380, dist * 0.8), len: 7, wid: 0.32, op: 0.3 }
    ];
    this.layers.forEach((l, k) => {
      l.visible = on;
      if (!on) return;
      const u = l.material.uniforms, C = cfg[k];
      u.uCenter.value.set(C.c.x, k === 2 ? target.y + C.h * 0.45 : C.c.y, C.c.z);
      u.uSize.value = C.size; u.uHeight.value = C.h; u.uTime.value = t;
      u.uSpeed.value = 26 + rain * 8;
      u.uWind.value.set(w[0] * wk, w[1] * wk);
      u.uLen.value = C.len * (0.7 + rain * 0.5); u.uWidth.value = C.wid;
      u.uOpacity.value = C.op * Math.min(1, 0.35 + rain);
      u.uColor.value.setRGB(0.72 * light, 0.77 * light, 0.85 * light);
      l.geometry.instanceCount = Math.floor(l.userData.max * qk * Math.min(1, 0.25 + rain * 0.9));
    });
    const ou = this.overlay.material.uniforms;
    this.overlay.visible = on;
    ou.uTime.value = t; ou.uRain.value = rain * (quality === 'baixa' ? 0.6 : 1); ou.uWind.value = w[0] * wk;
    ou.uRes.value.set(window.innerWidth, window.innerHeight); ou.uLight.value = light;
    // respingos
    const sm = this.splash;
    if (!on || dist > 420 || quality === 'baixa') { sm.count = 0; return; }
    const want = Math.floor(500 * rain * (quality === 'media' ? 0.5 : 1));
    while (this.splashes.length < want) this.splashes.push({ t: Math.random() * 0.4 });
    this.splashes.length = Math.min(this.splashes.length, want);
    const R = Math.min(140, 40 + dist * 0.35);
    let n = 0;
    for (const s of this.splashes) {
      s.t += dt;
      if (s.t > 0.4 || s.x === undefined) {
        s.t = 0;
        s.x = target.x + (Math.random() - 0.5) * 2 * R; s.z = target.z + (Math.random() - 0.5) * 2 * R;
        s.y = roadSurfaceH(s.x, s.z) + 0.25;
      }
      const k = s.t / 0.4, sc = 0.15 + k * 0.7;
      _o.position.set(s.x, s.y, s.z); _o.scale.set(sc, 1, sc); _o.updateMatrix();
      sm.setMatrixAt(n++, _o.matrix);
    }
    sm.count = n; sm.instanceMatrix.needsUpdate = true;
  }
};
const _o = new THREE.Object3D();
