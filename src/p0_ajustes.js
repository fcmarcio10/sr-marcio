/* ============================ AJUSTES DE SENSAÇÃO DO JOGO ============================
   Todos os valores fáceis de mexer ficam aqui. Mude o número, rode ./tools/build.sh e teste.
   (preços, prêmios, prazos e velocidade máxima NÃO ficam aqui: são regras do jogo) */
const AJUSTE = {
  // 1) movimento liso: o desenho mostra o ponto certo ENTRE dois passos da física (some o tremor em telas de 75, 144 Hz...)
  movimento: {
    liso: true,      // false = como era antes (para comparar)
    saltoMax: 40,    // andou mais que isso num passo só (reposicionar, trocar de lugar): aparece direto lá, sem deslizar
  },
  // 2) batidas com peso: esbarrão raspa e segue; pancada forte para o carro, gira e "segura" um instante
  batida: {
    forcaMax: 400,        // pancada (velocidade contra a parede) que já conta como a mais forte: 400 = 120 km/h
    quiqueFraco: 0.22,    // quanto da velocidade volta num esbarrão (0 a 1)
    quiqueForte: 0.03,    // quanto volta na pancada mais forte (a lataria amassa e segura)
    atritoDeLado: 0.10,   // raspando de lado: perde pouca velocidade e segue
    atritoDeFrente: 0.55, // batendo de frente: agarra
    giro: 0.0014,         // o quanto a pancada fora do centro roda o carro
    giroMax: 4.2,
    pausa: 0.085,         // segundos em que o jogo quase para na pancada mais forte (0 = sem pausa)
    pausaRitmo: 0.06,     // ritmo do jogo durante a pausa (1 = normal)
    pausaVolta: 0.12,     // segundos para voltar ao ritmo normal
    tonto: 0.5,           // segundos com pouca força e pouco volante depois da pancada mais forte
    empurrao: 14,         // empurrão único da câmera para o lado da pancada (sem tremer)
    tremida: 0,           // tremida aleatória da câmera na batida (1 = como era antes)
    outroDesliza: 0.55,   // o quanto o carro batido escorrega para o lado
    outroGira: 0.00022,   // o quanto o carro batido roda
  },
  // 3) direção e traseira: o volante volta aos poucos e a traseira demora um instante para assentar
  //    (valores em dupla: [devagar, a 130 km/h ou mais])
  direcao: {
    vira: [2.4, 1.8],      // rapidez do volante ao virar
    volta: [3.6, 1.7],     // rapidez do volante ao soltar (menor = volta mais devagar)
    inercia: true,         // false = o carro gira junto com o volante, como em trilho (como era antes)
    resposta: [22, 13],    // rapidez com que o carro começa e para de girar (menor = mais pesado)
    balanco: 0.72,         // 1 = para seco; menor que 1 = a traseira passa um pouquinho e volta
    aderencia: [16, 11.5], // o quanto o pneu segura o carro de lado (menor = escorrega mais)
    chiado: 150,           // escorregão que faz o pneu cantar no máximo (maior = canta menos)
    inclina: 1050,         // inclinação da carroceria na curva (menor = inclina mais)
  },
};
/* Pancada: força de 0 a 1, pausa curtinha do jogo e empurrão da câmera */
const Pancada = { t: 0, volta: 0 };
Pancada.forca = (vn) => Math.max(0, Math.min(1, vn / AJUSTE.batida.forcaMax));
Pancada.bate = function (f) { const B = AJUSTE.batida; if (f < 0.3 || !B.pausa) return; this.t = Math.max(this.t, B.pausa * (f - 0.15) / 0.85); this.volta = B.pausaVolta; };
// ritmo do jogo neste quadro (1 = normal)
Pancada.ritmo = function (dt) {
  const B = AJUSTE.batida;
  if (this.t > 0) { this.t -= dt; return B.pausaRitmo; }
  if (this.volta > 0) { const k = 1 - this.volta / B.pausaVolta; this.volta -= dt; return B.pausaRitmo + (1 - B.pausaRitmo) * Math.max(0, k); }
  return 1;
};
Pancada.camera = function (dx, dy, forca) { const d = Math.hypot(dx, dy) || 1; Cam.kx = (Cam.kx || 0) + dx / d * forca; Cam.ky = (Cam.ky || 0) + dy / d * forca; };
