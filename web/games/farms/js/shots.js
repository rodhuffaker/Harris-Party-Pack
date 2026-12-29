// Game of Farms — where the camera goes for the bird's eye view. Plain math (no three.js)
// so it can be tested.
//   birdsEye({ aspect, fov, board, left, right }) -> { x, z, height }
//     board: how wide the board is. left, right: how much of the screen's width the title
//     and the farms take up (0 to 1). The board sits in the middle of what's left between
//     them, as big as it will go, seen from straight above.
//   whole({ w, h, half, fov, board, tilt, spin, left, right }) -> { dist, focus: [x, z] }
//     the same for Settlers' camera (rig.js there), which can also lean over (tilt, degrees)
//     and have the board turned round (spin)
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
  function whole(o) {
    const aspect = o.w / o.h, off = (o.right - o.left) / 2; // how far left of the middle the free part is
    let dist, focus = [0, 0];
    if (o.tilt) ({ dist, focus } = tabletop().whole({ w: o.w * (1 - o.left - o.right), h: o.h, half: o.half, board: o.board, margin: o.h * 0.015, tilt: o.tilt, edge: 0, spin: o.spin }));
    else dist = birdsEye({ aspect, fov: o.fov, board: o.board, left: o.left, right: o.right }).height;
    const x = off * 2 * o.half * dist * aspect;
    return { dist, focus: [focus[0] + x * Math.cos(o.spin), focus[1] + x * Math.sin(o.spin)] };
  }
  const tabletop = () => (typeof module === 'object' && module.exports ? require('./tabletop.js') : root.TABLETOP);
  const SHOTS = { birdsEye, whole };
  if (typeof module === 'object' && module.exports) module.exports = SHOTS;
  else root.SHOTS = SHOTS;
})(this);
