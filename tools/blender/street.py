"""Street kit: facades, ground, trees, vehicles, clutter and obstacles for the walk-up estate.

Facades are authored for the right-hand side (street at x < 0, wall at x = 0); the game spins them for the left.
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
# Facades
# ---------------------------------------------------------------------------
def window(B, y, z, w, h, rng, frame='pale', cage=False, lit=False):
    g = 'glasslit' if lit else 'glass'
    B.bbox((-.02, y - w / 2, z), (.10, y + w / 2, z + h), g)
    t = .07
    for a, b in (((-.07, y - w / 2 - t, z - t), (.05, y + w / 2 + t, z)), ((-.07, y - w / 2 - t, z + h), (.05, y + w / 2 + t, z + h + t)),
                 ((-.07, y - w / 2 - t, z), (.05, y - w / 2, z + h)), ((-.07, y + w / 2, z), (.05, y + w / 2 + t, z + h)),
                 ((-.05, y - .03, z), (.05, y + .03, z + h)), ((-.05, y - w / 2, z + h * .66), (.05, y + w / 2, z + h * .66 + .05))):
        B.bbox(a, b, frame)
    B.bbox((-.17, y - w / 2 - .12, z - .15), (.05, y + w / 2 + .12, z - .07), 'kerb')
    if cage:
        d = .42
        n = max(4, int(w / .2))
        for i in range(n + 1):
            yy = y - w / 2 - .08 + (w + .16) * i / n
            B.bbox((-d - .012, yy - .012, z - .1), (-d + .012, yy + .012, z + h + .06), 'char')
        for zz in (z - .1, z + h * .45, z + h + .06):
            B.bbox((-d, y - w / 2 - .09, zz - .016), (-d + .03, y + w / 2 + .09, zz + .016), 'char')
            for yy in (y - w / 2 - .08, y + w / 2 + .08):
                B.bbox((-d, yy - .013, zz - .013), (0, yy + .013, zz + .013), 'char')
        if rng.random() < .7:     # the things people keep on the bars
            B.rbox((-.25, y + rng.uniform(-w / 3, w / 3), z + .05), (.24, .32, .26), rng.choice(['brick', 'fog', 'wood', 'rust']), .03)


def ac(B, y, z):
    B.rbox((-.24, y, z), (.34, .84, .58), 'pale', .04)
    B.cyl((-.42, y - .1, z), (-.405, y - .1, z), .21, .21, 10, 'slate')
    B.bbox((-.36, y - .38, z - .36), (0, y - .33, z - .3), 'char')
    B.bbox((-.36, y + .33, z - .36), (0, y + .38, z - .3), 'char')
    B.tube([(-.1, y + .44, z - .1), (-.05, y + .54, z - .3), (-.04, y + .54, z - 1.3)], .022, 5, 'pale')


def laundry(B, y0, y1, z, rng, depth=.75):
    B.cyl((-depth, y0, z), (-depth, y1, z), .015, .015, 4, 'char')
    y = y0 + .15
    while y < y1 - .35:
        w = rng.uniform(.28, .5)
        h = rng.uniform(.45, .85)
        c = rng.choice(['cream', 'slate', 'pale', 'denim', 'coat2', 'busblue'])
        B.add([(-depth, y, z), (-depth, y + w, z), (-depth - .02, y + w * 1.04, z - h), (-depth + .03, y - w * .03, z - h),
               (-depth + .03, y, z), (-depth + .03, y + w, z), (-depth + .03, y + w * 1.04, z - h), (-depth + .07, y - w * .03, z - h)],
              [(0, 3, 2, 1), (4, 5, 6, 7), (0, 4, 7, 3), (1, 2, 6, 5), (3, 7, 6, 2)], c)
        y += w + rng.uniform(.05, .3)


def facade(name, seed, wall, trim, shops=(), floors=6, L=14.0, D=9.0):
    rng = random.Random(seed)
    B = MB()
    FH = 2.85
    H = floors * FH + .4
    B.bbox((0, -L / 2, 0), (D, L / 2, H), wall)
    B.bbox((-.06, -L / 2, 0), (0, L / 2, .9), 'slate')
    for f in range(1, floors):
        B.bbox((-.035, -L / 2, f * FH + .28), (0, L / 2, f * FH + .38), trim)
    B.bbox((-.28, -L / 2 - .02, H), (D, L / 2 + .02, H + .22), trim)
    B.bbox((-.12, -L / 2, H + .22), (.12, L / 2, H + .85), wall)
    # rooftop clutter
    for _ in range(3):
        y = rng.uniform(-L / 2 + 1, L / 2 - 1)
        if rng.random() < .5:
            B.cyl((2, y, H + .3), (2, y, H + 1.9), .75, .75, 10, 'fog')
        else:
            B.box((1.6, y, H + 1.05), (1.6, 1.9, .1), 'glass', r=(0, 28, 0))
            B.cyl((2.3, y - .95, H + 1.55), (2.3, y + .95, H + 1.55), .16, .16, 7, 'pale')
        B.cyl((1, y + 1.2, H), (1, y + 1.2, H + 2.6), .03, .02, 4, 'char')
        B.bbox((.98, y + .8, H + 2.2), (1.02, y + 1.6, H + 2.25), 'char')
    # stair bay
    B.bbox((-.10, -1.35, .9 if shops else 0), (0, 1.35, H), trim)
    for f in range(floors):
        z = f * FH + (2.75 if f == 0 else 2.0)
        if z + .8 < H:
            B.bbox((-.13, -.62, z), (-.06, .62, z + .85), 'glass')
            B.bbox((-.16, -.03, z), (-.1, .03, z + .85), 'pale')
            B.bbox((-.18, -.72, z - .1), (-.08, .72, z), 'kerb')
    if not shops:
        B.bbox((-.16, -.95, 0), (.02, .95, 2.25), 'char')
        B.bbox((-.2, -.80, .05), (-.12, -.04, 2.12), 'rust')
        B.bbox((-.2, .04, .05), (-.12, .80, 2.12), 'brick')
        B.bbox((-1.25, -1.45, 2.38), (0, 1.45, 2.56), 'kerb')
        B.bbox((-.9, -1.3, 0), (0, 1.3, .16), 'kerb')
        B.merge(text('%d号楼' % rng.randint(2, 38), .62, .02, 'cream', Matrix.Translation((-.12, 2.35, 2.2)) @ FACE_STREET))
    # columns of windows either side of the stair
    cols = [(-5.45, 1.7), (-2.95, 1.35), (2.95, 1.35), (5.45, 1.7)]
    balc = rng.sample([0, 3], 1)[0]
    for ci, (y, w) in enumerate(cols):
        for f in range(floors):
            z = f * FH + 1.18
            if f == 0 and shops:
                continue
            if ci == balc and f > (1 if shops else 0):       # (not down over the shop signs)
                bw, bd = 2.5, .95
                zb = f * FH + .32
                B.bbox((-bd, y - bw / 2, zb), (0, y + bw / 2, zb + .95), rng.choice([wall, trim, 'pale', 'fog']))
                B.bbox((-bd + .04, y - bw / 2 + .04, zb + .95), (0, y + bw / 2 - .04, zb + 2.3), 'glasslit' if rng.random() < .14 else 'glass')
                B.bbox((-bd - .03, y - bw / 2 - .03, zb + 2.3), (0, y + bw / 2 + .03, zb + 2.42), trim)
                for i in range(5):
                    yy = y - bw / 2 + .03 + (bw - .06) * i / 4
                    B.bbox((-bd, yy - .03, zb + .95), (-bd + .06, yy + .03, zb + 2.3), 'pale')
                B.bbox((-bd, y - bw / 2, zb + 1.72), (-bd + .05, y + bw / 2, zb + 1.78), 'pale')
                if rng.random() < .4:
                    laundry(B, y - bw / 2, y + bw / 2, zb + 2.2, rng, bd + .3)
                continue
            window(B, y, z, w, 1.42, rng, rng.choice(['pale', 'pale', 'fog']), cage=(f < 2 or rng.random() < .28), lit=rng.random() < .13)
            if rng.random() < .55:
                ac(B, y + (w / 2 + .72) * (1 if rng.random() < .5 else -1) * (1 if abs(y) < 5 else -math.copysign(1, y)), z + .1)
    for y in (-4.1, 4.15, -L / 2 + .1):
        B.cyl((-.09, y, 0), (-.09, y, H), .06, .06, 6, rng.choice(['fog', 'steel']))
        for f in range(floors):
            B.bbox((-.16, y - .09, f * FH + 1.5), (0, y + .09, f * FH + 1.56), 'steel')
    # slack cables stapled across the wall
    for k in range(3):
        z0 = rng.uniform(3.0, 3.6) + k * .16
        B.tube([(-.13, -L / 2 + L * i / 8, z0 - .10 * math.sin(math.pi * (i % 2))) for i in range(9)], .016, 3, 'ink')
    if shops:
        n = len(shops)
        for i, (label, bg, fg) in enumerate(shops):
            y0, y1 = -L / 2 + L * i / n + .12, -L / 2 + L * (i + 1) / n - .12
            B.bbox((-.42, y0, 2.62), (0, y1, 3.52), bg)
            B.bbox((-.46, y0 - .02, 2.58), (-.4, y1 + .02, 2.64), 'char')
            B.merge(text(label, 1.02 if len(label) < 4 else .86, .03, fg, Matrix.Translation((-.44, (y0 + y1) / 2, 3.07)) @ FACE_STREET))
            kind = rng.choice(['shutter', 'open', 'open', 'shutter'])
            if kind == 'shutter':
                for k in range(9):
                    B.bbox((-.05 - .03 * (k % 2), y0 + .2, .12 + k * .27), (0, y1 - .2, .12 + (k + 1) * .27), 'fog' if k % 2 else 'steel')
            else:
                B.bbox((-.03, y0 + .2, .1), (0, y1 - .2, 2.5), 'glasslit' if rng.random() < .5 else 'glass')
                for t in (0, .33, .66, 1):
                    yy = y0 + .2 + (y1 - y0 - .4) * t
                    B.bbox((-.09, yy - .045, .1), (0, yy + .045, 2.5), 'pale')
                B.box((-.75, (y0 + y1) / 2, 2.42), (1.35, y1 - y0 - .1, .05), rng.choice(['busblue', 'red', 'fog']), r=(0, -16, 0))
                for _ in range(3):
                    B.rbox((-.45, rng.uniform(y0 + .5, y1 - .5), .22), (.42, .5, .42), rng.choice(['wood', 'brick', 'pale', 'fog']), .03)
    return reg(B, name)


facade('facade_a', 3, 'ochre', 'cream')
facade('facade_b', 8, 'concrete', 'pale', shops=(('早点', 'red', 'cream'), ('烟酒超市', 'slate', 'paper'), ('理发', 'busblue', 'paper')))
facade('facade_c', 21, 'tile', 'cream')
facade('facade_d', 14, 'concrete', 'ochre', shops=(('药店', 'pale', 'ink'), ('水果', 'coat2', 'cream'), ('修车', 'fog', 'ink')))


# gable end with an alley and a wall between blocks
def gap():
    B = MB()
    B.bbox((.6, -3, 0), (.85, 3, 2.3), 'concrete')
    B.bbox((.5, -3.02, 2.3), (.95, 3.02, 2.42), 'kerb')
    for y in (-2.9, 0, 2.9):
        B.bbox((.48, y - .2, 0), (.97, y + .2, 2.55), 'tile')
    B.merge(text('注意安全', .62, .015, 'red', Matrix.Translation((.59, 0, 1.35)) @ FACE_STREET))
    B.rbox((-.1, -1.9, .55), (.9, 1.1, 1.0), 'leaf', .06)
    B.rbox((-.1, -1.9, 1.09), (.98, 1.18, .12), 'char', .04)
    B.rbox((-.1, -.6, .55), (.9, 1.1, 1.0), 'slate', .06)
    B.rbox((-.1, -.6, 1.09), (.98, 1.18, .12), 'char', .04)
    return reg(B, 'gap')


gap()


def tower(name, floors, w, d, wall, seed):
    rng = random.Random(seed)
    B = MB()
    H = floors * 2.9
    B.bbox((-w / 2, -d / 2, 0), (w / 2, d / 2, H), wall)
    B.bbox((-w / 2 - .3, -d / 2 - .3, H), (w / 2 + .3, d / 2 + .3, H + .8), 'pale')
    B.bbox((-w * .18, -d * .25, H + .8), (w * .18, d * .25, H + 4), wall)
    for sgn in (-1, 1):
        for i in range(3):
            y = -d / 2 + d * (i + .5) / 3
            B.bbox((sgn * (w / 2 + .12) - .12, y - d * .12, 1), (sgn * (w / 2 + .12) + .12, y + d * .12, H - .6), 'glass')
            for f in range(0, floors, 1):
                B.bbox((sgn * (w / 2 + .3) - .12, y - d * .13, f * 2.9 + .5), (sgn * (w / 2 + .3) + .12, y + d * .13, f * 2.9 + 1.35), 'pale' if (f + i) % 5 else 'fog')
        for i in range(2):
            x = -w / 2 + w * (i + .5) / 2
            B.bbox((x - w * .13, sgn * (d / 2 + .1) - .1, 1), (x + w * .13, sgn * (d / 2 + .1) + .1, H - .6), 'glass')
            for f in range(floors):
                B.bbox((x - w * .14, sgn * (d / 2 + .25) - .1, f * 2.9 + .5), (x + w * .14, sgn * (d / 2 + .25) + .1, f * 2.9 + 1.35), 'pale')
    return reg(B, name, None)


tower('tower_a', 24, 13, 22, 'ochre', 1)
tower('tower_b', 18, 12, 26, 'tile', 2)


def slab():
    """Cheap walk-up block for the title's endless estate."""
    B = MB()
    L, D, H = 46, 9, 17
    B.bbox((-L / 2, -D / 2, 0), (L / 2, D / 2, H), 'ochre')
    B.bbox((-L / 2 - .2, -D / 2 - .2, H), (L / 2 + .2, D / 2 + .2, H + .5), 'cream')
    for f in range(6):
        for s in (-1, 1):
            B.bbox((-L / 2 + 1, s * (D / 2 + .03) - .04, f * 2.8 + 1.0), (L / 2 - 1, s * (D / 2 + .03) + .04, f * 2.8 + 2.4), 'glass')
            if f:
                B.bbox((-L / 2, s * (D / 2 + .08) - .06, f * 2.8 + .2), (L / 2, s * (D / 2 + .08) + .06, f * 2.8 + .45), 'cream')
    for i in range(16):
        x = -L / 2 + L * (i + .5) / 16
        for s in (-1, 1):
            B.bbox((x - (.75 if i % 4 else 1.2), s * (D / 2 + .1) - .08, 0), (x + (.75 if i % 4 else 1.2), s * (D / 2 + .1) + .08, H), 'ochre')
    for i in range(6):
        x = -L / 2 + L * (i + .5) / 6
        B.bbox((x - 1.2, -1.2, H + .5), (x + 1.2, 1.2, H + 2.0), 'pale')
    return reg(B, 'slab', None)


