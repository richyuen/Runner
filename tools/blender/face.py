"""Her face, twice: as it is all day, and as it is with a toothbrush in it. And what goes on under the hat.
Then three more, for when she is home: with a cat standing on it, with a smile on it, and asleep.

    blender -b -P tools/blender/face.py [-- --noexport]

It is sculpted by arithmetic, washed with colour, and then drawn over in ink. Everything is set out in the front view, in
metres, x to her right and z up: depth(x, z) is how far forward the skin is there, so a line of the drawing is only a list
of points on the page and finds its own way over the nose. In the game the whole thing hangs on the head bone.

Two things go along with every point, because one flat colour per triangle cannot say them:
  _WASH  how much blush and how much shadow has run into the paper there, and how closely it is hatched. For a line it is
         how wide that is, in millimetres and below zero, so that it can be left out from where it would be too fine to draw
  _PULL  where the brush drags it to when it has hold of her cheek, or a paw when that has (in the game's axes)
"""
import bisect, json, os, struct, sys
sys.path.insert(0, os.path.dirname(__file__))
from kit import *

reset()

# half the distance between her eyes, and the heights that everything else hangs on
E, EYE, MOUTH = .0412, 1.5025, 1.4290


def table(rows):
    """A smooth curve through rows of (where, value, value ...)."""
    at = [r[0] for r in rows]
    last = len(rows) - 1

    def lean(i, c):
        a, b = max(i - 1, 0), min(i + 1, last)
        return (rows[b][c] - rows[a][c]) / (at[b] - at[a])

    def read(q):
        q = min(max(q, at[0]), at[-1])
        i = min(max(bisect.bisect_right(at, q) - 1, 0), last - 1)
        h = at[i + 1] - at[i]
        t = (q - at[i]) / h
        a, b, c, d = 2 * t ** 3 - 3 * t * t + 1, t ** 3 - 2 * t * t + t, 3 * t * t - 2 * t ** 3, t ** 3 - t * t
        out = [a * rows[i][k] + b * h * lean(i, k) + c * rows[i + 1][k] + d * h * lean(i + 1, k) for k in range(1, len(rows[0]))]
        return out if len(out) > 1 else out[0]
    return read


def hump(x, z, cx, cz, rx, rz):
    """A soft rise, the same on both sides of the face."""
    return math.exp(-((abs(x) - cx) / rx) ** 2 - ((z - cz) / rz) ** 2)


# ---------------------------------------------------------------------------
# The skull: how wide it is at each height, how far forward and how far back
# ---------------------------------------------------------------------------
SKULL = table([
    (1.3870, .0140, .0730, .0420), (1.3900, .0224, .0826, .0280), (1.3945, .0290, .0880, .0150), (1.4010, .0350, .0900, .0010),
    (1.4100, .0420, .0893, -.0150), (1.4190, .0482, .0896, -.0350), (1.4290, .0541, .0907, -.0530), (1.4410, .0598, .0917, -.0700),
    (1.4560, .0660, .0925, -.0820), (1.4710, .0710, .0930, -.0900), (1.4860, .0744, .0936, -.0950), (1.5010, .0763, .0946, -.0990),
    (1.5210, .0772, .0972, -.1010), (1.5450, .0768, .0985, -.1000), (1.5750, .0715, .0930, -.0930), (1.6000, .0610, .0790, -.0780)])
NOSE = table([(1.4385, 0, .0110), (1.4432, .0012, .0116), (1.4470, .0060, .0124), (1.4500, .0114, .0128), (1.4540, .0148, .0128), (1.4590, .0154, .0120),
              (1.4650, .0132, .0108), (1.4750, .0092, .0096), (1.4850, .0062, .0088), (1.4950, .0040, .0084), (1.5050, .0020, .0082), (1.5150, 0, .0082)])
FLAT = 2.35          # a face is flatter across than an egg

both = lambda rows: table([(-x, v) for x, v in rows[:0:-1]] + rows)


class Mouth:
    """Lips that are closed: how far they go to either side, their upper and their lower edge, and the line between them."""
    def __init__(self, half, top, low, part, hook=-.0011, cheek=.0026, soft=1e-9):
        self.half, self.top, self.low, self.part, self.hook, self.cheek = half, top, low, part, hook, cheek
        # where a lip is thinner than this it lies flatter as well, or the corners of a wide mouth fold up
        self.soft = soft

    def toward(self, o, t):
        """This mouth, some of the way to being that one."""
        h = self.half + (o.half - self.half) * t
        mix = lambda f, g: (lambda x: f(x * self.half / h) * (1 - t) + g(x * o.half / h) * t)
        return Mouth(h, mix(self.top, o.top), mix(self.low, o.low), mix(self.part, o.part), self.hook + (o.hook - self.hook) * t, self.cheek + (o.cheek - self.cheek) * t, max(self.soft, o.soft))


REST = Mouth(.0212, both([(0, .0064), (.0047, .0077), (.0108, .0055), (.0170, .0022), (.0212, -.0012)]), both([(0, -.0104), (.0064, -.0099), (.0126, -.0074), (.0180, -.0036), (.0212, -.0012)]),
             both([(0, -.0004), (.0072, .0005), (.0145, .0000), (.0212, -.0012)]))
# she had forgotten that it goes this way as well
SMILE = Mouth(.0272, both([(0, .0036), (.0052, .0050), (.0120, .0039), (.0205, .0047), (.0272, .0074)]), both([(0, -.0098), (.0072, -.0090), (.0150, -.0052), (.0222, .0012), (.0272, .0074)]),
              both([(0, -.0026), (.0085, -.0016), (.0170, .0012), (.0230, .0042), (.0272, .0074)]), .0012, .0056, .0046)
# and with a brush in it: every tooth she has
GRIN = .0300
WIDE = lambda x: max(0, 1 - (x / GRIN) ** 2) ** .6
ROOF, FLOOR, BITE = (lambda x: .0012 + .0092 * WIDE(x)), (lambda x: .0012 - .0126 * WIDE(x)), -.0004


