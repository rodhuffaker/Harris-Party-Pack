// Game of Farms — the play-along tutorial: which step (js/playbook.js) a player sees now. No page
// code. Each phone keeps its own: what this player has learned, and which parts they switched on
// or off for themselves. The game's switches (Settings > Game of Farms tutorial) count until a
// player flips their own, and flipping one there after that counts again.
//
//   TUTOR.create({ get(), set(text) })   where it is remembered between games
(function (root) {
  'use strict';
  const PLAYBOOK = root.PLAYBOOK || require('./playbook.js');
  const BF = root.BF || require('./rules.js');
  const count = (own, list) => list.reduce((n, k) => n + own[k], 0);

  // what a step may ask about. st: a 'state' message; tab: the phone's open screen
  function context(st, tab) {
    const me = st.farms[st.you], mine = st.turn === st.you, playing = st.phase === 'play';
    const mayRoll = playing && mine && !st.busy;
    const free = mayRoll && st.step !== 'harvest';   // may buy, trade and bank
    const offer = st.offer && st.offer.to === st.you ? st.offer : null;
    return {
      st, me, tab: tab || 'home', mine, free, offer, busy: !!st.busy, over: !playing,
      own: me.own, hand: st.hand || [],
      office: free && st.step === 'office',       // your turn, not rolled yet
      reaping: mayRoll && st.step === 'harvest',     // a harvest is waiting for its own roll
      after: free && st.step === 'after',         // rolled, and everything has been shown
      settled: playing && !st.busy && !offer && !(mayRoll && !free),     // nothing moving, nothing to answer: a good time to read
      square: BF.SQUARES[me.pos],
      planting: BF.canPlant(me),                  // land can be bought now
      grain: count(me.own, ['wheat', 'corn']),
      hungry: me.own.cattle - me.feeds,           // more cattle than your grazing feeds
      others: st.farms.filter((f, i) => i !== st.you),
    };
  }
  const say = (x, c) => (typeof x === 'function' ? x(c) : x);

  function create(store) {
    let kept = {};
    try { kept = JSON.parse(store.get()) || {}; } catch (e) { /* nothing kept yet */ }
    const learned = new Set(kept.learned || []);
    const mine = kept.mine || {};    // part -> { on, table }: switched here while the game said `table`
    let table = kept.table || {};    // part -> on, as last heard from the game
    const save = () => store.set(JSON.stringify({ learned: [...learned], mine, table }));
    const key = (s) => `${s.part}/${s.id}`;
    const forget = (part) => { for (const k of [...learned]) if (k.startsWith(`${part}/`)) learned.delete(k); };

    const on = (part) => (mine[part] && mine[part].table === !!table[part] ? mine[part].on : !!table[part]);
    // switched on again: from the top
    function set(part, yes) {
      if (yes && !on(part)) forget(part);
      mine[part] = { on: !!yes, table: !!table[part] };
      save();
    }
    function hear(now) {
      if (!now || PLAYBOOK.parts.every((p) => !!now[p.id] === !!table[p.id])) return;
      const was = {};
      for (const p of PLAYBOOK.parts) was[p.id] = on(p.id);
      const flipped = PLAYBOOK.parts.filter((p) => !!now[p.id] !== !!table[p.id]);
      table = Object.assign({}, now);
      for (const p of flipped) { delete mine[p.id]; if (on(p.id) && !was[p.id]) forget(p.id); }
      save();
    }

    const live = () => PLAYBOOK.steps().filter((s) => on(s.part));
    const fits = (s, c) => !learned.has(key(s)) && (s.urgent || !s.tabs || s.tabs.includes(c.tab)) && !!s.when(c);
    // the step to show: what the game waits for, then the rest in order, then the closing ones
    function next(c) {
      if (c.busy || c.over) return null;
      const all = live().filter((s) => fits(s, c));
      const s = all.find((x) => x.urgent) || all.find((x) => !x.last) || all[0];
      if (!s) return null;
      return { key: key(s), page: s.page, title: say(s.title, c), text: say(s.text, c), point: s.point || '' };
    }
    // whatever the player did between two moments needn't be explained any more
    function watch(was, c) {
      let news = false;
      for (const s of live()) if (s.did && !learned.has(key(s)) && s.did(was, c)) { learned.add(key(s)); news = true; }
      if (news) save();
    }
    function learn(k) { learned.add(k); save(); }

    return { on, set, hear, next, watch, learn };
  }

  // the playbook page about what is happening right now
  function pageNow(c) {
    if (c.over) return 'goal';
    const s = PLAYBOOK.steps().find((x) => x.urgent && x.page !== 'goal' && x.when(c));
    return (s && s.page) || PLAYBOOK.tabPage(c.tab) || 'turn';
  }

  const TUTOR = { create, context, pageNow };
  if (typeof module === 'object' && module.exports) module.exports = TUTOR;
  else root.TUTOR = TUTOR;
})(this);
