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
  // 4) motor, marchas e freio
  motor: {
    velocidade: 0.75,                       // velocidade máxima de TODOS os carros (1 = original; 0.75 = 25% menor, pedido do dono).
                                            // prazos, tempos de ouro/racha e metas de velocidade acompanham sozinhos
    lentos: { ate: 100, mais: 1.15 },       // carro que não passa de 100 km/h (já com a conta de cima) ganha 15%
    limites: [0, 0.33, 0.6, 0.83, 0.96, 1.05], // até onde vai cada marcha (parte da velocidade máxima)
    marchas: true,                          // false = força igual em todas as marchas (como era antes)
    forca: [1.42, 1.2, 1.12, 1.11, 1.05],  // força da 1ª à 5ª: arranca forte e vai ficando mais comprida
    geral: 0.38,                            // força do motor em tudo (menor = marchas mais demoradas)
    curva: 0.22,                            // dentro da marcha: enche no meio do giro e perde o fôlego no fim (0 = sempre igual)
    troca: 0.2,                             // segundos sem força na troca de marcha
    sente: 0.2,                             // o quanto se sente a marcha passando: o giro baixa mais esta parte na troca e volta (0 = quase não se nota)
    alivio: 0.44,                           // o quanto o som continua na troca (1 = não muda; menor = "vrum" mais separado)
    giro: 4400,                             // giro a mais no fim da marcha (o som sobe até 1300 + isto)
    reduz: 0.6, reduzPisando: 0.8,          // volta uma marcha quando cai para esta parte do começo dela (soltando / acelerando)
    acelerador: 7,                          // rapidez com que a força entra ao pisar (maior = na hora)
    motorSegura: [1.35, 1.15, 1.0, 0.92, 0.88], // freio-motor ao tirar o pé, da 1ª à 5ª
    freioComeca: 0.4,                       // o freio entra com esta parte da força...
    freioEnche: 0.22,                       // ...e chega à força toda neste tempo (segundos)
    freioForca: 1.12,                       // força do freio cheio (compensa o começo macio)
    mergulho: 340,                          // carroceria abaixa na freada e senta na arrancada (menor = mexe mais)
    mergulhoPx: 2.4,                        // o quanto a carroceria anda sobre as rodas
  },
  // 5) freio de mão com drift: puxou virando, a traseira solta; segurando o volante e o acelerador o carro fica de lado.
  //    Em linha reta o freio de mão só freia, como sempre.
  drift: {
    ligado: true,      // false = como era antes (gira e para)
    minimo: 70,        // velocidade mínima para começar (70 = 21 km/h)
    entra: 9,          // rapidez com que a traseira solta
    sai: 2.6,          // rapidez com que o pneu volta a segurar
    angulo: 40,        // graus de lado segurando o volante para dentro e acelerando
    anguloFreio: 58,   // graus de lado com o freio de mão ainda puxado
    anguloSolto: 6,    // graus com o volante solto (o carro vai endireitando)
    controle: 3.2,     // rapidez com que o carro busca esse ângulo (menor = mais solto)
    curva: 2.9,        // o quanto o carro faz a curva de lado (maior = curva mais fechada)
    perda: 0.45,       // velocidade perdida escorregando (0 = nada, 1 = como era antes)
    freia: 85,         // o quanto o freio de mão segura durante o drift (em linha reta é 260)
    motor: 1.24,       // força do motor que vai para o chão com o pneu escorregando (o drift não vira atalho)
    porCarro: 9,       // graus a mais nos carros fortes e a menos nos fracos
    porVelocidade: [1.15, 0.82], // ângulo devagar e a 130 km/h ou mais
    contraVolante: 0.8,// rodas da frente viram para o lado do escorregão (só visual)
  },
  // 6) câmera (sem nenhuma tremida)
  camera: {
    antecipa: true,      // false = como era antes (só olha reto para a frente)
    olha: 0.42,          // segundos de caminho que ela mostra à frente do carro
    curva: 1.9,          // o quanto ela olha para dentro da curva (0 = nada)
    entra: 4,            // rapidez com que ela começa a olhar para a curva (menor = mais macia)
    freio: 0.3,          // o quanto ela recolhe quando você freia (0 = nada)
    macia: 3,            // rapidez com que o olhar muda (menor = mais preguiçosa)
    segue: 7,            // rapidez com que ela acompanha o carro
    limite: [0.5, 0.55], // até onde o carro pode sair do meio da tela [lado, cima/baixo] (1 = beira da tela)
    abre: 2.2,           // rapidez com que ela sobe um pouco ao acelerar
    fecha: 1.2,          // rapidez com que ela volta para perto ao parar
    mola: 12,            // rapidez do empurrão da batida (vai e volta uma vez só)
    empurraoMax: 18,     // maior empurrão possível, mesmo com várias pancadas juntas
    lombada: 2.5,        // toque de leve ao passar em lombada, buraco ou poça (0 = nada)
  },
  // 7) noite: a escuridão multiplica as cores do chão (não é mais um véu cinza por cima) e cada luz pinta o que ilumina
  noite: {
    multiplica: true,            // false = o véu escuro de antes
    cidade: [0.17, 0.17, 0.40],  // cor da sombra na cidade (vermelho, verde, azul; menor = mais escuro)
    roca: [0.17, 0.26, 0.52],    // cor da sombra na roça (luar)
    luar: [4, 9, 25],            // azul somado de leve em tudo na roça (na cidade entra 60%): a sombra nunca fica preta
    beira: 0.7,                  // brilho nas beiras da tela (1 = igual ao meio)
    luz: 0.92,                   // força dos postes e letreiros no chão
    corDaLuz: 0.78,              // o quanto a luz pinta o chão com a cor dela (0 = luz branca, 1 = cor pura)
    farolForca: 1.3,             // força do seu farol no chão (1 = como era)
    farol: '#ffe9c4',            // cor dos faróis no chão
    brilho: 0.9,                 // força dos halos coloridos (somam sem estourar em branco)
  },
  // 8) dia, fim de tarde e sombras: sol quente igual na tela toda e sombra azulada (não preta)
  dia: {
    novo: true,                  // false = como era antes (degradê preso na tela e sombra quase preta)
    sol: 0.7,                    // força do sol (0 = dia nublado)
    corDoSol: [255, 240, 200],   // cor do sol no meio do dia
    corDourada: [255, 212, 148], // cor do sol na manhãzinha e no fim de tarde
    dourada: 0.04,               // força a mais do sol nessas horas
    // cor do céu no fim de tarde, na ordem em que passa: dourado, rosa, roxo (de manhã passa ao contrário)
    ceu: [[255, 220, 178], [246, 158, 138], [124, 98, 176]],
    sombra: 0.74,                // força das sombras (0 a 1)
    corDaSombra: [70, 88, 150],  // cor da sombra (azulada: é o céu que clareia ela)
    comprida: 1.9,               // tamanho da sombra bem cedo e no fim da tarde
    chuva: 0.8,                  // quanto a chuva tira do sol e das sombras
  },
  // 9) texturas procedurais: o jogo inventa o chão sozinho, sem repetir o desenho (o mapa não muda)
  procedural: {
    ligado: true,                // false = os quadradinhos repetidos de antes
    relevo: 1,                   // altos e baixos do chão (0 = liso)
    manchas: 1,                  // mato seco/fechado, terra clara/úmida, asfalto gasto (0 = cor única)
    detalhes: 1,                 // touceiras, florzinhas e pedrinhas (0 = nenhuma)
    sujeira: 1,                  // desgaste de calçada, piso e telhado (0 = limpo)
  },
  // 10) relevo do chão (imitação de displacement)
  relevo: {
    ligado: true,                // false = chão sem altura
    torroes: 1,                  // torrões e sulcos da terra, com sombra própria (0 = nenhum)
    sombra: 1,                   // força da sombra que o relevo faz nele mesmo
    plantas: 1,                  // altura da plantação e do capim (0 = achatados no chão)
    buracos: 1,                  // profundidade dos buracos do asfalto (0 = pintados)
    farol: 1,                    // relevo aparecendo na luz do farol de noite (0 = desligado)
  },
  // 11) nitidez das texturas: quantos pontos de desenho cabem em cada passo do mapa (1 = como era antes, borrado)
  nitidez: {
    chao: { baixa: 1, media: 2.25, alta: 3, ultra: 3 }, // chão, ruas, calçadas e copa da plantação
    telhado: { baixa: 1, media: 2.25, alta: 3, ultra: 3 }, // telhados, lajes e letreiros
    figura: 3,                   // pontos por passo das figuras de grama, asfalto, terra, areia, sujeira
    arvore: 6,                   // pontos por passo das copas
    tela: { baixa: 1, media: 1, alta: 1.5, ultra: 1.5 }, // a tela é desenhada com mais pontos do que o monitor tem e depois reduzida: risco fino e beirada ficam limpos
    definicao: { baixa: 0, media: 0.6, alta: 1, ultra: 1 }, // realce das beiradas na imagem pronta (0 = nenhum; muito alto cria contorno claro)
    telaMax: 6e6,                // teto de pontos da tela (monitor 4K já é nítido: não aumenta além disto)
    parede: 1.75,                // paredes com janelas, em relação a antes
    miudo: 1.5,                  // detalhe miúdo novo nas texturas: grão, folha, pedrinha (0 = nenhum)
    minimo: 0.85,                // o quanto a nitidez automática pode baixar se o jogo pesar (em relação aos pontos do monitor)
  },
  // 12) materiais PBR: metal (0 = tinta ou vidro, 1 = metal puro), aspero (0 = espelho, 1 = fosco), verniz (aspereza da camada transparente por cima)
  pbr: {
    ligado: true,                // false = sem materiais
    lataria: { metal: 0.12, aspero: 0.42, verniz: 0.16 },  // pintura de fábrica
    metalica: { metal: 0.6, aspero: 0.34, verniz: 0.13 },  // acabamento metálico da oficina
    fosco: { metal: 0, aspero: 0.68 },                     // acabamento fosco
    vidro: { metal: 0, aspero: 0.14 },
    cromo: { metal: 1, aspero: 0.2 },
    asfaltoMolhado: { aspero: 0.36 },
    brilho: 0.8,                 // brilho do sol na lataria
    reflexo: 0.55,               // céu e nuvens refletidos na lataria e no vidro
    noite: 0.75,                 // brilho dos postes e letreiros na lataria
    telhado: 1,                  // sol nos telhados de metal
    molhado: 0.8,                // postes brilhando nos grãos do asfalto molhado
  },
  // 13) céu HDR feito pelo jogo (hora, nuvens, chuva e clarão da cidade): aparece refletido no carro e nas poças
  ceu: {
    ligado: true,
    poca: 1,                     // céu refletido nas poças (0 = como era)
  },
  // 14) traçado de raios e luz dinâmica
  raios: {
    ligado: true,                // false = luz atravessa tudo, como era
    volta: 1,                    // luz do farol que bate na parede e volta com a cor dela (0 = nenhuma)
    postes: true,                // casas fazem sombra na luz dos postes e letreiros
    sombraPoste: 0.72,           // força dessa sombra (0 a 1)
    reflexo: 0.8,                // reflexo da rua e do céu na lataria e nos vidros
    dinamica: 1,                 // freio, ré, seta e semáforo pintando o chão
  },
  // 15) partículas
  particulas: {
    ligado: true,                // false = como era
    maximo: { media: 450, alta: 1100, ultra: 1800 }, // quantas ao mesmo tempo
    folhas: 1,                   // folhas caindo das árvores (0 = nenhuma)
  },
  // 16) luz volumétrica: o facho aparecendo no ar
  volumetrica: {
    ligado: true,
    ar: 0.34,                    // quanto a luz aparece no ar limpo
    neblina: 0.55,               // a mais com neblina
    chuva: 0.12,                 // a mais com chuva
    postes: 0.75,                // cone dos postes e halo dos letreiros
    sol: 1,                      // raios de sol entre os prédios (sol baixo ou neblina)
    poeirinha: 0.8,              // pó brilhando dentro do facho (0 = nenhum)
  },
  // 17) tremida da câmera: só em pancada, nunca dirigindo normal (liga e desliga em Configurações > Vídeo)
  tremida: {
    suave: 3,                    // tamanho na batida mais forte
    forte: 7,
    ritmo: 7,                    // vai e vem por segundo
    some: 6,                     // rapidez com que acaba (maior = mais curta)
  },
  // 19) placa de vídeo: o que ela faz por cima do desenho (cada parte pode ser desligada: false)
  gpu: {
    ligado: true,
    definicao: true,             // realce das beiradas na imagem pronta (força em nitidez.definicao)
    ondas: true,                 // ondas do mar, do porto e do rio ponto a ponto
    carros: true,                // tinta, verniz e ambiente refletido nos carros
    chao: true,                  // mapa de normais, material e luz do céu no chão
    sombras: true,               // mapa de sombras do sol, com a luz passando pelos buracos das folhas
    maciez: 1,                   // maciez da beira da sombra
    clarao: 0.2,                 // água: brilho do sol até aqui fica igual; o que passa disso (o clarão branco) é segurado (1 = não segura)
    reflexo: true,               // cena espelhada no chão molhado, nas poças, no rio e no mar
    forcaReflexo: 1.35,           // força do espelho
    alcance: 2.4,                // comprimento do que aparece espelhado (1 = ângulo exato da câmera)
    particulas: true,            // fumaça, poeira, água e faíscas calculadas na placa
    fundo: true,                 // fundo da água: refração e cáustica (ajustes nos blocos 30 e 31)
    mato: true,                  // capim, flores, folhas e pedrinhas (ajustes no bloco 21)
    borrao: true, foco: true,    // ligar o borrão de velocidade e o desfoque de fundo (ajustes no bloco 20)
    quantas: 1,                  // quantidade de partículas
    brilho: true,                // brilho HDR, materiais emissivos e luz no ar feitos na placa
    brilhoHDR: 0.8,              // quanto a luz transborda em volta
    exposicao: 1,                // força geral do brilho e da luz no ar
    emissivos: { poste: 5, farol: 6, freio: 4.5, semaforo: 4, letreiro: 1.4, faisca: 4 }, // força de cada luz (1 = branco da tela)
    relevo: 1,                   // força do mapa de normais do chão
    brilhoChao: 1,               // brilho do sol, dos postes e dos faróis nos grãos do chão
  },
  // 18) correção de cor de cinema: [sombra R, G, B, luz R, G, B, contraste, saturação]; positivo = mais daquela cor
  cores: {
    ligado: true,
    forca: 1,                    // 0 = sem efeito
    dia: [-0.012, 0.004, 0.022, 0.022, 0.012, -0.016, 0.2, 1.2],
    dourada: [0.006, 0, 0.018, 0.026, 0.012, -0.026, 0.18, 1.2],
    cidade: [0.012, -0.012, 0.05, 0.035, 0.008, -0.03, 0.2, 1.16],
    roca: [-0.02, 0.012, 0.045, 0.03, 0.012, -0.02, 0.16, 1.12],
    chuva: [-0.015, 0.008, 0.035, -0.006, 0.004, 0.012, 0.14, 1.02],
  },
  /* 20) LENTE: borrão de velocidade e desfoque de fundo (precisa de placa de vídeo; Alto e Ultra) */
  borrao: {
    suave: 15, forte: 30,       // quanto tempo a "foto" fica aberta, em milésimos de segundo (mais = rastro mais comprido)
    comeca: [65, 125],          // km/h em que o borrão começa e em que fica completo
    perto: [45, 260, 0.35],     // perto do carro borra menos: até 45 passos fica mais nítido, a 260 borra tudo; 0.35 = força perto
  },
  foco: { tamanho: 11, nitido: 75 }, // menu, pausa, garagem e cena: tamanho do desfoque e raio nítido em volta do carro
  /* 21) MATO em instâncias (placa de vídeo; Alto e Ultra) */
  mato: {
    passo: 6.5,                 // distância entre touceiras (menor = mais fechado e mais pesado)
    altura: 4.3, alturaRoca: 3.4, // altura na cidade e quanto cresce a mais na roça (o carro tem 42 de comprimento)
    quantidade: { alta: 0.8, ultra: 1 }, // parte das touceiras desenhada em cada gráfico
    flores: 0.028, folhas: 26, pedras: 0.05, // chance de flor onde o mato é fechado, folhas caídas por árvore, pedrinhas na terra
  },
  /* 22) FORMAS: prédios e casas montados por regra (vale em todos os gráficos) */
  formas: { ligado: true, casas: 0.36, sobrados: 0.26 }, // parte das casas em L com puxadinho e parte com andar de cima recuado
  /* 23) ROLAGEM das listas: tempo da entrada (ms), quantos pontos desliza e espera entre um item e outro */
  rolagem: { ligado: true, tempo: 380, desliza: 14, fila: 45 },
  /* 24) SOM gravado de motor, pneu e batida. ligado: false volta aos sons feitos no computador.
     Os volumes daqui são o equilíbrio entre eles; o volume geral é o "Motor" das Configurações */
  som: {
    ligado: true,
    motor: 0.8, abafado: 500, aberto: 3200, // volume; quanto o som fica fechado sem acelerar e quanto abre com o pé no fundo
    tomCarro: 0.6,                          // quanto cada carro muda o tom (0 = todos iguais, 1 = diferença máxima)
    canta: 0.17, terra: 0.2, raspa: 0.13,   // pneu cantando, pneu na terra, lataria raspando na parede
    batida: 0.33, quebra: 0.45, estalo: 0.14, // pancada, coisa quebrando (madeira e ferro), estalo do escapamento
  },
  /* 25) SOMBRA DAS NUVENS: manchas de sombra passando devagar na cidade, de dia (as mesmas nuvens do reflexo). ligado: false = céu limpo */
  nuvens: {
    ligado: true,
    sombra: 0.6, quantas: 1,       // força da sombra (0 a 1); mais ou menos nuvens (1 = normal)
    tamanho: 4200, beira: 0.42,    // tamanho das nuvens (maior = nuvens maiores); maciez da beira
    vento: [13, 5],                // para onde e com que velocidade andam (passos do mapa por segundo; o carro tem 45 de comprimento)
    cor: [128, 142, 178],          // cor da sombra (azulada, clara: embaixo da nuvem ainda é dia)
  },
  /* 26) ONDAS de Gerstner (crista fina, vale largo). O ritmo da onda na praia não muda. ligado: false = água de antes */
  ondas: {
    ligado: true,
    mar: 1, porto: 0.35, rio: 0.16, // altura em cada lugar (0 = liso)
    crista: 0.62,                  // o quanto a crista afina (0 = onda redonda, 0.9 = bem pontuda)
    espuma: 0.7, brilho: 1,        // espuma na crista; brilho do sol e dos postes na água
  },
  /* 27) FRESNEL: a água e as poças espelham pouco vistas de cima e mais nas beiras da tela (1 = força única de antes) */
  fresnel: { ligado: true, meio: 0.72, beira: 1.35, angulo: 4.6 },
  /* 28) AR (espalhamento atmosférico): cor do céu e do sol pela conta do ar. nevoa = umidade/poeira (mais = tarde mais dourada);
     sol, ceu, sombra = o quanto essas cores seguem a conta (0 = só as cores escolhidas à mão) */
  ar: { ligado: true, nevoa: 1, sol: 0.3, ceu: 0.4, sombra: 0.3 },
  /* 29) LUZ DE CONTORNO: fio fino de luz na beira do carro, do lado de onde a luz vem */
  contorno: {
    ligado: true,
    largura: 1.7,                  // grossura do fio (o carro tem 23 de largura)
    poste: 1, lua: 0.24, sol: 0.75, // força: luz dos postes e letreiros, luar, sol
    outros: 0.65,                  // nos carros do trânsito (1 = igual ao seu)
    corLua: [150, 182, 255],
  },
  /* 30) CÁUSTICA: desenhos de luz que o sol faz no fundo da água rasa */
  caustica: { ligado: true, piscina: 0.46, mar: 0.34, rio: 0.14, ritmo: 1, tamanho: 96 }, // tamanho = maior, desenhos maiores
  /* 31) REFRAÇÃO: o fundo aparece na água rasa e entorta com as ondinhas */
  refracao: { ligado: true, piscina: 1.5, mar: 2, raso: 120 }, // quanto entorta; até onde o fundo do mar aparece (o carro tem 45 de comprimento)
  /* 32) LUZ ATRAVESSANDO A FOLHA: copas acesas por dentro com o sol baixo e, de noite, perto dos postes */
  folha: { ligado: true, dourada: 1, meioDia: 0.3, poste: 0.7 },
  /* 34) ESPECTRO DE ONDAS: o mar vira a soma de centenas de ondas de tamanhos e lados diferentes, mais bravo com vento e chuva */
  espectro: {
    ligado: true,
    calmo: 0.2, bravo: 0.36,       // inclinação das ondas no dia calmo e no temporal
    espalha: 2,                    // maior = ondas mais alinhadas com o vento
    espuma: 0.5,                   // espuma nas cristas das ondas menores
  },
  /* 35) VIDA NO MAR: pedras, corais, algas, peixes, arraia, tartaruga, siri e caranguejo na praia da cidade grande */
  vidaMar: {
    ligado: true,
    pedras: 1, algas: 1, peixes: 1, caranguejos: 1, // quantidade (1 = normal, 0 = nenhum)
    tamanho: 0.528,                // tamanho do caranguejo e do siri (1 = o primeiro tamanho; o dono pediu 40% menor e depois mais 12%)
    sombra: 0.34,                  // sombra dos bichos no fundo, com o sol
    susto: 75,                     // a que distância do carro eles fogem (o carro tem 45 de comprimento)
  },
  /* 36) FIOS DOS POSTES (caem de verdade quando o poste é derrubado) E CAIXA D'ÁGUA DOS TELHADOS */
  fios: {
    ligado: true,
    peso: 130,                     // gravidade do fio (maior = cai mais rápido)
    folga: 1.02,                   // quanto o fio é mais comprido que o vão
    arrebenta: 1.03,               // esticou mais que isso (1 = tamanho do fio): arrebenta
    ar: 1.6, atrito: 9,            // freio no ar e no chão
    maxima: 190,                   // velocidade máxima de um pedaço de fio (não chicoteia)
    faisca: 5,                     // segundos soltando faísca no chão
    arrasta: 0.3,                  // quanto o carro arrasta o fio caído
  },
  telhado: { caixa: 30 },          // altura das caixas d'água (um carro tem uns 12)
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
// empurrão da câmera: ganha velocidade (nunca pula de lugar), chega a "forca" pontos e volta uma vez só, sem balançar
Pancada.camera = function (dx, dy, forca) {
  const C = AJUSTE.camera, d = Math.hypot(dx, dy); if (!d || !forca) return;
  const v = C.mola * Math.E, vmax = C.empurraoMax * v;
  Cam.kvx = (Cam.kvx || 0) + dx / d * forca * v; Cam.kvy = (Cam.kvy || 0) + dy / d * forca * v;
  const q = Math.hypot(Cam.kvx, Cam.kvy); if (q > vmax) { Cam.kvx *= vmax / q; Cam.kvy *= vmax / q; }
};
// metas de velocidade (desafio e conquista) acompanham a velocidade dos carros, de 5 em 5 km/h
const META_VEL = (v) => Math.floor(v * AJUSTE.motor.velocidade / 5) * 5;

function pontos(tipo) { return AJUSTE.nitidez[tipo][Settings.quality] || 1; } // pontos por passo do mapa no gráfico escolhido
