// Cena 3D: céu com nuvens, sol e lua, neblina, reflexos do ambiente, pós-processamento
// (oclusão de ambiente, brilho das luzes, profundidade de campo, rastro de movimento, antisserrilhado)
// e o ciclo de dia e noite com o clima.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { AfterimagePass } from 'three/examples/jsm/postprocessing/AfterimagePass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';
import { U } from './materials.js';
import { clamp, lerp, smooth } from '../core/util.js';
import { REGIONS } from '../core/config.js';

export const R = {
  renderer: null, scene: null, camera: null, sun: null, hemi: null, sky: null,
  night: 0, day: 1, sunDir: new THREE.Vector3(), settings: null, rain: 0, composer: null, passes: {},
  envT: -999, envKey: '', stats: { calls: 0, tris: 0 }
};

const SKY_VS = `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`;
const SKY_FS = `uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uSun; uniform vec3 uSunCol; uniform float uNight; uniform float uTime;
  uniform float uCloud; uniform vec2 uWindOff; uniform float uFlash; uniform float uStorm; varying vec3 vD;
  float h(vec3 p){ p = fract(p*0.3183099+.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float h2(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
  float n2(vec2 p){ vec2 i=floor(p); vec2 f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
  float fbm(vec2 p){ float s=0.0, a=0.5; for (int k=0;k<5;k++){ s += n2(p)*a; p = p*2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
  void main(){
    float y = max(vD.y, 0.0);
    vec3 c = mix(uHor, uTop, pow(y, 0.5));
    vec3 sd3 = normalize(uSun);
    float sd = max(dot(vD, sd3), 0.0);
    // brilho do sol e halo
    c += uSunCol * (pow(sd, 1400.0)*4.0 + pow(sd, 18.0)*0.28 + pow(sd, 3.0)*0.08) * (1.0 - uCloud*0.75);
    if (uNight > 0.01) {
      vec3 q = floor(vD*420.0);
      float s = step(0.9975, h(q)) * smoothstep(0.05, 0.3, vD.y);
      c += vec3(s) * uNight * (0.6 + 0.4*sin(uTime*3.0 + h(q)*40.0)) * (1.0 - uCloud);
    }
    // nuvens: camada procedural projetada num "teto"
    if (vD.y > 0.0) {
      vec2 uv = vD.xz / (vD.y + 0.12) * 1.6 + uWindOff;
      float n = fbm(uv);
      float n2v = fbm(uv*2.3 + 4.0);
      float cov = uCloud;
      float dens = smoothstep(1.02 - cov*0.95, 1.25 - cov*0.6, n + n2v*0.35);
      float edge = smoothstep(0.0, 0.25, vD.y);
      float light = clamp(0.55 + (n2v - 0.5) * 0.9 + sd * 0.35, 0.0, 1.3);
      vec3 cl = mix(vec3(0.42,0.45,0.5), vec3(1.0), light) * mix(uSunCol*0.5 + 0.6, vec3(0.9), 0.4);
      cl = mix(cl, vec3(0.32,0.34,0.38), uStorm*0.75);
      cl *= 1.0 - uNight*0.86;
      cl += uFlash * vec3(0.9,0.92,1.0) * dens;
      c = mix(c, cl, dens * edge * 0.95);
    }
    if (vD.y < 0.0) c = mix(uHor, uHor*0.6, clamp(-vD.y*4.0,0.0,1.0));
    c = mix(c, vec3(0.55,0.58,0.62)*(1.0-uNight*0.85), uStorm*0.35*(1.0-y));
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`;

function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(0x3a78c8) }, uHor: { value: new THREE.Color(0xbcd8f0) },
      uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 0.9, 0.7) },
      uNight: U.uNight, uTime: U.uTime, uCloud: U.uCloud, uWindOff: U.uWindOff, uFlash: { value: 0 }, uStorm: { value: 0 }
    },
    vertexShader: SKY_VS, fragmentShader: SKY_FS
  });
}

