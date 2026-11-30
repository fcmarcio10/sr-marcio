// Interface: barra superior, barra de construção, avisos, dicas, minimapa e atalhos.
import { GRID, ZONES, REGIONS, SCENARIOS, TILE, HALF, SECTORS, SECTOR } from '../core/config.js';
import { G } from '../core/state.js';
import { Bus, fmtMoney, fmtInt, fmtPct } from '../core/util.js';
import { ICON } from './icons.js';
import { buildCategories } from './toolsdef.js';
import { Tools } from './tools.js';
import { Info, Windows } from './panels.js';
import { Overlay, LAYERS } from './overlays.js';
import { Pop } from '../sim/population.js';
import { Econ } from '../sim/economy.js';
import { Sim } from '../sim/sim.js';
import { Objectives } from '../sim/objectives.js';
import { Cam, setTopView, centerOn } from '../engine/camera.js';
import { Traffic } from '../agents/traffic.js';
import { Net } from '../roads/pathfinding.js';

// caixa de diálogo dentro da página (o navegador do artefato ignora prompt e confirm)
export function dialog({ titulo, texto = '', valor = null, ok = 'OK', perigo = false }) {
  return new Promise((resolve) => {
    const w = document.createElement('div');
    w.className = 'dlg-wrap';
    w.innerHTML = `<form class="dlg panel"><h3></h3><p class="muted"></p>${valor !== null ? '<input type="text" id="dlg-in" maxlength="40">' : ''}<div class="row"><button type="submit" class="btn ${perigo ? 'danger' : 'pri'}"></button><button type="button" class="btn" data-c>Cancelar</button></div></form>`;
    w.querySelector('h3').textContent = titulo;
    w.querySelector('p').textContent = texto;
    w.querySelector('[type=submit]').textContent = ok;
    const inp = w.querySelector('#dlg-in');
    if (inp) inp.value = valor;
    const done = (v) => { w.remove(); resolve(v); };
    w.querySelector('form').onsubmit = (e) => { e.preventDefault(); done(inp ? inp.value : true); };
    w.querySelector('[data-c]').onclick = () => done(inp ? null : false);
    w.addEventListener('keydown', (e) => { if (e.code === 'Escape') { e.stopPropagation(); done(inp ? null : false); } });
    document.body.appendChild(w);
    (inp || w.querySelector('[type=submit]')).focus();
    if (inp) inp.select();
  });
}

const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

