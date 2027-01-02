"""The bus, and everything that is stuck behind it. They stand on the ground and face +Y.

Imported, not run: street.py has the bus drive past, and roofs.py has all of it stand still, to be looked down on."""
from kit import *


def vwheel(B, x, y, r, w=.24):
    B.cyl((x - w / 2, y, r), (x + w / 2, y, r), r, r, 26, 'ink')
    s = 1 if x > 0 else -1
    B.cyl((x + s * w / 2, y, r), (x + s * (w / 2 + .02), y, r), r * .62, r * .55, 20, 'fog')
    B.cyl((x + s * (w / 2 + .02), y, r), (x + s * (w / 2 + .05), y, r), r * .2, r * .18, 8, 'steel')


def bus_body(B, line='417', skirt='busblue', body='pale', topside=False):
    """`topside`: for looking at from above. There is nothing on its roof but what she can run over, and less of it lower down."""
    W, L, H = 1.27, 11.4, 3.02
    # body as stacked sections so the sill, blue skirt, glass band and roof each get their own line
    def sec(z, inset, y0=0.0, y1=0.0, b=.16):
        w = W - inset
        a, c = -L / 2 + y0, L / 2 - y1
        return [V(-w + b, a, z), V(w - b, a, z), V(w, a + b, z), V(w, c - b, z), V(w - b, c, z), V(-w + b, c, z), V(-w, c - b, z), V(-w, a + b, z)]
    top = sec(3.02, .20, .12, .30) if topside else sec(3.02, .26, .25, .42)
    B.loft([sec(.30, .03), sec(.42, 0), sec(1.02, 0), sec(1.05, 0), sec(1.22, 0), sec(2.58, .05, .03, .16), sec(2.88, .06, .05, .22), top],
           ['slate', skirt, 'char', body, body, body, skirt if topside else body])
    if topside:                                                  # the lid, in the colour of the rest, with a line of the other round it
        B.loft([sec(3.021, .27, .19, .37, .12), sec(3.024, .28, .20, .38, .12)], body)
    for s in (1, -1):
        for i in range(6):
            y = -4.55 + i * 1.55
            if s > 0 and i in (1, 4):
                continue
            B.box((s * (W - .012), y, 1.88), (.05, 1.40, 1.02), 'glass', r=(0, s * 2.1, 0))
            B.box((s * (W + .012), y, 2.10), (.02, 1.40, .035), 'char')
        B.bbox((s * W - .03, -L / 2 + .3, 1.30), (s * W + .03, L / 2 - .5, 1.33), 'char')
    for y in (-3.0, 1.65):                                       # doors, kerb side
        B.bbox((W - .02, y - .68, .38), (W + .03, y + .68, 2.55), 'char')
        for d in (-.34, .34):
            B.bbox((W + .0, y + d - .29, .55), (W + .05, y + d + .29, 2.42), 'glass')
            B.bbox((W + .04, y + d - .02, .5), (W + .06, y + d + .02, 2.45), 'fog')
    # rear: engine grille, window, lamps, plate and route number
    yb = -L / 2
    B.bbox((-1.0, yb - .03, 1.62), (1.0, yb + .05, 2.50), 'ink')
    B.bbox((-.88, yb - .045, 1.74), (.88, yb + .02, 2.38), 'glass')
    for i in range(12):
        x = -.60 + 1.2 * i / 11
        B.bbox((x - .025, yb - .05, .62), (x + .025, yb, 1.30), 'ink')
    B.bbox((-.70, yb - .03, .56), (.70, yb + .02, 1.36), skirt)
    for s in (1, -1):
        B.rbox((s * 1.03, yb - .02, 1.12), (.17, .08, .62), 'lamp', .03)
        B.rbox((s * 1.03, yb - .035, 1.28), (.12, .08, .20), 'brake' if topside else 'red', .02)
        if topside:                                              # and again up here, for whoever is looking down on them
            B.rbox((s * .84, yb + .10, 2.955), (.42, .17, .15), 'brake', .03)
            B.rbox((s * 1.03, yb - .035, .98), (.14, .09, .30), 'brake', .02)
    B.bbox((-.26, yb - .04, .40), (.26, yb, .53), 'cream')
    B.bbox((.35, yb - .04, 2.60), (.95, yb + .06, 2.84), 'ink')
    back = rot(90, 0, 0)
    B.merge(text(line, .24, .012, 'lamp', Matrix.Translation((.65, yb - .05, 2.72)) @ back))
    # front
    yf = L / 2
    B.bbox((-1.12, yf - .14, 1.10), (1.12, yf - .02, 2.50), 'glass')
    B.bbox((-.7, yf - .22, 2.56), (.7, yf - .10, 2.84), 'ink')
    B.merge(text(line + ' 快', .26, .012, 'lamp', Matrix.Translation((0, yf - .095, 2.70)) @ rot(90, 0, 180)))
    for s in (1, -1):
        B.rbox((s * .92, yf - .02, .74), (.34, .08, .2), 'beam' if topside else 'lamp', .04)
        B.tube([(s * 1.15, yf - .1, 2.5), (s * 1.42, yf + .12, 2.45), (s * 1.44, yf + .14, 2.1)], .025, 5, 'ink')
        B.rbox((s * 1.44, yf + .14, 1.92), (.16, .10, .38), 'ink', .03)
    if topside:
        for s in (1, -1):                                        # mirrors like the horns of a snail
            B.tube([(s * .98, yf - .42, 2.97), (s * 1.10, yf - .05, 3.0), (s * 1.17, yf + .24, 2.92), (s * 1.18, yf + .30, 2.66)], .030, 5, 'ink')
            B.rbox((s * 1.18, yf + .30, 2.44), (.20, .09, .44), 'ink', .03)
        for x in (-1.13, 1.13):
            for y in (-3.55, 3.45):
                B.cyl((x - .16, y, .48), (x + .16, y, .48), .50, .50, 12, 'ink')
        for i in range(8):                                       # the seams between one sheet of it and the next
            y = -4.9 + i * 1.4
            B.bbox((-1.02, y - .022, H - .01), (1.02, y + .022, H + .012), 'fog')
        for x in (-.98, .98):                                    # and the gutter along either edge
            B.bbox((x - .018, -L / 2 + .2, H - .01), (x + .018, L / 2 - .4, H + .03), 'steel')
        for y in (-3.5, 3.5):                                    # ways out, for emergencies
            B.rbox((0, y, H + .015), (.86, .86, .05), 'fog', .02)
            B.bbox((-.36, y - .36, H + .03), (.36, y + .36, H + .046), body)
        # so that it can be told from a helicopter which of them it is that is not moving
        for d in (-.012, .012):
            B.merge(text(line, 1.05, .006, skirt, Matrix.Translation((d, d, H + .004))))
        return
    B.rbox((0, -1.2, 3.12), (1.7, 2.6, .24), 'pale', .06)
    B.rbox((0, 2.6, 3.10), (1.5, 1.5, .18), 'fog', .05)
    for y in (-3.55 + .0, 3.45):
        for x in (-1.1, 1.1):
            B.cyl((x * 1.0 - .18, y, .50), (x * 1.0 + .18, y, .50), .60, .60, 28, 'ink')
            vwheel(B, x * 1.02, y, .48, .3)


