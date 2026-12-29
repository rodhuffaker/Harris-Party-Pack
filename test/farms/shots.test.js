// The bird's eye view has to show the whole board, clear of what floats over the screen.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { birdsEye } = require('../../web/games/farms/js/shots.js');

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
