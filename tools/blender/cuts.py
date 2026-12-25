"""Props for the smash cuts, plus pickups and the title lettering."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from kit import *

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
    B.cyl((0, -.052, .12), (0, -.044, .12), .104, .104, 24, 'char')
    B.cyl((0, -.0535, .12), (0, -.050, .12), .090, .090, 24, 'paper')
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
        B.loft([circle((0, 0, z), (0, 0, 1), r, 14) for z, r in ((0, .046), (.006, .047), (.022, .040), (.034, .024), (.040, .006))], 'fog', m=m)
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
    B.cyl((0, -.002, 0), (0, .002, 0), .006, .006, 8, 'orange')
    reg(B, 'hand_sec')


alarm()


def nightstand():
    B = MB()
    B.rbox((0, 0, -.03), (.9, .5, .06), 'wood', .015)
    B.bbox((-.42, -.22, -.6), (.42, .22, -.06), 'rust')
    B.bbox((-.36, -.235, -.30), (.36, -.22, -.10), 'wood')
    B.ellipsoid((0, -.245, -.20), .018, 'char', 7, 5)
    B.cyl((-.30, .05, 0), (-.30, .05, .13), .036, .040, 10, 'glasslit')
    B.box((.30, .03, .012), (.22, .16, .024), 'busblue', r=(0, 0, 18))
    B.box((.30, .02, .032), (.20, .15, .018), 'cream', r=(0, 0, 8))
    B.bbox((-3, .30, -1.2), (3, .36, 2.4), 'slate')
    return reg(B, 'nightstand')


nightstand()


# -- stairwell: one storey of a square spiral, stacked by the game ------------------------------------
def stairwell():
    B = MB()
    H, R, W, N = 2.8, 1.05, 1.35, 7
    zs = H / 4
    corners = [(R, -R), (R, R), (-R, R), (-R, -R)]
    for k in range(4):
        m = rot(0, 0, 90 * k)
        z0 = zs * k
        # a flight along +Y on the +X side, then a corner landing
        for i in range(N):
            y0 = -R + 2 * R * i / N
            z = z0 + zs * (i + 1) / N
            B.bbox((R, y0, z - .14), (R + W, y0 + 2 * R / N, z), 'concrete', m=m)
            B.bbox((R, y0, z - .002), (R + W, y0 + .035, z + .006), 'cream', m=m)
        B.bbox((R, R, z0 + zs - .14), (R + W, R + W, z0 + zs), 'concrete', m=m)
        for i in range(8):
            t = i / 7
            y = -R + 2 * R * t
            z = z0 + zs * t
            B.bbox((R - .012, y - .012, z), (R + .012, y + .012, z + .92), 'ink', m=m)
        B.tube([(R, -R, z0 + .92), (R, R, z0 + zs + .92)], .035, 6, 'wood', m=m)
        # outer wall, with somebody's clutter
        B.bbox((R + W, -R - W, z0), (R + W + .12, R + W, z0 + zs + .002), 'tile', m=m)
        B.bbox((R + W - .015, -R - W, z0), (R + W + .01, R + W, z0 + .10), 'leaf', m=m)
    B.rbox((R + .9, R + .8, H * .25 + .25), (.5, .4, .5), 'wood', .02)
    B.rbox((-R - .9, -R - .8, H * .75 + .2), (.4, .5, .4), 'rust', .02)
    return reg(B, 'stairwell', None)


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
    B.bbox((-1.05, -3.0, 0), (1.05, -2.9, 2.4), 'ink')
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
            B.box((x, .105, z + .04), (.17, .01, .14), 'cream', r=(0, (i * 7 + j * 5) % 9 - 4, 0))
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
    pts = [V(math.cos(TAU * i / 20) * .20, 0, math.sin(TAU * i / 20) * .20) for i in range(20)]
    B.tube(pts, .034, 6, 'orange', closed=True)
    B.box((0, 0, .062), (.030, .030, .135), 'orange')
    B.box((.050, 0, -.012), (.105, .030, .030), 'orange', r=(0, 24, 0))
    B.cyl((0, -.022, 0), (0, .022, 0), .028, .028, 8, 'orange')
    for s in (1, -1):
        B.ellipsoid((s * .125, 0, .215), (.060, .034, .046), 'orange', 8, 5)
    reg(B, 'tick', 45)


tick()


def coffee():
    B = MB()
    B.cyl((0, 0, 0), (0, 0, .34), .095, .130, 14, 'paper')
    B.cyl((0, 0, .09), (0, 0, .24), .109, .125, 14, 'orange')
    B.cyl((0, 0, .34), (0, 0, .375), .140, .135, 14, 'ink')
    B.cyl((0, 0, .375), (0, 0, .40), .112, .105, 14, 'ink')
    B.tube([(-.02, 0, .46), (.03, 0, .54), (-.03, 0, .62), (.02, 0, .72)], [.012, .018, .016, .004], 5, 'orange')
    B.tube([(.05, 0, .45), (.09, 0, .52), (.05, 0, .60)], [.010, .014, .004], 5, 'orange')
    reg(B, 'coffee', 45)


coffee()


# -- title -----------------------------------------------------------------------------------------------
def title():
    """Block letters built like the buildings they sit among: slabs, notches and one bad angle."""
    H, T, D = 7.0, 1.75, 2.6

    def solid(polys):
        B = MB()
        for p in polys:
            B.prism(p, -D / 2, D / 2, 'orange', axis='y')
        return B
    r = lambda x0, z0, x1, z1: [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
    W = 5.0
    glyph = {
        'R': [r(0, 0, T, H), r(T, H - T, W - .5, H), r(W - T, H * .40 + .3, W, H - .5), r(T, H * .40, W - .5, H * .40 + 1.15), [(T + .2, H * .40), (W - T - .35, 0), (W + .15, 0), (T + 2.35, H * .40)]],
        'U': [r(0, .5, T, H), r(W - T, .5, W, H), r(.5, 0, W - .5, T)],
        'N': [r(0, 0, T, H), r(W - T, 0, W, H), [(T, H), (T, H - 2.7), (W - T, 0), (W - T, 2.7)]],
        'E': [r(0, 0, T, H), r(T, H - 1.6, W - .3, H), r(T, H / 2 - .75, W - .8, H / 2 + .75), r(T, 0, W - .3, 1.6)],
    }
    x = 0
    B = MB()
    for ch in 'RUNNER':
        B.merge(solid(glyph[ch]), Matrix.Translation((x, 0, 0)))
        x += W + .85
    for v in B.v:
        v.x -= (x - .85) / 2
    reg(B, 'title', None)


title()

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
    only(['stairwell'])
    preview(os.path.join(out, 'cut_stairs.png'), (.3, -.2, 9), (0, 0, 0), lens=26, res=(640, 480))
    only(['punch', 'card'])
    D['card'].location = (0, -.09, -.12)
    preview(os.path.join(out, 'cut_punch.png'), (-.5, -2.4, .25), (.1, 0, .1), lens=35, res=(640, 480))
    only(['title'])
    preview(os.path.join(out, 'cut_title.png'), (0, -60, 12), (0, 0, 3.4), lens=50, res=(900, 300))
    only(['tick', 'coffee'])
    D['coffee'].location = (.7, 0, -.2)
    preview(os.path.join(out, 'cut_pick.png'), (.3, -2.2, .3), (.3, 0, .08), lens=50, res=(640, 400))
