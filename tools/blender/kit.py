"""Shared mesh-building helpers for every asset script.

Conventions
  * metres, Z up, and +Y is the direction of travel (it becomes -Z in three.js).
  * colours are palette names from src/render/palette.json. Each becomes a material called
    P_<name>; the game maps that name to a palette slot, so assets can be re-graded at runtime.
"""
import bpy, json, math, os, random, sys
from mathutils import Vector, Matrix, Euler

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'public', 'assets')
PALETTE = json.load(open(os.path.join(ROOT, 'src', 'render', 'palette.json')))
TAU = math.tau


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def _lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def material(name):
    key = 'P_' + name
    m = bpy.data.materials.get(key)
    if m:
        return m
    h = PALETTE[name].lstrip('#')
    rgb = [_lin(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)]
    m = bpy.data.materials.new(key)
    m.diffuse_color = (*rgb, 1)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*rgb, 1)
    bsdf.inputs['Roughness'].default_value = 0.9
    return m


def V(*a):
    return Vector(a[0]) if len(a) == 1 else Vector(a)


def rot(rx=0, ry=0, rz=0):
    return Euler((math.radians(rx), math.radians(ry), math.radians(rz)), 'XYZ').to_matrix().to_4x4()


def xf(loc=(0, 0, 0), r=(0, 0, 0), s=(1, 1, 1)):
    if isinstance(s, (int, float)):
        s = (s, s, s)
    return Matrix.Translation(V(loc)) @ rot(*r) @ Matrix.Diagonal((*s, 1))