export function initRenderer(canvas, settings) {
  R.settings = settings;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping;   // cores naturais (sem saturar nem lavar)
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = settings.shadows > 0;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  R.renderer = renderer;

  const scene = new THREE.Scene();
  R.scene = scene;
  scene.fog = new THREE.FogExp2(0x9fb8d0, 0.0006);
  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 1, 14000);
  R.camera = camera;

  const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x5a5040, 0.5);
  scene.add(hemi); R.hemi = hemi;
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.5; sun.shadow.radius = 2.5;
  const sc = sun.shadow.camera;
  sc.near = 10; sc.far = 3000;
  scene.add(sun); scene.add(sun.target); R.sun = sun;

  const sky = new THREE.Mesh(new THREE.SphereGeometry(9000, 48, 24), skyMaterial());
  sky.frustumCulled = false; sky.renderOrder = -10;
  scene.add(sky); R.sky = sky;
  // cena só do céu para gerar os reflexos do ambiente
  R.envScene = new THREE.Scene();
  const envSky = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), sky.material);
  R.envScene.add(envSky);
  R.pmrem = new THREE.PMREMGenerator(renderer);
  // relâmpago
  R.flashLight = new THREE.DirectionalLight(0xdfe8ff, 0);
  R.flashLight.position.set(300, 800, -200);
  scene.add(R.flashLight);

  buildComposer();
  applyGraphics(settings);
  window.addEventListener('resize', onResize);
  return R;
}

function buildComposer() {
  const s = R.settings, renderer = R.renderer;
  if (R.composer) { R.composer.dispose(); }
  const w = window.innerWidth, h = window.innerHeight;
  const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: s.aa === 'msaa' ? 4 : 0 });
  const comp = new EffectComposer(renderer, rt);
  comp.addPass(new RenderPass(R.scene, R.camera));
  const P = {};
  if (s.ao) { P.ao = new GTAOPass(R.scene, R.camera, w, h); P.ao.blendIntensity = 0.85; P.ao.updateGtaoMaterial({ radius: 6, distanceExponent: 1.5, thickness: 4, scale: 1.2 }); comp.addPass(P.ao); }
  if (s.lighting !== 'baixa') { P.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.35, 0.55, 0.92); comp.addPass(P.bloom); }
  if (s.motionBlur) { P.after = new AfterimagePass(0.55); comp.addPass(P.after); }
  if (s.dof) { P.dof = new BokehPass(R.scene, R.camera, { focus: 400, aperture: 0.00012, maxblur: 0.008 }); comp.addPass(P.dof); }
  comp.addPass(new OutputPass());
  if (s.aa === 'fxaa') { P.fxaa = new ShaderPass(FXAAShader); comp.addPass(P.fxaa); }
  R.composer = comp; R.passes = P;
  R.direct = !s.ao && s.lighting === 'baixa' && !s.motionBlur && !s.dof && s.aa === 'off';
  R.composerKey = composerKey(s);
}
const composerKey = (s) => [s.ao, s.lighting === 'baixa', s.motionBlur, s.dof, s.aa].join('|');

function pixelRatio(s) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let pr = dpr * s.renderScale;
  // limite de resolução (altura em pixels)
  const maxH = s.maxRes || 2160;
  if (window.innerHeight * pr > maxH) pr = maxH / window.innerHeight;
  return Math.max(0.3, pr);
}

export function onResize() {
  if (!R.renderer) return;
  const w = window.innerWidth, h = window.innerHeight, pr = pixelRatio(R.settings);
  R.renderer.setPixelRatio(pr);
  R.renderer.setSize(w, h, false);
  R.camera.aspect = w / h;
  R.camera.updateProjectionMatrix();
  if (R.composer) { R.composer.setPixelRatio(pr); R.composer.setSize(w, h); }
  if (R.passes.fxaa) R.passes.fxaa.material.uniforms.resolution.value.set(1 / (w * pr), 1 / (h * pr));
}

