'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const CPU = require('../../web/games/settlers/js/cpu.js');
const { RULES, ok, give, conserved, main } = require('./helpers.js');

function offerOne(s, to = [1, 2]) {
  give(s, 0, { wood: 2 });
  ok(s, 0, { t: 'offer', give: { wood: 2 }, get: { ore: 1 }, to });
  return s.offers[s.offers.length - 1].id;
}

test('an offer reaches only the seats it names', () => {
  const s = main();
  const id = offerOne(s, [1]);
  give(s, 2, { ore: 1 });
  assert.equal(RULES.apply(s, 2, { t: 'answer', offer: id, answer: 'accept' }).ok, false);
  assert.deepEqual(s.offers[0].to, [1]);
});

test('accepting needs the cards; confirming swaps them both ways', () => {
  const s = main();
  const id = offerOne(s);
  assert.equal(RULES.apply(s, 1, { t: 'answer', offer: id, answer: 'accept' }).ok, false);
  give(s, 1, { ore: 1 });
  ok(s, 1, { t: 'answer', offer: id, answer: 'accept' });
  assert.equal(RULES.apply(s, 0, { t: 'confirmTrade', offer: id, with: 2 }).ok, false);
  ok(s, 0, { t: 'confirmTrade', offer: id, with: 1 });
  assert.equal(s.seats[0].hand.ore, 1);
  assert.equal(s.seats[0].hand.wood, 0);
  assert.equal(s.seats[1].hand.wood, 2);
  assert.equal(s.seats[1].hand.ore, 0);
  assert.equal(s.offers.length, 0);
  conserved(s);
});

test('the active player picks which acceptance to take', () => {
  const s = main();
  const id = offerOne(s);
  give(s, 1, { ore: 1 }); give(s, 2, { ore: 1 });
  ok(s, 1, { t: 'answer', offer: id, answer: 'accept' });
  ok(s, 2, { t: 'answer', offer: id, answer: 'accept' });
  ok(s, 0, { t: 'confirmTrade', offer: id, with: 2 });
  assert.equal(s.seats[2].hand.wood, 2);
  assert.equal(s.seats[1].hand.ore, 1);
});

test('a declined answer cannot be confirmed', () => {
  const s = main();
  const id = offerOne(s);
  give(s, 1, { ore: 1 });
  ok(s, 1, { t: 'answer', offer: id, answer: 'decline' });
  assert.equal(RULES.apply(s, 0, { t: 'confirmTrade', offer: id, with: 1 }).ok, false);
});

test('a counter goes only to the active player and they can confirm it', () => {
  const s = main();
  const id = offerOne(s);
  give(s, 1, { brick: 1 });
  ok(s, 1, { t: 'counter', offer: id, give: { brick: 1 }, get: { wood: 1 } });
  const c = s.offers.find((o) => o.from === 1);
  assert.deepEqual(c.to, [0]);
  assert.equal(RULES.apply(s, 2, { t: 'confirmTrade', offer: c.id, with: 1 }).ok, false);
  ok(s, 0, { t: 'confirmTrade', offer: c.id, with: 1 });
  assert.equal(s.seats[0].hand.brick, 1);
  assert.equal(s.seats[1].hand.wood, 1);
  conserved(s);
});

test('offers vanish at the end of the turn, and can be cancelled', () => {
  const s = main();
  const id = offerOne(s);
  ok(s, 0, { t: 'cancelOffer', offer: id });
  assert.equal(s.offers.length, 0);
  offerOne(s);
  ok(s, 0, { t: 'endTurn' });
  assert.equal(s.offers.length, 0);
});

test("nobody can offer cards they don't have or trade nothing for nothing", () => {
  const s = main();
  assert.equal(RULES.apply(s, 0, { t: 'offer', give: { wood: 1 }, get: { ore: 1 }, to: [1] }).ok, false);
  give(s, 0, { wood: 1 });
  assert.equal(RULES.apply(s, 0, { t: 'offer', give: {}, get: { ore: 0 }, to: [1] }).ok, false);
  assert.equal(RULES.apply(s, 0, { t: 'offer', give: { wood: 1 }, to: [1] }).ok, false);
  assert.equal(RULES.apply(s, 0, { t: 'offer', give: { wood: 1 }, get: { wood: 1 }, to: [1] }).ok, false);
  assert.equal(RULES.apply(s, 0, { t: 'offer', give: { wood: 1 }, get: { ore: 1 }, to: [0] }).ok, false);
  assert.equal(RULES.apply(s, 0, { t: 'offer', give: { wood: 1 }, get: { ore: 1 }, to: [] }).ok, false);
  give(s, 1, { ore: 1 });
  assert.equal(RULES.apply(s, 1, { t: 'offer', give: { ore: 1 }, get: { wood: 1 }, to: [0] }).ok, false);
});

test('cards can be given for nothing, and asked for', () => {
  const s = main();
  give(s, 0, { wood: 2 }); give(s, 1, { ore: 1 });
  ok(s, 0, { t: 'offer', give: { wood: 2 }, get: { ore: 0 }, to: [1, 2] });
  ok(s, 2, { t: 'answer', offer: s.offers[0].id, answer: 'accept' });
  ok(s, 0, { t: 'confirmTrade', offer: s.offers[0].id, with: 2 });
  assert.deepEqual([s.seats[0].hand.wood, s.seats[2].hand.wood], [0, 2]);
  ok(s, 0, { t: 'offer', give: {}, get: { ore: 1 }, to: [1] });
  assert.ok(!RULES.apply(s, 1, { t: 'counter', offer: s.offers[0].id, give: {}, get: {} }).ok);
  ok(s, 1, { t: 'answer', offer: s.offers[0].id, answer: 'accept' });
  ok(s, 0, { t: 'confirmTrade', offer: s.offers[0].id, with: 1 });
  assert.deepEqual([s.seats[0].hand.ore, s.seats[1].hand.ore], [1, 0]);
});

test('a computer player takes a gift and gives nothing away for free', () => {
  const s = main();
  give(s, 1, { ore: 1, wood: 1 });
  const offer = (g, t) => ({ id: 1, from: 0, give: g, get: t, to: [1], answers: { 1: null } });
  assert.equal(CPU.answer(s, 1, offer({ wood: 1 }, {})), 'accept');
  for (const r of ['ore', 'wood']) assert.equal(CPU.answer(s, 1, offer({}, { [r]: 1 })), 'decline');
});
