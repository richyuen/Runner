"""The traffic jam, from on top of it: what is stuck, what stands on that, and what hangs over it.

Everything on wheels stands on the road like any other, and all of it is exactly as high as the bus: the game lets the
street down by that much and has her run across. What is in her way up there has its origin on the roof.
"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from kit import *
from vehicles import *

reset()
KIT = []
H = 3.02
BACK = rot(90, 0, 0)            # text plane -> facing whoever comes from behind


def reg(mb, name, smooth=38, hung=0.0):
    """Whatever hangs from something has its origin there, so that it can swing."""
    if hung:
        up = MB()
        up.merge(mb, Matrix.Translation((0, 0, -hung)))
        mb = up
    ob = mb.obj(name, smooth)
    KIT.append((ob, mb.tris))
    return ob


def put(B, word, size, mat, x, y, z, turn=BACK, depth=0.0, fat=0.0):
    """Swelling the outline of a busy character ties it in knots, or leaves half of it out: two of them side by side do not. This is paint: it has no sides."""
    for d in (-fat, fat) if fat else (0,):
        B.merge(text(word, size, depth, mat, Matrix.Translation((x, y, z)) @ turn @ Matrix.Translation((d * size, d * size * .6, 0)), bold=0))


# ---------------------------------------------------------------------------
# What is stuck
# ---------------------------------------------------------------------------
def bus(name, **how):
    B = MB()
    bus_body(B, topside=True, **how)
    return reg(B, name, 32)


bus('r_bus')
bus('r_bus2', line='103', skirt='red', body='cream')


def wheels(B, ys, x=1.0, r=.46):
    for y in ys:
        for s in (1, -1):
            B.cyl((s * x - .15, y, r), (s * x + .15, y, r), r, r, 12, 'ink')


def cab(B, y0, y1, col, top=2.24):
    """Where the driver is asleep. y0 is the back of it."""
    w = 1.06
    B.prism([(y0, .52), (y1 - .08, .52), (y1, 1.30), (y1 - .22, top), (y0, top)], -w, w, col, axis='x')
    B.add([(w - .10, y1 - .005, 1.34), (-w + .10, y1 - .005, 1.34), (-w + .14, y1 - .185, top - .10), (w - .14, y1 - .185, top - .10)], [(0, 1, 2, 3)], 'glass')
    for s in (1, -1):
        B.bbox((min(s * w, s * (w + .02)), y0 + .25, 1.36), (max(s * w, s * (w + .02)), y1 - .32, top - .16), 'glass')
        B.rbox((s * .80, y1 - .04, .86), (.30, .10, .18), 'lamp', .03)
    B.bbox((-.52, y1 - .06, .74), (.52, y1 + .02, 1.02), 'ink')
    B.bbox((-1.12, y1 - .10, .42), (1.12, y1 + .05, .60), 'char')


def lorry(name, col, top, word, pen, front):
    """A box on wheels with its nose over the cab. Whatever is in it was wanted somewhere else an hour ago."""
    B = MB()
    W, L = 1.22, 7.2
    a, c = -L / 2, L / 2
    B.prism([(a, 1.02), (1.72, 1.02), (1.72, 2.34), (c - .10, 2.34), (c, 2.48), (c - .12, H - .02), (a, H - .02)], -W, W, col, axis='x')
    B.bbox((-W + .07, a + .06, H - .03), (W - .07, c - .18, H), top)
    for s in (1, -1):                                            # a rail round the edge, and the ribs down its sides
        B.bbox((min(s * W, s * (W - .09)), a, H - .05), (max(s * W, s * (W - .09)), c - .13, H + .03), 'steel')
        B.bbox((min(s * W, s * (W + .02)), a, 1.02), (max(s * W, s * (W + .02)), 1.72, 1.14), 'steel')
        for i in range(8):
            y = a + .45 + i * .84
            B.bbox((min(s * W, s * (W + .022)), y - .03, 1.14 if y < 1.6 else 2.40), (max(s * W, s * (W + .022)), y + .03, H - .06), 'steel')
    for i in range(11):
        y = a + .42 + i * .62
        B.bbox((-W + .09, y - .028, H - .01), (W - .09, y + .028, H + .018), 'fog' if top != 'fog' else 'steel')
    # the doors, and everything that keeps them shut
    for s in (1, -1):
        B.bbox((min(s * .03, s * (W - .08)), a - .035, 1.14), (max(s * .03, s * (W - .08)), a + .01, 2.90), top)
        put(B, word[0 if s < 0 else 1], .88, pen, s * .58, a - .045, 2.16, fat=.014)
        for x in (.20, .97):
            B.cyl((s * x, a - .065, 1.10), (s * x, a - .065, 2.92), .018, .018, 5, 'char')
            for z in (1.3, 2.72):
                B.bbox((s * x - .05, a - .085, z - .03), (s * x + .05, a - .03, z + .03), 'char')
        B.bbox((s * .20 - .02, a - .10, 1.50), (s * .20 + .02 + s * .16, a - .06, 1.54), 'char') if s > 0 else B.bbox((-.38, a - .10, 1.50), (-.18, a - .06, 1.54), 'char')
        B.rbox((s * .98, a - .05, .86), (.26, .08, .13), 'red', .02)
        B.bbox((s * .95 - .22, a + .55, .16), (s * .95 + .22, a + .58, .74), 'ink')
    B.bbox((-1.18, a - .07, .68), (1.18, a + .05, .78), 'char')
    B.bbox((-.24, a - .08, .56), (.24, a - .02, .68), 'cream')
    B.bbox((-.88, a + .1, .58), (.88, 2.0, 1.02), 'ink')
    cab(B, 1.84, c - .06, front)
    wheels(B, (-2.15, 2.55))
    return reg(B, name, 32)


lorry('r_lorry', 'tile', 'pale', '搬家', 'ink', 'busblue')
lorry('r_lorry2', 'ochre', 'cream', '快运', 'red', 'slate')


def tarp():
    """Canvas over hoops. It gives a little between one and the next."""
    B = MB()
    W, L = 1.20, 6.2
    a, c = -L / 2, L / 2
    n = 8
    half = lambda lo: [(-W, lo), (-W, 2.42), (-W + .09, 2.80), (-W + .36, 2.98), (0, H)]
    def ring(y, lo, sag):
        k = 1 - .016 * sag
        p = half(lo)
        p = p + [(-x, z) for x, z in reversed(p[:-1])]
        return [V(x * k, y, z - (.035 * sag if z > 2.7 else 0)) for x, z in p]
    hoops = [a + .02 + (L - .14) * i / (n - 1) for i in range(n)]
    for y0, y1, lo in ((a, 1.35, 1.46), (1.35, c, 2.36)):
        ys = sorted({y0, y1} | {y for y in hoops if y0 < y < y1} | {(p + q) / 2 for p, q in zip(hoops, hoops[1:]) if y0 < (p + q) / 2 < y1})
        B.loft([ring(y, lo, 0 if min(abs(y - h) for h in hoops) < .02 else 1) for y in ys], 'ochre')
    for y in hoops[1:-1]:                                        # roped down, twice
        lo = 1.50 if y < 1.3 else 2.38
        for d in (-.045, .045):
            B.tube([p + V(0, d, .012) + V(math.copysign(.012, p.x) if abs(p.x) > .9 else 0, 0, 0) for p in ring(y, lo, 0)], .013, 3, 'ink')
    # what can be seen of the inside: not much, and crates
    B.bbox((-.86, a - .012, 1.50), (.86, a + .02, 2.52), 'ink')
    B.cyl((-.92, a - .05, 2.56), (.92, a - .05, 2.56), .07, .07, 8, 'ochre')
    for x, w, h in ((-.45, .74, .52), (.40, .80, .74)):
        B.bbox((x - w / 2, a - .03, 1.50), (x + w / 2, a + .01, 1.50 + h), 'wood')
        B.bbox((x - w / 2, a - .04, 1.50 + h * .46), (x + w / 2, a - .02, 1.50 + h * .54), 'rust')
    for s in (1, -1):
        for z in (1.00, 1.18, 1.36):
            B.bbox((min(s * W, s * (W + .03)), a, z), (max(s * W, s * (W + .03)), 1.35, z + .15), 'leaf')
        for i in range(5):
            y = a + .1 + i * 1.05
            B.bbox((min(s * W, s * (W + .05)), y - .04, .96), (max(s * W, s * (W + .05)), y + .04, 1.56), 'char')
        B.rbox((s * .98, a - .05, .80), (.26, .08, .13), 'red', .02)
    B.bbox((-W, a - .03, .98), (W, a + .02, 1.50), 'leaf')
    B.bbox((-.24, a - .06, .62), (.24, a - .01, .74), 'cream')
    B.bbox((-1.0, a + .06, .58), (1.0, 1.5, .98), 'ink')
    cab(B, 1.45, c - .04, 'leaf')
    wheels(B, (-1.9, -.9, 2.1))
    return reg(B, 'r_tarp', 40)


tarp()


def deck():
    """Two floors of other people's new cars. The one below is filled by the game, and so is this one, if it is unlucky."""
    B = MB()
    W, L = 1.22, 12.0
    a, c = -L / 2, L / 2
    B.bbox((-W, a, H - .14), (W, c, H - .012), 'steel')
    for s in (1, -1):
        x0, x1 = sorted((s * .36, s * 1.06))
        B.bbox((x0, a, H - .02), (x1, c, H), 'fog')
        for i in range(24):
            y = a + .25 + i * .5
            B.bbox((x0 + .05, y - .07, H - .005), (x1 - .05, y + .07, H + .004), 'char')
        e0, e1 = sorted((s * (W - .03), s * (W + .05)))
        B.bbox((e0, a, H - .20), (e1, c, H + .07), 'red')
        B.bbox((e0, a, .88), (e1, 4.2, 1.06), 'red')
        for y in (a + .06, -3.0, -.1, 2.8, c - .10):
            B.bbox((e0, y - .06, 1.0 if y < 4.3 else 2.3), (e1, y + .06, H - .15), 'red')
        B.rbox((s * .98, a - .05, .86), (.26, .08, .13), 'red', .02)
    B.bbox((-.30, a, H - .02), (.30, c, H), 'pale')
    B.bbox((-W, a, .92), (W, 4.2, 1.02), 'steel')
    for s in (1, -1):                                            # the way up, folded
        B.box((s * .68, a - .10, 1.75), (.60, .05, 1.36), 'steel')
        for k in range(5):
            B.bbox((s * .68 - .28, a - .145, 1.20 + k * .26), (s * .68 + .28, a - .12, 1.26 + k * .26), 'char')
    B.bbox((-1.0, a + .1, .52), (1.0, 4.4, .92), 'ink')
    B.bbox((-1.18, a - .07, .66), (1.18, a + .03, .78), 'char')
    cab(B, 4.45, c - .04, 'slate', 2.40)
    wheels(B, (-4.2, -3.1, 5.1))
    return reg(B, 'r_deck', None)


