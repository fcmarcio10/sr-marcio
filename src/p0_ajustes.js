/* ============================ AJUSTES DE SENSAÇÃO DO JOGO ============================
   Todos os valores fáceis de mexer ficam aqui. Mude o número, rode ./tools/build.sh e teste.
   (preços, prêmios, prazos e velocidade máxima NÃO ficam aqui: são regras do jogo) */
const AJUSTE = {
  // 1) movimento liso: o desenho mostra o ponto certo ENTRE dois passos da física (some o tremor em telas de 75, 144 Hz...)
  movimento: {
    liso: true,      // false = como era antes (para comparar)
    saltoMax: 40,    // andou mais que isso num passo só (reposicionar, trocar de lugar): aparece direto lá, sem deslizar
  },
};
