#!/usr/bin/env python3
"""Game of Farms — builds the sound effects (web/games/farms/sounds/*.mp3) and the music
(web/games/farms/music/*.mp3).

Everything comes from free recordings and sampled instruments; who made what is in
web/games/farms/sounds/CREDITS.md. The sources aren't kept in the repo. To run this again
(Ubuntu, Python with numpy + scipy, ffmpeg):

  apt-get install fluidsynth fluid-soundfont-gm sonic-pi-samples
  mkdir src && cd src
  npm pack com.mavrodiev.asset-library@1.4.0   # Freesound recordings -> unpack into mav/
  npm pack @fastmotion/sfx@0.7.0               # SFX Kit by Wyzowl    -> unpack into fm/
  # from opengameart.org, unpack into oga/:
  #   54-casino-sound-effects-cards-dice-chips -> casino/   50-rpg-sound-effects -> rpg/
  #   wooden-dice-on-wodden-table-roll -> wuzzy/1..4.flac   farm-animals -> farm/
  #   20-rustles-dry-leaves -> rustle/   shovel-sound -> shovel.ogg
  #   engine-loop-heavy-vehicletank -> heavy.wav   engines-startup-idle-rev -> moto/
  #   some-sounds-0 -> gears/ (its gear*.wav)
  # the music, into music/ (the names are at the bottom)
  python3 build.py <src folder> [only these]
"""
import glob, os, struct, subprocess, sys, tempfile
import numpy as np
from scipy import signal

SR = 44100
SRC = sys.argv[1]
ONLY = set(sys.argv[2:])
GAME = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../web/games/farms')
SF2 = '/usr/share/sounds/sf2/FluidR3_GM.sf2'
rnd = np.random.default_rng(11)

# ---- tools: every clip is a stereo array [samples, 2] ------------------------------------
_cache = {}
def load(f):
    if f not in _cache:
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
        _cache[f] = np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)
    return _cache[f]
def find(d, name): return load(sorted(glob.glob(f'{SRC}/{d}/**/{name}', recursive=True))[0])
mav = lambda f: find('mav', f + '.ogg')
fm = lambda f: find('fm', f + '.flac')
casino = lambda f: find('oga/casino', f + '.ogg')
rpg = lambda f: find('oga/rpg', f + '.ogg')
sp = lambda f: load(f'/usr/share/sonic-pi/samples/{f}.flac')

def cut(x, a, b, fin=0.002, fout=0.03):
    y = x[int(a * SR):int(b * SR)].copy()
    y = np.pad(y, ((0, int(b * SR) - int(a * SR) - len(y)), (0, 0)))
    n, m = max(1, int(fin * SR)), max(1, int(fout * SR))
    y[:n] *= np.linspace(0, 1, n)[:, None]
    y[-m:] *= (np.linspace(1, 0, m) ** 2)[:, None]
    return y
