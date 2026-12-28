'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { RULES, CPU, ok, give, main } = require('./helpers.js');
const TRADE = require('../../web/games/westbound/pad/trade.js');

test('cards can be given for nothing, and asked for', () => {
  const s = main();
  const me = s.turn; assert.equal(me, 0);
  give(s, 0, { coal: 2 }); give(s, 1, { ore: 1 });
  ok(s, 0, { t: 'offer', give: { coal: 2 }, get: { ore: 0 }, to: [1, 2] });
  ok(s, 2, { t: 'answer', offer: s.offers[0].id, answer: 'accept' });
  ok(s, 0, { t: 'confirmTrade', offer: s.offers[0].id, with: 2 });
  assert.deepEqual([s.seats[0].hand.coal, s.seats[2].hand.coal], [0, 2]);
  ok(s, 0, { t: 'offer', give: {}, get: { ore: 1 }, to: [1] });
  assert.ok(!RULES.apply(s, 1, { t: 'counter', offer: s.offers[0].id, give: {}, get: {} }).ok);
  ok(s, 1, { t: 'answer', offer: s.offers[0].id, answer: 'accept' });
  ok(s, 0, { t: 'confirmTrade', offer: s.offers[0].id, with: 1 });
  assert.deepEqual([s.seats[0].hand.ore, s.seats[1].hand.ore], [1, 0]);
});

test('a computer player takes a gift and gives nothing away for free', () => {
  const s = main();
  give(s, 1, { ore: 1, coal: 1 });
  const offer = (g, t) => ({ id: 1, from: 0, give: g, get: t, to: [1], answers: { 1: null } });
  assert.equal(CPU.answer(s, 1, offer({ coal: 1 }, {})), 'accept');
  for (const r of ['ore', 'coal']) assert.equal(CPU.answer(s, 1, offer({}, { [r]: 1 })), 'decline');
});

test('the phone can send a gift, but not an empty offer', () => {
  const t = TRADE.table([1]);
  assert.equal(TRADE.offerable(t), false);
  t.give.coal = 1;
  assert.equal(TRADE.offerable(t), true);
  assert.equal(TRADE.sendText(t), 'Offer as a gift');
});
