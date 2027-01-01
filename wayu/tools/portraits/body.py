"""The body and the clothes: a seated figure in a 도포, whose skirt and sleeves are draped as real cloth over it."""
import hashlib, os, time
from base import *

DRAFT = bool(os.environ.get('DRAFT'))   # a coarser, quicker drape, to try things
CACHE = os.environ.get('DRAPES', '/tmp/wayu-drapes')   # a drape takes a minute; the same one is not worked out twice

WAIST = .74


def torso_r(z):
    """half the width and half the depth of the chest at a height"""
    K = [(.10, .40, .36), (.45, .40, .35), (.74, .335, .285), (.95, .375, .30), (1.12, .395, .285), (1.22, .35, .245), (1.29, .245, .19), (1.345, .155, .145), (1.42, .135, .135), (1.6, .135, .135)]
    for a, b in zip(K, K[1:]):
        if z <= b[0]: t = max(0, (z - a[0]) / (b[0] - a[0])); t = t * t * (3 - 2 * t); return a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t
    return K[-1][1:]


def on(th, z, lift=0.0):
    """a point of the chest: th from the middle of the front, towards the sitter's left"""
    a, b = torso_r(z); return Vector(((a + lift) * math.sin(th), -(b + lift) * math.cos(th), z))


def capsule(name, a, b, r, mat=None, r2=None, seg=20):
    a, b = Vector(a), Vector(b); n = 14; ax = (b - a); L = ax.length; q = ax.to_track_quat('Z', 'Y'); r2 = r2 or r
    def fn(u, v):
        t = v * (L + r + r2) - r
        if t < 0: rr = math.sqrt(max(0, r * r - t * t))
        elif t > L: rr = math.sqrt(max(0, r2 * r2 - (t - L) ** 2))
        else: rr = r + (r2 - r) * t / L
        return a + q @ Vector((rr * math.cos(u * math.tau), rr * math.sin(u * math.tau), t))
    return grid(name, fn, seg, n * 2, mat, close_u=True)


def collide(o, thick=.012, friction=18):
    m = o.modifiers.new('col', 'COLLISION'); s = o.collision; s.thickness_outer = thick; s.thickness_inner = .1; s.cloth_friction = friction; return o


def drape(o, pins, frames=70, mass=.35, tension=14, bend=.35, quality=7, self_d=.008, damping=6, pressure=0):
    """let it fall; pins: {vertex: how firmly it is held}"""
    t0 = time.time()
    if DRAFT: quality, self_d, frames = 4, 0, round(frames * .8)
    h = hashlib.sha1(repr((2.5, frames, mass, tension, bend, quality, self_d, damping, DRAFT, sorted(pins.items()))).encode())
    for q in [o] + [q for q in bpy.context.scene.objects if q.type == 'MESH' and q is not o and any(m.type == 'COLLISION' for m in q.modifiers)]:
        a = np.empty(len(q.data.vertices) * 3, 'f4'); q.data.vertices.foreach_get('co', a); h.update(a.round(4).tobytes()); h.update(repr([round(x, 4) for r in q.matrix_world for x in r]).encode())
    os.makedirs(CACHE, exist_ok=True); fn = f'{CACHE}/{h.hexdigest()}.npy'
    if os.path.exists(fn): o.data.vertices.foreach_set('co', np.load(fn)); o.data.update(); return o
    vg = o.vertex_groups.new(name='pin'); by = {}
    for i, w in pins.items(): by.setdefault(round(w, 2), []).append(i)
    for w, l in by.items(): vg.add(l, w, 'REPLACE')
    m = o.modifiers.new('cloth', 'CLOTH'); s = m.settings; s.quality = quality; s.mass = mass; s.tension_stiffness = s.compression_stiffness = tension; s.shear_stiffness = tension * .5; s.bending_stiffness = bend; s.tension_damping = s.compression_damping = damping; s.air_damping = 1.5; s.vertex_group_mass = 'pin'
    c = m.collision_settings; c.use_collision = True; c.distance_min = .010; c.collision_quality = 2 if DRAFT else 3; c.use_self_collision = self_d > 0; c.self_distance_min = self_d
    sc = bpy.context.scene; sc.gravity = (0, 0, -9.81 * 2.5); sc.frame_start = 1; sc.frame_end = frames; m.point_cache.frame_start = 1; m.point_cache.frame_end = frames
    for f in range(1, frames + 1): sc.frame_set(f)
    freeze(o); sc.frame_set(1); a = np.empty(len(o.data.vertices) * 3, 'f4'); o.data.vertices.foreach_get('co', a); np.save(fn, a); print('drape', o.name, len(o.data.vertices), round(time.time() - t0, 1), flush=True); return o


