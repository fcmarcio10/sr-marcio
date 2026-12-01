// Materiais com sombreamento próprio (PBR do Three.js + detalhes procedurais):
// telhas, reboco, tijolo, concreto, metal, vidro, madeira, grama, água; janelas que acendem à noite;
// relevo fino por "normal" procedural, oclusão perto do chão, sombras de nuvens, chão molhado e poças.
import * as THREE from 'three';
import { GRID, WORLD, HALF } from '../core/config.js';

export const U = {
  uNight: { value: 0 }, uDay: { value: 1 },
  uTime: { value: 0 },
  uOverlay: { value: null },
  uOverlayOn: { value: 0 },
  uZones: { value: null },
  uZoneOn: { value: 0.28 },
  uGridOn: { value: 0 },
  uWorld: { value: new THREE.Vector2(WORLD, HALF) },
  uRain: { value: 0 },          // chão molhado (0..1)
  uRainFall: { value: 0 },      // chuva caindo agora
  uCloud: { value: 0.1 },       // cobertura de nuvens
  uWindOff: { value: new THREE.Vector2() },
  uWind: { value: 0.2 },
  uDetail: { value: 2 },        // qualidade das texturas 0..2
  uWaterQ: { value: 2 },
  uHover: { value: new THREE.Vector4(-1, -1, -1, -1) },
  uHoverColor: { value: new THREE.Color(1, 1, 1) },
  uLampMap: { value: null },    // luz dos postes (env/luzes.js)
  uLampK: { value: 1 }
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
U.uLampMap.value = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat); U.uLampMap.value.needsUpdate = true;

const COMMON_FN = /* glsl */`
uniform float uNight; uniform float uDay; uniform float uTime; uniform sampler2D uOverlay; uniform float uOverlayOn;
uniform vec2 uWorld; uniform float uCloud; uniform vec2 uWindOff; uniform float uDetail; uniform float uRain;
uniform sampler2D uLampMap; uniform float uLampK;
float hsh(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p); vec2 f=fract(p); f=f*f*(3.0-2.0*f);
  float a=hsh(i), b=hsh(i+vec2(1,0)), c=hsh(i+vec2(0,1)), d=hsh(i+vec2(1,1));
  return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }
float fbm3(vec2 p){ return vnoise(p)*0.55 + vnoise(p*2.1+3.1)*0.3 + vnoise(p*4.3+7.7)*0.15; }
vec2 worldUV(vec2 xz){ return (xz + uWorld.y) / uWorld.x; }
// luz dos postes no ponto (cor quente), só de noite
vec3 lampAt(vec2 xz){ return texture2D(uLampMap, worldUV(xz)).rgb * uNight * uLampK; }
// sombra das nuvens passando pelo chão
float cloudShade(vec2 xz){
  if (uCloud < 0.05) return 1.0;
  vec2 p = xz * 0.0016 + uWindOff * 0.55;
  float n = fbm3(p) + fbm3(p*2.7)*0.35;
  float d = smoothstep(1.02 - uCloud*0.95, 1.25 - uCloud*0.6, n);
  return 1.0 - d * 0.45 * uDay * (1.0 - smoothstep(0.85, 1.0, uCloud)*0.6);
}
// relevo procedural (mesma ideia de um mapa de normais)
vec3 bumpN(vec3 sp, vec3 sn, float h, float k){
  vec3 sx = dFdx(sp), sy = dFdy(sp);
  vec3 r1 = cross(sy, sn), r2 = cross(sn, sx);
  float det = dot(sx, r1);
  vec3 grad = sign(det) * (dFdx(h) * k * r1 + dFdy(h) * k * r2);
  return normalize(abs(det) * sn - grad);
}
`;

