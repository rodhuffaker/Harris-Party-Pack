// The Unlimited Pieces house rule, and the longest road among as many roads as that allows.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { BOARD, RULES, G, main, give, ok, rigDice, hexWith } = require('./helpers.js');
const CPU = require('../../web/games/settlers/js/cpu.js');
const TRAIL = require('../../web/games/settlers/js/trail.js');
const PLAYBOOK = require('../../web/games/settlers/js/playbook.js');

const on = (...ids) => ({ expansions: Object.fromEntries(['unlimited', ...ids].map((x) => [x, true])) });
const COST = { road: { wood: 1, brick: 1 }, settlement: { wood: 1, brick: 1, wool: 1, grain: 1 }, city: { grain: 2, ore: 3 } };
const count = (s, seat) => ({
  road: Object.values(s.roads).filter((k) => k === seat).length,
  settlement: Object.values(s.buildings).filter((b) => b.seat === seat && b.kind === 'settlement').length,
  city: Object.values(s.buildings).filter((b) => b.seat === seat && b.kind === 'city').length,
});
// build one for seat 0 wherever it fits, with just the cards it takes
function build(s, piece) {
  give(s, 0, COST[piece]);
  return ok(s, 0, { t: 'build', piece, at: RULES.spots(s, 0, piece)[0] });
}

test('without it the pieces still run out', () => {
  const s = main();
  s.win = 99;
  for (let i = 0; i < 13; i++) build(s, 'road');
  give(s, 0, COST.road);
  assert.match(RULES.view(s, 0).options.buildWhy.road, /no roads left/);
  assert.equal(RULES.apply(s, 0, { t: 'build', piece: 'road', at: RULES.spots(s, 0, 'road')[0] }).ok, false);
});

test('with it you build past every limit, for the usual cards and on the usual spots', () => {
  const s = main(on());
  s.win = 99;
  while (count(s, 0).road < 40) build(s, 'road');
  while (count(s, 0).settlement < 9) build(s, 'settlement');
  while (count(s, 0).city < 7) build(s, 'city');
  const v = RULES.view(s, 0);
  assert.match(v.options.buildWhy.road, /You need/);
  assert.equal(v.options.buildable.road, false, 'no cards, no road');
  assert.deepEqual(JSON.parse(JSON.stringify(s)), s, 'the game can be saved');
  // what was built can still be told from the count
  assert.equal(RULES.PIECES.road - s.seats[0].pieces.road, count(s, 0).road);
  give(s, 0, COST.road);
  const bad = G.edges.find((e) => s.roads[e.id] === undefined && !RULES.spots(s, 0, 'road').includes(e.id)) || { id: +Object.keys(s.roads)[0] };
  assert.equal(RULES.apply(s, 0, { t: 'build', piece: 'road', at: bad.id }).ok, false);
});

test('it covers the expansions’ pieces, and gives Explorers no cities', () => {
  const s = main(on('cities', 'seafarers', 'rivers'));
  for (const p of ['road', 'ship', 'bridge', 'settlement', 'city', 'wall', 'knight1', 'knight2', 'knight3']) assert.equal(RULES.stock(s, 0, p), Infinity, p);
  assert.equal(RULES.stock(s, 0, 'port'), 0);
  const x = RULES.newGame(Object.assign({ seats: 3, seed: 1, layout: 'random', tokens: 'random' }, on('explorers')));
  for (const p of ['port', 'caravel', 'settler', 'crew']) assert.equal(RULES.stock(x, 0, p), Infinity, p);
  assert.equal(RULES.stock(x, 0, 'city'), 0);
});

test('a third and fourth knight can be hired', () => {
  const s = main(on('cities'));
  for (let i = 0; i < 4; i++) {
    while (!RULES.spots(s, 0, 'knight').length) build(s, 'road');
    give(s, 0, { wool: 1, ore: 1 });
    ok(s, 0, { t: 'hire', v: RULES.spots(s, 0, 'knight')[0] });
  }
  assert.equal(RULES.view(s, 0).cities.knights.length, 4);
});

test('CPUs finish games with it, alone and with everything else', () => {
  const all = ['fiveSix', 'seafarers', 'fishermen', 'rivers', 'caravans', 'raids', 'harbormaster', 'cities', 'explorers', 'friendly', 'unlimited', 'endlessBank', 'endlessDeck'];
  for (const [ids, seats, win] of [[[], 2, 24], [['seafarers', 'rivers'], 4], [['cities', 'raids'], 3], [['explorers'], 3], [all, 6]]) {
    const s = RULES.newGame(Object.assign({ seats, seed: 7, layout: 'random', tokens: 'random', win }, on(...ids)));
    for (let n = 0; s.phase !== 'over' && n < 9000; n++) {
      const k = RULES.acting(s).find((x) => CPU.next(s, x));
      assert.ok(k !== undefined, `${ids}: nobody can move in ${s.phase}`);
      ok(s, k, CPU.next(s, k));
    }
    assert.equal(s.phase, 'over', `${ids} never ended`);
  }
});

test('the playbook names no limits', () => {
  const ex = RULES.PARTS.full(Object.fromEntries(RULES.EXPANSIONS.map((x) => [x.id, true])));
  const c = { ex, win: 10, art: () => '', cost: () => '', devCards: () => '', progressCards: () => '' };
  const text = PLAYBOOK.chapters(ex).here.flatMap((ch) => ch.pages.map((p) => p.html(c))).join('\n');
  assert.doesNotMatch(text, /You have \d+ (roads|settlements|cities|knights)|\d+ each<|\d+ each, 1|how many you have left/);
});