deck()


# ---------------------------------------------------------------------------
# What stands on the roof
# ---------------------------------------------------------------------------
def aircon():
    """Every bus has one, and it drips. Jump."""
    B = MB()
    B.rbox((0, 0, .42), (1.86, 1.40, .84), 'pale', .10)
    B.bbox((-.98, -.74, 0), (.98, .74, .07), 'steel')
    for s in (1, -1):                                            # louvres, back and front
        for x0, x1 in ((-.80, -.05), (.05, .80)):
            B.bbox((x0, s * .70 - .015, .17), (x1, s * .70 + .015, .68), 'slate')
            for k in range(5):
                B.box(((x0 + x1) / 2, s * .725, .225 + k * .10), (x1 - x0 - .05, .03, .045), 'ink', r=(s * 24, 0, 0))
    for x in (-.46, .46):                                        # fans
        B.cyl((x, 0, .835), (x, 0, .855), .37, .37, 16, 'ink')
        for k in range(4):
            a = TAU * k / 4 + .4 + x
            B.box((x + math.cos(a) * .17, math.sin(a) * .17, .862), (.30, .13, .008), 'fog', r=(0, 0, math.degrees(a)))
        ring = [(x + math.cos(TAU * k / 16) * .375, math.sin(TAU * k / 16) * .375, .868) for k in range(16)]
        B.tube(ring, .018, 4, 'steel', closed=True)
        for d in (-.13, .13):
            B.bbox((x + d - .008, -.36, .872), (x + d + .008, .36, .884), 'char')
    return reg(B, 'r_aircon', 36)


