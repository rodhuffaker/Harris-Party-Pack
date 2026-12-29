// Game of Farms — the music: recordings, played by shared/music.js and prepared by
// tools/farms/sounds/build.py. Who wrote and played them: sounds/CREDITS.md.
//   lobby  while everyone joins, and on the end screen
//   farm   quietly under the whole game, one tune after another with a rest between them
//          (slow, simple ones on a single guitar or banjo take turns with the livelier ones)
MUSIC.define({
  lobby: { vol: 0.8, gap: 6, files: ['music/fishy-menu.mp3', 'music/back-porch.mp3'] },
  farm: { vol: 0.5, gap: 25, files: [
    'music/gone-fishin.mp3', 'music/visit-to-virginia.mp3', 'music/red-river-valley.mp3',
    'music/back-porch.mp3', 'music/not-quite-there.mp3', 'music/november-lullaby.mp3',
    'music/fishy-menu.mp3', 'music/fall-cleaning.mp3', 'music/home-on-the-range.mp3',
  ] },
});