slab()


# ---------------------------------------------------------------------------
# Ground
# ---------------------------------------------------------------------------
def crack(B, rng, x, y, n, step, mat='char', w=.017):
    a = rng.uniform(0, TAU)
    pts = [V(x, y, 0)]
    for _ in range(n):
        a += rng.uniform(-.8, .8)
        pts.append(pts[-1] + V(math.cos(a), math.sin(a), 0) * step * rng.uniform(.5, 1.3))
    for p, q in zip(pts, pts[1:]):
        d = (q - p).normalized()
        s = V(-d.y, d.x, 0) * w * rng.uniform(.3, 1)
        z = V(0, 0, .006)
        B.add([p - s + z, q - s * .5 + z, q + s * .5 + z, p + s + z], [(0, 1, 2, 3)], mat)


def blob(rng, x, y, rx, ry, n=14, j=.22):
    return [(x + math.cos(TAU * i / n) * rx * rng.uniform(1 - j, 1 + j), y + math.sin(TAU * i / n) * ry * rng.uniform(1 - j, 1 + j)) for i in range(n)]


def ground(name, seed, L=14.0):
    rng = random.Random(seed)
    B = MB()
    W = 3.75
    B.quad((-W, -L / 2, 0), (W, -L / 2, 0), (W, L / 2, 0), (-W, L / 2, 0), 'asphalt')
    for s in (-1, 1):
        x0, x1 = (W, W + .26) if s > 0 else (-W - .26, -W)
        B.bbox((x0, -L / 2, -.05), (x1, L / 2, .16), 'pale')
        x2, x3 = (W + .26, 7.4) if s > 0 else (-7.4, -W - .26)
        B.quad((x2, -L / 2, .14), (x3, -L / 2, .14), (x3, L / 2, .14), (x2, L / 2, .14), 'kerb')
        k = 0
        y = -L / 2
        while y < L / 2 - .01:           # paving joints
            B.bbox((x2, y - .014, .14), (x3, y + .014, .146), 'steel')
            y += 1.0
        for xx in (x2 + (x3 - x2) * .35, x2 + (x3 - x2) * .68):
            B.bbox((xx - .012, -L / 2, .14), (xx + .012, L / 2, .146), 'steel')
        B.bbox((min(x2, x3) + (1.45 if s > 0 else 1.65) - .15, -L / 2, .14), (min(x2, x3) + (1.45 if s > 0 else 1.65) + .15, L / 2, .152), 'tactile')
    for x in (-1.15, 1.15):              # lane dashes
        for y in (-L / 4 - 1.2, L / 4 - 1.2):
            B.bbox((x - .07, y, .0), (x + .07, y + 2.6, .008), 'roadline')
    for _ in range(3):                    # patched asphalt
        x, y = rng.uniform(-3, 3), rng.uniform(-L / 2 + 1, L / 2 - 1)
        B.prism([(x - rng.uniform(.4, 1.1), y - rng.uniform(.5, 1.4)), (x + rng.uniform(.4, 1.1), y - rng.uniform(.5, 1.4)), (x + rng.uniform(.4, 1.1), y + rng.uniform(.5, 1.4)), (x - rng.uniform(.4, 1.1), y + rng.uniform(.5, 1.4))], 0, .004, rng.choice(['steel', 'slate']))
    for _ in range(5):
        crack(B, rng, rng.uniform(-3.2, 3.2), rng.uniform(-L / 2 + 1, L / 2 - 1), rng.randint(4, 8), .5)
    x, y = rng.uniform(-2.6, 2.6), rng.uniform(-4, 4)
    B.cyl((x, y, 0), (x, y, .012), .36, .36, 14, 'slate')
    B.cyl((x, y, 0), (x, y, .016), .28, .28, 14, 'char')
    return reg(B, name, None)


