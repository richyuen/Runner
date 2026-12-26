"""Side-view kit: the stretches seen square on, with her running from left to right across the page.

The camera stands at +X and looks along -X. So everything has its best side to +X, +Y is to the right, and the sets are
built like scenery for a stage: a backdrop, a floor that runs out towards the camera, and nothing in the way between.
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
# To slide under. What hangs has its origin nine metres up, where it is held, so that a knock sets it swinging; and all
# of them have the same striped lower edge, 1.18 m off the ground.
# ---------------------------------------------------------------------------
UP = -9.0
OWN = 5.4                   # how high it is from the floor she is on in the office to the next one up


def stripes(B, y0, y1, z0, z1, x, w=.15, a='tactile', b='ink'):
    B.bbox((-x, y0, z0), (x, y1, z1), a)
    h = z1 - z0
    y = y0 - h
    hold = lambda v: min(max(v, y0), y1)
    while y < y1:
        q = [hold(y), hold(y + w), hold(y + w + h), hold(y + h)]
        if q[1] > q[0] or q[2] > q[3]:
            B.add([(x + .004, q[0], z0), (x + .004, q[1], z0), (x + .004, q[2], z1), (x + .004, q[3], z1)], [(0, 1, 2, 3)], b)
        y += 2 * w


def ropes(B, ys, z, r=.016, mat='ink', lean=.8):
    """Up to where they are held, and on up from there until they are off the top of any page."""
    for y in ys:
        B.cyl((0, y, z), (0, y * lean, 14), r, r, 5, mat)


def sign():
    """A board on its way up to somebody's roof. It says to mind your head."""
    B = MB()
    B.rbox((0, 0, UP + 1.67), (.15, 2.6, .68), 'tactile', .03)
    B.bbox((-.082, -1.24, UP + 1.40), (.082, 1.24, UP + 1.42), 'ink')
    stripes(B, -1.3, 1.3, UP + 1.18, UP + 1.34, .08)
    B.merge(text('低头', .54, .012, 'ink', Matrix.Translation((.078, .30, UP + 1.70)) @ FACE_RIGHT, bold=.012))
    B.prism([(-.86, .20), (-.86, .02), (-1.02, .02), (-.77, -.24), (-.52, .02), (-.68, .02), (-.68, .20)], .078, .095, 'ink', axis='x', m=Matrix.Translation((0, 0, UP + 1.71)))
    for y in (-1.06, 1.06):
        B.rbox((0, y, UP + 2.03), (.10, .15, .10), 'char', .02)
    ropes(B, (-1.06, 1.06), UP + 2.05)
    return reg(B, 's_sign', None)


def flower(B, y, z, r, x, petal, heart):
    for i in range(5):
        a = TAU * i / 5 + .3
        B.disc((x, y + math.cos(a) * r * .62, z + math.sin(a) * r * .62), (1, 0, 0), r * .46, petal, 9)
    B.disc((x + .003, y, z), (1, 0, 0), r * .34, heart, 9)


def quilts():
    """Somebody's bedding, airing across the street."""
    rng = random.Random(4)
    B = MB()
    B.cyl((0, -1.78, UP + 2.5), (0, 1.78, UP + 2.5), .034, .034, 7, 'wood')
    for y0, y1, z, c in ((-1.56, -.60, 1.16, 'red'), (-.54, .16, 1.24, 'cream'), (.22, .84, 1.30, 'busblue'), (.90, 1.56, 1.18, 'pale')):
        n = 6
        wave = lambda i: .05 + .030 * math.sin(i * 1.9 + y0 * 5)
        rings = []
        for i in range(n + 1):
            y = y0 + (y1 - y0) * i / n
            rings.append([V(wave(i) - .025, y, UP + z), V(wave(i) + .025, y, UP + z), V(.045, y, UP + 2.55), V(-.045, y, UP + 2.55)])
        B.loft(rings, c)
        X = .088
        if c in ('red', 'pale'):
            for k in range(7):
                flower(B, y0 + (y1 - y0) * (.2 + .6 * ((k * .618) % 1)), UP + z + .22 + k * .155, rng.uniform(.10, .15), X, 'cream' if c == 'red' else 'red', 'tactile')
        elif c == 'busblue':
            for k in range(5):
                zz = UP + z + .14 + k * .24
                B.bbox((X - .01, y0 + .01, zz), (X, y1 - .01, zz + .08), 'pale')
        else:
            for k in range(1, 5):
                yy = y0 + (y1 - y0) * k / 5
                B.bbox((X - .01, yy - .012, UP + z + .02), (X, yy + .012, UP + 2.5), 'ochre')
    ropes(B, (-1.66, 1.66), UP + 2.52, .014)
    return reg(B, 's_quilts', 50)


