// Game of Farms — the four ridges you can rent for grazing. Each is forest until somebody first
// rents it: then its trees are felled one after another from end to end, the undergrowth goes,
// and grass comes up for the cattle. It stays pasture for the rest of the game.
import * as THREE from '../vendor/three.module.min.js';
import { IN, RIDGE_LAND, RIDGE_SPOTS, RIVER_W, CANAL_W, MILLS, at, river, canal, height, fromWater, ridgeAt } from './land.js';
import { sprout, plant } from './models.js';
import { rand, soft, canvas, texture, earthy, dabs } from './paint.js';

const TREES = /^(pine|leafy)/, UNDER = /^(fern|mushrooms|bush|log|stump)$/;
// when things happen, in seconds from the first swing of the axe
const FELL = 2.3;                                 // from the first tree to go to the last
const SHAKE = 0.35, TIP = 0.6, LIE = 0.45, GO = 0.35;
const GREEN = [1.3, 3.9], GROW = [2.6, 4.1];      // the grass spreading, then standing up
export const CLEARED = 4.2;                       // done: the cattle can come

// lush grass over the ridges, fading out at their edges and short of the water
function picture() {
  const S = 1024, [c, x] = canvas(S), rnd = rand(23);
  x.lineCap = x.lineJoin = 'round';
  x.filter = 'blur(5px)';
  x.fillStyle = '#82b04a';
  for (const poly of RIDGE_LAND) { x.beginPath(); poly.forEach(([u, v], i) => x[i ? 'lineTo' : 'moveTo'](u * S, v * S)); x.closePath(); x.fill(); }
  x.filter = 'none';
  x.globalCompositeOperation = 'source-atop';
  dabs(x, S, 9000, ['#8fbd52', '#78a642', '#9bc75d', '#6f9b3c', '#a2c862'], 10, 0.3, rnd, (u, v) => ridgeAt(u, v) >= 0);
  x.globalCompositeOperation = 'destination-out';
  x.filter = 'blur(4px)';
  for (const [pts, w] of [[river, RIVER_W], [canal, CANAL_W]]) {
    x.lineWidth = ((w + 0.3) * S) / IN;
    x.beginPath(); pts.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo']((a / IN + 0.5) * S, (b / IN + 0.5) * S)); x.stroke();
  }
  return texture(c);
}