ground('ground_a', 5)
ground('ground_b', 12)


def crossing():
    B = MB()
    for i in range(9):
        x = -3.3 + 6.6 * i / 8
        B.bbox((x - .24, -1.6, 0), (x + .24, 1.6, .010), 'roadline')
    return reg(B, 'crossing', None)


crossing()


def puddle(name, seed):
    rng = random.Random(seed)
    B = MB()
    B.prism(blob(rng, 0, 0, 1.0, 1.7, 18, .2), 0, .007, 'glass')
    B.prism(blob(rng, .1, -.3, .55, .9, 14, .25), .007, .012, 'fog')
    return reg(B, name, None)


puddle('puddle_a', 4)


# ---------------------------------------------------------------------------
# Trees, poles, street furniture
# ---------------------------------------------------------------------------
def tree(name, seed, h=7.5):
    rng = random.Random(seed)
    B = MB()

    def grow(p, d, length, r, depth):
        n = 3
        pts, rad = [p], [r]
        for i in range(n):
            d = (d + V(rng.uniform(-.22, .22), rng.uniform(-.22, .22), rng.uniform(-.02, .16))).normalized()
            pts.append(pts[-1] + d * length / n)
            rad.append(r * (1 - .42 * (i + 1) / n))
        B.tube(pts, rad, 10 if depth == 0 else (5 if depth == 1 else 3), 'rust' if depth < 1 else 'char')
        if depth >= 3:
            return
        for _ in range({0: 5, 1: 4, 2: 3}[depth]):
            t = rng.uniform(.45, 1)
            k = min(int(t * n), n - 1)
            q = pts[k].lerp(pts[k + 1], t * n - k)
            a = rng.uniform(0, TAU)
            nd = (d * .75 + V(math.cos(a), math.sin(a), rng.uniform(.0, .5)) * .75).normalized()
            grow(q, nd, length * rng.uniform(.5, .72), rad[k] * .6, depth + 1)
    B.cyl((0, 0, -.05), (0, 0, 1.2), .19, .165, 10, 'pale', caps=(False, False))      # limewashed trunk
    grow(V(0, 0, 1.18), V(0, 0, 1), h * .42, .165, 0)
    B.quad((-.55, -.55, .03), (.55, -.55, .03), (.55, .55, .03), (-.55, .55, .03), 'rust')
    # round all over, so that its twigs stay whole when the game thickens them
    return reg(B, name, 180)


tree('tree_a', 2)
tree('tree_b', 9, 8.5)