def scaffold():
    """Bamboo and planks up the front of something. She fits underneath, if she sits down."""
    rng = random.Random(3)
    B = MB()
    H = 6.3
    pole = lambda a, b, r=.045: B.cyl(a, b, r, r, 7, 'wood')
    for x in (-.95, .95):
        for y in (-2.2, -.74, .74, 2.2):
            pole((x + rng.uniform(-.03, .03), y, 0), (x, y + rng.uniform(-.05, .05), H + rng.uniform(-.1, .5)))
            B.bbox((x - .12, y - .12, 0), (x + .12, y + .12, .05), 'char')
        for z in (2.10, 4.15, 6.05):
            pole((x + .06, -2.45, z), (x + .06, 2.45, z + rng.uniform(-.03, .03)))
            for y in (-2.2, -.74, .74, 2.2):
                B.cyl((x + .02, y, z - .05), (x + .02, y, z + .05), .068, .068, 7, 'ink')
    pole((.97, -2.3, 2.2), (.97, -.6, 4.1), .035)
    pole((.97, 2.3, 2.2), (.97, .6, 4.1), .035)
    for z in (2.16, 4.21):
        for i in range(5):
            B.bbox((-.95 + i * .39, -2.4 + rng.uniform(-.1, .1), z), (-.95 + i * .39 + .33, 2.4 + rng.uniform(-.1, .1), z + .05), rng.choice(['wood', 'ochre', 'wood']))
    B.rbox((-.3, -1.4, 2.42), (.42, .5, .40), 'fog', .03)
    B.rbox((.2, 1.1, 2.36), (.6, .7, .30), 'brick', .02)
    B.cyl((0, .2, 2.21), (0, .2, 2.55), .16, .19, 10, 'steel')
    # netting behind, torn
    B.quad((-1.02, -2.2, 4.2), (-1.02, 2.2, 4.2), (-1.02, 2.2, 6.0), (-1.02, -2.2, 6.0), 'leaf')
    for x in (-.98, 1.02):
        B.bbox((x - .03, -2.3, 1.20), (x + .03, 2.3, 1.24), 'ink')
    for x in (-.98, 1.02):
        t = MB()
        stripes(t, -2.3, 2.3, 1.20, 1.38, .035)
        B.merge(t, Matrix.Translation((x, 0, 0)))
    return reg(B, 's_scaffold', 40)


def lowsign():
    B = MB()
    B.rbox((0, 0, UP + 1.67), (.12, 2.5, .68), 'tactile', .03)
    stripes(B, -1.25, 1.25, UP + 1.18, UP + 1.34, .065)
    B.merge(text('施工中', .50, .010, 'ink', Matrix.Translation((.063, .10, UP + 1.69)) @ FACE_RIGHT, bold=.010))
    B.cyl((.05, -1.0, UP + 1.69), (.09, -1.0, UP + 1.69), .13, .13, 12, 'red')
    B.bbox((.088, -1.08, UP + 1.665), (.096, -.92, UP + 1.715), 'paper')
    for y in (-.95, .95):
        B.bbox((-.02, y - .02, UP + 2.0), (.02, y + .02, 14), 'char')
    return reg(B, 's_lowsign', None)


def slogan():
    """Everyone knows the slogan. It hangs from the office ceiling, which is a good deal lower."""
    B = MB()
    UP = .42 - OWN
    n = 12
    rings = []
    for i in range(n + 1):
        t = i / n
        y = -1.4 + 2.8 * t
        sag = .035 * math.sin(math.pi * ((t * 2) % 1.0))
        x = .02 * math.sin(i * 1.7)
        rings.append([V(x - .012, y, UP + 1.20 - sag), V(x + .012, y, UP + 1.20 - sag), V(x + .012, y, UP + 1.95 - sag * .5), V(x - .012, y, UP + 1.95 - sag * .5)])
    B.loft(rings, 'red')
    B.merge(text('今日事今日毕', .43, .005, 'cream', Matrix.Translation((.045, 0, UP + 1.60)) @ FACE_RIGHT, bold=.006))
    for y in (-1.38, 0, 1.38):
        B.cyl((0, y, UP + 1.93), (0, y, .02), .012, .012, 4, 'ink')
    stripes(B, -1.4, 1.4, UP + 1.18, UP + 1.29, .03, .11, 'cream', 'ink')
    return reg(B, 's_slogan', 50)


for f in (sign, quilts, scaffold, lowsign, slogan):
    f()


# ---------------------------------------------------------------------------
# To jump, and to run along the top of
# ---------------------------------------------------------------------------
def bench():
    B = MB()
    for i in range(5):
        x = -.34 + i * .17
        B.bbox((x - .07, -1.3, .43), (x + .07, 1.3, .48), 'wood')
    B.bbox((-.42, -1.3, .37), (.42, 1.3, .42), 'char')
    for y in (-1.0, 0, 1.0):
        for x in (-.32, .32):
            B.bbox((x - .035, y - .05, 0), (x + .035, y + .05, .38), 'char')
        B.bbox((-.4, y - .06, 0), (.4, y + .06, .05), 'char')
    return reg(B, 's_bench', None)


def kiosk():
    """Yesterday's news, and a top that will take her weight."""
    rng = random.Random(7)
    B = MB()
    B.bbox((-.46, -1.5, 0), (.40, 1.5, 1.10), 'busblue')
    B.bbox((-.40, -1.44, 0), (.44, 1.44, .12), 'ink')
    B.rbox((0, 0, 1.15), (1.06, 3.0, .10), 'cream', .02)
    for i in range(9):
        y = -1.32 + i * .33
        for z, c in ((.38, None), (.80, None)):
            m = Matrix.Translation((.43, y, z)) @ rot(0, -9, 0)
            w, h = .27, .34
            back = rng.choice(['paper', 'red', 'ochre', 'cream', 'slate', 'pale', 'tactile'])
            pen = 'paper' if back in ('red', 'slate') else 'ink'
            B.box((0, 0, 0), (.02, w, h), back, m=m)
            B.box((.012, 0, .10), (.004, w * .8, .07), pen, m=m)
            if rng.random() < .6:
                B.disc(m @ V(.014, 0, -.05), m.to_3x3() @ V(1, 0, 0), .07, rng.choice(['red', 'busblue', 'ochre', 'char']), 10)
            else:
                for k in range(3):
                    B.box((.012, 0, -.02 - k * .045), (.004, w * .8, .016), pen, m=m)
    for z in (.19, .61):
        B.bbox((.40, -1.46, z - .02), (.50, 1.46, z + .02), 'pale')
    B.bbox((.40, -1.5, .98), (.46, 1.5, 1.08), 'red')
    B.merge(text('报 刊', .10, .003, 'cream', Matrix.Translation((.462, 0, 1.03)) @ FACE_RIGHT))
    return reg(B, 's_kiosk', None)


