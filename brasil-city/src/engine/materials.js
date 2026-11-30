// Materiais com sombreamento próprio: janelas que acendem à noite, camadas de informação,
// texturas procedurais de asfalto, calçada e piso intertravado.
import * as THREE from 'three';
import { GRID, WORLD, HALF } from '../core/config.js';

export const U = {
  uNight: { value: 0 },
  uTime: { value: 0 },
  uOverlay: { value: null },
  uOverlayOn: { value: 0 },
  uZones: { value: null },
  uZoneOn: { value: 0.28 },
  uGridOn: { value: 0 },
  uWorld: { value: new THREE.Vector2(WORLD, HALF) },
  uRain: { value: 0 },
  uHover: { value: new THREE.Vector4(-1, -1, -1, -1) },
  uHoverColor: { value: new THREE.Color(1, 1, 1) }
};

function makeDataTex() {
  const data = new Uint8Array(GRID * GRID * 4);
  const t = new THREE.DataTexture(data, GRID, GRID, THREE.RGBAFormat);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}
U.uOverlay.value = makeDataTex();
U.uZones.value = makeDataTex();

const COMMON_FN = /* glsl */`
uniform float uNight; uniform float uTime; uniform sampler2D uOverlay; uniform float uOverlayOn;
uniform vec2 uWorld;
float hsh(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p); vec2 f=fract(p); f=f*f*(3.0-2.0*f);
  float a=hsh(i), b=hsh(i+vec2(1,0)), c=hsh(i+vec2(0,1)), d=hsh(i+vec2(1,1));
  return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }
vec2 worldUV(vec2 xz){ return (xz + uWorld.y) / uWorld.x; }
`;

// ---------- Construções ----------
export function makeBuildingMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.02 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uNight: U.uNight, uTime: U.uTime, uOverlay: U.uOverlay, uOverlayOn: U.uOverlayOn, uWorld: U.uWorld });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 aWin; attribute vec4 aInfo;
        varying vec3 vWin; varying vec3 vLoc; varying vec3 vNl; varying vec4 vInfo; varying vec3 vOv;
        uniform sampler2D uOverlay; uniform float uOverlayOn; uniform vec2 uWorld;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vWin = aWin; vLoc = position; vNl = normal;
        #ifdef USE_INSTANCING
          vInfo = aInfo;
          vec4 wp0 = instanceMatrix * vec4(0.0,0.0,0.0,1.0);
        #else
          vInfo = vec4(1.0, 1.0, 0.0, 0.0);
          vec4 wp0 = vec4(0.0,0.0,0.0,1.0);
        #endif
        vOv = vec3(0.0);
        if (uOverlayOn > 0.5) vOv = texture2D(uOverlay, (wp0.xz + uWorld.y)/uWorld.x).rgb;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        ${COMMON_FN}
        varying vec3 vWin; varying vec3 vLoc; varying vec3 vNl; varying vec4 vInfo; varying vec3 vOv;
        vec3 gEmis = vec3(0.0);`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float wt = vWin.x;
          float state = vInfo.z;
          if (vInfo.y < 0.999) { diffuseColor.rgb = mix(vec3(0.62,0.62,0.6), diffuseColor.rgb, 0.25); wt = 0.0; }
          if (wt > 0.5) {
            vec3 an = abs(vNl);
            vec2 g = vWin.yz;
            vec2 id = floor(g); vec2 f = fract(g);
            float open; float frame;
            if (wt < 1.5) { // janelas comuns
              open = step(0.18, f.x) * step(f.x, 0.82) * step(0.28, f.y) * step(f.y, 0.86);
              frame = open * (1.0 - step(0.47, f.x) * step(f.x, 0.53));
            } else if (wt < 2.5) { // pele de vidro
              open = 1.0 - (step(f.x, 0.04) + step(0.96, f.x)) * 0.8 - step(f.y, 0.06) * 0.9;
              open = clamp(open, 0.0, 1.0); frame = open;
            } else if (wt < 3.5) { // vitrine de loja
              open = step(0.05, f.x) * step(f.x, 0.95) * step(0.05, f.y) * step(f.y, 0.9);
              frame = open;
            } else { // basculante de galpão
              open = step(0.1, f.x) * step(f.x, 0.9) * step(0.35, f.y) * step(f.y, 0.75);
              frame = open;
            }
            float seed = vInfo.x;
            float r = hsh(id + vec2(seed*0.137, seed*0.0731) + an.xz*17.0);
            float litFrac = wt > 2.5 && wt < 3.5 ? 0.92 : 0.55;
            float dayRef = 0.25 + 0.35 * clamp(vLoc.y / 60.0, 0.0, 1.0);
            vec3 glass = wt > 1.5 && wt < 2.5 ? mix(vec3(0.20,0.30,0.38), vec3(0.45,0.58,0.66), dayRef) : vec3(0.16,0.20,0.25) + dayRef*0.18;
            float lit = step(r, litFrac) * uNight;
            if (state > 0.5 && state < 1.5) lit = 0.0; // abandonada
            if (state > 2.5 && state < 3.5) lit = 0.0; // sem energia
            vec3 warm = mix(vec3(1.0,0.78,0.45), vec3(0.85,0.92,1.0), step(0.7, hsh(id+3.1)));
            vec3 gcol = mix(glass * (1.0 - uNight*0.75), warm * 0.25, lit);
            diffuseColor.rgb = mix(diffuseColor.rgb, gcol, frame);
            gEmis = warm * lit * frame * (0.9 + 0.25*hsh(id+7.0));
          }
          if (state > 0.5 && state < 1.5) diffuseColor.rgb *= vec3(0.55, 0.5, 0.45);
          if (state > 1.5 && state < 2.5) {
            float fl = 0.6 + 0.4*sin(uTime*13.0 + vLoc.y*2.0) * sin(uTime*7.0 + vLoc.x);
            diffuseColor.rgb = mix(diffuseColor.rgb*0.3, vec3(0.2,0.08,0.03), 0.5);
            gEmis += vec3(1.0, 0.35, 0.05) * fl * smoothstep(0.0, 8.0, vLoc.y + 2.0) * 0.9;
          }
          if (uOverlayOn > 0.5) {
            float gry = dot(diffuseColor.rgb, vec3(0.3,0.59,0.11));
            diffuseColor.rgb = mix(vec3(gry)*0.8 + 0.12, vOv, 0.72);
            gEmis *= 0.2;
          }
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += gEmis;`);
  };
  m.customProgramCacheKey = () => 'bld1';
  return m;
}

