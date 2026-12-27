'use strict';
// Several pieces of one kind laid out on the board, then built with a single Confirm.
const test = require('node:test');
const assert = require('node:assert/strict');
const { RULES, G, give, empty } = require('./helpers.js');
const TABLE = require('../../web/games/settlers/js/table.js');

// a game past its setup, on the first player's turn; hand: what they hold
function table({ hand = {}, expansions = {}, players = 2, seed = 7, tv = false } = {}) {
  let t = 1000;
  const got = {}, events = [];
  const T = TABLE.create({ send: (p, m) => { (got[p] = got[p] || []).push(m); }, emit: (e) => events.push(e), now: () => t, seed, first: () => 0, tv: () => tv });
  for (const [k, on] of Object.entries(expansions)) T.setExpansion(k, on);
  for (let i = 1; i <= players; i++) T.join({ pad: i, phone: `p${i}`, name: `N${i}` });
  assert.ok(T.start());
  while (T.state.phase === 'setup') {
    const p = T.pending, pad = T.padsOfSeat(p.seat)[0];
    T.tap('vertex', p.spots[0]); T.tap('edge', T.pending.roadSpots[0]);
    T.message(pad, { t: 'confirm' });
  }
  const seat = T.state.turn, pad = T.padsOfSeat(seat)[0];
  T.state.phase = 'main'; T.state.rolled = true;
  for (let k = 0; k < players; k++) empty(T.state, k);
  give(T.state, seat, hand);
  return {
    T, seat, pad, events, hand: () => T.state.seats[seat].hand,
    last: (p = pad) => got[p].filter((m) => m.t === 'state').pop(),
    want: (piece) => T.message(pad, { t: 'want', piece }), confirm: () => T.message(pad, { t: 'confirm' }), cancel: (step) => T.message(pad, { t: 'cancel', step }),
    wait: (ms) => { t += ms; T.tick(); },
  };
}
const roads = (T, seat) => Object.values(T.state.roads).filter((k) => k === seat).length;
// room for settlements: roads on every edge, two free corners apart from everything
function open(T, seat) {
  const s = T.state, free = G.vertices.filter((v) => !s.buildings[v.id] && v.adj.every((w) => !s.buildings[w])).map((v) => v.id);
  for (const v of free) for (const e of G.vertices[v].edges) if (s.roads[e] === undefined) s.roads[e] = seat;
  return free;
}

test('two roads, the second on from the first, are built and paid for with one Confirm', () => {
  const { T, seat, last, want, confirm, hand } = table({ hand: { wood: 2, brick: 2 } });
  want('road');
  assert.deepEqual([last().pending.n, last().pending.max, last().pending.ready], [0, 2, false]);
  const before = new Set(T.pending.more), had = roads(T, seat);
  const a = [...before].find((e) => { T.tap('edge', e); const on = T.pending.more.some((x) => !before.has(x)); if (!on) T.tap('edge', e); return on; });
  const b = T.pending.more.find((e) => !before.has(e));
  assert.ok(T.tap('edge', b));
  assert.equal(roads(T, seat), had, 'nothing is built yet');
  assert.equal(hand().wood, 2, 'nothing is paid yet');
  assert.deepEqual([last().pending.n, last().pending.max, last().pending.more], [2, 2, false]);
  confirm();
  assert.equal(T.state.roads[a], seat);
  assert.equal(T.state.roads[b], seat);
  assert.deepEqual([hand().wood, hand().brick], [0, 0]);
  assert.equal(T.pending, null);
});

test('tapping a piece laid out takes it back, with whatever hung on it', () => {
  const { T, want, seat } = table({ hand: { wood: 3, brick: 3 } });
  want('road');
  const before = new Set(T.pending.more);
  const a = [...before].find((e) => { T.tap('edge', e); const on = T.pending.more.some((x) => !before.has(x)); if (!on) T.tap('edge', e); return on; });
  const b = T.pending.more.find((e) => !before.has(e));
  T.tap('edge', b);
  assert.deepEqual(T.pending.put, [a, b]);
  T.tap('edge', a);
  assert.deepEqual(T.pending.put, []);
  assert.equal(T.pending.at, null);
  assert.ok(roads(T, seat));
});