export const UI = {
  game: null, cats: [], catOpen: null, group: {}, overlay: null, layers: LAYERS, info: Info,
  init(game) {
    this.game = game;
    this.cats = buildCategories();
    Info.init(); Windows.init(this);
    Tools.init(game, this);
    this.buildTopbar();
    this.buildCats();
    this.bindKeys();
    this.minimap = document.getElementById('minimap');
    this.minimap.addEventListener('click', (e) => {
      const r = this.minimap.getBoundingClientRect();
      const fx = (e.clientX - r.left) / r.width, fz = (e.clientY - r.top) / r.height;
      centerOn(fx * GRID * TILE - HALF, fz * GRID * TILE - HALF);
    });
    Bus.on('notice', (n) => this.notice(n.txt, n.tipo, n));
    Bus.on('speed', () => this.syncSpeed());
    Bus.on('goal', () => { if (Windows.open === 'metas') Windows.render(); });
    game.onFrame.push((dt) => this.frame(dt));
    this.t = 0; this.mmT = 0;
  },
  buildTopbar() {
    document.getElementById('tb-menu').innerHTML = ICON.menu;
    document.getElementById('tb-menu').onclick = () => this.menu.pause();
    document.getElementById('tb-name').parentElement.onclick = async () => {
      const n = await dialog({ titulo: 'Renomear a cidade', valor: G.name, ok: 'Renomear' });
      if (n && n.trim()) { G.name = n.trim().slice(0, 40); this.updateTop(); }
    };
    document.getElementById('tb-money').innerHTML = ICON.dinheiro + '<span></span>';
    document.getElementById('tb-balance').innerHTML = '<span></span>';
    document.getElementById('tb-pop').innerHTML = ICON.pessoas + '<span></span>';
    document.getElementById('tb-unemp').innerHTML = ICON.emprego + '<span></span>';
    document.getElementById('tb-hap').innerHTML = ICON.feliz + '<span></span>';
    document.getElementById('tb-money').onclick = () => Windows.toggle('orcamento');
    document.getElementById('tb-balance').onclick = () => Windows.toggle('orcamento');
    document.getElementById('tb-pop').onclick = () => { Windows.tab = 'pop'; Windows.toggle('stats'); };
    document.getElementById('tb-unemp').onclick = () => { Windows.tab = 'emp'; Windows.toggle('stats'); };
    const sp = document.getElementById('tb-speed');
    sp.innerHTML = [['0', ICON.pausa, 'Pausar (Espaço)'], ['1', ICON.play1, 'Velocidade normal (1)'], ['2', ICON.play2, 'Velocidade 2x (2)'], ['3', ICON.play3, 'Velocidade 3x (3)']].map(([v, ic, t]) => `<button data-s="${v}" title="${t}">${ic}</button>`).join('');
    sp.onclick = (e) => { const b = e.target.closest('button'); if (b) Sim.setSpeed(+b.dataset.s); };
    const right = document.getElementById('tb-right');
    const btns = [['orcamento', ICON.orcamento, 'Orçamento e impostos'], ['stats', ICON.stats, 'Estatísticas'], ['transporte', ICON.onibus, 'Transporte público'], ['metas', ICON.metas, 'Metas'], ['camadas', ICON.camadas, 'Camadas de informação'], ['expandir', ICON.expandir, 'Expandir a cidade'], ['topo', ICON.topo, 'Vista de cima (V)'], ['config', ICON.config, 'Configurações'], ['salvar', ICON.salvar, 'Salvar (Ctrl+S)']];
    right.innerHTML = btns.map(([k, ic, t]) => `<button class="tb-btn" data-w="${k}" title="${t}">${ic}</button>`).join('');
    right.onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const w = b.dataset.w;
      if (w === 'topo') { setTopView(!Cam.top); this.syncButtons(); }
      else if (w === 'salvar') this.menu.save();
      else Windows.toggle(w);
    };
    this.syncSpeed();
  },
  syncSpeed() { for (const b of document.querySelectorAll('#tb-speed button')) b.classList.toggle('on', +b.dataset.s === Sim.speed); },
  syncButtons() {
    for (const b of document.querySelectorAll('#tb-right .tb-btn')) {
      const w = b.dataset.w;
      b.classList.toggle('on', w === 'topo' ? Cam.top : (w === 'camadas' ? !!this.overlay || Windows.open === 'camadas' : Windows.open === w));
    }
  },
  buildCats() {
    const nav = document.getElementById('cats');
    nav.innerHTML = this.cats.map((c) => `<button class="cat" data-c="${c.id}">${c.icon}<span>${c.nome}</span></button>`).join('');
    nav.onclick = (e) => { const b = e.target.closest('.cat'); if (!b) return; this.openCat(this.catOpen === b.dataset.c ? null : b.dataset.c); };
    const dr = document.getElementById('drawer');
    dr.onclick = (e) => {
      const g = e.target.closest('[data-g]');
      if (g) { this.group[this.catOpen] = +g.dataset.g; this.renderDrawer(); return; }
      const t = e.target.closest('.tool');
      if (t) { const tool = this.findTool(t.dataset.t); Tools.set(Tools.tool && Tools.tool.id === tool.id ? null : tool); }
    };
  },
  findTool(id) { for (const c of this.cats) for (const g of c.groups) for (const t of g.items) if (t.id === id) return t; return null; },
  selectTool(id) {
    const tool = this.findTool(id);
    for (const c of this.cats) c.groups.forEach((g, k) => { if (g.items.includes(tool)) { this.catOpen = c.id; this.group[c.id] = k; } });
    this.renderDrawer();
    Tools.set(tool);
  },
  openCat(id) {
    this.catOpen = id;
    if (!id) { Tools.set(null); }
    this.renderDrawer();
  },
  renderDrawer() {
    const dr = document.getElementById('drawer');
    for (const b of document.querySelectorAll('#cats .cat')) b.classList.toggle('on', b.dataset.c === this.catOpen);
    if (!this.catOpen) { dr.classList.add('hidden'); return; }
    const cat = this.cats.find((c) => c.id === this.catOpen);
    const gi = Math.min(this.group[cat.id] || 0, cat.groups.length - 1);
    let h = '';
    if (cat.groups.length > 1) h += '<div class="dr-groups">' + cat.groups.map((g, k) => `<button data-g="${k}" class="${k === gi ? 'on' : ''}">${g.nome}</button>`).join('') + '</div>';
    h += '<div class="dr-items">' + cat.groups[gi].items.map((t) => {
      let lock = '';
      if (t.tipo === 'zone') lock = Objectives.zoneLocked(t.zone) || '';
      if (t.model) { const r = Objectives.popReq(t.model); if (r > Pop.count) lock = `Precisa de ${fmtInt(r)} habitantes`; }
      return `<button class="tool ${Tools.tool && Tools.tool.id === t.id ? 'on' : ''} ${lock ? 'locked' : ''}" data-t="${t.id}" title="${t.desc || ''}"><div class="sw" style="background:${t.cor}">${t.icon}</div><div class="nm">${t.nome}</div>${lock ? `<div class="lk">${lock}</div>` : `<div class="pr">${t.preco ? fmtMoney(t.preco) + (t.unidade || '') : t.tipo === 'zone' ? 'Grátis' : ''}</div>`}</button>`;
    }).join('') + '</div>';
    dr.innerHTML = h;
    dr.classList.remove('hidden');
  },
  toolChanged(tool) {
    this.renderDrawer();
    const hint = document.getElementById('toolhint');
    if (tool) { hint.innerHTML = `<b>${tool.nome}</b> — ${tool.desc || ''} <span class="muted">(Esc para sair)</span>`; hint.classList.remove('hidden'); }
    else hint.classList.add('hidden');
    if (tool && (tool.tipo === 'zone' || tool.tipo === 'dezone')) { if (!this.overlay) this.setLegend('zonas'); }
    else if (!this.overlay) this.setLegend(null);
    if (tool && tool.tipo === 'power' && this.overlay !== 'energia') this.setOverlay('energia');
    if (tool && tool.tipo === 'place' && tool.model.svc) {
      const t = tool.model.svc.tipo;
      const map = { energia: 'energia', subestacao: 'energia', captacao: 'agua', reservatorio: 'agua', saude: 'saude', educacao: 'educacao', policia: 'policia', bombeiros: 'bombeiros', aterro: 'lixo', coleta: 'lixo', incinerador: 'lixo', parque: 'lazer', lazer: 'lazer' };
      if (map[t]) this.setOverlay(map[t]);
    } else if (!tool && this.autoOverlay) this.setOverlay(null);
    this.autoOverlay = !!(tool && (tool.tipo === 'power' || (tool.tipo === 'place' && tool.model.svc)));
  },
  setOverlay(id) {
    this.overlay = id;
    Overlay.set(id);
    this.setLegend(id);
    this.syncButtons();
    if (Windows.open === 'camadas') Windows.render();
  },
  setLegend(id) {
    const el = document.getElementById('overlay-legend');
    if (!id) { el.classList.add('hidden'); return; }
    if (id === 'zonas') {
      el.innerHTML = '<b>Zoneamento</b>' + Object.values(ZONES).filter((z) => z.id).map((z) => `<div class="lg-row"><span style="color:${z.cor}">■</span><span style="flex:1;margin-left:6px">${z.curto}</span></div>`).join('');
    } else {
      const L = LAYERS.find((l) => l.id === id);
      if (!L) { el.classList.add('hidden'); return; }
      const grad = L.ruim ? 'linear-gradient(90deg,#3bd35a,#e8d33a,#eb3b33)' : 'linear-gradient(90deg,#eb3b33,#e8d33a,#3bd35a)';
      el.innerHTML = `<b>${L.nome}</b><div class="lg-grad" style="background:${grad}"></div><div class="lg-row"><span>${L.baixo || ''}</span><span>${L.alto || ''}</span></div>`;
    }
    el.classList.add('panel'); el.classList.remove('hidden');
  },
  bindKeys() {
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
      if (!this.game.running || !document.getElementById('menu').classList.contains('hidden')) return;
      if (e.code === 'Space') { e.preventDefault(); Sim.setSpeed(Sim.speed ? 0 : (this.lastSpeed || 1)); if (Sim.speed) this.lastSpeed = Sim.speed; }
      if (e.code === 'Digit1') Sim.setSpeed(1); if (e.code === 'Digit2') Sim.setSpeed(2); if (e.code === 'Digit3') Sim.setSpeed(3);
      if (e.code === 'KeyV') { setTopView(!Cam.top); this.syncButtons(); }
      if (e.code === 'Home') centerOn(0, 0, 600);
      if (e.code === 'KeyS' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); this.menu.save(); }
      if (e.code === 'Escape' && !Tools.tool) {
        if (Windows.open) Windows.close(); else if (!Info.el.classList.contains('hidden')) Info.close(); else if (this.catOpen) this.openCat(null); else this.menu.pause();
      }
    });
    // botão direito sem arrastar cancela a ferramenta
    const dom = this.game && document.getElementById('view');
    let rd = null;
    dom.addEventListener('pointerdown', (e) => { if (e.button === 2) rd = [e.clientX, e.clientY]; });
    dom.addEventListener('pointerup', (e) => { if (e.button === 2 && rd && Math.hypot(e.clientX - rd[0], e.clientY - rd[1]) < 4 && Tools.tool) Tools.set(null); rd = null; });
  },
  tip(html, x, y) {
    const el = document.getElementById('tooltip');
    if (!html) { el.classList.add('hidden'); return; }
    el.innerHTML = html;
    el.classList.remove('hidden');
    const w = el.offsetWidth, h = el.offsetHeight;
    el.style.left = Math.min(window.innerWidth - w - 8, x + 16) + 'px';
    el.style.top = Math.min(window.innerHeight - h - 8, y + 16) + 'px';
  },
  notice(txt, tipo = 'info', data = {}) {
    const box = document.getElementById('notices');
    // evita repetir o mesmo aviso e não enche a tela
    for (const n of box.children) if (n.dataset.txt === txt) return;
    const now = performance.now();
    this.noteT = (this.noteT || []).filter((t) => now - t < 8000);
    if (this.noteT.length >= 4 && tipo !== 'bom' && !data.grande) return;
    this.noteT.push(now);
    const n = document.createElement('div');
    n.className = 'note ' + tipo + (data.grande ? ' grande' : '');
    n.dataset.txt = txt;
    n.textContent = txt;
    if (data.x !== undefined) n.onclick = () => centerOn(data.x, data.z, 300);
    box.prepend(n);
    while (box.children.length > 6) box.lastChild.remove();
    setTimeout(() => { n.style.transition = 'opacity .5s'; n.style.opacity = '0'; setTimeout(() => n.remove(), 500); }, data.grande ? 12000 : 7000);
  },
  openWindow(id) { Windows.show(id); },
  updateTop() {
    document.getElementById('tb-name').textContent = G.name;
    document.getElementById('tb-region').textContent = `${REGIONS[G.region].nome} · ${SCENARIOS[G.scenario].nome} · ${G.mode === 'livre' ? 'Modo livre' : 'Carreira'}`;
    document.querySelector('#tb-money span').textContent = G.unlimited ? 'Ilimitado' : fmtMoney(G.money);
    const bal = G.finance.lastIncome - G.finance.lastExpense;
    const hr = Econ.hourly;
    const now = ((hr.inc || 0) - (hr.exp || 0)) * 24;
    const v = G.history.length ? bal : now;
    const sb = document.querySelector('#tb-balance span');
    sb.innerHTML = `<span class="${v >= 0 ? 'pos' : 'neg'}">${v >= 0 ? '+' : ''}${fmtMoney(v)}</span><small class="muted">/dia</small>`;
    document.querySelector('#tb-pop span').textContent = fmtInt(Pop.count);
    const st = Pop.stats;
    document.querySelector('#tb-unemp span').textContent = fmtPct(st.workforce ? st.unemployed / st.workforce : 0, 1);
    document.querySelector('#tb-hap span').textContent = fmtPct(Econ.avgHap, 0);
    const d = Econ.demand;
    for (const el of document.querySelectorAll('.dm')) {
      const v2 = d[el.dataset.k] || 0;
      const i = el.querySelector('i');
      i.style.height = Math.abs(v2) * 50 + '%';
      i.classList.toggle('neg', v2 < 0);
    }
    const h = Math.floor(G.minute / 60), m = G.minute % 60;
    document.getElementById('tb-clock').textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    const dow = (G.day + 2) % 7;
    const mes = Math.floor((G.day - 1) / 30), dia = ((G.day - 1) % 30) + 1;
    const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    document.getElementById('tb-date').textContent = `${DIAS[dow]}, ${dia} ${MESES[mes % 12]} · ano ${Math.floor(mes / 12) + 1}`;
  },
  frame(dt) {
    this.t += dt;
    if (this.t > 0.25) { this.t = 0; this.updateTop(); Overlay.update(); }
    Info.tick(dt);
    this.wT = (this.wT || 0) + dt;
    if (this.wT > 1.5 && Windows.open && ['stats', 'transporte', 'metas', 'orcamento'].includes(Windows.open)) {
      this.wT = 0;
      const ae = document.activeElement;
      if (!(ae && Windows.el.contains(ae) && (ae.type === 'range' || ae.tagName === 'INPUT'))) Windows.render();
    }
    this.mmT += dt;
    if (this.mmT > 1.2) { this.mmT = 0; this.drawMinimap(); }
  },
  drawMinimap() {
    const cv = this.minimap, x = cv.getContext('2d');
    const img = x.createImageData(GRID, GRID);
    const d = img.data;
    for (let i = 0; i < GRID * GRID; i++) {
      let r = 70, g = 110, b = 55;
      if (G.water[i]) { r = 40; g = 90; b = 130; }
      else if (G.road[i]) { const c = Net.congestion[i]; r = 200; g = 200 - c * 150; b = 200 - c * 170; if (G.road[i] === 5) { r = 230; g = 200; b = 90; } }
      else if (G.bld[i] >= 0) { r = 180; g = 170; b = 160; }
      else if (G.zone[i]) { const z = ZONES[G.zone[i]].cor; r = parseInt(z.slice(1, 3), 16) * 0.7; g = parseInt(z.slice(3, 5), 16) * 0.7; b = parseInt(z.slice(5, 7), 16) * 0.7; }
      else if (G.tree[i]) { r = 40; g = 85; b = 40; }
      const sx = Math.floor((i % GRID) / SECTOR), sz = Math.floor(Math.floor(i / GRID) / SECTOR);
      if (!G.unlocked[sz * SECTORS + sx]) { r *= 0.55; g *= 0.55; b *= 0.55; }
      const o = i * 4; d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
    }
    const tmp = this._mm || (this._mm = document.createElement('canvas'));
    tmp.width = GRID; tmp.height = GRID;
    tmp.getContext('2d').putImageData(img, 0, 0);
    x.imageSmoothingEnabled = false;
    x.drawImage(tmp, 0, 0, cv.width, cv.height);
    // câmera
    const k = cv.width / (GRID * TILE);
    const px = (Cam.target.x + HALF) * k, pz = (Cam.target.z + HALF) * k;
    x.strokeStyle = '#ffffff'; x.lineWidth = 2;
    const s = Math.max(8, Cam.dist * k * 0.9);
    x.save(); x.translate(px, pz); x.rotate(-Cam.yaw); x.strokeRect(-s / 2, -s / 2, s, s); x.restore();
    for (const v of Traffic.list) if (v.siren) { x.fillStyle = '#ff4040'; x.fillRect((v.x + HALF) * k - 1.5, (v.z + HALF) * k - 1.5, 3, 3); }
  },
  show() { document.getElementById('hud').classList.remove('hidden'); this.updateTop(); this.renderDrawer(); },
  hide() { document.getElementById('hud').classList.add('hidden'); }
};
