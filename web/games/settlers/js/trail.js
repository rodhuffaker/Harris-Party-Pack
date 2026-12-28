// Settlers — the longest unbroken trail through a set of roads (no board or browser code here).
// Trying every trail takes minutes once somebody owns 60 or 70 roads, as they may with the
// Unlimited Pieces house rule, so this sweeps across the corners once instead. All it keeps of
// the corners behind it is how the roads still reaching ahead are joined up, and the longest way
// of getting each such picture.
//
//   TRAIL.longest(roads, corners) -> { length, path: [road ids, in order along it] }
//     roads     Map: road id -> how much it counts for
//     corners   in the order to sweep them (across the board, so few roads reach ahead at once):
//               [{ edges: [ids of the roads there], joins: [[a, b], ...] }], joins being the pairs
//               a trail may pass between there. A corner has at most 3 roads, so a trail passes
//               through it at most once.
(function (root) {
  'use strict';
  // what the end of a road that reaches ahead belongs to, besides the road id at the other end
  // of its stretch of trail:
  const LOOSE = 'L'; // not part of the trail so far
  const ENDED = 'E'; // the trail, and its other end is an end of the whole trail

  // The same roads are asked about over and over (every player's, after anything is built), so
  // the latest answers are kept.
  const KEEP = 60;
  const known = new Map();
  function longest(roads, corners) {
    const key = JSON.stringify([[...roads], corners]);
    if (!known.has(key)) {
      if (known.size >= KEEP) known.delete(known.keys().next().value);
      known.set(key, sweep(roads, corners));
    }
    const { length, path } = known.get(key);
    return { length, path: path.slice() };
  }

  function sweep(roads, corners) {
    let best = { length: 0, last: null };
    for (const [id, n] of roads) if (n > best.length) best = { length: n, last: { join: [id, id], before: null } };
    const seen = new Set();
    let pictures = new Map([['', { ends: new Map(), length: 0, last: null }]]);

    for (const { edges, joins } of corners) {
      if (!edges.length) continue;
      const next = new Map();
      for (const was of pictures.values()) {
        for (const join of [null].concat(joins)) {
          const ends = new Map(was.ends);
          let length = was.length, whole = 0, ring = false; // (whole: how many stretches have both ends)
          // roads the trail doesn't pass on from here
          for (const e of edges) {
            if (join && join.includes(e)) continue;
            if (!seen.has(e)) { ends.set(e, LOOSE); continue; }
            const far = ends.get(e);
            ends.delete(e);
            if (far === ENDED) whole++;
            else if (far !== LOOSE) ends.set(far, ENDED);
          }
          if (join) {
            // the far end of each side: a road reaching ahead, or null for an end of the whole trail
            const far = join.map((e) => {
              if (!seen.has(e)) { length += roads.get(e); return e; }
              const x = ends.get(e);
              ends.delete(e);
              if (x === LOOSE) length += roads.get(e);
              return x === LOOSE || x === ENDED ? null : x;
            });
            if (far[0] === join[1]) ring = true; // it has no ends
            else if (far[0] === null && far[1] === null) whole++;
            else if (far[0] === null || far[1] === null) ends.set(far[0] === null ? far[1] : far[0], ENDED);
            else { ends.set(far[0], far[1]); ends.set(far[1], far[0]); }
          }
          if (ring || whole > 1) continue;
          const going = [...ends.values()].filter((x) => x !== LOOSE);
          const last = join ? { join, before: was.last } : was.last;
          if (whole) {
            // a whole trail: only good if nothing else was begun
            if (!going.length && length > best.length) best = { length, last };
            continue;
          }
          if (going.filter((x) => x === ENDED).length > 2) continue;
          const key = [...ends].sort((a, b) => a[0] - b[0]).join(';');
          const same = next.get(key);
          if (!same || length > same.length) next.set(key, { ends, length, last });
        }
      }
      for (const e of edges) seen.add(e);
      pictures = next;
    }
    return { length: best.length, path: inOrder(best.last) };
  }

  // the joins of a trail, strung together from one end to the other
  function inOrder(last) {
    const beside = new Map();
    const add = (a, b) => beside.set(a, (beside.get(a) || []).concat(a === b ? [] : [b]));
    for (let x = last; x; x = x.before) { add(x.join[0], x.join[1]); add(x.join[1], x.join[0]); }
    const out = [];
    let at = [...beside.keys()].find((e) => beside.get(e).length < 2);
    for (let from; at !== undefined;) {
      out.push(at);
      const on = beside.get(at).find((e) => e !== from);
      from = at;
      at = on;
    }
    return out;
  }

  const TRAIL = { longest };
  if (typeof module === 'object' && module.exports) module.exports = TRAIL;
  else root.TRAIL = TRAIL;
})(this);