// ---------- Construções ----------
// aSurf: 0 reboco, 1 telha cerâmica, 2 laje/concreto, 3 tijolo, 4 metal/telha metálica, 5 vidro,
//        6 madeira, 7 grama, 8 água de piscina, 9 asfalto/piso de estacionamento, 10 pedra/piso
export function makeBuildingMaterial(map = null) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.02 });
  if (map) { m.map = map; m.roughness = 0.7; }
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uNight: U.uNight, uDay: U.uDay, uTime: U.uTime, uOverlay: U.uOverlay, uOverlayOn: U.uOverlayOn, uWorld: U.uWorld, uCloud: U.uCloud, uWindOff: U.uWindOff, uDetail: U.uDetail, uRain: U.uRain, uLampMap: U.uLampMap, uLampK: U.uLampK });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 aWin; attribute vec4 aInfo; attribute float aSurf;
        varying vec3 vWin; varying vec3 vLoc; varying vec3 vNl; varying vec4 vInfo; varying vec3 vOv; varying float vSurf; varying vec3 vWPb;
        uniform sampler2D uOverlay; uniform float uOverlayOn; uniform vec2 uWorld;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vWin = aWin; vLoc = position; vNl = normal; vSurf = aSurf;
        #ifdef USE_INSTANCING
          vInfo = aInfo;
          vec4 wp0 = instanceMatrix * vec4(0.0,0.0,0.0,1.0);
        #else
          vInfo = vec4(1.0, 1.0, 0.0, 0.0);
          vec4 wp0 = vec4(0.0,0.0,0.0,1.0);
        #endif
        vOv = vec3(0.0);
        if (uOverlayOn > 0.5) vOv = texture2D(uOverlay, (wp0.xz + uWorld.y)/uWorld.x).rgb;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        #ifdef USE_INSTANCING
          vWPb = (modelMatrix * instanceMatrix * vec4(transformed,1.0)).xyz;
        #else
          vWPb = (modelMatrix * vec4(transformed,1.0)).xyz;
        #endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        ${COMMON_FN}
        varying vec3 vWin; varying vec3 vLoc; varying vec3 vNl; varying vec4 vInfo; varying vec3 vOv; varying float vSurf; varying vec3 vWPb;
        vec3 gEmis = vec3(0.0); float gH = 0.0; float gBump = 0.0; float gRough = -1.0; float gMetal = -1.0;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float wt = floor(vWin.x + 0.5);
          float state = vInfo.z;
          int sf = int(vSurf + 0.5);
          vec3 an = abs(vNl);
          bool vert = an.y < 0.3;
          vec2 q = an.x > an.z ? vec2(vLoc.z, vLoc.y) : vec2(vLoc.x, vLoc.y);
          float dq = uDetail;
          if (vInfo.y < 0.999) {
            // obra: estrutura de concreto, andaime de tubos e tela de proteção verde
            diffuseColor.rgb = mix(vec3(0.62,0.62,0.6), diffuseColor.rgb, 0.25); wt = 0.0; sf = 2;
            if (vert) {
              vec2 sg = fract(q / vec2(1.6, 1.5));
              float tube = 1.0 - step(0.06, sg.x) * step(0.07, sg.y);
              float diag = step(abs(sg.x - sg.y), 0.04);
              float net = step(0.35, vInfo.y) * step(0.5, fract(q.y / 6.0 + vInfo.x));
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16,0.42,0.22) * (0.8 + vnoise(q*3.0)*0.3), net * 0.6);
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55,0.56,0.58), max(tube, diag) * 0.85);
              gRough = 0.6; gMetal = max(tube, diag) * 0.5;
            }
          }
          if (sf == 11) {
            // modelo pronto com textura: vidros detectados pela cor (azulados) acendem à noite
            vec3 c = diffuseColor.rgb;
            float isGlass = step(0.12, (c.g - c.r) / max(c.b, 0.02)) * step(0.3, c.b) * step(0.12, c.b - c.r) * (vert ? 1.0 : 0.0);
            if (isGlass > 0.5) {
              float seedR = floor(vInfo.x + 0.5);
              vec3 cell = floor(vec3(vLoc.x / 2.6, vLoc.y / 3.1, vLoc.z / 2.6));
              float r = hsh(cell.xy * 1.7 + cell.zy * 3.1 + vec2(mod(seedR, 89.0) * 1.37, floor(seedR / 89.0) * 2.11));
              float lit = step(r, 0.55) * uNight;
              if (state > 0.5 && state < 1.5) lit = 0.0;
              if (state > 2.5 && state < 3.5) lit = 0.0;
              vec3 warm = mix(vec3(1.0,0.76,0.42), vec3(0.82,0.9,1.0), step(0.65, hsh(cell.xz + 3.1)));
              diffuseColor.rgb = mix(c * (1.0 - uNight * 0.7), warm * 0.25, lit);
              gEmis = warm * lit * (0.85 + 0.3 * hsh(cell.xy + 7.0));
              gRough = 0.06; gMetal = 0.6;
            } else gRough = 0.75;
          } else if (dq > 0.5) {
            if (sf == 1) {
              // telha cerâmica: fileiras, canal curvo, telhas mais claras/escuras, limo
              vec2 nh = normalize(vNl.xz + 1e-4);
              float u = dot(vLoc.xz, vec2(-nh.y, nh.x));
              float v = vLoc.y * 2.6 + dot(vLoc.xz, -nh) * 0.0;
              float row = floor(v / 0.42 * 2.6);
              float cu = fract(u / 0.24 + row*0.5);
              float cv = fract(v / 0.42 * 2.6);
              float barrel = sin(cu * 3.14159);
              float fwt = fwidth(u / 0.24);
              barrel = mix(barrel, 0.63, smoothstep(0.3, 0.8, fwt));
              gH = barrel * 0.6 + smoothstep(0.85, 1.0, cv) * 0.4;
              gBump = 0.06;
              float tileId = hsh(vec2(floor(u/0.24 + row*0.5), row));
              diffuseColor.rgb *= (0.72 + barrel*0.32) * (0.86 + tileId*0.26) * (1.0 - smoothstep(0.82, 1.0, cv)*0.35);
              float moss = smoothstep(0.62, 0.9, fbm3(vLoc.xz*0.6 + vInfo.x));
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.26,0.3,0.18), moss*0.35);
              gRough = 0.78;
            } else if (sf == 4) {
              // telha metálica / zinco ondulado
              vec2 nh = normalize(vNl.xz + 1e-4);
              float u = vert ? q.x : dot(vLoc.xz, vec2(-nh.y, nh.x));
              float rib = sin(u / 0.09 * 3.14159);
              gH = rib * 0.5; gBump = 0.025;
              diffuseColor.rgb *= 0.86 + rib*0.08 + fbm3(vLoc.xz*0.8)*0.12;
              float rust = smoothstep(0.7, 0.95, fbm3(vLoc.xz*1.7 + vInfo.x));
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42,0.26,0.16), rust*0.35);
              gRough = 0.42; gMetal = 0.55;
            } else if (sf == 3) {
              // tijolo à vista
              vec2 b = q / vec2(0.23, 0.08);
              b.x += mod(floor(b.y), 2.0) * 0.5;
              vec2 f = fract(b);
              float mortar = 1.0 - step(0.06, f.x) * step(0.12, f.y);
              // de longe o desenho do tijolo vira a cor média (sem chuvisco)
              float fwb = max(fwidth(b.x), fwidth(b.y));
              mortar = mix(mortar, 0.18, smoothstep(0.25, 0.7, fwb));
              float bid = hsh(floor(b));
              diffuseColor.rgb *= mix(0.82 + bid*0.3, 1.35, mortar);
              if (mortar > 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62,0.6,0.55), 0.6);
              gH = 1.0 - mortar; gBump = 0.025; gRough = 0.92;
            } else if (sf == 6) {
              float pl = fract(q.y / 0.18);
              diffuseColor.rgb *= 0.82 + vnoise(vec2(q.x*0.6, q.y*12.0))*0.25 - smoothstep(0.9, 1.0, pl)*0.25;
              gH = smoothstep(0.9, 1.0, pl); gBump = 0.02; gRough = 0.8;
            } else if (sf == 7) {
              diffuseColor.rgb *= 0.78 + fbm3(vLoc.xz*1.3)*0.4; gRough = 1.0;
            } else if (sf == 8) {
              float w = sin(vLoc.x*3.0 + uTime*1.7) * cos(vLoc.z*2.6 - uTime*1.3);
              gH = w; gBump = 0.02; gRough = 0.04; diffuseColor.rgb *= 0.9 + w*0.08;
            } else if (sf == 5) {
              gRough = 0.06; gMetal = 0.85;
            } else if (sf == 2 || sf == 9 || sf == 10) {
              // concreto/laje: manchas, emendas, sujeira
              float n = fbm3(vLoc.xz*0.45 + vInfo.x*0.13);
              diffuseColor.rgb *= 0.8 + n*0.3;
              float j = step(0.97, fract(vLoc.x/3.0)) + step(0.97, fract(vLoc.z/3.0));
              diffuseColor.rgb *= 1.0 - min(1.0, j) * 0.12;
              gH = n; gBump = 0.015; gRough = 0.9;
            } else if (vert) {
              // reboco/pintura: textura fina, umidade subindo do chão, escorridos de chuva
              float n = fbm3(q*vec2(1.3, 1.3) + vInfo.x);
              float fine = vnoise(q*9.0);
              diffuseColor.rgb *= 0.9 + n*0.14 + fine*0.04;
              float damp = (1.0 - smoothstep(0.0, 1.3, vLoc.y)) * 0.25;
              float streak = smoothstep(0.55, 1.0, vnoise(vec2(q.x*2.2, q.y*0.18 + vInfo.x))) * smoothstep(1.5, 6.0, vLoc.y) * 0.16;
              diffuseColor.rgb *= 1.0 - damp - streak;
              gH = fine*0.6 + n*0.4; gBump = 0.006;
            }
          }
          // oclusão perto do chão
          if (vert) diffuseColor.rgb *= 0.62 + 0.38 * smoothstep(-0.2, 1.6, vLoc.y);
          if (wt > 0.5) {
            vec2 g = vWin.yz;
            vec2 id = floor(g); vec2 f = fract(g);
            float open; float frame;
            if (wt > 5.5) {
              // janela de verdade (geometria): o vidro inteiro é uma janela
              open = 1.0; frame = 1.0;
            } else if (wt < 1.5) {
              open = step(0.18, f.x) * step(f.x, 0.82) * step(0.28, f.y) * step(f.y, 0.86);
              frame = open * (1.0 - step(0.47, f.x) * step(f.x, 0.53));
              // peitoril e moldura com sombra
              float sill = step(0.18, f.x) * step(f.x, 0.82) * step(0.2, f.y) * step(f.y, 0.28);
              diffuseColor.rgb *= 1.0 - sill*0.25;
            } else if (wt < 2.5) {
              open = 1.0 - (step(f.x, 0.04) + step(0.96, f.x)) * 0.8 - step(f.y, 0.06) * 0.9;
              open = clamp(open, 0.0, 1.0); frame = open;
            } else if (wt < 3.5) {
              open = step(0.05, f.x) * step(f.x, 0.95) * step(0.05, f.y) * step(f.y, 0.9);
              frame = open;
            } else {
              open = step(0.1, f.x) * step(f.x, 0.9) * step(0.35, f.y) * step(f.y, 0.75);
              frame = open;
            }
            float seed = floor(vInfo.x + 0.5); // arredonda: a interpolação muda o valor em frações
            vec2 fq = floor(an.xz * 2.0 + 0.5);
            float r = hsh(id * 0.731 + vec2(mod(seed, 89.0) * 1.37 + fq.x * 7.0, floor(seed / 89.0) * 2.11 + fq.y * 5.0));
            float litFrac = wt > 2.5 && wt < 3.5 ? 0.92 : wt > 5.5 ? 0.5 : 0.55;
            float dayRef = 0.25 + 0.35 * clamp(vLoc.y / 60.0, 0.0, 1.0);
            vec3 glass = wt > 1.5 && wt < 2.5 ? mix(vec3(0.16,0.24,0.32), vec3(0.36,0.48,0.56), dayRef) : vec3(0.12,0.15,0.19) + dayRef*0.14;
            // interior: cortina ou cômodo com fundo
            float curtain = step(0.6, hsh(id + 5.3));
            glass = mix(glass, vec3(0.55,0.5,0.42)*0.5, curtain*0.25*(1.0-uNight));
            float lit = step(r, litFrac) * uNight;
            if (state > 0.5 && state < 1.5) lit = 0.0;
            if (state > 2.5 && state < 3.5) lit = 0.0;
            vec3 warm = mix(vec3(1.0,0.76,0.42), vec3(0.82,0.9,1.0), step(0.7, hsh(id+3.1)));
            vec3 gcol = mix(glass * (1.0 - uNight*0.75), warm * 0.25, lit);
            diffuseColor.rgb = mix(diffuseColor.rgb, gcol, frame);
            gEmis = warm * lit * frame * (0.9 + 0.35*hsh(id+7.0));
            if (frame > 0.5) { gRough = 0.08; gMetal = 0.5; gBump = 0.0; }
          }
          if (state > 0.5 && state < 1.5) diffuseColor.rgb *= vec3(0.55, 0.5, 0.45);
          if (state > 1.5 && state < 2.5) {
            float fl = 0.6 + 0.4*sin(uTime*13.0 + vLoc.y*2.0) * sin(uTime*7.0 + vLoc.x);
            diffuseColor.rgb = mix(diffuseColor.rgb*0.3, vec3(0.2,0.08,0.03), 0.5);
            gEmis += vec3(1.0, 0.35, 0.05) * fl * smoothstep(0.0, 8.0, vLoc.y + 2.0) * 1.4;
          }
          // chuva: superfícies escurecem e brilham
          if (uRain > 0.01 && sf != 5) { diffuseColor.rgb *= 1.0 - uRain*(vert ? 0.12 : 0.25); }
          diffuseColor.rgb *= cloudShade(vWPb.xz);
          // destaque (seleção / demolição)
          if (vInfo.w > 0.5) {
            vec3 hc = vInfo.w < 1.5 ? vec3(1.0,0.18,0.12) : vec3(0.2,0.8,1.0);
            diffuseColor.rgb = mix(diffuseColor.rgb, hc, 0.55);
            gEmis += hc * 0.25;
          }
          if (uOverlayOn > 0.5) {
            float gry = dot(diffuseColor.rgb, vec3(0.3,0.59,0.11));
            diffuseColor.rgb = mix(vec3(gry)*0.8 + 0.12, vOv, 0.72);
            gEmis *= 0.2;
          }
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        if (gRough >= 0.0) roughnessFactor = gRough;
        roughnessFactor = mix(roughnessFactor, roughnessFactor*0.45, uRain * (abs(vNl.y) > 0.3 ? 1.0 : 0.5));`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        if (gMetal >= 0.0) metalnessFactor = gMetal;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (gBump > 0.0) normal = bumpN(-vViewPosition, normal, gH, gBump * (uDetail > 1.5 ? 1.0 : 0.5));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += gEmis;
        // luz dos postes batendo no pé das paredes e no chão do lote
        totalEmissiveRadiance += diffuseColor.rgb * lampAt(vWPb.xz) * 1.25 * (1.0 - smoothstep(0.5, 11.0, vLoc.y));`);
  };
  m.customProgramCacheKey = () => map ? 'bld3t' : 'bld3';
  return m;
}

