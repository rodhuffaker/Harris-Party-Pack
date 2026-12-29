// Game of Farms — the countryside round the board: a patchwork of fields and hedgerows that
// rolls away to low hills, the river and the canal running on through it, a big red barn, a
// windmill, a homestead, and sheep at pasture. Nothing here is part of the game.
import * as THREE from '../vendor/three.module.min.js';
import { HALF, river, canal, RIVER_W, CANAL_W } from './land.js';
import { sprout, plant, single, flock, K } from './models.js';
import { rand, soft, canvas, texture, earthy, dabs } from './paint.js';
import { stream } from './water.js';

const SPAN = 72;            // how far the painted land reaches, side to side
const EDGE = HALF + 0.3;    // the board's frame

// the water once it leaves the board (from its edge outward), [x, z], smoothed below
const last = (pts, first) => (first ? pts[0] : pts[pts.length - 1]);
const COURSES = [
  { w: RIVER_W, up: true, pts: [[last(river, true)[0] - 0.1, -EDGE + 0.1], [-0.9, -12.5], [-3.2, -15.5], [-2.2, -20], [1.8, -25], [0.5, -33], [-6, -46], [-8, -70]] },
  { w: RIVER_W, pts: [[EDGE - 0.1, last(river)[1]], [12.2, 0.2], [15, 1.9], [18.5, 1.2], [23, -2.2], [30, -1], [44, 5], [70, 4]] },
  { w: CANAL_W, pts: [[last(canal)[0] + 0.05, EDGE - 0.1], [3.4, 12.6], [2.2, 16], [4.4, 21], [3, 28], [-4, 42], [-6, 70]] },
];
function smooth(p) {
  const out = [], get = (i) => p[Math.max(0, Math.min(p.length - 1, i))];
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, d] = [get(i - 1), get(i), get(i + 1), get(i + 2)], n = Math.max(6, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 0.35));
    for (let k = 0; k < n; k++) { const t = k / n; out.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t))); }
  }
  out.push(p[p.length - 1]);
  return out;
}
const waters = COURSES.map((c) => ({ ...c, line: smooth(c.pts) }));
const fromStream = (x, z) => { let d = 1e9; for (const c of waters) for (const [a, b] of c.line) d = Math.min(d, Math.hypot(a - x, b - z) - c.w * 0.75); return d; };

// where the buildings stand, [x, z]: fields and trees keep clear of them
const BARN = [14.2, -12.6], MILL = [-14.6, -13.2], HOME = [-15.2, 12.4], FOLD = [16.2, 11.4];

// the patchwork: strips of land between hedges, turned a little so nothing looks ruled
const TURN = 0.21;
const PLOTS = [];
{
  const rnd = rand(77);
  for (let j = -6; j < 6; j++) {
    let a = -40 + rnd() * 3;
    const b0 = j * 6.6 + 0.6, b1 = b0 + 6.2;
    while (a < 40) {
      const w = 5 + rnd() * 5.5;
      const quad = [[a, b0], [a + w - 0.4, b0 + (rnd() - 0.5)], [a + w - 0.4 + (rnd() - 0.5), b1], [a + (rnd() - 0.5) * 0.6, b1]].map(([p, q]) => [p * Math.cos(TURN) - q * Math.sin(TURN), p * Math.sin(TURN) + q * Math.cos(TURN)]);
      const x = quad.reduce((s, p) => s + p[0], 0) / 4, z = quad.reduce((s, p) => s + p[1], 0) / 4;
      a += w;
      if (Math.max(Math.abs(x), Math.abs(z)) > SPAN / 2 - 1) continue;
      PLOTS.push({ quad, x, z, kind: ['wheat', 'grass', 'corn', 'hay', 'grass', 'plough', 'wheat', 'clover'][(rnd() * 8) | 0], across: rnd() < 0.5 });
    }
  }
}
const COLORS = {
  wheat: ['#d3ad4b', '#e3c266', '#b98f38'], grass: ['#86b04b', '#97c05a', '#76a140'], corn: ['#5f8f38', '#7fae48', '#4a742b'],
  hay: ['#b9ba58', '#dccb70', '#9da94a'], plough: ['#8a6440', '#a07a50', '#6f4e30'], clover: ['#79a94b', '#a4c56a', '#6a9a43'],
};

