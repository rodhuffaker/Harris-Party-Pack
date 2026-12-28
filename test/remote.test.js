'use strict';
// A phone as the TV remote: the big screen's side (web/shared/tvremote.js), over the real relay.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { start } = require('../app/lib/server.js');

const WEB = path.join(__dirname, '../web');
const CODE = fs.readFileSync(path.join(WEB, 'shared/tvremote.js'), 'utf8');
const enc = new TextEncoder(), dec = new TextDecoder();
const open = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(what, fn) {
  for (let i = 0; i < 200; i++) { if (fn()) return; await wait(10); }
  throw new Error('waited for ' + what);
}

// a big screen's page; memory is its sessionStorage, which outlives the page
function screen(port, memory, clock = Date) {
  const did = [], reached = [];
  let playing = false, tick = null;
  const win = {
    __packRemote: (k, down) => did.push(k + (down ? '' : ' up')),
    PACK: { remote() {}, playing: () => playing, back: () => did.push('back'), goHome: () => did.push('home'), toast: (t) => did.push(t), turnVolume: (v) => did.push('volume ' + v) },
  };
  vm.runInNewContext(CODE, {
    window: win, TextEncoder, TextDecoder, Uint8Array, setTimeout, clearTimeout, clearInterval, Date: clock,
    setInterval: (f, ms) => { if (ms === 5000) { tick = f; return 0; } return setInterval(f, ms); },
    sessionStorage: { getItem: (k) => memory[k] ?? null, setItem: (k, v) => { memory[k] = v; } },
  });
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?role=game`);
  open.push(ws);
  ws.binaryType = 'arraybuffer';
  win.TVREMOTE.on(ws);
  ws.onmessage = (e) => { if (typeof e.data !== 'string') reached.push(dec.decode(new Uint8Array(e.data).subarray(1))); };
  return { ws, did, reached, play: (on) => { playing = on; }, tick: () => tick() };
}
async function phone(port, id) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?id=${id}&slot=home&name=x`);
  open.push(ws);
  ws.binaryType = 'arraybuffer';
  const p = { ws, on: null, say: (o) => ws.send(enc.encode(JSON.stringify(o))), press: (b) => p.say({ t: 'remote', k: 'down', b }) };
  ws.onmessage = (e) => {
    const m = JSON.parse(dec.decode(new Uint8Array(e.data)));
    if (m.k === 'who') p.say({ t: 'remote', k: 'hi', id }); else p.on = m.on;
  };
  await new Promise((ok) => { ws.onopen = ok; });
  return p;
}

test('the first phone gets the remote, keeps it from page to page, and hands it on when it’s gone', async (t) => {
  const { server, port } = await start({ root: () => WEB, ports: [18200, 18290], host: '127.0.0.1' });
  t.after(() => { for (const ws of open) ws.close(); server.close(); });
  const memory = {};
  let now = 1e6;
  const clock = { now: () => now };
  let tv = screen(port, memory, clock);
  const a = await phone(port, 'aaa');
  await until('the remote', () => a.on === true);
  const b = await phone(port, 'bbb');
  await until('an answer', () => b.on === false);

  b.press('ok'); // not its remote
  a.press('ok'); a.press('back'); a.press('louder');
  await until('the buttons', () => tv.did.length >= 3);
  assert.deepEqual(tv.did, ['ok', 'back', 'volume 0.1']);

  // everything else still reaches the game, and nothing about the remote does
  a.say({ t: 'act', n: 1 });
  await until('the game’s message', () => tv.reached.length);
  assert.deepEqual(tv.reached, ['{"t":"act","n":1}']);

  // in a game, Home takes two presses
  tv.did.length = 0;
  tv.play(true);
  a.press('home');
  await until('the question', () => tv.did.length);
  assert.match(tv.did[0], /again/);
  a.press('home');
  await until('home', () => tv.did.length === 2);
  assert.equal(tv.did[1], 'home');

  // an arrow held down repeats, and stops when it's let go
  tv.did.length = 0;
  a.press('down');
  await wait(800);
  a.say({ t: 'remote', k: 'up', b: 'down' });
  await until('the arrow to come up', () => tv.did.includes('down up'));
  const n = tv.did.length;
  assert.ok(n >= 3, tv.did.join());
  await wait(300);
  assert.equal(tv.did.length, n);

  // the big screen opens another page: same phone, though the other is there too
  a.on = b.on = null;
  tv = screen(port, memory, clock);
  await until('both answers', () => a.on !== null && b.on !== null);
  assert.deepEqual([a.on, b.on], [true, false]);

  // gone for a moment: still its remote. Gone for a minute: the next phone's.
  a.ws.close();
  await wait(100);
  now += 30000; tv.tick(); await wait(50);
  assert.equal(b.on, false);
  now += 31000; tv.tick();
  await until('the remote', () => b.on === true);
});

test('every page that has phones has the remote', () => {
  const read = (f) => fs.readFileSync(path.join(WEB, f), 'utf8');
  assert.match(read('index.html'), /shared\/tvremote\.js/);
  assert.match(read('pad/index.html'), /shared\/remote\.js/);
  for (const g of fs.readdirSync(path.join(WEB, 'games'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)) {
    assert.match(read(`games/${g}/index.html`), /shared\/tvremote\.js/, g);
    assert.match(read(`games/${g}/pad/index.html`), /shared\/remote\.js/, g);
    assert.match(read(`games/${g}/pad/pad.js`), /REMOTE\.on\(/, g);
  }
});
