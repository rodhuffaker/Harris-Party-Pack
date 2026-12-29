// Game of Farms — the music: recordings, played by shared/music.js and prepared by
// tools/farms/sounds/build.py. Who wrote and played them: sounds/CREDITS.md.
// One tune plays over and over, in the lobby and the game: the one picked in Settings > Sound,
// remembered on this screen. The slow, quiet ones come first, then the livelier ones.
//   FARM_TUNES.list, .value, .set(id), .play()
(function () {
  'use strict';
  const KEY = 'hpp-farms-tune';
  const list = [
    { id: 'visit-to-virginia', name: 'A Visit to Virginia', file: 'music/visit-to-virginia.mp3' },
    { id: 'red-river-valley', name: 'Red River Valley', file: 'music/red-river-valley.mp3' },
    { id: 'not-quite-there', name: 'Not Quite There', file: 'music/not-quite-there.mp3' },
    { id: 'fall-cleaning', name: 'Fall Cleaning', file: 'music/fall-cleaning.mp3' },
    { id: 'november-lullaby', name: 'November Lullaby', file: 'music/november-lullaby.mp3' },
    { id: 'home-on-the-range', name: 'Home on the Range', file: 'music/home-on-the-range.mp3' },
    { id: 'back-porch', name: 'Back Porch', file: 'music/back-porch.mp3' },
    { id: 'gone-fishin', name: 'Gone Fishin’', file: 'music/gone-fishin.mp3' },
    { id: 'fishy-menu', name: 'Beary Fishy', file: 'music/fishy-menu.mp3' },
  ];
  // gap: a breath before it starts again (seconds)
  MUSIC.define(Object.fromEntries(list.map((t) => [t.id, { vol: 0.5, gap: 4, files: [t.file] }])));
  let value = null, playing = false;
  try { value = localStorage.getItem(KEY); } catch (e) { /* private mode */ }
  if (!list.some((t) => t.id === value)) value = list[0].id;
  window.FARM_TUNES = {
    list,
    get value() { return value; },
    set(id) {
      if (!list.some((t) => t.id === id)) return;
      value = id;
      try { localStorage.setItem(KEY, id); } catch (e) { /* private mode */ }
      if (playing) MUSIC.play(value);
    },
    play(on = true) { playing = on; MUSIC.play(on ? value : ''); },
  };
})();
