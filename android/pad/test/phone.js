// The whole app on an Android phone (an emulator, or one plugged in) against the real party
// pack: finding it, joining each game as the same player, sensors, leaving and coming back.
//   node android/pad/test/phone.js <debug apk> [folder for screenshots]
// Needs adb, playwright-core and Chrome (CHROME=/path); see .github/workflows/pad.yml.
'use strict';
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { chromium } = require('playwright-core');
const server = require('../../../app/lib/server.js');

const APP = 'com.harrispartypack.pad';
const [apk, shots = 'pad-shots'] = process.argv.slice(2);
const adb = (...a) => execFileSync('adb', a, { maxBuffer: 1 << 26, timeout: 120000 });
const sh = (...a) => adb('shell', ...a).toString().trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(what, fn, ms = 40000) {
  const end = Date.now() + ms;
  let last;
  while (Date.now() < end) {
    try { last = await fn(); if (last) return last; } catch (e) { last = e.message; }
    await sleep(400);
  }
  throw new Error(`waited for ${what}; last: ${last}`);
}

// run something in the app's page (debug builds allow it)
async function page(code) {
  const pid = sh('pidof', APP);
  adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${pid}`);
  const [t] = await (await fetch('http://127.0.0.1:9333/json')).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  try {
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('devtools')); });
    const answer = new Promise((ok, no) => {
      ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id === 1) ok(m); };
      ws.onclose = () => no(new Error('page left'));
      setTimeout(() => no(new Error('no answer')), 15000);
    });
    ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: code, awaitPromise: true, returnByValue: true, userGesture: true } }));
    const { result } = await answer;
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception.description);
    return result.result.value;
  } finally { ws.close(); }
}
const text = () => page('document.body.innerText');
const shot = (name) => fs.writeFileSync(path.join(shots, name + '.png'), adb('exec-out', 'screencap', '-p'));
const launch = () => sh('am', 'start', '-W', '-n', `${APP}/.MainActivity`);
function tapButton(label) {
  sh('uiautomator', 'dump', '/sdcard/ui.xml');
  const m = new RegExp(`text="${label}"[^>]*bounds="\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]"`, 'i').exec(sh('cat', '/sdcard/ui.xml'));
  if (!m) return false;
  sh('input', 'tap', String((+m[1] + +m[3]) >> 1), String((+m[2] + +m[4]) >> 1));
  return true;
}
// which window has the phone's attention, and the words on it: the job log is all there is to go by
function onPhone() {
  sh('uiautomator', 'dump', '/sdcard/ui.xml');
  const words = [...sh('cat', '/sdcard/ui.xml').matchAll(/(?:text|content-desc)="([^"]+)"/g)].map((m) => m[1]);
  return `${sh('dumpsys window | grep mCurrentFocus').trim()} ${JSON.stringify(words.slice(0, 30))}`;
}
// a finger on something in the page
async function tap(sel) {
  const [x, y] = await page(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [(r.x + r.width / 2) * devicePixelRatio, (r.y + r.height / 2) * devicePixelRatio]; })()`);
  sh('input', 'tap', String(Math.round(x)), String(Math.round(y)));
}
const step = (s) => console.log('  ok  ' + s);

