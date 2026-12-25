"""Transit kit: metro carriage, bus interior, station, and what gets left lying around in them."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from kit import *

reset()
KIT = []


def reg(mb, name, smooth=38):
    ob = mb.obj(name, smooth)
    KIT.append((ob, mb.tris))
    return ob


def frame(B, s, x, y0, y1, z0, z1, t, mat, d=.05):
    """Window surround on the inside of a side wall."""
    a, b = (x - d, x + .01) if s > 0 else (-x - .01, -x + d)
    for p, q in (((y0 - t, z0 - t), (y1 + t, z0)), ((y0 - t, z1), (y1 + t, z1 + t)), ((y0 - t, z0), (y0, z1)), ((y1, z0), (y1 + t, z1))):
        B.bbox((a, p[0], p[1]), (b, q[0], q[1]), mat)


# ---------------------------------------------------------------------------
# Carriages. Windows are real holes, so the sun comes through and rakes the crowd.
# ---------------------------------------------------------------------------
def train():
    L, W = 6.0, 2.85
    B = MB()
    h = L / 2
    B.bbox((-W, -h, -.06), (W, h, 0), 'steel')
    for s in (1, -1):
        B.bbox((min(s * 2.28, s * 2.34), -h, 0), (max(s * 2.28, s * 2.34), h, .006), 'char')
        B.bbox((min(s * 2.0, s * W), -.72, 0), (max(s * 2.0, s * W), .72, .008), 'tactile')
        x = s * W
        o = s * .07
        a, b = min(x, x + o), max(x, x + o)
        B.bbox((a, -h, 0), (b, -.80, .98), 'pale')
        B.bbox((a, .80, 0), (b, h, .98), 'pale')
        B.bbox((a, -h, 1.88), (b, h, 2.22), 'pale')
        for y0, y1 in ((-h, -2.78), (-1.02, -.80), (.80, 1.02), (2.78, h)):
            B.bbox((a, y0, .98), (b, y1, 1.88), 'pale')
        for y0, y1 in ((-2.78, -1.02), (1.02, 2.78)):
            frame(B, s, W, y0, y1, .98, 1.88, .05, 'char')
            B.bbox((min(x, x - s * .02), (y0 + y1) / 2 - .02, .98), (max(x, x - s * .02), (y0 + y1) / 2 + .02, 1.88), 'char')
        # doors: two leaves with a window each
        for y0, y1 in ((-.78, -.01), (.01, .78)):
            c = min(x, x + s * .03), max(x, x + s * .03)
            m = (y0 + y1) / 2
            B.bbox((c[0], y0, 0), (c[1], y1, .92), 'fog')
            B.bbox((c[0], y0, 1.78), (c[1], y1, 1.98), 'fog')
            B.bbox((c[0], y0, .92), (c[1], m - .24, 1.78), 'fog')
            B.bbox((c[0], m + .24, .92), (c[1], y1, 1.78), 'fog')
            frame(B, s, W, m - .24, m + .24, .92, 1.78, .025, 'ink', .03)
        B.bbox((min(x, x - s * .05), -.86, 0), (max(x, x - s * .05), -.78, 2.02), 'char')
        B.bbox((min(x, x - s * .05), .78, 0), (max(x, x - s * .05), .86, 2.02), 'char')
        B.bbox((min(x, x - s * .10), -.86, 1.98), (max(x, x - s * .10), .86, 2.20), 'ink')
        lab = '下一站：上班' if s > 0 else '末班：别想了'
        B.merge(text(lab, .15, .004, 'lamp', Matrix.Translation((x - s * .106, 0, 2.09)) @ (FACE_STREET if s > 0 else FACE_RIGHT)))
        # benches
        for y0, y1 in ((-2.86, -1.02), (1.02, 2.86)):
            B.bbox((min(s * 2.36, x), y0, .20), (max(s * 2.36, x), y1, .43), 'slate')
            B.rbox((s * 2.58, (y0 + y1) / 2, .455), (.50, y1 - y0, .06), 'busblue', .02)
            B.rbox((s * 2.80, (y0 + y1) / 2, .70), (.06, y1 - y0, .44), 'busblue', .02)
            for i in range(1, 4):
                yy = y0 + (y1 - y0) * i / 4
                B.bbox((min(s * 2.35, s * 2.8), yy - .008, .485), (max(s * 2.35, s * 2.8), yy + .008, .495), 'char')
            ye = y1 if y1 < 0 else y0
            B.bbox((min(s * 2.40, x), ye - .02, .45), (max(s * 2.40, x), ye + .02, 1.25), 'glass')
        # adverts above the windows
        for y, lab2, bg, fg in ((-1.9, '努力！', 'cream', 'ink'), (1.9, '奋斗吧', 'busblue', 'paper')):
            B.box((s * (W - .015), y, 2.05), (.02, 1.5, .26), bg, r=(0, 0, 0))
            B.merge(text(lab2, .20, .003, fg, Matrix.Translation((s * (W - .03), y, 2.05)) @ (FACE_STREET if s > 0 else FACE_RIGHT)))
        # rails, stanchions
        B.cyl((s * 2.16, -h, 1.90), (s * 2.16, h, 1.90), .018, .018, 6, 'paper')
        B.cyl((s * .78, -h, 2.10), (s * .78, h, 2.10), .016, .016, 6, 'paper')
        for y in (-.92, .92):
            B.cyl((s * 2.16, y, 0), (s * 2.16, y, 2.36), .019, .019, 7, 'paper')
        for y in (-2.4, 0, 2.4):
            B.cyl((s * .78, y, 2.10), (s * .78, y, 2.52), .013, .013, 5, 'paper')
    # ceiling
    prof = [(W + .07, 2.22), (2.55, 2.40), (1.30, 2.53), (-1.30, 2.53), (-2.55, 2.40), (-W - .07, 2.22), (-W - .07, 2.62), (W + .07, 2.62)]
    B.prism([(x, z) for x, z in prof][::-1], -h, h, 'pale', axis='y')
    for x in (-1.02, 1.02):
        B.bbox((x - .13, -h, 2.505), (x + .13, h, 2.528), 'lamp')
        for d in (-.145, .145):
            B.bbox((x + d - .012, -h, 2.49), (x + d + .012, h, 2.53), 'char')
    for y in (-2.0, 0, 2.0):
        for i in range(4):
            B.bbox((-.42, y - .28 + i * .16, 2.512), (.42, y - .22 + i * .16, 2.53), 'ink')
    return reg(B, 'car', None)


train()


def gangway():
    B = MB()
    h = .55
    B.bbox((-2.4, -h, -.05), (2.4, h, .012), 'char')
    for y in (-h, -.18, .18, h - .06):
        for s in (1, -1):
            B.bbox((min(s * 2.36, s * 2.95), y, 0), (max(s * 2.36, s * 2.95), y + .10, 2.3), 'black')
        B.bbox((-2.95, y, 2.16), (2.95, y + .10, 2.6), 'black')
    for s in (1, -1):
        B.bbox((min(s * 2.5, s * 2.9), -h, 0), (max(s * 2.5, s * 2.9), h, 2.3), 'ink')
    B.bbox((-2.9, -h, 2.3), (2.9, h, 2.6), 'ink')
    for y in (-h - .02, h - .02):
        for s in (1, -1):
            B.bbox((min(s * 2.30, s * 2.40), y, 0), (max(s * 2.30, s * 2.40), y + .05, 2.2), 'fog')
        B.bbox((-2.40, y, 2.10), (2.40, y + .05, 2.2), 'fog')
    return reg(B, 'gangway', None)


gangway()


def strap():
    """Hinged at the origin; the game swings it."""
    B = MB()
    B.bbox((-.016, -.008, -.24), (.016, .008, .02), 'char')
    pts = [V(0, math.sin(a) * .062, -.305 + math.cos(a) * .062) for a in [TAU * i / 22 for i in range(22)]]
    B.tube(pts, .012, 7, 'cream', closed=True)
    return reg(B, 'strap', 60)


strap()


def bus_in():
    L, W = 6.0, 2.6
    B = MB()
    h = L / 2
    B.bbox((-W, -h, -.06), (W, h, 0), 'slate')
    for i in range(4):     # any closer together and they turn into rings at the far end of the bus
        B.bbox((-1.9, -h + i * 1.5, 0), (1.9, -h + i * 1.5 + .03, .008), 'char')
    for s in (1, -1):
        x = s * W
        a, b = min(x, x + s * .07), max(x, x + s * .07)
        B.bbox((a, -h, 0), (b, h, .92), 'fog')
        B.bbox((a, -h, 1.98), (b, h, 2.42), 'pale')
        for y in (-h, -1.0, 1.0, h - .10):
            B.bbox((a, y, .92), (b, y + .10, 1.98), 'char')
        for y0, y1 in ((-h + .10, -1.0), (-.90, 1.0), (1.10, h - .10)):
            frame(B, s, W, y0 + .02, y1 - .02, .94, 1.96, .03, 'ink', .03)
        B.bbox((min(x, x - s * .02), -h, 1.60), (max(x, x - s * .02), h, 1.63), 'char')
        for y in (-2.35, -1.35, .65, 1.65):     # single seats facing forward
            B.rbox((s * 2.30, y + .05, .46), (.46, .44, .09), 'busblue', .03)
            B.rbox((s * 2.30, y - .20, .82), (.46, .07, .66), 'busblue', .03)
            B.bbox((s * 2.30 - .05, y - .05, 0), (s * 2.30 + .05, y + .05, .42), 'char')
            B.tube([(s * 2.14, y - .22, 1.12), (s * 2.14, y - .23, 1.24), (s * 2.44, y - .23, 1.24), (s * 2.44, y - .22, 1.12)], .015, 5, 'tactile')
        for y in (-2.9, -.35, 2.2):
            B.cyl((s * 2.02, y, 0), (s * 2.02, y, 2.28), .020, .020, 7, 'tactile')
        B.cyl((s * .85, -h, 2.0), (s * .85, h, 2.0), .017, .017, 6, 'tactile')
        for y in (-2.0, .5, 2.6):
            B.cyl((s * .85, y, 2.0), (s * .85, y, 2.36), .013, .013, 5, 'tactile')
        B.bbox((min(x - s * .03, x), -.7, 2.06), (max(x - s * .03, x), .8, 2.34), 'paper')
        B.merge(text('请让座' if s > 0 else '注意扒手', .20, .003, 'red' if s > 0 else 'ink', Matrix.Translation((x - s * .035, .05, 2.2)) @ (FACE_STREET if s > 0 else FACE_RIGHT)))
    B.prism([(W + .07, 2.42), (W + .07, 2.60), (-W - .07, 2.60), (-W - .07, 2.42), (-1.9, 2.40), (1.9, 2.40)][::1], -h, h, 'pale', axis='y')
    for x in (-1.35, 1.35):
        B.bbox((x - .12, -h + .3, 2.385), (x + .12, h - .3, 2.402), 'lamp')
    B.rbox((0, 0, 2.38), (.9, 1.3, .07), 'steel', .03)
    return reg(B, 'busin', None)


bus_in()


# ---------------------------------------------------------------------------
# Station
# ---------------------------------------------------------------------------
def poster(B, m, w, h, rng, word=None):
    """Something to ignore on the way past: flat shapes in a few colours. m puts x right, y up and z out of the wall."""
    def q(x0, y0, x1, y1, z, c):
        B.add([m @ V(x0, y0, z), m @ V(x1, y0, z), m @ V(x1, y1, z), m @ V(x0, y1, z)], [(0, 1, 2, 3)], c)

    def shape(pts, z, c):
        B.add([m @ V(x, y, z) for x, y in pts], [tuple(range(len(pts)))], c)
    disc = lambda x, y, r, n=18: [(x + math.cos(TAU * i / n) * r, y + math.sin(TAU * i / n) * r) for i in range(n)]
    B.box((0, 0, .012), (w + .12, h + .12, .03), 'char', m=m)
    back, one, two, pen = rng.choice([('cream', 'busblue', 'red', 'ink'), ('busblue', 'cream', 'ochre', 'paper'), ('paper', 'red', 'slate', 'ink'), ('ochre', 'ink', 'cream', 'ink'), ('slate', 'cream', 'red', 'paper'), ('red', 'cream', 'ink', 'paper')])
    q(-w / 2, -h / 2, w / 2, h / 2, .030, back)
    kind = rng.randrange(4) if word is None else 4
    if kind == 0:                                           # flats for sale: a sun behind towers
        shape(disc(w * .16, h * .16, h * .22), .033, two)
        x = -w * .44
        while x < w * .40:
            b, t = rng.uniform(.10, .18) * w, rng.uniform(-.08, .30) * h
            q(x, -h * .30, x + b, t, .036, one)
            for k in range(3):
                q(x + b * .25, t - h * (.07 + .09 * k), x + b * .75, t - h * (.04 + .09 * k), .038, back)
            x += b * 1.12
    elif kind == 1:                                         # a face that is doing better than you
        shape(disc(0, h * .14, h * .17), .033, 'skin2')
        shape([(-h * .36, -h * .30), (h * .36, -h * .30), (h * .25, -h * .06), (h * .08, -h * .01), (-h * .08, -h * .01), (-h * .25, -h * .06)], .036, one)
        shape([(-h * .18, h * .14), (h * .18, h * .14), (h * .17, h * .28), (0, h * .36), (-h * .17, h * .28)], .038, 'ink')
    elif kind == 2:                                         # an arrow going up
        shape([(-w * .42, -h * .28), (-w * .30, -h * .28), (w * .22, h * .14), (w * .15, h * .23)], .033, one)
        shape([(w * .04, h * .33), (w * .28, -h * .01), (w * .40, h * .40)], .036, two)
    elif kind == 3:                                         # a bowl of noodles, steaming
        shape([(-h * .34, h * .02), (-h * .20, -h * .27), (h * .20, -h * .27), (h * .34, h * .02)], .033, one)
        for x in (-.15, 0, .15):
            q(x * h - .02, h * .09, x * h + .02, h * (.36 - abs(x)), .036, two)
    else:
        B.merge(text(word, h * .62, .003, pen, m @ Matrix.Translation((0, h * .08, .034)), bold=.012))
    for i in range(2):                                      # small print
        q(-w * .42, -h * (.38 + .06 * i), w * (.42 - .3 * i * rng.random()), -h * (.355 + .06 * i), .036, pen)


def louvre():
    """Lies on top of the station ceiling, where nobody sees it: the sun comes past it in slanting bands."""
    B = MB()
    h = 6.0
    B.prism([(-13, -h - 3.2), (9, -h + 2.2), (9, -h + 8.6), (-13, -h + 3.2)], 4.05, 4.15, 'ink')
    return reg(B, 'louvre', None)


louvre()


def platform():
    L = 12.0
    h = L / 2
    B = MB()
    B.quad((-4.7, -h, 0), (6.6, -h, 0), (6.6, h, 0), (-4.7, h, 0), 'tile')
    for i in range(10):
        y = -h + i * 1.2
        B.bbox((-4.7, y - .012, 0), (6.6, y + .012, .005), 'fog')
    for x in (-2.4, -1.2, 0, 1.2, 2.4, 3.6, 4.8):
        B.bbox((x - .010, -h, 0), (x + .010, h, .005), 'fog')
    B.bbox((-4.1, -h, 0), (-3.75, h, .010), 'tactile')
    B.bbox((-4.7, -h, -.02), (-4.52, h, .014), 'paper')
    B.bbox((-4.85, -h, -.32), (-4.7, h, .0), 'concrete')
    B.quad((-9.5, -h, -1.2), (-4.85, -h, -1.2), (-4.85, h, -1.2), (-9.5, h, -1.2), 'char')
    B.bbox((-4.95, -h, -1.2), (-4.85, h, -.1), 'ink')
    for x in (-7.9, -6.45):
        B.bbox((x - .04, -h, -1.12), (x + .04, h, -1.0), 'fog')
    for i in range(16):
        B.bbox((-8.4, -h + i * .75, -1.2), (-5.95, -h + i * .75 + .24, -1.12), 'slate')
    # far wall over the tracks
    B.bbox((-9.7, -h, -1.2), (-9.5, h, 3.7), 'concrete')
    for z in (.6, 2.4):
        B.bbox((-9.5, -h, z), (-9.42, h, z + .06), 'char')
    for y in (-3, 3):
        B.bbox((-9.5, y - 1.9, .9), (-9.40, y + 1.9, 2.2), 'char')
        B.bbox((-9.42, y - 1.8, 1.0), (-9.36, y + 1.8, 2.1), 'screen')
        B.merge(text('996 是福报' if y < 0 else '再快一点', .62, .02, 'ink', Matrix.Translation((-9.35, y, 1.55)) @ FACE_RIGHT))
    # near wall
    B.bbox((6.6, -h, 0), (6.8, h, 3.7), 'pale')
    for i in range(10):
        y = -h + i * 1.2
        B.bbox((6.58, y - .01, 0), (6.6, y + .01, 3.0), 'steel')
    for z in (.12, 1.05, 2.0, 2.95):
        B.bbox((6.58, -h, z), (6.61, h, z + .02), 'steel')
    B.bbox((6.55, -h, 2.42), (6.62, h, 2.72), 'busblue')
    for y, t in ((-3.6, '天  通  苑'), (3.6, '→ 上 班')):
        B.merge(text(t, .27, .006, 'paper', Matrix.Translation((6.545, y, 2.57)) @ FACE_STREET))
    for y in (-3.6, 3.6):
        B.bbox((6.50, y - 1.25, .95), (6.6, y + 1.25, 2.25), 'char')
        B.bbox((6.47, y - 1.15, 1.05), (6.51, y + 1.15, 2.15), 'screen')
    B.merge(text('加油', .80, .010, 'ink', Matrix.Translation((6.465, -3.6, 1.6)) @ FACE_STREET))
    B.merge(text('别迟到', .66, .010, 'ink', Matrix.Translation((6.465, 3.6, 1.6)) @ FACE_STREET))
    prng = random.Random(4)
    poster(B, Matrix.Translation((6.60, 0, 1.62)) @ FACE_STREET, 1.5, 1.05, prng)
    B.rbox((6.15, 0, .42), (.5, 2.2, .07), 'wood', .02)
    for y in (-.8, .8):
        B.bbox((5.95, y - .04, 0), (6.35, y + .04, .40), 'char')
    # ceiling
    B.bbox((-9.7, -h, 3.7), (6.8, h, 3.95), 'slate')
    for x in (-3.1, 3.1):
        B.bbox((x - .16, -h, 3.50), (x + .16, h, 3.56), 'lamp')
        B.bbox((x - .20, -h, 3.56), (x + .20, h, 3.72), 'char')
    B.cyl((.6, -h, 3.45), (.6, h, 3.45), .22, .22, 9, 'steel')
    B.cyl((-.2, -h, 3.55), (-.2, h, 3.55), .10, .10, 7, 'fog')
    for y in (-3, 1, 5):
        B.bbox((-4.7, y - .10, 3.42), (6.6, y + .10, 3.7), 'steel')
    return reg(B, 'platform', 40)


platform()


def hang_sign(name, label, arrow):
    B = MB()
    for x in (-1.0, 1.0):
        B.bbox((x - .02, -.02, .55), (x + .02, .02, 1.25), 'char')
    B.rbox((0, 0, .28), (3.0, .16, .58), 'ink', .03)
    B.bbox((-1.38, -.085, .06), (-.80, -.080, .50), 'lamp')
    B.merge(text(arrow, .40, .004, 'ink', Matrix.Translation((-1.09, -.09, .28)) @ FACE_BACK))
    B.merge(text(label, .33, .004, 'lamp', Matrix.Translation((.34, -.085, .28)) @ FACE_BACK))
    return reg(B, name, None)


hang_sign('sign_exit', '出口 A', '↑')
hang_sign('sign_line', '5 号线', '←')


def pillar():
    B = MB()
    B.cyl((0, 0, 0), (0, 0, 3.7), .42, .42, 24, 'pale')
    B.cyl((0, 0, 0), (0, 0, .22), .46, .46, 24, 'char')
    B.cyl((0, 0, 1.45), (0, 0, 2.0), .43, .43, 24, 'busblue')
    B.cyl((0, 0, 3.4), (0, 0, 3.7), .50, .56, 24, 'steel')
    return reg(B, 'pillar')


pillar()


def traincar():
    """Outside of a metro car, for the one leaving without you."""
    L, W, H = 19.0, 1.4, 2.7
    B = MB()
    h = L / 2
    prof = [(-W, .0), (W, .0), (W + .03, .9), (W, 2.05), (W - .28, 2.55), (.6, H), (-.6, H), (-W + .28, 2.55), (-W, 2.05), (-W - .03, .9)]
    B.prism(prof, -h, h, 'fog', axis='y')
    for s in (1, -1):
        for z in (.18, .30, .42, .54, .66):
            B.bbox((min(s * W, s * (W + .045)), -h + .1, z), (max(s * W, s * (W + .045)), h - .1, z + .025), 'steel')
        B.bbox((min(s * W, s * (W + .05)), -h, 1.92), (max(s * W, s * (W + .05)), h, 2.04), 'busblue')
        for i in range(4):
            y = -7.1 + i * 4.75
            B.bbox((min(s * W, s * (W + .055)), y - .78, .02), (max(s * W, s * (W + .055)), y + .78, 1.92), 'char')
            for d in (-.37, .37):
                B.bbox((min(s * W, s * (W + .075)), y + d - .34, .06), (max(s * W, s * (W + .075)), y + d + .34, 1.88), 'pale')
                B.bbox((min(s * W, s * (W + .090)), y + d - .23, .95), (max(s * W, s * (W + .090)), y + d + .23, 1.72), 'glasslit')
                B.rbox((s * (W + .085), y + d + .02, 1.18), (.03, .26, .34), 'coat1', .01)
                B.ellipsoid((s * (W + .085), y + d + .02, 1.46), (.02, .085, .11), 'skin2', 7, 5)
        for i in range(5):
            y = -9.3 + i * 4.68 if 0 < i < 4 else (-8.65 if i == 0 else 8.75)
            w = 1.15 if 0 < i < 4 else .5
            B.bbox((min(s * W, s * (W + .055)), y - w - .06, .90), (max(s * W, s * (W + .055)), y + w + .06, 1.76), 'char')
            B.bbox((min(s * W, s * (W + .075)), y - w, .96), (max(s * W, s * (W + .075)), y + w, 1.70), 'glasslit')
            rng = random.Random(i + 9)
            for k in range(int(w * 4)):
                yy = y - w + .2 + k * .5
                B.rbox((s * (W + .075), yy, 1.12), (.03, .34, .32), rng.choice(['coat1', 'coat2', 'coat4', 'slate', 'black']), .01)
                B.ellipsoid((s * (W + .075), yy, 1.40), (.02, .085, .11), rng.choice(['skin2', 'hair', 'hair']), 7, 5)
    for i in range(24):
        B.bbox((-.7, -h + .5 + i * .78, H - .01), (.7, -h + .56 + i * .78, H + .03), 'steel')
    for y in (-5, 5):
        B.rbox((0, y, H + .12), (1.5, 2.4, .24), 'steel', .05)
    B.bbox((-1.2, -h, -.45), (1.2, h, .0), 'ink')
    return reg(B, 'traincar', 34)


traincar()


def gate():
    """Fare gate for one lane. The flaps are shut and you have no time to find your card: jump."""
    B = MB()
    for s in (1, -1):
        x = s * 1.02
        B.rbox((x, 0, .50), (.24, 1.7, 1.0), 'pale', .05)
        B.bbox((x - .13, -.84, .96), (x + .13, .84, 1.02), 'char')
        B.rbox((x, -.66, 1.05), (.19, .28, .06), 'ink', .02)
        B.bbox((x - .06, -.72, 1.085), (x + .06, -.60, 1.092), 'screen')
        B.bbox((x - .08, -.862, .55), (x + .08, -.850, .72), 'red')
        B.loft([[V(x - s * .12, y, z) for y, z in ((-.22, .28), (.22, .28), (.22, .92), (-.22, .92))][::int(s)], [V(x - s * .88, y, z) for y, z in ((-.05, .42), (.05, .42), (.05, .86), (-.05, .86))][::int(s)]], 'tactile')
    return reg(B, 'gate', 38)


gate()


def stairs():
    """One flight, dropping 4.8 m over 10 m in the direction of travel. Spun round, it climbs."""
    n, run, drop, W = 26, 10.0, 4.8, 4.2
    rng = random.Random(12)
    B = MB()
    for i in range(n):
        y0, y1 = run * i / n, run * (i + 1) / n
        z = -drop * i / n
        B.bbox((-W, y0, z - drop / n - .3), (W, y1, z), 'tile')
        B.bbox((-W, y1 - .05, z - .001), (W, y1 + .012, z + .006), 'char')
        B.bbox((-W, y0, z - .002), (W, y0 + .035, z + .004), 'paper')
    for s in (1, -1):
        x = s * W
        a, b = min(x, x + s * .3), max(x, x + s * .3)
        B.prism([(-.6, -1.0), (run + .6, -drop - 1.0), (run + .6, -drop + 3.7), (-.6, 3.7)], a, b, 'pale', axis='x')
        for k in range(6):
            t = (k + .5) / 6
            y, z = run * t, -drop * t
            m = Matrix.Translation((x - s * .002, y, z + 1.85)) @ (FACE_STREET if s > 0 else FACE_RIGHT)
            poster(B, m, 1.15, 1.35, rng, {1: '快', 4: '忍'}.get(k) if s > 0 else {0: '早', 3: '冲'}.get(k))
        for dx in ((W - .14) * s, 1.05 * s):
            B.cyl((dx, 0, .92), (dx, run, -drop + .92), .028, .028, 6, 'paper')
            for k in range(6):
                t = k / 5
                B.cyl((dx, run * t, -drop * t - .1), (dx, run * t, -drop * t + .92), .018, .018, 5, 'steel')
    B.prism([(-.6, 3.7), (run + .6, -drop + 3.7), (run + .6, -drop + 4.0), (-.6, 4.0)], -W - .3, W + .3, 'slate', axis='x')
    sl = -math.degrees(math.atan2(drop, run))
    B.box((0, run / 2, -drop / 2 + 3.64), (.5, run, .05), 'lamp', r=(sl, 0, 0))
    return reg(B, 'stairs', None)


stairs()


# ---------------------------------------------------------------------------
# Obstacles
# ---------------------------------------------------------------------------
def suitcases():
    B = MB()
    B.rbox((-.30, 0, .36), (.50, .34, .62), 'char', .06)
    B.rbox((.34, .05, .30), (.44, .32, .50), 'busblue', .06)
    for x in (-.42, -.18, .22, .46):
        B.cyl((x - .03, -.08, .04), (x + .03, -.08, .04), .04, .04, 7, 'ink')
    for i in range(4):
        B.bbox((-.50 + i * .13, -.178, .14), (-.47 + i * .13, -.168, .60), 'slate')
    B.tube([(-.42, .08, .66), (-.42, .08, .88), (-.18, .08, .88), (-.18, .08, .66)], .014, 5, 'fog')
    B.rbox((.02, -.10, .82 - .1), (.50, .24, .20), 'brick', .05, r=(0, 0, 14))
    return reg(B, 'suitcases')


suitcases()


def wetfloor():
    B = MB()
    for s in (1, -1):
        B.prism([(-.30, 0), (.30, 0), (.20, .80), (-.20, .80)], -.012, .012, 'tactile', axis='y', m=Matrix.Translation((0, s * .17, 0)) @ rot(s * 12, 0, 0))
    B.merge(text('小心', .22, .004, 'ink', Matrix.Translation((0, -.125, .50)) @ rot(78, 0, 0)))
    B.merge(text('地滑', .22, .004, 'ink', Matrix.Translation((0, -.175, .25)) @ rot(78, 0, 0)))
    B.rbox((.62, .1, .20), (.36, .36, .38), 'steel', .05)
    B.tube([(.62, .1, .3), (.45, .22, 1.02)], .018, 5, 'wood')
    B.rbox((-.55, .1, .20), (.36, .36, .38), 'steel', .05)
    return reg(B, 'wetfloor', None)


wetfloor()


def belt():
    """Queue barrier. Jump."""
    B = MB()
    for x in (-.92, .92):
        B.cyl((x, 0, 0), (x, 0, .04), .19, .17, 12, 'char')
        B.cyl((x, 0, .04), (x, 0, .94), .034, .034, 8, 'fog')
        B.cyl((x, 0, .84), (x, 0, .96), .046, .046, 8, 'ink')
    for z in (.87, .50):
        B.loft([[V(x, -.004, z - .035 - .05 * (1 - (x / .92) ** 2)), V(x, .004, z - .035 - .05 * (1 - (x / .92) ** 2)), V(x, .004, z + .035 - .05 * (1 - (x / .92) ** 2)), V(x, -.004, z + .035 - .05 * (1 - (x / .92) ** 2))] for x in [-.92 + 1.84 * i / 6 for i in range(7)]], 'busblue')
    return reg(B, 'belt', 50)


belt()


def lowsign():
    """Works hoarding hung from the ceiling, far too low. Slide."""
    B = MB()
    for x in (-.8, .8):
        B.bbox((x - .015, -.015, 1.95), (x + .015, .015, 3.6), 'ink')
    B.rbox((0, 0, 1.58), (2.0, .10, .76), 'tactile', .03)
    for i in range(9):
        B.box((-.92 + i * .23, -.055, 1.27), (.10, .012, .14), 'ink', r=(0, 24, 0))
    B.merge(text('施工中', .42, .006, 'ink', Matrix.Translation((0, -.055, 1.64)) @ FACE_BACK))
    return reg(B, 'lowsign', None)


lowsign()


def vending():
    B = MB()
    B.rbox((0, 0, .98), (1.15, .85, 1.96), 'busblue', .05)
    B.bbox((-.48, -.44, .62), (.22, -.42, 1.78), 'screen')
    for z in (.70, .98, 1.26, 1.54):
        B.bbox((-.48, -.46, z - .03), (.22, -.42, z), 'char')
        for i in range(5):
            B.cyl((-.40 + i * .135, -.455, z), (-.40 + i * .135, -.455, z + .18), .040, .036, 6, ('red', 'leaf', 'slate', 'wood', 'steel')[(i + int(z * 10)) % 5])
    B.bbox((.30, -.445, .9), (.50, -.42, 1.4), 'ink')
    B.bbox((-.45, -.445, .22), (.2, -.42, .42), 'ink')
    return reg(B, 'vending')


vending()


def ledge():
    """Stooped-over luggage rack / folded trolley pile."""
    B = MB()
    B.rbox((0, 0, .55), (1.1, 1.5, .10), 'steel', .03)
    for x in (-.48, .48):
        for y in (-.62, .62):
            B.cyl((x, y, .06), (x, y, .52), .02, .02, 5, 'fog')
            B.cyl((x - .02, y, .06), (x + .02, y, .06), .06, .06, 8, 'ink')
    rng = random.Random(3)
    for x, y, z, w, d, h in ((-.2, -.3, .60, .6, .7, .45), (.28, .35, .60, .5, .6, .60), (-.25, .4, .60, .45, .5, .36), (-.05, -.15, 1.05, .55, .6, .34), (.1, .25, 1.18, .45, .5, .30)):
        B.rbox((x, y, z + h / 2), (w, d, h), rng.choice(['wood', 'brick', 'char', 'slate', 'rust']), .04, r=(0, 0, rng.uniform(-8, 8)))
    B.tube([(-.5, -.75, .55), (-.5, -.82, 1.05), (.5, -.82, 1.05), (.5, -.75, .55)], .02, 5, 'fog')
    return reg(B, 'trolley')


ledge()

def bulkhead():
    """Closes off the hall either side of a stairway."""
    B = MB()
    for x0, x1 in ((-9.7, -4.2), (4.2, 6.8)):
        B.bbox((x0, 0, -1.2), (x1, .2, 3.9), 'pale')
        for z in (1.05, 2.0, 2.95):
            B.bbox((x0, -.02, z), (x1, .0, z + .02), 'steel')
        B.bbox((x0, -.03, 0), (x1, 0, .16), 'char')
    B.bbox((-4.4, -.12, 2.78), (4.4, .1, 3.7), 'ink')
    B.merge(text('5 号线  往 上班 方向', .50, .012, 'lamp', Matrix.Translation((0, -.125, 3.24)) @ FACE_BACK, bold=0))
    B.bbox((-4.2, -.13, 2.80), (4.2, -.12, 2.86), 'tactile')
    B.bbox((5.0, -.05, .9), (6.4, -.0, 2.3), 'screen')
    B.merge(text('快', .9, .01, 'ink', Matrix.Translation((5.7, -.055, 1.6)) @ FACE_BACK))
    return reg(B, 'bulkhead', None)


bulkhead()


def carpet():
    """Somebody is moving house by metro. The roll spans the whole carriage at chin height: slide."""
    B = MB()
    n = 14
    for k, (r, c) in enumerate(((.200, 'brick'), (.150, 'cream'), (.100, 'brick'), (.05, 'cream'))):
        B.cyl((-2.30 - k * .006, 0, 1.40), (2.30 + k * .006, 0, 1.40), r, r, n, c)
    for x in (-1.9, -.65, .65, 1.9):
        B.cyl((x - .03, 0, 1.40), (x + .03, 0, 1.40), .208, .208, n, 'ochre')
    for i in range(9):
        x = -1.75 + i * .44
        B.box((x, -.17, 1.33), (.16, .06, .10), 'rust', r=(38, 0, 0))
    return reg(B, 'carpet', 40)


carpet()

for o, t in KIT:
    print('%-12s %6d tris' % (o.name, t))
export('transit.glb', [o for o, _ in KIT])

out = arg('preview')
if out:
    D = {o.name: o for o, _ in KIT}
    def only(names):
        for o, _ in KIT:
            o.hide_render = o.name not in names
    only(['car'])
    preview(os.path.join(out, 'tr_car.png'), (0, -4.6, 1.5), (0, 3, 1.25), lens=17, res=(900, 560))
    only(['busin'])
    preview(os.path.join(out, 'tr_bus.png'), (0, -4.6, 1.5), (0, 3, 1.25), lens=17, res=(900, 560))
    only(['platform', 'pillar', 'sign_exit', 'traincar'])
    D['pillar'].location = (3.7, 2, 0)
    D['sign_exit'].location = (0, 3, 2.3)
    D['traincar'].location = (-6.6, 2, 0)
    preview(os.path.join(out, 'tr_platform.png'), (0, -7.5, 1.9), (-.4, 3, 1.35), lens=17, res=(1000, 560))
    x = 0
    names = ['gate', 'suitcases', 'wetfloor', 'belt', 'lowsign', 'vending', 'trolley', 'carpet']
    only(names)
    for n in names:
        D[n].location = (x, 0, 0)
        x += 2.9
    preview(os.path.join(out, 'tr_obstacles.png'), (x / 2 - 1.4, -15, 3.4), (x / 2 - 1.4, 0, 1.1), lens=28, res=(1500, 460))
    only(['stairs', 'bulkhead'])
    preview(os.path.join(out, 'tr_stairs.png'), (0, -6, 2.6), (0, 6, -2), lens=20, res=(800, 560))
