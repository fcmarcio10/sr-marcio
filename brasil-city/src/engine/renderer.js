// Cena 3D, céu, sol/lua, neblina e o ciclo de dia e noite.
import * as THREE from 'three';
import { U } from './materials.js';
import { clamp, lerp, smooth } from '../core/util.js';
import { REGIONS } from '../core/config.js';

export const R = {
  renderer: null, scene: null, camera: null, sun: null, hemi: null, sky: null, stars: null,
  night: 0, sunDir: new THREE.Vector3(), settings: null, rain: 0
};

export function initRenderer(canvas, settings) {
  R.settings = settings;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: settings.antialias, powerPreference: 'high-performance', logarithmicDepthBuffer: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * settings.pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = settings.shadows > 0;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  R.renderer = renderer;

  const scene = new THREE.Scene();
  R.scene = scene;
  scene.fog = new THREE.FogExp2(0x9fb8d0, 0.0011);

  const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 1, 9000);
  R.camera = camera;

  const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x5a5040, 0.9);
  scene.add(hemi); R.hemi = hemi;
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.4);
  sun.castShadow = settings.shadows > 0;
  sun.shadow.mapSize.set(settings.shadows || 1024, settings.shadows || 1024);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.6;
  const sc = sun.shadow.camera;
  sc.near = 10; sc.far = 2500; sc.left = -300; sc.right = 300; sc.top = 300; sc.bottom = -300;
  scene.add(sun); scene.add(sun.target); R.sun = sun;

  // céu
  const skyGeo = new THREE.SphereGeometry(6000, 32, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(0x3a78c8) }, uHor: { value: new THREE.Color(0xbcd8f0) },
      uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 0.9, 0.7) },
      uNight: U.uNight, uTime: U.uTime
    },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uSun; uniform vec3 uSunCol; uniform float uNight; uniform float uTime; varying vec3 vD;
      float h(vec3 p){ p = fract(p*0.3183099+.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      void main(){
        float y = max(vD.y, 0.0);
        vec3 c = mix(uHor, uTop, pow(y, 0.55));
        float sd = max(dot(vD, normalize(uSun)), 0.0);
        c += uSunCol * (pow(sd, 900.0)*3.0 + pow(sd, 12.0)*0.25);
        if (uNight > 0.01) {
          vec3 q = floor(vD*420.0);
          float s = step(0.9975, h(q)) * smoothstep(0.05, 0.3, vD.y);
          c += vec3(s) * uNight * (0.6 + 0.4*sin(uTime*3.0 + h(q)*40.0));
        }
        if (vD.y < 0.0) c = mix(uHor, uHor*0.6, clamp(-vD.y*4.0,0.0,1.0));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.frustumCulled = false; sky.renderOrder = -10;
  scene.add(sky); R.sky = sky;

  window.addEventListener('resize', onResize);
  return R;
}

export function onResize() {
  if (!R.renderer) return;
  R.renderer.setSize(window.innerWidth, window.innerHeight, false);
  R.camera.aspect = window.innerWidth / window.innerHeight;
  R.camera.updateProjectionMatrix();
}

export function applyGraphics(settings) {
  R.settings = settings;
  R.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * settings.pixelRatio);
  R.renderer.shadowMap.enabled = settings.shadows > 0;
  R.sun.castShadow = settings.shadows > 0;
  if (settings.shadows > 0 && R.sun.shadow.mapSize.x !== settings.shadows) {
    R.sun.shadow.mapSize.set(settings.shadows, settings.shadows);
    if (R.sun.shadow.map) { R.sun.shadow.map.dispose(); R.sun.shadow.map = null; }
  }
  R.renderer.shadowMap.needsUpdate = true;
  R.scene.traverse((o) => { if (o.material && o.material.needsUpdate !== undefined) o.material.needsUpdate = true; });
  onResize();
}

const cDayTop = new THREE.Color(0x3a7cd0), cDayHor = new THREE.Color(0xc4dcf0);
const cDuskTop = new THREE.Color(0x2b3a78), cDuskHor = new THREE.Color(0xf09a5a);
const cNightTop = new THREE.Color(0x02050f), cNightHor = new THREE.Color(0x0d1a33);
const tmpA = new THREE.Color(), tmpB = new THREE.Color();

// Atualiza sol, céu e neblina conforme a hora (minuto do dia 0..1439).
export function updateSky(minute, focus, region, weather) {
  const t = minute / 60;            // horas
  const dayPhase = (t - 6) / 12;    // 0 no nascer, 1 no pôr do sol
  const el = Math.sin(dayPhase * Math.PI);  // >0 de dia
  const az = dayPhase * Math.PI;
  const sunUp = el > -0.05;
  const dayK = smooth(clamp((el + 0.08) / 0.35, 0, 1));
  const duskK = clamp(1 - Math.abs(el) / 0.28, 0, 1) * (sunUp ? 1 : 0.6);
  R.night = 1 - dayK;
  U.uNight.value = smooth(clamp((0.18 - el) / 0.28, 0, 1));
  const reg = REGIONS[region] || REGIONS.sudeste;

  // direção do sol (ou da lua à noite)
  let dx, dy, dz;
  if (el > -0.05) { dx = Math.cos(az) * 0.85; dy = Math.max(0.08, el); dz = 0.35; }
  else { const ma = ((t + 12 - 6) % 24) / 12 * Math.PI; dx = Math.cos(ma) * 0.7; dy = Math.max(0.25, Math.sin(ma)); dz = -0.3; }
  R.sunDir.set(dx, dy, dz).normalize();
  const fx = focus.x, fz = focus.z;
  R.sun.position.set(fx + R.sunDir.x * 900, R.sunDir.y * 900, fz + R.sunDir.z * 900);
  R.sun.target.position.set(fx, 0, fz);
  R.sun.target.updateMatrixWorld();

  const rain = weather ? weather.rain : 0;
  R.rain = rain;
  // cor do sol
  const sunCol = tmpA.setRGB(1, 0.96, 0.88).lerp(tmpB.setRGB(1, 0.62, 0.32), duskK);
  if (!sunUp) sunCol.setRGB(0.55, 0.65, 0.95);
  R.sun.color.copy(sunCol);
  R.sun.intensity = sunUp ? lerp(0.4, 2.6, dayK) * (1 - rain * 0.55) : 0.28;
  R.hemi.intensity = lerp(0.22, 0.95, dayK) * (1 - rain * 0.25);
  R.hemi.color.setRGB(lerp(0.35, 0.82, dayK), lerp(0.42, 0.89, dayK), lerp(0.72, 1.0, dayK));
  R.hemi.groundColor.setRGB(lerp(0.08, 0.36, dayK), lerp(0.08, 0.32, dayK), lerp(0.12, 0.25, dayK));

  const u = R.sky.material.uniforms;
  tmpA.copy(cNightTop).lerp(cDayTop, dayK).lerp(cDuskTop, duskK * 0.5);
  tmpB.copy(cNightHor).lerp(cDayHor, dayK).lerp(cDuskHor, duskK * 0.85);
  if (rain > 0) { const g = 0.45 * rain; tmpA.lerp(new THREE.Color(0.35, 0.38, 0.42).multiplyScalar(dayK * 0.9 + 0.1), g); tmpB.lerp(new THREE.Color(0.5, 0.53, 0.56).multiplyScalar(dayK * 0.9 + 0.1), g * 1.3); }
  u.uTop.value.copy(tmpA); u.uHor.value.copy(tmpB);
  u.uSun.value.copy(R.sunDir);
  u.uSunCol.value.copy(sunUp ? sunCol : new THREE.Color(0.7, 0.75, 0.9)).multiplyScalar(sunUp ? 1 : 0.35);
  R.scene.fog.color.copy(tmpB);
  R.scene.fog.density = (reg.fogDay || 0.0012) * 0.34 * (1 + rain * 1.4 + (1 - dayK) * 0.2) * (focus.distK || 1);
  R.renderer.toneMappingExposure = lerp(1.25, 1.0, dayK);
  U.uRain.value = rain;
}

export function fitShadow(dist) {
  const s = clamp(dist * 1.1, 120, 700);
  const sc = R.sun.shadow.camera;
  if (Math.abs(sc.right - s) > 10) {
    sc.left = -s; sc.right = s; sc.top = s; sc.bottom = -s;
    sc.updateProjectionMatrix();
  }
}
