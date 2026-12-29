'use strict';
// Game of Farms on a tablet lying flat: every player gets the whole board, from their own side.
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../../web/games/farms/js/tabletop.js');
const RIG = require('../../web/games/settlers/js/rig.js');

const BOARD = 20.2, MARGIN = 84, LATER = 1e9;
const TOWARD = [[0, 1], [-1, 0], [0, -1], [1, 0]]; // screen direction (y down) to each edge
const rigFor = (w, h) => {
  const r = RIG.createRig({
    whole: (s) => T.whole({ w: s.w, h: s.h, half: Math.tan(RIG.FOV * Math.PI / 360), board: BOARD, margin: MARGIN, tilt: s.tilted ? s.tilt : 0, edge: s.edge, spin: s.base }),
    near: () => 6, pan: 9.8, clear: 3,
  });
  r.fit({ w, h });
  return r;
};
const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map((p) => p.map((x) => x * BOARD / 2));

for (const [w, h] of [[1400, 875], [1280, 800], [1024, 768], [800, 1280]]) {
  test(`the whole board is on a ${w}x${h} tablet, clear of the names, from every edge`, () => {
    for (const edge of [0, 1, 2, 3]) for (const tilted of [true, false]) for (const turn of [true, false]) {
      const r = rigFor(w, h);
      r.home({ edge, base: turn ? T.spin(edge) : 0, tilted }, 0, true);
      const at = corners.map((p) => r.screen(p));
      for (const [x, y] of at) {
        assert.ok(x >= MARGIN - 1 && x <= w - MARGIN + 1, `x ${x} from edge ${edge}, tilted ${tilted}`);
        assert.ok(y >= MARGIN - 1 && y <= h - MARGIN + 1, `y ${y} from edge ${edge}, tilted ${tilted}`);
      }
      // and as big as it goes: it touches the margins one way or the other
      const wide = Math.max(...at.map((p) => p[0])) - Math.min(...at.map((p) => p[0])), tall = Math.max(...at.map((p) => p[1])) - Math.min(...at.map((p) => p[1]));
      assert.ok(wide > w - 2 * MARGIN - 3 || tall > h - 2 * MARGIN - 3, `${wide} x ${tall}`);
    }
  });
}

test('turning: the front (south) of the board comes round to each player, straight or tilted', () => {
  for (const edge of [0, 1, 2, 3]) for (const tilted of [true, false]) {
    const r = rigFor(1400, 875);
    r.home({ edge, base: T.spin(edge), tilted }, 0, true);
    const a = r.screen([0, -5]), b = r.screen([0, 5]), d = [b[0] - a[0], b[1] - a[1]], n = Math.hypot(...d);
    assert.ok(Math.abs(d[0] / n - TOWARD[edge][0]) < 1e-6 && Math.abs(d[1] / n - TOWARD[edge][1]) < 1e-6, `edge ${edge}: ${d}`);
  }
});

test('not turning: the board lies the same way for everyone, tilted or not', () => {
  for (const edge of [0, 1, 2, 3]) for (const tilted of [true, false]) {
    const r = rigFor(1400, 875);
    r.home({ edge, base: 0, tilted }, 0, true);
    const a = r.screen([0, 0]), b = r.screen([0, 3]);
    assert.ok(Math.abs(b[0] - a[0]) < 1 && b[1] > a[1]);
  }
});

test('a new turn is one glide that ends at the next player; asking again changes nothing', () => {
  const r = rigFor(1400, 875);
  r.home({ edge: 0, base: 0, tilted: true }, 0, true);
  const to = { edge: 1, base: T.spin(1), tilted: true };
  assert.ok(r.home(to, 1000) > 0);
  assert.equal(r.home(to, 1100), 0);
  // half way round, the player's side of the board is still the near one
  const mid = RIG.place(r.view(1600)), z = mid.pos[2] - mid.look[2], x = mid.pos[0] - mid.look[0];
  assert.ok(z > 5 && Math.abs(x) < 4, `${x}, ${z}`);
  const end = r.view(LATER);
  assert.deepEqual(end.tilt.map(Math.round), [-40, 0]);
});

test('a double tap goes from the whole board to the whole board', () => {
  const r = rigFor(1400, 875);
  r.home({ edge: 0, base: 0, tilted: true }, 0, true);
  r.flip(0);
  const flat = r.view(LATER);
  assert.deepEqual(flat.look.map((x) => Math.abs(Math.round(x * 1e6))), [0, 0, 0]);
  assert.equal(flat.dist, r.range()[1]);
});

test('new names spread over the edges, and turns go clockwise from whoever sat down first', () => {
  const list = [];
  for (let i = 0; i < 6; i++) list.push({ id: i, edge: T.freeEdge(list), pos: 0.5 });
  assert.deepEqual(list.map((p) => p.edge), [0, 1, 2, 3, 0, 1]);
  const seats = [{ id: 'a', edge: 2, pos: 0.5 }, { id: 'b', edge: 0, pos: 0.7 }, { id: 'c', edge: 3, pos: 0.5 }, { id: 'd', edge: 0, pos: 0.2 }];
  assert.deepEqual(T.clockwise(seats, seats[0]).map((p) => p.id), ['a', 'c', 'd', 'b']);
});

test('the picture turns with the names on the edges', () => {
  const EDGES = require('../../web/games/settlers/js/edges.js');
  for (const e of [0, 1, 2, 3]) assert.ok(Math.abs(Math.cos(T.roll(e)) - Math.cos(EDGES.point(e, 0.5, 1, 1).rot * Math.PI / 180)) < 1e-9);
});
