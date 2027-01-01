"""What each of them has with them."""
from body import *
from head import thick, fur, furs


def wood(c='#6b4a30', s=14): return link_noise(principled('wood', c, .55), s, .35, 6, .02, (1, 1, .15))


def porcelain(c='#dfe7df'): return principled('porcelain', c, .18, Coat_Weight=.6, Coat_Roughness=.05)


def lathe_at(name, prof, mat, at, rot=None, n=48, s=1):
    def fn(u, v): k = v * (len(prof) - 1); i = min(len(prof) - 2, int(k)); t = k - i; r = prof[i][0] + (prof[i + 1][0] - prof[i][0]) * t; z = prof[i][1] + (prof[i + 1][1] - prof[i][1]) * t; a = u * math.tau; return Vector((r * math.sin(a), -r * math.cos(a), z)) * s
    o = grid(name, fn, n, (len(prof) - 1) * 3 + 1, mat, close_u=True, sub=1); o.matrix_world = Matrix.Translation(at) @ (rot or Matrix.Identity(4)); return o


def cup(at, c='#dfe7df', s=1): return [lathe_at('cup', [(.001, .004), (.045, .0), (.05, .01), (.075, .05), (.088, .11), (.084, .112), (.070, .055), (.001, .03)], porcelain(c), at, s=s), lathe_at('tea', [(.001, .088), (.078, .088)], principled('tea', '#a8702c', .1), at, s=s)]


def steam(at): return None      # drawn on the page, where it can move


def pot(at, s=1, rz=0, c='#8d9a86'):
    m = porcelain(c); M = Matrix.Translation(at) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Scale(s, 4); O = [lathe_at('pot', [(.001, 0), (.09, .0), (.15, .05), (.175, .12), (.15, .19), (.08, .225), (.07, .232)], m, (0, 0, 0)), lathe_at('lid', [(.082, .226), (.06, .25), (.02, .262), (.016, .28), (.026, .297), (.001, .306)], m, (0, 0, 0))]
    O.append(tube('spout', [(.14, 0, .09), (.22, 0, .13), (.265, 0, .215)], .032, m, [1.2, .9, .6])); O.append(tube('handle', [(-.06, 0, .235), (-.07, 0, .36), (0, 0, .42), (.07, 0, .36), (.06, 0, .235)], .014, wood('#7a5a38')))
    for o in O: o.matrix_world = M @ o.matrix_world
    return O


def tray(at, r=.34, h=.17, c='#7b4a2c'):
    """a small table for one (소반)"""
    w = wood(c); O = [lathe_at('top', [(.001, h), (r * .96, h), (r, h + .035), (r * .97, h + .036), (r * .93, h + .014), (.001, h + .012)], w, at, n=64)]
    for i in range(4): a = i / 4 * math.tau + .78; O.append(tube('leg', [Vector(at) + Vector((math.sin(a) * r * .72, math.cos(a) * r * .72, h)), Vector(at) + Vector((math.sin(a) * r * .86, math.cos(a) * r * .86, h * .5)), Vector(at) + Vector((math.sin(a) * r * .74, math.cos(a) * r * .74, .0))], .022, w))
    return O