def copier():
    """The lid is down. It is turned with its face to the page when it is put in her way."""
    B = MB()
    B.rbox((0, 0, .50), (1.1, .74, .96), 'pale', .05)
    B.rbox((-.04, 0, 1.02), (1.06, .74, .14), 'slate', .03)
    B.rbox((.36, -.32, 1.02), (.26, .16, .10), 'ink', .02)
    B.box((.36, -.405, 1.03), (.18, .012, .07), 'screen')
    for z in (.26, .50, .74):
        B.bbox((-.48, -.385, z), (.48, -.375, z + .02), 'char')
        B.bbox((-.12, -.40, z - .09), (.12, -.375, z - .06), 'steel')
    B.rbox((-.64, 0, .70), (.22, .50, .05), 'fog', .01)
    for i in range(5):
        B.box((-.64, 0, .73 + i * .012), (.20, .34, .008), 'paper', r=(0, 0, i * 7 - 12))
    for x in (-.44, .44):
        B.cyl((x - .03, -.2, .04), (x + .03, -.2, .04), .04, .04, 7, 'ink')
    return reg(B, 's_copier')


def screens(B, x, y, rng, z=.75, turn=0):
    m = Matrix.Translation((x, y, z)) @ rot(0, 0, turn + rng.uniform(-9, 9))
    B.box((0, 0, .012), (.18, .26, .02), 'char', m=m)
    B.box((0, 0, .12), (.03, .05, .22), 'char', m=m)
    B.rbox((0, 0, .34), (.035, .60, .35), 'ink', .012, m=m)
    B.box((-.02, 0, .345), (.006, .55, .31), 'screen', m=m)


def desks():
    """Three in a row, everything pushed to the back."""
    rng = random.Random(6)
    B = MB()
    for i in range(3):
        y = -1.6 + i * 1.6
        B.rbox((-.12, y, .725), (1.16, 1.59, .05), 'cream', .012)
        for yy in (y - .74, y + .74):
            B.bbox((-.60, yy - .025, 0), (.40, yy + .025, .70), 'fog')
        B.bbox((-.64, y - .72, .30), (-.60, y + .72, .70), 'steel')
        screens(B, -.50, y + rng.uniform(-.25, .1), rng)
        for _ in range(3):
            h = rng.uniform(.01, .035)
            B.box((rng.uniform(-.2, .3), y + rng.uniform(-.6, .6), .75 + h / 2), (.30, .22, h), 'paper', r=(0, 0, rng.uniform(-30, 30)))
        B.cyl((-.42, y + .52, .75), (-.42, y + .52, .86), .036, .044, 8, rng.choice(['red', 'busblue', 'pale']))
    # drawers under the ends
    for y in (-2.05, .5):
        B.rbox((.02, y, .34), (.62, .42, .62), 'pale', .02)
        for z in (.18, .36, .54):
            B.bbox((.33, y - .17, z), (.338, y + .17, z + .014), 'char')
    return reg(B, 's_desks')


def cabinet():
    B = MB()
    B.bbox((-.36, -1.8, .06), (.32, 1.8, 1.11), 'busblue')
    B.bbox((-.38, -1.8, 1.10), (.36, 1.8, 1.15), 'pale')
    B.bbox((-.30, -1.76, 0), (.26, 1.76, .07), 'ink')
    for i in range(4):
        y = -1.8 + i * .9
        B.bbox((.315, y - .012, .08), (.33, y + .012, 1.09), 'ink')
        for d in (.03, .455):
            B.bbox((.32, y + d, .12), (.335, y + d + .415, 1.06), 'bluedark' if (i + (d > .1)) % 2 else 'busblue')
        for d in (.40, .50):
            B.bbox((.335, y + d - .012, .52), (.352, y + d + .012, .70), 'cream')
    return reg(B, 's_cabinet', None)


for f in (bench, kiosk, copier, desks, cabinet):
    f()


# ---------------------------------------------------------------------------
# In front of it all: black, and gone before you know what it was
# ---------------------------------------------------------------------------
def ragged(B, y, z0, z1, way, rng, reach, x=0.0, mat='ink', lean=0.0):
    """An edge as a dry brush leaves it: hairs side by side, no two of them running out at the same place."""
    z = z0
    swell = 0.0
    while z < z1:
        h = rng.uniform(.018, .05)
        swell += (rng.random() - swell) * .22          # they come away from the edge in clumps
        out = reach * (.12 + .88 * swell ** 2) * rng.uniform(.25, 1)
        k = lean * (z - z0)
        t = h * rng.uniform(.1, .5)
        p = [(x, y + k - way * .05, z), (x, y + k + way * out, z + h * .5 - t * .5), (x, y + k + way * out, z + h * .5 + t * .5), (x, y + k - way * .05, z + h)]
        B.add(p, [(0, 1, 2, 3) if way > 0 else (3, 2, 1, 0)], mat)
        z += h * rng.uniform(.8, 1.5)


