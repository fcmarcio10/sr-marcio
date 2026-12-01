// Miniaturas da barra de construção feitas a partir dos próprios modelos 3D do jogo: cada construção
// é desenhada uma vez numa cena à parte (vista isométrica, luz padrão de dia, fundo transparente) e a
// imagem fica guardada. Enquanto a foto não fica pronta, o botão mostra o desenho simples.
import * as THREE from 'three';
import { R } from '../engine/renderer.js';
import { buildModelGeometry } from '../buildings/procgen.js';
import { G } from '../core/state.js';

const TAM = 96;
const fotos = new Map();     // chave do modelo -> dataURL
const fila = [];
let cena = null, cam = null, rt = null, mat = null, tela = null, rodando = false;

function prepara() {
  cena = new THREE.Scene();
  cena.add(new THREE.HemisphereLight(0xdfeaff, 0x6b5a45, 1.4));
  const sol = new THREE.DirectionalLight(0xfff2dd, 2.2); sol.position.set(-0.6, 1.2, 0.9); cena.add(sol);
  cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 2000);
  rt = new THREE.WebGLRenderTarget(TAM * 2, TAM * 2, { samples: 4 });
  mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 });
  tela = document.createElement('canvas'); tela.width = TAM * 2; tela.height = TAM * 2;
}
function fotografa(model) {
  if (!cena) prepara();
  const geo = buildModelGeometry(model, 0, G.region || 'sudeste');
  geo.computeBoundingBox();
  const bb = geo.boundingBox, c = new THREE.Vector3(), s = new THREE.Vector3();
  bb.getCenter(c); bb.getSize(s);
  const mesh = new THREE.Mesh(geo, mat);
  cena.add(mesh);
  // vista de três quartos, de cima, enquadrando o modelo inteiro
  const dir = new THREE.Vector3(1, 0.95, 1.25).normalize();
  const raio = Math.max(s.x, s.z, s.y * 1.1) * 0.62 + 1;
  cam.left = -raio; cam.right = raio; cam.top = raio; cam.bottom = -raio;
  cam.position.copy(c).addScaledVector(dir, 600); cam.lookAt(c); cam.updateProjectionMatrix();
  const r = R.renderer;
  const antes = r.getRenderTarget(), corAntes = new THREE.Color(), alfa = r.getClearAlpha(), tm = r.toneMapping;
  r.getClearColor(corAntes);
  r.setRenderTarget(rt); r.setClearColor(0x000000, 0); r.toneMapping = THREE.NoToneMapping; r.clear();
  r.render(cena, cam);
  const px = new Uint8Array(TAM * 2 * TAM * 2 * 4);
  r.readRenderTargetPixels(rt, 0, 0, TAM * 2, TAM * 2, px);
  r.setRenderTarget(antes); r.setClearColor(corAntes, alfa); r.toneMapping = tm;
  cena.remove(mesh); geo.dispose();
  const x = tela.getContext('2d'), img = x.createImageData(TAM * 2, TAM * 2);
  // a imagem lida vem de cabeça para baixo
  for (let y = 0; y < TAM * 2; y++) img.data.set(px.subarray((TAM * 2 - 1 - y) * TAM * 8, (TAM * 2 - y) * TAM * 8), y * TAM * 8);
  x.clearRect(0, 0, TAM * 2, TAM * 2); x.putImageData(img, 0, 0);
  return tela.toDataURL('image/png');
}
function roda() {
  if (!fila.length) { rodando = false; return; }
  rodando = true;
  const t0 = performance.now();
  // uma ou duas por quadro, para não travar o jogo
  while (fila.length && performance.now() - t0 < 12) {
    const m = fila.shift();
    if (fotos.has(m.key)) continue;
    try { fotos.set(m.key, fotografa(m)); } catch (_) { fotos.set(m.key, null); }
    for (const el of document.querySelectorAll(`[data-foto="${m.key}"]`)) { const u = fotos.get(m.key); if (u) el.outerHTML = `<img class="mini foto" alt="" src="${u}">`; }
  }
  requestAnimationFrame(roda);
}
// devolve a <img> da construção, ou null (e pede a foto) se ainda não estiver pronta
export function miniatura(model) {
  if (!model || !R.renderer) return null;
  const u = fotos.get(model.key);
  if (u) return `<img class="mini foto" alt="" src="${u}">`;
  if (u === null) return null;
  if (!fila.includes(model)) fila.push(model);
  if (!rodando) requestAnimationFrame(roda);
  return null;
}
export const _fotos = fotos;
