'use strict';
// The 3D board's scenery (web/games/farms/js/view): the layout stays put, and the models are whole.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const view = (f) => import(pathToFileURL(path.join(__dirname, '../../web/games/farms/js/view', f)).href);

test('the valley keeps its layout: six parcels, the river, the canal, the roads and the ridges', async () => {
  const L = await view('land.js');
  assert.equal(L.N * 4 - 4, 52);
  assert.deepEqual(L.PARCELS.map((p) => p.name), ['west', 'southwest', 'southeast', 'east', 'northeast', 'middle']);
  assert.deepEqual(L.PARCEL_ORDER, [0, 1, 2, 3, 5, 4]);
  assert.deepEqual(L.PARCELS.map((p) => [p.yard.u, p.yard.v, p.yard.w, p.yard.d]), [[0.29, 0.345, 0.22, 0.39], [0.365, 0.73, 0.33, 0.24], [0.79, 0.69, 0.28, 0.16], [0.845, 0.43, 0.21, 0.2], [0.865, 0.197, 0.18, 0.12], [0.535, 0.41, 0.15, 0.24]]);
  assert.deepEqual(L.RIVER, [[0.5, -0.02], [0.53, 0.1], [0.58, 0.22], [0.66, 0.36], [0.73, 0.5], [0.8, 0.575], [0.9, 0.57], [1.02, 0.55]]);
  assert.deepEqual(L.CANAL, [[0.73, 0.52], [0.62, 0.6], [0.6, 0.72], [0.63, 0.86], [0.66, 1.02]]);
  assert.equal(L.ROADS.length, 3);
  assert.deepEqual(L.RIDGE_SPOTS.map((s) => s.length), [5, 8, 8, 10]);
});

test('farm fields lie on flat, dry ground; the ridges rise; the river runs below its banks', async () => {
  const L = await view('land.js');
  for (const { name, yard, poly, pump } of L.PARCELS) {
    // (fields and cattle keep in from the sides)
    for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) {
      const [x, z] = L.at(yard.u + (i / 10 - 0.5) * (yard.w - 0.7 / L.IN), yard.v + (j / 10 - 0.5) * (yard.d - 0.5 / L.IN));
      if (!L.inside(poly, x / L.IN + 0.5, z / L.IN + 0.5)) continue;
      assert.ok(Math.abs(L.height(x, z) - L.LEVEL) < 0.05, `${name} is flat at ${x}, ${z}`);
    }
    assert.ok(L.inside(poly, ...pump), `${name}'s wind pump is inside its fence`);
    assert.ok(Math.abs(pump[0] - yard.u) > yard.w / 2 || Math.abs(pump[1] - yard.v) > yard.d / 2 || pump[1] < yard.v - yard.d / 2 + 1.1 / L.IN, `${name}'s wind pump is clear of the fields`);
  }
  for (const [u, v] of [[0.62, 0.06], [0.46, 0.935]]) { const [x, z] = L.at(u, v); assert.ok(L.height(x, z) > L.LEVEL + 0.15); }
  for (const [x, z] of L.river.slice(8, -8)) assert.ok(L.height(x, z) < L.WATER_Y);
});

test('each ridge has its own land: its cattle, its burrows and its knobs all lie on it', async () => {
  const L = await view('land.js');
  L.RIDGE_SPOTS.forEach((list, r) => { for (const [u, v] of list.slice(1)) { assert.equal(L.ridgeAt(u, v), r, `${u}, ${v}`); assert.ok(L.fromWater(...L.at(u, v)) > 0.25, `${u}, ${v} is dry`); } });
  for (const [u, v] of L.BURROWS) assert.equal(L.ridgeAt(u, v), 0);
  for (const [u, v] of L.KNOBS) { assert.equal(L.ridgeAt(u, v), 2); assert.ok(L.height(...L.at(u, v)) > L.LEVEL + 0.3); }
  // South Slope runs down from the farms to the road
  const down = [0.91, 0.93, 0.95, 0.97, 0.99].map((v) => L.height(...L.at(0.4, v)));
  for (let i = 1; i < down.length; i++) assert.ok(down[i] < down[i - 1]);
  // none of it is on a farm
  for (const p of L.PARCELS) assert.equal(L.ridgeAt(p.yard.u, p.yard.v), -1);
});

test('the Blender models are whole, stand on the ground and stay light enough to draw', async () => {
  const farm = (await view('models/farm.js')).default, harvest = (await view('models/harvest.js')).default, { geo } = await view('models.js');
  assert.equal(Object.keys(farm).length, 22);
  assert.equal(Object.keys(harvest).length, 15);
  const models = { ...farm, ...harvest };
  for (const name of Object.keys(models)) {
    const g = geo(name), { position, normal, color } = g.attributes;
    assert.equal(normal.count, position.count, name);
    assert.equal(color.count, position.count, name);
    assert.ok(Math.max(...g.index.array) < position.count, name);
    assert.ok(g.index.count / 3 < 5000, `${name} has ${g.index.count / 3} triangles`);
    g.computeBoundingBox();
    if (/Head$|pumpWheel/.test(name)) continue; // these turn about a neck or a hub
    assert.ok(g.boundingBox.min.y > -0.08 && g.boundingBox.max.y < 0.75 && g.boundingBox.max.y > (harvest[name] ? 0.015 : 0.05), name);
  }
});

test('each kind of field plants its own crop, inside its own ten acres', async () => {
  // (farmyard.js paints on canvases as it loads, which node has none of)
  const ctx = new Proxy({}, { get: (t, k) => t[k] || (() => {}), set: () => true });
  global.document = { createElement: () => ({ getContext: () => ctx }) };
  try {
    const { field } = await view('farmyard.js');
    for (const [kind, crop] of [['wheat', 'wheat'], ['corn', 'corn'], ['orchard', 'fruitTree'], ['hay', 'bale']]) {
      for (const size of [0.45, 0.8, 1.3]) {
        const list = field(kind, 2, -1, size, 4), crops = list.filter((o) => o.userData.model === crop);
        assert.ok(crops.length >= 1 && list.length < 260, `${kind} at ${size}: ${list.length}`);
        for (const o of list) assert.ok(Math.max(Math.abs(o.position.x - 2), Math.abs(o.position.z + 1)) <= size / 2 + 0.03, kind);
      }
    }
  } finally { delete global.document; }
});