aircon()


def frame(B):
    """The hole that the lid belongs on."""
    o, i = .50, .42
    for x0, y0, x1, y1 in ((-o, -o, o, -i), (-o, i, o, o), (-o, -i, -i, i), (i, -i, o, i)):
        B.bbox((x0, y0, 0), (x1, y1, .10), 'steel')
    B.quad((-i, -i, .014), (i, -i, .014), (i, i, .014), (-i, i, .014), 'ink')


def lid(B, m=None):
    """It hangs from the edge that is furthest from whoever is running there. Shut, it reaches back towards them from the origin; turned up by a little over a right angle, it shows them its inside."""
    P = MB()
    P.rbox((0, -.47, .03), (.98, .96, .05), 'pale', .02)
    P.bbox((-.42, -.89, -.012), (.42, -.05, .008), 'cream')
    for x0, y0, x1, y1 in ((-.42, -.89, .42, -.855), (-.42, -.085, .42, -.05), (-.42, -.89, -.385, -.05), (.385, -.89, .42, -.05)):
        P.bbox((x0, y0, -.018), (x1, y1, 0), 'red')
    under = rot(180, 0, 0)
    put(P, '安全', .31, 'red', 0, -.66, -.017, under, fat=.012)
    put(P, '出口', .31, 'red', 0, -.30, -.017, under, fat=.012)
    P.tube([(-.16, -.84, -.01), (-.16, -.84, -.07), (.16, -.84, -.07), (.16, -.84, -.01)], .014, 5, 'red')
    B.merge(P, m)


