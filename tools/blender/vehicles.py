"""The bus. It stands on the ground and faces +Y.

Imported, not run: street.py has it drive past, and roofs.py has it stand still, to be run across."""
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
           ['slate', skirt, 'char', body, body, body, body])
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
        B.rbox((s * 1.03, yb - .035, 1.28), (.12, .08, .20), 'red', .02)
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
        B.rbox((s * .92, yf - .02, .74), (.34, .08, .2), 'lamp', .04)
        B.tube([(s * 1.15, yf - .1, 2.5), (s * 1.42, yf + .12, 2.45), (s * 1.44, yf + .14, 2.1)], .025, 5, 'ink')
        B.rbox((s * 1.44, yf + .14, 1.92), (.16, .10, .38), 'ink', .03)
    if topside:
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
