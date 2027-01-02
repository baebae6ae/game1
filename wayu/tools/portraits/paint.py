"""The last hand: what Blender has lit becomes a light-colour painting on paper (먹선 + 담채).
   python paint.py <render.png> <passes.npy> <out.png>      needs numpy and Pillow"""
import sys
import numpy as np
from PIL import Image


def blur(a, r):
    """a soft blur: three box blurs"""
    n = max(1, round(r))
    if r < .75: return a
    for ax in (0, 1, 0, 1, 0, 1):
        p = np.pad(a, [(n + 1, n) if i == ax else (0, 0) for i in (0, 1)], 'edge').cumsum(ax, dtype='f8'); m = a.shape[ax]
        a = ((p.take(range(2 * n + 1, 2 * n + 1 + m), ax) - p.take(range(0, m), ax)) / (2 * n + 1)).astype('f4')
    return a


def noise(h, w, cell, seed, octaves=4, sx=1.0, sy=1.0):
    rs = np.random.RandomState(seed); out = np.zeros((h, w), 'f4'); amp = 1; tot = 0
    for o in range(octaves):
        c = cell / 2 ** o; n = rs.rand(max(2, int(h / c / sy) + 2), max(2, int(w / c / sx) + 2)).astype('f4'); out += amp * np.asarray(Image.fromarray(n).resize((w, h), Image.BICUBIC)); tot += amp; amp *= .55
    return out / tot


step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def shade(al, bot, cx, rx, k, h, w, seed):
    """the shadow on the ground. The light comes from the left and a little from the front, so the figure lies down to the
    right and back: dark and close where it sits, paler and softer the farther it reaches; its edge bleeds like ink"""
    yy, xx = np.mgrid[0:h, 0:w].astype('f4'); base = bot - .045 * h; n = noise(h, w, 60 * k, seed + 6, 4) - .5; yy2 = yy + n * 26 * k; xx2 = xx + (noise(h, w, 50 * k, seed + 7, 4) - .5) * 30 * k
    up = np.clip((base + .030 * h - yy2) / (.125 * h), 0, 1); sx = np.clip(xx2 - up * .34 * h, 0, w - 1).astype(int); sy = np.clip(base - up * .74 * h, 0, h - 1).astype(int)
    lie = al[sy, sx] * (yy2 < base + .030 * h) * (yy2 > base - .11 * h); near, far = blur(lie.astype('f4'), 5 * k), blur(lie.astype('f4'), 16 * k); s = (near * (1 - up) + far * up) * (.68 - .50 * up)
    sit = np.exp(-(np.abs((xx2 - cx - .02 * w) / (rx * 1.04)) ** 5 + ((yy2 - base - .002 * h) / (.034 * h)) ** 2)) * .66
    out = np.clip(1 - (1 - s) * (1 - sit), 0, 1) * (.86 + .5 * n); edge = np.minimum(np.minimum(xx, w - 1 - xx) / (.07 * w), (h - 1 - yy) / (.03 * h)); return np.clip(out, 0, 1) * np.clip(edge, 0, 1)


