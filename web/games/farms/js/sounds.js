// Game of Farms — recorded sounds, for what a tune can't say: axes in wood and trees coming
// down. The clips are Settlers' own (who made them: games/settlers/sounds/CREDITS.md).
(function () {
  'use strict';
  const DIR = '../settlers/sounds/';
  const TAKES = { chop: ['hammer1', 'hammer2', 'hammer3', 'hammer4'], crash: ['slam1', 'slam2'] };
  const clips = {}, next = {};
  for (const list of Object.values(TAKES)) for (const f of list) { clips[f] = new Audio(`${DIR}${f}.mp3`); clips[f].preload = 'auto'; }
  // loud: 0 to 1, on top of the pack's own volume. Quiet while the pack's music is off, like the stings.
  function play(name, loud = 1) {
    if (!MUSIC.on) return;
    const list = TAKES[name];
    if (!list) return;
    const i = next[name] = ((next[name] || 0) + 1) % list.length;
    const a = clips[list[i]].cloneNode();
    let v = 0.8;
    try { const s = localStorage.getItem('hpp-volume'); if (s !== null) v = +s || 0; } catch (e) { /* private mode */ }
    a.volume = Math.max(0, Math.min(1, v * loud));
    a.play().catch(() => {});   // (nobody has touched the page yet)
  }
  window.FARM_SOUNDS = { play };
})();
