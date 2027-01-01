#!/usr/bin/env python3
"""Hangs a filmed shot on a wall as a scroll painting: still at first, then it wakes, and the camera goes into it.
   python3 wayu/tools/clip-scroll.py <clip> <rawdir> <framesdir> <still seconds> <seconds> [only these frames...]
Reads <clip>-0-0001.jpg ... and the steps of clip.cjs from rawdir and writes the same names to framesdir (30 a second)."""
import json, random, sys
from concurrent.futures import ProcessPoolExecutor
from PIL import Image, ImageDraw, ImageFilter

clip, raw, out, still, secs = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4]), float(sys.argv[5])
W, H, FPS = 900, 1600, 30
K = 2.2                                   # how many times larger than in the wall view the picture ends up
PW, PH = round(W / K), round(H / K)       # the picture on the wall, in frame pixels
PX, PY = (W - PW) // 2, 430               # its top left corner
GO, IN = still + 1.3, still + 4.2         # when the camera starts towards it, and when it is inside


def wall():
    """the wall, the silk and the rods, K times larger than they are first seen, so they stay sharp on the way in"""
    random.seed(4)
    s = lambda *v: tuple(round(x * K) for x in v)
    im = Image.new('RGB', s(W, H), (226, 218, 201)); d = ImageDraw.Draw(im)
    grain = Image.effect_noise((im.width // 3, im.height // 3), 26).resize(im.size, Image.BICUBIC).convert('RGB')
    im = Image.blend(im, Image.blend(im, grain, .5), .10)
    light = Image.new('L', (90, 160)); light.putdata([max(0, min(255, int(70 * ((x - 28) ** 2 / 3600 + (y - 50) ** 2 / 9000)))) for y in range(160) for x in range(90)])
    im.paste((120, 104, 84), (0, 0), light.resize(im.size, Image.BICUBIC).point(lambda v: v * 1))
    l, r, t, b = PX - 42, PX + PW + 42, PY - 190, PY + PH + 150
    sh = Image.new('L', im.size); sd = ImageDraw.Draw(sh); sd.rectangle(s(l + 12, t + 8, r + 16, b + 26), fill=110)
    im.paste((92, 78, 62), (0, 0), sh.filter(ImageFilter.GaussianBlur(14 * K)))
    d = ImageDraw.Draw(im); cx = W / 2
    d.line([s(l + 30, t - 6), s(cx, t - 92), s(r - 30, t - 6)], fill=(86, 66, 50), width=round(3 * K)); d.ellipse(s(cx - 6, t - 100, cx + 6, t - 88), fill=(58, 44, 36))
    silk, band = (139, 148, 137), (214, 205, 183)
    d.rectangle(s(l, t, r, b), fill=silk)
    weave = Image.effect_noise((round((r - l) * K / 2), round((b - t) * K)), 30).resize((round((r - l) * K), round((b - t) * K))).convert('RGB')
    box = s(l, t); part = im.crop((*box, box[0] + weave.width, box[1] + weave.height)); im.paste(Image.blend(part, weave, .07), box)
    d = ImageDraw.Draw(im)
    for x in (cx - 92, cx + 92):          # the two hanging ribbons above the picture
        d.rectangle(s(x - 7, t, x + 7, PY - 26), fill=band)
    for y0, y1 in ((PY - 26, PY - 12), (PY + PH + 12, PY + PH + 26)): d.rectangle(s(l, y0, r, y1), fill=band)
    d.rectangle(s(PX - 5, PY - 5, PX + PW + 5, PY + PH + 5), fill=(236, 229, 212))
    for y, e, h in ((t - 9, 6, 9), (b - 4, 26, 15)):   # the rods
        d.rounded_rectangle(s(l - e, y, r + e, y + h * 2), radius=round(h * K * .6), fill=(74, 52, 40)); d.line([s(l - e + 6, y + h * .6), s(r + e - 6, y + h * .6)], fill=(120, 90, 70), width=round(2 * K))
    return im


WALL = wall()
ease = lambda u: u * u * u * (u * (u * 6 - 15) + 10)


def frame(i):
    t = i / FPS; n = 1 + max(0, i - round(still * FPS))
    pic = Image.open(f'{raw}/{clip}-0-{n:04d}.jpg').convert('RGB').resize((W, H))
    u = ease(min(1, max(0, (t - GO) / (IN - GO))))
    if u < 1:
        z = K ** u                        # the view: z times closer, sliding so that it ends exactly on the picture
        f = (1 - 1 / z) / (1 - 1 / K); x0, y0, w, h = PX * f, PY * f, W / z, H / z
        big = WALL.crop(tuple(round(v * K) for v in (x0, y0, x0 + w, y0 + h))).resize((W, H), Image.LANCZOS)
        a, b = (PX - x0) * z, (PY - y0) * z; big.paste(pic.resize((round(PW * z) + 1, round(PH * z) + 1), Image.LANCZOS), (round(a), round(b)))
        pic = big
    pic.save(f'{out}/{clip}-0-{i + 1:04d}.jpg', quality=94)


if __name__ == '__main__':
    only = [int(x) for x in sys.argv[6:]]
    with ProcessPoolExecutor(3) as ex: list(ex.map(frame, only or range(round(secs * FPS)), chunksize=8))
    if not only:
        j = json.load(open(f'{raw}/{clip}-0.json')); j['steps'] = [[a + still, k] for a, k in j['steps'] if a + still < secs]; j['secs'] = secs
        json.dump(j, open(f'{out}/{clip}-0.json', 'w'))
    print(clip, 'scroll done')