def paint(src, pas, seed=1, ground=True, robe=None):
    im = np.asarray(Image.open(src).convert('RGBA'), 'f4') / 255; rgb, al = im[..., :3], im[..., 3]; P = np.load(pas).astype('f4'); h, w = al.shape; k = h / 1080
    # the surface: normals and distance, with the empty paper far behind
    cov = P[..., 3]; n1 = np.where(cov > .01, P[..., 0] / np.maximum(cov, .01), .5); n2 = np.where(cov > .01, P[..., 1] / np.maximum(cov, .01), .5); d = np.where(cov > .5, P[..., 2] / np.maximum(cov, .01), 1.0)
    def grad(a, s):
        s = max(1, round(s)); x = np.zeros_like(a); y = np.zeros_like(a); x[:, s:-s] = a[:, 2 * s:] - a[:, :-2 * s]; y[s:-s] = a[2 * s:] - a[:-2 * s]; return np.hypot(x, y)
    edge = step(.10, .55, grad(blur(al, 1.0 * k), 1.5 * k))            # the outline proper: where the figure ends
    wob = noise(h, w, 46 * k, seed, 3)                       # the brush presses and lifts
    e = np.maximum(step(.018, .075, grad(d, 1.3 * k)) , .62 * step(.30, .78, np.hypot(grad(n1, 1.3 * k), grad(n2, 1.3 * k)))); e = np.maximum(e, .9 * edge); line = blur(e, 1.0 * k) * (.45 + 1.0 * step(.28, .66, wob))
    lum = (rgb @ np.array([.3, .59, .11], 'f4'))[..., None]
    # pigment: a touch flatter than light, clearer in colour, settled unevenly in the grain of the paper
    c = np.clip(lum + (rgb - lum) * 1.10, 0, 1); c = c ** .94
    grain = noise(h, w, 2.4 * k, seed + 1, 2); cloud = noise(h, w, 170 * k, seed + 2, 4)
    dark = 1 - lum[..., 0]; g = 1 + (grain - .5) * (.015 + .11 * dark) + (cloud - .5) * (.03 + .14 * dark)
    c = np.clip(c * g[..., None], 0, 1)
    wet = np.clip(al - blur(al, 7 * k), 0, 1); c *= (1 - .30 * wet)[..., None]          # colour gathers where a wash ends
    # the line is laid over the figure and a little under its edge, so that no paper shows between them
    ink = np.array([.105, .088, .100], 'f4'); L = np.clip(line, 0, 1) * .82; a = np.maximum(al, np.clip(line, 0, 1) * step(.0, .3, blur(al, 1.5 * k)) * .9); own = (al ** 1.6 * (1 - L) / np.maximum(a, 1e-4))[..., None].clip(0, 1); c = c * own + ink * (1 - own)
    if robe: r = np.asarray(Image.open(robe).convert('RGBA'), 'f4') / 255; only = blur(np.where(al > .02, r[..., 0], 1).astype('f4'), 1.0 * k)
    if ground:
        # the hem runs out into the paper in strokes of a half-dry brush, over a pale wash
        yy, xx = np.mgrid[0:h, 0:w].astype('f4'); rows = np.where((al > .5).any(1))[0]; bot = rows.max(); cols = np.where((al[int(bot - .16 * h):bot] > .5).any(0))[0]; x0, x1 = cols.min(), cols.max(); cx, rx = (x0 + x1) / 2, (x1 - x0) / 2
        dry = noise(h, w, 20 * k, seed + 3, 4, 3.2, .8); t = step(bot - .070 * h, bot + .012 * h, yy + (noise(h, w, 120 * k, seed + 4, 3) - .5) * 46 * k); a *= 1 - np.clip(t * 1.15 * step(.30, .62, dry + t * .30 - .10), 0, 1) * (only if robe else 1)
        m = np.exp(-(((xx - cx) / (rx * 1.02)) ** 4 + ((yy - bot + .050 * h) / (.056 * h)) ** 2)); wash = np.clip(m * (.25 + .55 * noise(h, w, 90 * k, seed + 5, 5)) * (.55 + .7 * step(.35, .6, dry)), 0, 1) * .42
        under = np.maximum(wash, shade(al, bot, cx, rx, k, h, w, seed))
        na = a + under * (1 - a); c = (c * a[..., None] + np.array([.17, .17, .22], 'f4') * (under * (1 - a))[..., None]) / np.maximum(na, 1e-4)[..., None]; a = na
    return Image.fromarray((np.dstack([np.clip(c, 0, 1), np.clip(a, 0, 1)]) * 255).round().astype('u1'), 'RGBA')


if __name__ == '__main__': paint(sys.argv[1], sys.argv[2], int(sys.argv[4]) if len(sys.argv) > 4 else 1).save(sys.argv[3])
