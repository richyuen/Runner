"""The hero: a commuter who is always late. Mesh, rig and every animation clip, all generated.

    blender -b -P tools/blender/runner.py -- [--preview=<dir>] [--noexport]
"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from kit import *
from rigkit import *

reset()
rng = random.Random(7)

# her hat comes off: it has a bone of its own, with the bobble on top of that
bones = list(J.items())
bones.insert([n for n, _ in bones].index('hat'), ('cap', ((0, -.010, 1.54), (0, -.010, 1.66), 'head')))
J.clear()
J.update(bones)
J['hat'] = (*J['hat'][:2], 'cap')

B = MB()
torso_w = blend([(1.14, 'chest', 'spine'), (0.97, 'spine', 'hips')], 0.07)

# -- sweater -----------------------------------------------------------------
S = 20
TORSO = [
    oval((0, -.004, .765), .172, .124, S, 2.4), oval((0, -.004, .822), .175, .127, S, 2.4),
    oval((0, -.004, .848), .194, .146, S, 2.3), oval((0, -.002, .95), .184, .138, S, 2.3),
    oval((0, 0, 1.08), .170, .126, S, 2.4), oval((0, 0, 1.18), .172, .122, S, 2.4),
    oval((0, 0, 1.245), .156, .108, S, 2.3), oval((0, .002, 1.298), .102, .078, S, 2.1),
    oval((0, .004, 1.345), .058, .056, S, 2.0),
]
B.loft(TORSO, ['bluedark'] + ['blue'] * 7, weights=torso_w)
# wool bunches up over the hem and pulls across from under the arms
for i in range(13):
    u = i / 13 + rng.uniform(-.02, .02)
    B.paint(TORSO, [(u, 2.06), (u + rng.uniform(-.012, .012), 2.4 + rng.uniform(.1, .5))], rng.uniform(.004, .008), 'fold', torso_w)
for u0, u1, v0, v1 in ((.02, .11, 4.7, 3.5), (.48, .39, 4.6, 3.3), (.03, .16, 4.1, 3.0), (.47, .35, 3.9, 2.9), (.97, .90, 4.4, 3.2), (.53, .60, 4.5, 3.4), (.55, .64, 3.6, 2.7), (.95, .86, 3.5, 2.6)):
    B.paint(TORSO, [(u0, v0), ((u0 + u1) / 2, (v0 + v1) / 2 - .12), (u1, v1)], .008, 'fold', torso_w)

# -- pants -----------------------------------------------------------------------
B.loft([oval((0, 0, .765), .135, .100, 14, 2.3), oval((0, 0, .85), .140, .102, 14, 2.3)], 'black', weights={'hips': 1})
for s, sx in (('R', 1), ('L', -1)):
    lw = blend([(.80, 'hips', 'thigh_' + s), (.465, 'thigh_' + s, 'shin_' + s)], .055)
    x = .084 * sx
    B.loft([oval(c, rx, ry, 12, 2.2) for c, rx, ry in [
        ((x + .004 * sx, -.012, .128), .064, .074), ((x + .004 * sx, -.012, .17), .068, .078), ((x + .004 * sx, -.006, .30), .068, .076),
        ((x + .004 * sx, .004, .42), .068, .074), ((x + .003 * sx, .012, .468), .070, .080), ((x + .002 * sx, .006, .53), .074, .080),
        ((x, 0, .66), .079, .090), ((x - .006 * sx, 0, .78), .078, .098), ((x - .014 * sx, 0, .84), .070, .090)]],
        ['char'] + ['black'] * 7, weights=lw)
    # sock and trainer
    B.cyl((x + .005 * sx, -.018, .06), (x + .005 * sx, -.016, .15), .036, .034, 8, 'cream', weights={'foot_' + s: 1})
    fw = {'foot_' + s: 1}
    tw = {'toe_' + s: 1}
    cx = x + .006 * sx

    def shoe_w(p, fw=fw, tw=tw):
        t = smoothstep(.07, .13, p.y)
        return {list(fw)[0]: 1 - t, list(tw)[0]: t}
    sole = [(-.036, -.085), (.036, -.085), (.044, -.05), (.043, .02), (.050, .10), (.044, .165), (.022, .197), (-.022, .197), (-.044, .165), (-.050, .10), (-.043, .02), (-.044, -.05)]
    B.prism([(cx + px, py) for px, py in sole], 0, .034, 'paper', weights=shoe_w)
    # what everybody behind her gets to see: a worn grey tread
    B.add([(cx + px * .86, py * .95 + .002, -.0015) for px, py in sole], [tuple(range(len(sole) - 1, -1, -1))], 'fog', shoe_w)
    for k in range(9):
        y = -.066 + k * .029
        w = .030 if y < .03 else .037 if y < .13 else .028
        B.add([(cx - w, y, -.0025), (cx + w, y, -.0025), (cx + w, y + .009, -.0025), (cx - w, y + .009, -.0025)], [(3, 2, 1, 0)], 'slate', shoe_w)
    B.loft([[V(cx + a * w, y, .034 + b * h) for a, b in [(-1, 0), (1, 0), (.95, .55), (.55, 1), (-.55, 1), (-.95, .55)]][::-1] for y, w, h in
            [(-.080, .034, .075), (-.045, .040, .085), (.02, .040, .080), (.075, .044, .058), (.135, .042, .044), (.183, .026, .026)]],
           ['fog', 'pale', 'pale', 'pale', 'fog'], weights=shoe_w)
    B.box((cx, .045, .104), (.040, .075, .014), 'char', r=(-22, 0, 0), weights=fw)

# -- sleeves and hands --------------------------------------------------------------
for s, sx in (('R', 1), ('L', -1)):
    a, b, c = V(.150 * sx, 0, 1.275), V(.198 * sx, -.012, 1.035), V(.226 * sx, .004, .81)
    d1, d2 = (b - a).normalized(), (c - b).normalized()
    a2 = a + V(-.010 * sx, 0, -.012)
    pts = [(a2 - d1 * .052, d1, .022), (a2 - d1 * .038, d1, .046), (a2 - d1 * .010, d1, .066), (a2 + d1 * .035, d1, .073), (a + d1 * .12, d1, .071), (b - d1 * .045, d1, .064), (b + d2 * .01, d1 + d2, .063),
           (b + d2 * .07, d2, .067), (b + d2 * .155, d2, .062), (c - d2 * .032, d2, .046), (c - d2 * .028, d2, .037), (c + d2 * .008, d2, .036)]
    rings = [circle(p, n, r, 14) for p, n, r in pts]
    wl = [{'chest': .6, 'uparm_' + s: .4}, {'chest': .4, 'uparm_' + s: .6}, {'chest': .15, 'uparm_' + s: .85}, {'uparm_' + s: 1}, {'uparm_' + s: 1}, {'uparm_' + s: .8, 'loarm_' + s: .2}, {'uparm_' + s: .45, 'loarm_' + s: .55},
          {'uparm_' + s: .1, 'loarm_' + s: .9}] + [{'loarm_' + s: 1}] * 4
    B.loft(rings, ['blue'] * 9 + ['bluedark'] * 2, weights=wl)
    # folds: round the inside of the elbow, down from the shoulder, and gathered above the cuff
    for u0, u1, v0, v1, w in ((.12, .42, 5.6, 5.9, .008), (.16, .46, 6.3, 6.1, .007), (.06, .34, 5.0, 5.3, .006), (.62, .88, 5.2, 5.5, .007), (.60, .82, 6.4, 6.1, .006),
                              (.20, .30, 2.6, 3.9, .008), (.78, .70, 2.7, 4.1, .008), (.05, .0, 3.0, 4.2, .006)):
        B.paint(rings, [(u0, v0), ((u0 + u1) / 2, (v0 + v1) / 2 + .1), (u1, v1)], w, 'fold', wl)
    for k in range(7):
        u = k / 7 + rng.uniform(-.03, .03)
        B.paint(rings, [(u, 8.8), (u + .02, 8.8 - rng.uniform(.5, 1.0))], .005, 'fold', wl)
    # a loose fist: she is running, not waving
    hw = {'hand_' + s: 1}
    m = Matrix.Translation(c) @ Matrix.Rotation(math.radians(-4 * sx), 4, 'Y')
    B.loft([oval((-.002 * sx, .006, z), rx, ry, 12, 2.6) for z, rx, ry in ((-.098, .010, .029), (-.090, .0165, .0355), (-.060, .0195, .0385), (-.026, .0195, .0335), (.006, .0175, .0265))], 'skin', weights=hw, m=m)
    for k, long in enumerate((.82, .95, 1.0, .92)):
        p, pts = V(.001 * sx, -.0225 + k * .0178, -.088), []
        for bend, l in ((0, 0), (14, .024), (48, .022), (92, .019), (128, .015)):
            q = math.radians(bend)
            p = p + V(-sx * math.sin(q), 0, -math.cos(q)) * l * long
            pts.append(p)
        B.tube(pts, [.0098, .0096, .0092, .0084, .0062], 8, 'skin', weights=hw, m=m)
    B.tube([(-.006 * sx, .030, -.022), (-.012 * sx, .044, -.044), (-.020 * sx, .047, -.066), (-.030 * sx, .040, -.084)], [.0120, .0115, .0102, .0070], 8, 'skin', weights=hw, m=m)

# -- neck ------------------------------------------------------------------------------
B.cyl((0, -.004, 1.29), (0, .002, 1.36), .040, .038, 10, 'skin', weights={'neck': 1})
# (the head itself, with her face on it, is in face.py)

# -- hair: a bob built from flicked-out locks, so the silhouette stays spiky at speed --------
B.loft([oval((0, cy, z), rx, ry, 16, 2.0) for z, rx, ry, cy in [
    (1.395, .070, .056, -.040), (1.44, .088, .078, -.036), (1.50, .096, .092, -.029), (1.56, .096, .098, -.018), (1.592, .078, .080, -.014)]],
    'hair', weights={'head': 1})


def lock(phi, z0, z1, r0, r1, width, thick, bone, curl=.02):
    d = V(math.sin(phi), math.cos(phi), 0)
    t = V(math.cos(phi), -math.sin(phi), 0)
    c0 = V(0, -.012, 0)
    rings, ws = [], []
    for k, (u, w) in enumerate([(0, 1.0), (.35, 1.05), (.7, .8), (1, .06)]):
        z = z0 + (z1 - z0) * u
        r = r0 + (r1 - r0) * u ** 1.6 + curl * u ** 3
        c = c0 + d * r + V(0, 0, z)
        hw_, ht = width * w / 2, thick * w / 2
        rings.append([c - t * hw_ - d * ht * .3, c - t * hw_ * .4 - d * ht, c + t * hw_ * .4 - d * ht, c + t * hw_ - d * ht * .3, c + t * hw_ * .5 + d * ht, c - t * hw_ * .5 + d * ht])
        k_ = .9 * min(1, u * 1.5)
        ws.append({'head': 1} if bone == 'head' else {'head': 1 - k_, bone: k_})
    B.loft(rings[::-1], 'hair', weights=ws[::-1])


N = 19
for i in range(N):
    phi = math.radians(66 + (294 - 66) * i / (N - 1))
    bone = 'hair_R' if phi < math.radians(128) else ('hair_L' if phi > math.radians(232) else 'hair_B')
    lock(phi, 1.565, 1.365 + rng.uniform(-.018, .022), .091, .110 + rng.uniform(-.006, .012), .050, .028, bone, rng.uniform(.006, .034))

# -- beanie with a bobble --------------------------------------------------------------
CUFF = [oval((0, cy, z), rx, ry, 36, 2.0, .32) for z, rx, ry, cy in [
    (1.519, .103, .112, -.010), (1.524, .1115, .1205, -.010), (1.548, .113, .122, -.010), (1.574, .1115, .1205, -.011), (1.582, .103, .112, -.012)]]
B.loft(CUFF, 'orange', weights={'cap': 1})
CROWN = [oval((0, cy, z), rx, ry, 36, 2.0, tilt) for z, rx, ry, cy, tilt in [
    (1.574, .103, .112, -.012, .32), (1.598, .106, .1145, -.013, .31), (1.628, .1035, .1115, -.017, .29), (1.662, .093, .100, -.023, .26), (1.693, .074, .079, -.030, .22), (1.715, .049, .052, -.036, .18), (1.726, .028, .029, -.039, .15)]]
hat_w = lambda p: {'cap': 1 - smoothstep(1.64, 1.73, p.z) * .8, 'hat': smoothstep(1.64, 1.73, p.z) * .8}
B.loft(CROWN, 'orange', weights=hat_w)
# knitted: ribs round the cuff, and lines that run together at the bobble
for i in range(72):
    u = i / 72
    B.paint(CUFF, [(u, .8 + .1 * (i % 2)), (u + .002, 3.4 - .12 * (i % 3))], .0024, 'knit', {'cap': 1}, .0010, n=4)
for i in range(30):
    u = i / 30 + .5 / 44
    B.paint(CROWN, [(u, .25 + .15 * (i % 3)), (u + .004, 5.9 - 1.3 * (i % 2))], .0030, 'knit', hat_w, .0010, n=8)
pom = MB().ellipsoid((0, 0, 0), .045, 'orange', 12, 8)
for p in pom.v:
    p *= 1 + rng.uniform(-.13, .16)
B.merge(pom, Matrix.Translation((0, -.050, 1.760)), weights={'hat': 1})

# the collar of her jumper, which nobody gets to see before she is home
B.tube([(math.sin(TAU * i / 18) * .056, .002 + math.cos(TAU * i / 18) * .054, 1.346 + .004 * math.cos(TAU * i / 18)) for i in range(18)], .0125, 8, 'bluedark', weights={'neck': .4, 'chest': .6}, closed=True)

# -- scarf collar (the trailing tails are simulated in the game): another thing she can take off ----------------------------
skin_and_cloth, B = B, MB()
for wide, high, thick, tilt, turn in ((.094, 1.314, .032, .010, 0), (.077, 1.342, .027, -.012, 1.9)):
    rings = []
    for i in range(20):
        a = TAU * i / 20
        c = V(math.sin(a) * wide, math.cos(a) * wide * .95 + .004, high + math.cos(a + turn) * tilt + .004 * math.sin(3 * a + turn))
        out = V(math.sin(a), math.cos(a), 0)
        k = thick * (1 + .12 * math.sin(5 * a + turn))
        rings.append([c + out * math.cos(TAU * q / 10) * k * .92 + V(0, 0, 1) * math.sin(TAU * q / 10) * k for q in range(10)])
    rings.append([p.copy() for p in rings[0]])
    B.loft(rings, 'orange', (False, False), weights={'neck': .5, 'chest': .5})
    for i in range(9):
        v = .3 + i * 2.1 + min(turn, .8)
        B.paint(rings, [(.84, v), (1.0, v + .5), (1.22, v + 1.1)], .005, 'knit', {'neck': .5, 'chest': .5})
B.rbox((0, -.088, 1.326), (.062, .046, .064), 'orange', .014, weights={'chest': 1})
wrap, B = B.obj('RunnerScarf', smooth=48), skin_and_cloth

# -- backpack: a thing of its own, so that she can put it down ---------------------------------
skin_and_cloth, B = B, MB()
pw = {'pack': 1}
PACK = [oval((0, y, z), rx, ry, 24, 3.4) for z, rx, ry, y in [
    (.905, .098, .056, -.205), (.925, .132, .078, -.208), (1.02, .144, .088, -.212), (1.14, .142, .086, -.210), (1.24, .130, .076, -.203), (1.292, .102, .056, -.195), (1.306, .066, .034, -.190)]]
B.loft(PACK, 'black', weights=pw)
POCKET = [oval((0, y, z), rx, ry, 20, 3.4) for z, rx, ry, y in [
    (.928, .078, .030, -.292), (.945, .104, .042, -.292), (1.035, .108, .044, -.294), (1.085, .098, .036, -.290), (1.096, .074, .020, -.284)]]
B.loft(POCKET, 'char', weights=pw)
# black cloth catches the light in a few thin scratches
for u, v0, v1, w in ((.60, 2.2, 4.4, .0035), (.615, 3.0, 4.7, .0025), (.90, 2.0, 4.2, .0035), (.885, 3.2, 4.6, .0022), (.57, 1.4, 2.8, .0025), (.93, 1.2, 2.6, .0025), (.70, 4.0, 5.1, .0025), (.80, 4.1, 5.2, .0025)):
    B.paint(PACK, [(u, v0), (u + .012, (v0 + v1) / 2), (u + .004, v1)], w, 'steel', pw)
for u, v0, v1 in ((.60, .9, 2.4), (.90, 1.0, 2.5), (.72, 1.1, 1.9)):
    B.paint(POCKET, [(u, v0), (u + .01, v1)], .0025, 'steel', pw)
B.box((0, -.300, 1.150), (.205, .010, .018), 'cream', weights=pw)
B.box((0, -.340, 1.066), (.150, .006, .006), 'fog', weights=pw)
B.tube([(-.03, -.185, 1.300), (-.026, -.188, 1.338), (.026, -.188, 1.338), (.03, -.185, 1.300)], .008, 6, 'ink', weights=pw)
for sx in (1, -1):
    path = [(.075 * sx, -.135, 1.275), (.090 * sx, -.075, 1.336), (.098 * sx, .010, 1.336), (.102 * sx, .098, 1.262), (.112 * sx, .134, 1.150), (.128 * sx, .118, 1.020), (.146 * sx, .040, .930), (.140 * sx, -.10, .935)]
    rs = []
    for i, p in enumerate(path):
        p = V(p)
        d = (V(path[min(i + 1, 7)]) - V(path[max(i - 1, 0)])).normalized()
        side = V(1, 0, 0) - d * d.x
        side.normalize()
        up = d.cross(side)
        rs.append([p + side * a * .019 + up * b * .009 for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    B.loft(rs, 'ink', weights=lambda p: torso_w(p))
# a little bell on a string: something to jangle
B.cyl((.108, -.300, 1.02), (.112, -.312, .965), .004, .004, 5, 'pale', weights=pw)
B.ellipsoid((.113, -.316, .950), .016, 'cream', 8, 6, weights=pw)

bag, B = B.obj('RunnerBag', smooth=48), skin_and_cloth
body = B.obj('RunnerMesh', smooth=48)
print('RUNNER tris', B.tris, 'verts', len(B.v))

# ---------------------------------------------------------------------------
# Armature
# ---------------------------------------------------------------------------
arm = bpy.data.armatures.new('RunnerRig')
rig = bpy.data.objects.new('Runner', arm)
bpy.context.scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
for n, (h, t, p) in J.items():
    eb = arm.edit_bones.new(n)
    eb.head, eb.tail = h, t
    if p:
        eb.parent = arm.edit_bones[p]
bpy.ops.object.mode_set(mode='POSE')
for pb in rig.pose.bones:
    pb.rotation_mode = 'QUATERNION'
bpy.ops.object.mode_set(mode='OBJECT')
for ob in (body, bag, wrap):
    ob.parent = rig
    mod = ob.modifiers.new('Armature', 'ARMATURE')
    mod.object = rig
REST = {b.name: b.matrix_local.to_3x3() for b in arm.bones}

# ---------------------------------------------------------------------------
# Animation. Clips are written as angles about the character's own axes, in degrees:
#   rx > 0 swings a leg or arm forward / tips the torso back; knees bend with rx < 0, elbows rx > 0
#   ry < 0 lifts the right arm sideways (mirrored for the left); rz > 0 turns to the left
# ---------------------------------------------------------------------------
FPS = 30


def spline(keys, t, loop):
    keys = sorted(keys)
    n = len(keys)
    if n == 1:
        return keys[0][1]
    if loop:
        t %= 1.0
        ext = [(k[0] - 1, k[1]) for k in keys[-2:]] + keys + [(k[0] + 1, k[1]) for k in keys[:2]]
    else:
        if t <= keys[0][0]:
            return keys[0][1]
        if t >= keys[-1][0]:
            return keys[-1][1]
        ext = [keys[0]] + keys + [keys[-1]]
    for i in range(1, len(ext) - 2):
        (t0, v0), (t1, v1), (t2, v2), (t3, v3) = ext[i - 1:i + 3]
        if t1 <= t <= t2 and t2 > t1:
            u = (t - t1) / (t2 - t1)
            m1 = (v2 - v0) / (t2 - t0) * (t2 - t1) if t2 > t0 else 0
            m2 = (v3 - v1) / (t3 - t1) * (t2 - t1) if t3 > t1 else 0
            if not loop and i == 1:
                m1 = 0
            if not loop and i == len(ext) - 3:
                m2 = 0
            u2, u3 = u * u, u * u * u
            return (2 * u3 - 3 * u2 + 1) * v1 + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * v2 + (u3 - u2) * m2
    return keys[-1][1]


def mirror(ch):
    """Give the left side the right side's motion, half a cycle later."""
    out = {b: dict(a) for b, a in ch.items()}
    for b, axes in ch.items():
        if b.endswith('_R'):
            out[b[:-1] + 'L'] = {ax: [((t + .5) % 1, -v if ax in ('ry', 'rz') else v) for t, v in ks] for ax, ks in axes.items()}
    return out