def hatch():
    """Somebody has had a look at what the hold-up is, and is now telling everybody about it. Jump."""
    B = MB(); frame(B); reg(B, 'r_frame', None)
    B = MB(); lid(B); reg(B, 'r_lid', 30)
    # and what those inside see of it: under the ceiling, with the day coming in all the way round
    B = MB()
    o, i = .62, .525
    for x0, y0, x1, y1 in ((-o, -o, o, -i), (-o, i, o, o), (-o, -i, -i, i), (i, -i, o, i)):
        B.bbox((x0, y0, -.07), (x1, y1, 0), 'steel')
    B.quad((-i, i, -.004), (i, i, -.004), (i, -i, -.004), (-i, -i, -.004), 'lamp')
    reg(B, 'r_hatchin', None)


hatch()


def luggage():
    """Everything that has to be home by New Year, in the bags that everything is always in. Jump."""
    B = MB()
    def bag(x, y, z, w, l, h, a):
        m = xf((x, y, z + h / 2), (0, 0, a))
        B.rbox((0, 0, 0), (w, l, h), 'paper', .07, m=m)
        for k, c in ((-.30, 'busblue'), (-.10, 'red'), (.12, 'busblue'), (.32, 'red')):
            B.box((w * k, 0, 0), (w * .085, l + .012, h + .012), c, m=m)
            B.box((0, l * k, 0), (w + .012, l * .075, h + .010), c, m=m)
        for s in (1, -1):
            B.tube([m @ V(-w * .20, s * (l / 2), h * .22), m @ V(-w * .14, s * (l / 2 + .05), h * .52), m @ V(w * .14, s * (l / 2 + .05), h * .52), m @ V(w * .20, s * (l / 2), h * .22)], .014, 4, 'ink')
    bag(-.46, -.10, 0, .86, .92, .44, 4)
    bag(.47, .04, 0, .84, .88, .48, -5)
    bag(-.20, .05, .44, .78, .58, .36, -9)
    B.cyl((.16, .12, .66), (.86, .05, .66), .19, .19, 10, 'busblue')     # a quilt, rolled
    for x in (.34, .68):
        B.cyl((x - .012, .12 - .1 * (x - .16), .66), (x + .012, .12 - .1 * (x - .16), .66), .197, .197, 10, 'paper')
    for y in (-.42, .42):                                        # and the rack it is all tied to
        B.bbox((-.99, y - .02, .03), (.99, y + .02, .07), 'steel')
        for x in (-.95, .95):
            B.bbox((x - .02, y - .02, 0), (x + .02, y + .02, .16), 'steel')
    return reg(B, 'r_luggage', 36)


luggage()


def goods():
    """A household on its way from one place to another. Go round."""
    B = MB()
    B.rbox((-.44, .10, .90), (.94, .58, 1.80), 'wood', .02)      # a wardrobe
    for x in (-.67, -.21):
        B.bbox((x - .20, -.205, .12), (x + .20, -.185, 1.70), 'rust')
        B.bbox((x + (.13 if x < -.4 else -.15), -.225, .82), (x + (.15 if x < -.4 else -.13), -.20, 1.02), 'tactile')
    B.box((.46, -.22, .86), (.92, .17, 1.72), 'cream', r=(-7, 0, 0))    # a mattress, and the one that goes on top of that
    for k in range(5):
        B.box((.46, -.315, .30 + k * .29), (.93, .015, .030), 'busblue', r=(-7, 0, 0))
    B.rbox((.48, .36, .52), (.82, .62, 1.04), 'pale', .05)       # a fridge, lying down
    # a table with its legs in the air
    B.bbox((-.86, -.26, 1.82), (.10, .46, 1.87), 'brick')
    for x in (-.80, .04):
        for y in (-.20, .40):
            B.cyl((x, y, 1.87), (x + .01, y, 2.42), .030, .018, 5, 'brick')
    # a chair on top of the mattress, also giving up
    for x in (.28, .64):
        B.cyl((x, -.28, 1.76), (x, -.20, 2.22), .018, .018, 5, 'char')
        B.cyl((x, .06, 1.72), (x, .0, 2.16), .018, .018, 5, 'char')
    B.box((.46, -.10, 1.75), (.46, .42, .05), 'busblue', r=(-8, 0, 0))
    B.ellipsoid((-.38, .10, 2.02), (.34, .26, .17), 'busblue', 10, 5)
    for z in (.62, 1.34):
        B.tube([(-.94, -.24, z), (.0, -.42, z + .03), (.95, -.36, z), (.95, .52, z), (-.94, .42, z), (-.94, -.24, z)], .014, 4, 'ink')
    return reg(B, 'r_goods', 34)


