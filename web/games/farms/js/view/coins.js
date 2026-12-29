// Game of Farms — money: gold coins that drop one after another and stack up where they land.
import * as THREE from '../vendor/three.module.min.js';
import { canvas, rand } from './paint.js';

const R = 0.15, H = 0.044, MOST = 220, HIGH = 9;
export const howMany = (amount) => Math.max(3, Math.min(48, Math.round(3 + Math.sqrt(Math.max(0, amount) / 1000) * 9)));
const FALL = 0.34;

// a struck coin: a raised, milled rim round a sunken face
function shape() {
  const p = [[0, 0.36], [0.76, 0.36], [0.8, 0.5], [0.94, 0.5], [1, 0.4], [1, -0.4], [0.94, -0.5], [0.8, -0.5], [0.76, -0.36], [0, -0.36]];
  const g = new THREE.LatheGeometry(p.reverse().map(([r, y]) => new THREE.Vector2(r * R, y * H)), 40).toNonIndexed();
  g.computeVertexNormals();
  const q = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < q.count; i++) uv.setXY(i, 0.5 + (q.getX(i) / R) * 0.495, 0.5 - (q.getZ(i) / R) * 0.495);
  // round the rim smooth again, facet by facet it would sparkle
  const n = g.attributes.normal;
  for (let i = 0; i < q.count; i++) if (Math.abs(n.getY(i)) < 0.9) { const x = q.getX(i), z = q.getZ(i), l = Math.hypot(x, z) || 1, k = Math.sqrt(1 - n.getY(i) ** 2); n.setXYZ(i, (x / l) * k, n.getY(i), (z / l) * k); }
  return g;
}
// what's struck on it, as heights: an ear of wheat between two rings, and the milling on the edge
function relief() {
  const S = 256, [c, x] = canvas(S), m = S / 2;
  x.fillStyle = '#707070'; x.fillRect(0, 0, S, S);
  x.translate(m, m);
  x.strokeStyle = '#a8a8a8'; x.lineWidth = 3; x.beginPath(); x.arc(0, 0, m * 0.68, 0, 7); x.stroke();
  x.fillStyle = '#e8e8e8'; x.strokeStyle = '#e8e8e8'; x.lineWidth = 5; x.lineCap = 'round';
  x.beginPath(); x.moveTo(0, 66); x.lineTo(0, -30); x.stroke();
  for (let k = 0; k < 6; k++) for (const s of k ? [-1, 1] : [0]) { x.save(); x.translate(s * 11, -58 + k * 14); x.rotate(s * 0.55); x.beginPath(); x.ellipse(0, 0, 7, 13, 0, 0, 7); x.fill(); x.restore(); }
  for (const s of [-1, 1]) { x.beginPath(); x.moveTo(0, 58); x.quadraticCurveTo(s * 30, 44, s * 40, 8); x.quadraticCurveTo(s * 14, 26, 0, 42); x.fill(); }
  x.lineWidth = 3;
  for (let k = 0; k < 90; k++) { const a = (k / 90) * 6.2832; x.strokeStyle = '#303030'; x.beginPath(); x.moveTo(Math.cos(a) * m * 0.96, Math.sin(a) * m * 0.96); x.lineTo(Math.cos(a) * m, Math.sin(a) * m); x.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}
// something for the gold to reflect: a bright sky with a warm sun, over green land
function sky(renderer) {
  const s = new THREE.Scene(), box = (color, k, x, y, z, w) => { const m = new THREE.Mesh(new THREE.SphereGeometry(w, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) })); m.position.set(x, y, z); s.add(m); };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 p; void main() { p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 p; void main() { float h = normalize(p).y; gl_FragColor = vec4(mix(mix(vec3(0.32, 0.24, 0.12), vec3(1.3, 1.2, 1.0), smoothstep(-0.25, 0.12, h)), vec3(0.6, 0.85, 1.25), smoothstep(0.1, 0.9, h)), 1.0); }',
  }));
  s.add(dome);
  box('#fff0cc', 14, -8, 13, 6, 3); box('#ffffff', 5, 11, 9, 9, 3); box('#ffffff', 4, 2, 12, -11, 3.5);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.02).texture;
  p.dispose();
  return t;
}

export function createCoins(scene, renderer) {
  let mesh = null;
  const piles = [], o = new THREE.Object3D();
  function make() {
    const m = new THREE.MeshStandardMaterial({ color: '#ffb42a', metalness: 1, roughness: 0.27, envMap: sky(renderer), envMapIntensity: 1.15, bumpMap: relief(), bumpScale: 2.2 });
    mesh = new THREE.InstancedMesh(shape(), m, MOST);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
  }
  // `amount` of money lands round x, z (y: the ground there), from time t on. rate: how many
  // times faster than usual. hear(): a coin landing, now and then. Returns how long it takes.
  function pour(x, y, z, amount, t, { rate = 1, hear = () => {}, size = 1 } = {}) {
    if (!mesh) make();
    const n = howMany(amount), stacks = Math.max(1, Math.ceil(n / HIGH)), rnd = rand(n + 5), all = Math.min(1.25, 0.25 + n * 0.028);
    // stacks round a middle one, filling up side by side to different heights
    const spots = [[0, 0]], d = R * 2.12;
    for (let k = 0; k < 6; k++) spots.push([Math.cos(k * 2.0944 + (k > 2 ? 1.0472 : 0) + 0.4) * d, Math.sin(k * 2.0944 + (k > 2 ? 1.0472 : 0) + 0.4) * d]);
    const tall = spots.map(() => 0), coins = [];
    for (let k = 0; k < n; k++) {
      let s = 0;
      for (let q = 1; q < stacks; q++) if (tall[q] + q * 0.9 < tall[s] + s * 0.9) s = q;
      coins.push({ x: spots[s][0] + (rnd() - 0.5) * 0.022, z: spots[s][1] + (rnd() - 0.5) * 0.022, y: (tall[s]++ + 0.5) * H, t0: (k / n) * all, turn: rnd() * 6.28, flip: rnd() < 0.5 ? 1 : -1, axis: rnd() * 6.28 });
    }
    piles.push({ x, y, z, t, rate, coins, hear, size, heard: 0 });
    return (all + FALL) / rate;
  }
  function clear() { piles.length = 0; if (mesh) mesh.count = 0; }
  const spin = new THREE.Quaternion(), axis = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  function tick(t) {
    if (!piles.length) return;
    let n = 0;
    for (const p of piles) {
      const age = (t - p.t) * p.rate;
      p.coins.forEach((c, k) => {
        const u = (age - c.t0) / FALL;
        if (u <= 0 || n >= MOST) return;
        if (u >= 1 && k >= p.heard) { p.heard = k + 4; p.hear(); }
        // it falls, turning over once, and settles with a tiny hop
        const after = (u - 1) * FALL, hop = u > 1 ? Math.max(0, Math.sin(after * 24)) * Math.exp(-after * 16) * 0.035 : 0;
        const high = u < 1 ? 1.7 * (1 - u * u) : hop;
        o.position.set(p.x + c.x * p.size, p.y + c.y * p.size + high, p.z + c.z * p.size);
        o.quaternion.setFromAxisAngle(UP, c.turn);
        if (u < 1) o.quaternion.premultiply(spin.setFromAxisAngle(axis.set(Math.cos(c.axis), 0, Math.sin(c.axis)), c.flip * (1 - u) * 4.2));
        o.scale.setScalar(p.size);
        o.updateMatrix();
        mesh.setMatrixAt(n++, o.matrix);
      });
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
  }
  return { pour, clear, tick };
}