def wipe(name, seed, w, reach):
    rng = random.Random(seed)
    B = MB()
    lo, hi = -5.0, 10.0
    B.bbox((-.3, -w / 2, lo), (.3, w / 2, hi), 'ink')
    for way in (1, -1):
        ragged(B, way * w / 2, lo, hi, way, rng, reach, .31)
    return reg(B, name, None)


def trunk():
    """A plane tree on the near pavement."""
    rng = random.Random(5)
    B = MB()
    pts = [(0, .10 * math.sin(i * 1.1), -9 + i * 1.6) for i in range(17)]
    wide = lambda i: .30 - .010 * max(0, i - 5)
    B.tube(pts, [wide(i) for i in range(17)], 9, 'ink')
    for i in range(16):
        for way in (1, -1):
            y0, y1 = pts[i][1] + way * (wide(i) - .01), pts[i + 1][1] + way * (wide(i + 1) - .01)
            ragged(B, y0, pts[i][2], pts[i + 1][2], way, rng, .20, .16, lean=(y1 - y0) / (pts[i + 1][2] - pts[i][2]))
    for i, way in ((9, 1), (10, -1), (11, 1), (12, -1), (13, 1)):
        p = V(pts[i])
        B.tube([p, p + V(0, way * .9, .9), p + V(0, way * 1.7, 2.3), p + V(0, way * 2.1, 3.9)], [.14, .10, .065, .02], 6, 'ink')
        B.tube([p + V(0, way * .9, .9), p + V(0, way * 1.9, 1.3), p + V(0, way * 2.9, 2.2)], [.07, .045, .012], 5, 'ink')
    return reg(B, 's_trunk', None)


wipe('s_wipe', 1, .95, .34)
trunk()


# ---------------------------------------------------------------------------
# The street: her line is along the gutter side of a wide road, which runs out under the camera
# ---------------------------------------------------------------------------
KERB, NEAR, RAIL = -3.9, 20.0, 17.0


def scrawl(B, rng, x, y, n, step, w=.03):
    a = rng.uniform(0, TAU)
    pts = [V(x, y, 0)]
    for _ in range(n):
        a += rng.uniform(-.8, .8)
        pts.append(pts[-1] + V(math.cos(a) * 1.4, math.sin(a), 0) * step * rng.uniform(.5, 1.3))
    for p, q in zip(pts, pts[1:]):
        d = (q - p).normalized()
        s = V(-d.y, d.x, 0) * w * rng.uniform(.3, 1)
        z = V(0, 0, .006)
        B.add([p - s + z, q - s * .5 + z, q + s * .5 + z, p + s + z], [(0, 1, 2, 3)], 'char')


def road(name, seed, L=14.0):
    rng = random.Random(seed)
    B = MB()
    h = L / 2
    B.quad((KERB, -h, 0), (NEAR, -h, 0), (NEAR, h, 0), (KERB, h, 0), 'asphalt')
    B.bbox((KERB - .26, -h, -.05), (KERB, h, .16), 'pale')
    B.bbox((KERB, -h, 0), (KERB + .32, h, .004), 'slate')
    a, b = -7.4, KERB - .26
    B.quad((a, -h, .14), (b, -h, .14), (b, h, .14), (a, h, .14), 'kerb')
    for i in range(int(L)):
        B.bbox((a, -h + i - .014, .14), (b, -h + i + .014, .146), 'steel')
    for x in (a + 1.05, a + 2.1):
        B.bbox((x - .012, -h, .14), (x + .012, h, .146), 'steel')
    B.bbox((a + 1.5, -h, .14), (a + 1.8, h, .152), 'tactile')
    for y in (-h + 3, h - 4):                    # drains
        B.bbox((KERB + .02, y - .4, 0), (KERB + .32, y + .4, .008), 'ink')
    for y in (-h + 1.2, 1.2):
        B.bbox((5.0, y, 0), (5.22, y + 3.0, .008), 'roadline')
    B.bbox((11.2, -h, 0), (11.42, h, .008), 'roadline')
    B.bbox((11.75, -h, 0), (11.97, h, .008), 'roadline')
    # the far side of it, which is this side: a kerb, and a guard rail right under the camera
    B.bbox((16.1, -h, 0), (16.4, h, .13), 'pale')
    B.bbox((16.4, -h, 0), (NEAR, h, .12), 'kerb')
    for z, t in ((.94, .045), (.50, .025), (.26, .025)):
        B.bbox((RAIL - .03, -h, z - t), (RAIL + .03, h, z + t), 'ink')
    for i in range(6):
        y = -h + (i + .5) * L / 6
        B.bbox((RAIL - .05, y - .05, 0), (RAIL + .05, y + .05, 1.04), 'ink')
        B.bbox((RAIL - .14, y - .14, .12), (RAIL + .14, y + .14, .17), 'ink')
    for _ in range(4):
        x, y = rng.uniform(-1, 16), rng.uniform(-h + 1.5, h - 1.5)
        j = lambda: rng.uniform(.6, 1.5)
        B.prism([(x - j(), y - j()), (x + j(), y - j()), (x + j(), y + j()), (x - j(), y + j())], 0, .004, rng.choice(['steel', 'slate']))
    for _ in range(9):
        scrawl(B, rng, rng.uniform(-3, 17), rng.uniform(-h + 1, h - 1), rng.randint(4, 8), .6)
    x, y = rng.uniform(1.5, 9), rng.uniform(-4, 4)
    B.cyl((x, y, 0), (x, y, .012), .42, .42, 14, 'slate')
    B.cyl((x, y, 0), (x, y, .016), .33, .33, 14, 'char')
    return reg(B, name, None)