# ---------------------------------------------------------------------------
# Ordinary cars, for looking down on from behind: that is where the lights are. Whatever is in 'paint' comes in every
# colour there is, which is for the game to say.
# ---------------------------------------------------------------------------
def hull(B, rows, mat):
    """rows: how far along it, its bottom and its top there, and half its width."""
    def ring(y, lo, hi, w):
        half = [(w - .07, lo), (w, lo + .16), (w + .012, lo + (hi - lo) * .55), (w - .035, hi - .045), (w - .13, hi)]
        return [V(x, y, z) for x, z in half] + [V(-x, y, z) for x, z in reversed(half)]
    B.loft([ring(*r) for r in rows], mat)


def cabin(B, z0, z1, base, top, w0, w1, mat, posts=()):
    """Glass all round and a lid on it. base, top: from where to where, back and front; posts: how far along the sides the others are."""
    ring = lambda z, w, y0, y1: [V(-w, y0, z), V(w, y0, z), V(w, y1, z), V(-w, y1, z)]
    lo, hi = ring(z0, w0, *base), ring(z1, w1, *top)
    B.loft([lo, hi], 'glass', (False, False))
    a = .042
    def post(p, q, b=a):
        B.loft([[r + V(dx, dy, 0) for dx, dy in ((-a, -b), (a, -b), (a, b), (-a, b))] for r in (p, q)], mat, (False, False))
    for p, q in zip(lo, hi):
        post(p, q)
    for t in posts:
        post(lo[1].lerp(lo[2], t), hi[1].lerp(hi[2], t), .055)
        post(lo[0].lerp(lo[3], t), hi[0].lerp(hi[3], t), .055)
    def lid(z, w, d, b=.13):
        y0, y1 = top[0] - d, top[1] + d
        return [V(-w + b, y0, z), V(w - b, y0, z), V(w, y0 + b, z), V(w, y1 - b, z), V(w - b, y1, z), V(-w + b, y1, z), V(-w, y1 - b, z), V(-w, y0 + b, z)]
    B.loft([lid(z1 - .012, w1 + .045, .05), lid(z1 + .03, w1 + .035, .04), lid(z1 + .055, w1 - .05, -.05)], mat)


