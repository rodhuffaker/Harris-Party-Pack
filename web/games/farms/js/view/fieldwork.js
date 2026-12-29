// Game of Farms — planting and harvesting, played out on a farm: the tractor and seeder in
// spring; at harvest the combine and its grain wagon, the hay mown and baled, the fruit shaken
// down into crates, and calves up the ramp of the cattle trailer. Each show hides the farm's own
// parked machine, works every field of its crop at once, and leaves the field as it should be.
import * as THREE from '../vendor/three.module.min.js';
import { LEVEL } from './land.js';
import { K, single, sprout, plant, uproot } from './models.js';
import { rand } from './paint.js';
import { lanes, gone, spent } from './season.js';
import { strip, tilled } from './farmyard.js';

const WORK = 0.52;                 // how wide a strip a machine works, full size
const soft = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const pop = (u) => { if (u <= 0) return 0; if (u >= 1) return 1; const b = u - 1; return Math.max(0.01, 1 + 2.7 * b * b * b + 1.7 * b * b); };
// where things are on the machines (tools/farms/scenery/): the tractor's hitch and nose, the
// seeder's discs, the baler's pickup and gate, the combine's cutter, spout and straw hood
const HITCH = 0.106 * K, NOSE = 0.098 * K, MOWN = 0.142 * K, DISCS = HITCH + 0.12 * K, GATE = HITCH + 0.185 * K, DRUM = HITCH + 0.13 * K;
const CUTTER = 0.15 * K, SPOUT = [-0.122 * K, 0.144 * K, 0.058 * K], HOOD = 0.125 * K;

// ---- bits that fly: chaff, dust, clods and grain ---------------------------------------------------
export function createBits(scene) {
  const MOST = 420, geo = new THREE.OctahedronGeometry(0.02, 0);
  const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.9 }), MOST);
  im.frustumCulled = false; im.count = 0; im.castShadow = false;
  im.setColorAt(0, new THREE.Color('#fff'));
  scene.add(im);
  const list = [], o = new THREE.Object3D();
  // v: how fast it sets off. g: how it falls (dust hardly does). life in seconds
  function throwOne(x, y, z, vx, vy, vz, color, { g = 3, life = 0.8, size = 1, floor = LEVEL, t }) { if (list.length < MOST) list.push({ x, y, z, vx, vy, vz, color, g, life, size, floor, t0: t, spin: Math.random() * 6 }); }
  function tick(t) {
    let n = 0;
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i], a = t - p.t0;
      if (a > p.life || a < 0) { list.splice(i, 1); continue; }
      o.position.set(p.x + p.vx * a, Math.max(p.floor, p.y + p.vy * a - (p.g * a * a) / 2), p.z + p.vz * a);
      o.rotation.set(p.spin + a * 7, p.spin * 2 + a * 5, 0);
      o.scale.setScalar(p.size * Math.min(1, (1 - a / p.life) * 3));
      o.updateMatrix();
      im.setMatrixAt(n, o.matrix);
      im.setColorAt(n++, p.color);
    }
    im.count = n;
    if (n) { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
  }
  return { throwOne, tick, clear() { list.length = 0; im.count = 0; } };
}
const C = Object.fromEntries(Object.entries({ straw: '#e8c25a', gold: '#f0b53a', corn: '#ffcf33', husk: '#b9c85e', grass: '#8fbd4a', soil: '#5a3d25', dust: '#c9ab7a', cherry: '#8e0f22', apple: '#d3271d', leaf: '#5f9a3c' }).map(([k, v]) => [k, new THREE.Color(v)]));
const pick = (...a) => a[(Math.random() * a.length) | 0];

// a machine (its parts already in a group), somewhere along its lanes
function put(o, path, d, k, bob = 0) {
  const p = path.at(d);
  o.position.set(p.x, 0.012 + bob, p.z);
  o.rotation.y = path.facing(d);
  o.scale.setScalar(k);
}
// something towed: its hitch on the tractor's, its wheels following round
function tow(o, path, d, k, axle, bob = 0) {
  const p = path.at(d), a = path.facing(d), hx = p.x - Math.cos(a) * HITCH * k, hz = p.z + Math.sin(a) * HITCH * k, r = path.at(d - (HITCH + axle) * k);
  o.position.set(hx, 0.012 + bob, hz);
  o.rotation.y = Math.atan2(-(hz - r.z), hx - r.x);
  o.scale.setScalar(k);
}
const load = (name, y, parent, color) => {   // what fills a wagon: grows upward from its floor
  const m = new THREE.Mesh(single(name).geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, color }));
  m.scale.set(K, 0.001, K);
  m.position.y = y * K;
  m.receiveShadow = true;
  parent.add(m);
  return m;
};