def flip(ch):
    """Swap left and right for a whole clip."""
    out = {}
    for b, axes in ch.items():
        nb = b[:-1] + {'R': 'L', 'L': 'R'}[b[-1]] if b[-2:] in ('_R', '_L') else b
        out[nb] = {ax: [(t, -v if ax in ('ry', 'rz', 'x') else v) for t, v in ks] for ax, ks in axes.items()}
    return out


SOLE = {s: [V(.09 * sx, -.085, 0), V(.09 * sx, .10, 0)] for s, sx in (('R', 1), ('L', -1))}
TOE = {s: V(.09 * sx, .195, .004) for s, sx in (('R', 1), ('L', -1))}


def lowest(pose, loc):
    M = fk(pose, loc)
    z = 9
    for s in 'RL':
        z = min(z, *[(M['foot_' + s] @ p).z for p in SOLE[s]], (M['toe_' + s] @ TOE[s]).z)
    return z


CLIPS = []


def clip(name, seconds, channels, loop=False, ground=None, calm=1.0):
    """Sample a clip to keyframes. ground='stance' plants the feet by solving hip height."""
    frames = max(2, round(seconds * FPS))
    act = bpy.data.actions.new(name)
    rig.animation_data_create()
    rig.animation_data.action = act
    poses = []
    for f in range(frames + 1):
        t = f / frames
        pose, loc = {}, V(0, 0, 0)
        for b, axes in channels.items():
            r = [spline(axes[a], t, loop) if a in axes else 0 for a in ('rx', 'ry', 'rz')]
            # twist, then swing sideways, then pitch: keeps rx meaning "forward" whatever else is going on
            pose[b] = (Euler((math.radians(r[0]), 0, 0)).to_matrix() @ Euler((0, math.radians(r[1]), 0)).to_matrix() @ Euler((0, 0, math.radians(r[2]))).to_matrix())
            if b == 'hips':
                loc = V(*[spline(axes[a], t, loop) if a in axes else 0 for a in ('x', 'y', 'z')])
        poses.append([t, pose, loc])
    if ground:
        lift = ground
        off = [-lowest(p, l) + spline(lift, t, loop) for t, p, l in poses]
        mean = sum(off[:-1]) / (len(off) - 1)
        off = [mean + (o - mean) * calm for o in off]
        for (t, p, l), o in zip(poses, off):
            l.z += o
    for f, (t, pose, loc) in enumerate(poses):
        for pb in rig.pose.bones:
            R = REST[pb.name]
            q = (R.inverted() @ pose.get(pb.name, Matrix.Identity(3)) @ R).to_quaternion()
            if f:
                q.make_compatible(pb.rotation_quaternion)
            pb.rotation_quaternion = q
            pb.keyframe_insert('rotation_quaternion', frame=f, group=pb.name)
            if pb.name == 'hips':
                pb.location = R.inverted() @ loc
                pb.keyframe_insert('location', frame=f, group=pb.name)
    tr = rig.animation_data.nla_tracks.new()
    tr.name = name
    st = tr.strips.new(name, 0, act)
    tr.mute = True
    rig.animation_data.action = None
    CLIPS.append((name, act, frames, seconds))


def K(*pairs):
    return list(pairs)


