// Vagas de estacionamento como coisas de verdade: cada vaga tem posição, direção, tamanho, tipo e estado
// (livre, reservada, ocupada; indisponível perto de cruzamento/ponto/ponte; restrita: carga e descarga,
// idoso, moto, garagem da casa). Vagas na rua vêm do tipo da via; vagas dos prédios e dos estacionamentos
// vêm do próprio desenho da construção (procgen registra cada vaga desenhada).
// Ocupação fica salva no estado da cidade (G.vagaOcup: vaga -> carro; G.vagaRes: vaga -> carro reservando).
import { GRID, TILE, ROAD_TYPES, DX, DZ } from '../core/config.js';
import { G, cx, cz } from '../core/state.js';
import { conn, isIntersection, isBridge } from './roads.js';

const FACE_ROT = [Math.PI, Math.PI / 2, 0, -Math.PI / 2];
const cacheRua = new Map();
let cacheVer = -1;
export const COMP_PARALELA = 5.6;

// vagas de um lote de rua (lista; vazia se o tipo não tem vaga ou o lote não é reto)
export function vagasDoLote(i, versao) {
  if (versao !== undefined && versao !== cacheVer) { cacheRua.clear(); cacheVer = versao; }
  let l = cacheRua.get(i);
  if (l) return l;
  l = [];
  cacheRua.set(i, l);
  const T = ROAD_TYPES[G.road[i]];
  if (!T || !T.vagas || isBridge(i) || isIntersection(i)) return l;
  const m = conn(i);
  if (m !== 5 && m !== 10) return l;
  if (G.stops && G.stops.has(i)) return l;     // ponto de ônibus: sem vaga
  const ns = m === 5, x = i % GRID, z = (i / GRID) | 0, ox = cx(x), oz = cz(z);
  // ponta perto de cruzamento (faixa de pedestre e conversão): sem vaga daquele lado
  const fimA = isIntersection(i - (ns ? GRID : 1)), fimB = isIntersection(i + (ns ? GRID : 1));
  const V = T.vagas;
  const incl = V.tipo === 'inclinada';
  const passo = incl ? 3.4 : V.so === 'carga' ? 8.2 : COMP_PARALELA + 0.4;
  const n = Math.floor((TILE - 1.2) / passo);
  for (const lado of V.lados) {
    for (let k = 0; k < n; k++) {
      const t = -((n - 1) * passo) / 2 + k * passo;     // posição ao longo do lote
      if ((fimA && t < -TILE / 2 + passo * 0.9) || (fimB && t > TILE / 2 - passo * 0.9)) continue;
      const lat = lado * (V.d0 + V.larg / 2);
      // sentido de quem estaciona do lado: mão da direita (quem vai para +z roda do lado -x)
      const hx = ns ? 0 : lado, hz = ns ? -lado : 0;
      let yaw = Math.atan2(hx, hz);
      // inclinada: o carro fica paralelo aos riscos (sentido da mão + bico virado para o meio-fio)
      if (incl) yaw = ns ? Math.atan2(lado, -lado) : Math.atan2(lado, lado);
      let sub = V.so === 'carga' ? 'carga' : 'comum';
      if (V.carga && (k + (lado > 0 ? 0 : 1)) % 3 === 2) sub = 'carga';
      else if (V.carga && k === 0 && lado < 0) sub = 'moto';
      l.push({ id: i * 16 + (lado > 0 ? 0 : 8) + k, i, x: ns ? ox + lat : ox + t, z: ns ? oz + t : oz + lat, yaw, hx, hz, lado, tipo: 'rua', sub, incl, comp: incl ? 4.6 : V.so === 'carga' ? 7.8 : COMP_PARALELA, larg: V.larg, ns, t });
    }
  }
  return l;
}

// vagas de uma construção a partir das vagas desenhadas no modelo (coordenadas locais) -> mundo
export function vagasDoPredio(b, geo) {
  const lst = geo && geo.userData && geo.userData.vagas;
  if (!lst || !lst.length) return [];
  const rot = FACE_ROT[b.face], cs = Math.cos(rot), sn = Math.sin(rot);
  return lst.map((q, k) => ({
    id: 1e7 + b.id * 256 + k, i: b.acc, b: b.id, tipo: q.publico ? 'publico' : 'predio', sub: q.sub || 'comum',
    x: b.wx + q.x * cs + q.z * sn, z: b.wz - q.x * sn + q.z * cs, y: b.y, yaw: (q.yaw || 0) + rot, comp: q.comp || 4.8, larg: q.larg || 2.5, baia: true, oculta: !!q.oculta
  }));
}

export function estadoVaga(id) {
  if (G.vagaOcup && G.vagaOcup[id] !== undefined) return 'ocupada';
  if (G.vagaRes && G.vagaRes[id] !== undefined) return 'reservada';
  return 'livre';
}
export function vagaLivre(id) { return estadoVaga(id) === 'livre'; }
void DX; void DZ;
