# V2 art tool (Claude, 2026-11-29): run as  python3 tools/recut_ears.py v2/img v2/img  to rebuild the ear/body/patch pieces from each full character drawing; then copy the printed pivots into v2/js/rig.js
# Re-cut ear pieces so flattening never breaks the outline:
# ear = everything above the ear-base line (plus a hidden overlap below it, drawn behind the body);
# body = the full drawing minus the ear above the line; patch = the head's outline drawn along the base line,
# shown only while the ears are turned (CSS), so the ear tucks behind the head.
import sys, json
from PIL import Image, ImageDraw
IMG = sys.argv[1]; OUT = sys.argv[2]
CATS = {
 'scaredy': {'ow': 7, 'ears': {'L': ((57, 57), (117, 23)), 'R': ((224, 57), (167, 23))}},
 'cow':     {'ow': 6, 'ears': {'L': ((40, 56), (100, 19)), 'R': ((227, 56), (170, 22))}},
 'leek':    {'ow': 6, 'ears': {'L': ((36, 125), (81, 113)), 'R': ((151, 125), (106, 113))}},
 'teal':    {'ow': 6, 'ears': {'L': ((35, 125), (81, 112)), 'R': ((146, 125), (106, 112))}},
 'lavender':{'ow': 6, 'ears': {'L': ((36, 125), (81, 115)), 'R': ((146, 125), (103, 115))}},
}
OVER = 16
def run(n, cfg):
    F = Image.open(f'{IMG}/{n}.webp').convert('RGBA'); W, H = F.size
    oldbody = Image.open(f'{IMG}/{n}_body.webp').convert('RGBA')
    fp, bp = F.load(), oldbody.load()
    tail = Image.open(f'{IMG}/{n}_tail.webp').convert('RGBA'); tp = tail.load()
    body = oldbody.copy(); bdp = body.load()
    # close the old cut's notches: anything in the drawing that isn't tail goes back into the body first
    for y in range(H):
        for x in range(W):
            if tp[x, y][3] == 0: bdp[x, y] = fp[x, y]
    # outline colour: most common dark opaque pixel
    from collections import Counter
    cnt = Counter()
    for y in range(0, H, 2):
        for x in range(0, W, 2):
            r, g, b, a = fp[x, y]
            if a > 250 and r + g + b < 200: cnt[(r // 8 * 8, g // 8 * 8, b // 8 * 8)] += 1
    oc = cnt.most_common(1)[0][0] + (255,)
    out = {}
    for side, (a, b) in cfg['ears'].items():
        x0, x1 = sorted((a[0], b[0]))
        lx0, lx1 = (0, x1 + 3) if side == 'L' else (x0 - 3, W - 1)
        line = lambda x: a[1] + (b[1] - a[1]) * (min(max(x, x0), x1) - a[0]) / (b[0] - a[0])
        ear = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ep = ear.load()
        for y in range(H):
            for x in range(max(0, lx0), min(W, lx1 + 1)):
                L = line(x)
                if tp[x, y][3] > 0 and bp[x, y][3] < 250: continue  # the tail stays the tail
                if y < L:
                    ep[x, y] = fp[x, y]; bdp[x, y] = (0, 0, 0, 0)
                elif y < L + OVER and x0 <= x <= x1:
                    ep[x, y] = fp[x, y]; bdp[x, y] = fp[x, y]  # hidden overlap; the body gets the full drawing here (fills the old notch)
        ear.save(f'{OUT}/{n}_ear{side}.webp', lossless=True)
        px, py = a[0] + .35 * (b[0] - a[0]), a[1] + .35 * (b[1] - a[1]); out[side] = (round(100 * px / W, 2), round(100 * py / H, 2))
    patch = Image.new('RGBA', (W * 4, H * 4), (0, 0, 0, 0)); d = ImageDraw.Draw(patch)
    for side, (a, b) in cfg['ears'].items():
        d.line([(a[0] * 4, a[1] * 4), (b[0] * 4, b[1] * 4)], fill=oc, width=cfg['ow'] * 4)
        for p, k in ((a, 1), (b, 1.6)): r = cfg['ow'] * 2 * k; d.ellipse([p[0] * 4 - r, p[1] * 4 - r, p[0] * 4 + r, p[1] * 4 + r], fill=oc)
    patch = patch.resize((W, H), Image.LANCZOS)
    patch.save(f'{OUT}/{n}_patch.webp', lossless=True)
    body.save(f'{OUT}/{n}_body.webp', lossless=True)
    return out
res = {n: run(n, c) for n, c in CATS.items() if len(sys.argv) < 4 or n in sys.argv[3].split(',')}
print(json.dumps(res))
