// Harris Party Pack — a phone as the TV remote, the big screen's side (the phone's
// side is remote.js). The first phone to join gets the remote and keeps it from the
// menu into a game and back. If it's gone for a minute, the next phone in line gets it.
//   TVREMOTE.on(ws)   for every page's own connection, before it sets ws.onmessage:
//                     what's about the remote never reaches the game
// Messages: the big screen asks each phone { t: 'remote', k: 'who' }, the phone answers
// { t: 'remote', k: 'hi', id }, and hears { t: 'remote', on } whenever that changes. A
// button is { t: 'remote', k: 'down' | 'up', b }. Phone pages that don't know any of this
// never answer, and never get the remote.
// The buttons do what the page's own do: PACK (pack.js), or pack-glue.js in Ricochet Rumble.
(function () {
  'use strict';
  const GONE_MS = 60000;
  const ARROWS = ['up', 'down', 'left', 'right'];
  const enc = new TextEncoder(), dec = new TextDecoder();
  const START = enc.encode('{"t":"remote"');
  const phones = new Map(); // connection number -> the phone's id, or null until it says. First come, first in line.
  let ws = null, gone = 0;
  let holder = null; // kept while the app is open
  try { holder = sessionStorage.getItem('hpp-remote'); } catch (e) { /* no storage: it goes to whoever is first on this page */ }

  function send(num, obj) {
    if (!ws || ws.readyState !== 1) return;
    const body = enc.encode(JSON.stringify(obj)), out = new Uint8Array(body.length + 1);
    out[0] = num;
    out.set(body, 1);
    ws.send(out);
  }
  const tell = (num, id) => send(num, { t: 'remote', on: id === holder });

  function hand() {
    const ids = [...phones.values()].filter(Boolean);
    if (ids.includes(holder)) { gone = 0; return; }
    gone = gone || Date.now();
    if (!ids.length || (holder && Date.now() - gone < GONE_MS)) return;
    holder = ids[0];
    gone = 0;
    try { sessionStorage.setItem('hpp-remote', holder); } catch (e) { /* fine */ }
    for (const [num, id] of phones) if (id) tell(num, id);
  }
  setInterval(hand, 5000);

  // ---- the buttons -----------------------------------------------------------------------
  let held = null; // the arrow that's down: { b, at, timer, num }
  function letGo() {
    if (!held) return;
    const { b, at, timer } = held;
    held = null;
    clearInterval(timer);
    clearTimeout(timer);
    // a game that looks once a frame has to see even the quickest tap
    setTimeout(() => { if (!held || held.b !== b) window.__packRemote(b, false); }, Math.max(0, 80 - (Date.now() - at)));
  }
  function arrow(b, num) {
    letGo();
    window.__packRemote(b, true);
    held = { b, num, at: Date.now(), timer: 0 };
    const mine = held;
    // held down: keep going (Ricochet Rumble's menus do that themselves)
    if (window.PACK.remote) held.timer = setTimeout(() => { mine.timer = setInterval(() => window.__packRemote(b, true), 130); }, 420);
  }
  let homeAt = 0;
  function press(b, num) {
    const P = window.PACK;
    if (ARROWS.includes(b)) arrow(b, num);
    else if (b === 'ok') window.__packRemote('ok', true);
    else if (b === 'back') P.back(true);
    else if (b === 'home') {
      // in the middle of a game it takes two, like Back
      if (P.playing && P.playing() && Date.now() - homeAt > 2500) { homeAt = Date.now(); P.toast('Press Home again to leave this game', 2500); } else if (P.isHome) P.back(true); else P.goHome();
    } else if (b === 'settings') P.toggleSettings();
    else if (b === 'rules') P.toggleRules();
    else if (b === 'music') P.toggleMusic();
    else if (b === 'louder') P.turnVolume(0.1);
    else if (b === 'quieter') P.turnVolume(-0.1);
  }

  function hear(e) {
    if (typeof e.data === 'string') {
      let m;
      try { m = JSON.parse(e.data); } catch (err) { return; }
      if (m.t === 'join') { phones.set(m.pad, null); send(m.pad, { t: 'remote', k: 'who' }); }
      else if (m.t === 'leave') { phones.delete(m.pad); if (held && held.num === m.pad) letGo(); hand(); }
      return;
    }
    const u8 = new Uint8Array(e.data), num = u8[0];
    if (START.some((c, i) => u8[i + 1] !== c)) return;
    e.stopImmediatePropagation();
    let m;
    try { m = JSON.parse(dec.decode(u8.subarray(1))); } catch (err) { return; }
    if (m.k === 'hi' && typeof m.id === 'string' && m.id) {
      const had = holder;
      phones.set(num, m.id.slice(0, 40));
      hand();
      if (holder === had) tell(num, phones.get(num));
    } else if (!holder || phones.get(num) !== holder) return;
    else if (m.k === 'down') press(m.b, num);
    else if (m.k === 'up' && held && held.b === m.b) letGo();
  }

  window.TVREMOTE = {
    on(sock) {
      ws = sock;
      phones.clear();
      sock.addEventListener('message', hear);
      sock.addEventListener('close', () => { if (ws === sock) { phones.clear(); letGo(); } });
    },
  };
})();