function picture() {
  const S = 2048, [c, x] = canvas(S), rnd = rand(31), PX = S / SPAN, to = (v) => (v / SPAN + 0.5) * S;
  x.fillStyle = '#7fa748';
  x.fillRect(0, 0, S, S);
  dabs(x, S, 1500, ['#8bb352', '#739c40', '#95b95c', '#86a64a'], 30, 0.35, rnd);
  x.lineJoin = x.lineCap = 'round';
  for (const p of PLOTS) {
    const [base, light, dark] = COLORS[p.kind];
    x.save();
    x.beginPath(); p.quad.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](to(a), to(b))); x.closePath();
    x.lineWidth = 9; x.strokeStyle = 'rgba(70,104,40,0.75)'; x.stroke();
    x.fillStyle = base; x.fill();
    x.clip();
    // furrows and rows, along the plot or across it
    const a = TURN + (p.across ? Math.PI / 2 : 0), gap = p.kind === 'grass' || p.kind === 'clover' ? 17 : p.kind === 'hay' ? 11 : 5.5;
    x.translate(to(p.x), to(p.z)); x.rotate(a);
    for (let q = -230, i = 0; q < 230; q += gap, i++) { x.globalAlpha = gap > 12 ? 0.28 : 0.5; x.strokeStyle = i % 2 ? light : dark; x.lineWidth = gap * 0.5; x.beginPath(); x.moveTo(-230, q); for (let k = -230; k <= 230; k += 46) x.lineTo(k, q + (rnd() - 0.5) * 1.6); x.stroke(); }
    for (let i = 0; i < 260; i++) { x.globalAlpha = 0.16; x.fillStyle = i % 2 ? light : dark; x.beginPath(); x.ellipse((rnd() - 0.5) * 380, (rnd() - 0.5) * 380, 5 + rnd() * 12, 3 + rnd() * 7, 0, 0, 7); x.fill(); }
    x.restore();
  }
  x.globalAlpha = 1;
  // a grassy apron round the board, and a lane that runs round it and off to the barns
  x.filter = 'blur(14px)'; x.fillStyle = '#83ad4b';
  x.fillRect(to(-EDGE - 1.9), to(-EDGE - 1.9), (EDGE + 1.9) * 2 * PX, (EDGE + 1.9) * 2 * PX);
  x.filter = 'none';
  dabs(x, S, 9000, ['#8fba55', '#759f42', '#9cc463', '#6e983c'], 9, 0.4, rnd, (u, v) => { const d = Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) * SPAN; return d < EDGE + 2; });
  const lane = (pts) => { for (const [w, color, b] of [[0.75, '#8f7a4a', 5], [0.52, '#c7a06d', 2]]) { x.filter = `blur(${b}px)`; x.strokeStyle = color; x.lineWidth = w * PX; x.beginPath(); pts.forEach(([a, q], i) => x[i ? 'lineTo' : 'moveTo'](to(a), to(q))); x.stroke(); } x.filter = 'none'; };
  const L = EDGE + 2.5;
  lane(smooth([[BARN[0] - 1.4, BARN[1] + 1.8], [L, -L + 1.5], [L - 0.1, -4], [L, 4], [L - 0.2, L - 2], [L - 2, L - 0.2], [4, L], [-4, L - 0.2], [HOME[0] + 2, HOME[1] - 0.2]]));
  lane(smooth([[MILL[0] + 1.6, MILL[1] + 1.2], [-L + 0.2, -7], [-L, 0], [-L + 0.1, 6], [HOME[0] + 1.6, HOME[1] - 1.4], [HOME[0] + 0.8, HOME[1] + 1.8], [-13, 24], [-16, 40]]));
  for (const [a, b, r] of [[...BARN, 2.6], [...MILL, 1.7], [...HOME, 2]]) { x.filter = 'blur(12px)'; x.fillStyle = '#bd9c66'; x.beginPath(); x.ellipse(to(a), to(b), r * PX, r * 0.8 * PX, 0.4, 0, 7); x.fill(); x.filter = 'none'; }
  // the water's banks
  for (const [w, color, b] of [[1.5, 'rgba(98,142,58,0.85)', 9], [0.5, '#a89560', 3], [0.3, '#cdb988', 2], [0.06, '#4b6a5c', 2]]) for (const s of waters) {
    x.filter = `blur(${b}px)`; x.strokeStyle = color; x.lineWidth = (s.w * 1.5 + w) * PX;
    x.beginPath(); s.line.forEach(([a, q], i) => x[i ? 'lineTo' : 'moveTo'](to(a), to(q))); x.stroke();
  }
  // soft at the edges, where plain grass takes over
  x.filter = 'blur(26px)'; x.strokeStyle = '#7fa748'; x.lineWidth = 90; x.strokeRect(0, 0, S, S); x.filter = 'none';
  return texture(c);
}

