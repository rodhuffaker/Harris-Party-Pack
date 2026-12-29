// Game of Farms — the sound effects: recordings of dice, cards, coins, tractors and the farm
// itself (../sounds, built by tools/farms/sounds/build.py; who made them: sounds/CREDITS.md).
//
//   FARM_SOUNDS.play(name, loud)    a sound; ones with several takes never play the same one twice
//                                   running. loud: 0 to 1. A name it doesn't know stays silent.
//   FARM_SOUNDS.engine(secs, kind)  a machine running for that long: 'truck', 'tractor' or
//                                   'harvester'. It pulls away and pulls up by itself, and asking
//                                   again while it's running keeps it going.
//   FARM_SOUNDS.on, set(bool)       Settings > Sound effects (remembered on this screen)
//   FARM_SOUNDS.outside(bool)       the quiet birdsong over the farms, during a game
(function () {
  'use strict';
  const DIR = 'sounds/', KEY = 'hpp-farms-sounds';
  // how many takes of each there are (name1.mp3, name2.mp3...; a single one is name.mp3)
  const TAKES = {
    // on the table
    dice: 3, settle: 2, square: 3, card: 3, paper: 2, deal: 2, trade: 2,
    // money
    coin: 3, coins: 2, buy: 3, pay: 2,
    // on the farm
    chop: 4, crash: 2, plant: 3, reap: 3, bale: 2, pick: 3, moo: 3,
    rain: 1, hail: 1, bugs: 1, pop: 3, gear: 2,
    // a few notes on the banjo
    turn: 2, start: 1, newyear: 1, win: 1,
    // these go on and on
    truck: 1, tractor: 1, harvester: 1, birds: 1,
  };
  const TUNED = new Set(['turn', 'start', 'newyear', 'win']);   // these stay in tune
  const OVER = { start: 2.5, newyear: 3, win: 6 };              // the music makes room for these (seconds)
  const LOOP_PAD = 0.5;       // the loops carry half a second of themselves at both ends (see build.py)

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } },
  };
  // the pack's Settings > Volume
  const volume = () => { const v = store.get('hpp-volume'); return v === null ? 0.8 : Math.max(0, Math.min(1, +v || 0)); };

  const AC = window.AudioContext || window.webkitAudioContext;
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const clips = {}, last = {};
  let ctx = null, master = null, birds = null, wantBirds = false, motor = null;

  // fetched and decoded straight away, so the first throw already has its sound
  const files = Object.entries(TAKES).flatMap(([name, n]) => (n === 1 ? [name] : Array.from({ length: n }, (_, i) => name + (i + 1))));
  const decoder = Offline ? new Offline(2, 1, 44100) : null;
  const ready = Promise.all(files.map(async (f) => {
    try {
      const r = await fetch(`${DIR}${f}.mp3`);
      if (!r.ok || !decoder) return;
      const data = await r.arrayBuffer();
      clips[f] = await new Promise((ok, no) => { const p = decoder.decodeAudioData(data, ok, no); if (p) p.catch(no); });
      if (f === 'birds') sing();
    } catch (e) { /* a missing sound never stops the game */ }
  }));

  // browsers keep sound locked until somebody touches the page; the apps don't
  function unlock() {
    if (!ctx) {
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = level();
      // several things landing at once stay clear instead of crackling
      const limit = ctx.createDynamicsCompressor();
      limit.threshold.value = -8; limit.ratio.value = 12; limit.attack.value = 0.002; limit.release.value = 0.15;
      master.connect(limit).connect(ctx.destination);
    }
    if (ctx.state !== 'running') ctx.resume().then(sing, () => {}); else sing();
  }
  for (const ev of ['pointerdown', 'keydown', 'touchend']) document.addEventListener(ev, unlock, true);
  setTimeout(unlock, 0);

  const level = () => (S.on ? volume() : 0);
  function relevel() { if (ctx) master.gain.setTargetAtTime(level(), ctx.currentTime, 0.05); }
  const live = () => ctx && ctx.state === 'running';

  function play(name, loud = 1) {
    const n = Object.prototype.hasOwnProperty.call(TAKES, name) ? TAKES[name] : 0;
    if (!n || !S.on || !live()) return;
    const was = last[name] || { take: -1, at: -1 }, now = ctx.currentTime;
    if (now - was.at < 0.05) return;                 // two at the very same moment are just one
    let take = Math.floor(Math.random() * (n - (n > 1 && was.take >= 0 ? 1 : 0)));
    if (n > 1 && was.take >= 0 && take >= was.take) take++;
    const clip = clips[n === 1 ? name : name + (take + 1)];
    if (!clip) return;
    last[name] = { take, at: now };
    relevel();
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = clip;
    // no two are quite alike (the die keeps time with the die you see)
    if (!TUNED.has(name) && name !== 'dice') src.playbackRate.value = 0.96 + Math.random() * 0.08;
    g.gain.value = Math.max(0, Math.min(1, loud));
    src.connect(g).connect(master);
    src.start();
    if (OVER[name] && window.MUSIC && MUSIC.duck) MUSIC.duck(OVER[name]);
  }

  function loop(clip, to) {
    const src = ctx.createBufferSource();
    src.buffer = clip; src.loop = true;
    src.loopStart = LOOP_PAD; src.loopEnd = clip.duration - LOOP_PAD;
    src.connect(to);
    src.start(0, LOOP_PAD + Math.random() * (src.loopEnd - LOOP_PAD));
    return src;
  }

  // one machine at a time: it pulls away, runs, and dies down when nobody asks for more
  const FADE = 0.35;
  const SHIFT = 1.1;          // the truck labours away in low gear for this long, then the driver changes up
  function engine(secs, kind = 'tractor') {
    const clip = kind === 'truck' || kind === 'tractor' || kind === 'harvester' ? clips[kind] : null;
    if (!clip || !S.on || !live() || !(secs > 0)) return;
    const t = ctx.currentTime, end = t + secs, truck = kind === 'truck';
    if (motor && (motor.kind !== kind || t > motor.end)) stop();
    if (!motor) {
      const g = ctx.createGain(), src = loop(clip, g);
      g.connect(master);
      g.gain.setValueAtTime(0, t);
      src.playbackRate.setValueAtTime(truck ? 0.6 : 0.8, t);
      motor = { kind, g, src, end, start: t };
      src.onended = () => g.disconnect();
      if (truck) { const m = motor; setTimeout(() => shift(m), SHIFT * 1000); }
    }
    motor.end = Math.max(motor.end, end);
    motor.g.gain.cancelScheduledValues(t); motor.src.playbackRate.cancelScheduledValues(t);
    motor.g.gain.setTargetAtTime(1, t, 0.12);
    if (!truck) motor.src.playbackRate.setTargetAtTime(1, t, 0.4);
    else if (motor.second) motor.src.playbackRate.setTargetAtTime(1.05, t, 0.9);
    else motor.src.playbackRate.setTargetAtTime(1.2, t, 0.5);
    relevel();
    pullUp(motor);
  }
  function pullUp(m) {
    m.g.gain.setTargetAtTime(0, m.end, FADE);
    m.src.playbackRate.setTargetAtTime(m.kind === 'truck' ? 0.5 : 0.72, m.end, FADE);
    m.src.stop(m.end + FADE * 6);
  }
  // off the gas, the stick goes across, and on again (unless it's nearly there already)
  function shift(m) {
    const t = ctx.currentTime, vol = m.g.gain, speed = m.src.playbackRate;
    if (motor !== m || m.end < t + 0.35) return;
    m.second = true;
    play('gear', 0.8);
    vol.cancelScheduledValues(t); speed.cancelScheduledValues(t);
    vol.setTargetAtTime(0.55, t, 0.04); vol.setTargetAtTime(1, t + 0.2, 0.1);
    speed.setTargetAtTime(0.78, t, 0.07); speed.setTargetAtTime(1.05, t + 0.2, 0.9);
    pullUp(m);
  }
  function stop() {
    if (!motor) return;
    const t = ctx.currentTime;
    motor.g.gain.cancelScheduledValues(t);
    motor.g.gain.setTargetAtTime(0, t, 0.08);
    motor.src.stop(t + 0.5);
    motor = null;
  }

  function sing() {
    if (!live()) return;
    if (!birds && wantBirds && clips.birds) { const g = ctx.createGain(); g.gain.value = 0; g.connect(master); birds = { g, src: loop(clips.birds, g) }; }
    if (birds) birds.g.gain.setTargetAtTime(wantBirds ? 1 : 0, ctx.currentTime, 1.5);
  }

  const S = window.FARM_SOUNDS = {
    TAKES, ready, play,
    engine: (secs, kind) => engine(secs, kind),
    on: store.get(KEY) !== 'off',
    set(on) { S.on = !!on; store.set(KEY, S.on ? 'on' : 'off'); relevel(); if (!S.on) stop(); },
    refresh: relevel,
    outside(on) { if (wantBirds !== !!on) { wantBirds = !!on; sing(); } },
    debug: () => ({ state: ctx && ctx.state, loaded: Object.keys(clips).length, files: files.length, motor: motor && live() && ctx.currentTime < motor.end ? motor.kind : null, birds: !!birds && wantBirds, last: Object.assign({}, last) }),
  };
})();
