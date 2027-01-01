"""Hair, beards and the twelve hats. All of it is modelled round a head whose middle is the origin, and is added to a Face."""
from base import *


def up(phi, el, r=R, lift=.0):
    """a place on the head: phi round from the middle of the face towards the sitter's left, el above the middle, lifted off the skin"""
    d = Vector((math.sin(phi) * math.cos(el), -math.cos(phi) * math.cos(el), math.sin(el))); return d * (head_r(d) + lift)


def hairline(phi):
    """where the hair begins: high on the forehead, down before the ears, low at the nape"""
    p = abs((phi + math.pi) % math.tau - math.pi); K = [(0, .66), (.45, .62), (.85, .46), (1.12, .16), (1.30, -.20), (1.50, -.16), (1.75, -.30), (2.4, -.62), (3.15, -.70)]
    for a, b in zip(K, K[1:]):
        if p <= b[0]: t = (p - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * t
    return K[-1][1]


def cap(f, mat, lift=.022, low=0.0, name='cap'):
    """hair close to the skull, from the hairline up"""
    def fn(u, v):
        ph = u * math.tau; e0 = hairline(ph) + low; e = e0 + (math.pi / 2 - e0) * v ** .9; return up(ph, e, lift=lift * min(1, v * 7 + .05) + .004 * math.sin(38 * ph) * min(1, v * 4) * (1 - v))
    o = grid(name, fn, 220, 40, mat, close_u=True); f.add(o); return o


def strands(f, mat, ends, n=120, r=.020, lift=.030, seed=1, to=None, jitter=.05, front=1.0):
    """locks combed from the hairline up to a knot (to: phi, el)"""
    rnd = random.Random(seed); tp = Vector((0, .06, .50)) if to is None else to
    for i in range(n):
        ph = (i + rnd.random() * .8) / n * math.tau; e0 = hairline(ph) + rnd.uniform(-.045, .03); P = []; w = rnd.uniform(-jitter, jitter)
        for k in range(6):
            t = k / 5; d = up(ph + w * t, e0).lerp(tp, 0) ; a = d.normalized(); b = tp.normalized(); q = a.rotation_difference(b); ang = q.angle; ax = q.axis if ang > 1e-4 else Vector((1, 0, 0)); v = Matrix.Rotation(ang * t * .96, 3, ax) @ a; P.append(v * (head_r(v) + lift * (0.15 + .85 * min(1, t * 4)) + .006 * rnd.random()))
        f.add(tube('lock', P, r * rnd.uniform(.7, 1.15), mat, [.15, .9, 1.1, 1, .8, .4], 6, flat=.55))


def falls(f, mat, n=90, length=1.15, seed=2, r=.024, spread=.06, part=0.0, phis=(1.15, math.tau - 1.15), curl=.03, lift=.045):
    """long hair let down: from the crown over the sides and the back"""
    rnd = random.Random(seed)
    for i in range(n):
        ph = phis[0] + (phis[1] - phis[0]) * (i + rnd.random()) / n; P = []; o = rnd.uniform(-.1, .1); L = length * rnd.uniform(.86, 1.05)
        for k in range(4): e = 1.45 - (1.45 + .15) * k / 3; P.append(up(ph * (1 if k else 1) + o * (1 - k / 3), e, lift=lift + .012 * rnd.random()))
        e = P[-1]; out = Vector((e.x, e.y, 0)).normalized(); ph2 = rnd.uniform(0, 6)
        for k in range(1, 5): t = k / 4; P.append(e + Vector((0, 0, -L * t)) + out * (spread * math.sin(t * 2.4) - .10 * t) + Vector((math.sin(t * 5 + ph2), math.cos(t * 4 + ph2), 0)) * curl * t)
        f.add(tube('lock', P, r * rnd.uniform(.7, 1.1), mat, [.5, 1, 1.1, 1.1, 1.1, 1, .8, .15], 6, flat=.5))


def sides(f, mat, n=5, length=.34, seed=5, r=.011):
    """a few fine hairs that have come loose before the ears"""
    rnd = random.Random(seed)
    for sx in (1, -1):
        for i in range(n):
            p = sx * (1.13 + .035 * i); a = up(p, .30 - .04 * i, lift=.020); b = up(p * 1.0, -.10, lift=.022); L = length * rnd.uniform(.6, 1.05)
            f.add(tube('wisp', [a, b, b + Vector((sx * (.010 + rnd.uniform(-.01, .012)), -.02, -L * .5)), b + Vector((sx * rnd.uniform(-.03, .02), -.035, -L))], r * rnd.uniform(.5, 1), mat, [.6, 1, .8, .1], 8, flat=.6))


def fringe(f, mat, n=26, seed=8, r=.021, low=-.02, part=.0):
    """hair over the forehead"""
    rnd = random.Random(seed)
    for i in range(n):
        x = -1.02 + 2.04 * (i + rnd.random() * .5) / n; s = 1 if x > part else -1; t0 = up(part + (x - part) * .35, 1.15, lift=.045); e = .30 + low + .16 * (1 - abs(x)) * rnd.uniform(.5, 1.2) - .28 * max(0, abs(x) - .6)
        f.add(tube('fringe', [t0, up(part + (x - part) * .75, .82, lift=.052), up(x + s * .03, e + .16, lift=.040), up(x + s * .07, e, lift=.022)], r * rnd.uniform(.75, 1.2), mat, [.7, 1.1, 1, .08], 8, flat=.5))


def beard(f, mat, kind='short', seed=4):
    rnd = random.Random(seed)
    if kind == 'short':
        for i in range(16):
            x = rnd.uniform(-.026, .026); a = f.at(x, -.345 + .01 * rnd.random(), .004); f.add(tube('beard', [a, a + Vector((x * .15, -.022, -.05)), a + Vector((-x * .5, -.018, -.105 * rnd.uniform(.7, 1.05)))], .0050, mat, [.7, 1, .1], 6))
    else:
        for i in range(120):
            x = rnd.uniform(-.17, .17); z = -.31 - .05 * (1 - (x / .17) ** 2) + .07 * (abs(x) / .17) ** 2 + rnd.uniform(-.02, .02); a = f.at(x, z, .004); L = (.52 - 1.1 * abs(x)) * rnd.uniform(.8, 1.05); c = rnd.uniform(-.02, .02)
            f.add(tube('beard', [a, a + Vector((x * .22, -.045, -.10)), a + Vector((x * .10 + c, -.06, -L * .6)), a + Vector((-x * .35 + c, -.045, -L))], .0105 * rnd.uniform(.7, 1.1), mat, [.6, 1.1, .9, .08], 8, flat=.6))
        for sx in (1, -1):
            for i in range(10):
                a = f.at(sx * (.012 + .007 * i), -.228 + .002 * i, .006); f.add(tube('moustache', [a, a + Vector((sx * .06, -.018, -.012)), a + Vector((sx * (.13 + .008 * i), .005, -.085 - .008 * i))], .0078, mat, [.6, 1, .08], 8))


# ------------------------------------------------------------------ hats
def lathe(name, prof, mat, n=96, sub=0, wob=None):
    """a turned shape: [(radius, height), ...]"""
    def fn(u, v):
        k = v * (len(prof) - 1); i = min(len(prof) - 2, int(k)); t = k - i; r = prof[i][0] + (prof[i + 1][0] - prof[i][0]) * t; z = prof[i][1] + (prof[i + 1][1] - prof[i][1]) * t; a = u * math.tau
        if wob: r, z = wob(a, r, z)
        return Vector((r * math.sin(a), -r * math.cos(a), z))
    return grid(name, fn, n, len(prof), mat, close_u=True, sub=sub)


def horsehair():
    """black horsehair so finely woven that light comes through"""
    m = principled('horsehair', '#15131a', .42, Specular_IOR_Level=.5); nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); L = nt.links.new
    tc = nt.nodes.new('ShaderNodeTexCoord'); sx = nt.nodes.new('ShaderNodeSeparateXYZ'); L(tc.outputs['UV'], sx.inputs[0]); s = []
    for o, k in ((0, 260), (1, 60)):
        m1 = nt.nodes.new('ShaderNodeMath'); m1.operation = 'MULTIPLY'; m1.inputs[1].default_value = k * math.pi; L(sx.outputs[o], m1.inputs[0]); m2 = nt.nodes.new('ShaderNodeMath'); m2.operation = 'SINE'; L(m1.outputs[0], m2.inputs[0]); m3 = nt.nodes.new('ShaderNodeMath'); m3.operation = 'ABSOLUTE'; L(m2.outputs[0], m3.inputs[0]); s.append(m3)
    mn = nt.nodes.new('ShaderNodeMath'); mn.operation = 'MINIMUM'; L(s[0].outputs[0], mn.inputs[0]); L(s[1].outputs[0], mn.inputs[1]); r = nt.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value = .0; r.inputs[2].default_value = .75; r.inputs[3].default_value = .97; r.inputs[4].default_value = .66; L(mn.outputs[0], r.inputs[0]); L(r.outputs[0], b.inputs['Alpha']); return m


