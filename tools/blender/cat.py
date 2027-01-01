"""The cat. It is soft all the way through: everything it is made of is threaded onto a line, and every so often along that
line there is a bone. Where the lines run is up to src/actors/Cat.ts, which thinks it over again for every picture.

It stands with its head towards -X, and +Y is to its right. A bone is called after its line and how far along it sits, in
hundredths of the way from one joint to the next: foreL_150 is half way between elbow and wrist. Y runs along the line, X is
to the right, and Z is what is left: up for a back, forwards for a leg.
"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from kit import *

reset()
GINGER, TABBY, WHITE = 'ginger', 'tabby', 'paper'
RIGHT, AHEAD, UP = V(0, 1, 0), V(-1, 0, 0), V(0, 0, 1)
BONES = {}


def bone(name, at, along, up):
    BONES[name] = (V(at), V(along).normalized(), V(up).normalized())
    return name


def line(pts, t):
    """A point on a smooth line through all of pts, and which way it is going there. (Cat.ts has the same one.)"""
    n = len(pts) - 1
    i = min(int(t), n - 1)
    u = t - i
    b, c = V(pts[i]), V(pts[i + 1])
    a = V(pts[i - 1]) if i else b * 2 - c
    d = V(pts[i + 2]) if i + 2 <= n else c * 2 - b
    e, f = a * 2 - b * 5 + c * 4 - d, b * 3 - a - c * 3 + d
    return (b * 2 + (c - a) * u + e * u * u + f * u ** 3) / 2, ((c - a) + e * 2 * u + f * 3 * u * u).normalized()


def between(table, i, f):
    """The numbers of a table, run through smoothly."""
    a, b, c, d = (table[min(max(i + k, 0), len(table) - 1)] for k in (-1, 0, 1, 2))
    return [q + (r - p) * f / 2 + (2 * p - 5 * q + 4 * r - s) * f * f / 2 + (3 * q - p - 3 * r + s) * f ** 3 / 2 for p, q, r, s in zip(a, b, c, d)]


class Thread:
    """Rings on a line. table: (how far along, half as thick as it is high, half as wide) for every bone."""

    def __init__(self, name, pts, table, seg=12, fine=3):
        self.rings, self.hold, self.ts, self.lay = [], [], [], []
        names = []
        for t, _, _ in table:
            p, y = line(pts, t)
            x = (RIGHT - y * RIGHT.dot(y)).normalized()
            names.append(bone('%s_%03d' % (name, round(t * 100)), p, y, x.cross(y)))
        for i in range(len(table)):
            for k in range(fine if i < len(table) - 1 else 1):
                f = k / fine
                _, h, w = between(table, i, f)
                t = table[i][0] + ((table[i + 1][0] - table[i][0]) * f if k else 0)
                p, y = line(pts, t)
                x = (RIGHT - y * RIGHT.dot(y)).normalized()
                z = x.cross(y)
                # the way round that has a quarter of it at the top, and its outside on the outside
                self.rings.append([p + z * math.sin(TAU * q / seg) * h - x * math.cos(TAU * q / seg) * w for q in range(seg)])
                self.lay.append((p, x, z, h, w))
                self.hold.append({names[i]: 1 - f, names[i + 1]: f} if k else {names[i]: 1})
                self.ts.append(t)

    def row(self, t):
        """Which row is at t, or the nearest there is."""
        return min(range(len(self.ts)), key=lambda i: abs(self.ts[i] - t))

    def skin(self, B, mat, sock=None, tooth=.0035):
        """mat all over, and white from `sock` onwards. Fur does not end in a straight line."""
        mats = [mat] * (len(self.rings) - 1)
        if sock is not None:
            r = self.row(sock)
            mats = [mat] * r + [WHITE] * (len(self.rings) - 1 - r)
            on_ = (self.rings[r + 1][0] - self.rings[r - 1][0]).normalized()
            self.rings[r] = [p + on_ * tooth * (1 if k % 2 else -1) for k, p in enumerate(self.rings[r])]
        B.loft(self.rings, mats, weights=self.hold)
        return self

    def spot(self, r, u):
        """Where u is on row r: 0..1 round it, .25 at the top."""
        c, x, z, h, w = self.lay[r]
        return c + z * math.sin(TAU * u) * h - x * math.cos(TAU * u) * w

    def belly(self, B, much, tooth=.012, n=8, m=20):
        """Ginger, and white underneath. much(t): how much of the way round, 0..1."""
        rng = random.Random(4)
        vs, hold, k = [], [], n + m
        for r, t in enumerate(self.ts):
            w = much(t)
            a, b = .75 - max(.003, w / 2), .75 + max(.003, w / 2)
            us = [a + (b - a) * j / n for j in range(n)] + [b + (a + 1 - b) * j / m for j in range(m)]
            # fur does not end in a straight line here either
            for j in (0, n):
                us[j] += (tooth if (r + j // n) % 2 else -tooth) * rng.uniform(.5, 1.2) * min(1, w * 6)
            vs += [self.spot(r, u) for u in us]
            hold += [self.hold[r]] * k
        base, last = len(B.v), (len(self.ts) - 1) * k
        B.v += vs
        B.w += hold
        for r in range(len(self.ts) - 1):
            for j in range(k):
                B.f.append([base + r * k + j, base + (r + 1) * k + j, base + (r + 1) * k + (j + 1) % k, base + r * k + (j + 1) % k])
                B.m.append(WHITE if j < n and much(self.ts[r + 1]) > 0 else GINGER)
        B.f += [[base + j for j in range(k)], [base + last + j for j in range(k - 1, -1, -1)]]
        B.m += [GINGER, WHITE]

    def stripe(self, B, u, t, width, mat=TABBY, n=8):
        """A stroke of the brush across it: u round it and t along it, both as (from, half way, to)."""
        vs = [self.at(q) for q in t]
        B.paint(self.rings, [(a, b) for a, b in zip(u, vs)], width, mat, weights=self.hold, n=n, lift=.0015)

    def at(self, t):
        """How many rows along t is."""
        i = max(0, min(len(self.ts) - 2, next((k for k in range(len(self.ts) - 1) if self.ts[k + 1] >= t), len(self.ts) - 2)))
        return i + (t - self.ts[i]) / (self.ts[i + 1] - self.ts[i])


# ---------------------------------------------------------------------------
# Its head, which looks at us with the middle of it at the origin
# ---------------------------------------------------------------------------
SKULL = [(-.044, .018, .020, -.022), (-.038, .032, .034, -.014), (-.026, .045, .044, -.006), (-.008, .0555, .050, 0),
         (.012, .0560, .051, .002), (.028, .0490, .046, .004), (.040, .0360, .035, .006), (.047, .0180, .018, .008)]


def cat_head(shut=False, hold=lambda part: None):
    """SKULL is its height, half width, half depth and how far back, from chin to crown. hold: which bone has which part."""
    B = MB()
    me = hold('head')
    B.loft([oval((0, y, z), rx, ry, 28, 2.1) for z, rx, ry, y in SKULL], GINGER, weights=me)

    # which point of the head is at (x, z), seen from the front
    def on_face(x, z, lift=.001):
        i = max(0, min(len(SKULL) - 2, next((j for j in range(len(SKULL) - 1) if SKULL[j + 1][0] >= z), len(SKULL) - 2)))
        t = (z - SKULL[i][0]) / (SKULL[i + 1][0] - SKULL[i][0])
        rx, ry, yy = [SKULL[i][c] + (SKULL[i + 1][c] - SKULL[i][c]) * t for c in (1, 2, 3)]
        q = min(abs(x) / rx, .985)
        return V(x, yy - ry * (1 - q ** 2.1) ** (1 / 2.1) - lift, z)

    def paint(pts, mat, lift, w=me):
        mid = (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))
        big = max(p[0] for p in pts) - min(p[0] for p in pts) > .03
        if big:
            pts = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for a, b in zip(pts, pts[1:] + pts[:1]) for t in (0, .33, .67)]
        m = 12 if big else 3
        vs = [on_face(*mid, lift)]
        for r in range(1, m + 1):
            vs += [on_face(mid[0] + (x - mid[0]) * r / m, mid[1] + (z - mid[1]) * r / m, lift) for x, z in pts]
        n = len(pts)
        fs = [(0, i + 1, (i + 1) % n + 1) for i in range(n)]
        for r in range(m - 1):
            a, b = 1 + r * n, 1 + (r + 1) * n
            fs += [(a + i, b + i, b + (i + 1) % n, a + (i + 1) % n) for i in range(n)]
        B.add(vs, fs, mat, w)
    # white from between its eyes down over the nose and the cheeks
    half = [(0, .030), (.0045, .016), (.0085, .002), (.017, -.005), (.030, -.010), (.039, -.018), (.041, -.027), (.034, -.036), (.018, -.0425), (0, -.0435)]
    paint([(x, z) for x, z in half[::-1]] + [(-x, z) for x, z in half[1:-1]], WHITE, .0012)
    # muzzle: two cushions and a chin
    for s in (1, -1):
        B.ellipsoid((s * .0115, -.0515, -.0175), (.0155, .0135, .0105), WHITE, 12, 8, weights=me)
    B.ellipsoid((0, -.0470, -.0295), (.0120, .0110, .0075), WHITE, 10, 6, weights=me)
    B.loft([[V(x * w, y, z) for x in (-1, 0, 1)] for w, y, z in ((.0062, -.0655, -.0070), (.0050, -.0668, -.0100), (.0004, -.0655, -.0142))], 'lip', closed=False, weights=me)
    nose = [(-.0066, -.0062), (.0066, -.0062), (.0040, -.0115), (0, -.0140), (-.0040, -.0115)]
    B.add([(x, -.0672, z) for x, z in nose[::-1]], [tuple(range(len(nose)))], 'lip', me)
    for s in (1, -1):
        pts = [(0, -.0140), (s * .0030, -.0205), (s * .0100, -.0222), (s * .0165, -.0190)]
        for a, b in zip(pts, pts[1:]):
            p, q = V(a[0], -.0668 + abs(a[0]) * .32, a[1]), V(b[0], -.0668 + abs(b[0]) * .32, b[1])
            B.tube([p, q], [.0009, .0007], 5, 'ink', weights=me)
        # stripes: three over the forehead, two across each cheek
        for x0, z0, x1, z1, w in ((.008, .026, .0055, .044, .0052), (.020, .025, .017, .041, .0046), (.043, .006, .054, .004, .0036), (.042, -.002, .0535, -.007, .0034)):
            d = V(x1 - x0, z1 - z0, 0)
            n_ = V(-d.y, d.x, 0).normalized() * w / 2
            quad = [(s * x0, z0), (s * (x0 + d.x * .5 - n_.x), z0 + d.y * .5 - n_.y), (s * x1, z1), (s * (x0 + d.x * .5 + n_.x), z0 + d.y * .5 + n_.y)]
            paint(quad if (quad[1][0] - quad[0][0]) * (quad[2][1] - quad[0][1]) - (quad[2][0] - quad[0][0]) * (quad[1][1] - quad[0][1]) > 0 else quad[::-1], TABBY, .0008)
        # ears, pink on the inside
        me_ = hold('ear' + 'RL'[s > 0])
        base, tip = V(s * .0325, .004, .030), V(s * .0520, .006, .0860)
        ring = lambda c, w, d: [c + V(s * math.cos(TAU * i / 10) * w * .92, math.sin(TAU * i / 10) * d, -math.cos(TAU * i / 10) * w * .42) for i in range(10)]
        B.loft([ring(base + V(0, 0, -.006), .0225, .0120), ring(base.lerp(tip, .35), .0180, .0085), ring(base.lerp(tip, .72), .0090, .0048), ring(tip, .0012, .0010)], GINGER, weights=me_)
        inner = [base + V(-s * .0125, -.0125, .004), base + V(s * .0120, -.0110, -.006), base.lerp(tip, .84) + V(0, -.0050, 0)]
        B.add(inner, [(0, 1, 2) if s > 0 else (0, 2, 1)], 'blush', me_)
        # whiskers
        for dz, out, drop in () if shut else ((.002, .060, .006), (-.003, .064, -.006), (-.008, .056, -.018)):
            B.tube([(s * .018, -.060, -.0165 + dz * .6), (s * (.018 + out * .5), -.056, -.0150 + dz + drop * .3), (s * (.018 + out), -.044, -.0165 + dz + drop)], [.00075, .0006, .0002], 4, 'paper', weights=me)
        # eyes: at this hour they are nearly all pupil
        if shut:
            arc = [(EYE[0] + math.cos(math.radians(a)) * .0135, EYE[1] - .001 + math.sin(math.radians(a)) * .0070) for a in range(195, 346, 15)]
            for a, b in zip(arc, arc[1:]):
                B.tube([on_face(s * a[0], a[1], .0008), on_face(s * b[0], b[1], .0008)], .0019, 5, 'ink', weights=me)
            continue
        (ex, ez), rx, rz = EYE, .0108, .0100
        see = hold('eye' + 'RL'[s > 0])
        # the lid is a little lower on the inside, and that is all the expression it has
        egg = lambda q: [(s * ex + math.cos(TAU * i / 22) * rx * q, ez + math.sin(TAU * i / 22) * rz * q * (1 if math.sin(TAU * i / 22) < 0 else .82 + .16 * s * math.cos(TAU * i / 22))) for i in range(22)]
        paint(egg(1.20), 'ink', .0012, see)
        paint(egg(1.0), 'tactile', .0019, see)
        paint([(s * ex + math.cos(TAU * i / 18) * .0066, ez - .0006 + math.sin(TAU * i / 18) * .0076) for i in range(18)], 'ink', .0026, see)
        paint([(s * ex + .0026 + math.cos(TAU * i / 10) * .0021, ez + .0030 + math.sin(TAU * i / 10) * .0022) for i in range(10)], 'paper', .0034, see)
    return B


EYE = (.0235, .0040)


# ---------------------------------------------------------------------------
# The rest of it, standing up
# ---------------------------------------------------------------------------
def cat():
    B = MB()
    back = Thread('back', [(.152, 0, .194), (.106, 0, .200), (.044, 0, .203), (-.020, 0, .198), (-.084, 0, .200), (-.134, 0, .226), (-.168, 0, .250)],
                  [(0, .007, .007), (.06, .027, .026), (.22, .043, .040), (.55, .055, .051), (1, .0615, .0565), (1.5, .0630, .0585), (2, .0620, .0590), (2.5, .0615, .0575), (3, .0630, .0555), (3.5, .0640, .0530), (4, .0615, .0500), (4.45, .0560, .0455), (4.85, .0500, .0415), (5.25, .0450, .0390), (5.6, .0415, .0375), (6, .0360, .0350)], seg=26, fine=3)
    back.belly(B, lambda t: .16 * smoothstep(.5, 1.0, t) + .18 * smoothstep(1.0, 2.6, t) + .15 * smoothstep(3.0, 4.6, t))
    for t, w, reach in ((1.15, .011, .17), (1.65, .012, .20), (2.15, .0125, .21), (2.65, .012, .20), (3.15, .011, .17)):
        for s in (1, -1):
            back.stripe(B, (.25, .25 + s * reach * .5, .25 + s * reach), (t, t + .05, t - .03), w)

    for side, s in (('L', -1), ('R', 1)):
        # forelegs: shoulder, elbow, wrist, and the middle of the paw
        S, E, W, P = V(-.104, s * .028, .178), V(-.090, s * .031, .112), V(-.103, s * .030, .038), V(-.110, s * .030, .0145)
        me = {bone('mass_fore' + side, S, E - S, RIGHT.cross(E - S)): 1}
        frame = Matrix.Translation(S) @ turned(E - S)
        B.ellipsoid(frame @ V(0, .010, 0), (.0250, .050, .0360), GINGER, 18, 12, frame.to_3x3(), me)
        Thread('fore' + side, [S, E, W, P], [(0, .030, .022), (.5, .0290, .0230), (1, .0235, .0215), (1.35, .0200, .0192), (1.7, .0176, .0172), (2, .0163, .0162), (2.5, .0162, .0165), (3, .0150, .0160)], 12).skin(B, GINGER, .9)
        paw(B, 'paw_fore' + side, P, s)
        # and hind legs: hip, knee, hock and paw
        H, N, K, F = V(.110, s * .031, .184), V(.074, s * .041, .120), V(.139, s * .037, .066), V(.114, s * .037, .0145)
        me = {bone('mass_hind' + side, H, N - H, RIGHT.cross(N - H)): 1}
        frame = Matrix.Translation(H) @ turned(N - H)
        rings = [[frame @ (V(0, .026, 0) + V(-.0275 * a, .062 * c, .0475 * b)) for a, b in ring(18, r)] for c, r in ((-math.cos(t), math.sin(t)) for t in (max(.12, min(math.pi - .12, math.pi * i / 12)) for i in range(13)))]
        B.loft(rings, GINGER, weights=me)
        out = .5 if s > 0 else .0
        for v, w in ((4.6, .0105), (6.2, .0115), (7.8, .0105)):
            B.paint(rings, [(out - .10, v - .5), (out + .01, v), (out + .11, v + .5)], w, TABBY, weights=me, n=7, lift=.0015)
        Thread('hind' + side, [H, N, K, F], [(0, .030, .018), (.5, .0330, .0220), (1, .0275, .0215), (1.35, .0215, .0185), (1.7, .0172, .0158), (2, .0152, .0145), (2.5, .0140, .0145), (3, .0145, .0155)], 12).skin(B, GINGER, 1.75)
        paw(B, 'paw_hind' + side, F, s)

    # a tail with rings round it
    way = V(.5, 0, .866)
    pts = [V(.128, 0, .206) + way * .030 * i for i in range(10)]
    r = [(0, .0168), (1, .0170), (2, .0168), (3, .0165), (4, .0161), (5, .0156), (6, .0150), (7, .0143), (8, .0135), (8.5, .0118), (8.8, .0088), (9, .0035)]
    tail = Thread('tail', pts, [(t, q, q) for t, q in r], 12, 2).skin(B, GINGER)
    for i in range(2, 9, 2):
        a = tail.at(i)
        rows = [[on(tail.rings, k / 12, a + d) for k in range(12)] for d in (0, 1)]
        B.loft([[p + n * .0014 for p, n in row] for row in rows], TABBY, caps=(False, False), weights=[tail.hold[int(a)], tail.hold[int(a) + 1]])

    # its head, and the parts of that which have a mind of their own
    at = Matrix.Translation((-.186, 0, .262)) @ rot(0, 0, -90)
    spot = lambda p: at @ V(p)
    bone('head', spot((0, 0, 0)), UP, AHEAD)
    for side, s in (('L', 1), ('R', -1)):
        bone('ear' + side, spot((s * .0325, .004, .030)), UP, AHEAD)
        bone('eye' + side, spot((s * EYE[0], -.045, EYE[1])), UP, AHEAD)
    B.merge(cat_head(hold=lambda part: {part: 1}), at)
    return B


def ring(n, r):
    return [(math.cos(TAU * i / n) * r, math.sin(TAU * i / n) * r) for i in range(n)]


def turned(along):
    """X to its right, Y along, and Z whatever that leaves."""
    y = V(along).normalized()
    x = (RIGHT - y * RIGHT.dot(y)).normalized()
    z = x.cross(y)
    return Matrix((x, y, z)).transposed().to_4x4()


def paw(B, name, at, s):
    """A white foot, and four toes on the end of it."""
    me = {bone(name, at, AHEAD, UP): 1}
    f = Matrix.Translation(at) @ turned(AHEAD)
    B.ellipsoid(f @ V(0, .007, .0005), (.0185, .0235, .0148), WHITE, 16, 10, f.to_3x3(), me)
    for x in (-.0123, -.0042, .0042, .0123):
        B.ellipsoid(f @ V(x, .0262 - abs(x) * .30, -.0040), (.0054, .0078, .0088), WHITE, 9, 6, f.to_3x3(), me)
    for x in (-.0083, 0, .0083):
        B.tube([f @ V(x, .0318 - abs(x) * .3, .0010), f @ V(x * .94, .0240 - abs(x) * .3, .0098)], [.0004, .0008], 4, 'ink', weights=me)


# ---------------------------------------------------------------------------
# And asleep: curled up, from above, stood on end like the bed it is on
# ---------------------------------------------------------------------------
def curl():
    """It lies in the plane of the page, and we look along +Y. What is under it is at y = .066.
    nap is the bed's, nap_flank goes up and down, and the head, an ear and the end of its tail dream something of their own."""
    B = MB()
    bone('nap', (0, .060, 0), UP, (0, -1, 0))
    bone('nap_flank', (0, .060, 0), UP, (0, -1, 0))
    K, spine = 50, []
    for i in range(K):
        t = i / (K - 1)
        a = math.radians(160 - 290 * t)
        w = .040 + .030 * smoothstep(0, .34, t) + .007 * math.exp(-((t - .74) / .13) ** 2) - .046 * smoothstep(.84, 1, t)
        spine.append((V(math.cos(a) * .084, 0, math.sin(a) * .080), w, a))
    def round_(c, w, a, q):
        """One ring of it: round where we can see it, and flat where it lies on something."""
        s, u = math.sin(q), math.cos(q)
        if s < -1e-6:
            return c + V(math.cos(a), 0, math.sin(a)) * math.copysign(abs(u) ** .7, u) * w + V(0, .060, 0) * (-s) ** .6
        return c + V(math.cos(a), 0, math.sin(a)) * u * w + V(0, -1, 0) * s * w * .78
    loops = [[round_(c, w, a, TAU * k / 20) for k in range(20)] for c, w, a in spine]
    # only its ribs breathe: that is the half of it with the shoulders in
    def breath(t):
        k = smoothstep(.10, .34, t) * smoothstep(.86, .58, t)
        return {'nap': 1 - k, 'nap_flank': k}
    hold = [breath(i / (K - 1)) for i in range(K)]
    B.loft(loops, GINGER, weights=hold)
    half = {'nap': .55, 'nap_flank': .45}
    still = {'nap': 1}
    B.ellipsoid((.0, .006, .0), (.060, .052, .058), GINGER, 20, 10, weights=half)
    B.ellipsoid((-.056, .004, .000), (.058, .052, .062), GINGER, 20, 10, weights=still)
    for t in (.24, .32, .40, .48, .56, .64):
        v = t * (K - 1)
        B.paint(loops, [(.005, v), (.11, v + 1.1), (.21, v + .5)], .012, TABBY, weights=hold, n=9, lift=.0016)
    # a thigh, two white feet, and a tail to keep its nose warm
    B.ellipsoid((.022, -.026, -.056), (.060, .038, .046), GINGER, 20, 10, rot(0, 24, 0).to_3x3(), still)
    B.ellipsoid((-.036, -.056, -.030), (.030, .015, .014), WHITE, 14, 8, rot(0, -18, 0).to_3x3(), still)
    B.ellipsoid((-.030, -.050, .004), (.028, .014, .013), WHITE, 14, 8, rot(0, 10, 0).to_3x3(), still)
    way = [V(-.050, -.030, -.066), V(-.082, -.040, -.050), V(-.108, -.046, -.020), V(-.116, -.050, .014), V(-.106, -.054, .042), V(-.090, -.058, .056)]
    n = (len(way) - 1) * 4
    pts = [line(way, i / 4)[0] for i in range(n + 1)]
    bone('nap_tip', pts[int(n * .45)], UP, (0, -1, 0))
    wag = [{'nap': 1 - k, 'nap_tip': k} for k in (smoothstep(.45, 1, i / n) for i in range(n + 1))]
    r = .0165
    B.tube(pts, [r * (1.1 - .15 * i / n) for i in range(n)] + [r * .5], 10, GINGER, weights=None)
    B.w[-10 * (n + 1):] = [wag[i // 10] for i in range(10 * (n + 1))]
    for i in range(1, n - 1, 3):
        B.tube([pts[i], pts[i + 1]], r * 1.12, 10, TABBY)
        B.w[-20:] = [wag[i]] * 10 + [wag[i + 1]] * 10
    at = Matrix.Translation((-.040, -.062, .050)) @ rot(-6, 58, 0)
    turn = at.to_3x3()
    bone('nap_head', at @ V(0, .02, -.03), turn @ UP, turn @ V(0, -1, 0))
    bone('nap_ear', at @ V(.0325, .004, .030), turn @ UP, turn @ V(0, -1, 0))
    B.merge(cat_head(shut=True, hold=lambda part: {'nap_ear' if part == 'earL' else 'nap_head': 1}), at)
    return B


awake, asleep = cat(), curl()
parts = [awake.obj('CatMesh', 60), asleep.obj('CatNap', 60)]
print('CAT %d tris, asleep %d, %d bones' % (awake.tris, asleep.tris, len(BONES)))

arm = bpy.data.armatures.new('CatRig')
rig = bpy.data.objects.new('Cat', arm)
bpy.context.scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
for n, (at, along, up) in BONES.items():
    eb = arm.edit_bones.new(n)
    eb.head, eb.tail = at, at + along * .02
    eb.align_roll(up)
bpy.ops.object.mode_set(mode='OBJECT')
for ob in parts:
    ob.parent = rig
    ob.modifiers.new('Armature', 'ARMATURE').object = rig

if not arg('noexport'):
    export('cat.glb', [rig, *parts])

out = arg('preview')
if out:
    def shot(name, show, eye, look, lens=60, res=(900, 620)):
        for o in parts:
            o.hide_render = o is not show
        preview(os.path.join(out, 'cat_%s.png' % name), eye, look, lens=lens, res=res)
    shot('side', parts[0], (-.01, -1.35, .20), (-.01, 0, .20))
    shot('three', parts[0], (-.95, -.85, .38), (-.02, 0, .19))
    shot('front', parts[0], (-1.35, 0, .26), (0, 0, .20))
    shot('rear', parts[0], (.95, -.75, .45), (.02, 0, .20))
    shot('nap', parts[1], (-.01, -.95, 0), (-.01, 0, 0))
    print('PREVIEW', out)
