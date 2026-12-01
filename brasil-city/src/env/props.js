// Elementos urbanos e paisagem: árvores, postes, fiação aérea, semáforos, placas de PARE,
// pontos e abrigos de ônibus, linhas de energia. Tudo em instâncias para pesar pouco.
import * as THREE from 'three';
import { GRID, TILE, ROAD_TYPES, REGIONS, DX, DZ } from '../core/config.js';
import { G, idx, inb, cx, cz, heightAt, tileSlope } from '../core/state.js';
import { GeoBuilder } from '../engine/geobuilder.js';
import { makeVCMaterial, makeTreeMaterial, U } from '../engine/materials.js';
import { conn, isIntersection, effectiveCtrl, CTRL_SIGNAL, CTRL_STOP, isBridge, neighbor, Roads } from '../roads/roads.js';
import { roadSurfaceH } from '../roads/roadmesh.js';
import { Inter, interAt, signalState } from '../agents/traffic.js';
import { hash2 } from '../core/util.js';
import { Luzes } from './luzes.js';
import { suaviza } from '../agents/carros3d.js';

const H = TILE / 2;
// ---------- árvores ----------
// Árvore de verdade: tronco que afina e se divide em galhos (cada galho termina num tufo de folhas),
// copa feita de vários tufos irregulares com tons diferentes (mais claro em cima, mais escuro por
// dentro e embaixo) e vãos entre eles. Palmeiras com estipe anelada e folhas em arco com folíolos.
function rnd(seed) { let x = seed * 9301 + 49297; return () => { x = (x * 9301 + 49297) % 233280; return x / 233280; }; }
function tonal(hex, k) { const c = new THREE.Color(hex); return '#' + c.multiplyScalar(k).getHexString(); }
function troncoGalhos(B, R, o) {
  // o: { h altura do tronco, r raio, galhos n, abre (quanto abre), copaH, cor, inclina }
  const cor = o.cor || '#6b4a30';
  const topo = [o.inclina || 0, o.h, 0];
  // tronco em 3 pedaços afinando
  let prev = [0, 0, 0];
  for (let k = 1; k <= 3; k++) { const t = k / 3; const q = [topo[0] * t, o.h * t, 0]; B.beam(prev, q, o.r * (1 - t * 0.35), cor, 6); prev = q; }
  const pontas = [];
  for (let g = 0; g < o.galhos; g++) {
    const a = g / o.galhos * Math.PI * 2 + R() * 0.8;
    const y0 = o.h * (0.75 + R() * 0.25);
    const base = [topo[0] * y0 / o.h, y0, 0];
    const L = o.abre * (0.7 + R() * 0.5);
    const meio = [base[0] + Math.cos(a) * L * 0.55, y0 + o.copaH * 0.35, Math.sin(a) * L * 0.55];
    const fim = [base[0] + Math.cos(a) * L, y0 + o.copaH * (0.5 + R() * 0.3), Math.sin(a) * L];
    B.beam(base, meio, o.r * 0.45, cor, 5); B.beam(meio, fim, o.r * 0.3, cor, 4);
    pontas.push(fim);
  }
  return pontas;
}
function copa(B, R, pontas, o) {
  // tufos nas pontas dos galhos + tufos de preenchimento; cor varia pela altura e de tufo para tufo
  const cy = o.cy, cr = o.cr;
  const tufos = [];
  for (const p of pontas) tufos.push([p[0], p[1] + o.tufo * 0.3, p[2], o.tufo * (0.9 + R() * 0.3)]);
  for (let k = 0; k < Math.ceil(o.extra * 0.6); k++) {
    const a = R() * Math.PI * 2, rr = cr * (0.2 + R() * 0.6);
    tufos.push([Math.cos(a) * rr + (o.dx || 0), cy + (R() - 0.3) * o.alt, Math.sin(a) * rr, o.tufo * (0.75 + R() * 0.4)]);
  }
  tufos.push([o.dx || 0, cy + o.alt * 0.45, 0, o.tufo * 1.05]);   // topo
  for (const [x, y, z, r] of tufos) {
    const alto = (y - cy) / (o.alt || 1);
    const k = 0.8 + Math.max(-0.2, Math.min(0.35, alto * 0.35)) + (R() - 0.5) * 0.14;
    const cor = o.flor && R() < o.flor ? tonal(o.corFlor, 0.9 + R() * 0.2) : tonal(o.cor, k);
    B.blob(x, y, z, r, r * (o.achata || 0.72), r, cor, 5, 3, 0.32, (x * 13 + z * 7 + y) | 0);
  }
}
function palma(B, R, topo, n, comp, cor, caida = 0.7) {
  // folhas em arco: nervura com 5 pontos e folíolos dos dois lados (frente e verso)
  for (let k = 0; k < n; k++) {
    const a = k / n * Math.PI * 2 + R() * 0.4;
    const ca = Math.cos(a), sa = Math.sin(a);
    const L = comp * (0.8 + R() * 0.3), sobe = 0.5 + R() * 0.6;
    const pts = [];
    for (let i = 0; i <= 5; i++) { const t = i / 5; pts.push([topo[0] + ca * L * t, topo[1] + sobe * t * 2 - caida * L * t * t, topo[2] + sa * L * t]); }
    const c1 = tonal(cor, 0.85 + R() * 0.25), c2 = tonal(cor, 0.7);
    for (let i = 0; i < 5; i++) {
      const p0 = pts[i], p1 = pts[i + 1];
      const w = 0.55 * Math.sin((i + 0.5) / 5 * Math.PI) + 0.08;
      const px = -sa * w, pz = ca * w;
      for (const s of [1, -1]) {
        const a0 = [p0[0], p0[1], p0[2]], a1 = [p1[0], p1[1], p1[2]];
        const b1 = [p1[0] + px * s, p1[1] - w * 0.55, p1[2] + pz * s], b0 = [p0[0] + px * s * 0.8, p0[1] - w * 0.45, p0[2] + pz * s * 0.8];
        B.quad(a0, a1, b1, b0, c1); B.quad(a0, b0, b1, a1, c2);
      }
    }
  }
}
// versão leve para longe: tronco e uma ou duas copas (de perto entra a árvore completa)
function treeGeoSimples(kind) {
  const B = new GeoBuilder();
  const cor = { ipe_amarelo: '#e8b818', ipe_roxo: '#b0559a', jacaranda: '#8a6fd0', cinamomo: '#5d9a3e' }[kind] || '#3a7530';
  if (kind === 'palmeira_imperial' || kind === 'buriti' || kind === 'acai') { const h = kind === 'palmeira_imperial' ? 12 : 8.5; B.beam([0, 0, 0], [0, h, 0], 0.28, '#a8a090', 5); B.blob(0, h, 0, 3.0, 0.9, 3.0, '#4b8a32', 6, 3); }
  else if (kind === 'araucaria') { B.beam([0, 0, 0], [0, 12, 0], 0.32, '#6a4a34', 5); B.blob(0, 11.5, 0, 3.6, 1.2, 3.6, '#2c5a2a', 7, 3); }
  else if (kind === 'pinheiro') { B.beam([0, 0, 0], [0, 2, 0], 0.25, '#6b4a30', 5); B.cone(0, 1.5, 0, 2.6, 7, '#2f5a2e', 8); }
  else { const big = kind === 'figueira' || kind === 'seringueira' || kind === 'castanheira'; const h = kind === 'castanheira' ? 8 : big ? 4.2 : 3.2; B.beam([0, 0, 0], [0, h, 0], big ? 0.5 : 0.25, '#6b4a30', 5); B.blob(0, h + 1.6, 0, big ? 4.6 : 3, big ? 2.8 : 2.2, big ? 4.6 : 3, cor, 7, 4, 0.2, 2); }
  return suaviza(B.build(), 75);
}
function treeGeo(kind) {
  const B = new GeoBuilder();
  const R = rnd(kind.length * 31 + kind.charCodeAt(0));
  const trunk = '#6b4a30';
  const arvore = (h, r, galhos, abre, cor, extra = 7, o = {}) => {
    const pontas = troncoGalhos(B, R, { h, r, galhos, abre, copaH: o.alt || 2.4, cor: o.tronco || trunk, inclina: o.inclina || 0 });
    copa(B, R, pontas, { cy: h + (o.alt || 2.4) * 0.45, cr: abre, alt: o.alt || 2.4, tufo: o.tufo || 1.5, extra, cor, flor: o.flor, corFlor: o.corFlor, achata: o.achata, dx: o.inclina || 0 });
  };
  switch (kind) {
    case 'ipe_amarelo': arvore(4.0, 0.22, 5, 2.4, '#e8b818', 6, { alt: 2.0, tufo: 1.3, inclina: 0.3, flor: 0.25, corFlor: '#5c8a30' }); break;
    case 'ipe_roxo': arvore(4.0, 0.22, 5, 2.4, '#b0559a', 6, { alt: 2.0, tufo: 1.3, inclina: -0.3 }); break;
    case 'jacaranda': arvore(3.8, 0.22, 6, 2.8, '#8a6fd0', 7, { alt: 1.8, tufo: 1.3, achata: 0.6 }); break;
    case 'sibipiruna': arvore(3.4, 0.25, 6, 3.4, '#4f8a35', 8, { alt: 2.0, tufo: 1.5, achata: 0.6, flor: 0.2, corFlor: '#d8b020' }); break;
    case 'mangueira': case 'cagaita': case 'cinamomo': arvore(2.6, 0.32, 5, 2.6, kind === 'cinamomo' ? '#5d9a3e' : '#2f6b2a', 9, { alt: 3.0, tufo: 1.7, achata: 0.8 }); break;
    case 'figueira': case 'seringueira': case 'castanheira': { const h = kind === 'castanheira' ? 8 : 4.2; arvore(h, 0.5, 7, 4.2, '#3a7530', 10, { alt: 3.2, tufo: 2.0, tronco: '#7a5a40', achata: 0.65 }); if (kind === 'figueira') for (let k = 0; k < 5; k++) { const a = k * 1.3; B.beam([Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4], [Math.cos(a) * 1.0, -0.1, Math.sin(a) * 1.0], 0.2, '#7a5a40', 4); } break; }
    case 'palmeira_imperial': {
      for (let k = 0; k < 11; k++) { B.beam([0, k, 0], [0, k + 1, 0], 0.3 - k * 0.006, k % 2 ? '#b8b0a0' : '#a8a090', 7); }
      B.beam([0, 11, 0], [0, 12.6, 0], 0.26, '#5a8a3a', 7);                          // palmito verde
      palma(B, R, [0, 12.6, 0], 10, 3.4, '#4b8a32', 0.55); break;
    }
    case 'buriti': case 'acai': {
      const n = kind === 'acai' ? 3 : 1;
      for (let s = 0; s < n; s++) {
        const ox = n > 1 ? (s - 1) * 0.8 : 0, h = kind === 'acai' ? 7.5 + s : 9, ix = n > 1 ? (s - 1) * 0.5 : 0.3;
        for (let k = 0; k < 4; k++) { const t0 = k / 4, t1 = (k + 1) / 4; B.beam([ox + ix * t0 * t0, h * t0, 0], [ox + ix * t1 * t1, h * t1, 0], kind === 'acai' ? 0.1 : 0.3, '#8a7a60', 6); }
        palma(B, R, [ox + ix, h, 0], kind === 'acai' ? 7 : 11, kind === 'acai' ? 2.4 : 3.2, '#3f7a2c', kind === 'acai' ? 0.9 : 0.5);
      }
      break;
    }
    case 'araucaria': {
      B.beam([0, 0, 0], [0, 12, 0], 0.32, '#6a4a34', 6);
      // galhos em andares subindo nas pontas, com tufos achatados (a "taça" da araucária)
      for (let k = 0; k < 4; k++) { const y = 7 + k * 1.3; for (let j = 0; j < 7; j++) { const a = j / 7 * Math.PI * 2 + k * 0.5; const r = 4.0 - k * 0.8; const fim = [Math.cos(a) * r, y + 1.4, Math.sin(a) * r]; B.beam([0, y, 0], fim, 0.13, '#5a3e2a', 4); B.blob(fim[0], fim[1] + 0.2, fim[2], 1.0, 0.35, 1.0, tonal('#2c5a2a', 0.85 + R() * 0.3), 6, 3, 0.2, j + k * 7); } }
      break;
    }
    case 'pinheiro': B.beam([0, 0, 0], [0, 8.5, 0], 0.25, trunk, 5); for (let k = 0; k < 5; k++) B.cone(0, 1.5 + k * 1.3, 0, 2.6 - k * 0.42, 2.0, tonal('#2f5a2e', 0.85 + k * 0.06), 9); break;
    case 'pequizeiro': arvore(2.8, 0.28, 5, 2.6, '#5c8a3a', 6, { alt: 1.8, tufo: 1.3, inclina: 0.5, tronco: '#5a4030', achata: 0.6 }); break;
    default: arvore(3.0, 0.25, 5, 2.4, '#3f7a33', 7, { alt: 2.4, tufo: 1.5 });
  }
  // copas com sombreamento macio (sem facetas), troncos continuam com quinas
  return suaviza(B.build(), 75);
}
// ---------- mobiliário urbano ----------
function lixeiraGeo() {
  // lixeira laranja de poste (padrão das prefeituras) com tampa basculante
  const B = new GeoBuilder();
  B.beam([0, 0, 0], [0, 1.05, 0], 0.04, '#5c6066', 5);
  B.cyl(0, 0.55, 0.22, 0.22, 0.52, '#e8731c', 10, false);
  B.cyl(0, 1.07, 0.22, 0.23, 0.05, '#c75e14', 10);
  B.box(0, 0.6, 0.0, 0.08, 0.3, 0.06, '#5c6066');
  return B.build();
}
function bancoGeo() {
  // banco de praça: pés de concreto e assento/encosto de ripas de madeira
  const B = new GeoBuilder();
  for (const x of [-0.75, 0.75]) B.box(x, 0, 0, 0.12, 0.45, 0.45, '#a8a7a2');
  for (let k = 0; k < 3; k++) B.box(0, 0.45, -0.15 + k * 0.15, 1.8, 0.05, 0.12, '#8a5a35');
  for (let k = 0; k < 2; k++) B.box(0, 0.62 + k * 0.17, -0.27, 1.8, 0.12, 0.04, '#8a5a35');
  for (const x of [-0.75, 0.75]) B.box(x, 0.45, -0.27, 0.08, 0.45, 0.06, '#5c6066');
  return B.build();
}
function hidranteGeo() {
  // hidrante de coluna vermelho com tampas laterais
  const B = new GeoBuilder();
  B.cyl(0, 0, 0, 0.16, 0.08, '#8a1a14', 10);
  B.cyl(0, 0.08, 0, 0.12, 0.55, '#c8221a', 10);
  B.cone(0, 0.63, 0, 0.14, 0.14, '#c8221a', 10);
  for (const s of [-1, 1]) B.beam([s * 0.1, 0.4, 0], [s * 0.22, 0.4, 0], 0.06, '#d8d8d0', 6);
  B.beam([0, 0.4, 0.1], [0, 0.4, 0.2], 0.07, '#d8d8d0', 6);
  return B.build();
}
function bueiroGeo() {
  // boca de lobo na sarjeta: grelha de ferro e a abertura escura no meio-fio
  const B = new GeoBuilder();
  B.box(0, 0.0, 0, 1.0, 0.03, 0.5, '#2a2b2d');
  for (let k = 0; k < 7; k++) B.box(-0.42 + k * 0.14, 0.03, 0, 0.05, 0.015, 0.46, '#4a4c50');
  B.box(0, 0.03, 0.27, 1.0, 0.1, 0.04, '#18191a');
  return B.build();
}
function tampaGeo() {
  // tampa de bueiro redonda de ferro fundido, com relevo
  const B = new GeoBuilder();
  B.cyl(0, 0, 0, 0.42, 0.025, '#3c3d40', 14, true, '#45474b');
  for (let k = 0; k < 4; k++) B.box(0, 0.026, -0.27 + k * 0.18, 0.62, 0.008, 0.05, '#2e2f32');
  return B.build();
}
function placaRuaGeo() {
  // placa de nome de rua (azul com letras brancas) no alto de um poste fino
  const B = new GeoBuilder();
  B.beam([0, 0, 0], [0, 2.9, 0], 0.035, '#6c7076', 5);
  B.box(0.45, 2.55, 0, 0.9, 0.24, 0.03, '#1f4f9e');
  B.box(0.45, 2.62, 0.02, 0.7, 0.05, 0.005, '#f2f2ee');
  B.box(0.45, 2.53, 0.02, 0.55, 0.05, 0.005, '#f2f2ee');
  B.box(0, 2.25, 0.45, 0.03, 0.24, 0.9, '#1f4f9e');
  return B.build();
}
function lampGeo(kind) {
  const B = new GeoBuilder();
  if (kind === 'duplo') {
    B.beam([0, 0, 0], [0, 10, 0], 0.13, '#8a8c8e', 6);
    for (const s of [-1, 1]) { B.beam([0, 9.8, 0], [s * 2.4, 10.2, 0], 0.07, '#8a8c8e', 4); B.box(s * 2.6, 9.95, 0, 0.9, 0.25, 0.45, '#5a5c5e'); }
  } else {
    B.box(0, 0, 0, 0.32, 8.5, 0.32, '#a9a8a2');
    B.beam([0, 8.3, 0], [0, 8.7, 1.9], 0.07, '#7a7c7e', 4);
    B.box(0, 8.5, 2.1, 0.45, 0.22, 0.95, '#5a5c5e');
    // cruzeta para a fiação
    B.box(0, 7.6, 0, 1.6, 0.12, 0.12, '#8a7a66');
  }
  return B.build();
}
function signalGeo() {
  const B = new GeoBuilder();
  B.beam([0, 0, 0], [0, 5.6, 0], 0.1, '#3a3c3e', 6);
  B.beam([0, 5.4, 0], [0, 5.4, 3.2], 0.07, '#3a3c3e', 4);
  B.box(0, 4.4, 3.2, 0.42, 1.2, 0.32, '#202224');
  B.box(0, 2.0, 0.15, 0.32, 0.8, 0.25, '#202224');
  return B.build();
}
function stopSignGeo() {
  const B = new GeoBuilder();
  B.beam([0, 0, 0], [0, 2.4, 0], 0.04, '#8a8c8e', 4);
  B.setXform(0, 2.4, 0, 0);
  for (let k = 0; k < 8; k++) {
    const a0 = (k + 0.5) / 8 * Math.PI * 2, a1 = (k + 1.5) / 8 * Math.PI * 2;
    B.tri([0, 0, 0.03], [Math.cos(a0) * 0.42, Math.sin(a0) * 0.42, 0.03], [Math.cos(a1) * 0.42, Math.sin(a1) * 0.42, 0.03], '#c0201a');
    B.tri([0, 0, -0.03], [Math.cos(a1) * 0.42, Math.sin(a1) * 0.42, -0.03], [Math.cos(a0) * 0.42, Math.sin(a0) * 0.42, -0.03], '#c0201a');
  }
  B.box(0, -0.05, 0.035, 0.5, 0.1, 0.01, '#ffffff');
  return B.build();
}
function speedSignGeo() {
  const B = new GeoBuilder();
  B.beam([0, 0, 0], [0, 2.3, 0], 0.04, '#8a8c8e', 4);
  B.setXform(0, 2.55, 0, 0);
  const ring = (r0, r1, z, col) => { for (let k = 0; k < 14; k++) { const a0 = k / 14 * Math.PI * 2, a1 = (k + 1) / 14 * Math.PI * 2; B.quad([Math.cos(a0) * r1, Math.sin(a0) * r1, z], [Math.cos(a1) * r1, Math.sin(a1) * r1, z], [Math.cos(a1) * r0, Math.sin(a1) * r0, z], [Math.cos(a0) * r0, Math.sin(a0) * r0, z], col); } };
  ring(0.0, 0.26, 0.035, '#f4f4f0'); ring(0.26, 0.36, 0.035, '#c0201a');
  B.box(-0.06, -0.09, 0.04, 0.05, 0.18, 0.01, '#202020'); B.box(0.07, -0.09, 0.04, 0.09, 0.18, 0.01, '#202020');
  ring(0.0, 0.36, -0.035, '#9a9c9e');
  return B.build();
}
function shelterGeo() {
  const B = new GeoBuilder();
  for (const s of [-1, 1]) B.box(s * 1.6, 0, -0.4, 0.1, 2.5, 0.1, '#5a6066');
  B.box(0, 2.5, 0, 3.6, 0.12, 1.6, '#2e86c1');
  B.box(0, 0.5, -0.65, 3.2, 1.8, 0.05, '#9fc0d0');
  B.box(0, 0.45, -0.3, 2.6, 0.08, 0.4, '#7a5a40');
  B.box(1.9, 0, 0.5, 0.06, 2.8, 0.06, '#5a6066');
  B.box(1.9, 2.4, 0.5, 0.5, 0.5, 0.05, '#2e86c1');
  return B.build();
}
function rockGeo(seed) {
  const B = new GeoBuilder();
  B.blob(0, 0.5, 0, 1.4, 0.95, 1.1, seed === 1 ? '#7d776c' : '#8a8478', 7, 4, 0.35, seed * 3.1);
  B.blob(0.9, 0.25, 0.5, 0.7, 0.5, 0.6, '#6f6a60', 5, 3, 0.3, seed * 7.7);
  return B.build();
}
function poleGeo() {
  const B = new GeoBuilder();
  B.beam([0, 0, 0], [0, 11, 0], 0.16, '#8f8a80', 6);
  B.box(0, 10.4, 0, 2.6, 0.18, 0.18, '#7a6a56');
  return B.build();
}

