"""Game of Farms scenery — the models the farms add to the ones borrowed from Settlers, made
in Blender: two breeds of cow (the head apart, so it can graze), corn, trees, rushes, a
farmhouse (its roof apart, so it can be any color), a wind pump and its wheel, a silo, a
tractor, a combine, a pickup (its paint apart), a fence, signs and a plank bridge.

    pip install bpy          (Blender as a Python module; no Blender window needed)
    python tools/farms/scenery/farm.py

writes web/games/farms/js/view/models/farm.js. The shapes, the painter and the scale are
tools/settlers/scenery/kit.py's, so everything stands together in one style. Whatever is
painted near white here (roofs, rails, the pickup) takes a farmer's color in the game.
"""
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../../settlers/scenery'))
from fields import block, flat, timber  # noqa: E402
from forest import crown, leaves, trunk, bark  # noqa: E402
from kit import Model, Vector, blobs, mix, noise, obj, pack, reset, rgb, rings, tube  # noqa: E402

TAU = math.pi * 2
WHITE, CREAM = rgb('#ffffff'), rgb('#fff6e0')
RUBBER, RUBBER_LIGHT, STEEL, CHROME = rgb('#2b2a2b'), rgb('#5a5755'), rgb('#9aa3ab'), rgb('#dfe6ea')
GLASS, GLASS_LIGHT = rgb('#4f87a3'), rgb('#cfeefa')


def glass(p, n, s, i):
    return mix(GLASS, GLASS_LIGHT, 0.25 + n.z * 0.5 + 0.35 * math.sin((p.x + p.z * 1.6) * 90))


def coat(c):
    """Enamel: brighter on top, dark in the creases."""
    return lambda p, n, s, i: c * (0.42 + 0.5 * s + 0.16 * max(0.0, n.z))


def loft(name, sections, n=16, caps=True):
    """A body along x: each section is (x, half width, low, high, squareness)."""
    loops = []
    for x, w, lo, hi, sq in sections:
        loop = []
        for i in range(n):
            a = TAU * (i + 0.5) / n
            c, s = math.cos(a), math.sin(a)
            loop.append((x, math.copysign(abs(c) ** (1 / sq), c) * w, (lo + hi) / 2 + math.copysign(abs(s) ** (1 / sq), s) * (hi - lo) / 2))
        loops.append(loop)
    return rings(name, loops, caps, caps)


def lathe(name, c, profile, n=18):
    """Something turned about an axle along y: profile is a list of (offset along y, radius)."""
    return rings(name, [[(c[0] + math.cos(a) * r, c[1] + y, c[2] - math.sin(a) * r) for a in (TAU * i / n for i in range(n))] for y, r in profile], False, False)


