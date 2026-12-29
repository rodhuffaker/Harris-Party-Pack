// Harvest rolls, planting time, hiring from the closest farmer, paying cash, and winning free of debt.
// Run with: node --test test/*/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const BF = require('../../web/games/farms/js/rules.js');
const CPU = require('../../web/games/farms/js/cpu.js');

const game = (n = 2, opt = {}) => new BF.Game(Object.assign({ players: Array.from({ length: n }, (_, i) => ({ name: 'P' + i })), rng: () => 0.99 }, opt));
const deal = (f) => BF.DEALS.findIndex(f);
const kinds = (ev) => ev.map((e) => e.k);

test('landing in a harvest season stops for a second roll, and that die sets the payout', () => {
  const g = game();
  const p = g.players[0];
  p.pos = 18; p.own.hay = 3; p.own.tractor = 1; p.mods.hay = 2;
  const ev = g.roll(0, 3);   // 21: first hay cutting
  assert.equal(g.phase, 'harvest');
  assert.ok(!kinds(ev).includes('harvest') && !kinds(ev).includes('land'));
  const reap = ev[ev.length - 1];
  assert.deepEqual(reap, { k: 'reap', seat: 0, crop: 'hay', label: 'First hay cutting', units: 3, mod: 2, pays: BF.CROPS.hay.pay.map((n) => n * 6) });
  assert.equal(g.roll(1, 4), null);
  assert.equal(g.end(0), null);
  const ev2 = g.roll(0, 4);
  assert.deepEqual(ev2[0], { k: 'roll', seat: 0, dice: [4], n: 4, harvest: 'hay' });
  assert.equal(ev2[1].k, 'harvest');
  assert.equal(ev2[1].die, 4);
  assert.equal(ev2[1].gross, BF.CROPS.hay.pay[3] * 6);
  assert.equal(p.pos, 21);   // the truck stays put
  // then the bill, and what the square itself does
  assert.ok(ev2.findIndex((e) => e.deck === 'bills') < kinds(ev2).indexOf('land'));
  assert.equal(g.phase, 'after');
  assert.equal(g.reap, null);
});

test('waiting for the harvest roll, nothing can be bought, borrowed, rented or traded', () => {
  const g = game();
  const p = g.players[0];
  p.pos = 18; p.cash = 50000;
  p.hand = [deal((d) => d.gets.tractor)];
  g.roll(0, 3);
  assert.equal(g.buy(0, p.hand[0]), null);
  assert.equal(g.borrow(0, 1000), null);
  assert.equal(g.repay(0, 1000), null);
  assert.equal(g.rent(0, 0), null);
  assert.equal(g.propose(0, 1, { cash: 100 }, { cash: 200 }), null);
  assert.equal(CPU.nextMove(g, 0), null);
});

test('a square that sends you ahead to a harvest also waits for the roll, and its own square does nothing more', () => {
  const g = game();
  g.players[0].pos = 16;
  g.roll(0, 2);             // 18: go ahead to 21
  assert.equal(g.phase, 'harvest');
  const ev = g.roll(0, 1);
  assert.ok(!kinds(ev).includes('land'));
  assert.equal(g.phase, 'after');
});

test('payout: the chart, times fields, times the bonus', () => {
  assert.equal(BF.payout('corn', 2, 6), 21000);
  assert.equal(BF.payout('cattle', 10, 1), 600);
  assert.equal(BF.payout('wheat', 1, 1, 0.5), 1000);
});

test('land can only be bought from New Year through the Spring Planting corner', () => {
  const g = game();
  const p = g.players[0];
  p.cash = 100000;
  assert.equal(BF.SQUARES[BF.PLANT_BY].name, 'Spring Planting');
  for (const what of BF.FIELDS) {
    const d = BF.DEALS[deal((x) => x.gets[what])];
    for (const pos of [0, 1, 13]) { p.pos = pos; assert.equal(BF.cantBuy(p, d), null, `${what} on ${pos}`); }
    for (const pos of [14, 30, 51]) { p.pos = pos; assert.match(BF.cantBuy(p, d), /Spring Planting/, `${what} on ${pos}`); }
  }
  p.pos = 30;
  p.hand = [deal((x) => x.gets.wheat && x.gets.harvester)];
  assert.equal(g.buy(0, p.hand[0]), null);   // the harvester comes with land
});

