// Settlers — the expansions, and the parts each is made of. Every part is a switch of its own:
// the lobby lists them under their expansion, and any mix can be played. No browser code here.
//
//   EXPANSIONS   [{ id, name, blurb, house, parts: [part, ...] }] in the lobby's order
//   a part       { id, name, blurb,
//                  win: points it adds to the usual number to win,
//                  needs: ids that have to be on too (a list inside the list: any one of them;
//                         the first is what gets switched on),
//                  yields: ticking the whole expansion leaves it off if something it clashes
//                          with is on already,
//                  was: the older id it was a piece of (options and games saved before the
//                       expansions had parts) }
//   CLASHES      pairs that can't be played together. Whichever was picked last stays.
//
//   full(ex)            every part as true or false, with what it needs and without clashes,
//                       plus what follows from them (EXTRA). `ex` may name a whole expansion
//                       ({ cities: true }); parts it doesn't mention go along with that.
//   choose(ex, id, on)  a part switched on or off, and whatever has to change with it
//   chooseAll(ex, id, on)  the same for a whole expansion
//   state(ex, x)        'all', 'some' or 'none' of an expansion is on
(function (root) {
  'use strict';
  const EXPANSIONS = [
    { id: 'fiveSix', name: 'Expansion', blurb: 'For 2 to 6 players.', parts: [
      { id: 'fiveSix', name: 'Bigger island', blurb: '30 tiles, 11 harbors, and more cards.' },
      { id: 'window', name: 'Building between turns', blurb: 'After each turn, everyone else may build.', was: 'fiveSix' },
    ] },
    { id: 'seafarers', name: 'Seafarers', blurb: 'Sail off to new islands.', parts: [
      { id: 'seafarers', name: 'Ships and open sea', blurb: 'Islets lie around the island.' },
      { id: 'fog', name: 'Fog', blurb: 'Islets stay hidden until reached.', needs: ['seafarers'], was: 'seafarers' },
      { id: 'gold', name: 'Gold fields', blurb: 'Some new land pays any card you like.', needs: ['seafarers'], was: 'seafarers' },
      { id: 'pirate', name: 'The pirate', blurb: 'On a 7, block and rob ships instead.', needs: ['seafarers'], was: 'seafarers', yields: true },
      { id: 'islands', name: 'New island points', blurb: '2 points for the first settlement on each.', needs: ['seafarers'], was: 'seafarers', win: 2 },
    ] },
    { id: 'traders', name: 'Traders & Barbarians', blurb: 'Seven small extras.', parts: [
      { id: 'fishermen', name: 'Fishermen', blurb: 'Catch fish and spend them on favors.' },
      { id: 'boot', name: 'The old boot', blurb: 'Whoever hauls it up needs 1 more point.', needs: ['fishermen'], was: 'fishermen' },
      { id: 'rivers', name: 'Rivers', blurb: 'Bridges, and coins along the banks.' },
      { id: 'richest', name: 'Richest player', blurb: '1 point for the most coins.', needs: [['rivers', 'purse']], was: 'rivers' },
      { id: 'caravans', name: 'Caravans', blurb: 'Lead camels past your buildings.', win: 1 },
      { id: 'raids', name: 'Barbarian raids', blurb: 'Raiders land on the coast. Capture them.', win: 1 },
      { id: 'harbormaster', name: 'Harbormaster', blurb: '2 points for the most harbor buildings.', win: 1 },
    ] },
    { id: 'cities', name: 'Cities & Knights', blurb: 'Improve cities, defend the island.', parts: [
      { id: 'walls', name: 'City walls', blurb: '2 brick. Hold 2 more cards on a 7.' },
      { id: 'knights', name: 'Knights', blurb: 'Block corners, chase the robber.' },
      { id: 'barbarians', name: 'Barbarian attacks', blurb: 'Defend together or lose cities.', needs: ['knights'], win: 1 },
      { id: 'upgrades', name: 'Commodities and upgrades', blurb: 'Cities earn paper, cloth and coin.' },
      { id: 'metropolis', name: 'Metropolis', blurb: '2 points for leading an upgrade track.', needs: ['upgrades'], win: 1 },
      { id: 'progress', name: 'Progress cards', blurb: 'They replace the development cards.', needs: ['upgrades'] },
      { id: 'cityStart', name: 'Start with a city', blurb: 'Your second building is a city.', win: 1 },
    ] },
    { id: 'explorers', name: 'Explorers', blurb: 'Sail caravels into the fog.', parts: [
      { id: 'explorers', name: 'Ports and caravels', blurb: 'A wide foggy sea, settled by ship.', win: 1 },
      { id: 'lairs', name: 'Pirate lairs', blurb: 'Land three crews to take one.', needs: ['explorers'], win: 2 },
      { id: 'spice', name: 'Spice villages', blurb: 'Befriend them, bring spice home.', needs: ['explorers'], win: 2 },
      { id: 'shoals', name: 'Fish shoals', blurb: 'Bring the catch home for points.', needs: ['explorers'], win: 1 },
      { id: 'missions', name: 'Missions', blurb: 'A point for leading each kind of haul.', needs: ['explorers', ['shoals', 'spice', 'lairs']], win: 1 },
      { id: 'pirates', name: 'A pirate for everyone', blurb: 'Your own pirate takes the robber’s place.', needs: ['explorers'] },
      { id: 'purse', name: 'Coin for an empty roll', blurb: 'No cards from a roll? Take a coin.' },
      { id: 'noCities', name: 'No cities or dev cards', blurb: 'Ports take their place.', needs: ['explorers'], yields: true },
    ] },
    { id: 'friendly', name: 'Friendly Robber', parts: [{ id: 'friendly', name: 'Friendly Robber', blurb: 'The robber spares players still at their starting points.' }] },
    { id: 'unlimited', name: 'Unlimited Pieces', house: true, parts: [{ id: 'unlimited', name: 'Unlimited Pieces', blurb: 'No limit on pieces of any kind.' }] },
    { id: 'endlessBank', name: 'Unlimited Resources', house: true, parts: [{ id: 'endlessBank', name: 'Unlimited Resources', blurb: 'The bank never runs out.' }] },
    { id: 'endlessDeck', name: 'Unlimited Dev Cards', house: true, parts: [{ id: 'endlessDeck', name: 'Unlimited Dev Cards', blurb: 'The deck never runs out.' }] },
  ];
  // (in a game that names both, as a whole expansion or a saved game may, the first one stays)
  const CLASHES = [
    ['walls', 'noCities'], ['barbarians', 'noCities'], ['upgrades', 'noCities'], ['cityStart', 'noCities'],
    ['pirates', 'pirate'], ['progress', 'endlessDeck'], ['noCities', 'endlessDeck'],
  ];
  const PARTS = EXPANSIONS.flatMap((x) => x.parts.map((p) => Object.assign({ pack: x.id }, p)));
  const PART = Object.fromEntries(PARTS.map((p) => [p.id, p]));
  const PACK = Object.fromEntries(EXPANSIONS.map((x) => [x.id, x]));
  const foes = (id) => CLASHES.filter((c) => c.includes(id)).map((c) => c[c[0] === id ? 1 : 0]);

  // what follows from the parts, for the rules and the screens to ask about
  const EXTRA = {
    cities: (o) => ['walls', 'knights', 'barbarians', 'upgrades', 'metropolis', 'progress'].some((x) => o[x]), // anything js/cities.js looks after
    eventDie: (o) => o.barbarians || o.progress,
    coins: (o) => o.rivers || o.purse || o.lairs || o.pirates,
    crews: (o) => o.lairs || o.spice || o.pirates,
    noDevs: (o) => o.progress || o.noCities,
  };

  const met = (o, need) => [].concat(need).some((id) => o[id]);
  // switch on what a part needs, and what that needs
  function meet(o, id) {
    for (const need of PART[id].needs || []) if (!met(o, need)) { const n = [].concat(need)[0]; o[n] = true; meet(o, n); }
  }
  // switch off whatever is left without something it needs
  function prune(o) {
    for (let again = true; again;) {
      again = false;
      for (const p of PARTS) if (o[p.id] && (p.needs || []).some((n) => !met(o, n))) { o[p.id] = false; again = true; }
    }
  }
  function extras(o) {
    for (const [k, f] of Object.entries(EXTRA)) o[k] = !!f(o);
    return o;
  }

  function full(ex) {
    const o = {}, was = ex || {};
    for (const p of PARTS) o[p.id] = !!(p.id in was ? was[p.id] : p.was && p.was in was ? was[p.was] : was[p.pack]);
    for (const p of PARTS) if (o[p.id]) meet(o, p.id);
    for (const [stays, goes] of CLASHES) if (o[stays]) o[goes] = false;
    prune(o);
    return extras(o);
  }
  function turnOn(o, id) {
    const before = Object.assign({}, o);
    o[id] = true;
    meet(o, id);
    // (what it brought along pushes things out just the same)
    for (const p of PARTS) if (o[p.id] && !before[p.id]) for (const f of foes(p.id)) o[f] = false;
  }
  function choose(ex, id, on) {
    const o = full(ex);
    if (on) turnOn(o, id); else o[id] = false;
    prune(o);
    return extras(o);
  }
  function chooseAll(ex, id, on) {
    const o = full(ex), had = Object.assign({}, o);
    for (const p of PACK[id].parts) {
      if (!on) o[p.id] = false;
      else if (!(p.yields && foes(p.id).some((f) => had[f]))) turnOn(o, p.id);
    }
    prune(o);
    return extras(o);
  }
  function state(ex, x) {
    const on = x.parts.filter((p) => ex[p.id]);
    if (!on.length) return 'none';
    return x.parts.every((p) => ex[p.id] || (p.yields && foes(p.id).some((f) => ex[f]))) ? 'all' : 'some';
  }

  const api = { EXPANSIONS, PARTS, PART, PACK, CLASHES, EXTRA, full, choose, chooseAll, state };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PARTS = api;
})(this);
