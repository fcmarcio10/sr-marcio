// Prepara os modelos do pack Criatto Brasil V3 para o jogo.
// Uso: node tools/criatto-preparar.mjs <raiz do pack> [<raiz> ...]
//   (cada raiz é uma pasta Criatto_Brasil_V3 com metadata/, models/ e textures/)
// - comprime a geometria (meshopt + quantização), mantendo as 3 cenas LOD0/LOD1/LOD2
// - reduz as texturas compartilhadas para no máximo 1024 px (mesmo nome e mesma pasta textures/shared/)
// - escreve em public/criatto/ preservando os caminhos relativos (models/<categoria>/x.glb, textures/shared/)
// - gera src/buildings/criatto_registro.json com o que o jogo usa de cada modelo
import fs from 'fs';
import path from 'path';
import { NodeIO, Format } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, meshopt, simplify, weld } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const SAIDA = path.resolve('public/criatto');
const REG = path.resolve('src/buildings/criatto_registro.json');
const MAX_TEX = +(process.env.MAX_TEX || 1024);
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const registro = fs.existsSync(REG) ? JSON.parse(fs.readFileSync(REG, 'utf8')) : { fonte: 'Criatto Brasil V3', modelos: {} };
const texFeitas = new Set();
const PESADOS = { leg_residencial_ipe: 0.6 };

// Blender (Z para cima, -Y para frente) -> glTF (+Y para cima, +Z para frente)
const doBlender = (p) => [p[0], p[2], -p[1]];

