// The bird's eye view has to show the whole board, clear of what floats over the screen.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { birdsEye, whole } = require('../../web/games/farms/js/shots.js');

const FOV = 40, BOARD = 20.2;
// where a point on the board lands on the screen, 0 to 1 each way
function onScreen(shot, aspect, x, z) {
  const hh = shot.height * Math.tan((FOV / 2) * Math.PI / 180);
  return [0.5 + (x - shot.x) / (2 * hh * aspect), 0.5 + (z - shot.z) / (2 * hh)];
}

for (const [name, aspect] of [['a TV', 16 / 9], ['a tablet', 16 / 10], ['a square-ish screen', 4 / 3], ['a wide screen', 21 / 9]]) {
  test(`the whole board fits between the side panels on ${name}`, () => {
    const o = { aspect, fov: FOV, board: BOARD, left: 0.14, right: 0.295 };
    const s = birdsEye(o);
    const [x0, y0] = onScreen(s, aspect, -BOARD / 2, -BOARD / 2);
    const [x1, y1] = onScreen(s, aspect, BOARD / 2, BOARD / 2);
    assert.ok(x0 >= o.left - 1e-9 && x1 <= 1 - o.right + 1e-9, `${x0} to ${x1}`);
    assert.ok(y0 >= 0.01 && y1 <= 0.99, `${y0} to ${y1}`);
    // and it's as big as it can be: it fills the space one way or the other
    assert.ok(y1 - y0 > 0.95 || x1 - x0 > 1 - o.left - o.right - 0.01);
  });
}

// the same through Settlers' camera, which a phone's Look around moves
const RIG = require('../../web/games/settlers/js/rig.js');
const HALF = Math.tan((RIG.FOV / 2) * Math.PI / 180), LEFT = 0.14, RIGHT = 0.295;
const tvRig = (w, h) => {
  const rig = RIG.createRig({ whole: (s) => whole({ w: s.w, h: s.h, half: HALF, fov: RIG.FOV, board: BOARD, tilt: s.tilted ? s.tilt : 0, spin: s.spin, left: LEFT, right: RIGHT }), near: () => 6, pan: 10, clear: 3 });
  rig.fit({ w, h });
  rig.home({ edge: 0, base: 0, tilted: false }, 0, true);
  return rig;
};
const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => [x * BOARD / 2, z * BOARD / 2]);

for (const [w, h] of [[1920, 1080], [1280, 800], [1024, 768]]) {
  test(`straight down and tilted, the whole board shows between the panels at ${w}x${h}`, () => {
    const rig = tvRig(w, h);
    for (const tilted of [false, true]) {
      assert.equal(rig.state.tilted, tilted);
      for (const p of corners) {
        const [x, y] = rig.screen(p);
        // (tilted, the near corners may slip a little way under a panel)
        const slack = tilted ? 0.03 * w : 1;
        assert.ok(x >= LEFT * w - slack && x <= (1 - RIGHT) * w + slack, `${tilted} x ${x / w}`);
        assert.ok(y >= 0 && y <= h, `${tilted} y ${y / h}`);
      }
      rig.flip(1e6);
    }
  });
}

test('two fingers slide and zoom, and the next turn is the whole board again', () => {
  const rig = tvRig(1920, 1080), far = rig.state.dist;
  const p = [3, 2], [x, y] = rig.screen(p);
  rig.two(x, y, x, y, 2, 0);
  const at = rig.screen(p);
  assert.ok(rig.state.dist < far * 0.51 && Math.hypot(at[0] - x, at[1] - y) < 1, 'zooms toward the fingers');
  rig.two(x, y, x + 100, y + 50, 1, 0);
  const to = rig.screen(p);
  assert.ok(Math.hypot(to[0] - x - 100, to[1] - y - 50) < 1, 'the board stays under the fingers');
  rig.drag(200, 0, x, y, 0);
  rig.home({ edge: 0, base: 0, tilted: false }, 0);
  assert.equal(rig.state.spin, 0);
  assert.ok(Math.abs(rig.state.dist - far) < 1e-6);
});