test('with Unlimited Resources a roll pays everyone in full, however many cards are out', () => {
  for (const [ids, paid] of [[[], 0], [['endlessBank'], 2]]) {
    const s = main({ expansions: Object.fromEntries(ids.map((x) => [x, true])) });
    const hex = hexWith(s, 6), res = BOARD.RESOURCE_OF[s.board.terrain[hex]];
    s.buildings = Object.fromEntries([0, 2].map((i) => [G.hexes[hex].vertices[i], { seat: i / 2, kind: 'city' }]));
    s.bank[res] -= 18; s.seats[2].hand[res] += 18; // nearly all of a normal bank is out
    ok(s, 0, { t: 'endTurn' });
    rigDice(s, 6);
    const before = [0, 1].map((k) => s.seats[k].hand[res]);
    ok(s, 1, { t: 'roll' });
    for (const k of [0, 1]) assert.ok(paid ? s.seats[k].hand[res] >= before[k] + paid : s.seats[k].hand[res] === before[k], `${ids} seat ${k}`);
  }
});

test('gold picked for someone away still works with a bank that never runs out', () => {
  const s = main({ expansions: { endlessBank: true, seafarers: true } });
  s.phase = 'gold'; s.gold = { 1: 2 }; s.afterGold = 'main';
  ok(s, -1, { t: 'autoGold', seat: 1 });
  assert.equal(RULES.KINDS.reduce((n, r) => n + (s.seats[1].hand[r] || 0), 0), 2);
});

test('with Unlimited Dev Cards the deck is dealt again once it is empty', () => {
  for (const [ex, size] of [[{}, 25], [{ endlessDeck: true }, 25], [{ endlessDeck: true, fiveSix: true }, 34]]) {
    const s = main({ expansions: ex });
    s.win = 99;
    for (let i = 0; i < size; i++) { give(s, 0, { wool: 1, grain: 1, ore: 1 }); ok(s, 0, { t: 'buyDev' }); }
    give(s, 0, { wool: 1, grain: 1, ore: 1 });
    assert.equal(RULES.apply(s, 0, { t: 'buyDev' }).ok, !!ex.endlessDeck);
    if (ex.endlessDeck) {
      assert.equal(s.deck.length, size - 1);
      const cards = s.seats[0].newDevs;
      assert.equal(cards.length, size + 1);
      assert.equal(cards.slice(0, size).filter((c) => c === 'victoryPoint').length, 5);
    }
  }
});

test('neither brings development cards into games that have none', () => {
  for (const x of ['cities', 'explorers']) assert.equal(RULES.newGame({ seats: 3, seed: 2, layout: 'random', tokens: 'random', expansions: { endlessDeck: true, [x]: true } }).deck.length, 0);
});

// ---- the longest road ---------------------------------------------------------------------
// every trail tried one by one
function slow(roads, corners) {
  const at = new Map(), used = new Set();
  corners.forEach(({ edges }, i) => { for (const e of edges) at.set(e, (at.get(e) || []).concat(i)); });
  const walk = (e, from) => {
    used.add(e);
    const to = at.get(e).find((i) => i !== from);
    let best = 0;
    for (const j of corners[to].joins) if (j.includes(e)) { const f = j[0] === e ? j[1] : j[0]; if (!used.has(f)) best = Math.max(best, walk(f, to)); }
    used.delete(e);
    return best + roads.get(e);
  };
  return Math.max(0, ...[...roads.keys()].flatMap((e) => at.get(e).map((i) => walk(e, i))));
}

test('the longest trail is the one found by trying them all', () => {
  const r = BOARD.rng(3);
  for (let n = 0; n < 1500; n++) {
    const roads = new Map([[r.int(G.edges.length), 1 + r.int(2)]]);
    for (let i = r.int(28); i > 0; i--) {
      const own = [...roads.keys()], v = G.vertices[G.edges[own[r.int(own.length)]].v[r.int(2)]];
      roads.set(v.edges[r.int(v.edges.length)], 1 + r.int(2));
    }
    const corners = G.vertices.slice().sort((a, b) => a.x - b.x).map((v) => {
      const edges = v.edges.filter((e) => roads.has(e));
      return { edges, joins: edges.flatMap((e, i) => edges.slice(i + 1).map((f) => [e, f])).filter(() => r.int(6)) };
    });
    const got = TRAIL.longest(roads, corners);
    assert.equal(got.length, slow(roads, corners));
    assert.equal(got.path.reduce((x, e) => x + roads.get(e), 0), got.length);
    assert.equal(new Set(got.path).size, got.path.length);
    for (let i = 1; i < got.path.length; i++) assert.ok(corners.some((c) => c.joins.some((j) => j.includes(got.path[i]) && j.includes(got.path[i - 1]))));
  }
});

test('a road on every edge of the island is measured at once', () => {
  const s = main(on());
  s.buildings = {};
  s.roads = Object.fromEntries(G.edges.map((e) => [e.id, 0]));
  const t = Date.now();
  assert.equal(RULES.roadLength(s, 0), 55);
  assert.ok(Date.now() - t < 3000, 'trying every trail takes over a minute');
});
