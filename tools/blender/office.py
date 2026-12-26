"""Office kit: what an open-plan floor is furnished with. The floor itself is in side.py."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from kit import *

reset()
KIT = []


def reg(mb, name, smooth=38):
    ob = mb.obj(name, smooth)
    KIT.append((ob, mb.tris))
    return ob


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


def column():
    B = MB()
    B.rbox((0, 0, 1.5), (.75, .75, 3.0), 'pale', .06)
    B.bbox((-.40, -.40, 0), (.40, .40, .16), 'char')
    B.bbox((-.25, -.385, 1.35), (.25, -.375, 2.0), 'paper')
    B.merge(text('拼', .42, .004, 'red', Matrix.Translation((0, -.387, 1.68)) @ FACE_BACK))
    return reg(B, 'column')


column()


# -- obstacles --------------------------------------------------------------------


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
    names = ['pod_a', 'pod_b', 'column', 'chair', 'files']
    only(names)
    for i, n in enumerate(names):
        D[n].location = (i * 3.6, 0, 0)
    preview(os.path.join(out, 'of_kit.png'), (7.2, -15, 5.4), (7.2, 0, .9), lens=30, res=(1500, 560))
