// Harris Party Pack — a phone as the TV remote, the phone's side (the big screen's side
// is tvremote.js). Every phone page has it; only the phone that the big screen gave the
// remote to sees anything.
//   REMOTE.on(ws)       for the page's own connection, before it sets ws.onmessage
//   REMOTE.mine         this phone has the remote
//   REMOTE.onchange     called when that changes
//   REMOTE.fill(el)     the remote as the page itself (the pack's phone page, /pad/).
//                       Everywhere else it's a tab at the right edge that opens it.
//   REMOTE.close()      puts it away; true when it was open
(function () {
  'use strict';
  const enc = new TextEncoder(), dec = new TextDecoder();
  const APP = window.PartyPad || null;
  // the same id every page of the pack uses (phone.js); Ricochet Rumble's page has its own besides
  function myId() {
    if (APP) return APP.id();
    try {
      let id = localStorage.getItem('hpp-id');
      if (!id) { id = Math.random().toString(36).slice(2, 12); localStorage.setItem('hpp-id', id); }
      return id;
    } catch (e) { return (myId.id = myId.id || Math.random().toString(36).slice(2, 12)); }
  }
  const note = { // stays open when the page changes under it (Settlers to Westbound)
    get() { try { return sessionStorage.getItem('hpp-remote-open') === '1'; } catch (e) { return false; } },
    set(on) { try { if (on) sessionStorage.setItem('hpp-remote-open', '1'); else sessionStorage.removeItem('hpp-remote-open'); } catch (e) { /* fine */ } },
  };

  let ws = null, host = null, root = null, filled = false, open = false;
  const send = (obj) => { if (ws && ws.readyState === 1) ws.send(enc.encode(JSON.stringify(Object.assign({ t: 'remote' }, obj)))); };

  function hear(e) {
    if (!(e.data instanceof ArrayBuffer)) return;
    const u8 = new Uint8Array(e.data);
    if (u8[0] !== 0x7b || u8.length > 80) return;
    let m;
    try { m = JSON.parse(dec.decode(u8)); } catch (err) { return; }
    if (!m || m.t !== 'remote') return;
    e.stopImmediatePropagation(); // the game's page never sees it
    if (m.k === 'who') send({ k: 'hi', id: myId() });
    else if (typeof m.on === 'boolean' && m.on !== REMOTE.mine) {
      REMOTE.mine = m.on;
      if (m.on && !filled && note.get()) open = true;
      draw();
      if (REMOTE.onchange) REMOTE.onchange(m.on);
    }
  }

  // ---- how it looks: the same everywhere, so it lives apart from each page's own styles ------
  const icon = (d, w = 28) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const D = {
    back: '<path d="M19 12H5"/><path d="M11 6l-6 6 6 6"/>',
    home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/>',
    settings: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>',
    rules: '<path d="M8.5 8.6a3.6 3.6 0 0 1 7 1.2c0 2.4-3.5 3-3.5 5.2"/><path d="M12 19h.01"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>', left: '<path d="M15 6l-6 6 6 6"/>', right: '<path d="M9 6l6 6-6 6"/>',
    quieter: '<path d="M5 12h14"/>', louder: '<path d="M5 12h14M12 5v14"/>',
    speaker: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6"/>',
    away: '<path d="M6 9l6 6 6-6"/>',
  };
  const key = (b, label, cls = '') => `<button data-b="${b}" class="${cls}" aria-label="${label}">${icon(D[b])}</button>`;
  const HTML = `<style>
    :host { all: initial; --wall: #1a2133; --wall2: #242e47; --lamp: #ffcf6b; --ink: #f4f0e6; }
    * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
    button { all: unset; box-sizing: border-box; display: grid; place-items: center; cursor: pointer; color: var(--ink); touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
    button:focus-visible { outline: 3px solid var(--lamp); outline-offset: 3px; }
    [hidden] { display: none !important; }

    /* the tab at the edge: a little remote sticking out */
    .tab { position: fixed; z-index: 2147483000; right: 0; top: 42%; width: 28px; height: 84px; padding-left: 8px; }
    .tab i { display: grid; align-content: center; justify-items: center; gap: 5px; width: 20px; height: 76px; border-radius: 9px 0 0 9px; background: var(--wall2); box-shadow: 0 0 0 1.5px #ffffff3d, 0 4px 12px #0007; }
    .tab i::before { content: ''; width: 9px; height: 9px; border-radius: 50%; background: var(--lamp); }
    .tab i::after { content: ''; width: 4px; height: 18px; background: radial-gradient(circle, var(--ink) 1.8px, transparent 2.2px) 0 0 / 4px 9px; }

    .remote { position: fixed; inset: 0; z-index: 2147483001; color: var(--ink);
      background: radial-gradient(120% 80% at 50% 0%, var(--wall2) 0, var(--wall) 80%);
      padding: max(14px, env(safe-area-inset-top)) max(20px, env(safe-area-inset-right)) max(20px, env(safe-area-inset-bottom)) max(20px, env(safe-area-inset-left));
      display: grid; grid-template-rows: auto minmax(0, 1fr); justify-items: center; overflow: hidden; touch-action: none; }
    .fill .remote { position: absolute; z-index: 0; background: none; }
    .away { width: 72px; height: 44px; color: #a9b0c2; }
    .fill .away { visibility: hidden; }
    .keys { --u: min(1px, 100vw / 380, (100vh - 90px) / 590); width: calc(340 * var(--u)); align-self: center;
      display: grid; gap: calc(34 * var(--u)); justify-items: center; }
    .row { display: flex; justify-content: space-between; width: 100%; gap: calc(14 * var(--u)); }
    .row button, .vol { height: calc(66 * var(--u)); border-radius: calc(20 * var(--u)); background: #33405f; box-shadow: inset 0 1.5px 0 #ffffff2b, 0 4px 0 #10151f; }
    .row > button { flex: 1; }
    .row button:active, .row button.on { background: #45557c; transform: translateY(3px); box-shadow: inset 0 1.5px 0 #ffffff2b, 0 1px 0 #10151f; }
    .vol { flex: 2.15; display: flex; align-items: center; }
    .vol button { flex: 1; height: 100%; background: none; box-shadow: none; }
    .vol button:active, .vol button.on { background: #ffffff1f; box-shadow: none; transform: none; }
    .vol > svg { flex: none; opacity: .65; }

    /* the arrows: one cross, like on a real remote */
    .pad { position: relative; width: calc(320 * var(--u)); height: calc(320 * var(--u)); filter: drop-shadow(0 6px 0 #a8792a) drop-shadow(0 16px 22px #0007); }
    .pad::before, .pad::after { content: ''; position: absolute; background: var(--lamp); border-radius: calc(30 * var(--u)); }
    .pad::before { inset: 0 31.5%; }
    .pad::after { inset: 31.5% 0; }
    .pad button { position: absolute; z-index: 1; color: #2a1a06; border-radius: calc(30 * var(--u)); }
    .pad svg { width: calc(44 * var(--u)); height: calc(44 * var(--u)); }
    .pad [data-b=up] { inset: 0 31.5% 68.5%; } .pad [data-b=down] { inset: 68.5% 31.5% 0; }
    .pad [data-b=left] { inset: 31.5% 68.5% 31.5% 0; } .pad [data-b=right] { inset: 31.5% 0 31.5% 68.5%; }
    .pad button:active, .pad button.on { background: #0000001f; }
    .pad [data-b=ok] { inset: 33%; border-radius: 50%; background: var(--wall); color: var(--ink); font: 800 calc(30 * var(--u))/1 Rubik, system-ui, sans-serif; box-shadow: 0 0 0 calc(5 * var(--u)) #e0ae48; }
    .pad [data-b=ok]:active, .pad [data-b=ok].on { background: #35415f; }
    .gone .keys { opacity: .35; pointer-events: none; }

    /* a phone on its side: the arrows on the right, the rest on the left */
    @media (orientation: landscape) {
      .remote { grid-template-rows: minmax(0, 1fr); }
      .away { position: absolute; left: 50%; top: 6px; translate: -50% 0; }
      .keys { --u: min(1px, 100vw / 740, (100vh - 40px) / 330); width: calc(700 * var(--u)); grid-template-columns: 1fr auto; column-gap: calc(60 * var(--u)); }
      .pad { grid-area: 1 / 2 / 3 / 3; }
      .row:first-child { align-self: end; }
    }
    @media (prefers-reduced-motion: no-preference) {
      .remote.in { animation: in .2s ease-out; }
      @keyframes in { from { transform: translateX(100%); } }
    }
  </style>
  <div class="all">
    <button class="tab" aria-label="Open the TV remote"><i></i></button>
    <div class="remote" role="group" aria-label="TV remote">
      <button class="away" aria-label="Put the remote away">${icon(D.away, 30)}</button>
      <div class="keys">
        <div class="row">${key('back', 'Back')}${key('home', 'Home')}${key('settings', 'Settings')}</div>
        <div class="pad">${key('up', 'Up')}${key('left', 'Left')}<button data-b="ok" aria-label="OK">OK</button>${key('right', 'Right')}${key('down', 'Down')}</div>
        <div class="row">${key('rules', 'How to play')}${key('music', 'Music on or off')}<div class="vol">${key('quieter', 'Quieter')}${icon(D.speaker, 24)}${key('louder', 'Louder')}</div></div>
      </div>
    </div>
  </div>`;

  function build() {
    if (host) return;
    host = document.createElement('div');
    host.id = 'tv-remote';
    root = host.attachShadow({ mode: 'open' });
    root.innerHTML = HTML;
    const at = new Map(); // finger -> the button under it
    const up = (e) => {
      const b = at.get(e.pointerId);
      if (!b) return;
      at.delete(e.pointerId);
      b.classList.remove('on');
      send({ k: 'up', b: b.dataset.b });
    };
    for (const b of root.querySelectorAll('[data-b]')) {
      // at the touch, not when the finger lifts: it feels quicker, and arrows can be held
      b.addEventListener('pointerdown', (e) => {
        if (e.button) return;
        at.set(e.pointerId, b);
        try { b.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
        b.classList.add('on');
        if (navigator.vibrate) navigator.vibrate(12);
        send({ k: 'down', b: b.dataset.b });
      });
      for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, up);
      // a keyboard or a screen reader presses without a finger
      b.addEventListener('click', (e) => { if (e.detail === 0) { send({ k: 'down', b: b.dataset.b }); send({ k: 'up', b: b.dataset.b }); } });
    }
    root.addEventListener('contextmenu', (e) => e.preventDefault());
    // a touch on the remote is not a touch on the game's controller behind it
    for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'touchend', 'mousedown', 'mouseup', 'click']) {
      host.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
    }
    root.querySelector('.tab').addEventListener('click', () => { open = true; note.set(true); draw(true); });
    root.querySelector('.away').addEventListener('click', () => REMOTE.close());
  }

  function draw(slide) {
    if (!REMOTE.mine) { if (host) host.remove(); return; }
    build();
    if (!host.isConnected) (filled || document.body).appendChild(host);
    const all = root.querySelector('.all'), remote = root.querySelector('.remote');
    all.classList.toggle('fill', !!filled);
    all.classList.toggle('gone', !ws || ws.readyState !== 1);
    root.querySelector('.tab').hidden = !!filled || open;
    remote.hidden = !filled && !open;
    remote.classList.toggle('in', !!slide);
  }

  const REMOTE = window.REMOTE = {
    mine: false,
    onchange: null,
    on(sock) {
      ws = sock;
      sock.addEventListener('message', hear);
      sock.addEventListener('open', () => draw());
      sock.addEventListener('close', () => { if (ws === sock) draw(); });
    },
    fill(el) { filled = el; open = false; note.set(false); if (host) host.remove(); draw(); },
    close() {
      if (!open) return false;
      open = false;
      note.set(false);
      draw();
      return true;
    },
  };
})();