def pitch(x, semis):  # like playing the tape faster or slower
    at = np.linspace(0, len(x) - 1, max(2, int(len(x) / 2 ** (semis / 12))))
    return np.stack([np.interp(at, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)
def filt(x, kind, f, order=2): return signal.sosfilt(signal.butter(order, f, kind, fs=SR, output='sos'), x, axis=0)
lo = lambda x, f: filt(x, 'low', f)
hi = lambda x, f: filt(x, 'high', f)
def trim(x):  # starts just as the sound does
    e = np.abs(x).max(1); return x[max(0, int(np.argmax(e > e.max() * 0.08)) - 60):]
def unit(x, db=0): return x / (np.abs(x).max() + 1e-9) * 10 ** (db / 20)
def fade(x, tail): return x * np.exp(-np.arange(len(x)) / SR / tail)[:, None]
def mix(length, *layers):  # layers: (at seconds, clip, dB)
    y = np.zeros((int(length * SR), 2))
    for at, x, db in layers:
        a = int(at * SR); n = min(len(x), len(y) - a)
        if n > 0: y[a:a + n] += x[:n] * 10 ** (db / 20)
    return y
def room(x, wet=0.12, size=0.25, bright=5000, tail=None):
    n = int(size * 3 * SR)
    ir = rnd.standard_normal((n, 2)) * np.exp(-np.arange(n) / SR / size * 2.3)[:, None]
    ir = lo(hi(ir, 180), bright); ir[:int(0.004 * SR)] = 0
    ir /= np.sqrt((ir ** 2).sum(0))
    y = np.pad(x, ((0, int((tail if tail is not None else size) * SR)), (0, 0)))
    return y + np.stack([signal.fftconvolve(y[:, c], ir[:, c])[:len(y)] for c in (0, 1)], 1) * wet
def loop(x, length, lap):  # the end laps over the start, then a bit of both sides again so an mp3's padding can't be heard
    n, m, e = int(length * SR), int(lap * SR), int(0.5 * SR)
    y = x[:n].copy(); w = np.linspace(0, np.pi / 2, m)[:, None]
    y[:m] = y[:m] * np.sin(w) + x[n:n + m] * np.cos(w)
    return np.concatenate([y[-e:], y, y[:e]])
def even(x, secs=0.4):  # the same loudness all the way along
    p = np.sqrt(signal.fftconvolve((x ** 2).mean(1), np.ones(int(secs * SR)) / int(secs * SR), 'same').clip(1e-9))
    return x / p[:, None]

# ---- a small string band, sampled (FluidR3) -------------------------------------------------
PROG = dict(banjo=105, guitar=25, bass=32, fiddle=110, harmonica=22)
def notes(length, *ns, hall=0.18):  # ns: (at, length, instrument, midi note, velocity)
    with tempfile.TemporaryDirectory() as tmp:
        chans, ev = {}, []
        for at, d, ins, n, v in ns:
            if ins not in chans: chans[ins] = [c for c in range(16) if c != 9][len(chans)]
            at = max(0, at + rnd.normal(0, 0.004)); v = int(np.clip(v + rnd.normal(0, 4), 20, 120))  # played by hand
            ev += [(int(at * 960), 1, bytes([0x90 | chans[ins], n, v])), (int((at + d) * 960), 0, bytes([0x80 | chans[ins], n, 0]))]
        ev += [(0, -1, bytes([0xC0 | c, PROG[i]])) for i, c in chans.items()] + [(0, -1, bytes([0xB0 | c, 91, 0])) for c in chans.values()]
        def var(n):
            out = [n & 127]
            while n > 127: n >>= 7; out.insert(0, (n & 127) | 128)
            return bytes(out)
        body, t = b'\0\xff\x51\x03' + (500000).to_bytes(3, 'big'), 0
        for at, _, b in sorted(ev, key=lambda e: e[:2]): body += var(at - t) + b; t = at
        body += b'\0\xff\x2f\0'
        mid, wav = tmp + '/a.mid', tmp + '/a.wav'
        open(mid, 'wb').write(b'MThd' + struct.pack('>IHHH', 6, 0, 1, 480) + b'MTrk' + struct.pack('>I', len(body)) + body)
        subprocess.run(['fluidsynth', '-ni', '-q', '-g', '0.6', '-r', str(SR), '-R', '0', '-C', '0', '-F', wav, SF2, mid], check=True, capture_output=True)
        x = load(wav); del _cache[wav]
    y = np.zeros((int(length * SR), 2)); n = min(len(x), len(y)); y[:n] = x[:n]
    m = int(min(0.35, length * 0.3) * SR); y[-m:] *= (np.linspace(1, 0, m) ** 2)[:, None]
    return room(y, hall, 0.7, 6000, 0.6)
def lick(at, step, ins, ns, v=84, ring=0.5):  # one note after another; 0 is a rest
    return [(at + k * step, ring, ins, n, v - (0 if k % 2 == 0 else 10)) for k, n in enumerate(ns) if n]
def strum(at, ins, ns, v=80, ring=1.6, roll=0.018): return [(at + k * roll, ring, ins, n, v) for k, n in enumerate(ns)]
G = (55, 59, 62, 67, 71)

# ---- the sounds ---------------------------------------------------------------------------
SOUNDS = {}
def sound(name, loud, n=1, kbps=80):  # loud: target loudness (dB); n: how many takes
    def add(f): SOUNDS[name] = (loud, n, kbps, f); return f
    return add

CUBE = [unit(fade(cut(trim(cut(find('oga/wuzzy', f'{f}.flac'), t - 0.02, t + 0.1)), 0, 0.085), 0.03)) for f, t in ((1, 0.06), (1, 0.15), (1, 0.24), (2, 0.08), (3, 0.16), (3, 0.26), (3, 0.41), (3, 0.53), (4, 0.1), (4, 0.2))]
BOARDS = [cut(mav('Footsteps-Floorboards'), t - 0.02, t + 0.2, fout=0.1) for t in (0.71, 1.84, 2.48, 3.02, 3.66)]
def die(): return pitch(CUBE[rnd.integers(len(CUBE))], rnd.uniform(-2.5, 0.5))
def leaves(i, a=0.0, d=0.4, s=0): return unit(pitch(cut(trim(find('oga/rustle', f'rustle{i % 20 + 1:02}.flac')), a, a + d, 0.02, d * 0.6), s))

# one die, which touches down at these moments (js/dicepath.js: HOPS and DUR)
TOUCH = [(0.578, 0), (1.02, -5), (1.326, -10), (1.53, -15)]
@sound('dice', -19, 3)
def _(i):
    ls = [(0, unit(cut(casino(f'dice-shake-{i + 1}'), 0.3, 0.7, 0.02, 0.12)), -9)]
    for t, db in TOUCH:
        ls += [(t, die(), db), (t, unit(BOARDS[i]), db - 9)]
        if db > -8: ls.append((t + rnd.uniform(0.05, 0.12), die(), db - 7))       # a corner catching
    return room(mix(1.75, *ls), 0.1, 0.2)
@sound('settle', -26, 2)
def _(i): return room(mix(0.3, (0, die(), 0), (0.06 + 0.02 * i, die(), -7)), 0.1, 0.16)
@sound('square', -25, 3)       # the truck's tailgate, as it stops
def _(i): return room(mix(0.5, (0, unit(lo(trim(rpg(f'doorClose_{i + 1}')), 3200)), 0)), 0.05, 0.15)

@sound('card', -23, 3)         # drawn off the pile and turned over
def _(i): return room(mix(0.75, (0, unit(hi(cut(casino(f'card-shove-{i + 1}'), 0.08, 0.5, 0.01, 0.15), 150)), 0), (0.36, unit(hi(trim(casino(f'card-place-{i + 1}')), 120)), -2)), 0.06, 0.14)
@sound('paper', -24, 2)        # a bill in the mail
def _(i): return room(mix(0.9, (0, unit(rpg(f'bookFlip{i + 1}')), 0), (0.3, unit(fm('foley-paper-touch')), -4)), 0.06, 0.14)
@sound('deal', -23, 2)         # a card slid across to you
def _(i): return room(mix(0.6, (0, unit(hi(casino(f'card-slide-{i * 3 + 1}'), 160)), 0), (0.22, unit(trim(casino(f'card-place-{i + 2}'))), -6)), 0.06, 0.14)
@sound('trade', -22, 2)        # cards both ways, and coins to seal it
def _(i): return room(mix(1.4, (0, unit(hi(casino(f'card-slide-{i + 2}'), 160)), 0), (0.24, unit(hi(casino(f'card-slide-{i + 5}'), 160)), -1), (0.55, unit(rpg('handleCoins' + ('2' if i else ''))), -3)), 0.07, 0.16)

@sound('coin', -25, 3)         # one stack set down
def _(i): return room(mix(0.6, (0, unit(casino(f'chips-stack-{i + 1}')), -6), (0, unit(pitch(fm('money-coin-stack'), i - 1)), 0)), 0.07, 0.16)
@sound('coins', -23, 2)        # a good handful
def _(i): return room(mix(1.5, (0, unit(rpg('handleCoins' + ('2' if i else ''))), 0), (0.25, unit(pitch(fm('money-coins-pour'), -1 + 2 * i)), -4)), 0.08, 0.2)
@sound('buy', -23, 3)          # shaken on: the notes counted out, coins put down on the table, and the deed slid over
def _(i):
    deed = unit(hi(cut(casino(f'card-shove-{i + 1}'), 0.08, 0.5, 0.01, 0.15), 150))
    return room(mix(1.7, (0, unit(rpg(f'bookFlip{i + 1}')), -7), (0.12, unit(pitch(fm('money-notes'), -2 - i)), -2),
                    (0.8, unit(lo(BOARDS[i], 1800)), -5), (0.8, unit(pitch(casino(f'chips-stack-{i + 1}'), -4)), -9), (1.08, deed, -4)), 0.08, 0.18)
@sound('pay', -25, 2)          # notes counted out
def _(i): return room(mix(0.9, (0, unit(pitch(fm('money-notes'), -i)), 0)), 0.05, 0.14)

@sound('chop', -21, 4)         # an axe in a tree
def _(i): return room(mix(0.5, (0, unit(pitch(cut(rpg('chop'), 0.02, 0.24, fout=0.1), -3 + i)), 0), (0, unit(BOARDS[i]), -8)), 0.18, 0.4)
@sound('crash', -18, 2, 96)    # the tree coming down
def _(i): return room(mix(2.2, (0, unit(mav('Wood-Crack')), -4), (0.25, leaves(3 + i, 0, 0.8, -5), -5), (0.45, unit(cut(mav('Thud-Heavy-Dirt'), 0.12, 0.42, fout=0.2)), 0), (0.45, leaves(8 + i, 0, 0.9, -4), -7)), 0.15, 0.45)

@sound('plant', -24, 3)        # earth turned, and seed let fall into it
def _(i):
    seed = [(0.24 + 0.055 * k + rnd.uniform(0, 0.02), unit(hi(fade(die(), 0.006), 1500)), -17 + rnd.uniform(-3, 2)) for k in range(6)]
    return room(mix(0.95, (0, unit(pitch(load(f'{SRC}/oga/shovel.ogg'), -1.5 + 1.5 * i)), 0), (0.1, leaves(i, 0, 0.3, -6), -14), *seed), 0.05, 0.15)
@sound('reap', -23, 3)         # stalks going down in front of the cutter
def _(i):
    stalks = [(0.11 * k, leaves(k * 3 + i, 0.02, 0.32, 2 - i), -2 + rnd.uniform(-4, 1)) for k in range(6)]
    return room(mix(1.15, *stalks, (0.05, unit(hi(rpg('knifeSlice' + ('2' if i % 2 else '')), 1500)), -13)), 0.05, 0.15)
@sound('bale', -21, 2)         # a bale dropped on the grass
def _(i): return room(mix(0.95, (0, leaves(5 + i, 0, 0.3, -3), -9), (0.12, unit(lo(pitch(cut(mav('Thud-Heavy-Dirt'), 0.12, 0.42, fout=0.2), -1 - i), 1400)), 0), (0.12, unit(rpg('dropLeather')), -8), (0.16, leaves(11 + i, 0, 0.5, -4), -8)), 0.05, 0.15)
@sound('pick', -25, 3)         # apples into a crate
def _(i):
    apples = [(0.0 + 0.13 * k + rnd.uniform(0, 0.04), unit(lo(pitch(BOARDS[(i + k) % 5], 3 + k % 3), 1800)), -2 * k) for k in range(3)]
    return room(mix(0.75, (0, leaves(i + 14, 0, 0.3, 1), -10), *apples), 0.06, 0.15)
COW = lambda s: unit(hi(pitch(trim(find('oga/farm', 'Mudchute_cow_1.ogg')), s), 90))
@sound('moo', -24, 3)
def _(i): return room(mix(2.6, (0, COW((0, -2, 2)[i]), 0)), 0.1, 0.5)
@sound('rain', -26, 1)         # a shower passing over, with thunder a long way off
def _(i): return mix(4.2, (0, cut(even(mav('Mid-Rain-On-Canopy')), 3, 7.2, 0.6, 1.8) * 0.2, 0), (0.3, unit(cut(mav('Thunder-Distant-Rumble'), 0, 3.8, 0.05, 1.5)), -3))
@sound('hail', -24, 1)         # hard and rattling
def _(i): return mix(3.6, (0, cut(even(hi(mav('Mid-Rain-Indoor-Cabin-Roof'), 500)), 3, 6.6, 0.4, 1.4) * 0.16, 0), *[(a, fade(die(), 0.012), rnd.uniform(-24, -9)) for a in np.sort(rnd.beta(1.6, 2.2, 90) * 3.3)])
@sound('bugs', -27, 1)         # something in the corn
def _(i): return mix(3.2, (0, cut(even(hi(mav('Bed-Crickets-Night'), 1200)), 4, 7.2, 0.4, 1.2) * 0.2, 0), *[(0.3 + 0.35 * k, leaves(k * 4, 0, 0.3, 4), -14) for k in range(6)])
@sound('pop', -20, 3, 96)      # a firework: the thump, then the crackle raining down
def _(i):
    crack = unit(hi(cut(mav('Detail-Fire-Crackles'), 5.5 + 5 * i, 7.3 + 5 * i, 0.15, 1.1), 1200))
    boom = unit(hi(cut(mav('Boom-Low-Distant'), 0.02, 1.6, fout=1.2), 45))
    return room(mix(2.0, (0, boom, -4), (0, unit(pitch(sp('drum_tom_mid_hard'), -5 - i)), -6), (0, unit(pitch(cut(fm('celebration-fireworks'), 0.98, 2.6, fout=1.0), -i)), -2), (0.12, crack, -10)), 0.2, 0.6)

# ---- a few notes from the band ------------------------------------------------------------
@sound('turn', -26, 2, 96)     # your turn: a short, soft roll
def _(i): return notes(1.7, *lick(0, 0.11, 'banjo', [(55, 62, 67, 71), (62, 67, 71, 74)][i], 66, 0.9))
@sound('start', -23, 1, 96)    # everybody in
def _(i): return notes(3.0, *lick(0, 0.13, 'banjo', (62, 64, 67, 69, 71, 74, 71, 67), 82), *strum(1.08, 'banjo', (55, 62, 67, 71, 79), 86, 1.6), *strum(1.08, 'guitar', (43, 50, 55, 59, 62, 67), 76, 1.8), (1.08, 1.5, 'bass', 31, 88), (0.0, 0.5, 'bass', 38, 74), (0.54, 0.5, 'bass', 38, 74))
@sound('newyear', -23, 1, 96)  # one time round
def _(i): return notes(3.4, *lick(0, 0.12, 'banjo', (67, 71, 74, 79, 76, 74, 71, 74, 72, 71, 69, 66), 80), *strum(1.46, 'banjo', (55, 62, 67, 71, 79), 88, 1.7), *strum(0, 'guitar', G, 62, 0.8), *strum(0.72, 'guitar', (50, 57, 60, 66), 64, 0.7), *strum(1.46, 'guitar', (43, 50, 55, 59, 62, 67), 80, 1.8), (0, 0.6, 'bass', 31, 84), (0.72, 0.6, 'bass', 38, 84), (1.46, 1.6, 'bass', 31, 92))
@sound('win', -21, 1, 96)      # the whole band, and shave-and-a-haircut to finish
def _(i):
    s, out = 0.115, []
    roll = [(67, 71, 74, 79, 74, 71, 74, 79), (72, 76, 79, 84, 79, 76, 72, 76), (67, 71, 74, 79, 74, 71, 67, 71), (66, 69, 74, 78, 74, 69, 66, 62)]
    chords = [(31, G), (36, (52, 55, 60, 64)), (31, G), (38, (50, 57, 62, 66))]
    for b in range(4):
        t = b * 8 * s
        out += lick(t, s, 'banjo', roll[b], 88) + [(t, 0.4, 'bass', chords[b][0], 92), (t + 4 * s, 0.4, 'bass', chords[b][0] + 7 if b != 3 else 33, 84)]
        out += strum(t + 2 * s, 'guitar', chords[b][1], 66, 0.3) + strum(t + 6 * s, 'guitar', chords[b][1], 66, 0.3)
    t = 32 * s
    for k, n in ((0, 67), (2, 62), (3, 62), (4, 64), (6, 62), (10, 66)): out += [(t + k * s, 0.4, 'banjo', n + 0, 94), (t + k * s, 0.4, 'fiddle', n + 12, 70), (t + k * s, 0.35, 'bass', n - 24 if n > 64 else n - 24, 80)]
    return notes(7.6, *out, *strum(t + 12 * s, 'banjo', (55, 62, 67, 71, 79), 100, 2), *strum(t + 12 * s, 'guitar', (43, 50, 55, 59, 62, 67), 92, 2), (t + 12 * s, 1.8, 'bass', 31, 100), (t + 12 * s, 1.3, 'fiddle', 79, 76), (t + 12 * s, 1.3, 'fiddle', 71, 66))

# ---- engines and birds: these go round and round ---------------------------------------------
LOOPS = {'truck', 'tractor', 'harvester', 'birds'}
def motor(semis, chug, deep, low):
    """a big engine turning over: the recording, slowed, with each stroke of a diesel heard in it (chug: strokes a second)"""
    x = unit(find('oga', 'heavy.wav')); x = np.concatenate([x] * 6)
    x = even(pitch(x, semis)[:int(12 * SR)])
    t = np.arange(len(x)) / SR
    beat = (0.35 + 0.65 * np.exp(-((t * chug) % 1) * 4.5)) * (1 + 0.12 * np.sin(2 * np.pi * chug / 4 * t))   # one cylinder in four a bit stronger
    return lo(hi(x * ((1 - deep) + deep * beat)[:, None], 45), low)
def strokes(f, a, b, low, keep):   # every stroke of a real engine ticking over, cut out one by one
    x = cut(load(f'{SRC}/oga/moto/{f}.mp3'), a, b); e = signal.sosfiltfilt(signal.butter(2, 30, fs=SR, output='sos'), np.abs(x).mean(1))
    at, _ = signal.find_peaks(e, distance=int(0.035 * SR), height=e.mean())
    out = []
    for p in at[2:-2]:
        y = hi(x[p - int(0.012 * SR):p + int(keep * SR)], low); n = len(y)
        w = np.ones(n); m = int(0.008 * SR); w[:m] = np.linspace(0, 1, m); w[-n // 2:] = np.cos(np.linspace(0, np.pi / 2, n // 2)) ** 2 if n % 2 == 0 else np.cos(np.linspace(0, np.pi / 2, n // 2 + 1)) ** 2
        out.append(y * w[:, None] / (np.sqrt((y ** 2).mean()) + 1e-9) * 0.1)
    return out
@sound('truck', -31, 1, 96)    # an old farm truck: four slow, uneven cylinders, loose tappets and a bed that rattles
def _(i):
    pops, taps = strokes('090913-001', 4, 16, 40, 0.07), strokes('090912-004', 20, 32, 700, 0.03)
    y = np.zeros((int(9.5 * SR), 2)); t, k = 0.02, 0
    def put(at, x, db):
        a = int(at * SR); n = min(len(x), len(y) - a)
        if n > 0: y[a:a + n] += x[:n] * 10 ** (db / 20)
    while t < 9.4:
        c = k % 4                                              # each cylinder has its own weight, and one is a bit late
        miss = rnd.random() < 0.025
        put(t, pops[rnd.integers(len(pops))], (0, -3.5, -1.2, -6)[c] + rnd.normal(0, 0.8) - (14 if miss else 0))
        put(t + 0.012, taps[rnd.integers(len(taps))], (-13, -17, -15, -13)[c] + rnd.normal(0, 1.5))
        t += (1 + (0, 0.10, -0.03, -0.07)[c] + rnd.normal(0, 0.025)) / 17.5; k += 1
    y = y + 0.5 * np.tanh(4 * y) / 4 + 0.35 * hi(np.tanh(9 * y) / 9, 250)     # a tired exhaust: rasp a small speaker can carry
    tin = [unit(hi(trim(rpg(f'metalPot{j}')), 900)) for j in (1, 2, 3)]
    for a in np.cumsum(rnd.uniform(0.18, 0.7, 24)):            # the tailgate and whatever is lying in the bed
        for d in (0, rnd.uniform(0.05, 0.09)): put(a + d, fade(tin[rnd.integers(3)], 0.03), rnd.uniform(-31, -24))
    return loop(lo(y, 5200), 8, 0.06)
@sound('gear', -30, 2)         # the stick going across
def _(i): return room(mix(0.6, (0, unit(lo(trim(load(f'{SRC}/oga/gears/gear{(9, 10)[i]:02}.wav')), 3500)), 0)), 0.05, 0.12)
@sound('tractor', -30)
def _(i): return loop(motor(-3, 11, 0.85, 2400), 8, 1.0)
@sound('harvester', -29)       # a bigger machine, with the reel and the straw going through it
def _(i):
    x = loop(motor(-5, 14, 0.7, 1900), 8, 1.0)
    straw = np.concatenate([find('oga/rustle', f'rustle{k + 1:02}.flac') for k in range(20)])
    straw = even(hi(np.resize(straw, (int(10 * SR), 2)), 900), 0.25)
    return x + 0.22 * loop(straw, 8, 1.0)
@sound('birds', -44)
def _(i): return loop(filt(mav('Bed-Forest-Birds-Wind'), 'high', 1900, 6), 27, 2)

# ---- even out the loudness (as an ear on a small speaker hears it) and write the files -----
def loudness(x):
    y = hi(x, 200) + 0.6 * hi(x, 1800)
    n = int(0.1 * SR); p = signal.fftconvolve((y ** 2).mean(1), np.ones(n) / n)
    return 10 * np.log10(p.max() + 1e-12)

# ---- the music: evened out, with a soft end where a loop would have been cut ------------------
# Two tunes of our own playing, by the same small band as the jingles: banjo in front, guitar, bass.
CH = dict(G=(43, (55, 59, 62, 67)), C=(36, (55, 60, 64, 67)), D=(38, (57, 62, 66, 69)), A7=(33, (55, 57, 61, 64)), Em=(40, (55, 59, 64, 67)), Am=(33, (57, 60, 64, 69)))
def home_on_the_range():  # traditional, a slow waltz
    q, out, t = 60 / 104, [], 0.6
    L1 = [(62, 1), (62, 1), (67, 1), (69, 1), (71, 2), (67, .5), (66, .5), (64, 1), (72, 1), (72, 1), (72, 2)]
    L2 = [(72, .5), (72, .5), (74, 1), (67, 1), (67, 1), (67, 1), (66, 1), (67, 1), (69, 2)]
    L4 = [(72, .5), (72, .5), (71, 1), (69, 1), (67, 1), (66, 1), (67, 1), (69, 1), (67, 2)]
    LC = [(0, 1), (74, 3), (72, 1), (71, 1), (69, 1), (71, 2), (62, .5), (62, .5), (67, 1), (67, 1), (67, 1), (67, 1), (66, 1), (67, 1), (69, 2)]
    V, W = ['G', 'G', 'C', 'C'], ['G', 'A7', 'D', 'D']
    verse = (L1 + L2 + L1 + L4, V + W + V + ['G', 'D', 'G', 'G'])
    chorus = (LC + L1 + L4, ['G', 'D', 'G', 'Em', 'A7', 'D', 'D'] + ['D'] * 0 + V + ['G', 'D', 'G', 'G'])
    for n, (tune, chords) in enumerate((verse, chorus, verse, chorus)):
        at, lead = 0, {}
        for note, d in tune:
            if note: lead[round(at * 2)] = (note, d)
            at += d
        total = len(chords) * 3
        for b, c in enumerate(chords):                       # one beat of pickup, then the bars
            root, tones = CH[c]; bar = t + (1 + b * 3) * q
            out += [(bar, q * 2.6, 'bass', root, 74)]
            for k in (1, 2): out += strum(bar + k * q, 'guitar', tones, 46 if k == 1 else 42, q * 0.8, 0.012)
            for e in range(6):                               # the banjo rolls through wherever the tune holds a note
                i = 2 + b * 6 + e
                if i not in lead: out.append((bar + e * q / 2, q * 0.9, 'banjo', tones[(e * 2 + b) % 4], 46 if e % 2 else 52))
        for i, (note, d) in lead.items(): out.append((t + i * q / 2, d * q * 1.1, 'banjo', note, 84)); 
        if n == 2: out += [(t + i * q / 2, d * q, 'harmonica', note, 40) for i, (note, d) in lead.items()]
        t += total * q
    return notes(t + 3.5, *out, *strum(t + q, 'banjo', (55, 62, 67, 71, 79), 70, 2, 0.05), (t + q, 2, 'bass', 43, 70), hall=0.14)
def back_porch():  # our own: easy rolls, with a little tune that comes and goes
    e, out, t = 60 / 92 / 2, [], 0.4
    A = ['G', 'G', 'C', 'G', 'Em', 'C', 'D', 'D']; B = ['C', 'G', 'C', 'D', 'Em', 'C', 'D', 'G']
    TA = {0: [(0, 71, 3), (3, 69, 1), (4, 67, 4)], 1: [(0, 62, 2), (2, 64, 2), (4, 67, 4)], 2: [(0, 72, 3), (3, 71, 1), (4, 69, 4)], 3: [(0, 71, 6)], 4: [(0, 71, 3), (3, 74, 1), (4, 71, 4)], 5: [(0, 69, 2), (2, 67, 2), (4, 64, 4)], 6: [(0, 62, 3), (3, 64, 1), (4, 66, 4)], 7: [(0, 69, 6)]}
    TB = {0: [(0, 76, 4), (4, 74, 2), (6, 72, 2)], 1: [(0, 74, 4), (4, 71, 4)], 2: [(0, 72, 2), (2, 71, 2), (4, 69, 2), (6, 67, 2)], 3: [(0, 69, 6)], 4: [(0, 71, 4), (4, 74, 4)], 5: [(0, 72, 2), (2, 71, 2), (4, 69, 2), (6, 64, 2)], 6: [(0, 62, 2), (2, 66, 2), (4, 69, 4)], 7: [(0, 67, 7)]}
    ROLL = [(0, 2, 3, 1, 2, 3, 0, 3), (0, 3, 2, 3, 1, 3, 2, 3)]
    for part, (chords, tune) in enumerate([(A, {}), (A, TA), (B, TB), (A, {}), (A, TA), (B, TB), (A, TA)]):
        for b, c in enumerate(chords):
            root, tones = CH[c]; bar = t + b * 8 * e; lead = {i: (n, d) for i, n, d in tune.get(b, [])}
            for i in range(8):
                swing = 0.10 * e if i % 2 else 0
                if i in lead: out.append((bar + i * e + swing, lead[i][1] * e * 1.1, 'banjo', lead[i][0], 82))
                else: out.append((bar + i * e + swing, e * 1.8, 'banjo', tones[ROLL[(b + part) % 2][i]], (60 if i % 4 == 0 else 50) - (8 if tune else 0)))
            out += [(bar, e * 3.4, 'bass', root, 78), (bar + 4 * e, e * 3.4, 'bass', root + 7 if root < 42 else root - 5, 68)]
            if part: 
                for i in (2, 6): out += strum(bar + i * e, 'guitar', tones, 44, e * 1.4, 0.01)
        t += len(chords) * 8 * e
    return notes(t + 3.5, *out, *strum(t, 'banjo', (55, 62, 67, 71, 79), 72, 2, 0.05), (t, 2, 'bass', 43, 76), hall=0.14)
def red_river_valley():  # traditional, on one banjo, as slow as it likes
    q, out, t = 60 / 66, [], 0.5
    # (note lengths in beats, notes; 0 is a rest): each line is four bars of four, with two notes before the bar
    TUNE = [[(.5, 62), (.5, 67), (1.5, 71), (.5, 71), (1, 69), (1, 67), (1, 69), (.5, 67), (.5, 64), (2, 67), (1, 0), (4, 0)],
            [(.5, 62), (.5, 67), (1, 71), (1, 67), (1, 71), (1, 74), (1.5, 72), (.5, 71), (2, 69), (3, 0), (1, 0)],
            [(.5, 74), (.5, 72), (1.5, 71), (.5, 71), (1, 69), (1, 67), (1, 69), (1, 71), (2, 74), (3, 72), (1, 0)],
            [(.5, 64), (.5, 64), (1, 62), (1, 66), (1, 67), (1, 69), (1.5, 71), (.5, 69), (2, 67), (4, 0), (4, 0)]]
    BARS = [['G', 'G', 'G', 'G'], ['G', 'G', 'D', 'D'], ['G', 'G', 'C', 'C'], ['D', 'G', 'G', 'G']]
    for verse in range(3):
        for line, bars in zip(TUNE, BARS):
            lead, at = {}, -1
            for d, n in line:
                if n: lead[round(at * 2)] = (n, d)
                at += d
            for b, c in enumerate(bars):
                root, tones = CH[c]; bar = t + (1 + b * 4) * q
                out += [(bar, q * 3.6, 'banjo', tones[0], 46), (bar + 2 * q, q * 1.9, 'banjo', tones[1], 38)]    # just the thumb underneath
                if verse: out += [(bar, q * 3.6, 'bass', root, 50)]
                held = not any(b * 8 <= i < b * 8 + 8 for i in lead)
                if held: out += [(bar + (1 + k) * q, q * 2, 'banjo', n, 40 - 3 * k) for k, n in enumerate(tones[1:])]     # and a slow roll where the singer breathes
                elif verse == 2: out += strum(bar + 2 * q, 'guitar', tones, 30, q * 1.8, 0.03)
            out += [(t + (1 + i / 2) * q, d * q * 1.5, 'banjo', n, 66) for i, (n, d) in lead.items()]
            t += 16 * q
    return notes(t + 5, *out, *strum(t + q, 'banjo', (55, 62, 67, 71), 48, 3, 0.09), (t + q, 3, 'bass', 43, 46), hall=0.2)
MUSIC = {  # name: (file in music/, fade out in seconds)
    'gone-fishin': ('gone_fishin_by_memoraphile_CC0_0.mp3', 2.5),
    'fishy-menu': ('beary_fishy_menu_screen_by_memoraphile_CC0.mp3', 2.5),
    'home-on-the-range': (home_on_the_range, 0.5),
    'back-porch': (back_porch, 0.5),
    # slow and simple: one guitar, or one banjo
    'visit-to-virginia': ('02 - A Visit to Virginia.ogg', 1),
    'fall-cleaning': ('07 - Fall Cleaning.ogg', 1),
    'not-quite-there': ('09 - Not Quite There.ogg', 1),
    'november-lullaby': ('10 - November Lullaby.ogg', 1),
    'red-river-valley': (red_river_valley, 0.5),
}
def music():
    out = os.path.join(GAME, 'music'); os.makedirs(out, exist_ok=True)
    for name, (f, tail) in MUSIC.items():
        if ONLY and name not in ONLY: continue
        x = f() if callable(f) else load(f'{SRC}/music/{f}')
        x = trim(x[:np.where(np.abs(x).max(1) > 0.002)[0][-1]])
        x = cut(x, 0, len(x) / SR, 0.01, tail)
        to = os.path.join(out, name + '.mp3')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'loudnorm=I=-18:TP=-2:LRA=11', '-ar', '44100', '-map_metadata', '-1', '-b:a', '112k', to],
                       input=x.astype(np.float32).tobytes(), check=True)
        print(f'{name + ".mp3":18} {len(x) / SR:6.1f}s  {os.path.getsize(to) // 1024} KB')
def main():
    out = os.path.join(GAME, 'sounds'); os.makedirs(out, exist_ok=True)
    for name, (loud, n, kbps, f) in SOUNDS.items():
        if ONLY and name not in ONLY: continue
        for i in range(n):
            x = f(i)
            x = x - x.mean(0)
            x = x * 10 ** ((loud - loudness(x)) / 20)
            top = np.abs(x).max()
            if top > 0.84: x = np.tanh(x / top * 1.3) / np.tanh(1.3) * 0.84      # keep the thump, round the peak
            if name not in LOOPS:
                e = np.where(np.abs(x).max(1) > 10 ** (-66 / 20))[0]
                x = x[:e[-1] + 1]; m = min(len(x), int(0.02 * SR)); x[-m:] *= np.linspace(1, 0, m)[:, None]
            to = os.path.join(out, f'{name}{i + 1 if n > 1 else ""}.mp3')
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-map_metadata', '-1', '-b:a', f'{kbps}k', to],
                           input=x.astype(np.float32).tobytes(), check=True)
            print(f'{os.path.basename(to):14} {len(x) / SR:5.2f}s  peak {np.abs(x).max():.2f}  loud {loudness(x):.0f}  {os.path.getsize(to) // 1024} KB')
music()
main()
