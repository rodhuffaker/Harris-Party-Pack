// Speedy Bois — game controllers (Switch, Xbox, PlayStation, others) and the keyboard, plugged
// into or paired with the big screen. Each gives the same input a phone does.
//   PADS.poll()  -> the devices there are: { key, name, live, input, press: { any, up, down, left, right, ok, back, swap, start } }
(function () {
  'use strict';
  const DEAD = 0.24;
  const devices = new Map();
  const fresh = (key, name) => ({ key, name, live: true, prev: [], held: '', heldAt: 0, input: { x: 0, jump: false, slide: false, hook: false, jumps: 0, items: 0, hooks: 0 }, press: {} });

  function family(id) {
    const s = String(id || '').toLowerCase();
    if (/joy-?con \((l|r)\)|joy-?con (l|r)\b/.test(s) && !/l\+r|\(l\/r\)/.test(s)) return 'Joy-Con';
    if (/nintendo|joy-?con|pro controller|057e/.test(s)) return 'Switch';
    if (/xbox|xinput|045e|microsoft/.test(s)) return 'Xbox';
    if (/playstation|dualshock|dualsense|054c|sony|wireless controller|ps[345]/.test(s)) return 'PlayStation';
    return 'Gamepad';
  }
  // a D-pad reported as one axis: -1 is up, then clockwise in steps of 2/7
  function hat(v) {
    if (v === undefined || v < -1.05 || v > 1.05 || Math.abs(v) < 0.01) return null;
    const a = -Math.PI / 2 + Math.round((v + 1) / (2 / 7)) * Math.PI / 4;
    return { x: Math.round(Math.cos(a)), y: Math.round(Math.sin(a)) };
  }
  // pure: a Gamepad snapshot -> which of our buttons are down
  function read(p) {
    const b = p.buttons.map((q) => !!(q && (q.pressed || q.value > 0.4))), ax = (i) => (p.axes[i] || 0);
    let x = Math.abs(ax(0)) > DEAD ? ax(0) : 0, y = Math.abs(ax(1)) > DEAD ? ax(1) : 0;
    const one = family(p.id) === 'Joy-Con';
    if (p.mapping === 'standard') {
      if (b[14]) x = -1; if (b[15]) x = 1; if (b[12]) y = -1; if (b[13]) y = 1;
    } else for (const i of [9, 6, 7]) { const h = p.axes.length > i ? hat(ax(i)) : null; if (h) { if (h.x) x = h.x; if (h.y) y = h.y; break; } }
    return one
      ? { x, y, jump: b[0], hook: b[2] || b[5], item: b[1] || b[3], slide: b[4], start: b[8] || b[9], ok: b[0], back: b[1], swap: b[3], any: b.some(Boolean) }
      : { x, y, jump: b[0], hook: b[2] || b[5] || b[7], item: b[1] || b[3], slide: b[4] || b[6], start: b[9], ok: b[0], back: b[1], swap: b[3], any: b.some(Boolean) };
  }

  const keys = new Set(), tapped = new Set(); // tapped: pressed since the last look, even if already let go
  addEventListener('keydown', (e) => { if (!e.repeat && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) { keys.add(e.code); tapped.add(e.code); if (e.code === 'KeyJ') devices.get('kb') || devices.set('kb', fresh('kb', 'Keyboard')); } if (e.code === 'Space' && PADS.racing) e.preventDefault(); });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); tapped.clear(); });
  const readKeys = () => {
    const k = (c) => keys.has(c) || tapped.has(c);
    return { x: (k('KeyD') ? 1 : 0) - (k('KeyA') ? 1 : 0), y: (k('KeyS') ? 1 : 0) - (k('KeyW') ? 1 : 0), jump: k('KeyW') || k('Space'), hook: k('KeyK'), item: k('KeyL'), slide: k('KeyS'), start: false, ok: false, back: k('KeyL'), swap: k('KeyK'), any: k('KeyJ') };
  };

  function take(d, r, now) {
    const was = d.was || r, edge = (k) => r[k] && !was[k], i = d.input;
    i.x = r.x; i.jump = !!r.jump; i.hook = !!r.hook; i.slide = !!r.slide || (d.key !== 'kb' && r.y > 0.72);
    if (edge('jump')) i.jumps++;
    if (edge('hook')) i.hooks++;
    if (edge('item')) i.items++;
    d.press = { any: edge('any'), start: edge('start'), ok: edge('ok'), back: edge('back'), swap: edge('swap') };
    // menus: a direction counts once, then repeats while it's held
    const dir = Math.abs(r.x) > 0.6 && Math.abs(r.x) >= Math.abs(r.y) ? (r.x > 0 ? 'right' : 'left') : Math.abs(r.y) > 0.6 ? (r.y > 0 ? 'down' : 'up') : '';
    if (dir && (dir !== d.held || now > d.heldAt)) { d.press[dir] = true; d.heldAt = now + (dir === d.held ? 130 : 420); }
    d.held = dir;
    d.was = r;
  }

  const PADS = window.PADS = {
    racing: false, read, family,
    poll(now = performance.now()) {
      const list = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter((p) => p && p.connected) : [];
      for (const d of devices.values()) if (d.key !== 'kb') d.live = false;
      for (const p of list) {
        const key = 'gp' + p.index;
        let d = devices.get(key);
        if (!d) devices.set(key, d = fresh(key, family(p.id)));
        d.live = true; d.index = p.index;
        take(d, read(p), now);
      }
      const kb = devices.get('kb');
      if (kb) { if (!kb.was) kb.was = { ...readKeys(), any: false }; take(kb, readKeys(), now); }
      tapped.clear();
      return devices;
    },
    rumble(key, ms, strong) {
      const d = devices.get(key), p = d && d.index !== undefined && navigator.getGamepads()[d.index];
      if (p && p.vibrationActuator && p.vibrationActuator.playEffect) p.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: strong * 0.6 }).catch(() => {});
    },
  };
})();
