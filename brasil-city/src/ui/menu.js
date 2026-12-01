import { TILE } from '../core/config.js';
// Menu principal: nova cidade, carregar, renomear, excluir, continuar e pausa.
import { REGIONS, SCENARIOS } from '../core/config.js';
import { G, resetState } from '../core/state.js';
import { fmtMoney, fmtInt } from '../core/util.js';
import { Storage } from '../save/storage.js';
import { generateTerrain } from '../world/terrain.js';
import { Pop } from '../sim/population.js';
import { Sim } from '../sim/sim.js';
import { centerOn, Cam } from '../engine/camera.js';
import { ICON } from './icons.js';
import { Windows, Info } from './panels.js';
import { Tools } from './tools.js';
import { dialog } from './ui.js';

const NOMES = ['Vila Esperança', 'Nova Aurora', 'São Bento do Rio', 'Águas Claras', 'Porto Alegrete', 'Serra Bonita', 'Campo Verde', 'Santa Luzia do Vale', 'Ribeirão das Pedras', 'Lagoa Dourada', 'Jardim Ipê', 'Bom Jesus da Mata'];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export const Menu = {
  game: null, ui: null, el: null, form: null, autosaveT: 0,
  init(game, ui) {
    this.game = game; this.ui = ui; ui.menu = this;
    this.el = document.getElementById('menu');
    this.el.addEventListener('click', (e) => this.onClick(e));
    game.onFrame.push((dt) => {
      if (!game.running) return;
      this.autosaveT += dt;
      if (this.autosaveT > 180 && Sim.speed > 0) { this.autosaveT = 0; this.save(true); }
    });
    this.main();
  },
  async main() {
    this.el.classList.remove('hidden');
    let saves = [];
    try { saves = await Storage.list(); } catch (_) { saves = []; }
    const last = Storage.last();
    const lastRec = saves.find((s) => s.id === last) || saves[0];
    this.el.innerHTML = `<div class="mn-wrap"><div class="mn-logo">Brasil <b>City</b><small>Construa e administre uma cidade brasileira: ruas, bairros, comércio, indústria, serviços públicos, trânsito e ônibus.</small></div>
      <div class="mn-main">
        ${lastRec ? `<button class="btn pri" data-act="continuar" data-id="${lastRec.id}">${ICON.play1}Continuar: ${esc(lastRec.name)}</button>` : ''}
        <button class="btn ${lastRec ? '' : 'pri'}" data-act="nova">${ICON.mais}Nova cidade</button>
        <button class="btn" data-act="carregar" ${saves.length ? '' : 'disabled style="opacity:.5"'}>${ICON.salvar}Carregar cidade (${saves.length})</button>
        ${this.game.running ? `<button class="btn" data-act="voltar">${ICON.seta}Voltar para ${esc(G.name)}</button>` : ''}
      </div></div>`;
  },
  newForm() {
    this.form = this.form || { name: NOMES[Math.floor(Math.random() * NOMES.length)], region: 'sudeste', scenario: 'interior', mode: 'carreira', unlimited: false };
    const f = this.form;
    const opt = (k, v, nome, desc) => `<button class="opt ${f[k] === v ? 'on' : ''}" data-act="set" data-k="${k}" data-v="${v}"><b>${nome}</b><small>${desc}</small></button>`;
    this.el.innerHTML = `<div class="mn-wrap"><div class="mn-logo" style="font-size:44px">Nova <b>cidade</b></div>
      <div class="panel mn-card">
        <div class="field"><label>Nome da cidade</label><input type="text" id="f-name" maxlength="40" value="${esc(f.name)}"></div>
        <div class="field"><label>Identidade regional</label></div><div class="opts">${Object.entries(REGIONS).map(([k, r]) => opt('region', k, r.nome, r.desc)).join('')}</div>
        <div class="field"><label>Cenário</label></div><div class="opts">${Object.entries(SCENARIOS).map(([k, s]) => opt('scenario', k, s.nome, s.desc)).join('')}</div>
        <div class="field"><label>Modo de jogo</label></div><div class="opts">
          ${opt('mode', 'carreira', 'Carreira', 'Começa com R$ 400 mil. Administre o orçamento, cumpra metas e libere construções.')}
          ${opt('mode', 'livre', 'Livre', 'Tudo liberado e o mapa inteiro disponível. Bom para experimentar.')}
        </div>
        ${f.mode === 'livre' ? `<label class="chk"><input type="checkbox" id="f-unl" ${f.unlimited ? 'checked' : ''}> Dinheiro ilimitado</label>` : ''}
        <div class="row"><button class="btn pri" data-act="criar">${ICON.ok}Fundar cidade</button><button class="btn" data-act="voltarmenu">Voltar</button></div>
      </div></div>`;
  },
  async loadList() {
    const saves = await Storage.list();
    this.el.innerHTML = `<div class="mn-wrap"><div class="mn-logo" style="font-size:44px">Suas <b>cidades</b></div><div class="panel mn-card"><div class="saves">
      ${saves.map((s) => `<div class="save"><div><b>${esc(s.name)}</b><small>${REGIONS[s.meta.region]?.nome || ''} · ${SCENARIOS[s.meta.scenario]?.nome || ''} · ${s.meta.mode === 'livre' ? 'Livre' : 'Carreira'} · ${fmtInt(s.meta.pop)} habitantes · ${fmtMoney(s.meta.money)} · dia ${s.meta.day} · salva em ${new Date(s.date).toLocaleString('pt-BR')}</small></div>
        <div class="row" style="margin:0"><button class="btn pri" data-act="abrir" data-id="${s.id}">Jogar</button><button class="btn" data-act="renomear" data-id="${s.id}" title="Renomear">${ICON.lapis}</button><button class="btn danger" data-act="excluir" data-id="${s.id}" title="Excluir">${ICON.demolir}</button></div></div>`).join('') || '<div class="muted">Nenhuma cidade salva ainda.</div>'}
      </div><div class="row"><button class="btn" data-act="voltarmenu">Voltar</button></div></div></div>`;
  },
  pause() {
    Sim._before = Sim.speed;
    Sim.setSpeed(0);
    this.el.classList.remove('hidden');
    this.el.innerHTML = `<div class="mn-wrap"><div class="mn-logo" style="font-size:48px">${esc(G.name)}<small>Jogo pausado</small></div><div class="mn-main">
      <button class="btn pri" data-act="voltar">${ICON.play1}Continuar</button>
      <button class="btn" data-act="salvar">${ICON.salvar}Salvar</button>
      <button class="btn" data-act="carregar">${ICON.salvar}Carregar outra cidade</button>
      <button class="btn" data-act="nova">${ICON.mais}Nova cidade</button>
      <button class="btn" data-act="config">${ICON.config}Configurações</button>
      <button class="btn" data-act="sair">${ICON.seta}Salvar e voltar ao menu principal</button></div></div>`;
  },
  async onClick(e) {
    const a = e.target.closest('[data-act]');
    if (!a) return;
    const act = a.dataset.act;
    if (act === 'nova') this.newForm();
    else if (act === 'carregar') this.loadList();
    else if (act === 'voltarmenu') this.main();
    else if (act === 'set') {
      const nm = document.getElementById('f-name'); if (nm) this.form.name = nm.value;
      const un = document.getElementById('f-unl'); if (un) this.form.unlimited = un.checked;
      this.form[a.dataset.k] = a.dataset.v; this.newForm();
    } else if (act === 'criar') {
      this.form.name = (document.getElementById('f-name').value || 'Nova Cidade').trim().slice(0, 40);
      const un = document.getElementById('f-unl'); this.form.unlimited = this.form.mode === 'livre' && !!(un && un.checked);
      await this.startNew(this.form);
    } else if (act === 'continuar' || act === 'abrir') await this.load(a.dataset.id);
    else if (act === 'renomear') {
      const n = await dialog({ titulo: 'Renomear a cidade', valor: a.closest('.save').querySelector('b').textContent, ok: 'Renomear' });
      if (n && n.trim()) { await Storage.rename(a.dataset.id, n.trim().slice(0, 40)); if (G.id === a.dataset.id) { G.name = n.trim().slice(0, 40); } this.loadList(); }
    } else if (act === 'excluir') {
      if (await dialog({ titulo: 'Excluir esta cidade?', texto: 'Ela será apagada para sempre deste navegador.', ok: 'Excluir', perigo: true })) { await Storage.remove(a.dataset.id); this.loadList(); }
    } else if (act === 'voltar') { this.el.classList.add('hidden'); Sim.setSpeed(Sim._before || 1); }
    else if (act === 'salvar') { await this.save(); this.el.classList.add('hidden'); Sim.setSpeed(Sim._before || 1); }
    else if (act === 'config') { this.el.classList.add('hidden'); Windows.show('config'); Sim.setSpeed(Sim._before || 1); }
    else if (act === 'sair') { await this.save(); this.game.running = false; this.ui.hide(); this.main(); }
  },
  loading(on, txt, p) {
    const el = document.getElementById('loading');
    el.classList.toggle('hidden', !on);
    if (txt) document.getElementById('ld-text').textContent = txt;
    if (p !== undefined) document.getElementById('ld-bar').style.width = Math.round(p * 100) + '%';
  },
  async step(txt, p) { this.loading(true, txt, p); await new Promise((r) => setTimeout(r, 30)); },
  async startNew(f) {
    this.el.classList.add('hidden');
    await this.step('Gerando o terreno...', 0.1);
    this.game.running = false;
    resetState({ name: f.name, region: f.region, scenario: f.scenario, mode: f.mode, unlimited: f.unlimited });
    generateTerrain();
    Pop.init(4096);
    await this.step('Desenhando o mapa...', 0.45);
    Tools.set(null); Info.close(); Windows.close();
    this.game.buildWorld();
    await this.step('Abrindo a prefeitura...', 0.9);
    // começa perto da rodovia, no centro
    const hw = G.highwayTiles[(G.highwayTiles.length / 2) | 0];
    centerOn(((hw % 128) + 0.5) * TILE - 64 * TILE, (((hw / 128) | 0) + 0.5) * TILE - 64 * TILE, 520);
    Cam.goal.pitch = 0.95;
    Sim.setSpeed(1);
    this.loading(false);
    this.ui.show();
    this.ui.notice(`Bem-vindo a ${G.name}! Comece ligando ruas à rodovia, marque zonas residenciais, comerciais e industriais e leve energia e água até elas.`, 'bom', { grande: true });
    if (f.mode === 'carreira') this.ui.notice('Dica: no modo carreira você pode comprar áreas vizinhas no botão Expandir.', 'info');
    await this.save(true);
  },
  async load(id) {
    this.el.classList.add('hidden');
    await this.step('Abrindo a cidade...', 0.2);
    this.game.running = false;
    try { await Storage.load(id); } catch (err) { this.loading(false); this.main(); dialog({ titulo: 'Não foi possível abrir a cidade', texto: err.message, ok: 'Fechar' }); return; }
    await this.step('Desenhando o mapa...', 0.6);
    Tools.set(null); Info.close(); Windows.close();
    this.game.buildWorld();
    const c = [...G.buildings.values()];
    if (c.length) { let sx = 0, sz = 0; for (const b of c) { sx += b.wx; sz += b.wz; } centerOn(sx / c.length, sz / c.length, 600); }
    Sim.setSpeed(1);
    this.loading(false);
    this.ui.show();
    this.ui.notice(`${G.name} carregada. Dia ${G.day}, ${fmtInt(Pop.count)} habitantes.`, 'bom');
  },
  async save(silent) {
    if (!this.game.running) return;
    try {
      await Storage.save();
      if (!silent) this.ui.notice('Cidade salva.', 'bom');
    } catch (err) { this.ui.notice('Não foi possível salvar: ' + err.message, 'ruim'); }
  }
};
