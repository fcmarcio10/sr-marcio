# Video 1: "Os 5 tipos de jogador quando o GTA 6 sair" - animacao desenhada no codigo
import json, math, sys, os
from PIL import Image, ImageDraw, ImageFont
W, H, FPS = 1080, 1920, 30
B = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
def F(s): return ImageFont.truetype(B, s)
cenas = json.load(open(sys.argv[1]))   # [[nome, inicio, fim, legenda], ...]
out = sys.argv[2]; os.makedirs(out, exist_ok=True)
total = cenas[-1][2]

def txt(d, xy, s, size, fill="white", stroke=8, anchor="mm"):
    d.text(xy, s, font=F(size), fill=fill, stroke_width=stroke, stroke_fill="black", anchor=anchor)

def wrap(s, n=22):
    out, l = [], ""
    for w in s.split():
        if len(l) + len(w) + 1 > n: out.append(l); l = w
        else: l = (l + " " + w).strip()
    return out + [l]

def boneco(d, x, y, cor=(255,220,180), camisa=(40,120,255), s=1.0, braco=0):
    d.ellipse([x-40*s, y-200*s, x+40*s, y-120*s], fill=cor, outline="black", width=5)
    d.rounded_rectangle([x-45*s, y-120*s, x+45*s, y], 20, fill=camisa, outline="black", width=5)
    d.line([x-45*s, y-100*s, x-90*s, y-40*s-braco], fill="black", width=int(12*s))
    d.line([x+45*s, y-100*s, x+90*s, y-40*s+braco], fill="black", width=int(12*s))
    d.line([x-20*s, y, x-25*s, y+90*s], fill="black", width=int(14*s))
    d.line([x+20*s, y, x+25*s, y+90*s], fill="black", width=int(14*s))
    d.ellipse([x-18*s, y-175*s, x-6*s, y-163*s], fill="black"); d.ellipse([x+6*s, y-175*s, x+18*s, y-163*s], fill="black")

def carro(d, x, y, cor=(220,40,40), s=1.0):
    d.rounded_rectangle([x-160*s, y-70*s, x+160*s, y], 25, fill=cor, outline="black", width=6)
    d.rounded_rectangle([x-90*s, y-130*s, x+80*s, y-65*s], 25, fill=cor, outline="black", width=6)
    d.rectangle([x-75*s, y-118*s, x+65*s, y-75*s], fill=(170,220,255))
    for dx in (-100, 100):
        d.ellipse([x+(dx-38)*s, y-38*s, x+(dx+38)*s, y+38*s], fill=(30,30,30), outline="black", width=5)

def estrela(d, cx, cy, r, fill):
    p = []
    for i in range(10):
        a = -math.pi/2 + i*math.pi/5; rr = r if i % 2 == 0 else r*0.45
        p.append((cx + rr*math.cos(a), cy + rr*math.sin(a)))
    d.polygon(p, fill=fill, outline="black", width=4)

def fundo(d, top, bot):
    for y in range(0, H, 8):
        k = y / H; c = tuple(int(top[i]*(1-k) + bot[i]*k) for i in range(3))
        d.rectangle([0, y, W, y+8], fill=c)

