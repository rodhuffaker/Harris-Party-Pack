// Stealing: every face-down card on the thief's phone is a real one before anybody taps it.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('./helpers.js');
const W = require('../westbound/helpers.js');

// a game a moment before the thief picks: the robber (or outlaw) is about to land on player 1
const GAMES = {
  settlers(seed) {
    const s = S.setup(S.game({ seed }));
    s.seats.forEach((p, k) => S.empty(s, k));
    const v = Object.keys(s.buildings).map(Number).find((x) => s.buildings[x].seat === 1);
    Object.assign(s, { phase: 'robber', turn: 0 });
    S.give(s, 1, { wood: 3, ore: 2, wool: 1 });
    return { s, go: () => S.ok(s, 0, { t: 'moveRobber', hex: S.G.vertices[v].hexes.find((h) => h !== s.board.robber) }), RULES: S.RULES };
  },
  westbound(seed) {
    const s = W.main({ seed });
    s.turn = 0;
    s.phase = 'outlaw';
    W.give(s, 1, { wood: 3, ore: 2, coal: 1 });
    const near = (h) => W.BOARD.GRAPH.hexes[h].vertices.some((v) => s.cities[v] && s.cities[v].seat === 1);
    return { s, go: () => W.ok(s, 0, { t: 'moveOutlaw', hex: W.RULES.spots(s, 0, 'outlaw').find(near) }), RULES: W.RULES };
  },
};

for (const id of Object.keys(GAMES)) {
  test(`${id}: the card tapped is the card taken, whichever it is`, () => {
    for (let pick = 0; pick < 6; pick++) {
      const { s, go, RULES } = GAMES[id](11);
      go();
      assert.equal(s.phase, 'steal');
      const row = s.rows[1].slice();
      const held = Object.entries(s.seats[1].hand).flatMap(([r, n]) => Array(n).fill(r));
      assert.deepEqual(row.slice().sort(), held.sort(), 'the row is exactly their hand');
      const was = s.seats[0].hand[row[pick]];
      const r = RULES.apply(s, 0, { t: 'steal', victim: 1, pick });
      assert.equal(r.events.find((e) => e.t === 'steal').res, row[pick]);
      assert.equal(s.seats[0].hand[row[pick]], was + 1);
      assert.deepEqual(s.rows, {});
    }
  });

  test(`${id}: no phone is told what lies where, only how many`, () => {
    const { s, go, RULES } = GAMES[id](11);
    go();
    assert.deepEqual(RULES.view(s, 0).victims.find((x) => x.seat === 1), { seat: 1, cards: 6 });
    for (const k of [0, 1, 2]) assert.ok(!JSON.stringify(RULES.view(s, k)).includes('"rows"'));
  });

  test(`${id}: every place in the row is as likely to hold any card`, () => {
    const N = 1500, ore = Array(6).fill(0), { s, go } = GAMES[id](1);
    const start = JSON.stringify(s);
    for (let i = 0; i < N; i++) {
      Object.assign(s, JSON.parse(start), { rng: Math.imul(i + 1, 2654435761) >>> 0 });
      go();
      s.rows[1].forEach((r, at) => { if (r === 'ore') ore[at]++; });
    }
    // 2 of the 6 are ore: a third of the time at every place (give or take 5 standard deviations)
    for (const n of ore) assert.ok(Math.abs(n / N - 1 / 3) < 0.061, `ore by place: ${ore}`);
  });

  test(`${id}: a game saved before the cards were laid out still lets the thief pick`, () => {
    const { s, go, RULES } = GAMES[id](11);
    go();
    delete s.rows;
    assert.ok(RULES.apply(s, 0, { t: 'steal', victim: 1, pick: 4 }).ok);
  });
}