// ---------- Terreno ----------
export function makeTerrainMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uNight: U.uNight, uTime: U.uTime, uOverlay: U.uOverlay, uOverlayOn: U.uOverlayOn, uWorld: U.uWorld,
      uZones: U.uZones, uZoneOn: U.uZoneOn, uGridOn: U.uGridOn, uHover: U.uHover, uHoverColor: U.uHoverColor, uRain: U.uRain });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        ${COMMON_FN}
        varying vec3 vWP; uniform sampler2D uZones; uniform float uZoneOn; uniform float uGridOn; uniform vec4 uHover; uniform vec3 uHoverColor; uniform float uRain;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec2 xz = vWP.xz;
          float n = vnoise(xz*0.08)*0.6 + vnoise(xz*0.5)*0.3 + vnoise(xz*2.1)*0.1;
          diffuseColor.rgb *= 0.86 + n*0.26;
          diffuseColor.rgb *= 1.0 - uRain*0.12;
          vec2 uv = worldUV(xz);
          vec4 zc = texture2D(uZones, uv);
          if (zc.a > 0.01) {
            vec2 cl = fract(uv * ${GRID}.0);
            float edge = 1.0 - step(0.06, cl.x)*step(cl.x,0.94)*step(0.06,cl.y)*step(cl.y,0.94);
            diffuseColor.rgb = mix(diffuseColor.rgb, zc.rgb, clamp(zc.a*uZoneOn*(0.6+edge*1.2), 0.0, 0.85));
          }
          if (uOverlayOn > 0.5) {
            vec3 ov = texture2D(uOverlay, uv).rgb;
            float gry = dot(diffuseColor.rgb, vec3(0.3,0.59,0.11));
            diffuseColor.rgb = mix(vec3(gry)*0.6+0.1, ov, 0.65);
          }
          if (uGridOn > 0.5) {
            vec2 cl = fract(uv * ${GRID}.0);
            float gl = 1.0 - step(0.03, cl.x)*step(cl.x,0.97)*step(0.03,cl.y)*step(cl.y,0.97);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), gl*0.18);
          }
          if (uHover.x >= 0.0) {
            vec2 tc = floor(uv * ${GRID}.0);
            if (tc.x >= uHover.x && tc.x <= uHover.z && tc.y >= uHover.y && tc.y <= uHover.w) {
              diffuseColor.rgb = mix(diffuseColor.rgb, uHoverColor, 0.45);
            }
          }
        }`);
  };
  m.customProgramCacheKey = () => 'ter1';
  return m;
}

// ---------- Vias ----------
// aMat: 0 asfalto, 1 calçada de concreto, 2 piso intertravado, 3 faixa branca, 4 faixa amarela,
//       5 canteiro de grama, 6 meio-fio, 7 acostamento, 8 tabuleiro de ponte, 9 lombada
export function makeRoadMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uNight: U.uNight, uTime: U.uTime, uOverlay: U.uOverlay, uOverlayOn: U.uOverlayOn, uWorld: U.uWorld, uRain: U.uRain });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aMat; varying float vMat; varying vec3 vWP;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvMat = aMat; vWP = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        ${COMMON_FN}
        varying float vMat; varying vec3 vWP; uniform float uRain;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec2 xz = vWP.xz;
          float mt = floor(vMat + 0.5);
          if (mt < 0.5) {
            float n = vnoise(xz*1.7)*0.5 + vnoise(xz*6.0)*0.3 + hsh(floor(xz*9.0))*0.2;
            diffuseColor.rgb *= 0.82 + n*0.3;
            float crack = smoothstep(0.985, 1.0, vnoise(xz*0.9 + vnoise(xz*3.0)));
            diffuseColor.rgb *= 1.0 - crack*0.25;
          } else if (mt < 1.5) {
            vec2 g = fract(xz / 1.5);
            float j = step(0.03, g.x) * step(0.03, g.y);
            diffuseColor.rgb *= (0.88 + 0.12*j) * (0.92 + vnoise(xz*3.0)*0.12);
          } else if (mt < 2.5) {
            vec2 p = xz / vec2(0.5, 0.25);
            float row = floor(p.y);
            p.x += mod(row, 2.0) * 0.5;
            vec2 g = fract(p);
            float j = step(0.08, g.x) * step(0.1, g.y);
            float h = hsh(floor(p));
            diffuseColor.rgb *= (0.78 + 0.22*j) * (0.9 + h*0.16);
          } else if (mt < 4.5) {
            diffuseColor.rgb *= 0.9 + vnoise(xz*4.0)*0.12;
          } else if (mt < 5.5) {
            diffuseColor.rgb *= 0.8 + vnoise(xz*1.3)*0.3;
          } else if (mt > 6.5 && mt < 7.5) {
            diffuseColor.rgb *= 0.85 + hsh(floor(xz*6.0))*0.25;
          } else if (mt > 8.5 && mt < 9.5) {
            float s = step(0.5, fract((xz.x + xz.y) * 0.8));
            diffuseColor.rgb = mix(vec3(0.95,0.78,0.1), vec3(0.08), s);
          }
          if (uRain > 0.01 && (mt < 0.5 || mt > 7.5)) diffuseColor.rgb *= 1.0 - uRain*0.25;
          if (uOverlayOn > 0.5) {
            vec3 ov = texture2D(uOverlay, worldUV(xz)).rgb;
            float gry = dot(diffuseColor.rgb, vec3(0.3,0.59,0.11));
            diffuseColor.rgb = mix(vec3(gry)*0.7+0.1, ov, 0.55);
          }
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        if (vMat < 0.5) roughnessFactor = mix(0.92, 0.25, uRain);`);
  };
  m.customProgramCacheKey = () => 'road1';
  return m;
}