// flat round the board, then swelling into hills toward the horizon
export function rise(x, z) {
  const r = Math.hypot(x, z);
  const roll = 0.5 + 0.5 * Math.sin(x * 0.11 + 1.3) * Math.cos(z * 0.09 + 0.4) + 0.3 * Math.sin((x + z) * 0.17);
  return soft(26, 74, r) * (2.2 + 5.5 * roll) * soft(0.5, 9, fromStream(x, z) + (r < 40 ? 0 : 5));
}

export function buildCountry(scene) {
  const group = new THREE.Group(), rnd = rand(63);
  scene.add(group);
  const g = new THREE.PlaneGeometry(190, 190, 76, 76).rotateX(-Math.PI / 2), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, rise(x, z)); uv.setXY(i, x / SPAN + 0.5, 0.5 - z / SPAN); }
  g.computeVertexNormals();
  const land = new THREE.Mesh(g, earthy(new THREE.MeshStandardMaterial({ map: picture(), roughness: 0.95 }), 0.42));
  land.receiveShadow = true;
  group.add(land);
  for (const s of waters) group.add(stream(s.line.filter(([x, z]) => Math.hypot(x, z) < 40), s.w * 1.5, 0.03));

  const put = (name, x, z, size = 1, turn = rnd() * 6.28, tint) => { const o = sprout(name, x, rise(x, z) - 0.01, z, size, turn, tint); group.add(o); return o; };
  const places = [[...BARN, 3], [...MILL, 2.2], [...HOME, 2.8], [...FOLD, 2.6]], taken = [];
  const free = (x, z, r) => Math.max(Math.abs(x), Math.abs(z)) > EDGE + 2.9 + r && fromStream(x, z) > r && places.every(([a, b, q]) => Math.hypot(a - x, b - z) > q + r) && taken.every(([a, b, q]) => Math.hypot(a - x, b - z) > q + r);
  const LEAFS = ['#ffffff', '#e4e88a', '#c9e8a8', '#fff0a8'].map((c) => new THREE.Color(c)), PINES = ['#ffffff', '#cfeef2', '#eaf0b8'].map((c) => new THREE.Color(c));

  // hedgerow trees along the fields' edges, thicker further out
  for (const q of PLOTS) for (let e = 0; e < 4; e++) {
    const [a, b] = [q.quad[e], q.quad[(e + 1) % 4]], far = Math.hypot(q.x, q.z) > 24;
    for (let k = 0; k < (far ? 2 : 1.4); k++) {
      const t = rnd(), x = a[0] + (b[0] - a[0]) * t + (rnd() - 0.5) * 0.5, z = a[1] + (b[1] - a[1]) * t + (rnd() - 0.5) * 0.5;
      if (rnd() < 0.34 || !free(x, z, 0.5)) continue;
      taken.push([x, z, 0.35]);
      const s = 1.7 + rnd() * 1.2, pine = rnd() < 0.18;
      put(pine ? 'pineTall' : 'treeFar', x, z, s * (pine ? 0.9 : 1), undefined, (pine ? PINES : LEAFS)[(rnd() * 3) | 0]);
      if (!far && rnd() < 0.4) put('bush', x + (rnd() - 0.5) * 1.3, z + (rnd() - 0.5) * 1.3, 1.8 + rnd());
    }
  }
  // bales and stooks standing in the nearer fields
  for (const q of PLOTS) {
    if (Math.hypot(q.x, q.z) > 27 || (q.kind !== 'hay' && q.kind !== 'wheat')) continue;
    for (let i = 0; i < (q.kind === 'hay' ? 9 : 3); i++) { const u = 0.15 + rnd() * 0.7, v = 0.15 + rnd() * 0.7, m = (k) => (q.quad[0][k] * (1 - u) + q.quad[1][k] * u) * (1 - v) + (q.quad[3][k] * (1 - u) + q.quad[2][k] * u) * v; if (free(m(0), m(1), 0.35)) { taken.push([m(0), m(1), 0.4]); put(q.kind === 'hay' ? 'bale' : 'stook', m(0), m(1), 1.7 + rnd() * 0.3); } }
  }
  // rushes and stones on the banks
  for (const s of waters) for (let i = 1; i < s.line.length - 1; i++) {
    const [x, z] = s.line[i], [a, b] = [s.line[i - 1], s.line[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (Math.max(Math.abs(x), Math.abs(z)) < EDGE + 0.25 || Math.hypot(x, z) > 30) continue;
    for (const side of [-1, 1]) for (let k = 0; k < 2; k++) {
      const off = (s.w * 0.75 + 0.06 + rnd() * 0.5) * side, name = rnd();
      put(name < 0.3 ? 'rushes' : name < 0.42 ? 'boulder' : 'grassTuft', x - ((b[1] - a[1]) / l) * off, z + ((b[0] - a[0]) / l) * off, name < 0.3 ? 1.1 + rnd() * 0.5 : name < 0.42 ? 0.6 + rnd() * 0.6 : 1.6 + rnd());
    }
  }
  // grass round the board's feet
  for (let i = 0; i < 420; i++) { const x = (rnd() - 0.5) * 31, z = (rnd() - 0.5) * 31, d = Math.max(Math.abs(x), Math.abs(z)); if (d < EDGE + 0.12 || (d > EDGE + 2.1 && d < EDGE + 2.9) || fromStream(x, z) < 0) continue; put(rnd() < 0.12 ? 'daisies' : 'grassTuft', x, z, 1.3 + rnd() * 0.9); }

  // a big red barn with its silo and a wind pump
  const sails = [];
  const group2 = ([x, z], turn, list) => { for (const [name, a, b, size, t = 0, tint] of list) { const o = put(name, x + Math.cos(turn) * a + Math.sin(turn) * b, z - Math.sin(turn) * a + Math.cos(turn) * b, size, turn + t, tint); if (name === 'windmill') hang('sails', o, size, 0.262, 0.062, 0.45); if (name === 'windpump') hang('pumpWheel', o, size, 0.47, 0.034, 1.3); } };
  function hang(name, o, size, up, out, speed) {
    const s = single(name), k = size * K, y = o.rotation.y;
    s.scale.setScalar(k);
    s.rotation.order = 'YXZ';
    s.rotation.y = y;
    s.position.set(o.position.x + Math.sin(y) * out * k, o.position.y + up * k, o.position.z + Math.cos(y) * out * k);
    group.add(s);
    sails.push([s, speed]);
  }
  group2(BARN, -0.75, [['barn', 0, 0, 5.4], ['silo', 1.35, -0.7, 3.1], ['windpump', -2, -0.6, 2.3], ['haystack', -1.5, 1.2, 2.6], ['hayCart', 1.5, 1.5, 2.5, -0.8], ['bale', 2.3, 0.7, 2.2, 0.5]]);
  group2(MILL, 0.8, [['windmill', 0, 0, 4.4], ['hayCart', 1.4, 0.9, 2.4, 0.7], ['stook', -1.2, 0.9, 2.2], ['scarecrow', -1.7, 1.7, 2.6]]);
  group2(HOME, 2.35, [['farmhouse', 0, 0, 3.4], ['houseRoof', 0, 0, 3.4, 0, new THREE.Color('#7d8a92')], ['barn', 2.5, -0.5, 3.6, -0.3], ['leafyRound', -1.7, -0.7, 2.6], ['appleTree', -1.7, 1.2, 2.3], ['appleTree', 1.2, 1.5, 2.2], ['logPile', 1.1, -1.4, 2.2]]);

  // sheep in a walled fold, and more out on the grass
  const [fx, fz] = FOLD, W = 1.9;
  for (let side = 0; side < 4; side++) for (let k = 0; k < 7; k++) {
    const along = (k + 0.5) / 7 * 2 * W - W, a = side * Math.PI / 2 + 0.3, x = fx + Math.cos(a) * W + Math.sin(a) * along, z = fz - Math.sin(a) * W + Math.cos(a) * along;
    if (side === 2 && k === 3) put('fieldGate', x, z, 1.75, a + Math.PI / 2); else put('stoneWall', x, z, 1.95, a + Math.PI / 2);
  }
  put('shelter', fx + 0.75, fz - 0.7, 2.6, -0.4);
  put('trough', fx - 0.9, fz + 0.9, 2.2, 0.6);
  // (the sun's shadows are only drawn on and around the board: what stands further off goes without)
  const away = new THREE.Group();
  for (const o of group.children.slice()) if (o.userData.model && Math.max(Math.abs(o.position.x), Math.abs(o.position.z)) > 17) away.add(o);
  plant(group);
  for (const im of plant(away)) im.castShadow = false;
  group.add(away);
  const sheep = [];
  for (let i = 0; i < 9; i++) sheep.push({ x: fx + (rnd() - 0.5) * 2.4, z: fz + 0.1 + (rnd() - 0.3) * 1.7, turn: rnd() * 6.28, size: i % 4 === 3 ? 1.3 : 2, phase: rnd() * 6 });
  for (let i = 0; i < 60 && sheep.length < 18; i++) { const a = rnd() * 6.28, d = 15.5 + rnd() * 5, x = Math.cos(a) * d, z = Math.sin(a) * d; if (free(x, z, 0.6)) sheep.push({ x, z, turn: rnd() * 6.28, size: 1.9, phase: rnd() * 6 }); }
  const body = flock('sheep', sheep.length), head = flock('sheepHead', sheep.length), o = new THREE.Object3D(), h = new THREE.Object3D(), m = new THREE.Matrix4();
  body.count = head.count = sheep.length;
  group.add(body, head);

  function tick(t) {
    for (const [s, speed] of sails) s.rotation.z = -t * speed;
    sheep.forEach((s, i) => {
      const graze = soft(-0.3, 0.2, Math.sin(t * 0.35 + s.phase));
      o.position.set(s.x, rise(s.x, s.z), s.z);
      o.rotation.y = s.turn + Math.sin(t * 0.11 + s.phase) * 0.6;
      o.scale.setScalar(s.size * K);
      h.position.set(0, 0.088, 0.062); // NECK in tools/settlers/scenery/pasture.py
      h.rotation.x = graze * (0.95 + Math.sin(t * 3 + s.phase) * 0.08);
      o.updateMatrix(); h.updateMatrix();
      body.setMatrixAt(i, o.matrix);
      head.setMatrixAt(i, m.multiplyMatrices(o.matrix, h.matrix));
    });
    body.instanceMatrix.needsUpdate = head.instanceMatrix.needsUpdate = true;
  }
  return { group, away, tick };
}