export function applyGraphics(settings) {
  R.settings = settings;
  const r = R.renderer;
  r.shadowMap.enabled = settings.shadows > 0;
  R.sun.castShadow = settings.shadows > 0;
  if (settings.shadows > 0 && R.sun.shadow.mapSize.x !== settings.shadows) {
    R.sun.shadow.mapSize.set(settings.shadows, settings.shadows);
    if (R.sun.shadow.map) { R.sun.shadow.map.dispose(); R.sun.shadow.map = null; }
  }
  r.shadowMap.needsUpdate = true;
  if (composerKey(settings) !== R.composerKey) buildComposer();
  R.scene.environment = settings.reflections === 'off' ? null : R.scene.environment;
  R.envKey = '';
  R.scene.traverse((o) => { if (o.material && o.material.needsUpdate !== undefined) o.material.needsUpdate = true; });
  U.uDetail.value = settings.textures === 'baixa' ? 0 : settings.textures === 'media' ? 1 : 2;
  U.uWaterQ.value = settings.water === 'baixa' ? 0 : settings.water === 'media' ? 1 : 2;
  onResize();
}

const cDayTop = new THREE.Color(0x2f72c8), cDayHor = new THREE.Color(0xbcd6ee);
const cDuskTop = new THREE.Color(0x283670), cDuskHor = new THREE.Color(0xf29457);
const cNightTop = new THREE.Color(0x050a1c), cNightHor = new THREE.Color(0x1c2a46);
const cStormTop = new THREE.Color(0x4a5058), cStormHor = new THREE.Color(0x7a8088);
const tmpA = new THREE.Color(), tmpB = new THREE.Color(), tmpC = new THREE.Color();