export function makeWaterMaterial(color) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.86 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime: U.uTime, uNight: U.uNight });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; varying vec3 vWP;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 wq = modelMatrix * vec4(transformed, 1.0);
        transformed.y += sin(wq.x*0.05 + uTime*0.8)*0.08 + cos(wq.z*0.07 + uTime*0.6)*0.08;`)
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uTime; uniform float uNight; varying vec3 vWP;
        float hw(vec2 p){ return sin(p.x*0.21 + uTime*1.1)*cos(p.y*0.17 - uTime*0.9) + sin((p.x+p.y)*0.43 + uTime*1.7)*0.5; }`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        {
          vec2 p = vWP.xz;
          float e = 0.5;
          float hx = hw(p + vec2(e,0.0)) - hw(p - vec2(e,0.0));
          float hz = hw(p + vec2(0.0,e)) - hw(p - vec2(0.0,e));
          vec3 pn = normalize(vec3(-hx*0.12, 1.0, -hz*0.12));
          normal = normalize((viewMatrix * vec4(pn, 0.0)).xyz);
        }`);
  };
  m.customProgramCacheKey = () => 'wat1';
  return m;
}

// Material simples com cor por vértice (props, veículos, pessoas)
export function makeVCMaterial(opts = {}) {
  return new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 0.7, metalness: 0.05 }, opts));
}

// Material de luz que acende à noite (lâmpadas, faróis); a cor vem da instância
export function makeGlowMaterial() {
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  return m;
}
