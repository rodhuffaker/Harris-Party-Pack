"""Game of Farms scenery — what planting and harvesting take, made in Blender: seedlings,
meadow grass and cut corn by the row; an orchard tree with its fruit apart (so it can blossom,
ripen and be picked), a crate and what goes in it; and what the machines pull or push: a
seeder, a round baler, a mower, a grain wagon and a cattle trailer.

    pip install bpy          (Blender as a Python module; no Blender window needed)
    python tools/farms/scenery/harvest.py

writes web/games/farms/js/view/models/harvest.js. Machines look along +x; whatever is towed
has its hitch at x = 0. The fruit, the grain and the cobs are near white: the game tints them.
"""
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from farm import TAU, WHITE, coat, lathe, loft, wheel  # noqa: E402
from fields import block, flat, timber  # noqa: E402
from forest import bark, crown, leaves, trunk  # noqa: E402
from kit import Model, Vector, blobs, mix, obj, pack, reset, rgb, rings, tube  # noqa: E402

DARK, STEEL, GOLD, RED, GREEN = rgb('#26292b'), rgb('#9aa3ab'), rgb('#f0bb3a'), rgb('#cc3a28'), rgb('#3d9440')
CREAM = rgb('#ffe9a8')


# ---- by the row (along x, like Settlers' wheat) ----------------------------------------------
def blades(name, count, wide, paint_low, paint_high, tall, lean, thick, rows=1, extra=None, seed=4):
    rnd = random.Random(seed)
    m = Model(name)
    verts, faces, tone = [], [], []

    def put(points, fs, c):
        b = len(verts)
        verts.extend(points)
        tone.extend(c)
        faces.extend(tuple(b + i for i in f) for f in fs)
    for k in range(count):
        x = -0.055 + 0.11 * (k + 0.5) / count + rnd.uniform(-0.004, 0.004)
        y, h, a = rnd.uniform(-wide, wide), rnd.uniform(*tall), rnd.random() * TAU
        side = Vector((math.cos(a + 1.57), math.sin(a + 1.57), 0)) * thick
        out = Vector((math.cos(a), math.sin(a), 0)) * rnd.uniform(*lean)
        o = Vector((x, y, -0.002))
        mid, top = o + Vector((0, 0, h * 0.62)) + out * 0.35, o + Vector((0, 0, h)) + out
        t = rnd.uniform(0.0, 0.35)
        put([o - side, o + side, mid + side * 0.8, mid - side * 0.8, top], [(0, 1, 2, 3), (3, 2, 4)], [paint_low, paint_low, mix(paint_low, paint_high, 0.5 + t)] + [mix(paint_low, paint_high, 0.5 + t), mix(paint_low, paint_high, 0.8 + t)])
        if extra:
            extra(rnd, k, top, put)
    m.add(obj(name, verts, faces), lambda p, n, s, i: tone[i] * (0.8 + 0.25 * s), up=0.8)
    return m


def young():
    """Seedlings, just up."""
    return blades('young', 26, 0.006, rgb('#4f9a2c'), rgb('#a5dc4e'), (0.02, 0.034), (0.006, 0.02), 0.0032)


