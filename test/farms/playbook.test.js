// The playbook's pages and the play-along tutorial (js/playbook.js, js/tutor.js).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const BF = require('../../web/games/farms/js/rules.js');
const CPU = require('../../web/games/farms/js/cpu.js');
const PLAYBOOK = require('../../web/games/farms/js/playbook.js');
const TUTOR = require('../../web/games/farms/js/tutor.js');

const store = () => { let kept = null; return { get: () => kept, set: (x) => { kept = x; } }; };
const switches = (yes) => Object.fromEntries(PLAYBOOK.parts.map((p) => [p.id, yes]));
function seeded(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); }
const newGame = (seed = 1, n = 3) => new BF.Game({ players: Array.from({ length: n }, (_, i) => ({ name: 'P' + i })), rng: seeded(seed), target: BF.TARGETS.quick });

// what one player's phone is told (as tv.js does it)
function state(g, you = 0) {
  return {
    t: 'state', phase: g.phase === 'over' ? 'over' : 'play', you, turn: g.turn, step: g.phase, busy: false, target: g.target, limit: BF.LIMIT,
    farms: g.players.map((p) => Object.assign({ online: true, worth: BF.netWorth(p), feeds: BF.feeds(p) }, p, { own: { ...p.own }, mods: { ...p.mods }, ridges: [...p.ridges] })),
    offer: g.offer, reap: g.reap || null,
    hand: g.players[you].hand.map((c) => Object.assign({ card: c }, BF.DEALS[c], { why: BF.cantBuy(g.players[you], BF.DEALS[c]) })),
  };
}
const look = (g, you, tab) => TUTOR.context(state(g, you), tab);
function move(g) {
  const seat = g.turn;
  if (g.phase === 'harvest') return g.roll(seat);
  const m = CPU.nextMove(g, seat);
  if (m && g[m.t]) {
    const arg = m.card !== undefined ? m.card : m.ridge !== undefined ? m.ridge : m.n;
    if (g[m.t](seat, arg, m.cash)) return true;
  }
  return g.phase === 'office' ? g.roll(seat) : g.end(seat);
}

test('ids are used once, and every step and tab opens a page that exists', () => {
  const pages = PLAYBOOK.chapters().flatMap((ch) => ch.pages.map((x) => x.id));
  assert.equal(new Set(pages).size, pages.length);
  for (const p of PLAYBOOK.parts) {
    assert.ok(p.chapters.length && p.steps.length, p.id);
    assert.equal(new Set(p.steps.map((s) => s.id)).size, p.steps.length, p.id);
    for (const s of p.steps) assert.ok(PLAYBOOK.page(s.page), `${p.id}/${s.id} -> ${s.page}`);
  }
  for (const tab of ['farm', 'deals', 'trade', 'bank', 'all', 'pay']) assert.ok(PLAYBOOK.page(PLAYBOOK.tabPage(tab)), tab);
});

test('pages read properly before and during a game, and never mention a tablet or a TV', () => {
  for (const target of [null, BF.TARGETS.quick]) for (const ch of PLAYBOOK.chapters()) for (const x of ch.pages) {
    const html = x.html({ target, icon: (k) => `[${k}]`, chart: () => '[chart]' });
    assert.ok(html, x.id);
    assert.doesNotMatch(html, /undefined|NaN|\[object|tablet|\bTV\b|television/i, x.id);
  }
});

test('steps come up as a game goes by, in words that make sense', () => {
  const met = new Set();
  for (let seed = 1; seed <= 12; seed++) {
    const g = newGame(seed), tutor = TUTOR.create(store());
    tutor.hear(switches(true));
    let was = null;
    for (let i = 0; i < 8000 && g.phase !== 'over'; i++) {
      const c = look(g, 0, 'home');
      if (was) tutor.watch(was, c);
      was = c;
      assert.ok(PLAYBOOK.page(TUTOR.pageNow(c)));
      // a player who presses Got it until there is nothing more to say
      for (let x = tutor.next(c); x; x = tutor.next(c)) {
        met.add(x.key);
        assert.doesNotMatch(x.title + x.text, /undefined|NaN|\[object|tablet|\bTV\b/i, x.key);
        assert.ok(x.text.length < 185, `${x.key} is too long for the box: ${x.text.length}`);
        tutor.learn(x.key);
      }
      assert.ok(move(g), `stuck in ${g.phase}`);
    }
    assert.equal(g.phase, 'over');
  }
  // these depend on an open tab, another person, or a farm in trouble
  const never = PLAYBOOK.steps().map((x) => `${x.part}/${x.id}`).filter((k) => !met.has(k) && k !== 'money/short');
  assert.deepEqual(never.sort(), ['trade/answer', 'trade/trade-table']);
});

test('steps for an offer and an open Trade tab', () => {
  const g = newGame();
  g.turn = 1;
  const t = TUTOR.create(store());
  t.hear(Object.assign(switches(false), { trade: true }));
  assert.equal(t.next(look(g, 1, 'trade')).key, 'trade/trade-table');
  assert.ok(g.propose(1, 0, { cash: 1000 }, { hay: 1 }));
  assert.equal(t.next(look(g, 0, 'home')).key, 'trade/answer');
});

test('rolling ends the step about rolling', () => {
  const g = newGame(), t = TUTOR.create(store());
  t.hear(switches(true));
  t.learn('base/welcome');
  const was = look(g, 0);
  assert.equal(t.next(was).key, 'base/roll');
  g.roll(0, [1]);
  t.watch(was, look(g, 0));
  g.turn = 0; g.phase = 'office';
  assert.notEqual((t.next(look(g, 0)) || {}).key, 'base/roll');
});

test('a farm worth the goal is told to pay off its loan', () => {
  const g = newGame(), t = TUTOR.create(store());
  t.hear(Object.assign(switches(false), { money: true }));
  Object.assign(g.players[0], { cash: BF.TARGETS.quick, loan: 5000 });
  assert.equal(t.next(look(g, 0)).key, 'money/pay-to-win');
});

test('only the parts that are switched on speak, and a player’s own switch counts until the game’s is flipped', () => {
  const c = look(newGame(), 0), kept = store(), t = TUTOR.create(kept);
  assert.equal(t.next(c), null);
  t.hear(switches(false));
  t.set('base', true);
  assert.equal(t.next(c).key, 'base/welcome');
  assert.ok(TUTOR.create(kept).on('base')); // remembered
  t.hear(switches(false));
  assert.ok(t.on('base'));                  // the game said nothing new
  t.hear(switches(true));
  t.hear(switches(false));
  assert.ok(!t.on('base'));                 // now it did
});