// ---- the shows ---------------------------------------------------------------------------------------
// farm: farmyard.js. what: 'sow', or the crop to harvest. after: the farmer's year once it's done.
// Returns { long: seconds, money: when the pay should land, spot: [x, z] for it (in the world),
// box: what to have in the picture, tick(age), end() }, or null when there is nothing to do.
export function startWork({ farm, what, after, hear, bits, now, truck }) {
  const make = { sow: sowing, hay: haying, wheat: combining, corn: combining, orchard: picking, cattle: selling }[what];
  const props = new THREE.Group();
  const s = make({ farm, crop: what, to: farm.next(after), props, hear: hear || (() => {}), bits, now, truck });
  if (!s) return null;
  farm.group.add(props);
  if (s.kinds) farm.work(s);
  const own = farm.machines(), parked = s.machine && own[s.machine];
  if (parked) parked.visible = false;
  const [px, pz] = [farm.plot.x, farm.plot.z];
  s.spot = clear(s, farm, what);
  s.size = Math.max(0.6, Math.min(1, (s.box.z1 - s.box.z0) / 1.3));   // (how big the money is, so it doesn't hide a small field)
  s.spot = [s.spot[0] + px, s.spot[1] + pz];
  const { x0, x1, z0, z1 } = s.box;
  s.box = { x0: x0 + px, x1: x1 + px, z0: z0 + pz, z1: z1 + pz };
  let over = false;
  const play = s.tick;
  s.tick = (age) => { if (over) return; play(age); if (s.kinds) for (const k of Object.keys(s.kinds)) farm.dress(k); };
  s.end = () => {
    if (over) return;
    over = true;
    if (parked) parked.visible = true;
    if (s.done) s.done();
    farm.group.remove(props);
    uproot(props);
    props.traverse((o) => { if (o.userData.steps) o.geometry.dispose(); });
    farm.season(after);
    if (s.kinds) farm.work(null);
  };
  s.tick(0);
  return s;
}
// the emptiest spot for the money to land on: among what was harvested, or just in front of it
// where nothing else grows
function clear(s, farm, what) {
  const b = s.box, { x0, x1, z0, z1 } = s.landing || { ...b, z1: Math.min(farm.plot.d / 2, b.z1 + 0.6) };
  const crops = farm.fields().filter((f) => f.kind !== what);
  const stuff = what === 'cattle' ? s.stuff : s.stuff.concat(farm.cattle().map((c) => [c.x - farm.plot.x, c.z - farm.plot.z, 0.3]));
  let best = null, most = -1e9;
  for (let i = 0; i <= 12; i++) for (let j = 0; j <= 8; j++) {
    const x = x0 + 0.3 + ((x1 - x0 - 0.6) * i) / 12, z = z0 + 0.3 + ((z1 - z0 - 0.6) * j) / 8;
    const room = Math.min(0.75, ...stuff.map(([a, b, r]) => Math.hypot(a - x, b - z) - r), ...crops.map((f) => Math.max(Math.abs(f.x - x), Math.abs(f.z - z)) - f.size / 2));
    const score = room * 3 - Math.abs(x - (x0 + x1) / 2) * 0.12 + (z - z0) * 0.08;
    if (score > most) { most = score; best = [x, z]; }
  }
  return best;
}
const around = (runs) => ({ x0: Math.min(...runs.map((r) => r.x0)), x1: Math.max(...runs.map((r) => r.x1)), z0: Math.min(...runs.map((r) => r.z0)), z1: Math.max(...runs.map((r) => r.z1)) });
// each run of fields with its lanes, its machine's size, and how long the longest takes
function plan(runs, reach) {
  const jobs = runs.map((r) => { const n = Math.max(2, Math.ceil((r.z1 - r.z0) / WORK - 0.15)), k = Math.min(1, (r.z1 - r.z0) / n / WORK); return { r, k, path: lanes(r, WORK, reach * k) }; });
  const far = Math.max(...jobs.map((j) => j.path.long));
  return { jobs, busy: Math.max(2.4, Math.min(4.2, far / 1.5)) };
}
const inside = (r, s) => { const { x, z } = s.userData; return x > r.x0 - 0.06 && x < r.x1 + 0.06 && z > r.z0 - 0.06 && z < r.z1 + 0.06; };
// when (in seconds) the part `ahead` of a machine gets to each plant, kept with the plant
function timetable(farm, kinds, jobs, busy, ahead) {
  const all = farm.crops();
  for (const kind of kinds) for (const s of all[kind]) {
    const j = jobs.find((q) => q.r.kind === kind && inside(q.r, s)) || jobs[0], a = ahead * j.k;
    const d = j.path.when(s.userData.x, s.userData.z, a);
    s.userData.at = spent(Math.min(1, d / j.path.long)) * busy + Math.max(0, d - j.path.long) * 0.4;
    s.userData.way = j.path.row(s.userData.z).d;
  }
}
// a sound each time a machine starts on another lane
function turning(jobs, busy, was, age, hear, what) {
  const n = jobs.reduce((q, j) => q + j.path.rows.filter((r) => gone(age / busy) * j.path.long >= r.from).length, 0);
  if (n > was.n) hear(what);
  was.n = n;
}