goods()


def water():
    """Forty bottles for forty offices, all of them thirsty. Go round."""
    B = MB()
    B.bbox((-.98, -.60, 0), (.98, .60, .10), 'wood')
    r = .205
    for z in range(4):
        z0 = .12 + z * .50
        for ix in range(4):
            for iy in (-1, 1):
                x, y = -.69 + ix * .46, iy * .25
                rings = [(r * .9, 0), (r, .03), (r, .34), (r * .42, .43)]
                B.loft([[V(x + math.cos(TAU * k / 8) * q, y + math.sin(TAU * k / 8) * q, z0 + h) for k in range(8)] for q, h in rings], ['blue', 'blue', 'bluedark'], (False, False))
                B.cyl((x, y, z0 + .13), (x, y, z0 + .19), r * 1.02, r * 1.02, 8, 'bluedark', caps=(False, False))
                B.cyl((x, y, z0 + .43), (x, y, z0 + .47), r * .36, r * .36, 6, 'paper', caps=(False, False))
        B.bbox((-.98, -.56, z0 + .475), (.98, .56, z0 + .50), 'wood')
    for x in (-.96, .96):
        for y in (-.54, .54):
            B.bbox((x - .03, y - .03, .1), (x + .03, y + .03, 2.20), 'steel')
    for z in (1.1, 2.17):
        for y in (-.56, .56):
            B.bbox((-.98, y - .02, z - .02), (.98, y + .02, z + .02), 'steel')
    return reg(B, 'r_water', 40)


water()


# ---------------------------------------------------------------------------
# What hangs over it
# ---------------------------------------------------------------------------
WIRE, LINE = 3.5, 2.46         # how far up that is: the same as in kinds.ts


def light():
    """Red. Slide."""
    B = MB()
    B.rbox((0, 0, 1.43), (1.70, .26, .48), 'ink', .05)
    B.bbox((-.90, .05, 1.17), (.90, .08, 1.69), 'char')
    for x, c in ((-.55, 'signal'), (0, 'slate'), (.55, 'slate')):
        B.cyl((x, -.12, 1.43), (x, -.145, 1.43), .175, .175, 16, c)
        B.tube([(x + math.cos(t) * .20, -.20, 1.43 + math.sin(t) * .20) for t in [math.pi * k / 8 for k in range(9)]], .018, 4, 'ink')
        B.loft([[V(x + math.cos(t) * .19, y, 1.43 + math.sin(t) * .19) for t in [math.pi * k / 8 for k in range(9)]] for y in (-.12, -.27)], 'ink', closed=False)
        B.loft([[V(x + math.cos(t) * .185, y, 1.43 + math.sin(t) * .185) for t in [math.pi * k / 8 for k in range(8, -1, -1)]] for y in (-.12, -.27)], 'ink', closed=False)
    for x in (-.5, .5):
        B.cyl((x, 0, 1.66), (x, 0, WIRE), .020, .020, 5, 'ink')
    return reg(B, 'r_light', 34, WIRE)


light()


def sign():
    """Straight on for everybody's office. Slide."""
    B = MB()
    B.rbox((0, 0, 1.62), (2.02, .09, .86), 'paper', .04)
    B.bbox((-.95, -.055, 1.25), (.95, -.04, 1.99), 'busblue')
    y = -.06
    def flat(pts, c):
        B.add([(x, y, z) for x, z in pts], [tuple(range(len(pts)))], c)
    flat([(-.68, 1.32), (-.54, 1.32), (-.54, 1.64), (-.68, 1.64)], 'paper')
    flat([(-.86, 1.62), (-.36, 1.62), (-.61, 1.92)], 'paper')
    put(B, '国贸', .46, 'paper', .36, y, 1.64, fat=.010)
    for x in (-.5, .5):
        B.cyl((x, 0, 2.0), (x, 0, WIRE), .020, .020, 5, 'ink')
    return reg(B, 'r_sign', 34, WIRE)


sign()


def line():
    """What both of them hang from."""
    B = MB()
    B.tube([(-9.3 + 18.6 * i / 12, 0, .16 * (abs(i - 6) / 6) ** 2) for i in range(13)], .022, 4, 'ink')
    return reg(B, 'r_line', 180)


line()


