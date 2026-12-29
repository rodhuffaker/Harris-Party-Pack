// Game of Farms — the 3D board on the TV: the ring of 52 weeks, the valley in the middle
// (six farm parcels, a river, roads, the ridges and the timber), every farmer's farm growing
// as they buy, the trucks driving round, the dice, and the camera that flies between them for
// each moment of a turn. tv.js drives it through window.FARM3D_CREATE.
import * as THREE from './vendor/three.module.min.js';
import { T, N, HALF, IN, LEVEL, PARCELS, PARCEL_ORDER, RIDGE_SPOTS, at as mapAt, height } from './view/land.js';
import { breeze, single } from './view/models.js';
import { flag, wood } from './view/paint.js';
import { buildValley } from './view/valley.js';
import { buildCountry } from './view/country.js';
import { createHerd } from './view/herd.js';
import { CLEARED } from './view/grazing.js';
import { createFarmyard } from './view/farmyard.js';
import { startWork, createBits } from './view/fieldwork.js';
import { createCoins } from './view/coins.js';
import { createCamera } from '../../settlers/js/view/camera.js';

const SQ = window.BF.SQUARES;
const { ICONS, MARKS, SEASON } = window.BF_ART;
const DP = window.DICEPATH;
const { RIG, TABLETOP } = window;
const TILE_Y = 0.32;      // the top of a square
const SEASON_COL = { winter: '#e4edf3', spring: '#d4e8ad', summer: '#f4df92', fall: '#f1bf84' };
const CROP_COL = { hay: '#e2b44a', orchard: '#d8342a', wheat: '#d9a73a', cattle: '#8a5a3a', corn: '#e0b81e' };

// ---- where things are --------------------------------------------------------------------
// squares go clockwise from the top left corner (New Year), seen from the south (+z)
function cell(i) {
  i = ((i % 52) + 52) % 52;
  if (i <= 13) return [i, 0];
  if (i <= 26) return [13, i - 13];
  if (i <= 39) return [13 - (i - 26), 13];
  return [0, 13 - (i - 39)];
}
function squarePos(i) {
  const [c, r] = cell(i);
  return new THREE.Vector3((c - (N - 1) / 2) * T, TILE_Y, (r - (N - 1) / 2) * T);
}
// the way out from the middle, for a square (corners point diagonally)
function outward(i) {
  const p = squarePos(i);
  const edge = HALF - T;
  const v = new THREE.Vector3(Math.abs(p.x) > edge ? Math.sign(p.x) : 0, 0, Math.abs(p.z) > edge ? Math.sign(p.z) : 0);
  return v.normalize();
}
// the valley, in map units: u across (0 west, 1 east), v down (0 north, 1 south)
const uv = (u, v, y = 0) => { const [x, z] = mapAt(u, v); return new THREE.Vector3(x, y, z); };

// ---- textures drawn on a canvas -----------------------------------------------------------
const svgImages = {};
function svgImage(key) {
  if (svgImages[key]) return svgImages[key];
  const img = new Image();
  const svg = ICONS[key].replace('<svg class="ico"', '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"');
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  svgImages[key] = img;
  return img;
}

function tileTexture(i) {
  const sq = SQ[i];
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const draw = () => {
    const nightly = sq.kind === 'newyear';
    const corner = sq.kind === 'newyear' || sq.kind === 'corner';
    const inSeason = sq.season !== undefined;
    x.fillStyle = nightly ? '#22305a' : SEASON_COL[SEASON(i)];
    x.fillRect(0, 0, 256, 256);
    x.textAlign = 'center';
    if (inSeason) {
      // the harvest season runs along the tiles as a colored band with its name
      x.fillStyle = CROP_COL[sq.crop];
      x.fillRect(0, 0, 256, 50);
      x.fillStyle = '#fff';
      x.font = '800 23px Rubik, sans-serif';
      x.fillText(sq.label.toUpperCase(), 128, 34, 240);
    }
    x.strokeStyle = nightly ? '#121830' : inSeason ? CROP_COL[sq.crop] : '#00000022';
    x.lineWidth = inSeason ? 10 : 6;
    x.strokeRect(5, 5, 246, 246);
    x.fillStyle = nightly ? '#e8b23e' : '#3c2d20';
    if (corner) {
      x.font = '800 34px Rubik, sans-serif';
      x.fillText(sq.name.toUpperCase(), 128, 48, 236);
    } else {
      x.font = '800 26px Rubik, sans-serif';
      x.fillText(sq.month.toUpperCase(), 128, inSeason ? 80 : 42, 230);
      x.font = '600 20px Rubik, sans-serif';
      x.fillText(sq.name.replace(/^.*, /, ''), 128, inSeason ? 102 : 66, 230);
    }
    x.font = '700 25px Rubik, sans-serif';
    x.fillStyle = nightly ? '#dfe6ff' : sq.kind === 'deal' ? '#2f6b25' : sq.kind === 'almanac' ? '#1f3a5c' : '#4a3a2b';
    x.fillText(sq.short, 128, 236, 236);
    x.font = (inSeason ? 72 : 90) + 'px "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
    x.fillText(sq.icon || MARKS[sq.kind] || '', 128, inSeason ? 186 : 170);
    tex.needsUpdate = true;
  };
  draw();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  return tex;
}