def depth(x, z, brush=False, lips=REST):
    """How far forward her skin is, seen from the front."""
    w, front, back = SKULL(z)
    t = min(abs(x) / w, .9995)
    y = (front + back) / 2 + (front - back) / 2 * (1 - t ** FLAT) ** (1 / FLAT)
    h, wide = NOSE(z)
    s = abs(x) / wide
    r = h * math.cos(s * math.pi / 2) ** 1.25 if s < 1 else 0
    r += .0078 * hump(x, z, .0118, 1.4514, .0050, .0058)                                                        # the wings of it
    r += -.0034 * hump(x, z, .0300, 1.5120, .0170, .0070) + .0030 * hump(x, z, E, 1.5010, .0150, .0085)          # socket, and the eye in it
    r += .0022 * hump(x, z, .0330, 1.5270, .0240, .0070) + .0008 * hump(x, z, .0400, 1.4905, .0130, .0030)       # brow, and what one night does
    r += (.0062 if brush else lips.cheek) * hump(x, z, .0460, 1.4660, .0170, .0150)                             # cheek
    r += .0040 * hump(x, z, 0, 1.3990, .0140, .0080) - .0020 * hump(x, z, 0, 1.4140, .0160, .0036)               # chin
    m = z - MOUTH
    if brush:
        r += .0030 * hump(x, z, 0, MOUTH, .0300, .0150) - .0030 * hump(x, z, .0330, 1.4400, .0050, .0110)
    elif abs(x) < lips.half:
        p, top, low = lips.part(x), lips.top(x), lips.low(x)
        if m > p:
            r += .0044 * min(1, (top - p) / lips.soft) * math.sin(math.pi * min(1, (m - p) / max(1e-5, top - p))) ** .8 if m < top else 0
        else:
            r += .0050 * min(1, (p - low) / lips.soft) * math.sin(math.pi * min(1, (p - m) / max(1e-5, p - low))) ** .8 if m > low else 0
        r -= .0010 * hump(x, z, 0, 1.4410, .0032, .0040)
    return y + r * (1 - smoothstep(.84, .99, t))


def wash(x, z, brush=False):
    """What has run into the paper: warmth, shadow, and how closely the pen has gone over it."""
    t = abs(x) / SKULL(z)[0]
    warm = .62 * hump(x, z, 0, 1.4600, .0125, .0125) + .30 * hump(x, z, 0, 1.4800, .0080, .0140)
    warm += .50 * hump(x, z, .0310, 1.5135, .0130, .0070) + .34 * hump(x, z, .0420, 1.4925, .0170, .0045)
    warm += .46 * hump(x, z, .0510, 1.4690, .0165, .0130) + .20 * hump(x, z, 0, 1.3990, .0130, .0080)
    cool = .55 * smoothstep(.70, 1.0, t) + .42 * hump(x, z, .0190, 1.5130, .0065, .0110)
    cool += .38 * hump(x, z, 0, 1.4425, .0120, .0036) + .40 * hump(x, z, 0, 1.4140, .0130, .0034)
    cool += .45 * smoothstep(1.5440, 1.5600, z) + .55 * smoothstep(1.3990, 1.3885, z)
    if x < 0:           # the side of the nose away from the light
        cool += .34 * hump(x, z, .0118, 1.4800, .0050, .0260)
    ink = .9 * smoothstep(.74, 1.0, t) + .5 * hump(x, z, 0, 1.4110, .0180, .0060) + .5 * smoothstep(1.4030, 1.3900, z)
    if brush:
        cool += .40 * hump(x, z, .0360, 1.4400, .0060, .0140)
        if x > 0:       # stretched thin, it goes hollow above and below what it is stretched over
            under, over = math.exp(-((x - .044) / .024) ** 2 - ((z - 1.4090) / .0110) ** 2), math.exp(-((x - .046) / .018) ** 2 - ((z - 1.4560) / .0090) ** 2)
            cool += .62 * under + .26 * over
            ink += .9 * under + .7 * over
    return min(warm, 1), min(cool, 1), min(ink, 1)


# ---------------------------------------------------------------------------
# Paper and pen
# ---------------------------------------------------------------------------
class Sheet(MB):
    def __init__(self, brush, lips=REST, tug=None, glow=0.0):
        super().__init__()
        self.brush, self.wet, self.drag, self.rng = brush, [], [], random.Random(11)
        self.lips, self.tug, self.glow = lips, tug or (lambda p: V(0, 0, 0)), glow

    def at(self, x, z, lift=0.0):
        """A point of the drawing on her skin, or a little in front of it."""
        h, y = .0007, lambda a, b: depth(a, b, self.brush, self.lips)
        # off the page rather than off the skin where that turns up or down, or a line along the lips would trip over itself
        n = V(-(y(x + h, z) - y(x - h, z)) / (2 * h), 1, -(y(x, z + h) - y(x, z - h)) / (2 * h) * .2).normalized()
        return V(x, y(x, z), z) + n * lift

    def put(self, pts, faces, mat, wet=None, go=None):
        """Points in space. wet: their wash; go: where the brush takes them, if not along with her cheek."""
        self.add(pts, faces, mat)
        self.wet += [wet(p.x, p.z) if callable(wet) else wet or (0, 0, 0) for p in pts]
        self.drag += [self.tug(p) if go is None else go for p in pts]

    def join(self, other, go=None, wet=(0, 0, 0)):
        self.merge(other)
        self.wet += [wet] * len(other.v)
        self.drag += [go or V(0, 0, 0)] * len(other.v)

    def lay(self, page, faces, mat, lift, wet=None):
        """Points of the front view, laid on the skin."""
        pts = [self.at(x, z, l) for (x, z), l in zip(page, lift if isinstance(lift, list) else [lift] * len(page))]
        f = max(faces, key=lambda f: abs(area(page, f)))
        self.add(pts, faces if area(page, f) < 0 else [q[::-1] for q in faces], mat)
        self.wet += [wet(x, z) if callable(wet) else wet or (0, 0, 0) for x, z in page]
        self.drag += [self.tug(p) for p in pts]

    def pen(self, pts, mat='ink', lift=.0010, n=4):
        """One stroke through (x, z, how wide it is there)."""
        way = table([(i, *p) for i, p in enumerate(pts)])
        page, m = [], (len(pts) - 1) * n
        for i in range(m + 1):
            q = i / n
            x, z, w = way(q)
            a, b = way(q - .05), way(q + .05)
            d = V(b[0] - a[0], b[1] - a[1], 0).normalized() * max(w, .00004) / 2
            page += [(x - d.y, z + d.x), (x + d.y, z - d.x)]
        self.lay(page, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(m)], mat, lift, (0, 0, -1000 * max(p[2] for p in pts)))

    def band(self, x0, x1, low, high, mat, lift, nx=14, nz=2, wet=None):
        """Flat paint between two curves."""
        page = []
        for i in range(nx + 1):
            x = x0 + (x1 - x0) * i / nx
            a, b = low(x), high(x)
            page += [(x, a + (max(b, a) - a) * j / nz) for j in range(nz + 1)]
        k = nz + 1
        self.lay(page, [(i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j) for i in range(nx) for j in range(nz)], mat, lift, wet)

    def dot(self, x, z, r, mat, lift, n=9, low=None, high=None):
        """A round of paint, cut off by the lids if there are any."""
        g = lambda q: math.sqrt(max(0, r * r - (q - x) ** 2))
        if low:
            return self.band(x - r, x + r, lambda q: max(low(q), z - g(q)), lambda q: min(high(q), z + g(q)), mat, lift, 22, 5)
        self.lay([(x, z)] + [(x + r * math.cos(TAU * i / n), z + r * math.sin(TAU * i / n)) for i in range(n)], [(0, i + 1, (i + 1) % n + 1) for i in range(n)], mat, lift, (0, 0, -2000 * r))

    def finish(self, name, pull=False):
        ob = self.obj(name, smooth=180)
        for key, rows in (('_WASH', self.wet), ('_PULL', [(d.x, d.z, -d.y) for d in self.drag] if pull else None)):
            if rows:
                a = ob.data.attributes.new(key, 'FLOAT_VECTOR', 'POINT')
                a.data.foreach_set('vector', [c for r in rows for c in r])
        print('FACE %-12s tris %d verts %d' % (name, self.tris, len(self.v)))
        return ob


