'use strict';
// Picking some cards on the phone (a 7, gold, gifts): which cards go down, and that the rules accept them.
const test = require('node:test');
const assert = require('node:assert/strict');
const { RULES, ok, give, empty, main, rigDice } = require('./helpers.js');
const CARDPICK = require('../../web/games/settlers/pad/cardpick.js');

test('taps move cards down one at a time, until as many lie there as are owed', () => {
  const hand = { wood: 2, brick: 6 }, picked = [];
  for (const [r, went] of [['wood', true], ['brick', true], ['wood', true], ['wood', false], ['brick', true], ['brick', false]]) assert.equal(CARDPICK.pick(picked, r, hand, 4), went, r);
  assert.deepEqual(picked, ['wood', 'brick', 'wood', 'brick']);
  assert.deepEqual(CARDPICK.left(picked, hand), { wood: 0, brick: 4 });
  assert.deepEqual(CARDPICK.cards(picked), { wood: 2, brick: 2 });
});

test('cards no longer held or owed do not stay picked', () => {
  assert.deepEqual(CARDPICK.trim(['wood', 'wood', 'ore'], { wood: 1, ore: 1 }, 3), ['wood', 'ore']);
  assert.deepEqual(CARDPICK.trim(['wood', 'ore'], { wood: 1, ore: 1 }, 1), ['wood']);
  assert.deepEqual(CARDPICK.trim(['wood'], { wood: 1 }, 0), []);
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
  for (const r of ['ore', 'wood', 'ore', 'ore']) CARDPICK.pick(picked, r, v.hand, v.owe);
  ok(s, 1, { t: 'discard', cards: CARDPICK.cards(picked) });
  assert.deepEqual([s.seats[1].hand.wood, s.seats[1].hand.ore], [2, 3]);
});

test('the title counts down what is still missing', () => {
  const job = { n: 3, ask: 'Take', after: ' from Ann' };
  assert.deepEqual([0, 1, 2, 3].map((k) => CARDPICK.title(job, k)), ['Take 3 cards from Ann', 'Take 2 more cards from Ann', 'Take 1 more card from Ann', '3 cards picked']);
  assert.equal(CARDPICK.title({ n: 1, ask: 'Pick' }, 0), 'Pick 1 card');
});