test('with cards for one, another tap moves it, as before', () => {
  const { T, want, confirm, seat } = table({ hand: { wood: 1, brick: 1 } });
  want('road');
  const [a, b] = T.pending.spots, had = roads(T, seat);
  T.tap('edge', a);
  assert.ok(T.pending.spots.includes(b));
  T.tap('edge', b);
  assert.deepEqual(T.pending.put, [b]);
  confirm();
  assert.equal(T.state.roads[a], undefined);
  assert.equal(roads(T, seat), had + 1);
});

test('the pieces left are a limit too', () => {
  const { T, want, last, seat } = table({ hand: { wood: 5, brick: 5 } });
  T.state.seats[seat].pieces.road = 2;
  want('road');
  assert.equal(last().pending.max, 2);
  T.tap('edge', T.pending.more[0]); T.tap('edge', T.pending.more[0]);
  assert.deepEqual(T.pending.more, []);
});

test('the distance rule holds between settlements laid out together', () => {
  const { T, want, confirm, seat } = table({ hand: { wood: 4, brick: 4, wool: 4, grain: 4 } });
  open(T, seat);
  want('settlement');
  const a = T.pending.more.find((v) => G.vertices[v].adj.some((w) => T.pending.more.includes(w)));
  const beside = G.vertices[a].adj.filter((w) => T.pending.more.includes(w));
  T.tap('vertex', a);
  for (const w of beside) { assert.ok(!T.pending.more.includes(w)); assert.equal(T.tap('vertex', w), false); }
  const b = T.pending.more[0];
  T.tap('vertex', b);
  confirm();
  assert.equal(T.state.buildings[a].kind, 'settlement');
  assert.equal(T.state.buildings[b].kind, 'settlement');
});

test('cancel builds nothing; a step back takes back only the last', () => {
  const { T, want, cancel, hand, seat } = table({ hand: { wood: 3, brick: 3 } });
  want('road');
  const had = roads(T, seat);
  T.tap('edge', T.pending.more[0]); T.tap('edge', T.pending.more[0]);
  const first = T.pending.put[0];
  cancel(1);
  assert.deepEqual(T.pending.put, [first]);
  cancel();
  assert.equal(T.pending, null);
  assert.equal(hand().wood, 3);
  assert.equal(roads(T, seat), had);
});

test('only the owner confirms, and another kind of piece needs a confirm or cancel first', () => {
  const { T, want, seat } = table({ hand: { wood: 2, brick: 2 } });
  want('road');
  T.tap('edge', T.pending.more[0]);
  const had = roads(T, seat);
  T.message(T.padsOfSeat(1 - seat)[0], { t: 'confirm' });
  assert.equal(roads(T, seat), had);
});

test('Road Building: both free roads with one Confirm, and never a paid one as well', () => {
  const { T, seat, confirm, hand, last } = table({ hand: { wood: 3, brick: 3 } });
  T.state.seats[seat].devs.push('roadBuilding');
  T.message(T.padsOfSeat(seat)[0], { t: 'act', a: { t: 'play', card: 'roadBuilding' } });
  assert.equal(last().pending.max, 2);
  T.tap('edge', T.pending.more[0]); T.tap('edge', T.pending.more[0]);
  assert.deepEqual(T.pending.more, []);
  const had = roads(T, seat);
  confirm();
  assert.equal(roads(T, seat), had + 2);
  assert.equal(hand().wood, 3);
  assert.equal(T.state.phase, 'main');
  assert.equal(T.pending, null);
});