def area(page, f):
    return sum(page[a][0] * page[b][1] - page[b][0] * page[a][1] for a, b in zip(f, f[1:] + f[:1])) / 2


# where the brush has hold of her, and how far it goes from there: outwards, back and a little down
CORNER, HAUL = V(GRIN, 0, MOUTH + .0012), V(.074, -.012, -.004)


def tug(p):
    """It pulls the corner of her mouth out sideways, and her cheek comes along like chewing gum, all the way from eye to jaw."""
    h = p.z - CORNER.z
    k = max(0, 1 - max(0, math.sqrt(h * h + .00004) - .0120) / (.0640 if h > 0 else .0500)) ** 1.3
    k *= smoothstep(-.012, .031, p.x) * smoothstep(-.030, .045, p.y) * (1 - .72 * hump(p.x, p.z, .004, 1.4540, .0150, .0110))
    gape = .0130 * math.tanh(h / .0022) * smoothstep(.002, .030, p.x) * smoothstep(-.030, .045, p.y) * math.exp(-(h / .026) ** 2)
    return HAUL * k + V(0, 0, gape)


def press(p):
    """A small paw, with all of a small cat behind it, a little way out from the corner of her mouth."""
    x, z = p.x - .0405, p.z - 1.4420
    r = math.sqrt(x * x + z * z)
    front = smoothstep(-.035, .030, p.y)
    d = V(0, 0, 0)
    d.y = -.0155 * math.exp(-(r / .0150) ** 2) + .0062 * math.exp(-((r - .0270) / .0095) ** 2)
    # everything it does not flatten has to go somewhere: her mouth to the other side, her cheek up into her eye
    k = math.exp(-(r / .0330) ** 2)
    d.x = -.0150 * k * smoothstep(.060, .020, p.x) * smoothstep(-.030, .012, p.x)
    d.z = .0072 * math.exp(-((x + .002) / .0190) ** 2 - ((z - .0230) / .0170) ** 2) - .0030 * math.exp(-((x + .010) / .0160) ** 2 - ((z + .0220) / .0120) ** 2)
    return d * front


def skin(S):
    """The head itself, from the chin to well up under the hat, closer woven where there is more to say."""
    zs, z = [], 1.3870
    while z < 1.575:
        zs.append(z)
        z += .0017 if 1.4120 < z < 1.4580 else .0026 if 1.4880 < z < 1.5190 else .0031
    side = [.352, .415] + [.437 + .022 * i for i in range(9)] + [.660, .720, .790, .860] if S.brush else [.288 + .0635 * i for i in range(1, 10)]
    ts = [.036 * i for i in range(9)] + side + [.900, .938, .966, .987]
    ts = [-t for t in reversed(ts)] + ts[1:]
    pts = []
    for z in zs:
        w, front, back = SKULL(z)
        pts += [V(t * w, depth(t * w, z, S.brush, S.lips), z) for t in ts]
        # and round behind the ears, where only the shadow map ever looks
        mid, r = (front + back) / 2, (front - back) / 2
        pts += [V(w * math.cos(a), mid - r * math.sin(a), z) for a in (0, .5, 1.05, math.pi / 2, math.pi - 1.05, math.pi - .5, math.pi)]
    k = len(ts) + 7
    faces = [(r * k + i, (r + 1) * k + i, (r + 1) * k + (i + 1) % k, r * k + (i + 1) % k) for r in range(len(zs) - 1) for i in range(k)]
    if S.brush:         # the hole her teeth are in
        hole = [p.y > 0 and abs(p.x) < GRIN and FLOOR(p.x) < p.z - MOUTH < ROOF(p.x) for p in pts]
        faces = [f for f in faces if not any(hole[i] for i in f)]
    def wet(p):
        if p.y <= 0:
            return 0, .8, 1
        warm, cool, ink = wash(p.x, p.z, S.brush)
        return min(1, warm + S.glow * hump(p.x, p.z, .0480, 1.4700, .0190, .0140)), cool * (1 - .35 * S.glow), ink * (1 - .4 * S.glow)
    S.add(pts, faces, 'skin')
    S.add([V(0, .056, 1.3870)] + pts[:k], [(0, i + 1, (i + 1) % k + 1) for i in range(k)], 'skin')
    S.wet += [wet(p) for p in pts] + [(0, .9, 1)] * (k + 1)
    S.drag += [S.tug(p) for p in pts] + [V(0, 0, 0)] + [S.tug(p) for p in pts[:k]]
    was = len(S.v)
    S.loft([oval((0, y, z), r, r * 1.06, 24, 2.0) for z, r, y in ((1.300, .046, -.010), (1.345, .0425, -.006), (1.380, .0415, -.002), (1.420, .0430, .000))], 'skin')
    S.wet += [(.10, .30 + .55 * smoothstep(1.352, 1.388, p.z) + .25 * smoothstep(.02, .042, abs(p.x)), .8) for p in S.v[was:]]
    S.drag += [V(0, 0, 0)] * (len(S.v) - was)