(async () => {
  fs.mkdirSync(shots, { recursive: true });
  const { port } = await server.start({ root: () => path.join(__dirname, '../../../web') });
  const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] });
  const tv = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const show = (p) => tv.goto(`http://localhost:${port}${p}`);
  const onTv = (s) => until(`"${s}" on the big screen`, () => tv.evaluate((n) => document.body.innerText.toLowerCase().includes(n) || [...document.querySelectorAll('input')].some((i) => i.value.toLowerCase() === n), s.toLowerCase()));

  // now and then an emulator starts with Wi-Fi that reaches nothing: turn it off and on again
  if (sh('getprop', 'ro.kernel.qemu') === '1' || /ranchu|goldfish/.test(sh('getprop', 'ro.hardware'))) {
    await until('Wi-Fi that works', async () => {
      if (/ 1 received/.test(sh('ping -c 1 -W 2 -I wlan0 10.0.2.2; true'))) return true;
      console.log('      (turning the emulator’s Wi-Fi off and on)');
      sh('svc wifi disable; sleep 2; svc wifi enable; sleep 8');
      return false;
    }, 120000);
  }
  adb('install', '-r', apk);
  sh('pm', 'clear', APP);
  sh('settings', 'put', 'secure', 'show_ime_with_hard_keyboard', '1'); // an emulator counts as having a real one
  await show('/');
  launch();
  await until('the name form', async () => /your name/i.test(await text()));
  const tall = await page('innerHeight');
  await until('the keyboard, and the page making room for it', async () => {
    tapButton('Got it'); // Android's own "Viewing full screen" note, the first time any app is
    await tap('#name');
    await sleep(2500);
    return (await page('innerHeight')) < tall - 100;
  });
  await sleep(1000);
  shot('1-name');
  await until('the typed name', async () => {
    if ((await page('document.querySelector("#name").value')) === 'Nathan') return true;
    tapButton('Got it'); // the note can come back, and takes the typing
    await tap('#name');
    await page('document.querySelector("#name").value = "", 1');
    sh('input', 'text', 'Nathan');
    await sleep(1500);
    if ((await page('document.querySelector("#name").value')) === 'Nathan') return true;
    console.log('      (the typing went elsewhere:', JSON.stringify(await page('[document.querySelector("#name").value, document.activeElement.id, document.hasFocus(), innerHeight]')), onPhone() + ')');
    return false;
  });
  await until('the party pack', async () => {
    const t = await text();
    if (/your name/i.test(t)) { sh('input', 'keyevent', '66'); await sleep(1500); }
    // an emulator can reach this computer at two addresses: either will do
    if (/which one is yours/i.test(t)) await tap('#packs button');
    return (await page('location.pathname')) === '/pad/';
  });
  await until('the TV remote', () => page('REMOTE.mine'));
  await sleep(2000);
  shot('2-remote');
  const id = await page('PartyPad.id()');
  assert.match(id, /^[0-9a-f]{20}$/);
  step('asks for a name once, and finds the party pack by itself');

  // the first phone is the TV remote: into the first game on the shelf and home again, by touch
  const key = async (b) => {
    const [x, y] = await page(`(() => { const r = document.querySelector('#tv-remote').shadowRoot.querySelector('${b}').getBoundingClientRect(); return [(r.x + r.width / 2) * devicePixelRatio, (r.y + r.height / 2) * devicePixelRatio]; })()`);
    sh('input', 'tap', String(Math.round(x)), String(Math.round(y)));
    await sleep(700);
  };
  await until('the remote to move the highlight', async () => {
    tapButton('Got it');
    await key('[data-b=down]');
    return tv.evaluate(() => document.activeElement.classList.contains('box'));
  });
  await key('[data-b=ok]');
  await key('[data-b=ok]');
  await until('a game on the big screen', () => /\/games\//.test(tv.url()));
  await until('the remote’s tab on the game’s controller', () => page("/games/.test(location.pathname) && REMOTE.mine && !document.querySelector('#tv-remote').shadowRoot.querySelector('.tab').hidden"));
  await sleep(3000);
  shot('2-tab');
  await key('.tab');
  await until('the remote, open', () => page("!document.querySelector('#tv-remote').shadowRoot.querySelector('.remote').hidden"));
  sh('input', 'keyevent', '4');
  await until('Back to put it away', () => page("document.querySelector('#tv-remote').shadowRoot.querySelector('.remote').hidden"));
  await key('.tab');
  await key('[data-b=home]');
  await until('the menu', async () => new URL(tv.url()).pathname === '/' && (await page('location.pathname')) === '/pad/');
  step('is the TV remote: opens a game from the menu, and goes home again');

  for (const g of ['farms', 'cutitout', 'settlers', 'westbound', 'garbageband', 'alcatraz', 'speedybois']) {
    await show(`/games/${g}/`);
    await until(`the ${g} controller`, async () => (await page('location.pathname')) === `/games/${g}/pad/`);
    if (g === 'garbageband') await until('a seat', async () => /Nathan/.test(await text())); else await onTv('Nathan');
    await sleep(5000); // an emulator draws late
    shot('3-' + g);
    step(`joins ${g} without a scan or a tap`);
  }

  await show('/games/ricochet/');
  await until('the ricochet controller', async () => (await page('location.pathname')) === '/games/ricochet/pad/');
  await tv.getByText('Play', { exact: true }).first().click();
  await onTv('Nathan');
  await sleep(6000);
  shot('3-ricochet');
  step('joins ricochet under the player’s own name');

  // the same player after the app is closed and everything a browser keeps is gone
  await show('/games/farms/');
  await onTv('Nathan');
  await page('localStorage.clear(), sessionStorage.clear(), 1');
  sh('am', 'force-stop', APP);
  await sleep(6000);
  launch();
  await until('the farms controller', async () => (await page('location.pathname')) === '/games/farms/pad/');
  assert.equal(await until('its script', () => page('window.PHONE && PHONE.id')), id);
  await until('the seats', () => page('document.querySelectorAll("#who li").length'));
  assert.equal(await page('document.querySelectorAll("#who li").length'), 1, 'took a second seat');
  step('is the same player, in the same seat, after closing the app and clearing its web data');

  // the phone's sensors, with the ordinary web calls
  assert.equal(await page('isSecureContext'), true);
  await page(`new Promise((ok, no) => { addEventListener('devicemotion', (e) => { if (e.accelerationIncludingGravity && e.accelerationIncludingGravity.x !== null) ok(1); }); setTimeout(() => no(new Error('no motion')), 8000); })`);
  step('motion');
  // Android asks the first time: allow it
  await page(`navigator.mediaDevices.getUserMedia({ audio: true }).then((s) => { window.MIC = s.getAudioTracks()[0].label || 'mic'; }, (e) => { window.MIC = 'error ' + e; }), 1`);
  await until('Android’s microphone question', () => {
    tapButton('Got it'); // the full screen note can come back, over the question
    return tapButton('(?:While using the app|Allow)');
  });
  assert.doesNotMatch(await until('the microphone', () => page('window.MIC')), /^error/);
  step('microphone, after Android asks');
  sh('pm', 'grant', APP, 'android.permission.CAMERA');
  await page(`navigator.mediaDevices.getUserMedia({ video: true }).then((s) => { window.CAM = 'camera'; s.getTracks().forEach((t) => t.stop()); }, (e) => { window.CAM = 'error ' + e; }), 1`);
  assert.equal(await until('the camera', () => page('window.CAM')), 'camera');
  step('camera');
  assert.equal(await page(`PartyPad.saveFile('A song.wav', 'audio/wav', btoa('RIFF'))`), true);
  assert.match(sh('ls', '/sdcard/Download'), /A song\.wav/);
  step('saves a recording to Downloads');

  // Back asks, leaves, and doesn't jump straight back in
  sh('input', 'keyevent', '4');
  await until('the question', () => tapButton('Leave'));
  await until('the app’s own page', async () => /a game is on/i.test(await text()));
  shot('4-left');
  await tap('#join');
  await until('the game again', async () => (await page('location.pathname')) === '/games/farms/pad/');
  await onTv('Nathan');
  step('Back leaves the game, and Join goes back to it');

  await browser.close();
  console.log('\nall good');
  process.exit(0);
})().catch((e) => {
  console.error('FAIL ', e);
  try { console.error(sh('logcat -d -s PartyPad | tail -12; ip -4 addr | grep inet; dumpsys connectivity | grep "NetworkAgentInfo{" | cut -c1-300')); } catch (x) { /* no phone */ }
  try { console.error('on the phone:', onPhone()); } catch (x) { /* no phone */ }
  try { console.error('knock:', sh('echo | nc -w 3 10.0.2.2 8080; echo $?')); } catch (x) { console.error('knock failed'); }
  try { shot('failed'); fs.writeFileSync(path.join(shots, 'logcat.txt'), adb('logcat', '-d', '-t', '1500')); } catch (x) { /* no phone */ }
  text().then((t) => console.error('the page said:', t)).catch(() => {}).finally(() => process.exit(1));
});