// spring: a tractor with a seeder goes up and down; dark earth and seedlings come up behind it
function sowing({ farm, to, props, hear, bits, now }) {
  const runs = farm.runs().filter((r) => r.kind !== 'orchard');
  if (!runs.length) return null;
  const { jobs, busy } = plan(runs, 0.05), from = farm.looks(), long = busy + 0.9;
  timetable(farm, ['hay', 'wheat', 'corn'], jobs, busy, -DISCS);
  const earth = tilled(), was = { n: 0 }, half = {};
  for (const j of jobs) {
    j.tractor = single('tractor'); j.seeder = single('seeder');
    j.a = new THREE.Group(); j.b = new THREE.Group();
    j.a.add(j.tractor); j.b.add(j.seeder);
    props.add(j.a, j.b);
    if (j.r.kind === 'hay') { j.strips = []; continue; }
    j.strips = j.path.rows.map((q) => { const m = strip(q.d > 0 ? j.r.x0 : j.r.x1, q.d > 0 ? j.r.x1 : j.r.x0, q.z - j.path.gap / 2, q.z + j.path.gap / 2, earth); m.geometry.setDrawRange(0, 0); return m; });
    props.add(...j.strips);
  }
  let age = 0;
  const share = (s) => soft(0.12, 0.6, age - s.userData.at);
  for (const k of ['hay', 'wheat', 'corn']) half[k] = { from: from[k], to: to[k], share, lays: true, get whole() { return age >= long - 0.02 ? 1 : 0; } };
  half.orchard = { from: from.orchard, to: to.orchard, share: () => soft(busy * 0.25, busy * 0.8, age), whole: 0 };
  return {
    kinds: half, machine: 'tractor', box: around(runs), stuff: [], long, money: long, busy, engine: 'tractor',
    tick(t) {
      age = t;
      for (const j of jobs) {
        const d = gone(t / busy) * j.path.long, moving = t < busy, bob = moving ? Math.sin(t * 34) * 0.004 : 0;
        put(j.a, j.path, d, j.k, bob);
        tow(j.b, j.path, d, j.k, 0.062 * K, -bob * 0.6);
        j.path.rows.forEach((q, i) => {
          const m = j.strips[i];
          if (!m) return;
          // (from the end of the field, as far as the discs have got)
          const past = i === j.path.n - 1 ? Math.max(0, t - busy) * 1.5 : 0, laid = d + past - q.from - DISCS * j.k + Math.abs(q.a - (q.d > 0 ? j.r.x0 : j.r.x1));
          m.geometry.setDrawRange(0, 6 * Math.round(m.userData.steps * Math.min(1, Math.max(0, laid / (j.r.x1 - j.r.x0)))));
        });
        if (moving && Math.random() < 0.7) {
          const p = j.path.at(d - DISCS * j.k), a = j.path.facing(d);
          bits.throwOne(farm.plot.x + p.x + (Math.random() - 0.5) * 0.1, LEVEL + 0.03, farm.plot.z + p.z + (Math.random() - 0.5) * j.path.gap * 0.8, -Math.cos(a) * 0.4, 0.4 + Math.random() * 0.5, Math.sin(a) * 0.4, pick(C.soil, C.soil, C.dust), { t: now(), life: 0.5, size: 0.7 + Math.random() * 0.6 });
        }
      }
      turning(jobs, busy, was, t, hear, 'plant');
    },
  };
}

