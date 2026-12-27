'use strict';
// Giving back half on a 7, on the phone: which cards go down, and that the rules accept them.
const test = require('node:test');
const assert = require('node:assert/strict');
const { RULES, ok, give, empty, main, rigDice } = require('./helpers.js');
const GIVEBACK = require('../../web/games/settlers/pad/giveback.js');

test('taps move cards down one at a time, until as many lie there as are owed', () => {
  const hand = { wood: 2, brick: 6 }, picked = [];
  for (const [r, went] of [['wood', true], ['brick', true], ['wood', true], ['wood', false], ['brick', true], ['brick', false]]) assert.equal(GIVEBACK.pick(picked, r, hand, 4), went, r);
  assert.deepEqual(picked, ['wood', 'brick', 'wood', 'brick']);
  assert.deepEqual(GIVEBACK.left(picked, hand), { wood: 0, brick: 4 });
  assert.deepEqual(GIVEBACK.cards(picked), { wood: 2, brick: 2 });
});

test('cards no longer held or owed do not stay picked', () => {
  assert.deepEqual(GIVEBACK.trim(['wood', 'wood', 'ore'], { wood: 1, ore: 1 }, 3), ['wood', 'ore']);
  assert.deepEqual(GIVEBACK.trim(['wood', 'ore'], { wood: 1, ore: 1 }, 1), ['wood']);
  assert.deepEqual(GIVEBACK.trim(['wood'], { wood: 1 }, null), []);
});

test('the places fit side by side, however many are owed', () => {
  for (let n = 1; n <= 40; n++) assert.ok(GIVEBACK.across(n) >= 1 && GIVEBACK.across(n) <= 9 && Math.ceil(n / GIVEBACK.across(n)) <= 5, String(n));
});

test('the rules take exactly the cards picked', () => {
  const s = main();
  s.phase = 'roll';
  for (const k of s.seats.keys()) empty(s, k);
  give(s, 1, { wood: 3, ore: 6 });
  rigDice(s, 7);
  ok(s, s.turn, { t: 'roll' });
  const v = RULES.view(s, 1), picked = [];
  assert.equal(v.owe, 4);
  for (const r of ['ore', 'wood', 'ore', 'ore']) GIVEBACK.pick(picked, r, v.hand, v.owe);
  ok(s, 1, { t: 'discard', cards: GIVEBACK.cards(picked) });
  assert.deepEqual([s.seats[1].hand.wood, s.seats[1].hand.ore], [2, 3]);
});