def zebra():
    B = MB()
    for i in range(15):
        x = -3.2 + i * 1.5
        B.bbox((x - .36, -1.7, 0), (x + .36, 1.7, .010), 'roadline')
    return reg(B, 's_zebra', None)


zebra()
road('s_road_a', 5)
road('s_road_b', 12)


def spill(rng, x, y, rx, ry, n=20, j=.20):
    return [(x + math.cos(TAU * i / n) * rx * rng.uniform(1 - j, 1 + j), y + math.sin(TAU * i / n) * ry * rng.uniform(1 - j, 1 + j)) for i in range(n)]


def pool(name, seed):
    """Last night's rain, with the sky in it."""
    rng = random.Random(seed)
    B = MB()
    B.prism(spill(rng, 0, 0, 1.0, 2.6), 0, .007, 'glass')
    B.prism(spill(rng, .12, .2, .72, 2.0), .007, .012, 'fog')
    B.prism(spill(rng, .3, -.4, .30, 1.1, 14), .012, .016, 'pale')
    for _ in range(3):
        B.prism(spill(rng, rng.uniform(-1.6, 1.6), rng.uniform(2.6, 3.8) * rng.choice([1, -1]), .22, .5, 12), 0, .007, 'glass')
    return reg(B, name, None)


pool('s_pool_a', 4)
pool('s_pool_b', 9)


# ---------------------------------------------------------------------------
# The station: one tall white wall from end to end, with the hall, the stairs and the platform in front of it
# ---------------------------------------------------------------------------
WALL, DROP, RUN = -5.2, 4.8, 10.0
TOP = 19.0


def panels(B, y0, y1, z0, z1):
    """White panels with a black skirting."""
    B.bbox((WALL - .3, y0, z0), (WALL, y1, z1), 'pale')
    n = round((y1 - y0) / 1.5)
    for i in range(n):
        y = y0 + (y1 - y0) * i / n
        B.bbox((WALL, y - .014, z0), (WALL + .012, y + .014, z1), 'steel')
    z = z0 + 2.5
    while z < z1:
        B.bbox((WALL, y0, z - .014), (WALL + .012, y1, z + .014), 'steel')
        z += 2.5


def tiles(B, x0, y0, y1, z):
    B.quad((x0, y0, z), (NEAR, y0, z), (NEAR, y1, z), (x0, y1, z), 'tile')
    y = y0
    while y < y1 - .01:
        B.bbox((x0, y - .014, z), (NEAR, y + .014, z + .005), 'fog')
        y += 1.5
    x = x0 + 1.6
    while x < NEAR:
        B.bbox((x - .016, y0, z), (x + .016, y1, z + .005), 'fog')
        x += 1.6


def strip_sign(B, y, z, label, w):
    B.bbox((WALL, y - w / 2, z - .36), (WALL + .10, y + w / 2, z + .36), 'busblue')
    B.merge(text(label, .44, .008, 'paper', Matrix.Translation((WALL + .11, y, z)) @ FACE_RIGHT))


def hall(name, seed, word, big):
    """The ticket hall."""
    rng = random.Random(seed)
    L, h = 12.0, 6.0
    B = MB()
    panels(B, -h, h, 0, TOP)
    B.bbox((WALL, -h, 0), (WALL + .07, h, .36), 'ink')
    tiles(B, WALL, -h, h, 0)
    B.bbox((-2.35, -h, 0), (-2.0, h, .010), 'tactile')
    strip_sign(B, -2.6, 3.55, word, 5.2)
    on_wall = lambda y, z: Matrix.Translation((WALL + .002, y, z)) @ FACE_RIGHT
    poster(B, on_wall(-4.3, 1.75), 1.7, 1.9, rng, big)
    poster(B, on_wall(-1.6, 1.75), 1.7, 1.9, rng)
    # a ticket machine or two, let into the wall
    for y in (2.2, 3.7):
        B.rbox((WALL + .26, y, .95), (.55, 1.05, 1.9), 'busblue', .04)
        B.bbox((WALL + .53, y - .36, 1.02), (WALL + .55, y + .36, 1.62), 'screen')
        B.bbox((WALL + .53, y - .30, .44), (WALL + .55, y + .10, .62), 'ink')
        B.bbox((WALL + .53, y + .22, .70), (WALL + .55, y + .38, .92), 'tactile')
    B.cyl((WALL, 5.1, 3.6), (WALL + .14, 5.1, 3.6), .44, .44, 20, 'ink')
    B.cyl((WALL + .14, 5.1, 3.6), (WALL + .15, 5.1, 3.6), .38, .38, 20, 'paper')
    B.box((WALL + .155, 5.1 - .10, 3.6 + .07), (.01, .26, .03), 'ink', r=(-35, 0, 0))
    B.box((WALL + .16, 5.1, 3.6 + .15), (.01, .03, .30), 'ink')
    return reg(B, name, None)


hall('s_hall_a', 4, '天通苑  5 号线', '快')
hall('s_hall_b', 11, '→ 进站  请排队', '忍')