def gat(f, z=.465, brim=.88, tip=(-.03, 0, 0), beads='#b5602a', strap=True):
    h = horsehair(); rim = principled('rim', '#100e14', .35); O = []
    O.append(lathe('brim', [(.285, .012), (.32, .010), (.45, .0), (.62, -.018), (.80, -.045), (brim, -.075)], h)); O.append(lathe('crown', [(.290, .0), (.276, .10), (.262, .22), (.252, .345)], h)); O.append(lathe('top', [(.252, .345), (.20, .358), (.10, .366), (.001, .368)], h))
    O.append(tube('edge', [(brim * math.sin(a), -brim * math.cos(a), -.075) for a in np.linspace(0, math.tau, 49)], .010, rim)); O.append(tube('edge2', [(.290 * math.sin(a), -.290 * math.cos(a), .02) for a in np.linspace(0, math.tau, 33)], .014, rim)); O.append(tube('edge3', [(.254 * math.sin(a), -.254 * math.cos(a), .345) for a in np.linspace(0, math.tau, 33)], .008, rim))
    M = Matrix.Translation((0, .03, z)) @ Matrix.Rotation(tip[0], 4, 'X') @ Matrix.Rotation(tip[1], 4, 'Y')
    for o in O: o.matrix_world = M @ o.matrix_world; f.add(o)
    band(f, rim)
    if strap:
        am = principled('amber', beads, .25, Coat_Weight=.5)
        for sx in (1, -1):
            P = [Vector((sx * .36, -.08, z - .02)), up(sx * 1.12, .12, lift=.022), up(sx * 1.02, -.42, lift=.020), up(sx * .62, -.95, lift=.016)]; f.add(tube('strap', P, .0075, rim))
        b = Vector((0, -.27, -.47)); P = [up(.62, -.95, lift=.016), b + Vector((.10, -.06, -.03)), b + Vector((.05, -.13, -.20)), b + Vector((0, -.15, -.30)), b + Vector((-.05, -.13, -.20)), b + Vector((-.10, -.06, -.03)), up(-.62, -.95, lift=.016)]
        cu = tube('bead', P, .004, rim); f.add(cu); f.beads = (P, am)
    return O


