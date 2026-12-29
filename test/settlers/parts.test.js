'use strict';
// The expansions taken apart: each part on its own, any mix of them, and what can't be mixed.
const test = require('node:test');
const assert = require('node:assert/strict');
const { BOARD, RULES, ok, setup } = require('./helpers.js');
const PARTS = require('../../web/games/settlers/js/parts.js');
const CPU = require('../../web/games/settlers/js/cpu.js');
const PLAYBOOK = require('../../web/games/settlers/js/playbook.js');
const TUTOR = require('../../web/games/settlers/js/tutor.js');
const TABLE = require('../../web/games/settlers/js/table.js');

const { CITIES } = RULES;
const IDS = PARTS.PARTS.map((p) => p.id);
const NONE = Object.fromEntries(IDS.map((x) => [x, false]));
const pick = (...ids) => ids.reduce((ex, id) => PARTS.choose(ex, id, true), PARTS.full({}));
const on = (ex) => IDS.filter((x) => ex[x]);
const game = (ex, opts) => RULES.newGame(Object.assign({ seats: 3, seed: 5, layout: 'random', tokens: 'random', expansions: ex }, opts));

test('no part is ever on without what it needs, or together with something it clashes with', () => {
  const r = BOARD.rng(4);
  let ex = PARTS.full({});
  for (let i = 0; i < 4000; i++) {
    const want = r.int(3) > 0, whole = r.int(5) === 0;
    const id = whole ? PARTS.EXPANSIONS[r.int(PARTS.EXPANSIONS.length)].id : IDS[r.int(IDS.length)];
    ex = (whole ? PARTS.chooseAll : PARTS.choose)(ex, id, want);
    if (!whole) assert.equal(ex[id], want, `${id} does as it is told`);
    for (const p of PARTS.PARTS) if (ex[p.id]) for (const n of p.needs || []) assert.ok([].concat(n).some((x) => ex[x]), `${p.id} without ${n}`);
    for (const [a, b] of PARTS.CLASHES) assert.ok(!(ex[a] && ex[b]), `${a} with ${b}`);
    assert.deepEqual(PARTS.full(ex), ex, 'a settled mix stays as it is');
  }
});

test('ticking a part turns off what it does not work with, whichever way round', () => {
  assert.deepEqual(on(pick('walls')), ['walls']);
  for (const [a, b] of PARTS.CLASHES) for (const [first, second] of [[a, b], [b, a]]) {
    const ex = pick(first, second);
    assert.ok(ex[second] && !ex[first], `${second} after ${first}`);
  }
});

test('a whole expansion is all of its parts, and all of them fit together', () => {
  for (const x of PARTS.EXPANSIONS) {
    const ex = PARTS.chooseAll({}, x.id, true);
    for (const p of x.parts) assert.ok(ex[p.id], p.id);
    assert.equal(PARTS.state(ex, x), 'all');
    assert.deepEqual(on(PARTS.chooseAll(ex, x.id, false)), []);
    if (x.parts.length > 1) assert.equal(PARTS.state(PARTS.choose(ex, x.parts[x.parts.length - 1].id, false), x), 'some');
  }
  // ticked one after another, whole expansions stack as they always have
  const every = ['fiveSix', 'seafarers', 'traders', 'explorers', 'cities'].reduce((ex, id) => PARTS.chooseAll(ex, id, true), {});
  for (const id of ['fiveSix', 'seafarers', 'traders', 'explorers', 'cities']) assert.equal(PARTS.state(every, PARTS.PACK[id]), 'all', id);
});

test('options and games saved before there were parts mean what they did', () => {
  assert.deepEqual(on(PARTS.full({ cities: true })), PARTS.PACK.cities.parts.map((p) => p.id));
  assert.deepEqual(on(PARTS.full({ rivers: true })), ['rivers', 'richest']);
  assert.deepEqual(on(PARTS.full({ fiveSix: true })), ['fiveSix', 'window']);
  assert.equal(RULES.winFor({ seafarers: true }), 12);
  assert.equal(RULES.winFor({ cities: true }), 13);
  assert.equal(RULES.winFor({ explorers: true }), 17);
});

test('city walls alone: 2 brick, 2 more cards to hold, and the rest is the base game', () => {
  const s = setup(game(pick('walls')));
  assert.equal(s.win, 10);
  const v = Number(Object.keys(s.buildings).find((x) => s.buildings[x].seat === 0));
  s.buildings[v].kind = 'city';
  s.phase = 'main'; s.turn = 0; s.rolled = true;
  for (const r of RULES.RES) { s.bank[r] += s.seats[0].hand[r]; s.seats[0].hand[r] = 0; }
  s.seats[0].hand.brick = 2; s.bank.brick -= 2;
  assert.equal(RULES.view(s, 0).cities.limit, 7);
  ok(s, 0, { t: 'wall', v });
  assert.equal(RULES.view(s, 0).cities.limit, 9);
  assert.equal(s.seats[0].hand.brick, 0);
  assert.ok(s.deck.length > 0, 'the development cards are still there');
  assert.ok(!('paper' in s.seats[0].hand), 'no commodities');
});