def wheel(m, c, r, wide, hub, lugs=0, inner=0.56):
    """A tired wheel: treads when it is a tractor's, a painted hub either side."""
    h = wide / 2
    k = inner * r
    n = 22

    def tire(p, q, s, i):
        d = math.hypot(p.x - c[0], p.z - c[2])
        return mix(RUBBER, RUBBER_LIGHT, s * 0.5 + (0.35 if d > r * 0.93 else 0)) * (0.5 + 0.6 * s)
    m.add(lathe('tire', c, [(-h * 0.7, k), (-h, k * 1.12), (-h, r * 0.9), (-h * 0.72, r), (h * 0.72, r), (h, r * 0.9), (h, k * 1.12), (h * 0.7, k)], n), tire, smooth=40)
    m.add(lathe('rim', c, [(-h * 0.8, 0.0004), (-h * 0.72, k * 0.34), (-h * 0.35, k * 0.7), (-h * 0.8, k * 1.06)], n), coat(hub), smooth=35)
    m.add(lathe('rim', c, [(h * 0.8, k * 1.06), (h * 0.35, k * 0.7), (h * 0.72, k * 0.34), (h * 0.8, 0.0004)], n), coat(hub), smooth=35)
    for j in range(lugs):
        a = TAU * j / lugs
        for sy in (-1, 1):
            b = a + (0.0 if sy < 0 else math.pi / lugs)
            u, t = Vector((math.cos(b), 0, math.sin(b))), Vector((-math.sin(b), 0, math.cos(b)))
            q = Vector(c) + u * r * 0.985
            v = [q + t * (e * r * 0.045) + Vector((0, sy * y, 0)) + t * (r * 0.13 if y > 0.001 else 0) + u * o for o in (0, r * 0.06) for e, y in ((-1, 0), (1, 0), (1, h * 0.98), (-1, h * 0.98))]
            f = [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
            m.add(obj('lug', v, f if sy > 0 else [x[::-1] for x in f]), flat(RUBBER_LIGHT), smooth=False)


# ---- cattle -------------------------------------------------------------------------------
COW_NECK = (0, -0.07, 0.112)  # where the head turns (kept in step with herd.js)


def hide(kind):
    black, white, red, deep = rgb('#2a2422'), rgb('#fffaf0'), rgb('#a8552c'), rgb('#6a2f17')
    off = Vector((3.1, 0.4, 7.7))

    def holstein(p, n, s, i):
        v = noise.noise(Vector((p.x * 15 + (4 if p.x > 0 else 0), p.y * 17, p.z * 12)) + off) + 0.05
        c = mix(white, black, v * 9 + 0.5)
        c = mix(c, white, (0.052 - p.z) * 80)               # white legs and belly
        return c * (0.42 + 0.68 * s)

    def hereford(p, n, s, i):
        c = mix(deep, red, 0.35 + s * 0.7 + noise.noise(p * 40) * 0.3)
        belly = (0.05 - p.z) * 60 if abs(p.x) < 0.02 else (0.03 - p.z) * 90
        return mix(c, white * (0.5 + 0.55 * s), belly)
    return holstein if kind == 'black' else hereford


def cow(name, kind):
    """The body, facing -y: a deep barrel, hips and shoulders, on four hocked legs."""
    m = Model(name)
    balls = [(0, y, z, r) for y, z, r in (
        (-0.052, 0.088, 0.034), (-0.034, 0.083, 0.0385), (-0.012, 0.08, 0.0405), (0.012, 0.08, 0.041), (0.034, 0.084, 0.039), (0.055, 0.09, 0.034),
        (-0.068, 0.1, 0.0245), (-0.078, 0.107, 0.0215), (-0.056, 0.07, 0.024), (0.068, 0.1, 0.021))]
    for sx in (-1, 1):
        balls += [(sx * 0.019, 0.056, 0.097, 0.02), (sx * 0.021, 0.052, 0.075, 0.0225), (sx * 0.019, -0.05, 0.075, 0.023), (sx * 0.013, -0.044, 0.106, 0.016)]
    paint = hide(kind)
    m.add(blobs('hide', balls, 0.0042, 1150, smooth=2), paint)
    hoof = rgb('#3a2c22')
    leg = lambda p, n, s, i: hoof if p.z < 0.009 else paint(p, n, s, i)
    for sx in (-1, 1):
        x = sx * 0.0215
        m.add(tube('fore', [(x, -0.05, -0.002), (x, -0.05, 0.008), (x, -0.049, 0.011), (x, -0.049, 0.033), (x, -0.048, 0.039), (x, -0.049, 0.07)], [0.0088, 0.0078, 0.0062, 0.0064, 0.0078, 0.0125], 8), leg)
        m.add(tube('hind', [(x, 0.06, -0.002), (x, 0.06, 0.008), (x, 0.061, 0.011), (x, 0.067, 0.036), (x, 0.064, 0.044), (x, 0.056, 0.075)], [0.0088, 0.0078, 0.0062, 0.0068, 0.0092, 0.016], 8), leg)
    if kind == 'black':
        m.add(blobs('udder', [(0, 0.035, 0.044, 0.0135), (-0.007, 0.03, 0.043, 0.01), (0.007, 0.03, 0.043, 0.01)], 0.004, 110, smooth=1), flat(rgb('#f3b3a6')))
    m.add(tube('tail', [(0, 0.086, 0.106), (0, 0.095, 0.1), (0, 0.098, 0.075), (0, 0.098, 0.05)], [0.0045, 0.0036, 0.0028, 0.0026], 6), paint)
    m.add(tube('switch', [(0, 0.098, 0.053), (0, 0.099, 0.042), (0, 0.098, 0.028)], [0.0026, 0.0062, 0.001], 6), flat(rgb('#f3ead9') if kind != 'black' else rgb('#2a2422')))
    return m


def cow_head(name, kind):
    """The head about its neck: broad forehead, long face, soft pink muzzle, ears and horns."""
    m = Model(name)
    white, muzzle, horn = rgb('#fffaf0'), rgb('#f0b3a2'), rgb('#e9dcc0')
    dark = rgb('#2a2422') if kind == 'black' else rgb('#a8552c')

    def face(p, n, s, i):
        blaze = 1 if kind != 'black' else (0.0075 - abs(p.x) - max(0.0, -p.y - 0.03) * -0.2) * 300
        c = mix(dark, white, blaze if p.y < -0.008 else blaze * 0.6 - 0.2)
        c = mix(c, muzzle, (-0.062 - p.y) * 200)
        return c * (0.45 + 0.65 * s)
    head = tube('head', [(0, 0.02, -0.008), (0, 0.004, 0.004), (0, -0.014, 0.012), (0, -0.032, 0.008), (0, -0.05, -0.002), (0, -0.064, -0.011), (0, -0.074, -0.016), (0, -0.079, -0.018)], [0.021, 0.0205, 0.0205, 0.0195, 0.0155, 0.0148, 0.0138, 0.006], 14)
    m.add(head, face)
    for sx in (-1, 1):
        m.add(tube('ear', [(sx * 0.016, -0.007, 0.02), (sx * 0.028, -0.006, 0.02), (sx * 0.041, -0.006, 0.014)], [0.0045, 0.0085, 0.002], 7, squash=lambda k, a: 0.75), flat(dark))
        m.add(tube('horn', [(sx * 0.012, -0.004, 0.027), (sx * 0.022, -0.005, 0.034), (sx * 0.027, -0.009, 0.043)], [0.0036, 0.0028, 0.0008], 6), flat(horn))
        m.add(tube('eye', [(sx * 0.0165, -0.03, 0.0145), (sx * 0.0205, -0.0315, 0.0155)], [0.0042, 0.0026], 7), lambda p, n, s, i: rgb('#fff4d8') if n.z > 0.45 else rgb('#120d0b'))
        m.add(tube('nostril', [(sx * 0.0058, -0.0765, -0.0105), (sx * 0.0064, -0.0795, -0.0125)], [0.0025, 0.0016], 5), flat(rgb('#8a4a42')))
    return m


# ---- crops ----------------------------------------------------------------------------------
def corn():
    """A short length of a row (along x): tall stalks, arching leaves, ears and tassels."""
    rnd = random.Random(6)
    m = Model('corn')
    deep, leaf, tip = rgb('#4c8a30'), rgb('#79b83f'), rgb('#cfe06e')
    husk, cob, tassel = rgb('#a9c85a'), rgb('#ffd23c'), rgb('#e8c46a')
    verts, faces, tone = [], [], []

    def put(points, fs, c):
        b = len(verts)
        verts.extend(points)
        tone.extend(c)
        faces.extend(tuple(b + i for i in f) for f in fs)
    for k in range(4):
        x = -0.0525 + 0.035 * k + rnd.uniform(-0.004, 0.004)
        y, h = rnd.uniform(-0.005, 0.005), rnd.uniform(0.15, 0.175)
        o = Vector((x, y, 0))
        tri = [Vector((math.cos(b), math.sin(b), 0)) * 0.0032 for b in (0.3, 0.3 + TAU / 3, 0.3 + 2 * TAU / 3)]
        put([o + t + Vector((0, 0, -0.003)) for t in tri] + [o + t * 0.6 + Vector((0, 0, h)) for t in tri], [(0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5)], [deep] * 3 + [leaf] * 3)
        turn = rnd.random() * TAU
        for j in range(7):
            a = turn + j * 2.6 + rnd.uniform(-0.3, 0.3)
            z = 0.02 + (h - 0.045) * j / 6.5
            ln = rnd.uniform(0.045, 0.06) * (1 - 0.3 * j / 7)
            d, side = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
            at = lambda t: o + d * ln * t + Vector((0, 0, z + ln * (1.35 * t - 1.6 * t * t)))
            w = 0.0062
            put([at(0) - side * 0.002, at(0) + side * 0.002, at(0.38) - side * w, at(0.38) + Vector((0, 0, -0.0025)), at(0.38) + side * w, at(0.75) - side * w * 0.7, at(0.75) + side * w * 0.7, at(1.05)],
                [(0, 1, 3, 2), (1, 4, 3), (2, 3, 5), (3, 4, 6), (3, 6, 5), (5, 6, 7)], [deep, deep, leaf, deep, leaf, mix(leaf, tip, 0.6), mix(leaf, tip, 0.6), tip])
        for e in range(2 if k % 2 else 1):  # ears, half out of their husks
            a = turn + 1 + e * 2.7
            d = Vector((math.cos(a) * 0.45, math.sin(a) * 0.45, 0.9)).normalized()
            b = o + Vector((math.cos(a) * 0.003, math.sin(a) * 0.003, h * (0.42 + 0.14 * e)))
            u = d.cross(Vector((0.2, 1, 0.1))).normalized()
            w = d.cross(u)
            ring = lambda t, r: [b + d * t + (u * math.cos(c) + w * math.sin(c)) * r for c in (TAU * i / 5 for i in range(5))]
            fs = [(r * 5 + i, r * 5 + (i + 1) % 5, r * 5 + 5 + (i + 1) % 5, r * 5 + 5 + i) for r in range(3) for i in range(5)] + [(15, 16, 17, 18, 19)]
            put(ring(0, 0.003) + ring(0.013, 0.0072) + ring(0.019, 0.0066) + ring(0.036, 0.002), fs, [husk] * 5 + [husk] * 5 + [cob] * 10)
        top = o + Vector((0, 0, h - 0.004))
        for j in range(5):
            a = turn + TAU * j / 5
            d = Vector((math.cos(a) * 0.4, math.sin(a) * 0.4, 1)).normalized() if j else Vector((0, 0, 1))
            side = Vector((-math.sin(a), math.cos(a), 0)) * 0.0026
            put([top, top + d * 0.013 + side, top + d * 0.03, top + d * 0.013 - side], [(0, 1, 2, 3)], [tassel, tassel, rgb('#fff0b0'), tassel])
    m.add(obj('corn', verts, faces), lambda p, n, s, i: tone[i] * (0.7 + 0.4 * min(1, p.z / 0.12)), up=0.8)
    return m


def apple_tree():
    rnd = random.Random(31)
    m = Model('appleTree')
    r, z = 0.078, 0.145
    m.add(trunk(rnd, z, 0.0165), bark)
    balls = crown(rnd, 0, 0, z, r, 20, flat=0.8)
    m.add(blobs('crown', balls, 0.0055, 950, smooth=1), leaves(z - r, z + r))
    red, light = rgb('#d3271d'), rgb('#ff7a4a')
    for k in range(17):
        h = 0.8 - 1.45 * (k + 0.5) / 17
        a, q = k * 2.39996 + 0.4, math.sqrt(1 - h * h)
        out = Vector((math.cos(a) * q, math.sin(a) * q, h * 0.82))
        c = Vector((0, 0, z)) + out * (r + 0.001)
        loops = [[(c.x + math.cos(TAU * i / 6) * rr, c.y + math.sin(TAU * i / 6) * rr, c.z + zz) for i in range(6)] for zz, rr in ((-0.0095, 0.002), (-0.0045, 0.0088), (0.0045, 0.009), (0.0088, 0.0025))]
        m.add(rings('apple', loops, True, True), lambda p, n, s, i: mix(red, light, n.z * 0.7) * (0.7 + 0.35 * s))
    return m


def tree_far():
    """A leafy tree for the countryside, light enough to stand there by the hundred."""
    rnd = random.Random(12)
    m = Model('treeFar')
    m.add(trunk(rnd, 0.19, 0.021, sides=6), bark)
    m.add(blobs('crown', crown(rnd, 0, 0, 0.2, 0.098, 14) + crown(rnd, 0.05, 0.02, 0.235, 0.055, 7), 0.009, 360, smooth=1), leaves(0.1, 0.3))
    return m


def rushes():
    """A clump of bulrushes: a few blades and three brown heads."""
    rnd = random.Random(27)
    m = Model('rushes')
    root, tip, brown = rgb('#4d7a2a'), rgb('#a9c65a'), rgb('#7a4a24')
    for k in range(9):
        a, h = k * 2.4, rnd.uniform(0.075, 0.13)
        o = Vector((math.cos(a), math.sin(a), 0)) * (0.004 + 0.004 * math.sqrt(k))
        out = Vector((math.cos(a), math.sin(a), 0)) * h * rnd.uniform(0.12, 0.34)
        side = Vector((-math.sin(a), math.cos(a), 0)) * 0.0028
        up = Vector((0, 0, h))
        m.add(obj('blade', [o - side, o + side, o + out * 0.3 + up * 0.6 + side * 0.8, o + out * 0.3 + up * 0.6 - side * 0.8, o + out + up], [(0, 1, 2, 3), (3, 2, 4)]), lambda p, n, s, i: mix(root, tip, p.z / 0.12), up=0.8)
    for k in range(3):
        a, h = k * 2.1 + 0.7, 0.115 + 0.014 * k
        o = Vector((math.cos(a) * 0.009, math.sin(a) * 0.009, 0))
        e = o * 1.6 + Vector((0, 0, h))
        m.add(tube('stem', [o, e], [0.0013, 0.0011], 3, caps=False), flat(tip))
        m.add(tube('head', [e, e + Vector((0, 0, 0.004)), e + Vector((0, 0, 0.022)), e + Vector((0, 0, 0.026))], [0.0015, 0.0045, 0.0043, 0.0012], 5), flat(brown))
    return m


# ---- buildings --------------------------------------------------------------------------------
def shingles(m, rnd, half, y0, y1, wall, peak, tones, over=0.12, rows=8, lift=0.004, x=0.0, wide=(0.014, 0.022)):
    """Both sides of a gable roof whose ridge runs along y (half: from ridge to wall)."""
    for sx in (-1, 1):
        for k in range(rows):
            t0, t1 = -over + (1 + over) * k / rows, -over + (1 + over) * (k + 1.25) / rows
            at = lambda t, up: (x + sx * half * (1 - t), wall + (peak - wall) * t + up)
            q = y0 - (0.006 if k % 2 else 0)
            while q < y1:
                L = min(rnd.uniform(*wide), y1 + 0.003 - q)
                (xa, za), (xb, zb) = at(t0, lift + 0.003), at(min(1.0, t1), lift)
                c = tones[rnd.randrange(len(tones))] * rnd.uniform(0.92, 1.06)
                if L > 0.003:
                    v = [(xa, q, za), (xa, q + L * 0.95, za), (xb, q + L * 0.95, zb), (xb, q, zb), (xa, q, za - 0.0035), (xa, q + L * 0.95, za - 0.0035)]
                    m.add(obj('shingle', v, [(0, 1, 2, 3)[::sx], (4, 5, 1, 0)[::sx]]), lambda p, n_, s, i, c=c: c * (0.6 + 0.5 * s), smooth=False)
                q += L


HW, HD, HWALL, HPEAK = 0.085, 0.115, 0.125, 0.2  # the house: half its width and depth (it is turned a quarter in house())


def turned(m):
    """Turns a finished model a quarter, so a roof ridge along y runs along x."""
    for o, *_ in m.parts:
        for v in o.data.vertices:
            v.co = Vector((v.co.y, -v.co.x, v.co.z))
        o.data.update()
    return m


def farmhouse():
    """A white clapboard farmhouse, its porch toward -y, a brick chimney at one end."""
    m = Model('farmhouse')
    cream, shade, trim, dark = rgb('#fffaf0'), rgb('#c9b793'), rgb('#ffffff'), rgb('#33302f')
    stone = rgb('#a39c90')
    w, d = HD, HW          # along x, along y
    base = lambda k, z: [(-w * k, -d * k, z), (w * k, -d * k, z), (w * k, d * k, z), (-w * k, d * k, z)]
    m.add(rings('foot', [base(1.02, -0.01), base(1.02, 0.014)], False, True), lambda p, n, s, i: stone * (0.5 + 0.5 * s), smooth=False)
    rows = 12
    for k in range(rows):
        z0, z1 = 0.013 + (HWALL - 0.013) * k / rows, 0.013 + (HWALL - 0.013) * (k + 1) / rows
        m.add(rings('board', [base(1 - 0.012, z0), base(1.008, z0), base(0.998, z1 + 0.0006)]), lambda p, n, s, i, z0=z0: mix(shade, cream, s * 1.0 + 0.3 + (p.z - z0) * 22), smooth=False)
    for sx in (-1, 1):  # the gables, board by board
        for k in range(7):
            t0, t1 = k / 7, (k + 1) / 7
            z0, z1 = HWALL + (HPEAK - HWALL) * t0, HWALL + (HPEAK - HWALL) * t1
            f = [(sx * w * 1.006, -d * (1 - t0), z0), (sx * w * 1.006, d * (1 - t0), z0), (sx * w * 0.998, d * (1 - t1), z1), (sx * w * 0.998, -d * (1 - t1), z1)]
            m.add(obj('gable', f[:3] if k == 6 else f, [((0, 1, 2) if k == 6 else (0, 1, 2, 3))[::sx]]), lambda p, n, s, i, z0=z0: mix(shade, cream, s + 0.3 + (p.z - z0) * 22), smooth=False)
        for sy in (-1, 1):
            block(m, (sx * w, sy * d, HWALL / 2 + 0.006), (0.0085, 0.0085, HWALL - 0.012), flat(trim))

    def window(x, y, z, face, wide=0.021, tall=0.03):
        """face: which way it looks, 'y' (-y), 'Y' (+y) or 'x'/'X' (-x, +x)."""
        s = -1 if face in 'yx' else 1
        if face in 'yY':
            block(m, (x, y, z), (wide + 0.009, 0.005, tall + 0.009), flat(trim))
            block(m, (x, y + s * 0.0012, z), (wide, 0.005, tall), lambda p, n, sh, i: mix(rgb('#3f6f86'), rgb('#bfe6f2'), 0.35 + (p.z - z) * 22))
            block(m, (x, y + s * 0.0017, z), (0.0022, 0.0052, tall), flat(trim)); block(m, (x, y + s * 0.0017, z), (wide, 0.0052, 0.0022), flat(trim))
            for q in (-1, 1):
                block(m, (x + q * (wide / 2 + 0.0085), y + s * 0.0006, z), (0.0075, 0.005, tall + 0.004), flat(rgb('#466a4d')))
        else:
            block(m, (x, y, z), (0.005, wide + 0.009, tall + 0.009), flat(trim))
            block(m, (x + s * 0.0012, y, z), (0.005, wide, tall), lambda p, n, sh, i: mix(rgb('#3f6f86'), rgb('#bfe6f2'), 0.35 + (p.z - z) * 22))
            block(m, (x + s * 0.0017, y, z), (0.0052, 0.0022, tall), flat(trim)); block(m, (x + s * 0.0017, y, z), (0.0052, wide, 0.0022), flat(trim))
    for x in (-0.072, 0.0, 0.072):
        window(x, -d - 0.001, 0.1, 'y', 0.019, 0.026)
        window(x, d + 0.001, 0.09, 'Y')
    for x in (-0.072, 0.072):
        window(x, -d - 0.001, 0.045, 'y', 0.022, 0.032)
    for f, x in (('x', -w - 0.001), ('X', w + 0.001)):
        for y in (-0.038, 0.038):
            window(x, y, 0.05, f); window(x, y, 0.1, f, 0.019, 0.026)
        window(x, 0, 0.152, f, 0.016, 0.02)
    # the door, up on the porch
    block(m, (0, -d - 0.001, 0.045), (0.029, 0.006, 0.058), flat(trim))
    block(m, (0, -d - 0.0025, 0.044), (0.021, 0.006, 0.052), flat(rgb('#9c3b2b')))
    block(m, (0, -d - 0.004, 0.056), (0.013, 0.0048, 0.018), glass)
    y = -d - 0.024
    for k in range(5):
        block(m, (0, -d - 0.005 - k * 0.0095, 0.0125), (0.214, 0.0088, 0.006), timber)
    block(m, (0, y, 0.003), (0.206, 0.04, 0.014), flat(rgb('#6f6659')))
    for k in range(2):
        block(m, (0, -d - 0.052 - k * 0.009, 0.008 - k * 0.006), (0.044, 0.0095, 0.006), timber)
    for x in (-0.1, -0.05, 0.05, 0.1):
        block(m, (x, -d - 0.044, 0.043), (0.0052, 0.0052, 0.056), flat(trim))
    for a, b in ((-0.1, -0.05), (0.05, 0.1)):
        for z in (0.021, 0.0345):
            block(m, ((a + b) / 2, -d - 0.044, z), (b - a, 0.0032, 0.0034), flat(trim))
        for j in range(5):
            block(m, (a + (b - a) * (j + 0.5) / 5, -d - 0.044, 0.028), (0.0026, 0.0026, 0.0125), flat(trim))
    block(m, (0, -d - 0.044, 0.0725), (0.212, 0.0058, 0.005), flat(trim))
    # the chimney, course by course
    brick = [rgb(c) for c in ('#a8523a', '#b8634a', '#96452f')]
    rnd = random.Random(4)
    for k in range(9):
        z = 0.148 + k * 0.0092
        for i in range(4):
            sx, sy = ((-1, -1), (1, -1), (1, 1), (-1, 1))[(i + k % 2) % 4]
            block(m, (0.066 + sx * 0.0055, 0.03 + sy * 0.005, z), (0.0108, 0.0098, 0.0084), flat(brick[rnd.randrange(3)]))
    block(m, (0.066, 0.03, 0.231), (0.028, 0.026, 0.0055), flat(rgb('#8c8478')))
    block(m, (0.066, 0.03, 0.2345), (0.012, 0.011, 0.003), flat(dark))
    return m


def house_roof():
    """The farmhouse's roof and its porch's, near white: the game paints them."""
    rnd = random.Random(14)
    m = Model('houseRoof')
    tones = [WHITE * k for k in (0.95, 0.82, 0.88, 0.75)]
    shingles(m, rnd, HW, -HD - 0.013, HD + 0.01, HWALL, HPEAK, tones, over=0.15, rows=9)
    m.add(tube('ridge', [(0, -HD - 0.014, HPEAK + 0.0055), (0, HD + 0.014, HPEAK + 0.0055)], [0.0045, 0.0045], 6), flat(WHITE * 0.7), smooth=False)
    turned(m)
    for sx in (-1, 1):
        for sy in (-1, 1):
            m.add(tube('barge', [(sx * (HD + 0.013), sy * HW * 1.16, HWALL - (HPEAK - HWALL) * 0.15), (sx * (HD + 0.013), 0, HPEAK + 0.003)], [0.0036, 0.0036], 4), flat(WHITE * 0.95), smooth=False)
    # the porch roof slopes down to the front
    for k in range(4):
        a, b = k / 4, (k + 1.2) / 4
        y0, y1 = -HW - 0.056 + 0.058 * a, -HW - 0.056 + 0.058 * min(1, b)
        z0, z1 = 0.0755 + 0.013 * a + 0.0025, 0.0755 + 0.013 * min(1, b)
        x = -0.111 - (0.006 if k % 2 else 0)
        while x < 0.111:
            L = min(rnd.uniform(0.014, 0.022), 0.113 - x)
            c = tones[rnd.randrange(4)]
            if L > 0.003:
                m.add(obj('shingle', [(x, y0, z0), (x + L * 0.95, y0, z0), (x + L * 0.95, y1, z1), (x, y1, z1), (x, y0, z0 - 0.004), (x + L * 0.95, y0, z0 - 0.004)], [(0, 1, 2, 3), (4, 5, 1, 0)]), lambda p, n, s, i, c=c: c * (0.6 + 0.5 * s), smooth=False)
            x += L
    return m


PUMP_HUB = (0, -0.034, 0.47)  # where the wheel turns (kept in step with farmyard.js)


def windpump():
    """A lattice tower with a water tank at its foot; the wheel is apart, its tail stands behind."""
    m = Model('windpump')
    top, foot, high = 0.013, 0.06, 0.45
    steel, tin = rgb('#a9b0b3'), rgb('#cfd5d4')
    paint = lambda p, n, s, i: mix(steel, rgb('#8a5a3c'), noise.noise(p * 40) * 0.8 - 0.1) * (0.5 + 0.6 * s)
    legs = ((-1, -1), (1, -1), (1, 1), (-1, 1))
    at = lambda k, t: Vector((legs[k][0] * (foot + (top - foot) * t), legs[k][1] * (foot + (top - foot) * t), high * t))
    for k in range(4):
        m.add(tube('leg', [at(k, -0.02), at(k, 1)], [0.0036, 0.0028], 4), paint, smooth=False)
        steps = (0.0, 0.27, 0.5, 0.69, 0.85, 1.0)
        for j in range(5):
            m.add(tube('cross', [at(k, steps[j]), at((k + 1) % 4, steps[j + 1])], [0.0018, 0.0018], 3), paint, smooth=False)
            m.add(tube('cross', [at((k + 1) % 4, steps[j]), at(k, steps[j + 1])], [0.0018, 0.0018], 3), paint, smooth=False)
            m.add(tube('girt', [at(k, steps[j + 1]), at((k + 1) % 4, steps[j + 1])], [0.0021, 0.0021], 3), paint, smooth=False)
    for k in range(5):
        block(m, (0, -0.024 + k * 0.012, high * 0.9), (0.06, 0.0105, 0.004), timber)
    m.add(tube('head', [(0, 0.02, 0.47), (0, -0.026, 0.47)], [0.009, 0.0085], 8), paint, smooth=40)
    m.add(tube('mast', [(0, 0, high - 0.004), (0, 0, 0.47)], [0.006, 0.006], 6), paint)
    m.add(tube('boom', [(0, 0.015, 0.47), (0, 0.075, 0.474)], [0.0022, 0.0018], 4), paint, smooth=False)
    red = rgb('#c23a2a')
    vane = [(0, 0.062, 0.474), (0, 0.078, 0.496), (0, 0.128, 0.505), (0, 0.118, 0.474), (0, 0.128, 0.445), (0, 0.078, 0.452)]
    for f in ((0, 1, 2, 3, 4, 5), (5, 4, 3, 2, 1, 0)):
        m.add(obj('vane', [(x + (0.0008 if f[0] else -0.0008), y, z) for x, y, z in vane], [f]), lambda p, n, s, i: (CREAM if 0.088 < p.y < 0.1 else red) * (0.7 + 0.3 * s), smooth=False)
    m.add(tube('rod', [(0, 0, 0), (0, 0, high)], [0.0016, 0.0016], 4), paint, smooth=False)
    # the tank: staves and hoops, brim full
    n, cx, cy, r = 14, 0.095, -0.03, 0.043
    ring = lambda k, z: [(cx + math.cos(TAU * i / n) * r * k, cy + math.sin(TAU * i / n) * r * k, z) for i in range(n)]
    m.add(rings('tank', [ring(1.0, -0.006), ring(1.02, 0.044), ring(0.92, 0.044), ring(0.92, 0.036)]), lambda p, q, s, i: tin * 0.8 * (0.45 + 0.55 * s) if 0.012 < p.z < 0.016 else timber(p, q, s, i), smooth=False)
    for z in (0.01, 0.034):
        m.add(rings('hoop', [ring(1.015, z - 0.002), ring(1.045, z - 0.002), ring(1.045, z + 0.002), ring(1.015, z + 0.002)]), flat(steel), smooth=False)
    m.add(obj('water', [(cx, cy, 0.038)] + [(x, y, 0.038) for x, y, _ in ring(0.93, 0)], [(0, i + 1, (i + 1) % n + 1) for i in range(n)]), lambda p, q, s, i: mix(rgb('#3f93ad'), rgb('#c4edf2'), 0.5 if i else 0.15), smooth=False)
    m.add(tube('spout', [(0, 0, 0.056), (0.05, -0.014, 0.056), (0.066, -0.02, 0.05)], [0.0032, 0.0032, 0.0032], 5), paint)
    return m


def pump_wheel():
    """Eighteen curved blades about a hub, in the x-z plane, looking toward -y."""
    m = Model('pumpWheel')
    tin, light, red = rgb('#c3cbcc'), rgb('#f4f7f5'), rgb('#c23a2a')
    m.add(tube('hub', [(0, 0.006, 0), (0, -0.006, 0), (0, -0.01, 0)], [0.009, 0.009, 0.003], 8), flat(red), smooth=40)
    n = 18
    for r in (0.036, 0.082):
        m.add(rings('hoop', [[(math.cos(TAU * i / n) * q, y, math.sin(TAU * i / n) * q) for i in range(n)] for q, y in ((r - 0.0012, 0.001), (r + 0.0012, 0.001), (r + 0.0012, 0.004), (r - 0.0012, 0.004), (r - 0.0012, 0.001))]), flat(rgb('#8f979a')), smooth=False)
    for k in range(6):
        a = TAU * k / 6
        d = Vector((math.cos(a), 0, math.sin(a)))
        m.add(tube('spoke', [d * 0.006, d * 0.084], [0.0016, 0.0014], 3), flat(rgb('#8f979a')), smooth=False)
    for k in range(n):
        a = TAU * k / n
        d, u = Vector((math.cos(a), 0, math.sin(a))), Vector((-math.sin(a), 0, math.cos(a)))
        q = lambda r, w, y: d * r + u * w + Vector((0, y, 0))
        pts = [q(0.034, -0.0045, 0.002), q(0.034, 0.0045, -0.004), q(0.1, 0.0125, -0.009), q(0.1, -0.011, 0.004)]
        c = red if k % 6 == 0 else tin
        for f, o in (((0, 1, 2, 3), -0.0004), ((3, 2, 1, 0), 0.0004)):
            m.add(obj('blade', [p + Vector((0, o, 0)) for p in pts], [f]), lambda p, nn, s, i, c=c: mix(c, light if c is tin else c, (math.hypot(p.x, p.z) - 0.05) * 14), smooth=False)
    return m


def silo():
    """A tall ribbed tin silo with a domed cap, a chute and a ladder."""
    m = Model('silo')
    n, r, h = 20, 0.06, 0.3
    tin, dark, cap = rgb('#d3d9da'), rgb('#8d9599'), rgb('#b8483a')
    ring = lambda k, z: [(math.cos(TAU * i / n) * r * k, math.sin(TAU * i / n) * r * k, z) for i in range(n)]
    loops = [ring(1.06, -0.01), ring(1.06, 0.014), ring(1.0, 0.015)]
    for k in range(11):
        z = 0.02 + k * (h - 0.02) / 11
        loops += [ring(1.0, z), ring(1.03, z + 0.003), ring(1.03, z + 0.006), ring(1.0, z + 0.009)]
    loops.append(ring(1.0, h))
    m.add(rings('wall', loops), lambda p, q, s, i: (rgb('#a39c90') if p.z < 0.0145 else mix(dark, tin, s * 1.1 - 0.1 + 0.2 * math.sin(math.atan2(p.y, p.x) * 10))) * (0.55 + 0.5 * s), smooth=50)
    m.add(rings('dome', [ring(1.07, h - 0.004), ring(1.07, h + 0.002)] + [ring(math.cos(t) * 1.05, h + 0.002 + math.sin(t) * 0.043) for t in (0.25, 0.55, 0.9, 1.25, 1.5)], False, True), lambda p, q, s, i: cap * (0.55 + 0.5 * s) * (1.0 if int(math.atan2(p.y, p.x) * n / TAU + 40.5) % 2 else 0.88), smooth=40)
    m.add(tube('vent', [(0, 0, h + 0.04), (0, 0, h + 0.054), (0, 0, h + 0.058)], [0.009, 0.009, 0.002], 8), flat(tin), smooth=40)
    for sx in (-1, 1):
        m.add(tube('rail', [(sx * 0.009, -r - 0.006, 0), (sx * 0.009, -r - 0.006, h + 0.004)], [0.0018, 0.0018], 4), flat(dark), smooth=False)
    for k in range(17):
        m.add(tube('rung', [(-0.009, -r - 0.006, 0.014 + k * 0.0172), (0.009, -r - 0.006, 0.014 + k * 0.0172)], [0.0013, 0.0013], 3), flat(dark), smooth=False)
    return m


# ---- machines (all looking along +x) ---------------------------------------------------------
def tractor():
    m = Model('tractor')
    green, dark, cream = rgb('#3d9440'), rgb('#26292b'), rgb('#ffe9a8')
    body = coat(green)
    m.add(loft('hood', [(-0.012, 0.0215, 0.052, 0.104, 3), (0.03, 0.0215, 0.052, 0.103, 3), (0.075, 0.02, 0.052, 0.099, 3), (0.092, 0.0175, 0.054, 0.095, 2.6), (0.097, 0.013, 0.06, 0.088, 2.4)]), body, smooth=45)
    m.add(loft('belly', [(-0.07, 0.016, 0.036, 0.066, 3), (0.082, 0.0135, 0.036, 0.058, 3)], 10), coat(rgb('#4a5052')), smooth=45)
    for k in range(5):
        block(m, (0.0955, 0, 0.0625 + k * 0.0062), (0.004, 0.024, 0.003), flat(cream))
    for sy in (-1, 1):  # vents down the hood, lamps, mudguards
        for k in range(5):
            block(m, (0.018 + k * 0.011, sy * 0.0212, 0.076), (0.0062, 0.002, 0.022), flat(rgb('#1f5524')))
        m.add(tube('lamp', [(0.076, sy * 0.026, 0.092), (0.086, sy * 0.026, 0.092), (0.088, sy * 0.026, 0.092)], [0.0045, 0.0075, 0.006], 9), lambda p, n, s, i: cream if n.x > 0.5 else green * 0.7, smooth=40)
        guard = [[(-0.05 + math.cos(a) * 0.066, sy * y, 0.056 + math.sin(a) * 0.066) for y in ((0.025, 0.0585) if sy > 0 else (0.0585, 0.025))] + [(-0.05 + math.cos(a) * 0.062, sy * y, 0.056 + math.sin(a) * 0.062) for y in ((0.0585, 0.025) if sy > 0 else (0.025, 0.0585))] for a in (0.35 + 2.1 * k / 7 for k in range(8))]
        m.add(rings('guard', guard, True, True), body, smooth=35)
        wheel(m, (-0.05, sy * 0.046, 0.056), 0.056, 0.028, cream, lugs=13)
        wheel(m, (0.07, sy * 0.036, 0.029), 0.029, 0.016, cream)
    m.add(tube('axle', [(0.07, -0.036, 0.029), (0.07, 0.036, 0.029)], [0.004, 0.004], 5), flat(dark))
    m.add(tube('pipe', [(0.046, 0.009, 0.1), (0.046, 0.009, 0.112), (0.046, 0.009, 0.114), (0.046, 0.009, 0.138), (0.046, 0.009, 0.14), (0.042, 0.009, 0.152)], [0.003, 0.003, 0.0052, 0.0052, 0.003, 0.003], 7), flat(rgb('#565b5e')), smooth=40)
    m.add(tube('column', [(-0.008, 0, 0.098), (-0.026, 0, 0.113)], [0.0025, 0.0025], 5), flat(dark))
    c, u, w = Vector((-0.027, 0, 0.114)), Vector((0.5, 0, 0.86)).normalized(), Vector((0, 1, 0))
    m.add(tube('wheel', [c + (u * math.cos(a) + w * math.sin(a)) * 0.0135 for a in (TAU * k / 12 for k in range(13))], [0.0017] * 13, 4, caps=False), flat(dark))
    m.add(tube('spoke', [c - w * 0.013, c + w * 0.013], [0.0012, 0.0012], 3), flat(dark))
    block(m, (-0.062, 0, 0.09), (0.032, 0.034, 0.006), flat(dark))
    block(m, (-0.079, 0, 0.103), (0.006, 0.034, 0.024), flat(dark), tilt=(0, 0))
    m.add(tube('post', [(-0.062, 0, 0.06), (-0.062, 0, 0.09)], [0.006, 0.005], 6), flat(dark))
    m.add(tube('hitch', [(-0.075, 0, 0.044), (-0.108, 0, 0.034)], [0.0045, 0.004], 5), flat(dark))
    return m


def harvester():
    """A combine: cab and grain tank, straw hood behind, the reel turning over its cutter in front."""
    m = Model('harvester')
    red, dark, gold = rgb('#cc3a28'), rgb('#26292b'), rgb('#f0bb3a')
    body = lambda p, n, s, i: red * (0.42 + 0.52 * s + 0.14 * max(0.0, n.z))
    m.add(loft('body', [(-0.125, 0.034, 0.062, 0.1, 4), (-0.11, 0.042, 0.05, 0.12, 5), (-0.075, 0.046, 0.045, 0.125, 6), (0.03, 0.046, 0.04, 0.125, 6), (0.042, 0.044, 0.042, 0.12, 5)], 20), body, smooth=40)
    block(m, (-0.045, 0, 0.133), (0.09, 0.084, 0.02), body)               # the grain tank, heaped
    m.add(blobs('grain', [(-0.045 + x * 0.018, y * 0.018, 0.139 + 0.006 * (1 - abs(x) * 0.4 - abs(y) * 0.4), 0.013) for x in (-1.6, -0.8, 0, 0.8, 1.6) for y in (-1.5, -0.5, 0.5, 1.5)], 0.005, 200, smooth=2), flat(gold))
    m.add(loft('cab', [(0.028, 0.034, 0.098, 0.162, 5), (0.034, 0.036, 0.096, 0.165, 6), (0.07, 0.036, 0.096, 0.165, 6), (0.08, 0.034, 0.1, 0.158, 5)], 20), glass, smooth=40)
    block(m, (0.053, 0, 0.169), (0.064, 0.082, 0.007), body)
    for sx in (0.029, 0.076):
        for sy in (-1, 1):
            block(m, (sx, sy * 0.0345, 0.13), (0.0052, 0.005, 0.072), body)
    m.add(tube('auger', [(-0.018, 0.048, 0.118), (-0.03, 0.054, 0.142), (-0.115, 0.058, 0.152), (-0.122, 0.058, 0.144)], [0.0075, 0.0075, 0.0068, 0.0065], 8), coat(gold), smooth=40)
    m.add(tube('pipe', [(-0.088, -0.026, 0.12), (-0.088, -0.026, 0.158)], [0.0042, 0.0042], 7), flat(rgb('#565b5e')))
    m.add(loft('throat', [(0.035, 0.02, 0.045, 0.085, 5), (0.1, 0.022, 0.012, 0.042, 5)], 10), coat(dark), smooth=40)
    # the header
    w = 0.112
    m.add(rings('pan', [[(x, y, z) for x, z in ((0.098, 0.006), (0.14, 0.003), (0.142, 0.007), (0.105, 0.012), (0.1, 0.05), (0.094, 0.05))][::-1] for y in (-w, w)], True, True), coat(red), smooth=False)
    for sy in (-1, 1):
        v = [(x, sy * (w + o), z) for o in (0, 0.004) for x, z in ((0.094, 0.004), (0.16, 0.004), (0.142, 0.036), (0.1, 0.054))]
        f = [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
        m.add(obj('end', v, [q[::-1] for q in f] if sy < 0 else f), coat(red), smooth=False)
    c = (0.133, 0.04)
    m.add(tube('reel', [(c[0], -w, c[1]), (c[0], w, c[1])], [0.0035, 0.0035], 6), coat(gold))
    for k in range(6):
        a = TAU * k / 6 + 0.25
        x, z = c[0] + math.cos(a) * 0.026, c[1] + math.sin(a) * 0.026
        block(m, (x, 0, z), (0.0042, w * 1.94, 0.0042), coat(gold))
        for y in (-0.095, -0.048, 0, 0.048, 0.095):
            m.add(tube('arm', [(c[0], y, c[1]), (x, y, z)], [0.0015, 0.0015], 3), coat(gold), smooth=False)
        for y in range(-7, 8):
            m.add(tube('tine', [(x, y * 0.0145, z), (x + 0.002, y * 0.0145, z - 0.009)], [0.0008, 0.0005], 3), flat(dark), smooth=False)
    for sy in (-1, 1):
        wheel(m, (0.022, sy * 0.062, 0.047), 0.047, 0.03, gold, lugs=12)
        wheel(m, (-0.092, sy * 0.05, 0.028), 0.028, 0.018, gold)
    m.add(tube('axle', [(0.022, -0.06, 0.047), (0.022, 0.06, 0.047)], [0.007, 0.007], 6), flat(dark))
    m.add(tube('axle', [(-0.092, -0.05, 0.03), (-0.092, 0.05, 0.03)], [0.005, 0.005], 6), flat(dark))
    for k in range(5):
        block(m, (0.075, 0.051, 0.03 + k * 0.014), (0.012, 0.016, 0.0025), flat(dark))
    return m


FRONT, BACK, TIRE = 0.112, -0.108, 0.035  # the pickup's axles and wheels


def arch(p, x):
    """How far a point is outside a wheel arch."""
    return math.hypot(p[0] - x, p[2] - TIRE) - TIRE * 1.18


def pickup():
    """A round-shouldered old farm pickup: only its paintwork, near white."""
    m = Model('pickup')
    paint = lambda p, n, s, i: WHITE * (0.4 + 0.5 * s + 0.14 * max(0.0, n.z))
    # hood and nose, cab, and the bed's sides
    m.add(loft('hood', [(0.03, 0.05, 0.05, 0.118, 3.4), (0.07, 0.047, 0.05, 0.117, 3), (0.12, 0.042, 0.05, 0.112, 2.8), (0.146, 0.037, 0.052, 0.103, 2.5), (0.156, 0.029, 0.058, 0.094, 2.4)], 22), paint, smooth=60)
    m.add(loft('cab', [(-0.053, 0.05, 0.036, 0.115, 5), (-0.05, 0.054, 0.034, 0.12, 5), (0.03, 0.054, 0.034, 0.12, 5), (0.044, 0.051, 0.036, 0.116, 4)], 22), paint, smooth=45)
    m.add(loft('roof', [(-0.052, 0.036, 0.161, 0.17, 3), (-0.046, 0.042, 0.158, 0.176, 3), (-0.01, 0.044, 0.158, 0.18, 3), (0.014, 0.041, 0.158, 0.175, 3), (0.022, 0.034, 0.16, 0.168, 3)], 18), paint, smooth=60)
    for sy in (-1, 1):  # pillars, sills, running boards
        for a, b in (((-0.046, 0.0495, 0.115), (-0.042, 0.039, 0.167)), ((0.037, 0.0485, 0.112), (0.014, 0.038, 0.166)), ((-0.006, 0.0515, 0.115), (-0.008, 0.0405, 0.167))):
            m.add(tube('pillar', [(a[0], sy * a[1], a[2]), (b[0], sy * b[1], b[2])], [0.0048, 0.004], 6), paint, smooth=60)
        # fenders: a round hump over each wheel, open below
        for x, long in ((FRONT, 0.0), (BACK, 0.0)):
            n, loops = 11, []
            for k in range(n):
                a = -0.18 + (math.pi + 0.36) * k / (n - 1)
                co, si = math.cos(a), math.sin(a)
                R = TIRE * 1.2
                q = lambda r, y: (x + co * r * 1.05, sy * y, TIRE + si * r)
                loop = [q(R, 0.036), q(R, 0.066), q(R + 0.004, 0.07), q(R + 0.0105, 0.064), q(R + 0.013, 0.05), q(R + 0.012, 0.036)]
                loops.append(loop if sy > 0 else loop[::-1])
            m.add(rings('fender', loops, True, True), paint, smooth=50)
        block(m, (0.004, sy * 0.06, 0.031), (0.13, 0.022, 0.0055), paint)
        block(m, (BACK - 0.004, sy * 0.0475, 0.082), (0.125, 0.0055, 0.042), paint)
        m.add(tube('lip', [(-0.05, sy * 0.049, 0.104), (-0.176, sy * 0.049, 0.104)], [0.0042, 0.0042], 6), paint)
        block(m, (-0.018, sy * 0.0545, 0.093), (0.046, 0.0016, 0.0035), paint)   # a crease along the door
    block(m, (-0.173, 0, 0.08), (0.0055, 0.095, 0.04), paint)
    block(m, (-0.055, 0, 0.084), (0.005, 0.094, 0.046), paint)
    return m


def pickup_trim():
    """Everything on the pickup that isn't painted: glass, chrome, wheels, the load of hay."""
    m = Model('pickupTrim')
    dark, chrome, lamp = rgb('#26292b'), coat(CHROME), rgb('#fff6cf')
    m.add(loft('glass', [(-0.0455, 0.0475, 0.112, 0.118, 4), (-0.044, 0.044, 0.112, 0.164, 4), (0.0, 0.0455, 0.112, 0.166, 4), (0.013, 0.0405, 0.112, 0.164, 4), (0.036, 0.046, 0.108, 0.116, 4)], 18), glass, smooth=40)
    # grille, lamps and bumpers
    for k in range(6):
        z = 0.062 + k * 0.0058
        m.add(tube('grille', [(0.1535, -0.026 + abs(k - 2.5) * 0.0012, z), (0.1585, 0, z), (0.1535, 0.026 - abs(k - 2.5) * 0.0012, z)], [0.0018, 0.0018, 0.0018], 4), chrome)
    for sy in (-1, 1):
        m.add(tube('lamp', [(0.128, sy * 0.054, 0.081), (0.148, sy * 0.054, 0.081), (0.152, sy * 0.054, 0.081), (0.1535, sy * 0.054, 0.081)], [0.0065, 0.0115, 0.0112, 0.006], 12), lambda p, n, s, i: lamp if n.x > 0.75 else CHROME * (0.45 + 0.55 * s), smooth=40)
        m.add(tube('tail', [(-0.176, sy * 0.0425, 0.082), (-0.179, sy * 0.0425, 0.082)], [0.0052, 0.0042], 7), flat(rgb('#d8261c')), smooth=40)
        m.add(tube('mirror', [(0.03, sy * 0.052, 0.118), (0.034, sy * 0.063, 0.128)], [0.0012, 0.0012], 4), chrome)
        m.add(tube('mirror', [(0.031, sy * 0.064, 0.13), (0.035, sy * 0.064, 0.13)], [0.0062, 0.0062], 8), chrome, smooth=40)
        block(m, (-0.012, sy * 0.0555, 0.1), (0.011, 0.0025, 0.0025), chrome)
        for x in (FRONT, BACK):
            wheel(m, (x, sy * 0.052, TIRE), TIRE, 0.02, rgb('#fff4dc'), inner=0.6)
            m.add(lathe('cap', (x, sy * 0.0605, TIRE), [(-0.0015, 0.0095), (0.0005 * sy, 0.0095), (0.002 * sy, 0.006), (0.0025 * sy, 0.0004)] if sy > 0 else [(-0.0025, 0.0004), (-0.002, 0.006), (-0.0005, 0.0095), (0.0015, 0.0095)], 10), chrome, smooth=40)
    for x, y in ((0.162, 0.056), (-0.182, 0.05)):
        m.add(tube('bumper', [(x - math.copysign(0.012, x), -y, 0.046), (x - math.copysign(0.003, x), -y * 0.8, 0.046), (x, 0, 0.046), (x - math.copysign(0.003, x), y * 0.8, 0.046), (x - math.copysign(0.012, x), y, 0.046)], [0.0045, 0.0055, 0.0055, 0.0055, 0.0045], 7), chrome)
    m.add(loft('chassis', [(-0.165, 0.032, 0.026, 0.05, 5), (0.14, 0.03, 0.026, 0.055, 5)], 10), flat(dark), smooth=40)
    for k in range(6):  # the bed's floor
        block(m, (-0.114, -0.0375 + k * 0.015, 0.064), (0.114, 0.0138, 0.005), timber)
    # square bales, stacked
    rnd = random.Random(2)
    straw_, light = rgb('#e3b04a'), rgb('#ffe79a')
    for x, y, z, t in ((-0.09, -0.021, 0.0795, 0.05), (-0.092, 0.022, 0.0795, -0.04), (-0.136, -0.02, 0.0795, -0.05), (-0.138, 0.023, 0.0795, 0.04), (-0.112, 0.001, 0.106, 0.25)):
        b = obj('bale', *_brick((x, y, z), (0.042, 0.037, 0.026), t, 3))
        m.add(b, lambda p, n, s, i: mix(straw_, light, 0.5 + noise.noise(Vector((p.x * 60, p.y * 300, p.z * 300))) * 1.2) * (0.5 + 0.55 * s), smooth=False)
        co, si = math.cos(t), math.sin(t)
        for e in (-0.01, 0.01):
            pts = [Vector((x + e * co - q * si, y + e * si + q * co, z + h)) for q, h in ((-0.019, -0.0135), (0.019, -0.0135), (0.019, 0.0135), (-0.019, 0.0135), (-0.019, -0.0135))]
            m.add(tube('twine', pts, [0.0008] * 5, 3), flat(rgb('#b5472f')))
    return m


def _brick(c, size, turn, cuts):
    """A box whose faces are cut into squares, so paint can vary over them."""
    w, d, h = (k / 2 for k in size)
    co, si = math.cos(turn), math.sin(turn)
    verts, faces = [], []
    for ax, sg in ((0, -1), (0, 1), (1, -1), (1, 1), (2, 1)):
        b = len(verts)
        for i in range(cuts + 1):
            for j in range(cuts + 1):
                u, v = -1 + 2 * i / cuts, -1 + 2 * j / cuts
                p = [0, 0, 0]
                p[ax], p[(ax + 1) % 3], p[(ax + 2) % 3] = sg, u, v
                x, y, z = p[0] * w, p[1] * d, p[2] * h
                verts.append((c[0] + x * co - y * si, c[1] + x * si + y * co, c[2] + z))
        for i in range(cuts):
            for j in range(cuts):
                f = (b + i * (cuts + 1) + j, b + (i + 1) * (cuts + 1) + j, b + (i + 1) * (cuts + 1) + j + 1, b + i * (cuts + 1) + j + 1)
                faces.append(f if sg > 0 else f[::-1])
    return verts, faces


# ---- fences, signs and the bridge -----------------------------------------------------------------
PANEL = 0.36  # how long a length of fence is


def fence_post():
    m = Model('fencePost')
    m.add(tube('post', [(0, 0, -0.03), (0, 0, 0.088), (0, 0, 0.096)], [0.0115, 0.0105, 0.0035], 7), timber, smooth=35)
    return m


def fence_rails():
    """Three boards along x, near white: the game paints them in the farmer's color."""
    rnd = random.Random(3)
    m = Model('fenceRails')
    for z in (0.022, 0.047, 0.073):
        n = 5
        for sy in (-1, 1):
            pts = [(-PANEL / 2 - 0.003 + (PANEL + 0.006) * k / n, sy * 0.0032 - 0.0085, z + e * 0.0075 + rnd.uniform(-0.0006, 0.0006)) for k in range(n + 1) for e in (-1, 1)]
            f = [(k * 2, k * 2 + 2, k * 2 + 3, k * 2 + 1) for k in range(n)]
            m.add(obj('board', pts, f if sy < 0 else [q[::-1] for q in f]), lambda p, n_, s, i: WHITE * (0.66 + 0.32 * s) * (0.93 + 0.14 * noise.noise(Vector((p.x * 30, p.z * 200, 0)))), smooth=False)
        for e in (-1, 1):
            f = (0, 1, 2, 3) if e > 0 else (3, 2, 1, 0)
            m.add(obj('edge', [(-PANEL / 2 - 0.003, -0.0117, z + e * 0.0075), (PANEL / 2 + 0.003, -0.0117, z + e * 0.0075), (PANEL / 2 + 0.003, -0.0053, z + e * 0.0075), (-PANEL / 2 - 0.003, -0.0053, z + e * 0.0075)], [f]), flat(WHITE), smooth=False)
    return m


def sign_frame(name, w, h, low):
    """Two posts and a planked back for a sign w by h whose bottom edge is at `low`. The words
    go on its -y side, 0.007 out from the middle."""
    m = Model(name)
    for sx in (-1, 1):
        m.add(tube('post', [(sx * (w / 2 + 0.006), 0.002, -0.03), (sx * (w / 2 + 0.006), 0.002, low + h + 0.014), (sx * (w / 2 + 0.006), 0.002, low + h + 0.022)], [0.0085, 0.0078, 0.002], 7), timber, smooth=35)
    for z in (low - 0.004, low + h + 0.004):
        block(m, (0, -0.002, z), (w + 0.006, 0.012, 0.0085), timber)
    for k in range(4):
        block(m, (0, 0.001, low + h * (k + 0.5) / 4), (w, 0.006, h / 4 * 0.95), timber)
    return m


def bridge():
    """A humped plank bridge along x with a rail either side."""
    rnd = random.Random(18)
    m = Model('plankBridge')
    L, W = 0.15, 0.062
    up = lambda x: 0.022 * (1 - (x / L) ** 2)
    n = 19
    for k in range(n):
        x = -L + 2 * L * (k + 0.5) / n
        block(m, (x, rnd.uniform(-0.002, 0.002), up(x)), (2 * L / n * 0.93, 2 * W, 0.0075), timber, tilt=(-0.044 * x / L ** 2, 0))
    for sy in (-1, 1):
        y = sy * (W - 0.004)
        m.add(tube('beam', [(x, y, up(x) - 0.008) for x in (-L, -L / 2, 0, L / 2, L)], [0.007] * 5, 6), timber, smooth=40)
        for x in (-0.128, -0.064, 0, 0.064, 0.128):
            m.add(tube('post', [(x, y, up(x) - 0.012), (x, y, up(x) + 0.05)], [0.0052, 0.0045], 6), timber, smooth=40)
        for o in (0.028, 0.048):
            m.add(tube('rail', [(x, y, up(x) + o) for x in (-0.136, -0.064, 0, 0.064, 0.136)], [0.0036] * 5, 5), timber, smooth=40)
        for x in (-L, L):
            block(m, (x, y, -0.012), (0.022, 0.026, 0.03), flat(rgb('#8f8878')))
    return m


ALL = [
    lambda: cow('cow', 'black'), lambda: cow_head('cowHead', 'black'), lambda: cow('cowRed', 'red'), lambda: cow_head('cowRedHead', 'red'),
    corn, apple_tree, tree_far, rushes, farmhouse, house_roof, windpump, pump_wheel, silo, tractor, harvester, pickup, pickup_trim,
    fence_post, fence_rails, lambda: sign_frame('signFrame', 0.43, 0.135, 0.12), lambda: sign_frame('billboard', 0.95, 0.4, 0.26), bridge,
]

if __name__ == '__main__':
    reset()
    out = os.path.join(HERE, '../../../web/games/farms/js/view/models/farm.js')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    pack([f() for f in ALL], out,
         '// Game of Farms — the farm\'s own models. Made by tools/farms/scenery/farm.py (Blender):\n// change that and run it again rather than editing this.\n')
