// Tidefall — how a card looks, the same on the big screen and on the phones (css/cards.css).
//   CARDS.html(kind)      a treasure card, an Airlift, a Seawall or the High Tide
//   CARDS.place(tile, st) a place the sea has reached: st 'flood' or 'gone'
//   CARDS.mini(kind, n)   the small one on a name tag
(function (root) {
  'use strict';
  const { TILES, TREASURES } = root.TILES;
  const BASE = new URL('.', document.currentScript.src).href.replace(/js\/$/, '');
  const pic = (name) => `${BASE}pad/pics/${name}.webp`;
  const INFO = {
    lift: { name: 'Airlift', text: 'Fly everyone on one tile to any other tile. Or fly the whole team home from the helipad.' },
    wall: { name: 'Seawall', text: 'Shore up any one flooded tile.' },
    tide: { name: 'High Tide', text: 'The water climbs, and the places that flooded lately are first in line again.' },
  };
  for (const [k, t] of Object.entries(TREASURES)) INFO[k] = { name: t.name, text: `Bring 4 to ${TILES.filter((p) => p.treasure === k).map((p) => p.name).join(' or ')}.` };
  const html = (kind) => `<div class="tc tc-${kind}"><span class="tc-art"><img src="${pic(kind)}" alt=""></span><b>${INFO[kind].name}</b><small>${INFO[kind].text}</small></div>`;
  const place = (tile, st) => {
    const t = TILES[tile];
    return `<div class="tc tc-place ${st}"><span class="tc-art">${t.art ? `<img src="${BASE}art/small/${t.art}.jpg" alt="">` : `<i>${t.name[0]}</i>`}</span><b>${t.name}</b><small>${st === 'gone' ? 'Lost to the sea' : 'Flooded'}</small></div>`;
  };
  const mini = (kind, n) => `<span class="mc tc-${kind}" title="${INFO[kind].name}"><img src="${pic(kind)}" alt="${INFO[kind].name}">${n > 1 ? `<b>${n}</b>` : ''}</span>`;
  root.CARDS = { html, place, mini, pic, INFO, art: (tile) => (TILES[tile].art ? `${BASE}art/small/${TILES[tile].art}.jpg` : null) };
})(this);