class MB:
    """Accumulates geometry; every primitive takes a palette colour and optional bone weights."""

    def __init__(self):
        self.v, self.f, self.m, self.w = [], [], [], []

    # -- core -------------------------------------------------------------
    def add(self, verts, faces, mat, weights=None, m=None):
        base = len(self.v)
        for i, p in enumerate(verts):
            p = V(p)
            self.v.append(m @ p if m is not None else p)
            w = weights(p) if callable(weights) else weights
            self.w.append(w)
        for f in faces:
            self.f.append([base + i for i in f])
            self.m.append(mat)
        return self

    def merge(self, other, m=None, weights=None):
        base = len(self.v)
        flip = m is not None and m.determinant() < 0
        for p, w in zip(other.v, other.w):
            self.v.append(m @ p if m is not None else p.copy())
            self.w.append(weights if weights is not None else w)
        for f, mt in zip(other.f, other.m):
            idx = [base + i for i in f]
            self.f.append(idx[::-1] if flip else idx)
            self.m.append(mt)
        return self

    # -- primitives ---------------------------------------------------------
    def box(self, c, s, mat, r=(0, 0, 0), taper=1.0, weights=None, m=None):
        """Box centred on c. `taper` scales the top face (number or (x, y))."""
        tx, ty = taper if isinstance(taper, tuple) else (taper, taper)
        x, y, z = s[0] / 2, s[1] / 2, s[2] / 2
        pts = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z),
               (-x * tx, -y * ty, z), (x * tx, -y * ty, z), (x * tx, y * ty, z), (-x * tx, y * ty, z)]
        t = Matrix.Translation(V(c)) @ rot(*r)
        if m is not None:
            t = m @ t
        faces = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        return self.add([t @ V(p) for p in pts], faces, mat, weights)

    def bbox(self, a, b, mat, **k):
        """Box from its min and max corners."""
        a, b = V(a), V(b)
        return self.box((a + b) / 2, b - a, mat, **k)

    def rbox(self, c, s, mat, bevel=0.03, r=(0, 0, 0), weights=None, m=None):
        """Box with chamfered vertical edges and a chamfered rim - reads much better in ink."""
        x, y, z = s[0] / 2, s[1] / 2, s[2] / 2
        b = min(bevel, x * 0.95, y * 0.95, z * 0.95)

        def loop(ix, iy, h):
            X, Y = x - ix, y - iy
            return [(-X + b, -Y, h), (X - b, -Y, h), (X, -Y + b, h), (X, Y - b, h),
                    (X - b, Y, h), (-X + b, Y, h), (-X, Y - b, h), (-X, -Y + b, h)]
        rings = [loop(b, b, -z), loop(0, 0, -z + b), loop(0, 0, z - b), loop(b, b, z)]
        t = Matrix.Translation(V(c)) @ rot(*r)
        if m is not None:
            t = m @ t
        return self.loft([[t @ V(p) for p in ring] for ring in rings], mat, weights=weights)

    def quad(self, a, b, c, d, mat, weights=None):
        return self.add([a, b, c, d], [(0, 1, 2, 3)], mat, weights)

    def prism(self, poly, lo, hi, mat, axis='z', weights=None, m=None):
        """Extrude a CCW polygon along an axis. axis='x' takes (y, z) points, 'y' takes (x, z)."""
        n = len(poly)

        def P(p, h):
            return {'z': (p[0], p[1], h), 'x': (h, p[0], p[1]), 'y': (p[0], h, p[1])}[axis]
        vs = [P(p, lo) for p in poly] + [P(p, hi) for p in poly]
        fs = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
        fs += [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
        if axis == 'y':
            fs = [f[::-1] for f in fs]
        if m is not None:
            vs = [m @ V(p) for p in vs]
        return self.add(vs, fs, mat, weights)

    def loft(self, rings, mat, caps=(True, True), closed=True, weights=None, m=None):
        """Skin consecutive rings of equal length. `mat` may be a list, one entry per band."""
        if m is not None:
            rings = [[m @ V(p) for p in ring] for ring in rings]
        n = len(rings[0])
        base = len(self.v)
        for ri, ring in enumerate(rings):
            for p in ring:
                p = V(p)
                self.v.append(p)
                if callable(weights):
                    self.w.append(weights(p))
                elif isinstance(weights, list):
                    self.w.append(weights[ri])
                else:
                    self.w.append(weights)
        mats = mat if isinstance(mat, list) else [mat] * (len(rings) - 1)
        for r in range(len(rings) - 1):
            for i in range(n if closed else n - 1):
                j = (i + 1) % n
                self.f.append([base + r * n + i, base + r * n + j, base + (r + 1) * n + j, base + (r + 1) * n + i])
                self.m.append(mats[r])
        if closed and caps[0]:
            self.f.append([base + i for i in range(n - 1, -1, -1)])
            self.m.append(mats[0])
        if closed and caps[1]:
            self.f.append([base + (len(rings) - 1) * n + i for i in range(n)])
            self.m.append(mats[-1])
        return self

    def paint(self, rings, path, width, mat, weights=None, lift=.0012, taper=True, n=10):
        """A brush stroke lying on the surface that `rings` describe (as given to loft).

        path is a list of (u, v): u runs round a ring 0..1, v along the rings 0..len-1."""
        def way(t):
            k = t * (len(path) - 1)
            i = min(int(k), len(path) - 2)
            a, b = path[i], path[i + 1]
            return a[0] + (b[0] - a[0]) * (k - i), a[1] + (b[1] - a[1]) * (k - i)
        left, right, ws = [], [], []
        for i in range(n + 1):
            t = i / n
            u, v = way(t)
            p, nrm = on(rings, u, v)
            along = on(rings, *way(min(1, t + .02)))[0] - on(rings, *way(max(0, t - .02)))[0]
            side = nrm.cross(along).normalized() * width / 2 * (max(.04, math.sin(math.pi * t) ** .6) if taper else 1)
            left.append(p + side + nrm * lift)
            right.append(p - side + nrm * lift)
            if isinstance(weights, list):
                r = min(int(min(max(v, 0), len(rings) - 1)), len(rings) - 2)
                f, w = min(max(v, 0), len(rings) - 1) - r, {}
                for src, k in ((weights[r], 1 - f), (weights[r + 1], f)):
                    for bone, val in src.items():
                        w[bone] = w.get(bone, 0) + val * k
                ws.append(w)
            else:
                ws.append(weights(p) if callable(weights) else weights)
        base = len(self.v)
        for l, r, w in zip(left, right, ws):
            self.v += [l, r]
            self.w += [w, w]
        for i in range(n):
            a = base + i * 2
            self.f.append([a + 1, a + 3, a + 2, a])
            self.m.append(mat)
        return self

    def patch(self, rings, uvs, mat, weights=None, lift=.0012):
        """A flat shape cut out of paint and laid on that same surface: uvs run round its edge."""
        pts = [on(rings, u, v) for u, v in uvs]
        mid = on(rings, sum(u for u, _ in uvs) / len(uvs), sum(v for _, v in uvs) / len(uvs))
        vs = [mid[0] + mid[1] * lift] + [p + n * lift for p, n in pts]
        turn = sum(((vs[i] - vs[0]).cross(vs[i % len(pts) + 1] - vs[0]).dot(mid[1]) for i in range(1, len(vs))), 0.0)
        fs = [(0, i, i % len(pts) + 1) if turn > 0 else (0, i % len(pts) + 1, i) for i in range(1, len(vs))]
        return self.add(vs, fs, mat, weights)

    def cyl(self, a, b, r0, r1=None, seg=8, mat='ink', caps=(True, True), weights=None, m=None):
        r1 = r0 if r1 is None else r1
        a, b = V(a), V(b)
        rings = [circle(a, b - a, r0, seg), circle(b, b - a, r1, seg)]
        if m is not None:
            rings = [[m @ p for p in ring] for ring in rings]
        return self.loft(rings, mat, caps, weights=weights)

    def tube(self, pts, r, seg=6, mat='ink', closed=False, weights=None, m=None):
        """Sweep a circle along a polyline. `r` may be a list, one radius per point."""
        pts = [V(p) for p in pts]
        n = len(pts)
        rad = r if isinstance(r, list) else [r] * n
        rings, up = [], None
        for i, p in enumerate(pts):
            prv = pts[(i - 1) % n] if (closed or i) else p
            nxt = pts[(i + 1) % n] if (closed or i < n - 1) else p
            d = (nxt - prv).normalized()
            if up is None:
                up = V(0, 0, 1) if abs(d.z) < 0.9 else V(1, 0, 0)
            sx = up.cross(d)
            sx = sx.normalized() if sx.length > 1e-6 else V(1, 0, 0)
            up = d.cross(sx).normalized()
            rings.append([p + (sx * math.cos(TAU * k / seg) + up * math.sin(TAU * k / seg)) * rad[i] for k in range(seg)])
        if m is not None:
            rings = [[m @ p for p in ring] for ring in rings]
        if closed:
            rings.append([p.copy() for p in rings[0]])
        return self.loft(rings, mat, (not closed, not closed), weights=weights)

    def ellipsoid(self, c, r, mat, seg=12, rings=7, rm=None, weights=None):
        c = V(c)
        rr = V(r) if not isinstance(r, (int, float)) else V(r, r, r)
        out = []
        for i in range(rings + 1):
            t = math.pi * i / rings
            t = min(max(t, 0.12), math.pi - 0.12)
            ring = []
            for k in range(seg):
                p = V(math.sin(t) * math.cos(TAU * k / seg) * rr.x, math.sin(t) * math.sin(TAU * k / seg) * rr.y, -math.cos(t) * rr.z)
                ring.append(c + (rm @ p if rm is not None else p))
            out.append(ring)
        return self.loft(out, mat, weights=weights)

    def disc(self, c, n, r, mat, seg=12, weights=None):
        ring = circle(V(c), V(n), r, seg)
        return self.add(ring, [tuple(range(seg))], mat, weights)

    # -- output ---------------------------------------------------------------
    def outward(self):
        """Turn round every closed piece whose faces look inwards. The game only draws the front of a face, so a
        piece that is inside out shows the far side of its own inside, which is easy to miss and always wrong."""
        root = list(range(len(self.v)))

        def find(i):
            while root[i] != i:
                root[i] = root[root[i]]
                i = root[i]
            return i
        for f in self.f:
            for i in f[1:]:
                root[find(i)] = find(f[0])
        parts = {}
        for k, f in enumerate(self.f):
            parts.setdefault(find(f[0]), []).append(k)
        spot = [(round(p.x, 5), round(p.y, 5), round(p.z, 5)) for p in self.v]
        turned = 0
        for part in parts.values():
            edges, vol = {}, 0.0
            for k in part:
                f = self.f[k]
                for a, b in zip(f, f[1:] + f[:1]):
                    if spot[a] != spot[b]:
                        edges[spot[a], spot[b]] = edges.get((spot[a], spot[b]), 0) + 1
                for i in range(1, len(f) - 1):
                    vol += self.v[f[0]].dot(self.v[f[i]].cross(self.v[f[i + 1]]))
            if vol < 0 and all(edges.get((b, a)) == n for (a, b), n in edges.items()):
                turned += 1
                for k in part:
                    self.f[k] = self.f[k][::-1]
        return turned

    def obj(self, name, smooth=38, parent=None):
        self.f = [list(f) for f in self.f]
        self.outward()
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(p) for p in self.v], [], self.f)
        names = sorted(set(self.m))
        slot = {}
        for i, n in enumerate(names):
            me.materials.append(material(n))
            slot[n] = i
        for poly, mt in zip(me.polygons, self.m):
            poly.material_index = slot[mt]
            poly.use_smooth = smooth is not None
        me.update()
        me.validate(clean_customdata=False)
        if smooth is not None:
            me.set_sharp_from_angle(angle=math.radians(smooth))
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        if parent is not None:
            ob.parent = parent
        if any(self.w):
            groups = {}
            for i, w in enumerate(self.w):
                for bone, val in (w or {}).items():
                    if val <= 1e-4:
                        continue
                    if bone not in groups:
                        groups[bone] = ob.vertex_groups.new(name=bone)
                    groups[bone].add([i], val, 'REPLACE')
        return ob

    @property
    def tris(self):
        return sum(len(f) - 2 for f in self.f)


