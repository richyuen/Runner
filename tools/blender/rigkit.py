"""The shared human skeleton: joints, vertical-chain weights, forward kinematics and static posing."""
from kit import *

# ---------------------------------------------------------------------------
# Skeleton. Rest pose is a relaxed N-pose; +Y is forward, +X is the character's right.
# ---------------------------------------------------------------------------
J = {
    'root': ((0, 0, 0), (0, 0.2, 0), None),
    'hips': ((0, 0, 0.86), (0, 0, 0.97), 'root'),
    'spine': ((0, 0, 0.97), (0, 0, 1.13), 'hips'),
    'chest': ((0, 0, 1.13), (0, 0, 1.32), 'spine'),
    'neck': ((0, 0.0, 1.32), (0, 0.012, 1.39), 'chest'),
    'head': ((0, 0.012, 1.39), (0, 0.012, 1.60), 'neck'),
    'hat': ((0, -0.01, 1.66), (0, -0.03, 1.76), 'head'),
    'hair_B': ((0, -0.085, 1.53), (0, -0.12, 1.36), 'head'),
    'pack': ((0, -0.12, 1.27), (0, -0.22, 0.95), 'chest'),
}
for s, sx in (('R', 1), ('L', -1)):
    J.update({
        'hair_' + s: ((0.095 * sx, 0, 1.53), (0.13 * sx, 0.0, 1.36), 'head'),
        'uparm_' + s: ((0.150 * sx, 0, 1.275), (0.198 * sx, -0.012, 1.035), 'chest'),
        'loarm_' + s: ((0.198 * sx, -0.012, 1.035), (0.226 * sx, 0.004, 0.81), 'uparm_' + s),
        'hand_' + s: ((0.226 * sx, 0.004, 0.81), (0.236 * sx, 0.012, 0.68), 'loarm_' + s),
        'thigh_' + s: ((0.085 * sx, 0, 0.84), (0.09 * sx, 0.012, 0.465), 'hips'),
        'shin_' + s: ((0.09 * sx, 0.012, 0.465), (0.09 * sx, -0.02, 0.095), 'thigh_' + s),
        'foot_' + s: ((0.09 * sx, -0.02, 0.095), (0.09 * sx, 0.11, 0.03), 'shin_' + s),
        'toe_' + s: ((0.09 * sx, 0.11, 0.03), (0.09 * sx, 0.19, 0.03), 'foot_' + s),
    })


def blend(chain, k=0.05):
    """Weights along a vertical chain: [(z_joint, bone_above, bone_below), ...]."""
    def fn(p):
        w = {}
        rest = 1.0
        for z, above, below in chain:
            t = smoothstep(z - k, z + k, p.z)
            w[above] = w.get(above, 0) + rest * t
            rest *= 1 - t
            last = below
        w[last] = w.get(last, 0) + rest
        return w
    return fn


def fk(pose, loc):
    """Armature-space transforms for a pose given as {bone: 3x3 rotation}."""
    M = {}
    for n, (h, _, p) in J.items():
        h = V(h)
        local = Matrix.Translation(h) @ pose.get(n, Matrix.Identity(3)).to_4x4() @ Matrix.Translation(-h)
        if n == 'hips':
            local = Matrix.Translation(loc) @ local
        M[n] = M[p] @ local if p else local
    return M


def rotm(x=0, y=0, z=0):
    """Pitch, then sideways, then twist - the convention every pose in this folder uses."""
    return (Euler((math.radians(x), 0, 0)).to_matrix() @ Euler((0, math.radians(y), 0)).to_matrix() @ Euler((0, 0, math.radians(z))).to_matrix())


def bake_pose(mb, pose, loc=(0, 0, 0)):
    """Linear-blend skin a weighted MB into a static pose. pose = {bone: (rx, ry, rz)}."""
    M = fk({b: rotm(*r) for b, r in pose.items()}, V(loc))
    out = MB()
    out.f, out.m = [list(f) for f in mb.f], list(mb.m)
    for p, w in zip(mb.v, mb.w):
        tot = sum((w or {}).values())
        q = V(0, 0, 0)
        if tot > 0:
            for b, k in w.items():
                q += (M[b] @ p) * (k / tot)
        else:
            q = M['hips'] @ p
        out.v.append(q)
        out.w.append(None)
    return out
