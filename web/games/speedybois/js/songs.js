// Speedy Bois — the music (original tunes, played by shared/music.js).
//   lobby  "Shoelaces"      everyone tying up and picking hats
//   race   "Go Go Gone"     flat out; hurry() adds to it when the frame starts closing
//   stings: go, round, win
MUSIC.define({
  lobby: {
    bpm: 112, swing: 0.12, vol: 0.8,
    chords: ['C', 'Am7', 'Dm7', 'G7', 'C', 'Em7', 'F', 'G7'],
    keys: '..x...x...x..x..',
    bass: '0 . . 0 . . 2 . 0^ . 2 . 0 . 1 .',
    drums: { k: 'x.....x.x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.xx' },
    lead: [
      'E5 . G5 . . E5 . C5 . . D5 . E5 - . .', 'C5 . E5 . . C5 . A4 . . B4 . C5 - . .', 'D5 . F5 . . D5 . A4 . . D5 . F5 - . .', 'G5 . F5 . D5 . B4 . G4 - - . . . . .',
      'E5 . G5 . . E5 . C5 . . D5 . E5 - . .', 'G5 . B5 . . G5 . E5 . . D5 . B4 - . .', 'A4 . C5 . F5 . . E5 . C5 . . A4 - . .', 'B4 . D5 . G5 - - . . . . . . . . .',
      '. . . . . . . . . . . . . . . .', '. . . . . . . . . . . . . . . .', '. . . . . . . . . . . . . . . .', '. . . . . . . . . . . . . . . .',
    ],
  },
  race: {
    bpm: 168, vol: 0.85,
    chords: ['Am', 'Am', 'F', 'G', 'Am', 'Am', 'F', 'E7'],
    keys: '..x...x...x...x.',
    bass: '0 . 0 0^ 0 . 2 . 0 . 0 0^ 2 . 1 .',
    drums: { k: 'x...x...x...x...', s: '....x.......x..x', h: '..x...x...x...x.', sh: 'xoxoxoxoxoxoxoxo' },
    lead: [
      'A4 . C5 . E5 . . E5 . D5 . C5 D5 - . .', 'A4 . C5 . E5 . . A5 . G5 . E5 G5 - . .', 'F5 . . E5 . . C5 . F5 . . E5 . . C5 .', 'D5 . E5 . D5 . B4 . G4 - . . B4 - . .',
      'A4 . C5 . E5 . . E5 . D5 . C5 D5 - . .', 'E5 . G5 . A5 . . C6 . B5 . A5 G5 - . .', 'A5 . . G5 . . F5 . C5 . . F5 . . A5 .', 'G#5 . B5 . E5 - . . E5 . G#5 . B5 - . .',
      'C5 . C5 . . A4 . . C5 . D5 . . E5 . .', 'E5 - - . D5 . C5 . A4 - - . . . . .', 'A4 . A4 . . F4 . . A4 . C5 . . F5 . .', 'G5 - - . F5 . D5 . B4 - - . . . . .',
      '. . . . . . . . . . . . . . . .', '. . . . . . . . . . . . . . . .', 'F5 . E5 . C5 . A4 . F5 . E5 . C5 . A4 .', 'E5 . D5 . B4 . G#4 . E5 - - - . . . .',
    ],
    hurry: { drums: { k: 'x.x.x.x.x.x.x.x.', h: 'xxxxxxxxxxxxxxxx' }, speed: 1.1 },
  },
  round: { bpm: 170, notes: [[0, 'lead', 'C5', 2], [2, 'lead', 'E5', 2], [4, 'lead', 'G5', 2], [6, 'lead', 'C6', 6], [6, 'keys', ['C4', 'E4', 'G4'], 6], [0, 'kick', 'C2', 1], [6, 'crash', 'C4', 6]] },
  win: { bpm: 160, notes: [[0, 'lead', 'G4', 1], [1, 'lead', 'G4', 1], [2, 'lead', 'G4', 2], [4, 'lead', 'C5', 3], [7, 'lead', 'E5', 1], [8, 'lead', 'G5', 3], [11, 'lead', 'E5', 1], [12, 'lead', 'G5', 2], [14, 'lead', 'C6', 10], [4, 'keys', ['C4', 'E4', 'G4'], 4], [8, 'keys', ['F4', 'A4', 'C5'], 4], [12, 'keys', ['G4', 'B4', 'D5'], 2], [14, 'keys', ['C4', 'E4', 'G4', 'C5'], 10], [14, 'crash', 'C4', 8], [4, 'kick', 'C2', 1], [8, 'kick', 'C2', 1], [12, 'snare', 'C2', 1], [14, 'kick', 'C2', 1]] },
});