def circle(c, n, r, seg, phase=0.0):
    n = V(n).normalized()
    up = V(0, 0, 1) if abs(n.z) < 0.95 else V(0, 1, 0)
    sx = up.cross(n).normalized()
    sy = n.cross(sx)
    return [V(c) + (sx * math.cos(TAU * i / seg + phase) + sy * math.sin(TAU * i / seg + phase)) * r for i in range(seg)]


def on(rings, u, v):
    """Point and outward normal on a lofted surface: u runs round a ring 0..1, v along the rings 0..len-1."""
    def at(u, v):
        v = min(max(v, 0), len(rings) - 1)
        r = min(int(v), len(rings) - 2)
        out = []
        for ring in (rings[r], rings[r + 1]):
            k = (u % 1) * len(ring)
            i = int(k) % len(ring)
            out.append(V(ring[i]).lerp(V(ring[(i + 1) % len(ring)]), k - int(k)))
        return out[0].lerp(out[1], v - r)
    du, dv = at(u + .012, v) - at(u - .012, v), at(u, v + .06) - at(u, v - .06)
    return at(u, v), du.cross(dv).normalized()


def oval(c, rx, ry, seg=14, sq=2.0, tilt=0.0, wob=0.0, rng=None):
    """Horizontal superellipse ring. sq=2 is an ellipse, higher is boxier; tilt raises the front."""
    out = []
    e = 2.0 / sq
    for i in range(seg):
        a = TAU * i / seg
        ca, sa = math.cos(a), math.sin(a)
        x = math.copysign(abs(ca) ** e, ca) * rx
        y = math.copysign(abs(sa) ** e, sa) * ry
        k = 1 + (rng.uniform(-wob, wob) if rng else 0)
        out.append(V(c[0] + x * k, c[1] + y * k, c[2] + y * tilt))
    return out