def limit():
    """Nothing above four metres twenty. She is on top of something that is three, and not lying down. Slide."""
    B = MB()
    X = 4.66
    n = 20
    for i in range(n):
        x0, x1 = -X + 2 * X * i / n, -X + 2 * X * (i + 1) / n
        B.bbox((x0, -.11, 1.19), (x1, .11, 1.47), 'ink' if i % 2 else 'tactile')
    B.bbox((-X, -.07, 2.06), (X, .07, 2.20), 'slate')
    for i in range(11):                                          # braced between the two
        x0, x1 = -X + 2 * X * i / 11, -X + 2 * X * (i + 1) / 11
        up = i % 2
        B.tube([(x0, 0, 1.47 if up else 2.06), (x1, 0, 2.06 if up else 1.47)], .022, 4, 'slate')
    for s in (1, -1):
        for k in range(12):
            z0 = -H + .1 + k * .46
            B.bbox((s * (X + .13) - .13, -.13, z0), (s * (X + .13) + .13, .13, min(z0 + .46, 2.36)), 'ink' if k % 2 else 'tactile')
        B.bbox((s * (X + .13) - .24, -.24, -H), (s * (X + .13) + .24, .24, -H + .22), 'kerb')
    B.rbox((0, -.13, 1.74), (2.30, .05, .66), 'paper', .03)
    put(B, '限高', .44, 'ink', -.58, -.165, 1.74, fat=.012)
    disc = lambda r: [(.60 + math.cos(TAU * i / 22) * r, math.sin(TAU * i / 22) * r + 1.74) for i in range(22)]
    for r, c, y in ((.30, 'red', -.162), (.235, 'paper', -.168)):
        B.add([(x, y, z) for x, z in disc(r)], [tuple(range(22))], c)
    put(B, '4.2m', .17, 'ink', .60, -.174, 1.74, fat=.014)
    return reg(B, 'r_limit', None)


limit()


def banner():
    """Gladly off to work, and safely home again: across every street there is, whoever is reading it. Slide."""
    B = MB()
    X, z0, z1 = 5.3, 1.20, 1.94
    n = 24
    fold = lambda i: .055 * math.sin((-X + 2 * X * i / n) * 1.7) + .02 * math.sin((-X + 2 * X * i / n) * 4.1)
    def wave(x):                                                 # the cloth itself, which is straight from one fold to the next
        k = max(0, min(n - 1e-6, (x + X) / (2 * X) * n))
        i = int(k)
        return fold(i) + (fold(i + 1) - fold(i)) * (k - i)
    sag = lambda x: -.05 * (1 - (x / X) ** 2)
    B.loft([[V(x, wave(x) + d, z + sag(x)) for d, z in ((-.008, z0), (.008, z0), (.008, z1), (-.008, z1))] for x in [-X + 2 * X * i / n for i in range(n + 1)]], 'red')
    words = '高高兴兴上班去', '平平安安回家来'
    for w, x0 in zip(words, (-4.83, .33)):
        for i, ch in enumerate(w):
            x = x0 + .33 + i * .70 - (.05 if x0 < 0 else 0)
            # in front of the nearest fold, and turned the way the cloth goes there
            a = math.degrees(math.atan((wave(x + .3) - wave(x - .3)) / .6))
            near = min(wave(x + d / 25) - math.tan(math.radians(a)) * d / 25 for d in range(-8, 9))
            put(B, ch, .56, 'paper', x, near - .018, (z0 + z1) / 2 + sag(x), rot(90, 0, a), fat=.010)
    for s in (1, -1):
        B.cyl((s * X, wave(s * X), z0 - .03), (s * X, wave(s * X), z1 + .03), .028, .028, 6, 'wood')
        for z, zz in ((z0, .7), (z1, 2.7)):
            B.tube([(s * X, wave(s * X), z), (s * 9.2, 0, zz)], .014, 4, 'ink')
    return reg(B, 'r_banner', 50, LINE)


banner()


