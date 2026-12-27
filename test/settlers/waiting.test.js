// Phones wait for the screen: while it acts something out, they keep what they showed before.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { BOARD, give, empty } = require('./helpers.js');
const RULES_W = require('../../web/games/westbound/js/rules.js');
const GAMES = {
  settlers: require('../../web/games/settlers/js/table.js'),
  westbound: require('../../web/games/westbound/js/table.js'),
};

// two people past the setup, and a screen that is busy whenever `screen.busy` says so
function game(id, opts = {}) {
  const clock = { t: 1000 }, sent = [], events = [], screen = { busy: false, scene: () => false };
  const T = GAMES[id].create({
    send: (pad, m) => sent.push([pad, m]), now: () => clock.t, seed: 5, first: () => 0, busy: () => screen.busy,
    emit: (e) => { events.push(e); if (e.t === 'over' || (e.t === 'rules' && e.events.some(screen.scene))) screen.busy = true; },
  });
  for (let i = 1; i <= (opts.players || 2); i++) T.join({ pad: i, phone: `ph${i}`, name: `P${i}` });
  T.start();
  while (T.state.phase === 'setup') {
    const p = T.pending;
    T.tap(p.kind === 'road' || p.kind === 'rail' ? 'edge' : 'vertex', p.spots[0]);
    if (p.kind === 'setup') T.tap('edge', T.pending.roadSpots[0]);
    T.message(T.padsOfSeat(p.seat)[0], { t: 'confirm' });
  }
  const pad = (seat) => T.padsOfSeat(seat)[0];
  const last = (seat, t = 'state') => sent.filter(([p, m]) => p === pad(seat) && m.t === t).map(([, m]) => m).pop();
  const wait = (ms) => { for (let i = 0; i < ms / 250; i++) { clock.t += 250; T.tick(); } };
  return { T, clock, sent, events, screen, pad, last, wait };
}
const toMain = (g) => { const s = g.T.state; s.phase = 'main'; s.rolled = true; g.T.refresh(); };

test('the winner is told only when the screen says so', () => {
  const g = game('settlers'), s = g.T.state, me = s.turn;
  toMain(g);
  s.seats[me].devs = Array(20).fill('victoryPoint');
  give(s, me, { wool: 1, grain: 1, ore: 1 });
  g.T.message(g.pad(me), { t: 'act', a: { t: 'buyDev' } });
  assert.equal(s.phase, 'over');
  for (const k of [0, 1]) { assert.equal(g.last(k).view.phase, 'main'); assert.equal(g.last(k).rolling, true); }
  g.wait(5000);
  // a phone that comes back meanwhile doesn't find out either
  g.T.join({ pad: 9, phone: 'ph1', name: 'P1' });
  assert.ok(!g.sent.some(([, m]) => m.view && m.view.phase === 'over'));
  g.screen.busy = false;
  g.T.reveal();
  for (const k of [0, 1]) { assert.equal(g.last(k).view.phase, 'over'); assert.ok(!g.last(k).rolling); }
});

test('a scene: hands stay as they were, taps do nothing, news and the computers wait', () => {
  const g = game('settlers'), s = g.T.state, me = s.turn, you = 1 - me;
  toMain(g);
  empty(s, me); empty(s, you);
  give(s, you, { wood: 1 });
  s.phase = 'steal'; s.victims = [you];
  g.T.refresh();
  g.screen.scene = (e) => e.t === 'steal';
  g.T.message(g.pad(me), { t: 'act', a: { t: 'steal', victim: you, pick: 0 } });
  assert.equal(s.seats[me].hand.wood, 1, 'the card changed hands');
  assert.equal(g.last(me).view.hand.wood, 0);
  assert.equal(g.last(you).view.hand.wood, 1);
  assert.equal(g.last(me, 'news'), undefined);
  g.T.message(g.pad(me), { t: 'act', a: { t: 'endTurn' } });
  assert.equal(s.turn, me);
  g.screen.busy = false;
  g.T.reveal();
  assert.equal(g.last(me).view.hand.wood, 1);
  assert.match(g.last(me, 'news').text, /You stole 1 wood/);
  assert.deepEqual([g.last(me, 'news').steal, g.last(you, 'news').steal], [{ res: 'wood', got: true }, { res: 'wood', got: false }]);
  // (the phones move the card before they get the new hand)
  const mine = g.sent.filter(([p]) => p === g.pad(me)).map(([, m]) => m.t);
  assert.deepEqual(mine.slice(-2), ['news', 'state']);
  assert.match(g.last(you, 'news').text, /stole 1 wood from you/);
  g.T.message(g.pad(me), { t: 'act', a: { t: 'endTurn' } });
  assert.equal(s.turn, you);
});

test('the building window: one player’s scene leaves the others free to build', () => {
  const g = game('settlers', { players: 5 }), s = g.T.state, me = s.turn, [a, b] = [1, 2].map((k) => (me + k) % 5);
  toMain(g);
  for (const k of [me, a, b]) empty(s, k);
  for (const k of [a, b]) give(s, k, { grain: 2, ore: 3 });
  g.T.message(g.pad(me), { t: 'act', a: { t: 'endTurn' } });
  assert.equal(s.phase, 'special');
  g.screen.scene = (e) => e.t === 'build';
  const build = (k) => { g.T.message(g.pad(k), { t: 'want', piece: 'city' }); g.T.tap('vertex', g.T.wpend[k].spots[0]); g.T.message(g.pad(k), { t: 'confirm' }); };
  build(a);
  assert.equal(g.last(a).rolling, true);
  assert.equal(g.last(a).view.hand.ore, 0); // paid for at once
  assert.ok(!g.last(b).rolling);
  build(b);                                   // the last one to finish ends the window
  assert.equal(s.seats[b].hand.ore, 0);
  for (const k of [me, a, b]) assert.equal(g.last(k).rolling, true);
  g.screen.busy = false;
  g.T.reveal();
  for (const k of [me, a, b]) assert.ok(!g.last(k).rolling);
});

