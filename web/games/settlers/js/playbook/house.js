// Settlers — the playbook's pages and tutorial steps for the house rules (see js/playbook.js).
(function (root) {
  'use strict';
  const PLAYBOOK = root.PLAYBOOK || require('../playbook.js');

  PLAYBOOK.add({
    id: 'unlimited',
    name: 'Unlimited Pieces',
    chapters: [{ id: 'unlimited', title: 'Unlimited Pieces', pages: [
      { id: 'unlimited', title: 'What changes', html: () => `
        <p>Nobody runs out of pieces. Build as many of anything as you can pay for and find room for.</p>
        <p>Every other rule stays: what each piece costs, and where it may go.</p>` },
    ] }],
    steps: [
      { id: 'unlimited', page: 'unlimited', title: 'Build all you like', when: (c) => c.idle,
        text: 'There is no limit on your pieces in this game. If you have the cards and a spot for it, you can build it.' },
    ],
  });

  PLAYBOOK.add({
    id: 'endlessBank',
    name: 'Unlimited Resources',
    chapters: [{ id: 'endlessBank', title: 'Unlimited Resources', pages: [
      { id: 'endlessBank', title: 'What changes', html: () => `
        <p>The bank never runs out of cards. Every roll pays everyone in full, and any card can always be bought or picked.</p>` },
    ] }],
    steps: [
      { id: 'endlessBank', page: 'endlessBank', title: 'The bank never runs out', when: (c) => c.idle,
        text: 'Every roll pays everyone in full in this game, however many cards are already out.' },
    ],
  });

  PLAYBOOK.add({
    id: 'endlessDeck',
    name: 'Unlimited Dev Cards',
    chapters: [{ id: 'endlessDeck', title: 'Unlimited Dev Cards', without: ['cities', 'explorers'], pages: [
      { id: 'endlessDeck', title: 'What changes', html: () => `
        <p>The development cards never run out. When the last one is drawn, a fresh deck is shuffled and put in its place.</p>
        <p>You may still play only 1 card per turn, and not on the turn you bought it.</p>` },
    ] }],
    steps: [
      { id: 'endlessDeck', page: 'endlessDeck', title: 'The deck never runs out', when: (c) => c.idle && !c.ex.cities && !c.ex.explorers,
        text: 'You can always buy another development card in this game.' },
    ],
  });
})(this);