FONT = None


def text(s, size, depth, mat, m, bold=.004, align='CENTER'):
    """Real glyphs as geometry. Noto Sans CJK ships with Blender under the OFL."""
    global FONT
    if FONT is None:
        base = os.path.join(bpy.utils.resource_path('LOCAL'), 'datafiles', 'fonts')
        name = next(f for f in os.listdir(base) if 'CJK' in f)
        FONT = bpy.data.fonts.load(os.path.join(base, name))
    cu = bpy.data.curves.new('t', 'FONT')
    cu.body, cu.font, cu.size, cu.extrude, cu.offset = s, FONT, size, depth, bold * size
    cu.align_x, cu.align_y, cu.resolution_u = align, 'CENTER', 1
    ob = bpy.data.objects.new('t', cu)
    bpy.context.scene.collection.objects.link(ob)
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    # font units differ between faces: scale so that `size` really is the height of a full glyph
    ys = [v.co.y for v in me.vertices]
    cjk = any(ord(ch) > 0x2E80 for ch in s)
    k = size * (.92 if cjk else .74) / max(1e-6, max(ys) - min(ys))
    mid = (max(ys) + min(ys)) / 2
    mb = MB()
    mb.add([m @ V(v.co.x * k, (v.co.y - mid) * k, v.co.z) for v in me.vertices], [tuple(p.vertices) for p in me.polygons], mat)
    bpy.data.objects.remove(ob)
    return mb


