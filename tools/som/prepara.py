# Prepara os sons gravados de motor, pneu e batida (baixados do ElevenLabs) para o jogo.
#   python3 prepara.py PASTA_DOS_ORIGINAIS   -> grava audio/mot_*.mp3, pneu_*.mp3 e bat_*.mp3
# Loop: acha o pedaço em que o começo e o fim se encaixam, emenda macio e guarda uma beirada de cada lado
# (o mp3 põe um silêncio no começo; o jogo repete só o miolo, de LOOP_A até LOOP_A + duração impressa aqui).
import numpy as np, subprocess, sys, os
SR, BEIRA = 24000, 0.15
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'audio')
ORIG = sys.argv[1]
LOOPS = { # saída: (original, começo, fim, duração mínima, kbps)
    'mot_4_baixo': ('m4_baixo', 0, 5, 2.2, 40), 'mot_4_medio': ('m4_medio', 0, 4.4, 2.2, 40), 'mot_4_alto': ('m4_alto', 0, 5, 2.2, 40),
    'mot_v8_baixo': ('v8_baixo', 0, 5, 2.2, 40), 'mot_v8_medio': ('v8_medio', 0, 5, 2.2, 40), 'mot_v8_alto': ('v8_alto', 0, 5, 2.2, 40),
    'mot_die_baixo': ('die_baixo', 0, 5, 2.2, 40), 'mot_die_alto': ('die_alto', 0, 5, 2.2, 40),
    'pneu_canta': ('canta', 0, 2.35, 1.7, 40), 'pneu_terra': ('terra2', 0, 4, 2.2, 40), 'bat_raspa': ('raspa', 0, 3, 1.6, 40),
}
SOLTOS = { # saída: (original, duração, kbps)
    'bat_leve': ('b_leve', .35, 40), 'bat_media': ('b_media', .8, 40), 'bat_media2': ('b_media2', .8, 40), 'bat_forte': ('b_forte', 1.7, 40),
    'bat_madeira': ('madeira', .8, 40), 'bat_metal': ('metal', .8, 40), 'mot_estalo': ('estalo2', .4, 40),
}
def le(f):
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(ORIG, f + '.mp3'), '-af', 'highpass=f=25', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
def grava(nome, x, kb):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-b:a', '%dk' % kb, os.path.join(OUT, nome + '.mp3')], input=x.astype(np.float32).tobytes(), check=True)
def nivela(x, db=-19, teto=.89):
    k = 10 ** (db / 20) / np.sqrt((x ** 2).mean()); x = x * k
    return np.tanh(x / teto) * teto if abs(x).max() > teto else x
def plano(x): # tira a subida e descida lenta de volume, para a volta do loop não pulsar
    w = int(SR * .5); e = np.sqrt(np.convolve(np.pad(x ** 2, w // 2, 'reflect'), np.ones(w) / w, 'valid')[:len(x)]) + 1e-6
    return x * np.clip(np.sqrt((x ** 2).mean()) / e, .5, 2)
for nome, (f, a, b, minimo, kb) in LOOPS.items():
    x = plano(le(f)[int(a * SR):int(b * SR)]); X = int(.06 * SR); W = int(.12 * SR); melhor = (-2,)
    for s in range(int(.02 * SR), max(int(.03 * SR), len(x) - int(minimo * SR) - W - 10), int(.11 * SR)):
        r = x[s:s + W]; z = x[s + int(minimo * SR):]
        if len(z) < W + 1: break
        c = np.correlate(z, r, 'valid'); en = np.convolve(z ** 2, np.ones(W), 'valid'); q = c / np.sqrt(en * (r ** 2).sum() + 1e-12); i = q.argmax()
        if q[i] > melhor[0]: melhor = (q[i], s, int(minimo * SR) + i)
    q, s, L = melhor; h = np.linspace(0, 1, X)
    y = x[s:s + L].copy(); ga, gb = (h, 1 - h) if q > .5 else (np.sin(h * np.pi / 2), np.cos(h * np.pi / 2))
    y[:X] = x[s:s + X] * ga + x[s + L:s + L + X] * gb
    y = nivela(y); n = int(BEIRA * SR); grava(nome, np.concatenate([y[-n:], y, y[:n]]), kb)
    print("%s: %.5f, // encaixe %.2f" % (nome, L / SR, q))
for nome, (f, d, kb) in SOLTOS.items():
    x = le(f); i = max(0, int(np.argmax(abs(x) > abs(x).max() * .2)) - int(.004 * SR)); y = x[i:i + int(d * SR)].copy(); k = int(len(y) * .35)
    y[-k:] *= np.linspace(1, 0, k) ** 1.5; y *= .9 / abs(y).max(); grava(nome, y, kb); print(nome, '%.2f s' % (len(y) / SR))
