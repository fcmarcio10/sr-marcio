// Desenha o ícone e as imagens do instalador (tudo no código, sem imagem de fora). Uso: node arte.js <pasta de saída>
// Easter egg: a placa BRN 0811 é o dia em que o jogo nasceu (8 de novembro de 2026).
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const out = process.argv[2], css = fs.readFileSync(path.join(__dirname, '../../style.css'), 'utf8'), fontes = (css.match(/@font-face\s*{[^}]*}/g) || []).join('\n').replace(/url\((['"]?)(?!data:)([^)'"]+)\1\)/g, (m, q, u) => `url(file://${path.join(__dirname, '../..', u)})`);
let sem = 7; const R = () => { sem = (sem * 16807) % 2147483647; return sem / 2147483647; };
const DEFS = `<defs>
<linearGradient id="ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070a24"/><stop offset=".42" stop-color="#1b1a55"/><stop offset=".74" stop-color="#6a2a72"/><stop offset="1" stop-color="#e0603f"/></linearGradient>
<radialGradient id="lua" cx=".42" cy=".36" r=".7"><stop offset="0" stop-color="#fff6d2"/><stop offset=".55" stop-color="#ffd978"/><stop offset="1" stop-color="#ff9a3c"/></radialGradient>
<radialGradient id="halo"><stop offset="0" stop-color="#ffb45a" stop-opacity=".75"/><stop offset=".45" stop-color="#ff7a4a" stop-opacity=".28"/><stop offset="1" stop-color="#ff7a4a" stop-opacity="0"/></radialGradient>
<radialGradient id="farol"><stop offset="0" stop-color="#fffdf0"/><stop offset=".18" stop-color="#fff1b8" stop-opacity=".85"/><stop offset=".5" stop-color="#ffd978" stop-opacity=".25"/><stop offset="1" stop-color="#ffd978" stop-opacity="0"/></radialGradient>
<radialGradient id="poste"><stop offset="0" stop-color="#fff0c0"/><stop offset=".2" stop-color="#ffc062" stop-opacity=".7"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient>
<linearGradient id="pista" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a2c52"/><stop offset=".3" stop-color="#26204a"/><stop offset="1" stop-color="#0a0c22"/></linearGradient>
<linearGradient id="lata" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff6a4d"/><stop offset=".35" stop-color="#e62a2e"/><stop offset="1" stop-color="#8f1226"/></linearGradient>
<linearGradient id="vidro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8fb0e8"/><stop offset=".35" stop-color="#33457e"/><stop offset="1" stop-color="#121737"/></linearGradient>
<linearGradient id="feixe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0b0" stop-opacity=".85"/><stop offset="1" stop-color="#ffcf6a" stop-opacity="0"/></linearGradient>
<linearGradient id="ouro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".5" stop-color="#ffcf3f"/><stop offset="1" stop-color="#ff7a1f"/></linearGradient>
<filter id="b4"><feGaussianBlur stdDeviation="4"/></filter><filter id="b12"><feGaussianBlur stdDeviation="12"/></filter></defs>`;
// carro quadradinho de frente, farol aceso. Chão em y = 0, largura 420
const carro = `<g stroke-linejoin="round">
<ellipse cx="0" cy="-4" rx="226" ry="17" fill="#03040f" opacity=".85" filter="url(#b4)"/><rect x="-170" y="-56" width="340" height="44" fill="#05050f"/>
<rect x="-188" y="-58" width="62" height="62" rx="12" fill="#0b0b12"/><rect x="126" y="-58" width="62" height="62" rx="12" fill="#0b0b12"/>
<path d="M-136-292 Q-130-306-112-308 H112 Q130-306 136-292 L176-186 H-176Z" fill="#b51a2b"/>
<path d="M-112-308 H112 Q128-306 134-296 H-134 Q-128-306-112-308Z" fill="#ff7a5a"/>
<path d="M-119-284 H119 L154-194 H-154Z" fill="url(#vidro)"/>
<path d="M-78-284 H-30 L-82-194 H-136Z M-12-284 H6 L-44-194 H-64Z" fill="#fff" opacity=".17"/>
<path d="M-70-196 L-8-204 M78-196 L16-204" stroke="#0a0c1e" stroke-width="5" stroke-linecap="round"/>
<path d="M-214-192 h26 q12 0 12 13 v10 h-38 q-10 0-10-11z M214-192 h-26 q-12 0-12 13 v10 h38 q10 0 10-11z" fill="#8f1226"/>
<path d="M-172-194 H172 Q194-190 200-168 L204-60 H-204 L-200-168 Q-194-190-172-194Z" fill="url(#lata)"/>
<path d="M-168-188 H168 Q180-186 186-176 H-186 Q-180-186-168-188Z" fill="#ffb09a" opacity=".8"/>
<path d="M-112-186 L-122-142 M112-186 L122-142" stroke="#7d0f22" stroke-width="4" opacity=".7"/>
<rect x="-196" y="-142" width="392" height="58" rx="9" fill="#14131f"/>
<path d="M-92-128 H92 M-92-113 H92 M-92-98 H92" stroke="#3d3c52" stroke-width="5"/>
<rect x="-186" y="-136" width="88" height="46" rx="7" fill="#fffbe2"/><rect x="98" y="-136" width="88" height="46" rx="7" fill="#fffbe2"/>
<path d="M-142-136 v46 M142-136 v46" stroke="#ffd98a" stroke-width="3"/>
<rect x="-212" y="-80" width="424" height="40" rx="10" fill="#1b1b28"/><rect x="-206" y="-77" width="412" height="7" rx="3.5" fill="#55556c"/>
<rect x="-202" y="-62" width="42" height="14" rx="4" fill="#ff9d2e"/><rect x="160" y="-62" width="42" height="14" rx="4" fill="#ff9d2e"/>
<rect x="-54" y="-70" width="108" height="34" rx="5" fill="#f4f4f6"/><rect x="-54" y="-70" width="108" height="9" rx="3" fill="#2456c9"/><text x="0" y="-41" font-family="BRND Anton" font-size="21" text-anchor="middle" fill="#14131f" letter-spacing="1">BRN 0811</text>
<circle cx="-142" cy="-113" r="150" fill="url(#farol)" style="mix-blend-mode:screen"/><circle cx="142" cy="-113" r="150" fill="url(#farol)" style="mix-blend-mode:screen"/></g>`;
// coqueiro em silhueta: pé em (x, y), altura h, inclinação i
const coqueiro = (x, y, h, i, c) => { const tx = x + i, ty = y - h, f = h * 0.44; let d = `<path d="M${x - h * .022} ${y} Q${x + i * .1} ${y - h * .55} ${tx - h * .01} ${ty} L${tx + h * .014} ${ty} Q${x + i * .1 + h * .05} ${y - h * .5} ${x + h * .03} ${y}Z" fill="${c}"/>`;
  for (const a of [-175, -150, -118, -80, -42, -18, 8, 172]) { const r = a * Math.PI / 180, ex = tx + Math.cos(r) * f, ey = ty + Math.sin(r) * f * .62 + f * .34, mx = tx + Math.cos(r) * f * .55, my = ty + Math.sin(r) * f * .85 - f * .1, n = f * .12; d += `<path d="M${tx} ${ty} Q${mx} ${my - n} ${ex} ${ey} Q${mx} ${my + n * 1.3} ${tx} ${ty + 2}Z" fill="${c}"/>`;
    for (let k = .3; k < .97; k += .09) { const u = 1 - k, px = u * u * tx + 2 * u * k * mx + k * k * ex, py = u * u * ty + 2 * u * k * my + k * k * ey; d += `<path d="M${px - f * .03} ${py} l${Math.cos(r) * f * .1} ${f * .2 * (1.1 - k * .5)} l${f * .05} ${-f * .17}z" fill="${c}"/>`; } } return d; };
const estrelas = (w, h, n, e) => { let s = ''; for (let i = 0; i < n; i++) s += `<circle cx="${(R() * w).toFixed(1)}" cy="${(R() * h).toFixed(1)}" r="${(e * (.5 + R())).toFixed(2)}" fill="#fff" opacity="${(.35 + R() * .6).toFixed(2)}"/>`; return s; };
// casinhas empilhadas no morro, com janela acesa
const casas = (x0, x1, base, alt, t, cor) => { let s = ''; for (let l = 3; l >= 0; l--) for (let x = x0 - R() * t; x < x1; x += t * (.8 + R() * .5)) { const m = Math.sin((x - x0) / (x1 - x0) * Math.PI), y = base - alt * m * l / 3.4, w = t * (.9 + R() * .4), h = t * (.8 + R() * .5); s += `<rect x="${x}" y="${y - h}" width="${w}" height="${base - y + h + 2}" fill="${cor[l]}"/>`; for (let k = 0; k < 2; k++) if (R() < .62) s += `<rect x="${x + w * (.16 + k * .42)}" y="${y - h * .72}" width="${w * .22}" height="${h * .28}" fill="${R() < .8 ? '#ffc861' : '#8fd7ff'}"/>`; } return s; };
const svg = (w, h, corpo) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${DEFS}${corpo}</svg>`;

function icone() { sem = 11; const H = 640; // horizonte
  return svg(1024, 1024, `<clipPath id="q"><rect x="24" y="24" width="976" height="976" rx="224"/></clipPath><g clip-path="url(#q)">
<rect width="1024" height="${H + 30}" fill="url(#ceu)"/>${estrelas(1024, 330, 46, 2.6)}
<circle cx="512" cy="400" r="470" fill="url(#halo)"/><circle cx="512" cy="400" r="268" fill="url(#lua)"/><g fill="#f0a850" opacity=".35"><circle cx="420" cy="300" r="34"/><circle cx="600" cy="250" r="22"/><circle cx="640" cy="360" r="44"/></g>
${coqueiro(150, 690, 520, 60, '#0c0c2c')}${coqueiro(884, 690, 440, -46, '#0c0c2c')}
<rect y="${H}" width="1024" height="400" fill="url(#pista)"/><path d="M0 ${H} H1024" stroke="#ff9a5a" stroke-width="5" opacity=".7"/>
<path d="M500 ${H} h24 l20 400 h-64z" fill="#ffcf3f" opacity=".55"/>
<ellipse cx="512" cy="930" rx="430" ry="60" fill="#ffd27a" opacity=".3" filter="url(#b12)"/>
<path d="M270 800 L120 1024 H460 L400 800Z M754 800 L904 1024 H564 L624 800Z" fill="url(#feixe)" opacity=".8" filter="url(#b12)"/>
<g transform="translate(512 880) scale(1.62)">${carro}</g></g>
<rect x="36" y="36" width="952" height="952" rx="212" fill="none" stroke="url(#ouro)" stroke-width="24"/>`); }

const logo = (x, y, s, meio) => `<g transform="translate(${x} ${y}) scale(${s})"><g transform="skewX(-8)"><rect x="0" y="0" width="74" height="44" fill="#17c964"/><text x="37" y="37" font-family="BRND Anton" font-size="36" text-anchor="middle" fill="#06210f">BR</text></g>
<g font-family="BRND Anton" font-size="52" fill="url(#ouro)" transform="skewX(-8)" style="paint-order:stroke" stroke="#0a0820" stroke-width="5" stroke-linejoin="round"><text x="8" y="100">NIGHT</text><text x="16" y="156">DRIVE</text></g></g>`;
function lateral() { sem = 23; const W = 656, A = 1256, H = 800; // 4x de 164 x 314
  const fio = (y, q) => `<path d="M-10 ${y} Q150 ${y + q} 318 ${y + 20} Q500 ${y + q + 30} 670 ${y - 20}" fill="none" stroke="#08081c" stroke-width="5"/>`;
  let band = ''; const cs = ['#ff4d4d', '#ffd23f', '#2fc4b2', '#4d8dff', '#ff8a2e', '#f3f0e6']; for (let i = 0; i < 13; i++) { const t = (i + .5) / 13, x = -10 + 690 * t, y = 580 + 4 * t * (1 - t) * 62; band += `<path d="M${x - 19} ${y} h38 l-4 42 l-15 -13 l-15 13z" fill="${cs[i % 6]}"/>`; }
  return svg(W, A, `<rect width="${W}" height="${H + 20}" fill="url(#ceu)"/>${estrelas(W, 560, 70, 2.6)}
<circle cx="452" cy="500" r="330" fill="url(#halo)"/><circle cx="452" cy="500" r="140" fill="url(#lua)"/><g fill="#f0a850" opacity=".35"><circle cx="404" cy="450" r="18"/><circle cx="500" cy="470" r="25"/></g>
${casas(-60, 480, H, 170, 46, ['#0e0d2c', '#16143c', '#211b4c', '#2f2358'])}${casas(330, 720, H, 70, 52, ['#0c0b26', '#131135', '#1d1845', '#291f50'])}
${coqueiro(610, 810, 420, -38, '#090920')}
<path d="M312 830 V392 H326 V830Z M236 428 H402 V440 H236Z" fill="#08081c"/><path d="M319 470 Q230 440 176 486" fill="none" stroke="#08081c" stroke-width="9"/><circle cx="172" cy="492" r="120" fill="url(#poste)"/><ellipse cx="172" cy="490" rx="26" ry="10" fill="#fff3cf"/>
${fio(420, 46)}${fio(438, 52)}${fio(458, 62)}<path d="M-10 578 Q335 704 670 578" fill="none" stroke="#08081c" stroke-width="4"/>${band}
<rect y="${H}" width="${W}" height="${A - H}" fill="url(#pista)"/><path d="M0 ${H} H${W}" stroke="#ff9a5a" stroke-width="5" opacity=".6"/>
<path d="M322 ${H} h12 l34 460 h-80z" fill="#ffcf3f" opacity=".6"/>
<path d="M190 1020 L60 1256 H330 L290 1020Z M466 1020 L596 1256 H326 L366 1020Z" fill="url(#feixe)" opacity=".8" filter="url(#b12)"/><ellipse cx="328" cy="1100" rx="290" ry="42" fill="#ffd27a" opacity=".3" filter="url(#b12)"/>
<g transform="translate(328 1092) scale(1.12)">${carro}</g>${logo(66, 52, 2.05)}`); }
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1520, height: 1300 } });
  const foto = async (s, w, h, arq, k, fundo) => { await p.setContent(`<style>${fontes} *{margin:0} body{background:${fundo || 'transparent'};width:${w}px;height:${h}px;overflow:hidden} svg{display:block;width:${w}px;height:${h}px}</style>${s}`); await p.evaluate(() => Promise.all([...document.fonts].map((f) => f.load().catch(() => 0)))); await p.screenshot({ path: path.join(out, arq), clip: { x: 0, y: 0, width: w, height: h }, omitBackground: !fundo }); };
  await foto(icone(), 1024, 1024, 'icone.png'); await foto(lateral(), 656, 1256, 'lateral.png');
  const u = (a) => 'data:image/png;base64,' + fs.readFileSync(path.join(out, a)).toString('base64'), I = u('icone.png'), L = u('lateral.png'), im = (q, w, h, x = '') => `<img src="${q}" style="display:block;width:${w}px;height:${h}px;${x}">`;
  await foto(im(L, 164, 314), 164, 314, 'lateral_164.png', 1, '#000');
  await foto(`<div style="background:#fff;width:150px;height:57px;position:relative">${im(I, 51, 51, 'position:absolute;right:4px;top:3px')}</div>`, 150, 57, 'topo_150.png', 1, '#fff');
  // amostra para aprovação: ícone grande, tamanhos pequenos e a janela do instalador
  const bt = (t, k) => `<span style="border:1px solid #adadad;background:#e1e1e1;padding:5px 20px;margin-left:8px;${k || ''}">${t}</span>`;
  await foto(`<div style="width:1500px;height:900px;background:#e9ecf2;position:relative;font-family:'BRND Sans'">${im(I, 560, 560, 'position:absolute;left:60px;top:60px')}
   <div style="position:absolute;left:60px;top:670px;display:flex;align-items:flex-end;gap:34px">${[128, 64, 48, 32, 16].map((k) => im(I, k, k)).join('')}</div>
   <div style="position:absolute;left:690px;top:110px;width:497px;height:400px;transform:scale(1.5);transform-origin:0 0;background:#fff;box-shadow:0 12px 40px #0005;font-size:12px;color:#111"><div style="height:28px;line-height:28px;padding-left:8px;background:#f3f3f3">Instalação de BR Night Drive</div><div style="display:flex">${im(L, 164, 314)}<div style="padding:18px 20px"><b style="font-size:17px">Bem-vindo ao BR Night Drive</b><p style="margin-top:16px;line-height:1.5">Este assistente vai instalar o jogo no seu computador.</p><p style="margin-top:12px">Clique em Próximo para continuar.</p></div></div><div style="position:absolute;right:12px;bottom:14px">${bt('Próximo &gt;', 'border-color:#0078d7')}${bt('Cancelar')}</div></div></div>`, 1500, 900, 'amostra.png', 1, '#e9ecf2');
  await b.close();
})();