def eye(S, side, up, low, iris, brow, crease, lashes=(), fan=(0, 0), folds=(), gaze=0.0, line=1.0):
    """side: 1 for her right. The curves are (outwards from the middle of the eye, upwards, width)."""
    X = lambda s: side * (E + s)
    Z = lambda h: EYE + h
    U, L = table(up), table(low)
    a, b = up[0][0], up[-1][0]
    s_of = lambda x: side * x - E
    top, bottom = (lambda x: Z(U(s_of(x)))), (lambda x: Z(L(s_of(x))))
    deep = lambda x, z: (0, min(1, .14 + .66 * smoothstep(.0075, .0005, top(x) - z) + .55 * smoothstep(.0070, .0190, abs(s_of(x)))), 0)
    S.band(X(a), X(b), bottom, top, 'paper', .0008, 20, 7, deep)
    ix, iz, r, pupil = iris
    at = X(ix) + gaze
    S.dot(at, Z(iz), r, 'iris', .0014, low=bottom, high=top)
    S.dot(at, Z(iz), r * pupil, 'ink', .0019, low=bottom, high=top)
    S.dot(at + r * .36, Z(iz) + r * .30, r * .15, 'paper', .0024, n=8)
    # the upper lid is one heavy stroke that runs on past the corner
    lid = [(s, h + w * .30, w * line) for (s, h), w in zip(up, (.0006, .0013, .0020, .0023, .0025, .0026, .0022))]
    S.pen([(X(s), Z(h), w) for s, h, w in lid + [(b + .0036, up[-1][1] + .0022, .0010), (b + .0066, up[-1][1] + .0040, .0002)]], 'ink', .0028)
    S.pen([(X(s), Z(h) - .0002, w) for (s, h), w in zip(low[1:], (.0004, .0007, .0007, .0008, .0006))], 'freckle', .0017)
    S.pen([(X(s), Z(h), w) for s, h, w in crease], 'ink', .0010)
    S.pen([(X(s), Z(h), w) for s, h, w in brow], 'hair', .0010)
    # the brow is hair, and starts ragged
    hairs = table(brow)
    for i in range(13):
        s = -.0262 + .0030 * i + S.rng.uniform(-.0006, .0006)
        h, w = hairs(s)
        up_, on_ = S.rng.uniform(-.0002, .0007), S.rng.uniform(.0050, .0085)
        S.pen([(X(s - .0014), Z(h - w * .45 - .0004), .0003), (X(s + .0016), Z(h), .0014), (X(s + on_), Z(hairs(s + on_)[0] + w * .48 + up_), .0001)], 'hair', .0012, 3)
    for s, h, ds, dh, w in lashes:
        S.pen([(X(s), Z(h), w), (X(s + ds * .6), Z(h + dh * .5), w * .7), (X(s + ds), Z(h + dh), .0001)], 'ink', .0016)
    for n, long, wide, curve, way in ((fan[0], .0052, .0008, U, 1), (fan[1], .0030, .0006, L, -1)):
        for q in range(n):
            s = a + (b - a) * (q + .9 + S.rng.uniform(-.25, .25)) / (n + .8)
            d = V(-(curve(s + .0006) - curve(s - .0006)) / .0012, 1, 0).normalized() * way + V(.4 * s / .020, 0, 0)
            d *= long * S.rng.uniform(.65, 1.2)
            S.pen([(X(s), Z(curve(s)) + .0010 * way, wide), (X(s + d.x * .55), Z(curve(s) + d.y * .62), wide * .75), (X(s + d.x), Z(curve(s) + d.y), .0001)], 'ink', .0028, 3)
    for f in folds:
        S.pen([(X(s), Z(h), w) for s, h, w in f], 'freckle', .0010)


def shut(S, side, lid, brow, crease, fan=9):
    """The same eye with nothing to look at. Its lid lies in one long curve, and the lashes lie on her cheek."""
    X = lambda s: side * (E + s)
    Z = lambda h: EYE + h
    L = table(lid)
    a, b = lid[0][0], lid[-1][0]
    S.pen([(X(s), Z(L(s)), w) for s, w in ((a - .0012, .0002), (a + .0060, .0012), (-.0020, .0020), (.0070, .0025), (.0150, .0024), (b, .0017), (b + .0040, .0002))], 'ink', .0016)
    for n, reach, w in ((fan, .0066, .0009),):
        for q in range(n):
            s = a + (b - a) * (.20 + .80 * (q + .6) / n)
            d = V(.15 + .75 * (s - a) / (b - a) - .2, -1, 0).normalized() * reach * (.6 + .5 * (s - a) / (b - a))
            S.pen([(X(s), Z(L(s)), w), (X(s + d.x * .5), Z(L(s) + d.y * .60), w * .8), (X(s + d.x * 1.15), Z(L(s) + d.y * .92), .0001)], 'ink', .0018, 3)
    S.pen([(X(s), Z(h), w) for s, h, w in crease], 'freckle', .0010)
    S.pen([(X(s), Z(h), w) for s, h, w in brow], 'hair', .0010)
    hairs = table(brow)
    for i in range(13):
        s = -.0262 + .0030 * i + S.rng.uniform(-.0006, .0006)
        h, w = hairs(s)
        on_ = S.rng.uniform(.0050, .0085)
        S.pen([(X(s - .0014), Z(h - w * .45 - .0004), .0003), (X(s + .0016), Z(h), .0014), (X(s + on_), Z(hairs(s + on_)[0] + w * .48 + S.rng.uniform(-.0002, .0007)), .0001)], 'hair', .0012, 3)