# -- run: a panicked sprint, all knees and elbows -------------------------------------------------
leg = {
    'thigh_R': {'rx': K((0, 42), (.10, 16), (.22, -22), (.32, -32), (.45, 10), (.58, 68), (.72, 94), (.86, 78)), 'ry': K((0, 0), (.3, -4), (.6, -7), (.8, -3))},
    'shin_R': {'rx': K((0, -20), (.10, -36), (.22, -12), (.32, -66), (.45, -126), (.58, -122), (.72, -88), (.86, -38))},
    'foot_R': {'rx': K((0, 12), (.10, 14), (.22, -42), (.32, -46), (.45, -22), (.6, 0), (.8, 14))},
    'toe_R': {'rx': K((0, 8), (.12, 0), (.20, 34), (.28, 0), (.6, 0))},
    'uparm_R': {'rx': K((0, -72), (.12, -62), (.30, 0), (.50, 62), (.62, 58), (.80, -8)), 'ry': K((0, -26), (.25, -30), (.5, -10), (.75, -26)), 'rz': K((0, 0), (.5, 22))},
    'loarm_R': {'rx': K((0, 78), (.25, 92), (.5, 116), (.62, 112), (.80, 84))},
    'hand_R': {'rx': K((0, 12), (.5, -14))},
}
run = mirror(leg)
run.update({
    'hips': {'rx': K((0, -9), (.5, -9)), 'ry': K((.1, -6), (.6, 6)), 'rz': K((0, 13), (.5, -13)), 'x': K((.1, .012), (.6, -.012))},
    'spine': {'rx': K((0, -12), (.12, -15), (.36, -10), (.5, -12), (.62, -15), (.86, -10)), 'rz': K((0, -11), (.5, 11)), 'ry': K((.1, 3), (.6, -3))},
    'chest': {'rx': K((0, -9), (.5, -9)), 'rz': K((0, -20), (.5, 20)), 'ry': K((.1, 4), (.6, -4))},
    'neck': {'rx': K((0, 8), (.5, 8)), 'rz': K((0, 8), (.5, -8))},
    'head': {'rx': K((0, 16), (.12, 20), (.36, 13), (.5, 16), (.62, 20), (.86, 13)), 'rz': K((0, 9), (.5, -9)), 'ry': K((.1, -3), (.6, 3))},
    'hat': {'rx': K((.05, -14), (.3, 18), (.55, -14), (.8, 18)), 'ry': K((.15, 12), (.65, -12))},
    'pack': {'rx': K((.05, -7), (.28, 9), (.55, -7), (.78, 9)), 'rz': K((.1, 5), (.6, -5)), 'ry': K((.1, 4), (.6, -4))},
    'hair_R': {'ry': K((.05, -18), (.28, -52), (.55, -18), (.78, -52))},
    'hair_L': {'ry': K((.05, 18), (.28, 52), (.55, 18), (.78, 52))},
    'hair_B': {'rx': K((.05, -22), (.28, -58), (.55, -22), (.78, -58))},
})
FLIGHT = K((0, 0), (.11, -.004), (.21, 0), (.36, .085), (.5, 0), (.61, -.004), (.71, 0), (.86, .085))
clip('run', 0.5333, run, loop=True, ground=FLIGHT, calm=.55)

HAIR_UP = {'hair_R': {'ry': K((0, -30), (.3, -20), (.7, -85), (1, -40))}, 'hair_L': {'ry': K((0, 30), (.3, 20), (.7, 85), (1, 40))}, 'hair_B': {'rx': K((0, -30), (.3, -20), (.7, -95), (1, -40))}}

# -- jump: hurdler's split into a tuck -------------------------------------------------------------
jump = {
    'hips': {'rx': K((0, -8), (.25, -14), (.6, -20), (1, -10)), 'rz': K((0, -10), (.3, -16), (1, 0)), 'z': K((0, 0), (.5, .06), (1, -.02))},
    'spine': {'rx': K((0, -4), (.3, -8), (.6, -20), (1, -14)), 'rz': K((0, 8), (.4, 14), (1, 0))},
    'chest': {'rx': K((0, 2), (.3, 0), (.6, -14), (1, -9)), 'rz': K((0, 12), (.4, 18), (1, 0))},
    'neck': {'rx': K((0, 6), (1, 8))}, 'head': {'rx': K((0, 8), (.5, 30), (1, 16)), 'rz': K((0, -8), (.4, -14), (1, 0))},
    'thigh_L': {'rx': K((0, 88), (.25, 104), (.55, 98), (.8, 62), (1, 38)), 'ry': K((0, 4), (.5, 14), (1, 0))},
    'shin_L': {'rx': K((0, -86), (.25, -48), (.55, -70), (.8, -34), (1, -20))},
    'foot_L': {'rx': K((0, 6), (.4, 18), (1, 12))},
    'thigh_R': {'rx': K((0, -36), (.25, -44), (.55, 34), (.8, 40), (1, -6)), 'ry': K((0, -4), (.4, -34), (.7, -20), (1, 0))},
    'shin_R': {'rx': K((0, -14), (.25, -74), (.55, -126), (.8, -92), (1, -100))},
    'foot_R': {'rx': K((0, -44), (.4, -30), (1, -20))},
    'uparm_R': {'rx': K((0, 60), (.25, 128), (.55, 72), (1, 40)), 'ry': K((0, -14), (.3, -36), (.55, -88), (.8, -70), (1, -26))},
    'loarm_R': {'rx': K((0, 88), (.25, 34), (.55, 22), (1, 80))},
    'uparm_L': {'rx': K((0, -60), (.3, -46), (.55, 20), (1, -40)), 'ry': K((0, 22), (.3, 66), (.55, 96), (.8, 74), (1, 26))},
    'loarm_L': {'rx': K((0, 70), (.3, 40), (.55, 24), (1, 70))},
    'hand_R': {'rx': K((0, 0), (.5, -20), (1, 0))}, 'hand_L': {'rx': K((0, 0), (.5, -20), (1, 0))},
    'hat': {'rx': K((0, -10), (.35, -24), (.75, 28), (1, 0))}, 'pack': {'rx': K((0, -4), (.35, -8), (.75, 22), (1, 0))}, **HAIR_UP,
}
clip('jump', 0.6, jump)

# -- vault: knees to chest, arms thrown up (used off car roofs) ---------------------------------------
vault = {
    'hips': {'rx': K((0, -6), (.5, -30), (1, -10)), 'z': K((0, 0), (.5, .10), (1, 0))},
    'spine': {'rx': K((0, 6), (.5, -26), (1, -12))}, 'chest': {'rx': K((0, 8), (.5, -20), (1, -9))}, 'neck': {'rx': K((0, 0), (1, 6))},
    'head': {'rx': K((0, 4), (.5, 44), (1, 18))},
    'thigh_L': {'rx': K((0, -20), (.3, 90), (.6, 122), (1, 38)), 'ry': K((0, 6), (.5, 16), (1, 0))}, 'shin_L': {'rx': K((0, -20), (.3, -110), (.6, -124), (1, -20))},
    'thigh_R': {'rx': K((0, -30), (.3, 84), (.6, 116), (1, 0)), 'ry': K((0, -6), (.5, -16), (1, 0))}, 'shin_R': {'rx': K((0, -10), (.3, -112), (.6, -128), (1, -90))},
    'foot_L': {'rx': K((0, -40), (.5, 0), (1, 10))}, 'foot_R': {'rx': K((0, -40), (.5, 0), (1, -10))},
    'uparm_R': {'rx': K((0, 150), (.3, 160), (.6, 84), (1, 40)), 'ry': K((0, -20), (.5, -30), (1, -20))}, 'loarm_R': {'rx': K((0, 20), (.5, 30), (1, 80))},
    'uparm_L': {'rx': K((0, 150), (.3, 160), (.6, 84), (1, -30)), 'ry': K((0, 20), (.5, 30), (1, 20))}, 'loarm_L': {'rx': K((0, 20), (.5, 30), (1, 70))},
    'hat': {'rx': K((0, -20), (.4, -24), (.8, 30), (1, 0))}, 'pack': {'rx': K((0, -8), (.4, -10), (.8, 26), (1, 0))}, **HAIR_UP,
}
clip('vault', 0.6, vault)

# -- slide: one leg out, one tucked, hand trailing -------------------------------------------------------
j = lambda a, b=2.0: K((0, a), (.25, a + b), (.5, a - b * .6), (.75, a + b * .5))
slide = {
    'hips': {'rx': j(58, 1.5), 'rz': j(-14), 'ry': j(-8), 'z': j(-.60, .008)},
    'spine': {'rx': j(-10)}, 'chest': {'rx': j(-14), 'rz': j(16)}, 'neck': {'rx': j(-12)}, 'head': {'rx': j(-22), 'rz': j(4)},
    'thigh_R': {'rx': j(26), 'ry': j(-7)}, 'shin_R': {'rx': j(-7)}, 'foot_R': {'rx': j(6, 4)},
    'thigh_L': {'rx': j(52), 'ry': j(26)}, 'shin_L': {'rx': j(-112)}, 'foot_L': {'rx': j(-26)},
    'uparm_L': {'rx': j(-66), 'ry': j(42)}, 'loarm_L': {'rx': j(14)}, 'hand_L': {'rx': j(-40)},
    'uparm_R': {'rx': j(72, 6), 'ry': j(-58, 6)}, 'loarm_R': {'rx': j(34, 5)},
    'hat': {'rx': j(20, 12)}, 'pack': {'rx': j(-6, 4)}, 'hair_R': {'ry': j(-56, 14)}, 'hair_L': {'ry': j(56, -14)}, 'hair_B': {'rx': j(-60, 14)},
}
clip('slide', 0.3, slide, loop=True)

# -- trip: down on one hand and straight back up -----------------------------------------------------------
trip = {
    'hips': {'rx': K((0, -20), (.18, -48), (.42, -62), (.7, -30), (1, -9)), 'z': K((0, -.02), (.2, -.16), (.45, -.34), (.72, -.16), (1, -.04)), 'rz': K((0, 8), (.3, 22), (.6, -8), (1, 0)), 'ry': K((0, 0), (.3, 12), (1, 0))},
    'spine': {'rx': K((0, -8), (.2, -30), (.45, -26), (1, -12))}, 'chest': {'rx': K((0, 10), (.2, -20), (.5, -14), (1, -9)), 'rz': K((0, -10), (.4, 22), (1, 0))},
    'neck': {'rx': K((0, -20), (.15, -30), (.45, 26), (1, 8))}, 'head': {'rx': K((0, -30), (.15, -44), (.45, 34), (1, 16)), 'rz': K((0, 10), (.4, -20), (1, 0))},
    'thigh_R': {'rx': K((0, 20), (.2, 82), (.45, 118), (.7, 40), (1, -10))}, 'shin_R': {'rx': K((0, -50), (.2, -96), (.45, -118), (.7, -50), (1, -30))}, 'foot_R': {'rx': K((0, 0), (.45, 18), (1, 0))},
    'thigh_L': {'rx': K((0, -30), (.2, 0), (.45, -6), (.7, 74), (1, 66))}, 'shin_L': {'rx': K((0, -90), (.2, -40), (.45, -38), (.7, -110), (1, -110))}, 'foot_L': {'rx': K((0, -30), (.45, -30), (1, 0))},
    'uparm_R': {'rx': K((0, 120), (.2, 150), (.45, 118), (.7, 40), (1, -30)), 'ry': K((0, -60), (.2, -34), (.45, -10), (1, -20))}, 'loarm_R': {'rx': K((0, 30), (.2, 20), (.45, 10), (1, 80))},
    'uparm_L': {'rx': K((0, 60), (.2, -60), (.45, -84), (.7, -20), (1, 50)), 'ry': K((0, 90), (.2, 80), (.45, 50), (1, 16))}, 'loarm_L': {'rx': K((0, 40), (.2, 30), (.45, 40), (1, 90))},
    'hat': {'rx': K((0, 30), (.2, -40), (.5, 20), (1, 0))}, 'pack': {'rx': K((0, -20), (.2, -46), (.45, 10), (1, 0))}, **HAIR_UP,
}
clip('trip', 0.6, trip)