def book(at, rot=(0, 0, 0), w=.24, h=.33, cover='#3f5a8a', open_=True, t=.030):
    """a thread-bound book"""
    pg = principled('page', '#f6efdd', .8); cv = principled('cover', cover, .7); th = principled('bind', '#e9e0cb', .7); inkm = principled('print', '#3a3438', .9); M = Matrix.Translation(at) @ (Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X')); O = []
    if open_:
        for sx in (1, -1):
            f = lambda u, v, k=0: Vector((sx * w * u, (v - .5) * h, .018 + .034 * math.sin(min(1, u * 1.25) * math.pi * .80) + .018 * u - k)); O.append(thick(grid('page', lambda u, v: f(u, v), 14, 4, pg), .010)); O.append(thick(grid('cov', lambda u, v: f(u * 1.03, .5 + (v - .5) * 1.04, .026), 14, 4, cv), .008))
            for i in range(6): x = .16 + .125 * i; O.append(tube('line', [f(x, y) + Vector((0, 0, .013)) for y in np.linspace(.14, .86 - .2 * ((i * 7) % 3 == 1), 8)], .0045, inkm, res=2, flat=.3))
    else:
        bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.scale = (w, h, t); o.data.materials.append(pg); O.append(o)
        for s in (1, -1): bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, s * t * .52)); o = bpy.context.object; o.scale = (w * 1.03, h * 1.03, t * .14); o.data.materials.append(cv); O.append(o)
        for i in range(5): y = (i - 2) * h * .21; O.append(tube('st', [(-w * .52, y, -t * .62), (-w * .535, y, 0), (-w * .52, y, t * .62), (-w * .40, y, t * .62)], .004, th, smooth=False))
    bpy.context.view_layer.update()
    for o in O: o.matrix_world = M @ o.matrix_world
    return O


def staff(a, b, r=.022, c='#6b4a30', gnarl=0):
    a, b = Vector(a), Vector(b); rnd = random.Random(4); P = [a.lerp(b, t) + Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), 0)) * gnarl * (.3 if t in (0, 1) else 1) for t in np.linspace(0, 1, 9)]; m = wood(c); o = tube('staff', P, r, m, [.8, .9, 1, .95, 1.05, 1, 1.1, 1.1, 1.3]); ball('headk', P[-1], r * 1.9, m, 20, (1.1, 1, .9)); return o


def zither(at=(0, -.66, .52), L=2.05, tilt=(-.10, 0, .05)):
    """거문고"""
    w = wood('#7a4a2b', 8); dk = principled('dark', '#2b1d18', .4); st = principled('silk', '#f2e8cf', .5); M = Matrix.Translation(at) @ Matrix.Rotation(tilt[2], 4, 'Z') @ Matrix.Rotation(tilt[0], 4, 'X'); O = [grid('zt', lambda u, v: Vector(((u - .5) * L, math.sin((v - .5) * math.tau * .5) * .135 if False else (v - .5) * .27, .052 * math.cos((v - .5) * 2.6) + .02)), 60, 16, w)]
    O.append(grid('zb', lambda u, v: Vector(((u - .5) * L, (-.135, -.135, .135, .135)[round(v * 3)], (.035, -.045, -.045, .035)[round(v * 3)])), 60, 4, w, smooth=False))
    for sx in (1, -1): O.append(grid('end', lambda u, v: Vector((sx * L / 2, (u - .5) * .27, -.045 + v * (.045 + .052 * math.cos((u - .5) * 2.6) + .02))), 14, 4, dk)); O.append(tube('br', [(sx * (L / 2 - .09), y, .052 * math.cos(y / .27 * 2.6) + .034) for y in np.linspace(-.12, .12, 7)], .013, dk))
    for i in range(6): y = (i - 2.5) * .037; O.append(tube('str', [(-L / 2 + .05, y, .090), (L / 2 - .05, y, .090)], .0035, st, smooth=False))
    for i in range(9): x = -.55 + i * .13; O.append(tube('fret', [(x, -.085, .062), (x, -.02, .084), (x, .07, .066)], .011, dk, flat=.5))
    for o in O: o.matrix_world = M @ o.matrix_world
    return O