// wheat and corn: the combine eats its way up and down, blowing chaff out behind, then pours the
// grain into a wagon
function combining({ farm, crop, to, props, hear, bits, now }) {
  const runs = farm.runs().filter((r) => r.kind === crop);
  if (!runs.length) return null;
  const { jobs, busy } = plan(runs, 0.12 * K), corn = crop === 'corn', stuff = [];
  timetable(farm, [crop], jobs, busy, CUTTER);
  const filled = busy + 1.15;
  for (const j of jobs) {
    j.g = new THREE.Group(); j.g.add(single('harvester'));
    const end = j.path.at(j.path.long), k = j.k;
    j.mouth = [end.x - SPOUT[0] * k, SPOUT[1] * k, end.z + SPOUT[2] * k];
    j.wagon = new THREE.Group();
    j.wagon.position.set(j.mouth[0] + 0.05 * k, 0.012, j.mouth[2] + 0.115 * K * k);
    j.wagon.rotation.y = Math.PI;
    j.wagon.userData.k = k;
    j.wagon.add(single('grainWagon'));
    j.heap = load(corn ? 'cobs' : 'grain', 0.05, j.wagon, corn ? '#ffc21f' : '#f2b13c');
    props.add(j.g, j.wagon);
    // the wagon comes once the ground it stands on is cut
    const d = Math.max(...[-0.2, 0.2].map((x) => j.path.when(j.wagon.position.x + x * k, j.wagon.position.z, -HOOD * k)));
    j.comes = Math.min(busy - 0.35, spent(Math.min(1, d / j.path.long)) * busy + 0.2);
    stuff.push([j.wagon.position.x, j.wagon.position.z, 0.32 * k], [end.x, end.z, 0.42 * k], [end.x - 0.3 * k, end.z, 0.3 * k]);
  }
  let age = 0;
  const was = { n: 0 }, from = farm.looks()[crop];
  const at = { from, to: to[crop], share: (s) => soft(-0.03, 0.13, age - s.userData.at), cut: (s) => (s.userData.way > 0 ? 0 : Math.PI), get whole() { return soft(busy * 0.5, busy, age); } };
  return {
    kinds: { [crop]: at }, machine: 'harvester', box: around(runs), stuff, long: filled, money: filled - 0.1, busy, engine: 'harvester',
    tick(t) {
      age = t;
      for (const j of jobs) {
        const d = gone(t / busy) * j.path.long, k = j.k, moving = t < busy;
        put(j.g, j.path, d, k, moving ? Math.sin(t * 30) * 0.004 : Math.sin(t * 40) * 0.0015);
        j.wagon.scale.setScalar(Math.max(0.001, pop((t - j.comes) / 0.45)) * k);
        const a = j.path.facing(d), p = j.path.at(d), X = farm.plot.x + p.x, Z = farm.plot.z + p.z, c = Math.cos(a), s = -Math.sin(a);
        if (moving && t > 0.1) {
          for (let q = 0; q < 2; q++) bits.throwOne(X - c * HOOD * k, LEVEL + 0.2 * k, Z - s * HOOD * k, -c * (0.5 + Math.random() * 0.5) + (Math.random() - 0.5) * 0.4, 0.3 + Math.random() * 0.4, -s * (0.5 + Math.random() * 0.5) + (Math.random() - 0.5) * 0.5, corn ? pick(C.husk, C.straw) : pick(C.straw, C.gold, C.dust), { t: now(), life: 0.75, g: 2.2, size: 0.6 + Math.random() * 0.7 });
          const w = (Math.random() - 0.5) * j.path.gap * 0.95;
          bits.throwOne(X + c * CUTTER * k - s * w, LEVEL + 0.1 + Math.random() * 0.1, Z + s * CUTTER * k + c * w, c * 0.25, 0.5 + Math.random() * 0.5, s * 0.25, corn ? pick(C.husk, C.corn) : pick(C.straw, C.gold), { t: now(), life: 0.45, size: 0.8 });
        }
        // the grain, from the spout into the wagon
        const pour = (t - busy - 0.08) / 0.95;
        if (pour > 0 && pour < 0.92) for (let q = 0; q < 5; q++) bits.throwOne(farm.plot.x + j.mouth[0] + (Math.random() - 0.5) * 0.03, LEVEL + j.mouth[1] - Math.random() * 0.05, farm.plot.z + j.mouth[2] + (Math.random() - 0.5) * 0.03, 0.08 + (Math.random() - 0.5) * 0.12, 0.05, 0.85 * Math.sqrt(k) + (Math.random() - 0.5) * 0.15, corn ? C.corn : C.gold, { t: now(), life: 0.27, g: 5, size: 0.75, floor: LEVEL + 0.13 * K * k * 0.7 });
        j.heap.scale.y = K * Math.max(0.001, soft(0.1, 1, pour));
      }
      turning(jobs, busy, was, t, hear, 'reap');
    },
  };
}