# -- fall: legs go, and that is that ----------------------------------------------------------------------------
fall = {
    'hips': {'rx': K((0, -20), (.2, -40), (.45, -22), (.7, -10), (1, -8)), 'z': K((0, 0), (.2, -.18), (.42, -.44), (.55, -.40), (.7, -.45), (1, -.45))},
    'spine': {'rx': K((0, -8), (.25, -28), (.5, -34), (.75, -20), (1, -26))}, 'chest': {'rx': K((0, 6), (.25, -22), (.5, -30), (.75, -18), (1, -24))},
    'neck': {'rx': K((0, -10), (.3, 10), (.6, -20), (1, -24))}, 'head': {'rx': K((0, -20), (.3, 20), (.6, -26), (1, -30)), 'rz': K((0, 0), (1, 6))},
    'thigh_R': {'rx': K((0, 30), (.2, 40), (.42, 32), (1, 18)), 'ry': K((0, -4), (1, -10))}, 'shin_R': {'rx': K((0, -50), (.2, -90), (.42, -118), (1, -106))}, 'foot_R': {'rx': K((0, 0), (.42, -56), (1, -60))},
    'thigh_L': {'rx': K((0, -20), (.2, 10), (.42, 28), (1, 14)), 'ry': K((0, 4), (1, 10))}, 'shin_L': {'rx': K((0, -60), (.2, -80), (.42, -112), (1, -102))}, 'foot_L': {'rx': K((0, -30), (.42, -56), (1, -60))},
    'uparm_R': {'rx': K((0, 110), (.25, 90), (.5, 66), (1, 56)), 'ry': K((0, -50), (.3, -30), (1, -8))}, 'loarm_R': {'rx': K((0, 20), (.5, 10), (1, 8))},
    'uparm_L': {'rx': K((0, 80), (.25, 100), (.5, 62), (1, 54)), 'ry': K((0, 60), (.3, 30), (1, 8))}, 'loarm_L': {'rx': K((0, 30), (.5, 12), (1, 10))},
    'hat': {'rx': K((0, 30), (.3, -40), (.6, 24), (.8, -8), (1, 0))}, 'pack': {'rx': K((0, -20), (.3, -30), (.5, 24), (1, 0))},
    'hair_R': {'ry': K((0, -60), (.5, -10), (1, 8))}, 'hair_L': {'ry': K((0, 60), (.5, 10), (1, -8))}, 'hair_B': {'rx': K((0, -60), (.5, 10), (1, 30))},
}
clip('fall', 1.0, fall)

# -- drop: over the rail on one hand, and down the middle of the stairs. 0 is astride the rail, 1 is the floor ----------------
drop = {
    'hips': {'rx': K((0, -6), (.12, 4), (.24, 8), (.40, -26), (.55, -64), (.75, -60), (.90, -34), (1, -30)), 'ry': K((0, 40), (.12, 26), (.24, 8), (.42, -8), (.62, 5), (1, 0)), 'rz': K((0, 10), (.24, -14), (.5, 9), (.8, -5), (1, 0)), 'y': K((0, 0), (.3, 0), (.55, -.12), (.75, -.12), (1, 0))},
    'spine': {'rx': K((0, -4), (.24, 6), (.55, 6), (.75, 4), (.92, -16), (1, -20)), 'ry': K((0, 8), (.3, -4), (1, 0))}, 'chest': {'rx': K((0, 0), (.24, 8), (.55, 10), (.75, 8), (1, -10)), 'rz': K((0, -14), (.24, 16), (.5, -8), (1, 0))},
    'neck': {'rx': K((0, -6), (.24, 4), (.55, 16), (.8, 8), (1, -6))}, 'head': {'rx': K((0, -14), (.24, -4), (.55, 26), (.8, 10), (1, -10)), 'rz': K((0, 8), (.24, -12), (.6, 6), (1, 0))},
    'thigh_R': {'rx': K((0, 62), (.12, 74), (.24, 38), (.40, 6), (.55, -14), (.75, -6), (.90, 40), (1, 52)), 'ry': K((0, 24), (.12, 14), (.24, -8), (.55, -16), (.78, -30), (1, -18))},
    'shin_R': {'rx': K((0, -34), (.12, -70), (.24, -84), (.40, -62), (.55, -46), (.75, -58), (.90, -68), (1, -46))}, 'foot_R': {'rx': K((0, -20), (.24, -40), (.75, -38), (1, 6))},
    'thigh_L': {'rx': K((0, 72), (.12, 66), (.24, 12), (.40, -8), (.55, -6), (.75, 4), (.90, 52), (1, 58)), 'ry': K((0, 50), (.12, 42), (.24, 12), (.55, 26), (.78, 29), (1, 20))},
    'shin_L': {'rx': K((0, -16), (.12, -26), (.24, -30), (.40, -60), (.55, -68), (.75, -48), (.90, -78), (1, -54))}, 'foot_L': {'rx': K((0, -30), (.24, -44), (.75, -36), (1, 6))},
    'uparm_R': {'rx': K((0, -10), (.12, -30), (.20, -24), (.30, 10), (.55, 20), (.90, 0), (1, -8)), 'ry': K((0, -62), (.12, -58), (.20, -96), (.29, -166), (.38, -158), (.55, -126), (.75, -88), (.90, -124), (1, -100))},
    'loarm_R': {'rx': K((0, 8), (.24, 4), (.40, 14), (.55, 24), (.90, 30), (1, 22))}, 'hand_R': {'rx': K((0, -64), (.18, -54), (.28, 8), (1, 0))},
    'uparm_L': {'rx': K((0, 24), (.24, 10), (.55, 16), (.9, 0), (1, -8)), 'ry': K((0, 122), (.24, 84), (.40, 66), (.55, 78), (.75, 104), (.90, 118), (1, 100))}, 'loarm_L': {'rx': K((0, 30), (.24, 42), (.55, 28), (.90, 34), (1, 22))}, 'hand_L': {'rx': K((0, -20), (1, -10))},
    'hat': {'rx': K((0, 4), (.24, -16), (.45, 14), (.8, 20), (1, -8))}, 'pack': {'rx': K((0, -6), (.24, 8), (.5, 20), (.8, 24), (1, 0))},
    'hair_R': {'ry': K((0, -30), (.3, -66), (.6, -64), (.8, -50), (1, -60))}, 'hair_L': {'ry': K((0, 30), (.3, 66), (.6, 58), (.8, 54), (1, 60))}, 'hair_B': {'rx': K((0, -30), (.3, -44), (.6, -34), (.8, -26), (1, -36))},
}
clip('drop', 1.4667, drop)

# -- crouch: the floor. Everything goes into the knees, stays there a moment, and comes back out as a sprint ----------------
crouch = {
    'hips': {'rx': K((0, -30), (.14, -42), (.3, -36), (.55, -40), (.76, -54), (1, -38)), 'rz': K((0, 0), (.14, 6), (.55, 6), (.8, -14), (1, -14)), 'ry': K((0, 0), (.14, 3), (.55, 3), (1, 0)), 'y': K((0, 0), (.14, -.10), (.55, -.10), (.78, -.02), (1, .10))},
    'spine': {'rx': K((0, -20), (.14, -30), (.3, -22), (.55, -22), (.8, -16), (1, -12)), 'rz': K((0, 0), (.55, 0), (1, 10))}, 'chest': {'rx': K((0, -10), (.14, -18), (.3, -10), (.55, -10), (1, -9)), 'rz': K((0, 0), (.55, 0), (1, 18))},
    'neck': {'rx': K((0, -6), (.14, -12), (.3, 4), (.55, 20), (1, 12))}, 'head': {'rx': K((0, -10), (.14, -20), (.3, 0), (.55, 24), (1, 22)), 'rz': K((0, 0), (1, -10))},
    'thigh_R': {'rx': K((0, 52), (.14, 116), (.3, 110), (.55, 112), (.8, 46), (1, -34)), 'ry': K((0, -18), (.14, -36), (.55, -34), (.8, -12), (1, 0))},
    'shin_R': {'rx': K((0, -46), (.14, -126), (.3, -122), (.55, -124), (.8, -78), (1, -18))}, 'foot_R': {'rx': K((0, 6), (.14, 30), (.55, 28), (.8, -10), (1, -44))}, 'toe_R': {'rx': K((0, 0), (.7, 10), (1, 32))},
    'thigh_L': {'rx': K((0, 58), (.14, 120), (.3, 114), (.55, 116), (.8, 126), (1, 104)), 'ry': K((0, 20), (.14, 38), (.55, 36), (.8, 14), (1, 4))},
    'shin_L': {'rx': K((0, -54), (.14, -130), (.3, -126), (.55, -128), (.8, -128), (1, -108))}, 'foot_L': {'rx': K((0, 6), (.14, 30), (.55, 28), (1, 8))},
    'uparm_R': {'rx': K((0, -8), (.14, -30), (.3, -18), (.55, -22), (.8, 40), (1, 62)), 'ry': K((0, -100), (.14, -84), (.3, -78), (.55, -74), (.8, -34), (1, -22))}, 'loarm_R': {'rx': K((0, 22), (.14, 8), (.3, 20), (.55, 24), (.8, 90), (1, 108))},
    'uparm_L': {'rx': K((0, -8), (.14, -30), (.3, -18), (.55, -22), (.8, -56), (1, -70)), 'ry': K((0, 100), (.14, 84), (.3, 78), (.55, 74), (.8, 40), (1, 26))}, 'loarm_L': {'rx': K((0, 22), (.14, 8), (.3, 20), (.55, 24), (.8, 60), (1, 78))},
    'hand_R': {'rx': K((0, 0), (.14, -44), (.55, -30), (1, 0))}, 'hand_L': {'rx': K((0, 0), (.14, -44), (.55, -30), (1, 0))},
    'hat': {'rx': K((0, 24), (.16, -34), (.34, 14), (.55, 0), (.8, -12), (1, 14))}, 'pack': {'rx': K((0, 26), (.14, -12), (.32, 12), (.55, 0), (1, 8))},
    'hair_R': {'ry': K((0, -60), (.16, -10), (.34, -40), (.55, -16), (1, -46))}, 'hair_L': {'ry': K((0, 60), (.16, 10), (.34, 40), (.55, 16), (1, 46))}, 'hair_B': {'rx': K((0, -36), (.16, 6), (.34, -40), (.55, -10), (1, -50))},
}
clip('crouch', .6522, crouch, ground=K((0, 0), (1, 0)))

# -- idle: gripping the straps, not a morning person ---------------------------------------------------------------
br = lambda a, b: K((0, a), (.5, a + b))
idle = {
    'hips': {'x': K((0, .012), (.5, .016)), 'ry': br(-2.5, .4), 'rz': br(6, 0), 'z': br(-.006, -.003)}, 'spine': {'rx': br(-3, 1), 'ry': br(2.5, 0)}, 'chest': {'rx': br(-2, 1.6)},
    'neck': {'rx': br(-4, 0)}, 'head': {'rx': K((0, -2), (.3, -4), (.55, -3), (.62, 3), (.9, 0)), 'ry': br(5, 1), 'rz': K((0, -4), (.55, -4), (.65, -12), (.9, -10))},
    'thigh_R': {'rx': br(1, 0), 'ry': br(-3, 0)}, 'shin_R': {'rx': br(-3, 0)}, 'thigh_L': {'rx': br(10, 0), 'ry': br(6, 0)}, 'shin_L': {'rx': br(-18, 0)}, 'foot_L': {'rx': br(8, 0), 'rz': br(12, 0)},
    'uparm_R': {'rx': br(22, 1.5), 'ry': br(-16, 0)}, 'loarm_R': {'rx': br(128, 1), 'ry': br(26, 0)}, 'hand_R': {'rx': br(10, 0)},
    'uparm_L': {'rx': br(20, 1.5), 'ry': br(17, 0)}, 'loarm_L': {'rx': br(126, 1), 'ry': br(-26, 0)}, 'hand_L': {'rx': br(10, 0)}, 'hat': {'rx': br(0, 4)},
    'hair_R': {'ry': br(-4, -3)}, 'hair_L': {'ry': br(4, 3)}, 'hair_B': {'rx': br(-4, -3)},
}
clip('idle', 2.4, idle, loop=True)

# -- hang: swinging on a train strap ----------------------------------------------------------------------------------
hang = {
    'hips': {'rx': K((0, -16), (.35, 10), (.7, 34), (1, -4)), 'z': K((0, 0), (1, 0)), 'rz': K((0, -12), (.5, 14), (1, 0))}, 'spine': {'rx': K((0, -2), (.6, 14), (1, -10))}, 'chest': {'rx': K((0, 6), (.6, 10), (1, -8)), 'ry': K((0, 12), (1, 0))},
    'neck': {'rx': K((0, 0), (1, 6))}, 'head': {'rx': K((0, 10), (.6, -26), (1, 12))},
    'thigh_R': {'rx': K((0, -36), (.35, 30), (.7, 66), (1, 20)), 'ry': K((0, -4), (.5, -14), (1, 0))}, 'shin_R': {'rx': K((0, -50), (.35, -60), (.7, -24), (1, -40))},
    'thigh_L': {'rx': K((0, 40), (.35, 66), (.7, 86), (1, 38)), 'ry': K((0, 4), (.5, 12), (1, 0))}, 'shin_L': {'rx': K((0, -90), (.35, -70), (.7, -30), (1, -20))}, 'foot_L': {'rx': K((0, -20), (1, 10))}, 'foot_R': {'rx': K((0, -30), (1, 0))},
    'uparm_R': {'rx': K((0, 156), (.35, 168), (.7, 150), (1, 50)), 'ry': K((0, -6), (1, -14))}, 'loarm_R': {'rx': K((0, 26), (.35, 6), (.7, 10), (1, 70))}, 'hand_R': {'rx': K((0, 20), (1, 0))},
    'uparm_L': {'rx': K((0, -20), (.5, 24), (1, -20)), 'ry': K((0, 34), (.5, 72), (1, 24))}, 'loarm_L': {'rx': K((0, 40), (1, 60))},
    'hat': {'rx': K((0, -10), (.5, 26), (1, 0))}, 'pack': {'rx': K((0, 10), (.5, -14), (1, 0))}, **HAIR_UP,
}
clip('hang', 0.6, hang)

