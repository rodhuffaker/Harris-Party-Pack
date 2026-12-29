// Game of Farms — the pictures on the phone's buttons, Deal cards and ridges: the board's own
// models on a clear background (made by tools/farms/phone-pictures.js), fetched once and kept in
// the page, so they show even while the board is away. FARM_PICS.create(redraw).html(name, color)
(function (root) {
  'use strict';
  const COLORS = ['#d8342a', '#2d63c8', '#e0a100', '#3f9a5a', '#8a4fd6', '#e5609b'];   // the farmers' colors (js/tv.js)
  const GETS = ['tractor', 'harvester', 'cattle', 'orchard', 'corn', 'wheat', 'hay'];
  const ALL = ['deals', 'bank', 'farmers', 'payouts', ...GETS, 'ridge0', 'ridge1', 'ridge2', 'ridge3'];

  function create(redraw) {
    const kept = {}, asked = new Set();   // file -> an address inside this page
    const file = (name, color) => `pics/${name}${name === 'farm' ? `-${color.slice(1)}` : ''}.webp`;
    function get(f, wait) {
      fetch(f).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then((b) => { kept[f] = URL.createObjectURL(b); redraw(); })
        .catch(() => setTimeout(() => get(f, Math.min(wait * 1.5, 8000)), wait));
    }
    const ask = (f) => { if (!asked.has(f)) { asked.add(f); get(f, 1000); } };
    // two cards changing places: the crops' own pictures on them
    const trade = () => {
      const { ICONS } = root.BF_ART;
      const card = (x, y, turn, a, b, icon) => `<g transform="translate(${x} ${y}) rotate(${turn})"><rect x="-37" y="-50" width="78" height="108" rx="12" fill="#0003"/><rect x="-39" y="-54" width="78" height="108" rx="12" fill="${a}"/><rect x="-36" y="-51" width="72" height="102" rx="9" fill="none" stroke="#fffdf5" stroke-width="5"/><path d="M-33 20h66v22q0 6-6 6h-54q-6 0-6-6z" fill="${b}" opacity=".35"/>${icon.replace('<svg class="ico"', '<svg x="-27" y="-29" width="54" height="54"')}</g>`;
      const arrow = (t) => `<path transform="${t}" d="M112 26q38-8 52 26l12-6-14 34-32-18 13-5q-10-18-31-13z" fill="#a8322a" stroke="#fffdf5" stroke-width="4" stroke-linejoin="round"/>`;
      return `<svg viewBox="6 2 188 226" aria-hidden="true">${card(58, 70, -8, '#e3b04b', '#8a5a12', ICONS.hay)}${card(142, 160, 8, '#9a6a45', '#4a2f18', ICONS.cattle)}${arrow('')}${arrow('rotate(180 100 115)')}</svg>`;
    };
    function html(name, color) {
      if (name === 'trade') return `<span class="art">${trade()}</span>`;
      const f = file(name, color);
      ask(f);
      return `<span class="art">${kept[f] ? `<img src="${kept[f]}" alt="" draggable="false">` : ''}</span>`;
    }
    // everything this phone will want, as soon as it has a color
    const load = (color) => { for (const n of ALL) ask(file(n)); ask(file('farm', color)); };
    // what a Deal card shows: the dearest thing it gives you
    const deal = (gets) => GETS.find((k) => gets[k]);
    return { html, load, deal };
  }

  const API = { create, COLORS, ALL };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.FARM_PICS = API;
})(typeof self !== 'undefined' ? self : this);