def pole():
    B = MB()
    B.cyl((0, 0, 0), (0, 0, 9), .15, .10, 8, 'tile')
    for z in (8.5, 7.7):
        B.bbox((-1.1, -.06, z), (1.1, .06, z + .12), 'char')
        for x in (-1, -.5, .5, 1):
            B.cyl((x, 0, z + .12), (x, 0, z + .32), .05, .035, 6, 'pale')
    B.cyl((.34, 0, 5.7), (.34, 0, 6.7), .30, .30, 10, 'steel')
    B.bbox((-.13, -.2, 1.5), (.13, -.12, 2.1), 'cream')
    B.tube([(.08, .07, 5.8), (.35, .15, 4.6), (.09, .06, 3.2), (.10, .04, .2)], .025, 6, 'ink')
    return reg(B, 'pole')


pole()


def wires(L=28.0):
    """A span of cables along the street, sagging between poles."""
    B = MB()
    for x, z, s in ((-1, 8.8, .75), (-.5, 8.8, .9), (.5, 8.8, .8), (1, 8.8, .95), (-1, 8.0, 1.1), (.9, 8.0, 1.2), (.1, 6.2, 1.5)):
        B.tube([(x, -L / 2 + L * i / 10, z - s * 4 * (i / 10) * (1 - i / 10)) for i in range(11)], .017, 3, 'ink')
    # rounded, because the game thickens them along their normals and a hard edge would split open
    return reg(B, 'wires', 180)


wires()


def span():
    """Cables strung across the street."""
    B = MB()
    for y, z, s in ((0, 7.4, .9), (.5, 7.0, 1.1), (-.6, 7.8, .7)):
        B.tube([(-7.2 + 14.4 * i / 12, y, z - s * 4 * (i / 12) * (1 - i / 12)) for i in range(13)], .018, 3, 'ink')
    return reg(B, 'span', 180)


span()


def lamp():
    B = MB()
    B.cyl((0, 0, 0), (0, 0, 6.2), .09, .06, 7, 'slate')
    B.tube([(0, 0, 6.1), (-.4, 0, 6.6), (-1.3, 0, 6.75)], .045, 5, 'slate')
    B.rbox((-1.6, 0, 6.72), (.75, .26, .12), 'steel', .04)
    B.bbox((-1.88, -.1, 6.62), (-1.35, .1, 6.67), 'lamp')
    return reg(B, 'lamp')


lamp()


# ---------------------------------------------------------------------------
# Bicycles
# ---------------------------------------------------------------------------
WR = .34


def wheel(B, c, m=None, spokes=7):
    pts = [(c[0], c[1] + math.cos(TAU * i / 18) * WR, c[2] + math.sin(TAU * i / 18) * WR) for i in range(18)]
    B.tube(pts, .022, 5, 'ink', closed=True, m=m)
    pts = [(c[0], c[1] + math.cos(TAU * i / 18) * (WR - .035), c[2] + math.sin(TAU * i / 18) * (WR - .035)) for i in range(18)]
    B.tube(pts, .009, 3, 'pale', closed=True, m=m)
    for i in range(spokes):
        a = math.pi * i / spokes
        d = V(0, math.cos(a), math.sin(a)) * (WR - .03)
        B.cyl(V(c) - d, V(c) + d, .0045, .0045, 3, 'pale', caps=(False, False), m=m)
    B.cyl((c[0] - .05, c[1], c[2]), (c[0] + .05, c[1], c[2]), .03, .03, 7, 'steel', m=m)


REAR, FRONT, BB = V(0, -.52, WR), V(0, .60, WR), V(0, .02, .30)


def bike_frame(B, col='bluedark', m=None):
    k = dict(m=m)
    head = V(0, .43, .80)
    seat = V(0, -.21, .72)
    B.tube([head + V(0, 0, -.06), V(0, .25, .50), V(0, .10, .36), BB], .026, 7, col, **k)
    B.tube([head + V(0, 0, .04), V(0, .22, .62), V(0, .0, .46), V(0, -.14, .44)], .020, 6, col, **k)
    B.tube([BB, seat], .022, 6, col, **k)
    for x in (.045, -.045):
        B.tube([BB + V(x * .6, 0, 0), REAR + V(x, 0, 0)], .013, 5, col, **k)
        B.tube([seat + V(x * .4, 0, -.05), REAR + V(x, 0, 0)], .011, 5, col, **k)
    B.cyl(seat, seat + V(0, -.05, .16), .014, .014, 6, 'pale', **k)
    B.loft([[V(sx * w, y, z) + seat + V(0, -.05, .16) for sx, z in ((-1, 0), (1, 0), (.8, .05), (-.8, .05))][::1] for y, w in ((-.13, .085), (0, .07), (.13, .022))], 'ink', **k)
    B.rbox((0, -.56, .72), (.13, .34, .025), 'steel', .01, **k)
    for x in (.05, -.05):
        B.cyl(REAR + V(x, 0, 0), (x, -.60, .71), .008, .008, 4, 'steel', **k)
    pts = [REAR + V(0, math.cos(a), math.sin(a)) * (WR + .04) for a in [math.radians(20 + 150 * i / 8) for i in range(9)]]
    B.loft([[p + V(-.03, 0, 0), p + V(.03, 0, 0), p + V(.022, 0, .010), p + V(-.022, 0, .010)] for p in pts], 'pale', **k)
    B.rbox((.055, -.24, .325), (.02, .52, .11), col, .03, **k)


def bike_front(B, col='bluedark', m=None, basket='char'):
    k = dict(m=m)
    head = V(0, .43, .80)
    for x in (.05, -.05):
        B.tube([head + V(x * .7, .01, -.08), FRONT + V(x, -.03, .12), FRONT + V(x, 0, 0)], .013, 5, col, **k)
    B.cyl(head + V(0, .02, -.10), head + V(0, -.05, .16), .019, .017, 7, 'pale', **k)
    B.tube([(-.27, .30, .965), (-.20, .36, .985), (-.07, .385, .965), (.07, .385, .965), (.20, .36, .985), (.27, .30, .965)], .012, 6, 'pale', **k)
    for s in (1, -1):
        B.cyl((.21 * s, .352, .984), (.285 * s, .285, .962), .018, .018, 6, 'ink', **k)
    pts = [FRONT + V(0, math.cos(a), math.sin(a)) * (WR + .04) for a in [math.radians(20 + 130 * i / 7) for i in range(8)]]
    B.loft([[p + V(-.03, 0, 0), p + V(.03, 0, 0), p + V(.022, 0, .010), p + V(-.022, 0, .010)] for p in pts], 'pale', **k)
    # wire basket
    x0, x1, y0, y1, z0, z1 = -.17, .17, .50, .78, .74, .98
    t = .008
    for z in (z0, (z0 + z1) / 2, z1):
        for a, b in (((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))):
            B.cyl((*a, z), (*b, z), t, t, 3, basket, **k)
    for i in range(6):
        xx = x0 + (x1 - x0) * i / 5
        for yy in (y0, y1):
            B.cyl((xx, yy, z0), (xx, yy, z1), t * .8, t * .8, 3, basket, caps=(False, False), **k)
        B.cyl((xx, y0, z0), (xx, y1, z0), t * .8, t * .8, 3, basket, caps=(False, False), **k)
    for i in range(1, 5):
        yy = y0 + (y1 - y0) * i / 5
        for xx in (x0, x1):
            B.cyl((xx, yy, z0), (xx, yy, z1), t * .8, t * .8, 3, basket, caps=(False, False), **k)