def stairs():
    """One broad flight in section, the wall going on behind it and the platform already there in front."""
    rng = random.Random(12)
    B = MB()
    n, FRONT = 26, 1.9
    panels(B, 0, RUN, -DROP, TOP)
    # the skirting comes down with the steps
    B.prism([(0, 0), (RUN, -DROP), (RUN, -DROP + .42), (0, .42)], WALL, WALL + .07, 'ink', axis='x')
    for i in range(n):
        y0, y1 = RUN * i / n, RUN * (i + 1) / n
        z = -DROP * i / n
        B.bbox((WALL, y0, -DROP - .4), (FRONT, y1, z), 'tile')
        B.bbox((WALL, y1 - .06, z - .001), (FRONT, y1 + .012, z + .006), 'ink')
        B.bbox((FRONT - .02, y0, -DROP), (FRONT + .03, y1, z - .16), 'black')
        B.bbox((FRONT - .02, y0, z - .16), (FRONT + .035, y1 + .02, z + .004), 'paper')
    for x in (WALL + .5, FRONT - .12):
        for dz in (.92, .62):
            B.tube([(x, -.5, dz), (x, 0, dz), (x, RUN, -DROP + dz), (x, RUN + .5, -DROP + dz)], .030, 6, 'paper' if x < 0 else 'ink')
        for k in range(8):
            t = (k + .1) / 7.4
            B.cyl((x, RUN * t, -DROP * t - .1), (x, RUN * t, -DROP * t + .92), .022, .022, 5, 'steel' if x < 0 else 'ink')
    for k, word in enumerate(('早', None, None, '冲')):
        t = (k + .5) / 4
        poster(B, Matrix.Translation((WALL + .002, RUN * t, -DROP * t + 2.5)) @ FACE_RIGHT, 1.35, 1.7, rng, word)
    # the platform's floor, under and in front
    tiles(B, FRONT, 0, RUN, -DROP)
    # what holds the hall up
    B.bbox((WALL, -.6, -.55), (NEAR, .0, -.004), 'ink')
    B.bbox((WALL, -.02, -.12), (NEAR, .012, .012), 'paper')
    return reg(B, 's_stairs', None)


def under():
    """Beneath the ticket hall: only ever seen over her shoulder, on the way down."""
    L, h = 12.0, 6.0
    B = MB()
    B.bbox((WALL - .3, -h, -DROP), (WALL, h, -.5), 'slate')
    B.bbox((WALL, -h, -.55), (NEAR, h, -.004), 'ink')
    for x in (-3, 1, 5):
        B.bbox((x - .16, -h, -.62), (x + .16, h, -.55), 'lamp')
    tiles(B, WALL, -h, h, -DROP)
    for y in (-3, 3):
        B.bbox((-2.4, y - .3, -DROP), (-1.8, y + .3, -.5), 'black')
    return reg(B, 's_under', None)


def platform(name, seed, word, big):
    rng = random.Random(seed)
    L, h = 12.0, 6.0
    EDGE = -1.62
    B = MB()
    panels(B, -h, h, -1.3, TOP)
    B.bbox((WALL, -h, -1.3), (WALL + .05, h, -.1), 'black')
    B.bbox((WALL, -h, -.1), (WALL + .07, h, .16), 'ink')
    tiles(B, EDGE, -h, h, 0)
    B.bbox((EDGE - .10, -h, -.28), (EDGE, h, .0), 'concrete')
    B.bbox((EDGE - .10, -h, -.02), (EDGE + .10, h, .014), 'paper')
    B.bbox((EDGE + .34, -h, 0), (EDGE + .68, h, .012), 'tactile')
    # the pit
    B.quad((WALL, -h, -1.3), (EDGE, -h, -1.3), (EDGE, h, -1.3), (WALL, h, -1.3), 'char')
    B.bbox((EDGE - .14, -h, -1.3), (EDGE - .08, h, -.2), 'ink')
    for x in (-3.92, -2.48):
        B.bbox((x - .04, -h, -1.22), (x + .04, h, -1.08), 'fog')
    for i in range(16):
        B.bbox((-4.4, -h + i * .75, -1.3), (-2.0, -h + i * .75 + .24, -1.22), 'slate')
    strip_sign(B, 2.6, 4.2, word, 5.2)
    on_wall = lambda y, z: Matrix.Translation((WALL + .002, y, z)) @ FACE_RIGHT
    poster(B, on_wall(-3.6, 1.7), 3.2, 1.9, rng, big)
    poster(B, on_wall(2.6, 1.7), 3.2, 1.9, rng)
    return reg(B, name, None)


stairs()
under()
platform('s_plat_a', 3, '5 号线  往 上班', '再快一点')
platform('s_plat_b', 8, '天通苑  ↓  996', '别迟到')


def slant(name, a, b, lean):
    """Never seen: it hangs between the sun and the wall, and what gets past its edges falls across the panels in hard diagonals."""
    B = MB()
    h, lo, hi = 6.0, -8.0, 26.0
    k = lambda y, z: y + (z - lo) * lean / (hi - lo)
    B.prism([(k(-h + a, lo), lo), (k(-h + b, lo), lo), (k(-h + b, hi), hi), (k(-h + a, hi), hi)], 5.9, 6.1, 'ink', axis='x')
    return reg(B, name, None)


slant('s_slant', 0, 10.5, 24.0)
slant('s_sliver', 0, 2.2, 24.0)


# ---------------------------------------------------------------------------
# The office: a tower with its front off. One floor is hers, the rest go on without her.
# ---------------------------------------------------------------------------
BACK, CUT, FLOOR = -11.0, 3.0, 3.5
# (hers is a good deal higher than the rest, or she would have her head through the ceiling at every jump)