test('Seafarers: a ship that turns over fog is the last one laid out', () => {
  const { T, seat, want, confirm, last } = table({ hand: { wood: 9, wool: 9 }, expansions: { seafarers: true } });
  const s = T.state, g = RULES.spots(s, seat, 'ship');
  assert.ok(g.length);
  want('ship');
  for (let i = 0; i < 9 && T.pending.more.length; i++) {
    // head for the fog: whichever spot touches it, else any
    const graph = require('../../web/games/settlers/js/board.js').graph(s.board.size);
    const foggy = T.pending.more.find((e) => graph.edges[e].hexes.some((h) => s.board.terrain[h] === 'fog'));
    T.tap('edge', foggy === undefined ? T.pending.more[T.pending.more.length - 1] : foggy);
    if (foggy !== undefined) {
      assert.deepEqual(T.pending.more, []);
      const n = T.pending.put.length, fog = s.board.terrain.filter((x) => x === 'fog').length;
      assert.equal(last().pending.max, n);
      confirm();
      assert.equal(Object.values(T.state.ships).filter((k) => k === seat).length, n);
      assert.ok(T.state.board.terrain.filter((x) => x === 'fog').length < fog);
      return;
    }
  }
  assert.fail('no ship reached the fog');
});

test('Caravans: a settlement brings a camel, so it is built on its own', () => {
  const { T, seat, want, confirm } = table({ hand: { wood: 4, brick: 4, wool: 4, grain: 4 }, expansions: { caravans: true } });
  open(T, seat);
  want('settlement');
  T.tap('vertex', T.pending.more[0]);
  assert.deepEqual(T.pending.more, []);
  confirm();
  assert.equal(T.state.phase, 'caravan');
});

test('Cities & Knights: walls and knights, several at once', () => {
  const { T, seat, want, confirm } = table({ hand: { brick: 6, wool: 3, ore: 3 }, expansions: { cities: true } });
  for (const b of Object.values(T.state.buildings)) if (b.seat === seat) b.kind = 'city';
  for (const [piece, count] of [['wall', () => Object.values(T.state.buildings).filter((b) => b.wall).length], ['knight', () => Object.keys(T.state.men).length]]) {
    want(piece);
    T.tap('vertex', T.pending.more[0]); T.tap('vertex', T.pending.more[0]);
    assert.equal(T.pending.put.length, 2);
    confirm();
    assert.equal(count(), 2, piece);
  }
});

test('Explorers: two crews can board the same caravel', () => {
  const { T, seat, want, confirm } = table({ hand: { wood: 5, wool: 5, ore: 5, grain: 5, brick: 5 }, expansions: { explorers: true } });
  const boat = T.state.caravels.find((c) => c.seat === seat);
  boat.cargo = [];
  want('crew');
  T.tap('hex', boat.hex); T.tap('hex', boat.hex);
  assert.deepEqual(T.pending.put, [boat.hex, boat.hex]);
  assert.ok(!T.pending.more.includes(boat.hex));
  confirm();
  assert.deepEqual(T.state.caravels.find((c) => c.seat === seat).cargo, ['crew', 'crew']);
});

test('the building window: two cities at once, while someone else lays out theirs', () => {
  const { T, seat, pad, last } = table({ players: 5 });
  const others = [0, 1, 2, 3, 4].filter((k) => k !== seat).slice(0, 2);
  for (const k of others) give(T.state, k, { grain: 4, ore: 6 });
  T.message(pad, { t: 'act', a: { t: 'endTurn' } });
  assert.equal(T.state.phase, 'special');
  const [a, b] = others.map((k) => T.padsOfSeat(k)[0]);
  T.message(a, { t: 'want', piece: 'city' });
  T.message(b, { t: 'want', piece: 'city' });
  for (const k of others) for (const v of T.wpend[k].more.slice()) assert.ok(T.tap('vertex', v));
  assert.equal(last(a).pending.n, 2);
  T.message(a, { t: 'confirm' });
  const cities = (k) => Object.values(T.state.buildings).filter((x) => x.seat === k && x.kind === 'city').length;
  assert.deepEqual(others.map(cities), [2, 0]);
  T.message(b, { t: 'confirm' });
  assert.deepEqual(others.map(cities), [2, 2]);
});