def laundry():
    """From one side of the street to the other, because that is where the sun is. Slide."""
    rng = random.Random(11)
    B = MB()
    top = lambda x: LINE - .20 * (1 - (x / 9.2) ** 2)
    B.tube([(x, 0, top(x)) for x in [-9.2 + 18.4 * i / 16 for i in range(17)]], .014, 4, 'ink')
    def cloth(x0, x1, drop, c, skew=0.0):
        n = max(2, int((x1 - x0) / .22))
        rings = []
        for i in range(n + 1):
            x = x0 + (x1 - x0) * i / n
            y = .035 * math.sin(i * 2.3 + x0)
            rings.append([V(x + skew, y * 2 - .012, top(x) - drop), V(x + skew, y * 2 + .012, top(x) - drop), V(x, .016, top(x) + .012), V(x, -.016, top(x) + .012)])
        B.loft(rings, c)
    def shirt(x, c, long=.74):
        cloth(x - .25, x + .25, long, c)
        for s in (1, -1):
            B.loft([[V(x + s * (.22 + .30 * t), -.03 + .01 * k + d, top(x) - .03 - .40 * t - z) for d, z in ((-.012, 0), (.012, 0), (.012, .19 - .05 * t), (-.012, .19 - .05 * t))] for k, t in enumerate((0, .5, 1))], c)
    def legs(x, c):
        cloth(x - .20, x + .20, .22, c)
        for s in (1, -1):
            cloth_x = x + s * .105
            B.loft([[V(cloth_x + dx * (1 - .22 * t) + .03 * t * s, d + .03 * math.sin(t * 4 + x), top(x) - .2 - .86 * t) for dx, d in ((-.095, -.014), (.095, -.014), (.095, .014), (-.095, .014))] for t in (0, .35, .7, 1)], c)
    x = -5.0
    kinds = ['sheet', 'shirt', 'legs', 'shirt', 'quilt', 'legs', 'shirt', 'sheet', 'legs', 'shirt', 'quilt']
    for k in kinds:
        if k == 'sheet':
            cloth(x, x + 1.25, 1.08, 'paper'); x += 1.42
        elif k == 'quilt':
            cloth(x, x + 1.15, 1.06, 'busblue')
            cloth(x + .16, x + .99, .90, 'cream'); x += 1.32
        elif k == 'shirt':
            shirt(x + .42, rng.choice(['pale', 'denim', 'cream', 'slate'])); x += .96
        else:
            legs(x + .26, rng.choice(['red', 'slate', 'denim'])); x += .60
    return reg(B, 'r_laundry', 50, LINE)


laundry()


# ---------------------------------------------------------------------------
# What goes past at that height
# ---------------------------------------------------------------------------
def blade(name, words, back, pen, rim, h):
    """A sign that sticks out from the wall, at about the height of a bus driver's despair."""
    B = MB()
    w = .96
    B.rbox((0, 0, h / 2), (w, .26, h), rim, .04)
    for s in (1, -1):
        B.bbox((-w / 2 + .07, min(s * .125, s * .14), .07), (w / 2 - .07, max(s * .125, s * .14), h - .07), back)
        step = (h - .2) / len(words)
        for i, ch in enumerate(words):
            put(B, ch, min(.72, step * .92), pen, 0, s * .146, h - .1 - step * (i + .5), BACK if s < 0 else rot(90, 0, 180), fat=.014)
    for z in (.3, h - .3):                                       # what holds it: whichever side the wall is on
        B.bbox((-w / 2 - .55, -.02, z - .02), (w / 2 + .55, .02, z + .02), 'char')
    return reg(B, name, 34)


blade('r_blade_a', '网吧', 'slate', 'lamp', 'ink', 1.9)
blade('r_blade_b', '牛肉面', 'red', 'cream', 'char', 2.6)
blade('r_blade_c', '宾馆', 'cream', 'red', 'brick', 1.9)


def metro():
    """The way down to where nothing can be in the way. It faces whoever comes along the street, and that is the end of the jam."""
    B = MB()
    W, L, T = 2.5, 8.4, 2.66
    for i in range(7):                                           # what can be seen of the steps, before it is too dark for that
        B.bbox((-W, i * .30, .012), (W, i * .30 + .24, .020), 'fog' if i < 4 else 'slate')
    B.quad((-W, 2.1, .016), (W, 2.1, .016), (W, L, .016), (-W, L, .016), 'ink')
    B.quad((-W, 1.9, 0), (W, 1.9, 0), (W, 2.6, T - .2), (-W, 2.6, T - .2), 'ink')
    for s in (1, -1):
        a, b = sorted((s * W, s * (W + .24)))
        B.bbox((a, -.1, 0), (b, L, .95), 'pale')
        B.bbox((a + .04, .0, .95), (b - .04, L, T - .18), 'glass')
        for k in range(8):
            y = k * (L - .1) / 7
            B.bbox((a, y - .05, .95), (b, y + .05, T - .18), 'steel')
        B.bbox((a - .03, -.16, .95), (b + .03, L + .05, 1.03), 'steel')
    B.bbox((-W - .24, L - .05, 0), (W + .24, L, T - .18), 'pale')
    B.bbox((-W - .5, -.55, T - .18), (W + .5, L + .25, T), 'fog')
    for k in range(9):
        B.bbox((-W - .5, -.35 + k * 1.02, T), (W + .5, -.28 + k * 1.02, T + .05), 'steel')
    B.rbox((0, -.42, T + .46), (5.0, .22, 1.02), 'busblue', .05)     # and nobody can say they have not seen it
    B.bbox((-2.38, -.545, T + .06), (2.38, -.53, T + .10), 'paper')
    put(B, '地铁', .84, 'paper', -.98, -.545, T + .49, fat=.012)
    put(B, 'Metro', .44, 'paper', 1.12, -.545, T + .46, fat=.014)
    for x in (-1.9, 0, 1.9):
        B.cyl((x, -.30, T), (x, -.30, T + .1), .05, .05, 6, 'steel')
    return reg(B, 'r_metro', 34)