def shell(B, L=12.0, lamps=True, dark=False, high=FLOOR):
    h = L / 2
    z1 = high - .42
    head = z1 - .38
    B.quad((BACK, -h, 0), (CUT, -h, 0), (CUT, h, 0), (BACK, h, 0), 'slate' if dark else 'steel')
    for i in range(6):
        for j in range(7):
            if (i + j) % 2:
                B.bbox((BACK + j * 2 + .01, -h + i * 2 + .01, 0), (BACK + j * 2 + 1.99, -h + i * 2 + 1.99, .004), 'char' if dark else 'slate')
    # the ceiling, and the floor above in section
    B.bbox((BACK, -h, z1), (CUT, h, high - .02), 'char' if dark else 'slate')
    B.bbox((CUT, -h, z1 - .02), (CUT + .05, h, high + .01), 'ink')
    B.bbox((CUT + .05, -h, high - .05), (CUT + .07, h, high + .012), 'paper')
    for i in range(6):
        y = -h + 1 + i * 2
        if lamps:
            B.bbox((BACK + .6, y - .17, z1 - .05), (CUT - .5, y + .17, z1 + .01), 'lamp')
        for d in (-.21, .21):
            B.bbox((BACK + .6, y + d - .03, z1 - .07), (CUT - .5, y + d + .03, z1 + .01), 'ink')
    # windows all along the back
    B.bbox((BACK - .2, -h, 0), (BACK, h, .8), 'fog')
    B.bbox((BACK - .2, -h, head), (BACK, h, z1), 'fog')
    B.bbox((BACK - .12, -h, .8), (BACK - .06, h, head), 'glass' if dark else 'glasslit')
    for i in range(8):
        y = -h + i * 1.5
        B.bbox((BACK - .14, y - .06, .8), (BACK + .02, y + .06, head), 'char')
    if high > 4:
        B.bbox((BACK - .14, -h, 2.62), (BACK, h, 2.72), 'char')


def blinds(B, rng, L=12.0, top=2.62, most=9):
    h = L / 2
    for i in range(8):
        for k in range(rng.choice([2, 3, 5, most])):
            B.bbox((BACK - .02, -h + i * 1.5 + .08, top - k * .17), (BACK + .03, -h + (i + 1) * 1.5 - .08, top + .08 - k * .17), 'cream')


def worker(B, x, y, way, rng, up=False):
    """Somebody at work, a floor or two away: `way` is which end of the page they face."""
    m = Matrix.Translation((x, y, 0)) @ Matrix.Diagonal((1, way, 1, 1))
    c = rng.choice(['coat1', 'coat2', 'coat3', 'coat4', 'coat5', 'denim', 'black', 'slate', 'cream'])
    skin, hair = rng.choice(['skin', 'skin2']), rng.choice(['hair', 'hair', 'char', 'ink'])
    lean = rng.uniform(.02, .14)
    z = 0 if up else .02
    ring = lambda yy, zz, rx, ry: [V(math.cos(TAU * i / 6) * rx, yy + math.sin(TAU * i / 6) * ry, zz) for i in range(6)]
    seat = .92 if up else .50
    B.loft([ring(0, seat - .06, .17, .13), ring(lean * .4, seat + .24, .16, .12), ring(lean, seat + .50, .20, .11), ring(lean * 1.1, seat + .60, .08, .07)], c, m=m)
    B.ellipsoid(m @ V(0, lean * 1.5 + .04, seat + .76), (.095, .105, .125), skin, 7, 4)
    B.ellipsoid(m @ V(0, lean * 1.5 - .005, seat + .80), (.108, .115, .115), hair, 7, 4)
    if up:
        B.cyl(m @ V(-.08, 0, 0), m @ V(-.08, 0, seat), .055, .075, 6, 'char')
        B.cyl(m @ V(.08, .05, 0), m @ V(.08, 0, seat), .055, .075, 6, 'char')
        B.tube([m @ V(.20, lean, seat + .46), m @ V(.24, lean + .16, seat + .42), m @ V(.22, lean + .12, seat + .86)], [.05, .045, .035], 5, c)
        B.ellipsoid(m @ V(.22, lean + .11, seat + .92), .055, skin, 6, 4)
    else:
        B.tube([m @ V(.18, lean, seat + .44), m @ V(.20, lean + .10, seat + .22), m @ V(.16, lean + .36, seat + .28)], [.05, .045, .032], 5, c)
        B.tube([m @ V(.09, .02, seat), m @ V(.09, .40, seat), m @ V(.09, .44, .06)], [.075, .065, .045], 5, 'char')
        B.bbox(m @ V(-.21, -.22, .40), m @ V(.21, .22, .46), 'ink') if way > 0 else B.bbox((x - .21, y - .22, .40), (x + .21, y + .22, .46), 'ink')
        B.box(m @ V(0, -.24, .78), (.40, .05, .46), 'ink')
        B.cyl((x, y, .05), (x, y, .42), .03, .03, 5, 'fog')
        B.box((x, y, .05), (.44, .06, .05), 'fog')
        B.box((x, y, .05), (.06, .44, .05), 'fog')


