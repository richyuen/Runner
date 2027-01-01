"""The crowd: grey commuters built on the runner's skeleton, posed and frozen. The game sways them in the shader."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from kit import *
from rigkit import *

reset()
KIT = []


def person(coat='puffer', c='coat1', c2=None, pants='char', shoes='ink', hair='short', hc='hair', skin='skin2', build=1.0, glasses=False,
           mask=False, phones=False, scarf=None, collar=True, bag=None, seed=1):
    rng = random.Random(seed)
    c2 = c2 or c
    B = MB()
    k = build
    tw = blend([(1.14, 'chest', 'spine'), (.97, 'spine', 'hips')], .07)
    # legs and shoes
    B.loft([oval((0, 0, .76), .135 * k, .10 * k, 12, 2.3), oval((0, 0, .87), .142 * k, .105 * k, 12, 2.3)], pants, weights={'hips': 1})
    for s, sx in (('R', 1), ('L', -1)):
        x = .086 * sx
        lw = blend([(.80, 'hips', 'thigh_' + s), (.465, 'thigh_' + s, 'shin_' + s)], .055)
        B.loft([oval((x, cy, z), rx * k, ry * k, 9, 2.2) for z, rx, ry, cy in ((.075, .056, .070, -.012), (.30, .060, .070, -.006), (.465, .064, .074, .010), (.66, .078, .088, 0), (.84, .074, .092, 0))], pants, weights=lw)
        fw = {'foot_' + s: 1}
        B.loft([[V(x + a * w, y, b * h) for a, b in [(-1, 0), (1, 0), (.9, .6), (.45, 1), (-.45, 1), (-.9, .6)]][::-1] for y, w, h in ((-.085, .036, .085), (-.03, .042, .10), (.06, .044, .075), (.14, .042, .055), (.185, .024, .032))], shoes, weights=fw)
    # torso
    if coat == 'long':
        hem = blend([(1.14, 'chest', 'spine'), (.97, 'spine', 'hips')], .07)

        def skirt(p):
            if p.z > .84:
                return hem(p)
            t = smoothstep(.84, .45, p.z) * .5
            side = smoothstep(-.12, .12, p.x)
            return {'hips': 1 - t, 'thigh_R': t * side, 'thigh_L': t * (1 - side)}
        B.loft([oval((0, 0, z), rx * k, ry * k, 14, 2.4) for z, rx, ry in ((.42, .205, .165), (.62, .198, .155), (.84, .180, .135), (.98, .165, .122), (1.12, .172, .124), (1.22, .170, .118), (1.29, .118, .088), (1.33, .070, .066))], c, weights=skirt)
        B.box((0, .118 * k + .012, .86), (.008, .012, .80), 'ink', weights=skirt)
        B.loft([oval((0, 0, z), .176 * k, .133 * k, 14, 2.4) for z in (.952, .992)], 'ink', (False, False), weights={'hips': .5, 'spine': .5})
    else:
        if coat == 'puffer':
            zs, i = [], 0
            z = .74
            while z < 1.27:
                f = smoothstep(1.30, 1.16, z)
                zs += [(z, .165 + .012 * f), (z + .018, .196), (z + .062, .196), (z + .080, .168 + .010 * f)]
                z += .081
            prof = [(z, r * (1 - .35 * smoothstep(1.18, 1.31, z)), r * .76 * (1 - .28 * smoothstep(1.18, 1.31, z))) for z, r in zs] + [(1.335, .078, .072)]
        else:
            prof = [(.72, .172, .128), (.78, .176, .132), (.95, .168, .125), (1.08, .170, .124), (1.20, .174, .120), (1.27, .148, .100), (1.315, .092, .078), (1.34, .066, .062)]
        B.loft([oval((0, 0, z), rx * k, ry * k, 14, 2.4) for z, rx, ry in prof], c, weights=tw)
        B.box((0, .128 * k + .012, 1.0), (.010, .014, .50), 'ink' if coat != 'puffer' else 'fog', weights=tw)
        for sx in (1, -1):
            B.box((.10 * sx, .118 * k + .012, .84), (.012, .02, .11), 'ink', r=(0, 14 * sx, 0), weights=tw)
    if collar:
        B.loft([oval((0, .006, z), rx, ry, 12, 2) for z, rx, ry in ((1.30, .086, .082), (1.385, .080, .078), (1.390, .064, .062), (1.32, .060, .058))], scarf or c2, (False, False), weights={'neck': .6, 'chest': .4})
    # arms
    for s, sx in (('R', 1), ('L', -1)):
        a, b, d = V(.150 * sx * k, 0, 1.262), V(.198 * sx * k, -.012, 1.035), V(.226 * sx * k, .004, .81)
        d1, d2 = (b - a).normalized(), (d - b).normalized()
        q = 1.0 if coat != 'puffer' else 1.14
        pts = [(a - d1 * .05, d1, .022), (a - d1 * .03, d1, .050 * q), (a + d1 * .03, d1, .070 * q), (a + d1 * .12, d1, .066 * q), (b - d1 * .04, d1, .060 * q), (b + d2 * .012, d1 + d2, .058 * q), (b + d2 * .08, d2, .058 * q), (d - d2 * .01, d2, .046 * q), (d + d2 * .002, d2, .032)]
        wl = [{'chest': .6, 'uparm_' + s: .4}, {'chest': .35, 'uparm_' + s: .65}] + [{'uparm_' + s: 1}] * 2 + [{'uparm_' + s: .8, 'loarm_' + s: .2}, {'uparm_' + s: .4, 'loarm_' + s: .6}] + [{'loarm_' + s: 1}] * 3
        B.loft([circle(p, n, r, 9) for p, n, r in pts], c, weights=wl)
        hw = {'hand_' + s: 1}
        B.rbox(d + V(0, .006, -.05), (.036, .072, .10), skin, .014, weights=hw)
        B.rbox(d + V(.002 * sx, .004, -.122), (.028, .066, .075), skin, .012, weights=hw)
        B.box(d + V(-.008 * sx, .046, -.055), (.020, .020, .062), skin, r=(-30, 0, 0), weights=hw)
    # head
    h = {'head': 1}
    B.cyl((0, -.004, 1.30), (0, .010, 1.42), .042, .040, 8, skin, weights={'neck': 1})
    B.loft([oval((0, cy, z), rx, ry, 12, 2.05) for z, rx, ry, cy in ((1.366, .034, .032, .064), (1.382, .056, .054, .050), (1.412, .074, .078, .032), (1.455, .086, .097, .020), (1.505, .092, .106, .014), (1.560, .094, .106, .010), (1.605, .082, .092, .006), (1.632, .050, .055, .004))], skin, weights=h)
    B.add([(-.014, .108, 1.448), (.014, .108, 1.448), (0, .142, 1.455), (0, .112, 1.505)], [(0, 1, 2), (0, 2, 3), (1, 3, 2), (0, 3, 1)], skin, h)
    for sx in (1, -1):         # eyes cast down at the phone
        B.box((.037 * sx, .1065, 1.486), (.034, .010, .0060), 'ink', r=(0, 6 * sx, -13 * sx), weights=h)
        B.box((.037 * sx, .1060, 1.516), (.038, .009, .0085), hc if hc != 'fog' else 'steel', r=(0, 5 * sx, -13 * sx), weights=h)
        B.ellipsoid((.092 * sx, .004, 1.480), (.012, .022, .030), skin, 6, 4, weights=h)
        if glasses:
            B.tube([V(.040 * sx + math.cos(TAU * i / 8) * .025, .118, 1.486 + math.sin(TAU * i / 8) * .021) for i in range(8)], .0032, 3, 'ink', closed=True, weights=h)
            B.tube([(.064 * sx, .116, 1.492), (.094 * sx, .02, 1.492)], .0032, 3, 'ink', weights=h)
    if glasses:
        B.box((0, .119, 1.490), (.034, .005, .005), 'ink', weights=h)
    if mask:
        B.loft([oval((0, cy, z), rx, ry, 12, 2.1) for z, rx, ry, cy in ((1.372, .050, .056, .058), (1.40, .076, .086, .036), (1.45, .092, .110, .022), (1.474, .092, .112, .018))], 'paper', weights=h)
    else:
        B.box((0, .1085, 1.420), (.034, .008, .0045), 'ink', weights=h)
    # hair and hats
    def cap(rows, col, seg=12):
        B.loft([oval((0, cy, z), rx, ry, seg, 2.0, t) for z, rx, ry, cy, t in rows], col, weights=h)
    if hair in ('short', 'thin'):
        cap([(1.50, .096, .076, -.034, .30), (1.555, .103, .104, -.010, .26), (1.605, .098, .104, -.004, .20), (1.645, .078, .082, -.004, .12), (1.666, .040, .044, -.006, 0)], hc)
        for i in range(4):
            B.box((-.05 + i * .034, .092, 1.602 + rng.uniform(-.004, .006)), (.040, .030, .034), hc, r=(-24, rng.uniform(-14, 14), 0), weights=h)
    elif hair in ('bob', 'long', 'pony', 'bun'):
        cap([(1.545, .104, .108, -.008, .22), (1.60, .102, .108, -.004, .18), (1.645, .080, .084, -.004, .12), (1.668, .040, .044, -.006, 0)], hc)
        z1 = {'bob': 1.36, 'long': 1.17, 'pony': 1.47, 'bun': 1.47}[hair]
        n = 9
        for i in range(n):
            phi = math.radians(62 + 236 * i / (n - 1))
            d_ = V(math.sin(phi), math.cos(phi), 0)
            t_ = V(math.cos(phi), -math.sin(phi), 0)
            rs = []
            for u, w in ((0, 1), (.5, 1.05), (1, .55)):
                q_ = V(0, -.012, 1.565 + (z1 + rng.uniform(-.015, .015) - 1.565) * u) + d_ * (.098 + .014 * u)
                rs.append([q_ - t_ * .040 * w - d_ * .012, q_ + t_ * .040 * w - d_ * .012, q_ + t_ * .034 * w + d_ * .014, q_ - t_ * .034 * w + d_ * .014])
            B.loft(rs[::-1], hc, weights=h if hair != 'long' else (lambda p: {'head': smoothstep(1.2, 1.42, p.z), 'chest': 1 - smoothstep(1.2, 1.42, p.z)}))
        B.box((.0, .098, 1.560), (.150, .030, .046), hc, r=(-14, 0, 0), weights=h)
        if hair == 'pony':
            B.tube([(0, -.115, 1.56), (0, -.185, 1.55), (0, -.215, 1.45), (0, -.195, 1.32)], [.026, .038, .034, .010], 7, hc, weights=h)
        if hair == 'bun':
            B.ellipsoid((0, -.10, 1.655), (.050, .050, .044), hc, 9, 6, weights=h)
    elif hair in ('cap', 'beanie'):
        cap([(1.47, .092, .070, -.036, .25), (1.55, .099, .100, -.012, .2)], hc)
        cc = 'coat4' if hair == 'cap' else 'steel'
        cap([(1.555, .108, .116, -.006, .12), (1.60, .108, .116, -.008, .10), (1.648, .090, .096, -.012, .06), (1.676, .048, .052, -.016, 0)], cc)
        if hair == 'cap':
            B.rbox((0, .150, 1.566), (.150, .100, .014), cc, .006, r=(-10, 0, 0), weights=h)
    if phones:
        for sx in (1, -1):
            B.cyl((.090 * sx, .002, 1.490), (.122 * sx, .002, 1.490), .042, .038, 9, 'char', weights=h)
        B.tube([(.112 * math.cos(math.pi * i / 8), .002, 1.50 + .188 * math.sin(math.pi * i / 8)) for i in range(9)], .010, 5, 'char', weights=h)
    # bags
    if bag == 'pack':
        B.loft([oval((0, y, z), rx, ry, 10, 3.2) for z, rx, ry, y in ((.88, .10, .055, -.19), (.90, .135, .078, -.195), (1.08, .142, .085, -.20), (1.24, .122, .070, -.19), (1.285, .070, .034, -.18))], 'black' if c != 'black' else 'slate', weights={'chest': .7, 'spine': .3})
        for sx in (1, -1):
            B.tube([(.085 * sx, -.13, 1.27), (.098 * sx, 0, 1.335), (.105 * sx, .115 * k, 1.23), (.120 * sx, .122 * k, 1.03), (.150 * sx, 0, .94)], .014, 5, 'ink', weights=tw)
    elif bag == 'tote':
        B.rbox((-.235 * k, -.02, .72), (.085, .32, .30), 'cream', .03, weights={'hips': 1})
        for y in (-.10, .08):
            B.tube([(-.235 * k, y, .86), (-.20 * k, y * .7, 1.10), (-.135 * k, y * .3, 1.305)], .010, 4, 'cream', weights=tw)
    elif bag == 'brief':
        B.rbox((.248 * k, .02, .52), (.085, .40, .29), 'brick', .025, weights={'hand_R': 1})
        B.tube([(.248 * k, -.06, .66), (.248 * k, -.05, .705), (.248 * k, .09, .705), (.248 * k, .10, .66)], .010, 4, 'ink', weights={'hand_R': 1})
    return B


LEGS = {'thigh_R': (3, -3, 0), 'shin_R': (-5, 0, 0), 'thigh_L': (-2, 4, 0), 'shin_L': (-2, 0, 0)}
LOOK = {'neck': (-12, 0, 0), 'head': (-22, 0, 0), 'chest': (-5, 0, 0)}
P1 = {**LEGS, **LOOK, 'uparm_R': (28, 4, 14), 'loarm_R': (92, 0, 24), 'hand_R': (6, 0, 0), 'uparm_L': (4, 5, 0), 'loarm_L': (14, 0, 0)}
P2 = {**LEGS, **LOOK, 'uparm_R': (26, 6, 18), 'loarm_R': (96, 0, 30), 'uparm_L': (26, -6, -18), 'loarm_L': (96, 0, -30)}
STRAP = {**LEGS, **LOOK, 'uparm_R': (158, -8, 0), 'loarm_R': (22, 0, 0), 'chest': (-2, 6, 0), 'uparm_L': (28, -4, -14), 'loarm_L': (94, 0, -24)}
CROSS = {**LEGS, 'neck': (-8, 0, 0), 'head': (-26, 5, 8), 'uparm_R': (34, 6, 30), 'loarm_R': (78, 0, 62), 'uparm_L': (30, -6, -30), 'loarm_L': (84, 0, -62)}
STAND = {**LEGS, 'neck': (-4, 0, 0), 'head': (-10, 0, -8), 'uparm_R': (4, -5, 0), 'loarm_R': (10, 0, 0), 'uparm_L': (30, -4, -16), 'loarm_L': (70, 0, -30)}
SIT = {'hips': (0, 0, 0), 'thigh_R': (86, -5, 0), 'shin_R': (-84, 0, 0), 'thigh_L': (86, 5, 0), 'shin_L': (-88, 0, 0), 'spine': (-5, 0, 0)}
SITP = {**SIT, **LOOK, 'uparm_R': (32, 6, 18), 'loarm_R': (84, 0, 30), 'uparm_L': (32, -6, -18), 'loarm_L': (84, 0, -30)}
SITZ = {**SIT, 'neck': (-14, 0, 0), 'head': (-30, 12, 0), 'uparm_R': (30, 4, 26), 'loarm_R': (60, 0, 60), 'uparm_L': (30, -4, -26), 'loarm_L': (62, 0, -60)}
STRIDE = {'hips': (-3, 0, 6), 'chest': (-5, 0, -9), 'thigh_R': (30, 0, 0), 'shin_R': (-12, 0, 0), 'foot_R': (8, 0, 0), 'thigh_L': (-24, 0, 0), 'shin_L': (-26, 0, 0), 'foot_L': (-28, 0, 0),
          'uparm_R': (-26, -6, 0), 'loarm_R': (16, 0, 0), 'uparm_L': (28, 6, 0), 'loarm_L': (34, 0, 0), 'neck': (-6, 0, 0), 'head': (-10, 0, 0)}


def mirrored(pose):
    out = {}
    for b, (x, y, z) in pose.items():
        nb = b[:-1] + {'R': 'L', 'L': 'R'}[b[-1]] if b[-2:] in ('_R', '_L') else b
        out[nb] = (x, -y, -z)
    return out


def add(name, spec, pose, loc=(0, 0, 0), dev=None, scale=1.0, extra=None):
    """dev: which hand holds a phone ('R', 'L' or 'both')."""
    src = person(**spec)
    B = bake_pose(src, pose, loc)
    if dev:
        M = fk({b: rotm(*r) for b, r in pose.items()}, V(loc))
        if dev == 'both':
            p = (M['hand_R'] @ V(.226, .02, .72) + M['hand_L'] @ V(-.226, .02, .72)) / 2 + V(0, .01, .03)
        else:
            p = M['hand_' + dev] @ V((.226 if dev == 'R' else -.226) - (.02 if dev == 'R' else -.02), .03, .70) + V(0, 0, .03)
        # the screen tips back towards the face
        m = Matrix.Translation(p) @ rot(-38, 0, 0)
        B.box((0, 0, 0), (.080, .012, .160), 'ink', m=m)
        B.box((0, -.0075, .002), (.070, .004, .142), 'screen', m=m)
    if extra:
        extra(B)
    if scale != 1:
        B = MB().merge(B, Matrix.Diagonal((scale, scale, scale, 1)))
    lo = min(v.z for v in B.v)
    for v in B.v:
        v.z -= lo
    KIT.append((B.obj(name, 42), B.tris))


add('p1', dict(coat='puffer', c='coat1', hair='short', glasses=True, pants='char', seed=1), P1, dev='R', scale=1.04)
add('p2', dict(coat='long', c='coat3', hair='bob', scarf='pale', pants='ink', bag='tote', seed=2, build=.93), P2, dev='both', scale=.98)
add('p3', dict(coat='jacket', c='coat2', hair='cap', hc='fog', skin='skin2', pants='slate', seed=3, build=1.05), STAND, scale=.97)
add('p4', dict(coat='jacket', c='black', c2='pale', hair='short', pants='black', seed=4), STRAP, dev='L', scale=1.06)
add('p5', dict(coat='puffer', c='slate', hair='pony', mask=True, bag='pack', pants='denim', seed=5, build=.95), CROSS, scale=.97)
add('p6', dict(coat='jacket', c='denim', hair='short', phones=True, pants='char', seed=6, build=1.16), P1, dev='R', scale=1.05)
add('p7', dict(coat='long', c='coat4', hair='bun', scarf='coat5', pants='ink', seed=7, build=.94), STRAP, dev='L', scale=.98)
add('p8', dict(coat='puffer', c='coat5', hair='beanie', bag='pack', glasses=True, pants='denim', seed=8, build=.97), P2, dev='both')
add('sit1', dict(coat='puffer', c='coat2', hair='short', pants='char', seed=9), SITP, (0, 0, -.38), 'both')
add('sit2', dict(coat='long', c='slate', hair='bob', mask=True, pants='ink', seed=10, build=.94), SITZ, (0, 0, -.38))
add('sit3', dict(coat='jacket', c='coat4', hair='cap', hc='fog', pants='coat2', seed=11, build=1.08), SITZ, (0, 0, -.38))
for i, (nm, sp) in enumerate([('walk1', dict(coat='long', c='coat1', hair='short', glasses=True, pants='char', bag='brief', seed=12)), ('walk2', dict(coat='puffer', c='coat3', hair='long', mask=True, pants='denim', bag='tote', seed=13, build=.94))]):
    for tag, po in (('a', STRIDE), ('b', mirrored(STRIDE))):
        pose = dict(po)
        dv = None
        if nm == 'walk2':
            pose.update({'uparm_R': (30, 4, 16), 'loarm_R': (90, 0, 26), 'neck': (-14, 0, 0), 'head': (-22, 0, 0)})
            dv = 'R'
        add(nm + tag, sp, pose, dev=dv, scale=1.02 if i == 0 else .98)

# the one at the top. He has all the time in the world, and something to look at you with
GLASS = {'thigh_R': (2, -4, 0), 'shin_R': (-2, 0, 0), 'thigh_L': (-2, 5, 0), 'shin_L': (-1, 0, 0), 'hips': (-4, 0, 0), 'spine': (-9, 0, 0), 'chest': (-9, 0, 4), 'neck': (-10, 0, 0), 'head': (-16, 0, 0),
         'uparm_R': (62, -4, 10), 'loarm_R': (26, 0, 6), 'hand_R': (6, 0, 0), 'uparm_L': (-26, 4, 20), 'loarm_L': (52, 0, -46)}


def magnifier(B):
    M = fk({b: rotm(*r) for b, r in GLASS.items()}, V(0, 0, 0))
    p = M['hand_R'] @ V(.226, .012, .715)
    up = V(0, .42, .91).normalized()
    B.tube([p - up * .07, p + up * .09], .013, 7, 'ink')
    c = p + up * .215
    n = V(0, .91, -.42)
    u = V(1, 0, 0)
    B.tube([c + (u * math.cos(TAU * i / 22) + up * math.sin(TAU * i / 22)) * .125 for i in range(22)], .014, 7, 'ink', closed=True)
    B.tube([c + (u * math.cos(a) + up * math.sin(a)) * .122 - n * .002 for a in [TAU * i / 22 for i in range(22)]], .008, 5, 'pale', closed=True)
    # shirt and tie
    T = fk({b: rotm(*r) for b, r in GLASS.items()}, V(0, 0, 0))['chest']
    B.add([T @ V(x, y, z) for x, y, z in ((-.045, .104, 1.30), (.045, .104, 1.30), (.0, .146, 1.10))], [(0, 2, 1)], 'paper')
    B.add([T @ V(x, y, z) for x, y, z in ((-.013, .112, 1.29), (.013, .112, 1.29), (.016, .146, 1.13), (0, .150, 1.10), (-.016, .146, 1.13))], [(0, 4, 3, 2, 1)], 'char')


add('boss', dict(coat='jacket', c='black', c2='paper', pants='black', hair='short', build=1.06, seed=30), GLASS, scale=1.12, extra=magnifier)
# and everybody else who has something to push
SHOVE = {'hips': (-34, 0, 0), 'spine': (-10, 0, 0), 'chest': (-4, 0, 0), 'neck': (-4, 0, 0), 'head': (-14, 0, 0), 'thigh_R': (70, -2, 0), 'shin_R': (-58, 0, 0), 'foot_R': (18, 0, 0), 'thigh_L': (2, 3, 0), 'shin_L': (-16, 0, 0), 'foot_L': (-26, 0, 0),
         'uparm_R': (118, -4, 0), 'loarm_R': (14, 0, 0), 'hand_R': (58, 0, 0), 'uparm_L': (128, 4, 0), 'loarm_L': (8, 0, 0), 'hand_L': (52, 0, 0)}
add('push1', dict(coat='jacket', c='coat4', pants='char', hair='short', seed=31), SHOVE)
add('push2', dict(coat='puffer', c='coat3', pants='ink', hair='bob', seed=32, build=.94), mirrored(SHOVE))

# the others at the long desk: one of them would do, if nobody looked twice
TYPE = {**SIT, 'spine': (-10, 0, 0), 'chest': (-10, 0, 0), 'neck': (-6, 0, 0), 'head': (-8, 0, 0), 'uparm_R': (40, -3, 8), 'loarm_R': (66, 0, 20), 'uparm_L': (38, 3, -8), 'loarm_L': (70, 0, -20)}
add('desk1', dict(coat='jacket', c='coat4', c2='pale', pants='char', hair='short', seed=33), TYPE, (0, 0, -.38))
add('desk2', dict(coat='jacket', c='slate', c2='pale', pants='ink', hair='bob', seed=34, build=.94), TYPE, (0, 0, -.38))

# courier on a scooter, leaning into it
RIDE = {'hips': (-10, 0, 0), 'spine': (-12, 0, 0), 'chest': (-8, 0, 0), 'neck': (8, 0, 0), 'head': (18, 0, 0), 'thigh_R': (92, -10, 0), 'shin_R': (-78, 0, 0), 'thigh_L': (92, 10, 0), 'shin_L': (-78, 0, 0),
        'uparm_R': (66, -10, 0), 'loarm_R': (30, 0, 0), 'uparm_L': (66, 10, 0), 'loarm_L': (30, 0, 0)}


src = person(coat='puffer', c='busblue', hair='short', pants='char', mask=True, seed=20)
src.ellipsoid((0, -.004, 1.585), (.128, .142, .118), 'cream', 12, 7, weights={'head': 1})
src.box((0, .115, 1.535), (.19, .02, .05), 'ink', weights={'head': 1})
R_ = bake_pose(src, RIDE, (0, -.26, -.10))
KIT.append((R_.obj('rider', 42), R_.tris))

for o, t in KIT:
    print('%-8s %5d tris' % (o.name, t))
# who she only meets after work can come later, and never from far enough away to be made any simpler
LATE = ('boss', 'push1', 'push2', 'desk1', 'desk2')
DAY = [k for k in KIT if k[0].name not in LATE]
export('people.glb', [o for o, _ in DAY + lod(DAY, {o.name: .24 for o, _ in DAY})])
export('staff.glb', [o for o, _ in KIT if o.name in LATE])

out = arg('preview')
if out:
    for i, (o, _) in enumerate(KIT):
        o.location = ((i % 9) * .95, 0, -(i // 9) * 2.1)
        o.rotation_euler = (0, 0, math.radians(180 - 18))
    preview(os.path.join(out, 'people.png'), (3.8, -20, .4), (3.8, 0, -.25), ortho=9.4, res=(1700, 790))