test('machines and cattle can be bought all year', () => {
  const p = game().players[0];
  p.cash = 100000; p.pos = 30;
  for (const k of ['tractor', 'harvester', 'cattle']) assert.equal(BF.cantBuy(p, BF.DEALS[deal((d) => d.gets[k] && Object.keys(d.gets).length === 1)]), null, k);
});

test('a hired machine is paid for to the closest farmer who has one', () => {
  const g = game(4);
  const [p, a, b, c] = g.players;
  p.pos = 29; a.pos = 20; b.pos = 33; c.pos = 31;
  a.own.harvester = b.own.harvester = 1;   // c is nearest, but has none
  g.roll(0, 1);                            // 30: wheat
  const had = b.cash;
  const ev = g.roll(0, 3);
  const h = ev.find((e) => e.k === 'harvest');
  assert.equal(h.hire, BF.HIRE.wheat.each);
  assert.equal(h.hireTo, 2);
  assert.equal(b.cash, had + h.hire);
  assert.ok(ev.some((e) => e.k === 'cash' && e.seat === 0 && e.why === 'hire' && e.n === -h.hire));
  assert.ok(ev.some((e) => e.k === 'cash' && e.seat === 2 && e.why === 'lent' && e.n === h.hire));
});

test('closest goes round the board either way, and a tie goes to whoever plays next', () => {
  const g = game(4);
  const [p, a, b, c] = g.players;
  p.pos = 50; a.pos = 40; b.pos = 3; c.pos = 25;
  a.own.tractor = b.own.tractor = c.own.tractor = 1;
  assert.equal(g.lender(0, 'tractor'), 2);   // 5 away, across New Year
  a.pos = 45;
  assert.equal(g.lender(0, 'tractor'), 1);
  assert.equal(g.lender(3, 'tractor'), 1);   // 20 each way? 25 to 45 = 20, 25 to 3 = 22
  c.pos = 24;                                // 21 to each
  assert.equal(g.lender(3, 'tractor'), 1);
});

test('if nobody has the machine, the hire goes to the bank', () => {
  const g = game();
  const [p, q] = g.players;
  p.pos = 29;
  g.roll(0, 1);
  const ev = g.roll(0, 3);
  assert.equal(ev.find((e) => e.k === 'harvest').hireTo, -1);
  assert.equal(q.cash, 5000);
});

test('a deal can be paid for in cash, in full, with the loan left alone', () => {
  const g = game();
  const p = g.players[0];
  const corn = deal((d) => d.gets.corn && d.price === 20000);
  p.hand = [corn]; p.cash = 25000;
  assert.equal(g.buy(0, corn, 20100), null);
  assert.equal(g.buy(0, corn, 3900), null);   // less than the down payment
  assert.deepEqual(g.buy(0, corn, 20000)[0], { k: 'buy', seat: 0, card: corn, down: 20000, borrowed: 0 });
  assert.equal(p.cash, 5000);
  assert.equal(p.loan, 5000);
});

test('up against the loan limit: the bank lends what is left, and cash covers the rest', () => {
  const p = game().players[0];
  const d = { price: 20000, gets: { corn: 1 } };
  p.loan = 45000; p.cash = 14000;
  assert.equal(BF.leastCash(p, d), 15000);
  assert.match(BF.cantBuy(p, d), /lend/);
  p.cash = 15000;
  assert.equal(BF.cantBuy(p, d), null);
  p.loan = BF.LIMIT + 3000; p.cash = 20000;
  assert.equal(BF.leastCash(p, d), 20000);
  assert.equal(BF.cantBuy(p, d), null);
});

test('nobody wins while they owe the bank; paying it off wins', () => {
  const g = game(2, { target: 30000 });
  const p = g.players[0];
  p.cash = 40000;
  assert.ok(!kinds(g.roll(0, 5)).includes('win'));
  assert.equal(g.phase, 'after');
  assert.ok(!kinds(g.repay(0, 4000)).includes('win'));
  assert.ok(kinds(g.repay(0, 1e6)).includes('win'));
  assert.equal(g.winner, 0);
});

test('a CPU past the goal clears its loan to win', () => {
  const g = game(2, { target: 30000 });
  g.players[0].cash = 14000;
  const m = CPU.nextMove(g, 0);
  assert.equal(m.t, 'repay');
  assert.ok(kinds(g.repay(0, m.n)).includes('win'));
});
