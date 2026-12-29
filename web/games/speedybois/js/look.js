// Speedy Bois — the runners themselves: masked heroes, every part a player can pick, and how it's drawn.
// The big screen and the phones both use this, so a runner looks the same everywhere.
//   LOOK.clean(look)   a look with only things we know in it (phones send these)
//   LOOK.random()      a new face in the crowd
//   LOOK.draw(g, look, pose, o)   the feet at 0, 0, looking right, about 107 units tall:
//     a person's proportions, seven heads high
//     o: { t (seconds), run (radians of stride), v (speed 0..1+), hook: angle of the rope, rim: a color round the edge }
//     afterwards LOOK.hand is where the near hand ended up, in the canvas's own pixels
//   LOOK.head(g, look, o)         the head alone, about 24 units each way from 0, 0
(function (root) {
  'use strict';
  const INK = '#0b0c16';
  const COLORS = ['#f6cfa8', '#dda273', '#b57646', '#7d4a2c', '#4d2c1d', '#f1ece0', '#a9afc0', '#5f6680', '#343a56', '#1d1f30', '#cf2430', '#e8632a', '#f2b630', '#8fb43a', '#1f8a5f', '#1fa3a8', '#2f6fd0', '#2b3b9e', '#6b35a8', '#c43a7d'];
  // each part: its choices, in the order they're shown. Names are for screen readers.
  const PARTS = {
    mask: ['cowl', 'domino', 'full', 'ninja', 'visor', 'goggles', 'phantom', 'none'],
    eyes: ['slits', 'fierce', 'wide', 'round', 'sly', 'lashes', 'cool', 'one'],
    mouth: ['stern', 'smirk', 'smile', 'grin', 'gritted', 'lips', 'flat', 'fangs'],
    jaw: ['square', 'sharp', 'round'],
    crest: ['none', 'cat', 'fox', 'horns', 'fin', 'antennae', 'spikes', 'wings', 'owl'],
    hair: ['none', 'slick', 'short', 'quiff', 'long', 'ponytail', 'bob', 'curls', 'mohawk', 'braid'],
    hat: ['none', 'fedora', 'hood', 'bowler', 'beret', 'tophat', 'captain', 'headband'],
    suit: ['classic', 'plain', 'yoke', 'panels', 'armor', 'coat', 'tuxedo', 'zip', 'vest', 'split'],
    emblem: ['none', 'bolt', 'star', 'moon', 'skull', 'claw', 'flame', 'eye', 'diamond', 'number'],
    belt: ['utility', 'buckle', 'sash', 'none'],
    back: ['cape', 'ragged', 'halfcape', 'scarf', 'glider', 'jetpack', 'swords', 'tail', 'none'],
    trail: ['smoke', 'fire', 'lightning', 'shadow', 'stars', 'cash', 'cards', 'feathers'],
    dance: ['pose', 'fist', 'flex', 'salute', 'flip', 'spin'],
    build: ['hero', 'sleek', 'brute', 'kid'],
  };
  const TINTS = { skin: 1, maskC: 14, eyeC: 5, hairC: 9, hatC: 9, suitC: 14, suitC2: 9, emblemC: 5, legs: 9, gloves: 14, backC: 10 };
  const DEFAULT = { mask: 'domino', eyes: 'slits', mouth: 'smirk', jaw: 'square', crest: 'none', hair: 'slick', hat: 'none', suit: 'yoke', emblem: 'diamond', belt: 'buckle', back: 'cape', trail: 'smoke', dance: 'pose', build: 'hero', num: 7, ...TINTS };

  function clean(l) {
    const out = {}, src = l && typeof l === 'object' ? l : {};
    for (const k in PARTS) out[k] = PARTS[k].includes(src[k]) ? src[k] : DEFAULT[k];
    for (const k in TINTS) out[k] = Number.isInteger(src[k]) && src[k] >= 0 && src[k] < COLORS.length ? src[k] : DEFAULT[k];
    out.num = Number.isInteger(src.num) && src.num >= 0 && src.num <= 99 ? src.num : DEFAULT.num;
    return out;
  }
  // a surprise still has to look designed: one main color, one accent, and a few parts that go with them
  function random(rand = Math.random) {
    const any = (a) => a[Math.floor(rand() * a.length)], out = {};
    for (const k in PARTS) out[k] = any(PARTS[k]);
    const main = any([7, 8, 9, 10, 14, 15, 16, 17, 18, 19, 6]), pop = any([5, 10, 11, 12, 12, 13, 15, 16, 18, 19].filter((c) => c !== main)), deep = any([8, 9, 17].filter((c) => c !== main));
    out.skin = Math.floor(rand() * 5);
    out.maskC = any([main, main, pop, deep]); out.eyeC = any([5, 5, 5, 12, 15]);
    out.hairC = any([9, 9, 4, 3, 10, 11, 12, 6]); out.hatC = any([deep, main, 7]);
    out.suitC = main; out.suitC2 = any([pop, deep]); out.emblemC = main === pop ? 5 : pop; out.legs = any([main, main, deep]);
    out.gloves = any([pop, deep]); out.backC = any([pop, deep, main]);
    if (out.emblemC === out.suitC2 && out.suit !== 'classic') out.suitC2 = deep;
    if (rand() < 0.72) out.hat = 'none';
    if (rand() < 0.4) out.crest = 'none';
    if (rand() < 0.35) out.back = any(['cape', 'ragged']);
    if (rand() < 0.4) out.build = 'hero';
    out.num = Math.floor(rand() * 100);
    return out;
  }

  const mix = (hex, to, k) => { const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16); return '#' + [16, 8, 0].map((s) => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k).toString(16).padStart(2, '0')).join(''); };
  const dark = (c, k = 0.42) => mix(c, '#080914', k), light = (c, k = 0.3) => mix(c, '#ffffff', k);

  // ---- small drawing helpers ----------------------------------------------------------------
  // Everything is drawn through these. While `rim` is set they draw the same shapes a little
  // fatter in one color: that first pass is the light round the edge that lifts a dark suit off a dark street.
  let g = null, rim = null;
  // LK scales the ink lines and RW is the light edge: a head is drawn big and shrunk onto the body, so its lines start fatter
  const LW = 2.6;
  let LK = 1, RW = 5.5;
  function paint(fill, w = LW) {
    w *= LK;
    if (rim) { g.fillStyle = g.strokeStyle = rim; g.lineWidth = (w || 0) + RW; g.fill(); g.stroke(); return; }
    if (fill) { g.fillStyle = fill; g.fill(); } if (w) { g.strokeStyle = INK; g.lineWidth = w; g.stroke(); }
  }
  const pen = (w, c) => { if (w < 3) w *= LK; g.strokeStyle = rim || c; g.lineWidth = rim ? w + RW : w; g.stroke(); };
  const oval = (x, y, a, b = a, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); };
  const poly = (...p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
  const path = (d) => { g.beginPath(); d(g); };
  const box = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  const line = (w, c, ...p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); pen(w, c); };
  const at = (x, y, r, f, s = 1) => { g.save(); g.translate(x, y); g.rotate(r); if (s !== 1) g.scale(s, s); f(); g.restore(); };
  const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

  // two bones from (x, y): a is the first one's angle (0 hangs down, + is forward), b bends the second
  function bones(x, y, l1, l2, a, b) {
    const x1 = x + Math.sin(a) * l1, y1 = y + Math.cos(a) * l1;
    return [[x, y], [x1, y1], [x1 + Math.sin(a + b) * l2, y1 + Math.cos(a + b) * l2]];
  }
  // One stretch of arm or leg between two joints. prof: [how far along, front, back] half-widths, so a calf can
  // swell behind and a shin stay flat. from: start that far along (gloves and boots).
  function flesh(a, b, prof, m, from = 0) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L;
    const wide = (t) => { let i = 1; while (i < prof.length - 1 && prof[i][0] < t) i++; const p = prof[i - 1], q = prof[i], k = (t - p[0]) / (q[0] - p[0]); return [p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k]; };
    const ts = [from, ...prof.map((r) => r[0]).filter((t) => t > from)];
    const front = ts.map((t) => { const w = wide(t)[0]; return [a[0] + dx * L * t + dy * w * m, a[1] + dy * L * t - dx * w * m]; });
    const behind = ts.map((t) => { const w = wide(t)[1]; return [a[0] + dx * L * t - dy * w * m, a[1] + dy * L * t + dx * w * m]; }).reverse();
    const run = (pts) => { for (let i = 1; i < pts.length - 1; i++) { const h = i === pts.length - 2 ? pts[i + 1] : lerp(pts[i], pts[i + 1], 0.5); g.quadraticCurveTo(pts[i][0], pts[i][1], h[0], h[1]); } if (pts.length === 2) g.lineTo(pts[1][0], pts[1][1]); };
    g.moveTo(front[0][0], front[0][1]); run(front); g.lineTo(behind[0][0], behind[0][1]); run(behind); g.closePath();
  }
  const THIGH = [[0, 5.4, 5.8], [0.3, 6.6, 6.2], [0.75, 5, 4.6], [1, 4.4, 4]], SHIN = [[0, 4.4, 4], [0.28, 4, 5.8], [0.7, 3, 3.4], [1, 2.8, 2.8]];
  const UPPER = [[0, 4.6, 4.6], [0.22, 5.4, 5.2], [0.55, 4.6, 4], [1, 3.3, 3.2]], FORE = [[0, 3.3, 3.2], [0.28, 4, 3.8], [0.7, 3, 2.9], [1, 2.4, 2.4]];
  function limb(p, P1, P2, m, c, end, from) {
    const both = () => { g.beginPath(); flesh(p[0], p[1], P1, m); flesh(p[1], p[2], P2, m); const r = P1[P1.length - 1][2] * m; g.moveTo(p[1][0] + r, p[1][1]); g.arc(p[1][0], p[1][1], r, 0, 7); const R = P1[0][1] * m; g.moveTo(p[0][0] + R, p[0][1]); g.arc(p[0][0], p[0][1], R, 0, 7); };
    both(); paint(null, LW * 2);
    if (rim) return;
    g.fillStyle = c; g.fill();
    g.beginPath(); flesh(p[1], p[2], P2, m * 1.12, from); g.fillStyle = end; g.fill();
    // the side away from the light, all the way down the back of it
    const k = 4.6 * m, n = [[p[0], p[1]], [p[1], p[2]]].map(([a, b]) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / L * k, (b[0] - a[0]) / L * k]; });
    g.save(); both(); g.clip(); g.beginPath(); g.moveTo(p[0][0] + n[0][0], p[0][1] + n[0][1]); g.lineTo(p[1][0] + (n[0][0] + n[1][0]) / 2, p[1][1] + (n[0][1] + n[1][1]) / 2); g.lineTo(p[2][0] + n[1][0] * 0.8, p[2][1] + n[1][1] * 0.8);
    g.strokeStyle = '#05061266'; g.lineWidth = k * 1.2; g.stroke(); g.restore();
    const q = lerp(p[1], p[2], from), a = Math.atan2(p[2][1] - p[1][1], p[2][0] - p[1][0]) + Math.PI / 2, r = 4.6 * m;
    line(1.8, INK, [q[0] - Math.cos(a) * r, q[1] - Math.sin(a) * r], [q[0] + Math.cos(a) * r, q[1] + Math.sin(a) * r]);
  }

  // ---- poses ------------------------------------------------------------------------------------
  // body: lean; y: lift; legs / arms: [near, far] each [first angle, bend]; head: tilt
  function poseOf(name, o) {
    const t = o.t || 0, p = o.run || 0, s = Math.sin, c = Math.cos;
    switch (name) {
      case 'run': {
        const k = Math.min(1, 0.4 + (o.v || 0) * 0.6);
        const leg = (q) => [0.24 + s(q) * 0.88 * k, -(0.22 + Math.pow(Math.max(0, c(q - 0.25)), 1.3) * 1.75 * k)];
        const arm = (q) => [s(q) * 1.05 * k - 0.05, 1.45 + s(q) * 0.3];
        return { body: 0.12 + 0.24 * k, y: s(p) * s(p) * 5 * k, legs: [leg(p), leg(p + Math.PI)], arms: [arm(p + Math.PI), arm(p)], head: -0.1 };
      }
      case 'jump': return { body: 0.18, y: 0, legs: [[1.25, -1.5], [-0.35, -0.45]], arms: [[2.35, 0.35], [-0.9, 0.8]], head: -0.15 };
      case 'fall': return { body: 0.1, y: 0, legs: [[0.8 + s(t * 14) * 0.05, -1.15], [-0.2, -0.75]], arms: [[1.8 + s(t * 14) * 0.1, 0.4], [-1.6, -0.35]], head: 0.12 };
      case 'slide': return { body: -1.02, y: 0, legs: [[1.42, 0.06], [1.75, -1.95]], arms: [[0.15, 0.35], [-0.35, 0.25]], head: 0.75 };
      case 'tuck': return { body: 0.75, y: 7, legs: [[1.95, -2.3], [1.75, -2.25]], arms: [[1.15, 0.9], [0.95, 1]], head: 0.3 };
      case 'swing': { const a = o.hook === undefined ? 0.7 : o.hook; return { body: a * 0.5, y: 0, legs: [[-0.45 - s(t * 7) * 0.1, -0.7], [0.35 - s(t * 7) * 0.1, -1.35]], arms: [[Math.PI - a, 0, 1], [-0.45, 0.5]], head: -0.1 }; }
      case 'wall': return { body: -0.06, y: 0, legs: [[1.35, -1.6], [0.65, -0.95]], arms: [[2.3, 0.25], [1.5, 0.45]], head: -0.2 };
      case 'butt': return { body: -0.3 + s(t * 9) * 0.04, y: 0, legs: [[1.45, 0.05], [2.05, -1.25]], arms: [[-0.95, 0.25], [0.75, 1.5]], head: 0.2 + s(t * 9) * 0.12, dizzy: true };
      case 'car': return { body: 0.12, y: 4, legs: [[1.3, 0.05], [1.25, 0.05]], arms: [[1.1, 0.35], [0.95, 0.4]], head: -0.1 };
      case 'ice': return { body: 0.15, y: 0, legs: [[0.7, -0.8], [-0.35, -0.5]], arms: [[1.9, 0.6], [-1.1, 0.5]], head: 0.1 };
      // ---- winning
      case 'cheer': case 'dance:fist': { const u = Math.max(0, s(t * 5)); return { body: 0.05, y: u * 20, legs: [[0.2 + u * 0.85, -0.12 - u * 1.3], [-0.2, -0.08 - u * 0.35]], arms: [[Math.PI - 0.25, 0.1], [-0.35, 0.9]], head: -0.16 }; }
      case 'dance:pose': return { body: -0.03, y: 0, legs: [[0.24, -0.02], [-0.24, 0]], arms: [[0.82, -1.72], [-0.82, 1.72]], head: s(t * 1.2) * 0.08 - 0.05, wind: 0.55 };
      case 'dance:flex': { const u = (s(t * 5) + 1) / 2; return { body: s(t * 2.5) * 0.05, y: 0, legs: [[0.25, -0.12], [-0.25, 0]], arms: [[1.55, 1.5 + u * 0.6], [-1.55, -1.5 - u * 0.6]], head: s(t * 2.5) * 0.12 }; }
      case 'dance:salute': { const u = Math.min(1, Math.max(0, s(t * 3) * 2 + 0.8)); return { body: -0.03, y: 0, legs: [[0.07, 0], [-0.07, 0]], arms: [[0.15 + u * 1.6, 0.2 + u * 2.15], [-0.12, 0.12]], head: 0, wind: 0.35 }; }
      case 'dance:flip': { const u = (t * 0.9) % 1, k = Math.min(1, u / 0.6), up = u < 0.6; return up ? { body: 0.55, y: s(k * Math.PI) * 44, legs: [[1.9, -2.25], [1.7, -2.15]], arms: [[1.1, 1.1], [0.9, 1.2]], head: 0.2, roll: -k * Math.PI * 2 } : { body: 0.2, y: 0, legs: [[0.95, -1.3], [-0.2, -1.05]], arms: [[1.4, 0.3], [-1.3, -0.2]], head: -0.1 }; }
      case 'dance:spin': return { body: 0.03, y: Math.abs(s(t * 5)) * 4, legs: [[0.08, -0.08], [0.75, -1.75]], arms: [[1.5, 0.15], [-1.5, -0.15]], head: 0, turn: c(t * 9), wind: 0.9 };
      default: return { body: 0.02, y: 0, legs: [[0.17, -0.06], [-0.17, -0.03]], arms: [[0.2 + s(t * 2.6) * 0.025, 0.28], [-0.2 - s(t * 2.6) * 0.025, 0.2]], head: s(t * 1.3) * 0.05 };
    }
  }

  // ---- heads ------------------------------------------------------------------------------------------
  const FACE = (q) => { q.lineTo(16.5, -3); q.lineTo(22.5, 5.5); q.lineTo(17.6, 8.2); q.lineTo(18.6, 11.5); q.lineTo(17, 14.5); };
  const skullTo = { // from the front of the brow, down the nose and round the jaw, to the back of the neck
    square: (q) => { FACE(q); q.lineTo(17.5, 20); q.lineTo(14, 25.5); q.lineTo(5, 25.5); q.lineTo(-7, 18); q.lineTo(-10, 9); },
    sharp: (q) => { FACE(q); q.quadraticCurveTo(17, 20, 13, 25.5); q.lineTo(9, 25.5); q.quadraticCurveTo(-1, 21, -9, 13); q.lineTo(-11, 8); },
    round: (q) => { FACE(q); q.quadraticCurveTo(17.5, 24, 9, 24.5); q.quadraticCurveTo(-4, 23, -10, 11); },
  };
  const skull = (jaw) => path((q) => { q.moveTo(-19, 4); q.bezierCurveTo(-26, -34, 17, -35, 17.5, -8); skullTo[jaw](q); q.lineTo(-13, 13); q.closePath(); });
  const EYE = [5.5, 14.2, -1.5]; // the two eyes, and their height

  // the ears, fins and horns that stand on a mask
  const CRESTS = {
    cat(c) { poly([5, -20], [15, -38], [18, -13]); paint(dark(c, 0.3)); poly([-18, -12], [-13, -40], [2, -23]); paint(c); poly([-13, -18], [-11, -31], [-4, -22]); paint(dark(c), 0); },
    fox(c) { poly([4, -21], [21, -45], [17, -12]); paint(dark(c, 0.3)); poly([-19, -8], [-20, -48], [1, -23]); paint(c); poly([-15, -16], [-16.500, -36], [-6, -22]); paint('#f1ece0', 0); },
    horns(c) { for (const [x, d, k] of [[13, 1, 0.3], [-8, -1, 0]]) { path((q) => { q.moveTo(x - 5, -20); q.bezierCurveTo(x + d * 4, -28, x + d * 14, -32, x + d * 7, -47); q.bezierCurveTo(x + d * 24, -36, x + d * 16, -20, x + 5, -17); q.closePath(); }); paint(dark('#e9dfc6', k)); } },
    fin(c) { path((q) => { q.moveTo(12, -22); q.quadraticCurveTo(0, -48, -32, -44); q.quadraticCurveTo(-22, -24, -19, -4); q.closePath(); }); paint(c); line(1.8, dark(c), [-3, -26], [-20, -38]); line(1.8, dark(c), [-11, -22], [-24, -34]); },
    antennae(c) { for (const [x, d] of [[10, 9], [-3, -9]]) { path((q) => { q.moveTo(x, -22); q.quadraticCurveTo(x, -40, x + d, -44); }); pen(6, INK); path((q) => { q.moveTo(x, -22); q.quadraticCurveTo(x, -40, x + d, -44); }); pen(2.4, c); oval(x + d, -44, 4); paint(light(c)); } },
    spikes(c) { poly([14, -14], [17, -31], [7, -23], [3, -42], [-6, -26], [-19, -39], [-17, -20], [-32, -22], [-20, -6]); paint(c); },
    wings(c) { for (const [x, k, s] of [[12, 0.3, 0.8], [-14, 0, 1]]) at(x, -8, 0, () => { path((q) => { q.moveTo(4, 0); q.quadraticCurveTo(-2, -20, -24, -34); q.quadraticCurveTo(-20, -25, -21, -22); q.lineTo(-26, -22); q.quadraticCurveTo(-20, -14, -18, -12); q.lineTo(-22, -11); q.quadraticCurveTo(-10, 1, 0, 6); q.closePath(); }); paint(dark('#e9dfc6', k)); }, s); },
    owl(c) { path((q) => { q.moveTo(2, -20); q.quadraticCurveTo(14, -24, 28, -38); q.quadraticCurveTo(27, -18, 18, -9); q.closePath(); }); paint(dark(c, 0.3)); path((q) => { q.moveTo(4, -20); q.quadraticCurveTo(-14, -24, -30, -39); q.quadraticCurveTo(-28, -16, -18, -5); q.closePath(); }); paint(c); },
  };

  function lens(kind, x, far) { // the white of a masked eye, one shape each
    const y = EYE[2], k = far ? 0.62 : 1;
    path((q) => {
      switch (kind) {
        case 'slits': q.moveTo(x - 6 * k, y - 4); q.lineTo(x + 5 * k, y + 1); q.lineTo(x + 3 * k, y + 3.5); q.lineTo(x - 4 * k, y + 2); break;
        case 'fierce': q.moveTo(x - 7 * k, y - 8); q.lineTo(x + 5.5 * k, y + 1); q.lineTo(x + 2 * k, y + 5); q.lineTo(x - 5 * k, y + 3); break;
        case 'wide': q.moveTo(x - 6.5 * k, y - 5); q.quadraticCurveTo(x, y - 9, x + 5.5 * k, y - 1); q.quadraticCurveTo(x + 2 * k, y + 7, x - 4 * k, y + 5); break;
        case 'round': q.ellipse(x, y, 5.6 * k, 6.4, 0, 0, 7); break;
        case 'sly': q.moveTo(x - 6.5 * k, y - 2.5); q.lineTo(x + 5.5 * k, y - 1.5); q.quadraticCurveTo(x + 1, y + 5, x - 5 * k, y + 2.5); break;
        default: q.moveTo(x - 7.5 * k, y - 6); q.quadraticCurveTo(x, y - 7, x + 5.5 * k, y + 1); q.quadraticCurveTo(x, y + 5, x - 4 * k, y + 3); break; // lashes
      }
      q.closePath();
    });
  }
  function eyes(look, o, bare) {
    if (rim) return;
    const E = 0.72; // they're described bigger than life
    g.save(); g.translate(9.5, EYE[2]); g.scale(E, E); g.translate(-9.5, -EYE[2]); eyes2(look, o, bare); g.restore();
  }
  function eyes2(look, o, bare) {
    const x1 = 3.2, x2 = 15.6, y = EYE[2], white = COLORS[look.eyeC];
    if (o.dizzy) { for (const x of [x1, x2]) { line(2.8, bare ? INK : white, [x - 3.6, y - 3.6], [x + 3.6, y + 3.6]); line(2.8, bare ? INK : white, [x + 3.6, y - 3.6], [x - 3.6, y + 3.6]); } return; }
    if (look.eyes === 'cool') { box(x1 - 9, y - 5, 13, 9, 2); paint('#0b0c16', 0); box(x2 - 5, y - 5, 11, 9, 2); paint('#0b0c16', 0); line(2.6, INK, [-18, y - 3], [x2 + 5, y - 3]); line(1.8, white, [x1 - 5, y - 2], [x1 - 1, y + 2]); line(1.8, white, [x2 - 2, y - 2], [x2 + 1.5, y + 2]); return; }
    if (look.eyes === 'one') { const x = 9; path((q) => { q.moveTo(x - 11, y); q.quadraticCurveTo(x, y - 11, x + 9, y); q.quadraticCurveTo(x, y + 10, x - 11, y); }); paint(white, 2); oval(x + 1.5, y, 3.8); paint('#cf2430', 0); oval(x + 1.5, y, 1.7); paint(INK, 0); return; }
    for (const [x, far] of [[x1, false], [x2, true]]) {
      lens(look.eyes, x, far); paint(white, bare ? 1.6 : 1.4);
      if (bare) { oval(x + 1.4, y + 0.6, 2.1, 2.6); paint(INK, 0); }
      if (look.eyes === 'lashes') { line(2, INK, [x - 6, y - 5], [x - 10, y - 9]); line(2, INK, [x - 3, y - 6.500], [x - 5.5, y - 11]); }
    }
    if (bare) { const up = look.eyes === 'round' || look.eyes === 'wide' ? 4 : 0, c = COLORS[look.hairC]; line(2.8, dark(c, 0.3), [x1 - 6, y - 8 - up], [x1 + 4, y - 5.5 - up]); line(2.8, dark(c, 0.3), [x2 - 3, y - 5.5 - up], [x2 + 4, y - 8 - up]); }
  }
  function mouth(kind, o) {
    if (rim) return;
    g.save(); g.translate(11.5, 15.8); g.scale(0.62, 0.66); g.translate(-10, -14); mouth2(kind, o); g.restore();
  }
  function mouth2(kind, o) {
    const x = 9, y = 14, ink = (d, w = 2.2, c = INK) => { g.beginPath(); d(); pen(w, c); };
    if (o.dizzy) { ink(() => { g.moveTo(x - 5, y); g.quadraticCurveTo(x - 2.5, y - 4, x, y); g.quadraticCurveTo(x + 2.500, y + 4, x + 5, y); }); return; }
    if (o.yell) { oval(x + 1, y + 1, 4, 5); paint('#5c1420', 1.8); return; }
    switch (kind) {
      case 'stern': ink(() => { g.moveTo(x - 5, y + 2); g.quadraticCurveTo(x + 1, y - 1.5, x + 7, y + 1.5); }); line(1.6, INK, [x, y + 6], [x + 4, y + 6]); break;
      case 'smirk': ink(() => { g.moveTo(x - 5, y + 1); g.quadraticCurveTo(x + 3, y + 3, x + 7, y - 3); }); break;
      case 'smile': ink(() => { g.moveTo(x - 6, y - 1); g.quadraticCurveTo(x + 1, y + 6, x + 7, y - 2); }); break;
      case 'grin': path((q) => { q.moveTo(x - 7, y - 2); q.lineTo(x + 8, y - 3); q.quadraticCurveTo(x + 5, y + 6, x, y + 6); q.quadraticCurveTo(x - 5, y + 5, x - 7, y - 2); }); paint('#fff', 1.8); break;
      case 'gritted': box(x - 6, y - 3, 13, 7, 1.5); paint('#fff', 1.8); for (const q of [-2.5, 1, 4]) line(1.2, INK, [x + q, y - 3], [x + q, y + 4]); line(1.2, INK, [x - 6, y + 0.5], [x + 7, y + 0.5]); break;
      case 'lips': path((q) => { q.moveTo(x - 5, y); q.lineTo(x, y - 3.5); q.lineTo(x + 2, y - 2.5); q.lineTo(x + 4, y - 3.5); q.lineTo(x + 7, y); q.quadraticCurveTo(x + 1, y + 6, x - 5, y); }); paint('#b3122a', 1.2); line(1.3, INK, [x - 4, y], [x + 6, y]); break;
      case 'flat': ink(() => { g.moveTo(x - 4, y + 1); g.lineTo(x + 6, y + 1); }); break;
      case 'fangs': ink(() => { g.moveTo(x - 6, y - 1); g.quadraticCurveTo(x + 1, y + 3, x + 8, y - 2); }); for (const q of [-3, 4]) { poly([x + q - 2, y + 0.6], [x + q + 2, y + 0.4], [x + q, y + 6]); paint('#fff', 1.2); } break;
    }
  }
  const MASKS = {
    cowl(c) { path((q) => { q.moveTo(-19, 4); q.bezierCurveTo(-26, -34, 18, -34, 18, -5); q.lineTo(16.5, -3); q.lineTo(23.5, 6); q.lineTo(16, 7.5); q.lineTo(7, 5.5); q.lineTo(1, 11); q.lineTo(-1, 23); q.lineTo(-15, 25); q.closePath(); }); paint(c); if (rim) return; path((q) => { q.moveTo(-19, 4); q.bezierCurveTo(-24, -20, -12, -29, 0, -27); q.bezierCurveTo(-14, -20, -12, 6, -7, 24); q.lineTo(-15, 24); q.closePath(); }); paint(dark(c, 0.35), 0); line(1.8, dark(c, 0.6), [-1, -9], [8, -5], [18, -9]); },
    domino(c) { path((q) => { q.moveTo(-9, -11); q.quadraticCurveTo(4, -9, 9, -5); q.quadraticCurveTo(14, -9, 18, -9.5); q.lineTo(17, -3); q.lineTo(19.5, 1.5); q.quadraticCurveTo(14, 4, 11.5, 2.5); q.quadraticCurveTo(4, 6.5, -5, 2.5); q.closePath(); }); paint(c, 1.8); line(2.4, c, [-8, -5], [-18, -4]); },
    full(c, look) { skull(look.jaw); paint(c); if (rim) return; path((q) => { q.moveTo(-19, 4); q.bezierCurveTo(-24, -20, -12, -29, 0, -27); q.bezierCurveTo(-14, -20, -14, 6, -5, 19); q.lineTo(-12, 14); q.closePath(); }); paint(dark(c, 0.35), 0); line(1.6, dark(c, 0.5), [9, -27], [11, 8], [8, 24]); },
    ninja(c, look, t) { const w = Math.sin(t * 9) * 3; path((q) => { q.moveTo(-17, -2); q.quadraticCurveTo(-30, -8, -42, -2 + w); q.lineTo(-37, 5 + w); q.quadraticCurveTo(-28, 1, -18, 5); }); paint(dark(c, 0.3)); path((q) => { q.moveTo(-17, 1); q.quadraticCurveTo(-27, 8, -33, 17 - w); q.lineTo(-25, 18 - w); q.quadraticCurveTo(-22, 10, -15, 6); }); paint(c); path((q) => { q.moveTo(-19, 4); q.bezierCurveTo(-26, -34, 18, -34, 18, -8); q.lineTo(-6, -9); q.lineTo(-7, 4); q.lineTo(18, 3); q.lineTo(22.5, 6.5); q.lineTo(18.5, 12); q.lineTo(17, 21); q.lineTo(12, 26); q.lineTo(3, 25.5); q.lineTo(-13, 14); q.closePath(); }); paint(c); },
    visor(c, look) { MASKS.cowl(c); const e = COLORS[look.eyeC]; path((q) => { q.moveTo(-14, -8); q.lineTo(21, -7); q.lineTo(20, 2); q.lineTo(-13, 0); q.closePath(); }); paint(e, 2.2); if (!rim) { line(1.8, '#ffffff', [-8, -5], [6, -4.6]); } },
    goggles(c, look) { path((q) => { q.moveTo(-19, 8); q.bezierCurveTo(-26, -34, 18, -34, 18, -7); q.lineTo(-5, -8); q.lineTo(-8, 16); q.lineTo(-15, 16); q.closePath(); }); paint(c); line(4.5, INK, [-19, -4], [18, -3]); const e = COLORS[look.eyeC]; for (const [x, r] of [[15.2, 4.8], [5, 6.4]]) { oval(x, -2, r); paint('#c08a3c'); oval(x, -2, r - 2.1); paint(e, 1.6); if (!rim) line(1.8, '#fff', [x - 2.5, -3.5], [x - 0.5, -5]); } },
    phantom(c, look) { path((q) => { q.moveTo(5, -21); q.quadraticCurveTo(18, -18, 18, -5); q.lineTo(16.5, -3); q.lineTo(23, 6); q.lineTo(16.5, 8.5); q.quadraticCurveTo(9, 6, 6, 10); q.quadraticCurveTo(-5, 9, -8, -3); q.quadraticCurveTo(-7, -17, 5, -21); }); paint(c, 2.2); },
    none() {},
  };
  const COVERS = { cowl: 1, full: 1, ninja: 1, visor: 1, goggles: 1 }; // these leave no room for hair on top

  // hair is in two layers: behind the head, and on top of it
  function hairBack(kind, c, t) {
    const w = Math.sin(t * 8) * 3;
    if (kind === 'long') { path((q) => { q.moveTo(-4, -24); q.bezierCurveTo(-34, -24, -26, 14, -42, 32 + w); q.quadraticCurveTo(-26, 40, -7, 27); q.lineTo(2, -8); q.closePath(); }); paint(c); }
    if (kind === 'bob') { path((q) => { q.moveTo(2, -26); q.bezierCurveTo(-32, -28, -27, 8, -26, 19); q.lineTo(-5, 21); q.lineTo(2, -8); q.closePath(); }); paint(c); }
    if (kind === 'curls') { for (const [x, y, r] of [[-20, 10, 9], [-24, -5, 10], [-16, -20, 11], [0, -27, 11], [13, -21, 8]]) { oval(x, y, r); paint(c); } }
    if (kind === 'ponytail') { path((q) => { q.moveTo(-14, -15); q.bezierCurveTo(-32, -30, -46, -10, -52, 14 + w); q.bezierCurveTo(-38, 6, -30, 8, -17, -3); q.closePath(); }); paint(c); }
    if (kind === 'braid') { for (let i = 5; i >= 0; i--) { oval(-19 - i * 5.5, -2 + i * 6.5 + w * i * 0.2, 6.6 - i * 0.55); paint(i % 2 ? dark(c, 0.2) : c, 2.2); } }
  }
  function hairTop(kind, c) {
    const cap = () => { path((q) => { q.moveTo(-20, 5); q.bezierCurveTo(-28, -36, 20, -38, 20, -9); q.quadraticCurveTo(10, -10, 7, -17); q.quadraticCurveTo(-2, -10, -11, -9); q.lineTo(-13, 5); q.closePath(); }); paint(c); };
    if (['short', 'long', 'ponytail', 'bob', 'curls', 'braid'].includes(kind)) cap();
    if (kind === 'slick') { path((q) => { q.moveTo(-20, 5); q.bezierCurveTo(-30, -26, -8, -34, 6, -30); q.quadraticCurveTo(17, -27, 18, -10); q.quadraticCurveTo(8, -20, -11, -9); q.lineTo(-13, 5); q.closePath(); }); paint(c); if (!rim) { path((q) => { q.moveTo(10, -23); q.quadraticCurveTo(-6, -26, -16, -10); }); pen(2, light(c, 0.35)); } }
    if (kind === 'quiff') { path((q) => { q.moveTo(-20, 5); q.bezierCurveTo(-28, -30, -4, -44, 26, -36); q.bezierCurveTo(27, -24, 20, -16, 14, -13); q.quadraticCurveTo(4, -20, -11, -9); q.lineTo(-13, 5); q.closePath(); }); paint(c); }
    if (kind === 'mohawk') { poly([15, -14], [22, -33], [10, -29], [6, -44], [-4, -33], [-14, -43], [-17, -28], [-31, -30], [-22, -9], [-12, -20], [2, -24]); paint(c); }
  }
  const HATS = {
    fedora(c, look) { path((q) => { q.moveTo(-17, -11); q.lineTo(-13, -33); q.quadraticCurveTo(0, -41, 5, -33); q.quadraticCurveTo(14, -37, 17, -10); q.closePath(); }); paint(c); poly([-17, -11], [-15.5, -19], [16, -17], [17, -10]); paint(COLORS[look.suitC2] === c ? '#0b0c16' : COLORS[look.suitC2], 1.8); path((q) => { q.moveTo(-32, -17); q.quadraticCurveTo(-10, -6, 12, -13); q.quadraticCurveTo(26, -15, 35, -5); q.quadraticCurveTo(12, -2, -4, -4); q.quadraticCurveTo(-24, -5, -32, -17); }); paint(c); },
    hood(c) { path((q) => { q.moveTo(20, -16); q.quadraticCurveTo(8, -40, -14, -32); q.bezierCurveTo(-36, -20, -26, 12, -21, 27); q.lineTo(2, 28); q.quadraticCurveTo(-12, 8, -6, -8); q.quadraticCurveTo(4, -19, 20, -16); }); paint(c); },
    bowler(c) { path((q) => { q.moveTo(-18, -11); q.bezierCurveTo(-18, -44, 18, -44, 18, -11); q.closePath(); }); paint(c); if (!rim) line(4, dark(c, 0.6), [-16, -14], [16, -14]); path((q) => { q.moveTo(-28, -17); q.quadraticCurveTo(0, -5, 28, -17); q.quadraticCurveTo(24, -5, 0, -5); q.quadraticCurveTo(-24, -5, -28, -17); }); paint(c); },
    beret(c) { path((q) => { q.moveTo(-19, -10); q.bezierCurveTo(-44, -18, -22, -40, 2, -34); q.bezierCurveTo(20, -32, 24, -18, 18, -11); q.closePath(); }); paint(c); if (!rim) line(4, dark(c, 0.4), [-18, -11], [17, -11]); line(3, INK, [0, -35], [1, -40]); },
    tophat(c, look) { poly([-15, -10], [-18, -48], [18, -48], [15, -10]); paint(c); poly([-15.5, -14], [-16, -22], [16, -22], [15.5, -14]); paint(COLORS[look.emblemC], 1.8); oval(0, -11, 28, 5.5); paint(c); },
    captain(c, look) { path((q) => { q.moveTo(-19, -14); q.quadraticCurveTo(-28, -30, -14, -32); q.quadraticCurveTo(4, -42, 26, -30); q.quadraticCurveTo(24, -20, 18, -14); q.closePath(); }); paint(c); box(-19, -17, 38, 8, 2); paint(dark(c, 0.5)); poly([6, -10], [19, -10], [30, -3], [10, -4]); paint(INK, 1.5); oval(9, -21, 4.4); paint(COLORS[look.emblemC], 1.6); },
    headband(c, look, t) { const w = Math.sin(t * 9) * 3; path((q) => { q.moveTo(-18, -12); q.quadraticCurveTo(-30, -18, -42, -9 + w); q.lineTo(-36, -4 + w); q.quadraticCurveTo(-28, -8, -18, -6); }); paint(c, 2.2); path((q) => { q.moveTo(-20, -14); q.quadraticCurveTo(0, -11, 18, -14); q.lineTo(19, -7); q.quadraticCurveTo(0, -4, -20, -6); q.closePath(); }); paint(c, 2.2); },
  };

  function drawHead(look, o) {
    const t = o.t || 0, hc = COLORS[look.hairC], skin = COLORS[look.skin], mc = COLORS[look.maskC], covered = COVERS[look.mask], hat = look.hat !== 'none' && look.hat !== 'headband';
    hairBack(look.hair, hc, t);
    if (look.crest !== 'none' && !hat) CRESTS[look.crest](mc);
    skull(look.jaw); paint(skin);
    if (!rim) { g.save(); skull(look.jaw); g.clip(); path((q) => { q.moveTo(-30, -30); q.lineTo(-6, -30); q.quadraticCurveTo(-10, 4, 2, 30); q.lineTo(-30, 30); }); paint(dark(skin, 0.28), 0); g.restore(); if (!covered) { oval(-10, 3, 3.6, 5); paint(dark(skin, 0.12), 1.8); line(1.7, dark(skin, 0.45), [15, 2], [17, 7.8], [20, 7]); } line(1.5, dark(skin, 0.4), [10, 21.5], [13, 21]); }
    if (look.mask !== 'full' && look.mask !== 'ninja') mouth(look.mouth, o);
    if (!covered) hairTop(look.hair, hc);
    MASKS[look.mask](mc, look, t);
    if (look.mask !== 'goggles' && look.mask !== 'visor') eyes(look, o, look.mask === 'none');
    if (look.hat !== 'none') HATS[look.hat](COLORS[look.hatC], look, t);
  }

  // ---- bodies --------------------------------------------------------------------------------------------
  // S, W, H: half the shoulders, waist and hips; arm, leg: how thick; thigh, shin, upper, fore: bone lengths
  const BUILD = {
    hero: { S: 13.2, W: 7.6, H: 7.8, arm: 1.02, leg: 1, thigh: 27.5, shin: 26, upper: 18.5, fore: 16.5, all: 0.94, head: 0.325, neck: 4.2 },
    sleek: { S: 10.6, W: 5.9, H: 8, arm: 0.76, leg: 0.88, thigh: 28.5, shin: 27, upper: 18, fore: 16, all: 0.925, head: 0.315, neck: 3 },
    brute: { S: 17, W: 10, H: 9.4, arm: 1.36, leg: 1.2, thigh: 26.5, shin: 25.5, upper: 19.5, fore: 17, all: 0.99, head: 0.32, neck: 6 },
    kid: { S: 10.4, W: 6.6, H: 6.9, arm: 0.8, leg: 0.86, thigh: 24, shin: 22.5, upper: 16, fore: 14.5, all: 0.89, head: 0.35, neck: 3.1 },
  };
  const EMBLEMS = {
    bolt() { poly([3, -9], [-6, 2], [-0.5, 2], [-3.5, 10], [6, -2], [0.8, -2], [6, -9]); },
    star() { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 3.6 : 8.5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); },
    moon() { path((q) => { q.arc(0, 0, 8, 0.6, 5.2); q.quadraticCurveTo(-5, 0, 6.600, 4.5); q.closePath(); }); },
    skull() { path((q) => { q.arc(0, -2, 7, 2.6, 0.55); q.lineTo(4, 7); q.lineTo(-4, 7); q.closePath(); q.moveTo(-0.8, -1.500); q.arc(-3, -1.500, 2.200, 0, 6.3, true); q.moveTo(5.2, -1.5); q.arc(3, -1.5, 2.2, 0, 6.3, true); }); },
    claw() { g.beginPath(); for (const x of [-5, 0, 5]) { g.moveTo(x + 3, -8); g.quadraticCurveTo(x + 1.500, 2, x - 3, 9); g.quadraticCurveTo(x - 1.5, 0, x + 0.4, -8); g.closePath(); } },
    flame() { path((q) => { q.moveTo(1, -10); q.bezierCurveTo(8, -3, 8, 8, 0, 8); q.bezierCurveTo(-8, 8, -7, 0, -4, -4); q.quadraticCurveTo(-3, 0, -1, 0); q.quadraticCurveTo(1, -4, 1, -10); }); },
    eye() { path((q) => { q.moveTo(-10, 0); q.quadraticCurveTo(0, -9, 10, 0); q.quadraticCurveTo(0, 9, -10, 0); q.moveTo(3.4, 0); q.arc(0, 0, 3.4, 0, 6.3, true); }); },
    diamond() { poly([0, -10], [7, 0], [0, 10], [-7, 0]); },
  };
  function emblem(look, s) {
    if (look.emblem === 'none' || rim) return;
    const c = COLORS[look.emblemC];
    at(3.5, -19.5, 0, () => {
      if (look.emblem === 'number') { g.fillStyle = c; g.font = '800 15px Rubik, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(look.num), 0, 1); return; }
      EMBLEMS[look.emblem](); g.fillStyle = c; g.fill('nonzero');
    }, s);
  }

  function torso(look, B) {
    const { S, W, H } = B, c = COLORS[look.suitC], c2 = COLORS[look.suitC2], h = 32, k = look.suit;
    const shape = () => path((q) => {
      q.moveTo(-B.neck, -h - 5); q.quadraticCurveTo(-S * 0.55, -h - 2.5, -S * 0.86, -h - 0.5); q.quadraticCurveTo(-S * 1.04, -h + 3, -S * 0.92, -h + 9);
      q.quadraticCurveTo(-S * 0.8, -h * 0.42, -W, -8); q.lineTo(-W - 0.2, -2.5); q.quadraticCurveTo(0, -1, W + 0.5, -2.5); q.lineTo(W + 0.4, -8); q.quadraticCurveTo(S * 0.98, -h * 0.45, S * 0.96, -h + 9); q.quadraticCurveTo(S * 1.04, -h + 3, S * 0.88, -h - 0.5); q.quadraticCurveTo(S * 0.6, -h - 2.5, B.neck + 1.5, -h - 5); q.closePath();
    });
    shape(); paint(c);
    if (rim) return;
    g.save(); shape(); g.clip();
    if (k === 'yoke') { poly([-40, -50], [40, -50], [40, -22], [4, -13], [-40, -22]); paint(c2, 0); }
    if (k === 'panels') { poly([-40, -50], [-S * 0.72, -50], [-W * 0.45, 4], [-40, 4]); paint(c2, 0); poly([40, -50], [S * 0.8, -50], [W * 0.72, 4], [40, 4]); paint(c2, 0); }
    if (k === 'split') { poly([3, -50], [40, -50], [40, 4], [3, 4]); paint(c2, 0); }
    if (k === 'armor') { path((q) => { q.moveTo(3, -30); q.lineTo(S - 1, -29); q.lineTo(S * 0.75, -17); q.lineTo(3, -14); q.closePath(); }); paint(c2, 1.4); path((q) => { q.moveTo(1, -30); q.lineTo(-S + 1, -29); q.lineTo(-S * 0.75, -17); q.lineTo(1, -14); q.closePath(); }); paint(dark(c2, 0.2), 1.4); for (const y of [-10.5, -5.5]) { box(-W * 0.7, y, W * 0.75, 4, 1); paint(dark(c2, 0.2), 1); box(W * 0.2, y, W * 0.7, 4, 1); paint(c2, 1); } }
    if (k === 'tuxedo') { poly([-2, -40], [11, -40], [5, -6]); paint('#f1ece0', 1.2); line(1.8, INK, [-3, -36], [5, -7]); line(1.8, INK, [12, -36], [5, -7]); }
    if (k === 'coat') { poly([-1, -40], [10, -40], [5, -14]); paint(c2, 1.2); line(1.8, INK, [5, -14], [4, 4]); poly([-3, -36], [5, -14], [-6, -22]); paint(dark(c, 0.2), 1.5); poly([12, -36], [5, -14], [13, -22]); paint(light(c, 0.12), 1.5); }
    if (k === 'zip') { line(2.6, c2, [4, -40], [4, 4]); line(1.2, INK, [4, -26], [4, 4]); oval(4, -26, 2); paint('#f1ece0', 1); }
    if (k === 'vest') { path((q) => { q.moveTo(-S * 0.62, -40); q.lineTo(-S * 0.7, -26); q.lineTo(-W - 2, -4); q.lineTo(W + 2, -4); q.lineTo(S * 0.75, -26); q.lineTo(S * 0.62, -40); q.lineTo(S * 0.3, -40); q.quadraticCurveTo(3, -24, -S * 0.3, -40); q.closePath(); }); paint(c2, 1.6); for (const x of [-W * 0.8, W * 0.15]) { box(x, -11, W * 0.65, 6, 1); paint(dark(c2, 0.25), 1.2); } }
    // the side away from the light
    path((q) => { q.moveTo(-40, -50); q.lineTo(-S * 0.42, -50); q.quadraticCurveTo(-S * 0.5, -18, -W * 0.3, 4); q.lineTo(-40, 4); }); g.fillStyle = '#05061285'; g.fill();
    if (k === 'classic' || k === 'plain') { path((q) => { q.moveTo(-S * 0.5, -15); q.quadraticCurveTo(-1, -11, 3, -15); q.quadraticCurveTo(8, -11, S * 0.72, -16); }); pen(1.8, dark(c, 0.45)); line(1.6, dark(c, 0.35), [3, -15], [3, -6]); line(1.4, dark(c, 0.35), [-W * 0.35, -10.5], [W * 0.8, -10.5]); }
    g.restore();
    if (k === 'tuxedo') { poly([-1, -35], [4.5, -32], [10, -35], [10, -29], [4.5, -31.500], [-1, -29]); paint(COLORS[look.emblemC], 1.4); }
    shape(); paint(null, LW);
    emblem(look, look.build === 'brute' ? 1.05 : look.build === 'hero' ? 0.85 : 0.68);
  }
  function hips(look, B) {
    const { W, H } = B, c = look.suit === 'classic' ? COLORS[look.suitC2] : COLORS[look.legs];
    path((q) => { q.moveTo(-W, -4); q.lineTo(W + 0.3, -4); q.lineTo(H + 0.8, 3); q.quadraticCurveTo(5, 5, 3.5, 10); q.lineTo(-1, 10); q.quadraticCurveTo(-3, 6, -H - 0.8, 4); q.closePath(); }); paint(c, look.suit === 'classic' ? 2 : 0);
    if (!rim) { path((q) => { q.moveTo(-W, -4); q.lineTo(-W * 0.35, -4); q.quadraticCurveTo(-2, 4, -1, 10); q.quadraticCurveTo(-3, 6, -H - 0.8, 4); q.closePath(); }); g.fillStyle = '#05061266'; g.fill(); }
  }
  function belt(look, B, o) {
    const W = B.W + 0.6, c = COLORS[look.emblemC], v = Math.min(1, o.v || 0), f = Math.sin((o.t || 0) * 11) * 2;
    if (look.belt === 'none') return;
    if (look.belt === 'sash') { path((q) => { q.moveTo(-W, -4); q.quadraticCurveTo(-W - 14, -2 + f, -W - 15 - v * 8, 13 - v * 10 + f); q.lineTo(-W - 7 - v * 6, 15 - v * 9 + f); q.quadraticCurveTo(-W - 6, 5, -W + 3, 0); }); paint(dark(c, 0.2), 1.8); }
    box(-W, -5, W * 2, 4, 1); paint(look.belt === 'buckle' ? '#2a2018' : c, 1.8);
    if (rim) return;
    if (look.belt === 'utility') { for (const x of [-W + 1, -W * 0.3, W * 0.62]) { box(x, -5.4, W * 0.3, 5.4, 0.8); paint(dark(c, 0.18), 1.2); } box(2, -5.4, 4.4, 4.8, 0.8); paint(light(c, 0.4), 1.2); }
    if (look.belt === 'buckle') { oval(3.4, -3, 3.2, 2.7); paint(c, 1.5); }
  }

  function back(look, o, B, q) {
    const S = B.S, c = COLORS[look.backC], t = o.t || 0, v = Math.min(1.15, Math.max(q.wind || 0, o.v || 0)), flap = Math.sin(t * (5 + v * 12)), flop = Math.sin(t * (5 + v * 12) + 1.5), H = (B.thigh + B.shin) * 0.86;
    const k = Math.min(1, v), to = (a, b) => lerp(a, b, k);
    const cape = (inner, ragged) => {
      const a = to([-S - 10, H - 4], [-S - 47, -24 + flap * 6]), m = to([-2 + flop, H], [-S - 52, -8 + flop * 6]), b = to([S - 1, H - 3], [-S - 41, 9 + flap * 6]);
      path((p) => {
        p.moveTo(S * 0.75, -32); p.lineTo(-S * 0.8, -33);
        p.quadraticCurveTo(-S - 10, -26 + (1 - k) * 12, a[0], a[1]);
        const pts = ragged ? [a, lerp(a, m, 0.5), m, lerp(m, b, 0.5), b] : [a, m, b];
        for (let i = 1; i < pts.length; i++) { const h = lerp(pts[i - 1], pts[i], 0.5), up = ragged ? 7 : 3; p.quadraticCurveTo(h[0] + up * k, h[1] - up * (1 - k), pts[i][0], pts[i][1]); }
        p.quadraticCurveTo(k > 0.4 ? -S + 2 : S, 0, S * 0.75, -20); p.closePath();
      });
      paint(c);
      if (!rim) for (const e of [lerp(a, m, 0.55), lerp(m, b, 0.45)]) { path((p) => { p.moveTo(-S * 0.5, -24); p.quadraticCurveTo(lerp([-S, -16], e, 0.4)[0], lerp([-S, -20], e, 0.4)[1], lerp([-S * 0.5, -24], e, 0.88)[0], lerp([-S * 0.5, -24], e, 0.88)[1]); }); pen(2.2, dark(c, 0.4)); }
    };
    switch (look.back) {
      case 'cape': cape(); break;
      case 'ragged': cape(0, true); break;
      case 'halfcape': { const a = to([-S - 9, 6], [-S - 30, -22 + flap * 5]), b = to([S * 0.2, 9], [-S - 25, -3 + flop * 5]); path((p) => { p.moveTo(S * 0.5, -32); p.lineTo(-S * 0.8, -33); p.quadraticCurveTo(-S - 8, -20, a[0], a[1]); p.lineTo(b[0], b[1]); p.quadraticCurveTo(-S * 0.2, -10, S * 0.5, -22); p.closePath(); }); paint(c); break; }
      case 'scarf': { const l = 16 + k * 24; for (const [d, z] of [[7, 0.25], [0, 0]]) { path((p) => { p.moveTo(-1, -33); p.quadraticCurveTo(-S - l * 0.4, -38 + flap * 4 + (1 - k) * 12, -S - l, -26 + d + flop * 5 + (1 - k) * 26); p.lineTo(-S - l + 4, -18 + d + flop * 5 + (1 - k) * 27); p.quadraticCurveTo(-S - l * 0.3, -27 + flap * 4 + (1 - k) * 14, 0, -25); p.closePath(); }); paint(dark(c, z)); } break; }
      case 'glider': for (const z of [0.3, 0]) at(-S * 0.5, -27, 0.75 - k * 0.55 + flap * 0.08 + z * 0.8, () => { path((p) => { p.moveTo(2, -3); p.lineTo(-22, -22); p.lineTo(-52, -13); p.quadraticCurveTo(-42, -7, -41, 2); p.quadraticCurveTo(-32, -4, -27, 7); p.quadraticCurveTo(-18, 0, -12, 11); p.lineTo(2, 8); p.closePath(); }); paint(dark(c, z)); if (!rim) { line(1.8, dark(c), [0, 0], [-22, -20], [-41, 0]); line(1.8, dark(c), [-22, -20], [-27, 5]); } }); break;
      case 'jetpack': box(-S - 11, -33, 13, 26, 5); paint(c); poly([-S - 10, -7], [-S, -7], [-S + 2, 0], [-S - 12, 0]); paint('#5f6680'); if (v > 0.3 && !rim) { const f = 11 + Math.abs(flap) * 10; poly([-S - 9, 1], [-S - 1, 1], [-S - 5, 1 + f]); paint('#ff7a2b', 0); poly([-S - 7, 1], [-S - 3, 1], [-S - 5, 1 + f * 0.6]); paint('#fff3b0', 0); } break;
      case 'swords': for (const d of [0, 1]) at(-2, -16, d ? 0.75 : -0.75, () => { box(-2.4, -13, 4.8, 36, 2); paint(dark(c, 0.15), 2); box(-6, -16, 12, 3.5, 1.5); paint('#f2b630', 1.6); box(-2.2, -32, 4.4, 17, 2); paint(c, 2); }); break;
      case 'tail': { const d = () => path((p) => { p.moveTo(-B.W, 1); p.bezierCurveTo(-B.W - 22, 12, -B.W - 20, -14 + flap * 5, -B.W - 36, -22 + flop * 7); }); d(); pen(9.5, INK); d(); pen(5, c); break; }
    }
  }
  function collar(look, B) { // what the cape or scarf does in front
    const S = B.S, c = COLORS[look.backC];
    if (look.back === 'cape' || look.back === 'ragged' || look.back === 'halfcape') { path((p) => { p.moveTo(-S - 0.5, -25); p.quadraticCurveTo(-S * 0.8, -35, -5, -36.5); p.lineTo(10, -36); p.quadraticCurveTo(S * 0.9, -34, S + 0.5, -25); p.quadraticCurveTo(S * 0.7, -31, 5, -28); p.quadraticCurveTo(-S * 0.7, -30, -S - 0.5, -25); }); paint(c, 2.2); if (!rim) { oval(5, -30.5, 2.6); paint(COLORS[look.emblemC], 1.4); } }
    if (look.back === 'scarf') { path((p) => { p.moveTo(-8, -36); p.quadraticCurveTo(4, -30, 12, -36); p.lineTo(12, -28); p.quadraticCurveTo(3, -23, -9, -28); p.closePath(); }); paint(c, 2.2); }
  }

  function figure(look, pose, o) {
    const q = poseOf(pose, o), B = BUILD[look.build], arch = 4.4;
    LK = 0.56; RW = 3.6;
    const legs = q.legs.map(([a, k], i) => bones((i ? -1 : 1) * B.H * 0.36, 2, B.thigh, B.shin, a, k));
    const foot = (p) => -Math.atan2(p[2][0] - p[1][0], p[2][1] - p[1][1]) * 0.8;
    // whatever is lowest, a heel, a toe or the seat of the pants, is what's on the ground
    let low = 9.5;
    for (const p of legs) { const r = foot(p); for (const x of [-4, 10]) low = Math.max(low, p[2][1] + x * Math.sin(r) + arch * Math.cos(r)); }
    g.save();
    g.scale(B.all, B.all);
    if (q.turn !== undefined) g.scale(Math.abs(q.turn) < 0.15 ? 0.15 : q.turn, 1);
    if (q.roll) { g.translate(0, -44 - q.y); g.rotate(q.roll); g.translate(0, 44 + q.y); }
    g.translate(0, -low - q.y);
    const suit = COLORS[look.suitC], lc = COLORS[look.legs], gc = COLORS[look.gloves];
    const drawLeg = (i) => {
      const p = legs[i], c = i ? dark(lc) : lc, b = i ? dark(gc) : gc;
      const shoe = () => path((k) => { k.moveTo(-3, -4); k.quadraticCurveTo(-4.6, 0, -4.4, arch); k.lineTo(10.6, arch); k.quadraticCurveTo(11.4, 1.6, 7.6, 0.6); k.quadraticCurveTo(3.6, -0.6, 2.9, -4); k.closePath(); });
      at(p[2][0], p[2][1], foot(p), () => { shoe(); paint(b, LW); });
      limb(p, THIGH, SHIN, B.leg, c, b, 0.36);
      if (!rim) at(p[2][0], p[2][1], foot(p), () => { box(-2.4 * B.leg, -5, 4.9 * B.leg, 6, 2); g.fillStyle = b; g.fill(); line(1.8, INK, [-4.2, arch - 1], [10.4, arch - 1]); });
    };
    const up = (i) => Math.abs(q.arms[i][0]) > 2.2; // a raised arm reaches past the head, behind it
    const sleeve = look.suit === 'yoke' ? COLORS[look.suitC2] : suit;
    const open = pose.startsWith('dance') || pose === 'stand'; // chest to us, or running past
    const drawArm = (i) => {
      const [a, k, world] = q.arms[i];
      const x = open ? (i ? -1 : 1) * (B.S * (i || pose !== 'stand' ? 0.98 : 1.08) - 1.5 * B.arm) : (i ? -0.55 : 0.32) * B.S;
      const p = bones(x, -28.5, B.upper, B.fore, world ? a + q.body : a, k), c = i ? dark(sleeve) : sleeve, b = i ? dark(gc) : gc, r = Math.atan2(p[2][0] - p[1][0], p[2][1] - p[1][1]);
      const m = 0.6 + B.arm * 0.4;
      at(p[2][0], p[2][1], -r, () => {
        path((h) => { h.moveTo(-2.4, -1.5); h.quadraticCurveTo(-3.6, 1.5, -3, 5); h.quadraticCurveTo(-2.4, 7.2, 0.4, 7); h.quadraticCurveTo(3.4, 6.8, 3.5, 3.4); h.quadraticCurveTo(3.6, 0.6, 2.4, -1.5); h.closePath(); }); paint(b, LW);
        if (!rim) line(1.5, dark(b, 0.55), [3, 1.6], [0.2, 3.4], [0.9, 5.2]);
        if (!i && !rim) { const z = g.getTransform(); api.hand = [z.a * 0.5 + z.c * 3.5 + z.e, z.b * 0.5 + z.d * 3.5 + z.f]; }
      }, m);
      limb(p, UPPER, FORE, B.arm, c, b, 0.42);
    };
    // the body leans from the hips; legs don't
    const lean = (f) => { g.save(); g.rotate(q.body); f(); g.restore(); };
    const tails = () => { if (look.suit !== 'coat') return; const k = Math.min(1, o.v || 0), f = Math.sin((o.t || 0) * 10) * 3, W = B.H; path((p) => { p.moveTo(-W, -5); p.quadraticCurveTo(-W - 4 - k * 14, 14, -W - 5 - k * 26, 33 - k * 14 + f); p.lineTo(3 - k * 12, 35 - k * 9); p.lineTo(W, -5); p.closePath(); }); paint(dark(suit, 0.3)); };
    // (in a slide the cape still streams back along the ground, not down through it)
    lean(() => { if (pose === 'slide' && ['cape', 'ragged', 'halfcape', 'scarf'].includes(look.back)) { g.translate(0, -30); g.rotate(0.12 - q.body); g.translate(0, 30); } back(look, o, B, q); });
    lean(() => drawArm(1));
    tails();
    drawLeg(1);
    if (pose !== 'slide' && pose !== 'butt') drawLeg(0);
    lean(() => {
      hips(look, B);
      if (up(0)) drawArm(0);
      const n = B.neck, skin = COVERS[look.mask] && look.mask !== 'goggles' ? COLORS[look.maskC] : COLORS[look.skin];
      path((k) => { k.moveTo(-n - 0.6, -34); k.quadraticCurveTo(-n + 0.4, -38, -n + 0.2, -44); k.lineTo(n + 0.8, -42); k.quadraticCurveTo(n + 0.6, -37, n + 1.8, -34); k.closePath(); }); paint(dark(skin, 0.32), 2.2);
      torso(look, B); belt(look, B, o); collar(look, B);
      const old = [LK, RW]; LK = 0.45 / B.head; RW = 3.6 / B.head;
      at(1, -39.2 - 25.5 * B.head, -q.body * 0.8 + q.head, () => drawHead(look, { t: o.t, dizzy: q.dizzy, yell: pose === 'fall' && (o.v || 0) > 0.9 }), B.head);
      [LK, RW] = old;
    });
    if (pose === 'slide' || pose === 'butt') drawLeg(0);
    if (!up(0)) lean(() => drawArm(0));
    g.restore();
    LK = 1; RW = 5.5;
  }
  function draw(ctx, look, pose, o = {}) {
    g = ctx;
    g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
    if (o.rim) { rim = o.rim; figure(look, pose, o); rim = null; }
    if (o.flat) { rim = o.flat; } // a plain shadow of the runner
    figure(look, pose, o);
    rim = null; g.restore();
  }

  function head(ctx, look, o = {}) {
    g = ctx; g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
    if (o.rim) { rim = o.rim; drawHead(look, o); rim = null; }
    drawHead(look, o); g.restore();
  }

  const api = { PARTS, TINTS, COLORS, DEFAULT, INK, clean, random, draw, head, mix, dark, light, hand: [0, 0] };
  root.LOOK = api;
})(typeof window !== 'undefined' ? window : globalThis);