def lights(B, y, z0, z1, x0, x1, mat, cut=.09):
    """A pair of them at one end of it, cut off at a slant so that they can be seen from above as well."""
    d = 1 if y > 0 else -1
    for s in (1, -1):
        a, b = sorted((s * x0, s * x1))
        B.prism([(y - d * .18, z0), (y, z0), (y, z1 - cut), (y - d * cut, z1), (y - d * .18, z1)], a, b, mat, axis='x')


def tyres(B, ys, x, r=.32, w=.20):
    for y in ys:
        for s in (1, -1):
            B.cyl((s * x - w / 2, y, r), (s * x + w / 2, y, r), r, r, 10, 'ink')
            B.disc((s * (x + w / 2 + .006), y, r), (s, 0, 0), r * .58, 'fog', 8)


def trim(B, y0, y1, w, z=.52, tall=.14):
    """Bumpers and plates, front and back, and where it all comes out."""
    B.bbox((-w, y0 - .05, z - .20), (w, y0 + .10, z - .02), 'char')
    B.bbox((-w, y1 - .10, z - .20), (w, y1 + .05, z - .04), 'char')
    for y, d in ((y0 - .05, -1), (y1 + .04, 1)):
        a, b = sorted((y, y + d * .03))
        B.bbox((-.24, a, z), (.24, b, z + tall), 'busblue')
        a, b = sorted((y + d * .03, y + d * .036))
        B.bbox((-.18, a, z + .045), (.18, b, z + tall - .045), 'paper')
    B.cyl((-.50, y0 - .11, z - .23), (-.50, y0 + .2, z - .23), .036, .036, 6, 'steel')


def saloon(B, cab=False):
    W = .87
    low, high = ('busblue', 'cab') if cab else ('char', 'paint')
    hull(B, [(-2.26, .42, .84, .78), (-2.16, .28, .95, .84), (-1.50, .24, 1.0, .87), (-.3, .24, .98, .88), (1.0, .24, .95, .88), (1.72, .24, .86, .86), (2.15, .28, .76, .80), (2.26, .40, .62, .72)], high)
    B.bbox((-W - .018, -2.0, .24), (W + .018, 2.0, .58 if cab else .36), low)
    cabin(B, .965, 1.40, (-1.50, 1.10), (-.90, .34), .755, .585, high, (.5,))
    lights(B, -2.31, .64, .93, .38, .86, 'brake')
    lights(B, 2.29, .52, .76, .42, .82, 'beam')
    B.bbox((-.19, -.99, 1.415), (.19, -.93, 1.475), 'brake')
    B.bbox((-.34, 2.22, .50), (.34, 2.275, .66), 'ink')
    B.bbox((-.66, -1.56, .985), (.66, -1.53, 1.008), 'char')         # the lid of the boot
    for s in (1, -1):
        B.box((s * .95, .82, .97), (.20, .09, .12), high)
        B.bbox((min(s * .66, s * .68), 1.14, .90), (max(s * .66, s * .68), 2.0, .945 - .09), 'char')
    tyres(B, (-1.40, 1.40), .80)
    trim(B, -2.26, 2.26, .78)
    if cab:
        B.rbox((0, -.22, 1.545), (.62, .22, .17), 'cream', .03)
        B.merge(text('TAXI', .17, 0, 'ink', Matrix.Translation((0, -.335, 1.545)) @ rot(90, 0, 0), bold=.01))


