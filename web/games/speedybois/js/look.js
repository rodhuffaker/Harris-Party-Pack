// Speedy Bois — the runners themselves: every part a player can pick, and how it's drawn.
// The big screen and the phones both use this, so a runner looks the same everywhere.
//   LOOK.clean(look)   a look with only things we know in it (phones send these)
//   LOOK.random()      a new face in the crowd
//   LOOK.draw(g, look, pose, o)   the feet at 0, 0, looking right, about 100 units tall
//     o: { t (seconds), run (radians of stride), v (speed 0..1+), hook: angle of the rope }
(function (root) {
  'use strict';
  const INK = '#1d1530';
  const COLORS = ['#ffe0c2', '#f3bd8e', '#c98553', '#8d5634', '#57341f', '#fff8ec', '#b9c0cf', '#4a4b5e', '#ff4f42', '#ff8a2b', '#ffd23c', '#9bdc3c', '#25b56a', '#28c7c0', '#3b8bff', '#4a45d6', '#a050e8', '#ff77b7'];
  // each part: its choices, in the order they're shown. Names are for screen readers.
  const PARTS = {
    head: ['person', 'cat', 'dog', 'bunny', 'bear', 'frog', 'duck', 'shark', 'robot', 'alien', 'pizza', 'cactus'],
    eyes: ['dots', 'big', 'happy', 'sleepy', 'angry', 'lashes', 'wild', 'one'],
    mouth: ['smile', 'grin', 'tongue', 'ooh', 'flat', 'fangs', 'smirk', 'grrr'],
    face: ['none', 'shades', 'glasses', 'mustache', 'beard', 'mask', 'freckles', 'patch', 'nose', 'blush'],
    hair: ['none', 'short', 'spiky', 'mohawk', 'long', 'afro', 'bun', 'pigtails', 'swoop', 'mullet'],
    hat: ['none', 'cap', 'beanie', 'cowboy', 'crown', 'headband', 'cone', 'wizard', 'viking', 'propeller', 'chef', 'bucket', 'tophat', 'halo'],
    top: ['tee', 'stripes', 'number', 'hoodie', 'overalls', 'suit', 'star', 'dots', 'bones', 'tank'],
    back: ['none', 'cape', 'backpack', 'wings', 'jetpack', 'shell', 'tail', 'balloon'],
    trail: ['dust', 'fire', 'rainbow', 'hearts', 'bubbles', 'stars', 'music', 'leaves'],
    dance: ['jump', 'floss', 'spin', 'flex', 'worm', 'wave'],
    build: ['regular', 'tall', 'round', 'tiny'],
  };
  const TINTS = { skin: 1, hairC: 4, hatC: 8, topC: 14, topC2: 5, pants: 15, shoes: 8, backC: 8 };
  const DEFAULT = { head: 'person', eyes: 'big', mouth: 'smile', face: 'none', hair: 'short', hat: 'none', top: 'tee', back: 'none', trail: 'dust', dance: 'jump', build: 'regular', num: 7, ...TINTS };

  function clean(l) {
    const out = {}, src = l && typeof l === 'object' ? l : {};
    for (const k in PARTS) out[k] = PARTS[k].includes(src[k]) ? src[k] : DEFAULT[k];
    for (const k in TINTS) out[k] = Number.isInteger(src[k]) && src[k] >= 0 && src[k] < COLORS.length ? src[k] : DEFAULT[k];
    out.num = Number.isInteger(src.num) && src.num >= 0 && src.num <= 99 ? src.num : DEFAULT.num;
    return out;
  }
  function random(rand = Math.random) {
    const any = (a) => a[Math.floor(rand() * a.length)], out = {};
    for (const k in PARTS) out[k] = any(PARTS[k]);
    for (const k in TINTS) out[k] = Math.floor(rand() * COLORS.length);
    if (out.head === 'person') out.skin = Math.floor(rand() * 5);
    if (rand() < 0.5) out.face = 'none';
    if (rand() < 0.4) out.back = 'none';
    if (out.topC === out.topC2) out.topC2 = (out.topC + 5) % COLORS.length;
    out.build = rand() < 0.5 ? 'regular' : out.build;
    out.num = Math.floor(rand() * 100);
    return out;
  }

  const mix = (hex, to, k) => { const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16); return `rgb(${[16, 8, 0].map((s) => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k)).join(',')})`; };
  const dark = (c, k = 0.22) => mix(c, '#1d1530', k), light = (c, k = 0.4) => mix(c, '#ffffff', k);

  // ---- small drawing helpers ----------------------------------------------------------------
  let g = null;
  const LW = 3.4;
  function paint(fill, w = LW) { if (fill) { g.fillStyle = fill; g.fill(); } if (w) { g.strokeStyle = INK; g.lineWidth = w; g.stroke(); } }
  const oval = (x, y, a, b = a, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); };
  const poly = (...p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
  const path = (d) => { g.beginPath(); d(g); };
  const box = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  const line = (w, c, ...p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
  const at = (x, y, r, f, s = 1) => { g.save(); g.translate(x, y); g.rotate(r); if (s !== 1) g.scale(s, s); f(); g.restore(); };

  // two bones from (x, y): a is the first one's angle (0 hangs down, + is forward), b bends the second
  function bones(x, y, l1, l2, a, b) {
    const x1 = x + Math.sin(a) * l1, y1 = y + Math.cos(a) * l1;
    return [[x, y], [x1, y1], [x1 + Math.sin(a + b) * l2, y1 + Math.cos(a + b) * l2]];
  }
  function limb(p, w, c) { line(w + LW * 1.9, INK, ...p); line(w, c, ...p); }

  // ---- poses ------------------------------------------------------------------------------------
  // body: lean; y: lift; legs / arms: [near, far] each [first angle, bend]; head: tilt
  function poseOf(name, o) {
    const t = o.t || 0, p = o.run || 0, s = Math.sin, c = Math.cos;
    switch (name) {
      case 'run': {
        const k = Math.min(1, 0.45 + (o.v || 0) * 0.6);
        const leg = (q) => [s(q) * 1.05 * k + 0.1, -(0.25 + Math.max(0, c(q)) * 1.7 * k)];
        const arm = (q) => [s(q) * 1.2 * k - 0.1, 1.25];
        return { body: 0.16 + 0.2 * k, y: Math.abs(c(p)) * 5 * k, legs: [leg(p), leg(p + Math.PI)], arms: [arm(p + Math.PI), arm(p)], head: -0.12 };
      }
      case 'jump': return { body: 0.12, y: 0, legs: [[1.05, -1.5], [-0.35, -0.7]], arms: [[2.3, 0.5], [-0.9, 0.7]], head: -0.15 };
      case 'fall': return { body: 0.04, y: 0, legs: [[0.65 + s(t * 16) * 0.2, -0.9], [-0.45 - s(t * 16) * 0.2, -0.6]], arms: [[2.5 + s(t * 22) * 0.35, 0.3], [-2.5 - s(t * 22 + 1) * 0.35, -0.3]], head: 0.12 };
      case 'slide': return { body: -1.12, y: -13, legs: [[0.42, 0.05], [0.75, -0.75]], arms: [[-0.55, 0.2], [2.5, 0.5]], head: 0.75 };
      case 'tuck': return { body: 0.5, y: -8, legs: [[1.7, -2.3], [1.5, -2.2]], arms: [[1.1, 1.2], [0.9, 1.3]], head: 0.25 };
      case 'swing': { const a = o.hook === undefined ? 0.7 : o.hook; return { body: a * 0.55, y: 0, legs: [[-0.55 - s(t * 7) * 0.12, -0.5], [-0.15 - s(t * 7) * 0.12, -0.9]], arms: [[Math.PI - 0.0, 0, a], [-0.6, 0.6]], head: 0 }; }
      case 'wall': return { body: -0.12, y: 0, legs: [[1.15, -1.5], [0.75, -0.6]], arms: [[2.2, 0.2], [1.5, 0.3]], head: -0.25 };
      case 'butt': return { body: -0.22 + s(t * 9) * 0.06, y: -17, legs: [[1.35, 0.15], [1.6, -0.1]], arms: [[-0.7, 0.2], [0.7, 1.4]], head: 0.15 + s(t * 9) * 0.16, dizzy: true };
      case 'cart': return { body: 0.15, y: 9, legs: [[1.3, -1.3], [1.1, -1.4]], arms: [[1.9, 0.4], [2.6 + s(t * 14) * 0.4, 0.3]], head: -0.1 };
      case 'ice': return { body: 0.1, y: 0, legs: [[0.6, -0.7], [-0.5, -0.5]], arms: [[1.9, 0.6], [-1.2, 0.5]], head: 0.1 };
      // ---- winning
      case 'cheer': case 'dance:jump': { const u = Math.abs(s(t * 6)); return { body: 0, y: u * 20, legs: [[0.35 * u, -0.5 * (1 - u)], [-0.35 * u, -0.3 * (1 - u)]], arms: [[2.7, 0.3 * s(t * 12)], [-2.7, -0.3 * s(t * 12)]], head: s(t * 6) * 0.12 }; }
      case 'dance:floss': { const u = s(t * 8); return { body: -u * 0.18, y: 0, sway: u * 5, legs: [[0.15 + u * 0.16, -0.12], [-0.15 + u * 0.16, -0.12]], arms: [[u * 0.95, 0.1], [u * 0.95 - 0.25, 0.1]], head: u * 0.15 }; }
      case 'dance:spin': return { body: 0.1, y: Math.abs(s(t * 5)) * 7, legs: [[0.3, -0.3], [0.7, -1.7]], arms: [[1.6, 0.2], [-1.6, -0.2]], head: 0, turn: c(t * 9) };
      case 'dance:flex': { const u = (s(t * 5) + 1) / 2; return { body: s(t * 2.5) * 0.08, y: 0, legs: [[0.3, -0.2], [-0.3, 0]], arms: [[1.7, 1.2 + u * 0.8], [-1.7, -1.2 - u * 0.8]], head: s(t * 2.5) * 0.15 }; }
      case 'dance:worm': { const u = s(t * 7); return { body: 1.45 + u * 0.22, y: -14 + Math.abs(u) * 8, legs: [[0.1 - u * 0.5, -0.3], [0.2 - u * 0.5, -0.5]], arms: [[1.3 + u * 0.5, 0.2], [1.1 + u * 0.5, 0.2]], head: -0.9 - u * 0.2 }; }
      case 'dance:wave': return { body: 0, y: 0, legs: [[0.14, 0], [-0.14, 0]], arms: [[2.6 + s(t * 10) * 0.35, 0.3 + s(t * 10) * 0.4], [-0.35, 0.3]], head: s(t * 5) * 0.12 };
      default: return { body: 0.02, y: s(t * 3) * 0.8, legs: [[0.16, -0.06], [-0.14, -0.04]], arms: [[0.2 + s(t * 3) * 0.05, 0.35], [-0.2, 0.3]], head: s(t * 1.6) * 0.04 };
    }
  }

  // ---- heads: the middle of the head is 0, 0 and it's about 24 across each way ------------------------
  const HEADS = {
    person(c) { oval(-3, 3, 5, 6); paint(c); oval(0, 0, 22, 21); paint(c); oval(-8, 4, 4.5, 5.5); paint(c, 2.6); },
    cat(c) { poly([-19, -8], [-19, -33], [-3, -18]); paint(c); poly([3, -18], [16, -33], [20, -8]); paint(c); poly([-15.5, -15], [-15.500, -26], [-8, -19]); paint('#ff9fb8', 0); poly([8, -19], [14.5, -26], [16, -15]); paint('#ff9fb8', 0); oval(0, 0, 24, 20); paint(c); for (const y of [4, 8]) { line(2, INK, [19, y], [33, y - 3 + (y - 4)]); line(2, INK, [-2, y + 2], [-15, y + (y - 4)]); } poly([9, 2], [15, 2], [12, 5.5]); paint('#ff7f9f', 1.6); },
    dog(c) { oval(0, 0, 22, 20); paint(c); oval(15, 7, 13, 9.500); paint(light(c, 0.45)); oval(25, 2, 5, 4); paint(INK, 0); path((q) => { q.moveTo(-10, -16); q.bezierCurveTo(-32, -18, -31, 12, -22, 17); q.bezierCurveTo(-13, 18, -11, 2, -8, -7); q.closePath(); }); paint(dark(c, 0.35)); },
    bunny(c) { at(-10, -17, -0.28, () => { oval(0, -17, 7, 20); paint(c); oval(0, -15, 3, 13); paint('#ffb3c9', 0); }); at(6, -18, 0.12, () => { oval(0, -17, 7, 20); paint(c); oval(0, -15, 3, 13); paint('#ffb3c9', 0); }); oval(0, 0, 22, 20); paint(c); oval(13, 4, 3.6, 2.6); paint('#ff7f9f', 1.6); },
    bear(c) { oval(-16, -16, 8.5); paint(c); oval(14, -17, 8.5); paint(c); oval(14, -17, 4); paint(light(c), 0); oval(0, 0, 24, 21); paint(c); oval(12, 7, 11.500, 8.5); paint(light(c, 0.5), 2.4); oval(15, 2, 5, 3.4); paint(INK, 0); },
    frog(c) { oval(-7, -17, 9.5); paint(c); oval(12, -17, 9.5); paint(c); oval(1, 2, 25, 17.5); paint(c); oval(4, 11, 17, 6); paint(light(c, 0.5), 0); },
    duck(c) { path((q) => { q.moveTo(-6, -19); q.quadraticCurveTo(-14, -31, -3, -30); q.quadraticCurveTo(-3, -24, 2, -20); }); paint(c); oval(0, 0, 21, 21); paint(c); path((q) => { q.moveTo(12, 1); q.quadraticCurveTo(24, -4, 35, 5); q.quadraticCurveTo(26, 9, 34, 12); q.quadraticCurveTo(20, 17, 11, 11); q.closePath(); }); paint('#ff9a2b'); line(2.2, INK, [14, 7], [28, 7.5]); },
    shark(c) { poly([-10, -14], [-9, -36], [8, -17]); paint(c); path((q) => { q.moveTo(-23, 6); q.bezierCurveTo(-22, -26, 14, -26, 33, -4); q.bezierCurveTo(24, 20, -18, 28, -23, 6); }); paint(c); path((q) => { q.moveTo(-14, 13); q.bezierCurveTo(-4, 6, 16, 4, 29, 1); q.bezierCurveTo(20, 18, -4, 22, -14, 13); }); paint('#fff', 0); line(2, INK, [-14, -2], [-12, 5]); line(2, INK, [-9, -3], [-7, 4]); },
    robot(c) { line(3, INK, [0, -18], [0, -31]); oval(0, -32, 4.6); paint('#ff4f42'); box(-26, -7, 7, 13, 2); paint(dark(c)); box(-21, -20, 43, 39, 7); paint(c); box(-6, -13, 26, 16, 5); paint('#20304a', 2.6); for (const x of [-15, -10]) line(2.4, dark(c, 0.45), [x, 8], [x, 14]); },
    alien(c) { for (const [x, a] of [[-8, -0.35], [9, 0.3]]) at(x, -17, a, () => { line(5.5, INK, [0, 0], [0, -13]); line(2.6, c, [0, 0], [0, -13]); oval(0, -16, 4.8); paint(light(c)); }); path((q) => { q.moveTo(-25, -6); q.bezierCurveTo(-25, -30, 27, -30, 27, -6); q.bezierCurveTo(27, 8, 12, 21, 4, 21); q.bezierCurveTo(-8, 21, -25, 8, -25, -6); }); paint(c); },
    pizza(c) { poly([-27, -17], [27, -17], [2, 27]); g.lineJoin = 'round'; paint('#ffc94d'); for (const [x, y, r] of [[-11, -6, 4.500], [-1, 14, 3.500], [21, -11, 3]]) { oval(x, y, r); paint('#e2432f', 2); } box(-31, -26, 62, 12, 6); paint(c); },
    cactus(c) { path((q) => { q.moveTo(-20, 2); q.lineTo(-29, 2); q.quadraticCurveTo(-33, 2, -33, -10); }); g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 14; g.stroke(); g.strokeStyle = c; g.lineWidth = 8; g.stroke(); box(-20, -26, 41, 48, 19); paint(c); for (const x of [-11, -3, 15]) line(1.8, dark(c, 0.35), [x, -17], [x, 15]); at(3, -26, 0, () => { for (let i = 0; i < 5; i++) { oval(Math.cos(i * 1.257) * 5, Math.sin(i * 1.257) * 5, 4.4); paint('#ff77b7', 2); } oval(0, 0, 3.4); paint('#ffd23c', 1.5); }); },
  };
  // where the eyes and mouth go: x of the two eyes, their y, mouth x, y; top: where a hat sits
  const SPOT = {
    person: [3, 14, -3, 10, 10, -15], cat: [3, 15, -4, 12, 10, -15], dog: [-1, 11, -6, 15, 12, -15], bunny: [3, 15, -4, 12, 11, -15], bear: [2, 14, -6, 13, 11.500, -16],
    frog: [-6, 13, -17, 8, 7, -22], duck: [2, 13, -6, null, 0, -16], shark: [8, 17, -8, 14, 9, -17], robot: [2, 13, -5, 7, 11, -18], alien: [2, 15, -5, 8, 12, -20], pizza: [-3, 10, -6, 4, 6, -20], cactus: [2, 13, -6, 7, 8, -20],
  };

  function eyes(kind, look, s, o) {
    const [x1, x2, y] = s, white = look.head === 'robot' ? '#8ff5ff' : '#fff';
    const shut = o.dizzy ? 'x' : kind;
    if (shut === 'x') { for (const x of [x1, x2]) { line(2.8, INK, [x - 3.4, y - 3.4], [x + 3.4, y + 3.4]); line(2.8, INK, [x + 3.4, y - 3.4], [x - 3.4, y + 3.4]); } return; }
    const ball = (x, a, b, p, px = 1.6, py = 0) => { oval(x, y, a, b); paint(white, 2.4); oval(x + px, y + py, p, p * 1.15); paint(INK, 0); oval(x + px + p * 0.35, y + py - p * 0.45, p * 0.34); paint('#fff', 0); };
    const dot = look.head === 'robot' ? white : INK;
    switch (kind) {
      case 'dots': for (const x of [x1, x2]) { oval(x, y, 3, 4.2); paint(dot, 0); } break;
      case 'big': ball(x1, 5.6, 7, 3.2); ball(x2, 5.6, 7, 3.2); break;
      case 'happy': for (const x of [x1, x2]) { g.beginPath(); g.arc(x, y + 2, 4.4, Math.PI * 1.08, Math.PI * 1.92); g.strokeStyle = dot; g.lineWidth = 3; g.stroke(); } break;
      case 'sleepy': for (const x of [x1, x2]) { ball(x, 5.4, 6, 3, 1.4, 2); g.beginPath(); g.ellipse(x, y, 5.6, 6.2, 0, Math.PI, 0); g.closePath(); paint(dark(COLORS[look.skin], 0.12), 2.2); } break;
      case 'angry': ball(x1, 5.2, 5.6, 2.8); ball(x2, 5.2, 5.6, 2.8); line(4, INK, [x1 - 6, y - 9], [x1 + 5, y - 4.500]); line(4, INK, [x2 - 4, y - 4.5], [x2 + 6, y - 9]); break;
      case 'lashes': for (const x of [x1, x2]) { ball(x, 5.2, 6.6, 3.3); for (const [a, b] of [[-1, -10], [3, -10.5], [6.500, -8.5]]) line(2.2, INK, [x + a * 0.7, y - 5.5], [x + a, y + b]); } break;
      case 'wild': ball(x1, 7.4, 8.4, 2, 2.4, -2); oval(x2, y, 4.6, 5.2); paint(white, 2.4); oval(x2 - 1, y + 1, 1.8); paint(INK, 0); break;
      case 'one': { const x = (x1 + x2) / 2; oval(x, y, 9, 9.5); paint(white, 2.6); oval(x + 2, y, 5); paint('#25b56a', 0); oval(x + 2.5, y, 2.7); paint(INK, 0); oval(x + 3.6, y - 1.6, 1.1); paint('#fff', 0); break; }
    }
  }
  function mouth(kind, s, o) {
    const x = s[3], y = s[4];
    if (x === null) return;
    const ink = (d, w = 2.8) => { g.beginPath(); d(); g.strokeStyle = INK; g.lineWidth = w; g.stroke(); };
    if (o.dizzy) { ink(() => { g.moveTo(x - 6, y); g.quadraticCurveTo(x - 3, y - 4, x, y); g.quadraticCurveTo(x + 3, y + 4, x + 6, y); }); return; }
    switch (o.yell ? 'ooh' : kind) {
      case 'smile': ink(() => { g.moveTo(x - 6, y - 1); g.quadraticCurveTo(x + 1, y + 6, x + 7, y - 2); }); break;
      case 'grin': path((q) => { q.moveTo(x - 7, y - 2); q.lineTo(x + 8, y - 3); q.quadraticCurveTo(x + 5, y + 7, x, y + 7); q.quadraticCurveTo(x - 6, y + 6, x - 7, y - 2); }); paint('#fff', 2.4); line(1.6, INK, [x + 1, y - 2], [x + 1, y + 6]); break;
      case 'tongue': path((q) => { q.moveTo(x + 1, y + 1); q.lineTo(x + 1, y + 7); q.arc(x + 3.8, y + 7, 2.8, Math.PI, 0, true); q.lineTo(x + 6.6, y); }); paint('#ff6b86', 2); ink(() => { g.moveTo(x - 6, y - 1); g.quadraticCurveTo(x + 1, y + 4, x + 8, y - 2); }); break;
      case 'ooh': oval(x + 1, y + 1.5, 3.8, 5); paint('#7a1f33', 2.4); break;
      case 'flat': ink(() => { g.moveTo(x - 5, y + 1); g.lineTo(x + 6, y + 1); }); break;
      case 'fangs': ink(() => { g.moveTo(x - 7, y - 1); g.quadraticCurveTo(x + 1, y + 4, x + 8, y - 2); }); for (const q of [-3, 4]) { poly([x + q - 2, y + 0.8], [x + q + 2, y + 0.8], [x + q, y + 6]); paint('#fff', 1.6); } break;
      case 'smirk': ink(() => { g.moveTo(x - 4, y + 2); g.quadraticCurveTo(x + 4, y + 4, x + 8, y - 4); }); break;
      case 'grrr': box(x - 7, y - 3, 15, 8, 2.5); paint('#fff', 2.4); for (const q of [-2.5, 1.5, 5]) line(1.5, INK, [x + q, y - 3], [x + q, y + 5]); line(1.5, INK, [x - 7, y + 1], [x + 8, y + 1]); break;
    }
  }
  function face(kind, s, look) {
    const [x1, x2, y, , my] = s, mid = (x1 + x2) / 2;
    switch (kind) {
      case 'shades': box(x1 - 8, y - 6, 13, 11, 4); paint('#1d1530', 2); box(x2 - 5, y - 6, 12, 11, 4); paint('#1d1530', 2); line(3.4, INK, [x1 - 8, y - 3], [-19, y - 4]); line(3, INK, [x1 + 4, y - 4], [x2 - 4, y - 4]); line(2, '#ffffff90', [x1 - 4, y - 3], [x1 - 1, y + 1]); line(2, '#ffffff90', [x2 - 1, y - 3], [x2 + 2, y + 1]); break;
      case 'glasses': for (const x of [x1 - 1, x2 + 1]) { oval(x, y, 8, 8); g.fillStyle = '#ffffff30'; g.fill(); g.strokeStyle = INK; g.lineWidth = 2.6; g.stroke(); } line(2.6, INK, [x1 - 9, y - 1], [-19, y - 3]); break;
      case 'mustache': path((q) => { const x = mid + 2, m = my - 4; q.moveTo(x, m - 1); q.bezierCurveTo(x - 5, m - 6, x - 11, m + 1, x - 15, m - 2); q.bezierCurveTo(x - 13, m + 6, x - 4, m + 6, x, m + 2); q.bezierCurveTo(x + 4, m + 6, x + 12, m + 6, x + 14, m - 3); q.bezierCurveTo(x + 10, m + 1, x + 5, m - 6, x, m - 1); }); paint(COLORS[look.hairC], 2); break;
      case 'beard': path((q) => { q.moveTo(-14, 5); q.quadraticCurveTo(-13, 30, 5, 31); q.quadraticCurveTo(22, 29, 21, 6); q.quadraticCurveTo(12, 3, 9, 5); q.quadraticCurveTo(-2, 3, -14, 5); }); paint(COLORS[look.hairC], 2.6); break;
      case 'mask': path((q) => { q.moveTo(-20, y - 7); q.quadraticCurveTo(mid, y - 12, 22, y - 7); q.lineTo(22, y + 6); q.quadraticCurveTo(mid + 2, y + 1, mid, y + 7); q.quadraticCurveTo(-4, y + 9, -21, y + 3); q.closePath(); }); paint(COLORS[look.hatC], 2.4); break;
      case 'freckles': for (const [a, b] of [[-3, 7], [0, 10], [2, 6.500], [12, 7], [15, 9], [17, 6]]) { oval(x1 - 3 + a, y + b, 1.3); paint(dark(COLORS[look.skin], 0.45), 0); } break;
      case 'patch': line(2.6, INK, [-19, y - 11], [20, y + 3]); oval(x1, y, 7.5, 7.5); paint('#1d1530', 2); break;
      case 'nose': oval(mid + 3, (y + my) / 2 + 1, 5.6); paint('#ff3b30', 2.2); oval(mid + 5, (y + my) / 2 - 1, 1.5); paint('#fff', 0); break;
      case 'blush': for (const x of [x1 - 5, x2 + 3]) { oval(x, y + 9, 4, 2.6); paint('#ff5f8a90', 0); } break;
    }
  }
  // hair is in two layers: behind the head, and on top of it
  function hairBack(kind, c) {
    if (kind === 'long') { path((q) => { q.moveTo(-6, -22); q.bezierCurveTo(-36, -22, -30, 22, -31, 36); q.quadraticCurveTo(-18, 41, -8, 34); q.lineTo(2, -10); q.closePath(); }); paint(c); }
    if (kind === 'afro') { oval(-3, -8, 33, 30); paint(c); }
    if (kind === 'mullet') { path((q) => { q.moveTo(-10, -18); q.bezierCurveTo(-28, -12, -24, 14, -36, 27); q.quadraticCurveTo(-20, 30, -9, 22); q.closePath(); }); paint(c); }
    if (kind === 'pigtails') at(-21, -6, 0.5, () => { oval(-2, 9, 7, 14); paint(c); oval(0, -4, 4); paint('#ff77b7', 2.2); });
    if (kind === 'bun') { oval(-14, -25, 10); paint(c); }
  }
  function hairTop(kind, c, hat) {
    const cap = (front = 13) => { path((q) => { q.moveTo(-21, 2); q.bezierCurveTo(-26, -30, 20, -33, 21, -7); q.quadraticCurveTo(front, -9, front - 6, -14); q.quadraticCurveTo(-4, -8, -12, -9); q.quadraticCurveTo(-13, -2, -15, 4); q.closePath(); }); paint(c); };
    if (kind === 'short' || kind === 'long' || kind === 'mullet' || kind === 'pigtails' || kind === 'bun') cap();
    if (hat) return;
    if (kind === 'spiky') { poly([-21, 2], [-31, -8], [-22, -13], [-28, -27], [-13, -24], [-10, -38], [0, -26], [9, -38], [13, -23], [25, -26], [20, -8], [8, -13], [-4, -9], [-13, -10], [-15, 3]); paint(c); }
    if (kind === 'mohawk') { path((q) => { q.moveTo(-17, -10); q.quadraticCurveTo(-32, -20, -22, -29); q.lineTo(-16, -26); q.lineTo(-14, -39); q.lineTo(-5, -31); q.lineTo(1, -43); q.lineTo(7, -31); q.lineTo(17, -36); q.lineTo(14, -16); q.quadraticCurveTo(-2, -23, -17, -10); }); paint(c); }
    if (kind === 'swoop') { path((q) => { q.moveTo(-21, 1); q.bezierCurveTo(-28, -30, 6, -40, 32, -24); q.bezierCurveTo(24, -24, 27, -14, 14, -10); q.bezierCurveTo(4, -18, -6, -8, -13, -9); q.lineTo(-15, 4); q.closePath(); }); paint(c); }
  }
  const HATS = {
    cap(c) { path((q) => { q.moveTo(-21, 3); q.bezierCurveTo(-22, -22, 18, -23, 19, 0); q.lineTo(35, 3); q.quadraticCurveTo(36, 8, 30, 8); q.lineTo(-20, 7); q.closePath(); }); paint(c); line(2.4, dark(c), [-19, 2], [19, 1]); oval(-2, -16, 2.6); paint(dark(c), 2); },
    beanie(c) { path((q) => { q.moveTo(-21, 4); q.bezierCurveTo(-23, -26, 20, -28, 21, 2); q.closePath(); }); paint(c); box(-24, 0, 47, 9, 4); paint(light(c, 0.35)); oval(-1, -22, 6.5); paint(light(c, 0.6)); },
    cowboy(c) { path((q) => { q.moveTo(-14, 2); q.bezierCurveTo(-17, -28, -6, -24, 0, -20); q.bezierCurveTo(7, -26, 18, -26, 15, 2); q.closePath(); }); paint(c); path((q) => { q.moveTo(-39, -6); q.quadraticCurveTo(0, 14, 39, -6); q.quadraticCurveTo(28, 13, 0, 12); q.quadraticCurveTo(-28, 13, -39, -6); }); paint(c); line(4, dark(c, 0.5), [-13.5, 0], [14, 0]); },
    crown() { poly([-19, 5], [-22, -19], [-10, -7], [0, -23], [10, -7], [22, -19], [19, 5]); paint('#ffd23c'); for (const [x, q] of [[-10, '#ff4f42'], [0, '#3b8bff'], [10, '#25b56a']]) { oval(x, 0, 2.8); paint(q, 1.4); } },
    headband(c) { box(-22, 1, 44, 8, 3); paint(c); at(-22, 5, 0, () => { poly([0, 0], [-16, -5], [-13, 2]); paint(c, 2.6); poly([0, 0], [-14, 6], [-7, 9]); paint(c, 2.6); }); },
    cone() { poly([-15, 4], [-1, -36], [14, 4]); paint('#ff8a2b'); poly([-9.500, -11], [-5, -24], [3, -24], [8, -11]); paint('#fff', 2); box(-24, 1, 47, 8, 3); paint('#ff8a2b'); },
    wizard(c) { path((q) => { q.moveTo(-18, 4); q.lineTo(-8, -26); q.quadraticCurveTo(-14, -44, -25, -39); q.quadraticCurveTo(-4, -56, 7, -27); q.lineTo(18, 4); q.closePath(); }); paint(c); oval(0, 4, 33, 6); paint(c); for (const [x, y, r] of [[-3, -8, 3], [6, -16, 2], [-5, -23, 1.8]]) { oval(x, y, r); paint('#ffd23c', 0); } },
    viking(c) { for (const d of [-1, 1]) { path((q) => { q.moveTo(d * 15, -8); q.bezierCurveTo(d * 30, -8, d * 33, -20, d * 27, -31); q.bezierCurveTo(d * 24, -20, d * 18, -18, d * 11, -17); q.closePath(); }); paint('#fff8ec'); } path((q) => { q.moveTo(-21, 4); q.bezierCurveTo(-20, -26, 19, -26, 20, 4); q.closePath(); }); paint(c === '#ff4f42' ? '#b9c0cf' : c); box(-23, 0, 45, 8, 3); paint('#c98553'); },
    propeller(c, t) { path((q) => { q.moveTo(-20, 5); q.bezierCurveTo(-21, -22, 19, -22, 20, 5); q.closePath(); }); paint(c); path((q) => { q.moveTo(-7, 5); q.quadraticCurveTo(-8, -12, 0, -15); q.quadraticCurveTo(8, -12, 7, 5); q.closePath(); }); paint('#ffd23c', 2.4); line(3, INK, [0, -15], [0, -24]); const w = 17 * Math.cos((t || 0) * 22) || 1; oval(-w / 2, -24, Math.abs(w / 2) + 1, 3.400); paint('#3b8bff', 2.2); oval(w / 2, -24, Math.abs(w / 2) + 1, 3.4); paint('#25b56a', 2.2); },
    chef() { path((q) => { q.moveTo(-15, -4); q.bezierCurveTo(-34, -10, -24, -33, -10, -26); q.bezierCurveTo(-6, -40, 12, -38, 12, -27); q.bezierCurveTo(28, -30, 32, -8, 16, -4); q.closePath(); }); paint('#fff'); box(-17, -6, 34, 13, 2); paint('#fff'); },
    bucket(c) { poly([-15, -18], [15, -18], [19, 5], [-19, 5]); paint(c); path((q) => { q.moveTo(-18, 2); q.lineTo(18, 2); q.lineTo(29, 11); q.quadraticCurveTo(0, 15, -29, 11); q.closePath(); }); paint(c); },
    tophat(c) { box(-15, -34, 30, 38, 3); paint(c); box(-15, -8, 30, 8, 0); paint(light(c, 0.7), 2.4); oval(0, 4, 27, 5.5); paint(c); },
    halo() { g.beginPath(); g.ellipse(0, -20, 18, 5.5, 0, 0, 7); g.strokeStyle = INK; g.lineWidth = 9; g.stroke(); g.strokeStyle = '#ffe05c'; g.lineWidth = 4.5; g.stroke(); },
  };

  function torso(look, w) {
    const c = COLORS[look.topC], c2 = COLORS[look.topC2], h = 29;
    const shape = () => { g.beginPath(); g.moveTo(-w * 0.8, -h); g.quadraticCurveTo(0, -h - 5, w * 0.8, -h); g.quadraticCurveTo(w + 1, -h / 2, w * 0.85, 1); g.quadraticCurveTo(0, 5, -w * 0.85, 1); g.quadraticCurveTo(-w - 1, -h / 2, -w * 0.8, -h); g.closePath(); };
    shape(); g.fillStyle = c; g.fill();
    g.save(); shape(); g.clip();
    const k = look.top;
    if (k === 'stripes') for (let y = -30; y < 6; y += 11) { g.fillStyle = c2; g.fillRect(-30, y, 60, 5.5); }
    if (k === 'dots') for (let i = 0; i < 12; i++) { oval(-14 + (i % 4) * 9 + (i > 3 && i < 8 ? 4 : 0), -24 + Math.floor(i / 4) * 10, 2.7); paint(c2, 0); }
    if (k === 'hoodie') { oval(2, -28, 12, 6); paint(dark(c), 0); box(-6, -11, 17, 9, 3); paint(dark(c, 0.14), 1.6); line(1.8, c2, [0, -24], [-1, -15]); line(1.8, c2, [6, -24], [7, -15]); }
    if (k === 'overalls') { g.fillStyle = c2; g.fillRect(-30, -30, 60, 18); box(-6, -19, 18, 24, 2); paint(c, 2); line(4.5, c, [-4, -18], [-10, -32]); line(4.5, c, [10, -18], [11, -32]); oval(-4, -17, 1.8); paint('#ffd23c', 1); oval(10, -17, 1.8); paint('#ffd23c', 1); }
    if (k === 'suit') { poly([-1, -34], [13, -34], [6, -10]); paint(c2, 0); poly([4, -28], [8, -28], [9, -14], [6, -9], [3, -14]); paint('#ff4f42', 1.4); line(2, INK, [-1, -33], [6, -9]); line(2, INK, [13, -32], [6, -9]); oval(6, -3, 1.6); paint(INK, 0); }
    if (k === 'star') { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 4.2 : 9.5; g.lineTo(2 + Math.cos(a) * r, -14 + Math.sin(a) * r); } g.closePath(); paint(c2, 0); }
    if (k === 'bones') { for (const y of [-23, -17, -11]) line(3, c2, [-7, y + 1], [3, y - 1], [12, y + 1]); line(3, c2, [3, -27], [3, -4]); }
    if (k === 'tank') { oval(-15, -29, 8, 11); paint(COLORS[look.skin], 0); oval(15, -29, 6, 11); paint(COLORS[look.skin], 0); g.fillStyle = c2; g.fillRect(-30, -5, 60, 4); }
    if (k === 'number') { g.fillStyle = c2; g.font = "800 20px Rubik, system-ui, sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(look.num), 2, -13); }
    g.restore();
    shape(); paint(null);
  }

  function back(look, o, w) {
    const c = COLORS[look.backC], t = o.t || 0, v = Math.min(1.3, o.v || 0), flap = Math.sin(t * (6 + v * 14));
    switch (look.back) {
      case 'cape': path((q) => { const l = 22 + v * 26, d = -4 - (1 - v) * 14; q.moveTo(-3, -30); q.quadraticCurveTo(-w - 8, -26, -w - l, d + 6 + flap * 4); q.quadraticCurveTo(-w - l * 0.6, d + 9 - flap * 3, -w - l + 5, d + 22 + flap * 5 + (1 - v) * 10); q.quadraticCurveTo(-w, 6, -5, -8); q.closePath(); }); paint(c); break;
      case 'backpack': box(-w - 13, -30, 17, 27, 6); paint(c); box(-w - 16, -16, 9, 12, 3); paint(dark(c)); break;
      case 'wings': for (const k of [0.3, 0]) at(-w + 1, -22, -0.5 + flap * 0.35 - k, () => { path((q) => { q.moveTo(0, 0); q.bezierCurveTo(-12, -22, -32, -18, -36, -7); q.quadraticCurveTo(-28, -7, -29, 0); q.quadraticCurveTo(-20, -1, -20, 6); q.quadraticCurveTo(-9, 3, 0, 7); q.closePath(); }); paint(k ? dark(c, 0.15) : c); }); break;
      case 'jetpack': box(-w - 13, -31, 14, 25, 5); paint(c); poly([-w - 11, -6], [-w - 1, -6], [-w + 1, 1], [-w - 13, 1]); paint('#4a4b5e'); if (v > 0.3) { const f = 9 + Math.abs(flap) * 9; poly([-w - 10, 2], [-w - 2, 2], [-w - 6, 2 + f]); paint('#ffb02b', 0); poly([-w - 8, 2], [-w - 4, 2], [-w - 6, 2 + f * 0.6]); paint('#fff3b0', 0); } break;
      case 'shell': oval(-w - 1, -14, 13, 18); paint(c); oval(-w - 3, -14, 6, 9); paint(dark(c, 0.15), 2); break;
      case 'tail': path((q) => { q.moveTo(-w + 2, -4); q.bezierCurveTo(-w - 18, 4, -w - 20, -12 + flap * 4, -w - 26, -20 + flap * 6); }); g.strokeStyle = INK; g.lineWidth = 11; g.stroke(); g.strokeStyle = c; g.lineWidth = 5.500; g.stroke(); break;
      case 'balloon': { const bx = -w - 14 - v * 26, by = -84 + v * 18 + flap * 2; g.beginPath(); g.moveTo(-w + 2, -20); g.quadraticCurveTo(bx, -40, bx, by + 17); g.strokeStyle = INK; g.lineWidth = 1.8; g.stroke(); oval(bx, by, 13, 16); paint(c); oval(bx + 4, by - 6, 3, 4.5, 0.4); paint('#ffffffb0', 0); poly([bx - 3, by + 20], [bx + 3, by + 20], [bx, by + 15]); paint(c, 2); break; }
    }
  }

  function drawHead(look, o) {
    const s = SPOT[look.head], hc = COLORS[look.hairC], person = !['pizza'].includes(look.head);
    if (person) hairBack(look.hair, hc);
    HEADS[look.head](COLORS[look.skin]);
    if (look.face === 'beard') face('beard', s, look);
    mouth(look.mouth, s, o);
    if (look.face === 'mask') face('mask', s, look);
    eyes(look.eyes, look, s, o);
    if (look.face !== 'none' && look.face !== 'mask' && look.face !== 'beard') face(look.face, s, look);
    if (person) at(0, look.head === 'frog' ? -4 : 0, 0, () => hairTop(look.hair, hc, look.hat !== 'none' && look.hat !== 'headband' && look.hat !== 'halo'));
    if (look.hat !== 'none') at(look.head === 'shark' ? 2 : 0, s[5], look.hat === 'headband' || look.hat === 'halo' ? 0 : -0.1, () => HATS[look.hat](COLORS[look.hatC], o.t));
  }

  function draw(ctx, look, pose, o = {}) {
    g = ctx;
    g.save();
    g.lineJoin = 'round'; g.lineCap = 'round';
    const q = poseOf(pose, o), b = look.build;
    const W = b === 'round' ? 18 : b === 'tall' ? 12 : 13.5, leg = b === 'tall' ? 15 : b === 'tiny' ? 9 : 12.5, all = b === 'tiny' ? 0.88 : b === 'tall' ? 0.96 : 0.93;
    const headS = b === 'tiny' ? 1.18 : b === 'tall' ? 0.9 : 1;
    g.scale(all, all);
    if (q.turn !== undefined) g.scale(Math.abs(q.turn) < 0.15 ? 0.15 : q.turn, 1);
    const hipY = -(leg * 2 + 3) - q.y + (pose === 'run' ? 3 : 0);
    g.translate(q.sway || 0, hipY);
    const skin = COLORS[look.skin], sleeve = look.top === 'tank' ? skin : look.top === 'overalls' ? COLORS[look.topC2] : COLORS[look.topC];
    const legs = q.legs.map(([a, k], i) => bones(i ? -4 : 4, 0, leg, leg, a, k));
    const shoe = (p) => { const [a, f] = [p[1], p[2]], r = Math.atan2(f[0] - a[0], f[1] - a[1]); at(f[0], f[1], -r * 0.75, () => { path((k) => { k.moveTo(-6, -4); k.lineTo(3, -5); k.quadraticCurveTo(13, -3, 12, 4); k.lineTo(-6, 4); k.closePath(); }); paint(COLORS[look.shoes], 2.8); line(2, '#fff', [-4, 4], [10, 4]); }); };
    const drawLeg = (i) => { limb(legs[i], 7.5, i ? dark(COLORS[look.pants]) : COLORS[look.pants]); shoe(legs[i]); };
    const up = (i) => Math.abs(q.arms[i][0]) > 1.9 && pose !== 'slide'; // a raised arm reaches past the head, behind it
    const drawArm = (i) => {
      const [a, k, aim] = q.arms[i];
      const l = up(i) ? 16 : 11.5, p = bones(i ? -W * 0.35 : W * 0.1, -25, l, l, a - (aim !== undefined ? q.body - aim : 0), k);
      limb(p, 6.5, i ? dark(sleeve) : sleeve); oval(p[2][0], p[2][1], 5); paint(i ? dark(skin, 0.12) : skin, 2.6);
    };
    // the body leans from the hips; legs don't
    const lean = (f) => { g.save(); g.rotate(q.body); f(); g.restore(); };
    lean(() => back(look, o, W));
    lean(() => drawArm(1));
    if (pose === 'slide' || pose.startsWith('dance:worm')) lean(() => { drawLeg(1); drawLeg(0); }); else { drawLeg(1); drawLeg(0); }
    lean(() => {
      torso(look, W);
      if (up(0)) drawArm(0);
      at(3, -46, -q.body * 0.75 + q.head, () => drawHead(look, { t: o.t, dizzy: q.dizzy, yell: pose === 'fall' && (o.v || 0) > 0.2 }), headS);
      if (!up(0)) drawArm(0);
    });
    g.restore();
  }

  // the head alone, for name tags and buttons: the middle of the head at 0, 0
  function head(ctx, look, o = {}) { g = ctx; g.save(); g.lineJoin = 'round'; g.lineCap = 'round'; drawHead(look, o); g.restore(); }

  root.LOOK = { PARTS, TINTS, COLORS, DEFAULT, INK, clean, random, draw, head, mix, dark, light };
})(typeof window !== 'undefined' ? window : globalThis);
