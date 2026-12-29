// Game of Farms — played on a tablet lying flat in the middle of the table. Plain math (no
// three.js, no DOM) so it can be tested. Screen edges are numbered clockwise as seen from
// above, as in Settlers (js/edges.js, js/rig.js there): 0 bottom, 1 left, 2 top, 3 right.
//   freeEdge(list)          the edge a new farmer's name goes to: the emptiest, clockwise
//   clockwise(list, first)  the farmers in the order they sit round the table, from `first`
//   spin(edge)              how the board lies (radians, rig.js) with its front, the south
//                           side, toward an edge
//   roll(edge)              how far the picture turns (radians) for that edge to be "down"
//   whole(o)                the closest view that shows the whole board, clear of the names
//                           on every edge: { dist, focus: [x, z] }
//     o: { w, h, half (tan of half the vertical field of view), board (its width), margin
//          (px kept free on each side), tilt (degrees), edge (the one leaned toward), spin }
(function (root) {
  'use strict';
  const SPIN = [0, -Math.PI / 2, Math.PI, Math.PI / 2];
  const ROLL = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
  const NORMAL = [[0, 1], [-1, 0], [0, -1], [1, 0]]; // [x, y] on the screen toward each edge
  const spin = (edge) => SPIN[edge], roll = (edge) => ROLL[edge];

  function freeEdge(list) {
    const n = [0, 1, 2, 3].map((k) => list.filter((p) => p.edge === k).length);
    return n.indexOf(Math.min(...n));
  }
  function clockwise(list, first) {
    const o = list.slice().sort((a, b) => a.edge - b.edge || a.pos - b.pos);
    const k = Math.max(0, o.indexOf(first));
    return o.slice(k).concat(o.slice(0, k));
  }

  function whole(o) {
    const sideways = o.edge % 2 === 1, B = o.board / 2, f = o.h / 2 / o.half;
    // the half width and height left for the board, as the player on that edge sees the screen
    const W = (sideways ? o.h : o.w) / 2 - o.margin, H = (sideways ? o.w : o.h) / 2 - o.margin;
    const s = Math.sin(o.tilt * Math.PI / 180), c = Math.cos(o.tilt * Math.PI / 180);
    // Of the board's depth, this much lies between the middle of the screen and the player's side
    // of it, so that as much of the screen is left free below as above (the near half looks bigger).
    const nearPart = (d) => {
      let lo = 0, hi = B;
      for (let i = 0; i < 40; i++) { const a = (lo + hi) / 2, b = 2 * B - a; if (a * (d + b * s) < b * (d - a * s)) lo = a; else hi = a; }
      return lo;
    };
    // the near side of the board is the widest thing on the screen, and the lowest
    const fits = (d) => { const a = nearPart(d), deep = d - a * s; return deep > 0 && (a * c * f) / deep <= H && (B * f) / deep <= W; };
    let lo = 1, hi = 400;
    for (let i = 0; i < 40; i++) { const d = (lo + hi) / 2; if (fits(d)) hi = d; else lo = d; }
    // the middle of the screen, this far from the middle of the board toward the player
    const off = B - nearPart(hi);
    const [x, y] = NORMAL[o.edge], a = o.spin;
    return { dist: hi, focus: [(x * Math.cos(a) - y * Math.sin(a)) * off, (x * Math.sin(a) + y * Math.cos(a)) * off] };
  }

  const TABLETOP = { spin, roll, freeEdge, clockwise, whole };
  if (typeof module === 'object' && module.exports) module.exports = TABLETOP;
  else root.TABLETOP = TABLETOP;
})(this);