def crank(B, a=0.0, m=None):
    d = V(0, math.sin(a), math.cos(a)) * .165
    B.cyl((-.06, *BB.yz), (.06, *BB.yz), .022, .022, 6, 'steel', m=m)
    B.cyl((.05, *BB.yz), (.062, *BB.yz), .085, .085, 12, 'steel', m=m)
    for s, e in ((1, 1), (-1, -1)):
        p = BB + d * e
        B.tube([BB + V(.065 * s, 0, 0), p + V(.075 * s, 0, 0)], .010, 4, 'pale', m=m)
        B.box(p + V(.115 * s, 0, 0), (.085, .075, .022), 'ink', m=m)


def whole_bike(B, m=None, col='bluedark', a=.6):
    bike_frame(B, col, m)
    bike_front(B, col, m)
    crank(B, a, m)
    wheel(B, REAR, m, 5)
    wheel(B, FRONT, m, 5)


def hero_bike():
    B = MB(); bike_frame(B, 'blue'); reg(B, 'hbike_frame', 45)
    B = MB(); bike_front(B, 'blue', basket='pale'); reg(B, 'hbike_front', 45)
    B = MB(); wheel(B, (0, 0, 0), spokes=9); reg(B, 'hbike_wheel', 45)
    B = MB(); crank(B, 0.0, Matrix.Translation(-BB)); reg(B, 'hbike_crank', 45)


hero_bike()


def bike_row():
    rng = random.Random(4)
    B = MB()
    for i in range(5):
        m = xf((rng.uniform(-.06, .06), -1.35 + i * .66, 0), (0, rng.uniform(-9, 9), 90 + rng.uniform(-14, 14)))
        whole_bike(B, m, rng.choice(['denim', 'busblue', 'slate', 'bluedark']), rng.uniform(0, 6))
    return reg(B, 'bike_row', 45)


bike_row()


def bikes_along():
    """The same crowd of bicycles from across the road, each turned enough to show its wheels."""
    rng = random.Random(14)
    B = MB()
    for i in range(6):
        m = xf((rng.uniform(-.08, .08), -1.75 + i * .70, 0), (0, rng.uniform(-9, 9), (142 if i % 3 else 45) + rng.uniform(-9, 9)))
        whole_bike(B, m, rng.choice(['denim', 'busblue', 'slate', 'bluedark']), rng.uniform(0, 6))
    return reg(B, 's_bikes', 45)


bikes_along()


def bike_heap():
    """Shared bikes, dumped. Jump it."""
    rng = random.Random(6)
    B = MB()
    for i, (x, y, z, ry, rz) in enumerate([(-.35, -.3, .10, 78, 20), (.25, .2, .22, 72, 170), (.05, -.05, .36, 80, 75)]):
        whole_bike(B, xf((x - .3, y, z), (0, ry, rz)), rng.choice(['denim', 'busblue', 'slate']), rng.uniform(0, 6))
    return reg(B, 'bike_heap', 45)


bike_heap()


# ---------------------------------------------------------------------------
# Vehicles (front faces +Y: driving away from the camera; the game turns oncoming ones round)
# ---------------------------------------------------------------------------
def vwheel(B, x, y, r, w=.24):
    B.cyl((x - w / 2, y, r), (x + w / 2, y, r), r, r, 26, 'ink')
    s = 1 if x > 0 else -1
    B.cyl((x + s * w / 2, y, r), (x + s * (w / 2 + .02), y, r), r * .62, r * .55, 20, 'fog')
    B.cyl((x + s * (w / 2 + .02), y, r), (x + s * (w / 2 + .05), y, r), r * .2, r * .18, 8, 'steel')


def bus():
    B = MB()
    W, L, H = 1.27, 11.4, 3.02
    # body as stacked sections so the sill, blue skirt, glass band and roof each get their own line
    def sec(z, inset, y0=0.0, y1=0.0, b=.16):
        w = W - inset
        a, c = -L / 2 + y0, L / 2 - y1
        return [V(-w + b, a, z), V(w - b, a, z), V(w, a + b, z), V(w, c - b, z), V(w - b, c, z), V(-w + b, c, z), V(-w, c - b, z), V(-w, a + b, z)]
    B.loft([sec(.30, .03), sec(.42, 0), sec(1.02, 0), sec(1.05, 0), sec(1.22, 0), sec(2.58, .05, .03, .16), sec(2.88, .06, .05, .22), sec(3.02, .26, .25, .42)],
           ['slate', 'busblue', 'char', 'pale', 'pale', 'pale', 'pale'])
    for s in (1, -1):
        for i in range(6):
            y = -4.55 + i * 1.55
            if s > 0 and i in (1, 4):
                continue
            B.box((s * (W - .012), y, 1.88), (.05, 1.40, 1.02), 'glass', r=(0, s * 2.1, 0))
            B.box((s * (W + .012), y, 2.10), (.02, 1.40, .035), 'char')
        B.bbox((s * W - .03, -L / 2 + .3, 1.30), (s * W + .03, L / 2 - .5, 1.33), 'char')
    for y in (-3.0, 1.65):                                       # doors, kerb side
        B.bbox((W - .02, y - .68, .38), (W + .03, y + .68, 2.55), 'char')
        for d in (-.34, .34):
            B.bbox((W + .0, y + d - .29, .55), (W + .05, y + d + .29, 2.42), 'glass')
            B.bbox((W + .04, y + d - .02, .5), (W + .06, y + d + .02, 2.45), 'fog')
    # rear: engine grille, window, lamps, plate and route number
    yb = -L / 2
    B.bbox((-1.0, yb - .03, 1.62), (1.0, yb + .05, 2.50), 'ink')
    B.bbox((-.88, yb - .045, 1.74), (.88, yb + .02, 2.38), 'glass')
    for i in range(12):
        x = -.60 + 1.2 * i / 11
        B.bbox((x - .025, yb - .05, .62), (x + .025, yb, 1.30), 'ink')
    B.bbox((-.70, yb - .03, .56), (.70, yb + .02, 1.36), 'busblue')
    for s in (1, -1):
        B.rbox((s * 1.03, yb - .02, 1.12), (.17, .08, .62), 'lamp', .03)
        B.rbox((s * 1.03, yb - .035, 1.28), (.12, .08, .20), 'red', .02)
    B.bbox((-.26, yb - .04, .40), (.26, yb, .53), 'cream')
    B.bbox((.35, yb - .04, 2.60), (.95, yb + .06, 2.84), 'ink')
    back = rot(90, 0, 0)
    B.merge(text('417', .24, .012, 'lamp', Matrix.Translation((.65, yb - .05, 2.72)) @ back))
    # front
    yf = L / 2
    B.bbox((-1.12, yf - .14, 1.10), (1.12, yf - .02, 2.50), 'glass')
    B.bbox((-.7, yf - .22, 2.56), (.7, yf - .10, 2.84), 'ink')
    B.merge(text('417 快', .26, .012, 'lamp', Matrix.Translation((0, yf - .095, 2.70)) @ rot(90, 0, 180)))
    for s in (1, -1):
        B.rbox((s * .92, yf - .02, .74), (.34, .08, .2), 'lamp', .04)
        B.tube([(s * 1.15, yf - .1, 2.5), (s * 1.42, yf + .12, 2.45), (s * 1.44, yf + .14, 2.1)], .025, 5, 'ink')
        B.rbox((s * 1.44, yf + .14, 1.92), (.16, .10, .38), 'ink', .03)
    B.rbox((0, -1.2, 3.12), (1.7, 2.6, .24), 'pale', .06)
    B.rbox((0, 2.6, 3.10), (1.5, 1.5, .18), 'fog', .05)
    for y in (-3.55 + .0, 3.45):
        for x in (-1.1, 1.1):
            B.cyl((x * 1.0 - .18, y, .50), (x * 1.0 + .18, y, .50), .60, .60, 28, 'ink')
            vwheel(B, x * 1.02, y, .48, .3)
    return reg(B, 'bus', 32)