// hay: a mower on the tractor's nose, and a baler behind it that drops round bales
function haying({ farm, to, props, hear, bits, now }) {
  const runs = farm.runs().filter((r) => r.kind === 'hay');
  if (!runs.length) return null;
  const { jobs, busy } = plan(runs, 0.15 * K), long = busy + 0.75, stuff = [];
  timetable(farm, ['hay'], jobs, busy, MOWN);
  const bales = farm.crops().hay.filter((s) => s.userData.part === 'bales');
  for (const j of jobs) {
    j.a = new THREE.Group(); j.b = new THREE.Group();
    const m = single('mower');
    m.position.x = NOSE;
    j.a.add(single('tractor'), m); j.b.add(single('baler'));
    props.add(j.a, j.b);
    const end = j.path.at(j.path.long);
    stuff.push([end.x, end.z, 0.4 * j.k], [end.x + 0.5 * j.k, end.z, 0.35 * j.k]);
  }
  // each bale rolls out of the gate as the baler goes over its spot, in the middle of the lane
  const drops = bales.map((s) => {
    const j = jobs.find((q) => inside(q.r, s)) || jobs[0], r = j.path.row(s.userData.z), d = j.path.when(s.userData.x, s.userData.z, -GATE * j.k);
    stuff.push([s.userData.x, r.z, 0.2]);
    return { s, r, k: j.k, dz: r.z - s.userData.z, t0: d <= j.path.long ? spent(d / j.path.long) * busy : busy + Math.min(0.3, (d - j.path.long) * 0.5), down: false };
  });
  let age = 0;
  const was = { n: 0 };
  const at = { from: farm.looks().hay, to: to.hay, share: (s) => soft(-0.03, 0.13, age - s.userData.at), cut: (s) => (s.userData.way > 0 ? Math.PI : 0), whole: 1, bales: true };
  return {
    kinds: { hay: at }, machine: 'tractor', box: around(runs), stuff, long, money: long - 0.25, busy, engine: 'tractor',
    // (the bales stay in the lanes until the farm is next looked at)
    tick(t) {
      age = t;
      for (const j of jobs) {
        const d = gone(t / busy) * j.path.long, k = j.k, moving = t < busy, bob = moving ? Math.sin(t * 34) * 0.004 : 0;
        put(j.a, j.path, d, k, bob);
        tow(j.b, j.path, d, k, 0.122 * K, -bob * 0.6);
        if (!moving) continue;
        const a = j.path.facing(d), p = j.path.at(d), c = Math.cos(a), s = -Math.sin(a), w = (Math.random() - 0.5) * j.path.gap * 0.95;
        bits.throwOne(farm.plot.x + p.x + c * MOWN * k - s * w, LEVEL + 0.08, farm.plot.z + p.z + s * MOWN * k + c * w, -c * 0.5, 0.7 + Math.random() * 0.6, -s * 0.5, pick(C.grass, C.grass, C.straw), { t: now(), life: 0.55, size: 0.8 });
        if (Math.random() < 0.5) { const q = j.path.at(d - DRUM * k); bits.throwOne(farm.plot.x + q.x, LEVEL + 0.25 * k, farm.plot.z + q.z, (Math.random() - 0.5) * 0.4, 0.4, (Math.random() - 0.5) * 0.4, C.straw, { t: now(), life: 0.6, g: 2, size: 0.7 }); }
      }
      for (const b of drops) {
        const u = (t - b.t0) / 0.5, e = Math.min(1, Math.max(0, u));
        // out of the drum, down to the ground, and a roll backward to a stop
        const roll = 0.34 * (1 - e) * (1 - e), high = 0.14 * b.k * (1 - soft(0, 0.45, e)) + Math.max(0, Math.sin((e - 0.45) * 9)) * 0.025 * (e > 0.45 ? 1 - e : 0);
        farm.pose(b.s, u <= 0 ? 0 : 0.7 + 0.3 * soft(0, 0.3, e), undefined, 0, 0, b.r.d * roll, high, b.dz);
        if (u > 0.4 && !b.down) { b.down = true; hear('bale'); for (let q = 0; q < 6; q++) bits.throwOne(farm.plot.x + b.s.userData.x + b.r.d * 0.1, LEVEL + 0.03, farm.plot.z + b.r.z, (Math.random() - 0.5) * 0.9, 0.5 + Math.random() * 0.4, (Math.random() - 0.5) * 0.9, pick(C.straw, C.dust), { t: now(), life: 0.45, size: 0.8 }); }
      }
      turning(jobs, busy, was, t, hear, 'reap');
    },
  };
}

