// Settlers and Westbound — several pieces of one kind, laid out see-through and then built all at
// once with a single Confirm. No rules here: every piece is tried on a copy of the game, in order,
// so cards, pieces left and where things may go count exactly as if they were built one by one.
//
//   PLAN.look({ state, apply(state, action), spots(state), action(spot), stop(state, events) }, put)
//     put    the spots picked so far (two of a kind may share one: two crews on a caravel)
//     stop   true when whatever that piece set off has to be seen before anything more is planned
//   -> { put: those that still fit, in an order they can be built in
//        more: where one more could go
//        swap: with no room for more, where the last one could go instead
//        state: the copy, with all of them built }
//   PLAN.tap(plan, spot) -> the new list of spots, or null if that spot means nothing
(function (root) {
  'use strict';
  const clone = (x) => JSON.parse(JSON.stringify(x));

  function fit(o, put) {
    const state = clone(o.state), out = [];
    let rest = put.slice(), full = false;
    // (one that hangs on another waits its turn, whichever was picked first)
    for (let again = true; again && !full;) {
      again = false;
      for (const at of rest.slice()) {
        const r = o.apply(state, o.action(at));
        if (!r.ok) continue;
        out.push(at);
        rest.splice(rest.indexOf(at), 1);
        again = true;
        if (state.phase === 'over' || (o.stop && o.stop(state, r.events))) { full = true; break; }
      }
    }
    // every spot costs the same, so if one of them can be paid for they all can
    const ids = full ? [] : o.spots(state);
    const more = ids.length && o.apply(clone(state), o.action(ids[0])).ok ? ids : [];
    return { put: out, more, state };
  }

  function look(o, put) {
    const plan = fit(o, put);
    const swap = plan.put.length && !plan.more.length ? fit(o, plan.put.slice(0, -1)).more : [];
    return Object.assign(plan, { swap: swap.filter((x) => !plan.put.includes(x)) });
  }

  function tap({ put, more, swap }, at) {
    if (more.includes(at)) return put.concat([at]);
    const i = put.lastIndexOf(at);
    if (i >= 0) return put.filter((_, k) => k !== i);
    return swap.includes(at) ? put.slice(0, -1).concat([at]) : null;
  }

  // how many could be built in all: what the cards and the pieces left allow
  const most = (hand, cost, left) => Math.min(left, ...Object.keys(cost).map((r) => Math.floor((hand[r] || 0) / cost[r])));

  const PLAN = { look, tap, most };
  if (typeof module === 'object' && module.exports) module.exports = PLAN;
  else root.PLAN = PLAN;
})(this);
