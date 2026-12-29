// Game of Farms — what the crops look like in each week of a farmer's year, and the way a
// machine drives over a field. Only numbers here (no drawing), so a test can check it.
//   Wheat and corn: stubble all winter, sown as the farmer's truck passes the Spring Planting
//   corner, then growing week by week until they're harvested. Hay is grass that's cut and
//   baled, and grows back. The orchard blossoms, then has cherries, then apples.
export const SPRING = 13;        // the Spring Planting corner
const up = (a, b, v) => Math.min(1, Math.max(0, (v - a) / (b - a)));
const soft = (a, b, v) => { const t = up(a, b, v); return t * t * (3 - 2 * t); };

// crop: how high it stands (0 to 1), ripe: how far its color has turned, young: seedlings, stub:
// stubble, till: fresh dark earth, bales: baled hay lying about, fruit: how much is on the trees
const BARE = { crop: 0, ripe: 0, young: 0, stub: 0, till: 0, bales: 0, fruit: 0, on: '' };

// weeks: how long it takes to stand full height. dry: the week it's all dried out by (corn)
function grain(pos, cut, weeks, dry) {
  if (pos < SPRING || cut) return { ...BARE, stub: 1, ripe: 1 };
  const g = up(SPRING, SPRING + weeks, pos);
  return { ...BARE, till: 1, young: g < 0.3 ? 0.75 + g * 1.5 : 1.2 * (1 - up(0.3, 0.5, g)), crop: soft(0.12, 0.85, g), ripe: dry ? up(SPRING + weeks, dry, pos) : soft(0.5, 1, g) };
}
function hay(pos, done, S) {
  let last = -1;
  S.forEach((s, i) => { if (s.crop === 'hay' && done[i]) last = i; });
  if (last < 0) return { ...BARE, crop: 0.36 + 0.64 * up(SPRING - 1, S.find((s) => s.crop === 'hay').from - 1, pos), ripe: up(SPRING - 2, SPRING + 3, pos) };
  // (a truck past New Year still has last year's harvests until the year is counted)
  const since = Math.max(0, (pos < S[last].from ? pos + 52 : pos) - S[last].to), again = S.some((s, i) => i > last && s.crop === 'hay');
  return { ...BARE, crop: 0.13 + (again ? 0.87 : 0.23) * up(0, 3, since), ripe: 1, stub: 1 - up(1, 3, since), bales: 1 - up(0, 2, since) };
}
function orchard(pos, done, S) {
  const [cherry, apple] = S.map((s, i) => i).filter((i) => S[i].crop === 'orchard');
  if (pos < SPRING) return BARE;
  if (pos < S[cherry].from - 4) return { ...BARE, fruit: 1, on: 'bloom' };
  if (pos <= S[cherry].to) return done[cherry] ? BARE : { ...BARE, fruit: 0.5 + 0.5 * up(S[cherry].from - 4, S[cherry].from, pos), on: 'cherry', ripe: up(S[cherry].from - 4, S[cherry].from, pos) };
  if (done[apple]) return BARE;
  return { ...BARE, fruit: 0.5 + 0.5 * up(S[cherry].to, S[apple].from - 6, pos), on: 'apple', ripe: up(S[apple].from - 14, S[apple].from - 2, pos) };
}
// pos: the square the farmer's truck is on. done: the harvest seasons they've had this year
// ({ season: true }). S: cards.js SEASONS
export function looks({ pos, done }, S) {
  const had = (crop) => S.some((s, i) => s.crop === crop && done[i]);
  return { wheat: grain(pos, had('wheat'), 15), corn: grain(pos, had('corn'), 20, 46), hay: hay(pos, done, S), orchard: orchard(pos, done, S) };
}
// partway from one look to another
export function between(a, b, u) {
  if (u <= 0) return a;
  if (u >= 1) return b;
  const o = { on: a.fruit > 0 ? a.on : b.on };
  for (const k of ['crop', 'ripe', 'young', 'stub', 'till', 'bales', 'fruit']) o[k] = a[k] + (b[k] - a[k]) * u;
  return o;
}

// ---- driving up and down a field -----------------------------------------------------------------
// Lanes along x from the near side (south) to the far side, turning round at each end; the last
// one always heads west (so a combine's spout is on the near side when it stops).
//   box: { x0, x1, z0, z1 }. wide: how wide a strip the machine works. reach: how far it goes
//   short of the ends, at its nose
export function lanes(box, wide, reach = 0) {
  const deep = box.z1 - box.z0, n = Math.max(2, Math.ceil(deep / wide - 0.15)), gap = deep / n;
  const west = box.x0 + reach, east = Math.max(west + 0.1, box.x1 - reach), pts = [], rows = [];
  let s = 0;
  const go = (x, z) => { const p = pts[pts.length - 1]; if (p) s += Math.hypot(x - p.x, z - p.z); pts.push({ x, z, s }); };
  for (let k = 0; k < n; k++) {
    const z = box.z1 - gap * (k + 0.5), d = (n - k) % 2 ? -1 : 1, [a, b] = d > 0 ? [west, east] : [east, west];
    go(a, z);
    const from = s;
    go(b, z);
    rows.push({ z, d, from, to: s, a, b });
    if (k < n - 1) for (let q = 1; q < 8; q++) { const t = (q / 8) * Math.PI; go(b + d * Math.sin(t) * gap / 2, z - gap / 2 + Math.cos(t) * gap / 2); }
  }
  // where it is after driving `d`; before the start and past the end it's on the same straight line
  function at(d) {
    if (d <= 0) return { x: rows[0].a + rows[0].d * d, z: rows[0].z };
    if (d >= s) return { x: rows[n - 1].b + rows[n - 1].d * (d - s), z: rows[n - 1].z };
    let k = 1;
    while (pts[k].s < d) k++;
    const p = pts[k - 1], q = pts[k], u = (d - p.s) / (q.s - p.s || 1);
    return { x: p.x + (q.x - p.x) * u, z: p.z + (q.z - p.z) * u };
  }
  const facing = (d) => { const p = at(d - 0.06), q = at(d + 0.06); return Math.atan2(-(q.z - p.z), q.x - p.x); };
  const row = (z) => rows[Math.min(n - 1, Math.max(0, Math.floor((box.z1 - z) / gap)))];
  // how far it has driven when the part `ahead` of it (behind, if less than 0) gets to x, z
  function when(x, z, ahead) {
    const r = row(z);
    return Math.min(r.to + Math.max(0, -ahead), Math.max(r.from, r.from + (x - r.a) * r.d - ahead));
  }
  return { n, gap, rows, long: s, at, facing, row, when };
}
// pulling away and pulling up: the share of the way it's gone, after a share of the time; and back
const R = 0.1;
export const gone = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : (u < R ? (u * u) / (2 * R) : u > 1 - R ? 1 - R - ((1 - u) ** 2) / (2 * R) : u - R / 2) / (1 - R));
export const spent = (e) => { let a = 0, b = 1; for (let k = 0; k < 22; k++) { const m = (a + b) / 2; if (gone(m) < e) a = m; else b = m; } return b; };