def nose(S):
    wing, hole = (.55, 1.5) if S.brush else (1, 1)
    for side in (1, -1):
        S.pen([(side * x, z, w * wing) for x, z, w in ((.0150, 1.4576, .0002), (.0171, 1.4540, .0006), (.0174, 1.4502, .0009)) + (((.0168, 1.4482, .0002),) if S.brush else ((.0153, 1.4471, .0008), (.0122, 1.4477, .0002)))], 'ink', .0012)
        S.pen([(side * x, z, w * hole) for x, z, w in ((.0024, 1.4473, .0003), (.0050, 1.4487, .0021), (.0084, 1.4486, .0021), (.0110, 1.4475, .0004))], 'ink', .0011)
    S.pen([(-.0034, 1.4467, .0002), (0, 1.4455, .0009), (.0034, 1.4467, .0002)], 'freckle', .0011)


def rest(S):
    """Lips, one on the other."""
    M = lambda f: (lambda x: MOUTH + f(x))
    m = S.lips
    h, q = m.half, m.half / .0212
    S.band(-h, h, M(lambda x: m.part(x) - .0002), M(m.top), 'lip', .0013, 24, 4, lambda x, z: (0, .58, .3))
    S.band(-h, h, M(m.low), M(lambda x: m.part(x) + .0002), 'lip', .0013, 24, 4, lambda x, z: (.30 * smoothstep(.020 * q, .004, abs(x)), .34 * smoothstep(.004, .020 * q, abs(x)), 0))
    # what is between them is one stroke from corner to corner
    S.pen([(x * q, MOUTH + m.part(x * q) + (m.hook if abs(x) > .0212 else 0), w) for x, w in ((-.0234, .0001), (-.0204, .0010), (-.0150, .0008), (-.0090, .0014), (-.0040, .0022), (.0010, .0018), (.0052, .0022), (.0100, .0013), (.0154, .0008), (.0204, .0010), (.0234, .0001))], 'ink', .0021, 5)
    S.pen([(-.0085, MOUTH - .0134, .0002), (0, MOUTH - .0144, .0010), (.0085, MOUTH - .0134, .0002)], 'freckle', .0010)
    # a dimple at either end of it
    w = smoothstep(.0005, .0012, m.hook) * .0011
    if w > 0:
        for side in (1, -1):
            S.pen([(side * (h + .0012), MOUTH + .0128, .0001), (side * (h + .0038), MOUTH + .0088, w), (side * (h + .0034), MOUTH + .0036, .0001)], 'ink', .0011)


def arch(x):
    """Where her skin would be if there were no mouth in it."""
    w, front, back = SKULL(MOUTH)
    return (front + back) / 2 + (front - back) / 2 * (1 - min(abs(x) / w, .99) ** FLAT) ** (1 / FLAT)


def grit(S):
    """Teeth. Her mouth goes with the brush, and they stay where they are."""
    M = lambda f: (lambda x: MOUTH + f(x))
    nx, nz = 24, 12
    S.put([V(x, arch(x) - .0085 - .0050 * smoothstep(.016, .030, -x) - .0120 * smoothstep(.002, .022, x), MOUTH + z) for x in (-.034 + .068 * i / nx for i in range(nx + 1)) for z in (-.0165 + .0325 * j / nz for j in range(nz + 1))],
          [(i * (nz + 1) + j, i * (nz + 1) + j + 1, (i + 1) * (nz + 1) + j + 1, (i + 1) * (nz + 1) + j) for i in range(nx) for j in range(nz)], 'slate',
          lambda x, z: (0, 1.15 - 1.15 * smoothstep(.004, .034, x), 0))
    for z0, z1, edge in ((BITE + .0003, .0122, (0, .0104, .0200, .0288)), (-.0126, BITE - .0003, (0, .0082, .0168, .0248, .0308))):
        for side in (1, -1):
            for a, b in zip(edge, edge[1:]):
                mid, half, n = side * (a + b) / 2, (b - a) / 2 - .00010, 8
                pts = []
                for i in range(n + 1):
                    for j in range(n + 1):
                        u, v = 2 * i / n - 1, 2 * j / n - 1
                        x, z = mid + half * u * (1 - .26 * abs(v) ** 3), (z0 + z1) / 2 + (z1 - z0) / 2 * v * (1 - .24 * abs(u) ** 3)
                        pts.append(V(x, arch(x) - .0055 - .0050 * smoothstep(.016, .030, -x) + .0034 * (1 - u ** 4) * (1 - v ** 4), MOUTH + z))
                S.put(pts, [(i * (n + 1) + j, i * (n + 1) + j + 1, (i + 1) * (n + 1) + j + 1, (i + 1) * (n + 1) + j) for i in range(n) for j in range(n)], 'paper',
                      lambda x, z: (0, min(1, .08 + .50 * smoothstep(.50, 1.0, abs(x - mid) / half) + .50 * smoothstep(.006, .028, x) + .30 * smoothstep(.012, .030, -x)), 0), V(0, 0, 0))
    rim = lambda x: max(.36 * smoothstep(GRIN + .0034, GRIN, abs(x)), 1 - (x / (GRIN + .0014)) ** 4)
    S.band(-GRIN - .0034, GRIN + .0034, M(lambda x: ROOF(x) - .0005), M(lambda x: ROOF(x) + .0044 * rim(x)), 'lip', .0010, 40, 2, (0, .40, .2))
    S.band(-GRIN - .0034, GRIN + .0034, M(lambda x: FLOOR(x) - .0052 * rim(x)), M(lambda x: FLOOR(x) + .0005), 'lip', .0010, 40, 2, (0, .10, 0))
    S.pen([(-.0270, MOUTH + .0014, .0004), (-.0302, MOUTH + .0010, .0018), (-.0336, MOUTH - .0002, .0001)], 'ink', .0018)
    for side in (1, -1):         # what it pushes out of the way
        S.pen([(side * x, z, w) for x, z, w in ((.0182, 1.4560, .0003), (.0262, 1.4500, .0011), (.0334, 1.4400, .0013), (.0366, 1.4290, .0010), (.0362, 1.4190, .0002))], 'ink', .0010)
    S.pen([(-x, z, w) for x, z, w in ((.0385, 1.4400, .0002), (.0415, 1.4320, .0008), (.0418, 1.4230, .0002))], 'ink', .0010)
    S.pen([(-.0100, MOUTH - .0205, .0002), (0, MOUTH - .0216, .0010), (.0100, MOUTH - .0205, .0002)], 'freckle', .0008)
    # and what it stretches: every line there is runs to the brush
    for n, low, high, near, far in ((14, 45, 152, (.0090, .0150), (.028, .046)), (16, 60, 150, (.0170, .0300), (.034, .058)), (12, -150, -40, (.0110, .0160), (.024, .036)), (9, -140, -60, (.0170, .0240), (.030, .042))):
        for i in range(n):
            a = math.radians(low + (high - low) * (i + S.rng.random()) / n)
            r0, r1 = S.rng.uniform(*near), S.rng.uniform(*far)
            way = [(CORNER.x + math.cos(a + bend) * r, CORNER.z + math.sin(a + bend) * r) for r, bend in ((r0, 0), ((r0 + r1) / 2, .06), (r1, .16))]
            if any(z > EYE - .0150 or z < 1.3930 or x < .004 or x > SKULL(z)[0] * .93 or x < .021 and 1.4420 < z < 1.4640 for x, z in way):
                continue
            w = S.rng.uniform(.0003, .0007)
            S.pen([(*way[0], .0001), (*way[1], w), (*way[2], .0001)], S.rng.choice(('ink', 'freckle')), .0010)