def folding_fan(at, rot, R=.50, span=2.3, paper='#f7efdc', ribs='#8a5a34', painted='#3f6a5a'):
    """합죽선, open"""
    p = principled('paper', paper, .8); w = principled('rib', ribs, .5); g = principled('paint', painted, .8); pk = principled('paint2', '#d8697c', .8); n = 22; M = Matrix.Translation(at) @ (Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X')); O = []
    def q(u, r): a = (u - .5) * span; return Vector((r * math.sin(a), .010 * (1 if int(round(u * n * 2)) % 2 else -1), r * math.cos(a)))
    O.append(grid('leaf', lambda u, v: q(u, R * (.42 + .58 * v)), n * 2 + 1, 6, p, smooth=False))
    for i in range(0, n + 1): O.append(tube('rib', [q(i / n, 0), q(i / n, R * (.99 if i in (0, n) else .5))], .0075 if i in (0, n) else .0045, w, smooth=False, flat=.6))
    for u0, r0, s in ((.40, .74, 1), (.52, .80, .8), (.63, .70, .7)):       # a few strokes of orchid on it
        for k in (-1, 0, 1): O.append(tube('orchid', [q(u0, R * .5) + Vector((0, -.022, 0)), q(u0 + .03 * k, R * (r0 - .08)) + Vector((0, -.024, 0)), q(u0 + .09 * k * s, R * (r0 + .10 * s)) + Vector((0, -.022, 0))], .0065, g, [.4, 1, .1]))
        O.append(ball('fl', q(u0 + .02, R * (r0 + .12)) + Vector((0, -.02, 0)), .016, pk, 12, (1, .4, 1)))
    O.append(ball('pivot', (0, 0, 0), .016, w, 14))
    for o in O: o.matrix_world = M @ o.matrix_world
    return O


def umbrella(grip, lean=(.30, .28), L=2.0, R=1.28):
    """a yellow oiled-paper umbrella over the shoulder; lean: to the side, and back"""
    M = Matrix.Translation(grip) @ Matrix.Rotation(lean[0], 4, 'Y') @ Matrix.Rotation(-lean[1], 4, 'X'); p = principled('oilpaper', '#e9c46e', .45, Subsurface_Weight=.3, Transmission_Weight=.12); link_noise(p, 9, .2); w = wood('#5a3a24'); O = [tube('pole', [(0, 0, -.45), (0, 0, L)], .020, w, smooth=False)]; n = 24
    pr = lambda a, v: Vector((R * v * math.sin(a), -R * v * math.cos(a), L - .04 - .46 * v ** 1.25 - .020 * v * (1 - abs(math.cos(a * n / 2)))))
    O.append(thick(grid('canopy', lambda u, v: pr(u * math.tau, .02 + .98 * v), n * 6, 12, p, close_u=True), .006)); rd = principled('thread', '#a8452c', .7)
    for i in range(n): a = i / n * math.tau; O.append(tube('ribs', [pr(a, v) + Vector((0, 0, -.014)) for v in (0.03, .4, .7, 1.01)], .0085, w, res=4)); O.append(tube('stay', [Vector((0, 0, L - .62)), pr(a, .55) + Vector((0, 0, -.02))], .006, w, smooth=False))
    for v in (.22, .62, .985): O.append(tube('ring', [pr(a, v) + Vector((0, 0, .006)) for a in np.linspace(0, math.tau, 97)], .007 if v < .9 else .011, rd if v < .9 else w, res=2))
    O.append(ball('cap', (0, 0, L), .05, w, 20))
    for o in O: o.matrix_world = M @ o.matrix_world
    return O


def rod(grip, tip, c='#9a7a42'):
    g, t = Vector(grip), Vector(tip); b = wood(c); ln = principled('line', '#6d6676', .6); O = [tube('rod', [g - (t - g) * .28, g, g.lerp(t, .5) + Vector((0, 0, .05)), t], .019, b, [1.2, 1, .7, .3])]
    for k in (.12, .3, .48, .66, .82): p = g.lerp(t, k) + Vector((0, 0, .05 * math.sin(k * math.pi))); O.append(ball('node', p, .018 * (1.15 - .6 * k), b, 12, (1.15, 1.15, .6)))
    O.append(tube('line', [t, t + Vector((.02, -.02, -.6)), t + Vector((.0, -.05, -1.35))], .0035, ln)); O.append(ball('float', t + Vector((0, -.05, -1.37)), .034, principled('fl', '#c8342c', .4), 16, (1, 1, 1.6))); return O


def cape(out, n=620, seed=3):
    """도롱이: straw laid in tiers from the shoulders"""
    rnd = random.Random(seed); ms = [principled('str%d' % i, c, .8) for i, c in enumerate(('#c9a763', '#a98544', '#dcbf80', '#8f6f38'))]; L = [[] for _ in ms]
    for tier, (z0, r0, ln, fl) in enumerate(((1.20, .03, .78, .46), (1.25, .05, .56, .40), (1.31, .07, .36, .30))):
        for i in range(n):
            a = rnd.uniform(.42, math.tau - .42); q = on(a, z0 + rnd.uniform(-.02, .03), r0); o = Vector((math.sin(a), -math.cos(a), 0)); l = ln * rnd.uniform(.82, 1.1); w = rnd.uniform(-.05, .05); sh = .20 * abs(math.sin(a)) ** 2
            L[rnd.randrange(4)].append(([q, q + o * (fl * .45 + sh) + Vector((w * .3, 0, -l * .18)), q + o * (fl * .85 + sh) + Vector((w, 0, -l * .60)), q + o * (fl * 1.05 + sh * .9) + Vector((w * 2, 0, -l))], .0085))
    for l, m in zip(L, ms): bristles('cape', l, m, 4)
    tube('neckrope', [on(a, 1.285, .065) for a in np.linspace(.3, math.tau - .3, 30)], .026, ms[1])


def bundle(col='#8fa3b8', strap='#6d8098', at=(.10, .50, 1.02)):
    """봇짐 on the back, its cloth tied across the chest"""
    m = cloth('bundle', col, None); ball('bundle', at, .36, link_noise(m, 3.2, .8, 3, .10), 48, (1.15, .78, .88)); tube('knotb', [Vector(at) + Vector(p) for p in ((-.20, 0, .36), (-.05, -.04, .33), (.05, .02, .40), (.20, 0, .46))], .05, m, [.3, 1, 1, .2]); P = [on(a, z, .02) for a, z in ((1.15, 1.235), (.75, 1.20), (.30, 1.06), (-.20, .92), (-.75, .83), (-1.3, .80))]; strip('sash', P, .10, cloth('strap', strap, None), .030, .018)


def rooster(at, s=1, rz=0):
    """a small cock, up before everyone"""
    wh = principled('feather', '#f3ead8', .8, Sheen_Weight=.3); br = principled('feather2', '#a8552c', .7); dk = principled('tail', '#24384a', .5); rd = principled('comb', '#cf3a2c', .5); yl = principled('beak', '#e0a030', .4); k = principled('eye', '#151015', .2); M = Matrix.Translation(at) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Scale(s, 4); O = []
    O.append(ball('b', (0, 0, .24), .20, wh, 32, (.82, 1.05, .92))); O.append(ball('n', (0, -.16, .42), .115, wh, 28, (.95, .95, 1.35))); O.append(ball('h', (0, -.20, .56), .092, wh, 28))
    for sx in (1, -1): O.append(ball('w', (sx * .150, .03, .26), .13, br, 24, (.34, 1.05, .72), (.25, 0, 0))); O.append(ball('e', (sx * .060, -.268, .585), .0135, k, 12)); O.append(tube('leg', [(sx * .07, 0, .10), (sx * .07, -.01, .0)], .014, yl)); O += [tube('toe', [(sx * .07, -.01, .012), (sx * .07 + d, -.085, .008)], .010, yl, [1, .5]) for d in (-.035, 0, .035)]; O.append(ball('wat', (sx * .02, -.275, .485), .026, rd, 14, (.7, .7, 1.5)))
    for i, (y, z, r) in enumerate(((-.235, .655, .030), (-.195, .675, .036), (-.150, .662, .030))): O.append(ball('c', (0, y, z), r, rd, 16, (.5, 1, 1.25)))
    O.append(tube('bk', [(0, -.275, .555), (0, -.345, .540)], .028, yl, [1.1, .1]))
    for i in range(13): a = -.55 + 1.1 * (i % 7) / 6; q = .30 + .11 * (i % 3); O.append(tube('t', [(a * .05, .15, .30), (a * .16, .15 + q * .62, .30 + q), (a * .26, .22 + q * 1.1, .24 + q * .75)], .026, (dk, br, dk)[i % 3], [.7, 1.1, .1], 8, flat=.4))
    for o in O: o.matrix_world = M @ o.matrix_world
    return O


def letters(at, n=17, seed=2):
    """letters nobody has opened"""
    rnd = random.Random(seed); p = [principled('env%d' % i, c, .8) for i, c in enumerate(('#f6eedb', '#efe3c8', '#e6d8ba'))]; rd = principled('wax', '#b3262b', .5)
    for i in range(n):
        t = i / n; w, h = .27, .125; x, y = at[0] + rnd.gauss(0, .15 * (1.15 - t)), at[1] + rnd.gauss(0, .10 * (1.15 - t)); z = .012 + .26 * t ** 1.1; M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rnd.uniform(0, 6.28), 4, 'Z') @ Matrix.Rotation(rnd.uniform(-.22, .22), 4, 'X') @ Matrix.Rotation(rnd.uniform(-.22, .22), 4, 'Y')
        o = thick(grid('env', lambda u, v: Vector(((u - .5) * w, (v - .5) * h, .006 * math.sin(u * 3))), 6, 4, p[i % 3]), .010); o.matrix_world = M; s = ball('seal', (0, 0, 0), .022, rd, 14, (1, 1, .35)); s.matrix_world = M @ Matrix.Translation((0, 0, .016)) @ Matrix.Diagonal((1, 1, .35, 1))
        for sy in (1, -1): f = tube('fold', [(-w * .48, sy * h * .46, .013), (0, 0, .016)], .0028, principled('foldl', '#b9a684', .9), smooth=False); f.matrix_world = M @ f.matrix_world