// ---------- Terreno ----------
export function makeTerrainMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uNight: U.uNight, uDay: U.uDay, uTime: U.uTime, uOverlay: U.uOverlay, uOverlayOn: U.uOverlayOn, uWorld: U.uWorld,
      uZones: U.uZones, uZoneOn: U.uZoneOn, uGridOn: U.uGridOn, uHover: U.uHover, uHoverColor: U.uHoverColor, uRain: U.uRain, uCloud: U.uCloud, uWindOff: U.uWindOff, uDetail: U.uDetail, uLampMap: U.uLampMap, uLampK: U.uLampK });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        ${COMMON_FN}
        varying vec3 vWP; uniform sampler2D uZones; uniform float uZoneOn; uniform float uGridOn; uniform vec4 uHover; uniform vec3 uHoverColor;
        float tH = 0.0;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec2 xz = vWP.xz;
          vec3 wn = normalize(cross(dFdx(vWP), dFdy(vWP)));
          float slope = 1.0 - abs(wn.y);
          float n = vnoise(xz*0.05)*0.6 + vnoise(xz*0.5)*0.4;
          if (uDetail > 0.5) n = n*0.85 + vnoise(xz*2.1)*0.15;
          diffuseColor.rgb *= 0.84 + n*0.3;
          // touceiras de capim e falhas de terra
          if (uDetail > 0.5) {
            float tuft = vnoise(xz*3.3) * vnoise(xz*11.0);
            diffuseColor.rgb *= 0.9 + tuft*0.28;
            float dirt = smoothstep(0.72, 0.9, fbm3(xz*0.11 + 13.0));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42,0.33,0.24)*(0.8+n*0.4), dirt*0.55);
            tH = tuft*0.7 + n*0.3;
          }
          // encostas íngremes viram rocha e barranco
          float rock = smoothstep(0.32, 0.6, slope);
          if (rock > 0.0) {
            vec3 rc = vec3(0.45,0.42,0.38) * (0.75 + vnoise(xz*0.7)*0.4 + vnoise(vec2(xz.x*0.3, vWP.y*2.0))*0.2);
            diffuseColor.rgb = mix(diffuseColor.rgb, rc, rock);
            tH = mix(tH, vnoise(vec2(xz.x+xz.y, vWP.y)*1.5), rock);
          }
          // beira d'água: lama
          float bank = 1.0 - smoothstep(-0.6, 0.9, vWP.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34,0.29,0.22)*(0.8+n*0.4), bank*0.6);
          // chuva: terra escura e brilhando
          diffuseColor.rgb *= 1.0 - uRain*0.22;
          diffuseColor.rgb *= cloudShade(xz);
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
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.55, uRain);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (uDetail > 0.5) normal = bumpN(-vViewPosition, normal, tH, 0.05);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += (diffuseColor.rgb * 0.85 + 0.01) * lampAt(vWP.xz);`);
  };
  m.customProgramCacheKey = () => 'ter3';
  return m;
}

// ---------- Vias ----------
// aMat: 0 asfalto, 1 calçada de concreto, 2 piso intertravado, 3 faixa branca, 4 faixa amarela,
//       5 canteiro de grama, 6 meio-fio, 7 acostamento, 8 tabuleiro de ponte, 9 lombada, 10 pedra portuguesa
export function makeRoadMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uNight: U.uNight, uDay: U.uDay, uTime: U.uTime, uOverlay: U.uOverlay, uOverlayOn: U.uOverlayOn, uWorld: U.uWorld, uRain: U.uRain, uCloud: U.uCloud, uWindOff: U.uWindOff, uDetail: U.uDetail, uRainFall: U.uRainFall, uLampMap: U.uLampMap, uLampK: U.uLampK });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aMat; varying float vMat; varying vec3 vWP;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvMat = aMat; vWP = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        ${COMMON_FN}
        varying float vMat; varying vec3 vWP; uniform float uRainFall;
        float rH = 0.0; float rB = 0.0; float puddle = 0.0;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec2 xz = vWP.xz;
          float mt = floor(vMat + 0.5);
          if (mt < 0.5 || (mt > 7.5 && mt < 8.5)) {
            // asfalto: agregado, desgaste, remendos, manchas de óleo, trincas
            float agg = hsh(floor(xz*14.0));
            float n = vnoise(xz*1.7)*0.5 + vnoise(xz*6.0)*0.3 + agg*0.2;
            diffuseColor.rgb *= 0.8 + n*0.3;
            if (uDetail > 0.5) {
              vec2 pc = floor(xz / 5.0);
              float patchk = step(0.86, hsh(pc)) * step(0.15, fract(xz.x/5.0)) * step(fract(xz.x/5.0), 0.7) * step(0.2, fract(xz.y/5.0)) * step(fract(xz.y/5.0), 0.8);
              diffuseColor.rgb *= 1.0 - patchk*0.18;
              float oil = smoothstep(0.75, 0.95, vnoise(xz*0.9 + 31.0)) * smoothstep(0.6, 0.9, vnoise(xz*3.0));
              diffuseColor.rgb *= 1.0 - oil*0.3;
              float crack = smoothstep(0.985, 1.0, vnoise(xz*0.9 + vnoise(xz*3.0)));
              diffuseColor.rgb *= 1.0 - crack*0.35;
              rH = agg*0.4 + n*0.6 - crack; rB = 0.02;
            }
            // poças na chuva
            if (uRain > 0.15) {
              float pn = fbm3(xz*0.22 + 5.0);
              puddle = smoothstep(0.62 - uRain*0.12, 0.7 - uRain*0.1, pn) * smoothstep(0.15, 0.6, uRain);
              diffuseColor.rgb *= 1.0 - puddle*0.45;
            }
          } else if (mt < 1.5) {
            // calçada de concreto em placas
            vec2 g = fract(xz / 1.5);
            float j = step(0.03, g.x) * step(0.03, g.y);
            float st = fbm3(xz*0.7);
            diffuseColor.rgb *= (0.86 + 0.14*j) * (0.88 + st*0.2) * (0.95 + hsh(floor(xz/1.5))*0.08);
            rH = j; rB = 0.01;
          } else if (mt < 2.5) {
            // piso intertravado (bloquete)
            vec2 p = xz / vec2(0.2, 0.1);
            float row = floor(p.y);
            p.x += mod(row, 2.0) * 0.5;
            vec2 g = fract(p);
            float j = step(0.08, g.x) * step(0.12, g.y);
            float h = hsh(floor(p));
            diffuseColor.rgb *= (0.74 + 0.26*j) * (0.88 + h*0.2);
            rH = j; rB = 0.012;
          } else if (mt < 4.5) {
            float worn = vnoise(xz*2.5);
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*0.5 + vec3(0.12), smoothstep(0.65, 0.95, worn)*0.6);
          } else if (mt < 5.5) {
            diffuseColor.rgb *= 0.78 + fbm3(xz*1.3)*0.35;
          } else if (mt > 6.5 && mt < 7.5) {
            diffuseColor.rgb *= 0.82 + hsh(floor(xz*6.0))*0.28;
            rH = hsh(floor(xz*6.0)); rB = 0.02;
          } else if (mt > 8.5 && mt < 9.5) {
            float s = step(0.5, fract((xz.x + xz.y) * 0.8));
            diffuseColor.rgb = mix(vec3(0.95,0.78,0.1), vec3(0.08), s);
          } else if (mt > 9.5) {
            // pedra portuguesa em ondas (calçadão)
            float wv = sin(xz.x*0.9 + sin(xz.y*0.45)*2.2);
            float stone = hsh(floor(xz*7.0));
            diffuseColor.rgb = mix(vec3(0.08,0.08,0.08), vec3(0.92,0.9,0.86), step(0.0, wv)) * (0.85 + stone*0.2);
            rH = stone; rB = 0.02;
          }
          if (uRain > 0.01) diffuseColor.rgb *= 1.0 - uRain*0.2;
          diffuseColor.rgb *= cloudShade(xz);
          if (uOverlayOn > 0.5) {
            vec3 ov = texture2D(uOverlay, worldUV(xz)).rgb;
            float gry = dot(diffuseColor.rgb, vec3(0.3,0.59,0.11));
            diffuseColor.rgb = mix(vec3(gry)*0.7+0.1, ov, 0.55);
          }
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.28, uRain);
        roughnessFactor = mix(roughnessFactor, 0.03, puddle);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (rB > 0.0 && uDetail > 0.5 && puddle < 0.5) normal = bumpN(-vViewPosition, normal, rH, rB);
        if (puddle > 0.3 && uRainFall > 0.05) {
          // anéis de gota nas poças
          vec2 c = floor(vWP.xz*1.6); vec2 f = fract(vWP.xz*1.6) - 0.5;
          float tt = fract(uTime*1.3 + hsh(c)*7.0);
          float ring = sin((length(f) - tt*0.5)*40.0) * (1.0 - tt) * step(length(f), tt*0.5+0.05);
          normal = bumpN(-vViewPosition, normal, ring, 0.004 * uRainFall);
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += (diffuseColor.rgb * 1.7 + 0.035) * lampAt(vWP.xz) * (1.0 + puddle * 1.5 + uRain * 0.5);`);
  };
  m.customProgramCacheKey = () => 'road3';
  return m;
}

