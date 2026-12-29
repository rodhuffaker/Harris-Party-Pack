// Game of Farms — one farmer's farm: the house in their color, a painted fence round the
// parcel, a wind pump, and whatever they own: hay, wheat, corn and orchards field by field,
// cattle in the pasture and machines by the house. The crops follow the farmer's year (season.js);
// fieldwork.js drives the machines that sow and harvest them.
import * as THREE from '../vendor/three.module.min.js';
import { IN, LEVEL, at, shrink, inside, fromEdge, fromWater } from './land.js';
import { sprout, plant, uproot, single, K } from './models.js';
import { looks, between } from './season.js';
import { rand, canvas, texture, earthy, flag, words } from './paint.js';

// ---- the ground under each kind of field, with a ragged edge ------------------------------------
const soils = {};
function soil(kind) {
  if (soils[kind]) return soils[kind];
  const S = 256, [c, x] = canvas(S), rnd = rand(kind.length * 7 + 3);
  const P = {
    wheat: { base: '#a8803c', rows: ['#8f6a2f', '#c39a4c'], n: 9 },
    corn: { base: '#6d4d2e', rows: ['#553a21', '#8a6640'], n: 5 },
    hay: { base: '#b5b24e', rows: ['#d9c766', '#93a043'], n: 6 },
    orchard: { base: '#7ba843', rows: ['#6b9838', '#92bd55'], n: 4 },
    yard: { base: '#b99a67', rows: [], n: 0 },
    pasture: { base: '#8dbb4f', rows: [], n: 0 },
  }[kind];
  const E = kind === 'yard' || kind === 'pasture' ? 38 : 9;
  // the outline wanders a little
  const edge = Array.from({ length: 64 }, (_, i) => { const a = i / 16, s = a % 1, k = E * (0.5 + rnd() * 0.9), side = a | 0; const l = E + s * (S - 2 * E); return [[l, k], [S - k, l], [S - l, S - k], [k, S - l]][side]; });
  x.filter = `blur(${E * 0.32}px)`;
  x.fillStyle = P.base;
  x.beginPath(); edge.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a, b)); x.closePath(); x.fill();
  x.filter = 'none';
  x.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < P.n; i++) {
    const y = ((i + 0.5) / P.n) * S, h = S / P.n;
    for (let k = 0; k < 70; k++) {
      x.globalAlpha = 0.35; x.fillStyle = P.rows[k % 2];
      x.beginPath(); x.ellipse(rnd() * S, y + (k % 2 ? h * 0.28 : -h * 0.12) + (rnd() - 0.5) * h * 0.25, 10 + rnd() * 20, h * (0.1 + rnd() * 0.12), 0, 0, Math.PI * 2); x.fill();
    }
  }
  for (let i = 0; i < 1500; i++) {
    x.globalAlpha = 0.3; x.fillStyle = i % 2 ? 'rgba(255,240,180,0.9)' : 'rgba(50,36,14,0.8)';
    x.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 3, 1);
  }
  const t = texture(c);
  return (soils[kind] = earthy(new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
}
const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
function bed(kind, x, z, w, d, order = 1) {
  const o = new THREE.Mesh(flat, soil(kind));
  o.position.set(x, 0.004 + order * 0.002, z);
  o.scale.set(w, 1, d);
  o.receiveShadow = true;
  o.renderOrder = order;
  return o;
}

// fresh earth, in furrows along x: laid over a field once it's sown. The picture is fixed to the
// ground, so strips of it laid side by side match up.
let earth = null;
export function tilled() {
  if (!earth) {
    const S = 256, [c, x] = canvas(S), rnd = rand(77), n = 8;
    x.fillStyle = '#5a3d25'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < n; i++) for (let k = 0; k < 190; k++) {
      const h = S / n, side = k % 2, px = rnd() * S, w = 5 + rnd() * 13;
      x.globalAlpha = 0.5; x.fillStyle = side ? ['#7d5836', '#8a633f'][k % 4 >> 1] : ['#3f2917', '#472f1b'][k % 4 >> 1];
      for (const ox of [-S, 0]) { x.beginPath(); x.ellipse(px + ox + S * (px < S / 2 ? 1 : 0), (i + (side ? 0.3 : 0.78)) * h + (rnd() - 0.5) * h * 0.2, w, h * (0.1 + rnd() * 0.12), 0, 0, Math.PI * 2); x.fill(); }
    }
    earth = texture(c, true);
  }
  return earthy(new THREE.MeshStandardMaterial({ map: earth, transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
}
// a strip of it from x0 to x1 in small steps, so it can be laid bit by bit (setDrawRange, 6 a step)
export function strip(x0, x1, z0, z1, material) {
  const n = Math.max(1, Math.ceil(Math.abs(x1 - x0) / 0.05)), p = [], q = [], uv = [], index = [], east = x1 > x0;
  for (let i = 0; i <= n; i++) for (const z of [z0, z1]) { const x = x0 + ((x1 - x0) * i) / n; p.push(x, 0, z); q.push(0, 1, 0); uv.push(x / 0.92, z / 0.92); }
  for (let i = 0; i < n; i++) { const a = i * 2; index.push(...(east ? [a, a + 1, a + 2, a + 2, a + 1, a + 3] : [a, a + 2, a + 1, a + 2, a + 3, a + 1])); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  const m = new THREE.Mesh(g, material);
  m.position.y = 0.008; m.receiveShadow = true; m.renderOrder = 2;
  m.userData.steps = n;
  return m;
}

const APPLE = ['#ffffff', '#f0f4b0', '#d0f0c0'].map((c) => new THREE.Color(c));
// one 10-acre field, `size` across with its middle at x, z: the stand-ins for everything that is
// ever on it. userData.part says when each shows (season.js): crop, young, stub, bales, fruit
export function field(kind, x, z, size, seed) {
  const rnd = rand(seed + 1), out = [], s = size * 0.9, half = s / 2, dense = Math.min(1, 0.62 + size * 0.3);
  const add = (name, a, b, k, turn = 0, part) => { const o = sprout(name, x + a, 0.006, z + b, k, turn); o.userData.part = part; out.push(o); return o; };
  // rows along x: `gap` between rows, `step` along each. every spot has each of `names` on it
  const rows = (names, gap, step, wave) => {
    const n = Math.max(1, Math.round(s / gap)), m = Math.max(1, Math.round(s / step));
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const a = -half + ((j + 0.5) / m) * s + (rnd() - 0.5) * 0.02, b = -half + ((i + 0.5) / n) * s + (rnd() - 0.5) * wave, tall = 0.88 + rnd() * 0.24, turn = (rnd() < 0.5 ? Math.PI : 0) + (rnd() - 0.5) * 0.15;
      for (const [part, name, k] of names) add(name, a, b, k, turn, part).scale.y *= tall;
    }
  };
  if (kind === 'wheat') rows([['crop', 'wheat', 1.02], ['young', 'young', 0.95], ['stub', 'stubble', 0.95]], 0.115 / dense, 0.235 / dense, 0.02);
  else if (kind === 'corn') rows([['crop', 'corn', 0.98 * dense], ['young', 'young', 1.05], ['stub', 'cornStubble', 0.98 * dense]], 0.23 / dense, 0.27 / dense, 0.01);
  else if (kind === 'orchard') {
    const n = size > 0.75 ? 2 : 1;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const a = n === 1 ? 0 : (i - 0.5) * s * 0.54 + (rnd() - 0.5) * 0.05, b = n === 1 ? 0 : (j - 0.5) * s * 0.54 + (rnd() - 0.5) * 0.05, k = (n === 1 ? 1 : 0.92) * dense * (0.92 + rnd() * 0.16), turn = rnd() * 6.28;
      add('fruitTree', a, b, k, turn, 'tree').userData.tint = APPLE[(rnd() * 3) | 0];
      add('fruit', a, b, k, turn, 'fruit');
    }
    for (let i = 0; i < 9 * size; i++) add(i % 4 ? 'grassTuft' : 'daisies', (rnd() - 0.5) * s, (rnd() - 0.5) * s, 0.8 + rnd() * 0.4, rnd() * 6);
  } else if (kind === 'hay') {
    rows([['crop', 'hayGrass', 1]], 0.165 / dense, 0.25 / dense, 0.05);
    const k = Math.min(1, 0.5 + size * 0.45);
    for (const [a, b] of size > 0.75 ? [[-0.3, -0.24], [0.2, -0.26], [-0.18, 0.25], [0.32, 0.23]] : [[-0.2, -0.22], [0.2, 0.18]]) add('bale', a * s, b * s, k * (0.95 + rnd() * 0.12), (rnd() - 0.5) * 0.7, 'bales');
    for (let i = 0; i < 26 * size * size; i++) add('stubble', (rnd() - 0.5) * s * 0.9, (Math.floor(rnd() * 6) + 0.5) / 6 * s - half, 0.8, 0, 'stub').userData.tint = new THREE.Color('#eef0a0');
  }
  return out;
}

// how a crop's color turns as it ripens: what its painted colors are multiplied by
const color = (r, g, b) => new THREE.Color(r, g, b);
const TURN = {
  wheat: [color(0.3, 0.95, 0.75), color(1, 1, 1)], corn: [color(0.95, 1, 0.85), color(1.9, 1.15, 0.8)], hay: [color(1.25, 0.92, 0.75), color(1, 1, 1)],
  bloom: [color(1, 0.72, 0.84), color(1, 0.72, 0.84)], cherry: [color(0.75, 0.55, 0.12), color(0.42, 0.012, 0.03)], apple: [color(0.42, 0.62, 0.1), color(0.85, 0.035, 0.02)],
};

// ---- the farm --------------------------------------------------------------------------------
// drop(o): the view's way of making something new land with a bounce. herd: herd.js
const SEASONS = globalThis.BF ? globalThis.BF.SEASONS : [];
const FIELDS = ['hay', 'wheat', 'corn', 'orchard'];
export function createFarmyard({ parcel, name, color, seat, herd, drop, now }) {
  const y = parcel.yard, [cx, cz] = at(y.u, y.v), plot = { x: cx, z: cz, w: y.w * IN, d: y.d * IN };
  const group = new THREE.Group();
  group.position.set(plot.x, LEVEL, plot.z);
  const fx = plot.w / 2, fz = plot.d / 2, tone = new THREE.Color(color), rnd = rand(seat * 13 + 5);

  // the fence goes all the way round the parcel, its rails in the farmer's color
  const still = new THREE.Group();
  still.position.set(-plot.x, 0, -plot.z); // (this one is laid out from the board's middle)
  const pts = shrink(parcel.poly, 0.01).map(([u, v]) => at(u, v));
  pts.forEach(([ax, az], k) => {
    const [bx, bz] = pts[(k + 1) % pts.length], len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 0.86)), turn = Math.atan2(-(bz - az), bx - ax);
    for (let q = 0; q < n; q++) {
      const t = (q + 0.5) / n;
      still.add(sprout('fencePost', ax + ((bx - ax) * q) / n, 0, az + ((bz - az) * q) / n, 1.12, rnd() * 6));
      const r = sprout('fenceRails', ax + (bx - ax) * t, 0, az + (bz - az) * t, 1.12, turn, tone);
      r.scale.x = len / n / 0.36;
      still.add(r);
    }
  });
  // outside the fields: a wind pump, and a few trees where there is room
  const [px, pz] = at(...parcel.pump), pumpTurn = 0.35 + seat * 0.07;
  still.add(sprout('windpump', px, 0, pz, 1.05, pumpTurn));
  for (let k = 0, trees = 0; k < 160 && trees < 5; k++) {
    const us = parcel.poly.map((p) => p[0]), vs = parcel.poly.map((p) => p[1]);
    const u = Math.min(...us) + rnd() * (Math.max(...us) - Math.min(...us)), v = Math.min(...vs) + rnd() * (Math.max(...vs) - Math.min(...vs)), [x, z] = at(u, v);
    if (!inside(parcel.poly, u, v) || fromEdge(parcel.poly, x, z) < 0.3 || fromWater(x, z) < 0.3 || Math.hypot(x - px, z - pz) < 0.6) continue;
    if (Math.abs(x - plot.x) < fx + 0.2 && Math.abs(z - plot.z) < fz + 0.2) continue;
    still.add(sprout(trees % 2 ? 'leafyTwin' : 'leafyRound', x, 0, z, 0.72 + rnd() * 0.2, rnd() * 6));
    trees++;
  }
  // the farmyard: the house with its porch to the south, a flag, and a sign with the farmer's name
  const hx = plot.x - fx + 0.52, hz = plot.z - fz + 0.42;
  still.add(sprout('farmhouse', hx, 0, hz, 1.12), sprout('houseRoof', hx, 0, hz, 1.12, 0, tone));
  plant(still);
  group.add(still);
  const wide = Math.min(plot.w + 0.1, 3.1);
  group.add(bed('yard', -fx + wide / 2 - 0.1, -fz + 0.6, wide, 1.15, 0));
  const pole = flag(color, 1.0, 0.44);
  pole.position.set(fx - 0.25, 0, -fz + 0.2);
  group.add(pole);
  const sign = single('signFrame'), face = words(name, 1.0, 0.3, { upright: true, color: '#fff', bg: color });
  sign.position.set(-fx + 1.5, 0, -fz + 0.12);
  face.position.set(sign.position.x, 0.1875 * K, sign.position.z + 0.016);
  const back = face.clone(); // (the trucks see it from behind, too)
  back.position.z = sign.position.z - 0.02;
  back.rotation.y = Math.PI;
  group.add(sign, face, back);
  // the pump's wheel hangs where PUMP_HUB says in tools/farms/scenery/farm.py
  const wheel = single('pumpWheel'), k = 1.05 * K;
  wheel.scale.setScalar(k);
  wheel.rotation.order = 'YXZ';
  wheel.rotation.y = pumpTurn;
  wheel.position.set(px - plot.x + Math.sin(pumpTurn) * 0.034 * k, 0.47 * k, pz - plot.z + Math.cos(pumpTurn) * 0.034 * k);
  group.add(wheel);

  // ---- what the farm owns ------------------------------------------------------------------------
  let items = new THREE.Group(), own = null;
  let fields = [], runs = [], crops = {}, machines = {};
  let year = { pos: 0, done: {} }, show = null, last = null; // show: fieldwork.js, while it has a crop
  let cattle = [], meadow = 0;
  let shown = looks(year, SEASONS), want = shown;
  group.add(items);
  function set(next, grow) {
    const prev = own;
    own = Object.assign({}, next);
    group.remove(items);
    for (const r of runs) if (r.earth) r.earth.geometry.dispose();
    uproot(items);
    items = new THREE.Group();
    group.add(items);
    const { w, d } = plot, list = [];
    for (const k of ['hay', 'wheat', 'corn', 'orchard']) for (let n = 0; n < own[k]; n++) list.push({ k, n, fresh: grow && prev && n >= prev[k] });
    // fields fill a grid to the right of the house; cattle get the bottom strip
    const cows = Math.min(own.cattle, 14), pasture = cows ? Math.min(1.1, d * 0.3) : 0;
    meadow = pasture;
    const areaW = w - 0.3, areaD = Math.max(0.7, d - 1.1 - pasture), n = Math.max(1, list.length);
    let cols = Math.ceil(Math.sqrt((n * areaW) / Math.max(0.5, areaD)));
    cols = Math.max(1, Math.min(n, cols));
    const size = Math.min(areaW / cols, areaD / Math.ceil(n / cols), 1.3);
    const beds = [];
    fields = []; crops = { hay: [], wheat: [], corn: [], orchard: [] }; machines = {};
    show = null;
    const grown = (it, i, x, z, at) => {
      const out = field(it.k, x, z, size, i * 7 + seat);
      for (const o of out) { o.userData.x = o.position.x + at[0]; o.userData.z = o.position.z + at[1]; if (o.userData.part) crops[it.k].push(o); }
      return out;
    };
    list.forEach((it, i) => {
      const x = -areaW / 2 + size * ((i % cols) + 0.5) + (areaW - cols * size) / 2, z = -d / 2 + 1.05 + size * (Math.floor(i / cols) + 0.5);
      beds.push([x, z]);
      fields.push({ kind: it.k, x, z, size, row: Math.floor(i / cols) });
      const ground = bed(it.k, 0, 0, size * 0.99, size * 0.99);
      if (!it.fresh) { ground.position.x = x; ground.position.z = z; items.add(ground, ...grown(it, i, x, z, [0, 0])); return; }
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.add(ground, ...grown(it, i, 0, 0, [x, z]));
      plant(g);
      items.add(g);
      drop(g);
    });
    // fields of one crop next to each other are worked as one, and share one sheet of fresh earth
    runs = [];
    for (const f of fields) {
      const r = runs[runs.length - 1], h = size * 0.46;
      if (r && r.kind === f.kind && r.row === f.row) r.x1 = f.x + h;
      else runs.push({ kind: f.kind, row: f.row, x0: f.x - h, x1: f.x + h, z0: f.z - h, z1: f.z + h });
    }
    for (const r of runs) if (r.kind === 'wheat' || r.kind === 'corn') items.add(r.earth = strip(r.x0, r.x1, r.z0, r.z1, soils[r.kind + seat] || (soils[r.kind + seat] = tilled())));
    // open grass wherever there is no field
    const r = rand(seat + 40);
    for (let i = 0; i < 26 * w * d / 6; i++) {
      const x = (r() - 0.5) * w, z = -d / 2 + 1.1 + r() * (d - 1.15);
      if (beds.some(([a, b]) => Math.abs(a - x) < size / 2 && Math.abs(b - z) < size / 2)) continue;
      items.add(sprout(i % 9 ? 'grassTuft' : 'daisies', x, 0, z, 0.8 + r() * 0.5, r() * 6));
    }
    if (cows) items.add(sprout('trough', w / 2 - 0.3, 0, d / 2 - 0.14, 1.1, 0));
    plant(items);
    for (const k of FIELDS) dress(k);
    const t = now();
    herd.set('farm' + seat, cattle = Array.from({ length: cows }, (_, k) => ({
      x: plot.x - w / 2 + 0.35 + ((k * 0.61) % (w - 0.7)), z: plot.z + d / 2 - pasture / 2 - 0.1 + ((k % 3) - 1) * pasture * 0.25, y: LEVEL,
      turn: (k % 2 ? 1.2 : 1.9) + (k % 5) * 0.12, reach: 0.12, red: k % 4 === 2, size: k % 7 === 5 ? 0.68 : 0.95,
      born: grow && prev && k >= Math.min(prev.cattle, 14) ? t : undefined,
    })));
    const park = (what, x) => { const o = single(what), g = new THREE.Group(); g.add(o); g.position.set(-w / 2 + x, 0, -d / 2 + 0.68); g.rotation.y = 0.12; items.add(g); machines[what] = g; if (prev && !prev[what] && grow) drop(g); };
    if (own.tractor) park('tractor', 1.36);
    if (own.harvester) park('harvester', 2.08);
  }

  // ---- the crops through the year ---------------------------------------------------------------
  const o = new THREE.Object3D(), q = new THREE.Quaternion(), axis = new THREE.Vector3(), tint = new THREE.Color();
  // one copy of a model, at a share of its full width and height; tip: it's keeling over this far,
  // about the axis `way`. (what isn't there has no size)
  function pose(s, wide, tall = wide, tip = 0, way = 0, dx = 0, dy = 0, dz = 0) {
    const { im, i } = s.userData, there = tall > 0.004;
    s.userData.there = there;
    o.position.set(s.position.x + dx, s.position.y + dy, s.position.z + dz);
    o.quaternion.copy(s.quaternion);
    if (tip) o.quaternion.premultiply(q.setFromAxisAngle(axis.set(Math.sin(way), 0, Math.cos(way)), tip));
    if (there) o.scale.set(s.scale.x * wide, s.scale.y * tall, s.scale.z * wide); else o.scale.setScalar(1e-5);
    o.updateMatrix();
    im.setMatrixAt(i, o.matrix);
    im.instanceMatrix.needsUpdate = true;
  }
  const paint = (s, name, ripe) => { const [a, b] = TURN[name]; s.userData.im.setColorAt(s.userData.i, tint.copy(a).lerp(b, ripe)); s.userData.im.instanceColor.needsUpdate = true; };
  // draws one crop the way it looks now. (while fieldwork.js has it: each plant as far along as
  // the machine has got, and leaning as it's cut)
  function dress(kind) {
    const list = crops[kind], at = show && show.kinds[kind], ims = new Set();
    for (const s of list || []) {
      const part = s.userData.part, u = at ? at.share(s) : 0, l = at ? between(at.from, at.to, u) : shown[kind];
      ims.add(s.userData.im);
      if (part === 'crop') { pose(s, l.crop > 0 ? 0.6 + 0.4 * l.crop : 0, l.crop, at && at.cut && u < 1 ? Math.sin(u * 3.14) * 0.9 : 0, at && at.cut ? at.cut(s) : 0); paint(s, kind, l.ripe); }
      else if (part === 'young' || part === 'stub') pose(s, Math.min(1, l[part] * 1.6), l[part]);
      else if (part === 'fruit') { pose(s, l.fruit > 0 ? 0.86 + 0.14 * l.fruit : 0); if (l.on) paint(s, l.on, l.ripe); }
      else if (part === 'bales' && !(at && at.bales)) pose(s, l.bales);
    }
    for (const im of ims) im.visible = false;
    for (const l of Object.values(crops)) for (const s of l) if (s.userData.there !== false) s.userData.im.visible = true;
    for (const r of runs) if (r.kind === kind && r.earth) {
      const till = at ? (at.lays ? (at.whole >= 1 ? 1 : 0) : at.from.till + (at.to.till - at.from.till) * at.whole) : shown[kind].till;
      r.earth.visible = till > 0.01;
      r.earth.material.opacity = till;
    }
  }
  // the farmer has got to another week (or has harvested): { pos, done }. The crops grow into it
  function season(y, instant) {
    year = { pos: y.pos, done: { ...y.done } };
    want = looks(year, SEASONS);
    if (instant) { shown = want; for (const k of FIELDS) dress(k); }
  }
  // fieldwork.js takes over some crops, and gives them back as they are now
  function work(s) { show = s; if (!s) { shown = want; for (const k of FIELDS) dress(k); } }
  function tick(t) {
    wheel.rotation.z = -t * 1.6 - seat;
    const dt = last === null ? 0 : Math.min(0.1, t - last);
    last = t;
    if (show || shown === want || !dt) return;
    const u = 1 - Math.exp(-dt * 3);
    let far = 0;
    const next = {};
    for (const k of FIELDS) {
      next[k] = between(shown[k], want[k], u);
      const off = Math.max(...['crop', 'ripe', 'young', 'stub', 'till', 'bales', 'fruit'].map((q) => Math.abs(next[k][q] - want[k][q])));
      if (off < 0.01) next[k] = want[k];
      else far = Math.max(far, off);
    }
    const before = shown;
    shown = far ? next : want;
    for (const k of FIELDS) if (before[k] !== shown[k] && crops[k] && crops[k].length) dress(k);
  }
  function dispose() { uproot(group); herd.set('farm' + seat, []); }
  return {
    group, plot, set, tick, dispose, color, season, work, dress, pose, runs: () => runs, fields: () => fields, crops: () => crops, machines: () => machines,
    looks: () => shown, next: (y) => looks(y, SEASONS), cattle: () => cattle, meadow: () => meadow, graze: (list) => herd.set('farm' + seat, list || cattle),
  };
}