def lantern(at, s=1, glow='#ffd27a'):
    """청사초롱: gauze over a light"""
    M = Matrix.Translation(at) @ Matrix.Scale(s, 4); r = principled('lr', '#c8443a', .6, Emission_Strength=.55); r.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = rgb('#d8503a'); b = principled('lb', '#3f5f9a', .6, Emission_Strength=.4); b.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = rgb('#4a6fc0'); g = principled('lg', '#fff1c8', .6, Emission_Strength=1.5); g.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = rgb(glow); w = wood('#4a2f20'); O = []
    for m, z0, z1 in ((r, .30, .46), (g, .14, .30), (b, .0, .14)): O.append(lathe_at('sh', [(.135 + .02 * math.sin((z - .0) / .46 * math.pi), z) for z in np.linspace(z0, z1, 4)], m, (0, 0, 0), n=32))
    for z, q in ((0, .142), (.46, .142)): O.append(lathe_at('ring', [(.001, z - .016), (q, z - .016), (q, z + .016), (.001, z + .016)], w, (0, 0, 0), n=32))
    for i in range(8): a = i / 8 * math.tau; O.append(tube('bar', [(math.sin(a) * (.137 + .02 * math.sin(t * math.pi)), -math.cos(a) * (.137 + .02 * math.sin(t * math.pi)), .46 * t) for t in (0, .5, 1)], .0065, w))
    O.append(tube('hang', [(0, 0, .47), (0, 0, .62)], .007, w, smooth=False)); O.append(bristles('tas', [([(0, 0, -.02), (random.uniform(-.02, .02), random.uniform(-.02, .02), -.12), (random.uniform(-.03, .03), random.uniform(-.03, .03), -.24)], .005) for _ in range(40)], principled('tasr', '#c8443a', .6)))
    for o in O: o.matrix_world = M @ o.matrix_world
    l = bpy.data.lights.new('glow', 'POINT'); l.energy = 16 * s; l.color = rgb(glow)[:3]; l.shadow_soft_size = .15; lo = bpy.data.objects.new('glow', l); bpy.context.collection.objects.link(lo); lo.location = Vector(at) + Vector((0, -.25, .25)) * s; return O