# -- reach: the lunge for the time clock / the bus door -------------------------------------------------------------------
reach = {
    'hips': {'rx': K((0, -10), (.3, -28), (1, -32)), 'rz': K((0, -10), (.4, 26), (1, 30)), 'z': K((0, 0), (.4, .05), (1, .02))}, 'spine': {'rx': K((0, -8), (.4, -18), (1, -20)), 'rz': K((0, 0), (.4, 12), (1, 14))}, 'chest': {'rx': K((0, 0), (.4, -12), (1, -14)), 'rz': K((0, -10), (.4, 20), (1, 24))},
    'neck': {'rx': K((0, 8), (1, 16)), 'rz': K((0, 0), (1, -20))}, 'head': {'rx': K((0, 16), (1, 34)), 'rz': K((0, 0), (1, -26))},
    'thigh_R': {'rx': K((0, -30), (.4, -58), (1, -62)), 'ry': K((0, 0), (1, -6))}, 'shin_R': {'rx': K((0, -30), (.4, -34), (1, -20))}, 'foot_R': {'rx': K((0, -30), (1, -50))},
    'thigh_L': {'rx': K((0, 70), (.4, 92), (1, 84)), 'ry': K((0, 0), (1, 6))}, 'shin_L': {'rx': K((0, -90), (.4, -52), (1, -34))}, 'foot_L': {'rx': K((0, 0), (1, 14))},
    'uparm_R': {'rx': K((0, 40), (.35, 136), (1, 142)), 'ry': K((0, -20), (.4, 2), (1, 4))}, 'loarm_R': {'rx': K((0, 100), (.35, 8), (1, 2))}, 'hand_R': {'rx': K((0, 0), (.4, 20), (1, 24))},
    'uparm_L': {'rx': K((0, -40), (.4, -70), (1, -76)), 'ry': K((0, 20), (.4, 48), (1, 56))}, 'loarm_L': {'rx': K((0, 80), (.4, 20), (1, 14))},
    'hat': {'rx': K((0, 0), (.4, 30), (1, 24))}, 'pack': {'rx': K((0, 0), (.4, 20), (1, 12))}, 'hair_R': {'ry': K((0, -20), (1, -70))}, 'hair_L': {'ry': K((0, 20), (1, 70))}, 'hair_B': {'rx': K((0, -20), (1, -80))},
}
clip('reach', 0.4, reach)

# -- lunge: both arms out, after a bus. In the air until .6, and along the road on her front from there -------------------------------------------
lunge = {
    'hips': {'rx': K((0, -16), (.16, -54), (.34, -70), (.52, -82), (.62, -89), (1, -89)), 'rz': K((0, -8), (.3, 6), (.7, 0), (1, 0)), 'ry': K((0, 0), (.35, -7), (.62, 0), (1, 0)), 'z': K((0, .02), (.2, -.10), (.4, -.30), (.52, -.55), (.61, -.725), (1, -.735))},
    'spine': {'rx': K((0, -8), (.25, 2), (.5, 10), (.66, 14), (1, 5))}, 'chest': {'rx': K((0, -6), (.25, 4), (.5, 10), (.66, 13), (1, 3)), 'rz': K((0, -10), (.3, 8), (.66, 0))},
    'neck': {'rx': K((0, 10), (.25, 22), (.62, 24), (1, 8))}, 'head': {'rx': K((0, 18), (.25, 34), (.62, 32), (.8, 14), (1, -14)), 'rz': K((0, 0), (.8, 0), (1, 16))},
    'thigh_R': {'rx': K((0, -34), (.2, -30), (.45, -16), (.62, -4), (1, -2)), 'ry': K((0, 0), (.6, -8), (1, -10))}, 'shin_R': {'rx': K((0, -14), (.22, -30), (.44, -58), (.62, -34), (.78, -46), (1, -8))}, 'foot_R': {'rx': K((0, -44), (.6, -50), (1, -56))},
    'thigh_L': {'rx': K((0, 66), (.16, 40), (.34, 10), (.6, -2), (1, -2)), 'ry': K((0, 0), (.6, 8), (1, 10))}, 'shin_L': {'rx': K((0, -88), (.18, -84), (.36, -44), (.62, -16), (.76, -30), (1, -6))}, 'foot_L': {'rx': K((0, -10), (.4, -44), (1, -56))},
    'uparm_R': {'rx': K((0, 60), (.14, 128), (.30, 164), (.62, 170), (1, 172)), 'ry': K((0, -14), (.3, -5), (1, -12))}, 'loarm_R': {'rx': K((0, 84), (.14, 40), (.30, 6), (1, 5))}, 'hand_R': {'rx': K((0, 0), (.3, 16), (.6, 10), (1, -6))},
    'uparm_L': {'rx': K((0, -10), (.14, 88), (.30, 156), (.62, 168), (1, 170)), 'ry': K((0, 14), (.3, 9), (1, 14))}, 'loarm_L': {'rx': K((0, 96), (.14, 66), (.32, 10), (1, 6))}, 'hand_L': {'rx': K((0, 0), (.3, 16), (.6, 10), (1, -6))},
    'hat': {'rx': K((0, -8), (.3, -20), (.6, 10), (.7, 34), (.86, -6), (1, 0))}, 'pack': {'rx': K((0, -6), (.3, -14), (.6, -4), (.68, 20), (.84, -4), (1, 0))}, **HAIR_UP,
}
clip('lunge', 0.6, lunge)

# -- bike: standing on the pedals. Legs are solved to the crank so the feet stay put. ---------------------------------------------
CRANK, CRANK_R, L1, L2 = V(0, .02, .30), .165, .3753, .3714


def bike_pose(t):
    a = TAU * t
    hz, hy = .985 + .012 * math.cos(2 * a), -.17
    pose = {}
    R = lambda x=0, y=0, z=0: (Euler((math.radians(x), 0, 0)).to_matrix() @ Euler((0, math.radians(y), 0)).to_matrix() @ Euler((0, 0, math.radians(z))).to_matrix())
    sway = 6 * math.sin(a)
    pose['hips'] = R(-34, sway * .7, sway * .4)
    pose['spine'] = R(-20, -sway * .3)
    pose['chest'] = R(-10, -sway * .2)
    pose['neck'] = R(20)
    pose['head'] = R(36 + 3 * math.cos(2 * a), sway * -.2)
    loc = V(sway * -.004, hy, hz - .86)
    for s, sx, ph in (('R', 1, 0), ('L', -1, math.pi)):
        ped = CRANK + V(.10 * sx, -math.sin(a + ph) * -CRANK_R, math.cos(a + ph) * CRANK_R)
        ankle = ped + V(0, -.055, .115)
        H = Matrix.Translation(loc) @ Matrix.Translation(V(0, 0, .86)) @ pose['hips'].to_4x4() @ Matrix.Translation(V(0, 0, -.86))
        hip = H @ V(.085 * sx, 0, .84)
        d = V(0, ankle.y - hip.y, ankle.z - hip.z)
        D = min(d.length, (L1 + L2) * .999)
        base = math.atan2(d.y, -d.z)
        k = math.acos(max(-1, min(1, (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D))))
        knee = math.acos(max(-1, min(1, (L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2))))
        th = base + k
        pose['thigh_' + s] = R(math.degrees(th) + 34, -3 * sx)
        pose['shin_' + s] = R(-(180 - math.degrees(knee)))
        foot = -(math.degrees(th) - (180 - math.degrees(knee))) - 10 + 14 * math.sin(a + ph)
        pose['foot_' + s] = R(foot)
        pose['uparm_' + s] = R(96 + 3 * math.cos(2 * a), -13 * sx)
        pose['loarm_' + s] = R(26 - 6 * math.cos(2 * a + ph))
        pose['hand_' + s] = R(16)
        pose['hair_' + s] = R(0, -(48 + 16 * math.sin(3 * a)) * sx)
    pose['hair_B'] = R(-62 + 16 * math.cos(3 * a))
    pose['hat'] = R(16 + 14 * math.cos(2 * a))
    pose['pack'] = R(4 * math.cos(2 * a), sway * .4)
    return pose, loc


def sampled(name, seconds, fn):
    frames = round(seconds * FPS)
    act = bpy.data.actions.new(name)
    rig.animation_data.action = act
    for f in range(frames + 1):
        pose, loc = fn(f / frames)
        for pb in rig.pose.bones:
            R_ = REST[pb.name]
            q = (R_.inverted() @ pose.get(pb.name, Matrix.Identity(3)) @ R_).to_quaternion()
            if f:
                q.make_compatible(pb.rotation_quaternion)
            pb.rotation_quaternion = q
            pb.keyframe_insert('rotation_quaternion', frame=f, group=pb.name)
            if pb.name == 'hips':
                pb.location = R_.inverted() @ loc
                pb.keyframe_insert('location', frame=f, group=pb.name)
    tr = rig.animation_data.nla_tracks.new()
    tr.name = name
    tr.strips.new(name, 0, act)
    tr.mute = True
    rig.animation_data.action = None
    CLIPS.append((name, act, frames, seconds))


sampled('bike', 0.6, bike_pose)

# ---------------------------------------------------------------------------
# After work. Here the feet are told where to be, and the legs find a way
# ---------------------------------------------------------------------------
R3 = lambda x=0, y=0, z=0: (Euler((math.radians(x), 0, 0)).to_matrix() @ Euler((0, math.radians(y), 0)).to_matrix() @ Euler((0, 0, math.radians(z))).to_matrix())


def step_to(pose, loc, s, ankle, tip, lean, out=0):
    """One leg: hip to ankle by way of the knee. tip: how far the heel is off the ground, in degrees; lean: the pitch of the hips."""
    sx = 1 if s == 'R' else -1
    H = Matrix.Translation(loc) @ Matrix.Translation(V(0, 0, .86)) @ pose['hips'].to_4x4() @ Matrix.Translation(V(0, 0, -.86))
    hip = H @ V(.085 * sx, 0, .84)
    d = V(0, ankle.y - hip.y, ankle.z - hip.z)
    D = min(d.length, (L1 + L2) * .9995)
    k = math.acos(max(-1, min(1, (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D))))
    bend = math.pi - math.acos(max(-1, min(1, (L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2))))
    th = math.atan2(d.y, -d.z) + k
    pose['thigh_' + s] = R3(math.degrees(th) - lean, -out * sx)
    pose['shin_' + s] = R3(-math.degrees(bend))
    pose['foot_' + s] = R3(-math.degrees(th - bend) - tip, 0, -4 * sx)
    pose['toe_' + s] = R3(max(0, tip) * .7)


def tread(u, front, back, stance, high, roll):
    """Where an ankle is, u of the way through its step: down and carried back, then up and through. -> y, z, heel"""
    u %= 1
    if u < stance:
        k = u / stance
        tip = roll * smoothstep(.55, 1, k) - 10 * smoothstep(.10, 0, k)
        return front + (back - front) * k, .095 + .125 * math.sin(math.radians(max(tip, 0))), tip
    k = (u - stance) / (1 - stance)
    e = k * k * (3 - 2 * k)
    tip = roll * (1 - smoothstep(0, .55, k)) - 10 * smoothstep(.7, 1, k)
    return back + (front - back) * e, .095 + .125 * math.sin(math.radians(roll)) * (1 - e) + high * math.sin(math.pi * k), tip