// ---- what the effects are made of ------------------------------------------------------------
const mat = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.85 }, o));
const M = {
  leaf: mat('#4f8a34'), bark: mat('#7a5232'), pine: mat('#2f6b46'),
};
// a pickup in the farmer's color, looking along +x
function truck(color) {
  const g = new THREE.Group();
  g.add(single('pickup', color), single('pickupTrim'));
  g.scale.setScalar(1.05);
  return g;
}

// ---- the world ---------------------------------------------------------------------------
export function createFarm3D(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#a9d6ee');
  scene.fog = new THREE.Fog('#cfe8f2', 40, 95);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);

  scene.add(new THREE.HemisphereLight('#dff1ff', '#56703a', 1.0));
  const sun = new THREE.DirectionalLight('#fff1d6', 2.3);
  sun.position.set(-12, 22, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 60 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);

  const country = buildCountry(scene);

  // the board: a wooden frame with the 52 weeks on it
  const RIM = N * T + 0.6, frameMat = new THREE.MeshStandardMaterial({ map: wood, color: '#8a5632', roughness: 0.6 });
  for (let k = 0; k < 4; k++) {
    // four boards, mitred at the corners, their top edges rounded off
    const s = new THREE.Shape(), a = RIM / 2, b = IN / 2;
    s.moveTo(-a, -a); s.lineTo(a, -a); s.lineTo(b, -b); s.lineTo(-b, -b); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelOffset: -0.03, bevelSegments: 2 });
    const uvs = geo.attributes.uv;
    for (let i = 0; i < uvs.count; i++) uvs.setXY(i, uvs.getX(i) * 0.16, uvs.getY(i) * 0.55);
    const m = new THREE.Mesh(geo, frameMat);
    m.rotation.set(-Math.PI / 2, 0, (k * Math.PI) / 2);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  }
  const tiles = [];
  for (let i = 0; i < 52; i++) {
    const top = new THREE.MeshStandardMaterial({ map: tileTexture(i), roughness: 0.8 });
    const side = mat(SQ[i].season !== undefined ? CROP_COL[SQ[i].crop] : '#e6d6ae');
    const t = new THREE.Mesh(new THREE.BoxGeometry(T * 0.95, 0.16, T * 0.95), [side, side, top, side, side, side]);
    const p = squarePos(i);
    t.position.set(p.x, TILE_Y - 0.08, p.z);
    // the words read the right way up from outside the board, where the camera follows the trucks
    t.rotation.y = i < 13 ? Math.PI : i < 26 ? Math.PI / 2 : i < 39 ? 0 : -Math.PI / 2;
    t.receiveShadow = true;
    t.castShadow = true;
    scene.add(t);
    tiles.push(t);
  }
  const valley = buildValley(scene);

  // ---- the farms in the middle (view/farmyard.js) ------------------------------------------
  const herd = createHerd(scene);
  const farms = [];   // per seat: { group, plot: {x, z, w, d}, set, tick }
  function setPlayers(list) {
    for (const f of farms) { scene.remove(f.group); f.dispose(); }
    farms.length = 0;
    for (const t of trucks) scene.remove(t.obj);
    trucks.length = 0;
    list.forEach((p, i) => {
      const f = createFarmyard({ parcel: PARCELS[PARCEL_ORDER[i]], name: p.name, color: p.color, seat: i, herd, drop: pop, now });
      scene.add(f.group);
      farms.push(f);
      const tk = truck(p.color);
      scene.add(tk);
      trucks.push({ obj: tk, pos: 0, drive: null });
    });
    placeTrucks(true);
  }

  // what a farm owns, drawn: one patch per field, cattle in the pasture, machines by the house
  function setFarm(seat, own, grow) {
    if (!farms[seat]) return;
    farms[seat].set(own, grow);
    renderer.shadowMap.needsUpdate = true;
  }

  // something new drops onto the farm with a bounce and a puff of dust
  const pops = [];
  function pop(o) { o.scale.setScalar(0.01); pops.push({ o, t0: now() }); }

  // ---- the ridges: a flag and grazing cattle for whoever rents each one -------------------------
  const ridgeGroups = RIDGE_SPOTS.map(() => { const g = new THREE.Group(); scene.add(g); return g; });
  const ridgeKey = [];
  function setRidges(list, grow) {
    list.forEach((who, r) => {
      const key = who ? who.color : '';
      if (ridgeKey[r] === key) return;
      ridgeKey[r] = key;
      const g = ridgeGroups[r];
      while (g.children.length) g.remove(g.children[0]);
      if (!who) { herd.set('ridge' + r, []); return; }
      const [[fu, fv], ...spots] = RIDGE_SPOTS[r];
      const fp = uv(fu, fv), f = flag(who.color, 1.4, 0.62);
      f.position.set(fp.x, height(fp.x, fp.z) - 0.05, fp.z);
      g.add(f);
      if (grow) pop(f);
      const t = now();
      herd.set('ridge' + r, spots.map(([u, v], k) => { const [x, z] = mapAt(u, v); return { x, z, y: height, turn: (k * 2.3) % 6.28, reach: 0.14, red: k % 3 !== 1, born: grow ? t + k * 0.05 : undefined }; }));
    });
    renderer.shadowMap.needsUpdate = true;
  }
  // which ridges are pasture already, and one being cleared as somebody rents it for the first
  // time: chips fly, and hear('chop' | 'crash') as it goes. It takes CLEAR_MS.
  function setCleared(list) { valley.grazing.set(list); renderer.shadowMap.needsUpdate = true; }
  function clearRidge(r, hear = () => {}) {
    valley.grazing.clear(r, now(), (x, y, z, k) => {
      if (k % 3 === 0) burst(new THREE.Vector3(x, y, z), 6, { mats: [M.bark, M.leaf, M.pine], up: 1.9, spread: 0.9, life: 0.7 });
      if (k % 9 === 0) hear('crash');
    });
    for (let ms = 0; ms < 2500; ms += 210) setTimeout(() => hear('chop'), ms + Math.random() * 70);
    wake(CLEARED + 2);
  }
  function ridge(r, whole) {
    if (look.on) return;
    const spots = RIDGE_SPOTS[r];
    const c = spots.reduce((a, [u, v]) => a.add(uv(u, v)), new THREE.Vector3()).multiplyScalar(1 / spots.length);
    const out = new THREE.Vector3(Math.abs(c.x) > Math.abs(c.z) ? Math.sign(c.x) : 0, 0, Math.abs(c.z) >= Math.abs(c.x) ? Math.sign(c.z) : 0);
    // from outside the board, looking in over the ridge (its name reads the right way up from there)
    // (whole: from further off, to see it from end to end)
    if (whole) aim(c.clone().addScaledVector(out, 7.5).setY(9.5), c.clone().addScaledVector(out, -0.2).setY(0.3));
    else aim(c.clone().addScaledVector(out, 6).setY(7), c.clone().addScaledVector(out, -2).setY(0.4));
  }

  // ---- trucks --------------------------------------------------------------------------------
  const trucks = [];
  function slotOffset(seat, pos) {
    const here = trucks.map((t, i) => (t.pos === pos ? i : -1)).filter((i) => i >= 0);
    const k = here.indexOf(seat), n = here.length;
    if (n <= 1) return new THREE.Vector3();
    const a = (k / n) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42);
  }
  function heading(pos) {
    // the way along the ring, clockwise
    const a = squarePos(pos), b = squarePos(pos + 1);
    return Math.atan2(-(b.z - a.z), b.x - a.x);
  }
  function placeTrucks(instant) {
    trucks.forEach((t, i) => {
      if (t.drive) return;
      const p = squarePos(t.pos).add(slotOffset(i, t.pos));
      if (instant) { t.obj.position.copy(p); t.obj.rotation.y = heading(t.pos); }
      else t.rest = p;
    });
  }
  // drive along the road to square `to` (one square or many), in ms.
  // ease: 'in' pulls away, 'out' pulls up, 'both' does both, 'none' keeps rolling at speed.
  // Speeding up and slowing down take twice as long as cruising one square, so a run of
  // steps (in, none, none, ..., out) is one smooth drive.
  function drive(seat, to, ms, ease = 'both') {
    const t = trucks[seat];
    if (!t) return;
    const pts = [t.obj.position.clone()];
    let i = t.pos;
    for (let guard = 0; i !== to && guard < 60; guard++) { i = (i + 1) % 52; if (i !== to) pts.push(squarePos(i)); }
    t.pos = to;
    pts.push(squarePos(to).add(slotOffset(seat, to)));
    const lens = [0];
    for (let k = 1; k < pts.length; k++) lens.push(lens[k - 1] + pts[k].distanceTo(pts[k - 1]));
    t.drive = { pts, lens, total: lens[lens.length - 1] || 1e-6, t0: now(), dur: ms / 1000, ease, yaw: heading(to) };
    wake(ms / 1000 + 0.6);
  }
  function setPos(seat, pos) { if (trucks[seat]) { trucks[seat].pos = pos; trucks[seat].drive = null; placeTrucks(true); } }

  // ---- dice ---------------------------------------------------------------------------------
  const DIE = 0.8;          // about as big against the board as Settlers' dice are (the roll shows in a corner too)
  function dieFace(n, dots) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = '#fffdf6';
    x.fillRect(0, 0, 128, 128);
    x.fillStyle = dots;
    const P = { 1: [[64, 64]], 2: [[34, 34], [94, 94]], 3: [[30, 30], [64, 64], [98, 98]], 4: [[34, 34], [94, 34], [34, 94], [94, 94]], 5: [[30, 30], [98, 30], [64, 64], [30, 98], [98, 98]], 6: [[34, 28], [94, 28], [34, 64], [94, 64], [34, 100], [94, 100]] };
    for (const [px, py] of P[n]) { x.beginPath(); x.arc(px, py, n === 1 ? 16 : 12, 0, Math.PI * 2); x.fill(); }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  // the dots are the color of the farmer whose turn it is
  const dieMats = {};
  const dotted = (dots) => dieMats[dots] || (dieMats[dots] = [2, 5, 1, 6, 3, 4].map((n) => new THREE.MeshStandardMaterial({ map: dieFace(n, dots), roughness: 0.35 })));
  const dice = [0, 1].map(() => {
    const d = new THREE.Mesh(new THREE.BoxGeometry(DIE, DIE, DIE), dotted('#a8322a'));
    d.castShadow = true;
    d.visible = false;
    scene.add(d);
    return d;
  });
  const DK = 2.1; // dice paths are planned on a smaller table: scale them up to the board
  let diePaths = null, dieStart = 0, dieCenter = new THREE.Vector3();
  function roll(o) {
    // the dice come in from the bottom of the screen, whichever way the camera faces
    // (on a tablet, from the edge of whoever threw them)
    camera.updateMatrixWorld();
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1).setY(0).normalize();
    const from = table.on ? table.cam.side(table.edge) : [-up.x, -up.z];
    dieCenter = o.center ? o.center.clone().setY(0) : new THREE.Vector3();
    diePaths = DP.make({ from, power: o.power, angle: o.angle, faces: o.dice, seed: (o.dice[0] * 977 + o.dice[1] * 131 + Math.floor(performance.now())) >>> 0 });
    dieStart = now();
    dice.forEach((d, i) => { d.visible = i < diePaths.length; if (o.dots) d.material = dotted(o.dots); });
    wake(DP.DUR + 0.5);
  }
  function hideDie() { for (const d of dice) d.visible = false; }

  // ---- effects: chips, fireworks, weather, and field work with its pay --------------------------------------------
  const parts = [];
  const pgeo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
  function burst(center, n, opts) {
    for (let k = 0; k < n; k++) {
      const m = new THREE.Mesh(pgeo, opts.mats[k % opts.mats.length]);
      m.position.copy(center);
      const a = Math.random() * Math.PI * 2, s = (opts.spread || 1.6) * (0.4 + Math.random() * 0.6);
      m.userData.v = new THREE.Vector3(Math.cos(a) * s, (opts.up || 4) * (0.7 + Math.random() * 0.6), Math.sin(a) * s);
      m.userData.spin = new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8);
      m.userData.life = opts.life || 1.8;
      m.userData.g = opts.g === undefined ? 9 : opts.g;
      m.userData.t0 = now() + (opts.stagger ? Math.random() * opts.stagger : 0);
      m.visible = false;
      scene.add(m);
      parts.push(m);
    }
    wake((opts.life || 1.8) + 0.5);
  }
  const fireMats = ['#ff6b6b', '#ffd84a', '#7fd88f', '#6bb8ff', '#d98cff', '#ffffff'].map((c) => new THREE.MeshBasicMaterial({ color: c }));
  function fireworks(center = new THREE.Vector3(0, 0, 0), shots = 5) {
    for (let s = 0; s < shots; s++) {
      setTimeout(() => {
        const c = center.clone().add(new THREE.Vector3((Math.random() - 0.5) * 8, 5 + Math.random() * 3, (Math.random() - 0.5) * 6));
        burst(c, 40, { mats: [fireMats[s % fireMats.length], fireMats[(s + 2) % fireMats.length]], up: 2.5, spread: 3.2, g: 2.5, life: 1.6 });
      }, s * 380);
    }
  }
  // planting and harvesting (view/fieldwork.js), and the money it brings: coins that stack up
  // where they land. It all stays in the picture until the picture changes.
  const bits = createBits(scene), money = createCoins(scene, renderer);
  let show = null;    // { s, t0, rate, paid, amount, hear }
  function clearShow() {
    if (show) { show.s.end(); show = null; }
    bits.clear(); money.clear();
  }
  function begin(seat, what, after, { amount = 0, rate = 1, hear = () => {} } = {}) {
    const f = farms[seat];
    clearShow();
    if (!f) return null;
    const s = startWork({ farm: f, what, after, hear, bits, now, truck });
    if (!s) { f.season(after); return null; }
    if (!look.on) fieldShot(s.box, !amount);
    show = { s, t0: now(), rate, amount, hear, paid: false };
    wake(s.long / rate + 3);
    return { ms: (s.long * 1000) / rate, money: (s.money * 1000) / rate, busy: s.busy / rate, engine: s.engine };
  }
  // the crop comes in, and then its pay. after: the farmer's year once it has ({ pos, done })
  // Returns when things happen, in ms: { ms: the work is done, money: the coins start to land }
  const harvest = (seat, crop, after, o) => begin(seat, crop, after, o);
  const sow = (seat, after, o) => begin(seat, 'sow', after, o);
  function season(seat, year, instant) { if (farms[seat]) farms[seat].season(year, instant); }
  function coins(seat, amount = 1000, { rate = 1, hear } = {}) {
    // by the house, or beside the truck if that's what's on the screen
    const t = trucks[seat], f = farms[seat];
    if (!f) return;
    if (follow === seat && t) {
      const p = t.obj.position, out = outward(t.pos);
      money.pour(p.x - out.z * 0.75 + out.x * 0.1, TILE_Y, p.z + out.x * 0.75 + out.z * 0.1, amount, now(), { rate, hear, size: 0.8 });
    } else money.pour(f.plot.x + 0.35, LEVEL + 0.01, f.plot.z - f.plot.d / 2 + 0.95, amount, now(), { rate, hear });
    wake(3);
  }
  // weather over a farm (or over everyone): rain, hail, frost
  const dropMat = { rain: new THREE.MeshBasicMaterial({ color: '#6bb8ff' }), hail: new THREE.MeshBasicMaterial({ color: '#ffffff' }), bugs: new THREE.MeshBasicMaterial({ color: '#4a6b1f' }) };
  function weather(kind, seat) {
    const centers = seat === null || seat === undefined ? farms.map((f) => f.group.position) : [farms[seat] && farms[seat].group.position].filter(Boolean);
    for (const c of centers) {
      for (let k = 0; k < 40; k++) {
        const m = new THREE.Mesh(kind === 'rain' ? new THREE.BoxGeometry(0.02, 0.22, 0.02) : pgeo, dropMat[kind] || dropMat.rain);
        m.position.set(c.x + (Math.random() - 0.5) * 3, 4 + Math.random() * 3, c.z + (Math.random() - 0.5) * 3);
        m.userData.v = new THREE.Vector3(0, kind === 'bugs' ? -1 : -7, 0);
        m.userData.spin = new THREE.Vector3();
        m.userData.life = 1.4;
        m.userData.g = 0;
        m.userData.t0 = now() + Math.random() * 1;
        m.userData.floor = 0.3;
        m.visible = false;
        scene.add(m);
        parts.push(m);
      }
    }
    wake(3);
  }

  // ---- the camera ----------------------------------------------------------------------------
  // Between turns and for the roll it's a bird's eye view of the whole board. Every other shot
  // (the truck, a farm, a ridge) is a straight cut, never a swoop; it only glides to keep up
  // with a truck, or while a phone is looking around.
  const cam = { pos: new THREE.Vector3(0, 25, 22), look: new THREE.Vector3(0, 0, 1), tPos: new THREE.Vector3(0, 25, 22), tLook: new THREE.Vector3(0, 0, 1), speed: 2.2 };
  const look = { on: false, yaw: 0, pitch: 0.85, dist: 22 };
  let follow = null; // a seat whose truck the camera keeps up with
  let bird = false;  // up above the whole board
  function cut(pos, lookAt) { clearShow(); if (table.on) { table.cam.hold(); film(pos, lookAt); } cam.tPos.copy(pos); cam.tLook.copy(lookAt); cam.pos.copy(pos); cam.look.copy(lookAt); wake(2.5); }
  function aim(pos, lookAt) { follow = null; bird = false; cut(pos, lookAt); }
  // straight down on the whole board, between the title on the left and the farms on the right
  // (a tablet: the whole board as its player sees it. between moves it stays where fingers
  // have put it, unless `whole`)
  function birdsEye(whole) {
    if (look.on) return;
    if (table.on) {
      if (bird && !whole) return;
      clearShow();
      const ms = table.rig.home({ edge: table.edge, base: table.turn ? TABLETOP.spin(table.edge) : 0, tilted: table.tilt }, performance.now(), !bird);
      if (bird) table.cam.moved(ms); else table.cam.cutBack();
      follow = null;
      bird = true;
      return;
    }
    const s = window.SHOTS.birdsEye({ aspect: camera.aspect, fov: camera.fov, board: N * T + 0.6, left: 0.14, right: 0.295 });
    // (a hair south of straight down, so north is always the top of the screen)
    aim(new THREE.Vector3(s.x, TILE_Y + s.height, s.z + 0.01), new THREE.Vector3(s.x, TILE_Y, s.z));
    bird = true;
  }
  function wide() { if (look.on) return; const x = table.on ? 0 : 3.2; aim(new THREE.Vector3(x, 25, 21), new THREE.Vector3(x, 0, 1.2)); }
  function followTruck(seat) {
    if (look.on || !trucks[seat]) return;
    if (follow !== seat) { const p = truckPose(seat); aim(p.pos, p.lookAt); follow = seat; }
    wake(2);
  }
  function truckPose(seat) {
    const t = trucks[seat];
    const p = t.obj.position;
    const out = outward(t.pos);
    // behind and above the truck, outside the board, looking in across it
    const pos = p.clone().add(out.clone().multiplyScalar(6.5)).add(new THREE.Vector3(0, 6.5, 0));
    const lookAt = p.clone().add(out.clone().multiplyScalar(-2.2));
    if (table.on && !table.tilt) { // from straight above: the truck a little beyond the middle, clear of the cards
      const [x, z] = table.cam.side(table.edge);
      lookAt.copy(p).add(new THREE.Vector3(x * 1.7, 0, z * 1.7));
    }
    return { pos, lookAt };
  }
  function plot(seat, close = false) {
    if (look.on) return;
    const f = farms[seat];
    if (!f) return;
    const c = f.group.position;
    const dist = close ? 4.2 : 6;
    aim(new THREE.Vector3(c.x * 0.6, dist * 1.05, c.z + dist), c.clone().add(new THREE.Vector3(0, 0.2, 0)));
  }
  // the fields being worked: as close as they fit, clear of the farms' list on the right and of the
  // card at the bottom
  // (alone: no card is coming, so it can sit in the middle)
  function fieldShot(b, alone) {
    const t = Math.tan((camera.fov * Math.PI) / 360), wide = b.x1 - b.x0 + 0.7, deep = b.z1 - b.z0 + 0.6, across = table.on ? 0.8 : 0.62;
    const far = Math.max(3.1, wide / (2 * t * camera.aspect * across), (deep * 0.8 + 0.4) / (2 * t * (alone ? 0.74 : 0.62))) + deep * 0.28;
    const x = (b.x0 + b.x1) / 2 + (table.on ? 0 : far * t * camera.aspect * 0.27), z = (b.z0 + b.z1) / 2 + far * t * (alone ? 0.08 : 0.36);
    aim(new THREE.Vector3(x, LEVEL + far * 0.74, z + far * 0.67), new THREE.Vector3(x, LEVEL, z));
  }
  // ---- a tablet lying flat (js/tabletop.js) ----------------------------------------------------
  // Between moves Settlers' camera has the board: a finger turns it, two slide and zoom it, a
  // double tap goes between leaning toward the player and straight down. Every other shot is
  // the TV's, turned round to the player whose turn it is.
  //   turn: the board's front side goes round to each player. tilt: the view leans toward them;
  //   without it everything is filmed from straight above.
  const table = { on: false, edge: 0, turn: true, tilt: true, margin: 90, cam: null, rig: null };
  const hooks = [];
  function setTable(o) {
    const was = table.on;
    Object.assign(table, o);
    if (table.on && !table.cam) {
      table.rig = RIG.createRig({
        whole: (s) => TABLETOP.whole({ w: s.w, h: s.h, half: Math.tan(RIG.FOV * Math.PI / 360), board: N * T + 0.6, margin: table.margin, tilt: s.tilted ? s.tilt : 0, edge: s.edge, spin: s.base }),
        near: () => 6, pan: HALF, clear: 3,
      });
      const flip = table.rig.flip;
      table.rig.flip = (now) => { const ms = flip(now); table.tilt = table.rig.state.tilted; if (table.onTilt) table.onTilt(table.tilt); return ms; };
      table.cam = createCamera({ canvas, camera, wake, onFrame: (fn) => hooks.push(fn) }, { faceAngle() {} }, { onTap() {}, rig: table.rig });
      addEventListener('resize', () => { if (table.on && bird) { bird = false; birdsEye(true); } });
    }
    if (!table.cam) return;
    if (table.on !== was) {
      camera.fov = table.on ? RIG.FOV : 40;
      camera.updateProjectionMatrix();
      if (look.on) lookAround(false);
      table.cam.hold();
      if (table.on) table.cam.setTurns(table.turn);
      if (bird || !table.on) { bird = false; birdsEye(true); }
      return;
    }
    if (!table.on) return;
    table.cam.setTurns(table.turn);
    if (bird) birdsEye(true);
  }
  // whose turn it is, by the screen edge they sit at
  function face(edge) {
    if (edge === table.edge) return;
    table.edge = edge;
    if (table.on && bird) birdsEye(true);
  }
  // a shot for the player at an edge: straight down without the tilt, and from a little
  // further back at the short sides, where the picture is taller than it is wide
  function film(pos, lookAt) {
    const far = pos.distanceTo(lookAt);
    if (!table.tilt) pos.copy(lookAt).setY(lookAt.y + far);
    else if (table.edge % 2) pos.sub(lookAt).multiplyScalar(1.2).add(lookAt);
  }

  function lookAround(on) {
    look.on = on;
    if (on) {
      // start from where the camera is now
      const v = cam.pos.clone();
      look.dist = Math.max(10, Math.min(40, v.length()));
      look.yaw = bird ? 0 : Math.atan2(v.x, v.z);
      look.pitch = Math.max(0.35, Math.min(1.3, Math.asin(Math.min(1, v.y / look.dist))));
    }
    follow = null;
    bird = false;
    wake(1);
  }
  function lookMove(dx, dy, zoom) {
    if (!look.on) return;
    look.yaw -= dx * 0.006;
    look.pitch = Math.max(0.35, Math.min(1.3, look.pitch + dy * 0.004));
    if (zoom) look.dist = Math.max(8, Math.min(40, look.dist / zoom));
    wake(1.5);
  }

  // ---- the frame loop ------------------------------------------------------------------------
  const clock0 = performance.now();
  const now = () => (performance.now() - clock0) / 1000;
  let awakeUntil = 0, tick = 0, last = now();
  function wake(s = 1) { awakeUntil = Math.max(awakeUntil, now() + s); }

  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (bird && !table.on) birdsEye();
    wake(0.5);
  }
  addEventListener('resize', resize);
  resize();
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  // A screen that can't keep up gets a little less to draw, one step at a time: first a softer
  // picture, then no trees and barns in the distance, then no shadows. (?fine keeps it all.)
  const STEPS = [
    () => { renderer.setPixelRatio(1); resize(); },
    () => { country.away.visible = false; renderer.setPixelRatio(0.8); resize(); },
    () => { sun.castShadow = false; },
  ];
  let slow = 0, seen = 0, was = false;
  function ease(took, counts) {
    if (!STEPS.length || !counts || took > 0.5 || /[?&]fine\b/.test(location.search)) return;
    slow += took;
    if (++seen < 90) return;
    if (slow / seen > 1 / 27) STEPS.shift()();
    slow = seen = 0;
  }

  function frame() {
    requestAnimationFrame(frame);
    const t = now();
    const awake = t < awakeUntil;
    tick++;
    if (!awake && tick % 2) return; // idle: half rate keeps a TV box or tablet cool
    const raw = t - last, dt = Math.min(0.1, raw);
    last = t;

    // the breeze, the sails, the river's ducks, and cattle grazing about
    breeze.value = t;
    valley.tick(t); country.tick(t); herd.tick(t); valley.grazing.tick(t);
    for (const f of farms) f.tick(t);
    // trucks driving round the road
    for (const tk of trucks) {
      const d = tk.drive;
      if (!d) continue;
      const u = Math.min(1, (t - d.t0) / d.dur);
      const e = d.ease === 'in' ? u * u : d.ease === 'out' ? 1 - (1 - u) * (1 - u) : d.ease === 'both' ? u * u * (3 - 2 * u) : u;
      const s = e * d.total;
      let k = 1;
      while (k < d.lens.length - 1 && d.lens[k] < s) k++;
      const a = d.pts[k - 1], b = d.pts[k];
      const f = Math.max(0, Math.min(1, (s - d.lens[k - 1]) / Math.max(1e-6, d.lens[k] - d.lens[k - 1])));
      tk.obj.position.lerpVectors(a, b, f);
      // a little rumble from the road while it's moving
      const moving = u < 1 && d.ease !== 'out' ? 1 : 1 - u;
      tk.obj.position.y = TILE_Y + Math.abs(Math.sin(t * 38)) * 0.018 * moving;
      // turn smoothly toward the way it's going (it swings round the corners)
      let want = b.distanceToSquared(a) > 1e-6 && u < 1 ? Math.atan2(-(b.z - a.z), b.x - a.x) : d.yaw;
      let dy = want - tk.obj.rotation.y;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      tk.obj.rotation.y += dy * (1 - Math.exp(-dt * 9));
      tk.obj.rotation.x = Math.max(-0.12, Math.min(0.12, -dy * 0.25)); // leans into the turn
      if (u >= 1 && Math.abs(dy) < 0.01) { tk.drive = null; tk.obj.rotation.x = 0; tk.obj.rotation.y = d.yaw; }
      else if (u >= 1) wake(0.2);
    }
    // pops
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i];
      const u = Math.min(1, (t - p.t0) / 0.6);
      const b = u - 1;
      p.o.scale.setScalar(Math.max(0.01, 1 + 2.7 * b * b * b + 1.7 * b * b)); // overshoots, then settles
      if (u >= 1) { p.o.scale.setScalar(1); pops.splice(i, 1); }
    }
    // the dice
    if (diePaths) {
      const el = t - dieStart;
      diePaths.forEach((path, i) => {
        const k = path.keys, die = dice[i];
        let j = 0;
        while (j < k.length - 2 && k[j + 1].t < el) j++;
        const a = k[j], b = k[j + 1];
        const f = Math.max(0, Math.min(1, (el - a.t) / (b.t - a.t)));
        die.position.set(dieCenter.x + (a.pos[0] + (b.pos[0] - a.pos[0]) * f) * DK, 0.32 + (a.pos[1] + (b.pos[1] - a.pos[1]) * f) * DK - 0.4 * DK + DIE / 2, dieCenter.z + (a.pos[2] + (b.pos[2] - a.pos[2]) * f) * DK);
        die.quaternion.set(...a.quat).slerp(new THREE.Quaternion(...b.quat), f);
      });
      if (el >= DP.DUR) diePaths = null;
    }
    if (show) {
      const age = (t - show.t0) * show.rate, { s } = show;
      s.tick(age);
      if (!show.paid && show.amount && age >= s.money) { show.paid = true; money.pour(s.spot[0], LEVEL + 0.012, s.spot[1], show.amount, t, { rate: show.rate, size: s.size, hear: () => show && show.hear('coins') }); }
      if (age < s.long + 0.2) wake(0.3);
    }
    bits.tick(t); money.tick(t);
    // particles
    for (let i = parts.length - 1; i >= 0; i--) {
      const m = parts[i];
      const u = m.userData;
      if (t < u.t0) continue;
      m.visible = true;
      u.v.y -= u.g * dt;
      m.position.addScaledVector(u.v, dt);
      m.rotation.x += u.spin.x * dt; m.rotation.y += u.spin.y * dt;
      if (u.floor !== undefined && m.position.y < u.floor) { m.position.y = u.floor; u.v.set(0, 0, 0); }
      if (t - u.t0 > u.life) { scene.remove(m); if (m.geometry !== pgeo) m.geometry.dispose(); parts.splice(i, 1); }
    }
    // the camera
    if (look.on) {
      cam.tPos.set(Math.sin(look.yaw) * Math.cos(look.pitch) * look.dist, Math.sin(look.pitch) * look.dist, Math.cos(look.yaw) * Math.cos(look.pitch) * look.dist);
      cam.tLook.set(0, 0, 0);
      cam.speed = 6;
    } else if (follow !== null && trucks[follow]) {
      const p = truckPose(follow);
      if (table.on) film(p.pos, p.lookAt);
      cam.tPos.copy(p.pos);
      cam.tLook.copy(p.lookAt);
      cam.speed = 3.2;
    }
    if (table.on) for (const fn of hooks) fn(t, dt);
    if (!table.on || !bird) {
      const k = 1 - Math.exp(-cam.speed * dt);
      cam.pos.lerp(cam.tPos, k);
      cam.look.lerp(cam.tLook, k);
      if (cam.pos.distanceToSquared(cam.tPos) > 0.0004) wake(0.3);
      camera.position.copy(cam.pos);
      camera.up.set(0, 1, 0);
      if (table.on && !table.tilt) camera.up.set(...RIG.place({ look: [0, 0, 0], spin: table.rig.state.base, dist: 1, tilt: [0, 0] }).up);
      camera.lookAt(cam.look);
      if (table.on && table.tilt) camera.rotateZ(TABLETOP.roll(table.edge));
    }
    ease(raw, awake && was);
    was = awake;
    // (shadows keep up at half the rate)
    if (tick % (awake ? 2 : 8) === 0) renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);

  // for screenshots and tests: show the camera's target straight away
  function settle() { if (table.on && bird) { bird = false; birdsEye(true); } cam.pos.copy(cam.tPos); cam.look.copy(cam.tLook); wake(0.5); }

  return { CLEAR_MS: CLEARED * 1000, setTable, face, table, camera, setPlayers, setFarm, setRidges, setCleared, clearRidge, ridge, setPos, drive, roll, hideDie, harvest, sow, season, coins, fireworks, weather, wide, birdsEye, followTruck, plot, lookAround, lookMove, settle, wake, squarePos, renderer };
}

window.FARM3D_CREATE = createFarm3D;
window.dispatchEvent(new Event('farm3d-ready'));
