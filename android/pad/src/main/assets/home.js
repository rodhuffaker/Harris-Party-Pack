// Harris Party Pad — the app's own page: who you are, then finding the party pack and
// waiting for a game. It connects to the big screen like any phone, as "pad-app", which
// is no game: whatever game has its lobby up answers with where its phone page is
// ({ t: 'reject', why: 'game', go: '/games/<id>/pad/' }), and the app opens that. The menu
// answers the same way with the pack's own phone page, /pad/.
// window.PartyPad is the app (MainActivity.kt); it answers through window.PAD.
(function () {
  'use strict';
  const APP = window.PartyPad;
  const $ = (id) => document.getElementById(id);
  const dec = new TextDecoder();
  // came back with Back: don't jump straight into the same game again
  const left = location.search === '?left';
  const S = { pack: null, ws: null, go: null, looking: false, again: 0, auto: true };

  // ---- who's playing ---------------------------------------------------------------
  // the controllers read these two, as they do in a browser (web/shared/phone.js)
  function keep() {
    localStorage.setItem('hpp-id', APP.id());
    localStorage.setItem('hpp-name', APP.name());
    $('me').textContent = APP.name();
  }
  function askName() {
    $('name').value = APP.name();
    $('main').classList.add('hidden');
    $('who').classList.remove('hidden');
    $('name').focus();
  }
  $('who').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!$('name').value.trim()) return;
    APP.setName($('name').value);
    $('name').blur();
    begin();
  });
  $('rename').addEventListener('click', () => { stop(); askName(); });

  // ---- finding the party pack --------------------------------------------------------
  function say(title, text) { $('title').textContent = title; $('text').textContent = text || ''; }
  function stop() {
    clearTimeout(S.again);
    const ws = S.ws;
    S.ws = null; S.pack = null; S.go = null;
    if (ws) ws.close();
    $('join').classList.add('hidden');
  }

  function look(all) {
    clearTimeout(S.again);
    if (S.looking) return;
    S.looking = true;
    if (!$('packs').childElementCount && !quiet) say('Looking for the party pack…');
    APP.search(!!all);
  }
  let quiet = false; // already said it isn't there: keep looking without flickering

  window.PAD = {
    found(list) {
      S.looking = false;
      if (S.pack || $('main').classList.contains('hidden')) return;
      if (list.length === 1 && S.auto) { APP.connect(list[0]); return; }
      S.auto = true;
      $('packs').replaceChildren(...list.map((a) => {
        const b = document.createElement('button');
        b.className = 'big';
        b.textContent = a.replace(/:8080$/, '');
        b.addEventListener('click', () => APP.connect(a));
        return b;
      }));
      $('more').classList.remove('hidden');
      if (list.length) { say(list.length > 1 ? 'Which one is yours?' : 'Found it', 'It’s the address under the QR code.'); return; }
      quiet = true;
      say('Can’t find the party pack', 'Open Harris Party Pack, and put this phone on the same Wi-Fi.');
      S.again = setTimeout(look, 4000);
    },
    connected(address, ok) {
      if (!ok) {
        say('Nothing at that address', 'Check it, and that this phone is on the same Wi-Fi.');
        $('more').classList.remove('hidden');
        return;
      }
      clearTimeout(S.again);
      S.pack = address;
      $('packs').replaceChildren();
      $('type').classList.add('hidden');
      $('more').classList.add('hidden');
      wait();
    },
  };

  // ---- waiting for a game -------------------------------------------------------------
  function wait() {
    say('Waiting for a game');
    const ws = new WebSocket(`ws://${location.host}/ws?id=${encodeURIComponent(APP.id())}&slot=pad-app&name=${encodeURIComponent(APP.name())}`);
    ws.binaryType = 'arraybuffer';
    S.ws = ws;
    ws.onmessage = (e) => {
      if (S.ws !== ws) return;
      let m;
      try { m = JSON.parse(typeof e.data === 'string' ? e.data : dec.decode(new Uint8Array(e.data))); } catch (err) { return; }
      if (!m || m.t !== 'reject' || m.why !== 'game' || !/^\/(games\/[a-z0-9_-]+\/)?pad\/$/.test(m.go)) return;
      // on the menu, the party pack's phone page is where to wait (and the first phone's TV remote)
      if (left && m.go !== '/pad/' && (!S.go || S.go === m.go)) {
        S.go = m.go;
        say('A game is on');
        $('join').classList.remove('hidden');
      } else location.href = m.go;
    };
    // the big screen closed, or the Wi-Fi dropped: find it again
    ws.onclose = () => { if (S.ws !== ws) return; stop(); S.again = setTimeout(look, 1500); };
  }
  $('join').addEventListener('click', () => { if (S.go) location.href = S.go; });

  $('again').addEventListener('click', () => { quiet = false; $('packs').replaceChildren(); look(true); });
  $('typing').addEventListener('click', () => { $('type').classList.toggle('hidden'); if (!$('type').classList.contains('hidden')) $('address').focus(); });
  $('type').addEventListener('submit', (e) => {
    e.preventDefault();
    clearTimeout(S.again);
    $('address').blur();
    say('Connecting…');
    APP.connect($('address').value);
  });

  // ---- a new version of the app ----------------------------------------------------------
  // (rare: the games come from the big screen, so only changes to the app itself need one)
  const REPO = 'trout1758-cpu/Harris-Party-Pack';
  fetch(`https://api.github.com/repos/${REPO}/releases/tags/pad-latest`).then((r) => r.json()).then((r) => {
    const build = Number((/build (\d+)/.exec(r.name || '') || [])[1]);
    if (build > APP.build() && APP.build() > 1) $('update').classList.remove('hidden');
  }).catch(() => { /* no internet here: fine */ });
  $('update').addEventListener('click', () => APP.openLink(`https://github.com/${REPO}/releases/download/pad-latest/HarrisPartyPad.apk`));

  // ---- start -----------------------------------------------------------------------------
  function begin() {
    keep();
    $('who').classList.add('hidden');
    $('main').classList.remove('hidden');
    look();
  }
  if (APP.name()) begin(); else askName();
})();