# -- push: uphill, and it is heavier than she is. Her own ground is the slope, so all of this leans with it: .58 m/s -----
def push_pose(t):
    a = TAU * t
    heave = math.cos(2 * a + .9)
    lean = -57 - 2.5 * heave
    pose = {'hips': R3(lean, 3 * math.sin(a), 5 * math.sin(a)), 'spine': R3(-9 - 2 * heave, 0, -3 * math.sin(a)), 'chest': R3(-7 + 2 * heave, 0, -3 * math.sin(a))}
    pose['neck'] = R3(13)
    pose['head'] = R3(21 - 4 * heave, 0, 5)
    loc = V(.012 * math.sin(a), .030 * heave, -.165 + .012 * heave)
    for s, sx, ph in (('R', 1, 0), ('L', -1, .5)):
        y, z, tip = tread(t + ph, .20, -.40, .62, .075, 38)
        step_to(pose, loc, s, V(.09 * sx, y, z), tip, lean, 3)
        pose['uparm_' + s] = R3(147 - 3 * heave, -7 * sx)
        pose['loarm_' + s] = R3(9 + 3 * heave)
        pose['hand_' + s] = R3(60)
        pose['hair_' + s] = R3(0, -(8 + 4 * heave) * sx)
    pose['hair_B'] = R3(34)
    pose['hat'] = R3(-10 + 5 * heave)
    pose['pack'] = R3(-10 + 3 * heave, 2 * math.sin(a))
    return pose, loc


sampled('push', 1.6667, push_pose)


# -- trudge: home. .80 m a second, and every one of them counted ------------------------------------------------------------------
def trudge_pose(t):
    a = TAU * t
    sink = math.cos(2 * a - .5)
    lean = -5
    pose = {'hips': R3(lean, 2.5 * math.sin(a), 6 * math.cos(a)), 'spine': R3(-10 - 1.5 * sink, 0, -5 * math.cos(a)), 'chest': R3(-9, 0, -5 * math.cos(a))}
    pose['neck'] = R3(-11)
    pose['head'] = R3(-10 - 3 * sink, 1.5 * math.sin(a), 2 * math.cos(a))
    loc = V(.014 * math.sin(a), 0, -.040 - .014 * sink)
    for s, sx, ph in (('R', 1, 0), ('L', -1, .5)):
        y, z, tip = tread(t + ph, .28, -.32, .60, .045, 30)
        step_to(pose, loc, s, V(.088 * sx, y, z), tip, lean, 1)
        swing = -math.cos(a + (0 if s == 'R' else math.pi))
        pose['uparm_' + s] = R3(9 + 11 * swing, -4 * sx)
        pose['loarm_' + s] = R3(13 + 5 * swing)
        pose['hand_' + s] = R3(6)
        pose['hair_' + s] = R3(0, (5 + 4 * sink) * sx * .5)
    pose['hair_B'] = R3(10 + 5 * sink)
    pose['hat'] = R3(-4 * sink)
    pose['pack'] = R3(5 + 3 * sink, 2 * math.sin(a), 3 * math.sin(a))
    return pose, loc


sampled('trudge', 1.25, trudge_pose)

# -- weary: on her feet, and that is all that can be said for it ---------------------------------------------------------------------
weary = {
    'hips': {'x': br(.012, .004), 'ry': br(-2, .3), 'rx': br(-2, 0)}, 'spine': {'rx': br(-6, 1.2), 'ry': br(2, 0)}, 'chest': {'rx': br(-6, 1.6)},
    'neck': {'rx': br(-4, -1)}, 'head': {'rx': br(3, -2), 'rz': br(-2, 1)},
    'thigh_R': {'rx': br(3, 0), 'ry': br(-3, 0)}, 'shin_R': {'rx': br(-4, 0)}, 'foot_R': {'rx': br(3, 0)}, 'thigh_L': {'rx': br(9, 0), 'ry': br(5, 0)}, 'shin_L': {'rx': br(-15, 0)}, 'foot_L': {'rx': br(8, 0), 'rz': br(8, 0)},
    'uparm_R': {'rx': br(4, 1), 'ry': br(-5, 0)}, 'loarm_R': {'rx': br(12, 1)}, 'hand_R': {'rx': br(8, 0)}, 'uparm_L': {'rx': br(6, 1), 'ry': br(5, 0)}, 'loarm_L': {'rx': br(14, 1)}, 'hand_L': {'rx': br(8, 0)},
    'hat': {'rx': br(-2, 2)}, 'hair_R': {'ry': br(3, -2)}, 'hair_L': {'ry': br(-3, 2)}, 'hair_B': {'rx': br(12, 3)}, 'pack': {'rx': br(4, 1)},
}
clip('weary', 3.3333, weary, loop=True)


# -- type: hands that would know the way without her -------------------------------------------------------------------------------------
def type_pose(t):
    a = TAU * t
    tap = lambda ph: max(0, math.sin(a * 8 + ph)) ** 2
    pose = {'hips': R3(-3), 'spine': R3(-9 - math.sin(a)), 'chest': R3(-10 - math.sin(a)), 'neck': R3(6), 'head': R3(7 + 1.5 * math.sin(a * 2), 0, 2 * math.sin(a))}
    for s, sx, ph in (('R', 1, 0), ('L', -1, 2.2)):
        pose['thigh_' + s] = R3(88, -4 * sx)
        pose['shin_' + s] = R3(-92)
        pose['foot_' + s] = R3(6)
        pose['uparm_' + s] = R3(40 - 2 * tap(ph), -3 * sx, 8 * sx)
        pose['loarm_' + s] = R3(68 + 5 * tap(ph), 0, 20 * sx)
        pose['hand_' + s] = R3(-8 + 16 * tap(ph + .6))
    pose['hat'] = R3(2 * math.sin(a * 8))
    pose['hair_B'] = R3(6)
    return pose, V(0, 0, -.38)


sampled('type', 1.6667, type_pose)

# -- topple: sitting on the edge of the bed, and then not. Over to her left, with the seat .47 m off the floor ------------------------------
topple = {
    'hips': {'ry': K((0, 2), (.24, 3), (.40, -12), (.56, -48), (.68, -90), (.76, -96), (.86, -88), (1, -90)), 'rx': K((0, -6), (.30, -8), (.60, -2), (1, 0)), 'rz': K((0, 0), (.60, -4), (1, 3)),
             'x': K((0, 0), (.40, 0), (.68, -.030), (1, -.030)), 'y': K((0, 0), (.4, 0), (.70, -.16), (1, -.18)), 'z': K((0, -.285), (.40, -.285), (.60, -.270), (.68, -.285), (.78, -.245), (.88, -.262), (1, -.258))},
    'spine': {'rx': K((0, -16), (.30, -20), (.60, -12), (1, -12)), 'ry': K((0, 0), (.40, -5), (.60, -6), (.72, 8), (1, 2))}, 'chest': {'rx': K((0, -14), (.30, -18), (.60, -10), (1, -10)), 'ry': K((0, 0), (.40, -4), (.60, -4), (.72, 8), (1, 2))},
    'neck': {'rx': K((0, -12), (.30, -18), (.60, -6), (1, -6)), 'ry': K((0, 0), (.56, 14), (.70, -6), (.80, 7), (1, 3))}, 'head': {'rx': K((0, -16), (.30, -24), (.60, -4), (1, -2)), 'ry': K((0, 0), (.56, 16), (.70, -4), (.80, 8), (1, 4)), 'rz': K((0, 0), (1, 0))},
    'thigh_R': {'rx': K((0, 84), (.40, 84), (.64, 62), (.80, 50), (1, 55)), 'ry': K((0, -5), (.5, -10), (.74, -2), (1, 4))}, 'shin_R': {'rx': K((0, -88), (.40, -86), (.64, -60), (.80, -92), (1, -84))}, 'foot_R': {'rx': K((0, -6), (.6, -20), (1, -22))},
    'thigh_L': {'rx': K((0, 86), (.40, 86), (.64, 70), (.80, 34), (1, 38)), 'ry': K((0, 5), (.6, 4), (1, -2))}, 'shin_L': {'rx': K((0, -90), (.40, -90), (.64, -72), (.80, -66), (1, -60))}, 'foot_L': {'rx': K((0, -6), (.6, -18), (1, -24))},
    'uparm_R': {'rx': K((0, 16), (.40, 14), (.58, 20), (.74, 62), (1, 58)), 'ry': K((0, -6), (.40, -10), (.58, -46), (.72, -12), (1, 14))}, 'loarm_R': {'rx': K((0, 34), (.58, 20), (.74, 52), (1, 62)), 'rz': K((0, 16), (1, 10))}, 'hand_R': {'rx': K((0, 6), (1, 8))},
    'uparm_L': {'rx': K((0, 16), (.40, 20), (.60, 74), (1, 88)), 'ry': K((0, 6), (.40, 12), (.60, 4), (1, -4))}, 'loarm_L': {'rx': K((0, 34), (.60, 46), (1, 66)), 'rz': K((0, -16), (1, 0))}, 'hand_L': {'rx': K((0, 6), (1, 10))},
    'hat': {'rx': K((0, 0), (1, 0)), 'ry': K((0, 0), (.50, 24), (.70, -30), (.82, 12), (1, 0))}, 'pack': {'rx': K((0, 0), (1, 0))},
    'hair_R': {'ry': K((0, 2), (.56, -34), (.72, 40), (1, 24))}, 'hair_L': {'ry': K((0, -2), (.56, -20), (.72, 10), (1, 4))}, 'hair_B': {'rx': K((0, 12), (.6, -10), (1, -6))},
}
clip('topple', 1.25, topple)

# ---------------------------------------------------------------------------
# From one scene to the next. Here the hands are told where to be as well
# ---------------------------------------------------------------------------
LIMBS = {}
for s in 'RL':
    LIMBS['arm_' + s] = ('uparm_' + s, 'loarm_' + s, 'hand_' + s, V(1, 0, 0))
    LIMBS['leg_' + s] = ('thigh_' + s, 'shin_' + s, 'foot_' + s, V(-1, 0, 0))


def axes(along, across):
    """A frame with one axis along the first, and another as near to the second as that leaves room for."""
    a = V(along).normalized()
    b = V(across)
    b = (b - a * b.dot(a)).normalized()
    return Matrix((a, b, a.cross(b))).transposed()


def put(pose, loc, limb, to, pole):
    """Bend an arm or a leg until the wrist or the ankle is where it is wanted. pole: which way the elbow or the knee points. Returns which way round the lower half of it is."""
    a, b, c, hinge = LIMBS[limb]
    M = fk(pose, loc)[J[a][2]]
    top = M @ V(J[a][0])
    d1, d2 = V(J[b][0]) - V(J[a][0]), V(J[c][0]) - V(J[b][0])
    l1, l2 = d1.length, d2.length
    way = V(to) - top
    D = min(max(way.length, abs(l1 - l2) + .02), (l1 + l2) * .9985)
    w = way.normalized()
    p = V(pole)
    p = (p - w * p.dot(w)).normalized()
    x = (l1 * l1 + D * D - l2 * l2) / (2 * D)
    mid = top + w * x + p * math.sqrt(max(0, l1 * l1 - x * x))
    n = p.cross(w)
    W1 = axes(mid - top, n) @ axes(d1, hinge).inverted()
    W2 = axes(top + w * D - mid, n) @ axes(d2, hinge).inverted()
    pose[a] = M.to_3x3().inverted() @ W1
    pose[b] = W1.inverted() @ W2
    return W2


def hold(pose, W, s, along, palm):
    """Which way her fingers point, and which way the palm of that hand faces."""
    sx = 1 if s == 'R' else -1
    pose['hand_' + s] = W.inverted() @ axes(along, palm) @ axes((0, 0, -1), (-sx, 0, 0)).inverted()


def stand(pose, W, s, pitch=0, turn=0, toe=0):
    """A foot: toes up by so many degrees, and turned out."""
    pose['foot_' + s] = W.inverted() @ R3(pitch, 0, turn)
    pose['toe_' + s] = R3(toe)


def step(pose, loc, s, to, pole, pitch=0, toe=0, turn=None):
    """An ankle where it is wanted, and the foot on the end of it: on the ground if need be, but never in it."""
    sx = 1 if s == 'R' else -1
    to = V(to)
    for _ in range(3):
        W = put(pose, loc, 'leg_' + s, to, pole)
        stand(pose, W, s, pitch, -4 * sx if turn is None else turn, toe)
        M = fk(pose, loc)
        low = min(*[(M['foot_' + s] @ V(.09 * sx, y, z)).z for y, z in ((-.095, .02), (-.075, 0), (.10, 0), (.02, .115), (.09, .085))], *[(M['toe_' + s] @ V(.09 * sx, y, z)).z for y, z in ((.17, 0), (.205, .02), (.19, .05), (.15, .066))])
        if low > -.001:
            break
        to.z -= low
    return W


