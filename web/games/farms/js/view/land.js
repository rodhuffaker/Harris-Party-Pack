// Game of Farms — the lie of the land in the middle of the board. Laid out like a classic farm
// board: six farm parcels between a winding river and two dirt roads, wooded grazing ridges down
// the west side and along the north and south, and the game's sign in the south-east corner.
// Only numbers here (no drawing), so a test can check it. Map units: u across (0 west, 1
// east), v down (0 north, 1 south).
export const T = 1.4;            // a board square, in world units
export const N = 14;             // squares along a side (14 x 4 - 4 = 52)
export const HALF = (N * T) / 2;
export const IN = (N - 2) * T;   // the valley inside the ring
export const LEVEL = 0.27;       // how high the valley's flat ground lies

export const at = (u, v) => [-IN / 2 + u * IN, -IN / 2 + v * IN];

// pump: where the farm's wind pump stands, clear of its fields
export const PARCELS = [
  { name: 'west', poly: [[0.17, 0.13], [0.41, 0.13], [0.41, 0.555], [0.17, 0.555]], yard: { u: 0.29, v: 0.345, w: 0.22, d: 0.39 }, pump: [0.358, 0.168] },
  { name: 'southwest', poly: [[0.17, 0.595], [0.53, 0.595], [0.6, 0.86], [0.17, 0.86]], yard: { u: 0.365, v: 0.73, w: 0.33, d: 0.24 }, pump: [0.556, 0.8] },
  { name: 'southeast', poly: [[0.63, 0.595], [0.97, 0.595], [0.97, 0.74], [0.85, 0.86], [0.66, 0.86]], yard: { u: 0.79, v: 0.69, w: 0.28, d: 0.16 }, pump: [0.7, 0.815] },
  { name: 'east', poly: [[0.6, 0.13], [0.66, 0.13], [0.79, 0.305], [0.97, 0.305], [0.97, 0.555], [0.75, 0.555]], yard: { u: 0.845, v: 0.43, w: 0.21, d: 0.2 }, pump: [0.705, 0.285] },
  { name: 'northeast', poly: [[0.7, 0.13], [0.97, 0.13], [0.97, 0.265], [0.8, 0.265]], yard: { u: 0.865, v: 0.197, w: 0.18, d: 0.12 }, pump: [0.752, 0.163] },
  { name: 'middle', poly: [[0.44, 0.13], [0.5, 0.13], [0.7, 0.555], [0.44, 0.555]], yard: { u: 0.535, v: 0.41, w: 0.15, d: 0.24 }, pump: [0.47, 0.2] },
];
export const PARCEL_ORDER = [0, 1, 2, 3, 5, 4];   // seat -> parcel: the roomiest first
export const RIVER = [[0.5, -0.02], [0.53, 0.1], [0.58, 0.22], [0.66, 0.36], [0.73, 0.5], [0.8, 0.575], [0.9, 0.57], [1.02, 0.55]];
export const CANAL = [[0.73, 0.52], [0.62, 0.6], [0.6, 0.72], [0.63, 0.86], [0.66, 1.02]];
export const RIVER_W = 0.42, CANAL_W = 0.26;
export const ROADS = [
  [[0.14, 0.575], [1.0, 0.575]],     // across the valley
  [[0.425, 0.12], [0.425, 0.575]],   // north from the crossroads
  [[0.77, 0.285], [1.0, 0.285]],     // out to the east road
];
export const TIMBER = [[0, 0], [0.22, 0], [0.22, 0.1], [0.15, 0.12], [0.15, 0.92], [0, 0.92]];
// where each ridge's renter puts up a flag and grazes cattle: [u, v] spots, the first for the flag
export const RIDGE_SPOTS = [
  [[0.2, 0.03], [0.06, 0.04], [0.1, 0.02], [0.17, 0.07], [0.04, 0.08]],
  [[0.36, 0.03], [0.45, 0.04], [0.55, 0.025], [0.72, 0.035], [0.83, 0.03], [0.92, 0.04], [0.465, 0.085], [0.77, 0.085]],
  [[0.03, 0.3], [0.03, 0.42], [0.12, 0.6], [0.04, 0.7], [0.11, 0.78], [0.03, 0.85], [0.12, 0.36], [0.05, 0.57]],
  [[0.2, 0.965], [0.26, 0.97], [0.34, 0.905], [0.4, 0.975], [0.55, 0.9], [0.6, 0.97], [0.68, 0.91], [0.72, 0.97], [0.3, 0.92], [0.5, 0.97]],
];
// the land each ridge covers, in the same order: forest until somebody first rents it, pasture after
export const RIDGE_LAND = [
  [[0, 0], [0.22, 0], [0.22, 0.1], [0.15, 0.12], [0.15, 0.17], [0, 0.17]],
  [[0.22, 0], [1, 0], [1, 0.115], [0.22, 0.115]],
  [[0, 0.17], [0.15, 0.17], [0.15, 0.92], [0, 0.92]],
  [[0, 0.92], [0.15, 0.92], [0.15, 0.88], [1, 0.88], [1, 1], [0, 1]],
];
export const ridgeAt = (u, v) => RIDGE_LAND.findIndex((p) => inside(p, u, v));
// the four in order: The Burrows, Rickety Ridge, Knobby Downs, South Slope (rules.js RIDGES)
export const BURROWS = [[0.083, 0.068], [0.137, 0.036], [0.032, 0.128], [0.112, 0.118], [0.188, 0.085]];   // rabbit holes, each in its own mound
export const KNOBS = [[0.04, 0.215], [0.11, 0.265], [0.045, 0.345], [0.105, 0.42], [0.035, 0.49], [0.1, 0.545], [0.045, 0.635], [0.11, 0.7], [0.04, 0.775], [0.105, 0.84]];
export const MILLS = [[0.285, 0.06], [0.79, 0.93]];   // the two windmills up on the ridges

