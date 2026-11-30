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
| Cancelar ferramenta | Esc ou clique com o botão direito |
| Salvar | Ctrl + S |

## Como jogar (resumo)

1. Ligue ruas à rodovia (é por ela que chegam moradores e saem as mercadorias).
2. Marque zonas: residencial (baixa, média, alta), comercial, comercial de alta densidade, uso misto,
   escritórios, industrial e área pública.
3. Leve energia (usina + ruas ou linhas de energia) e água (captação perto do rio, tratamento e esgoto).
4. Construa escolas, postos de saúde, polícia, bombeiros, coleta de lixo e praças: cada serviço tem
   alcance pelas ruas e capacidade limitada.
5. Crie pontos e linhas de ônibus. Controle cruzamentos (semáforo temporizado ou inteligente, PARE,
   rotatória), mão única e lombadas.
6. Acompanhe o orçamento (impostos e verbas), as estatísticas e as camadas de informação.

## Organização do código (`src/`)

| Pasta | Conteúdo |
| --- | --- |
| `core/` | Constantes (vias, zonas, regiões, cenários, gráficos), estado do jogo e utilitários |
| `engine/` | Renderizador, céu e ciclo de dia e noite, câmera, materiais (janelas que acendem, camadas) e montador de geometria |
| `world/` | Geração do terreno (morros, rio, lagoa, mar, rodovia, preservação) e malha do terreno e da água |
| `roads/` | Dados das vias, desenho (calçadas, faixas, pontes) e busca de caminhos (A*, distâncias pela rede) |
| `buildings/` | Catálogo com 151 modelos (133 entre casas, prédios, comércio, escritórios, indústria e públicos), geração procedural e desenho em instâncias com nível de detalhe |
| `sim/` | População, crescimento por zona, economia, serviços públicos, ocorrências, rotina e viagens, metas e o relógio |
| `agents/` | Veículos (faixas, semáforos, rotatórias, conflitos), pedestres (calçadas e faixas) e ônibus |
| `env/` | Árvores, postes, fiação, semáforos, placas, pontos de ônibus, fumaça, chuva e gruas |
| `ui/` | Interface: barra superior, ferramentas, painéis, janelas, camadas, minimapa e menu |
| `save/` | Salvamento no navegador (IndexedDB) |

## Testes

Os testes usam Playwright (com o servidor `npm run dev` ligado):

- `node tests/e2e.mjs` — cria uma cidade, simula dois dias e mostra população, empregos, viagens, energia, água.
- `node tests/ui.mjs` — usa o mouse: barra de ferramentas, ruas, zonas, serviço, painel, janelas, salvar e carregar.
- `node tests/traffic.mjs` — só trânsito: grade cheia de veículos por 20 minutos, mede chegadas e travamentos.
- `node tests/geo.mjs` — gera todos os modelos de construção e confere a geometria.
- `node tests/perf.mjs` — cidade grande, mede o tempo da simulação e do desenho.

Fontes: Barlow (licença SIL Open Font License, em `src/ui/fonts/OFL-Barlow.txt`).