// the orchard: tree after tree is shaken, and its fruit drops into the crate at its foot
function picking({ farm, to, props, hear, now, bits }) {
  const list = farm.crops().orchard, trees = list.filter((s) => s.userData.part === 'tree');
  if (!trees.length) return null;
  const fields = farm.fields().filter((f) => f.kind === 'orchard'), looks = farm.looks().orchard, red = looks.on === 'cherry' ? C.cherry : C.apple;
  const spread = Math.min(2.2, 0.6 + trees.length * 0.16), long = 0.35 + spread + 1.35, rnd = rand(trees.length), stuff = [], jobs = [];
  trees.slice().sort((a, b) => a.userData.x - b.userData.x || b.userData.z - a.userData.z).forEach((s, i) => {
    const k = s.scale.x / K, x = s.userData.x + (rnd() - 0.5) * 0.08, z = s.userData.z + 0.27 * k, t0 = 0.35 + (i / Math.max(1, trees.length - 1)) * spread, turn = (rnd() - 0.5) * 0.5;
    const crate = sprout('crate', x, 0.008, z, 1.15 * k, turn), fruit = sprout('crateFruit', x, 0.008, z, 1.15 * k, turn);
    fruit.userData.tint = red;
    props.add(crate, fruit);
    s.userData.t0 = t0;
    stuff.push([s.userData.x, s.userData.z, 0.16 * k], [x, z, 0.13 * k]);
    const falls = Array.from({ length: 9 }, (_, q) => { const f = sprout('oneFruit', x, 0, z, 1.05 * k, q); f.userData.tint = red; props.add(f); const a = rnd() * 6.28, h = rnd(); return { f, t0: t0 + 0.12 + q * 0.055, from: [s.userData.x + Math.cos(a) * 0.17 * k, (0.25 + h * 0.18) * k, s.userData.z + Math.sin(a) * 0.17 * k] }; });
    jobs.push({ s, fruit, falls, t0, x, z, k, n: 0 });
  });
  plant(props);
  for (const s of list) if (s.userData.part === 'fruit') s.userData.t0 = trees.reduce((a, b) => (Math.hypot(b.userData.x - s.userData.x, b.userData.z - s.userData.z) < Math.hypot(a.userData.x - s.userData.x, a.userData.z - s.userData.z) ? b : a)).userData.t0;
  let age = 0;
  return {
    kinds: { orchard: { from: looks, to: { ...to.orchard, fruit: 0 }, share: (s) => (s.userData.part === 'fruit' ? soft(0.1, 0.55, age - s.userData.t0) : 0), whole: 1 } },
    box: around(fields.map((f) => ({ x0: f.x - f.size / 2, x1: f.x + f.size / 2, z0: f.z - f.size / 2, z1: f.z + f.size / 2 }))), stuff, long, money: long - 0.2, busy: long,
    tick(t) {
      age = t;
      for (const j of jobs) {
        const a = t - j.t0;
        farm.pose(j.s, 1, 1, a > 0 && a < 0.75 ? Math.sin(a * 46) * 0.055 * Math.sin((a / 0.75) * 3.14) : 0, j.s.position.x);
        j.falls.forEach((f, q) => {
          const u = (t - f.t0) / 0.42, e = Math.min(1, u);
          if (u <= 0 || u >= 1) { farm.pose(f.f, 0); return; }
          const [x, y, z] = f.from;
          farm.pose(f.f, 1, 1, u * 5, q, (x - j.x) * (1 - e), y * (1 - e * e) + 0.07 * j.k + Math.sin(e * 3.14) * 0.06, (z - j.z) * (1 - e));
          if (q % 5 === 0 && !f.said) { f.said = true; hear('pick'); }
          if (q % 3 === 0 && Math.random() < 0.15) bits.throwOne(farm.plot.x + x, LEVEL + y, farm.plot.z + z, (Math.random() - 0.5) * 0.3, 0.1, (Math.random() - 0.5) * 0.3, C.leaf, { t: now(), life: 0.8, g: 0.8, size: 0.9 });
        });
        farm.pose(j.fruit, soft(0.35, 0.5, a) * 0.98, soft(0.35, 1.05, a));
      }
    },
  };
}

