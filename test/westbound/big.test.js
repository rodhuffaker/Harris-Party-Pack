'use strict';
// The Expansion map: the same country in smaller tiles, for 5 or 6 players (or fewer who want it).
const test = require('node:test');
const assert = require('node:assert/strict');
const { BOARDS, BOARD, RULES, ok, play } = require('./helpers.js');
const TABLE = require('../../web/games/westbound/js/table.js');
const BIG = BOARDS.of('big'), G = BIG.GRAPH;
const red = (n) => n === 6 || n === 8;

test('the big map: half as many tiles and cities again, with every city of the original', () => {
  const sites = Object.entries(BIG.SITES), names = sites.map(([, x]) => x.name);
  assert.equal(G.hexes.length, 103);
  assert.equal(sites.length, 69);
  assert.equal(new Set(names).size, 69);
  for (const x of Object.values(BOARD.SITES)) assert.ok(names.includes(x.name), x.name);
  assert.equal(sites.filter(([, x]) => x.start).length, 32);
  for (const [v] of sites) for (const w of G.vertices[v].adj) assert.ok(!BIG.SITES[w], `${BIG.SITES[v].name} is next to another city`);
  assert.equal(new Set(BIG.TRACKS).size, 30);
  for (const e of BIG.TRACKS) assert.ok(G.edges[e]);
  // all one piece: every city can be walked to
  const seen = new Set([+sites[0][0]]);
  for (const v of seen) for (const w of G.vertices[v].adj) seen.add(w);
  assert.equal(seen.size, G.vertices.length);
});

test('no two red numbers start side by side on it, and 18 numbers can move', () => {
  assert.equal(BIG.LOOSE.length, 18);
  assert.ok(BIG.WEST.length >= 18);
  for (const first of [true, false]) for (let seed = 1; seed <= 20; seed++) {
    const t = RULES.newGame({ seats: 6, seed, first }).board.tokens;
    assert.deepEqual([9, 10, 11].map((n) => BIG.LOOSE.filter((h) => t[h] === n).length), [6, 6, 6]);
    for (const h of G.hexes) if (red(t[h.id])) assert.ok(!h.neighbors.some((x) => red(t[x])), `tile ${h.id}`);
  }
});

test('5 and 6 always play on it, fewer when they ask, and a bigger bank and deck come with it', () => {
  for (const [seats, map, want] of [[2, undefined, 'usa'], [4, undefined, 'usa'], [3, 'big', 'big'], [5, undefined, 'big'], [6, 'usa', 'big']]) {
    const s = RULES.newGame({ seats, map, seed: 3, first: true }), size = RULES.SIZE[want];
    assert.equal(s.board.map, want);
    assert.equal(RULES.view(s, 0).map, want);
    assert.equal(Object.keys(s.cities).length, size.cities);
    assert.equal(s.deck.length, Object.values(size.deck).reduce((a, b) => a + b, 0));
    assert.equal(s.goods, seats > 3 ? 8 : 10);
    for (const r of RULES.RES) assert.equal(s.bank[r] + s.seats.reduce((n, p) => n + p.hand[r], 0), size.bank);
  }
});

test('both starts work with 5 and 6: three cities, a rail and a train each', () => {
  for (const seats of [5, 6]) for (const first of [true, false]) {
    const s = play(RULES.newGame({ seats, seed: 5, first }), (x) => x.phase !== 'setup'), c = Object.values(s.cities);
    assert.equal(c.length, 18);
    assert.equal(c.filter((x) => x.seat === null).length, 18 - 3 * seats);
    for (let k = 0; k < seats; k++) {
      assert.equal(c.filter((x) => x.seat === k).length, 3);
      assert.equal(Object.values(s.rails).filter((x) => x === k).length, 1);
      assert.equal(RULES.unitsOf(s, k, 'train').length, 1);
    }
  }
});

test('whole games with 5 and 6 computers end with a winner', () => {
  for (const seats of [5, 6]) for (let seed = 1; seed <= 3; seed++) {
    const s = play(RULES.newGame({ seats, seed, first: seed % 2 === 1 }));
    assert.equal(s.phase, 'over');
    assert.equal(s.seats[s.winner].delivered, s.goods);
  }
});

test('games on both maps can go on side by side, and an old saved game is on the original one', () => {
  const a = RULES.newGame({ seats: 4, seed: 2, first: true }), b = RULES.newGame({ seats: 6, seed: 2, first: true });
  delete a.board.map;
  for (const s of [a, b, a]) {
    const M = BOARDS.of(s.board), n = M.GRAPH.edges.length;
    assert.equal(M.map, s === b ? 'big' : 'usa');
    for (const e of RULES.spots(s, s.turn, 'rail')) assert.ok(e < n);
    assert.deepEqual(RULES.spots(s, s.turn, 'outlaw').filter((h) => !M.GRAPH.hexes[h]), []);
    if (s.phase === 'roll') ok(s, s.turn, { t: 'roll' });
  }
});

test('the lobby: a fifth player brings in the big map, and it stays while they are there', () => {
  const T = TABLE.create({ send() {}, emit() {}, now: () => 1000, seed: 9, first: () => 0 });
  for (let i = 1; i <= 4; i++) T.join({ pad: i, phone: `p${i}`, name: `N${i}` });
  assert.equal(T.opts.map, 'usa');
  assert.equal(T.most(), 4);
  T.join({ pad: 5, phone: 'p5', name: 'N5' });
  assert.equal(T.opts.map, 'big');
  assert.equal(T.most(), 6);
  assert.ok(!T.setOption('map', 'usa'));
  assert.ok(T.addCpu());
  assert.ok(!T.addCpu());
  assert.equal(new Set(T.seats.list.map((e) => e.color)).size, 6);
  T.drop(T.seats.list[5].seat);
  T.drop(T.seats.list[4].seat);
  assert.ok(T.setOption('map', 'usa'));
  assert.ok(T.setOption('map', 'big')); // four may pick it too
  T.start();
  assert.equal(T.state.board.map, 'big');
});
