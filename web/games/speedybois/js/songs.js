// Speedy Bois — the music (original tunes, played by shared/music.js).
//   lobby  "Dead Drop"       fingers snapping under a streetlight
//   race   "Rooftop Chase"   flat out in a minor key; hurry() adds to it when the frame starts closing
//   stings: round, win
MUSIC.define({
  lobby: {
    bpm: 104, swing: 0.2, vol: 0.85,
    chords: ['Dm', 'Dm6', 'Gm7', 'A7', 'Dm', 'Bb7', 'Em7b5', 'A7'],
    keys: '......x.......x.',
    bass: '0 . . . 1 . . . 2 . . . 3 . 2 .',
    drums: { k: 'x.........x.....', c: '....x.......x...', h: 'x...x.x.x...x.x.' },
    lead: [
      '. . D5 - . F5 . E5 . . D5 . A4 - - .', '. . . . B4 . D5 . C#5 . D5 - - . . .', '. . G4 - . Bb4 . D5 . . F5 . D5 - - .', 'E5 . Eb5 . E5 . C#5 . A4 - - - . . . .',
      '. . D5 - . F5 . A5 . . G#5 . A5 - - .', 'F5 . . D5 . . Bb4 . Ab4 - - . . . . .', 'G4 . Bb4 . E5 . D5 . . . Bb4 . G4 - . .', 'A4 - . C#5 . . E5 . G5 - - - . . . .',
      '. . . . . . . . . . . . . . . .', '. . . . . . . . . . . . . . . .', '. . . . . . . . . . . . . . . .', '. . . . . . . . . . . . . . . .',
    ],
  },
  race: {
    bpm: 164, vol: 0.85,
    chords: ['Dm', 'Dm', 'Bb', 'A7', 'Dm', 'Gm', 'Bb', 'A7'],
    keys: 'x..x..x.....x...',
    bass: '0 0 . 0 0 . 0^ . 0 0 . 0 2 . 1 .',
    drums: { k: 'x..x..x.x..x....', s: '....x.......x...', h: 'x.xxx.xxx.xxx.xx' },
    lead: [
      'D5 . . D5 . . F5 . E5 . D5 . A4 - . .', 'D5 . . D5 . . F5 . G#5 - A5 - - . . .', 'Bb5 . . A5 . . F5 . D5 . . F5 . . Bb4 .', 'C#5 . E5 . G5 . E5 . A5 - - . . . . .',
      'D6 . . C6 . . A5 . F5 . A5 . D5 - . .', 'G5 . . Bb5 . . A5 . G5 . F5 . D5 - . .', 'F5 . E5 . F5 . D5 . Bb4 . D5 . F5 . Bb5 .', 'A5 . G#5 . A5 . E5 . C#5 - - . . . . .',
      'A4 - - . . . F4 . G4 . G#4 . A4 - . .', '. . D5 . . C5 . . A4 - - . . . . .', 'Bb4 - - . . . D5 . F5 . E5 . D5 - . .', 'C#5 - - . Bb4 . A4 - - . . . . . . .',
      '. . . . . . . . . . . . . . . .', '. . . . . . . . . . . . . . . .', 'D5 . Bb4 . F4 . Bb4 . D5 . F5 . D5 . F5 .', 'E5 . C#5 . A4 . C#5 . E5 - - - . . . .',
    ],
    hurry: { drums: { k: 'x.x.x.x.x.x.x.x.', h: 'xxxxxxxxxxxxxxxx' }, speed: 1.1 },
  },
  round: { bpm: 160, notes: [[0, 'lead', 'A4', 1], [1, 'lead', 'A4', 1], [2, 'lead', 'D5', 3], [5, 'lead', 'F5', 1], [6, 'lead', 'A5', 7], [2, 'keys', ['D4', 'F4', 'A4'], 3], [6, 'keys', ['D4', 'F4', 'A4', 'D5'], 7], [0, 'kick', 'C2', 1], [6, 'crash', 'C4', 6]] },
  win: { bpm: 138, notes: [[0, 'lead', 'D5', 3], [3, 'lead', 'A4', 1], [4, 'lead', 'F5', 3], [7, 'lead', 'E5', 1], [8, 'lead', 'D5', 2], [10, 'lead', 'F5', 2], [12, 'lead', 'A5', 2], [14, 'lead', 'D6', 10], [0, 'keys', ['D4', 'F4', 'A4'], 4], [4, 'keys', ['Bb3', 'D4', 'F4'], 4], [8, 'keys', ['G3', 'Bb3', 'D4'], 4], [12, 'keys', ['A3', 'C#4', 'E4'], 2], [14, 'keys', ['D4', 'F#4', 'A4', 'D5'], 10], [14, 'crash', 'C4', 8], [0, 'kick', 'C2', 1], [4, 'kick', 'C2', 1], [8, 'kick', 'C2', 1], [12, 'snare', 'C2', 1], [13, 'snare', 'C2', 1], [14, 'kick', 'C2', 1]] },
});