// Atualiza sol, céu, neblina e reflexos conforme a hora (minuto 0..1439) e o clima.
export function updateSky(minute, focus, region, W, camDist) {
  const t = minute / 60;
  const dayPhase = (t - 6) / 12;
  const el = Math.sin(dayPhase * Math.PI);
  const az = dayPhase * Math.PI;
  const sunUp = el > -0.05;
  const dayK = smooth(clamp((el + 0.08) / 0.35, 0, 1));
  const duskK = clamp(1 - Math.abs(el) / 0.3, 0, 1) * (sunUp ? 1 : 0.6);
  R.night = 1 - dayK; R.day = dayK;
  U.uNight.value = smooth(clamp((0.18 - el) / 0.28, 0, 1));
  U.uDay.value = dayK;
  const reg = REGIONS[region] || REGIONS.sudeste;
  const cloud = W.cloud, rain = W.rain, storm = clamp((cloud - 0.7) / 0.3, 0, 1) * clamp(rain * 1.5 + 0.3, 0, 1);
  let dx, dy, dz;
  if (el > -0.05) { dx = Math.cos(az) * 0.85; dy = Math.max(0.08, el); dz = 0.35; }
  else { const ma = ((t + 12 - 6) % 24) / 12 * Math.PI; dx = Math.cos(ma) * 0.7; dy = Math.max(0.25, Math.sin(ma)); dz = -0.3; }
  R.sunDir.set(dx, dy, dz).normalize();
  R.sun.position.set(focus.x + R.sunDir.x * 1200, R.sunDir.y * 1200, focus.z + R.sunDir.z * 1200);
  R.sun.target.position.set(focus.x, 0, focus.z);
  R.sun.target.updateMatrixWorld();
  R.rain = rain;
  const sunCol = tmpA.setRGB(1, 0.95, 0.86).lerp(tmpB.setRGB(1, 0.58, 0.3), duskK);
  if (!sunUp) sunCol.setRGB(0.5, 0.62, 0.95);
  R.sun.color.copy(sunCol);
  const covK = 1 - cloud * 0.72;
  R.sun.intensity = (sunUp ? lerp(0.35, 3.0, dayK) * covK : 0.38 * (1 - cloud * 0.55));
  const envOn = R.settings.reflections !== 'off';
  R.hemi.intensity = lerp(0.3, envOn ? 0.45 : 0.95, dayK) * (1 + cloud * 0.25);
  R.hemi.color.setRGB(lerp(0.42, 0.82, dayK), lerp(0.5, 0.89, dayK), lerp(0.85, 1.0, dayK));
  R.hemi.groundColor.setRGB(lerp(0.16, 0.36, dayK), lerp(0.13, 0.32, dayK), lerp(0.14, 0.25, dayK));
  // relâmpago
  R.flashLight.intensity = W.flash * 3.5;

  const u = R.sky.material.uniforms;
  tmpA.copy(cNightTop).lerp(cDayTop, dayK).lerp(cDuskTop, duskK * 0.5);
  tmpB.copy(cNightHor).lerp(cDayHor, dayK).lerp(cDuskHor, duskK * 0.85);
  const gray = cloud * 0.55 + storm * 0.35;
  tmpA.lerp(tmpC.copy(cStormTop).multiplyScalar(dayK * 0.9 + 0.1), gray);
  tmpB.lerp(tmpC.copy(cStormHor).multiplyScalar(dayK * 0.9 + 0.1), gray * 0.9);
  if (W.fog > 0.05) tmpB.lerp(tmpC.setRGB(0.72, 0.74, 0.76).multiplyScalar(dayK * 0.85 + 0.15), W.fog * 0.7);
  tmpA.offsetHSL(0, 0, W.flash * 0.25); tmpB.offsetHSL(0, 0, W.flash * 0.25);
  u.uTop.value.copy(tmpA); u.uHor.value.copy(tmpB);
  u.uSun.value.copy(R.sunDir);
  u.uSunCol.value.copy(sunUp ? sunCol : tmpC.setRGB(0.7, 0.75, 0.9)).multiplyScalar(sunUp ? 1 : 0.35);
  u.uFlash.value = W.flash; u.uStorm.value = storm;
  // neblina: distância, chuva, nevoeiro
  R.scene.fog.color.copy(tmpB);
  const fogOn = R.settings.fog;
  const base = (reg.fogDay || 0.0012) * 0.17;
  const dens = base * (1 + rain * 3.2 + W.fog * 9 + (1 - dayK) * 0.2) / Math.max(0.6, Math.min(1.6, (camDist || 400) / 600));
  R.scene.fog.density = fogOn ? dens : (rain > 0.3 || W.fog > 0.4 ? dens * 0.6 : 0.00004);
  R.renderer.toneMappingExposure = lerp(1.2, 1.08, dayK) * (1 + W.flash * 0.5);
  U.uRain.value = W.wet;
  U.uRainFall.value = rain;
  // reflexos do ambiente (refeitos quando a luz muda)
  const key = Math.round(minute / 6) + ':' + Math.round(cloud * 10) + ':' + Math.round(W.fog * 5);
  if (envOn && key !== R.envKey && performance.now() - R.envT > 1500) {
    R.envKey = key; R.envT = performance.now();
    const old = R.envRT;
    R.envRT = R.pmrem.fromScene(R.envScene, 0.04);
    R.scene.environment = R.envRT.texture;
    if (old) old.dispose();
  }
  R.scene.environmentIntensity = envOn ? lerp(0.3, 1.0, dayK) * (1 - cloud * 0.3) : 0;
  if (R.passes.bloom) R.passes.bloom.strength = lerp(0.55, 0.15, dayK) * (R.settings.lighting === 'alta' ? 1 : 0.7);
  if (R.passes.dof) { R.passes.dof.uniforms.focus.value = camDist || 400; R.passes.dof.uniforms.aperture.value = 0.00003 / Math.max(0.2, (camDist || 400) / 600); }
}

export function fitShadow(dist) {
  const s = clamp(dist * 1.05, 140, (R.settings.shadows >= 4096 ? 1400 : 900));
  const sc = R.sun.shadow.camera;
  if (Math.abs(sc.right - s) > 10) {
    sc.left = -s; sc.right = s; sc.top = s; sc.bottom = -s;
    sc.updateProjectionMatrix();
  }
}

export function render() {
  const r = R.renderer;
  r.info.autoReset = false;
  r.info.reset();
  // sem nenhum efeito ligado, desenha direto na tela (mais leve)
  if (R.direct) r.render(R.scene, R.camera); else R.composer.render();
  R.stats.calls = r.info.render.calls; R.stats.tris = r.info.render.triangles;
}