def band(f, mat, el=.60, w=.15):
    """the headband that holds the hair (망건)"""
    f.add(grid('band', lambda u, v: up(u * math.tau, el + .06 * math.cos(u * math.tau) * 0 - .25 * (1 - math.cos(u * math.tau)) / 2 + (v - .5) * w, lift=.036), 96, 8, mat, close_u=True))


def beads_on(f, M, n=15, r=.022):
    """amber beads along the strap, once the head is in its place"""
    if not getattr(f, 'beads', None): return
    P, am = f.beads; pts = []
    for i in range(1, len(P) - 2):
        for k in range(8): t = k / 8; p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]; pts.append(.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    for i, p in enumerate(pts[::2]): ball('am', M @ p, r * (1 if i % 4 else 1.25), am, 16)


STRAW = ('#d9b36a', '#c79a4e', '#e6c684', '#b98a45')


def straw_cone(f, z=.30, rad=.98, high=.44, n=96, rings=9, tip=(-.05, 0, 0), flat_top=0, name='satgat', lining='#8a6a3c', prof=None, ties=True):
    """split straw laid from the peak to the rim and stitched round"""
    ms = [link_noise(principled('straw%d' % i, c, .7), 40, .3) for i, c in enumerate(STRAW)]; dk = principled('thread', '#7c5a2e', .8); ln = principled('lining', lining, .9); O = []; rnd = random.Random(3)
    pr = lambda t: (rad * t, high * (1 - t ** 1.12) - .02 * math.sin(t * math.pi) * -1)
    if prof: pr = prof
    O.append(lathe('in', [(pr(t)[0] + .001, pr(t)[1] - .012) for t in np.linspace(0, 1, 9)], ln))
    for i in range(n):
        a = i / n * math.tau; da = math.tau / n * .56; m = ms[rnd.choice((0, 0, 1, 2, 2, 3))]; L = rnd.uniform(.975, 1.025)
        def fn(u, v, a=a, da=da, L=L): t = .02 + (L - .02) * v; r, h = pr(t); b = a + (u - .5) * 2 * da; return Vector((r * math.sin(b), -r * math.cos(b), h + .010 * (1 - (2 * u - 1) ** 2)))
        O.append(grid('blade', fn, 5, 7, m))
    for k in range(1, rings + 1): r, h = pr(k / (rings + .35)); O.append(tube('stitch', [(r * math.sin(a), -r * math.cos(a), h + .011) for a in np.linspace(0, math.tau, 65)], .0045, dk, res=4))
    r, h = pr(1.0); O.append(tube('rim', [(r * math.sin(a), -r * math.cos(a), h + .002) for a in np.linspace(0, math.tau, 65)], .013, ms[1], res=4))
    if name == 'satgat': O.append(ball('knob', (0, 0, high + .012), .028, ms[1], 16, (1, 1, .7)))
    M = Matrix.Translation((0, .02, z)) @ Matrix.Rotation(tip[0], 4, 'X') @ Matrix.Rotation(tip[1], 4, 'Y')
    for o in O: o.matrix_world = M @ o.matrix_world; f.add(o)
    for sx in (1, -1) if ties else (): f.add(tube('tie', [Vector((sx * .42, -.06, z + .05)), up(sx * 1.14, .05, lift=.022), up(sx * 1.0, -.50, lift=.018), up(sx * .25, -1.12, lift=.012)], .011, dk))
    return O


def paeraengi(f, z=.36):
    """a peddler's small straw hat, with cotton and an autumn leaf stuck in it"""
    def pr(t): return (.285 * math.sin(t / .5 * math.pi / 2) ** .8, .30 - .28 * (t / .5) ** 2.6) if t < .5 else (.285 + .44 * (t - .5) / .5, .02 - .035 * ((t - .5) / .5) ** 1.5)
    O = straw_cone(f, z, n=84, rings=11, prof=pr, name='paeraengi', tip=(-.02, .04, 0)); wt = link_noise(principled('cotton', '#fbf8ef', .95, Sheen_Weight=.6), 22, .9, 5, .04); lf = principled('leaf', '#cf4a24', .6); g = principled('leaf2', '#e08a2c', .6)
    for p, r in (((-.20, -.22, z + .15), .075), ((-.10, -.29, z + .12), .062)): f.add(ball('cotton', p, r, wt, 24))
    for (x, y, h), m, s, a in (((.17, -.262, z + .15), lf, .135, .3), ((.265, -.17, z + .12), g, .105, -.5)):
        V = [Vector((0, 0, 0))]; F = []
        for i in range(20): q = i / 20 * math.tau; rr = s * (.52 + .48 * abs(math.cos(2.5 * q)) ** 1.5); V.append(Vector((rr * math.sin(q), -.02 * math.cos(5 * q), rr * math.cos(q))))
        for i in range(20): F.append((0, 1 + i, 1 + (i + 1) % 20))
        o = obj('maple', V, F, m); o.matrix_world = Matrix.Translation((x, y, h)) @ Matrix.Rotation(.5 if x < .2 else .9, 4, 'Z') @ Matrix.Rotation(a, 4, 'Y') @ Matrix.Rotation(-.25, 4, 'X'); sm = o.modifiers.new('s', 'SOLIDIFY'); sm.thickness = .006; f.add(o)
    return O


def jeongja(f, z=.20):
    """정자관: a scholar's hat for the house, peaks within peaks"""
    h = horsehair(); rim = principled('rim', '#100e14', .35)
    for i, (r0, r1, lo, hi) in enumerate(((.455, .50, .22, .44), (.40, .43, .40, .62), (.34, .36, .56, .78))):
        top = lambda a, lo=lo, hi=hi: lo + (hi - lo) * abs(math.cos(2 * a)) ** .8
        o = grid('tier', lambda u, v: (lambda a: Vector(((r0 + (r1 - r0) * v) * math.sin(a), -(r0 + (r1 - r0) * v) * .95 * math.cos(a), v * top(a))))(u * math.tau), 160, 14, h, close_u=True); e = tube('tedge', [(r1 * math.sin(a), -r1 * .95 * math.cos(a), top(a)) for a in np.linspace(0, math.tau, 97)], .009, rim, res=3)
        for q in (o, e): q.matrix_world = Matrix.Translation((0, .02, z)) @ Matrix.Rotation(-.10, 4, 'X') @ q.matrix_world; f.add(q)
    band(f, rim, .50, .17)


def yugeon(f, color='#26324f'):
    """유건: a student's cap of starched cloth, two ears and two long ties"""
    m = cloth('yugeon', color, None, sheen=.3); rim = cloth('yugeon2', '#1b2338', None)
    def fn(u, v):
        a = u * math.tau; t = v; ax = .525 - .20 * t ** 1.6; ay = .510 - .44 * t ** 1.25; z = .10 + .13 * math.cos(a) * (1 - t) + .74 * t + .12 * t * abs(math.sin(a)) ** 3; n = 2.0 + 1.0 * t
        sx, cy = math.sin(a), math.cos(a); q = (abs(sx) ** n + abs(cy) ** n) ** (-1 / n); return Vector((ax * sx * q, -ay * cy * q + .06 * t, z))
    f.add(thick(grid('yugeon', fn, 120, 26, m, close_u=True))); f.add(tube('hem', [fn(u, 0) + Vector((0, 0, .01)) for u in np.linspace(0, 1, 65)], .020, rim, flat=.5))
    for sx in (1, -1):
        ear = grid('ear', lambda u, v: Vector((sx * (.27 + .20 * v), -.22 + .28 * v + .05 * math.sin(u * 3.1), .44 + .36 * (u - .15) * (1 - .55 * v) + .12 * v)), 10, 10, rim); f.add(thick(ear))
        f.add(thick(grid('tie', lambda u, v: Vector((sx * (.34 + .10 * v + .03 * math.sin(v * 6)) + (u - .5) * .075, .40 - .03 * v, .10 - 1.05 * v)), 6, 24, m)))


def thick(o, t=.014): m = o.modifiers.new('so', 'SOLIDIFY'); m.thickness = t; m.offset = 1; m = o.modifiers.new('su', 'SUBSURF'); m.levels = m.render_levels = 1; return o


def bokgeon(f, color='#232a42', trim='#c9a24a'):
    """복건: a soft hood, pointed a little at the crown, falling down the back"""
    m = cloth('bokgeon', color, None, sheen=.6); g = principled('gilt', trim, .4, Metallic=.5)
    def low(p): q = abs((p + math.pi) % math.tau - math.pi); return hairline(p) - .03 if q < 1.0 else hairline(1.0) - .03 - (q - 1.0) * .95 if q < 1.6 else -.55
    def fn(u, v): p = u * math.tau; e = low(p) + (math.pi / 2 - low(p)) * v; x = up(p, e, lift=.055 + .030 * (1 - v)); x.z += .075 * v ** 5 * max(0, math.cos(p * 1)) + .03 * v ** 3; return x
    f.add(thick(grid('hood', fn, 110, 34, m, close_u=True), .02)); f.add(tube('trim', [fn(u, 0) for u in np.linspace(-.20, .20, 41)], .014, g, flat=.6))
    f.add(tube('ridge', [fn(0, v) + Vector((0, 0, .008)) for v in np.linspace(.0, 1, 12)], .012, m))
    f.add(thick(grid('fall', lambda u, v: Vector(((u - .5) * (.98 + .28 * v), .36 + .17 * math.cos((u - .5) * 2.6) + .03 * math.sin(u * 18) * v - .02, .05 - 1.05 * v)), 50, 20, m)))
    for sx in (1, -1): f.add(tube('ties', [up(sx * 1.35, .18, lift=.075), up(sx * 1.9, .0, lift=.075), up(sx * 2.8, -.06, lift=.08)], .030, m, flat=.35))


def fur(path, r, mats, n=2600, seed=6, length=.07, lie=(0, 0, -.4)):
    """fur along a closed path (points, and which way is out at each)"""
    rnd = random.Random(seed); L = [[] for _ in mats]
    for i in range(n):
        k = rnd.random() * len(path); p, o, d = path[int(k) % len(path)]; q = path[(int(k) + 1) % len(path)]; u = k - int(k); p = p.lerp(q[0], u); o = o.lerp(q[1], u).normalized(); d = d.normalized(); a = rnd.uniform(-1.9, 1.9); s = o.cross(d); v = (o * math.cos(a) + s * math.sin(a)).normalized(); b = p + v * r * rnd.uniform(.75, 1); l = length * rnd.uniform(.6, 1.2); w = (v + Vector(lie) * rnd.uniform(.3, 1) + Vector([rnd.uniform(-.4, .4) for _ in range(3)])).normalized()
        L[rnd.randrange(len(mats))].append(([b, b + v * l * .45, b + v * l * .5 + w * l * .6], .0040))
    return [bristles('fur', l, m, 2) for l, m in zip(L, mats)]


def furs(*cs): return [principled('fur%d' % i, c, .75, Sheen_Weight=.3) for i, c in enumerate(cs)]


def rimpath(f, low, n=90, lift=.05):
    P = [up(i / n * math.tau, low(i / n * math.tau), lift=lift) for i in range(n)]; return [(p, p.normalized(), P[(i + 1) % n] - P[i]) for i, p in enumerate(P)]


def nambawi(f, silk='#7d3f74', trim=('#fbf4ec', '#efe2d6', '#ffffff')):
    """남바위: silk over the ears, a white fur edge, a red tassel"""
    m = principled('silk', silk, .38, Sheen_Weight=.5, Specular_IOR_Level=.5); link_noise(m, 9, .25, 3, .03); rd = principled('red', '#c8342c', .5)
    def low(p): q = abs((p + math.pi) % math.tau - math.pi); return .52 - .78 * max(0, min(1, (q - .55) / .75)) ** 1.3 if q < 1.5 else -.26 - .10 * min(1, (q - 1.5) / .8)
    f.add(thick(grid('silk', lambda u, v: up(u * math.tau, low(u * math.tau) + (1.42 - low(u * math.tau)) * v, lift=.060 + .02 * math.sin(v * math.pi)), 110, 24, m, close_u=True), .02))
    core = principled('core', trim[1], .9); pth = rimpath(f, low, lift=.065); f.add(tube('core', [p for p, _, _ in pth] + [pth[0][0]], .050, core, res=3)); f.add(*fur(pth, .052, furs(*trim), 5200, length=.055))
    top = [(up(a, 1.40, lift=.075), up(a, 1.40).normalized(), Vector((math.cos(a), math.sin(a), 0))) for a in np.linspace(0, math.tau, 24, endpoint=False)]; f.add(*fur(top, .035, furs(*trim), 900, length=.045)); f.add(ball('topball', (0, 0, .60), .050, rd, 20))
    for i, a in enumerate((0, .42, -.42)): f.add(tube('cord', [(0, -.02, .61), (math.sin(a) * .2, -.16, .62), up(a, 1.0, lift=.10), up(a, .74, lift=.105)], .010, rd)); f.add(ball('bead', up(a, .72, lift=.115), .024, rd, 14)); f.add(bristles('tas', [([up(a, .70, lift=.115), up(a + random.uniform(-.03, .03), .62, lift=.12), up(a + random.uniform(-.05, .05), .50, lift=.118)], .005) for _ in range(26)], rd))
    for sx in (1, -1): f.add(tube('ribbon', [up(sx * 1.25, -.30, lift=.07), up(sx * 1.05, -.62, lift=.05), up(sx * .5, -1.05, lift=.03), up(0, -1.2, lift=.02)], .020, rd, flat=.35))


def furhat(f, cols=('#8a6a4c', '#6f5138', '#a3805c', '#584030')):
    """a winter hat of thick brown fur"""
    low = lambda p: .50 - .62 * (1 - math.cos(p)) / 2; core = principled('core', cols[1], .9); ms = furs(*cols)
    f.add(grid('core', lambda u, v: up(u * math.tau, low(u * math.tau) + (math.pi / 2 - low(u * math.tau)) * v, lift=.10 + .05 * math.sin(v * 1.6)), 90, 20, core, close_u=True)); rnd = random.Random(9); L = [[] for _ in ms]
    for i in range(9000):
        p = rnd.random() * math.tau; e = low(p) - .04 + (math.pi / 2 - low(p) + .04) * rnd.random() ** 1.25; b = up(p, e, lift=.105 + .04 * max(0, e)); o = b.normalized(); l = rnd.uniform(.05, .105); w = (o + Vector((rnd.uniform(-.5, .5), rnd.uniform(-.5, .5), -.75))).normalized(); L[rnd.randrange(len(ms))].append(([b, b + o * l * .4, b + o * l * .45 + w * l * .65], .0052))
    for l, m in zip(L, ms): f.add(bristles('furs', l, m, 2))


def topknot(f, mat, pin='#3f8a72'):
    b = Vector((0, .05, .60)); f.add(ball('bun', b, .105, mat, 32, (1, 1, 1.1)))
    for i in range(34): a = i / 34 * math.tau; f.add(tube('wrap', [Vector((.12 * math.sin(a), .05 - .12 * math.cos(a), .485)), b + Vector((.112 * math.sin(a + .5), -.112 * math.cos(a + .5), 0)), b + Vector((.03 * math.sin(a + 1), -.03 * math.cos(a + 1), .122))], .019, mat, [1, 1.1, .4], 6, flat=.5))
    f.add(tube('pin', [b + Vector((-.25, -.02, .03)), b + Vector((.25, -.02, -.01))], .014, principled('jade', pin, .25, Coat_Weight=.4), smooth=False)); f.add(ball('pinend', b + Vector((-.26, -.02, .03)), .032, principled('jade2', pin, .25, Coat_Weight=.4), 20)); f.add(tube('wrapband', [(.118 * math.sin(a), .05 - .118 * math.cos(a), .505) for a in np.linspace(0, math.tau, 25)], .018, principled('bandc', '#5b5560', .6)))


def braid(f, mat, ribbon='#c8342c'):
    """parted in the middle, one long braid brought forward over the shoulder"""
    P = [Vector(p) for p in ((.34, .32, -.28), (.43, .16, -.44), (.455, -.10, -.56), (.43, -.27, -.72), (.40, -.36, -.90), (.385, -.42, -1.06), (.38, -.47, -1.20))]; cu = lambda t: (lambda k, u: P[k].lerp(P[k + 1], u))(min(len(P) - 2, int(t * (len(P) - 1))), t * (len(P) - 1) - min(len(P) - 2, int(t * (len(P) - 1)))); n = 17
    for i in range(n):
        t = i / n; c = cu(t); d = (cu(min(1, t + .05)) - cu(max(0, t - .05))).normalized(); s = d.cross(Vector((0, -1, .2))).normalized(); w = .082 * (1 - .38 * t)
        for q in (1, -1): a = c + s * q * w * .42; f.add(tube('plait', [a + s * q * w * .55 - d * .05, a + Vector((0, -.028, 0)), a - s * q * w * .75 + d * .055], w * .62, mat, [.55, 1, .5], 8, flat=.75))
    e = cu(1); r = principled('ribbon', ribbon, .45, Sheen_Weight=.4); f.add(ball('tiek', e, .045, r, 20)); f.add(bristles('end', [([e, e + Vector((random.uniform(-.03, .03), -.02, -.07)), e + Vector((random.uniform(-.045, .045), -.02, -.15))], .010) for _ in range(40)], mat))
    for q in (1, -1): f.add(thick(grid('bow', lambda u, v: e + Vector((q * .15 * u, -.045 - .02 * math.sin(u * 3), .02 + (v - .5) * .09 * (.4 + u) + .03 * u)), 8, 6, r))); f.add(thick(grid('tail', lambda u, v: e + Vector((q * (.02 + .05 * v) + (u - .5) * .05, -.055, -.19 * v)), 5, 8, r)))
