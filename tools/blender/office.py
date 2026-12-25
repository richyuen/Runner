"""Office kit: an open-plan floor with no visible end."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from kit import *

reset()
KIT = []


def reg(mb, name, smooth=38):
    ob = mb.obj(name, smooth)
    KIT.append((ob, mb.tris))
    return ob


def floor():
    L = 12.0
    h = L / 2
    B = MB()
    B.quad((-11, -h, 0), (11, -h, 0), (11, h, 0), (-11, h, 0), 'steel')
    for i in range(6):
        for j in range(11):
            if (i + j) % 2:
                x, y = -11 + j * 2, -h + i * 2
                B.bbox((x + .01, y + .01, 0), (x + 1.99, y + 1.99, .004), 'slate')
    for x in (-3.05, 3.05):
        B.bbox((x - .05, -h, 0), (x + .05, h, .008), 'pale')
    # ceiling grid
    B.bbox((-11, -h, 3.0), (11, h, 3.2), 'fog')
    for i in range(11):
        x = -10 + i * 2
        B.bbox((x - .02, -h, 2.985), (x + .02, h, 3.0), 'steel')
    for i in range(7):
        y = -h + i * 2
        B.bbox((-11, y - .02, 2.985), (11, y + .02, 3.0), 'steel')
    for x in (-8, -4, 0, 4, 8):
        for y in (-4, 0, 4):
            B.bbox((x - .28, y - .95, 2.955), (x + .28, y + .95, 2.992), 'lamp')
            for d in (-.30, .30):
                B.bbox((x + d - .02, y - .97, 2.94), (x + d + .02, y + .97, 3.0), 'char')
    for x, y in ((-2, -2), (2, 2), (6, -2), (-6, 2)):
        for k in range(4):
            B.bbox((x - .35, y - .33 + k * .18, 2.965), (x + .35, y - .26 + k * .18, 2.99), 'ink')
    return reg(B, 'off_floor', None)


floor()


def pod(name, seed):
    """Two desks facing each other across a partition; sits either side of the aisle."""
    rng = random.Random(seed)
    B = MB()
    B.bbox((-1.75, -.035, 0), (1.75, .035, 1.28), 'denim')
    B.bbox((-1.75, -.045, 1.26), (1.75, .045, 1.31), 'fog')
    B.bbox((-1.80, -1.65, 0), (-1.74, 1.65, 1.28), 'busblue')
    B.bbox((-1.81, -1.65, 1.26), (-1.73, 1.65, 1.31), 'fog')
    for s in (1, -1):
        B.bbox((-1.72, min(s * .05, s * .82), .70), (1.72, max(s * .05, s * .82), .74), 'pale')
        for x in (-1.6, 1.6):
            B.bbox((x - .025, min(s * .12, s * .78), 0), (x + .025, max(s * .12, s * .78), .70), 'steel')
        for x in (-.95, .75):
            m = Matrix.Translation((x + rng.uniform(-.1, .1), s * .34, .74)) @ rot(0, 0, (180 if s < 0 else 0) + rng.uniform(-14, 14))
            B.box((0, 0, .02), (.24, .16, .02), 'char', m=m)
            B.box((0, -.02, .15), (.04, .03, .24), 'char', m=m)
            B.rbox((0, 0, .36), (.56, .035, .34), 'ink', .012, m=m)
            B.box((0, .020, .365), (.52, .006, .30), 'screen', m=m)
            B.box((0, .26, .012), (.42, .14, .02), 'coat5', m=m)
            for _ in range(rng.randint(1, 3)):
                h = rng.uniform(.03, .16)
                B.box((x + rng.uniform(-.55, .55), s * rng.uniform(.2, .7), .74 + h / 2), (.22, .30, h), 'paper', r=(0, 0, rng.uniform(-30, 30)))
            if rng.random() < .8:
                B.cyl((x + .42, s * .6, .74), (x + .42, s * .6, .84), .035, .042, 8, rng.choice(['cream', 'red', 'busblue']))
        for _ in range(4):
            B.box((rng.uniform(-1.4, 1.4), s * .045, rng.uniform(.95, 1.2)), (.10, .012, .10), rng.choice(['cream', 'paper', 'tactile']), r=(0, rng.uniform(-10, 10), 0))
    for x, y in ((-.95, 1.15), (.8, -1.2), (.7, 1.22)):
        chair_geo(B, xf((x + rng.uniform(-.15, .15), y, 0), (0, 0, rng.uniform(-50, 50) + (180 if y > 0 else 0))))
    return reg(B, name)


def chair_geo(B, m, col='char'):
    B.rbox((0, 0, .48), (.48, .46, .09), col, .03, m=m)
    B.rbox((0, -.23, .84), (.44, .07, .52), col, .03, r=(8, 0, 0), m=m)
    B.cyl((0, 0, .12), (0, 0, .45), .03, .03, 6, 'fog', m=m)
    for i in range(5):
        a = TAU * i / 5
        p = V(math.cos(a) * .29, math.sin(a) * .29, .07)
        B.cyl((0, 0, .13), p, .022, .018, 5, 'steel', m=m)
        B.cyl(p + V(-.018, 0, -.03), p + V(.018, 0, -.03), .04, .04, 7, 'ink', m=m)
    for s in (1, -1):
        B.tube([(s * .24, -.10, .48), (s * .28, -.08, .68), (s * .27, .14, .69)], .016, 5, 'ink', m=m)


pod('pod_a', 2)
pod('pod_b', 7)


def chair():
    B = MB()
    chair_geo(B, xf(), 'slate')
    B.rbox((0, .02, .62), (.34, .30, .18), 'wood', .03, r=(0, 0, 9))
    return reg(B, 'chair')


chair()


def windows():
    """Left-hand glazing with half-drawn blinds; the morning gets in between the slats."""
    L = 12.0
    h = L / 2
    B = MB()
    B.bbox((-11.2, -h, 0), (-11, h, .75), 'pale')
    B.bbox((-11.2, -h, 2.75), (-11, h, 3.2), 'pale')
    for i in range(5):
        y = -h + i * 3
        B.bbox((-11.2, y - .10, .75), (-10.96, y + .10, 2.75), 'fog')
    rng = random.Random(4)
    for i in range(4):
        y0, y1 = -h + i * 3 + .14, -h + (i + 1) * 3 - .14
        n = rng.randint(4, 13)
        for k in range(n):
            B.bbox((-10.98, y0, 2.70 - k * .145), (-10.90, y1, 2.715 - k * .145), 'cream')
    return reg(B, 'off_window', None)


windows()


def shade():
    """Never seen: it stands in the windows, blinds and all, and cuts the low sun into clean panes on the carpet."""
    B = MB()
    B.bbox((-11.4, -6, -.5), (-11.2, 6, .80), 'ink')
    B.bbox((-11.4, -6, 1.66), (-11.2, 6, 1.76), 'ink')
    B.bbox((-11.4, -6, 2.60), (-11.2, 6, 9), 'ink')
    for y0, y1 in ((-6.0, -5.35), (-3.62, -3.38), (-1.70, -1.05), (.62, .86), (2.55, 3.20), (4.84, 5.08)):
        B.bbox((-11.4, y0, .80), (-11.2, y1, 2.60), 'ink')
    return reg(B, 'off_shade', None)


shade()


def backwall():
    L = 12.0
    h = L / 2
    B = MB()
    B.bbox((11, -h, 0), (11.2, h, 3.2), 'pale')
    B.bbox((10.94, -4.6, .9), (11.0, -1.4, 2.3), 'paper')
    B.bbox((10.92, -4.7, .84), (10.98, -1.3, .92), 'steel')
    B.tube([(10.93, -4.3, 1.2), (10.93, -3.6, 1.5), (10.93, -3.1, 1.3), (10.93, -2.2, 2.0), (10.93, -1.8, 1.95)], .02, 4, 'red')
    B.merge(text('KPI', .42, .006, 'ink', Matrix.Translation((10.93, -3.9, 2.0)) @ FACE_STREET))
    for i in range(4):
        B.rbox((10.7, 1.2 + i * .78, .68), (.55, .74, 1.34), 'busblue', .02)
        for z in (.35, .78, 1.2):
            B.bbox((10.40, 1.0 + i * .78, z), (10.43, 1.4 + i * .78, z + .03), 'cream')
    B.cyl((10.98, 0, 2.45), (10.92, 0, 2.45), .30, .30, 18, 'ink')
    B.cyl((10.92, 0, 2.45), (10.905, 0, 2.45), .265, .265, 18, 'paper')
    B.box((10.90, .05, 2.52), (.01, .02, .20), 'ink', r=(35, 0, 0))
    B.box((10.90, -.02, 2.56), (.01, .016, .26), 'ink')
    return reg(B, 'off_wall', None)


backwall()


def column():
    B = MB()
    B.rbox((0, 0, 1.5), (.75, .75, 3.0), 'pale', .06)
    B.bbox((-.40, -.40, 0), (.40, .40, .16), 'char')
    B.bbox((-.25, -.385, 1.35), (.25, -.375, 2.0), 'paper')
    B.merge(text('拼', .42, .004, 'red', Matrix.Translation((0, -.387, 1.68)) @ FACE_BACK))
    return reg(B, 'column')


column()


# -- obstacles --------------------------------------------------------------------
def copier():
    B = MB()
    B.rbox((0, 0, .55), (1.1, .75, 1.06), 'pale', .05)
    B.rbox((-.04, 0, 1.14), (1.0, .72, .14), 'slate', .03)
    B.box((-.04, .06, 1.28), (.96, .62, .05), 'char', r=(24, 0, 0))
    B.rbox((.42, -.30, 1.24), (.26, .20, .10), 'ink', .02)
    B.box((.42, -.32, 1.298), (.18, .11, .008), 'screen')
    for z in (.30, .55, .80):
        B.bbox((-.45, -.385, z), (.45, -.375, z + .02), 'char')
        B.bbox((-.12, -.40, z - .09), (.12, -.375, z - .06), 'steel')
    B.rbox((-.66, 0, .72), (.30, .52, .05), 'fog', .01)
    for i in range(5):
        B.box((-.66, 0, .75 + i * .012), (.24, .34, .008), 'paper', r=(0, 0, i * 7 - 12))
    return reg(B, 'copier')


copier()


def cooler():
    B = MB()
    B.rbox((0, 0, .52), (.44, .42, 1.02), 'pale', .04)
    B.bbox((-.17, -.225, .60), (.17, -.205, .86), 'char')
    for x, c in ((-.08, 'busblue'), (.08, 'red')):
        B.bbox((x - .025, -.25, .74), (x + .025, -.21, .80), c)
    B.loft([oval((0, 0, z), r, r, 14, 2) for z, r in ((1.03, .07), (1.10, .155), (1.18, .165), (1.26, .155), (1.34, .165), (1.46, .155), (1.52, .09))], 'glasslit')
    B.rbox((.52, .05, .38), (.42, .42, .74), 'leaf', .05)
    B.ellipsoid((.52, .05, .92), (.36, .34, .34), 'leaf', 8, 5)
    for i in range(7):
        a = TAU * i / 7
        B.add([(.52, .05, .8), (.52 + math.cos(a) * .22, .05 + math.sin(a) * .22, 1.25), (.52 + math.cos(a) * .44, .05 + math.sin(a) * .44, 1.32), (.52 + math.cos(a + .3) * .28, .05 + math.sin(a + .3) * .28, 1.1)], [(0, 1, 2, 3), (3, 2, 1, 0)], 'leaf')
    return reg(B, 'cooler')


cooler()


def banner():
    """The slogan. Everyone knows the slogan. Slide."""
    B = MB()
    W = 3.05
    for x in (-2.9, 0, 2.9):
        B.bbox((x - .008, -.008, 1.9), (x + .008, .008, 3.0), 'ink')
    n = 12
    rings = []
    for i in range(n + 1):
        t = i / n
        x = -W + 2 * W * t
        sag = .05 * math.sin(math.pi * ((t * 2) % 1.0))
        y0, y1 = .03 * math.sin(i * 1.7), .02 * math.sin(i * 1.1)
        rings.append([V(x, y0 - .01, 1.24 - sag), V(x, y0 + .01, 1.24 - sag), V(x, y1 + .01, 1.95 - sag), V(x, y1 - .01, 1.95 - sag)])
    B.loft(rings, 'red')
    B.merge(text('今天不努力工作 明天努力找工作', .43, .004, 'cream', Matrix.Translation((0, -.05, 1.58)) @ FACE_BACK, bold=0))
    return reg(B, 'banner', 50)


banner()


def files():
    """Archive boxes and a bin. Jump."""
    rng = random.Random(8)
    B = MB()
    for x, y, z in ((-.62, 0, 0), (-.18, .05, 0), (.28, -.04, 0), (-.40, 0, .30), (.08, .03, .30)):
        r = (0, 0, rng.uniform(-9, 9))
        B.box((x, y, z + .15), (.40, .36, .28), 'wood', r=r)
        B.box((x, y, z + .275), (.43, .39, .06), 'cream', r=r)
        B.box((x, y - .185, z + .16), (.14, .012, .08), 'paper', r=r)
    B.cyl((.80, 0, 0), (.80, 0, .52), .17, .21, 10, 'steel')
    for i in range(4):
        B.box((.80 + rng.uniform(-.08, .08), rng.uniform(-.08, .08), .52 + i * .035), (.20, .26, .02), 'paper', r=(rng.uniform(-30, 30), rng.uniform(-30, 30), rng.uniform(0, 90)))
    return reg(B, 'files')


files()


def desk():
    """A stray hot-desk with a laptop on it. Jump."""
    B = MB()
    B.rbox((0, 0, .72), (1.9, .75, .05), 'cream', .015)
    for x in (-.86, .86):
        B.bbox((x - .03, -.32, 0), (x + .03, -.26, .70), 'char')
        B.bbox((x - .03, .26, 0), (x + .03, .32, .70), 'char')
        B.bbox((x - .02, -.3, .08), (x + .02, .3, .12), 'char')
    B.bbox((-.86, .28, .28), (.86, .31, .66), 'steel')
    B.box((-.3, 0, .757), (.36, .25, .018), 'fog')
    B.box((-.3, .16, .88), (.36, .015, .25), 'ink', r=(-14, 0, 0))
    B.box((-.3, .150, .88), (.33, .004, .22), 'screen', r=(-14, 0, 0))
    B.cyl((.32, -.05, .745), (.32, -.05, .86), .036, .044, 8, 'red')
    B.box((.62, .05, .765), (.24, .32, .035), 'paper', r=(0, 0, 14))
    return reg(B, 'desk')


desk()


def partition():
    B = MB()
    B.rbox((0, 0, .85), (1.9, .09, 1.62), 'denim', .03)
    B.bbox((-.96, -.05, 1.64), (.96, .05, 1.70), 'fog')
    for x in (-.78, .78):
        B.bbox((x - .04, -.32, 0), (x + .04, .32, .06), 'fog')
    rng = random.Random(3)
    for _ in range(9):
        B.box((rng.uniform(-.75, .75), -.052, rng.uniform(.7, 1.5)), (.17, .012, .20), rng.choice(['paper', 'cream', 'paper', 'tactile']), r=(0, rng.uniform(-12, 12), 0))
    return reg(B, 'partition', None)


partition()


def printer_paper():
    B = MB()
    B.add([(-.105, -.148, 0), (.105, -.148, .012), (.105, .148, 0), (-.105, .148, .02)], [(0, 1, 2, 3), (3, 2, 1, 0)], 'paper')
    return reg(B, 'sheet', None)


printer_paper()

for o, t in KIT:
    print('%-12s %6d tris' % (o.name, t))
export('office.glb', [o for o, _ in KIT + lod(KIT, {'pod_a': .3, 'pod_b': .3})])

out = arg('preview')
if out:
    D = {o.name: o for o, _ in KIT}
    def only(names):
        for o, _ in KIT:
            o.hide_render = o.name not in names
    only(['off_floor', 'pod_a', 'pod_b', 'off_window', 'off_wall', 'column'])
    D['pod_a'].location = (-5.6, 1, 0)
    D['pod_b'].location = (5.6, 1, 0)
    D['pod_b'].rotation_euler = (0, 0, math.pi)
    D['column'].location = (3.6, 5, 0)
    preview(os.path.join(out, 'of_room.png'), (0, -7.5, 1.9), (0, 3, 1.35), lens=17, res=(1100, 560))
    for o, _ in KIT:
        o.location = (0, 0, 0)
    names = ['chair', 'copier', 'cooler', 'banner', 'files', 'desk', 'partition']
    only(names)
    x = 0
    for n in names:
        D[n].location = (x, 0, 0)
        x += 2.6 if n not in ('cooler', 'banner') else 3.3
    preview(os.path.join(out, 'of_obstacles.png'), (x / 2 - 1.4, -15, 3.4), (x / 2 - 1.4, 0, .9), lens=30, res=(1500, 420))