// the cattle sale: calves walk up the ramp into a trailer behind the farmer's pickup
function selling({ farm, props, hear, truck }) {
  const herd = farm.cattle(), deep = farm.meadow();
  if (!herd.length) return null;
  const { w, d } = farm.plot, k = 0.92, z = d / 2 - deep / 2 - 0.1, n = Math.min(7, Math.max(3, herd.length));
  const ramp = -w / 2 + 1.98 * k, foot = 0.33 * K * k, inside = 0.24 * K * k, floor = 0.043 * K * k, hitch = ramp - foot;
  const rig = new THREE.Group(), pickup = truck(farm.color), trailer = single('cattleTrailer');
  trailer.position.x = -0.42;
  rig.add(pickup, trailer);
  rig.position.set(hitch - 0.42 * k, 0.012, z);
  rig.rotation.y = Math.PI;
  rig.scale.setScalar(k);
  props.add(rig);
  const { x: px, z: pz } = farm.plot, gap = 0.46, speed = 0.62;
  let age = 0;
  const calves = Array.from({ length: n }, (_, i) => {
    const off = Math.min(w / 2 - 0.15, ramp + 0.25 + i * gap * speed), said = { yes: false };
    return {
      x: 0, z: 0, y: LEVEL, turn: 0, red: i % 3 === 1,
      going() {
        const wait = Math.max(0, i * gap - (off - ramp - 0.25) / speed), t = age - 0.15 - wait, x = off - Math.max(0, t) * speed;
        if (x < hitch + (foot - inside) * 0.35 + 0.12) return null;
        const up = Math.min(1, Math.max(0, (ramp - x) / (foot - 0.26 * K * k)));
        if (up > 0 && !said.yes) { said.yes = true; if (i % 2 === 0) hear('moo'); }
        return { x: px + x, y: LEVEL + up * floor, z: pz + z + (up > 0 ? 0 : Math.sin(i * 2.1) * 0.04), turn: -Math.PI / 2, size: 0.62 };
      },
    };
  });
  // (the cows keep out of the way behind)
  farm.graze(calves.concat(herd.filter((c) => c.x - px > ramp + 0.5 && Math.abs(c.z - pz - z) > 0.2)));
  const long = 0.4 + (n - 1) * gap + (0.25 + foot) / speed + 0.3;
  return {
    box: { x0: -w / 2, x1: Math.min(w / 2, ramp + 0.75), z0: z - 0.75, z1: z + 0.45 }, landing: { x0: ramp - 1.2, x1: Math.min(w / 2, ramp + 0.9), z0: z - 1.15, z1: z - 0.05 }, stuff: [[ramp - 0.5, z, 0.3], [ramp, z, 0.2]], long, money: long - 0.2, busy: long,
    tick(t) { age = t; rig.position.y = 0.012 + (Math.sin(t * 40) * 0.0012); },
    done() { farm.graze(null); },
  };
}