metro()


def pigeon(name, wings):
    """Larger than life, or nobody would see it. `wings`: folded, up, or down."""
    B = MB()
    lean = 30 if wings is None else 4
    m = Matrix.Translation((0, 0, .16 if wings is None else 0)) @ rot(lean, 0, 0)
    P = MB()
    P.ellipsoid((0, 0, 0), (.085, .17, .085), 'fog', 8, 5)
    P.ellipsoid((0, .17, .055), (.050, .058, .052), 'slate', 7, 4)
    P.prism([(.215, .040), (.215, .060), (.262, .044)], -.012, .012, 'ochre', axis='x')
    P.prism([(-.13, -.02), (-.13, .035), (-.33, .012), (-.33, -.012)], -.055, .055, 'slate', axis='x')
    if wings is None:
        for s in (1, -1):
            P.ellipsoid((s * .070, -.03, .012), (.030, .155, .062), 'pale', 6, 4)
    else:
        for s in (1, -1):
            a = math.radians(wings)
            tip = lambda r, y: V(s * (.05 + r * math.cos(a)), y, .03 + r * math.sin(a))
            pts = [tip(0, .10), tip(.20, .13), tip(.44, .0), tip(.40, -.07), tip(.18, -.10), tip(0, -.09)]
            lift = V(0, 0, .012)
            P.add([p + lift for p in pts] + [p - lift for p in pts], [(0, 1, 2, 3, 4, 5) if s < 0 else (5, 4, 3, 2, 1, 0), (11, 10, 9, 8, 7, 6) if s < 0 else (6, 7, 8, 9, 10, 11)], 'pale')
    B.merge(P, m)
    if wings is None:
        for s in (1, -1):
            B.cyl((s * .03, 0, .09), (s * .03, .01, 0), .007, .007, 4, 'brick')
    return reg(B, name, 50)


pigeon('r_bird', None)
pigeon('r_bird_up', 48)
pigeon('r_bird_down', -34)

for o, t in KIT:
    print('%-14s %6d tris' % (o.name, t))
print('TOTAL', sum(t for _, t in KIT))
LOD = {'r_bus': .34, 'r_bus2': .34, 'r_lorry': .4, 'r_lorry2': .4, 'r_tarp': .4, 'r_deck': .5, 'r_water': .3, 'r_luggage': .45, 'r_banner': .4, 'r_laundry': .5}
export('roofs.glb', [o for o, _ in KIT + lod(KIT, LOD)])

out = arg('preview')
if out:
    D = {o.name: o for o, _ in KIT}
    def show(names, path, cam, at, gap_=1.0, **k):
        for o, _ in KIT:
            o.hide_render = o.name not in names
        x = 0
        for n in names:
            o = D[n]
            bx = min(v[0] for v in o.bound_box)
            o.location.x = x - bx
            x += o.dimensions.x + gap_
        preview(path, (x / 2 + cam[0], cam[1], cam[2]), (x / 2 + at[0], at[1], at[2]), **k)
        for o, _ in KIT:
            o.location = (0, 0, 0)
    show(['r_bus', 'r_lorry', 'r_tarp', 'r_deck', 'r_lorry2', 'r_bus2'], os.path.join(out, 'roofs_vehicles.png'), (-3, -17, 9.5), (0, 0, 1.6), lens=34, res=(1700, 800))
    show(['r_bus', 'r_lorry', 'r_tarp', 'r_deck', 'r_lorry2', 'r_bus2'], os.path.join(out, 'roofs_fronts.png'), (3, 19, 6.5), (0, 0, 1.6), lens=34, res=(1700, 800))
    show(['r_aircon', 'r_luggage', 'r_goods', 'r_water', 'r_light', 'r_sign', 'r_blade_a', 'r_blade_b', 'r_blade_c'], os.path.join(out, 'roofs_things.png'), (0, -13, 3.6), (0, 0, 1.3), lens=30, res=(1700, 620))
    show(['r_limit'], os.path.join(out, 'roofs_limit.png'), (0, -12, 1.8), (0, 0, .6), lens=36, res=(1100, 560))
    show(['r_banner'], os.path.join(out, 'roofs_banner.png'), (0, -12, 1.8), (0, 0, 1.5), lens=32, res=(1400, 300))
    show(['r_laundry'], os.path.join(out, 'roofs_laundry.png'), (0, -12, 1.8), (0, 0, 1.5), lens=32, res=(1400, 300))