def thicken(o, t=.012, sub=1, smooth=2):
    if smooth: m = o.modifiers.new('sm', 'SMOOTH'); m.iterations = smooth; m.factor = .5
    m = o.modifiers.new('so', 'SOLIDIFY'); m.thickness = t; m.offset = 0
    if sub: m = o.modifiers.new('su', 'SUBSURF'); m.levels = m.render_levels = sub
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); return o


def band(name, path, w, mat, lift=.012, thick=.012, n=40, skew=0):
    """a strip lying on the chest along [(th, z), ...], w wide"""
    P = [Vector((a, b, 0)) for a, b in path]
    def at(t):   # Catmull-Rom through the points
        k = min(len(P) - 2, int(t * (len(P) - 1))); u = t * (len(P) - 1) - k; p0, p1, p2, p3 = P[max(0, k - 1)], P[k], P[k + 1], P[min(len(P) - 1, k + 2)]
        return .5 * ((2 * p1) + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u ** 3)
    def fn(u, v):
        p = at(u); q = at(min(1, u + .01)); r = at(max(0, u - .01)); d = (on(q.x, q.y) - on(r.x, r.y)).normalized()
        Jt = (on(p.x + .01, p.y) - on(p.x - .01, p.y)) / .02; Jz = (on(p.x, p.y + .005) - on(p.x, p.y - .005)) / .01; nrm = Jt.cross(Jz).normalized(); s = d.cross(nrm); x = (v - .5) * w
        # along the surface: how far that is in angle and in height
        g = on(p.x + s.dot(Jt) / max(1e-4, Jt.length_squared) * x, p.y + s.dot(Jz) / max(1e-4, Jz.length_squared) * x); return g + nrm * (lift + thick * (1 - (2 * v - 1) ** 4))
    return grid(name, fn, n, 9, mat, sub=1)


def strip(name, pts, w, mat, lift=.012, thick=.012, n=56, shift=0):
    """a band of cloth along points in space, standing a little off the body; shift: towards the neck"""
    P = [Vector(p) for p in pts]
    def at(t):
        k = min(len(P) - 2, int(t * (len(P) - 1))); u = t * (len(P) - 1) - k; p0, p1, p2, p3 = P[max(0, k - 1)], P[k], P[k + 1], P[min(len(P) - 1, k + 2)]
        return .5 * ((2 * p1) + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u ** 3)
    flip = 1 if P[2].x > 0 else -1
    def fn(u, v):
        c = at(u); d = (at(min(1, u + .012)) - at(max(0, u - .012))).normalized(); r = Vector((c.x / .36, (c.y + .01) / .28, 0)).normalized(); r.z = .30 if c.z < 1.24 else .30 + .25 * min(1, (c.z - 1.24) / .1); nr = (r - d * r.dot(d)).normalized(); s = d.cross(nr) * flip
        g = c + s * ((v - .5) * w + shift) + nr * (lift + thick * (1 - (2 * v - 1) ** 4))
        a, b = torso_r(g.z); f = math.hypot(g.x / (a + lift), g.y / (b + lift))
        if g.z < 1.30 and f < 1: g.x /= f; g.y /= f
        return g
    return grid(name, fn, n, 9, mat, sub=1)