// every card and piece accounted for, and no screen or tutorial step tripping over the mix
const total = (s, r) => s.bank[r] + s.seats.reduce((n, p) => n + p.hand[r], 0);
const book = (ex) => {
  const c = { ex, tv: false, win: 10, art: (id) => `[${id}]`, cost: () => '[cost]', devCards: () => '', progressCards: () => '' };
  for (const ch of PLAYBOOK.chapters(ex).here) for (const x of ch.pages) assert.doesNotMatch(x.html(c), /undefined|NaN|\[object|<ul>\s*<\/ul>/, x.id);
};
function playOut(ex, seats, seed) {
  const says = `${on(ex)} (${seats} seats, seed ${seed})`;
  const s = game(ex, { seats, seed });
  assert.deepEqual(s.expansions, PARTS.full(ex), says);
  book(s.expansions);
  const kinds = Object.keys(s.seats[0].hand), had = kinds.map((r) => total(s, r));
  const steps = PLAYBOOK.steps(s.expansions);
  for (let n = 0; s.phase !== 'over' && n < 12000; n++) {
    const k = RULES.acting(s).find((x) => CPU.next(s, x));
    assert.ok(k !== undefined, `${says}: nobody can move in ${s.phase}`);
    const a = CPU.next(s, k), r = RULES.apply(s, k, a);
    assert.ok(r.ok, `${says}: ${JSON.stringify(a)}: ${r.why}`);
    if (n % 25 === 0) {
      assert.deepEqual(kinds.map((x) => total(s, x)), had, says);
      const c = TUTOR.context({ view: RULES.view(s, 0), pending: null }, null, false);
      for (const st of steps) if (st.when(c)) assert.doesNotMatch(typeof st.text === 'function' ? st.text(c) : st.text, /undefined|NaN/, st.id);
      assert.ok(PLAYBOOK.page(TUTOR.pageNow(c)), says);
    }
  }
  assert.equal(s.phase, 'over', `${says} never ended`);
}

test('every part can be played on its own, and every expansion without any one of its parts', () => {
  for (const id of IDS) playOut(pick(id), 3, 11);
  for (const x of PARTS.EXPANSIONS) if (x.parts.length > 1) for (const p of x.parts) playOut(PARTS.choose(PARTS.chooseAll({}, x.id, true), p.id, false), 3, 12);
});

test('any mix of parts plays to the end', () => {
  const r = BOARD.rng(2026);
  for (let i = 0; i < 50; i++) {
    let ex = PARTS.full({});
    const odds = 2 + r.int(5); // from half of them down to a few
    for (const id of IDS.slice().sort(() => r.int(3) - 1)) if (r.int(odds) === 0) ex = PARTS.choose(ex, id, true);
    playOut(ex, 2 + r.int(ex.fiveSix ? 5 : 3), i + 1);
  }
});

test('the playbook has a page about every part but the house rules’ own', () => {
  const bare = JSON.stringify(PLAYBOOK.chapters(NONE).here.map((ch) => ch.pages.map((p) => p.html({ ex: NONE, win: 10, art: () => '', cost: () => '', devCards: () => '', progressCards: () => '' }))));
  for (const id of IDS) {
    const ex = pick(id), c = { ex, win: 10, art: () => '', cost: () => '', devCards: () => '', progressCards: () => '' };
    assert.notEqual(JSON.stringify(PLAYBOOK.chapters(ex).here.map((ch) => ch.pages.map((p) => p.html(c)))), bare, id);
  }
  // City walls alone say nothing about knights, barbarians or progress cards
  const ex = pick('walls'), c = { ex, win: 10, art: () => '', cost: () => '', devCards: () => '', progressCards: () => '' };
  const text = PLAYBOOK.chapters(ex).here.flatMap((ch) => ch.pages.map((p) => p.html(c))).join('\n');
  assert.doesNotMatch(text.replace(/Knight cards|A Knight may|Knights still/g, ''), /[Kk]nights?\b|barbarian|[Pp]rogress card|metropolis/);
});

test('the lobby: parts and whole expansions, and five players keep the bigger island', () => {
  const T = TABLE.create({ send() {}, emit() {}, now: () => 0, seed: 1 });
  assert.equal(T.setPart('nope', true), false);
  assert.ok(T.setPart('walls', true) && T.setPart('gold', true));
  assert.deepEqual(on(T.opts.expansions), ['seafarers', 'gold', 'walls']);
  T.setPart('noCities', true);
  assert.deepEqual(on(T.opts.expansions), ['seafarers', 'gold', 'explorers', 'noCities']);
  for (let i = 0; i < 5; i++) T.addCpu();
  assert.equal(T.setPart('fiveSix', false), false);
  assert.equal(T.setPart('window', false), true);
  assert.equal(T.opts.expansions.fiveSix, true);
  assert.equal(T.start(), true);
  assert.equal(T.setPart('walls', true), false, 'not once the game is on');
  assert.equal(CITIES.top(PARTS.full({ upgrades: true })), 3);
});
