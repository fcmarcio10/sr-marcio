# Brasil City

Simulador de construção e administração de cidades brasileiras, feito para o navegador com
HTML5, CSS, JavaScript, Three.js (WebGL) e Vite.

## Como abrir

Precisa do Node.js 18 ou mais novo.

```bash
cd brasil-city
npm install
npm run dev
```

Abra o endereço que aparecer (normalmente http://localhost:5173).

Para gerar a versão final (pasta `dist/`, que pode ser aberta por qualquer servidor de arquivos):

```bash
npm run build
npm run preview
```

`npm run build:unico` gera `dist-unico/index.html`, uma página única com tudo dentro (é o arquivo
publicado como artefato: https://claude.ai/artifact/CLo8Z3wNtWkdGJTVSGDTme).

## Controles

| Ação | Como |
| --- | --- |
| Mover a câmera | W A S D, setas ou botão do meio do mouse |
| Girar e inclinar | Botão direito + arrastar, Q / E, R / F |
| Aproximar / afastar | Roda do mouse, + / - |
| Vista de cima | V |
| Centralizar | Home |
| Pausar / velocidades | Espaço, 1, 2, 3 |
| Girar construção | T |
| Confirmar demolição | Enter (ou clique de novo no que está marcado) |
| Cancelar ferramenta | Esc ou clique com o botão direito |
| Salvar | Ctrl + S |

## Como jogar (resumo)

1. Ligue ruas à rodovia (é por ela que chegam moradores e saem as mercadorias).
2. Marque zonas: residencial (baixa, média, alta), comercial, comercial de alta densidade, uso misto,
   escritórios, industrial e área pública.
3. Leve energia e água: tudo o que está ligado por rua (ou ponte) a uma usina e a uma captação recebe,
   sem fios e sem limite de distância. Quando falta, a cidade raciona (serviços essenciais por último).
   As estações de água precisam de energia; o reservatório guarda a sobra para as horas de falta.
4. Construa escolas, postos de saúde, polícia, bombeiros, coleta de lixo e praças: cada serviço tem
   alcance pelas ruas e capacidade limitada.
5. Crie pontos e linhas de ônibus. Controle cruzamentos (semáforo temporizado ou inteligente, PARE,
   rotatória), mão única e lombadas.
6. Acompanhe o orçamento (impostos e verbas), as estatísticas e as camadas de informação.
7. Produza: fazendas (soja, milho, trigo, cana, alimentos), minas e extração (madeira, pedra, areia,
   ferro, carvão, petróleo) e fábricas que transformam matéria-prima em alimentos, materiais de
   construção, aço, combustíveis e produtos industrializados. Tudo anda de caminhão pelas ruas; o que
   falta vem de fora e o que sobra é vendido pela rodovia. Os painéis ficam em Administração.

## Barra de construção

Ruas, Zoneamento, Serviços (cada especialidade separada; Água e energia com filtros), Paisagismo,
Agricultura e Indústria e Administração. O **trator** fica sempre no fim da barra: aponte para o que
quer demolir (só aquilo fica em vermelho) e clique; Esc ou botão direito larga o trator.

## Interface

Em cima ficam só o dinheiro, o saldo do dia, a população, a data e a hora e a velocidade do jogo.
Embaixo há quatro categorias, cada uma com painéis pequenos:

- **Construção**: Residencial, Comercial, Industrial, Serviços públicos e Infraestrutura.
- **Transporte**: Estradas, Avenidas, Rodovias, Trânsito, Ônibus, Terminais e Estacionamentos.
- **Paisagismo**: Árvores, Vegetação (e terreno), Praças, Parques e Decorativos.
- **Administração**: Economia, População, Serviços, Estatísticas e Informações.

Cada seção tem o seu **Demolir**, que só remove aquele tipo de coisa: passe o mouse para ver em vermelho
o que vai sair e quanto custa, clique ou arraste para escolher e confirme (Enter ou botão). Esc cancela.

## Configurações

Gráficos (qualidade Baixa, Média, Alta e Ultra; escala e resolução máxima; sombras; distância de desenho;
qualidade das construções e dos veículos; luzes dos veículos; texturas; oclusão de ambiente; reflexos; água; vegetação; efeitos de clima; iluminação;
antisserrilhado; neblina; desfoque de movimento e profundidade de campo opcionais; limite de 30, 60, 90, 120
quadros por segundo ou sem limite), Áudio (geral, música, carros, motos, caminhões, ônibus, sirenes, ambiente urbano,
natureza, clima, construção, efeitos, interface e mudo), Jogo (clima automático ou fixo, minimapa) e Indicadores (FPS, memória, objetos desenhados, veículos e
pedestres). Tudo muda na hora, fica salvo no navegador e tem o botão "Restaurar padrão".

## Clima e sons

Céu limpo, parcialmente nublado, nublado, chuva fraca, chuva moderada, tempestade (com raios e trovões) e
neblina, com nuvens que andam e fazem sombra no chão. A chuva cobre toda a tela em qualquer zoom; o chão
molha, forma poças e os carros andam com mais cuidado. Os sons mudam com o lugar que a câmera olha
(pássaros, grilos, vento, cidade, comércio, obras, indústria, rio, mar, mata) e com o clima; cada veículo
tem o ronco do seu motor (3 ou 4 cilindros, esportivo, diesel, elétrico, motos de vários tipos), com troca de
marcha, freio-motor e efeito Doppler; sirenes de polícia, ambulância e bombeiros, buzinas por tipo, freio a ar
e porta do ônibus. Os sons gravados são efeitos feitos com IA (ElevenLabs) e o resto é sintetizado
no próprio jogo.

## Modelos 3D

Prédios e veículos são modelados pelo próprio jogo:

- **Fachadas** (`src/buildings/arq.js`): paredes com os vãos recortados, janelas recuadas com moldura, caixilho
  e peitoril, portas com folha e soleira, vitrines com montantes, sacadas com laje e guarda-corpo, faixas entre
  andares, pilastras, cornijas, marquises e entradas.
- **Carros** (`src/agents/carros3d.js`): carroceria contínua (capô, para-brisa inclinado, teto, porta-malas),
  vidros transparentes com bancos e painel por dentro, faróis, lanternas, grade, para-choques, retrovisores,
  placas no padrão Mercosul e rodas com aro de raios. **60 modelos**: 25 de passeio, 10 motos com piloto,
  15 utilitários e caminhões (3 carretas articuladas) e 10 ônibus e veículos públicos (ônibus articulado).
- **Luzes**: faróis e lanternas presos à carroceria, fachos no chão, luz de freio, setas, pisca-alerta, luzes
  de gabarito e giroflex só em emergência; acendem sozinhos de noite, com chuva forte ou neblina.
- **Árvores** com galhos e copa de vários tufos, palmeiras com folhas em arco; mobiliário urbano (lixeiras,
  bancos, hidrantes, bocas de lobo, tampas de bueiro, placas de rua); letreiros com nomes em português.
- **Direção**: cada veículo segue a rota com o controlador Pure Pursuit num modelo de bicicleta (esterço
  progressivo, as rodas da frente viram, a carroceria inclina na curva e afunda na freada).

## Prédios do pack Criatto Brasil V3

- 40 prédios residenciais prontos do pack (13 de média e 27 de alta densidade) nascem sozinhos nas zonas residenciais média e alta, com texturas de verdade, 3 níveis de detalhe e janelas que acendem de noite.
- Cada prédio é baixado só quando aparece na cidade; enquanto isso aparece o prédio desenhado pelo jogo.
- Para preparar modelos novos do pack: `node tools/criatto-preparar.mjs <pasta Criatto_Brasil_V3> [...]` (grava em `public/criatto/` e atualiza `src/buildings/criatto_registro.json`).
- Lista dos modelos e o que falta receber: `docs/criatto_registro.md`. Teste: `node tests/criatto.mjs`.

## Ruas e estacionamento

Na aba Ruas há rua com vagas dos dois lados, com vagas de um lado, sem estacionamento, rua comercial (com
carga e descarga e vagas de moto), rua com vagas inclinadas, rua de carga e descarga e avenida com
estacionamento lateral. Cada vaga é de verdade: tem lugar, tamanho e tipo, e fica livre, reservada ou ocupada.
Casas com garagem, mercados, lojas, delegacias e os estacionamentos públicos (de bairro, comercial, grande,
edifício-garagem, de motos e pátio de caminhões) também têm as suas vagas. Cada família com carro tem o seu
carro: ele sai da vaga, vai ao trabalho ou às compras, reserva uma vaga antes de chegar, estaciona com manobra
e fica lá até o dono voltar. Os carros estacionados ficam salvos com a cidade.

## Trânsito

Cada veículo escolhe a faixa antes do cruzamento (direita para virar à direita, esquerda para a esquerda),
só troca de faixa com espaço, pede a vez no cruzamento e só entra com o caminho e a saída livres. Veículo
parado há mais de 30 segundos de jogo rodando é retirado só como segurança (a carga volta ao fornecedor).
Administração > Mobilidade e rotas tem o **modo diagnóstico** (desligado por padrão), que mostra no mapa o
estado de cada veículo, o caminho, quem está parado há muito tempo e os cruzamentos ocupados.

## Organização do código (`src/`)

| Pasta | Conteúdo |
| --- | --- |
| `core/` | Constantes (vias, zonas, regiões, cenários), configurações salvas (`settings.js`), estado do jogo e utilitários |
| `engine/` | Renderizador, céu e ciclo de dia e noite, câmera, materiais (janelas que acendem, camadas) e montador de geometria |
| `world/` | Geração do terreno (morros, rio, lagoa, mar, rodovia, preservação) e malha do terreno e da água |
| `roads/` | Dados das vias, desenho (calçadas, faixas, pontes) e busca de caminhos (A*, distâncias pela rede) |
| `buildings/` | Catálogo com 151 modelos (133 entre casas, prédios, comércio, escritórios, indústria e públicos), geração procedural e desenho em instâncias com nível de detalhe |
| `sim/` | População, crescimento por zona, economia, serviços públicos, ocorrências, rotina e viagens, metas e o relógio |
| `agents/` | Veículos (faixas, semáforos, rotatórias, conflitos), pedestres (calçadas e faixas) e ônibus |
| `env/` | Árvores, pedras, postes, fiação, semáforos, placas, pontos de ônibus, fumaça, vapor, poeira, gruas, clima (`weather.js`) e chuva (`rain.js`) |
| `audio/` | Sons: canais de volume, ambiente por lugar, motores dos veículos, chuva, trovão, interface e música |
| `ui/` | Interface: barra superior, ferramentas, painéis, janelas, camadas, minimapa e menu |
| `save/` | Salvamento no navegador (IndexedDB) |

## Testes

Os testes usam Playwright (com o servidor `npm run dev` ligado):

- `node tests/rotas.mjs` — entregas com várias paradas, trabalhadores indo e voltando, compras de verdade, ônibus, congestionamento, estoque, estacionamento e pontes.
- `node tests/barra.mjs` — organização da barra, filtros, cores, tamanho, trator em todos os tipos de objeto, Esc/botão direito e resoluções.
- `node tests/economia.mjs` — os 8 testes da economia dentro do jogo: energia longe sem fios, água e reservatório, pontes (carro, caminhão, pedestre, energia e água), fazenda > silo > fábrica, indústria e lojas, importação e exportação, pedestres só na faixa e retirada de veículo parado 30 s reais.
- `node tests/e2e.mjs` — cria uma cidade, simula dois dias e mostra população, empregos, viagens, energia, água.
- `node tests/ui.mjs` — usa o mouse: barra de ferramentas, ruas, zonas, serviço, painel, janelas, salvar e carregar.
- `node tests/traffic.mjs` — só trânsito: grade cheia de veículos por 20 minutos, mede chegadas e travamentos.
- `node tests/geo.mjs` — gera todos os modelos de construção e confere a geometria.
- `node tests/perf.mjs` — cidade grande, mede o tempo da simulação e do desenho.
- `node tests/interface.mjs` — barra de cima, categorias, Demolir em todas as seções, configurações aplicadas, salvas e restauradas, indicadores e demolição com confirmação.
- `node tests/chuva.mjs` — chuva em toda a tela (perto, médio, longe, horizonte) e os 7 tipos de clima.
- `node tests/carros.mjs` — fotos dos carros de perto, de dia e de noite.
- `node tests/predios.mjs casa_tijolo,torre_azul,...` — fotos de uma rua com os prédios escolhidos.
- `node tests/direcao.mjs` — curva de 90° com carro, SUV, ônibus e caminhão: sem viradas bruscas, na faixa, rodas esterçando.
- `node tests/fotos.mjs` — monta a cidade do e2e e fotografa no gráfico Alto, de dia e de noite.
- `PRESET=alta node tests/visual.mjs` — fotos de perto de dia, à noite, na chuva, com neblina e do relevo.

Os testes usam o gráfico Baixo porque o computador de testes não tem placa de vídeo (`PRESET=media` troca).

Fontes: Barlow (licença SIL Open Font License, em `src/ui/fonts/OFL-Barlow.txt`).
