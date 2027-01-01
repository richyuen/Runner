"""Props for the smash cuts, plus pickups and the title lettering."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from kit import *
from bicycle import *

reset()
KIT = []


def reg(mb, name, smooth=38):
    ob = mb.obj(name, smooth)
    KIT.append((ob, mb.tris))
    return ob


# -- alarm clock: body, bells and hammer are separate so the game can rattle them -----------------
def alarm():
    B = MB()
    B.cyl((0, -.045, .12), (0, .045, .12), .098, .098, 24, 'pale')
    B.cyl((0, -.052, .12), (0, -.044, .12), .104, .104, 48, 'char')
    B.cyl((0, -.0535, .12), (0, -.050, .12), .090, .090, 48, 'paper')
    for i in range(12):
        a = TAU * i / 12
        l = .016 if i % 3 == 0 else .009
        B.box((math.sin(a) * (.082 - l / 2), -.0545, .12 + math.cos(a) * (.082 - l / 2)), (.005 if i % 3 else .008, .002, l), 'ink', r=(0, math.degrees(a), 0))
    for s in (1, -1):
        B.cyl((s * .055, 0, .036), (s * .075, 0, .0), .010, .007, 7, 'char')
        B.cyl((s * .035, 0, .205), (s * .042, 0, .222), .007, .007, 6, 'steel')
    B.tube([(-.026, .02, .235), (-.018, .02, .278), (.018, .02, .278), (.026, .02, .235)], .005, 5, 'steel')
    B.cyl((0, 0, .205), (0, 0, .222), .006, .006, 6, 'steel')
    reg(B, 'alarm_body')
    B = MB()
    for s in (1, -1):
        m = Matrix.Translation((s * .046, 0, .228)) @ rot(0, s * 32, 0)
        B.loft([circle((0, 0, z), (0, 0, 1), r, 28) for z, r in ((0, .046), (.006, .047), (.015, .0445), (.024, .038), (.031, .029), (.037, .016), (.040, .004))], 'fog', m=m)
        B.ellipsoid((0, 0, .044), .007, 'char', 7, 5, weights=None, rm=None) if False else None
    reg(B, 'alarm_bells')
    B = MB()
    B.cyl((0, 0, 0), (0, 0, .040), .004, .004, 6, 'char')
    B.box((0, 0, .044), (.028, .014, .014), 'ink')
    reg(B, 'alarm_hammer')
    B = MB()
    B.box((0, 0, .022), (.009, .002, .056), 'ink')
    reg(B, 'hand_hour')
    B = MB()
    B.box((0, 0, .032), (.006, .002, .078), 'ink')
    reg(B, 'hand_min')
    B = MB()
    B.box((0, 0, .028), (.0025, .002, .086), 'orange')
    B.cyl((0, -.002, 0), (0, .002, 0), .006, .006, 18, 'orange')
    reg(B, 'hand_sec')


alarm()


def nightstand():
    B = MB()
    B.rbox((0, 0, -.03), (.9, .5, .06), 'wood', .015)
    B.bbox((-.42, -.22, -.6), (.42, .22, -.06), 'rust')
    B.bbox((-.36, -.235, -.30), (.36, -.22, -.10), 'wood')
    B.ellipsoid((0, -.245, -.20), .018, 'char', 7, 5)
    B.cyl((-.30, .05, 0), (-.30, .05, .13), .036, .040, 26, 'glasslit')
    B.box((.30, .03, .012), (.22, .16, .024), 'busblue', r=(0, 0, 18))
    B.box((.30, .02, .032), (.20, .15, .018), 'cream', r=(0, 0, 8))
    B.bbox((-3, .30, -1.2), (3, .36, 2.4), 'slate')
    return reg(B, 'nightstand')


nightstand()


# -- stairwell: one storey of a walk-up with a gap down the middle, stacked by the game. She takes the gap ----------
#    Flights climb the long sides, doors open onto the landing at the front, and there is a window half way up at the back.
def well_rail(B, a, b, wide=.08, high=.055, m=None):
    """A wooden handrail from a to b."""
    a, b = V(a), V(b)
    d = b - a
    pitch, turn = math.degrees(math.atan2(d.z, math.hypot(d.x, d.y))), math.degrees(math.atan2(-d.x, d.y))
    t = Matrix.Translation((a + b) / 2) @ rot(0, 0, turn) @ rot(pitch, 0, 0)
    B.rbox((0, 0, 0), (wide, d.length + wide * .5, high), 'wood', .014, m=t if m is None else m @ t)


def stairwell():
    H, X, Y, W, L, N = 2.8, .75, 1.45, 1.15, 1.25, 8
    OX, OY = X + W, Y + L
    h, run, R = H / 2 / N, 2 * Y / N, X + .045
    B = MB()
    glass = MB()
    for k in range(2):
        # the second flight is the first one turned round, half a storey up
        m = rot(0, 0, 180 * k) @ Matrix.Translation((0, 0, k * H / 2))
        up = H / 2
        for i in range(N):
            y, z = Y - run * i, h * (i + 1)
            B.bbox((X, y - run, z - .16), (OX, y, z), 'concrete', m=m)
            B.bbox((X, y - .05, z - .014), (OX, y + .012, z + .006), 'cream', m=m)
        B.bbox((-OX, -OY, up - .16), (OX, -Y, up), 'tile' if k else 'pale', m=m)
        B.bbox((-X, -Y - .03, up - .17), (X, -Y + .012, up + .008), 'cream', m=m)
        # rails: up the flight, then across the end of the gap
        well_rail(B, (R, Y, .98), (R, -Y, up + .98), m=m)
        well_rail(B, (R, -Y - .045, up + .98), (-R, -Y - .045, up + .98), m=m)
        for i in range(2 * N):
            y = Y - run * (i + .5) / 2
            B.bbox((R - .011, y - .011, h * (i // 2 + 1)), (R + .011, y + .011, .96 + (Y - y) / (2 * Y) * up), 'ink', m=m)
        for i in range(1, 10):
            x = -R + 2 * R * i / 10
            B.bbox((x - .011, -Y - .056, up), (x + .011, -Y - .034, up + .96), 'ink', m=m)
        for x in (R, -R):
            B.bbox((x - .035, -Y - .08, up - .30), (x + .035, -Y - .01, up + 1.06), 'char', m=m)
        # the wall beside it, painted to elbow height like every stairwell of its age
        B.bbox((OX, -OY - .12, -k * H / 2), (OX + .12, OY + .12, H - k * H / 2 + .002), 'tile', m=m)
        for (y0, z0), (y1, z1) in (((OY, 0), (Y, 0)), ((Y, 0), (-Y, up)), ((-Y, up), (-OY, up))):
            B.prism([(y1, z1), (y0, z0), (y0, z0 + 1.15), (y1, z1 + 1.15)], OX - .008, OX + .01, 'leaf', axis='x', m=m)
    a, b = H / 2 - .16, H * 1.5 - .158

    # the back wall and its window
    lo, hi, w = H / 2 + .92, H / 2 + 2.12, .62
    for p, q in (((-OX, a), (-w, b)), ((w, a), (OX, b)), ((-w, a), (w, lo)), ((-w, hi), (w, b))):
        B.bbox((p[0], -OY - .12, p[1]), (q[0], -OY, q[1]), 'tile')
    B.bbox((-OX, -OY - .01, H / 2), (OX, -OY + .008, lo - .04), 'leaf')
    B.bbox((-w - .06, -OY - .02, lo - .05), (w + .06, -OY + .12, lo), 'pale')
    for x in (-w, 0, w):
        B.bbox((x - .025, -OY - .09, lo), (x + .025, -OY - .03, hi), 'char')
    for z in (lo + .02, lo + .82, hi - .02):
        B.bbox((-w, -OY - .09, z - .022), (w, -OY - .03, z + .022), 'char')
    glass.bbox((-w, -OY - .08, lo), (w, -OY - .06, hi), 'lamp')

    # the front wall: two flats, what they have pasted up for luck, and their meters
    B.bbox((-OX, OY, a + H / 2), (OX, OY + .12, b + H / 2), 'tile')
    B.bbox((-OX, OY - .008, H), (OX, OY + .01, H + 1.15), 'leaf')
    for s in (1, -1):
        x = s * 1.05
        B.bbox((x - .50, OY - .05, H), (x + .50, OY + .01, H + 2.10), 'steel')
        B.bbox((x - .43, OY - .075, H + .02), (x + .43, OY - .04, H + 2.03), 'slate')
        for z in (.55, 1.45):
            B.bbox((x - .33, OY - .085, H + z - .36), (x + .33, OY - .07, H + z + .36), 'char')
        B.bbox((x - s * .36 - .02, OY - .14, H + .98), (x - s * .36 + .02, OY - .07, H + 1.12), 'pale')
        for e in (-.59, .59):
            B.bbox((x + e - .055, OY - .012, H + .72), (x + e + .055, OY + .01, H + 1.95), 'red')
    B.rbox((0, OY - .06, H + 1.55), (.34, .12, .46), 'steel', .01)
    for i in range(3):
        B.bbox((-.13 + i * .10, OY - .13, H + 1.52), (-.06 + i * .10, OY - .115, H + 1.66), 'char')
    # pipes all the way down
    for x, r, c in ((OX - .10, .05, 'steel'), (OX - .24, .032, 'rust'), (-OX + .10, .04, 'steel')):
        B.cyl((x, -OY + .10, 0), (x, -OY + .10, H), r, r, 8, c, caps=(False, False))
        B.cyl((x, -OY + .10, H / 2 + .32), (x, -OY + .10, H / 2 + .40), r * 1.5, r * 1.5, 8, c)
    reg(B, 'stairwell', None)
    reg(glass, 'stairglass', None)

    # what will not fit in the flats: three storeys' worth
    rng = random.Random(4)
    B = MB()
    z = H / 2
    for i in range(11):
        at = (1.02 + (i % 4) * .22 + (.1 if i > 6 else 0), -OY + .20 + (i // 4 % 2) * .2, z + .10 + (i // 7) * .17)
        B.ellipsoid(at, (.12, .15, .10), 'pale' if i % 3 else 'fog', 8, 5, rm=rot(0, 0, rng.uniform(-60, 60)).to_3x3())
    B.rbox((-1.5, -OY + .28, z + .22), (.52, .42, .44), 'ochre', .01, r=(0, 0, 6))
    B.rbox((-1.45, -OY + .30, z + .58), (.40, .34, .28), 'wood', .01, r=(0, 0, -14))
    B.rbox((-1.62, Y + .42, H + .30), (.36, .60, .60), 'wood', .015)
    B.cyl((1.72, Y + .15, H), (1.80, Y + .22, H + 1.35), .014, .014, 6, 'wood')
    B.box((1.71, Y + .14, H + .06), (.10, .26, .12), 'cream')
    reg(B, 'stairjunk_a', 40)
    B = MB()
    for i in range(36):
        B.cyl((-1.74 + (i % 4) * .135, -OY + .10 + (i // 4 % 3) * .135, z + (i // 12) * .085), (-1.74 + (i % 4) * .135, -OY + .10 + (i // 4 % 3) * .135, z + .08 + (i // 12) * .085), .062, .062, 9, 'black')
    B.cyl((1.35, -OY + .34, z), (1.35, -OY + .34, z + .17), .19, .27, 16, 'busblue')
    B.rbox((1.60, Y + .45, H + .42), (.44, .50, .84), 'cream', .02)
    B.bbox((1.37, Y + .24, H + .70), (1.385, Y + .66, H + .80), 'steel')
    reg(B, 'stairjunk_b', 40)
    # somebody's bicycle, up here where it will not be stolen
    B = MB()
    m = Matrix.Translation((.15, -OY + .17, z)) @ rot(9, 0, 0)
    for x in (-.52, .52):
        B.tube([(x + math.cos(TAU * i / 20) * .33, 0, .34 + math.sin(TAU * i / 20) * .33) for i in range(20)], .020, 5, 'ink', closed=True, m=m)
        for i in range(5):
            c, s = math.cos(math.pi * i / 5) * .32, math.sin(math.pi * i / 5) * .32
            B.tube([(x - c, 0, .34 - s), (x + c, 0, .34 + s)], .004, 3, 'fog', m=m)
    for p, q in (((-.52, 0, .34), (-.12, 0, .34)), ((-.12, 0, .34), (-.24, 0, .86)), ((-.12, 0, .34), (.36, 0, .78)), ((-.20, 0, .74), (.34, 0, .84)), ((-.52, 0, .34), (-.21, 0, .76)), ((.52, 0, .34), (.36, 0, .98))):
        B.tube([p, q], .017, 6, 'busblue', m=m)
    B.tube([(.36, -.27, 1.0), (.40, -.10, 1.02), (.40, .10, 1.02), (.36, .27, 1.0)], .013, 6, 'steel', m=m)
    B.rbox((-.25, 0, .90), (.26, .15, .06), 'ink', .02, m=m)
    B.rbox((-1.55, Y + .50, H + .16), (.50, .80, .32), 'ochre', .01, r=(0, 0, 4))
    B.rbox((-1.55, Y + .46, H + .44), (.42, .50, .24), 'pale', .01, r=(0, 0, -9))
    reg(B, 'stairjunk_c', 40)

    # the bottom: a tiled floor that has seen worse, and the way out under the first landing
    B = MB()
    B.bbox((-OX - .12, -OY - .12, -.30), (OX + .12, OY + 5, 0), 'tile')
    for i in range(-2, 3):
        B.bbox((i * .9 - .45 - .006, -OY, .0), (i * .9 - .45 + .006, OY + 5, .003), 'slate')
    for i in range(-3, 9):
        B.bbox((-OX, i * .9 - .45 - .006, .0), (OX, i * .9 - .45 + .006, .003), 'slate')
    B.bbox((-OX, -OY - .12, 0), (OX, -OY, H / 2 - .158), 'tile')
    for s in (1, -1):
        B.bbox((min(s * 1.05, s * OX), OY, 0), (max(s * 1.05, s * OX), OY + .12, H - .158), 'tile')
    B.bbox((-1.05, OY, 2.35), (1.05, OY + .12, H - .158), 'tile')
    # one half of the front door is open already, as it is from outside
    B.bbox((-1.05, OY + .02, 0), (0, OY + .08, 2.35), 'rust')
    reg(B, 'stairfoot', None)

    # what her landing does to it
    B = MB()

    def crack(p, ang, far, wide):
        """One line of it, zigzagging outwards from p, and what splits off on the way."""
        pts = [p]
        side = rng.choice((-1, 1))
        while (pts[-1] - p).length < far:
            side = -side
            way = ang + side * rng.uniform(.1, .62)
            pts.append(pts[-1] + V(math.cos(way), math.sin(way), 0) * rng.uniform(.05, .14))
            if wide > .006 and rng.random() < .34:
                crack(pts[-1], ang + side * rng.uniform(.5, .95), far * rng.uniform(.2, .45), wide * .55)
        left, right = [], []
        for j, q in enumerate(pts):
            d = (pts[min(j + 1, len(pts) - 1)] - pts[max(j - 1, 0)]).normalized()
            w = wide * (1 - j / (len(pts) - 1)) ** .7 + .0008
            left.append(q + V(-d.y, d.x, 0) * w)
            right.append(q + V(d.y, -d.x, 0) * w)
        B.add(left + right, [(j, len(pts) + j, len(pts) + j + 1, j + 1) for j in range(len(pts) - 1)], 'ink')

    ring = []
    for i in range(13):
        a = TAU * (i + rng.uniform(-.35, .35)) / 13
        r = rng.uniform(.14, .32)
        ring.append(V(math.cos(a) * r, math.sin(a) * r, .004))
        crack(ring[-1], a, rng.uniform(.3, .95), rng.uniform(.007, .013))
    # where her feet were, the tile is in pieces
    for p, q in [(ring[i], ring[(i + 1) % 13]) for i in range(13) if i % 4] + [(ring[0], ring[5]), (ring[3], ring[9]), (ring[7], ring[12])]:
        crack(p, math.atan2(q.y - p.y, q.x - p.x), (q - p).length * .8, .006)
    reg(B, 'cracks', None)


stairwell()


def flatdoor():
    """Front door of the building, kicked open from inside. Frame and leaf are separate."""
    B = MB()
    for s in (1, -1):
        B.bbox((s * 1.25 - (.0 if s > 0 else 6), -.15, 0), (s * 1.25 + (6 if s > 0 else 0), .25, 6), 'concrete')
        B.bbox((min(s * 1.05, s * 1.25), -.2, 0), (max(s * 1.05, s * 1.25), .3, 2.35), 'pale')
    B.bbox((-7.25, -.15, 2.55), (7.25, .25, 6), 'concrete')
    B.bbox((-1.25, -.2, 2.35), (1.25, .3, 2.6), 'pale')
    B.bbox((-1.9, -.25, 2.75), (1.9, 1.3, 2.93), 'kerb')
    B.bbox((-1.7, -.1, 0), (1.7, 1.3, .14), 'kerb')
    B.merge(text('6号楼', .55, .02, 'red', Matrix.Translation((2.6, .26, 2.0)) @ rot(90, 0, 180)))
    for x in (-3.6, 4.4):
        B.bbox((x - .7, .2, 1.1), (x + .7, .28, 2.4), 'glass')
        B.bbox((x - .78, .22, 1.02), (x + .78, .32, 1.1), 'pale')
    B.quad((-7, -.1, .001), (7, -.1, .001), (7, 9, .001), (-7, 9, .001), 'asphalt')
    # pitch dark in there
    B.bbox((-1.3, -3.0, 0), (1.3, -2.9, 2.6), 'ink')
    for s in (1, -1):
        B.bbox((min(s * 1.05, s * 1.3), -3.0, 0), (max(s * 1.05, s * 1.3), -.2, 2.6), 'ink')
    B.bbox((-1.3, -3.0, 2.35), (1.3, -.2, 2.6), 'ink')
    B.bbox((-1.3, -3.0, -.1), (1.3, -.1, .14), 'ink')
    reg(B, 'doorframe')
    B = MB()
    B.bbox((0, -.03, .05), (1.02, .03, 2.30), 'rust')
    for z0, z1 in ((.25, 1.0), (1.15, 2.1)):
        B.bbox((.15, -.04, z0), (.87, .045, z1), 'brick')
    B.bbox((.88, -.08, 1.0), (.94, .09, 1.2), 'fog')
    reg(B, 'doorleaf')


flatdoor()


# -- the time clock -------------------------------------------------------------------------------------
def punch():
    B = MB()
    B.bbox((-4, .16, -1.6), (4, .3, 2.4), 'pale')
    for x in (-2.4, 2.4):
        B.bbox((x - .01, .15, -1.6), (x + .01, .17, 2.4), 'steel')
    B.rbox((0, .06, 0), (.46, .22, .66), 'char', .04)
    B.rbox((0, -.055, .15), (.38, .03, .20), 'ink', .015)
    B.bbox((-.17, -.076, .07), (.17, -.070, .23), 'screen')
    B.bbox((-.15, -.085, -.06), (.15, -.04, -.025), 'ink')
    B.rbox((0, -.075, -.17), (.30, .05, .16), 'steel', .02)
    B.bbox((-.13, -.104, -.23), (.13, -.098, -.11), 'fog')
    B.rbox((.17, -.062, .285), (.05, .03, .03), 'lamp', .01)
    # rack of everybody else's cards, all already in
    for i in range(6):
        for j in range(3):
            x, z = .62 + j * .26, .36 - i * .16
            B.bbox((x - .11, .10, z - .07), (x + .11, .16, z + .05), 'slate')
            B.box((x, .130, z + .05), (.17, .01, .14), 'cream', r=(0, (i * 7 + j * 5) % 9 - 4, 0))
    B.cyl((-1.25, .15, .95), (-1.25, .08, .95), .34, .34, 24, 'ink')
    B.cyl((-1.25, .08, .95), (-1.25, .065, .95), .30, .30, 24, 'paper')
    for i in range(12):
        a = TAU * i / 12
        B.box((-1.25 + math.sin(a) * .25, .060, .95 + math.cos(a) * .25), (.018, .006, .05), 'ink', r=(0, math.degrees(a), 0))
    reg(B, 'punch')
    B = MB()
    B.box((0, 0, 0), (.085, .004, .19), 'cream')
    B.box((0, -.003, .055), (.065, .002, .03), 'ink')
    for i in range(4):
        B.box((0, -.003, .02 - i * .024), (.065, .002, .004), 'steel')
    reg(B, 'card')


punch()


# -- pickups: a second you can catch, and coffee -----------------------------------------------------------
def tick():
    B = MB()
    B.cyl((0, -.030, 0), (0, .030, 0), .215, .215, 20, 'signal')
    for y in (-.033, .033):
        B.cyl((0, y - .004, 0), (0, y + .004, 0), .165, .165, 20, 'paper')
        k = 1 if y > 0 else -1
        B.box((0, y + k * .008, .058), (.034, .012, .130), 'signal')
        B.box((.046, y + k * .008, -.010), (.105, .012, .034), 'signal', r=(0, 24, 0))
    for s in (1, -1):
        B.ellipsoid((s * .135, 0, .220), (.066, .040, .052), 'signal', 8, 5)
        B.cyl((s * .11, 0, -.17), (s * .15, 0, -.25), .02, .016, 5, 'signal')
    reg(B, 'tick', 45)


tick()


def coffee():
    B = MB()
    B.cyl((0, 0, 0), (0, 0, .34), .095, .130, 14, 'paper')
    B.cyl((0, 0, .09), (0, 0, .24), .109, .125, 14, 'signal')
    B.cyl((0, 0, .34), (0, 0, .375), .140, .135, 14, 'ink')
    B.cyl((0, 0, .375), (0, 0, .40), .112, .105, 14, 'ink')
    B.tube([(-.02, 0, .46), (.03, 0, .54), (-.03, 0, .62), (.02, 0, .72)], [.012, .018, .016, .004], 5, 'signal')
    B.tube([(.05, 0, .45), (.09, 0, .52), (.05, 0, .60)], [.010, .014, .004], 5, 'signal')
    reg(B, 'coffee', 45)


coffee()


# -- her arm, for close-ups: the sleeve is one metre long so the game can stretch it ------------------------
def arm():
    ring = lambda y, rx, rz, n=12, z=0: [V(math.cos(TAU * i / n) * rx, y, z + math.sin(TAU * i / n) * rz) for i in range(n)][::-1]
    B = MB()
    sleeve = [ring(y, r, r * .94, 20) for y, r in ((0, .072), (.10, .070), (.35, .062), (.62, .056), (.86, .052), (.93, .057), (1.0, .054))]
    B.loft(sleeve, ['blue', 'blue', 'blue', 'blue', 'bluedark', 'bluedark'])
    for i in range(16):
        u, v = i * .618, .3 + 3.4 * (i / 15)
        B.paint(sleeve, [(u, v), (u + .05, v + .22), (u + .13, v + .34)], .009, 'fold')
    reg(B, 'sleeve', 60)
    B = MB()
    B.loft([ring(y, rx, rz, 18, z) for y, rx, rz, z in ((-.05, .026, .022, 0), (.0, .029, .022, 0), (.03, .037, .0220, 0), (.07, .0450, .0205, .001), (.102, .0460, .0180, .002), (.120, .0425, .0135, .002), (.128, .034, .008, .002))], 'skin')
    for x, l in ((-.0335, .060), (-.0115, .074), (.0110, .071), (.0325, .054)):
        B.tube([(x, .100, .004), (x * 1.08, .108 + l * .42, .006), (x * 1.13, .108 + l * .76, -.003), (x * 1.15, .108 + l, -.017)], [.0126, .0120, .0110, .0080], 12, 'skin')
    B.tube([(-.026, .024, -.004), (-.055, .056, -.009), (-.068, .086, -.014), (-.071, .114, -.021)], [.0170, .0145, .0125, .0088], 12, 'skin')
    reg(B, 'hand', 60)


arm()


# -- the handlebar of a bicycle that is about to be hers ------------------------------------------------------
def grip():
    """The whole bicycle, as seen by whoever takes hold of it: the right-hand grip lies along X, its end at +X, and the rest of it follows from that.
    Fingers come over it towards +Y. See src/actors/Hand.ts for how thick it may be."""
    A, E = V(.21, .352, .984), V(.285, .285, .962)
    x = (E - A).normalized()
    z = (V(0, 0, 1) - x * x.z).normalized()
    place = Matrix((x, z.cross(x), z)).transposed().to_4x4()
    place.translation = (A + E) / 2
    B = MB()
    full = MB()
    bike_frame(full, 'blue')
    bike_front(full, 'blue', basket='pale')
    crank(full, 0)
    for c in (REAR, FRONT):
        wheel(full, c, None, 9)
    B.merge(full, place.inverted())
    # the rubber: a flange at either end, and ribs between them
    ribs = [(-.0635, .0110), (-.0635, .0205), (-.0590, .0205), (-.0575, .0168)]
    n = 15
    for i in range(n):
        a = -.0560 + i * .1120 / n
        ribs += [(a, .0168), (a + .0012, .0156), (a + .0030, .0156), (a + .0042, .0168)]
    ribs += [(.0580, .0168), (.0600, .0200), (.0655, .0200), (.0680, .0165), (.0686, .0080)]
    rings = [circle((a, 0, 0), (1, 0, 0), r, 24) for a, r in ribs]
    B.loft(rings, ['ink' if r1 > .0160 or r0 > .0160 else 'char' for (_, r0), (_, r1) in zip(ribs, ribs[1:])])
    # the bar where it comes out of it, and what is clamped to that: a brake, and a bell
    inv = place.inverted()
    bar = [(-.05, 0, 0), (-.0743, 0, 0)] + [tuple(inv @ V(*p)) for p in ((.155, .372, .981), (.07, .385, .965), (-.07, .385, .965))]
    B.tube(bar, .0122, 14, 'pale')
    B.cyl((-.088, .002, 0), (-.070, .0, 0), .0172, .0172, 16, 'steel')
    B.rbox((-.079, .018, -.005), (.018, .022, .018), 'steel', .004)
    lever = [(-.079, .026, -.006), (-.068, .050, -.017), (-.040, .065, -.026), (.0, .0695, -.030), (.040, .0680, -.031), (.064, .0630, -.030)]
    B.tube(lever, [.0062, .0060, .0054, .0050, .0046, .0044], 10, 'pale')
    B.ellipsoid((.067, .0622, -.030), .0074, 'pale', 12, 8)
    t = V(*bar[2])
    d = (t - V(*bar[1])).normalized()
    up = (V(0, 0, 1) - d * d.z).normalized()
    m = Matrix((d, up.cross(d), up)).transposed().to_4x4()
    m.translation = V(*bar[1]).lerp(t, .62)
    B.cyl((-.008, 0, 0), (.008, 0, 0), .0165, .0165, 14, 'steel', m=m)
    B.cyl((0, 0, .012), (0, 0, .024), .006, .006, 8, 'steel', m=m)
    B.loft([circle((0, 0, h), (0, 0, 1), r, 28) for h, r in ((.0205, .0285), (.0215, .0300), (.0260, .0300), (.0335, .0275), (.0395, .0215), (.0432, .0125), (.0442, .0030))], 'pale', m=m)
    B.cyl((0, 0, .0436), (0, 0, .0470), .0035, .0028, 8, 'steel', m=m)
    B.tube([(-.004, -.016, .010), (-.006, -.034, .016), (-.004, -.046, .022)], .0034, 8, 'steel', m=m)
    for bow in ([(-.079, .030, -.004), (-.095, .075, .030), (-.150, .150, .045), (-.215, .225, .0), (-.245, .250, -.14)], [(-.20, .02, .012), (-.215, .10, .050), (-.235, .19, .030), (-.255, .245, -.08)]):
        B.tube(bow, .0036, 8, 'ink')
    reg(B, 'grip', 40)


grip()


# -- doors ------------------------------------------------------------------------------------------------
def busdoor():
    """The kerb-side doorway of the bus, folded open, with all the light in the world inside."""
    B = MB()
    B.bbox((-.02, -.64, .42), (.05, .64, 2.50), 'lamp')
    for s in (1, -1):
        B.bbox((.0, min(s * .64, s * .72), .38), (.42, max(s * .64, s * .72), 2.52), 'char')
        B.bbox((.08, min(s * .63, s * .73), .62), (.36, max(s * .63, s * .73), 2.38), 'glass')
    B.bbox((.0, -.72, .32), (.30, .72, .42), 'steel')
    B.bbox((.0, -.74, 2.50), (.12, .74, 2.64), 'ink')
    B.tube([(.12, .50, .5), (.12, .50, 2.4)], .022, 6, 'paper')
    # there is, as ever, no room
    for y, h, w in ((-.42, 1.66, .17),):
        B.ellipsoid((.05, y, .45 + h - .14), (.05, .105, .135), 'ink', 10, 7)
        B.rbox((.04, y, .45 + (h - .30) / 2), (.08, w * 2, h - .30), 'ink', .03)
    reg(B, 'busdoor')


busdoor()


def mdoor():
    """Metro doors from the inside, looking out at the platform. +Y is into the carriage."""
    B = MB()
    H, W = 2.02, .80
    for s in (1, -1):
        a, b = sorted((s * W, s * 5.0))
        B.bbox((a, -.10, .0), (b, .06, 2.9), 'pale')
        a, b = sorted((s * W, s * (W + .09)))
        B.bbox((a, -.12, .0), (b, .10, H + .06), 'steel')
        # a window, then the end of a bench with people already on it
        a, b = sorted((s * 1.75, s * 4.6))
        B.bbox((a, .05, 1.02), (b, .075, 1.92), 'ink')
        B.bbox((a + .06, .07, 1.08), (b - .06, .085, 1.86), 'glass')
        a, b = sorted((s * 1.35, s * 5.0))
        B.rbox(((a + b) / 2, .34, .40), (b - a, .56, .10), 'busblue', .03)
        B.rbox(((a + b) / 2, .13, .72), (b - a, .10, .54), 'busblue', .03)
        B.tube([(s * 1.22, .30, .0), (s * 1.22, .30, 2.6)], .024, 7, 'paper')
        B.tube([(s * 1.22, .30, .95), (s * 1.22, .62, .95), (s * 1.22, .62, .30)], .020, 6, 'paper')
    B.bbox((-W - .09, -.12, H), (W + .09, .08, 2.9), 'pale')
    B.bbox((-1.7, .06, H + .16), (1.7, .10, H + .62), 'paper')
    B.bbox((-1.55, .098, H + .37), (1.55, .106, H + .405), 'red')
    for i in range(12):
        x = -1.5 + i * 3.0 / 11
        B.cyl((x, .10, H + .387), (x, .112, H + .387), .036, .036, 10, 'ink')
        B.box((x, .108, H + .27), (.02, .004, .10), 'char')
    B.merge(text('下一站  上班', .15, .004, 'ink', Matrix.Translation((0, .104, H + .52)) @ rot(90, 0, 180)))
    for x in (-.5, .5):
        B.rbox((x, .08, H + .085), (.12, .05, .06), 'red', .015)
    B.bbox((-6, -.10, 2.9), (6, 5.5, 3.0), 'slate')
    B.bbox((-6, 1.4, 2.86), (6, 1.75, 2.9), 'lamp')
    B.bbox((-6, -.12, -.06), (6, 5.5, .0), 'slate')
    B.bbox((-W, -.14, -.02), (W, .10, .012), 'steel')
    reg(B, 'mdoor_frame')
    # one leaf, hinged nowhere: x runs from the closing edge at 0 outwards
    B = MB()
    y0, y1 = -.055, -.01
    B.bbox((.0, y0, .0), (.16, y1, H), 'fog')
    B.bbox((.62, y0, .0), (.82, y1, H), 'fog')
    B.bbox((.16, y0, .0), (.62, y1, .92), 'fog')
    B.bbox((.16, y0, 1.74), (.62, y1, H), 'fog')
    B.bbox((-.022, y0 + .008, .0), (.004, y1 - .008, H), 'ink')
    for a, b in (((.15, .90), (.63, .94)), ((.15, 1.72), (.63, 1.76)), ((.14, .90), (.18, 1.76)), ((.60, .90), (.64, 1.76))):
        B.bbox((a[0], y0 - .004, a[1]), (b[0], y1 + .006, b[1]), 'char')
    B.cyl((.39, y1, 1.36), (.39, y1 + .006, 1.36), .0, .0, 3, 'red')
    B.bbox((.24, y1, .62), (.54, y1 + .006, .82), 'paper')
    B.bbox((.27, y1 + .004, .70), (.51, y1 + .009, .74), 'red')
    reg(B, 'mdoor_leaf')


mdoor()


# -- title -----------------------------------------------------------------------------------------------
def title():
    """Heavy signboard capitals, cut at an angle wherever a stroke ends in the open."""
    W, H, T = 6.0, 9.4, 2.1
    r = lambda x0, z0, x1, z1: [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
    glyph = {
        # stem, bowl round a square counter, and a leg that kicks out like hers
        'R': [r(0, 0, T, H), r(T - .1, H - 1.95, 5.05, H), [(3.95, H - 5.7), (5.05, H - 5.7), (W, H - 4.75), (W, H - .95), (5.05, H), (3.95, H)],
              r(T - .1, H - 5.7, 4.05, H - 3.85), [(4.2, 0), (6.55, 0), (4.87, H - 5.4), (2.57, H - 5.4)]],
        'U': [[(.95, 0), (W - .95, 0), (W, .95), (W, H), (W - T, H), (W - T, 1.95), (T, 1.95), (T, H - .7), (T, H), (0, H), (0, .95)]],
        'N': [[(0, 0), (1.95, 0), (1.95, 5.3), (W - 2.15, 0), (W, 0), (W, H), (W - 1.95, H), (W - 1.95, H - 5.3), (2.15, H), (0, H)]],
        'E': [[(0, 0), (6.0, 0), (5.6, 1.95), (T, 1.95), (T, 3.75), (5.15, 3.75), (4.75, 5.65), (T, 5.65), (T, H - 1.95), (5.6, H - 1.95), (6.0, H), (0, H)]],
    }
    # one line for wide screens, two for a phone held upright
    for name, lines in (('title', ['RUNNER']), ('title_tall', ['NER', 'RUN'])):
        B = MB()
        for row, word in enumerate(lines):
            for i, ch in enumerate(word):
                x = (i - (len(word) - 1) / 2) * (W + .5) - W / 2
                for p in glyph[ch]:
                    B.prism([(px + x, pz + row * (H + .6)) for px, pz in p], -.12, .12, 'title', axis='y')
        reg(B, name, None)


title()


# -- the estate under the title: seen from above and always from the same side, so that is the only side there is ------
def tray(B, x0, x1, z0, z1, y0, y1, mat, top=None):
    """A box with no back and no bottom. The front is at y0."""
    B.quad((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1), mat)
    B.quad((x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1), mat)
    B.quad((x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1), mat)
    B.quad((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1), top or mat)


def front(B, x0, x1, z0, z1, y, mat):
    B.quad((x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1), mat)


def estate(name, seed, units, floors, wall, trim, balcony=2):
    rng = random.Random(seed)
    B = MB()
    U, D, FH = 11.0, 9.0, 2.85
    L, H, f0 = units * U, floors * FH + .4, -D / 2
    tray(B, -L / 2, L / 2, 0, H, f0, -f0, wall, 'fog')
    for f in range(1, floors):
        front(B, -L / 2, L / 2, f * FH + .22, f * FH + .36, f0 - .03, trim)

    def window(x, z, w, h):
        front(B, x - w / 2 - .10, x + w / 2 + .10, z - .10, z + h + .10, f0 - .06, 'cream')
        g = 'glasslit' if rng.random() < .05 else 'glass'
        n = 3 if w > 1.6 else 2
        for i in range(n):
            a, b = x - w / 2 + w * i / n + .04, x - w / 2 + w * (i + 1) / n - .04
            front(B, a, b, z, z + h * .62, f0 - .09, g)
            front(B, a, b, z + h * .62 + .08, z + h, f0 - .09, g)
        tray(B, x - w / 2 - .16, x + w / 2 + .16, z - .24, z - .12, f0 - .22, f0, 'pale')

    def loggia(x, z, w):
        d = 1.05
        tray(B, x - w / 2, x + w / 2, z, z + .92, f0 - d, f0, rng.choice([wall, trim, 'pale', 'fog']))
        front(B, x - w / 2, x + w / 2, z - .14, z, f0 - d + .01, 'steel')
        tray(B, x - w / 2 + .05, x + w / 2 - .05, z + .92, z + 2.32, f0 - d + .06, f0, 'glasslit' if rng.random() < .05 else 'glass')
        for i in range(5):
            xx = x - w / 2 + .05 + (w - .1) * i / 4
            front(B, xx - .05, xx + .05, z + .92, z + 2.32, f0 - d, 'cream')
        front(B, x - w / 2, x + w / 2, z + 1.72, z + 1.80, f0 - d - .01, 'cream')
        tray(B, x - w / 2 - .06, x + w / 2 + .06, z + 2.32, z + 2.44, f0 - d - .05, f0, trim)

    for u in range(units):
        x = -L / 2 + U * (u + .5)
        # the stair, with its half-landing windows and a canopy over the door
        front(B, x - 1.25, x + 1.25, 0, H, f0 - .05, trim)
        for f in range(floors):
            z = f * FH + (2.6 if f == 0 else 1.9)
            if z + 1 < H:
                front(B, x - .62, x + .62, z - .08, z + .98, f0 - .08, 'pale')
                for a in (-.55, .04):
                    front(B, x + a, x + a + .51, z, z + .9, f0 - .11, 'glass')
        front(B, x - .85, x + .85, 0, 2.1, f0 - .10, 'char')
        tray(B, x - 1.4, x + 1.4, 2.2, 2.4, f0 - 1.3, f0, 'kerb')
        for s in (-1, 1):
            for f in range(floors):
                z = f * FH
                if balcony == 2 or (balcony == 1 and s > 0):
                    window(x + s * 2.35, z + 1.05, 1.3, 1.45)
                    loggia(x + s * 4.35, z + .30, 2.05)
                else:
                    window(x + s * 2.45, z + 1.05, 1.4, 1.45)
                    window(x + s * 4.45, z + 1.05, 1.8, 1.45)
                if rng.random() < .62:          # air conditioning
                    xx = x + s * (3.18 if balcony == 0 else 1.55 + .0) + rng.uniform(-.06, .06)
                    zz = z + rng.uniform(.62, .95)
                    tray(B, xx - .36, xx + .36, zz, zz + .55, f0 - .42, f0, 'pale')
                    front(B, xx - .30, xx + .10, zz + .06, zz + .49, f0 - .44, 'slate')
        for xx in (x - U / 2 + .1, x + 1.36):
            front(B, xx - .06, xx + .06, 0, H, f0 - .13, rng.choice(['fog', 'steel']))
    for s in (-1, 1):                                       # a column of small windows up each gable
        X = s * (L / 2 + .04)
        for f in range(floors):
            for y in (-1.6, 1.9):
                q = [(X, y - .5, f * FH + 1.2), (X, y + .5, f * FH + 1.2), (X, y + .5, f * FH + 2.3), (X, y - .5, f * FH + 2.3)]
                B.quad(*(q if s > 0 else q[::-1]), 'glass')

    # the roof: parapet, stair heads, water heaters, tanks, aerials and whatever nobody took back down
    for y0, y1 in ((f0 - .22, f0 + .12), (-f0 - .12, -f0 + .22)):
        B.bbox((-L / 2 - .2, y0, H - .15), (L / 2 + .2, y1, H + .75), trim)
    for s in (-1, 1):
        B.bbox((min(s * (L / 2 - .12), s * (L / 2 + .2)), f0, H - .15), (max(s * (L / 2 - .12), s * (L / 2 + .2)), -f0, H + .75), trim)
    for u in range(units):
        x = -L / 2 + U * (u + .5)
        B.bbox((x - 1.35, -.4, H), (x + 1.35, 3.6, H + 2.5), wall)
        B.bbox((x - 1.6, -.7, H + 2.5), (x + 1.6, 3.8, H + 2.7), 'cream')
        B.quad((x - .5, -.42, H), (x + .4, -.42, H), (x + .4, -.42, H + 1.95), (x - .5, -.42, H + 1.95), 'char')
        B.bbox((x - U / 2 - .1, f0, H), (x - U / 2 + .1, -f0, H + .5), 'pale')
        for i in range(rng.randint(2, 4)):
            xx, yy = x + rng.choice([-1, 1]) * rng.uniform(2.2, 4.6), rng.uniform(-3.0, 2.2)
            k = rng.random()
            if k < .6:                                      # solar heater: a tilted panel with a drum along the top
                B.quad((xx - .75, yy - .8, H + .25), (xx + .75, yy - .8, H + .25), (xx + .75, yy + .5, H + 1.25), (xx - .75, yy + .5, H + 1.25), 'glass')
                B.bbox((xx - .85, yy + .45, H + 1.15), (xx + .85, yy + .85, H + 1.55), 'pale')
            elif k < .8:
                B.cyl((xx, yy, H), (xx, yy, H + 1.5), .7, .7, 10, 'steel')
            else:
                B.bbox((xx - .8, yy - .5, H), (xx + .8, yy + .5, H + .7), rng.choice(['brick', 'slate', 'wood']))
        if rng.random() < .8:
            xx = x + rng.uniform(-4, 4)
            B.bbox((xx - .05, 2.4, H), (xx + .05, 2.5, H + 3.4), 'char')
            for z in (2.7, 3.2):
                B.bbox((xx - .6, 2.42, H + z), (xx + .6, 2.48, H + z + .06), 'char')
    return reg(B, name, None)


estate('estate_a', 4, 4, 6, 'ochre', 'cream', 2)
estate('estate_b', 11, 4, 6, 'cream', 'pale', 1)
estate('estate_c', 23, 5, 5, 'tile', 'cream', 0)


def yard():
    """What lies between two rows: a lane, the cars nobody can park, bicycle sheds and bare earth."""
    rng = random.Random(8)
    B = MB()
    L, D = 56.0, 28.0                                       # it runs on under the blocks themselves
    B.quad((-L / 2, -D / 2, -.02), (L / 2, -D / 2, -.02), (L / 2, D / 2, -.02), (-L / 2, D / 2, -.02), 'steel')
    B.quad((-L / 2, -2.6, 0), (L / 2, -2.6, 0), (L / 2, 2.6, 0), (-L / 2, 2.6, 0), 'asphalt')
    for y in (-2.75, 2.6):
        B.bbox((-L / 2, y, 0), (L / 2, y + .15, .14), 'pale')
    for k in range(9):                                      # beds
        x = -L / 2 + 3 + k * 6.1
        B.bbox((x, 4.0, 0), (x + 4.4, 7.0, .25), 'leaf' if k % 3 else 'rust')
    x = -L / 2 + 1.5
    while x < L / 2 - 5:
        if rng.random() < .72:                              # a car, as far as anyone can tell from up here
            c = rng.choice(['fog', 'slate', 'pale', 'char', 'busblue', 'cream', 'steel'])
            B.bbox((x, -4.55, .28), (x + 4.3, -2.95, .92), c)
            B.bbox((x + .8, -4.42, .92), (x + 3.4, -3.08, 1.42), 'glass')
            B.bbox((x + 1.05, -4.36, 1.42), (x + 3.15, -3.14, 1.47), c)
            for w in (.75, 3.55):
                B.bbox((x + w - .32, -4.58, 0), (x + w + .32, -4.5, .62), 'ink')
        x += rng.uniform(4.9, 6.4)
    for x in (-16, 9):
        B.box((x, -6.6, 2.15), (10, 2.3, .08), 'steel', r=(8, 0, 0))
        for i in range(9):
            B.box((x - 4.8 + i * 1.2, -6.6, 2.21), (.06, 2.3, .06), 'char', r=(8, 0, 0))
    return reg(B, 'yard', None)


yard()

for o, t in KIT:
    print('%-12s %6d tris' % (o.name, t))
export('cuts.glb', [o for o, _ in KIT])

out = arg('preview')
if out:
    D = {o.name: o for o, _ in KIT}
    def only(names):
        for o, _ in KIT:
            o.hide_render = o.name not in names
    only(['alarm_body', 'alarm_bells', 'alarm_hammer', 'hand_hour', 'hand_min', 'hand_sec', 'nightstand'])
    D['alarm_hammer'].location = (0, 0, .222)
    for n in ('hand_hour', 'hand_min', 'hand_sec'):
        D[n].location = (0, -.056, .12)
    D['hand_hour'].rotation_euler = (0, math.radians(250), 0)
    preview(os.path.join(out, 'cut_alarm.png'), (.12, -.85, .30), (0, 0, .12), lens=50, res=(640, 480))
    only(['stairwell', 'stairglass', 'stairjunk_a', 'stairjunk_b', 'stairjunk_c', 'stairfoot', 'cracks'])
    preview(os.path.join(out, 'cut_stairs.png'), (.1, -.1, 5.6), (0, 0, 0), lens=16, res=(900, 700))
    preview(os.path.join(out, 'cut_stairs_in.png'), (-.2, 1.2, 4.2), (.6, -2.6, 1.2), lens=20, res=(900, 700))
    D['stairwell'].hide_render = True
    preview(os.path.join(out, 'cut_stairs_junk.png'), (.4, -.4, 6.2), (0, .1, 0), lens=22, res=(900, 700))
    only(['punch', 'card'])
    D['card'].location = (0, -.09, -.12)
    preview(os.path.join(out, 'cut_punch.png'), (-.5, -2.4, .25), (.1, 0, .1), lens=35, res=(640, 480))
    only(['title'])
    preview(os.path.join(out, 'cut_title.png'), (0, -60, 12), (0, 0, 4.6), lens=50, res=(900, 300))
    for i, n in enumerate(('estate_a', 'estate_b', 'estate_c')):
        only([n])
        preview(os.path.join(out, 'cut_%s.png' % n), (-14, -62, 44), (0, 0, 8), lens=42, res=(1400, 700))
    only(['sleeve', 'hand', 'card'])
    D['hand'].location = (0, 1.02, 0)
    D['card'].location = (0, 1.24, 0)
    D['card'].rotation_euler = (math.radians(90), 0, 0)
    preview(os.path.join(out, 'cut_arm.png'), (.9, .3, .7), (0, .75, 0), lens=45, res=(640, 400))
    only(['busdoor'])
    preview(os.path.join(out, 'cut_busdoor.png'), (3.4, -1.0, 1.6), (0, 0, 1.4), lens=35, res=(480, 480))
    only(['mdoor_frame', 'mdoor_leaf'])
    D['mdoor_leaf'].location = (.35, 0, 0)
    preview(os.path.join(out, 'cut_mdoor.png'), (.4, 4.2, 1.2), (0, 0, 1.2), lens=24, res=(640, 400))
    only(['tick', 'coffee'])
    D['coffee'].location = (.7, 0, -.2)
    preview(os.path.join(out, 'cut_pick.png'), (.3, -2.2, .3), (.3, 0, .08), lens=50, res=(640, 400))