def fireflies(around, n=9, seed=5, r=.9):
    rnd = random.Random(seed); m = principled('fly', '#fff3a8', .5, Emission_Strength=3); m.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = rgb('#ffe680')
    for i in range(n): a = rnd.uniform(0, 6.28); ball('fly', Vector(around) + Vector((math.cos(a) * r * rnd.uniform(.5, 1.1), -.25 + .3 * rnd.random(), math.sin(a) * r * .8)), .016, m, 10)


def gourd(at, s=1, rz=0):
    m = principled('gourd', '#c98a3c', .35, Coat_Weight=.3); link_noise(m, 7, .15); r = principled('cordr', '#a83a2c', .6); O = [lathe_at('g', [(.001, 0), (.09, .01), (.15, .08), (.145, .17), (.075, .245), (.068, .27), (.098, .32), (.085, .40), (.030, .45), (.024, .49), (.001, .50)], m, at, Matrix.Rotation(rz, 4, 'Y'), s=s)]; O.append(tube('gc', [Vector(at) + Vector((.078 * math.sin(a), -.078 * math.cos(a), .252)) * s for a in np.linspace(0, math.tau, 17)], .016 * s, r)); return O


def shoes(at, rz=0):
    """짚신, set side by side"""
    m = [principled('sh%d' % i, c, .8) for i, c in enumerate(('#d6b06a', '#b98f4a'))]
    for k, x in enumerate((-.10, .10)):
        M = Matrix.Translation(at) @ Matrix.Rotation(rz + .12 * (1 if k else -1), 4, 'Z') @ Matrix.Translation((x, 0, 0)); S = lambda a, q=1.0: Vector((.070 * math.sin(a) * (1 - .18 * math.cos(a)) * q, -.165 * math.cos(a) * q, .018)); O = [tube('sole', [S(a) for a in np.linspace(0, math.tau, 25)], .020, m[0])]
        for i in range(11): y = -.13 + .026 * i; w = .070 * math.sqrt(max(0, 1 - (y / .17) ** 2)); O.append(tube('wv', [(-w, y, .016), (w, y, .016)], .013, m[i % 2], smooth=False))
        for i in range(6): y = -.13 + .020 * i; w = .070 * math.sqrt(max(0, 1 - (y / .17) ** 2)); O.append(tube('toe', [(-w, y, .02), (0, y + .012, .065 + .006 * i), (w, y, .02)], .010, m[(i + 1) % 2]))
        for sx in (1, -1): O.append(tube('st', [(sx * .062, -.02, .03), (sx * .068, .07, .072), (sx * .03, .155, .060), (0, .165, .055)], .009, m[1]))
        for o in O: o.matrix_world = M @ o.matrix_world