def hay_grass():
    """Meadow grass ready to cut, with seed heads and clover in it."""
    seed, clover = rgb('#e6cf7a'), [rgb('#d98ac8'), rgb('#fff4ff')]

    def heads(rnd, k, top, put):
        if k % 3 == 0:
            u = Vector((0.003, 0.0015, 0))
            put([top - u, top + u, top + Vector((0, 0, 0.018))], [(0, 1, 2)], [seed, seed, rgb('#fff0b4')])
        elif k % 9 == 1:
            c = clover[(k // 9) % 2]
            for w in (Vector((0.0052, 0, 0)), Vector((0, 0.0052, 0))):
                put([top - w, top + Vector((0, 0, -0.005)), top + w, top + Vector((0, 0, 0.006))], [(0, 1, 2, 3)], [c] * 4)
    return blades('hayGrass', 40, 0.026, rgb('#4d8a2c'), rgb('#a9cf55'), (0.045, 0.072), (0.008, 0.026), 0.0034, extra=heads, seed=12)


def corn_stubble():
    """What's left of a row of corn: slanted stumps of stalk and a little litter."""
    rnd = random.Random(7)
    m = Model('cornStubble')
    pale, dry = rgb('#e2cc83'), rgb('#a78a45')
    for k in range(4):
        x, y = -0.0525 + 0.035 * k + rnd.uniform(-0.004, 0.004), rnd.uniform(-0.005, 0.005)
        h, l = rnd.uniform(0.02, 0.032), rnd.uniform(-0.006, 0.006)
        m.add(tube('stalk', [(x, y, -0.002), (x + l, y, h)], [0.0042, 0.0036], 5), lambda p, n, s, i: mix(dry, pale, 0.2 + p.z * 40) * (0.6 + 0.4 * s), smooth=False)
    verts, faces = [], []
    for k in range(7):
        a, x, y = rnd.random() * TAU, rnd.uniform(-0.055, 0.055), rnd.uniform(-0.035, 0.035)
        d, w = Vector((math.cos(a), math.sin(a), 0)) * 0.014, Vector((-math.sin(a), math.cos(a), 0)) * 0.003
        c, b = Vector((x, y, 0.002)), len(verts)
        verts += [c - d, c + w + Vector((0, 0, 0.004)), c + d, c - w + Vector((0, 0, 0.003))]
        faces.append((b, b + 1, b + 2, b + 3))
    m.add(obj('litter', verts, faces), lambda p, n, s, i: mix(dry, pale, 0.4 + (i % 4) * 0.2), up=0.8)
    return m


# ---- the orchard -----------------------------------------------------------------------------
def fruit_tree():
    rnd = random.Random(31)
    m = Model('fruitTree')
    r, z = 0.078, 0.145
    m.add(trunk(rnd, z, 0.0165), bark)
    m.add(blobs('crown', crown(rnd, 0, 0, z, r, 20, flat=0.8), 0.0055, 950, smooth=1), leaves(z - r, z + r))
    return m


def apple(m, c, size=1.0):
    loops = [[(c.x + math.cos(TAU * i / 7) * rr * size, c.y + math.sin(TAU * i / 7) * rr * size, c.z + zz * size) for i in range(7)] for zz, rr in ((-0.0095, 0.002), (-0.0045, 0.0088), (0.0045, 0.009), (0.0088, 0.0025))]
    m.add(rings('apple', loops, True, True), lambda p, n, s, i: WHITE * (0.6 + 0.3 * s + 0.12 * max(0.0, n.z)))


def fruit():
    """All the fruit on one tree."""
    m = Model('fruit')
    for k in range(24):
        h = 0.82 - 1.45 * (k + 0.5) / 24
        a, q = k * 2.39996 + 0.4, math.sqrt(1 - h * h)
        apple(m, Vector((0, 0, 0.145)) + Vector((math.cos(a) * q, math.sin(a) * q, h * 0.82)) * 0.079)
    return m


def one_fruit():
    m = Model('oneFruit')
    apple(m, Vector((0, 0, 0.0095)))
    return m


def crate():
    m = Model('crate')
    w, d, h = 0.036, 0.027, 0.036
    for z in (0.007, 0.0185, 0.03):
        for sy in (-1, 1):
            block(m, (0, sy * d, z), (w * 2 + 0.003, 0.003, 0.0095), timber)
        for sx in (-1, 1):
            block(m, (sx * w, 0, z), (0.003, d * 2 - 0.002, 0.0095), timber)
    for sx in (-1, 1):
        for sy in (-1, 1):
            block(m, (sx * (w - 0.004), sy * (d - 0.004), h / 2), (0.006, 0.006, h), timber)
    block(m, (0, 0, 0.003), (w * 2, d * 2, 0.003), timber)
    return m


def heap_fruit():
    """What fills a crate."""
    rnd = random.Random(2)
    m = Model('crateFruit')
    for i in range(4):
        for j in range(3):
            apple(m, Vector((-0.025 + i * 0.0167, -0.0165 + j * 0.0165, 0.026 + rnd.uniform(0, 0.004))), 0.98)
    for i in range(3):
        for j in range(2):
            apple(m, Vector((-0.0165 + i * 0.0165, -0.008 + j * 0.0165, 0.039)), 0.98)
    return m


# ---- what the machines pull and push -----------------------------------------------------------
def aside(y, o):
    for v in o.data.vertices:
        v.co.y += y
    return o


def seeder():
    """Five seed boxes on a bar, each over its own pair of discs."""
    m = Model('seeder')
    m.add(tube('tongue', [(0, 0, 0.034), (-0.075, 0, 0.04)], [0.0045, 0.0055], 6), coat(DARK))
    for sy in (-1, 1):
        m.add(tube('brace', [(-0.018, 0, 0.035), (-0.075, sy * 0.05, 0.042)], [0.003, 0.003], 5), coat(DARK))
        wheel(m, (-0.062, sy * 0.112, 0.024), 0.024, 0.013, CREAM)
    block(m, (-0.078, 0, 0.044), (0.012, 0.236, 0.011), coat(GREEN))
    for k in range(5):
        y = (k - 2) * 0.044
        m.add(aside(y, loft('box', [(-0.112, 0.0165, 0.07, 0.098, 5), (-0.1, 0.0175, 0.052, 0.1, 6), (-0.078, 0.0175, 0.052, 0.1, 6), (-0.07, 0.0165, 0.066, 0.098, 5)], 14)), coat(GREEN), smooth=40)
        m.add(aside(y, loft('lid', [(-0.114, 0.0175, 0.099, 0.105, 6), (-0.068, 0.0175, 0.099, 0.105, 6)], 10)), coat(rgb('#ffd63f')), smooth=40)
        m.add(tube('drop', [(-0.095, y, 0.055), (-0.105, y, 0.012)], [0.004, 0.003], 5), coat(DARK))
        for sy in (-1, 1):
            m.add(lathe('disc', (-0.108, y + sy * 0.0055, 0.015), [(-0.0012, 0.0004), (-0.0012, 0.016), (0.0012, 0.016), (0.0012, 0.0004)], 14), coat(STEEL), smooth=30)
        m.add(lathe('press', (-0.135, y, 0.012), [(-0.005, 0.0004), (-0.005, 0.012), (0.005, 0.012), (0.005, 0.0004)], 12), flat(DARK), smooth=30)
        m.add(tube('arm', [(-0.108, y, 0.026), (-0.135, y, 0.012)], [0.0022, 0.0022], 4), coat(DARK))
    return m


def baler():
    """A round baler: a pickup low in front, a fat drum with a gate behind, where the bales come out."""
    m = Model('baler')
    m.add(tube('tongue', [(0, 0, 0.034), (-0.075, 0, 0.045)], [0.0045, 0.006], 6), coat(DARK))
    drum = [(-0.056, 0.05), (-0.052, 0.054), (0.052, 0.054), (0.056, 0.05)]
    m.add(lathe('drum', (-0.13, 0, 0.082), [(-0.056, 0.0004)] + drum + [(0.056, 0.0004)], 22), coat(RED), smooth=35)
    m.add(loft('throat', [(-0.125, 0.05, 0.03, 0.09, 6), (-0.078, 0.052, 0.026, 0.082, 6), (-0.066, 0.05, 0.03, 0.06, 5)], 14), coat(RED), smooth=40)
    for sy in (-1, 1):
        m.add(lathe('plate', (-0.13, sy * 0.057, 0.082), [(-0.0015, 0.0004), (-0.0015, 0.03), (0.0015, 0.03), (0.0015, 0.0004)], 18), coat(CREAM), smooth=35)
        for k in range(3):
            a = 0.5 + k * TAU / 3
            m.add(tube('spoke', [(-0.13, sy * 0.0595, 0.082), (-0.13 + math.cos(a) * 0.045, sy * 0.0585, 0.082 + math.sin(a) * 0.045)], [0.003, 0.003], 4), coat(rgb('#8f261a')))
        wheel(m, (-0.122, sy * 0.072, 0.032), 0.032, 0.02, CREAM, lugs=10)
    # the seam where the gate opens
    m.add(tube('seam', [(-0.13 + math.cos(a) * 0.0555, 0, 0.082 + math.sin(a) * 0.0555) for a in (1.7, 2.2)], [0.002, 0.002], 4), flat(DARK))
    block(m, (-0.13, 0, 0.1375), (0.004, 0.106, 0.004), flat(DARK))
    # the pickup's tines
    m.add(tube('reel', [(-0.06, -0.058, 0.018), (-0.06, 0.058, 0.018)], [0.008, 0.008], 8), coat(STEEL), smooth=40)
    for k in range(9):
        for a in (0.4, 2.0, 3.6, 5.2):
            y = (k - 4) * 0.0135
            m.add(tube('tine', [(-0.06, y, 0.018), (-0.06 + math.cos(a) * 0.015, y, 0.018 + math.sin(a) * 0.015)], [0.0009, 0.0006], 3), flat(GOLD), smooth=False)
    return m


def mower():
    """A mowing reel that goes in front of the tractor: fixed at x = 0, cutting at x = 0.05."""
    m = Model('mower')
    w, c = 0.108, (0.044, 0.026)
    for sy in (-1, 1):
        m.add(tube('arm', [(0, sy * 0.016, 0.044), (0.022, sy * 0.05, 0.046)], [0.004, 0.004], 5), coat(DARK))
        m.add(lathe('side', (c[0], sy * w, c[1]), [(-0.002, 0.0004), (-0.002, 0.026), (0.002, 0.026), (0.002, 0.0004)], 14), coat(GREEN), smooth=35)
    m.add(rings('hood', [[(c[0] + math.cos(a) * r, y, c[1] + math.sin(a) * r) for a, r in ((2.9, 0.029), (2.2, 0.03), (1.5, 0.03), (0.95, 0.029), (0.95, 0.026), (1.5, 0.0265), (2.2, 0.0265), (2.9, 0.026))] for y in (-w, w)], True, True), coat(GREEN), smooth=30)
    m.add(tube('axle', [(c[0], -w, c[1]), (c[0], w, c[1])], [0.004, 0.004], 6), coat(STEEL))
    for k in range(5):
        a = TAU * k / 5
        n = 8
        path = [(c[0] + math.cos(a + 1.4 * j / n) * 0.021, -w + 2 * w * j / n, c[1] + math.sin(a + 1.4 * j / n) * 0.021) for j in range(n + 1)]
        m.add(tube('blade', path, [0.0024] * (n + 1), 4), coat(STEEL), smooth=False)
    return m


BOX = (0.088, 0.05, 0.05, 0.102)   # the grain wagon's box: half length, half width, floor, rim


def wagon():
    m = Model('grainWagon')
    L, W, z0, z1 = BOX
    blue = rgb('#3a6fae')
    for sy in (-1, 1):  # boards leaning out a little
        for k in range(3):
            z = z0 + (z1 - z0) * (k + 0.5) / 3
            block(m, (0, sy * (W + (z - z0) * 0.12), z), (L * 2, 0.0042, (z1 - z0) / 3 * 0.93), coat(blue))
        for x in (-L * 0.92, -L * 0.3, L * 0.3, L * 0.92):
            block(m, (x, sy * (W + 0.0075), (z0 + z1) / 2), (0.006, 0.005, z1 - z0 + 0.006), coat(rgb('#25476f')))
        for x in (-0.056, 0.056):
            wheel(m, (x, sy * 0.05, 0.026), 0.026, 0.014, CREAM)
    for sx in (-1, 1):
        block(m, (sx * L, 0, (z0 + z1) / 2), (0.0042, W * 2 + 0.008, z1 - z0), coat(blue))
    block(m, (0, 0, z0), (L * 2, W * 2, 0.005), timber)
    block(m, (0, 0, 0.04), (0.15, 0.03, 0.01), coat(DARK))
    m.add(tube('tongue', [(0.08, 0, 0.036), (0.13, 0, 0.016)], [0.004, 0.0035], 5), coat(DARK))
    return m


def heap(name, seed, rough):
    """What fills the wagon: 0 is its floor, so that stretching it upward fills it."""
    L, W, z0, z1 = BOX
    L, W, n, k = L - 0.003, W - 0.001, 16, 9
    rnd = random.Random(seed)
    m = Model(name)
    verts, faces = [], []
    for i in range(n + 1):
        for j in range(k + 1):
            x, y = -1 + 2 * i / n, -1 + 2 * j / k
            rim = max(abs(x), abs(y))
            h = (z1 - z0) * 0.86 + 0.026 * (1 - rim ** 2) + (0 if rim > 0.99 else rnd.uniform(-rough, rough))
            verts.append((x * L, y * W, h))
    for i in range(n):
        for j in range(k):
            a = i * (k + 1) + j
            faces.append((a, a + k + 1, a + k + 2, a + 1))
    m.add(obj(name, verts, faces), lambda p, q, s, i: WHITE * (0.62 + 0.34 * s) * (0.86 + 0.28 * rnd.random()), smooth=rough < 0.003)
    return m


def cobs():
    """Ears of corn on top of the heap."""
    L, W, z0, z1 = BOX
    m = heap('cobs', 3, 0.002)
    rnd = random.Random(4)
    for k in range(70):
        x, y = rnd.uniform(-0.9, 0.9), rnd.uniform(-0.86, 0.86)
        c = Vector((x * L, y * W, (z1 - z0) * 0.86 + 0.026 * (1 - max(abs(x), abs(y)) ** 2) + 0.002))
        a, t = rnd.random() * TAU, rnd.uniform(-0.3, 0.3)
        d = Vector((math.cos(a) * math.cos(t), math.sin(a) * math.cos(t), math.sin(t))) * 0.0135
        tone = rnd.uniform(0.85, 1.1)
        m.add(tube('cob', [c - d, c - d * 0.6, c + d * 0.3, c + d], [0.003, 0.0062, 0.0056, 0.0015], 6), lambda p, n, s, i, tone=tone: WHITE * (0.62 + 0.36 * s) * tone, smooth=50)
    return m


def cattle_trailer():
    """Slatted sides over a dark inside, a ramp let down behind (its foot at x = -0.33)."""
    m = Model('cattleTrailer')
    a, b, W, z0, z1 = -0.26, -0.05, 0.05, 0.04, 0.148
    paint, trim = coat(rgb('#f3efe4')), coat(RED)
    m.add(tube('tongue', [(0, 0, 0.04), (b, 0, 0.042)], [0.005, 0.006], 6), coat(DARK))
    # inside: dark, open at the back
    inner = [(x, y, z) for x in (a, b) for y, z in ((-W + 0.003, z0), (W - 0.003, z0), (W - 0.003, z1), (-W + 0.003, z1))]
    m.add(obj('inside', inner, [(0, 1, 5, 4), (1, 2, 6, 5), (3, 0, 4, 7), (4, 5, 6, 7), (2, 3, 7, 6)]), flat(rgb('#3a2f28')), smooth=False)
    m.add(obj('outside', inner, [(4, 5, 1, 0), (5, 6, 2, 1), (7, 4, 0, 3), (7, 6, 5, 4)]), flat(rgb('#4a3d33')), smooth=False)
    for sy in (-1, 1):
        for k in range(6):
            z = z0 + 0.008 + k * 0.0182
            block(m, ((a + b) / 2, sy * W, z), (b - a, 0.0045, 0.0118), trim if k == 2 else paint)
        for k in range(5):
            block(m, (a + (b - a) * k / 4, sy * (W + 0.002), (z0 + z1) / 2), (0.0062, 0.0062, z1 - z0 + 0.004), paint)
        for x in (-0.178, -0.128):
            wheel(m, (x, sy * 0.062, 0.025), 0.025, 0.015, rgb('#fff4dc'))
        guard = [[(-0.153 + math.cos(t) * r * 1.65, sy * y, 0.025 + math.sin(t) * r) for r, y in (((0.034, 0.053), (0.034, 0.073), (0.031, 0.073), (0.031, 0.053)) if sy < 0 else ((0.031, 0.053), (0.031, 0.073), (0.034, 0.073), (0.034, 0.053)))] for t in (0.1 + 2.94 * k / 8 for k in range(9))]
        m.add(rings('guard', guard, True, True), trim, smooth=35)
        for z in (0.02,):
            m.add(tube('rail', [(a, sy * (W - 0.004), z0 + z), (a - 0.066, sy * (W - 0.004), z + 0.002)], [0.0028, 0.0028], 5), trim)
    for k in range(6):
        block(m, (b, 0, z0 + 0.008 + k * 0.0182), (0.0045, W * 2, 0.0118), trim if k == 2 else paint)
    m.add(loft('roof', [(a - 0.006, W + 0.004, z1, z1 + 0.012, 5), (b + 0.004, W + 0.004, z1, z1 + 0.012, 5)], 18), paint, smooth=40)
    block(m, ((a + b) / 2, 0, z0 - 0.003), (b - a, W * 2, 0.007), coat(DARK))
    for k in range(8):  # the ramp
        t = (k + 0.5) / 8
        block(m, (a - 0.07 * t, 0, z0 * (1 - t) + 0.001), (0.0085, W * 1.84, 0.004), timber, tilt=(z0 / 0.07, 0))
    return m


ALL = [young, hay_grass, corn_stubble, fruit_tree, fruit, one_fruit, crate, heap_fruit, seeder, baler, mower, wagon, lambda: heap('grain', 1, 0.0012), cobs, cattle_trailer]

if __name__ == '__main__':
    reset()
    out = os.path.join(HERE, '../../../web/games/farms/js/view/models/harvest.js')
    pack([f() for f in ALL], out,
         '// Game of Farms — what planting and harvesting take. Made by tools/farms/scenery/harvest.py\n// (Blender): change that and run it again rather than editing this.\n')