def crease(o, nu, nv, amp, n, seed, v0=.18, warp=.9):
    """sharper folds than the drape gives, running down the cloth"""
    me = o.data; V = np.empty(len(me.vertices) * 3, 'f4'); N = V.copy(); me.vertices.foreach_get('co', V); me.vertices.foreach_get('normal', N); V = V.reshape(nv, nu, 3); N = N.reshape(nv, nu, 3); rs = np.random.RandomState(seed)
    u = np.arange(nu) / nu * math.tau; d = np.zeros((nv, nu))
    for k in range(3):
        m = round(n * (1, 1.63, 2.4)[k]); p = rs.rand(4) * 6.28
        for j in range(nv): t = j / (nv - 1); x = m * u + p[0] + warp * np.sin(3 * u + p[1]) + .8 * t * np.sin(5 * u + p[2]); d[j] += (1, .6, .35)[k] * ((1 - np.abs(np.sin(x / 2 + 0))) ** 2.2 - .28) * (.5 + .5 * np.sin(4 * u + p[3])) ** .7 * min(1, max(0, (t - v0) / .35))
    V += N * (d * amp)[..., None]; me.vertices.foreach_set('co', V.ravel()); me.update()


def seated(robe, hem, collar, lining='#f3eee2', sash=None, wrists=((.13, -.62, .78), (-.13, -.62, .78)), cuff=.40, spread=1.08, skin_m=None, lean=0, elbows=None, seed=3, frames=64, reach=.11, cord=True):
    """robe, hem: the cloth and what it runs into; wrists: where the sitter's left and right hands are"""
    rnd = random.Random(seed); cl = cloth('robe', robe, hem, .02, .62); cu = cloth('cuffs', collar, None); wh = cloth('white', lining, None, sheen=.2); sk = skin_m or skin(); out = {}
    torso = grid('torso', lambda u, v: on(u * math.tau, .25 + v * 1.13), 72, 50, cl, close_u=True, sub=1); out['torso'] = torso
    neck = grid('neck', lambda u, v: Vector((.118 * math.sin(u * math.tau), -.02 - .112 * math.cos(u * math.tau), 1.28 + v * .3)), 32, 6, sk, close_u=True, sub=1)
    # what the cloth falls on, never seen
    hid = bpy.data.materials.new('hidden')
    col = [capsule('thigh', (sx * .12, .02, .22), (sx * .70, -.36, .17), .185, hid, .15) for sx in (1, -1)] + [capsule('shin', (.70, -.38, .14), (-.20, -.62, .11), .13, hid), capsule('shin', (-.70, -.38, .13), (.20, -.56, .10), .13, hid), ball('hips', (0, .06, .25), .40, hid, 32, (1.0, .92, .72))]
    gr = obj('ground', [(-4, -4, 0), (4, -4, 0), (4, 4, 0), (-4, 4, 0)], [(0, 1, 2, 3)], hid); col.append(gr)
    for o in col + [torso]: collide(o)
    # the skirt: a ring of cloth held at the waist
    nu, nv = (132, 32) if DRAFT else (200, 48); ph = [rnd.uniform(0, 6.28) for _ in range(6)]
    def sk_fn(u, v):
        th = u * math.tau; a, b = torso_r(WAIST); e = v ** 1.15; pleat = 1 + e * (.075 * math.sin(11 * th + ph[0]) + .06 * math.sin(17 * th + ph[1]) + .035 * math.sin(27 * th + ph[2]))
        r = spread * e * (1 + .07 * math.sin(2 * th + ph[3])) * pleat; front = 1 + .10 * max(0, math.cos(th)) * e
        return Vector(((a + .012 + r) * math.sin(th), -(b + .012 + r * front) * math.cos(th), WAIST - .16 * e + .05 * e * math.sin(9 * th + ph[4])))
    skirt = grid('skirt', sk_fn, nu, nv, cl, close_u=True); drape(skirt, {i: 1 for i in range(nu * 2)}, frames, bend=.05); crease(skirt, nu, nv, .040, 13, seed); thicken(skirt, .012); out['skirt'] = skirt
    collide(skirt, .008, 25)
    # the sleeves: a wide tube, held at the shoulder and along the top of the wrist
    hands = []
    for k, sx in enumerate((1, -1)):
        w = Vector(wrists[k]); s = Vector((sx * .285, 0, 1.13)); el = Vector(elbows[k]) if elbows else (s + w) / 2 + Vector((sx * .22, .10, -.10))
        arm = [capsule('arm', s, el, .085, hid, .075), capsule('fore', el, w, .072, hid, .055)]
        for o in arm: collide(o, .008, 30)
        def path(t):
            a = s.lerp(el, t); b = el.lerp(w, t); return a.lerp(b, t) + (el - (s + w) / 2) * .0
        mu, mv = (40, 26) if DRAFT else (60, 40)
        def sl(u, v):
            t = v * 1.0; c = path(t); d = (path(min(1, t + .02)) - path(max(0, t - .02))).normalized(); up = Vector((0, 0, 1)); up = (up - d * up.dot(d)).normalized(); side = d.cross(up)
            a = u * math.tau; wd = .145 - .04 * t; top = .125 - .035 * t; bot = .13 + cuff * t ** 1.5; x, y = math.sin(a), math.cos(a)
            return c + side * x * wd * (1 + .25 * max(0, -y) * t) + up * (y * (top if y > 0 else bot)) + d * (reach * v ** 3) + Vector((0, 0, .004 * math.sin(7 * a + 9 * t)))
        sv = grid('sleeve', sl, mu, mv, cl, close_u=True); pins = {i: 1 for i in range(mu * 3)}
        for j in range(3, mv):
            for i in range(mu):
                a = i / mu * math.tau; c = math.cos(a)
                if c > .80: pins[j * mu + i] = .9 if j > mv - 6 else max(0, (c - .8) * 2.2)
        drape(sv, pins, 46, bend=.10, self_d=.006); crease(sv, mu, mv, .016, 7, seed + k, .15, 1.6)
        # the cuff's edging, in the collar's colour
        sv.data.materials.append(cu)
        for i, p in enumerate(sv.data.polygons):
            if i // mu >= mv - 1 - round(mv * .11): p.material_index = 1
        thicken(sv, .012); collide(sv, .008, 25); out[f'sleeve{k}'] = sv
        for o in arm: bpy.data.objects.remove(o)
        hands.append((w, (w - el).normalized()))
    for o in col: bpy.data.objects.remove(o)
    # the collar: the right side under, the left side over it, each from the nape down across the chest
    def side(sx, low): return [Vector((0, .150, 1.395)), Vector((sx * .125, .095, 1.392)), Vector((sx * .172, -.035, 1.350)), Vector((sx * .165, -.150, 1.262)), Vector((sx * .105, -.255, 1.150))] + [on(sx * p, z, .0) for p, z in low]
    un, ov = side(-1, [(.16, 1.03), (.55, .92)]), side(1, [(-.14, 1.035), (-.55, .905), (-1.02, .80)])
    for ps, lf, c in ((un, .012, 5), (ov, .030, 5)): strip('collar', ps, .098, cu, lf); strip('edge', ps[:c + 1], .050, wh, lf + .010, shift=.040)
    if sash and cord:
        c = principled('cord', sash, .55, Sheen_Weight=.3); link_noise(c, 60, .5, 2, .01, (1, 1, 4))
        for dz in (0, .030): tube('belt', [on(i / 24 * math.tau, WAIST + .075 + dz, .022) for i in range(25)], .017, c)
        out['cord'] = c
    out.update(hands=hands, cloth=cl, collar=cu, white=wh, skin=sk); return out