// ---- lines and distances --------------------------------------------------------------------
// a smooth line through map points, as evenly spaced world points [x, z]
export function line(points, n = 90) {
  const p = points.map(([u, v]) => at(u, v)), out = [];
  const get = (i) => p[Math.max(0, Math.min(p.length - 1, i))];
  const fine = [];
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, d] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
    for (let k = 0; k < 40; k++) {
      const t = k / 40;
      fine.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t)));
    }
  }
  fine.push(p[p.length - 1]);
  const lens = [0];
  for (let i = 1; i < fine.length; i++) lens.push(lens[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
  for (let k = 0, i = 1; k <= n; k++) {
    const s = (k / n) * lens[lens.length - 1];
    while (i < lens.length - 1 && lens[i] < s) i++;
    const t = (s - lens[i - 1]) / Math.max(1e-9, lens[i] - lens[i - 1]);
    out.push([fine[i - 1][0] + (fine[i][0] - fine[i - 1][0]) * t, fine[i - 1][1] + (fine[i][1] - fine[i - 1][1]) * t]);
  }
  return out;
}
export const river = line(RIVER), canal = line(CANAL);
function fromLine(pts, x, z) {
  let best = 1e9;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], dx = pts[i][0] - ax, dz = pts[i][1] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, (ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2);
  }
  return Math.sqrt(best);
}
// how far a spot is from the water's edge (less than 0 is in the water)
export const fromWater = (x, z) => Math.min(fromLine(river, x, z) - RIVER_W / 2, fromLine(canal, x, z) - CANAL_W / 2);
export const fromRoad = (x, z) => Math.min(...ROADS.map((r) => fromLine(r.map(([u, v]) => at(u, v)), x, z))) - 0.13;

export function inside(poly, u, v) {
  let odd = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = poly[i], [c, d] = poly[j];
    if ((b > v) !== (d > v) && u < ((c - a) * (v - b)) / (d - b) + a) odd = !odd;
  }
  return odd;
}
export const fromEdge = (poly, x, z) => fromLine([...poly, poly[0]].map(([u, v]) => at(u, v)), x, z);
// a polygon pulled in toward its middle
export function shrink(poly, by) {
  const cu = poly.reduce((a, p) => a + p[0], 0) / poly.length, cv = poly.reduce((a, p) => a + p[1], 0) / poly.length;
  return poly.map(([u, v]) => { const du = u - cu, dv = v - cv, l = Math.hypot(du, dv) || 1; return [u - (du / l) * by * 1.4, v - (dv / l) * by * 1.4]; });
}

// where a road meets the water, for a bridge: the middle of the stream, in world units
export function crossing(water, v, near) {
  const [nx, z] = at(near, v);
  let best = null, least = 1e9;
  for (const [x, wz] of water) { const d = Math.abs(wz - z) * 4 + Math.abs(x - nx) * 0.3; if (d < least) { least = d; best = x; } }
  return [best, z];
}

// ---- how high the ground is ---------------------------------------------------------------------
const soft = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const HILLS = [];
{
  let s = 11;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  // Rickety Ridge: a ragged line of peaks and dips
  for (let k = 0; k < 13; k++) {
    const [x, z] = at(0.255 + ((k + 0.5) / 13) * 0.725, 0.0575 + (rnd() - 0.5) * 0.03);
    HILLS.push({ x, z, w: 0.4 + rnd() * 0.45, d: 0.4 + rnd() * 0.2, h: k % 2 ? 0.55 + rnd() * 0.2 : 0.22 + rnd() * 0.16 });
  }
  // Knobby Downs: round green knobs, one after another; The Burrows: little mounds
  for (const [u, v] of KNOBS) { const [x, z] = at(u, v), w = 0.52 + rnd() * 0.1; HILLS.push({ x, z, w, d: w, h: 0.52 + rnd() * 0.16 }); }
  for (const [u, v] of BURROWS) { const [x, z] = at(u, v); HILLS.push({ x, z, w: 0.3, d: 0.3, h: 0.24 }); }
}
export function height(x, z) {
  const wet = fromWater(x, z);
  let h = 0;
  for (const k of HILLS) {
    const q = ((x - k.x) / k.w) ** 2 + ((z - k.z) / k.d) ** 2;
    if (q > 5) continue;
    const up = k.h * Math.exp(-q * 1.15);
    h = Math.max(h, up) + Math.min(h, up) * 0.35;
  }
  if (h > 0.004) h *= 1 + 0.13 * Math.sin(x * 5.1 + Math.sin(z * 4.3) * 1.4) + 0.09 * Math.sin(z * 9.7 + x * 3.1);
  // the forest floor is bumpy
  const u = x / IN + 0.5, v = z / IN + 0.5;
  if (u < 0.17) h += (0.05 + 0.05 * Math.sin(x * 2.9 + 1) * Math.sin(z * 2.3)) * soft(0.165, 0.13, u) * soft(0.95, 0.9, v);
  // South Slope: one long hillside, from its crest by the farms down to the road
  h += 0.62 * soft(1, 0.905, v) * soft(0.866, 0.9, v) * soft(0.08, 0.2, u) * soft(0.825, 0.755, u);
  const edge = IN / 2 - Math.max(Math.abs(x), Math.abs(z));
  h *= soft(0, 0.3, edge) * soft(0.08, 0.6, wet);
  // the banks go down to the water
  return LEVEL + h - 0.13 * soft(0.07, -0.09, wet);
}
export const WATER_Y = LEVEL - 0.05;
