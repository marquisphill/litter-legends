"""Makes the Android launcher icons from one of Phill's character drawings (placeholder until he picks icon art).
   python3 scripts/make-icons.py [source.webp]   (default: ../v2/img/leek.webp)"""
import sys, os
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); APP = os.path.dirname(HERE)
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(APP, '..', 'v2', 'img', 'leek.webp')
BG = (232, 226, 248)  # soft lavender, from V2's page background family
RES = os.path.join(APP, 'android', 'app', 'src', 'main', 'res')
art = Image.open(SRC).convert('RGBA'); art = art.crop(art.getbbox())

def place(size, frac):
    """art centered on a transparent square, its longest side = frac of the square"""
    c = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    s = frac * size / max(art.size); a = art.resize((round(art.width * s), round(art.height * s)), Image.LANCZOS)
    c.alpha_composite(a, ((size - a.width) // 2, (size - a.height) // 2)); return c

for d, k in {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}.items():
    out = os.path.join(RES, f'mipmap-{d}')
    place(round(108 * k), .62).save(os.path.join(out, 'ic_launcher_foreground.png'))   # adaptive icon: art inside the 66dp safe zone
    n = round(48 * k)
    sq = Image.new('RGBA', (n, n), BG + (255,)); sq.alpha_composite(place(n, .8)); sq.save(os.path.join(out, 'ic_launcher.png'))
    m = Image.new('L', (n, n), 0); ImageDraw.Draw(m).ellipse((0, 0, n - 1, n - 1), fill=255)
    rd = Image.new('RGBA', (n, n), (0, 0, 0, 0)); rd.paste(sq, (0, 0), m); rd.save(os.path.join(out, 'ic_launcher_round.png'))
with open(os.path.join(RES, 'values', 'ic_launcher_background.xml'), 'w') as f:
    f.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#%02X%02X%02X</color>\n</resources>\n' % BG)
# store-size copy for the Play listing (512 x 512)
big = Image.new('RGBA', (512, 512), BG + (255,)); big.alpha_composite(place(512, .8)); big.save(os.path.join(APP, 'icon', 'play-icon-512.png'))
print('icons written')
