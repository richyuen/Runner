"""The evening kit: what the day is like after nine o'clock, the way home from it, and who is waiting there.

Everything is set out to be looked at from -Y with +X to the right, like the scenery of a small theatre. Some of it is
never seen at all: the masks only stand in the sun's way, so that what gets past them falls like the light of a lamp.
"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from kit import *

reset()
KIT = []


def reg(mb, name, smooth=38):
    ob = mb.obj(name, smooth)
    KIT.append((ob, mb.tris))
    return ob


# ---------------------------------------------------------------------------
# Paper and scissors
# ---------------------------------------------------------------------------
def flat(B, pts, y, mat):
    """A shape cut out and held up to us: (x, z) going round anticlockwise."""
    B.add([(x, y, z) for x, z in pts], [tuple(range(len(pts)))], mat)


def sliver(B, a, b, w, y, mat, lead=.35):
    """One scratch of the pen from a to b: nothing at either end, and thickest `lead` of the way along."""
    d = V(b[0] - a[0], b[1] - a[1], 0)
    n = V(-d.y, d.x, 0).normalized() * w / 2
    m = (a[0] + d.x * lead, a[1] + d.y * lead)
    flat(B, [a, (m[0] - n.x, m[1] - n.y), b, (m[0] + n.x, m[1] + n.y)], y, mat)


def sheet(B, hole, half, y, mat, mid=(0, 0)):
    """A board with a hole in it. hole: (x, z) going round anticlockwise; half: how far it reaches to either side, and up and down."""
    def edge(x, z):
        k = min(half[0] / max(abs(x - mid[0]), 1e-6), half[1] / max(abs(z - mid[1]), 1e-6))
        return mid[0] + (x - mid[0]) * k, mid[1] + (z - mid[1]) * k
    pts = list(hole)
    # the corners of the board have to be corners
    full = []
    for i, p in enumerate(pts):
        q = pts[(i + 1) % len(pts)]
        full.append((p, edge(*p)))
        a, b = edge(*p), edge(*q)
        for cx in (-1, 1):
            for cz in (-1, 1):
                c = (mid[0] + cx * half[0], mid[1] + cz * half[1])
                if abs(a[0] - b[0]) > 1e-4 and abs(a[1] - b[1]) > 1e-4 and min(a[0], b[0]) - 1e-4 <= c[0] <= max(a[0], b[0]) + 1e-4 and min(a[1], b[1]) - 1e-4 <= c[1] <= max(a[1], b[1]) + 1e-4:
                    full.append((((p[0] + q[0]) / 2, (p[1] + q[1]) / 2), c))
    n = len(full)
    vs = [(p[0], y, p[1]) for p, _ in full] + [(e[0], y, e[1]) for _, e in full]
    B.add(vs, [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)], mat)


def rounded(x0, z0, x1, z1, r, n=6):
    """A rectangle with its corners taken off, going round anticlockwise."""
    out = []
    for cx, cz, a0 in ((x1 - r, z0 + r, -90), (x1 - r, z1 - r, 0), (x0 + r, z1 - r, 90), (x0 + r, z0 + r, 180)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            out.append((cx + math.cos(a) * r, cz + math.sin(a) * r))
    return out


def band(B, outer, inner, y, mat):
    """What lies between two outlines with the same number of points."""
    n = len(outer)
    B.add([(x, y, z) for x, z in inner] + [(x, y, z) for x, z in outer], [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)], mat)


# a cube to cut things out of: pillars, floors, and boards for the sun to run into
for name, mat in (('cube', 'ink'), ('cube_pale', 'cream'), ('cube_light', 'lamp')):
    B = MB()
    B.box((0, 0, 0), (1, 1, 1), mat)
    reg(B, name, None)


def masks():
    """For the sun only. Where there is a hole, there is a lamp."""
    B = MB()
    bell = [(-1.75, -2.2), (1.75, -2.2)] + [(x, .62 - .95 * abs(x / 1.02) ** 1.7) for x in (1.45, 1.25, 1.02, .80, .58, .36, .18, 0, -.18, -.36, -.58, -.80, -1.02, -1.25, -1.45)]
    sheet(B, bell, (9, 9), 0, 'ink', (0, -.6))
    reg(B, 'mask_bell', None)
    B = MB()
    sheet(B, [(math.cos(TAU * i / 28), math.sin(TAU * i / 28)) for i in range(28)], (30, 30), 0, 'ink')
    reg(B, 'mask_round', None)


masks()


# ---------------------------------------------------------------------------
# Work
# ---------------------------------------------------------------------------
def scratches(B, rng, n, x0, x1, top, deep, y, slope=0.0, long=(.5, 2.4)):
    """Dry brush across black: every stroke goes the way the ground does."""
    for _ in range(n):
        x = rng.uniform(x0, x1)
        d = deep * rng.random() ** 1.7
        l = rng.uniform(*long)
        z = top(x) - .10 - d
        t = math.radians(slope + rng.uniform(-5, 5))
        sliver(B, (x, z), (x + math.cos(t) * l, z + math.sin(t) * l), rng.uniform(.010, .040), y - rng.uniform(.002, .02), rng.choice(('char', 'char', 'slate')), rng.uniform(.2, .5))


def crest(rng, x0, x1, step, amp):
    """The edge of a hill, with everything that grows on it."""
    out, x = [], x0
    while x < x1:
        out.append((x, rng.uniform(-amp, amp * .5)))
        if rng.random() < .16:
            h = amp * rng.uniform(1.0, 2.2)
            out += [(x + step * .20, h * .55), (x + step * .30, h), (x + step * .42, 0)]
        x += step * rng.uniform(.6, 1.4)
    return out


def hill():
    """A black bar with a straight end, sixty metres long. From far enough away nobody could tell."""
    rng = random.Random(3)
    L, D = 64.0, 9.0
    B = MB()
    top = [(0, 0)] + crest(rng, .5, L - .3, .34, .055) + [(L, 0)]
    B.prism([(0, -D)] + [(L, -D)] + top[::-1], -5, 5, 'black', axis='y')
    scratches(B, rng, 420, 3, L - 3, lambda x: 0, 6.5, -5)
    reg(B, 'hill', None)
    # the part of it that is still to do
    B = MB()
    B.bbox((0, -5, -D), (1, 5, 0), 'cream')
    reg(B, 'bar_rest', None)

    # where it stops, and somebody stands
    B = MB()
    t = math.tan(math.radians(30))
    edge = [(x, x * t + e) for x, e in crest(rng, -26, -.4, .34, .05)] + [(-.2, -.06), (.5, .05)] + [(x, .06 + e * .7) for x, e in crest(rng, .9, 15, .5, .05)]
    B.prism([(-26, -26), (15, -26)] + edge[::-1], -5, 5, 'black', axis='y')
    scratches(B, rng, 260, -24, -1, lambda x: x * t, 6.5, -5, 30)
    scratches(B, rng, 90, -1, 12, lambda x: 0, 5, -5, 3)
    reg(B, 'summit', None)


hill()


def peak(name, seed, base, high):
    """A mountain with four sides and a great many edges. Its left-hand ridge is straight enough to push something up."""
    rng = random.Random(seed)
    B = MB()
    N, R = 7, 13
    rings = []
    for r in range(R + 1):
        k = 1 - r / R
        ring = []
        for s in range(4):
            a, b = math.radians(180 + 90 * s), math.radians(270 + 90 * s)
            p, q = V(math.cos(a), math.sin(a), 0), V(math.cos(b), math.sin(b), 0)
            for i in range(N):
                e = p.lerp(q, i / N) * base * k
                # gullies run all the way down; the ridges on the left and right keep their line
                w = (0 if i == 0 else 1) * base * .030 * k ** .5
                g = math.sin(i * 2.3 + s * 1.7 + seed) * .9 + rng.uniform(-.8, .8)
                ring.append(V(e.x * (1 + g * w / base), e.y * (1 + g * w / base), high * (1 - k) + (rng.uniform(-.008, .008) * high if 0 < r < R and i else 0)))
        rings.append(ring)
    B.loft(rings, 'black', (False, True))
    for _ in range(int(150)):
        k = rng.uniform(.06, .95) ** .7
        x = rng.uniform(-.9, .9) * base * k
        z = high * (1 - k)
        y = -(base * k - abs(x)) - base * .035
        l = rng.uniform(.03, .11) * high
        down = math.atan2(high, base) * (1 if x < 0 else -1)
        dx, dz = math.cos(down) * l * (1 if x < 0 else -1) * -1, -abs(math.sin(down)) * l
        w = rng.uniform(.0016, .0042) * high
        slope = base / high
        B.add([(x, y, z), (x + w, y - w * .2, z), (x + dx * .6, y + dz * slope * .55, z + dz)], [(0, 2, 1)], rng.choice(('char', 'char', 'slate')))
    return reg(B, name, 24)


peak('peak_a', 5, 62, 52)
peak('peak_b', 9, 48, 46)


def ball():
    """Everything she has done today, and it is never enough. One metre from the middle to the outside."""
    rng = random.Random(21)
    B = MB()
    B.ellipsoid((0, 0, 0), .955, 'fog', 16, 10)
    n = 84
    for i in range(n):
        z = 1 - 2 * (i + .5) / n
        a = i * 2.39996 + rng.uniform(-.2, .2)
        r = math.sqrt(max(0, 1 - z * z))
        out = V(r * math.cos(a), r * math.sin(a), z)
        up = V(0, 0, 1) if abs(z) < .9 else V(1, 0, 0)
        u = out.cross(up).normalized()
        v = u.cross(out)
        q = rng.uniform(0, TAU)
        e, f = u * math.cos(q) + v * math.sin(q), v * math.cos(q) - u * math.sin(q)
        out = (out + V(rng.uniform(-.14, .14), rng.uniform(-.14, .14), rng.uniform(-.14, .14))).normalized()
        w, h = .25 * rng.uniform(.9, 1.1), .345 * rng.uniform(.9, 1.1)
        at = lambda s, t, l=0.0: (e * s * w + f * t * h + out * (1.0 + .012 * (i % 5) + l + .035 * (abs(s * t)) + bend * (s * s - .3))) * 1.0
        bend = rng.uniform(-.05, .09)
        g = 3
        pts = [at(2 * x / g - 1, 2 * y / g - 1) for y in range(g + 1) for x in range(g + 1)]
        faces = [(y * (g + 1) + x, y * (g + 1) + x + 1, (y + 1) * (g + 1) + x + 1, (y + 1) * (g + 1) + x) for y in range(g) for x in range(g)]
        nrm = (pts[1] - pts[0]).cross(pts[g + 1] - pts[0])
        if nrm.dot(out) < 0:
            faces = [t[::-1] for t in faces]
        B.add(pts, faces, 'paper' if i % 4 else 'cream')
        # printed on one side, in lines too small to read
        for k in range(6):
            t = .72 - k * .25
            s1 = .78 if k != 5 else rng.uniform(-.4, .5)
            s0, hh = -.78, .035 if k else .07
            m = 4
            row = [at(s0 + (s1 - s0) * j / m, t + d, .006) for d in (-hh, hh) for j in range(m + 1)]
            fs = [(j, j + 1, j + m + 2, j + m + 1) for j in range(m)]
            if nrm.dot(out) < 0:
                fs = [q_[::-1] for q_ in fs]
            B.add(row, fs, 'steel' if k else 'char')
    return reg(B, 'ball', 30)


ball()


def lens():
    """What the management sees you with. The eye is flat, and looks out through a hole in a face."""
    B = MB()
    R = .60
    ring = [V(math.cos(TAU * i / 48) * R, 0, math.sin(TAU * i / 48) * R) for i in range(48)]
    B.tube(ring, .046, 10, 'ink', closed=True)
    for a0, a1, w in ((100, 168, .014), (196, 222, .010), (20, 52, .008)):      # where the light catches it
        pts = [(math.radians(a0 + (a1 - a0) * i / 10)) for i in range(11)]
        B.tube([V(math.cos(a) * (R + .006), -.045, math.sin(a) * (R + .006)) for a in pts], [w * .2 + w * math.sin(math.pi * i / 10) for i in range(11)], 5, 'pale')
    B.cyl((0, 0, -R - .03), (0, 0, -R - .13), .034, .034, 12, 'steel')
    B.cyl((0, 0, -R - .12), (0, 0, -R - 1.1), .048, .058, 12, 'ink')
    # a face, as much of it as will fit, with an eye cut out of it
    N = 40
    up = lambda x: .205 * (1 - abs(x / .435) ** 2.1)
    low = lambda x: -.165 * (1 - abs(x / .435) ** 2.3)
    xs = [-.435 * math.cos(math.pi * i / (N // 2)) for i in range(N // 2 + 1)]
    eye = [(x, low(x)) for x in xs] + [(x, up(x)) for x in xs[::-1][1:-1]]
    # one ray of the face for every point of the eye
    rim = []
    for x, z in eye:
        a = math.atan2(z * 2.1, x)
        rim.append((math.cos(a) * (R - .03), math.sin(a) * (R - .03)))
    band(B, rim, eye, -.012, 'skin2')
    flat(B, [(x * 1.08, z * 1.10) for x, z in eye], .030, 'paper')
    # lids, and what years of this do to them
    def stroke(f, x0, x1, w, y, mat, n=16, lead=.5):
        L, H = [], []
        for i in range(n + 1):
            t = i / n
            x = x0 + (x1 - x0) * t
            d = V(.01, f(x + .005) - f(x - .005), 0).normalized()
            k = w / 2 * max(.05, math.sin(math.pi * min(1, t / (2 * lead) if t < lead else .5 + (t - lead) / (2 * (1 - lead)))) ** .7)
            L.append((x + d.y * k, f(x) - d.x * k))
            H.append((x - d.y * k, f(x) + d.x * k))
        B.add([(x, y, z) for x, z in L] + [(x, y, z) for x, z in H], [(i, i + 1, i + n + 2, i + n + 1) for i in range(n)], mat)
    stroke(lambda x: up(x) + .006, -.46, .46, .040, -.020, 'ink', 24)
    stroke(lambda x: low(x) - .004, -.43, .43, .014, -.020, 'ink', 24)
    stroke(lambda x: up(x * .95) + .085, -.40, .44, .016, -.020, 'ink', 20, .6)
    stroke(lambda x: up(x * .8) * .8 + .150, -.34, .40, .010, -.020, 'brick', 18, .6)
    stroke(lambda x: low(x) * 1.0 - .055, -.34, .30, .010, -.020, 'ink', 16)
    stroke(lambda x: low(x * .8) * 1.1 - .085, -.26, .36, .009, -.020, 'brick', 16)
    stroke(lambda x: low(x * .6) * 1.1 - .135, -.16, .40, .007, -.020, 'brick', 14)
    rng = random.Random(2)
    for i in range(15):
        x = -.38 + .80 * i / 14
        d = .35 * (x / .435)
        sliver(B, (x, up(x) + .004), (x + d * .11, up(x) + .060 + .018 * rng.random()), .013, -.024, 'ink', .15)
    for i in range(26):       # shade, drawn round the inside of the rim
        a = math.radians(rng.uniform(-60, 75))
        r = rng.uniform(.44, .55)
        sliver(B, (math.cos(a) * r, math.sin(a) * r), (math.cos(a + .22) * (r + .01), math.sin(a + .22) * (r + .01)), .008, -.018, 'brick')
    # fingers round the handle
    for k in range(4):
        z = -R - .20 - k * .098
        B.tube([(.16, -.02, z + .030), (.07, -.085, z + .012), (-.045, -.088, z), (-.085, -.030, z - .004)], [.050, .050, .047, .036], 10, 'skin2')
    B.tube([(.20, .02, -R - .45), (.10, .0, -R - .16), (.01, -.075, -R - .075), (-.03, -.082, -R + .02)], [.085, .062, .048, .034], 10, 'skin2')
    B.tube([(.18, .03, -R - .36), (.40, .05, -R - .62), (.55, .06, -R - .85)], [.13, .105, .10], 12, 'skin2')
    B.cyl((.52, .06, -R - .78), (.66, .07, -R - 1.02), .125, .130, 16, 'paper')
    B.cyl((.62, .06, -R - .93), (1.3, .10, -R - 1.95), .150, .20, 16, 'black')
    reg(B, 'lens', 40)
    B = MB()
    flat(B, [(math.cos(TAU * i / 36) * .165, math.sin(TAU * i / 36) * .165) for i in range(36)], .016, 'iris')
    for i in range(30):
        a = TAU * i / 30
        sliver(B, (math.cos(a) * .155, math.sin(a) * .155), (math.cos(a) * .10, math.sin(a) * .10), .007, .013, 'wood', .3)
    flat(B, [(math.cos(TAU * i / 30) * .094, math.sin(TAU * i / 30) * .094) for i in range(30)], .010, 'ink')
    flat(B, [(.062 + math.cos(TAU * i / 14) * .030, .066 + math.sin(TAU * i / 14) * .034) for i in range(14)], .006, 'paper')
    reg(B, 'lens_iris', None)


lens()


def palm():
    """No. Seen from the side: the flat of the hand to the left, the arm from the right."""
    H = 'skin2'
    # first on its own: palm to the left, fingers up, the thumb on our side
    h = MB()
    sl = lambda x, z, rx, ry, t=0.0: [V(x + math.cos(TAU * i / 18) * rx, math.copysign(abs(math.sin(TAU * i / 18)) ** .75, math.sin(TAU * i / 18)) * ry, z + math.cos(TAU * i / 18) * t) for i in range(18)]
    h.loft([sl(.050, -.066, .026, .030, .016), sl(.030, -.034, .026, .035, .014), sl(.018, -.004, .021, .041, .006), sl(.012, .034, .017, .044), sl(.010, .066, .0140, .0440), sl(.010, .078, .0095, .0400)], H)
    for y, l, lean in ((-.0330, .074, .004), (-.0115, .086, .0), (.0105, .080, .002), (.0315, .062, .006)):
        q = [V(.010, y, .060), V(.0085, y * 1.05, .072 + l * .36), V(.0095 + lean, y * 1.10, .072 + l * .70), V(.0120 + lean * 2, y * 1.13, .072 + l)]
        h.tube(q, [.0122, .0112, .0104, .0066], 11, H)
        h.ellipsoid(q[3], (.0074, .0078, .0066), H, 9, 6)
        # a nail, on the far side from the palm
        h.ellipsoid(q[3] + V(.0050, 0, -.009), (.0042, .0062, .0090), 'skin', 8, 5)
        for t in (.36, .70):
            c = q[1].lerp(q[2], 0 if t < .5 else 1)
            h.tube([c + V(.0035, -.0112, .002), c + V(-.0045, -.0106, .0)], [.0004, .0008], 4, 'brick')
    h.tube([(.020, -.026, -.030), (.010, -.050, .0), (.004, -.062, .030), (.004, -.064, .056), (.006, -.062, .070)], [.0230, .0190, .0142, .0118, .0070], 11, H)
    h.ellipsoid((.006, -.062, .071), (.0078, .0084, .0068), H, 9, 6)
    h.ellipsoid((.0085, -.0690, .062), (.0062, .0042, .0092), 'skin', 8, 5)
    h.tube([(.0100, -.0745, .034), (.0000, -.0745, .032)], [.0004, .0009], 4, 'brick')
    h.ellipsoid((.008, -.006, -.010), (.020, .038, .036), H, 12, 8)
    h.tube([(.034, -.046, -.012), (.026, -.056, .004), (.022, -.058, .018)], [.0004, .0011, .0004], 4, 'brick')
    h.tube([(.026, -.044, .050), (.0235, -.046, .028), (.0240, -.047, .012)], [.0003, .0009, .0004], 4, 'brick')
    B = MB()
    B.merge(h, rot(0, -20, 0) @ rot(0, 0, -24))
    # and then the whole weight of a career behind it
    way = V(.97, .05, .24).normalized()
    at = lambda t: V(.062, .004, -.052) + way * t
    B.loft([circle(at(t), way, r, 20) for t, r in ((.0, .034), (.004, .0420), (.052, .0440), (.056, .0400))], 'paper')
    B.loft([circle(at(t) + V(0, 0, dz), way, r, 20) for t, r, dz in ((.040, .046, 0), (.044, .0530, 0), (.12, .0570, -.002), (.34, .0680, -.008), (.75, .0900, -.014), (1.7, .135, -.02))], 'black')
    for t0, t1, a0, a1, w in ((.06, .17, -20, -2, .0035), (.10, .30, 22, 8, .0040), (.15, .26, -46, -38, .0030), (.33, .60, 12, 24, .0050), (.40, .55, -30, -20, .0040)):
        r0, r1 = .056 + t0 * .050, .056 + t1 * .050
        p = [at(t) + V(0, -math.cos(math.radians(a)), math.sin(math.radians(a))) * (r + .0025) + V(0, 0, -.02 * t) for t, a, r in ((t0, a0, r0), ((t0 + t1) / 2, (a0 + a1) / 2, (r0 + r1) / 2), (t1, a1, r1))]
        B.tube(p, [w * .1, w * .5, w * .1], 4, 'steel')
    reg(B, 'palm', 50)
    # and how that sounds: every line on the page runs away from it
    rng = random.Random(14)
    B = MB()
    for i in range(330):
        a = TAU * (i + rng.uniform(-.5, .5)) / 330
        k = rng.random()
        r0 = .15 + .95 * k ** 1.3 + .05 * math.sin(a * 5)
        l = rng.uniform(.06, .34) * (.5 + 1.4 * k)
        c, s = math.cos(a) * 1.25, math.sin(a)
        sliver(B, (c * (r0 + l), s * (r0 + l)), (c * r0, s * r0), rng.uniform(.004, .016) * (.6 + k), 0, 'ink' if k < .75 else 'char', .30)
    for i in range(26):       # a few that are heavier
        a = rng.uniform(0, TAU)
        r0, l = rng.uniform(.20, .55), rng.uniform(.25, .60)
        sliver(B, (math.cos(a) * 1.25 * (r0 + l), math.sin(a) * (r0 + l)), (math.cos(a) * 1.25 * r0, math.sin(a) * r0), rng.uniform(.014, .030), -.002, 'ink', .25)
    reg(B, 'rays', None)


palm()


def desk():
    """A table as long as the building, with a place for everybody."""
    rng = random.Random(6)
    B = MB()
    B.bbox((-9, -.34, .70), (9, .40, .74), 'fog')
    B.bbox((-9, -.34, .655), (9, -.315, .70), 'slate')
    for i in range(-5, 6):
        x = i * 1.25
        B.rbox((x, .02, .752), (.42, .145, .022), 'char', .008)
        for r in range(4):
            B.quad((x - .190, -.040 + r * .032, .7645), (x + .182, -.040 + r * .032, .7645), (x + .182, -.014 + r * .032, .7645), (x - .190, -.014 + r * .032, .7645), 'steel')
        if i:
            B.cyl((x + .36, .06, .74), (x + .36, .06, .84), .036, .040, 12, rng.choice(('paper', 'slate', 'cream')))
            for k in range(rng.randint(2, 7)):
                B.box((x - .46 + rng.uniform(-.02, .02), .05, .745 + k * .012), (.21, .28, .010), rng.choice(('paper', 'cream', 'pale')), r=(0, 0, rng.uniform(-9, 9)))
        # low screens between one and the next
        B.bbox((x + .60, -.30, .74), (x + .625, .36, 1.06), 'steel')
    reg(B, 'desk', None)


desk()


# ---------------------------------------------------------------------------
# The way home
# ---------------------------------------------------------------------------
def walllamp():
    """The last light in the building. It hangs by the time clock, so that nobody can say they could not find it."""
    B = MB()
    B.tube([(0, .16, .30), (0, .02, .34), (0, -.10, .30), (0, -.13, .20)], .012, 7, 'ink')
    B.loft([circle((0, -.13, z), (0, 0, 1), r, 26) for z, r in ((.215, .020), (.205, .045), (.165, .070), (.060, .150), (.000, .180), (-.018, .184))], 'ink')
    B.loft([circle((0, -.13, z), (0, 0, -1), r, 26) for z, r in ((-.019, .172), (.020, .150))], 'lamp', (True, False))
    B.ellipsoid((0, -.13, -.006), (.050, .050, .060), 'lamp', 12, 7)
    reg(B, 'walllamp', 40)


walllamp()


def carside():
    """A train from outside at night: one window of it, and what is behind that."""
    B = MB()
    X, Z0, Z1, R = 1.12, .98, 2.16, .17
    hole = rounded(-X, Z0, X, Z1, R)
    sheet(B, hole, (7.5, 5), 0, 'char', (0, (Z0 + Z1) / 2))
    band(B, rounded(-X - .085, Z0 - .085, X + .085, Z1 + .085, R + .07), hole, -.030, 'black')
    band(B, rounded(-X - .012, Z0 - .012, X + .012, Z1 + .012, R + .01), rounded(-X + .030, Z0 + .030, X - .030, Z1 - .030, R - .03), -.036, 'slate')
    # inside of the opening
    n = len(hole)
    B.add([(x, -.03, z) for x, z in hole] + [(x, .16, z) for x, z in hole], [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)], 'ink')
    B.bbox((-X, -.034, Z1 - .345), (X, .02, Z1 - .295), 'ink')
    B.bbox((-X, -.040, Z1 - .330), (X, -.030, Z1 - .310), 'char')
    for z, h, m in ((Z0 - .34, .020, 'black'), (Z0 - .40, .008, 'slate'), (Z1 + .30, .012, 'black'), (Z1 + .46, .03, 'ink'), (Z0 - .95, .05, 'ink')):
        B.bbox((-7.5, -.02, z), (7.5, .01, z + h), m)
    for x in (-3.3, 3.3):
        for dx in (-.55, .55):
            B.bbox((x + dx - .012, -.016, -1.5), (x + dx + .012, .01, 3.6), 'black')
    # the other side of the carriage, with a window in it that has the night behind it
    D = 2.25
    far = rounded(-.92, 1.02, .92, 2.04, .15)
    sheet(B, far, (4, 2.4), D, 'pale', (0, 1.5))
    band(B, rounded(-.98, .96, .98, 2.10, .19), rounded(-.90, 1.04, .90, 2.02, .13), D - .03, 'fog')
    flat(B, rounded(-.95, .99, .95, 2.07, .16), D + .02, 'ink')
    B.bbox((-.92, D - .04, 1.70), (.92, D, 1.735), 'fog')
    for x in (-1.9, 1.9):
        B.bbox((x - .006, D - .012, 0), (x + .006, D, 2.5), 'steel')
    B.bbox((-4, .05, 2.52), (4, D, 2.56), 'cream')
    B.bbox((-4, .9, 2.49), (4, 1.25, 2.53), 'lamp')
    for y in (1.72, 1.86, 2.0, 2.14):
        B.cyl((-4, y, 2.27), (4, y, 2.27), .012, .012, 6, 'paper')
    B.bbox((-4, .9, -.06), (4, D, .0), 'slate')
    B.cyl((-4, .78, 2.18), (4, .78, 2.18), .016, .016, 8, 'paper')
    for i in range(-5, 6):
        x = i * .36 + .07
        B.bbox((x - .013, .768, 1.98), (x + .013, .792, 2.19), 'steel')
        B.tube([(x, .78, 1.985), (x + .045, .78, 1.90), (x - .045, .78, 1.90)], .009, 6, 'paper', closed=True)
    reg(B, 'carside', None)


carside()


def front(B, x0, x1, z0, z1, y, mat):
    B.quad((x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1), mat)


def tray(B, x0, x1, z0, z1, y0, y1, mat):
    """A box with no back: what sticks out of a wall."""
    front(B, x0, x1, z0, z1, y0, mat)
    B.quad((x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1), mat)
    B.quad((x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1), mat)
    B.quad((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1), mat)
    B.quad((x0, y1, z0), (x1, y1, z0), (x1, y0, z0), (x0, y0, z0), mat)


FLOOR = 2.9


def block(name, seed, wide, floors, wall, trim, lit=(), plain=()):
    """A house at night. It is cut across twice a storey, so that it can bend."""
    rng = random.Random(seed)
    B = MB()
    W, H = wide / 2, floors * FLOOR + .5
    cut = [0] + [f * FLOOR / 2 for f in range(1, floors * 2 + 1)] + [H]
    for z0, z1 in zip(cut, cut[1:]):
        front(B, -W, W, z0, z1, 0, wall)
        for s in (-1, 1):
            q = [(s * W, 0, z0), (s * W, 7, z0), (s * W, 7, z1), (s * W, 0, z1)]
            B.quad(*(q if s > 0 else q[::-1]), 'ink')
    B.quad((-W, 0, H), (W, 0, H), (W, 7, H), (-W, 7, H), wall)
    tray(B, -W - .14, W + .14, H - .1, H + .18, -.20, .2, trim)
    for f in range(1, floors):
        tray(B, -W, W, f * FLOOR - .05, f * FLOOR + .07, -.07, 0, trim)
    n = max(2, round(wide / 2.5))
    gap = wide / n
    for c in range(n):
        x = -W + gap * (c + .5)
        loggia = not plain and (c + seed) % 3 == 0
        for f in range(1, floors):
            z = f * FLOOR
            on = (c, f) in lit
            w = min(1.5, gap * .62)
            if loggia:
                tray(B, x - gap * .42, x + gap * .42, z + .12, z + .22, -.95, 0, trim)
                for i in range(12):
                    xx = x - gap * .40 + gap * .80 * i / 11
                    B.bbox((xx - .012, -.94, z + .22), (xx + .012, -.915, z + 1.10), 'ink')
                B.bbox((x - gap * .42, -.96, z + 1.08), (x + gap * .42, -.90, z + 1.14), 'ink')
                front(B, x - w / 2, x + w / 2, z + .25, z + 2.35, -.02, 'glasslit' if on else 'ink')
                front(B, x - .03, x + .03, z + .25, z + 2.35, -.04, trim)
                continue
            z0, z1 = z + 1.0, z + 2.35
            front(B, x - w / 2 - .09, x + w / 2 + .09, z0 - .09, z1 + .09, -.03, trim)
            g = 'glasslit' if on else 'glass'
            for a, b in ((x - w / 2, x - .03), (x + .03, x + w / 2)):
                front(B, a, b, z0, z0 + .84, -.05, g)
                front(B, a, b, z0 + .90, z1, -.05, g)
            tray(B, x - w / 2 - .14, x + w / 2 + .14, z0 - .20, z0 - .10, -.20, 0, trim)
            if rng.random() < .45 and not plain:
                xx = x + (w / 2 + .42) * rng.choice((-1, 1))
                if abs(xx) < W - .4:
                    tray(B, xx - .36, xx + .36, z0 - .55, z0 + .02, -.40, 0, 'steel')
                    front(B, xx - .28, xx + .10, z0 - .48, z0 - .05, -.42, 'char')
    # shutters down, all along the street
    for c in range(n):
        x = -W + gap * (c + .5)
        tray(B, x - gap * .46, x + gap * .46, 2.25, 2.72, -.26, 0, rng.choice(('slate', 'char', 'brick')))
        front(B, x - gap * .42, x + gap * .42, .06, 2.25, -.02, 'char')
        for k in range(8):
            front(B, x - gap * .42, x + gap * .42, .20 + k * .26, .225 + k * .26, -.035, 'ink')
    # and on the roof, whatever nobody took back down
    for i in range(3):
        x = rng.uniform(-W + 1, W - 1)
        tray(B, x - .7, x + .7, H, H + rng.uniform(.8, 1.9), 1.2, 3, rng.choice((wall, 'steel', 'char')))
    x = rng.uniform(-W + 1, W - 1)
    B.bbox((x - .04, 1.5, H), (x + .04, 1.58, H + 3.0), 'ink')
    for z in (2.2, 2.7):
        B.bbox((x - .5, 1.5, H + z), (x + .5, 1.56, H + z + .05), 'ink')
    return reg(B, name, None)


block('night_a', 2, 10.0, 6, 'slate', 'steel', [(3, 4)])
block('night_b', 7, 12.5, 7, 'char', 'slate', [(3, 5)])
block('night_c', 12, 7.5, 5, 'steel', 'slate')
# the one that looks at her. Its eyes are kept apart from it, because they are shut to begin with
block('night_eyes', 4, 10.0, 6, 'slate', 'steel', plain=(1,))
for name, c in (('eye_l', 1), ('eye_r', 2)):
    B = MB()
    gap, w = 2.5, 1.5
    x, z0, z1 = -5 + gap * (c + .5), 2 * FLOOR + 1.0, 2 * FLOOR + 2.35
    front(B, x - w / 2, x + w / 2, z0, z1, -.060, 'lamp')
    for a, b in ((x - w / 2, x - w * .30), (x + w * .30, x + w / 2)):        # curtains
        front(B, a, b, z0, z1, -.066, 'ochre')
    front(B, x - .03, x + .03, z0, z1, -.072, 'char')
    front(B, x - w / 2, x + w / 2, z0 + .84, z0 + .90, -.072, 'char')
    reg(B, name, None)


def tower():
    """Where everybody else lives. It is never quite dark."""
    rng = random.Random(14)
    B = MB()
    W, H = 7.5, 78
    front(B, -W, W, 0, H, 0, 'slate')
    B.quad((W, 0, 0), (W, 9, 0), (W, 9, H), (W, 0, H), 'slate')
    B.quad((-W, 9, 0), (-W, 0, 0), (-W, 0, H), (-W, 9, H), 'slate')
    tray(B, -3, 2, H, H + 4, 1, 6, 'slate')
    for f in range(26):
        z = f * 3 + .9
        for c in range(6):
            x = -W + 2.5 * (c + .5)
            on = rng.random()
            front(B, x - .85, x + .85, z, z + 1.5, -.05, 'lamp' if on < .10 else 'ochre' if on < .15 else 'glass')
    for x in (-5, -2.5, 0, 2.5, 5):
        front(B, x - .12, x + .12, 0, H, -.08, 'steel')
    reg(B, 'night_tower', None)


tower()


def nightlamp():
    B = MB()
    B.cyl((0, 0, 0), (0, 0, .55), .085, .070, 10, 'ink')
    B.cyl((0, 0, .5), (0, 0, 4.75), .045, .036, 9, 'char')
    B.tube([(0, 0, 4.7), (0, -.03, 4.95), (.14, -.05, 5.10), (.34, -.05, 5.12)], [.036, .034, .030, .028], 8, 'char')
    B.loft([circle((.46, -.05, z), (0, 0, 1), r, 16) for z, r in ((5.17, .03), (5.14, .12), (5.02, .20), (4.98, .205))], 'ink')
    B.ellipsoid((.46, -.05, 4.97), (.15, .15, .085), 'lamp', 14, 7)
    reg(B, 'nightlamp', 40)
    B = MB()
    for s, z, w in ((0, .0, 3.4),):
        B.bbox((-60, -1.5, -.14), (60, 1.2, .0), 'fog')             # the pavement she is on
        B.bbox((-60, -1.62, -.14), (60, -1.5, .02), 'pale')
        B.bbox((-60, -14, -.30), (60, -1.62, -.16), 'steel')
        for i in range(-24, 25):
            B.bbox((i * 1.9 - .008, -1.5, .0), (i * 1.9 + .008, 1.2, .004), 'slate')
    reg(B, 'nightroad', None)


nightlamp()


# ---------------------------------------------------------------------------
# Home
# ---------------------------------------------------------------------------
def voiddoor():
    """A door and the frame it hangs in. There is no wall."""
    W, H = .47, 2.06
    B = MB()
    for s in (1, -1):
        B.bbox((min(s * W, s * (W + .10)), -.09, 0), (max(s * W, s * (W + .10)), .09, H + .10), 'slate')
        B.bbox((min(s * (W + .015), s * (W + .085)), -.105, 0), (max(s * (W + .015), s * (W + .085)), -.09, H + .085), 'steel')
    B.bbox((-W - .10, -.09, H), (W + .10, .09, H + .10), 'slate')
    B.bbox((-W - .085, -.105, H + .015), (W + .085, -.09, H + .085), 'steel')
    reg(B, 'homedoor', None)
    # hinged at x = 0, and it opens to the left
    B = MB()
    w = 2 * W - .012
    B.bbox((-w, -.022, .01), (0, .022, H - .006), 'steel')
    for y in (-.030, .030):
        for x0, x1, z0, z1 in ((-w + .11, -w / 2 - .04, .22, .86), (-w / 2 + .04, -.11, .22, .86), (-w + .11, -w / 2 - .04, 1.12, 1.90), (-w / 2 + .04, -.11, 1.12, 1.90)):
            B.bbox((x0, min(y, 0), z0), (x1, max(y, 0), z1), 'slate')
            B.bbox((x0 + .045, min(y * 1.25, 0), z0 + .045), (x1 - .045, max(y * 1.25, 0), z1 - .045), 'steel')
    for s in (1, -1):
        B.cyl((-w + .07, 0, 1.0), (-w + .07, s * .065, 1.0), .011, .011, 8, 'pale')
        B.ellipsoid((-w + .07, s * .075, 1.0), .027, 'pale', 12, 8)
    reg(B, 'homedoor_leaf', 40)


voiddoor()


def puff(B, c, size, mat, crease=(), seed=1, sq=2.6, n=28, m=12, flatten=.55, rm=None):
    """A cushion: fat in the middle, pinched at the corners, and slept on."""
    rng = random.Random(seed)
    e = 2 / sq
    sx = lambda v, k: math.copysign(abs(v) ** k, v)
    rings = []
    for j in range(m + 1):
        t = math.pi * min(max(j / m, .02), .98)
        ring = []
        for i in range(n):
            a = TAU * i / n
            r = math.sin(t) ** flatten
            x, y = sx(math.cos(a), e) * r, sx(math.sin(a), e) * r
            z = -math.cos(t) * (1 - .55 * (abs(x) ** 3 * abs(y) ** 3))
            k = 1 + .022 * math.sin(a * 7 + seed) * r + rng.uniform(-.010, .010)
            p = V(x * size[0] * k, y * size[1] * k, z * size[2])
            ring.append(V(c) + (rm @ p if rm is not None else p))
        rings.append(ring)
    B.loft(rings, mat)
    return rings


def drape(B, x0, x1, y, z_top, z_low, mat, rng, n=44, deep=.035, flare=.05):
    """Cloth over an edge: it hangs in folds, and never quite straight."""
    top, mid, low = [], [], []
    ph = [rng.uniform(0, TAU) for _ in range(3)]
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        f = math.sin(x * 15 + ph[0]) * .5 + math.sin(x * 27 + ph[1]) * .32 + math.sin(x * 6 + ph[2]) * .4
        zt = z_top(x) if callable(z_top) else z_top
        top.append(V(x, y, zt))
        mid.append(V(x, y - .012 - deep * .5 * (f + 1) * .5, zt - (zt - z_low) * .34))
        low.append(V(x + f * .010, y - flare - deep * (f + 1) * .5, z_low + .018 * math.sin(x * 9 + ph[2])))
    k = n + 1
    B.add(top + mid + low, [(r * k + i, (r + 1) * k + i, (r + 1) * k + i + 1, r * k + i + 1) for r in range(2) for i in range(n)], mat)
    return low


def bed():
    """Seen from its long side. The pillow is at the right-hand end."""
    rng = random.Random(8)
    B = MB()
    X, Y, Z = 1.03, .48, .47
    # the top of it is not flat either
    nx, ny = 78, 10
    hz = lambda x, y: Z + .010 * math.sin(x * 7 + y * 4) + .008 * math.sin(y * 13 - x * 5) - .020 * (abs(x / X) ** 8 + abs(y / Y) ** 8)
    pts = [V(-X + 2 * X * i / nx, -Y + 2 * Y * j / ny, hz(-X + 2 * X * i / nx, -Y + 2 * Y * j / ny)) for j in range(ny + 1) for i in range(nx + 1)]
    k = nx + 1
    B.add(pts, [(j * k + i, j * k + i + 1, (j + 1) * k + i + 1, (j + 1) * k + i) for j in range(ny) for i in range(nx)], 'pale')
    drape(B, -X, X, -Y, lambda x: hz(x, -Y), .17, 'pale', rng, n=78)
    # its two ends, and the back of it
    for s in (1, -1):
        q = [(s * X, -Y - .05, .17), (s * X, Y, .17), (s * X, Y, Z - .018), (s * X, -Y, Z - .018)]
        B.quad(*(q if s > 0 else q[::-1]), 'fog')
    B.quad((X, Y, .17), (-X, Y, .17), (-X, Y, Z - .018), (X, Y, Z - .018), 'fog')
    for x in (-X + .08, X - .08):
        for y in (-Y + .06, Y - .06):
            B.cyl((x, y, 0), (x, y, .22), .024, .030, 8, 'rust')
    for i in range(34):        # creases, mostly where somebody lies
        x, y = rng.uniform(-.85, .8), rng.uniform(-.40, .40)
        a, l = rng.uniform(-.5, .5) + (math.pi / 2 if rng.random() < .3 else 0), rng.uniform(.08, .30)
        p, q = V(x, y, 0), V(x + math.cos(a) * l, y + math.sin(a) * l * .6, 0)
        q.x, q.y = min(max(q.x, -X + .05), X - .05), min(max(q.y, -Y + .03), Y - .03)
        d = (q - p).normalized()
        n_ = V(-d.y, d.x, 0) * rng.uniform(.0015, .0035)
        m_ = p.lerp(q, .4)
        up = lambda v: V(v.x, v.y, hz(v.x, v.y) + .004)
        B.add([up(p), up(m_ - n_), up(q), up(m_ + n_)], [(0, 1, 2, 3)], 'steel')
    reg(B, 'bed', 60)
    B = MB()
    puff(B, (0, 0, .055), (.235, .36, .070), 'paper', seed=3)
    reg(B, 'pillow', 80)


bed()


def bedside():
    """A table, a lamp, and a book she is never going to finish."""
    B = MB()
    B.rbox((0, 0, .515), (.50, .40, .035), 'wood', .008)
    for x in (-.21, .21):
        for y in (-.16, .16):
            B.bbox((x - .018, y - .018, 0), (x + .018, y + .018, .50), 'rust')
    B.bbox((-.20, -.17, .37), (.20, .17, .50), 'rust')
    B.bbox((-.18, -.182, .385), (.18, -.17, .485), 'wood')
    B.ellipsoid((0, -.192, .435), .011, 'char', 8, 6)
    B.bbox((-.20, -.15, .13), (.20, .16, .15), 'rust')
    for k, (c, a) in enumerate((('busblue', 4), ('cream', -6), ('brick', 9), ('pale', 2))):
        B.box((.0, -.02, .165 + k * .027), (.22, .17, .024), c, r=(0, 0, a))
    # the lamp: a shade that is all light, on a turned foot
    x, y = -.10, .03
    B.loft([circle((x, y, z), (0, 0, 1), r, 18) for z, r in ((.533, .070), (.545, .068), (.556, .030), (.590, .024), (.640, .040), (.690, .022), (.740, .010), (.800, .009))], 'brick')
    B.loft([circle((x, y, z), (0, 0, 1), r, 22) for z, r in ((.755, .140), (.757, .1415), (.935, .085), (.937, .083))], 'lamp')
    B.box((.14, -.06, .542), (.13, .18, .018), 'slate', r=(0, 0, 12))
    B.box((.14, -.06, .556), (.12, .17, .012), 'paper', r=(0, 0, 9))
    reg(B, 'bedside', 40)


bedside()


def curtain(B, x0, x1, y, z0, z1, mat, seed, folds=9):
    """It hangs, closed."""
    n = folds * 8
    rng = random.Random(seed)
    ph = rng.uniform(0, 6)
    rows = []
    for z, k in ((z0, 1.0), ((z0 + z1) / 2, .85), (z1, .55)):
        rows.append([V(x0 + (x1 - x0) * i / n, y - .030 - .030 * k * math.sin(TAU * folds * i / n + .5 * math.sin(i * .21 + ph)), z) for i in range(n + 1)])
    k = n + 1
    B.add(rows[0] + rows[1] + rows[2], [(r * k + i, r * k + i + 1, (r + 1) * k + i + 1, (r + 1) * k + i) for r in range(2) for i in range(n)], mat)


def room():
    """Long, narrow and hers. The bed stands across the far end, under the window. Its back wall is at y = 0."""
    W, H, L = 1.95, 2.75, 9.0
    B = MB()
    B.quad((-W, 0, 0), (W, 0, 0), (W, 0, H), (-W, 0, H), 'steel')
    B.quad((-W, -L, 0), (-W, 0, 0), (-W, 0, H), (-W, -L, H), 'steel')
    B.quad((W, 0, 0), (W, -L, 0), (W, -L, H), (W, 0, H), 'steel')
    B.quad((-W, -L, 0), (W, -L, 0), (W, 0, 0), (-W, 0, 0), 'wood')
    B.quad((-W, 0, H), (W, 0, H), (W, -L, H), (-W, -L, H), 'fog')
    for i in range(1, 30):
        B.quad((-W, -L * i / 30 - .006, .003), (W, -L * i / 30 - .006, .003), (W, -L * i / 30 + .006, .003), (-W, -L * i / 30 + .006, .003), 'rust')
    for s in (1, -1):
        B.bbox((min(s * W, s * (W - .02)), -L, 0), (max(s * W, s * (W - .02)), 0, .09), 'pale')
    B.bbox((-W, -.02, 0), (W, 0, .09), 'pale')
    # a pole, and curtains that do not quite meet
    B.cyl((-1.25, -.07, 2.28), (1.25, -.07, 2.28), .014, .014, 8, 'char')
    curtain(B, -1.16, -.02, -.03, .62, 2.27, 'fog', 3)
    curtain(B, .0, 1.16, -.03, .62, 2.27, 'fog', 5)
    # a picture, hung for no reason at all
    B.bbox((1.42, -.03, 1.42), (1.74, 0, 1.84), 'rust')
    B.bbox((1.45, -.036, 1.45), (1.71, -.03, 1.81), 'cream')
    flat(B, [(1.47, 1.47), (1.69, 1.47), (1.60, 1.63), (1.56, 1.57), (1.52, 1.66)], -.038, 'busblue')
    # coat hook and the coat that never gets worn
    B.bbox((-W + .0, -2.2, 1.70), (-W + .03, -1.7, 1.76), 'wood')
    B.loft([[V(-W + .05 + d, -1.95 + y * w, z) for d, y in ((0, -1), (.10, -.8), (.13, 0), (.10, .8), (0, 1))] for z, w in ((.72, .24), (1.2, .21), (1.55, .17), (1.69, .05))], 'coat2', closed=False)
    reg(B, 'room', 50)


room()


def asleep():
    """The same bed from straight above: it is all stood on end, and the camera knows nothing about it.
    She is at the middle of it, facing us, with the top of her head towards +Z. Her chin is at 1.39 and her shoulders at 1.28."""
    rng = random.Random(5)
    B = MB()
    flat(B, [(-2.6, -1), (2.6, -1), (2.6, 2.6), (-2.6, 2.6)], .30, 'pale')
    for i in range(70):
        x, z, a, l = rng.uniform(-1.2, 1.2), rng.uniform(.9, 2.1), rng.uniform(-1.9, -1.2), rng.uniform(.10, .45)
        sliver(B, (x, z), (x + math.cos(a) * l, z + math.sin(a) * l), rng.uniform(.002, .006), .295, 'steel')
    reg(B, 'sleep_sheet', None)

    # a pillow with the weight of a head in the middle of it
    B = MB()
    rings = puff(B, (0, .205, 1.53), (.44, .285, .125), 'paper', seed=6, sq=3.4, n=48, m=16, flatten=.40, rm=rot(90, 0, 0).to_3x3())
    for i in range(46):       # everything it has been pressed into runs to where she lies
        a = TAU * (i + rng.uniform(-.4, .4)) / 46
        r0, r1 = rng.uniform(.15, .20), rng.uniform(.24, .42)
        p, q = (math.cos(a) * r0 * 1.02, 1.50 + math.sin(a) * r0), (math.cos(a + .08) * r1 * 1.05, 1.50 + math.sin(a + .08) * r1)
        if abs(q[0]) > .39 or not 1.29 < q[1] < 1.77 or not 1.27 < p[1] < 1.79:
            continue
        sliver(B, p, q, rng.uniform(.0025, .0060), .078, 'fog', .25)
    reg(B, 'sleep_pillow', 80)

    # a blanket up to here, turned over at the top
    B = MB()
    nx, nz = 56, 22
    def hump(x, z):
        """Where she is under it, and where she is not."""
        body = math.exp(-(x / .25) ** 4) * .215
        legs = math.exp(-((x + .04) / .19) ** 4) * .185
        k = smoothstep(.85, .40, z)
        h = body * (1 - k) + legs * k
        h += .012 * math.sin(x * 21 + z * 9) * (1 - .5 * abs(x)) + .010 * math.sin(z * 17 - x * 7)
        return .285 - max(h, .02)
    pts = []
    topz = lambda x: 1.245 + .022 * math.sin(x * 8 + 1) + .012 * math.sin(x * 19)
    for j in range(nz + 1):
        for i in range(nx + 1):
            x = -1.25 + 2.5 * i / nx
            z = topz(x) - (topz(x) + 1.0) * (j / nz) ** 1.25
            pts.append(V(x, hump(x, z) - .008, z))
    k = nx + 1
    B.add(pts, [(j * k + i, (j + 1) * k + i, (j + 1) * k + i + 1, j * k + i + 1) for j in range(nz) for i in range(nx)], 'busblue')
    fold = []
    for j, (dz, dy) in enumerate(((.006, .012), (.030, -.014), (.020, -.040), (-.045, -.034), (-.150, -.026), (-.158, -.010))):
        for i in range(nx + 1):
            x = -1.25 + 2.5 * i / nx
            z = topz(x) + dz + (.010 * math.sin(x * 23) if j > 2 else 0)
            fold.append(V(x, hump(x, topz(x) - .05) + dy - .006, z))
    B.add(fold, [(j * k + i, (j + 1) * k + i, (j + 1) * k + i + 1, j * k + i + 1) for j in range(5) for i in range(nx)], 'cream')
    for i in range(40):
        x = rng.uniform(-.85, .85)
        z = rng.uniform(.3, 1.02)
        a, l = rng.uniform(-2.0, -1.1) - x * .5, rng.uniform(.10, .30)
        q = (x + math.cos(a) * l, z + math.sin(a) * l)
        y = min(hump(x, z), hump(*q)) - .016
        sliver(B, (x, z), q, rng.uniform(.003, .007), y, 'bluedark' if i % 3 else 'slate')
    reg(B, 'sleep_blanket', 70)

    # her hair: cut straight all round, and spread out on both sides of her
    B = MB()
    def lock(a, c, b, w, y):
        """One strand from a to b by way of c, as good as straight across at the end."""
        m = 9
        pts = [V(*(a[k] * (1 - t) ** 2 + 2 * c[k] * t * (1 - t) + b[k] * t * t for k in (0, 1)), 0) for t in (i / m for i in range(m + 1))]
        row = []
        for i, q in enumerate(pts):
            d = (pts[min(i + 1, m)] - pts[max(i - 1, 0)]).normalized()
            t = i / m
            k = w / 2 * min(1, .55 + 1.6 * t) * (1 if t < .78 else 1 - .86 * ((t - .78) / .22) ** 1.6)
            row.append(((q.x + d.y * k, q.y - d.x * k), (q.x - d.y * k, q.y + d.x * k)))
        for (l0, r0), (l1, r1) in zip(row, row[1:]):
            flat(B, [l0, l1, r1, r0], y, 'hair')
    n = 26
    # all of it starts from under the crown, and there is no seeing past that
    flat(B, [(math.cos(TAU * i / 40) * .124, 1.560 + math.sin(TAU * i / 40) * .103) for i in range(40)], .0665, 'hair')
    for s in (1, -1):
        for i in range(n):
            u = i / (n - 1)
            a0 = math.radians(-40 + 112 * u)
            j = rng.uniform(-.5, .5)
            tip = (s * (.080 + .098 * u + j * .010), 1.358 + .044 * u ** 2 + .012 * (i % 3) + j * .008)
            lock((s * math.cos(a0) * .104, 1.560 + math.sin(a0) * .094), (s * (.118 + .088 * u), 1.462 + .176 * u), tip, rng.uniform(.026, .038), .066 - .0006 * (i % 7))
        # and the few that never do as they are told
        for i in range(7):
            u = rng.uniform(.25, 1)
            b = (s * (.110 + .100 * u), 1.372 + .05 * u + rng.uniform(-.02, .02))
            lock((s * .10, 1.58), (s * (.140 + .090 * u), 1.48 + .15 * u), b, .0055, .060)
    reg(B, 'sleep_hair', None)


asleep()


def hat():
    """Hers, with nobody in it: where a head was, it has gone soft."""
    rng = random.Random(9)
    B = MB()
    cuff = [oval((0, 0, z), rx, ry, 30, 2.2, tilt) for z, rx, ry, tilt in ((.004, .104, .100, 0), (.0, .116, .112, 0), (.018, .121, .117, .04), (.046, .118, .114, .10), (.055, .108, .104, .12))]
    B.loft(cuff, 'orange')
    crown = [oval((x, y, z), rx, ry, 30, 2.0, tilt) for x, y, z, rx, ry, tilt in ((0, 0, .050, .108, .104, .12), (.004, .002, .074, .110, .106, .16), (.014, .004, .098, .100, .096, .24), (.030, .006, .114, .072, .070, .34), (.046, .008, .121, .036, .036, .40))]
    B.loft(crown, 'orange')
    for i in range(60):
        B.paint(cuff, [(i / 60, 1.1), (i / 60 + .003, 3.3)], .0024, 'knit', n=4)
    for i in range(26):
        B.paint(crown, [(i / 26 + .01, .3), (i / 26 + .02, 3.6 - .8 * (i % 2))], .0030, 'knit', n=6)
    pom = MB().ellipsoid((0, 0, 0), .045, 'orange', 12, 8)
    for p in pom.v:
        p *= 1 + rng.uniform(-.13, .16)
    B.merge(pom, Matrix.Translation((.070, .010, .134)))
    reg(B, 'hat_off', 50)


hat()


# ---------------------------------------------------------------------------
# The cat
# ---------------------------------------------------------------------------
GINGER, TABBY, WHITE = 'ginger', 'tabby', 'paper'


def skull(k):
    """Rings of its head from chin to crown: height, half width, half depth, how far back."""
    return [(-.044 * k, .018 * k, .020 * k, -.022 * k), (-.038 * k, .032 * k, .034 * k, -.014 * k), (-.026 * k, .045 * k, .044 * k, -.006 * k), (-.008 * k, .0555 * k, .050 * k, 0),
            (.012 * k, .0560 * k, .051 * k, .002 * k), (.028 * k, .0490 * k, .046 * k, .004 * k), (.040 * k, .0360 * k, .035 * k, .006 * k), (.047 * k, .0180 * k, .018 * k, .008 * k)]


def cat_head(shut=False, wide=1.0):
    """It looks at us. The middle of its head is where its neck joins on."""
    rng = random.Random(31)
    B = MB()
    rings = [oval((0, y, z), rx, ry, 28, 2.1) for z, rx, ry, y in skull(1)]
    B.loft(rings, GINGER)
    # which point of the head is at (x, z), seen from the front
    def on_face(x, z, lift=.001):
        rows = skull(1)
        i = max(0, min(len(rows) - 2, next((j for j in range(len(rows) - 1) if rows[j + 1][0] >= z), len(rows) - 2)))
        t = (z - rows[i][0]) / (rows[i + 1][0] - rows[i][0])
        rx, ry, yy = [rows[i][c] + (rows[i + 1][c] - rows[i][c]) * t for c in (1, 2, 3)]
        q = min(abs(x) / rx, .985)
        return V(x, yy - ry * (1 - q ** 2.1) ** (1 / 2.1) - lift, z)

    def paint(pts, mat, lift):
        mid = (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))
        big = max(p[0] for p in pts) - min(p[0] for p in pts) > .03
        if big:
            pts = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for a, b in zip(pts, pts[1:] + pts[:1]) for t in (0, .5)]
        m = 6 if big else 3
        vs = [on_face(*mid, lift)]
        for r in range(1, m + 1):
            vs += [on_face(mid[0] + (x - mid[0]) * r / m, mid[1] + (z - mid[1]) * r / m, lift) for x, z in pts]
        n = len(pts)
        fs = [(0, i + 1, (i + 1) % n + 1) for i in range(n)]
        for r in range(m - 1):
            a, b = 1 + r * n, 1 + (r + 1) * n
            fs += [(a + i, b + i, b + (i + 1) % n, a + (i + 1) % n) for i in range(n)]
        B.add(vs, fs, mat)
    # white from between its eyes down over the nose and the cheeks
    half = [(0, .030), (.0045, .016), (.0085, .002), (.017, -.005), (.030, -.010), (.039, -.018), (.041, -.027), (.034, -.036), (.018, -.0425), (0, -.0435)]
    paint([(x, z) for x, z in half[::-1]] + [(-x, z) for x, z in half[1:-1]], WHITE, .0009)
    # muzzle: two cushions and a chin
    for s in (1, -1):
        B.ellipsoid((s * .0115, -.0515, -.0175), (.0155, .0135, .0105), WHITE, 12, 8)
    B.ellipsoid((0, -.0470, -.0295), (.0120, .0110, .0075), WHITE, 10, 6)
    B.loft([[V(x * w, y, z) for x in (-1, 0, 1)] for w, y, z in ((.0062, -.0655, -.0070), (.0050, -.0668, -.0100), (.0004, -.0655, -.0142))], 'lip', closed=False)
    nose = [(-.0066, -.0062), (.0066, -.0062), (.0040, -.0115), (0, -.0140), (-.0040, -.0115)]
    flat(B, [(x, z) for x, z in nose[::-1]], -.0672, 'lip')
    for s in (1, -1):
        pts = [(0, -.0140), (s * .0030, -.0205), (s * .0100, -.0222), (s * .0165, -.0190)]
        for a, b in zip(pts, pts[1:]):
            p, q = V(a[0], -.0668 + abs(a[0]) * .32, a[1]), V(b[0], -.0668 + abs(b[0]) * .32, b[1])
            B.tube([p, q], [.0009, .0007], 5, 'ink')
        # stripes: three over the forehead, two across each cheek
        for x0, z0, x1, z1, w in ((.008, .026, .0055, .044, .0052), (.020, .025, .017, .041, .0046), (.043, .006, .054, .004, .0036), (.042, -.002, .0535, -.007, .0034)):
            d = V(x1 - x0, z1 - z0, 0)
            n_ = V(-d.y, d.x, 0).normalized() * w / 2
            quad = [(s * x0, z0), (s * (x0 + d.x * .5 - n_.x), z0 + d.y * .5 - n_.y), (s * x1, z1), (s * (x0 + d.x * .5 + n_.x), z0 + d.y * .5 + n_.y)]
            paint(quad if (quad[1][0] - quad[0][0]) * (quad[2][1] - quad[0][1]) - (quad[2][0] - quad[0][0]) * (quad[1][1] - quad[0][1]) > 0 else quad[::-1], TABBY, .0008)
        # ears, pink on the inside
        base = V(s * .0325, .004, .030)
        tip = V(s * .0520, .006, .0860)
        ring = lambda c, w, d: [c + V(s * math.cos(TAU * i / 10) * w * .92, math.sin(TAU * i / 10) * d, -math.cos(TAU * i / 10) * w * .42) for i in range(10)]
        B.loft([ring(base + V(0, 0, -.006), .0225, .0120), ring(base.lerp(tip, .35), .0180, .0085), ring(base.lerp(tip, .72), .0090, .0048), ring(tip, .0012, .0010)], GINGER)
        inner = [base + V(-s * .0125, -.0125, .004), base + V(s * .0120, -.0110, -.006), base.lerp(tip, .84) + V(0, -.0050, 0)]
        B.add(inner, [(0, 1, 2) if s > 0 else (0, 2, 1)], 'blush')
        # whiskers
        for dz, out, drop in () if shut else ((.002, .060, .006), (-.003, .064, -.006), (-.008, .056, -.018)):
            B.tube([(s * .018, -.060, -.0165 + dz * .6), (s * (.018 + out * .5), -.056, -.0150 + dz + drop * .3), (s * (.018 + out), -.044, -.0165 + dz + drop)], [.00075, .0006, .0002], 4, 'paper')
        # eyes: at this hour they are nearly all pupil
        ex, ez, rx, rz = .0235, .0040, .0108, .0100
        if shut:
            arc = [(ex + math.cos(math.radians(a)) * .0135, ez - .001 + math.sin(math.radians(a)) * .0070) for a in range(195, 346, 15)]
            for a, b in zip(arc, arc[1:]):
                B.tube([on_face(s * a[0], a[1], .0008), on_face(s * b[0], b[1], .0008)], .0019, 5, 'ink')
            continue
        # the lid is a little lower on the inside, and that is all the expression it has
        egg = lambda q: [(s * ex + math.cos(TAU * i / 22) * rx * q, ez + math.sin(TAU * i / 22) * rz * q * (1 if math.sin(TAU * i / 22) < 0 else .82 + .16 * s * math.cos(TAU * i / 22))) for i in range(22)]
        paint(egg(1.20), 'ink', .0012)
        paint(egg(1.0), 'tactile', .0019)
        paint([(s * ex + math.cos(TAU * i / 18) * .0066 * wide, ez - .0006 + math.sin(TAU * i / 18) * .0076) for i in range(18)], 'ink', .0026)
        paint([(s * ex + .0026 + math.cos(TAU * i / 10) * .0021, ez + .0030 + math.sin(TAU * i / 10) * .0022) for i in range(10)], 'paper', .0034)
    return B


reg(cat_head(), 'cat_head', 60)


def fur(B, way, mat, belly=None, seg=18, stripes=(), sq=2.0):
    """A body along a line of (x, z, half height, half width). belly: how much of it is white underneath, 0..1."""
    pts = [V(x, 0, z) for x, z, _, _ in way]
    rings = []
    for i, (x, z, h, w) in enumerate(way):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        up = V(-d.z, 0, d.x)
        if up.z < 0 and abs(d.x) > .2:
            up = -up
        rings.append([pts[i] + up * math.sin(TAU * k / seg) * h + V(0, 1, 0) * math.cos(TAU * k / seg) * w for k in range(seg)])
    B.loft(rings, mat)
    if belly:
        # u = .75 is straight down
        m = len(rings) - 1
        for a in range(m * 3):
            v0, v1 = a / 3, (a + 1) / 3
            k0, k1 = (belly(v / m) for v in (v0, v1))
            if k0 <= 0 and k1 <= 0:
                continue
            n = 8
            row = lambda v, k: [on(rings, .75 + (j / n - .5) * max(k, .02), v) for j in range(n + 1)]
            p, q = row(v0, k0), row(v1, k1)
            vs = [c + nn * .0012 for c, nn in p] + [c + nn * .0012 for c, nn in q]
            fs = []
            for j in range(n):
                f = (j, j + 1, j + n + 2, j + n + 1)
                e = (vs[f[1]] - vs[f[0]]).cross(vs[f[3]] - vs[f[0]])
                fs.append(f if e.dot(p[j][1]) > 0 else f[::-1])
            B.add(vs, fs, WHITE)
    for v, w, reach in stripes:
        for s in (1, -1):
            B.paint(rings, [(.25, v), (.25 + s * reach * .5, v + .06), (.25 + s * reach, v + .02)], w, TABBY, n=8, lift=.0016)
    return rings


def leg(B, pts, r, sock=.45, mat=GINGER):
    """Down to a white paw."""
    B.tube(pts, r, 10, mat)
    a, b = V(pts[-2]), V(pts[-1])
    c = a.lerp(b, 1 - sock)
    k = r[-2] + (r[-1] - r[-2]) * (1 - sock)
    B.tube([c, b], [k + .0014, r[-1] + .0016], 10, WHITE)
    way = V(-1, 0, 0)
    B.ellipsoid(b + way * .008 + V(0, 0, .001), (.019, .0135, .0105), WHITE, 12, 7)


def tail(B, pts, r=.0125):
    """With rings round it."""
    n = len(pts)
    B.tube(pts, [r * (1.1 - .15 * i / n) for i in range(n - 1)] + [r * .5], 9, GINGER)
    for i in range(1, n - 1, 2):
        a, b = V(pts[i]), V(pts[i]).lerp(V(pts[i + 1]), .45)
        B.tube([a, b], r * 1.12, 9, TABBY)


def cats():
    """Its body, looking to the left, in the handful of attitudes that it can be bothered with. The head goes on in the game."""
    # two steps of a walk, and it only needs the two
    for name, a in (('cat_walk_a', 1), ('cat_walk_b', -1)):
        B = MB()
        fur(B, [(-.165, .232, .022, .020), (-.145, .222, .045, .036), (-.100, .200, .060, .046), (-.030, .192, .060, .050), (.050, .194, .060, .052), (.110, .200, .056, .046), (.145, .204, .034, .030), (.158, .206, .012, .012)],
            GINGER, lambda t: .36 if t < .45 else .30 * (1 - t) * 1.6, stripes=[(2.3, .012, .20), (3.0, .013, .22), (3.7, .013, .22), (4.4, .012, .20), (5.0, .010, .18)])
        for y, s in ((-.028, 1), (.028, -1)):
            k = a * s
            leg(B, [(-.105, y, .180), (-.108 - .022 * k, y, .095), (-.110 - .052 * k, y, .014 + (.022 if k < 0 else 0))], [.030, .0155, .0115])
            leg(B, [(.105, y, .190), (.122 + .018 * k, y, .105), (.118 + .046 * k, y, .060), (.108 + .050 * k, y, .014 + (.020 if k > 0 else 0))], [.040, .022, .0130, .0115])
        sway = .016 * a
        tail(B, [(.148, 0, .212), (.176, sway * .2, .258), (.188, sway * .6, .320), (.180, sway, .380), (.166, sway * .8, .430), (.170, sway * .5, .474), (.194, sway * .2, .498), (.220, 0, .488), (.228, 0, .462)])
        reg(B, name, 50)

    # standing, and leaning on somebody: the near foreleg is a thing of its own, see below
    B = MB()
    fur(B, [(-.168, .226, .022, .020), (-.156, .219, .038, .031), (-.140, .211, .051, .041), (-.118, .199, .060, .047), (-.085, .191, .062, .049), (-.034, .190, .060, .050), (.010, .195, .061, .052), (.046, .200, .062, .054), (.080, .205, .062, .052), (.108, .208, .060, .049), (.132, .209, .046, .040), (.150, .208, .030, .026), (.160, .206, .012, .012)],
        GINGER, seg=26, stripes=[(4.2, .012, .20), (5.0, .013, .22), (5.9, .013, .22), (6.8, .012, .20), (7.8, .010, .18)])
    B.ellipsoid((-.136, 0, .194), (.048, .0395, .056), WHITE, 22, 14, rot(0, -28, 0))
    B.ellipsoid((-.040, 0, .158), (.110, .0410, .034), WHITE, 24, 12)
    leg(B, [(-.100, .030, .185), (-.110, .030, .125), (-.116, .030, .066)], [.030, .0165, .0120], .62)
    for y, k in ((-.030, .6), (.030, -.5)):
        leg(B, [(.105, y, .194), (.120 + .018 * k, y, .108), (.120 + .040 * k, y, .060), (.108 + .044 * k, y, .014)], [.042, .023, .0130, .0115])
    tail(B, [(.150, 0, .214), (.186, .004, .250), (.214, .010, .305), (.216, .012, .365), (.196, .008, .415), (.192, .002, .460), (.214, -.004, .488), (.238, -.006, .480)])
    reg(B, 'cat_reach', 50)

    # sitting up, with its tail round its feet
    B = MB()
    fur(B, [(-.078, .262, .020, .020), (-.066, .240, .042, .036), (-.044, .190, .058, .047), (-.016, .130, .074, .056), (.012, .082, .078, .062), (.030, .046, .056, .056), (.036, .022, .030, .036)],
        GINGER, lambda t: .46 - .30 * t, stripes=[(2.0, .012, .18), (2.7, .013, .20), (3.4, .014, .20), (4.1, .013, .18)])
    for y in (-.022, .022):
        leg(B, [(-.072, y, .170), (-.082, y, .080), (-.084, y, .012)], [.026, .0150, .0115])
    for s in (1, -1):
        B.ellipsoid((.012, s * .046, .052), (.050, .024, .046), GINGER, 14, 8)
        B.ellipsoid((-.048, s * .050, .0115), (.026, .0135, .0105), WHITE, 12, 7)
    tail(B, [(.064, 0, .020), (.098, -.020, .015), (.104, -.062, .014), (.066, -.094, .014), (.010, -.100, .014), (-.044, -.086, .014), (-.078, -.066, .014)])
    reg(B, 'cat_sit', 50)

    # one foreleg, put out to see whether she is still alive: a metre... no, twenty centimetres of it, to the left
    B = MB()
    B.ellipsoid((.004, 0, .002), (.040, .030, .040), GINGER, 20, 12)
    B.tube([(.004, 0, .002), (-.025, 0, .004), (-.06, 0, .004), (-.12, 0, .0), (-.170, 0, -.002)], [.034, .029, .0235, .0185, .0160], 18, GINGER)
    B.tube([(-.055, 0, .004), (-.06, 0, .004), (-.12, 0, .0), (-.172, 0, -.002)], [.0238, .0250, .0200, .0172], 18, WHITE)
    B.ellipsoid((-.184, 0, -.001), (.024, .0215, .0195), WHITE, 14, 9)
    for y in (-.0125, -.0042, .0042, .0125):
        B.ellipsoid((-.2015, y, -.003 + abs(y) * .1), (.0095, .0058, .0105), WHITE, 9, 6)
    for y in (-.0083, 0, .0083):
        B.tube([(-.2090, y, .004), (-.2030, y, .0135)], [.0004, .0008], 4, 'ink')
    reg(B, 'cat_arm', 60)

    # curled up, from above: stood on end, like the bed it is on. Asleep before anybody
    B = MB()
    K, spine = 50, []
    for i in range(K):
        t = i / (K - 1)
        a = math.radians(160 - 290 * t)
        w = .040 + .030 * smoothstep(0, .34, t) + .007 * math.exp(-((t - .74) / .13) ** 2) - .046 * smoothstep(.84, 1, t)
        spine.append((V(math.cos(a) * .084, 0, math.sin(a) * .080), w, a))
    loops = [[c + V(math.cos(a), 0, math.sin(a)) * math.cos(TAU * k / 20) * w + V(0, -1, 0) * math.sin(TAU * k / 20) * w * .78 for k in range(20)] for c, w, a in spine]
    B.loft(loops, GINGER)
    B.ellipsoid((.0, .006, .0), (.060, .044, .058), GINGER, 20, 10)
    B.ellipsoid((-.056, .004, .000), (.058, .040, .062), GINGER, 20, 10)
    for t in (.24, .32, .40, .48, .56, .64):
        v = t * (K - 1)
        B.paint(loops, [(.005, v), (.11, v + 1.1), (.21, v + .5)], .012, TABBY, n=9, lift=.0016)
    # a thigh, two white feet, and a tail to keep its nose warm
    B.ellipsoid((.022, -.026, -.056), (.060, .038, .046), GINGER, 20, 10, rot(0, 24, 0))
    B.ellipsoid((-.036, -.056, -.030), (.030, .015, .014), WHITE, 14, 8, rot(0, -18, 0))
    B.ellipsoid((-.030, -.050, .004), (.028, .014, .013), WHITE, 14, 8, rot(0, 10, 0))
    way = [(-.046 - .004, -.030, -.066), (-.082, -.040, -.050), (-.108, -.046, -.020), (-.116, -.050, .014), (-.106, -.054, .042), (-.090, -.058, .056)]
    fine = []
    for a, b in zip(way, way[1:]):
        fine += [V(a).lerp(V(b), q / 3) for q in range(3)]
    tail(B, fine + [V(way[-1])], .0165)
    h = cat_head(shut=True)
    B.merge(h, Matrix.Translation((-.040, -.062, .050)) @ rot(-6, 58, 0))
    reg(B, 'cat_curl', 60)


cats()

for o, t in KIT:
    print('%-14s %6d tris' % (o.name, t))
if not arg('noexport'):
    export('evening.glb', [o for o, _ in KIT])

out = arg('preview')
if out:
    D = {o.name: o for o, _ in KIT}

    def shot(name, show, eye, at, lens=50, res=(700, 500), **kw):
        for o, _ in KIT:
            o.hide_render = o.name not in show
        for n, m in kw.items():
            D[n].matrix_world = m
        preview(os.path.join(out, 'eve_%s.png' % name), eye, at, lens=lens, res=res)
        for n in kw:
            D[n].matrix_world = Matrix.Identity(4)
    T = Matrix.Translation
    shot('ball', ['ball'], (0, -5, .4), (0, 0, 0))
    shot('lens', ['lens', 'lens_iris'], (0, -4.2, -.1), (0, 0, -.2), 60)
    shot('palm', ['palm', 'rays'], (0, -1.6, .05), (0, 0, .05), 50, rays=T((0, .3, .06)))
    shot('car', ['carside'], (0, -4.2, 1.55), (0, 0, 1.55), 45, (900, 560))
    shot('blocks', ['night_a', 'night_b', 'night_c', 'night_eyes', 'eye_l', 'eye_r', 'nightlamp', 'nightroad'], (0, -46, 5), (0, 0, 9), 42, (1200, 560), night_a=T((-11, 0, 0)), night_b=T((12.5, 0, 0)), night_c=T((-20.5, 0, 0)), nightlamp=T((-3, -1, 0)))
    shot('door', ['homedoor', 'homedoor_leaf'], (.8, -5, 1.3), (0, 0, 1.05), 50, homedoor_leaf=T((.47, 0, 0)) @ rot(0, 0, 70))
    shot('room', ['room', 'bed', 'pillow', 'bedside'], (0, -8.5, 1.5), (0, 0, 1.1), 32, (900, 600), bed=T((.25, -.55, 0)), pillow=T((1.05, -.55, .48)), bedside=T((-1.3, -.35, 0)))
    shot('bed', ['bed', 'pillow', 'bedside', 'hat_off'], (.1, -4, 1.0), (0, 0, .4), 50, (900, 560), pillow=T((.76, 0, .48)), bedside=T((-1.4, 0, 0)), hat_off=T((-1.28, -.05, .57)))
    shot('asleep', ['sleep_sheet', 'sleep_pillow', 'sleep_blanket', 'sleep_hair', 'cat_curl'], (0, -2.6, 1.45), (0, 0, 1.42), 60, (900, 560), cat_curl=T((.33, .05, 1.22)))
    shot('cat_head', ['cat_head'], (.08, -.55, .05), (0, 0, .01), 60)
    shot('cat_side', ['cat_head'], (-.5, -.22, .05), (0, 0, .01), 60)
    for n, h in (('cat_walk_a', (-.185, 0, .262)), ('cat_sit', (-.088, 0, .300))):
        shot(n, [n, 'cat_head'], (-.25, -1.25, .32), (0, 0, .22), 50, cat_head=T(h) @ rot(0, 0, -62))
    shot('cat_arm', ['cat_arm'], (-.1, -.7, .12), (-.1, 0, 0), 60)
    shot('mount', ['peak_a', 'peak_b'], (0, -150, 30), (0, 0, 22), 42, (1000, 520), peak_b=T((74, 50, 0)))
    shot('hill', ['hill', 'bar_rest'], (30, -120, 0), (30, 0, -4), 50, (1000, 400), bar_rest=T((64, 0, 0)) @ Matrix.Diagonal((22, 1, 1, 1)))
    shot('desk', ['desk'], (0, -2.6, 1.6), (0, 0, .8), 32)
    shot('lamp', ['walllamp', 'mask_bell'], (.5, -2.5, .3), (0, 0, 0), 40, mask_bell=T((0, 1, 0)))
    print('PREVIEW', out)
