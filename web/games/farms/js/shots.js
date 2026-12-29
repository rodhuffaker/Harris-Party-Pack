// Game of Farms — where the camera goes for the bird's eye view. Plain math (no three.js)
// so it can be tested.
//   birdsEye({ aspect, fov, board, left, right }) -> { x, z, height }
//     board: how wide the board is. left, right: how much of the screen's width the title
//     and the farms take up (0 to 1). The board sits in the middle of what's left between
//     them, as big as it will go, seen from straight above.
(function (root) {
  'use strict';
  const FILL = 0.97; // of the screen's height, at most
  function birdsEye(o) {
    const free = 1 - o.left - o.right;
    // how much of the world the screen shows, top to bottom
    const tall = Math.max(o.board / FILL, o.board / (free * o.aspect));
    const mid = o.left + free / 2;
    return { x: (0.5 - mid) * tall * o.aspect, z: 0, height: tall / 2 / Math.tan((o.fov / 2) * Math.PI / 180) };
  }
  const SHOTS = { birdsEye };
  if (typeof module === 'object' && module.exports) module.exports = SHOTS;
  else root.SHOTS = SHOTS;
})(this);
