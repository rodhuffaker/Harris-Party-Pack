'use strict';
// The crops through the year, and how the machines cover a field (web/games/farms/js/view/season.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { SEASONS } = require('../../web/games/farms/js/rules.js');
const mod = import(pathToFileURL(path.join(__dirname, '../../web/games/farms/js/view/season.js')).href);
const at = (label) => SEASONS.findIndex((s) => s.label === label);

test('wheat and corn: bare in winter, seedlings at the spring corner, full grown by harvest, stubble after', async () => {
  const { looks, SPRING } = await mod;
  for (const [crop, label] of [['wheat', 'Wheat harvest'], ['corn', 'Corn harvest']]) {
    const i = at(label), look = (pos, done = {}) => looks({ pos, done }, SEASONS)[crop];
    for (let pos = 0; pos < SPRING; pos++) { assert.equal(look(pos).crop, 0); assert.equal(look(pos).till, 0); assert.equal(look(pos).stub, 1); }
    assert.ok(look(SPRING).young > 0.5 && look(SPRING).till === 1 && look(SPRING).stub === 0);
    for (let pos = SPRING; pos < 51; pos++) assert.ok(look(pos + 1).crop >= look(pos).crop);
    assert.equal(look(SEASONS[i].from).crop, 1);
    assert.equal(look(SEASONS[i].from).young, 0);
    const cut = look(SEASONS[i].from, { [i]: true });
    assert.deepEqual([cut.crop, cut.stub, cut.till], [0, 1, 0]);
  }
});

test('hay stands tall for every cutting, is baled when it is cut, and grows back in time for the next', async () => {
  const { looks } = await mod, cuts = SEASONS.map((s, i) => i).filter((i) => SEASONS[i].crop === 'hay'), done = {};
  for (const i of cuts) {
    assert.ok(looks({ pos: SEASONS[i].from, done }, SEASONS).hay.crop > 0.98, SEASONS[i].label);
    done[i] = true;
    const l = looks({ pos: SEASONS[i].from, done }, SEASONS).hay;
    assert.ok(l.crop < 0.2 && l.bales === 1);
  }
  // driving into the new year before last year's harvests are forgotten: no bales come back
  assert.equal(looks({ pos: 2, done }, SEASONS).hay.bales, 0);
});

test('the orchard: bare in winter, blossom in spring, then cherries, then apples, and nothing once picked', async () => {
  const { looks, SPRING } = await mod, look = (pos, done = {}) => looks({ pos, done }, SEASONS).orchard;
  const c = at('Cherry picking'), a = at('Apple picking');
  assert.equal(look(3).fruit, 0);
  assert.equal(look(SPRING).on, 'bloom');
  assert.deepEqual([look(SEASONS[c].from).on, look(SEASONS[c].from).fruit], ['cherry', 1]);
  assert.equal(look(SEASONS[c].from, { [c]: true }).fruit, 0);
  assert.deepEqual([look(SEASONS[a].from).on, look(SEASONS[a].from).fruit, look(SEASONS[a].from).ripe], ['apple', 1, 1]);
  assert.equal(look(SEASONS[a].from, { [a]: true }).fruit, 0);
});

test('a machine covers the whole field, up one lane and down the next, ending on its way west', async () => {
  const { lanes, gone, spent } = await mod;
  for (const [w, d] of [[0.45, 0.45], [1.2, 1.2], [4, 0.8]]) {
    const box = { x0: -1, x1: -1 + w, z0: 2, z1: 2 + d }, p = lanes(box, 0.52, 0.1);
    assert.ok(p.n >= 2 && p.gap <= 0.62);
    assert.equal(p.rows[p.n - 1].d, -1);
    for (let i = 1; i < p.n; i++) assert.equal(p.rows[i].d, -p.rows[i - 1].d);
    for (let x = box.x0 + 0.02; x < box.x1; x += 0.1) for (let z = box.z0 + 0.02; z < box.z1; z += 0.1) for (const ahead of [0.3, -0.5]) {
      const s = p.when(x, z, ahead);
      assert.ok(s >= 0 && s <= p.long + 0.5 + 1e-9);
      assert.ok(Math.abs(p.row(z).z - z) <= p.gap / 2 + 1e-9);
    }
    for (let s = 0; s < p.long; s += 0.05) { const a = p.at(s), b = p.at(s + 0.05); assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 0.051); }
  }
  for (const u of [0.05, 0.4, 0.97]) assert.ok(Math.abs(spent(gone(u)) - u) < 1e-3);
  assert.equal(gone(1), 1);
});