bus()


def car_body(B, prof, W, col, roof_in=.16, glass_z=.92, belt=None):
    """Loft side profile [(y, z_low, z_belt, z_roof)] across the width."""
    rings = []
    for y, zl, zb, zr in prof:
        rings.append([V(-W, y, zl), V(W, y, zl), V(W + .02, y, (zl + zb) / 2), V(W - .03, y, zb), V(W - roof_in if zr > zb + .1 else W - .06, y, zr), V(-W + roof_in if zr > zb + .1 else -W + .06, y, zr), V(-W + .03, y, zb), V(-W - .02, y, (zl + zb) / 2)])
    B.loft(rings, col)


def sedan(name='taxi', col='fog', col2='busblue', sign=True):
    B = MB()
    W = .87
    car_body(B, [(-2.25, .36, .78, .82), (-2.18, .26, .92, .97), (-1.62, .24, .95, 1.02), (-1.05, .24, .95, 1.40), (-.55, .24, .95, 1.46), (.35, .24, .94, 1.44), (1.02, .24, .92, 1.00), (1.75, .26, .84, .90), (2.18, .28, .74, .80), (2.28, .38, .62, .66)], W, col)
    B.bbox((-W - .035, -2.0, .34), (W + .035, 2.05, .62), col2)
    for s in (1, -1):
        B.add([(s * (W - .02), -1.35, .98), (s * (W - .02), .78, .97), (s * (W - .135), .32, 1.385), (s * (W - .135), -.98, 1.37)], [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)], 'glass')
        B.box((s * (W - .07), -.22, 1.17), (.05, .07, .42), 'char', r=(0, -s * 16, 0))
        for y in (-1.42, 1.42):
            B.cyl((s * W - .16, y, .33), (s * W + .045, y, .33), .37, .37, 24, 'ink')
            vwheel(B, s * (W - .06), y, .31, .2)
        B.rbox((s * .62, -2.24, .74), (.40, .08, .15), 'red', .03)
        B.rbox((s * .60, 2.22, .68), (.42, .10, .14), 'lamp', .03)
        B.rbox((s * (W + .1), .72, 1.02), (.18, .10, .12), col, .03)
        B.bbox((s * W - .02, -.24, .70), (s * W + .05, -.10, .73), 'ink')
    B.add([(-.68, -1.66, 1.03), (.68, -1.66, 1.03), (.62, -1.08, 1.40), (-.62, -1.08, 1.40)], [(0, 1, 2, 3)], 'glass')
    B.add([(.70, 1.03, 1.02), (-.70, 1.03, 1.02), (-.62, .40, 1.43), (.62, .40, 1.43)], [(0, 1, 2, 3)], 'glass')
    B.bbox((-.25, -2.30, .48), (.25, -2.24, .60), 'cream')
    if sign:
        B.rbox((0, -.10, 1.53), (.52, .2, .15), 'cream', .03)
        B.merge(text('出租', .14, .008, 'ink', Matrix.Translation((0, -.21, 1.53)) @ rot(90, 0, 0)))
    return reg(B, name, 34)


sedan()
sedan('sedan', 'slate', 'char', False)


def van(name='van', load=True):
    """The bread van: a box on wheels, and half the traffic in any estate."""
    B = MB()
    W = .82
    car_body(B, [(-2.0, .34, 1.0, 1.70), (-1.95, .28, 1.02, 1.86), (-1.0, .28, 1.02, 1.93), (.8, .28, 1.0, 1.90), (1.35, .28, .98, 1.74), (1.86, .28, .96, 1.06), (2.02, .30, .82, .88)], W, 'pale', .10)
    for s in (1, -1):
        for y0, y1 in ((-1.72, -.95), (-.85, -.02), (.08, .92)):
            B.add([(s * (W - .015), y0, 1.08), (s * (W - .015), y1, 1.08), (s * (W - .075), y1, 1.66), (s * (W - .075), y0, 1.66)], [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)], 'glass')
        B.bbox((s * W - .03, -1.95, .58), (s * W + .035, 1.8, .64), 'steel')
        for y in (-1.28, 1.25):
            B.cyl((s * W - .16, y, .33), (s * W + .04, y, .33), .36, .36, 24, 'ink')
            vwheel(B, s * (W - .05), y, .30, .18)
        B.rbox((s * .66, -2.0, .92), (.14, .08, .34), 'red', .03)
        B.rbox((s * .58, 2.0, .72), (.34, .08, .18), 'lamp', .04)
    B.add([(-.64, -2.015, 1.10), (.64, -2.015, 1.10), (.60, -1.99, 1.66), (-.60, -1.99, 1.66)], [(0, 1, 2, 3)], 'glass')
    B.add([(.70, 1.83, 1.10), (-.70, 1.83, 1.10), (-.62, 1.40, 1.70), (.62, 1.40, 1.70)], [(0, 1, 2, 3)], 'glass')
    B.bbox((-.25, -2.06, .46), (.25, -2.0, .58), 'cream')
    for x, y, h, c in () if not load else ((-.3, -.9, .42, 'wood'), (.32, -.5, .55, 'brick'), (-.2, .1, .34, 'rust')):
        B.rbox((x, y, 2.0 + h / 2), (.6, .62, h), c, .03)
    if load:
        B.bbox((-.7, -1.4, 1.95), (.7, .6, 2.0), 'steel')
    return reg(B, name, 34)


van()
van('s_van', False)         # with nothing on the roof, for running along it


