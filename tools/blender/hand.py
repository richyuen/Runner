"""Her right hand from close by, with a joint wherever a hand has one. What it does is up to src/actors/Hand.ts.

It lies palm down with its fingers towards +Y and the thumb on the side of -X; the wrist is at the origin. Every bone runs along
what it is in, and turning it about its own X bends it.
"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from kit import *

reset()
rng = random.Random(3)
B = MB()
BONES = {'palm': ((0, 0, 0), (0, .09, 0), None, (0, 0, 1)), 'arm': ((0, 0, 0), (0, -.3, 0), 'palm', (0, 0, 1))}

#          knuckle                 how long each part of it is     how thick it is to begin with
FINGERS = {'i': ((-.0300, .0920, .0010), (.0440, .0260, .0215), .0100),
           'm': ((-.0100, .0965, .0030), (.0480, .0295, .0225), .0102),
           'r': ((.0098, .0935, .0022), (.0445, .0275, .0220), .0098),
           'p': ((.0282, .0860, -.0012), (.0345, .0205, .0195), .0086)}
#         the same for the thumb, except that it does not point where the rest of them do
THUMB = [(-.0170, .0200, -.0090), (-.0420, .0500, -.0170), (-.0560, .0790, -.0220), (-.0640, .1040, -.0255)]


def flat(y, rx, rz, x=0.0, z=0.0, sq=2.5, n=22):
    """A slice through her hand: wider than it is high, and not quite round."""
    e = 2 / sq
    c, s = [math.cos(TAU * i / n) for i in range(n)], [math.sin(TAU * i / n) for i in range(n)]
    return [V(x + math.copysign(abs(a) ** e, a) * rx, y, z + math.copysign(abs(b) ** e, b) * rz) for a, b in zip(c, s)][::-1]


# -- palm and wrist ------------------------------------------------------------------------------
def wrist(p):
    k = smoothstep(-.016, .018, p.y)
    return {'palm': k, 'arm': 1 - k}


PALM = ((-.066, .0250, .0190, 0, 0, 2.2), (-.034, .0255, .0195, 0, 0, 2.2), (-.012, .0268, .0200, 0, 0, 2.2), (.006, .0290, .0205, -.0005, 0, 2.3), (.022, .0340, .0200, -.0015, -.0005, 2.4), (.040, .0392, .0188, -.0015, -.0002, 2.5),
        (.058, .0415, .0172, -.0010, 0, 2.5), (.076, .0418, .0156, -.0005, .0005, 2.5), (.090, .0405, .0134, 0, .0010, 2.5), (.0985, .0372, .0105, 0, .0012, 2.5), (.1030, .0300, .0060, 0, .0012, 2.5))
hump = lambda x, y, cx, cy, rx, ry, h: h * math.exp(-((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2)
slices = []
for a, b in zip(PALM, PALM[1:]):
    steps = max(1, round((b[0] - a[0]) / .008))
    slices += [flat(*[p + (q - p) * k / steps for p, q in zip(a, b)]) for k in range(steps)]
for ring in slices:
    for p in ring:
        # what the thumb grows out of, the other side of the palm, and the pads under the fingers
        if p.z < 0:
            p.z -= (hump(p.x, p.y, -.024, .034, .016, .024, .0105) + hump(p.x, p.y, .024, .034, .014, .026, .0070) + hump(p.x, p.y, 0, .084, .040, .010, .0035)) * min(1, -p.z / .008)
B.loft(slices + [flat(*PALM[-1])], 'skin', weights=wrist)


# -- fingers ---------------------------------------------------------------------------------------
def digit(name, joints, thick, up, root, seg=12):
    """A finger through its joints, tip last. up: which way its back faces."""
    pts = [V(p) for p in joints]
    dirs = [(b - a).normalized() for a, b in zip(pts, pts[1:])]
    up = (V(up) - dirs[0] * V(up).dot(dirs[0])).normalized()
    long = [(b - a).length for a, b in zip(pts, pts[1:])]
    start = [0, long[0], long[0] + long[1], sum(long)]
    names = [name + str(i + 1) for i in range(3)]
    for i in range(3):
        BONES[names[i]] = (tuple(pts[i]), tuple(pts[i + 1]), names[i - 1] if i else root, tuple(up))
    # thickness: a little more wherever there is a joint, and less and less of it
    r_at = lambda s: thick * (1.02 - .24 * s / start[3]) * (1 + .055 * math.exp(-((s - start[1]) / .0065) ** 2) + .035 * math.exp(-((s - start[2]) / .0055) ** 2))
    tip = r_at(start[3])
    ss = [-.020, -.010] + [start[3] * i / 20 for i in range(19)]
    ss = [s for s in ss if s < start[3] - tip * .95] + [start[3] - tip * k for k in (.95, .62, .34, .13, .0)]
    rings, ws = [], []
    for s in ss:
        i = 0 if s < start[1] else 1 if s < start[2] else 2
        p = pts[i] + dirs[i] * (s - start[i])
        # round a corner it is somewhere between the two
        d = dirs[i].copy()
        for j in (1, 2):
            k = smoothstep(-.008, .008, s - start[j])
            if 0 < k < 1:
                d = dirs[j - 1].lerp(dirs[j], k).normalized()
        u = (up - d * up.dot(d)).normalized()
        x = d.cross(u)
        q = (start[3] - s) / (tip * .95)
        r = r_at(s) * (math.sqrt(max(0, 1 - (1 - q) ** 2)) if q < 1 else 1)
        r = max(r, .0006)
        rings.append([p + x * math.cos(TAU * k / seg) * r + u * math.sin(TAU * k / seg) * r * .95 for k in range(seg)])
        w = {}
        ks = [smoothstep(-.0095, .0085, s - start[j]) for j in range(3)]
        w[root] = 1 - ks[0]
        w[names[0]] = ks[0] * (1 - ks[1])
        w[names[1]] = ks[1] * (1 - ks[2])
        w[names[2]] = ks[2]
        ws.append(w)
    B.loft(rings, 'skin', weights=ws)
    # a nail, and what there is of lines across its back
    i = 2
    u = (up - dirs[2] * up.dot(dirs[2])).normalized()
    x = dirs[2].cross(u)
    rm = Matrix((x, dirs[2], u)).transposed()
    r = r_at(start[3] - tip)
    at = pts[3] - dirs[2] * (tip * 1.02) + u * r * .74
    B.ellipsoid(at, (r * .70, tip * .96, r * .30), 'skin2', 10, 6, rm, {names[2]: 1})
    for j, bone, wide in ((1, names[1], .0075), (1, names[1], .0060), (2, names[2], .0058)):
        off = {.0075: -.0020, .0060: .0022}.get(wide, 0)
        p = pts[j] + dirs[j] * off
        r = r_at(start[j] + off) * .95
        B.tube([p + (x * math.sin(a) + u * math.cos(a)) * (r + .0002) for a in (-wide / r, -wide / r * .4, wide / r * .4, wide / r)], [.0001, .00055, .00055, .0001], 4, 'brick', weights={bone: .5, (names[j - 1]): .5})


for n, (k, long, thick) in FINGERS.items():
    k = V(k)
    ys = [0, long[0], long[0] + long[1], sum(long)]
    digit(n, [k + V(0, y, 0) for y in ys], thick, (0, 0, 1), 'palm')
digit('t', THUMB, .0128, (-.55, .10, .83), 'palm')

# -- the cuff of her jumper, and as much of the sleeve as there is on the page -----------------------------
hold = {'arm': 1}
ring = lambda y, r, n=26: [V(math.cos(TAU * i / n) * r, y, math.sin(TAU * i / n) * r * .94) for i in range(n)][::-1]
B.loft([ring(y, r) for y, r in ((-.040, .0290), (-.0385, .0345), (-.046, .0368), (-.075, .0372), (-.104, .0378), (-.111, .0360))], 'bluedark', weights=hold)
CUFF = [ring(y, r) for y, r in ((-.0395, .0350), (-.046, .0368), (-.075, .0372), (-.104, .0378))]
for i in range(26):
    B.paint(CUFF, [((i + .5) / 26, .15), ((i + .5) / 26 + .004, 2.9)], .0024, 'blue', hold, .0005, False, 5)
SLEEVE = [ring(y, r) for y, r in ((-.106, .0355), (-.109, .0455), (-.122, .0530), (-.150, .0555), (-.20, .0545), (-.28, .0570), (-.38, .0610), (-.50, .0655), (-.66, .0720))]
B.loft(SLEEVE, 'blue', weights=hold)
for i in range(16):
    u = i / 16 + rng.uniform(-.02, .02)
    B.paint(SLEEVE, [(u, 1.1), (u + rng.uniform(-.02, .02), rng.uniform(2.2, 3.6))], rng.uniform(.0028, .0050), 'fold', hold, .0006)
for u0, u1, v0, v1 in ((.02, .20, 4.2, 5.0), (.30, .48, 3.6, 4.6), (.55, .70, 4.4, 5.6), (.78, .94, 3.8, 4.5), (.10, .26, 5.8, 6.8), (.42, .60, 6.0, 7.1), (.70, .86, 5.9, 6.6)):
    B.paint(SLEEVE, [(u0, v0), ((u0 + u1) / 2, (v0 + v1) / 2 + .15), (u1, v1)], .0070, 'fold', hold, .0006)

ob = B.obj('HandMesh', 60)
print('HAND %d tris, %d bones' % (B.tris, len(BONES)))

arm = bpy.data.armatures.new('HandRig')
rig = bpy.data.objects.new('Hand', arm)
bpy.context.scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
for n, (a, b, parent, up) in BONES.items():
    eb = arm.edit_bones.new(n)
    eb.head, eb.tail = a, b
    eb.align_roll(V(up))
for n, (_, _, parent, _) in BONES.items():
    if parent:
        arm.edit_bones[n].parent = arm.edit_bones[parent]
bpy.ops.object.mode_set(mode='OBJECT')
ob.parent = rig
ob.modifiers.new('Armature', 'ARMATURE').object = rig

if not arg('noexport'):
    export('hand.glb', [rig, ob])

out = arg('preview')
if out:
    def bend(**k):
        for pb in rig.pose.bones:
            pb.rotation_mode = 'XYZ'
            pb.rotation_euler = [math.radians(a) for a in k.get(pb.name, (0, 0, 0))]
        bpy.context.view_layer.update()
    fist = {n + str(i + 1): (-a, 0, 0) for n in 'imrp' for i, a in enumerate((70, 74, 34))}
    fist.update(t1=(-18, 0, 20), t2=(-20, 0, 0), t3=(-26, 0, 0), arm=(-20, 0, 0))
    bar = MB().cyl((-.075, .078, -.0315), (.09, .078, -.0315), .0165, .0165, 20, 'ink').obj('bar')
    for name, pose, eye in (('open', {}, (.30, .34, .22)), ('open_top', {}, (0, .05, .52)), ('open_palm', {}, (-.1, .05, -.50)), ('fist_front', fist, (.16, .46, .12)), ('fist_end', fist, (.46, .10, .02)), ('fist_back', fist, (.1, -.34, .30)), ('fist_thumb', fist, (-.40, .22, -.06)), ('fist_under', fist, (-.05, .24, -.42))):
        bend(**pose)
        bar.hide_render = name.startswith('open')
        preview(os.path.join(out, 'hand_%s.png' % name), eye, (0, .05, -.01), lens=62, res=(620, 520))
    print('PREVIEW', out)
