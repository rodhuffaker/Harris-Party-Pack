// Picking some cards on the phone (Settlers and Westbound): half the hand on a 7, what a gold field
// pays, cards for or from another player. It works like trading: a tap on a card moves one into the
// blank space, where cards of a kind lie together with a number on them; a tap there puts one back;
// and the title counts down what is still missing. The cards come out of the hand at the top (pad.js
// draws it, asks left() how many are still in it, and passes taps on to tap()) or, when they aren't
// yours, out of a row over the blank space.
(function (root) {
  'use strict';
  const count = (picked, r) => picked.filter((x) => x === r).length;
  const plural = (n) => `${n} card${n === 1 ? '' : 's'}`;

  // ---- the picks themselves: no page needed. picked: the kinds tapped, in order ----------------------
  // what stays where the cards come from
  const left = (picked, from) => Object.fromEntries(Object.keys(from).map((r) => [r, Math.max(0, from[r] - count(picked, r))]));
  // one more: true if it was moved
  function pick(picked, r, from, n) {
    if (picked.length >= n || count(picked, r) >= (from[r] || 0)) return false;
    picked.push(r);
    return true;
  }
  // only what is still asked for and still there
  function trim(picked, from, n) {
    const kept = [];
    for (const r of picked) pick(kept, r, from, n);
    return kept;
  }
  const cards = (picked) => picked.reduce((c, r) => { c[r] = (c[r] || 0) + 1; return c; }, {});
  // "Give back 5 cards", then "Give back 2 more cards", then "5 cards picked"
  function title(job, chosen) {
    const more = job.n - chosen;
    return !more ? `${plural(job.n)} picked` : `${job.ask} ${chosen ? `${more} more card${more === 1 ? '' : 's'}` : plural(more)}${job.after || ''}`;
  }

  // ---- on the page ---------------------------------------------------------------------------------
  // io: { icon, name, redraw(), toast(text), buzz(ms) }
  // a job: { id: a new one starts empty, n: how many, from: { kind: how many there are }, hand: do they
  //   come out of the hand?, ask and after: the words around the number, why: a line under it, button,
  //   counts: show how many are left in the row, keeps: { kind: why it can't go }, done(cards) }
  function create(io) {
    let job = null, picked = [], drawn = null, key = null;
    const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pile = (r) => (job.hand ? document.querySelector(`#hand .res-${r}`) : drawn && drawn.querySelector(`.cp-from .res-${r}`));
    const lying = (r) => drawn && drawn.querySelector(`.cp-space .res-${r}`);
    const rect = (e) => e && e.getBoundingClientRect();

    // a copy of a card gliding from one spot to another; a card new to the space shows when it lands
    function glide(r, from, to, hide) {
      if (!from || !to || still()) return;
      const c = document.createElement('span');
      c.className = `cp-card cp-fly res-${r}`;
      c.innerHTML = `<span class="ic">${io.icon[r]}</span>`;
      Object.assign(c.style, { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px` });
      document.body.appendChild(c);
      if (hide) hide.style.visibility = 'hidden';
      const at = `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`;
      const done = () => { c.remove(); if (hide) hide.style.visibility = ''; };
      c.animate([{ transform: at }, { transform: 'none' }], { duration: 190, easing: 'cubic-bezier(.2, .8, .3, 1)' }).finished.then(done, done);
    }

    // call with every new state, before drawing: what is being picked now, or null
    function take(next) {
      if (!next || !job || next.id !== job.id) picked = [];
      job = next || null;
      if (job) picked = trim(picked, job.from, job.n);
    }

    function tap(r) {
      if (!job) return;
      if (job.keeps && job.keeps[r]) { io.toast(job.keeps[r]); return; }
      const from = rect(pile(r));
      if (!pick(picked, r, job.from, job.n)) return;
      io.buzz(10);
      io.redraw();
      const c = lying(r);
      glide(r, from, rect(c), count(picked, r) === 1 && c);
    }
    function putBack(r) {
      const from = rect(lying(r));
      picked.splice(picked.lastIndexOf(r), 1);
      io.buzz(10);
      io.redraw();
      glide(r, from, rect(pile(r)));
    }

    function card(r, html, says, fn) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `cp-card res-${r}`;
      b.innerHTML = `<span class="ic">${io.icon[r]}</span>${html}`;
      b.setAttribute('aria-label', says);
      b.addEventListener('click', fn);
      return b;
    }

    // the middle of the screen: the same element until something changes, so a tap is never lost
    function box() {
      const now = JSON.stringify([job, picked]);
      if (drawn && key === now) return drawn;
      key = now;
      drawn = document.createElement('div');
      drawn.className = 'cp';
      drawn.innerHTML = '<h3></h3><p></p><div class="cp-room"><div class="cp-space"></div></div>';
      drawn.firstChild.textContent = title(job, picked.length);
      const why = drawn.children[1], space = drawn.querySelector('.cp-space');
      if (job.why) why.textContent = job.why; else why.remove();
      if (!job.hand) {
        const row = document.createElement('div'), have = left(picked, job.from);
        row.className = 'cp-from';
        for (const r of Object.keys(job.from)) {
          const b = card(r, job.counts ? `<b>${have[r]}</b>` : `<small>${io.name[r]}</small>`, `Take 1 ${io.name[r].toLowerCase()}`, () => tap(r));
          b.classList.toggle('none', !have[r]);
          row.appendChild(b);
        }
        row.style.setProperty('--cols', row.children.length > 5 ? 4 : row.children.length);
        drawn.insertBefore(row, space.parentNode);
      }
      const lies = Object.entries(cards(picked)), cols = Math.min(lies.length, lies.length > 6 ? 4 : 3) || 1;
      space.style.setProperty('--cols', cols);
      space.style.setProperty('--rows', Math.ceil(lies.length / cols) || 1);
      for (const [r, n] of lies) space.appendChild(card(r, n > 1 ? `<b>×${n}</b>` : '', `Put back 1 ${io.name[r].toLowerCase()}`, () => putBack(r)));
      return drawn;
    }

    const full = () => !!job && picked.length === job.n;
    return {
      take, tap, box, full,
      job: () => job,
      left: (hand) => left(picked, hand),
      button: () => `<button class="big" data-do="picked"${full() ? '' : ' disabled'}>${job.button}</button>`,
      done: () => { if (full()) { job.done(cards(picked)); io.buzz(20); } },
    };
  }

  const API = { create, left, pick, trim, cards, title };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.CARDPICK = API;
})(typeof self !== 'undefined' ? self : this);