def tool(S):
    """A toothbrush, somewhat larger than life. Wherever the corner of her mouth goes, it got there first."""
    droop = math.radians(-17)
    a = V(math.cos(droop), .16, math.sin(droop)).normalized()         # along the handle, away from her
    f = (V(0, 1, 0) - a * a.y).normalized()                           # its back, which is the side we get to see
    u = a.cross(f)
    at = lambda s, h, d: V(CORNER.x + .0060, arch(GRIN) + .0085, CORNER.z) + a * s + u * h + f * d
    sq = lambda c, e: math.copysign(abs(c) ** e, c)
    edge = [(sq(math.cos(TAU * i / 32), .52), sq(math.sin(TAU * i / 32), .62)) for i in range(32)]
    T = MB()
    T.loft([[at(.0270 * k * x, .0142 * q * z, d) for x, z in edge] for k, q, d in ((.89, .82, .0052), (1, 1, .0032), (1, 1, -.0030), (.94, .90, -.0046))], 'cream')
    T.loft([[at(s, h * math.sin(TAU * i / 12), d * math.cos(TAU * i / 12)) for i in range(12)] for s, h, d in (
        (.0200, .0088, .0036), (.0310, .0070, .0034), (.0450, .0052, .0036), (.0700, .0058, .0044), (.1200, .0076, .0052), (.2200, .0086, .0056), (.3400, .0082, .0052))], 'cream')
    # one line round its back, drawn in two goes
    for q0, q1 in ((.06, .47), (.53, .98)):
        rim = [(at(.0232 * sq(math.cos(q), .52), .0108 * sq(math.sin(q), .62), .0054), V(0, 0, 0)) for q in (TAU * (q0 + (q1 - q0) * i / 24) for i in range(25))]
        mid = at(0, 0, .0054)
        T.add([p + (p - mid).normalized() * w for (p, _), i in zip(rim, range(25)) for w in (0, .0007 * math.sin(math.pi * (i + .5) / 25) ** .5)], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(24)], 'char')
    for row in range(3):
        for i in range(44):
            q = TAU * (i + S.rng.uniform(0, 1)) / 44
            x, z = sq(math.cos(q), .52) * .0255, sq(math.sin(q), .62) * .0132
            if x > .0200 and abs(z) < .0100:
                continue
            d = V(math.cos(q) * .55 - .15 + S.rng.uniform(-.25, .25), math.sin(q), 0).normalized()
            long = S.rng.uniform(.0050, .0085) + (.0060 if z > 0 else .0015)
            c, tip = (x, z), (x + d.x * long, z + d.y * long)
            n = V(-d.y, d.x, 0) * S.rng.uniform(.0009, .0016)
            T.add([at(c[0] - n.x, c[1] - n.y, -.0030 - .001 * row), at(c[0] + n.x, c[1] + n.y, -.0030 - .001 * row), at(*tip, -.0060 - .001 * row)], [(0, 1, 2)], 'ink')
    # and those on the inside are most of what there is to see in her mouth
    for row in range(3):
        for i in range(17):
            q = (i + S.rng.uniform(.05, .95)) / 17 * 2 - 1
            x, z = -.0262 * (1 - .28 * abs(q) ** 4), .0128 * q
            d = V(-1, q * .42 + S.rng.uniform(-.16, .16), 0).normalized()
            long, n = S.rng.uniform(.0070, .0165) * (1 - .30 * abs(q)), V(-d.y, d.x, 0) * S.rng.uniform(.0007, .0013)
            T.add([at(x + .003 - n.x, z - n.y, -.0030 - .001 * row), at(x + .003 + n.x, z + n.y, -.0030 - .001 * row), at(x + d.x * long, z + d.y * long, -.0050 - .001 * row)], [(0, 1, 2)], 'ink')
    # flat pieces have to face us
    T.f = [q if len(q) > 3 and T.m[i] != 'char' or (T.v[q[1]] - T.v[q[0]]).cross(T.v[q[2]] - T.v[q[0]]).dot(f) > 0 else q[::-1] for i, q in enumerate(T.f)]
    S.join(T, HAUL)