def lay(pts, over, lift=.02):
    """drop points [(x, z), ...] on to what is in front, as seen from the front"""
    r = []
    for x, z in pts:
        h = over.ray_cast(Vector((x, -3, z)), Vector((0, 1, 0))); r.append((h[0] if h[0] else Vector((x, -.4, z))) + Vector((0, -lift, 0)))
    return r


def knot(out, x=-.03, length=.52, mat=None):
    """the cord's loops and its two tasselled ends, lying on the lap"""
    m = mat or out['cord']; over = tree_of(out['skirt'], out['torso'], out['sleeve0'], out['sleeve1']); z = WAIST + .09
    c = on(x, z, .05); ball('knot', c, .034, m, 20)
    for s, l in ((1, .13), (-1, .11)): tube('loop', [c, c + Vector((s * l * .7, -.035, .035)), c + Vector((s * l, -.03, -.015)), c + Vector((s * l * .6, -.03, -.05)), c], .013, m)
    for s, l in ((.05, length), (-.045, length * .86)):
        pts = [c] + lay([(c.x + s * (.5 + .9 * t) + .012 * math.sin(7 * t), z - l * t) for t in (.15, .35, .55, .78, 1)], over, .022); tube('end', pts, .0125, m); e = pts[-1]; d = (pts[-1] - pts[-2]).normalized()
        ball('bead', e, .024, m, 16)
        for i in range(26):
            a = i / 26 * math.tau; q = Vector((math.cos(a), 0, math.sin(a))) * .020; tube('tassel', [e + q * .5, e + d * .06 + q * 1.1, e + d * .135 + q * 1.35], .0042, m, [1, 1, .5], 4)


