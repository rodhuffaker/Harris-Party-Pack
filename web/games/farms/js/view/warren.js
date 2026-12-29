// Game of Farms — The Burrows: rabbit holes in their mounds, and the rabbits, who sit up out
// of them for a look round, and duck back down.
import * as THREE from '../vendor/three.module.min.js';
import { BURROWS, at, height } from './land.js';

// parts painted and melted together into one mesh: { geo, color, matrix }
const PAINT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
function melt(parts) {
  const position = [], normal = [], color = [], index = [], v = new THREE.Vector3(), n = new THREE.Matrix3();
  for (const { geo, color: hex, matrix } of parts) {
    const c = new THREE.Color(hex), from = position.length / 3, p = geo.attributes.position, q = geo.attributes.normal;
    n.getNormalMatrix(matrix);
    for (let i = 0; i < p.count; i++) {
      position.push(...v.fromBufferAttribute(p, i).applyMatrix4(matrix).toArray());
      normal.push(...v.fromBufferAttribute(q, i).applyMatrix3(n).normalize().toArray());
      color.push(c.r, c.g, c.b);
    }
    for (const i of geo.index.array) index.push(from + i);
  }
  const g = new THREE.BufferGeometry();
  for (const [k, list] of Object.entries({ position, normal, color })) g.setAttribute(k, new THREE.Float32BufferAttribute(list, 3));
  g.setIndex(index);
  const o = new THREE.Mesh(g, PAINT);
  o.castShadow = o.receiveShadow = true;
  return o;
}
const o = new THREE.Object3D();
const spot = (x, y, z, a, b, c) => { o.position.set(x, y, z); o.scale.set(a, b, c); o.updateMatrix(); return o.matrix.clone(); };

function rabbit(coat) {
  const parts = [], pale = '#f3e9da', dark = '#241a14', geo = new THREE.SphereGeometry(1, 10, 8);
  const part = (color, x, y, z, a, b, c, lean = 0) => { o.rotation.set(0, 0, lean); parts.push({ geo, color, matrix: spot(x, y, z, a, b, c) }); };
  part(coat, 0, 0.07, 0, 0.055, 0.075, 0.06);
  part(pale, 0, 0.065, 0.028, 0.036, 0.055, 0.04);
  part(coat, 0, 0.165, 0.022, 0.044, 0.042, 0.05);
  part(pale, 0, 0.152, 0.062, 0.02, 0.016, 0.016);
  part(pale, 0, 0.035, -0.062, 0.024, 0.024, 0.02);
  for (const s of [-1, 1]) { part(coat, s * 0.021, 0.243, 0.004, 0.014, 0.056, 0.01, -s * 0.16); part(dark, s * 0.033, 0.175, 0.05, 0.008, 0.009, 0.008); part(coat, s * 0.028, 0.09, 0.05, 0.015, 0.03, 0.016); }
  return melt(parts);
}

export function createWarren(group) {
  // a lip of dug earth, crumbled rather than round
  const lip = new THREE.TorusGeometry(0.15, 0.055, 6, 22), hole = new THREE.CircleGeometry(0.145, 18), spill = new THREE.SphereGeometry(1, 14, 8), p = lip.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getY(i), p.getX(i)), k = 1 + 0.09 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 7); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.88, p.getZ(i) * (0.55 + 0.25 * Math.sin(a * 5))); }
  lip.computeVertexNormals();
  const dirt = [], up = new THREE.Vector3(0, 0, 1);
  const holes = BURROWS.map(([u, v], i) => {
    const [x0, z0] = at(u, v), way = 2.6 + i * 0.35; // they open toward the road, where the trucks go by
    const nx = Math.sin(way), nz = Math.cos(way), x = x0 + nx * 0.13, z = z0 + nz * 0.13, y = height(x, z);
    o.quaternion.setFromUnitVectors(up, new THREE.Vector3(nx * 0.5, 0.86, nz * 0.5));
    dirt.push({ geo: lip, color: '#94704a', matrix: spot(x, y + 0.015, z, 1, 1, 1) }, { geo: hole, color: '#120b06', matrix: spot(x, y + 0.03, z, 1, 1, 1) });
    // what was dug out, fanned down the side of the mound
    dirt.push({ geo: spill, color: '#a5845a', matrix: spot(x + nx * 0.17, height(x + nx * 0.17, z + nz * 0.17) - 0.005, z + nz * 0.17, 0.2, 0.19, 0.035) });
    const r = rabbit(['#9a7350', '#b9a084', '#7d6a5c'][i % 3]);
    r.scale.setScalar(1.25);
    r.position.set(x, y, z);
    group.add(r);
    return { r, y, way, phase: i * 2.3 };
  });
  group.add(melt(dirt));
  function tick(t) {
    for (const { r, y, way, phase } of holes) {
      const q = (t * 0.55 + phase) % 6.5, out = Math.min(1, Math.max(0, q * 3.5)) * Math.min(1, Math.max(0, (4.6 - q) * 5));
      r.visible = out > 0.02;
      r.position.y = y - 0.34 + 0.37 * out * (2 - out);
      r.rotation.y = way + Math.sin(Math.floor(q * 1.4) * 2.1 + phase) * 0.9 * out;
    }
  }
  return { tick };
}