// ground: the valley's sheet of land. woods: what stands on each ridge (planted sprouts).
// names: each ridge's label, which comes down once there are no treetops to clear.
export function createGrazing({ group, ground, woods, names }) {
  const map = picture(), rnd = rand(41);
  const o = new THREE.Object3D(), fallen = new THREE.Quaternion(), axis = new THREE.Vector3();
  const mills = MILLS.map(([u, v]) => at(u, v));

  const ridges = woods.map((list, r) => {
    const long = r % 2 ? 'x' : 'z';   // the way the ridge runs
    const trees = list.filter((s) => TREES.test(s.userData.model)), under = list.filter((s) => UNDER.test(s.userData.model));
    // felled from one end to the other, each toppling along the ridge so it lands among its own
    const ends = trees.reduce(([a, b], s) => [Math.min(a, s.position[long]), Math.max(b, s.position[long])], [1e9, -1e9]);
    for (const s of trees) {
      const way = (rnd() < 0.8 ? 1 : -1) * Math.PI / 2 + (rnd() - 0.5) * 1.1;
      s.userData.t0 = ((s.position[long] - ends[0]) / (ends[1] - ends[0] || 1)) * (FELL - 0.35) + rnd() * 0.35;
      s.userData.axis = long === 'x' ? [Math.cos(way), 0, -Math.sin(way)] : [Math.sin(way), 0, Math.cos(way)];
    }
    trees.sort((a, b) => a.userData.t0 - b.userData.t0);

    // the grass: the same sheet of land over again, just this ridge's part of it, thinning out
    // where the next ridge begins (that one may still be forest)
    const p = ground.attributes.position, old = ground.index.array, index = [], share = new Float32Array(p.count), tone = new Float32Array(p.count * 4).fill(1);
    for (let i = 0; i < p.count; i++) {
      let mine = 0, all = 0;
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const q = ridgeAt((p.getX(i) + a * 0.17) / IN + 0.5, (p.getZ(i) + b * 0.17) / IN + 0.5); if (q >= 0) all++; if (q === r) mine++; }
      tone[i * 4 + 3] = share[i] = all ? mine / all : 0;
    }
    for (let i = 0; i < old.length; i += 3) if (share[old[i]] + share[old[i + 1]] + share[old[i + 2]] > 0) index.push(old[i], old[i + 1], old[i + 2]);
    const g = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, ground.attributes[k]);
    g.setAttribute('color', new THREE.BufferAttribute(tone, 4));
    g.setIndex(index);
    const grass = new THREE.Mesh(g, earthy(new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.95, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })));
    grass.receiveShadow = true;
    grass.renderOrder = -1;
    group.add(grass);

    // what comes up in it, and the stumps: only one in nine is left in the end
    const field = new THREE.Group(), [us, vs] = [0, 1].map((k) => RIDGE_LAND[r].map((q) => q[k])), n = Math.round(trees.length * 2);
    const sprouts = [];
    for (let i = 0; i < n * 6 && sprouts.length < n; i++) {
      const u = Math.min(...us) + rnd() * (Math.max(...us) - Math.min(...us)), v = Math.min(...vs) + rnd() * (Math.max(...vs) - Math.min(...vs)), [x, z] = at(u, v);
      if (ridgeAt(u, v) !== r || fromWater(x, z) < 0.12 || mills.some(([a, b]) => Math.hypot(a - x, b - z) < 0.3)) continue;
      sprouts.push(sprout(rnd() < 0.25 ? 'daisies' : 'grassTuft', x, height(x, z) - 0.005, z, 0.8 + rnd() * 0.7, rnd() * 6.28));
    }
    const spots = RIDGE_SPOTS[r].map(([u, v]) => at(u, v));
    const stumps = trees.map((s, i) => { const q = sprout('stump', s.position.x, s.position.y, s.position.z, 0.7 + (i % 4) * 0.08, i * 1.7); q.userData.t0 = s.userData.t0 + SHAKE; q.userData.keep = i % 9 === 4 && spots.every(([a, b]) => Math.hypot(a - q.position.x, b - q.position.z) > 0.3); return q; });
    field.add(...sprouts, ...stumps);
    plant(field);
    group.add(field);
    return { trees, under, grass, field, sprouts, stumps, name: names[r], high: names[r].position.y, start: null, done: null };
  });

  // put one planted copy where its stand-in says, at `size` of its own, tipped over by `angle`
  function place(s, size, angle = 0) {
    o.position.copy(s.position);
    o.quaternion.copy(s.quaternion);
    if (angle) o.quaternion.premultiply(fallen.setFromAxisAngle(axis.fromArray(s.userData.axis), angle));
    o.scale.copy(s.scale).multiplyScalar(Math.max(size, 1e-4));
    o.updateMatrix();
    s.userData.im.setMatrixAt(s.userData.i, o.matrix);
    s.userData.im.instanceMatrix.needsUpdate = true;
  }

  // one ridge, t seconds after the axes arrive (0: untouched forest)
  function draw(q, t) {
    q.trees.forEach((s, i) => {
      const a = t - s.userData.t0, b = a - SHAKE, c = b - TIP;
      if (a <= 0) { place(s, 1); return; }
      const tip = Math.min(1, Math.max(0, b / TIP));
      const angle = b < 0 ? Math.sin(a * 55) * 0.03 : c < 0 ? 1.48 * tip ** 2.4 : 1.48 - 0.1 * Math.abs(Math.sin(c * 14)) * Math.exp(-c * 9);
      place(s, 1 - soft(LIE, LIE + GO, c), angle);
    });
    const gone = soft(0.6, 2.6, t), up = soft(...GROW, t);
    for (const s of q.under) place(s, 1 - gone);
    for (const s of q.sprouts) place(s, up);
    for (const s of q.stumps) place(s, soft(0, 0.12, t - s.userData.t0) * (s.userData.keep ? 1 : 1 - soft(GROW[0], GROW[1], t)));
    q.grass.material.opacity = soft(...GREEN, t);
    q.grass.visible = q.field.visible = t > 0;
    q.name.position.y = q.high - 0.85 * soft(FELL, CLEARED, t);
  }

  // cleared: for each ridge, whether it's pasture already (no show)
  function set(cleared) {
    cleared.forEach((yes, r) => {
      const q = ridges[r];
      if (q.done === !!yes) return;
      q.done = !!yes;
      q.start = null;
      draw(q, yes ? CLEARED + 9 : 0);
    });
  }
  // fell a ridge, starting now; thud(x, y, z) as trees hit the ground
  function clear(r, t, thud) {
    const q = ridges[r];
    Object.assign(q, { start: t, done: true, down: 0, thud });
  }
  function tick(t) {
    for (const q of ridges) {
      if (q.start === null) continue;
      const age = t - q.start;
      draw(q, Math.max(1e-3, age));
      while (q.down < q.trees.length && age > q.trees[q.down].userData.t0 + SHAKE + TIP) {
        const s = q.trees[q.down++], [ax, , az] = s.userData.axis, l = 0.3 * s.scale.y;
        // (it fell at right angles to the axis it turned about)
        if (q.thud) q.thud(s.position.x - az * l, s.position.y + 0.1, s.position.z + ax * l, q.down - 1);
      }
      if (age > CLEARED + 0.2) q.start = null;
    }
  }
  set(woods.map(() => false));
  return { set, clear, tick };
}