def hand(w, d, sk, palm=(0, 0, 1), curl=.5, side=1, scale=1.0):
    """a small hand at the end of the sleeve; d: where the forearm points; palm: where the palm looks"""
    d = Vector(d).normalized(); p = Vector(palm); p = (p - d * p.dot(d)).normalized(); s = d.cross(p) * side; S = scale; parts = []
    c = Vector(w) + d * .085 * S
    parts.append(ball('palm', (0, 0, 0), .078 * S, sk, 24, (1, .55, 1.08))); M = Matrix((s, -p, d)).transposed().to_4x4(); M.translation = c; parts[0].matrix_world = M @ Matrix.Diagonal((1, .55, 1.08, 1))
    for i, (x, l) in enumerate(((-.050, .098), (-.017, .118), (.017, .114), (.048, .088))):
        b = c + s * x * S + d * .052 * S; m1 = b + (d * (1 - .35 * curl) + p * .55 * curl) * l * .55 * S; e = m1 + (d * (1 - 1.35 * curl) + p * 1.15 * curl) * l * .5 * S; parts.append(tube('finger', [b - d * .03 * S, b, m1, e], .0245 * S, sk, [1, 1.05, .95, .78]))
    b = c - s * .058 * S - d * .012 * S; parts.append(tube('thumb', [b, b - s * .034 * S + d * .045 * S + p * .03 * S, b - s * .018 * S + d * .09 * S + p * .055 * S * (1 + curl)], .027 * S, sk, [1, 1, .8]))
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts: o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.convert(target='MESH'); bpy.ops.object.join(); o = bpy.context.object; o.name = 'hand'
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .0075; m.use_smooth_shade = True; m = o.modifiers.new('s', 'SMOOTH'); m.iterations = 6; m.factor = .5; freeze(o); o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    a = o.data.attributes.new('flush', 'FLOAT', 'POINT'); MW = o.matrix_world
    for i, v in enumerate(o.data.vertices): a.data[i].value = max(0, min(.55, ((MW @ v.co - c).dot(d) / S - .07) * 5))
    if not o.data.materials: o.data.materials.append(sk)
    return o