def trike():
    """Courier trike, box stacked too high."""
    B = MB()
    B.rbox((0, -.55, 1.12), (1.30, 1.75, 1.35), 'busblue', .05)
    B.bbox((-.60, -1.45, .62), (-.02, -1.40, 1.68), 'denim')
    B.bbox((.02, -1.45, .62), (.60, -1.40, 1.68), 'denim')
    B.merge(text('快递', .62, .012, 'paper', Matrix.Translation((0, -1.455, 1.35)) @ rot(90, 0, 0)))
    for x, y, s in ((-.3, -.7, .52), (.32, -.3, .46), (.2, -1.0, .40)):
        B.rbox((x, y, 1.80 + s / 2), (s * 1.1, s, s), 'wood', .02)
    B.bbox((-.55, .3, .42), (.55, 1.0, .5), 'char')
    B.rbox((0, .42, .68), (.52, .36, .32), 'ink', .06)
    B.tube([(0, .95, .45), (0, 1.12, .95), (0, 1.0, 1.15)], .035, 6, 'char')
    B.tube([(-.34, .86, 1.12), (0, 1.0, 1.16), (.34, .86, 1.12)], .018, 5, 'ink')
    B.bbox((-.50, 1.08, .55), (.50, 1.13, 1.55), 'glass')
    B.bbox((-.55, .2, 1.78), (.55, 1.15, 1.83), 'char')
    for x, y in ((-.58, -.75), (.58, -.75), (0, 1.15)):
        vwheel(B, x, y, .28, .13)
    return reg(B, 'trike', 34)


trike()


def cart():
    """Jianbing stall on a tricycle, umbrella up."""
    B = MB()
    B.rbox((0, 0, .92), (1.35, 1.5, .85), 'cream', .04)
    B.bbox((-.72, -.80, 1.32), (.72, .80, 1.40), 'steel')
    B.cyl((-.2, -.1, 1.40), (-.2, -.1, 1.47), .42, .42, 14, 'ink')
    B.cyl((.42, .35, 1.40), (.42, .35, 1.62), .16, .18, 8, 'pale')
    B.cyl((.42, -.3, 1.40), (.42, -.3, 1.55), .12, .12, 8, 'rust')
    B.merge(text('煎饼', .66, .012, 'red', Matrix.Translation((0, -.765, .95)) @ rot(90, 0, 0)))
    B.cyl((.55, .55, 1.3), (.55, .55, 2.95), .03, .03, 6, 'fog')
    n = 10
    rings = [[V(.55 + math.cos(TAU * i / n) * r, .55 + math.sin(TAU * i / n) * r, z) for i in range(n)] for r, z in ((1.42, 2.42), (1.05, 2.68), (.55, 2.88), (.04, 2.97))]
    B.loft(rings, ['red', 'cream', 'red'], (False, True))
    for x, y in ((-.6, -.4), (.6, -.4), (0, .9)):
        vwheel(B, x, y, .32, .1)
    return reg(B, 'cart', 30)


cart()


def scooter():
    """E-bike frame for riders (the rider is added from the people kit)."""
    B = MB()
    B.rbox((0, -.18, .48), (.26, .55, .30), 'pale', .05)
    B.rbox((0, .12, .28), (.28, .5, .08), 'slate', .03)
    B.loft([oval((0, .42 + .10 * t, .30 + .62 * t), .16 - .03 * t, .05, 8, 3) for t in (0, .5, 1)], 'pale')
    B.rbox((0, -.22, .70), (.27, .62, .12), 'ink', .04)
    B.rbox((0, -.62, .98), (.42, .42, .44), 'slate', .04)
    B.bbox((-.20, -.84, .92), (.20, -.83, .98), 'cream')
    B.tube([(-.30, .42, 1.0), (0, .50, 1.02), (.30, .42, 1.0)], .018, 5, 'ink')
    B.rbox((0, .58, .88), (.16, .08, .12), 'lamp', .03)
    vwheel(B, 0, -.48, .24, .11)
    vwheel(B, 0, .66, .24, .10)
    B.bbox((-.34, .44, .62), (.34, .47, 1.0), 'denim')          # wind quilt
    return reg(B, 'scooter', 38)


scooter()


# ---------------------------------------------------------------------------
# Obstacles
# ---------------------------------------------------------------------------
def fence():
    """The white municipal barrier. About a metre: jump it."""
    B = MB()
    for x in (-1.08, 0, 1.08):
        B.bbox((x - .035, -.035, .05), (x + .035, .035, 1.05), 'paper')
        B.rbox((x, 0, .05), (.32, .42, .10), 'steel', .03)
        B.box((x, 0, 1.09), (.10, .10, .08), 'busblue')
    for z in (.95, .30):
        B.bbox((-1.12, -.022, z - .03), (1.12, .022, z + .03), 'paper')
    for i in range(13):
        x = -1.0 + 2.0 * i / 12
        B.bbox((x - .014, -.012, .30), (x + .014, .012, .95), 'pale')
    B.bbox((-1.04, -.03, .56), (1.04, .03, .74), 'busblue')
    return reg(B, 'fence', None)


fence()


def cabbages():
    """Winter cabbages, stacked for the season. Knee-high; jump them."""
    rng = random.Random(3)
    B = MB()
    B.bbox((-.95, -.5, 0), (.95, .5, .08), 'wood')
    for r, (n, z) in enumerate([(5, .22), (4, .46), (3, .68)]):
        for i in range(n):
            for y in ((-.22, .22) if r < 2 else (0,)):
                x = -.38 * (n - 1) / 2 + i * .38 + rng.uniform(-.02, .02)
                a = rng.uniform(-6, 6)
                m = xf((x, y, z), (0, 0, a + (180 if rng.random() < .5 else 0)))
                rs = [[V(math.cos(TAU * k / 8) * r * (1 + .16 * (k % 2) * (yy > .02)), yy, math.sin(TAU * k / 8) * r * .86) for k in range(8)][::-1] for yy, r in ((-.24, .07), (-.20, .115), (-.06, .165), (.08, .180), (.20, .165), (.27, .09))]
                B.loft(rs, ['cream', 'cream', 'pale', 'leaf', 'leaf'], m=m)
    return reg(B, 'cabbages', 30)


cabbages()


def works():
    """Roadworks A-board and cones. Jump."""
    B = MB()
    for s in (1, -1):
        B.box((0, s * .16, .48), (1.5, .04, .92), 'cream', r=(s * -16, 0, 0))
    for i in range(5):
        x = -.62 + i * .31
        B.box((x, -.305, .55), (.14, .015, .34), 'ink', r=(16, 0, 0))
    B.bbox((-.75, -.03, .92), (.75, .03, .98), 'char')
    for x in (-.98, .98):
        B.cyl((x, 0, .04), (x, 0, .72), .17, .035, 10, 'fog')
        B.cyl((x, 0, .30), (x, 0, .48), .118, .086, 10, 'paper')
        B.bbox((x - .22, -.22, 0), (x + .22, .22, .05), 'char')
    return reg(B, 'works', 40)


works()


def boxes():
    rng = random.Random(5)
    B = MB()
    for x, y, z, s in ((-.55, 0, .3, .6), (.12, .05, .26, .52), (.68, -.05, .3, .58), (-.2, .02, .78, .42), (.42, 0, .8, .40)):
        B.box((x, y, z), (s * 1.1, s, s * .98), rng.choice(['wood', 'wood', 'rust']), r=(0, 0, rng.uniform(-14, 14)))
        B.box((x, y, z + s * .49), (s * 1.12, .06, .015), 'cream', r=(0, 0, rng.uniform(-10, 10)))
    return reg(B, 'boxes', None)


boxes()