test('building: the cards go on Confirm, what it wins waits for the board', () => {
  const g = game('settlers'), s = g.T.state, me = s.turn;
  toMain(g);
  empty(s, me);
  give(s, me, { grain: 5, ore: 6 });
  g.screen.scene = (e) => e.t === 'build';
  g.T.message(g.pad(me), { t: 'want', piece: 'city' });
  const [x, y] = g.T.pending.spots;
  g.T.tap('vertex', x); g.T.tap('vertex', y);
  const n = g.T.pending.put.length;
  g.T.message(g.pad(me), { t: 'confirm' });
  assert.equal(n, 2);
  assert.equal(g.last(me).rolling, true);
  assert.deepEqual([g.last(me).view.hand.grain, g.last(me).view.hand.ore], [1, 0]);
  g.screen.busy = false;
  g.T.reveal();
  assert.deepEqual([g.last(me).view.hand.grain, g.last(me).view.hand.ore], [1, 0]);
});

test('building into the fog: the cost goes at once, the card found there only later', () => {
  const g = game('settlers'), s = g.T.state, me = s.turn;
  toMain(g);
  empty(s, me);
  give(s, me, { wood: 1, brick: 1 });
  g.screen.scene = (e) => e.t === 'discover';
  g.T.message(g.pad(me), { t: 'want', piece: 'road' });
  const e = g.T.pending.spots.find((x) => BOARD.GRAPH.edges[x].hexes.length === 2);
  // fog over one tile beside it, with a forest underneath: the road costs 1 wood and finds 1
  const h = BOARD.GRAPH.edges[e].hexes[0];
  s.board.terrain[h] = 'fog';
  s.fog = { terrain: ['forest'], tokens: [5] };
  g.T.tap('edge', e);
  g.T.message(g.pad(me), { t: 'confirm' });
  assert.equal(s.board.terrain[h], 'forest');
  assert.equal(s.seats[me].hand.wood, 1);
  assert.deepEqual([g.last(me).view.hand.wood, g.last(me).view.hand.brick], [0, 0]);
  g.screen.busy = false;
  g.T.reveal();
  assert.equal(g.last(me).view.hand.wood, 1);
});

test('westbound: a move is paid for at once', () => {
  const g = game('westbound'), s = g.T.state, me = s.turn;
  toMain(g);
  s.seats[me].hand.grain = s.seats[me].hand.coal = 3;
  g.T.refresh();
  g.screen.scene = (e) => e.t === 'move';
  const u = g.last(me).view.units.find((x) => x.can), fuel = u.kind === 'train' ? 'coal' : 'grain';
  g.T.message(g.pad(me), { t: 'want', piece: 'move', unit: u.id });
  g.T.tap('vertex', g.T.pending.spots[0]);
  g.T.message(g.pad(me), { t: 'confirm' });
  assert.equal(g.last(me).rolling, true);
  assert.ok(s.seats[me].hand[fuel] < 3);
  assert.equal(g.last(me).view.hand[fuel], s.seats[me].hand[fuel]);
});

test('nothing playing: phones hear at once', () => {
  const g = game('settlers'), s = g.T.state, me = s.turn;
  toMain(g);
  give(s, me, { wool: 1, grain: 1, ore: 1 });
  g.T.message(g.pad(me), { t: 'act', a: { t: 'buyDev' } });
  assert.equal(g.last(me).view.newDevs.length, 1);
  assert.ok(!g.last(me).rolling);
});

for (const id of ['settlers', 'westbound']) {
  test(`${id}: a roll stays hidden until everything it set off is over, however long the dice take`, () => {
    const g = game(id), me = g.T.state.turn;
    g.screen.busy = true;
    g.T.message(g.pad(me), { t: 'throw' });
    g.wait(6000);
    assert.equal(g.last(me).view.phase, 'roll');
    assert.equal(g.last(me).rolling, true);
    g.screen.busy = false;
    g.wait(250);
    assert.notEqual(g.last(me).view.phase, 'roll');
    assert.ok(!g.last(me).rolling);
  });

  test(`${id}: a screen that never finishes can't lock the phones for good`, () => {
    const g = game(id), me = g.T.state.turn;
    g.screen.busy = true;
    g.T.message(g.pad(me), { t: 'throw' });
    g.wait(61000);
    assert.ok(!g.last(me).rolling);
  });
}

test('westbound: the winner is told only when the screen says so', () => {
  const g = game('westbound'), s = g.T.state;
  const k = s.turn;
  toMain(g);
  Object.assign(s.seats[k].hand, RULES_W.COST.dev);
  s.seats[k].delivered = s.goods; // (the next thing they do settles it)
  g.T.message(g.pad(k), { t: 'act', a: { t: 'buyDev' } });
  assert.equal(s.phase, 'over');
  assert.notEqual(g.last(k).view.phase, 'over');
  g.screen.busy = false;
  g.T.reveal();
  assert.equal(g.last(k).view.phase, 'over');
});