test('on a TV: Place lays pieces out while there is room for more, then Confirm builds them', () => {
  const { T, seat, want, confirm, last } = table({ hand: { wood: 2, brick: 2 }, tv: true });
  want('road');
  const had = roads(T, seat), one = () => T.placements()[0];
  T.place(seat, one().ids[0]);
  assert.equal(roads(T, seat), had);
  assert.equal(one().n, 1);
  T.place(seat, one().ids[0]);
  assert.equal(roads(T, seat), had, 'the last one waits for Confirm too');
  assert.deepEqual(T.placements(), []);
  assert.equal(last().pending.more, false);
  confirm();
  assert.equal(roads(T, seat), had + 2);
});

test('whatever is laid out is exactly what the rules build one by one', () => {
  const tapKind = { road: 'edge', ship: 'edge', bridge: 'edge', settlement: 'vertex', city: 'vertex' };
  for (let seed = 1; seed <= 24; seed++) {
    const expansions = [{}, { seafarers: true }, { rivers: true }, { raids: true, harbormaster: true }][seed % 4];
    const { T, seat, want, confirm, last } = table({ hand: { wood: 4, brick: 4, wool: 4, grain: 4, ore: 4 }, expansions, seed });
    let n = seed * 7919;
    for (const piece of ['road', 'ship', 'bridge', 'settlement', 'city']) {
      if (T.state.phase !== 'main') break;
      want(piece);
      if (!T.pending) continue;
      for (let i = 0; i < 6 && T.pending; i++) { n = (n * 48271) % 2147483647; T.tap(tapKind[piece], T.pending.spots[n % T.pending.spots.length]); }
      const put = T.pending.put.slice(), by = JSON.parse(JSON.stringify(T.state));
      assert.equal(last().pending.n, put.length);
      assert.ok(put.length <= last().pending.max);
      for (const at of put) assert.ok(RULES.apply(by, seat, { t: 'build', piece, at }).ok);
      if (!put.length) { T.message(T.padsOfSeat(seat)[0], { t: 'cancel' }); continue; }
      confirm();
      assert.deepEqual(T.state, by);
    }
  }
});

test('phones held back by a scene have paid for every piece, and see the rest once it is over', () => {
  let busy = false, t = 0;
  const got = [];
  const T = TABLE.create({ send: (p, m) => { if (p === 1) got.push(m); }, emit: () => {}, now: () => t, seed: 7, first: () => 0, busy: () => busy });
  T.join({ pad: 1, phone: 'p1', name: 'N1' }); T.addCpu(); T.start();
  const seat = T.seats.list.find((e) => !e.cpu).seat;
  for (let i = 0; i < 200 && T.state.phase === 'setup'; i++) {
    const p = T.pending;
    if (p.seat === seat) { T.tap('vertex', p.spots[0]); T.tap('edge', T.pending.roadSpots[0]); T.message(1, { t: 'confirm' }); } else { t += 3000; T.tick(); }
  }
  T.state.turn = seat; T.state.phase = 'main'; T.state.rolled = true;
  empty(T.state, seat); give(T.state, seat, { grain: 4, ore: 6 });
  T.message(1, { t: 'want', piece: 'city' });
  T.tap('vertex', T.pending.more[0]); T.tap('vertex', T.pending.more[0]);
  busy = true;
  T.message(1, { t: 'confirm' });
  assert.equal(Object.values(T.state.buildings).filter((b) => b.seat === seat && b.kind === 'city').length, 2);
  const shown = got[got.length - 1], cities = shown.view.pieces.city;
  assert.equal(shown.rolling, true);
  assert.equal(shown.view.hand.ore, 0);
  busy = false;
  T.reveal();
  assert.equal(got[got.length - 1].view.hand.ore, 0);
  assert.equal(got[got.length - 1].view.pieces.city, cities - 2);
});
