"""A bicycle, such as there are a few hundred million of. It stands on the ground and faces +Y.

Imported, not run: street.py parks them, and cuts.py has somebody take hold of one."""
from kit import *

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