FACE_STREET = rot(90, 0, -90)      # text plane -> a wall facing -X
FACE_RIGHT = rot(90, 0, 90)        # -> a wall facing +X
FACE_BACK = rot(90, 0, 0)          # -> facing the runner (-Y)


def poster(B, m, w, h, rng, word=None):
    """Something to ignore on the way past: flat shapes in a few colours. m puts x right, y up and z out of the wall."""
    def q(x0, y0, x1, y1, z, c):
        B.add([m @ V(x0, y0, z), m @ V(x1, y0, z), m @ V(x1, y1, z), m @ V(x0, y1, z)], [(0, 1, 2, 3)], c)

    def shape(pts, z, c):
        B.add([m @ V(x, y, z) for x, y in pts], [tuple(range(len(pts)))], c)
    disc = lambda x, y, r, n=18: [(x + math.cos(TAU * i / n) * r, y + math.sin(TAU * i / n) * r) for i in range(n)]
    B.box((0, 0, .012), (w + .12, h + .12, .03), 'char', m=m)
    back, one, two, pen = rng.choice([('cream', 'busblue', 'red', 'ink'), ('busblue', 'cream', 'ochre', 'paper'), ('paper', 'red', 'slate', 'ink'), ('ochre', 'ink', 'cream', 'ink'), ('slate', 'cream', 'red', 'paper'), ('red', 'cream', 'ink', 'paper')])
    q(-w / 2, -h / 2, w / 2, h / 2, .030, back)
    kind = rng.randrange(4) if word is None else 4
    if kind == 0:                                           # flats for sale: a sun behind towers
        shape(disc(w * .16, h * .16, h * .22), .033, two)
        x = -w * .44
        while x < w * .40:
            b, t = rng.uniform(.10, .18) * w, rng.uniform(-.08, .30) * h
            q(x, -h * .30, x + b, t, .036, one)
            for k in range(3):
                q(x + b * .25, t - h * (.07 + .09 * k), x + b * .75, t - h * (.04 + .09 * k), .038, back)
            x += b * 1.12
    elif kind == 1:                                         # a face that is doing better than you
        shape(disc(0, h * .14, h * .17), .033, 'skin2')
        shape([(-h * .36, -h * .30), (h * .36, -h * .30), (h * .25, -h * .06), (h * .08, -h * .01), (-h * .08, -h * .01), (-h * .25, -h * .06)], .036, one)
        shape([(-h * .18, h * .14), (h * .18, h * .14), (h * .17, h * .28), (0, h * .36), (-h * .17, h * .28)], .038, 'ink')
    elif kind == 2:                                         # an arrow going up
        shape([(-w * .42, -h * .28), (-w * .30, -h * .28), (w * .22, h * .14), (w * .15, h * .23)], .033, one)
        shape([(w * .04, h * .33), (w * .28, -h * .01), (w * .40, h * .40)], .036, two)
    elif kind == 3:                                         # a bowl of noodles, steaming
        shape([(-h * .34, h * .02), (-h * .20, -h * .27), (h * .20, -h * .27), (h * .34, h * .02)], .033, one)
        for x in (-.15, 0, .15):
            q(x * h - .02, h * .09, x * h + .02, h * (.36 - abs(x)), .036, two)
    else:
        # as large as there is room for, and fat. Swelling the outline ties a busy character in knots: four of them side by side do not
        size = min(h * .62, w * .84 / len(word))
        for a, b in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            B.merge(text(word, size, .003, pen, m @ Matrix.Translation((a * size * .017, h * .08 + b * size * .013, .034)), bold=0))
    for i in range(2):                                      # small print
        q(-w * .42, -h * (.38 + .06 * i), w * (.42 - .3 * i * rng.random()), -h * (.355 + .06 * i), .036, pen)


