"""Where it has all been leading to: the front of the building, as flat as it is in the drawings, and the doors, from the inside."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from kit import *

reset()
KIT = []


def reg(mb, name, smooth=None):
    ob = mb.obj(name, smooth)
    KIT.append((ob, mb.tris))
    return ob


def front(B, x0, x1, z0, z1, y, mat):
    """One flat face, towards the street."""
    B.quad((x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1), mat)


def fat(B, s, size, depth, mat, m, by=.016):
    """Heavy lettering. Swelling the outline would tie a busy character in knots, and four of them side by side do not."""
    for a, b in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        B.merge(text(s, size, depth, mat, m @ Matrix.Translation((a * size * by, b * size * by * .8, 0)), bold=0))


INSIDE = rot(90, 0, 180)            # text plane -> facing into the building


# ---------------------------------------------------------------------------
# The front. Its door is at the origin, and the street is where y is negative.
# ---------------------------------------------------------------------------
WIDE, GROUND, STOREY, STOREYS, BAY = 33.0, 5.4, 3.7, 13, 3.0
SIGN = '永远有限公司'                 # Forever Limited


def hq():
    rng = random.Random(9)
    B = MB()
    top = GROUND + STOREY * STOREYS
    front(B, -WIDE, WIDE, 0, top, 0, 'concrete')
    for s in (-1, 1):                                       # and what else there is down this street
        x0, x1 = sorted((s * (WIDE + .6), s * (WIDE + 30)))
        front(B, x0, x1, 0, 26 + 9 * s, 3, 'fog')
        for f in range(7 + 2 * s):
            for i in range(9):
                x = x0 + 1.6 + i * 3.2
                front(B, x - .9, x + .9, 3.2 + f * 3.3, 5.2 + f * 3.3, 2.95, 'glass')

    bays = round(2 * WIDE / BAY)
    for f in range(STOREYS):
        z = GROUND + STOREY * f
        for i in range(bays):
            x = -WIDE + BAY * (i + .5)
            if abs(x) < 4.6 and f in (1, 2):                # where the clock hangs
                continue
            a, b, lo, hi = x - 1.10, x + 1.10, z + .95, z + 3.2
            B.bbox((a - .10, -.08, lo - .10), (b + .10, 0, hi + .10), 'pale')
            lit = rng.random() < .34
            front(B, a, b, lo, hi, -.09, 'glasslit' if lit else 'glass')
            if lit:                                         # somebody has been there since seven
                for k in range(rng.choice((0, 1, 1, 2))):
                    xx = x + (-.5, .45)[k] + rng.uniform(-.15, .15)
                    front(B, xx - .22, xx + .22, lo, lo + .55, -.10, rng.choice(['coat1', 'coat4', 'slate']))
                    B.disc((xx, -.10, lo + .72), (0, -1, 0), .15, 'hair', 9)
            if rng.random() < .7:                           # and would rather not see what the weather is like
                front(B, a, b, hi - rng.choice((.35, .6, .9, 1.3, 1.3, 1.9)), hi, -.11, 'pale' if lit else 'fog')
            B.bbox((x - .03, -.13, lo), (x + .03, -.09, hi), 'char')
            if rng.random() < .25:
                B.bbox((a + .1, -.62, lo - .75), (a + .95, -.02, lo - .15), 'pale')
                front(B, a + .18, a + .68, lo - .68, lo - .22, -.63, 'slate')
        B.bbox((-WIDE, -.22, z - .18), (WIDE, 0, z + .18), 'cream')
    for i in range(bays + 1):
        x = -WIDE + BAY * i
        if abs(x) < 4.6:
            B.bbox((x - .20, -.42, GROUND + STOREY * 3), (x + .20, 0, top), 'cream')
        else:
            B.bbox((x - .20, -.42, GROUND), (x + .20, 0, top), 'cream')
    B.bbox((-WIDE - .5, -.9, top), (WIDE + .5, 1, top + 1.1), 'pale')

    # the ground floor is all glass, so that everybody can see how late it is
    front(B, -WIDE, WIDE, .5, GROUND - .9, -.02, 'glasslit')
    B.bbox((-WIDE, -.16, 0), (WIDE, 0, .5), 'slate')
    for i in range(2 * bays + 1):
        x = -WIDE + BAY / 2 * i
        if abs(x) > 3.1:
            B.bbox((x - .05, -.10, .5), (x + .05, 0, GROUND - .9), 'char')
    B.bbox((-WIDE, -.12, 2.75), (WIDE, 0, 2.90), 'char')
    for k in range(7):
        for s in (-1, 1):
            x = s * (5.2 + 4.3 * k)
            B.bbox((x - .42, -1.5, 0), (x + .42, -.7, GROUND - .9), 'pale')
    B.bbox((-WIDE - .5, -1.8, GROUND - .9), (WIDE + .5, 0, GROUND + .3), 'pale')
    # the doors, a roof over them, and the name of the firm
    front(B, -3.1, 3.1, 0, 2.75, -.17, 'lamp')
    for i in range(5):
        x = -3.1 + 1.55 * i
        B.bbox((x - .07, -.24, 0), (x + .07, -.16, 2.8), 'ink')
    for i in range(4):
        x = -3.1 + 1.55 * i
        B.bbox((x + (.25 if i % 2 else 1.22), -.26, .8), (x + (.33 if i % 2 else 1.30), -.18, 1.7), 'ink')
    B.bbox((-4.4, -4.2, 3.25), (4.4, 0, 3.62), 'char')
    for x in (-4.0, 4.0):
        B.cyl((x, -3.9, 0), (x, -3.9, 3.25), .09, .09, 10, 'steel')
    for i in range(3):
        B.bbox((-6.4 + .5 * i, -5.4 + .5 * i, 0), (6.4 - .5 * i, 0, .13 * (i + 1)), 'tile' if i % 2 else 'pale')
    B.bbox((-7.3, -1.95, GROUND + .3), (7.3, -.5, GROUND + 2.95), 'ink')
    for i, c in enumerate(SIGN):
        fat(B, c, 1.95, .05, 'paper', Matrix.Translation(((i - 2.5) * 2.3, -2.0, GROUND + 1.64)) @ FACE_BACK)

    # and over that a clock, in case anybody should forget what this is about. Its hands come separately
    z = GROUND + STOREY * 1 + 3.75
    B.bbox((-4.3, -.5, GROUND + 3.2), (4.3, 0, GROUND + STOREY * 3 - .2), 'pale')
    B.cyl((0, -.5, z), (0, -.95, z), 3.25, 3.25, 64, 'char')
    B.cyl((0, -.9, z), (0, -1.0, z), 2.95, 2.95, 64, 'paper')
    for i in range(60):
        a = TAU * i / 60
        l, w = (.66, .20) if i % 15 == 0 else (.50, .13) if i % 5 == 0 else (.16, .05)
        B.box((math.sin(a) * (2.72 - l / 2), -1.02, z + math.cos(a) * (2.72 - l / 2)), (w, .04, l), 'ink', r=(0, math.degrees(a), 0))

    # the square in front of it
    B.quad((-64, -44, 0), (64, -44, 0), (64, 3, 0), (-64, 3, 0), 'tile')
    for i in range(43):
        x = -63 + 3 * i
        B.bbox((x - .03, -44, 0), (x + .03, -.2, .006), 'fog')
    for i in range(14):
        B.bbox((-64, -2 - 3 * i - .03, 0), (64, -2 - 3 * i + .03, .006), 'fog')
    for s in (-1, 1):
        for k in range(4):
            x = s * (10.6 + 7.2 * k)
            B.bbox((x - 1.3, -10.3, 0), (x + 1.3, -8.5, .62), 'concrete')
            B.bbox((x - 1.15, -10.15, .62), (x + 1.15, -8.65, .66), 'coat2')
    for k, c in enumerate(('slate', 'pale', 'busblue')):
        x = -27.4 + 1.9 * k
        B.cyl((x, -8, 0), (x, -8, 13.5), .07, .05, 8, 'steel')
        B.ellipsoid((x, -8, 13.55), .12, 'steel', 8, 5)
        rows = [(x + .07 + 2.1 * u, -8 + .16 * math.sin(u * 5.2 + k), 13.3 - .25 * u * u) for u in (0, .25, .5, .75, 1)]
        for (x0, y0, z0), (x1, y1, z1) in zip(rows, rows[1:]):
            for a, b in (((x0, y0), (x1, y1)), ((x1, y1), (x0, y0))):
                za, zb = (z0, z1) if a[0] < b[0] else (z1, z0)
                B.quad((a[0], a[1], za - 1.35), (b[0], b[1], zb - 1.35), (b[0], b[1], zb), (a[0], a[1], za), c)
    return reg(B, 'hq')


hq()


def hq_hands():
    """Both point to twelve, and turn about the origin."""
    for name, l, w, back, mat in (('hq_hour', 1.55, .26, .45, 'ink'), ('hq_min', 2.35, .18, .55, 'ink'), ('hq_sec', 2.5, .07, .8, 'orange')):
        B = MB()
        d = {'hq_hour': -1.06, 'hq_min': -1.10, 'hq_sec': -1.14}[name]
        B.box((0, d, (l - back) / 2), (w, .03, l + back), mat)
        if name == 'hq_sec':
            B.cyl((0, d, 0), (0, d - .03, 0), .17, .17, 20, mat)
        reg(B, name)


hq_hands()


def shade():
    """Never seen. Everything to the left of it is in the shade, and its edge leans back from the way she is going."""
    B = MB()
    lo, hi, lean = -10.0, 95.0, -46.0
    B.prism([(-170, lo), (lo * lean / hi, lo), (lean, hi), (-170, hi)], -.1, .1, 'ink', axis='y')
    return reg(B, 'shade')


shade()


# ---------------------------------------------------------------------------
# The same doors from the inside. She comes from where y is negative, towards us.
# ---------------------------------------------------------------------------
DOOR, HIGH, HALL = 1.08, 2.55, 9.0


def lobby():
    rng = random.Random(5)
    B = MB()
    up = 4.6
    B.quad((-HALL, 0, 0), (HALL, 0, 0), (HALL, 12, 0), (-HALL, 12, 0), 'tile')
    for i in range(13):
        x = -HALL + 1.5 * i
        B.bbox((x - .012, 0, 0), (x + .012, 12, .004), 'steel')
    for i in range(8):
        B.bbox((-HALL, 1.5 * i + .7, 0), (HALL, 1.5 * i + .724, .004), 'steel')
    B.bbox((-1.75, .35, 0), (1.75, 2.3, .016), 'char')
    for i in range(6):
        B.bbox((-1.65, .48 + .31 * i, .016), (1.65, .50 + .31 * i, .020), 'ink')
    # glass from wall to wall, with a door in it
    for i in range(13):
        x = -HALL + 1.5 * i
        if abs(x) > DOOR:
            B.bbox((x - .045, -.07, 0), (x + .045, .07, up), 'char')
    for s in (-1, 1):
        B.bbox((s * (DOOR + .06) - .06, -.09, 0), (s * (DOOR + .06) + .06, .09, HIGH + .08), 'char')
        a, b = sorted((s * (DOOR + .12), s * HALL))
        B.bbox((a, -.06, 0), (b, .06, .16), 'char')
    B.bbox((-HALL, -.06, HIGH + .05), (HALL, .06, HIGH + .19), 'char')
    B.bbox((-HALL, -.14, up - .12), (HALL, .14, up + .4), 'slate')
    for i in range(12):                                     # all that there is to be seen of the glass itself
        x = -HALL + 1.5 * i + .75
        if abs(x) < DOOR:
            continue
        for k in range(rng.choice((1, 2, 2))):
            x0, z0, l = x + rng.uniform(-.5, .1), rng.uniform(.5, 1.5), rng.uniform(.5, 1.0)
            for w in (0, .07):
                B.quad((x0 + w, .01, z0), (x0 + w + .03, .01, z0), (x0 + w + .03 + l * .42, .01, z0 + l), (x0 + w + l * .42, .01, z0 + l), 'paper')
                B.quad((x0 + w + .03, .009, z0), (x0 + w, .009, z0), (x0 + w + l * .42, .009, z0 + l), (x0 + w + .03 + l * .42, .009, z0 + l), 'paper')
    # walls, and a ceiling with more light in it than anybody has asked for
    for s in (-1, 1):
        a, b = sorted((s * HALL, s * (HALL + .25)))
        B.bbox((a, -.2, 0), (b, 12, up), 'pale')
        for z in (1.2, 2.4, 3.6):
            B.bbox((min(s * HALL, s * (HALL - .015)), 0, z), (max(s * HALL, s * (HALL - .015)), 12, z + .03), 'steel')
    B.bbox((-HALL, 0, up), (HALL, 12, up + .25), 'pale')
    for x in (-6.75, -2.25, 2.25, 6.75):
        B.bbox((x - .14, .5, up - .03), (x + .14, 11.5, up), 'lamp')
    for i in range(4):
        B.bbox((-HALL, 1.2 + 3 * i, up - .22), (HALL, 1.5 + 3 * i, up), 'fog')
    # the desk where visitors have to sign, and something green that is not alive either
    B.bbox((-7.2, 3.3, 0), (-3.6, 4.1, 1.02), 'slate')
    B.bbox((-7.35, 3.2, 1.02), (-3.45, 4.2, 1.09), 'wood')
    B.bbox((-5.9, 3.5, 1.09), (-5.3, 3.56, 1.50), 'char')
    for x, y in ((4.3, 1.1), (7.6, 1.0), (-8.1, 1.0)):
        B.cyl((x, y, 0), (x, y, .55), .26, .33, 14, 'char')
        for k in range(13):
            a, l = k * 2.4, rng.uniform(.75, 1.35)
            d = (math.cos(a), math.sin(a))
            tip = (x + d[0] * l * .48, y + d[1] * l * .48, .55 + l)
            mid = (x + d[0] * l * .24, y + d[1] * l * .24, .55 + l * .66)
            n = (-d[1] * .065, d[0] * .065)
            root = (x + d[0] * .05, y + d[1] * .05, .5)
            for s in (1, -1):
                B.quad(root, (mid[0] + s * n[0], mid[1] + s * n[1], mid[2]), tip, (mid[0] - s * n[0], mid[1] - s * n[1], mid[2]), 'leaf')
    # outside: the square, and the other side of the street
    B.quad((-40, -46, -.02), (40, -46, -.02), (40, -.05, -.02), (-40, -.05, -.02), 'tile')
    for i in range(27):
        B.bbox((-39 + 3 * i - .03, -46, -.02), (-39 + 3 * i + .03, -.2, -.012), 'fog')
    for i in range(15):
        B.bbox((-40, -2 - 3 * i - .03, -.02), (40, -2 - 3 * i + .03, -.012), 'fog')
    return reg(B, 'lobby')


lobby()


def leaves():
    """One either side: each hangs from its outer edge at the origin. From in here they say pull."""
    w = DOOR - .012
    for s, name in ((1, 'lobby_l'), (-1, 'lobby_r')):
        B = MB()
        q = lambda a, b, y0, y1, z0, z1, mat: B.bbox((min(s * a, s * b), y0, z0), (max(s * a, s * b), y1, z1), mat)
        q(0, .09, -.03, .03, .01, HIGH, 'steel')
        q(w - .09, w, -.03, .03, .01, HIGH, 'steel')
        q(.09, w - .09, -.03, .03, .01, .22, 'steel')
        q(.09, w - .09, -.03, .03, HIGH - .11, HIGH, 'steel')
        for y in (-.085, .085):
            q(w - .19, w - .15, y - .02, y + .02, .78, 1.72, 'ink')
            for z in (.84, 1.66):
                q(w - .19, w - .15, min(y, 0), max(y, 0), z - .02, z + .02, 'ink')
        q(w - .48, w - .24, .0, .012, 1.34, 1.58, 'busblue')
        B.merge(text('拉', .19, .003, 'paper', Matrix.Translation((s * (w - .36), .016, 1.46)) @ INSIDE))
        for k in (0, .09):
            for y, f in ((.006, 1), (.005, -1)):
                p = [(s * (.22 + k), y, .55), (s * (.26 + k), y, .55), (s * (.62 + k), y, 1.25), (s * (.58 + k), y, 1.25)]
                B.quad(*(p if f * s > 0 else p[::-1]), 'paper')
        reg(B, name)


leaves()


def norun():
    """A notice, for other people. It falls over backwards."""
    B = MB()
    B.cyl((0, 0, 0), (0, 0, .03), .21, .19, 20, 'char')
    B.cyl((0, 0, .03), (0, 0, .95), .018, .018, 8, 'steel')
    B.rbox((0, .0, 1.24), (.66, .035, .62), 'ink', .02)
    B.bbox((-.30, .0175, .96), (.30, .022, 1.52), 'tactile')
    fat(B, '请勿奔跑', .135, .002, 'ink', Matrix.Translation((0, .024, 1.37)) @ INSIDE)
    fat(B, 'No running', .125, .002, 'ink', Matrix.Translation((0, .024, 1.11)) @ INSIDE)
    reg(B, 'norun')


norun()

for o, t in KIT:
    print('%-12s %6d tris' % (o.name, t))
export('arrive.glb', [o for o, _ in KIT])

out = arg('preview')
if out:
    D = {o.name: o for o, _ in KIT}
    def only(names):
        for o, _ in KIT:
            o.hide_render = o.name not in names
    only(['hq', 'hq_hour', 'hq_min', 'hq_sec'])
    for n in ('hq_hour', 'hq_min', 'hq_sec'):
        D[n].location = (0, 0, GROUND + STOREY + 3.75)
    D['hq_hour'].rotation_euler = (0, math.radians(269.5), 0)
    D['hq_min'].rotation_euler = (0, math.radians(354), 0)
    D['hq_sec'].rotation_euler = (0, math.radians(200), 0)
    preview(os.path.join(out, 'hq.png'), (0, -70, 5), (0, 0, 11), lens=70, res=(1400, 800))
    preview(os.path.join(out, 'hq_tall.png'), (0, -62, 5), (0, 0, 12), lens=45, res=(560, 900))
    only(['lobby', 'lobby_l', 'lobby_r', 'norun'])
    D['lobby_l'].location = (-DOOR, 0, 0)
    D['lobby_r'].location = (DOOR, 0, 0)
    D['norun'].location = (1.75, 1.9, 0)
    preview(os.path.join(out, 'lobby.png'), (.3, 6, 1.0), (0, 0, 1.35), lens=24, res=(1400, 800))
