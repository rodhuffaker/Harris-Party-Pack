// Giving back half on a 7, on the phone (Settlers and Westbound). As many empty places as cards owed
// lie under the hand: a tap on a card in the hand moves one down into the next place, a tap on a card
// down there puts it back. pad.js draws the hand, asks left() how many are still in it, passes taps
// on to tap(), and shows box() in the middle with the button that gives them back in the foot.
(function (root) {
  'use strict';
  const count = (picked, r) => picked.filter((x) => x === r).length;

  // ---- the picks themselves: no page needed. picked: the cards down there, in the order tapped ----
  // what stays in the hand
  function left(picked, hand) {
    return Object.fromEntries(Object.keys(hand).map((r) => [r, Math.max(0, hand[r] - count(picked, r))]));
  }
  // one more: true if it went down
  function pick(picked, r, hand, owe) {
    if (picked.length >= owe || count(picked, r) >= (hand[r] || 0)) return false;
    picked.push(r);
    return true;
  }
  // only what is still owed and still held
  function trim(picked, hand, owe) {
    const kept = [];
    for (const r of picked) pick(kept, r, hand, owe || 0);
    return kept;
  }
  const cards = (picked) => picked.reduce((c, r) => { c[r] = (c[r] || 0) + 1; return c; }, {});
  // places side by side, so that they stay as large as they can
  const across = (n) => (n <= 4 ? n : n <= 10 ? Math.max(3, Math.ceil(n / 2)) : n <= 18 ? 6 : n <= 28 ? 7 : 9);

  // ---- on the page ---------------------------------------------------------------------------------
  // io: { icon, name, redraw(), toast(text), buzz(ms), keeps: { kind: why it can't be given back } }
  function create(io) {
    let picked = [], owe = 0, drawn = null, key = null;
    const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pile = (r) => document.querySelector(`#hand .res-${r}`);
    const place = (i) => drawn && drawn.querySelectorAll('.gb-place')[i];

    // a copy of a card gliding from one spot to another; the card it stands for shows when it lands
    function glide(r, from, to, hide) {
      if (!from || !to || still()) return;
      const c = document.createElement('span');
      c.className = `gb-card gb-fly res-${r}`;
      c.innerHTML = `<span class="ic">${io.icon[r]}</span>`;
      Object.assign(c.style, { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px` });
      document.body.appendChild(c);
      if (hide) hide.style.visibility = 'hidden';
      const at = `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`;
      const done = () => { c.remove(); if (hide) hide.style.visibility = ''; };
      c.animate([{ transform: at }, { transform: 'none' }], { duration: 190, easing: 'cubic-bezier(.2, .8, .3, 1)' }).finished.then(done, done);
    }
    const rect = (e) => e && e.getBoundingClientRect();

    // call with every new state, before drawing
    function take(v) { owe = v.owe || 0; picked = trim(picked, v.hand, owe); }

    function tap(v, r) {
      if (io.keeps && io.keeps[r]) { io.toast(io.keeps[r]); return; }
      const from = rect(pile(r));
      if (!pick(picked, r, v.hand, owe)) {
        if (picked.length >= owe) io.toast(`You only give back ${owe}.`);
        return;
      }
      io.buzz(10);
      io.redraw();
      const p = place(picked.length - 1);
      glide(r, from, rect(p), p && p.firstElementChild);
    }
    function putBack(i) {
      const r = picked[i], from = rect(place(i));
      picked.splice(i, 1);
      io.buzz(10);
      io.redraw();
      glide(r, from, rect(pile(r)));
    }

    // the middle of the screen: the same element until something changes, so a tap is never lost
    function box(why) {
      const now = JSON.stringify([picked, owe, why]);
      if (drawn && key === now) return drawn;
      key = now;
      drawn = document.createElement('div');
      drawn.className = 'gb';
      drawn.innerHTML = `<h3>Give back ${owe} card${owe === 1 ? '' : 's'}</h3><p>${why ? `${why} ` : ''}Tap the ones to give back.</p><div class="gb-room"><div class="gb-places"></div></div>`;
      const places = drawn.querySelector('.gb-places'), cols = across(owe);
      places.style.setProperty('--cols', cols);
      places.style.setProperty('--rows', Math.ceil(owe / cols));
      for (let i = 0; i < owe; i++) {
        const p = document.createElement('div'), r = picked[i];
        p.className = 'gb-place';
        if (r) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = `gb-card res-${r}`;
          b.innerHTML = `<span class="ic">${io.icon[r]}</span>`;
          b.setAttribute('aria-label', `Take back 1 ${io.name[r].toLowerCase()}`);
          b.addEventListener('click', () => putBack(i));
          p.appendChild(b);
        }
        places.appendChild(p);
      }
      return drawn;
    }

    return { take, tap, box, left: (hand) => left(picked, hand), full: () => owe > 0 && picked.length === owe, cards: () => cards(picked) };
  }

  const API = { create, left, pick, trim, cards, across };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.GIVEBACK = API;
})(typeof self !== 'undefined' ? self : this);