def scroll_paper(at, rz=0, w=.56, L=.62):
    """paper on the lap and the ground, not a word on it yet"""
    p = principled('hanji', '#faf4e4', .85); r = wood('#5a3a28'); f = lambda u, v: Vector(((u - .5) * w, -(v) * L, .035 * math.sin(v * 3.1) + .02)); O = [thick(grid('paper', f, 8, 20, p), .006)]
    for v, q in ((0, .030), (1, .042)): c = f(.5, v); O.append(tube('roll', [(-w * .5, c.y, c.z + q * .6), (w * .5, c.y, c.z + q * .6)], q, p, smooth=False)); O.append(tube('rod', [(-w * .57, c.y, c.z + q * .6), (w * .57, c.y, c.z + q * .6)], .014, r, smooth=False))
    M = Matrix.Translation(at) @ Matrix.Rotation(rz, 4, 'Z')
    for o in O: o.matrix_world = M @ o.matrix_world


def brush(at, d, s=1, wet='#1b1519'):
    d = Vector(d).normalized(); a = Vector(at); w = principled('bamboo', '#c9a35c', .4); tube('br', [a - d * .10 * s, a + d * .30 * s], .016 * s, w, smooth=False); ball('brend', a + d * .31 * s, .017 * s, principled('brr', '#a83a2c', .5), 12); tube('tip', [a - d * .10 * s, a - d * .155 * s, a - d * .235 * s], .025 * s, principled('hairb', wet, .6), [.8, 1, .05])


