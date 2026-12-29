// Speedy Bois — the picture: scenery behind, the track in ready-drawn squares, items, runners,
// the closing frame. Canvas 2D; everything about the race comes from world.js.
(function () {
  'use strict';
  const { T, C, RAMP } = SB, INK = LOOK.INK;
  const THEMES = {
    yard: { sky: ['#5fc9ee', '#c9f0e4'], ground: '#8a5a3b', deep: '#5f3c2c', top: '#5cc04a', topDark: '#36903a', ledge: '#d8a15e', cave: '#4a3330', cave2: '#5b4038', hook: '#ffe14d', gate: '#ff5a4e' },
    snack: { sky: ['#ffd9a0', '#ffb3a7'], ground: '#b4506e', deep: '#7b3355', top: '#ffe9c9', topDark: '#f0b98a', ledge: '#ffd23c', cave: '#ffc79a', cave2: '#ffb68c', hook: '#46e0d0', gate: '#4a45d6' },
    moon: { sky: ['#1a1440', '#4b2f7a'], ground: '#7d86a8', deep: '#515878', top: '#c8cfe6', topDark: '#969fc0', ledge: '#ff9a3c', cave: '#2a2f52', cave2: '#343a63', hook: '#6dff9e', gate: '#ff4f8b' },
  };
  const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const CH = 8; // tiles per ready-drawn square

  class Renderer {
    constructor(canvas) {
      this.cv = canvas; this.g = canvas.getContext('2d', { alpha: false });
      this.chunks = new Map(); this.bits = []; this.shake = 0; this.seen = new Map(); this.flash = 0; this.pops = [];
      this.zoom = 1;
    }
    size() {
      const w = Math.min(1920, Math.round(innerWidth * Math.min(devicePixelRatio || 1, 2))), h = Math.round(w * innerHeight / innerWidth);
      if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; this.chunks.clear(); this.sky = null; }
      this.px = Math.ceil(w / C.VIEW * 2) / 2;
    }
    use(track) { if (this.track === track) return; this.track = track; this.th = THEMES[track.theme]; this.chunks.clear(); this.sky = null; this.bits.length = 0; }

    // ---- scenery ---------------------------------------------------------------------------------
    makeSky() {
      const { width: W, height: H } = this.cv, th = this.th, kind = this.track.theme;
      const layer = (h, f) => { const c = document.createElement('canvas'); c.width = W; c.height = h; const g = c.getContext('2d'); g.lineJoin = 'round'; g.lineCap = 'round'; f(g, W, h); return c; };
      const u = H / 100;
      const sky = layer(H, (g) => {
        const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, th.sky[0]); q.addColorStop(1, th.sky[1]); g.fillStyle = q; g.fillRect(0, 0, W, H);
        if (kind === 'yard') {
          g.fillStyle = '#fff6b8'; g.beginPath(); g.arc(W * 0.78, 18 * u, 8 * u, 0, 7); g.fill();
          g.fillStyle = '#ffffff30'; g.beginPath(); g.arc(W * 0.78, 18 * u, 13 * u, 0, 7); g.fill();
          g.fillStyle = '#ffffffc0'; for (const [x, y, s] of [[0.12, 16, 1], [0.42, 27, 0.7], [0.62, 12, 0.8], [0.95, 32, 0.9]]) for (const [a, b, r] of [[-9, 1, 4], [-3, -2, 6], [4, -1, 5], [10, 1, 3.500]]) { g.beginPath(); g.arc(W * x + a * u * s, (y + b * s) * u, r * u * s, 0, 7); g.fill(); }
        } else if (kind === 'moon') {
          for (let i = 0; i < 170; i++) { g.fillStyle = `rgba(255,255,255,${0.25 + hash(i, 3) * 0.7})`; const r = (0.12 + hash(i, 9) * 0.28) * u; g.beginPath(); g.arc(hash(i, 1) * W, hash(i, 2) * H, r, 0, 7); g.fill(); }
          g.fillStyle = '#3aa6ff'; g.beginPath(); g.arc(W * 0.72, 26 * u, 13 * u, 0, 7); g.fill();
          g.save(); g.clip(); g.fillStyle = '#58d07a'; for (const [x, y, a, b] of [[-5, -4, 6, 4], [5, 4, 5, 6], [-7, 8, 4, 3], [7, -8, 4, 2]]) { g.beginPath(); g.ellipse(W * 0.72 + x * u, (26 + y) * u, a * u, b * u, 0.5, 0, 7); g.fill(); } g.fillStyle = '#0d0a2a66'; g.beginPath(); g.arc(W * 0.72 + 6 * u, 31 * u, 15 * u, 0, 7); g.rect(W * 0.72 + 30 * u, 0, -60 * u, 60 * u); g.fill('evenodd'); g.restore();
        } else {
          g.strokeStyle = '#fff3'; g.lineWidth = 3 * u; for (let i = -4; i < 14; i++) { g.beginPath(); g.moveTo(i * W / 9, H); g.lineTo(i * W / 9 + H * 0.8, 0); g.stroke(); }
        }
      });
      // two strips that repeat sideways and slide slower than the track
      const far = layer(Math.round(60 * u), (g, w, h) => {
        if (kind === 'yard') { g.fillStyle = '#8fd8a8'; for (let i = 0; i < 9; i++) { const x = (i + 0.5) * w / 9; g.beginPath(); g.ellipse(x, h, w / 13, (24 + hash(i, 5) * 22) * u, 0, 0, 7); g.fill(); } }
        else if (kind === 'moon') { g.fillStyle = '#3b2b68'; g.beginPath(); g.moveTo(0, h); const n = 12; for (let i = 0; i <= n; i++) g.lineTo(i * w / n, h - (12 + hash(i % n, 7) * 34) * u); g.lineTo(w, h); g.fill(); }
        else { g.fillStyle = '#ffc096'; for (let i = 0; i < 7; i++) { const x = i * w / 7, k = (22 + hash(i, 2) * 26) * u; g.fillRect(x + 2 * u, h - k, w / 7 - 9 * u, k); g.beginPath(); g.arc(x + (w / 7 - 5 * u) / 2, h - k, (w / 7 - 9 * u) / 2, Math.PI, 0); g.fill(); } }
      });
      const near = layer(Math.round(46 * u), (g, w, h) => {
        if (kind === 'yard') { const n = 24; for (let i = 0; i < n; i++) { const x = i * w / n, k = w / n - 1.2 * u; g.fillStyle = i % 2 ? '#fdf3dc' : '#f4e6c6'; g.beginPath(); g.moveTo(x, h); g.lineTo(x, 9 * u); g.lineTo(x + k / 2, 4 * u); g.lineTo(x + k, 9 * u); g.lineTo(x + k, h); g.fill(); } g.fillStyle = '#e2cfa6'; g.fillRect(0, 15 * u, w, 3 * u); g.fillRect(0, 32 * u, w, 3 * u); }
        else if (kind === 'moon') { g.fillStyle = '#54458c'; g.beginPath(); g.moveTo(0, h); const n = 40; for (let i = 0; i <= n; i++) g.lineTo(i * w / n, h - (17 + Math.sin(i / n * Math.PI * 4) * 6 + hash(i % n, 11) * 3) * u); g.lineTo(w, h); g.fill(); for (let i = 0; i < 3; i++) { const x = (0.2 + i * 0.32) * w; g.fillStyle = '#6a5aa8'; g.beginPath(); g.arc(x, h - 16 * u, 11 * u, Math.PI, 0); g.fill(); g.fillStyle = '#ffdf7a'; for (const d of [-6, 0, 6]) { g.beginPath(); g.arc(x + d * u, h - 19 * u, 1.3 * u, 0, 7); g.fill(); } } }
        else { g.strokeStyle = '#fbab93'; g.lineWidth = 6 * u; for (const y of [12, 30]) { g.beginPath(); g.moveTo(0, y * u); g.lineTo(w, y * u); g.stroke(); } g.fillStyle = '#f29a8b'; for (let i = 0; i < 9; i++) { const x = (i + 0.3) * w / 9; g.fillRect(x, 7 * u, 3 * u, 10 * u); g.fillRect(x + 4 * u, 12 * u, 5 * u, h); } }
      });
      this.sky = { sky, far, near };
    }
    backdrop(vx, vy) {
      if (!this.sky) this.makeSky();
      const { g, cv } = this, W = cv.width, H = cv.height, s = this.sky;
      g.drawImage(s.sky, 0, 0);
      const strip = (c, k, base) => { let x = -((vx * this.px * k) % W); if (x > 0) x -= W; const y = Math.round(H * base - vy * this.px * k * 0.55); for (; x < W; x += W) g.drawImage(c, Math.round(x), y); return y + c.height; };
      const th = this.track.h * this.px;
      strip(s.far, 0.18, 0.44); const b = strip(s.near, 0.36, 0.62 + 0.1 * (th > 0));
      if (b < H) { g.fillStyle = this.track.theme === 'yard' ? '#e9d8b0' : this.track.theme === 'moon' ? '#54458c' : '#fbab93'; g.fillRect(0, b, W, H - b); }
    }

    // is this patch of air indoors (dirt, base, factory) with a wall behind it?
    inside(x, y) { const t = this.track; if (t.theme === 'snack') return false; for (let j = y; j >= 0; j--) { const c = t.at(x, j); if (c === T.SOLID || c === T.HOOK) { if (y - j > 22) return false; return this.thick(x, j); } } return false; }
    thick(x, y) { let n = 0; for (let j = y; j >= y - 5; j--) if (this.track.at(x, j) === T.SOLID) n++; return n >= 4; }

    chunk(cx, cy) {
      const key = cx + ',' + cy;
      let c = this.chunks.get(key);
      if (c) { this.chunks.delete(key); this.chunks.set(key, c); return c; }
      const t = this.track, th = this.th, p = this.px, x0 = cx * CH, y0 = cy * CH;
      c = document.createElement('canvas'); c.width = c.height = Math.ceil(CH * p) + 1;
      const g = c.getContext('2d'); g.lineJoin = 'round'; g.lineCap = 'round';
      g.scale(p, p); g.translate(-x0, -y0);
      const solid = (x, y) => { const q = t.at(x, y); return q === T.SOLID || q === T.HOOK; };
      const hard = (x, y) => solid(x, y) || !!RAMP[t.at(x, y)];
      const each = (f, m = 0) => { for (let y = y0 - m; y < y0 + CH + m; y++) for (let x = x0 - m; x < x0 + CH + m; x++) f(x, y, t.at(x, y)); };
      // the wall behind, indoors
      each((x, y, q) => {
        if (q === T.SOLID || q === T.HOOK || y < 0 || !this.inside(x, y)) return;
        g.fillStyle = th.cave; g.fillRect(x, y, 1.02, 1.02);
        const r = hash(x, y);
        if (t.theme === 'yard') { if (r < 0.13) { g.fillStyle = th.cave2; g.beginPath(); g.ellipse(x + 0.5, y + 0.5, 0.32, 0.22, r * 20, 0, 7); g.fill(); } }
        else { g.fillStyle = th.cave2; g.fillRect(x + 0.06, y + 0.06, 0.88, 0.88); if (x % 7 === 0) { g.fillStyle = th.cave; g.fillRect(x + 0.35, y, 0.3, 1); } if (y % 6 === 2 && x % 7 === 3) { g.fillStyle = '#ffdf7a'; g.beginPath(); g.arc(x + 0.5, y + 0.5, 0.22, 0, 7); g.fill(); } }
      });
      // things standing about
      for (const d of t.decor) if (d.x > x0 - 4 && d.x < x0 + CH + 4 && d.y > y0 - 1 && d.y < y0 + CH + 7) { g.save(); g.translate(d.x, d.y); g.scale(d.s, d.s); PROPS[d.kind](g); g.restore(); }
      // solid ground, one shape with an outline round all of it
      const shape = (x, y, q) => { const r = RAMP[q]; if (r) { g.moveTo(x, y + 1); g.lineTo(x, y + 1 - r[0]); g.lineTo(x + 1, y + 1 - r[1]); g.lineTo(x + 1, y + 1); g.closePath(); } else if (q === T.SOLID || q === T.HOOK) g.rect(x, y, 1, 1); };
      g.beginPath(); each(shape, 1); g.strokeStyle = INK; g.lineWidth = 0.22; g.stroke(); g.fillStyle = th.ground; g.fill(); g.lineWidth = 0.02; g.strokeStyle = th.ground; g.stroke();
      const deeps = [];
      each((x, y, q) => {
        if (q !== T.SOLID && q !== T.HOOK) return;
        const r = hash(x, y), up = hard(x, y - 1), near = !up || !hard(x + 1, y) || !hard(x - 1, y) || !solid(x, y + 1);
        if (!near) { const deep = [1, 2, 3].every((k) => hard(x, y - k)) && solid(x, y + 1) && solid(x + 1, y) && solid(x - 1, y) && solid(x + 2, y) && solid(x - 2, y); if (deep) deeps.push([x, y]); }
        if (t.theme === 'yard') { if (r < 0.1) { g.fillStyle = '#b98a63'; g.strokeStyle = INK; g.lineWidth = 0.06; g.beginPath(); g.ellipse(x + 0.5, y + 0.55, 0.26, 0.19, r * 30, 0, 7); g.fill(); g.stroke(); } else if (r < 0.2) { g.fillStyle = th.deep; g.beginPath(); g.arc(x + r * 4, y + 0.5, 0.09, 0, 7); g.arc(x + 0.5, y + r * 3.5, 0.07, 0, 7); g.fill(); } }
        else if (t.theme === 'moon') { g.strokeStyle = '#0002'; g.lineWidth = 0.05; if ((x + y * 3) % 4 === 0) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 1); g.stroke(); } if (y % 2 === 0) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 1, y); g.stroke(); } if (r < 0.07) { g.fillStyle = th.deep; g.beginPath(); g.ellipse(x + 0.5, y + 0.5, 0.35, 0.22, 0, 0, 7); g.fill(); } }
        else { if (r < 0.3) { g.save(); g.translate(x + 0.5, y + 0.5); g.rotate(r * 60); g.fillStyle = ['#ffd23c', '#46e0d0', '#fff', '#ff8a2b'][Math.floor(r * 1000) % 4]; g.globalAlpha = 0.75; g.beginPath(); g.roundRect(-0.2, -0.055, 0.4, 0.11, 0.05); g.fill(); g.restore(); } }
      });
      g.globalAlpha = 0.5; g.fillStyle = th.deep; g.globalCompositeOperation = 'source-over'; g.beginPath(); for (const [x, y] of deeps) g.rect(x, y, 1, 1); g.fill(); g.globalAlpha = 1;
      // the top: grass, icing, moon dust
      const topline = () => { g.beginPath(); each((x, y, q) => { const r = RAMP[q]; if (r) { g.moveTo(x - 0.01, y + 1 - r[0]); g.lineTo(x + 1.01, y + 1 - r[1]); } else if ((q === T.SOLID || q === T.HOOK) && !hard(x, y - 1)) { g.moveTo(x, y); g.lineTo(x + 1, y); } }, 1); };
      g.save(); g.beginPath(); each(shape, 1); g.clip();
      g.lineCap = 'butt';
      topline(); g.strokeStyle = th.topDark; g.lineWidth = 0.95; g.stroke(); g.strokeStyle = th.top; g.lineWidth = 0.66; g.stroke();
      if (t.theme !== 'moon') each((x, y, q) => { if ((q !== T.SOLID && q !== T.HOOK) || hard(x, y - 1)) return; for (let i = 0; i < 3; i++) { const h = hash(x * 3 + i, y) * 0.32; g.fillStyle = th.top; g.beginPath(); if (t.theme === 'yard') { g.moveTo(x + i / 3, y + 0.3); g.lineTo(x + i / 3 + 0.17, y + 0.55 + h); g.lineTo(x + i / 3 + 0.34, y + 0.3); } else { g.roundRect(x + i / 3, y + 0.1, 0.34, 0.45 + h * 1.3, 0.17); } g.fill(); } });
      g.restore();
      // the edge again, over the grass
      g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 0.11; g.beginPath();
      each((x, y, q) => { const r = RAMP[q]; if (r) { g.moveTo(x, y + 1 - r[0]); g.lineTo(x + 1, y + 1 - r[1]); return; } if (q !== T.SOLID && q !== T.HOOK) return; if (!hard(x, y - 1)) { g.moveTo(x, y); g.lineTo(x + 1, y); } if (!hard(x, y + 1)) { g.moveTo(x, y + 1); g.lineTo(x + 1, y + 1); } if (!hard(x - 1, y)) { g.moveTo(x, y); g.lineTo(x, y + 1); } if (!hard(x + 1, y)) { g.moveTo(x + 1, y); g.lineTo(x + 1, y + 1); } }, 1);
      g.stroke();
      // ceilings the grapple holds on to: a bright rail with rings
      each((x, y, q) => {
        if (q !== T.HOOK) return;
        g.fillStyle = INK; g.fillRect(x - 0.02, y + 0.42, 1.04, 0.62); g.fillStyle = th.hook; g.fillRect(x - 0.01, y + 0.52, 1.02, 0.42);
        g.fillStyle = INK; g.globalAlpha = 0.85; g.beginPath(); g.moveTo(x + 0.2, y + 0.52); g.lineTo(x + 0.5, y + 0.52); g.lineTo(x + 0.3, y + 0.94); g.lineTo(x, y + 0.94); g.fill(); g.globalAlpha = 1;
      }, 1);
      each((x, y, q) => { if (q !== T.LEDGE) return; g.fillStyle = INK; const l = t.at(x - 1, y) !== T.LEDGE, r = t.at(x + 1, y) !== T.LEDGE; g.beginPath(); g.roundRect(x - 0.02, y - 0.05, 1.04, 0.5, [l ? 0.15 : 0, r ? 0.15 : 0, r ? 0.25 : 0, l ? 0.25 : 0]); g.fill(); g.fillStyle = th.ledge; g.fillRect(x + (l ? 0.08 : 0), y + 0.05, 1 - (l ? 0.08 : 0) - (r ? 0.08 : 0), 0.28); g.fillStyle = '#fff6'; g.fillRect(x + (l ? 0.12 : 0), y + 0.07, 1 - (l ? 0.12 : 0) - (r ? 0.12 : 0), 0.09); });
      for (const s of t.spikes) { for (let i = 0; i < s.w * 2; i++) { const x = s.x + i / 2; if (x < x0 - 1 || x > x0 + CH + 1) continue; g.beginPath(); g.moveTo(x + 0.02, s.y + 1.02); g.lineTo(x + 0.25, s.y + 0.22 + (i % 2) * 0.1); g.lineTo(x + 0.48, s.y + 1.02); g.closePath(); g.fillStyle = t.theme === 'yard' ? '#7a3f8f' : '#e8ecf7'; g.fill(); g.strokeStyle = INK; g.lineWidth = 0.09; g.stroke(); } }
      this.chunks.set(key, c);
      if (this.chunks.size > 70) this.chunks.delete(this.chunks.keys().next().value);
      return c;
    }

    // ---- one picture ------------------------------------------------------------------------------------
    // people: id -> { look, color, name }; o: { t, dt, count, dance }
    draw(w, people, o) {
      this.size(); this.use(w.track);
      const { g, cv, px } = this, W = cv.width, H = cv.height, t = o.t;
      w.aspect = W / H;
      let left = w.cam.vx - W / px / 2, top = w.cam.vy - H / px / 2;
      if (this.shake > 0) { this.shake = Math.max(0, this.shake - o.dt * 2.2); left += Math.sin(t * 71) * 0.28 * this.shake; top += Math.cos(t * 57) * 0.28 * this.shake; }
      left = SB.clamp(left, 0, Math.max(0, w.track.w - W / px)); top = SB.clamp(top, 0, Math.max(0, w.track.h - H / px));
      g.setTransform(1, 0, 0, 1, 0, 0);
      this.backdrop(left, top);
      for (let cy = Math.floor(top / CH); cy * CH < top + H / px; cy++) for (let cx = Math.floor(left / CH); cx * CH < left + W / px; cx++) if (cx >= 0 && cy >= 0) g.drawImage(this.chunk(cx, cy), Math.round((cx * CH - left) * px), Math.round((cy * CH - top) * px));
      g.setTransform(px, 0, 0, px, -left * px, -top * px);
      g.lineJoin = 'round'; g.lineCap = 'round';
      const on = (x, y, m = 3) => x > left - m && x < left + W / px + m && y > top - m && y < top + H / px + m;
      this.fixtures(w, t, on);
      for (const q of w.things) if (on(q.x, q.y, 14)) this.thing(q, w, t);
      this.particles(o.dt, true);
      for (const r of w.runners) {
        const p = people(r.id);
        if (!p) continue;
        this.runner(r, p, w, t, o);
      }
      this.particles(0, false);
      // the closing frame
      g.setTransform(1, 0, 0, 1, 0, 0);
      const f = w.frame();
      if (w.cam.f < 0.995) {
        const x = (f.x - left) * px, y = (f.y - top) * px, ww = f.w * px, hh = f.h * px, k = Math.sin(t * 9) * 0.5 + 0.5;
        g.fillStyle = 'rgba(29,21,48,.72)'; g.beginPath(); g.rect(0, 0, W, H); g.rect(x, y, ww, hh); g.fill('evenodd');
        g.lineWidth = px * 0.26; g.strokeStyle = INK; g.strokeRect(x, y, ww, hh); g.lineWidth = px * 0.15; g.strokeStyle = k > 0.5 ? '#ff4b3e' : '#ffd84d'; g.setLineDash([px * 0.7, px * 0.5]); g.lineDashOffset = -t * px * 1.5; g.strokeRect(x, y, ww, hh); g.setLineDash([]);
      }
      // someone just off the screen gets an arrow
      for (const r of w.runners) if (!r.out && r.off > 0) { const p = people(r.id); if (!p) continue; const x = SB.clamp((r.x - left) * px, px, W - px), y = SB.clamp((r.y - 0.8 - top) * px, px, H - px); g.fillStyle = p.color; g.strokeStyle = INK; g.lineWidth = px * 0.09; g.beginPath(); g.arc(x, y, px * 0.62, 0, 7); g.fill(); g.stroke(); g.save(); g.translate(x, y + px * 0.05); g.scale(px * 0.022, px * 0.022); LOOK.head(g, p.look, { t }); g.restore(); }
      if (this.flash > 0) { this.flash = Math.max(0, this.flash - o.dt * 3); g.fillStyle = `rgba(255,255,255,${this.flash * 0.5})`; g.fillRect(0, 0, W, H); }
    }

    fixtures(w, t, on) {
      const g = this.g, th = this.th, tr = w.track, ink = (lw = 0.1) => { g.strokeStyle = INK; g.lineWidth = lw; g.stroke(); };
      for (const b of tr.boosts) if (on(b.x, b.y)) {
        g.fillStyle = '#2b2350'; g.beginPath(); g.roundRect(b.x, b.y + 0.82, b.w, 0.26, 0.1); g.fill(); ink();
        for (let i = 0; i < b.w; i++) {
          const n = b.dir > 0 ? i : b.w - 1 - i, lit = Math.floor(t * 11) % b.w === n, x = b.x + 0.5 + i, y = b.y + 0.42, d = b.dir;
          g.beginPath(); g.moveTo(x - 0.36 * d, y - 0.36); g.lineTo(x + 0.02 * d, y - 0.36); g.lineTo(x + 0.42 * d, y); g.lineTo(x + 0.02 * d, y + 0.36); g.lineTo(x - 0.36 * d, y + 0.36); g.lineTo(x + 0.04 * d, y); g.closePath();
          g.fillStyle = lit ? '#fff' : '#ff8a2b'; g.fill(); ink(0.09);
        }
      }
      for (const s of tr.springs) if (on(s.x, s.y)) {
        const k = s.hit !== undefined && w.t >= s.hit ? Math.max(0, 1 - (w.t - s.hit) * 4) : 0, h = 0.35 + k * 0.8;
        g.beginPath(); for (let i = 0; i <= 6; i++) g.lineTo(s.x + (i % 2 ? 1.5 : 0.5), s.y + 1 - h * i / 6); g.strokeStyle = INK; g.lineWidth = 0.22; g.stroke(); g.strokeStyle = '#e8ecf7'; g.lineWidth = 0.1; g.stroke();
        g.fillStyle = '#ff4b3e'; g.beginPath(); g.roundRect(s.x + 0.1, s.y + 0.78 - h, 1.8, 0.28, 0.12); g.fill(); ink();
      }
      for (const q of w.gates) if (on(q.x, q.y, 8)) {
        const k = q.shut ? 1 : 0; q.show = (q.show || 0) + (k - (q.show || 0)) * 0.3;
        g.fillStyle = th.gate; g.beginPath(); g.roundRect(q.pad.x, q.pad.y + 0.28 + k * 0.12, q.pad.w, 0.26 - k * 0.1, 0.08); g.fill(); ink();
        const h = Math.max(0.3, q.h * q.show); g.save(); g.beginPath(); g.rect(q.x, q.y, q.w, h); g.fillStyle = th.gate; g.fill(); g.clip(); g.fillStyle = '#fff'; for (let i = -2; i < 9; i++) { g.beginPath(); g.moveTo(q.x - 0.2, q.y + i * 0.7); g.lineTo(q.x + q.w + 0.2, q.y + i * 0.7 - 0.5); g.lineTo(q.x + q.w + 0.2, q.y + i * 0.7 - 0.2); g.lineTo(q.x - 0.2, q.y + i * 0.7 + 0.3); g.fill(); } g.restore(); g.beginPath(); g.rect(q.x, q.y, q.w, h); ink();
      }
      if (w.itemsOn) for (const c of w.crates) if (!c.back && on(c.x, c.y)) {
        g.save(); g.translate(c.x, c.y + Math.sin(t * 3 + c.x) * 0.12); g.rotate(Math.sin(t * 2 + c.x) * 0.09);
        g.fillStyle = '#ffd84d'; g.beginPath(); g.roundRect(-0.55, -0.55, 1.1, 1.1, 0.24); g.fill(); ink(0.12); g.fillStyle = '#ff8a2b'; g.beginPath(); g.roundRect(-0.55, 0.28, 1.1, 0.27, [0, 0, 0.24, 0.24]); g.fill();
        g.fillStyle = INK; g.font = "0.95px 'Lilita One', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 0, 0.02); g.restore();
      }
    }

    thing(q, w, t) {
      const g = this.g; const age = w.t - q.born;
      g.save();
      if (q.kind === 'yoink') { const r = w.runners.find((a) => a.id === q.by); if (r) { g.beginPath(); g.moveTo(r.x, r.y - 1); g.lineTo(q.x, q.y); ln(g, 0.26); g.strokeStyle = '#ff77b7'; g.lineWidth = 0.13; g.stroke(); } g.translate(q.x, q.y); ITEM.yoink(g, t); }
      else if (q.kind === 'chill') { const l = q.len || 1; const gr = g.createLinearGradient(q.x, 0, q.x + q.dir * l, 0); gr.addColorStop(0, '#e6fdffee'); gr.addColorStop(1, '#7fe3ff50'); g.fillStyle = gr; g.beginPath(); g.moveTo(q.x + q.dir * 0.5, q.y - 0.15); g.lineTo(q.x + q.dir * l, q.y - 0.7); g.lineTo(q.x + q.dir * l, q.y + 0.7); g.lineTo(q.x + q.dir * 0.5, q.y + 0.15); g.fill(); g.fillStyle = '#fff'; for (let i = 0; i < 12; i++) { const k = (i / 12 + t * 1.8) % 1; g.beginPath(); g.arc(q.x + q.dir * (0.5 + k * l), q.y + Math.sin(i * 5 + t * 9) * 0.5 * k, 0.1, 0, 7); g.fill(); } }
      else if (q.kind === 'goose') { g.translate(q.x, q.y); g.rotate(q.a); if (Math.cos(q.a) < 0) g.scale(1, -1); g.scale(1.15, 1.15); ITEM.goose(g, t); if (Math.random() < 0.5) this.bit(q.x - Math.cos(q.a) * 0.9, q.y - Math.sin(q.a) * 0.9, 0, 0, '#fff', 0.35, 0.22); }
      else { g.translate(q.x, q.y - 0.42); if (q.kind === 'ball') g.rotate((q.x - 0) * 2.2); if (q.kind === 'boom') { const k = 1 + Math.sin(t * (8 + age * 3)) * 0.07; g.scale(k, k); } if (q.kind === 'ball') g.scale(1.25, 1.25); (ITEM[q.kind === 'box' ? 'boxes1' : q.kind])(g, t); }
      g.restore();
    }

    runner(r, p, w, t, o) {
      const s = this.seen.get(r.id) || { run: 0, ax: r.x, ay: r.y, face: r.face, hist: [] };
      this.seen.set(r.id, s);
      if (r.out) return;
      const g = this.g, v = Math.abs(r.vx) / C.RUN;
      if (Math.abs(r.x - s.ax) < 3) s.run += Math.abs(r.x - s.ax) * 1.55;
      s.ax = r.x;
      s.face += (r.face - s.face) * Math.min(1, o.dt * 22);
      // the trail, when going faster than legs can
      const hot = r.sauce > 0 || r.cart > 0 || Math.abs(r.vx) > C.RUN + 2.2;
      if (hot && !r.ice) this.trail(p.look.trail, r, t);
      else if (r.pose === 'slide' && Math.abs(r.vx) > 4 && Math.random() < 0.6) this.bit(r.x - r.face * 0.6, r.y - 0.08, -r.vx * 0.1, -1.5, '#ffffffcc', 0.3, 0.17);
      if (r.hook || r.miss) { const h = r.hook || r.miss; g.beginPath(); g.moveTo(r.x + r.face * 0.2, r.y - 1.15); g.lineTo(h.x, h.y); g.strokeStyle = INK; g.lineWidth = 0.2; g.stroke(); g.strokeStyle = p.color; g.lineWidth = 0.1; g.stroke(); g.fillStyle = '#e8ecf7'; g.beginPath(); g.arc(h.x, h.y, 0.17, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 0.07; g.stroke(); }
      const won = w.winner === r.id, pose = won && r.ground ? 'dance:' + p.look.dance : r.pose;
      g.save(); g.translate(r.x, r.y);
      if (r.safe > 0 && !r.stun && !r.ice && Math.floor(t * 14) % 2) g.globalAlpha = 0.55;
      const k = 0.021;
      g.save();
      const lean = r.ground && r.ramp ? Math.atan(-r.ramp) * 0.5 : 0; g.rotate(lean);
      g.scale(k * (Math.abs(s.face) < 0.2 ? 0.2 * Math.sign(s.face || 1) : s.face), k);
      if (r.cart > 0) { g.save(); g.translate(0, 4); CART(g, t, false); g.restore(); }
      let hook; if (r.hook) hook = Math.atan2((r.hook.x - r.x) * r.face, -(r.hook.y - r.y + 0.9));
      LOOK.draw(g, p.look, pose, { t: t + r.i * 0.37, run: s.run, v, hook });
      if (r.cart > 0) { g.save(); g.translate(0, 4); CART(g, t, true); g.restore(); }
      g.restore();
      if (r.ice > 0) { g.fillStyle = '#9feaff90'; g.strokeStyle = '#e9fdff'; g.lineWidth = 0.1; g.beginPath(); g.roundRect(-0.85, -2, 1.7, 2.05, 0.2); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-0.55, -1.6); g.lineTo(-0.2, -1.8); g.moveTo(-0.55, -1.2); g.lineTo(0.1, -1.72); g.stroke(); }
      if (r.stun > 0) for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.1; star(g, Math.cos(a) * 0.65, -1.72 + Math.sin(a) * 0.16, 0.19, '#ffd84d'); }
      g.globalAlpha = 1;
      // whose it is
      if (!won) {
        const y = (r.pose === 'slide' || r.pose === 'butt' ? -2 : -2.55) - (r.i % 3) * 0.62; // three heights, so names in a bunch can be read
        g.font = "0.62px 'Lilita One', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineWidth = 0.17; g.strokeStyle = INK; g.strokeText(p.name, 0, y - 0.12); g.fillStyle = p.color; g.fillText(p.name, 0, y - 0.12);
        g.beginPath(); g.moveTo(-0.17, y + 0.02); g.lineTo(0.17, y + 0.02); g.lineTo(0, y + 0.24); g.closePath(); g.fill();
      }
      g.restore();
    }

    // ---- little bits: dust, sparks, confetti ---------------------------------------------------------------
    bit(x, y, vx, vy, color, life, size, kind = 'dot', grav = 0, behind = true) { if (this.bits.length < 420) this.bits.push({ x, y, vx, vy, color, life, max: life, size, kind, grav, behind, r: Math.random() * 6, vr: (Math.random() - 0.5) * 9 }); }
    burst(x, y, colors, n, speed, o = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = speed * (0.3 + Math.random() * 0.7); this.bit(x, y, Math.cos(a) * v, Math.sin(a) * v, colors[i % colors.length], (o.life || 0.6) * (0.6 + Math.random() * 0.6), o.size || 0.2, o.kind || 'dot', o.grav || 0, false); } }
    trail(kind, r, t) {
      const x = r.x - r.face * 0.5, y = r.y - 0.2 - Math.random() * 1.1, j = (Math.random() - 0.5) * 2;
      const c = { dust: ['#fff', '#e9e2d0'], fire: ['#ffd23c', '#ff8a2b', '#ff4b3e'], bubbles: ['#bdf3ff'], hearts: ['#ff5f8a', '#ff9fc0'], stars: ['#ffd84d', '#fff'], music: ['#1d1530', '#a050e8'], leaves: ['#5cc04a', '#d8a12e'] }[kind];
      if (kind === 'rainbow') { ['#ff4b3e', '#ff9a2b', '#ffe14d', '#4fd15a', '#3b8bff', '#a050e8'].forEach((q, i) => this.bit(x, r.y - 0.25 - i * 0.2, 0, 0, q, 0.42, 0.24, 'square')); return; }
      if (Math.random() < 0.75) this.bit(x, y, j - r.vx * 0.06, j * 0.6 - (kind === 'bubbles' ? 1.500 : 0.3), c[Math.floor(Math.random() * c.length)], 0.55, kind === 'dust' ? 0.3 : 0.27, { hearts: 'heart', stars: 'star', bubbles: 'ring', music: 'note', leaves: 'leaf', fire: 'dot', dust: 'dot' }[kind]);
    }
    particles(dt, behind) {
      const g = this.g;
      if (dt) this.bits = this.bits.filter((b) => { b.life -= dt; b.vy += b.grav * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt; return b.life > 0; });
      for (const b of this.bits) {
        if (b.behind !== behind) continue;
        const k = b.life / b.max, s = b.size * (b.kind === 'square' ? 1 : 0.35 + 0.65 * k);
        g.globalAlpha = Math.min(1, k * 1.8); g.fillStyle = b.color;
        if (b.kind === 'dot') { g.beginPath(); g.arc(b.x, b.y, s, 0, 7); g.fill(); }
        else if (b.kind === 'square') g.fillRect(b.x - s, b.y - s / 2, s * 2, s);
        else if (b.kind === 'ring') { g.beginPath(); g.arc(b.x, b.y, s, 0, 7); g.strokeStyle = b.color; g.lineWidth = 0.07; g.stroke(); }
        else if (b.kind === 'star') star(g, b.x, b.y, s, b.color, b.r);
        else if (b.kind === 'heart') { g.beginPath(); g.moveTo(b.x, b.y + s); g.bezierCurveTo(b.x - s * 1.9, b.y - s * 0.3, b.x - s * 0.7, b.y - s * 1.4, b.x, b.y - s * 0.4); g.bezierCurveTo(b.x + s * 0.7, b.y - s * 1.4, b.x + s * 1.9, b.y - s * 0.3, b.x, b.y + s); g.fill(); }
        else if (b.kind === 'note') { g.beginPath(); g.ellipse(b.x, b.y, s * 0.75, s * 0.55, -0.4, 0, 7); g.fill(); g.fillRect(b.x + s * 0.5, b.y - s * 2, s * 0.25, s * 2); }
        else { g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.scale(1, Math.abs(Math.cos(b.r * 1.7)) + 0.15); if (b.kind === 'leaf') { g.beginPath(); g.ellipse(0, 0, s * 1.3, s * 0.6, 0, 0, 7); g.fill(); } else g.fillRect(-s, -s * 0.6, s * 2, s * 1.2); g.restore(); }
      }
      g.globalAlpha = 1;
    }
    // what just happened in the race
    event(e, people) {
      const p = e.id && people(e.id), col = p ? p.color : '#fff';
      switch (e.type) {
        case 'land': for (const d of [-1, 1]) for (let i = 0; i < 3; i++) this.bit(e.x, e.y - 0.05, d * (1 + Math.random() * 3), -Math.random() * 1.500, '#ffffffc0', 0.35, 0.18); break;
        case 'jump2': case 'walljump': this.burst(e.x, e.y, ['#fff'], 6, 3, { life: 0.3, size: 0.15 }); break;
        case 'knock': this.burst(e.x, e.y - 0.8, ['#ffd84d', '#fff', col], 14, 8, { kind: 'star', size: 0.26, grav: 12 }); this.shake = Math.max(this.shake, 0.6); break;
        case 'got': this.burst(e.x, e.y - 1, ['#ffd84d', '#ff8a2b', '#fff'], 14, 7, { size: 0.18, grav: 10 }); break;
        case 'crate': this.burst(e.x, e.y - 1, ['#ffd84d', '#fff'], 7, 5, { size: 0.14 }); break;
        case 'pop': this.burst(e.x, e.y - 0.4, e.kind === 'box' ? ['#c98553', '#8d5634'] : e.kind === 'goose' ? ['#fff', '#fff', '#ff9a2b'] : ['#fff', '#ffd84d'], 12, 7, { size: 0.2, grav: 14, kind: e.kind === 'goose' ? 'leaf' : 'paper' }); break;
        case 'boom': this.burst(e.x, e.y, ['#ffd84d', '#ff8a2b', '#ff4b3e', '#fff'], 46, 17, { size: 0.42, life: 0.55 }); this.shake = 1.2; this.flash = 0.7; break;
        case 'horn': for (let i = 0; i < 40; i++) { const a = i / 40 * 6.28; this.bit(e.x, e.y, Math.cos(a) * 17, Math.sin(a) * 17, i % 2 ? '#fff' : '#ffd84d', 0.36, 0.3, 'dot', 0, false); } this.shake = 0.7; break;
        case 'freeze': this.burst(e.x, e.y - 0.8, ['#fff', '#9feaff'], 18, 7, { size: 0.18, kind: 'star' }); break;
        case 'swap': for (const [x, y] of [[e.x, e.y], [e.x2, e.y2]]) this.burst(x, y - 0.8, ['#ff77b7', '#fff'], 16, 8, { size: 0.24, kind: 'star' }); break;
        case 'spring': case 'boost': this.burst(e.x, e.y - 0.1, ['#ff8a2b', '#fff'], 7, 6, { life: 0.3, size: 0.16 }); break;
        case 'out': { this.burst(e.x, e.y - 0.8, [col, '#fff', INK], 40, 20, { size: 0.36, life: 0.8 }); this.shake = 1; break; }
        case 'win': for (let i = 0; i < 90; i++) this.bit(e.x + (Math.random() - 0.5) * 26, e.y - 10 - Math.random() * 7, (Math.random() - 0.5) * 4, 2 + Math.random() * 3, ['#ff4b3e', '#ffd84d', '#36d6a8', '#3b8bff', '#ff77b7'][i % 5], 3.2, 0.22, 'paper', 1.5, false); break;
      }
    }
  }

  function star(g, x, y, r, c, a = 0) { g.beginPath(); for (let i = 0; i < 10; i++) { const q = a + i * Math.PI / 5 - Math.PI / 2, k = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(q) * k, y + Math.sin(q) * k); } g.closePath(); g.fillStyle = c; g.fill(); g.strokeStyle = INK; g.lineWidth = r * 0.28; g.lineJoin = 'round'; g.stroke(); }

  // ---- props: feet at 0, 0, in tiles --------------------------------------------------------------------------
  const ln = (g, w = 0.1) => { g.strokeStyle = INK; g.lineWidth = w; g.stroke(); };
  const ell = (g, x, y, a, b, c, w = 0.1, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fillStyle = c; g.fill(); if (w) ln(g, w); };
  const PROPS = {
    shroom(g) { g.beginPath(); g.roundRect(-0.4, -1.8, 0.8, 1.9, 0.3); g.fillStyle = '#fff1d6'; g.fill(); ln(g); g.beginPath(); g.moveTo(-1.6, -1.5); g.bezierCurveTo(-1.500, -3.6, 1.5, -3.6, 1.6, -1.5); g.closePath(); g.fillStyle = '#e8574a'; g.fill(); ln(g); for (const [x, y, r] of [[-0.7, -2.2, 0.27], [0.2, -2.6, 0.32], [0.95, -2, 0.2]]) ell(g, x, y, r, r, '#fff1d6', 0); },
    flower(g) { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-0.5, -2.2, 0, -4.2); ln(g, 0.34); g.strokeStyle = '#36903a'; g.lineWidth = 0.18; g.stroke(); ell(g, 0.55, -1.5, 0.65, 0.26, '#5cc04a', 0.08, -0.5); for (let i = 0; i < 6; i++) ell(g, Math.cos(i * 1.047) * 0.72, -4.4 + Math.sin(i * 1.047) * 0.72, 0.48, 0.48, '#ff77b7', 0.08); ell(g, 0, -4.4, 0.48, 0.48, '#ffd84d', 0.08); },
    gnome(g) { g.beginPath(); g.moveTo(-0.9, 0.05); g.quadraticCurveTo(-1, -1.7, 0, -1.8); g.quadraticCurveTo(1, -1.7, 0.9, 0.05); g.closePath(); g.fillStyle = '#3b8bff'; g.fill(); ln(g); ell(g, 0, -2, 0.62, 0.55, '#f3bd8e'); g.beginPath(); g.moveTo(-0.62, -1.9); g.quadraticCurveTo(0, -0.1, 0.62, -1.9); g.quadraticCurveTo(0, -1.6, -0.62, -1.9); g.fillStyle = '#fff'; g.fill(); ln(g, 0.08); g.beginPath(); g.moveTo(-0.75, -2.2); g.lineTo(0.05, -4); g.lineTo(0.75, -2.2); g.closePath(); g.fillStyle = '#ff4b3e'; g.fill(); ln(g); ell(g, 0, -1.95, 0.17, 0.14, '#ff9a8a', 0.06); },
    can(g) { g.beginPath(); g.moveTo(1.2, -1.9); g.lineTo(2.5, -2.9); ln(g, 0.44); g.strokeStyle = '#28c7c0'; g.lineWidth = 0.25; g.stroke(); g.beginPath(); g.arc(-1.1, -1.3, 0.75, 1.2, 5.1); ln(g, 0.36); g.strokeStyle = '#28c7c0'; g.lineWidth = 0.18; g.stroke(); g.beginPath(); g.roundRect(-1.2, -2.4, 2.4, 2.45, 0.25); g.fillStyle = '#28c7c0'; g.fill(); ln(g); g.beginPath(); g.ellipse(2.6, -3, 0.24, 0.55, 0.9, 0, 7); g.fillStyle = '#ffd84d'; g.fill(); ln(g); },
    jar(g) { g.beginPath(); g.roundRect(-1.5, -4, 3, 4.05, 0.6); g.fillStyle = '#ffffff70'; g.fill(); ln(g); const c = ['#ff4b3e', '#ffd84d', '#36d6a8', '#a050e8', '#ff8a2b']; for (let i = 0; i < 17; i++) ell(g, -1.05 + (i % 4) * 0.7 + (Math.floor(i / 4) % 2) * 0.1, -0.42 - Math.floor(i / 4) * 0.62, 0.32, 0.32, c[(i * 7) % 5], 0.06); g.beginPath(); g.roundRect(-1.3, -4.7, 2.6, 0.8, 0.2); g.fillStyle = '#ff4b3e'; g.fill(); ln(g); g.fillStyle = '#fff9'; g.fillRect(-1.2, -3.4, 0.22, 2.2); },
    donut(g) { ell(g, 0, -1.5, 1.6, 1.55, '#d8954f'); ell(g, 0, -1.55, 1.4, 1.32, '#ff77b7', 0.06); ell(g, 0, -1.5, 0.5, 0.48, '#b4506e'); for (let i = 0; i < 9; i++) { const a = i * 0.7; g.save(); g.translate(Math.cos(a) * 0.95, -1.5 + Math.sin(a) * 0.9); g.rotate(a * 2.3); g.fillStyle = ['#fff', '#ffd84d', '#46e0d0'][i % 3]; g.fillRect(-0.14, -0.05, 0.28, 0.1); g.restore(); } },
    flag(g) { g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -4); ln(g, 0.26); g.strokeStyle = '#e8ecf7'; g.lineWidth = 0.13; g.stroke(); g.beginPath(); g.moveTo(0.05, -4); g.quadraticCurveTo(1, -4.4, 2.2, -3.9); g.lineTo(2.2, -2.5); g.quadraticCurveTo(1, -3, 0.05, -2.6); g.closePath(); g.fillStyle = '#ff4b3e'; g.fill(); ln(g); star(g, 1.1, -3.4, 0.42, '#ffd84d'); },
    crystal(g) { for (const [x, h, w, a, c] of [[-0.6, 1.700, 0.42, -0.35, '#6dffe0'], [0.65, 1.5, 0.4, 0.4, '#8f7bff'], [0, 2.7, 0.5, 0.02, '#ff8adf']]) { g.save(); g.translate(x, 0.08); g.rotate(a); g.beginPath(); g.moveTo(-w, 0); g.lineTo(-w, -h * 0.75); g.lineTo(0, -h); g.lineTo(w, -h * 0.75); g.lineTo(w, 0); g.closePath(); g.fillStyle = c; g.fill(); ln(g); g.beginPath(); g.moveTo(-w * 0.2, -0.1); g.lineTo(-w * 0.2, -h * 0.72); g.strokeStyle = '#fff9'; g.lineWidth = 0.1; g.stroke(); g.restore(); } },
    rover(g) { for (const x of [-1.5, 0, 1.5]) { ell(g, x, -0.5, 0.52, 0.5, '#4a4b5e'); ell(g, x, -0.5, 0.18, 0.18, '#e8ecf7', 0.06); } g.beginPath(); g.roundRect(-2, -1.9, 4, 1, 0.25); g.fillStyle = '#ffd84d'; g.fill(); ln(g); g.beginPath(); g.moveTo(1.2, -1.9); g.lineTo(1.2, -3); ln(g, 0.16); g.beginPath(); g.roundRect(0.8, -3.6, 1.1, 0.65, 0.15); g.fillStyle = '#e8ecf7'; g.fill(); ln(g); ell(g, 1.6, -3.28, 0.2, 0.2, '#3b8bff', 0.07); },
  };

  // ---- items: about one tile across, middle at 0, 0. The phones draw their buttons with these too -----------------
  const ITEM = {
    banana(g) { g.save(); g.scale(1.1, 1.1); for (const [a, l] of [[-1.25, 0.5], [1.25, 0.5], [0.15, 0.42]]) { g.save(); g.rotate(a); g.beginPath(); g.moveTo(-0.13, -0.14); g.quadraticCurveTo(-0.26, l * 0.6, 0.02, l); g.quadraticCurveTo(0.24, l * 0.6, 0.13, -0.14); g.closePath(); g.fillStyle = a > 0.5 ? '#ffc81f' : '#ffe14d'; g.fill(); ln(g, 0.07); g.restore(); } g.beginPath(); g.roundRect(-0.09, -0.5, 0.18, 0.42, 0.07); g.fillStyle = '#ffe14d'; g.fill(); ln(g, 0.07); g.fillStyle = '#6b4a1a'; g.fillRect(-0.06, -0.5, 0.12, 0.1); g.restore(); },
    goose(g, t = 0) { const f = Math.sin(t * 30) * 0.05; g.beginPath(); g.moveTo(-0.5, -0.1); g.lineTo(-0.85 - f, 0); g.lineTo(-0.5, 0.12); g.fillStyle = '#ff8a2b'; g.fill(); ln(g, 0.06); g.beginPath(); g.moveTo(-0.5, -0.16); g.lineTo(-0.62, -0.42); g.lineTo(-0.22, -0.2); g.moveTo(-0.5, 0.16); g.lineTo(-0.62, 0.42); g.lineTo(-0.22, 0.2); g.fillStyle = '#ff4b3e'; g.fill(); ln(g, 0.07); g.beginPath(); g.roundRect(-0.52, -0.22, 0.78, 0.44, 0.12); g.fillStyle = '#e8ecf7'; g.fill(); ln(g, 0.07); g.fillStyle = '#ff4b3e'; g.fillRect(-0.3, -0.185, 0.12, 0.37); g.beginPath(); g.moveTo(0.42, -0.1); g.lineTo(0.8, 0.02); g.lineTo(0.42, 0.12); g.closePath(); g.fillStyle = '#ff9a2b'; g.fill(); ln(g, 0.06); ell(g, 0.28, -0.04, 0.26, 0.25, '#fff', 0.07); ell(g, 0.35, -0.1, 0.05, 0.06, INK, 0); g.beginPath(); g.moveTo(0.22, -0.23); g.lineTo(0.43, -0.16); ln(g, 0.06); },
    sauce(g) { g.beginPath(); g.moveTo(-0.13, -0.32); g.quadraticCurveTo(-0.3, -0.18, -0.29, 0); g.lineTo(-0.29, 0.44); g.quadraticCurveTo(0, 0.56, 0.29, 0.44); g.lineTo(0.29, 0); g.quadraticCurveTo(0.3, -0.18, 0.13, -0.32); g.closePath(); g.fillStyle = '#ff4b3e'; g.fill(); ln(g, 0.08); g.beginPath(); g.roundRect(-0.13, -0.56, 0.26, 0.26, 0.05); g.fillStyle = '#36d6a8'; g.fill(); ln(g, 0.07); g.fillStyle = '#fff6e0'; g.fillRect(-0.25, 0.02, 0.5, 0.32); g.beginPath(); g.moveTo(0, 0.05); g.bezierCurveTo(0.2, 0.2, 0.12, 0.32, 0, 0.32); g.bezierCurveTo(-0.14, 0.32, -0.16, 0.2, -0.05, 0.16); g.fillStyle = '#ff8a2b'; g.fill(); },
    yoink(g) { g.save(); g.rotate(-0.25); g.beginPath(); g.roundRect(-0.6, -0.1, 0.45, 0.2, 0.05); g.fillStyle = '#ffd84d'; g.fill(); ln(g, 0.07); g.beginPath(); g.roundRect(-0.22, -0.26, 0.44, 0.52, 0.16); g.fillStyle = '#ff77b7'; g.fill(); ln(g, 0.08); for (const y of [-0.17, 0, 0.17]) { g.beginPath(); g.roundRect(0.12, y - 0.085, 0.42, 0.17, 0.08); g.fillStyle = '#ff77b7'; g.fill(); ln(g, 0.065); } g.beginPath(); g.roundRect(-0.08, -0.45, 0.17, 0.34, 0.08); g.fillStyle = '#ff77b7'; g.fill(); ln(g, 0.065); g.restore(); },
    boxes1(g) { g.beginPath(); g.roundRect(-0.42, -0.42, 0.84, 0.84, 0.08); g.fillStyle = '#d79a5c'; g.fill(); ln(g, 0.08); g.fillStyle = '#f1cf98'; g.fillRect(-0.1, -0.39, 0.2, 0.78); g.beginPath(); g.moveTo(-0.42, -0.14); g.lineTo(0.42, -0.14); ln(g, 0.05); g.save(); g.translate(0.22, 0.16); star(g, 0, 0, 0.11, '#ff4b3e'); g.restore(); },
    boxes(g) { for (const [x, y] of [[-0.27, 0.25], [0.27, 0.25], [0, -0.26]]) { g.save(); g.translate(x, y); g.scale(0.62, 0.62); ITEM.boxes1(g); g.restore(); } },
    boom(g, t = 0) { ell(g, 0, 0.08, 0.42, 0.42, '#3a3260', 0.08); ell(g, -0.14, -0.08, 0.1, 0.07, '#fff8', 0, -0.6); g.beginPath(); g.roundRect(-0.13, -0.44, 0.26, 0.17, 0.04); g.fillStyle = '#8a86b0'; g.fill(); ln(g, 0.06); g.beginPath(); g.moveTo(0, -0.44); g.quadraticCurveTo(0.1, -0.64, 0.28, -0.56); ln(g, 0.07); star(g, 0.32, -0.56, 0.15 + Math.sin(t * 30) * 0.03, '#ffd84d', t * 5); g.beginPath(); g.moveTo(-0.17, 0.02); g.lineTo(-0.03, 0.09); g.moveTo(0.2, 0.02); g.lineTo(0.06, 0.09); g.strokeStyle = '#fff'; g.lineWidth = 0.07; g.stroke(); g.beginPath(); g.arc(0.015, 0.34, 0.13, 3.6, 5.8); g.stroke(); },
    horn(g) { g.beginPath(); g.roundRect(-0.52, 0.02, 0.4, 0.5, 0.09); g.fillStyle = '#ff4b3e'; g.fill(); ln(g, 0.08); g.beginPath(); g.roundRect(-0.43, -0.14, 0.22, 0.18, 0.04); g.fillStyle = '#e8ecf7'; g.fill(); ln(g, 0.06); g.beginPath(); g.moveTo(-0.32, -0.32); g.lineTo(0.05, -0.32); g.lineTo(0.4, -0.55); g.lineTo(0.4, 0.13); g.lineTo(0.05, -0.1); g.lineTo(-0.32, -0.1); g.closePath(); g.fillStyle = '#ffd84d'; g.fill(); ln(g, 0.08); for (const r of [0.14, 0.27]) { g.beginPath(); g.arc(0.4, -0.21, r + 0.03, -0.8, 0.8); ln(g, 0.06); } },
    chill(g) { for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -0.52); g.moveTo(-0.15, -0.46); g.lineTo(0, -0.31); g.lineTo(0.15, -0.46); ln(g, 0.24); g.restore(); } for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -0.52); g.moveTo(-0.15, -0.46); g.lineTo(0, -0.31); g.lineTo(0.15, -0.46); g.strokeStyle = '#8fe9ff'; g.lineWidth = 0.11; g.stroke(); g.restore(); } },
    ball(g) { ell(g, 0, 0, 0.46, 0.46, '#7a45e0', 0.08); g.beginPath(); g.arc(0, 0, 0.3, 3.5, 4.6); g.strokeStyle = '#c9a8ff'; g.lineWidth = 0.09; g.stroke(); for (const [x, y] of [[0.12, -0.2], [0.27, -0.06], [0.08, 0]]) ell(g, x, y, 0.065, 0.065, INK, 0); },
    cart(g, t) { g.save(); g.scale(0.0135, 0.0135); g.translate(0, 30); CART(g, t || 0, false); CART(g, t || 0, true); g.restore(); },
  };
  function CART(g, t, front) {
    if (!front) { g.beginPath(); g.moveTo(-34, -34); g.lineTo(34, -34); g.lineTo(27, -9); g.lineTo(-26, -9); g.closePath(); g.fillStyle = '#6b7390'; g.fill(); return; }
    const l = (w, c, ...p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
    g.lineCap = g.lineJoin = 'round';
    g.beginPath(); g.moveTo(-34, -34); g.lineTo(34, -34); g.lineTo(27, -9); g.lineTo(-26, -9); g.closePath(); g.fillStyle = '#ffffff66'; g.fill(); g.strokeStyle = INK; g.lineWidth = 8; g.stroke(); g.strokeStyle = '#e8ecf7'; g.lineWidth = 4; g.stroke();
    for (const x of [-18, -6, 6, 18]) l(2.4, '#e8ecf7', [x, -33], [x * 0.85, -10]);
    l(2.4, '#e8ecf7', [-30, -22], [30, -22]);
    l(8, INK, [-34, -34], [-44, -44]); l(4, '#ff4b3e', [-34, -34], [-44, -44]);
    for (const x of [-20, 20]) { g.beginPath(); g.arc(x, -3, 6, 0, 7); g.fillStyle = '#4a4b5e'; g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); l(2, '#fff', [x - Math.cos(t * 30) * 4, -3 - Math.sin(t * 30) * 4], [x + Math.cos(t * 30) * 4, -3 + Math.sin(t * 30) * 4]); }
  }
  SB.Renderer = Renderer; SB.ITEM_ART = ITEM; SB.THEMES = THEMES;
})();