def smoothstep(a, b, x):
    t = min(max((x - a) / (b - a), 0), 1)
    return t * t * (3 - 2 * t)


def empty(name, loc=(0, 0, 0), parent=None):
    e = bpy.data.objects.new(name, None)
    e.location = loc
    bpy.context.scene.collection.objects.link(e)
    if parent is not None:
        e.parent = parent
    return e


def lod(kit, ratios):
    """Adds a decimated '<name>_lo' next to each listed prop, for the distance and for shadows."""
    out = []
    for ob, tris in kit:
        r = ratios.get(ob.name)
        if not r:
            continue
        lo = ob.copy()
        lo.data = ob.data.copy()
        lo.name = ob.name + '_lo'
        bpy.context.scene.collection.objects.link(lo)
        mod = lo.modifiers.new('d', 'DECIMATE')
        mod.ratio = r
        lo.hide_render = True
        out.append((lo, int(tris * r)))
    return out


def export(path, objects=None, animations=False):
    os.makedirs(OUT, exist_ok=True)
    full = os.path.join(OUT, path)
    bpy.ops.object.select_all(action='DESELECT')
    for o in (objects or bpy.context.scene.objects):
        o.select_set(True)
    kw = dict(filepath=full, export_format='GLB', use_selection=True, export_yup=True, export_apply=not animations,
              export_texcoords=False, export_normals=True, export_materials='EXPORT', export_cameras=False,
              export_lights=False, export_animations=animations, export_extras=True, export_attributes=True)
    if animations:
        kw.update(export_animation_mode='ACTIONS', export_force_sampling=True, export_frame_step=1,
                  export_optimize_animation_size=True, export_skins=True, export_all_influences=False,
                  export_def_bones=False, export_anim_slide_to_zero=True)
    bpy.ops.export_scene.gltf(**kw)
    print('EXPORT %s  %.0f KB' % (path, os.path.getsize(full) / 1024))


# ---------------------------------------------------------------------------
# Preview: one Workbench render with ink-like outlines, so assets can be judged without the game.
# ---------------------------------------------------------------------------
def preview(path, look_from, look_at, ortho=None, lens=50, res=(1400, 800), bg=(0.62, 0.66, 0.64)):
    sc = bpy.context.scene
    cam_data = bpy.data.cameras.new('cam')
    cam = bpy.data.objects.new('cam', cam_data)
    sc.collection.objects.link(cam)
    cam.location = look_from
    cam.rotation_euler = (V(look_at) - V(look_from)).to_track_quat('-Z', 'Y').to_euler()
    if ortho:
        cam_data.type = 'ORTHO'
        cam_data.ortho_scale = ortho
    else:
        cam_data.lens = lens
    cam_data.clip_end = 2000
    sc.camera = cam
    sc.render.engine = 'BLENDER_WORKBENCH'
    sh = sc.display.shading
    sh.light = 'STUDIO'
    sh.color_type = 'MATERIAL'
    sh.show_object_outline = True
    sh.object_outline_color = (0.03, 0.03, 0.04)
    sh.show_cavity = True
    sh.cavity_type = 'BOTH'
    sh.show_shadows = True
    sh.shadow_intensity = 0.35
    sc.display.light_direction = (0.4, 0.35, 0.85)
    sc.display.render_aa = '8'
    if sc.world is None:
        sc.world = bpy.data.worlds.new('w')
    sc.world.color = bg
    sc.render.film_transparent = False
    sc.view_settings.view_transform = 'Standard'
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'PNG'
    sc.render.filepath = os.path.abspath(path)
    os.makedirs(os.path.dirname(sc.render.filepath), exist_ok=True)
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam)


def arg(name, default=None):
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    for a in argv:
        if a == '--' + name:
            return True
        if a.startswith('--' + name + '='):
            return a.split('=', 1)[1]
    return default