def wagon(B):
    """Somebody's pride, for driving up mountains."""
    W = .90
    hull(B, [(-2.12, .46, .98, .84), (-2.04, .32, 1.05, .89), (-1.0, .30, 1.05, .90), (1.0, .30, 1.03, .90), (1.78, .32, .97, .87), (2.06, .36, .85, .80), (2.14, .46, .70, .74)], 'paint')
    B.bbox((-W - .02, -2.0, .28), (W + .02, 2.0, .50), 'char')
    cabin(B, 1.03, 1.56, (-2.03, 1.06), (-1.82, .30), .80, .66, 'paint', (.34, .66))
    lights(B, -2.18, .84, 1.36, .69, .90, 'brake', .05)
    lights(B, 2.17, .66, .90, .46, .84, 'beam')
    B.bbox((-.22, -1.91, 1.575), (.22, -1.85, 1.64), 'brake')
    B.bbox((-.40, 2.10, .58), (.40, 2.155, .82), 'ink')
    for s in (1, -1):
        B.bbox((s * .56 - .022, -1.55, 1.60), (s * .56 + .022, .05, 1.68), 'steel')
        B.box((s * .97, .90, 1.06), (.22, .10, .15), 'paint')
    tyres(B, (-1.32, 1.34), .82, .37, .24)
    trim(B, -2.12, 2.14, .82, .62)


def breadvan(B):
    """A loaf of bread on wheels, and half the traffic anywhere."""
    W = .82
    hull(B, [(-1.98, .40, 1.02, .79), (-1.92, .28, 1.08, .82), (1.2, .28, 1.06, .82), (1.84, .30, .98, .80), (2.02, .36, .80, .76)], 'paint')
    B.bbox((-W - .018, -1.9, .26), (W + .018, 1.8, .44), 'char')
    cabin(B, 1.06, 1.80, (-1.93, 1.74), (-1.86, 1.16), .765, .69, 'paint', (.27, .54, .80))
    lights(B, -2.05, .78, 1.42, .64, .83, 'brake', .05)
    lights(B, 2.06, .58, .84, .40, .78, 'beam')
    for i in range(4):
        B.bbox((-.60, -1.5 + i * .68, 1.84), (.60, -1.46 + i * .68, 1.875), 'steel')
    for s in (1, -1):
        B.box((s * .90, 1.42, 1.14), (.22, .08, .20), 'ink')
    tyres(B, (-1.28, 1.25), .76, .31, .18)
    trim(B, -1.98, 2.02, .76, .56)


def flatbed(B, cabin_of):
    """Blue, like every other one of them, and more on it than it says on the side that there may be."""
    B.bbox((-.92, -2.62, .74), (.92, .98, .86), 'steel')
    for s in (1, -1):
        B.bbox((min(s * .90, s * .95), -2.62, .80), (max(s * .90, s * .95), .98, 1.18), 'busblue')
        for i in range(4):
            B.bbox((min(s * .94, s * .975), -2.45 + i * 1.08, .74), (max(s * .94, s * .975), -2.37 + i * 1.08, 1.20), 'denim')
    B.bbox((-.95, -2.66, .80), (.95, -2.60, 1.18), 'busblue')
    B.bbox((-.60, -2.45, .46), (.60, 1.2, .74), 'ink')
    for x, y, w, l, h, c in ((-.44, -2.02, .84, 1.02, .58, 'paper'), (.44, -1.94, .80, 1.16, .50, 'cream'), (-.40, -.86, .90, 1.12, .48, 'wood'), (.47, -.72, .78, 1.02, .64, 'paper'), (-.06, .40, 1.66, .90, .56, 'rust'), (.02, -1.42, 1.02, 1.22, .40, 'cream')):
        z = .86 if (x, y) != (.02, -1.42) else 1.36
        B.rbox((x, y, z + h / 2), (w, l, h), c, .09)
    lights(B, -2.70, .58, .78, .44, .90, 'brake', .03)
    cabin_of(B, 1.10, 2.62, 'busblue', 2.06)
    lights(B, 2.66, .74, .98, .56, .90, 'beam', .03)
    B.box((0, -2.675, .48), (.48, .03, .14), 'tactile')
    tyres(B, (-1.60, 1.72), .78, .38, .24)