def pipe():
    """Lagged heating main crossing at chest height. Slide."""
    B = MB()
    B.cyl((-1.25, 0, 1.52), (1.25, 0, 1.52), .27, .27, 12, 'fog')
    B.cyl((-1.25, .02, 2.02), (1.25, .02, 2.02), .20, .20, 10, 'pale')
    for x in (-.95, -.3, .35, .95):
        B.cyl((x - .035, 0, 1.52), (x + .035, 0, 1.52), .285, .285, 12, 'char')
        B.cyl((x - .03, .02, 2.02), (x + .03, .02, 2.02), .214, .214, 10, 'char')
    for x in (-1.16, 1.16):
        B.bbox((x - .06, -.10, 0), (x + .06, .10, 2.3), 'slate')
        B.bbox((x - .16, -.2, 0), (x + .16, .2, .08), 'kerb')
    B.box((0, -.30, 1.52), (.9, .02, .30), 'tactile')
    B.merge(text('低头', .34, .008, 'ink', Matrix.Translation((0, -.315, 1.52)) @ rot(90, 0, 0)))
    return reg(B, 'pipe', 34)


pipe()


def boom():
    """Car-park barrier. Slide."""
    B = MB()
    for i in range(8):
        B.bbox((-1.25 + i * .3125, -.045, 1.22), (-1.25 + (i + 1) * .3125, .045, 1.40), 'paper' if i % 2 else 'ink')
    for i in range(7):
        x = -1.08 + i * .36
        B.bbox((x - .014, -.012, 1.40), (x + .014, .012, 2.10), 'fog')
    B.bbox((-1.25, -.03, 2.06), (1.25, .03, 2.13), 'paper')
    B.rbox((1.28, 0, .72), (.30, .36, 1.44), 'slate', .04)
    B.rbox((1.28, -.19, 1.15), (.16, .03, .16), 'lamp', .02)
    B.bbox((-1.30, -.05, 0), (-1.22, .05, 1.25), 'slate')
    return reg(B, 'boom', None)


boom()


def washing():
    """Quilts airing on a line. Slide under."""
    B = MB()
    for x in (-1.2, 1.2):
        B.cyl((x, 0, 0), (x, 0, 2.45), .04, .035, 6, 'wood')
        B.bbox((x - .22, -.22, 0), (x + .22, .22, .05), 'kerb')
    B.cyl((-1.2, 0, 2.35), (1.2, 0, 2.35), .012, .012, 4, 'ink')
    for x0, x1, z, c in ((-1.08, -.18, 1.24, 'cream'), (-.10, .52, 1.32, 'busblue'), (.60, 1.10, 1.28, 'pale')):
        n = 5
        rings = []
        for i in range(n + 1):
            x = x0 + (x1 - x0) * i / n
            y = .035 * math.sin(i * 2.1)
            rings.append([V(x, y - .02, z), V(x, y + .02, z), V(x, .02, 2.37), V(x, -.02, 2.37)])
        B.loft(rings, c)
    return reg(B, 'washing', 50)


washing()


def shelter():
    B = MB()
    for y in (-2.4, 2.4):
        B.bbox((.9, y - .06, 0), (1.02, y + .06, 2.5), 'slate')
    B.rbox((.3, 0, 2.58), (1.9, 5.4, .16), 'steel', .05)
    B.bbox((.93, -2.4, .5), (.97, .5, 2.3), 'glass')
    B.bbox((.90, .6, .45), (1.0, 2.2, 2.3), 'paper')
    B.merge(text('公交', .55, .01, 'busblue', Matrix.Translation((.89, 1.4, 1.75)) @ FACE_STREET))
    B.merge(text('417', .42, .01, 'ink', Matrix.Translation((.89, 1.4, 1.15)) @ FACE_STREET))
    B.bbox((.45, -2.0, .45), (.85, .3, .52), 'wood')
    for y in (-1.8, .1):
        B.bbox((.5, y - .04, 0), (.8, y + .04, .45), 'char')
    return reg(B, 'shelter', None)


shelter()


def bin_():
    B = MB()
    B.rbox((0, -.3, .5), (.5, .5, .95), 'leaf', .06)
    B.rbox((0, .3, .5), (.5, .5, .95), 'slate', .06)
    B.rbox((0, -.3, 1.0), (.55, .55, .1), 'char', .04)
    B.rbox((0, .3, 1.0), (.55, .55, .1), 'char', .04)
    return reg(B, 'bins')


bin_()


def bike_rack():
    B = MB()
    for y in (-.9, 0, .9):
        B.tube([(0, y - .28, 0), (0, y - .28, .62), (0, y - .14, .80), (0, y + .14, .80), (0, y + .28, .62), (0, y + .28, 0)], .035, 6, 'pale')
    return reg(B, 'rack', 50)


bike_rack()

for o, t in KIT:
    print('%-14s %6d tris' % (o.name, t))
print('TOTAL', sum(t for _, t in KIT))
# (that last row is only ever seen from a distance)
export('street.glb', [o for o, _ in KIT + lod(KIT, {'bike_row': .16, 's_bikes': .3, 'facade_a': .34, 'facade_b': .34, 'facade_c': .34, 'facade_d': .34, 'tree_a': .5, 'tree_b': .5, 'tower_a': .4, 'tower_b': .4}) if o.name != 's_bikes'])

out = arg('preview')
if out:
    D = {o.name: o for o, _ in KIT}
    def show(names, path, cam, at, gap_=1.2, **k):
        for o, _ in KIT:
            o.hide_render = o.name not in names
        x = 0
        for n in names:
            o = D[n]
            w = o.dimensions.x
            bx = min(v[0] for v in o.bound_box)
            o.location.x = x - bx
            x += w + gap_
        preview(path, (x / 2 + cam[0], cam[1], cam[2]), (x / 2 + at[0], at[1], at[2]), **k)
        for o, _ in KIT:
            o.location = (0, 0, 0)
    for i, n in enumerate(['facade_a', 'facade_b', 'facade_c', 'facade_d']):
        D[n].location = (i * 0, 0, 0)
    for o, _ in KIT:
        o.hide_render = not o.name.startswith('facade')
    for i, n in enumerate(['facade_a', 'facade_b', 'facade_c', 'facade_d']):
        D[n].location = (0, -i * 14.2, 0)
    preview(os.path.join(out, 'street_facades.png'), (-34, -21, 9), (0, -21, 8.4), lens=26, res=(1700, 640))
    for o, _ in KIT:
        o.location = (0, 0, 0)
    show(['bus', 'taxi', 'van', 'trike', 'cart', 'scooter'], os.path.join(out, 'street_vehicles.png'), (-5, -17, 5.5), (0, 0, .8), lens=36, res=(1500, 640))
    show(['fence', 'cabbages', 'works', 'boxes', 'pipe', 'boom', 'washing', 'bike_heap', 'bike_row'], os.path.join(out, 'street_obstacles.png'), (0, -16, 4.5), (0, 0, .8), lens=30, res=(1700, 520))
    show(['tree_a', 'tree_b', 'pole', 'lamp', 'shelter', 'gap', 'bins', 'rack'], os.path.join(out, 'street_furniture.png'), (0, -24, 5), (0, 0, 3.6), lens=30, res=(1500, 640))
