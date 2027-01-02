"""The wanderers' portraits: the parts every one of them is made of. Blender (the `bpy` module) models, drapes and paints
them; nothing of this runs on the site, which only shows the finished pictures (public/portrait/<type>.webp).
Units: about half a metre. Z is up, they look towards -Y; the head is a ball of radius .5 round HEAD."""
import bpy, math, random
import numpy as np
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree

HEAD = Vector((0, -.05, 1.83)); R = .5


# ------------------------------------------------------------------ small helpers
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(7)


def rgb(h):
    """a colour as it should look on the page ('#rrggbb'), made linear for the renderer"""
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)


def obj(name, verts, faces, mat=None, smooth=True, sub=0):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    if mat: me.materials.append(mat)
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    if sub: m = o.modifiers.new('sub', 'SUBSURF'); m.levels = m.render_levels = sub
    return o


def grid(name, fn, nu, nv, mat=None, close_u=False, close_v=False, sub=0, smooth=True):
    """a sheet of cloth or skin: fn(u, v) -> point, u and v from 0 to 1"""
    V = [fn(i / (nu if close_u else nu - 1), j / (nv if close_v else nv - 1)) for j in range(nv) for i in range(nu)]
    F = [(j * nu + i, j * nu + (i + 1) % nu, ((j + 1) % nv) * nu + (i + 1) % nu, ((j + 1) % nv) * nu + i) for j in range(nv if close_v else nv - 1) for i in range(nu if close_u else nu - 1)]
    o = obj(name, V, F, mat, smooth, sub)
    uv = o.data.uv_layers.new(name='uv')
    for p in o.data.polygons:
        for li in p.loop_indices:
            vi = o.data.loops[li].vertex_index; uv.data[li].uv = ((vi % nu) / max(1, nu - 1), (vi // nu) / max(1, nv - 1))
    # the same, measured out in cloth: threads are as thick on a sleeve as on a skirt, and run on across the seam
    mid = (nv * 2 // 3) * nu; lu = sum((V[mid + i] - V[mid + i + 1]).length for i in range(nu - 1)) / max(1, nu - 1); lv = sum((V[j * nu + nu // 3] - V[(j + 1) * nu + nu // 3]).length for j in range(nv - 1)) / max(1, nv - 1); el = o.data.uv_layers.new(name='ell')
    for p in o.data.polygons:
        vs = [o.data.loops[li].vertex_index for li in p.loop_indices]; over = close_u and max(v % nu for v in vs) == nu - 1 and min(v % nu for v in vs) == 0
        for li, vi in zip(p.loop_indices, vs): el.data[li].uv = ((vi % nu + (nu if over and vi % nu == 0 else 0)) * lu, (vi // nu) * lv)
    return o


def ball(name, c, r, mat, seg=48, scale=(1, 1, 1), rot=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=r, location=c); o = bpy.context.object; o.name = name; o.scale = scale
    if rot: o.rotation_euler = rot
    o.data.materials.append(mat); bpy.ops.object.shade_smooth(); return o


def tube(name, pts, r, mat, taper=None, res=10, smooth=True, flat=1.0, tilt=0):
    """a cord, a strand, a rod: a curve with thickness; taper: radius factor for each point. flat < 1 presses it into a ribbon"""
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.resolution_u = res; cu.bevel_resolution = 4; cu.use_fill_caps = True
    if flat == 1: cu.bevel_depth = r
    else:
        c2 = bpy.data.curves.new(name + 'P', 'CURVE'); c2.dimensions = '2D'; s2 = c2.splines.new('NURBS'); n = 10; s2.points.add(n - 1); s2.use_cyclic_u = True
        for i in range(n): a = i / n * math.tau; s2.points[i].co = (math.cos(a) * r, math.sin(a) * r * flat, 0, 1)
        po = bpy.data.objects.new(name + 'P', c2); bpy.context.collection.objects.link(po); po.hide_render = True; cu.bevel_mode = 'OBJECT'; cu.bevel_object = po
    s = cu.splines.new('BEZIER' if smooth else 'POLY'); P = s.bezier_points if smooth else s.points; P.add(len(pts) - 1)
    for i, p in enumerate(pts):
        if smooth: P[i].co = p; P[i].handle_left_type = P[i].handle_right_type = 'AUTO'
        else: P[i].co = (*p, 1)
        P[i].radius = taper[i] if taper else 1; P[i].tilt = tilt
    o = bpy.data.objects.new(name, cu); bpy.context.collection.objects.link(o); cu.materials.append(mat); return o


def bristles(name, locks, mat, res=3):
    """many fine hairs or straws as one thing: [(points, radius), ...], each running to a point"""
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.resolution_u = res; cu.bevel_resolution = 1; cu.bevel_depth = 1; cu.use_fill_caps = True
    for pts, r in locks:
        s = cu.splines.new('BEZIER'); P = s.bezier_points; P.add(len(pts) - 1)
        for i, p in enumerate(pts): P[i].co = p; P[i].handle_left_type = P[i].handle_right_type = 'AUTO'; t = i / (len(pts) - 1); P[i].radius = r * (1 - t ** 2 * .92)
    o = bpy.data.objects.new(name, cu); bpy.context.collection.objects.link(o); cu.materials.append(mat); return o


def tree():
    """everything modelled so far, to rest things upon"""
    dg = bpy.context.evaluated_depsgraph_get(); V, F = [], []
    for o in bpy.context.scene.objects:
        if o.type != 'MESH' or o.get('skip'): continue
        e = o.evaluated_get(dg); me = e.to_mesh(); b = len(V); V += [e.matrix_world @ v.co for v in me.vertices]; F += [[b + i for i in p.vertices] for p in me.polygons]; e.to_mesh_clear()
    return BVHTree.FromPolygons(V, F)


def tree_of(*os):
    dg = bpy.context.evaluated_depsgraph_get(); V, F = [], []
    for o in os:
        e = o.evaluated_get(dg); me = e.to_mesh(); b = len(V); V += [e.matrix_world @ v.co for v in me.vertices]; F += [[b + i for i in p.vertices] for p in me.polygons]; e.to_mesh_clear()
    return BVHTree.FromPolygons(V, F)


def freeze(o):
    """apply modifiers (a finished drape, a subdivision)"""
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me; return o


# ------------------------------------------------------------------ materials
def principled(name, color, rough=.6, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = rgb(color) if isinstance(color, str) else color; b.inputs['Roughness'].default_value = rough
    for k, v in kw.items(): b.inputs[k.replace('_', ' ')].default_value = v
    return m


def link_noise(m, scale, strength, detail=6, distance=.02, stretch=(1, 1, 1), kind='NOISE'):
    """a little surface: threads, straw, paper"""
    nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = strength; bp.inputs['Distance'].default_value = distance
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], n.inputs['Vector']); nt.links.new(n.outputs['Fac'] if 'Fac' in n.outputs else n.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m


WEAVE = 'ramie'   # what the clothes are cut from: 'ramie' (모시: slubbed threads, crisp) or 'silk' (비단: a sheen, and blossoms woven into it)


def blossoms():
    """the figure in the silk: five-petalled flowers and small dots, in staggered rows"""
    im = bpy.data.images.get('blossoms')
    if im: return im
    n = 256; y, x = np.mgrid[0:n, 0:n] / n; a = np.zeros((n, n), 'f4')
    for cx, cy, r, turn in ((.25, .25, .135, 0), (.75, .75, .135, .6), (.75, .25, .030, None), (.25, .75, .030, None)):
        dx, dy = (x - cx + .5) % 1 - .5, (y - cy + .5) % 1 - .5; d = np.hypot(dx, dy); th = np.arctan2(dy, dx)
        if turn is None: a = np.maximum(a, np.clip((r - d) * 60, 0, 1)); continue
        edge = r * (.66 + .34 * np.abs(np.cos(2.5 * (th + turn)))); a = np.maximum(a, np.clip((edge - d) * 60, 0, 1) * np.clip((d - r * .20) * 60, 0, 1) * np.clip(.35 + np.abs(np.sin(2.5 * (th + turn))) * 0 + np.abs(np.cos(2.5 * (th + turn))) * 3, 0, 1))
    im = bpy.data.images.new('blossoms', n, n); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(np.repeat(a[..., None], 4, 2).astype('f4').ravel()); im.update(); im.pack(); return im


def cloth(name, color, hem=None, z0=0, z1=.9, weave=.25, sheen=.35, edge=None):
    """ramie or cotton. hem: the colour it runs into towards the ground, as if ink had been drawn up into it"""
    m = principled(name, color, .82, Sheen_Weight=sheen, Sheen_Roughness=.5); nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); L = nt.links.new
    tc = nt.nodes.new('ShaderNodeTexCoord'); geo = nt.nodes.new('ShaderNodeNewGeometry')
    # pigment that has settled unevenly, like a wash on paper
    n1 = nt.nodes.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 2.6; n1.inputs['Detail'].default_value = 8; n1.inputs['Roughness'].default_value = .62; L(geo.outputs['Position'], n1.inputs['Vector'])
    r1 = nt.nodes.new('ShaderNodeMapRange'); r1.inputs[1].default_value = .3; r1.inputs[2].default_value = .7; r1.inputs[3].default_value = .80; r1.inputs[4].default_value = 1.10; L(n1.outputs[0], r1.inputs[0])
    hs = nt.nodes.new('ShaderNodeHueSaturation'); L(r1.outputs[0], hs.inputs['Value'])
    if hem:
        sx = nt.nodes.new('ShaderNodeSeparateXYZ'); L(geo.outputs['Position'], sx.inputs[0]); n2 = nt.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 5; n2.inputs['Detail'].default_value = 9
        mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.6, 1.6, .35); L(geo.outputs['Position'], mp.inputs[0]); L(mp.outputs[0], n2.inputs['Vector'])
        ad = nt.nodes.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = .9; L(n2.outputs[0], ad.inputs[0]); L(sx.outputs[2], ad.inputs[2])
        mr = nt.nodes.new('ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHSTEP'; mr.inputs[1].default_value = z0 + .45; mr.inputs[2].default_value = z1 + .45; L(ad.outputs[0], mr.inputs[0])
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[6].default_value = rgb(hem); mx.inputs[7].default_value = rgb(color); L(mr.outputs[0], mx.inputs[0]); L(mx.outputs[2], hs.inputs['Color'])
    else: hs.inputs['Color'].default_value = rgb(color)
    L(hs.outputs[0], b.inputs['Base Color'])
    # the threads: warp and weft, each a little thicker here and thinner there
    uv = nt.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'ell'; silk = WEAVE == 'silk'; fine = 118 if silk else 78
    def threads(su, sv, seed):
        mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (su, sv, 1); mp.inputs['Location'].default_value = (seed, seed * 1.7, 0); n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1; n.inputs['Detail'].default_value = 1.5; L(uv.outputs[0], mp.inputs[0]); L(mp.outputs[0], n.inputs['Vector']); return n.outputs[0]
    def calc(op, x, y, z=None):
        k = nt.nodes.new('ShaderNodeMath'); k.operation = op
        for i, q in enumerate((x, y, z)):
            if q is None: continue
            if isinstance(q, (int, float)): k.inputs[i].default_value = q
            else: L(q, k.inputs[i])
        return k.outputs[0]
    th = calc('ADD', threads(fine, 2.6, 3), threads(2.2, fine, 9)); dep = .22 if silk else .62
    val = calc('MULTIPLY', r1.outputs[0], calc('MULTIPLY_ADD', th, dep, 1 - dep)); bump = th
    if silk:
        im = nt.nodes.new('ShaderNodeTexImage'); im.image = blossoms(); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (2.9, 2.9, 1); L(uv.outputs[0], mp.inputs[0]); L(mp.outputs[0], im.inputs[0]); g = nt.nodes.new('ShaderNodeSeparateColor'); L(im.outputs[0], g.inputs[0])
        val = calc('MULTIPLY', val, calc('MULTIPLY_ADD', g.outputs[0], .27, .92)); L(calc('MULTIPLY_ADD', g.outputs[0], -.16, .66), b.inputs['Roughness']); b.inputs['Sheen Weight'].default_value = .6; b.inputs['Specular IOR Level'].default_value = .5
    L(val, hs.inputs['Value'])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = weave * (.5 if silk else 1.3); bp.inputs['Distance'].default_value = .006; L(bump, bp.inputs['Height']); L(bp.outputs[0], b.inputs['Normal'])
    return m


def skin():
    """fair, warm, a little light going into it; cheeks, nose, ears and fingertips are flushed (the 'flush' attribute)"""
    m = principled('skin', '#f9dfc9', .48, Subsurface_Weight=.28, Subsurface_Scale=.06); nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Subsurface Radius'].default_value = (1, .35, .2)
    at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'flush'; mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[6].default_value = rgb('#f9dfc9'); mx.inputs[7].default_value = rgb('#ee8f7c')
    nt.links.new(at.outputs['Fac'], mx.inputs[0]); nt.links.new(mx.outputs[2], b.inputs['Base Color']); return m


def hairmat(color='#17141a', sheen='#5a5560'):
    m = principled('hair', color, .38, Anisotropic=.7, Specular_IOR_Level=.55); return link_noise(m, 34, .22, 5, .02, (1, 1, .12))


# ------------------------------------------------------------------ the head
def gauss(d, c, s): return math.exp(-((d - Vector(c).normalized()).length / s) ** 2)


def head_r(d, soft=1.0):
    """how far the skin is from the middle of the head, in the direction d"""
    x, y, z = d; r = R * (1 + .02 * z * z)
    low = max(0, -z); r *= 1 - .13 * low ** 1.6 + .02 * max(0, z)
    r *= 1 - .05 * max(0, -y) ** 3                                          # a flatter face
    r += .030 * (gauss(d, (.62, -.70, -.42), .34) + gauss(d, (-.62, -.70, -.42), .34))   # cheeks
    r += .024 * gauss(d, (0, -.72, -.80), .26)                                # chin
    r -= .012 * (gauss(d, (.36, -.9, -.02), .22) + gauss(d, (-.36, -.9, -.02), .22))
    r += .034 * gauss(d, (0, -1, -.20), .085) + .012 * gauss(d, (0, -1, -.10), .13)      # a small nose
    r += .008 * gauss(d, (0, -.9, -.46), .09)
    return r


class Face:
    """the head with what is drawn on it; `put` takes a place on the face: right (the sitter's left is +x), up"""
    def __init__(s, mat, tilt=(0, 0, 0)):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=6, radius=1, location=(0, 0, 0)); o = s.o = bpy.context.object; o.name = 'head'; me = o.data
        fl = me.attributes.new('flush', 'FLOAT', 'POINT')
        for i, v in enumerate(me.vertices):
            d = v.co.normalized(); v.co = d * head_r(d)
            fl.data[i].value = min(1, .62 * (gauss(d, (.60, -.80, -.33), .25) + gauss(d, (-.60, -.80, -.33), .25)) + .30 * gauss(d, (0, -1, -.21), .10) + .10 * gauss(d, (0, -.72, -.78), .2))
        me.materials.append(mat); bpy.ops.object.shade_smooth()
        s.parts = [o]
        for sx in (1, -1):    # ears
            e = ball('ear', (sx * .485, .02, -.10), .105, mat, 32, (.42, .72, 1.05), (0, sx * .12, sx * -.25)); i = ball('earin', (sx * .512, -.012, -.095), .066, mat, 24, (.38, .62, .95), (0, sx * .12, sx * -.35))
            for q, f in ((e, .35), (i, .85)):
                a = q.data.attributes.new('flush', 'FLOAT', 'POINT'); a.data.foreach_set('value', [f] * len(q.data.vertices)); s.parts.append(q)

    def at(s, x, z, lift=.0):
        """the point of the face x to the side and z up, as seen from the front"""
        d = Vector((x, -math.sqrt(max(.0004, .25 - x * x - z * z)) * 1.0, z)).normalized()
        for _ in range(6): r = head_r(d); q = d * r; d = Vector((x, q.y, z)).normalized()
        return d * (head_r(d) + lift)

    def stroke(s, pts, r, mat, taper, lift=.002, flat=.45):
        o = tube('stroke', [s.at(x, z, lift) for x, z in pts], r, mat, taper, 16); s.parts.append(o); return o

    def add(s, *os):
        s.parts += [o for o in os]; return os[0] if os else None

    def set(s, tilt=(0, 0, 0), at=None):
        """lift the finished head onto the shoulders"""
        M = Matrix.Translation(at or HEAD) @ (Matrix.Rotation(tilt[2], 4, 'Z') @ Matrix.Rotation(tilt[1], 4, 'Y') @ Matrix.Rotation(tilt[0], 4, 'X'))
        bpy.context.view_layer.update()
        for o in s.parts: o.matrix_world = M @ o.matrix_world
        bpy.context.view_layer.update(); return M


def features(f, ink, lip, mood='smile', brows='#1b1519'):
    """closed eyes, soft brows, a small mouth. smile | doze (far away, or nearly asleep) | laugh (telling a story)"""
    bm = ink if brows == '#1b1519' else principled('brow', brows, .6)
    for sx in (1, -1):
        if mood == 'doze': arc = [(.095, -.035), (.135, -.062), (.185, -.074), (.235, -.062), (.282, -.030)]; w = [.3, .9, 1.25, 1.25, .35]; lash = (((.262, -.046), (.040, -.014)), ((.236, -.064), (.030, -.026)))
        else: arc = [(.095, -.065), (.135, -.032), (.185, -.020), (.235, -.032), (.278, -.068)]; w = [.35, 1, 1.25, 1.2, .25]; lash = (((.266, -.056), (.030, -.012)), ((.254, -.044), (.034, .002)))
        f.stroke([(sx * x, z) for x, z in arc], .0098, ink, w)
        for (x, z), (dx, dz) in lash: f.stroke([(sx * x, z), (sx * (x + dx * .5), z + dz * .4), (sx * (x + dx), z + dz)], .0055, ink, [1, .7, .1])
        h = {'laugh': .022, 'doze': -.004}.get(mood, 0); k = {'doze': .020}.get(mood, 0)
        f.stroke([(sx * x, z + h) for x, z in ((.088, .098 + k), (.145, .128 + k * .4), (.205, .130 - k * .4), (.268, .100 - k))], .0115 if bm is ink else .016, bm, [.45, 1.15, 1, .1])
    if mood == 'laugh':
        dark = principled('mouth', '#7c2f2c', .5); tg = principled('tongue', '#e08a80', .5); W, H = .068, .082
        f.add(grid('mouth', lambda u, v: f.at((u - .5) * 2 * W * (1 - .0 * v), -.240 - H * v * math.sqrt(max(0, 1 - ((u - .5) * 2) ** 2)) + .010 * ((u - .5) * 2) ** 2, .003), 25, 9, dark)); f.add(grid('tongue', lambda u, v: f.at((u - .5) * 2 * W * .66, -.240 - H * (.58 + .40 * v) * math.sqrt(max(0, 1 - ((u - .5) * 1.5) ** 2)), .005), 17, 6, tg))
        f.stroke([(-W, -.231), (-W * .5, -.238), (0, -.240), (W * .5, -.238), (W, -.231)], .0055, ink, [.5, 1, 1, 1, .5])
    elif mood == 'doze': f.stroke([(-.034, -.262), (0, -.268), (.034, -.262)], .0062, lip, [.2, 1.1, .2])
    else: f.stroke([(-.058, -.248), (-.030, -.270), (0, -.277), (.030, -.270), (.058, -.248)], .0062, lip, [.1, .9, 1.1, .9, .1])


# ------------------------------------------------------------------ the picture
def stage(w=900, h=1080, samples=48, look=(0, 0, 1.22), dist=9.2, lens=85, up=.10, turn=0, exposure=0):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.use_denoising = True; c.max_bounces = 5; c.transparent_max_bounces = 24
    sc.render.resolution_x, sc.render.resolution_y = w, h; sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'; sc.view_settings.exposure = exposure; sc.render.threads_mode = 'AUTO'
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(cam); cam.data.lens = lens; cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 36
    t = Vector(look); a, e = turn, up; cam.location = t + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * dist; cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler(); sc.camera = cam
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; bg = next(n for n in wd.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = rgb('#dfe3e8'); bg.inputs[1].default_value = .62
    def area(name, loc, size, power, color, aim=(0, 0, 1.1)):
        l = bpy.data.lights.new(name, 'AREA'); l.size = size; l.energy = power; l.color = rgb(color)[:3]; o = bpy.data.objects.new(name, l); bpy.context.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
    area('key', (-3.0, -5.2, 3.6), 3.0, 330, '#fff0dc'); area('fill', (4.5, -4.5, 1.6), 4, 85, '#e6ecff'); area('rim', (2.6, 3.6, 4.2), 1.6, 260, '#fff6e6'); area('rim2', (-3.4, 3.0, 2.6), 1.6, 90, '#e6eeff')
    return sc


def shot(path): sc = bpy.context.scene; sc.render.filepath = path; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; bpy.ops.render.render(write_still=True)


def passes(path):
    """which way every surface looks, and how far off it is: what the ink lines are drawn from (paint.py)"""
    sc = bpy.context.scene; m = bpy.data.materials.new('pass'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); L = nt.links.new
    g = nt.nodes.new('ShaderNodeNewGeometry'); vt = nt.nodes.new('ShaderNodeVectorTransform'); vt.vector_type = 'NORMAL'; vt.convert_from = 'WORLD'; vt.convert_to = 'CAMERA'; L(g.outputs['Normal'], vt.inputs[0]); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); L(vt.outputs[0], sp.inputs[0])
    cd = nt.nodes.new('ShaderNodeCameraData'); d0 = (sc.camera.location - Vector((0, 0, 1))).length; mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value = d0 - 2; mr.inputs[2].default_value = d0 + 2; L(cd.outputs['View Distance'], mr.inputs[0])
    hf = []
    for o in (0, 1): k = nt.nodes.new('ShaderNodeMath'); k.operation = 'MULTIPLY_ADD'; k.inputs[1].default_value = k.inputs[2].default_value = .5; L(sp.outputs[o], k.inputs[0]); hf.append(k)
    c = nt.nodes.new('ShaderNodeCombineColor'); L(hf[0].outputs[0], c.inputs[0]); L(hf[1].outputs[0], c.inputs[1]); L(mr.outputs[0], c.inputs[2]); e = nt.nodes.new('ShaderNodeEmission'); L(c.outputs[0], e.inputs[0]); o = nt.nodes.new('ShaderNodeOutputMaterial'); L(e.outputs[0], o.inputs[0])
    vl = bpy.context.view_layer; vl.material_override = m; s, dn, ex = sc.cycles.samples, sc.cycles.use_denoising, sc.view_settings.exposure; sc.cycles.samples = 12; sc.cycles.use_denoising = False; sc.view_settings.view_transform = 'Raw'; sc.view_settings.exposure = 0; sc.render.image_settings.color_depth = '16'
    shot(path); sc.cycles.samples, sc.cycles.use_denoising = s, dn; sc.view_settings.view_transform = 'Standard'; sc.view_settings.exposure = ex; sc.render.image_settings.color_depth = '8'; vl.material_override = None
    im = bpy.data.images.load(path); im.colorspace_settings.name = 'Non-Color'; w, h = im.size; a = np.empty(w * h * 4, 'f4'); im.pixels.foreach_get(a); np.save(path.replace('.png', '.npy'), a.reshape(h, w, 4)[::-1].astype('f2'))


def robe_only(path):
    """white where the skirt is seen, black where anything else is: only the skirt runs out into the paper"""
    sc = bpy.context.scene; m = bpy.data.materials.new('mask'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); oi = nt.nodes.new('ShaderNodeObjectInfo'); e = nt.nodes.new('ShaderNodeEmission'); o = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(oi.outputs['Object Index'], e.inputs[0]); nt.links.new(e.outputs[0], o.inputs[0])
    for q in sc.objects: q.pass_index = int(q.name.startswith('skirt'))
    vl = bpy.context.view_layer; vl.material_override = m; s, dn, ex = sc.cycles.samples, sc.cycles.use_denoising, sc.view_settings.exposure; sc.cycles.samples = 8; sc.cycles.use_denoising = False; sc.view_settings.view_transform = 'Raw'; sc.view_settings.exposure = 0
    shot(path); sc.cycles.samples, sc.cycles.use_denoising = s, dn; sc.view_settings.view_transform = 'Standard'; sc.view_settings.exposure = ex; vl.material_override = None