def butterfly(at, s=1, rz=0, c='#f2c14e'):
    m = principled('wing', c, .6, Subsurface_Weight=.2); k = principled('bd', '#2a2024', .5); M = Matrix.Translation(at) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Scale(s, 4); O = [tube('bdy', [(0, .05, 0), (0, 0, .01), (0, -.06, .012)], .010, k, [.5, 1, .7])]
    for sx in (1, -1):
        for c0, r, q in (((.075, -.035), .078, .9), ((.060, .050), .056, .8)): O.append(thick(grid('wg', lambda u, v: Vector((sx * (c0[0] + r * v * math.sin(u * math.tau)) * .8, c0[1] + r * v * math.cos(u * math.tau) * q, (c0[0] + r * v * math.sin(u * math.tau)) * .75)), 24, 6, m, close_u=True), .003))
        O.append(tube('ant', [(0, -.06, .015), (sx * .02, -.10, .045), (sx * .04, -.115, .065)], .0028, k))
    for o in O: o.matrix_world = M @ o.matrix_world


def sundial(at, s=1):
    """앙부일구"""
    br = principled('bronze', '#4c5a54', .35, Metallic=.7); gd = principled('inl', '#d8c48a', .4); O = [lathe_at('bowl', [(.001, .02), (.11, .04), (.18, .12), (.205, .21), (.225, .215), (.225, .232), (.185, .232), (.16, .14), (.09, .07), (.001, .055)], br, at, n=64, s=s), lathe_at('foot', [(.19, .0), (.20, .012), (.19, .025), (.001, .025)], br, at, n=48, s=s)]
    for i in range(4): a = i / 4 * math.tau + .78; O.append(tube('ft', [Vector(at) + Vector((math.sin(a) * .17, math.cos(a) * .17, .015)) * s, Vector(at) + Vector((math.sin(a) * .205, math.cos(a) * .205, .12)) * s, Vector(at) + Vector((math.sin(a) * .20, math.cos(a) * .20, .205)) * s], .017 * s, br))
    O.append(tube('gn', [Vector(at) + Vector((0, .17, .15)) * s, Vector(at) + Vector((0, -.02, .25)) * s], .012 * s, gd, [1, .2]))
    for k in range(5): a = (k - 2) * .5; O.append(tube('ln', [Vector(at) + Vector((math.sin(a) * .155, -abs(math.cos(a)) * .0 + .12 - .24 * t, .09 + .12 * abs(2 * t - 1) ** 1.5)) * s for t in np.linspace(0, 1, 7)], .003 * s, gd))
    return O


