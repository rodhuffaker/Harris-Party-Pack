'use strict';
// The lobby opens with the options picked last time.
const test = require('node:test');
const assert = require('node:assert/strict');
const PARTS = require('../../web/games/settlers/js/parts.js');
const TABLE = require('../../web/games/settlers/js/table.js');

// a tablet whose storage outlives its tables, as localStorage outlives the page
function tablet(stored = null) {
  const store = { json: stored };
  const deps = {
    send() {}, emit() {}, now: () => 1000, seed: 9, first: () => 0,
    kept: () => JSON.parse(store.json), keep: (o) => { store.json = JSON.stringify(o); },
  };
  return { store, deps, open: () => TABLE.create(deps) };
}
const on = (T) => PARTS.EXPANSIONS.filter((x) => PARTS.state(T.opts.expansions, x) === 'all').map((x) => x.id);
const sit = (T, n) => { for (let i = 1; i <= n; i++) T.join({ pad: i, phone: `p${i}`, name: `N${i}` }); };

test('expansions, house rules, points, board and timer come back in a new lobby', () => {
  const tab = tablet(), T = tab.open();
  for (const id of ['seafarers', 'cities', 'unlimited']) T.setExpansion(id, true);
  T.setGoal(25);
  T.setOption('layout', 'beginner');
  T.setOption('tokens', 'spiral');
  T.setOption('timer', 90);
  const again = tab.open();
  assert.deepEqual(again.opts, T.opts);
  assert.deepEqual(on(again).sort(), ['cities', 'seafarers', 'unlimited']);
  assert.equal(again.goal(), 25);
  again.setExpansion('cities', false);
  assert.deepEqual(on(tab.open()).sort(), ['seafarers', 'unlimited']); // unticking is remembered too
});

test('the big island a fifth player brought in is not remembered, one that was ticked is', () => {
  const tab = tablet(), T = tab.open();
  sit(T, 5);
  T.setExpansion('seafarers', true);
  assert.deepEqual(on(T), ['fiveSix', 'seafarers']);
  assert.deepEqual(on(tab.open()), ['seafarers']);
  const small = tab.open();
  small.setExpansion('fiveSix', true);
  assert.deepEqual(on(tab.open()), ['fiveSix', 'seafarers']);
});

test('a resumed game keeps its own options and leaves the remembered ones alone', () => {
  const tab = tablet(), T = tab.open();
  sit(T, 5);
  T.setExpansion('seafarers', true);
  T.start();
  const back = TABLE.restore(T.snapshot(), tab.deps);
  assert.deepEqual(on(back), ['fiveSix', 'seafarers']);
  back.again();
  back.setOption('timer', 60);
  assert.deepEqual(on(tab.open()), ['seafarers']);
  assert.equal(tab.open().opts.timer, 60);
});

test('stored options that make no sense are left out', () => {
  const plain = tablet().open().opts;
  for (const bad of ['7', '[]', '{"expansions":5}', '{"layout":"moon","tokens":3,"timer":7,"goal":3,"expansions":{"gone":true,"cities":"yes"}}']) {
    assert.deepEqual(tablet(bad).open().opts, plain, bad);
  }
  assert.deepEqual(on(tablet('{"timer":7,"expansions":{"gone":true,"cities":true}}').open()), ['cities']);
});

test('Defaults puts every option back, and that is what is remembered', () => {
  const tab = tablet(), T = tab.open(), usual = structuredClone(T.opts);
  assert.equal(T.usual(), true);
  for (const id of ['seafarers', 'unlimited']) T.setExpansion(id, true);
  T.setGoal(25);
  T.setOption('layout', 'beginner');
  T.setOption('timer', 90);
  assert.equal(T.usual(), false);
  assert.equal(T.defaults(), true);
  assert.deepEqual(T.opts, usual);
  assert.equal(T.usual(), true);
  assert.deepEqual(tab.open().opts, usual);
});

test('Defaults keeps the big island while five are seated, and never touches a game under way', () => {
  const tab = tablet(), T = tab.open();
  sit(T, 5);
  assert.equal(T.usual(), true); // nobody picked anything
  T.setExpansion('cities', true);
  T.defaults();
  assert.deepEqual(on(T), ['fiveSix']);
  T.drop(T.seats.list[4].seat);
  assert.equal(T.usual(), false); // four on the big island: Defaults takes it off
  T.defaults();
  assert.deepEqual(on(T), []);
  T.setExpansion('cities', true);
  T.start();
  assert.equal(T.defaults(), false);
  assert.deepEqual(on(T), ['cities']);
});
