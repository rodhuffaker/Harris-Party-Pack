// Game of Farms — the valley, drawn: its painted ground, the river between its banks, the
// roads and bridges, the wooded ridges with their windmills, and the names of the land.
// Where everything lies is land.js's business.
import * as THREE from '../vendor/three.module.min.js';
import { IN, LEVEL, WATER_Y, PARCELS, ROADS, TIMBER, RIVER_W, CANAL_W, RIDGE_LAND, RIDGE_SPOTS, BURROWS, MILLS, at, river, canal, height, fromWater, fromRoad, fromEdge, inside, crossing, ridgeAt } from './land.js';
import { sprout, plant, single, K } from './models.js';
import { rand, soft, canvas, texture, earthy, dabs, words } from './paint.js';
import { stream } from './water.js';
import { createGrazing } from './grazing.js';
import { createWarren } from './warren.js';

function groundPicture() {
  const S = 2048, [c, x] = canvas(S), rnd = rand(17), PX = S / IN;
  const path = (poly, close = true) => { x.beginPath(); poly.forEach(([u, v], i) => x[i ? 'lineTo' : 'moveTo'](u * S, v * S)); if (close) x.closePath(); };
  const along = (pts) => { x.beginPath(); pts.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo']((a / IN + 0.5) * S, (b / IN + 0.5) * S)); };
  const blur = (px) => { x.filter = px ? `blur(${px}px)` : 'none'; };
  x.lineCap = x.lineJoin = 'round';
  // dry summer grass under everything
  x.fillStyle = '#b9ad58';
  x.fillRect(0, 0, S, S);
  dabs(x, S, 900, ['#c8bb66', '#a7a14e', '#cfc272', '#9aa04c', '#bda855'], 46, 0.35, rnd);
  // the forest floor
  blur(16); x.fillStyle = '#4c6b2b'; for (const poly of RIDGE_LAND) { path(poly); x.fill(); } blur(0);
  dabs(x, S, 9000, ['#5b7c33', '#3f5d25', '#6a8a3a', '#6e5a35', '#4a6e2c'], 15, 0.45, rnd, (u, v) => ridgeAt(u, v) >= 0);
  // the parcels: lush pasture inside a trodden edge
  for (const p of PARCELS) {
    blur(5); x.fillStyle = '#5d8a35'; path(p.poly); x.fill();
    blur(9); x.fillStyle = '#82b04a'; path(p.poly.map(([u, v]) => { const cu = p.yard.u, cv = p.yard.v; return [u + (cu - u) * 0.05, v + (cv - v) * 0.05]; })); x.fill(); blur(0);
    dabs(x, S, 5200, ['#8fbd52', '#78a642', '#9bc75d', '#6f9b3c', '#a2c862'], 20, 0.3, rnd, (u, v) => inside(p.poly, u, v) && fromEdge(p.poly, ...at(u, v)) > 0.1);
  }
  // green along the water, then the sandy bank and the bed
  for (const [w, color, b] of [[0.95, 'rgba(96,140,56,0.75)', 14], [0.42, '#a08e5a', 6], [0.26, '#c9b684', 3], [0.02, '#4b6a5c', 5]]) {
    blur(b); x.strokeStyle = color;
    x.lineWidth = (RIVER_W + w) * PX; along(river); x.stroke();
    x.lineWidth = (CANAL_W + w * 0.8) * PX; along(canal); x.stroke();
  }
  blur(0);
  dabs(x, S, 16000, ['#8d7a4e', '#e0d1a2', '#75664a', '#b3a273'], 3, 0.6, rnd, (u, v) => { const d = fromWater(...at(u, v)); return d > -0.05 && d < 0.14; });
  // the roads: packed red earth, two ruts, a little grass down the middle
  for (const r of ROADS) {
    const pts = r.map(([u, v]) => at(u, v)), steps = 60, line = Array.from({ length: steps + 1 }, (_, i) => [pts[0][0] + (pts[1][0] - pts[0][0]) * i / steps + (rnd() - 0.5) * 0.02, pts[0][1] + (pts[1][1] - pts[0][1]) * i / steps + (rnd() - 0.5) * 0.02]);
    blur(5); x.strokeStyle = '#8d6a42'; x.lineWidth = 0.36 * PX; along(line); x.stroke();
    blur(2); x.strokeStyle = '#b87a50'; x.lineWidth = 0.27 * PX; along(line); x.stroke();
    const across = pts[0][1] === pts[1][1];
    for (const o of [-0.06, 0.06]) { x.strokeStyle = '#d39c6c'; x.lineWidth = 0.055 * PX; along(line.map(([a, b]) => (across ? [a, b + o] : [a + o, b]))); x.stroke(); }
    blur(0);
    for (let i = 0; i < 700; i++) {
      const t = rnd(), a = pts[0][0] + (pts[1][0] - pts[0][0]) * t, b = pts[0][1] + (pts[1][1] - pts[0][1]) * t, o = (rnd() - 0.5) * (i % 2 ? 0.05 : 0.3);
      x.globalAlpha = 0.5; x.fillStyle = i % 2 ? '#8b9a48' : ['#8a5a38', '#dcae82', '#a56b45'][i % 3];
      x.beginPath(); x.ellipse(((across ? a : a + o) / IN + 0.5) * S, ((across ? b + o : b) / IN + 0.5) * S, 1 + rnd() * 2.4, 0.8 + rnd() * 1.4, rnd() * 3, 0, Math.PI * 2); x.fill();
    }
    x.globalAlpha = 1;
  }
  // redraw the water's bed where a road runs into it
  blur(4); x.strokeStyle = '#4b6a5c'; x.lineWidth = (RIVER_W + 0.02) * PX; along(river); x.stroke(); x.lineWidth = CANAL_W * PX; along(canal); x.stroke(); blur(0);
  return texture(c);
}

export function buildValley(scene) {
  const group = new THREE.Group(), rnd = rand(11), sails = [];
  scene.add(group);

  // the ground: one sheet that rises into the ridges and dips to the water
  const n = 160, g = new THREE.PlaneGeometry(IN, IN, n, n);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const ground = g;
  const land = new THREE.Mesh(g, earthy(new THREE.MeshStandardMaterial({ map: groundPicture(), roughness: 0.95 })));
  land.receiveShadow = true;
  group.add(land);

  const within = (pts) => pts.filter(([x, z]) => Math.abs(x) < IN / 2 + 0.1 && Math.abs(z) < IN / 2 + 0.1);
  group.add(stream(within(river), RIVER_W + 0.14, WATER_Y), stream(within(canal), CANAL_W + 0.14, WATER_Y - 0.003));

  // ---- everything that stands on it ------------------------------------------------------
  const put = (name, x, z, size = 1, turn = rnd() * 6.28, tint, sink = 0.005) => { const o = sprout(name, x, height(x, z) - sink, z, size, turn, tint); group.add(o); return o; };
  const spots = RIDGE_SPOTS.flat().map(([u, v]) => at(u, v));
  const mills = MILLS.map(([u, v]) => at(u, v));
  const taken = [];
  const clear = (x, z, r) => fromWater(x, z) > r && spots.every(([a, b]) => Math.hypot(a - x, b - z) > r + 0.24) && mills.every(([a, b]) => Math.hypot(a - x, b - z) > r + 0.3) && taken.every(([a, b, q]) => Math.hypot(a - x, b - z) > r + q);
  const tones = (list) => list.map((c) => new THREE.Color(c));
  const PINES = tones(['#ffffff', '#cfeef2', '#a8d4f0', '#eaf0b8']), LEAFS = tones(['#ffffff', '#e4e88a', '#a5e0a8', '#fff0a8']);
  const WARM = tones(['#f3dcb4', '#e2cba4', '#fff0d6']);
  const one = (list) => list[(rnd() * list.length) | 0];
  const strew = (n, u0, u1, v0, v1, r, room, make, only = () => true, free = clear) => {
    for (let i = 0; i < n; i++) for (let k = 0; k < 14; k++) {
      const u = u0 + rnd() * (u1 - u0), v = v0 + rnd() * (v1 - v0), [x, z] = at(u, v);
      if (!only(u, v, x, z) || !free(x, z, r)) continue;
      if (room) taken.push([x, z, room]);
      make(x, z);
      break;
    }
  };

  // The Burrows: rabbit holes, with room in front of them
  const warren = createWarren(group);
  for (const [u, v] of BURROWS) taken.push([...at(u, v), 0.2]);

  // forest on every ridge. All down the west side: pines with a few leafy trees among them, thinning to the south
  const wood = (u, v, x, z) => inside(TIMBER, u, v) && fromEdge(TIMBER, x, z) > 0.12;
  put('logPile', ...at(0.122, 0.45), 1.1, 1.5); taken.push([...at(0.122, 0.45), 0.4]);
  strew(3, 0.01, 0.15, 0.1, 0.9, 0.2, 0.28, (x, z) => put('log', x, z, 0.9 + rnd() * 0.3), wood);
  strew(104, 0.01, 0.15, 0.02, 0.91, 0.12, 0.185, (x, z) => { const s = 0.85 + rnd() * 0.5; if (rnd() < 0.84) put(rnd() < 0.62 ? 'pineTall' : 'pineWide', x, z, s, undefined, one(PINES)); else put(rnd() < 0.6 ? 'leafyRound' : 'leafyTwin', x, z, s, undefined, one(LEAFS)); }, wood);
  strew(12, 0.13, 0.215, 0.01, 0.095, 0.12, 0.18, (x, z) => put(rnd() < 0.6 ? 'pineTall' : 'pineWide', x, z, 0.8 + rnd() * 0.4, undefined, one(PINES)), wood);
  strew(9, 0.02, 0.15, 0.1, 0.91, 0.08, 0.1, (x, z) => put('stump', x, z, 0.9 + rnd() * 0.4), wood);
  strew(10, 0.01, 0.15, 0.1, 0.91, 0.05, 0.05, (x, z) => put('bush', x, z, 0.9 + rnd() * 0.6), wood);
  strew(40, 0.01, 0.155, 0.02, 0.91, 0.03, 0, (x, z) => put('fern', x, z, 0.8 + rnd() * 0.5), wood);
  strew(10, 0.01, 0.155, 0.1, 0.91, 0.03, 0, (x, z) => put('mushrooms', x, z, 0.9 + rnd() * 0.5), wood);

  // along the north and south: the same woods over the hills, a few outcrops of rock, and a windmill on each
  MILLS.forEach(([u, v], i) => {
    const [x, z] = at(u, v);
    // (the one on Rickety Ridge leans, and turns by fits and starts)
    const o = put('windmill', x, z, 1.75, i ? -0.5 : 0.45, undefined, i ? 0.1 : 0.05), k = 1.75 * K;
    if (!i) o.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0.25, 0, -1).normalize(), 0.17));
    const s = new THREE.Group(), turning = single('sails');
    turning.scale.setScalar(k);
    s.add(turning);
    s.quaternion.copy(o.quaternion);
    s.position.set(0, 0.262 * k, 0.062 * k).applyQuaternion(s.quaternion).add(o.position); // its axle: HUB in tools/settlers/scenery/fields.py
    group.add(s);
    sails.push(turning);
  });
  for (const [u0, u1, v0, v1, crags] of [[0.225, 0.99, 0.01, 0.108, 15], [0.01, 0.99, 0.885, 0.99, 2]]) {
    // (nothing in front of the game's sign, nor in the way of the windmills' sails)
    const here = (u, v, x, z) => !(u > 0.805 && v > 0.87) && ridgeAt(u, v) >= 0 && mills.every(([a, b]) => Math.hypot(a - x, b - z) > 0.62);
    // (the trees may stand where the cattle will: they're gone by then)
    const room = (x, z, r) => fromWater(x, z) > r && taken.every(([a, b, q]) => Math.hypot(a - x, b - z) > r + q);
    strew(crags, u0, u1, v0, v1, 0.13, 0.17, (x, z) => put(rnd() < 0.35 ? 'cragLow' : 'crag', x, z, 0.55 + rnd() * 0.5, undefined, one(WARM), 0.02), here);
    strew(crags, u0, u1, v0, v1, 0.08, 0.1, (x, z) => put('boulder', x, z, 0.5 + rnd() * 0.5, undefined, one(WARM), 0.01), here);
    strew(70, u0, u1, v0, v1, 0.12, 0.17, (x, z) => { const s = 0.7 + rnd() * 0.4; if (rnd() < 0.84) put(rnd() < 0.62 ? 'pineTall' : 'pineWide', x, z, s, undefined, one(PINES)); else put(rnd() < 0.6 ? 'leafyRound' : 'leafyTwin', x, z, s * 1.1, undefined, one(LEAFS)); }, here, room);
    strew(12, u0, u1, v0, v1, 0.05, 0.05, (x, z) => put('bush', x, z, 0.8 + rnd() * 0.5), here, room);
    strew(40, u0, u1, v0, v1, 0.03, 0, (x, z) => put('fern', x, z, 0.8 + rnd() * 0.5), here, room);
    strew(6, u0, u1, v0, v1, 0.03, 0, (x, z) => put('mushrooms', x, z, 0.9 + rnd() * 0.5), here, room);
    strew(40, u0, u1, v0, v1, 0.02, 0, (x, z) => put('grassTuft', x, z, 0.9 + rnd() * 0.7));
  }

  // Rickety Ridge's old fence: posts every which way, rails down, whole stretches gone
  for (let u = 0.235; u < 0.98; u += 0.0245) {
    const [x, z] = at(u, 0.0135 + rnd() * 0.004), gone = rnd();
    if (gone < 0.24 || fromWater(x, z) < 0.3) continue;
    const o = put('railFence', x, z, 1, (rnd() - 0.5) * 0.3, undefined, 0.02);
    o.rotation.x = (rnd() - 0.5) * 0.5;
    o.rotation.z = (rnd() - 0.5) * (gone < 0.45 ? 0.55 : 0.2);
  }

  // along the water: rushes, stones and lush grass, lilies where it runs slow
  for (const [pts, w] of [[river, RIVER_W], [canal, CANAL_W]]) {
    for (let i = 0; i < pts.length * 2.3; i++) {
      const k = 1 + Math.floor(rnd() * (pts.length - 2)), [a, b] = [pts[k - 1], pts[k + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), side = rnd() < 0.5 ? -1 : 1;
      const off = (w / 2 + 0.02 + rnd() * 0.24) * side, x = pts[k][0] - ((b[1] - a[1]) / l) * off, z = pts[k][1] + ((b[0] - a[0]) / l) * off;
      const d = fromWater(x, z);
      if (Math.max(Math.abs(x), Math.abs(z)) > IN / 2 - 0.12 || d < 0.01 || fromRoad(x, z) < 0.24) continue;
      const q = rnd();
      if (d < 0.09) { if (q < 0.5) put('rushes', x, z, 0.75 + rnd() * 0.4); else if (q < 0.62) put('boulder', x, z, 0.3 + rnd() * 0.3); else put('grassTuft', x, z, 1 + rnd() * 0.6); } else if (q < 0.06) put('bush', x, z, 0.8 + rnd() * 0.4); else put('grassTuft', x, z, 0.9 + rnd() * 0.8);
    }
  }
  for (const [pts, list] of [[river, [14, 27, 41, 80]], [canal, [30, 52, 70]]]) for (const k of list) { const o = sprout('lilies', pts[k][0] + (rnd() - 0.5) * 0.2, WATER_Y + 0.004, pts[k][1], 0.55, rnd() * 6); group.add(o); }

  // grass tufts and daisies over the open pasture
  strew(330, 0.16, 0.985, 0.11, 0.88, 0.02, 0, (x, z) => put(rnd() < 0.13 ? 'daisies' : 'grassTuft', x, z, 0.8 + rnd() * 0.6), (u, v, x, z) => fromRoad(x, z) > 0.04 && !PARCELS.some((q) => Math.abs(u - q.yard.u) < q.yard.w / 2 + 0.005 && Math.abs(v - q.yard.v) < q.yard.d / 2 + 0.005));

  // bridges where the road crosses the water, and a gate at the end of the east road
  for (const [x, z, size, wide] of [[...crossing(canal, 0.575, 0.62), 1, 1], [...crossing(river, 0.575, 0.785), 1.25, 1]]) {
    const b = sprout('plankBridge', x, LEVEL + 0.035, z, size, 0);
    b.scale.z *= wide;
    group.add(b);
  }
  group.add(sprout('fieldGate', ...((q) => [q[0], LEVEL, q[1]])(at(0.768, 0.285)), 1.05, Math.PI / 2));
  // what grows on each ridge, before it's all drawn in one go: renting the ridge clears it
  const woods = RIDGE_LAND.map(() => []);
  for (const o of group.children) {
    const r = o.userData.model ? ridgeAt(o.position.x / IN + 0.5, o.position.z / IN + 0.5) : -1;
    if (r >= 0) woods[r].push(o);
  }
  plant(group);

  // ---- names and signs -----------------------------------------------------------------------
  // each label reads the right way up from its own edge of the board
  const label = (text, u, v, w, rot = 0, y = 0.95) => { const t = words(text, w, w / 6, { color: '#fff6dc', edge: 'rgba(58,40,18,0.85)' }), [x, z] = at(u, v); t.position.set(x, y, z); t.rotation.z = rot; group.add(t); return t; };
  // the four ridges you can rent for grazing (rules.js RIDGES), above their treetops
  const names = [[0.11, 0.105, 2.6, Math.PI, 1.8], [0.62, 0.06, 4.6, Math.PI, 2.05], [0.07, 0.5, 4.6, -Math.PI / 2, 2.05], [0.46, 0.935, 4.6, 0, 1.95]]
    .map((where, r) => label(`${window.BF.RIDGES[r].name} · ${window.BF.RIDGES[r].head} head`, ...where));
  // the game's sign in the south-east corner
  const sign = new THREE.Group(), face = words('Game of\nFarms', 2.2, 0.92, { upright: true, bg: '#a8322a', color: '#fff3d6', font: '"Abril Fatface", Georgia, serif', weight: 400, size: 104 });
  face.position.set(0, 0.46 * K, 0.034);
  const back = face.clone();
  back.position.z = -0.022;
  back.rotation.y = Math.PI;
  sign.add(single('billboard'), face, back);
  const [sx, sz] = at(0.89, 0.93);
  sign.position.set(sx, LEVEL, sz);
  sign.rotation.y = -0.35;
  group.add(sign);

  // ducks on the river, each keeping to a reach between the bridges
  const ducks = [[8, 26, 0.6], [11, 26, 0.6], [38, 52, 0.42], [74, 86, 0.5]].map(([a, b, speed], i) => { const o = single('duck'); o.scale.multiplyScalar(i === 1 ? 0.62 : 0.85); group.add(o); return { o, a, b, speed: speed * 0.12, phase: i * 1.7, side: i % 2 ? 0.07 : -0.06 }; });
  const on = (pts, k) => { const i = Math.max(0, Math.min(pts.length - 2, Math.floor(k))), t = k - i; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t]; };
  function tick(t) {
    sails.forEach((s, i) => { s.rotation.z = i ? -t * 0.63 - i : -t * 0.34 - 0.22 * Math.sin(t * 1.9) - 0.1 * Math.sin(t * 4.7); });
    warren.tick(t);
    for (const d of ducks) {
      const q = t * d.speed + d.phase, c = Math.cos(q), k = (d.a + d.b) / 2 + Math.sin(q) * (d.b - d.a) / 2;
      const [x, z] = on(river, k), [x2, z2] = on(river, k + 1), yaw = Math.atan2(x2 - x, z2 - z), l = Math.hypot(x2 - x, z2 - z) || 1;
      d.o.position.set(x - ((z2 - z) / l) * d.side, WATER_Y + Math.sin(t * 2.2 + d.phase) * 0.004, z + ((x2 - x) / l) * d.side);
      d.o.rotation.y = yaw + Math.PI * soft(0.25, -0.25, c); // comes about at each end
    }
  }
  return { group, tick, grazing: createGrazing({ group, ground, woods, names }) };
}
