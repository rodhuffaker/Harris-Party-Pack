// Game of Farms — cattle: every cow on the farms and the ridges, ambling a few steps, then
// putting its head down to graze. However many there are, they cost four draws.
import * as THREE from '../vendor/three.module.min.js';
import { flock, K } from './models.js';

const MOST = 140;
const NECK = [0.112 * K, 0.07 * K]; // up and forward: COW_NECK in tools/farms/scenery/farm.py

export function createHerd(scene) {
  const kinds = { cow: [flock('cow', MOST), flock('cowHead', MOST)], cowRed: [flock('cowRed', MOST), flock('cowRedHead', MOST)] };
  for (const [body, head] of Object.values(kinds)) scene.add(body, head);
  const groups = new Map(); // where they live -> [cow, ...]
  const o = new THREE.Object3D(), h = new THREE.Object3D(), m = new THREE.Matrix4();
  o.add(h);
  o.rotation.order = 'YXZ';

  // cows: [{ x, y, z, turn, size, red, reach, born }]. y may be a height(x, z) to walk over;
  // born: when it drops in (seconds), or nothing if it was there before. going(t): instead of
  // grazing, it's on its way somewhere: { x, y, z, turn, size }, or null when it's out of sight
  function set(key, cows) { groups.set(key, cows); }
  function clear() { groups.clear(); }

  function tick(t) {
    const n = { cow: 0, cowRed: 0 };
    for (const cows of groups.values()) {
      cows.forEach((c, i) => {
        const kind = c.red ? 'cowRed' : 'cow', at = n[kind];
        if (at >= MOST) return;
        if (c.going) {
          const g = c.going(t);
          if (!g) return;
          o.position.set(g.x, g.y + Math.abs(Math.sin(t * 9 + i)) * 0.014, g.z);
          o.rotation.y = g.turn;
          o.scale.setScalar(g.size * K);
          h.position.set(0, NECK[0] / K, NECK[1] / K);
          h.rotation.x = 0.12 + Math.sin(t * 9 + i) * 0.1;
          o.updateMatrix(); h.updateMatrix();
          kinds[kind][0].setMatrixAt(at, o.matrix);
          kinds[kind][1].setMatrixAt(at, m.multiplyMatrices(o.matrix, h.matrix));
          n[kind]++;
          return;
        }
        // to one end of its stretch, a long graze there, about turn, and back
        const q = t * (0.13 + (i % 4) * 0.017) + i * 1.9 + c.x, cos = Math.cos(q), far = Math.sin(q) > 0;
        const along = Math.max(-1, Math.min(1, Math.sin(q) * 1.5)) * (c.reach || 0);
        const walking = Math.min(1, Math.max(0, (Math.abs(cos) - 0.72) * 12)), turned = Math.min(1, Math.max(0, 0.5 - cos * (far ? 2.5 : -2.5)));
        const x = c.x + Math.sin(c.turn) * along, z = c.z + Math.cos(c.turn) * along;
        let size = (c.size || 1) * K;
        if (c.born !== undefined) { const u = Math.min(1, Math.max(0.0001, (t - c.born) / 0.6)), b = u - 1; size *= Math.max(0.01, 1 + 2.7 * b * b * b + 1.7 * b * b); }
        o.position.set(x, (typeof c.y === 'function' ? c.y(x, z) : c.y) + walking * Math.abs(Math.sin(t * 4 + i)) * 0.008, z);
        o.rotation.y = c.turn + Math.PI * (turned * turned * (3 - 2 * turned) + (far ? 0 : 1)) + Math.PI;
        o.scale.setScalar(size);
        h.position.set(0, NECK[0] / K, NECK[1] / K);
        h.rotation.x = (1 - walking) * Math.min(1, Math.abs(Math.abs(cos) - 0.36) * 8) * (1.12 + Math.sin(t * 3 + i) * 0.07);
        o.updateMatrix(); h.updateMatrix();
        kinds[kind][0].setMatrixAt(at, o.matrix);
        kinds[kind][1].setMatrixAt(at, m.multiplyMatrices(o.matrix, h.matrix));
        n[kind]++;
      });
    }
    for (const [k, pair] of Object.entries(kinds)) for (const im of pair) { im.count = n[k]; im.instanceMatrix.needsUpdate = true; }
  }
  return { set, clear, tick };
}