def rotulo(d, n, nome, k):
    off = int(max(0, 1-k*4) * -300)
    d.rounded_rectangle([60, 180+off, W-60, 360+off], 30, fill=(255,210,0), outline="black", width=8)
    txt(d, (W//2, 270+off), f"{n}. {nome}", 78 if len(nome) < 14 else 62, fill="black", stroke=0)

def cena(nome, k, t, d):
    if nome == "abre":
        d.rectangle([0,0,W,H], fill=(10,10,15))
        z = 1 + 0.08*math.sin(t*6)
        txt(d, (W//2, 820), "QUAL DESSES", int(120*z), fill=(255,210,0), stroke=10)
        txt(d, (W//2, 980), "É VOCÊ?", int(150*z), stroke=10)
        txt(d, (W//2, 1180), "GTA 6", 90, fill=(255,80,200), stroke=8)
    elif nome == "cidadao":
        fundo(d, (120,190,255), (90,170,90)); d.rectangle([0,1250,W,H], fill=(60,60,65))
        for x in range(0, W, 160): d.rectangle([x+20,1420,x+100,1440], fill="white")
        d.rectangle([880,700,910,1250], fill=(50,50,50)); d.rounded_rectangle([830,560,960,800], 20, fill=(30,30,30))
        d.ellipse([855,580,935,660], fill=(255,40,40)); d.ellipse([855,690,935,770], fill=(70,40,40))
        carro(d, 420, 1400)
        if int(t*4) % 2: d.ellipse([560,1320,600,1360], fill=(255,170,0))
        boneco(d, 760, 1220, camisa=(240,240,240), s=0.8)
        rotulo(d, 1, "O CIDADÃO DE BEM", k)
    elif nome == "turista":
        fundo(d, (255,120,60), (120,40,120)); d.ellipse([340,700,740,1100], fill=(255,220,80))
        d.rectangle([0,1000,W,H], fill=(30,60,120))
        boneco(d, 540, 1450, camisa=(255,150,0), braco=40)
        d.rounded_rectangle([600,1260,720,1340], 10, fill=(40,40,40))
        if int(t*2) % 2: d.rectangle([0,0,W,H], outline="white", width=30)
        horas = min(4, int(k*5)); txt(d, (W//2, 520), f"{horas}h jogadas • 0 missões", 62)
        rotulo(d, 2, "O TURISTA", k)
    elif nome == "mecanico":
        fundo(d, (30,0,50), (10,0,30))
        cores = [(255,60,200),(60,255,200),(255,230,0),(120,80,255)]
        c = cores[int(t*6) % 4]
        d.ellipse([140,1430,940,1520], fill=c)
        carro(d, 540, 1420, cor=(255,105,180), s=1.9)
        if k > 0.7:
            txt(d, (W//2, 1000), "POW!", 200, fill=(255,60,60), stroke=12); d.rectangle([0,0,W,H], outline="red", width=20)
        txt(d, (W//2, 560), "R$ 0,00", 90, fill=(255,80,80))
        rotulo(d, 3, "O MECÂNICO", k)
    elif nome == "caos":
        fundo(d, (80,20,20), (20,10,10))
        for i in range(5):
            cx = 160 + i*190; on = k*6 > i+1
            estrela(d, cx, 560, 70, (255,210,0) if on else (70,70,70))
        for i in range(6):
            a = t*3 + i; r = 120 + 80*abs(math.sin(a))
            x = 200 + (i*173) % 700; y = 1100 + (i*97) % 400
            d.ellipse([x-r, y-r, x+r, y+r], fill=(255, 120 + i*20, 0))
        d.rectangle([700,800,960,860], fill=(40,40,40)); d.line([600,790,1060,790], fill="black", width=10)
        boneco(d, 300, 1600, camisa=(30,30,30), braco=int(40*math.sin(t*20)))
        d.rounded_rectangle([330,1440,420,1500], 10, fill=(220,170,90)); txt(d, (375,1470), "PÃO", 26, stroke=0, fill="black")
        rotulo(d, 4, "O CAOS", k)
    elif nome == "brasileiro":
        fundo(d, (0,150,60), (255,210,0))
        boneco(d, 540, 1500, camisa=(0,80,180))
        d.rectangle([520,1000,560,1340], fill=(120,80,40))
        d.rounded_rectangle([200,760,880,1040], 20, fill="white", outline="black", width=8)
        txt(d, (540,840), "VENDO GELADEIRA", 58, fill="black", stroke=0)
        txt(d, (540,950), "ACEITO PIX", 72, fill=(0,140,60), stroke=0)
        rotulo(d, 5, "O BRASILEIRO", k)
    elif nome == "fim":
        d.rectangle([0,0,W,H], fill=(10,10,15))
        txt(d, (W//2, 860), "COMENTA", 140, fill=(255,210,0), stroke=10)
        txt(d, (W//2, 1020), "QUAL É VOCÊ", 110, stroke=10)
        txt(d, (W//2, 1180), "1  2  3  4  5", 90, fill=(255,80,200))

for f in range(int(total*FPS)):
    t = f / FPS
    c = next(c for c in cenas if c[1] <= t < c[2]) if t < total else cenas[-1]
    k = (t - c[1]) / (c[2] - c[1])
    im = Image.new("RGB", (W, H)); d = ImageDraw.Draw(im)
    cena(c[0], k, t, d)
    leg = c[3]
    if leg:
        ls = wrap(leg)
        for i, l in enumerate(ls): txt(d, (W//2, 1680 + i*80 - (len(ls)-1)*40), l, 62, stroke=7)
    im.save(f"{out}/f{f:05d}.png")