export function makeWaterMaterial(color) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.9 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime: U.uTime, uNight: U.uNight, uWaterQ: U.uWaterQ, uRainFall: U.uRainFall, uWind: U.uWind, uCloud: U.uCloud, uWindOff: U.uWindOff, uDay: U.uDay });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; varying vec3 vWP;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 wq = modelMatrix * vec4(transformed, 1.0);
        transformed.y += sin(wq.x*0.05 + uTime*0.8)*0.08 + cos(wq.z*0.07 + uTime*0.6)*0.08;`)
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uTime; uniform float uNight; uniform float uWaterQ; uniform float uRainFall; uniform float uWind; uniform float uCloud; uniform vec2 uWindOff; uniform float uDay; varying vec3 vWP;
        float hsh(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
        float hw(vec2 p){
          float a = 0.6 + uWind;
          float w = sin(p.x*0.21 + uTime*1.1)*cos(p.y*0.17 - uTime*0.9)*a + sin((p.x+p.y)*0.43 + uTime*1.7)*0.5;
          if (uWaterQ > 0.5) w += sin(p.x*1.3 - uTime*2.3 + p.y*0.7)*0.18*a + cos(p.y*1.7 + uTime*2.9 - p.x*0.4)*0.14*a;
          if (uWaterQ > 1.5) w += sin(p.x*3.7 + p.y*2.9 + uTime*4.1)*0.05 + cos(p.y*4.3 - p.x*3.1 - uTime*3.7)*0.05;
          return w;
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float n = sin(vWP.x*0.013 + 1.3)*cos(vWP.z*0.011);
          diffuseColor.rgb *= 0.85 + n*0.15;
        }`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        {
          vec2 p = vWP.xz;
          float e = 0.5;
          float hx = hw(p + vec2(e,0.0)) - hw(p - vec2(e,0.0));
          float hz = hw(p + vec2(0.0,e)) - hw(p - vec2(0.0,e));
          vec3 pn = normalize(vec3(-hx*0.14, 1.0, -hz*0.14));
          if (uRainFall > 0.05) {
            vec2 c = floor(p*0.9); vec2 f = fract(p*0.9) - 0.5;
            float tt = fract(uTime*1.1 + hsh(c)*7.0);
            float ring = sin((length(f) - tt*0.5)*30.0) * (1.0 - tt) * step(length(f), tt*0.5+0.05);
            pn = normalize(pn + vec3(f.x, 0.0, f.y) * ring * 0.4 * uRainFall);
          }
          normal = normalize((viewMatrix * vec4(pn, 0.0)).xyz);
        }`);
  };
  m.customProgramCacheKey = () => 'wat3';
  return m;
}

// Faz qualquer material padrão receber a luz dos postes (e a sombra das nuvens) pela posição no mundo.
// alt: força relativa (10 = normal)
export function lampify(m, alt = 10, key = 'l') {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    Object.assign(sh.uniforms, { uLampMap: U.uLampMap, uLampK: U.uLampK, uNight: U.uNight, uWorld: U.uWorld });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLW;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        {
          vec4 lw = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            lw = instanceMatrix * lw;
          #endif
          vLW = (modelMatrix * lw).xyz;
        }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vLW; uniform sampler2D uLampMap; uniform float uLampK; uniform float uNight; uniform vec2 uWorld;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          vec3 lp = texture2D(uLampMap, (vLW.xz + uWorld.y) / uWorld.x).rgb * uNight * uLampK;
          totalEmissiveRadiance += diffuseColor.rgb * lp * ${(alt / 10).toFixed(2)};
        }`);
  };
  const pk = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : () => '';
  m.customProgramCacheKey = () => pk() + '|lamp' + key + alt;
  return m;
}