def spots(S):
    """She has been outdoors for all of it."""
    n = 0
    while n < 52:
        x, z = S.rng.gauss(0, .030), 1.4755 + S.rng.gauss(0, .0085)
        if abs(x) > .056 or z > EYE - .0110 and abs(x) > .016 or S.rng.random() > (1 if abs(x) < .013 else .75) or z < 1.4580:
            continue
        S.dot(x, z, .00034 + .00052 * S.rng.random() ** 2, 'freckle', .0010, n=6)
        n += 1


HAIRLINE = table([(0, 1.5730), (.0150, 1.5695), (.0295, 1.5600), (.0440, 1.5455), (.0568, 1.5260), (.0660, 1.5030), (.0708, 1.4770), (.0726, 1.4480)])


def wisps(S, wild):
    """What the hat does not hold down: a curtain on either side of the parting, and all that has come loose from it."""
    for side in (1, -1):
        S.band(0, side * .0726, lambda x: HAIRLINE(abs(x)), lambda x: max(HAIRLINE(abs(x)), 1.5960 - 9 * x * x), 'hair', .0040, 24, 3, (0, 0, 1))
        for i in range(8):
            x0 = .013 + .044 * (i + S.rng.random()) / 8
            x1 = min(x0 + S.rng.uniform(.012, .026), .0720)
            fall = S.rng.uniform(.004, .017)
            S.pen([(side * x, HAIRLINE(x) + d, w) for x, d, w in ((x0, .0030, .0012), (x0 + (x1 - x0) * .4, -.0012, S.rng.uniform(.0007, .0016)), (x0 + (x1 - x0) * .75, -fall * .45, .0008), (x1, -fall, .0001))], 'hair', .0044)
    lift = lambda n, a, b: [a + (b - a) * (i // 2) / (n // 2) for i in range(n)]
    for pts in (((.0046, 1.5760, .0060), (.0028, 1.5490, .0056), (-.0002, 1.5270, .0034), (-.0036, 1.5080, .0001)),
                ((-.0022, 1.5760, .0046), (-.0030, 1.5450, .0038), (-.0020, 1.5240, .0018), (.0010, 1.5105, .0001)),
                ((.0092, 1.5760, .0036), (.0080, 1.5480, .0030), (.0060, 1.5290, .0014), (.0050, 1.5160, .0001)),
                ((-.0058, 1.5760, .0020), (-.0080, 1.5480, .0016), (-.0086, 1.5270, .0001)),
                ((.0660, 1.5000, .0030), (.0692, 1.4860, .0024), (.0650, 1.4640, .0011), (.0570, 1.4430, .0001)),
                ((-.0660, 1.5000, .0030), (-.0690, 1.4820, .0024), (-.0636, 1.4560, .0012), (-.0530, 1.4320, .0001))):
        S.pen(pts, 'hair', lift((len(pts) - 1) * 4 * 2 + 2, .0060, .0034))
    for _ in range(wild):
        side = S.rng.choice((1, -1))
        a, b = S.rng.uniform(.004, .050), S.rng.uniform(.018, .062)
        drop = S.rng.uniform(.030, .080)
        S.pen([(side * a, 1.5760, .0012), (side * (a * .6 + b * .4 + .004), 1.5760 - drop * .5, .0010), (side * b, 1.5760 - drop, .0001)], 'hair', .0044)


def bare():
    """Before the hat goes on: her hair in one piece, up from the hairline and over, and some of it anywhere it likes."""
    S = Sheet(False)
    top, n, m = V(0, -.020, 1.6370), 72, 11
    pts = []
    for i in range(n):
        a = TAU * i / n
        q = min(a, TAU - a)                 # 0 is the middle of her forehead
        d = V(math.sin(a), math.cos(a), 0)
        x = math.copysign(min(.058, .058 * q / .63), d.x)
        z = HAIRLINE(abs(x))
        k = smoothstep(.60, 1.12, q)
        foot = V(x, depth(x, z) + .0048, z).lerp(V(d.x * .1155, -.018 + d.y * .1140, 1.4980), k)
        up, over = foot + V(0, 0, .044 + .020 * k) + d * .0085, top + V(d.x * .098, d.y * .098, .0010)
        for j in range(m + 1):
            t = j / m * .998
            pts.append(foot * (1 - t) ** 3 + up * (3 * t * (1 - t) ** 2) + over * (3 * t * t * (1 - t)) + top * t ** 3)
    S.put(pts, [(i * (m + 1) + j, i * (m + 1) + j + 1, (i + 1) % n * (m + 1) + j + 1, (i + 1) % n * (m + 1) + j) for i in range(n) for j in range(m)], 'hair', lambda x, z: (0, 0, 1 - smoothstep(1.6250, 1.6350, z)), V(0, 0, 0))
    T = MB()
    for i in range(20):
        side = 1 if i % 2 else -1
        z = S.rng.uniform(1.460, 1.605)
        r = .104 if z < 1.565 else .090
        out, up, y = S.rng.uniform(.030, .080), S.rng.uniform(-.060, .030), S.rng.uniform(-.035, .025)
        sag = S.rng.uniform(.004, .014)
        way = table([(0, side * (r - .014), z, .0034), (1, side * (r + out * .30), z + up * .10 + sag, .0022), (2, side * (r + out * .68), z + up * .45 + sag * .9, .0012), (3, side * (r + out), z + up, .0001)])
        strand = []
        for k in range(13):
            x, h, w = way(k / 4)
            c, e = way(k / 4 - .05), way(k / 4 + .05)
            f = V(-(e[1] - c[1]), 0, e[0] - c[0]).normalized() * w / 2
            strand += [V(x, y, h) + f * side, V(x, y, h) - f * side]
        T.add(strand, [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2)[::-side] for k in range(12)], 'hair')
    S.join(T)
    return S.finish('bare')


TIRED = dict(up=[(-.0190, -.0036), (-.0150, .0002), (-.0080, .0034), (.0000, .0044), (.0080, .0044), (.0150, .0033), (.0200, .0016)], line=.9,
             low=[(-.0190, -.0036), (-.0130, -.0051), (-.0040, -.0062), (.0050, -.0058), (.0130, -.0033), (.0200, .0016)],
             iris=(.0002, .0013, .0080, .52),
             brow=[(-.0268, .0226, .0004), (-.0215, .0236, .0044), (-.0130, .0250, .0068), (-.0010, .0264, .0066), (.0110, .0264, .0050), (.0200, .0236, .0028), (.0270, .0190, .0002)],
             crease=[(-.0010, .0102, .0001), (.0070, .0101, .0007), (.0145, .0082, .0008), (.0215, .0054, .0001)],
             lashes=[(.0168, .0050, .0032, .0024, .0009)])
AWAKE = dict(up=[(-.0196, -.0030), (-.0160, .0050), (-.0080, .0112), (.0010, .0130), (.0100, .0116), (.0168, .0070), (.0212, .0012)],
             low=[(-.0196, -.0030), (-.0142, -.0078), (-.0046, -.0106), (.0056, -.0102), (.0148, -.0064), (.0212, .0012)],
             iris=(.0000, .0030, .0098, .56),
             brow=[(-.0270, .0290, .0010), (-.0232, .0312, .0060), (-.0130, .0344, .0074), (.0000, .0362, .0068), (.0120, .0350, .0052), (.0210, .0300, .0030), (.0276, .0240, .0003)],
             crease=[(-.0120, .0150, .0002), (-.0050, .0182, .0007), (.0050, .0190, .0009), (.0140, .0162, .0008), (.0215, .0100, .0002)],
             fan=(17, 11), gaze=.0046, line=.8,
             folds=[[(-.0140, -.0118, .0001), (-.0030, -.0152, .0008), (.0110, -.0132, .0001)], [(-.0070, -.0172, .0001), (.0040, -.0188, .0006), (.0160, -.0158, .0001)]])


# what there is to come home to. She looks at it, and it is on her right
FOND = dict(up=[(-.0192, -.0034), (-.0156, .0018), (-.0080, .0062), (.0004, .0078), (.0088, .0073), (.0160, .0047), (.0206, .0014)],
            low=[(-.0192, -.0034), (-.0134, -.0044), (-.0044, -.0041), (.0052, -.0032), (.0136, -.0010), (.0206, .0014)],
            iris=(.0000, .0022, .0092, .58), gaze=.0034, line=.9,
            brow=[(-.0262, .0306, .0004), (-.0210, .0316, .0038), (-.0130, .0328, .0056), (-.0010, .0334, .0055), (.0110, .0316, .0044), (.0200, .0268, .0025), (.0270, .0202, .0002)],
            crease=[(-.0110, .0112, .0002), (-.0020, .0130, .0007), (.0070, .0127, .0008), (.0150, .0101, .0008), (.0215, .0063, .0001)],
            lashes=[(.0168, .0068, .0034, .0028, .0009), (.0120, .0082, .0022, .0032, .0008)],
            folds=[[(-.0110, -.0092, .0001), (.0010, -.0110, .0007), (.0135, -.0076, .0001)]])
GONE = dict(lid=[(-.0188, -.0034), (-.0110, -.0060), (-.0010, -.0074), (.0090, -.0066), (.0200, -.0022)],
            brow=[(-.0268, .0240, .0004), (-.0215, .0254, .0043), (-.0130, .0272, .0066), (-.0010, .0288, .0064), (.0110, .0284, .0049), (.0200, .0250, .0028), (.0270, .0198, .0002)],
            crease=[(-.0120, .0058, .0001), (.0000, .0080, .0006), (.0110, .0066, .0006), (.0190, .0030, .0001)])


def head(name, look, brush, lips=REST, pull=None, glow=0.0):
    S = Sheet(brush, lips, pull, glow)
    skin(S)
    for side in (1, -1):
        (shut if 'lid' in look else eye)(S, side, **look)
    nose(S)
    (grit if brush else rest)(S)
    spots(S)
    wisps(S, 12 if brush else 0)
    if brush:
        tool(S)
    return S.finish(name, bool(pull))


def round_off(path):
    """Every number to no more than can be seen: the zeros that are left pack to next to nothing on their way to a phone."""
    import numpy as np
    raw = bytearray(open(path, 'rb').read())
    n = struct.unpack_from('<I', raw, 12)[0]
    g = json.loads(raw[20:20 + n])
    for mesh in g['meshes']:
        for p in mesh['primitives']:
            for key, bits in (('POSITION', 16), ('NORMAL', 7), ('_WASH', 6), ('_PULL', 13)):
                if key in p['attributes']:
                    a = g['accessors'][p['attributes'][key]]
                    v = g['bufferViews'][a['bufferView']]
                    assert a['componentType'] == 5126 and a['type'] == 'VEC3' and not v.get('byteStride')
                    x = np.frombuffer(raw, '<f4', a['count'] * 3, 28 + n + v.get('byteOffset', 0) + a.get('byteOffset', 0))
                    x[:] = np.round(x * 2 ** bits) / 2 ** bits + 0
    open(path, 'wb').write(raw)


faces = [head('face', TIRED, False), head('face_brush', AWAKE, True, pull=tug), bare()]
# she can go to work without these, so they come in an envelope of their own
home = [head('face_press', TIRED, False, pull=press), head('face_smile', FOND, False, SMILE, press, .8), head('face_sleep', GONE, False, REST.toward(SMILE, .45), glow=.5)]
if not arg('noexport'):
    for path, some in (('face.glb', faces), ('home.glb', home)):
        export(path, some)
        round_off(os.path.join(OUT, path))

out = arg('preview')
if out:
    # the three of them side by side, and below them what a paw does
    for row in (0, 1):
        for i, o in enumerate(home):
            for p in faces + home:
                p.hide_render = p is not o
            if row:
                if '_PULL' not in o.data.attributes:
                    continue
                for v, d in zip(o.data.vertices, o.data.attributes['_PULL'].data):
                    v.co += V(d.vector[0], -d.vector[2], d.vector[1])
            preview(os.path.join(out, 'face_%d%d.png' % (row, i)), (.10, .62, 1.50), (0, .03, 1.482), lens=100, res=(520, 560))