def quilt(out, seed=4):
    """a patchwork blanket round the shoulders"""
    cols = ['#d98a86', '#e9c98a', '#8fb0a4', '#f0e6d6', '#a8b8d0', '#c9788a', '#dfae6c', '#b7c6a0']; ms = [cloth('q%d' % i, c, None) for i, c in enumerate(cols)]; rnd = random.Random(seed); nu, nv = 61, 31
    def fn(u, v):
        a = .62 + u * (math.tau - 1.24); z = 1.27 - 1.16 * v; sh = on(a, max(.3, z), 0); o = Vector((math.sin(a), -math.cos(a), 0)); w = .055 + .30 * math.sin(min(1, v * 2.2) * math.pi / 2) * (abs(math.sin(a)) ** 1.2 * .9 + .25) + .30 * v ** 1.6; return Vector((sh.x, sh.y, z)) + o * (w + .022 * math.sin(13 * a + 3 * v) * v)
    o = grid('quilt', fn, nu, nv, ms[0], sub=1)
    for m in ms[1:]: o.data.materials.append(m)
    for i, p in enumerate(o.data.polygons): p.material_index = (lambda a, b: random.Random(a * 31 + b * 17 + seed).randrange(len(ms)))((i % (nu - 1)) // 5, (i // (nu - 1)) // 5)
    m = o.modifiers.new('so', 'SOLIDIFY'); m.thickness = .05; m.offset = 1; st = cloth('bd', '#c8605a', None)
    for u in (0, 1): tube('bind', [fn(u, v) + Vector((0, -.01, 0)) for v in np.linspace(0, 1, 16)], .034, st)
    tube('bind', [fn(u, 0) for u in np.linspace(0, 1, 40)], .034, st); return o


def plum(at, s=1):
    """a branch of plum blossom in a white bottle"""
    lathe_at('vase', [(.001, 0), (.10, .0), (.155, .07), (.165, .15), (.11, .25), (.048, .32), (.042, .40), (.062, .43), (.050, .43), (.034, .40), (.001, .36)], porcelain('#eef0ea'), at, s=s); b = wood('#4a3026'); A = Vector(at); pk = [principled('pl%d' % i, c, .6, Subsurface_Weight=.2) for i, c in enumerate(('#e0485a', '#ef7f8c'))]; y = principled('stam', '#f3cf5a', .5); rnd = random.Random(5)
    tw = [[(0, 0, .38), (.05, -.02, .62), (-.03, 0, .86), (.08, .02, 1.12)], [(.03, -.01, .70), (.17, -.04, .84), (.24, -.03, 1.0)], [(-.01, 0, .80), (-.15, -.03, .92), (-.19, -.02, 1.08)]]
    for i, t in enumerate(tw):
        P = [A + Vector(p) * s for p in t]; tube('tw', P, .017 * s, b, [1.1, .9, .8, .3][:len(P)] if i == 0 else [.8, .6, .25])
        for k in range(5 if i else 7):
            u = (k + .8) / (5.2 if i else 7.2); j = min(len(P) - 2, int(u * (len(P) - 1))); c = P[j].lerp(P[j + 1], u * (len(P) - 1) - j) + Vector((rnd.uniform(-.035, .035), -.03, rnd.uniform(-.02, .03))) * s; m = pk[k % 2]
            if k % 3 == 2: ball('bud', c, .022 * s, m, 14)
            else:
                for q in range(5): a = q / 5 * math.tau + k; ball('pt', c + Vector((math.sin(a) * .028, -.004, math.cos(a) * .028)) * s, .024 * s, m, 12, (1, .45, 1))
                ball('st', c + Vector((0, -.014, 0)) * s, .010 * s, y, 10)


def pillow(at, rz=0):
    """퇴침"""
    w = wood('#8a5a34'); r = cloth('pc', '#c65a4e', None); M = Matrix.Translation(at) @ Matrix.Rotation(rz, 4, 'Z'); o = tube('pl', [(-.26, 0, .13), (.26, 0, .13)], .13, r, smooth=False); o.matrix_world = M @ o.matrix_world
    for sx in (1, -1): e = lathe_at('pe', [(.001, .016), (.10, .016), (.135, .0), (.135, -.02)], principled('pw', '#e9c98a', .5), (0, 0, 0), n=32); e.matrix_world = M @ Matrix.Translation((sx * .265, 0, .13)) @ Matrix.Rotation(sx * math.pi / 2, 4, 'Y')


def pile(at, seed=3, n=6):
    """work that could have waited"""
    rnd = random.Random(seed); cs = ['#35507e', '#8a3a34', '#5d7a5a', '#b98a45', '#3d3a4a', '#7a5a7a']; z = .03
    for i in range(n): t = rnd.uniform(.05, .075); book((at[0] + rnd.uniform(-.035, .035), at[1] + rnd.uniform(-.03, .03), z + t / 2), (0, 0, rnd.uniform(-.35, .35) + .2), .30, .40, cs[i % 6], False, t); z += t * 1.16
    return z
