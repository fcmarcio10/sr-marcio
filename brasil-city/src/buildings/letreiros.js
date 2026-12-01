// Letreiros com texto em português de verdade (nomes inventados): cada texto é escrito uma vez numa
// textura grande (atlas) e os letreiros das construções usam um pedaço dela. À noite acendem.
import * as THREE from 'three';
import { U } from '../engine/materials.js';

const NOMES = {
  mercadinho: ['MERCADINHO SÃO JOSÉ', 'MERCADINHO DO BAIRRO', 'EMPÓRIO BOA VIZINHA', 'MERCEARIA DOIS IRMÃOS'],
  padaria: ['PADARIA PÃO DOURADO', 'PANIFICADORA TRIGO BOM', 'PADARIA NOSSA SENHORA', 'PADARIA DO JOÃO'],
  farmacia: ['FARMÁCIA SAÚDE', 'DROGARIA POPULAR', 'FARMÁCIA BEM-ESTAR', 'FARMÁCIA DO POVO'],
  farmacia_rede: ['DROGARIA BEM VIVER', 'DROGASUL', 'DROGARIA VIDA'],
  lanchonete: ['LANCHONETE E PASTELARIA', 'PASTEL DA FEIRA', 'LANCHES DO ZÉ', 'CALDO DE CANA'],
  boteco: ['BAR DO TONHO', 'BOTECO DA ESQUINA', 'BAR E MERCEARIA', 'BAR DO CHICO'],
  restaurante: ['RESTAURANTE SABOR CASEIRO', 'COMIDA MINEIRA', 'SELF-SERVICE', 'RESTAURANTE TEMPERO'],
  pizzaria: ['PIZZARIA FORNO A LENHA', 'PIZZARIA BELLA', 'PIZZARIA DO BAIRRO'],
  loja_roupas: ['MODA E ESTILO', 'BOUTIQUE ALEGRIA', 'CONFECÇÕES MARIA', 'JEANS E CIA'],
  material_construcao: ['MATERIAL DE CONSTRUÇÃO', 'DEPÓSITO CONSTRUFORTE', 'CASA DO CONSTRUTOR'],
  oficina: ['OFICINA MECÂNICA', 'AUTO CENTER', 'FUNILARIA E PINTURA', 'BORRACHARIA'],
  salao: ['SALÃO DE BELEZA', 'STUDIO CABELO E CIA', 'BARBEARIA DO BAIRRO'],
  acougue: ['AÇOUGUE BOI BOM', 'CASA DE CARNES', 'AÇOUGUE SÃO JORGE'],
  hortifruti: ['HORTIFRÚTI', 'SACOLÃO DA FEIRA', 'VERDURAS E FRUTAS'],
  petshop: ['PET SHOP', 'BANHO E TOSA', 'AMIGO BICHO'],
  eletro: ['ELETRO MÓVEIS', 'CASA DOS ELETRODOMÉSTICOS', 'MÓVEIS E ELETRO'],
  supermercado: ['SUPERMERCADO', 'SUPERMERCADO BOM PREÇO', 'SUPER ECONOMIA'],
  atacadao: ['ATACADISTA', 'ATACADÃO DO POVO', 'ATACAREJO'],
  posto: ['POSTO', 'AUTO POSTO', 'POSTO BR-101'],
  concessionaria: ['VEÍCULOS NOVOS E USADOS', 'CONCESSIONÁRIA'],
  academia: ['ACADEMIA', 'ACADEMIA CORPO EM FORMA', 'FIT CENTER'],
  loja_departamento: ['LOJAS DO POVO', 'MAGAZINE', 'LOJAS BRASIL'],
  shopping: ['SHOPPING CENTER', 'SHOPPING DA CIDADE'],
  galeria: ['GALERIA COMERCIAL', 'CENTRO COMERCIAL'],
  lava_rapido: ['LAVA-RÁPIDO', 'LAVA JATO', 'ESTÉTICA AUTOMOTIVA'],
  hotel: ['HOTEL', 'HOTEL CENTRAL', 'POUSADA'],
  churrascaria: ['CHURRASCARIA RODÍZIO', 'CHURRASCARIA GAÚCHA']
};
// texto do letreiro de um modelo (varia com a variante)
export function textoDe(model, variant) {
  const l = NOMES[model.key];
  if (l) return l[variant % l.length];
  let n = (model.nome || '').toUpperCase();
  n = n.replace(/\s*\(.*\)/, '');
  return n.length > 26 ? n.slice(0, 26).replace(/\s+\S*$/, '') : n;
}

const W = 1024, H = 2048, CW = 512, CH = 64, COLS = W / CW, ROWS = H / CH;
const cel = new Map();
let tela = null, ctx = null, tex = null;
export const Letreiros = {
  material: null,
  init() {
    if (this.material) return;
    tela = document.createElement('canvas'); tela.width = W; tela.height = H;
    ctx = tela.getContext('2d');
    tex = new THREE.CanvasTexture(tela);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.generateMipmaps = true;
    const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.35, roughness: 0.6, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.12, depthWrite: true, polygonOffset: true, polygonOffsetFactor: -2 });
    // à noite as letras acendem
    m.onBeforeRender = () => { m.emissiveIntensity = 0.12 + (U.uNight ? U.uNight.value : 0) * 1.1; };
    this.material = m;
  },
  // pedaço da textura com o texto (u0, v0, u1, v1)
  cela(texto, cor) {
    this.init();
    const k = texto + '|' + cor;
    let c = cel.get(k);
    if (c) return c;
    const n = cel.size;
    if (n >= COLS * ROWS) return cel.values().next().value;
    const x = (n % COLS) * CW, y = Math.floor(n / COLS) * CH;
    ctx.clearRect(x, y, CW, CH);
    let fs = 46;
    ctx.font = `800 ${fs}px Barlow, Arial, sans-serif`;
    const mw = ctx.measureText(texto).width;
    if (mw > CW - 24) { fs = Math.floor(fs * (CW - 24) / mw); ctx.font = `800 ${fs}px Barlow, Arial, sans-serif`; }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.strokeText(texto, x + CW / 2, y + CH / 2 + 2);
    ctx.fillStyle = cor || '#ffffff';
    ctx.fillText(texto, x + CW / 2, y + CH / 2 + 2);
    tex.needsUpdate = true;
    c = [x / W, 1 - (y + CH) / H, (x + CW) / W, 1 - y / H];
    cel.set(k, c);
    return c;
  },
  // geometria dos letreiros de um modelo (quadros na frente das placas, virados para +z)
  geometria(lista) {
    if (!lista || !lista.length) return null;
    const pos = [], nor = [], uv = [];
    for (const L of lista) {
      const [u0, v0, u1, v1] = this.cela(L.txt, L.cor);
      // mantém a proporção do texto: largura limitada pela altura (8:1 da célula)
      const h = L.h, w = Math.min(L.w, h * 8);
      const x0 = L.x - w / 2, x1 = L.x + w / 2, y0 = L.y + (L.hp - h) / 2, y1 = y0 + h, z = L.z;
      pos.push(x0, y0, z, x1, y0, z, x1, y1, z, x0, y0, z, x1, y1, z, x0, y1, z);
      for (let k = 0; k < 6; k++) nor.push(0, 0, 1);
      uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    return g;
  }
};
