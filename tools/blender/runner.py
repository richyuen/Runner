"""The hero: a commuter who is always late. Mesh, rig and every animation clip, all generated.

    blender -b -P tools/blender/runner.py -- [--preview=<dir>] [--noexport]
"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from kit import *
from rigkit import *

reset()
rng = random.Random(7)

B = MB()
torso_w = blend([(1.14, 'chest', 'spine'), (0.97, 'spine', 'hips')], 0.07)

# -- sweater -----------------------------------------------------------------
S = 16
B.loft([
    oval((0, -.004, .765), .172, .124, S, 2.4), oval((0, -.004, .822), .175, .127, S, 2.4),
    oval((0, -.004, .848), .194, .146, S, 2.3), oval((0, -.002, .95), .184, .138, S, 2.3),
    oval((0, 0, 1.08), .170, .126, S, 2.4), oval((0, 0, 1.18), .172, .122, S, 2.4),
    oval((0, 0, 1.245), .156, .108, S, 2.3), oval((0, .002, 1.298), .112, .086, S, 2.1),
    oval((0, .004, 1.345), .064, .062, S, 2.0),
], ['bluedark'] + ['blue'] * 7, weights=torso_w)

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
    rings = [circle(p, n, r, 12) for p, n, r in pts]
    wl = [{'chest': .6, 'uparm_' + s: .4}, {'chest': .4, 'uparm_' + s: .6}, {'chest': .15, 'uparm_' + s: .85}, {'uparm_' + s: 1}, {'uparm_' + s: 1}, {'uparm_' + s: .8, 'loarm_' + s: .2}, {'uparm_' + s: .45, 'loarm_' + s: .55},
          {'uparm_' + s: .1, 'loarm_' + s: .9}] + [{'loarm_' + s: 1}] * 4
    B.loft(rings, ['blue'] * 9 + ['bluedark'] * 2, weights=wl)
    hw = {'hand_' + s: 1}
    m = Matrix.Translation(c) @ Matrix.Rotation(math.radians(-4 * sx), 4, 'Y')
    B.rbox((0, .006, -.045), (.034, .068, .085), 'skin', .012, weights=hw, m=m)
    for k in range(4):
        B.box((.002 * sx, -.020 + k * .0175, -.118 - (.010 if k in (1, 2) else 0)), (.022, .0168, .078), 'skin', r=(0, 6 * sx, 0), taper=1.15, weights=hw, m=m)
    B.box((-.010 * sx, .048, -.055), (.020, .021, .064), 'skin', r=(-34, 0, 0), taper=1.1, weights=hw, m=m)

# -- neck and head --------------------------------------------------------------------
B.cyl((0, -.004, 1.30), (0, .010, 1.42), .038, .036, 10, 'skin', weights={'neck': 1})
hw = {'head': 1}
B.loft([oval((0, cy, z), rx, ry, 16, 2.0) for z, rx, ry, cy in [
    (1.372, .026, .024, .070), (1.384, .048, .048, .054), (1.410, .070, .074, .034), (1.450, .087, .097, .021), (1.500, .095, .107, .015),
    (1.550, .097, .108, .011), (1.600, .085, .095, .008), (1.632, .050, .055, .006)]], 'skin', weights=hw)
B.add([(-.0125, .108, 1.451), (.0125, .108, 1.451), (0, .135, 1.457), (0, .114, 1.494)], [(0, 1, 2), (0, 2, 3), (1, 3, 2), (0, 3, 1)], 'skin', hw)
for sx in (1, -1):
    B.ellipsoid((.040 * sx, .1025, 1.487), (.0205, .0105, .0190), 'paper', 12, 7, weights=hw)
    B.ellipsoid((.0375 * sx, .1080, 1.487), (.0112, .0082, .0140), 'ink', 10, 6, weights=hw)
    B.ellipsoid((.0415 * sx, .1155, 1.4925), (.0032, .0022, .0036), 'paper', 6, 4, weights=hw)
    B.box((.0415 * sx, .1080, 1.5070), (.046, .013, .0058), 'ink', r=(0, 7 * sx, -16 * sx), weights=hw)
    B.box((.041 * sx, .1080, 1.5270), (.040, .010, .0072), 'hair', r=(0, 13 * sx, -14 * sx), weights=hw)
    B.ellipsoid((.0575 * sx, .0855, 1.449), (.021, .0085, .0105), 'blush', 9, 5, rm=rot(0, 0, -32 * sx).to_3x3(), weights=hw)
B.box((0, .1115, 1.4215), (.026, .008, .0042), 'ink', weights=hw)
B.ellipsoid((0, .1305, 1.4585), (.0075, .006, .006), 'blush', 6, 5, weights=hw)

# -- hair: a bob built from flicked-out locks, so the silhouette stays spiky at speed --------
B.loft([oval((0, cy, z), rx, ry, 16, 2.0) for z, rx, ry, cy in [
    (1.395, .078, .060, -.036), (1.44, .098, .082, -.030), (1.50, .106, .098, -.020), (1.56, .106, .106, -.012), (1.60, .095, .096, -.008)]],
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
    phi = math.radians(52 + (308 - 52) * i / (N - 1))
    bone = 'hair_R' if phi < math.radians(128) else ('hair_L' if phi > math.radians(232) else 'hair_B')
    lock(phi, 1.565, 1.365 + rng.uniform(-.018, .022), .100, .125 + rng.uniform(-.006, .016), .052, .030, bone, rng.uniform(.012, .045))
for i in range(6):
    phi = math.radians(-46 + 92 * i / 5 + rng.uniform(-4, 4))
    lock(phi, 1.585, 1.516 + rng.uniform(-.008, .012) - (.022 if i in (0, 5) else 0), .108, .122, .040, .016, 'head', .004)

# -- beanie with a bobble --------------------------------------------------------------
TILT = -.16
B.loft([oval((0, cy, z), rx, ry, 20, 2.0, TILT * -1) for z, rx, ry, cy in [
    (1.540, .113, .122, -.010), (1.546, .121, .130, -.010), (1.590, .121, .130, -.011), (1.598, .113, .122, -.012)]],
    ['orangedark', 'orangedark', 'orangedark'], weights={'head': 1})
B.loft([oval((0, cy, z), rx, ry, 20, 2.0, .16) for z, rx, ry, cy in [
    (1.590, .112, .121, -.012), (1.630, .114, .122, -.015), (1.672, .101, .108, -.021), (1.708, .074, .078, -.029), (1.728, .036, .037, -.035)]],
    'orange', weights=lambda p: {'head': 1 - smoothstep(1.64, 1.73, p.z) * .8, 'hat': smoothstep(1.64, 1.73, p.z) * .8})
pom = MB().ellipsoid((0, 0, 0), .047, 'orange', 12, 8)
for p in pom.v:
    p *= 1 + rng.uniform(-.13, .16)
B.merge(pom, Matrix.Translation((0, -.042, 1.764)), weights={'hat': 1})

# -- scarf collar (the trailing tails are simulated in the game) ----------------------------
rings = []
for i in range(14):
    a = TAU * i / 14
    c = V(math.sin(a) * .082, math.cos(a) * .078 + .004, 1.345 + math.cos(a) * -.004 + .008 * math.sin(3 * a))
    n = V(math.cos(a), -math.sin(a), 0)
    out = V(math.sin(a), math.cos(a), 0)
    rings.append([c + out * math.cos(q) * .032 + V(0, 0, 1) * math.sin(q) * .040 for q in (0, TAU / 6, TAU / 3, TAU / 2, TAU * 2 / 3, TAU * 5 / 6)][::-1])
rings.append([p.copy() for p in rings[0]])
B.loft(rings, 'orange', (False, False), weights={'neck': .5, 'chest': .5})
B.rbox((0, -.088, 1.338), (.062, .046, .064), 'orange', .014, weights={'chest': 1})

# -- backpack ------------------------------------------------------------------------------
pw = {'pack': 1}
B.loft([oval((0, y, z), rx, ry, 16, 3.4) for z, rx, ry, y in [
    (.905, .098, .056, -.205), (.925, .132, .078, -.208), (1.02, .144, .088, -.212), (1.14, .142, .086, -.210), (1.24, .130, .076, -.203), (1.292, .102, .056, -.195), (1.306, .066, .034, -.190)]],
    'black', weights=pw)
B.loft([oval((0, y, z), rx, ry, 12, 3.4) for z, rx, ry, y in [
    (.928, .078, .030, -.292), (.945, .104, .042, -.292), (1.035, .108, .044, -.294), (1.085, .098, .036, -.290), (1.096, .074, .020, -.284)]],
    'char', weights=pw)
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
body.parent = rig
mod = body.modifiers.new('Armature', 'ARMATURE')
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

if not arg('noexport'):
    export('runner.glb', [rig, body], animations=True)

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
    rows = [c for c in CLIPS if not which or c[0] in which]
    made = []
    for r, (name, act, frames, sec) in enumerate(rows):
        for k in range(8):
            f = frames * k / (8 if name in ('run', 'slide', 'idle', 'bike') else 7)
            made.append(snap(act, f, (0, k * 1.15, -r * 2.0)))
    if rows:
        h = len(rows) * 2.0
        preview(os.path.join(out, 'runner_clips.png'), (20, 4.0, 1.0 - h / 2 + 1.0), (0, 4.0, 1.0 - h / 2 + 1.0), ortho=9.6, res=(1500, int(1500 * h / 9.6)))
    print('PREVIEW', out)