for (const raiz of process.argv.slice(2)) {
  for (const f of fs.readdirSync(path.join(raiz, 'metadata')).filter((x) => x.endsWith('.json'))) {
    const meta = JSON.parse(fs.readFileSync(path.join(raiz, 'metadata', f), 'utf8'));
    const ent = path.join(raiz, meta.file);
    // glTF em texto (.json, geometria embutida): o servidor do artefato não entrega .glb
    const arqJogo = meta.file.replace(/\.glb$/, '.json');
    const sai = path.join(SAIDA, arqJogo);
    const t0 = Date.now();
    const doc = await io.read(ent);
    // vagas e pontos de acesso gravados nos nós do modelo (coordenadas já no padrão glTF, cena LOD0)
    const root0 = doc.getRoot().listScenes()[0];
    const vagas = [], ancoras = [];
    for (const n of root0.listChildren().flatMap((c) => [c, ...c.listChildren()])) {
      const ck = (n.getExtras() || {}).citykit; if (!ck) continue;
      const t = n.getTranslation();
      if (ck.role === 'parking') vagas.push({ x: +t[0].toFixed(2), z: +t[2].toFixed(2), larg: ck.width_m || 2.5, comp: ck.length_m || 4.8, yaw: rotY(n.getRotation()) });
      else if (ck.role === 'entrance' || ck.role === 'vehicle_entry') ancoras.push({ papel: ck.role, x: +t[0].toFixed(2), y: +t[1].toFixed(2), z: +t[2].toFixed(2) });
    }
    // brilho noturno de cada material (janelas, fachada, letreiro)
    const emissivos = {};
    for (const m of doc.getRoot().listMaterials()) { const ck = (m.getExtras() || {}).citykit; if (ck && (ck.intensityNight || ck.intensityDay)) emissivos[m.getName()] = { papel: ck.role, cor: ck.color, noite: ck.intensityNight || 0, dia: ck.intensityDay || 0 }; }
    // texturas: mesmo nome na pasta compartilhada, menores
    for (const tex of doc.getRoot().listTextures()) {
      const uri = tex.getURI(); const nome = path.basename(uri);
      const img = tex.getImage();
      if (!img) continue;
      const s = sharp(Buffer.from(img)); const md = await s.metadata();
      const w = Math.min(md.width || MAX_TEX, MAX_TEX);
      const out = nome.endsWith('.png') ? await s.resize({ width: w, withoutEnlargement: true }).png({ compressionLevel: 9, palette: false }).toBuffer() : await s.resize({ width: w, withoutEnlargement: true }).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
      tex.setImage(new Uint8Array(out));
      tex.setURI('../../textures/shared/' + nome);
      texFeitas.add(nome);
    }
    // modelos pesados demais (mais de 15 MB depois de prontos): simplifica a malha mantendo o contorno
    if (PESADOS[meta.id]) { await MeshoptSimplifier.ready; await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: PESADOS[meta.id], error: 0.0008 })); }
    await doc.transform(dedup(), prune({ keepLeaves: true }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
    fs.mkdirSync(path.dirname(sai), { recursive: true });
    await escreveGLBComTexturasFora(doc, sai);
    const bytes = fs.statSync(sai).size, antes = fs.statSync(ent).size;
    if (bytes > 15e6) console.log('ATENÇÃO: passa de 15 MB', meta.id);
    const ordem = registro.modelos[meta.id] ? registro.modelos[meta.id].ordem : Object.keys(registro.modelos).length;
    registro.modelos[meta.id] = {
      id: meta.id, ordem, nome: meta.name, categoria: meta.category, densidade: meta.density, tags: meta.tags || [], novo: !!meta.is_new,
      arquivo: arqJogo, arquivo_pack: meta.file, lote_m: meta.lot_m || meta.footprint_m, area_m: meta.footprint_m, altura_m: +meta.dimensions_m.height.toFixed(2),
      dim_m: [+meta.dimensions_m.width.toFixed(2), +meta.dimensions_m.height.toFixed(2), +meta.dimensions_m.depth.toFixed(2)],
      limites: meta.selection_bounds || meta.bounds, colisao: (meta.collision_boxes || []).map((b) => ({ c: b.center.map((v) => +v.toFixed(3)), h: b.halfExtents.map((v) => +v.toFixed(3)) })),
      lods: meta.lods.map((l) => ({ cena: l.scene, troca_m: +(l.switch_distance_m || 0).toFixed(1), triangulos: l.triangles })),
      andares: meta.floors || null, moradias: meta.housing_units || null,
      vagas: vagas.length ? vagas : (meta.parking_spaces || []).map((q) => { const p = doBlender(q.blender_position); return { x: p[0], z: p[2], larg: q.width_m, comp: q.length_m, yaw: 0 }; }),
      ancoras, emissivos, luzes: (meta.lights || []).map((l) => ({ pos: l.position, cor: l.color, alcance: l.range, papel: l.role })),
      bytes_original: antes, bytes: bytes
    };
    console.log(`${meta.id}: ${(antes / 1e6).toFixed(1)} MB -> ${(bytes / 1e6).toFixed(1)} MB (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  }
}
fs.writeFileSync(REG, JSON.stringify(registro, null, 1));
let tot = 0; for (const m of Object.values(registro.modelos)) tot += m.bytes;
let texB = 0; const tdir = path.join(SAIDA, 'textures/shared'); if (fs.existsSync(tdir)) for (const f of fs.readdirSync(tdir)) texB += fs.statSync(path.join(tdir, f)).size;
console.log(`modelos: ${Object.keys(registro.modelos).length}, GLB ${(tot / 1e6).toFixed(1)} MB, texturas ${texFeitas.size} (${(texB / 1e6).toFixed(1)} MB na pasta)`);

// GLB com a geometria dentro e as imagens fora (textures/shared/, mesmo caminho relativo do pack)
async function escreveGLBComTexturasFora(doc, sai) {
  const { json, resources } = await io.writeJSON(doc, { format: Format.GLTF });
  const tdir = path.join(SAIDA, 'textures/shared');
  fs.mkdirSync(tdir, { recursive: true });
  for (const im of json.images || []) {
    const dados = resources[im.uri];
    const nome = path.basename(im.uri);
    if (dados && !fs.existsSync(path.join(tdir, nome))) fs.writeFileSync(path.join(tdir, nome), dados);
  }
  // junta os buffers com dados num só (o primeiro vira o binário do GLB)
  const partes = []; let off = 0; const novoOff = [];
  for (const b of json.buffers || []) {
    const d = b.uri ? resources[b.uri] : null;
    novoOff.push(off);
    if (d) { partes.push(Buffer.from(d)); off += d.byteLength; const pad = (4 - (off % 4)) % 4; if (pad) { partes.push(Buffer.alloc(pad)); off += pad; } }
  }
  for (const bv of json.bufferViews || []) {
    const ext = bv.extensions && bv.extensions.EXT_meshopt_compression;
    const b0 = json.buffers[bv.buffer];
    if (b0.uri) { bv.byteOffset = (bv.byteOffset || 0) + novoOff[bv.buffer]; bv.buffer = 0; }
    else bv.buffer = 1;            // buffer de reserva do meshopt (sem dados)
    if (ext) { const be = json.buffers[ext.buffer]; if (be.uri) { ext.byteOffset = (ext.byteOffset || 0) + novoOff[ext.buffer]; ext.buffer = 0; } else ext.buffer = 1; }
  }
  const reserva = (json.buffers || []).find((b) => !b.uri);
  json.buffers = [{ byteLength: off }];
  if (reserva) json.buffers.push(reserva);
  if (sai.endsWith('.json')) {
    json.buffers[0].uri = 'data:application/octet-stream;base64,' + Buffer.concat(partes).toString('base64');
    fs.writeFileSync(sai, JSON.stringify(json));
    return;
  }
  const js = Buffer.from(JSON.stringify(json)); const jpad = (4 - (js.length % 4)) % 4;
  const jsonChunk = Buffer.concat([js, Buffer.alloc(jpad, 0x20)]);
  const bin = Buffer.concat(partes);
  const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + jsonChunk.length + 8 + bin.length, 8);
  const h1 = Buffer.alloc(8); h1.writeUInt32LE(jsonChunk.length, 0); h1.writeUInt32LE(0x4e4f534a, 4);
  const h2 = Buffer.alloc(8); h2.writeUInt32LE(bin.length, 0); h2.writeUInt32LE(0x004e4942, 4);
  fs.writeFileSync(sai, Buffer.concat([head, h1, jsonChunk, h2, bin]));
  if (process.env.DEBUG) console.log(JSON.stringify(json.buffers), (json.images || []).slice(0, 2));
}

function rotY(q) { if (!q) return 0; const [x, y, z, w] = q; return +Math.atan2(2 * (w * y + x * z), 1 - 2 * (y * y + x * x)).toFixed(3); }