// Material simples com cor por vértice (props, pessoas)
export function makeVCMaterial(opts = {}) {
  return lampify(new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 0.7, metalness: 0.05 }, opts)), 12, 'vc');
}

// Árvores e vegetação balançando com o vento
export function makeTreeMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime: U.uTime, uWind: U.uWind, uRain: U.uRain, uCloud: U.uCloud, uWindOff: U.uWindOff, uDay: U.uDay });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          #ifdef USE_INSTANCING
            vec3 ip = instanceMatrix[3].xyz;
          #else
            vec3 ip = vec3(0.0);
          #endif
          float hk = max(0.0, position.y - 1.5) / 10.0;
          float ph = ip.x*0.07 + ip.z*0.05;
          float a = (0.06 + uWind*0.35) * hk * hk;
          transformed.x += sin(uTime*1.4 + ph) * a + sin(uTime*3.7 + ph*2.0 + position.z) * a * 0.25;
          transformed.z += cos(uTime*1.1 + ph*1.3) * a * 0.7;
        }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uRain;')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.45, uRain);`);
  };
  m.customProgramCacheKey = () => 'tree2';
  return lampify(m, 9, 'tr');
}

// Pintura de carro (verniz que reflete o céu)
export function makeCarMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.3, envMapIntensity: 1.25 });
  // só a pintura (vértices brancos puros) recebe a cor de cada carro; faróis, frisos e plásticos ficam como estão
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', `
      #if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
        vColor = vec3( 1.0 );
      #endif
      #ifdef USE_COLOR
        vColor *= color;
      #endif
      #ifdef USE_INSTANCING_COLOR
        if (color.r > 0.995 && color.g > 0.995 && color.b > 0.995) vColor = instanceColor.xyz;
      #endif
      vPaint = (color.r > 0.995 && color.g > 0.995 && color.b > 0.995) ? 1.0 : 0.0;`)
      .replace('#include <common>', '#include <common>\nvarying float vPaint;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vPaint;')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.72, 0.26, vPaint);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = mix(0.05, 0.35, vPaint);`);
  };
  m.customProgramCacheKey = () => 'car2';
  return lampify(m, 13, 'car');
}
// vidros dos carros: transparentes (dá para ver os bancos), refletem o céu
export function makeCarGlassMaterial() {
  return new THREE.MeshStandardMaterial({ color: 0x1c2730, roughness: 0.04, metalness: 0.55, envMapIntensity: 1.6, transparent: true, opacity: 0.58, side: THREE.DoubleSide, depthWrite: false });
}