def keyed(**tracks):
    """Anything that moves, as {name: [(when, value), ...]}. A value may be a place."""
    def at(t):
        out = {}
        for n, ks in tracks.items():
            if isinstance(ks[0][1], (tuple, list, Vector)):
                out[n] = V(*[spline([(k[0], k[1][i]) for k in ks], t, False) for i in range(3)])
            else:
                out[n] = spline(ks, t, False)
        return out
    return at


def meet(a, b, k):
    """A bit of both of two poses."""
    (pa, la), (pb, lb) = a, b
    eye = Matrix.Identity(3)
    return {n: pa.get(n, eye).to_quaternion().slerp(pb.get(n, eye).to_quaternion(), k).to_matrix() for n in set(pa) | set(pb)}, la.lerp(lb, k)


# -- getup: from where lunge leaves her to the first stride, in four beats. She watches it go, and then she has an idea ------------------------------
getup_at = keyed(
    hips=K((0, (0, .0, .125)), (.20, (0, 0, .135)), (.34, (0, -.10, .23)), (.46, (0, -.27, .41)), (.56, (0, -.31, .455)), (.66, (0, -.24, .47)), (.76, (0, -.08, .55)), (.88, (0, .02, .66)), (1, (0, .02, .76))),
    lean=K((0, -89), (.20, -88), (.34, -74), (.46, -72), (.56, -74), (.66, -76), (.76, -68), (.88, -46), (1, -24)), roll=K((0, 0), (.56, 0), (.70, -5), (.85, 4), (1, 0)), turn=K((0, 0), (.46, 0), (.60, -9), (.72, -4), (.86, 10), (1, 13)),
    spine=K((0, 5), (.16, 15), (.34, 16), (.50, 4), (.66, 2), (.80, -12), (1, -13)), chest=K((0, 3), (.16, 15), (.34, 17), (.50, 8), (.66, 2), (.80, -8), (1, -10)), chestz=K((0, 0), (.44, 0), (.58, -14), (.70, -6), (.86, -14), (1, -20)),
    neck=K((0, 8), (.16, 24), (.36, 22), (.56, 24), (.70, 22), (.86, 16), (1, 9)), head=K((0, -14), (.12, 26), (.34, 28), (.50, 20), (.60, 22), (.72, 30), (.88, 26), (1, 17)), headz=K((0, 16), (.14, 0), (.44, 2), (.54, -44), (.64, -46), (.76, -6), (1, 8)), heady=K((0, 0), (.44, 0), (.56, 10), (.64, 10), (.76, 0), (1, 0)),
    handR=K((0, (.17, .98, .07)), (.14, (.15, 1.0, .12)), (.24, (.21, .88, .10)), (.34, (.25, .50, .055)), (.40, (.25, .44, .05)), (.72, (.25, .44, .05)), (.80, (.26, .30, .30)), (.90, (.30, -.10, .58)), (1, (.28, -.20, .66))),
    handL=K((0, (-.17, .97, .07)), (.10, (-.19, .86, .11)), (.17, (-.23, .62, .12)), (.24, (-.25, .44, .09)), (.30, (-.25, .40, .062)), (.66, (-.25, .40, .05)), (.76, (-.24, .46, .34)), (.88, (-.18, .44, .78)), (1, (-.14, .40, .92))),
    footR=K((0, (.10, -.764, .15)), (.20, (.10, -.764, .13)), (.34, (.10, -.76, .09)), (.52, (.10, -.70, .07)), (.62, (.10, -.62, .09)), (.72, (.10, -.60, .10)), (.84, (.10, -.60, .12)), (.92, (.10, -.63, .22)), (1, (.10, -.70, .38))),
    footL=K((0, (-.10, -.764, .15)), (.20, (-.10, -.764, .13)), (.34, (-.10, -.76, .09)), (.50, (-.10, -.70, .07)), (.58, (-.11, -.50, .15)), (.66, (-.11, -.14, .17)), (.73, (-.10, .05, .09)), (.90, (-.10, .05, .09)), (1, (-.10, .26, .36))),
    pitchR=K((0, -156), (.40, -158), (.52, -150), (.62, -100), (.72, -70), (.84, -62), (.92, -66), (1, -74)), pitchL=K((0, -156), (.38, -158), (.50, -146), (.58, -96), (.66, -40), (.73, -2), (.90, 0), (1, -16)),
    toeR=K((0, 0), (.52, 0), (.62, 30), (.84, 30), (.94, 8), (1, 0)),
    flat=K((0, 0), (.20, .2), (.32, 1), (.68, 1), (.80, 0), (1, 0)))


def getup_pose(t):
    q = getup_at(t)
    pose = {'hips': R3(q['lean'], q['roll'], q['turn']), 'spine': R3(q['spine']), 'chest': R3(q['chest'], 0, q['chestz']), 'neck': R3(q['neck'], 0, q['headz'] * .25), 'head': R3(q['head'], q['heady'], q['headz'])}
    loc = q['hips'] - V(0, 0, .86)
    for _ in range(8):
        for s, sx in (('R', 1), ('L', -1)):
            step(pose, loc, s, q['foot' + s], V(.12 * sx, .75, -.8 + .8 * smoothstep(.56, .74, t)), q['pitch' + s], q['toeR'] if s == 'R' else 0)
        # she kneels on the ground, not in it
        M = fk(pose, loc)
        low = min((M['shin_' + s] @ V(J['shin_' + s][0])).z for s in 'RL') - .062
        if low > -.001:
            break
        loc.z -= low
    for s, sx in (('R', 1), ('L', -1)):
        # on its way to the ground an elbow sticks out, and off it again it goes back
        W = put(pose, loc, 'arm_' + s, q['hand' + s], V(.55 * sx, -.9, .5 - .3 * q['flat']))
        k = q['flat']
        free = W @ V(0, 0, -1)
        hold(pose, W, s, free.lerp(V(-.15 * sx, 1, -.10), k), (W @ V(-sx, 0, 0)).lerp(V(0, 0, -1), k))
    shock = math.exp(-((t - .18) / .07) ** 2)
    pose['hat'] = R3(-26 * shock + 10 * math.sin(t * 20) * (1 - t))
    pose['pack'] = R3(-10 * math.exp(-((t - .5) / .1) ** 2) + 8 * math.exp(-((t - .84) / .08) ** 2))
    fly = smoothstep(.74, 1, t)
    for s, sx in (('R', 1), ('L', -1)):
        pose['hair_' + s] = R3(0, (20 * (1 - fly) * smoothstep(0, .3, t) - 44 * fly - 30 * smoothstep(.3, 0, t)) * sx)
    pose['hair_B'] = R3(40 * (1 - fly) * smoothstep(0, .3, t) - 50 * fly - 30 * smoothstep(.3, 0, t))
    return pose, loc


sampled('getup', 4 * 60 / 184, getup_pose)

# -- mount: it comes out of the heap front wheel first. Two strides alongside, left foot on the pedal, and over. All of this is as the bicycle sees it, and
# src/actors/Bike.ts has to know as well as we do what that is up to: three beats, and it gathers speed from PULL on ------------------------------------------
MOUNT, PULL = 3 * 60 / 184, .12
mount_at = keyed(
    hips=K((0, (-.37, -.16, .64)), (.13, (-.47, -.30, .68)), (.28, (-.40, -.04, .74)), (.42, (-.37, .02, .79)), (.54, (-.31, .01, .84)), (.64, (-.20, -.06, .98)), (.76, (-.09, -.18, 1.045)), (.88, (0, -.18, 1.0)), (.978, (0, -.17, .997))),
    lean=K((0, -44), (.13, -10), (.28, -40), (.42, -44), (.56, -42), (.66, -50), (.78, -52), (.90, -36), (.978, -34)), roll=K((0, 6), (.13, -18), (.28, 4), (.45, 8), (.60, 10), (.70, 2), (.80, -10), (.90, -2), (.978, 0)), turn=K((0, -20), (.13, -26), (.28, -10), (.42, 8), (.56, -10), (.66, -6), (.80, 8), (.90, 0), (.978, 0)),
    spine=K((0, -14), (.13, 2), (.28, -14), (.60, -16), (.978, -20)), chest=K((0, -10), (.13, 4), (.28, -10), (.978, -10)), neck=K((0, 14), (.13, 2), (.3, 18), (.978, 20)), head=K((0, 22), (.13, 4), (.3, 26), (.62, 34), (.978, 39)), headz=K((0, -14), (.13, 10), (.3, 6), (.6, 4), (.978, 0)),
    footR=K((0, (-.24, .14, .095)), (.14, (-.24, .14, .095)), (.20, (-.30, .10, .16)), (.25, (-.33, .28, .13)), (.28, (-.33, .26, .095)), (.40, (-.33, -.20, .11)), (.46, (-.33, -.30, .34)), (.52, (-.32, .24, .30)), (.55, (-.31, .36, .10)), (.64, (-.29, -.38, .13)), (.70, (-.20, -.78, .48)), (.77, (.02, -.86, .98)), (.83, (.27, -.62, 1.06)), (.90, (.22, -.20, .80)), (.978, (.10, -.035, .58))),
    footL=K((0, (-.56, -.16, .095)), (.06, (-.56, -.16, .095)), (.13, (-.60, -.34, .12)), (.19, (-.58, -.40, .095)), (.26, (-.56, -.52, .15)), (.34, (-.52, -.10, .28)), (.40, (-.50, .32, .15)), (.43, (-.49, .28, .095)), (.52, (-.46, -.30, .14)), (.57, (-.34, -.30, .32)), (.62, (-.17, -.05, .30)), (.66, (-.10, -.035, .25)), (.978, (-.10, -.035, .25))),
    pitchR=K((0, 0), (.14, 0), (.22, 10), (.30, 0), (.42, -50), (.52, 0), (.60, 0), (.68, -56), (.80, -50), (.90, -20), (.978, 0)), pitchL=K((0, -6), (.13, 4), (.20, 0), (.30, -50), (.40, 8), (.46, 0), (.56, -46), (.64, -4), (.978, 0)))


def reared(t):
    """What the bicycle is doing while she gets hold of it: how far its front is off the ground, and how far it leans, in radians."""
    up = .62 * math.sin(math.pi * smoothstep(0, .36, t)) ** 1.2
    over = .50 * (1 - smoothstep(0, .22, t)) - .10 * math.sin(math.pi * smoothstep(.22, .74, t)) + .07 * math.sin(math.pi * smoothstep(.70, .978, t))
    return up, over


def mount_pose(k):
    t = k * MOUNT
    q = mount_at(t)
    up, over = reared(t)
    bike = Matrix.Translation((0, -.52, 0)) @ Matrix.Rotation(up, 4, 'X') @ Matrix.Rotation(over, 4, 'Y') @ Matrix.Translation((0, .52, 0))
    pose = {'hips': R3(q['lean'], q['roll'], q['turn']), 'spine': R3(q['spine']), 'chest': R3(q['chest'], q['roll'] * .4, q['turn'] * -.5), 'neck': R3(q['neck'], 0, q['headz'] * .4), 'head': R3(q['head'], 0, q['headz'])}
    loc = q['hips'] - V(0, 0, .86)
    for s, sx in (('R', 1), ('L', -1)):
        grip = bike @ V(.245 * sx, .315 - .03, .975 + .045)
        W = put(pose, loc, 'arm_' + s, grip, V(.5 * sx, -.6, -.45))
        hold(pose, W, s, bike.to_3x3() @ V(-.25 * sx, .75, -.62), bike.to_3x3() @ V(0, -.62, -.78))
        step(pose, loc, s, q['foot' + s], V(.25 * sx, 1, .15), q['pitch' + s], 24 * smoothstep(-14, -40, q['pitch' + s]))
        pose['hair_' + s] = R3(0, -(18 + 34 * smoothstep(.2, .7, t) + 10 * math.sin(t * 26)) * sx)
    pose['hair_B'] = R3(-30 * smoothstep(.2, .6, t) - 20 + 14 * math.cos(t * 26))
    pose['hat'] = R3(18 * math.sin(t * 15) * math.exp(-t * 1.5) + 16 * smoothstep(.5, .9, t))
    pose['pack'] = R3(-14 * math.exp(-((t - .18) / .07) ** 2) + 10 * math.exp(-((t - .74) / .08) ** 2))
    return meet((pose, loc), bike_pose(0), smoothstep(.84, 1, k))