export const Props = {
  scene: null, settings: null, dirty: true, lastCam: new THREE.Vector3(1e9, 0, 0), meshes: {}, lines: null, signals: [], lampPos: [],
  init(scene, settings) {
    this.scene = scene; this.settings = settings;
    for (const m of Object.values(this.meshes)) { scene.remove(m); m.geometry.dispose(); }
    if (this.lines) { scene.remove(this.lines); this.lines.geometry.dispose(); }
    this.meshes = {}; this.signals = [];
    const mat = makeVCMaterial({ roughness: 0.85 });
    const reg = REGIONS[G.region] || REGIONS.sudeste;
    this.treeKinds = [...new Set([...reg.trees, 'mangueira', 'figueira'])];
    const treeMat = makeTreeMaterial();
    const mk = (name, geo, cap, shadow = true, material = mat) => {
      const m = new THREE.InstancedMesh(geo, material, cap);
      m.count = 0; m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true;
      scene.add(m); this.meshes[name] = m; return m;
    };
    for (const k of this.treeKinds) { mk('t_' + k, treeGeo(k), 9000, true, treeMat).receiveShadow = false; mk('tl_' + k, treeGeoSimples(k), 9000, true, treeMat).receiveShadow = false; }
    mk('lamp', lampGeo('simples'), 5000); mk('lamp2', lampGeo('duplo'), 2000);
    mk('signal', signalGeo(), 2000); mk('stop', stopSignGeo(), 2000, false); mk('vel', speedSignGeo(), 2000, false);
    mk('shelter', shelterGeo(), 600); mk('pole', poleGeo(), 4000);
    mk('rock1', rockGeo(1), 6000); mk('rock2', rockGeo(2), 6000);
    mk('lixeira', lixeiraGeo(), 4000, false); mk('banco', bancoGeo(), 2500); mk('hidrante', hidranteGeo(), 2500, false);
    mk('bueiro', bueiroGeo(), 6000, false); mk('tampa', tampaGeo(), 4000, false); mk('placaRua', placaRuaGeo(), 2500, false);
    // luzes: lâmpadas e manchas de luz no chão
    const g1 = new THREE.PlaneGeometry(1, 1); g1.rotateX(-Math.PI / 2);
    const pool = new THREE.MeshBasicMaterial({ map: radialTex(), color: 0xffd9a0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0 });
    const pm = new THREE.InstancedMesh(g1, pool, 7000); pm.count = 0; pm.frustumCulled = false; pm.renderOrder = 3; scene.add(pm); this.meshes.pool = pm;
    const bulb = new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0 });
    const bg = new THREE.SphereGeometry(0.45, 6, 4);
    const bm = new THREE.InstancedMesh(bg, bulb, 7000); bm.count = 0; bm.frustumCulled = false; scene.add(bm); this.meshes.bulb = bm;
    // luzes do semáforo
    const sl = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
    const sg = new THREE.BoxGeometry(0.3, 0.3, 0.12);
    const sm = new THREE.InstancedMesh(sg, sl, 2000); sm.count = 0; sm.frustumCulled = false;
    sm.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(2000 * 3), 3);
    scene.add(sm); this.meshes.slight = sm;
    const lm = new THREE.LineBasicMaterial({ color: 0x222222, transparent: true, opacity: 0.55 });
    this.lines = new THREE.LineSegments(new THREE.BufferGeometry(), lm);
    this.lines.frustumCulled = false;
    scene.add(this.lines);
    this.dirty = true;
  },
  update(camPos, force) {
    const moved = camPos.distanceTo(this.lastCam) > this.settings.drawDist * 0.25;
    const now = performance.now();
    if (!force && !moved && (!this.dirty || now - (this.lastT || 0) < 1200)) return;
    this.lastT = now;
    this.dirty = false; this.lastCam.copy(camPos);
    this.rebuild(camPos);
  },
  rebuild(camPos) {
    const D2 = (this.settings.drawDist * 1.1) ** 2;
    const lodT = (this.settings.drawDist * 0.85) ** 2;
    const cnt = {};
    for (const k of Object.keys(this.meshes)) cnt[k] = 0;
    const put = (name, x, y, z, rot = 0, s = 1) => {
      const m = this.meshes[name];
      const k = cnt[name];
      if (k >= m.instanceMatrix.count) return;
      _o.position.set(x, y, z); _o.rotation.set(0, rot, 0); _o.scale.set(s, s, s); _o.updateMatrix();
      m.setMatrixAt(k, _o.matrix); cnt[name] = k + 1;
    };
    const near = (x, z) => { const dx = x - camPos.x, dz = z - camPos.z; return dx * dx + dz * dz < D2; };
    const dens = this.settings.trees;
    // árvores completas só até perto (qualidade da vegetação acompanha a das construções)
    const treeD2 = Math.min(260, this.settings.lodDist * 0.4) ** 2;
    const lines = [];
    this.lampPos = [];
    const kinds = this.treeKinds;
    for (let z = 0; z < GRID; z++) for (let x = 0; x < GRID; x++) {
      const i = z * GRID + x;
      const ox = cx(x), oz = cz(z);
      if (!near(ox, oz)) continue;
      // árvores do terreno
      if (G.tree[i] && !G.road[i] && G.bld[i] < 0) {
        const tv = G.tree[i], mata = tv > 6 && tv <= 12, flora = tv > 12;
        const n = G.misc[i] === 2 || mata ? 3 : flora ? 3 : 1 + (hash2(x, z, 1) < 0.4 ? 1 : 0);
        for (let k = 0; k < n; k++) {
          if (hash2(x, z, 20 + k) > dens) continue;
          const px = ox + (hash2(x, z, 2 + k) - 0.5) * TILE * 0.75, pz = oz + (hash2(x, z, 5 + k) - 0.5) * TILE * 0.75;
          const kind = kinds[((tv - 1) % 6 + k) % kinds.length];
          const d2t = (px - camPos.x) ** 2 + (pz - camPos.z) ** 2;
          const far = d2t > lodT;
          if (far && k > 0) continue;
          put((d2t > treeD2 ? 'tl_' : 't_') + kind, px, heightAt(px, pz) - 0.2, pz, hash2(x, z, 9 + k) * 6.28, (0.75 + hash2(x, z, 11 + k) * 0.5) * (mata ? 1.3 : flora ? 0.42 : 1));
        }
      }
      // pedras nas encostas íngremes e nos barrancos de rio
      if (!G.road[i] && G.bld[i] < 0 && !G.water[i]) {
        const sl = tileSlope(x, z);
        let bank = false;
        if (sl > 1.2) for (let d = 0; d < 4 && !bank; d++) { const nx2 = x + DX[d], nz2 = z + DZ[d]; if (inb(nx2, nz2) && G.water[idx(nx2, nz2)]) bank = true; }
        if (sl > 3.0 || bank) {
          const nr = Math.min(4, 1 + Math.floor((sl - 2.5) * 0.8) + (bank ? 1 : 0));
          for (let k = 0; k < nr; k++) {
            if (hash2(x, z, 60 + k) > 0.75) continue;
            const px = ox + (hash2(x, z, 61 + k) - 0.5) * TILE * 0.8, pz = oz + (hash2(x, z, 63 + k) - 0.5) * TILE * 0.8;
            put(hash2(x, z, 65 + k) < 0.5 ? 'rock1' : 'rock2', px, heightAt(px, pz) - 0.35, pz, hash2(x, z, 66 + k) * 6.28, 0.5 + hash2(x, z, 67 + k) * (bank ? 0.8 : 1.4));
          }
        }
      }
      if (!G.road[i]) {
        // energia e água chegam pela rede das ruas: sem postes de linha, torres ou fios
        continue;
      }
      // ---- elementos da via ----
      const T = ROAD_TYPES[G.road[i]];
      const m = conn(i);
      const straight = m === 5 || m === 10;
      const bridge = isBridge(i);
      const a = T.asphalt / 2;
      if (straight && bridge) {
        // ponte: postes de luz nas calçadas (alternando os lados) e placa na entrada
        const ns = m === 5;
        const along = ns ? z : x;
        if (along % 2 === 0) {
          const side = (along / 2) % 2 === 0 ? 1 : -1;
          const off = a + (T.key === 'rodovia' ? 0.6 : 1.3);
          const px = ns ? ox + side * off : ox, pz = ns ? oz : oz + side * off;
          const rot = ns ? (side > 0 ? -Math.PI / 2 : Math.PI / 2) : (side > 0 ? Math.PI : 0);
          put('lamp', px, roadSurfaceH(px, pz) + 0.28, pz, rot);
          this.lampPos.push([px - (ns ? side * 2.1 : 0), pz - (ns ? 0 : side * 2.1), 8.4]);
        }
        for (const d of ns ? [0, 2] : [1, 3]) {
          const nx2 = x + DX[d], nz2 = z + DZ[d];
          if (!inb(nx2, nz2) || isBridge(idx(nx2, nz2)) || !G.road[idx(nx2, nz2)]) continue;
          // placa de velocidade na cabeceira, do lado direito de quem entra
          const sgn = d === 0 || d === 3 ? -1 : 1;
          const px = ns ? ox + a + 1.2 : ox + sgn * (TILE / 2 + 2), pz = ns ? oz + sgn * (TILE / 2 + 2) : oz - a - 1.2;
          put('vel', px, roadSurfaceH(px, pz) + 0.2, pz, ns ? (sgn > 0 ? 0 : Math.PI) : (sgn > 0 ? Math.PI / 2 : -Math.PI / 2));
        }
      }
      if (straight && !bridge) {
        const ns = m === 5;
        const lv = G.landValue[i];
        if (T.key === 'grande' && (x + z) % 2 === 0) {
          put('lamp2', ox, roadSurfaceH(ox, oz) + 0.2, oz, ns ? 0 : Math.PI / 2);
          this.lampPos.push([ox - (ns ? 2.6 : 0), oz - (ns ? 0 : 2.6), 10]); this.lampPos.push([ox + (ns ? 2.6 : 0), oz + (ns ? 0 : 2.6), 10]);
        } else if (T.sidewalk || (x + z) % 2 === 0) {
          // bairros simples: postes sempre do mesmo lado com fiação aérea; nos outros, alternados
          const fio = T.sidewalk && lv < 0.42 && T.cls <= 2;
          const side = fio ? 1 : (((ns ? z : x) % 2 === 0) ? 1 : -1);
          const off = a + 0.5;
          const px = ns ? ox + side * off : ox, pz = ns ? oz : oz + side * off;
          const rot = ns ? (side > 0 ? -Math.PI / 2 : Math.PI / 2) : (side > 0 ? Math.PI : 0);
          put('lamp', px, roadSurfaceH(px, pz) + 0.2, pz, rot);
          const lx = px - (ns ? side * 2.1 : 0), lz = pz - (ns ? 0 : side * 2.1);
          this.lampPos.push([lx, lz, 8.4]);
        }
        // placa de velocidade máxima (regulamentação R-19) de vez em quando
        if (T.sidewalk && (x * 3 + z * 5) % 11 === 0) {
          const side = ((ns ? z : x) % 2 === 0) ? -1 : 1;
          const off = a + 0.7;
          const px = ns ? ox + side * off : ox - 4, pz = ns ? oz - 4 : oz + side * off;
          put('vel', px, roadSurfaceH(px, pz) + 0.2, pz, ns ? (side > 0 ? Math.PI : 0) : (side > 0 ? -Math.PI / 2 : Math.PI / 2));
        }
        // mobiliário da calçada e da sarjeta (escolhido pela posição: não muda de lugar)
        if (T.sidewalk && !bridge) {
          const along = ns ? z : x;
          const curb = (sd) => [ns ? ox + sd * (a + 0.45) : ox, ns ? oz : oz + sd * (a + 0.45)];
          const rotS = (sd) => ns ? (sd > 0 ? -Math.PI / 2 : Math.PI / 2) : (sd > 0 ? Math.PI : 0);
          // boca de lobo na sarjeta dos dois lados, a cada dois lotes
          if (along % 2 === 1) for (const sd of [-1, 1]) { const px = ns ? ox + sd * (a - 0.3) : ox + 3.5, pz = ns ? oz + 3.5 : oz + sd * (a - 0.3); put('bueiro', px, roadSurfaceH(px, pz) + 0.005, pz, rotS(sd)); }
          // tampa de bueiro no meio da pista
          if (hash2(x, z, 71) < 0.18) { const px = ox + (ns ? (hash2(x, z, 72) - 0.5) * a : 2), pz = oz + (ns ? 2 : (hash2(x, z, 72) - 0.5) * a); put('tampa', px, roadSurfaceH(px, pz) + 0.004, pz, hash2(x, z, 73) * 6); }
          // lixeira e hidrante na calçada, perto do meio-fio
          if (hash2(x, z, 74) < 0.3) { const sd = hash2(x, z, 75) < 0.5 ? 1 : -1; const [px, pz] = curb(sd); const p2x = ns ? px : px - 5, p2z = ns ? pz - 5 : pz; put('lixeira', p2x, roadSurfaceH(p2x, p2z) + 0.2, p2z, rotS(sd)); }
          if (hash2(x, z, 76) < 0.12) { const sd = hash2(x, z, 77) < 0.5 ? 1 : -1; const [px, pz] = curb(sd); const p2x = ns ? px : px + 4.5, p2z = ns ? pz + 4.5 : pz; put('hidrante', p2x, roadSurfaceH(p2x, p2z) + 0.2, p2z, rotS(sd)); }
          // bancos onde a calçada é larga e o bairro é de comércio ou praça
          if (lv > 0.4 && H - a > 3 && hash2(x, z, 78) < 0.16) { const sd = hash2(x, z, 79) < 0.5 ? 1 : -1; const off = a + (H - a) * 0.62; const px = ns ? ox + sd * off : ox - 2, pz = ns ? oz - 2 : oz + sd * off; put('banco', px, roadSurfaceH(px, pz) + 0.2, pz, rotS(-sd)); }
        }
        // árvores na calçada nos bairros valorizados
        if (T.sidewalk && T.cls <= 3 && lv > 0.48 && hash2(x, z, 31) < 0.55 * dens) {
          const side = ((ns ? z : x) % 2 === 0) ? -1 : 1;
          const off = a + (H - a) * 0.55;
          const px = ns ? ox + side * off : ox + 3, pz = ns ? oz + 3 : oz + side * off;
          const kind = kinds[Math.floor(hash2(x, z, 32) * Math.min(4, kinds.length))];
          put('t_' + kind, px, roadSurfaceH(px, pz), pz, hash2(x, z, 33) * 6, 0.6);
        }
      }
      if (isIntersection(i)) {
        const ctrl = effectiveCtrl(i);
        // placa com o nome da rua num canto do cruzamento
        if (T.sidewalk && hash2(x, z, 80) < 0.7) { const d = Math.floor(hash2(x, z, 81) * 4); const sx = d & 1 ? 1 : -1, sz = d & 2 ? 1 : -1; const px = ox + sx * (a + 1.1), pz = oz + sz * (a + 1.1); put('placaRua', px, roadSurfaceH(px, pz) + 0.2, pz, (d * Math.PI) / 2); }
        if (ctrl === CTRL_SIGNAL) {
          const I = interAt(i);
          for (let d = 0; d < 4; d++) {
            if (!(m & (1 << d))) continue;
            // poste no canto à direita de quem chega pelo braço d
            const hd = (d + 2) % 4;
            const rx = -DZ[hd], rz = DX[hd];
            const am = Math.max(a, ROAD_TYPES[G.road[neighbor(i, d)]].asphalt / 2);
            const px = ox + DX[d] * (am + 0.8) + rx * (am + 0.9), pz = oz + DZ[d] * (am + 0.8) + rz * (am + 0.9);
            const rot = Math.atan2(-rx, -rz);
            put('signal', px, roadSurfaceH(px, pz) + 0.2, pz, rot);
            this.signals.push({ I, side: d, x: px - rx * 3.2, z: pz - rz * 3.2, y: roadSurfaceH(px, pz) + 5.0, rot });
          }
        } else if (ctrl === CTRL_STOP) {
          const I = interAt(i);
          for (let d = 0; d < 4; d++) {
            if (!(m & (1 << d)) || I.major[d]) continue;
            const hd = (d + 2) % 4;
            const rx = -DZ[hd], rz = DX[hd];
            const am = Math.max(a, ROAD_TYPES[G.road[neighbor(i, d)]].asphalt / 2);
            const px = ox + DX[d] * (am + 0.6) + rx * (am + 0.6), pz = oz + DZ[d] * (am + 0.6) + rz * (am + 0.6);
            put('stop', px, roadSurfaceH(px, pz) + 0.2, pz, Math.atan2(DX[d], DZ[d]));
          }
        }
      }
      if (G.stops.has(i)) {
        // abrigo de ônibus no lado da calçada
        const ns = m === 5 || !(m & 10);
        const side = hash2(x, z, 40) < 0.5 ? 1 : -1;
        const off = a + (H - a) * 0.55;
        const px = ns ? ox + side * off : ox, pz = ns ? oz : oz + side * off;
        const rot = ns ? (side > 0 ? -Math.PI / 2 : Math.PI / 2) : (side > 0 ? Math.PI : 0);
        put('shelter', px, roadSurfaceH(px, pz) + 0.2, pz, rot);
        G.stops.get(i).pos = [px, pz];
      }
    }
    for (const k of Object.keys(this.meshes)) {
      const m = this.meshes[k];
      if (k === 'pool' || k === 'bulb' || k === 'slight') continue;
      m.count = cnt[k] || 0; m.instanceMatrix.needsUpdate = true;
    }
    // luzes dos postes
    const pm = this.meshes.pool, bm = this.meshes.bulb;
    let n = 0;
    for (const [lx, lz, h] of this.lampPos) {
      if (n >= pm.instanceMatrix.count) break;
      const y = roadSurfaceH(lx, lz);
      _o.position.set(lx, y + 0.25, lz); _o.rotation.set(0, 0, 0); _o.scale.set(19, 1, 19); _o.updateMatrix(); pm.setMatrixAt(n, _o.matrix);
      _o.position.set(lx, y + h - 0.1, lz); _o.scale.set(1.1, 0.45, 1.1); _o.updateMatrix(); bm.setMatrixAt(n, _o.matrix);
      n++;
    }
    // a mancha de luz agora é o mapa de luz (acompanha o relevo); as placas planas ficam desligadas
    pm.count = 0; bm.count = n;
    Luzes.update(this.settings.lightDecals ? this.lampPos : []);
    pm.instanceMatrix.needsUpdate = true; bm.instanceMatrix.needsUpdate = true;
    // fios
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
    this.lines.geometry.dispose(); this.lines.geometry = geo;
    this.signalsVer = Roads.version;
  },
  // cores dos semáforos e brilho à noite (todo quadro)
  frame() {
    const night = U.uNight.value;
    this.meshes.pool.material.opacity = 0.42 * night;
    this.meshes.bulb.material.opacity = Math.min(1, night * 1.5);
    const sm = this.meshes.slight;
    let k = 0;
    for (const s of this.signals) {
      if (k >= sm.instanceMatrix.count - 1) break;
      const st = signalState(s.I, s.side);
      const yOff = st === 2 ? -0.35 : st === 1 ? 0 : 0.35;
      _o.position.set(s.x - Math.sin(s.rot) * 0.18, s.y + yOff, s.z - Math.cos(s.rot) * 0.18);
      _o.rotation.set(0, s.rot, 0); _o.scale.set(1, 1, 1); _o.updateMatrix();
      sm.setMatrixAt(k, _o.matrix);
      const b = 1.4 + night;
      if (st === 2) sm.instanceColor.setXYZ(k, 0.1 * b, 1.0 * b, 0.35 * b);
      else if (st === 1) sm.instanceColor.setXYZ(k, 1.0 * b, 0.75 * b, 0.05);
      else sm.instanceColor.setXYZ(k, 1.0 * b, 0.08, 0.05);
      k++;
    }
    sm.count = k; sm.instanceMatrix.needsUpdate = true; sm.instanceColor.needsUpdate = true;
  },
  markDirty() { this.dirty = true; this.signals = []; }
};
// os semáforos são listados de novo a cada reconstrução
const _rb = Props.rebuild;
Props.rebuild = function (camPos) { this.signals = []; _rb.call(this, camPos); };

const _o = new THREE.Object3D();
function sag(out, a, b, depth) {
  const n = 6;
  for (let k = 0; k < n; k++) {
    const t0 = k / n, t1 = (k + 1) / n;
    const y0 = a[1] + (b[1] - a[1]) * t0 - Math.sin(Math.PI * t0) * depth;
    const y1 = a[1] + (b[1] - a[1]) * t1 - Math.sin(Math.PI * t1) * depth;
    out.push(a[0] + (b[0] - a[0]) * t0, y0, a[2] + (b[2] - a[2]) * t0, a[0] + (b[0] - a[0]) * t1, y1, a[2] + (b[2] - a[2]) * t1);
  }
}
function radialTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export { Inter };