// Carro com textura (modelos prontos): cada carro troca a cor da pintura por um giro de matiz próprio
// (aHue, por instância); faróis, vidros, pneus e partes cinza não mudam.
export function makeTexCarMaterial(map) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.42, metalness: 0.25, envMapIntensity: 1.1 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aHue; varying float vHue;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHue = aHue;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vHue;
        vec3 hueRot(vec3 c, float a){
          const vec3 k = vec3(0.57735);
          float ca = cos(a);
          return c * ca + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - ca);
        }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          vec3 c = diffuseColor.rgb;
          float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
          float sat = mx > 0.001 ? (mx - mn) / mx : 0.0;
          // pintura: cor forte e não muito clara (faróis amarelos claros ficam como estão)
          float paint = smoothstep(0.35, 0.55, sat) * (1.0 - smoothstep(0.75, 0.95, mx * (1.0 - sat * 0.3)));
          if (vHue > 0.001) {
            vec3 h = hueRot(c, vHue * 6.2832);
            // alguns carros saem em prata, preto ou branco (as cores mais comuns no Brasil)
            float g = dot(c, vec3(0.3, 0.59, 0.11));
            if (vHue > 0.62 && vHue < 0.74) h = vec3(g * 0.9 + 0.08);
            else if (vHue >= 0.74 && vHue < 0.86) h = vec3(g * 0.25 + 0.02);
            else if (vHue >= 0.86) h = vec3(min(1.0, g * 1.3 + 0.35));
            diffuseColor.rgb = mix(c, h, paint);
          }
        }`);
  };
  m.customProgramCacheKey = () => 'tcar1';
  return lampify(m, 13, 'tc');
}

export function makeGlowMaterial() {
  return new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
}