sampled('mount', MOUNT, mount_pose)


# -- shove: down, and out through whatever is in the way, both hands first. They part it like water -------------------------------------------------------------
shove_at = keyed(
    hips=K((0, (.01, -.05, .775)), (.20, (0, -.13, .66)), (.38, (0, .0, .76)), (.60, (0, .04, .90)), (.82, (0, .02, .86)), (1, (0, 0, .82))), lean=K((0, -16), (.20, -26), (.40, -44), (.62, -40), (.84, -24), (1, -14)), turn=K((0, 7), (.2, 14), (.45, -8), (.7, -12), (1, 12)),
    spine=K((0, -8), (.2, -14), (.45, -10), (.7, -4), (1, -12)), chest=K((0, -8), (.2, -12), (.45, -6), (.7, 4), (1, -9)), neck=K((0, 8), (.2, 14), (.45, 12), (.7, 2), (1, 8)), head=K((0, 16), (.2, 28), (.42, 20), (.64, 30), (1, 16)), headz=K((0, -3), (.45, 0), (1, 6)),
    handR=K((0, (.115, .315, 1.13)), (.20, (.13, .27, 1.04)), (.28, (.14, .34, 1.06)), (.42, (.09, .74, 1.08)), (.54, (.20, .74, 1.14)), (.70, (.52, .44, 1.14)), (.84, (.46, .02, .98)), (1, (.30, -.20, .86))),
    handL=K((0, (-.30, .02, .80)), (.20, (-.24, -.06, .84)), (.42, (-.09, .72, 1.04)), (.54, (-.20, .74, 1.12)), (.70, (-.52, .46, 1.12)), (.84, (-.44, .20, .98)), (1, (-.22, .30, .96))),
    footR=K((0, (.10, -.30, .125)), (.22, (.10, -.30, .13)), (.38, (.10, -.50, .20)), (.56, (.10, -.66, .42)), (.78, (.10, -.34, .52)), (1, (.10, .20, .40))), footL=K((0, (-.10, .22, .095)), (.22, (-.10, .22, .095)), (.40, (-.10, .36, .32)), (.58, (-.10, .36, .46)), (.80, (-.10, .20, .18)), (1, (-.10, -.22, .11))),
    pitchR=K((0, -22), (.25, -34), (.45, -62), (.75, -50), (1, -6)), pitchL=K((0, 0), (.25, 0), (.5, 4), (.8, 6), (1, -20)))


def shove_pose(t):
    q = shove_at(t)
    pose = {'hips': R3(q['lean'], 0, q['turn']), 'spine': R3(q['spine'], 0, -q['turn'] * .5), 'chest': R3(q['chest'], 0, -q['turn'] * .5), 'neck': R3(q['neck']), 'head': R3(q['head'], 0, q['headz'])}
    loc = q['hips'] - V(0, 0, .86)
    out = smoothstep(.46, .62, t) * smoothstep(1, .84, t)
    for s, sx in (('R', 1), ('L', -1)):
        W = put(pose, loc, 'arm_' + s, q['hand' + s], V(.7 * sx, -.5, -.6))
        flat = smoothstep(.24, .40, t) * smoothstep(1, .82, t)
        free = W @ V(0, 0, -1)
        hold(pose, W, s, free.lerp(V(-.4 * sx * (1 - out), .45, 1).lerp(V(.3 * sx, .9, .3), out), flat), (W @ V(-sx, 0, 0)).lerp(V(0, 1, -.3).lerp(V(sx, .1, -.2), out), flat))
        step(pose, loc, s, q['foot' + s], V(.10 * sx, 1, .1), q['pitch' + s], 24 * smoothstep(-12, -30, q['pitch' + s]))
        pose['hair_' + s] = R3(0, -(50 * smoothstep(.25, .6, t)) * sx)
    pose['hair_B'] = R3(12 - 66 * smoothstep(.25, .6, t))
    pose['hat'] = R3(-14 * smoothstep(0, .2, t) * smoothstep(.45, .2, t) + 26 * math.exp(-((t - .55) / .16) ** 2))
    pose['pack'] = R3(-8 * math.exp(-((t - .2) / .1) ** 2) + 14 * math.exp(-((t - .55) / .14) ** 2))
    return pose, loc


sampled('shove', 2 * 60 / 184, shove_pose)

# -- wedge: between two people who have not noticed. Both hands on her own straps, and no room for her elbows. To one side, to the other, and then up: in four beats -------
wedge_at = keyed(
    hips=K((0, (0, 0, .865)), (.30, (0, .01, .868)), (.72, (0, 0, .872)), (.80, (0, -.01, .84)), (.90, (0, -.06, .67)), (.94, (0, -.03, .74)), (1, (0, .02, .97))), lean=K((0, -3), (.3, -4), (.72, 0), (.90, -20), (1, 2)),
    spine=K((0, -3), (.62, -2), (.74, 7), (.90, -10), (1, 6)), chest=K((0, -4), (.62, -2), (.74, 8), (.90, -6), (1, 8)), neck=K((0, 2), (.60, 2), (.72, 14), (.90, 20), (1, 12)), head=K((0, 2), (.20, 4), (.58, 4), (.70, 30), (.88, 36), (1, 26)),
    headz=K((0, 0), (.20, 0), (.29, -38), (.38, -40), (.47, 34), (.56, 36), (.66, 4), (1, 0)), heady=K((0, 0), (.2, 0), (.3, 4), (.47, -5), (.66, 0), (1, 0)),
    handR=K((0, (.125, .185, 1.17)), (.72, (.125, .185, 1.18)), (.84, (.17, .23, 1.14)), (.91, (.20, .26, 1.24)), (1, (.17, .13, 2.02))), handL=K((0, (-.125, .185, 1.20)), (.72, (-.125, .185, 1.21)), (.84, (-.17, .23, 1.16)), (.91, (-.20, .26, 1.24)), (1, (-.17, .13, 2.04))),
    heel=K((0, -12), (.72, -18), (.86, 0), (.92, -8), (1, -48)))


def wedge_pose(t):
    q = wedge_at(t)
    pose = {'hips': R3(q['lean']), 'spine': R3(q['spine'], 0, q['headz'] * .06), 'chest': R3(q['chest'], 0, q['headz'] * .12), 'neck': R3(q['neck'], 0, q['headz'] * .3), 'head': R3(q['head'], q['heady'], q['headz'])}
    loc = q['hips'] - V(0, 0, .86)
    flat = smoothstep(.84, .93, t)
    for s, sx in (('R', 1), ('L', -1)):
        W = put(pose, loc, 'arm_' + s, q['hand' + s], V(.45 * sx, -.35, -1).lerp(V(.9 * sx, -.2, -.3), flat))
        # a fist round the strap, and then palms up for whatever is overhead
        hold(pose, W, s, V(-.55 * sx, .15, .80).lerp(V(0, -.35, 1), flat), V(-.1 * sx, -1, .1).lerp(V(0, .9, .5), flat))
        step(pose, loc, s, V(.075 * sx, -.02 - .05 * sx, .09 + .10 * smoothstep(.92, 1, t)), V(.12 * sx, 1, 0), q['heel'], 20 * smoothstep(-6, -24, q['heel']), -4 * sx)
        pose['hair_' + s] = R3(0, (14 * math.exp(-((t - .93) / .05) ** 2) - 30 * smoothstep(.95, 1, t)) * sx)
    pose['hair_B'] = R3(10)
    pose['hat'] = R3(-5 * smoothstep(.62, .72, t) + 14 * math.exp(-((t - .9) / .05) ** 2))
    return pose, loc


sampled('wedge', 4 * 60 / 184, wedge_pose)

if not arg('noexport'):
    export('runner.glb', [rig, body, bag, wrap], animations=True)

# ---------------------------------------------------------------------------
# Contact sheets
# ---------------------------------------------------------------------------
out = arg('preview')
if out:
    def snap(act, frame, off, turn=0):
        for tr in rig.animation_data.nla_tracks:
            tr.mute = True
        rig.animation_data.action = act
        if act is not None and hasattr(rig.animation_data, 'action_slot') and act.slots:
            rig.animation_data.action_slot = act.slots[0]
        if act is None:
            for pb in rig.pose.bones:
                pb.rotation_quaternion = (1, 0, 0, 0)
                pb.location = (0, 0, 0)
        bpy.context.scene.frame_set(int(frame))
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(body.evaluated_get(dg))
        o = bpy.data.objects.new('snap', me)
        o.matrix_world = Matrix.Translation(off) @ Matrix.Rotation(math.radians(turn), 4, 'Z')
        bpy.context.scene.collection.objects.link(o)
        return o

    which = arg('only', '').split(',') if arg('only') else None
    body.hide_render = True
    if not which or 'turn' in which:
        made = [snap(None, 0, (x * .95, 0, 0), a) for x, a in enumerate((180, 215, 270, 0, 330))]
        preview(os.path.join(out, 'runner_turn.png'), (1.9, -8, 1.2), (1.9, 0, .9), lens=80, res=(1600, 760))
        for o in made:
            bpy.data.objects.remove(o)
    if not which or 'face' in which:
        o1, o2 = snap(None, 0, (0, 0, 0), 180), snap(None, 0, (.62, 0, 0), 145)
        preview(os.path.join(out, 'runner_face.png'), (.3, -3.2, 1.52), (.3, 0, 1.50), lens=120, res=(1000, 620))
        bpy.data.objects.remove(o1)
        bpy.data.objects.remove(o2)
    def bicycle(up, over):
        """Hers, or as much of it as she has to hold on to."""
        P = MB()
        for y in (-.52, .60):
            P.tube([(0, y + math.cos(TAU * i / 20) * .34, .34 + math.sin(TAU * i / 20) * .34) for i in range(20)], .014, 5, 'ink', closed=True)
        P.tube([(-.285, .285, .962), (-.20, .36, .985), (.20, .36, .985), (.285, .285, .962)], .016, 6, 'pale')
        P.tube([(0, .36, .98), (0, .43, .80), (0, .25, .50), (0, .02, .30), (0, -.21, .72), (0, -.26, .88)], .022, 6, 'blue')
        P.tube([(0, .43, .74), (0, .60, .34)], .016, 5, 'blue')
        P.tube([(0, .02, .30), (0, -.52, .34), (0, -.21, .72)], .012, 5, 'blue')
        P.bbox((-.08, -.39, .88), (.08, -.13, .93), 'ink')
        for sx, z in ((1, .465), (-1, .135)):
            P.bbox((.10 * sx - .04, -.02, z - .01), (.10 * sx + .04, .06, z + .01), 'ink')
        return P.obj('bicycle'), Matrix.Translation((0, -.52, 0)) @ Matrix.Rotation(up, 4, 'X') @ Matrix.Rotation(over, 4, 'Y') @ Matrix.Translation((0, .52, 0))

    # so many pictures of each, seen from her right, and from as far round to the front as --round says
    rows = [c for c in CLIPS if not which or c[0] in which]
    made = []
    shots, turn = int(arg('frames', 8)), float(arg('round', 0))
    wide = 1.2 * shots
    for r, (name, act, frames, sec) in enumerate(rows):
        for k in range(shots):
            f = frames * k / (shots if name in ('run', 'slide', 'idle', 'bike', 'push', 'trudge', 'weary', 'type') else shots - 1)
            off = (0, k * 1.15, -r * 2.0)
            made.append(snap(act, f, off, -turn))
            if name == 'mount':
                o, lean = bicycle(*reared(f / frames * MOUNT))
                o.matrix_world = Matrix.Translation(off) @ Matrix.Rotation(math.radians(-turn), 4, 'Z') @ lean
    if rows:
        h = len(rows) * 2.0
        mid, high = wide / 2 - .8, 2.0 - h / 2
        preview(os.path.join(out, 'runner_clips%s.png' % (round(turn) or '')), (20, mid, high), (0, mid, high), ortho=wide, res=(1900, int(1900 * h / wide)))
    if rows and arg('above'):
        # the same again as a bird would see them, head towards the top of the page
        for i, o in enumerate(made):
            o.location = (i % 8 * 2.0, -(i // 8) * 2.4, 0)
        h = len(rows) * 2.4
        preview(os.path.join(out, 'runner_above.png'), (7.0, 1.2 - h / 2, 20), (7.0, 1.2 - h / 2, 0), ortho=16.2, res=(1620, int(1620 * h / 16.2)))
    print('PREVIEW', out)