def desk_row(B, x, rng, empty=.12, far=False):
    """Everyone facing the same way, one behind another."""
    for i in range(6):
        y = -6 + 1.0 + i * 2.0
        B.bbox((x - .72, y + .20, .70), (x + .62, y + .98, .745), 'pale')
        for xx in (x - .66, x + .56):
            B.bbox((xx - .02, y + .24, 0), (xx + .02, y + .94, .70), 'fog')
        B.bbox((x - .72, y + .96, .30), (x + .62, y + .99, 1.12), 'denim')
        if far:
            B.box((x, y + .74, 1.10), (.58, .04, .34), 'ink')
            continue
        m = Matrix.Translation((x + rng.uniform(-.1, .1), y + .74, .745)) @ rot(0, 0, rng.uniform(-8, 8))
        B.box((0, 0, .11), (.05, .03, .22), 'char', m=m)
        B.box((0, 0, .36), (.58, .04, .34), 'ink', m=m)
        B.box((0, -.024, .36), (.53, .006, .29), 'screen', m=m)
        h = rng.uniform(.04, .30)
        B.box((x + .42, y + .62, .745 + h / 2), (.24, .30, h), 'paper', r=(0, 0, rng.uniform(-12, 12)))
        if rng.random() > empty:
            worker(B, x + rng.uniform(-.06, .06), y - .12, 1, rng)


def storey(name, seed):
    rng = random.Random(seed)
    B = MB()
    shell(B)
    blinds(B, rng)
    for x in (.9, -2.6, -6.2):
        desk_row(B, x, rng, far=x < -5)
    return reg(B, name, None)


def rally():
    """The morning meeting: arms up, all together."""
    rng = random.Random(17)
    B = MB()
    shell(B)
    blinds(B, rng)
    for x in (.8, -1.2, -3.2):
        for i in range(6):
            worker(B, x + rng.uniform(-.1, .1), -4.4 + i * 1.35 + (.5 if x == -1.2 else 0), 1, rng, True)
    worker(B, -.6, 5.0, -1, rng, True)
    B.bbox((-1.6, 5.55, .7), (.6, 5.62, 2.2), 'paper')
    for x in (-1.4, .4):
        B.bbox((x - .03, 5.56, 0), (x + .03, 5.62, .7), 'char')
    B.bbox((-6, -5.6, 2.15), (-5.9, 5.6, 2.8), 'red')
    B.merge(text('加油  加油  加油', .5, .006, 'cream', Matrix.Translation((-5.89, 0, 2.48)) @ FACE_RIGHT))
    return reg(B, 's_rally', None)


def late():
    """The lights went off hours ago. One of them has not noticed."""
    rng = random.Random(23)
    B = MB()
    shell(B, lamps=False, dark=True)
    for x in (.9, -2.6):
        desk_row(B, x, rng, 1.0)
    worker(B, .9, -6 + 1.0 + 4 - .12, 1, rng)
    B.cyl((1.35, -.3, .745), (1.35, -.3, 1.15), .02, .02, 5, 'fog')
    B.loft([[V(1.35 + math.cos(TAU * i / 9) * r, -.42 + math.sin(TAU * i / 9) * r, z) for i in range(9)] for r, z in ((.16, 1.06), (.06, 1.20))], 'lamp')
    return reg(B, 's_dark', None)


def own():
    """The floor she is on: empty at the front, where she needs it."""
    rng = random.Random(2)
    B = MB()
    shell(B, high=OWN)
    blinds(B, rng, top=OWN - .88, most=11)
    B.bbox((1.75, -6, 0), (1.85, 6, .008), 'pale')
    B.bbox((-1.45, -6, 0), (-1.35, 6, .008), 'pale')
    return reg(B, 's_own', None)


storey('s_storey_a', 2)
storey('s_storey_b', 9)
rally()
late()
own()

for o, t in KIT:
    print('%-12s %6d tris' % (o.name, t))
print('TOTAL', sum(t for _, t in KIT))
export('side.glb', [o for o, _ in KIT])

out = arg('preview')
if out:
    D = {o.name: o for o, _ in KIT}

    def only(names):
        for o, _ in KIT:
            o.hide_render = o.name not in names
            o.location = (0, 0, 0)
    names = ['s_sign', 's_quilts', 's_scaffold', 's_lowsign', 's_slogan', 's_bench', 's_kiosk', 's_copier', 's_desks', 's_cabinet']
    only(names)
    y = 0
    for n in names:
        w = D[n].dimensions.y if n != 's_copier' else 1.1
        D[n].location = (0, y + w / 2, 9 if n in ('s_sign', 's_quilts', 's_lowsign', 's_slogan') else 0)
        if n == 's_copier':
            D[n].rotation_euler = (0, 0, math.pi / 2)
        y += w + .6
    preview(os.path.join(out, 'sd_things.png'), (30, y / 2, 2.2), (0, y / 2, 1.6), lens=34, res=(1700, 520))
    only(['s_stairs', 's_under', 's_hall_a', 's_plat_a'])
    D['s_hall_a'].location = (0, -6, 0)
    D['s_under'].location = (0, -6, 0)
    D['s_plat_a'].location = (0, 16, -4.8)
    preview(os.path.join(out, 'sd_station.png'), (24, 5, 0), (0, 5, 0), lens=28, res=(1400, 800))
    only(['s_own', 's_storey_a', 's_rally', 's_dark'])
    D['s_storey_a'].location = (0, 0, OWN)
    D['s_rally'].location = (0, 0, -FLOOR)
    D['s_dark'].location = (0, 0, OWN + FLOOR)
    preview(os.path.join(out, 'sd_office.png'), (24, 0, 2.2), (0, 0, 2.2), lens=40, res=(1100, 1100))
