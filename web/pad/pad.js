// Harris Party Pack — the phone page for when no game is on. Phones wait here while the
// big screen shows the menu, and the first one is its TV remote (shared/remote.js).
// When a game's lobby opens, the big screen says where its page is, and the phone goes there.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const dec = new TextDecoder();
  let naming = false;

  function show() {
    $('who').classList.toggle('hidden', !naming);
    $('remote').classList.toggle('hidden', naming || !REMOTE.mine);
    $('wait').classList.toggle('hidden', naming || REMOTE.mine);
    $('me').textContent = $('tag').textContent = PHONE.name();
    $('you').classList.toggle('hidden', !PHONE.name());
    $('tag').classList.toggle('hidden', !PHONE.name());
  }

  // ---- your name -------------------------------------------------------------------------
  function rename() { naming = true; $('name').value = PHONE.name(); show(); $('name').focus(); }
  $('rename').addEventListener('click', rename);
  $('tag').addEventListener('click', rename);
  $('who').addEventListener('submit', (e) => {
    e.preventDefault();
    const n = $('name').value.replace(/\s+/g, ' ').trim();
    if (n) PHONE.setName(n);
    $('name').blur();
    naming = false;
    show();
  });

  // ---- the big screen -----------------------------------------------------------------------
  function connect() {
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?${PHONE.query('home')}`);
    ws.binaryType = 'arraybuffer';
    REMOTE.on(ws);
    ws.onopen = () => { $('msg').textContent = 'Waiting for a game'; };
    ws.onmessage = (e) => {
      if (typeof e.data === 'string') return;
      let m;
      try { m = JSON.parse(dec.decode(new Uint8Array(e.data))); } catch (err) { return; }
      // the phone with the remote goes first, so it's also the first at the table: the host
      if (REMOTE.mine) PHONE.follow(m); else setTimeout(() => PHONE.follow(m), 500);
    };
    ws.onclose = () => setTimeout(connect, 1500);
  }
  REMOTE.onchange = show;
  REMOTE.fill($('remote'));
  show();
  connect();
})();
