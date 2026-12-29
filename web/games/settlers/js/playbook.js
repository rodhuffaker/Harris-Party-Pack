// Settlers — the playbook: every rule as short pages sorted into chapters (the ? on each phone),
// and the steps of the play-along tutorial. The words live in js/playbook/*.js, one file per
// group of expansions, and each adds its part here. No page code: pad/book.js draws it all and
// js/tutor.js decides which step a player sees.
//
//   PLAYBOOK.add({
//     id: 'base', or a name of its own,
//     on: ['fishermen', 'boot'],                   // it shows for games with any of these parts
//                                                  // (js/parts.js); without it, the part named like its id
//     name: 'Seafarers',                           // its switch in Settings > Tutorial
//     chapters: [{ id, title, without: ['noDevs'], // (hidden when one of these is on)
//       pages: [{ id, title, html: (c) => '<p>…</p>', on, without }] }], // (hidden unless one of `on` is on)
//     sheets: { voyage: 'page-id' },               // the page for a screen opened from a tile
//     steps: [{ id, page, on, title, text, when, did, sheets, point, urgent, last }],
//   })
//
// A page's c: { ex: every part as true or false (PARTS.full), win: points to win, tv, art(id): a picture from
// BUILDART, cost({ wood: 1 }): a row of card chips, devCards(), progressCards(track): every card of a deck }.
//
// A step's title and text are words, or functions of c (see TUTOR.context for what c holds).
//   when(c)      the moment it is about
//   did(was, c)  the player just did it, so it needn't be said (again). Without one, "Got it" ends it.
//   sheets       where it may show: 'home' (the main tiles; the default), 'build', 'trade', …
//                ('card': a card opened up to read)
//   point        a CSS selector for what glows on the phone meanwhile
//   urgent       the game is waiting for it: goes first, on any screen
//   last         only when nothing else is left to say
//
// Nothing here may mention a tablet or a TV (Nathan's wish): it is "the board".
(function (root) {
  'use strict';
  const PARTS = root.PARTS || require('./parts.js');
  const parts = [];
  function add(part) {
    const at = parts.findIndex((p) => p.id === part.id);
    if (at >= 0) parts.splice(at, 1);
    parts.push(Object.assign({ chapters: [], steps: [], sheets: {} }, part));
  }
  const switches = (part) => part.on || [part.id];
  const inGame = (part, ex) => part.id === 'base' || switches(part).some((id) => ex && ex[id]);
  const without = (x, ex) => (x.without || []).some((id) => ex && ex[id]);
  const shows = (x, ex) => !without(x, ex) && (!x.on || x.on.some((id) => ex && ex[id]));
  // the chapters for this game, and the ones that belong to games it isn't
  function chapters(ex) {
    const here = [], other = [];
    for (const p of parts) {
      for (const ch of p.chapters) (inGame(p, ex) && shows(ch, ex) ? here : other).push(Object.assign({ part: p.id }, ch, { pages: ch.pages.filter((x) => !inGame(p, ex) || !shows(ch, ex) || shows(x, ex)) }));
    }
    return { here, other };
  }
  function page(id) {
    for (const p of parts) for (const ch of p.chapters) { const x = ch.pages.find((q) => q.id === id); if (x) return Object.assign({ chapter: ch.title, part: p.id }, x); }
    return null;
  }
  const steps = (ex) => parts.filter((p) => inGame(p, ex)).flatMap((p) => p.steps.filter((s) => shows(s, ex)).map((s) => Object.assign({ part: p.id }, s)));
  // the page about a screen of the phone: an expansion's own comes before the base game's
  function sheetPage(sheet, ex) {
    const open = (p, id) => p.chapters.some((ch) => shows(ch, ex) && ch.pages.some((x) => x.id === id && shows(x, ex)));
    const p = parts.filter((x) => inGame(x, ex) && x.sheets[sheet] && open(x, x.sheets[sheet])).pop();
    return p ? p.sheets[sheet] : null;
  }

  // this game as if a part of the playbook were in it, to read about one that isn't
  function asIf(id, ex) {
    const p = parts.find((x) => x.id === id);
    if (id === 'base' || inGame(p, ex)) return ex;
    return PARTS.PACK[id] ? PARTS.chooseAll(ex, id, true) : switches(p).reduce((o, x) => PARTS.choose(o, x, true), ex);
  }
  // ['a', false, 'b', 'c'] as 'a, b and c'
  const list = (...xs) => xs.filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' and $1');
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  // how to put a piece down, in the words both kinds of screen need
  const place = (c, one = 'spot') => (c.tv ? `Slide your thumb to move it to a glowing ${one}, then press Place.` : `Tap a glowing ${one} on the board, then press Confirm.`);

  // a `did` for something that must be settled: once it has been, it needn't be explained
  const settled = (when) => (was, c) => !!when(was) && !c.rolling && !when(c);

  const api = { parts, add, inGame, asIf, list, cap, chapters, page, steps, sheetPage, place, settled };
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
    for (const f of ['base', 'islands', 'traders', 'cities', 'explorers', 'house']) require(`./playbook/${f}.js`);
  } else root.PLAYBOOK = api;
})(this);
