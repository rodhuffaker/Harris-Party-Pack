// Game of Farms — makes the pictures on the phone's buttons, Deal cards and ridges
// (web/games/farms/pad/pics/): the board's own Blender models, on a clear background, with
// nothing round them. farm-<color>.png has the farmhouse in each player's color.
// Run it again after changing a model or the player colors:
//   node tools/farms/phone-pictures.js [only these pictures]    (needs Playwright)
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const GAMES = path.join(__dirname, '../../web/games');
const OUT = path.join(GAMES, 'farms/pad/pics');
const COLORS = require(path.join(GAMES, 'farms/pad/pics.js')).COLORS;
const W = 420, H = 336;
const only = process.argv.slice(2);

const PAGE = `<!DOCTYPE html><style>body{margin:0;background:none}</style><canvas id="c" width="${W}" height="${H}"></canvas>
<script type="module">
import * as THREE from '/farms/js/vendor/three.module.min.js';
import { single, sprout, plant } from '/farms/js/view/models.js';

const NECK = [0.112 * 2.4, 0.07 * 2.4]; // where a cow's head goes (js/view/herd.js)
// one model: [name, x, z, size, turn (degrees), paint, y]. The distances are in model sizes.
const put = (list) => {
  const g = new THREE.Group(), green = new THREE.Group();
  for (const [name, x, z, size = 1, turn = 0, paint, y = 0, lean = 0] of list) {
    if (name === 'crateFruit') { const c = single('crate'); c.position.set(x, y, z); c.scale.multiplyScalar(size); c.rotation.y = turn * Math.PI / 180; g.add(c); }
    if (paint) { const o = single(name, paint); o.position.set(x, y, z); o.scale.multiplyScalar(size); o.rotation.set(0, turn * Math.PI / 180, lean); g.add(o); }
    else { const o = sprout(name, x, y, z, size, turn * Math.PI / 180); o.rotation.z = lean; green.add(o); }
  }
  plant(green);
  g.add(green);
  return g;
};
const cow = (kind, x, z, turn) => { const a = turn * Math.PI / 180; return [[kind, x, z, 1, turn], [kind + 'Head', x + Math.sin(a) * NECK[1], z + Math.cos(a) * NECK[1], 1, turn, null, NECK[0]]]; };
const mat = (color, roughness = 0.8) => new THREE.MeshStandardMaterial({ color, roughness });
const solid = (g, geo, color, x, y, z) => { const m = new THREE.Mesh(geo, mat(color)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
// a round grassy hill; what grows on it stands on its surface
function hill(knobs, on) {
  const g = new THREE.Group();
  for (const [x, z, r, h] of knobs) { const m = solid(g, new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), '#7fae4a', x, 0, z); m.scale.set(r, h, r); }
  const up = (x, z) => Math.max(0, ...knobs.map(([a, b, r, h]) => { const q = 1 - ((x - a) ** 2 + (z - b) ** 2) / (r * r); return q > 0 ? h * Math.sqrt(q) : 0; }));
  g.add(put(on.map(([n, x, z, s, t, p, y, l]) => [n, x, z, s, t, p, up(x, z) - 0.01, l])));
  return g;
}
function bank() {
  const g = new THREE.Group(), stone = '#efe6d2', box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  solid(g, box(1.7, 0.09, 1.25), '#cfc3a8', 0, 0.045, 0);
  solid(g, box(1.55, 0.09, 1.1), '#ddd2b8', 0, 0.135, 0);
  solid(g, box(1.3, 0.72, 0.72), '#d9c9a4', 0, 0.54, -0.1);
  solid(g, box(0.24, 0.5, 0.04), '#6e1d17', 0, 0.43, 0.27);
  for (const x of [-0.58, -0.25, 0.25, 0.58]) { solid(g, new THREE.CylinderGeometry(0.06, 0.07, 0.66, 20), stone, x, 0.52, 0.42); for (const y of [0.21, 0.86]) solid(g, box(0.18, 0.06, 0.18), stone, x, y, 0.42); }
  solid(g, box(1.45, 0.11, 1.1), stone, 0, 0.945, 0);
  const s = new THREE.Shape(); s.moveTo(-0.78, 0); s.lineTo(0.78, 0); s.lineTo(0, 0.4); s.closePath();
  const roof = new THREE.ExtrudeGeometry(s, { depth: 1.14, bevelEnabled: false });
  solid(g, roof, '#a8322a', 0, 1, -0.57);
  const t = new THREE.Shape(); t.moveTo(-0.6, 0); t.lineTo(0.6, 0); t.lineTo(0, 0.31); t.closePath();
  solid(g, new THREE.ExtrudeGeometry(t, { depth: 0.02, bevelEnabled: false }), stone, 0, 1.03, 0.565);
  const coin = solid(g, new THREE.CylinderGeometry(0.1, 0.1, 0.05, 28), '#e8b23e', 0, 1.14, 0.6); coin.rotation.x = Math.PI / 2;
  return g;
}
const rows = (name, n, m, gap, size) => Array.from({ length: n * m }, (_, i) => [name, (i % n - (n - 1) / 2) * gap, (Math.floor(i / n) - (m - 1) / 2) * gap, size, i * 77]);

// turn: how far round the scene is turned (degrees), down: how steeply the camera looks down
const SHOTS = {
  deals: { turn: -35, down: 20, make: () => put([['tractor', 0, 0, 1, 0, '#ffffff'], ['bale', -0.42, 0.3, 1, 20], ['bale', -0.55, 0.02, 1, 70]]) },
  bank: { turn: -28, down: 18, make: bank },
  farm: { turn: -28, down: 18, make: (c) => put([['farmhouse', 0, 0, 1, 0, '#ffffff'], ['houseRoof', 0, 0, 1, 0, c], ['silo', -0.62, -0.25, 0.7, 0, '#ffffff'], ['bush', 0.55, 0.3], ['bush', 0.42, 0.42, 0.7]]) },
  farmers: { turn: -38, down: 24, make: () => put([[-0.45, '#e0312b'], [0, '#f2b01e'], [0.45, '#2f7de1']].flatMap(([z, c]) => [['pickup', 0, z, 1, 0, c], ['pickupTrim', 0, z, 1, 0, '#ffffff']])) },
  payouts: { turn: -30, down: 24, make: () => put([['hayCart', 0, 0], ['crateFruit', 0.42, 0.1, 1.5, 10, '#d8342a'], ['crateFruit', 0.3, 0.38, 1.5, 25, '#d8342a']]) },
  hay: { turn: -30, down: 20, make: () => put([['bale', -0.13, 0], ['bale', 0.13, 0.05, 1, 12], ['bale', 0, 0.02, 1, 5, null, 0.21]]) },
  wheat: { turn: 0, down: 18, make: () => put(rows('wheat', 3, 2, 0.2, 1)) },
  corn: { turn: -20, down: 14, make: () => put(rows('corn', 4, 2, 0.15, 0.9)) },
  orchard: { turn: 0, down: 14, make: () => put([['appleTree', 0, 0, 1.1], ['crateFruit', 0.24, 0.2, 1.2, 20, '#d8342a']]) },
  cattle: { turn: 42, down: 12, make: () => put([...cow('cow', 0, 0, 0), ...cow('cowRed', 0.3, -0.16, 14)]) },
  tractor: { turn: -35, down: 16, make: () => put([['tractor', 0, 0, 1, 0, '#ffffff']]) },
  harvester: { turn: -35, down: 16, make: () => put([['harvester', 0, 0, 1, 0, '#ffffff']]) },
  // the ridges, in the rules' order
  ridge0: { turn: 0, down: 20, make: () => hill([[0, 0, 1.2, 0.42], [0.8, 0.2, 0.7, 0.26]], [['bush', -0.5, 0.4, 1.3], ['bush', 0.1, 0.2, 1.6], ['bush', 0.8, 0.35, 1.2], ['leafyRound', -0.3, -0.3, 0.7], ['grassTuft', 0.4, 0.7, 2], ['grassTuft', -0.2, 0.8, 2]]) },
  ridge1: { turn: 0, down: 20, make: () => hill([[0, 0, 1.2, 0.5]], [['windmill', 0, 0, 1, 0, '#ffffff', 0, 0.12], ['pineTall', -0.6, 0.1, 0.6], ['pineWide', 0.65, 0.2, 0.6], ['pineTall', 0.45, -0.4, 0.6]]) },
  ridge2: { turn: 0, down: 20, make: () => hill([[-0.75, 0, 0.62, 0.5], [0.05, 0.1, 0.65, 0.7], [0.85, 0, 0.6, 0.45]], [['pineWide', -0.75, 0, 0.6], ['pineTall', 0.05, 0, 0.6], ['pineWide', 0.9, 0, 0.6], ['pineWide', 0.4, 0.4, 0.5]]) },
  ridge3: { turn: 0, down: 20, make: () => hill([[0, 0, 1.5, 0.36]], [['leafyRound', -0.8, 0, 0.8], ['leafyTwin', -0.3, -0.3, 0.8], ['leafyRound', 0.3, 0, 0.8], ['leafyTwin', 0.85, 0.1, 0.8], ['boulder', 0, 0.75, 1], ['bush', -0.5, 0.6, 1]]) },
};
window.names = Object.keys(SHOTS);

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setClearColor(0, 0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight('#e4f1ff', '#8d8466', 1.8));
const sun = new THREE.DirectionalLight('#fff1d6', 2.6);
sun.position.set(-3, 5, 4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 1, far: 14 });
sun.shadow.normalBias = 0.012;
sun.shadow.radius = 4;
scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: 0.28 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);
const camera = new THREE.PerspectiveCamera(24, ${W} / ${H}, 0.1, 60);
window.shoot = (id, color) => {
  const s = SHOTS[id], o = s.make(color);
  o.rotation.y = s.turn * Math.PI / 180;
  scene.add(o);
  o.updateMatrixWorld(true);
  const pts = [], one = new THREE.Matrix4();
  o.traverse((m) => {
    if (!m.isMesh) return;
    const p = m.geometry.attributes.position, step = Math.max(1, Math.floor(p.count / 400));
    for (let k = 0; k < (m.isInstancedMesh ? m.count : 1); k++) {
      if (m.isInstancedMesh) m.getMatrixAt(k, one); else one.identity();
      const at = m.matrixWorld.clone().multiply(one);
      for (let i = 0; i < p.count; i += step) pts.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(at));
    }
  });
  const box = new THREE.Box3().setFromPoints(pts);
  ground.position.y = Math.max(box.min.y, 0);
  const d = s.down * Math.PI / 180, at = box.getCenter(new THREE.Vector3());
  // stand back until every corner is in the picture, with a little room for the shadow
  let far = 3;
  for (let k = 0; k < 14; k++) {
    camera.position.set(at.x, at.y + Math.sin(d) * far, at.z + Math.cos(d) * far);
    camera.lookAt(at);
    camera.updateMatrixWorld(true);
    const q = pts.map((p) => p.clone().project(camera)), xs = q.map((p) => p.x), ys = q.map((p) => p.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), h = far * Math.tan(12 * Math.PI / 180);
    at.x += (x0 + x1) / 2 * h * camera.aspect;
    at.y += (y0 + y1) / 2 * h;
    far *= Math.max((x1 - x0) / 2, (y1 - y0) / 2) / 0.9;
  }
  renderer.render(scene, camera);
  scene.remove(o);
  return renderer.domElement.toDataURL('image/webp', 0.9);
};
window.ready = true;
</script>`;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on('pageerror', (e) => { console.error(e); process.exitCode = 1; });
  page.on('console', (m) => { if (m.type() === 'error') console.error(m.text()); });
  await page.route('http://pics.local/**', (r) => {
    const p = new URL(r.request().url()).pathname;
    if (p === '/') return r.fulfill({ contentType: 'text/html', body: PAGE });
    const f = path.join(GAMES, p);
    return fs.existsSync(f) ? r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: '' });
  });
  await page.goto('http://pics.local/');
  await page.waitForFunction('window.ready', null, { timeout: 60000 });
  for (const id of await page.evaluate('window.names')) {
    if (only.length && !only.includes(id)) continue;
    for (const color of id === 'farm' ? COLORS : [null]) {
      const url = await page.evaluate(([i, c]) => window.shoot(i, c), [id, color]);
      fs.writeFileSync(path.join(OUT, `${id}${color ? `-${color.slice(1)}` : ''}.webp`), Buffer.from(url.split(',')[1], 'base64'));
    }
  }
  await browser.close();
})();
