#!/bin/sh
# Monta o jogo a partir de src/ e audio/.
#   1) comprime audio/*.mp3 e gera src/p00_clips.js (vozes embutidas)
#   2) junta src/*.js em game.js (ordem fixa) e confere a sintaxe
#   3) gera dist/br-night-drive.html (página única, para publicar) e tools/tests/wrapped.html (testes)
set -e
R="$(cd "$(dirname "$0")/.." && pwd)"
cd "$R"
python3 tools/clips.py
cd src
cat p0_ajustes.js p1_core.js p00_clips.js p2_world.js p3_assets.js p35_procedural.js p36_relevo.js p37_rocha.js p4_entities.js p5_activities.js p55_jobs.js p56_events.js p57_carlife.js p58_finance.js p59_custom.js p6_render.js p65_shadows.js p66_career.js p67_colecao.js p7_ui.js p68_polimento.js p69_fios.js p70_missoes.js p71_agua.js p72_desafios.js p73_menu.js p74_mata.js p75_dia.js p76_opcoes.js p77_outdoor.js p78_campo.js p79_sombras.js p80_juncao.js p81_anima.js p82_ultra.js p83_recordes.js p84_pbr.js p85_ceu.js p86_raios.js p87_particulas.js p88_cinema.js p89_gpu.js p90_lente.js p91_mato.js p92_formas.js p93_rolagem.js p94_motor.js p95_nuvens.js p96_fundo.js p97_contorno.js p98_espectro.js p99_vidamar.js p8_main.js > "$R/game.js"
cd "$R"
node --check game.js
python3 tools/page.py
echo "ok: game.js, dist/br-night-drive.html, tools/tests/wrapped.html"
