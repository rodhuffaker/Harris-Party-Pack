// A stolen card on the phones it moves between (Settlers and Westbound). The thief's: the face-down
// card they tapped comes up, turns over, stays a moment and flies into its pile. The victim's: the
// card is tugged at, yanked out of its pile and gone off the top of the screen. The piles' numbers
// follow the cards: until one lands (or is pulled out), off() says what the hand must still hide.
(function (root) {
  'use strict';
  const W = 150; // the card's width in stolen.css
  const GOT = { up: 420, turn: 520, look: 1000, fly: 520, apart: 140 };
  const LOST = { tug: 640, out: 330, look: 420, up: 300 };
  const OUT = 'cubic-bezier(.2, .8, .3, 1)', IN = 'cubic-bezier(.6, 0, .9, .5)';

  // on: { toast, buzz, icon, name, redraw (the hand), live: is the hand on the screen? }
  function create(on) {
    let cards = []; // on the move: { res, got, text, counted, done }
    let scene = null, timers = [], startedAt = 0;
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    const pile = (res) => document.querySelector(`#hand .res-${res}`);
    const middle = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2, k: r.width / W });
    const put = (p, turn = 0) => `translate(${p.x}px, ${p.y}px) scale(${p.k}) rotate(${turn}deg)`;
    const still = () => document.hidden || !on.live() || !document.body.animate || matchMedia('(prefers-reduced-motion: reduce)').matches;

    // the news of a steal, which comes just before the hand it changes. pick: which card was tapped
    function add({ res, got }, text, pick) {
      if (still()) { on.toast(text); on.buzz(25); return; }
      if (cards.length && cards[0].got !== got) finish();
      const c = { res, got, text, counted: false, done: false, said: false };
      cards.push(c);
      if (cards.length > 1 && startedAt) { play([c]); return; }
      if (cards.length > 1) return; // several at once (the Bishop) start together
      scene = document.createElement('div');
      scene.className = `stolen${got ? ' got' : ''}`;
      if (got) {
        const dim = scene.appendChild(Object.assign(document.createElement('div'), { className: 'stolen-dim' }));
        dim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 350, fill: 'both' });
        // the other face-down cards stay where they were and fade
        document.querySelectorAll('#panel .facedown .back').forEach((b, i) => {
          const r = b.getBoundingClientRect();
          if (i === pick) { c.from = middle(r); return; }
          const copy = scene.appendChild(Object.assign(document.createElement('div'), { className: 'back' }));
          Object.assign(copy.style, { left: `${r.left}px`, top: `${r.top}px` });
          copy.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, fill: 'both' });
        });
        scene.addEventListener('click', () => { if (performance.now() - startedAt > 400) finish(); });
      }
      document.body.appendChild(scene);
      at(30, () => { startedAt = performance.now(); play(cards.slice()); });
    }

    function play(list) {
      list.forEach((c, i) => {
        const el = scene.appendChild(document.createElement('div'));
        el.className = 'stolen-card';
        el.innerHTML = `<div class="stolen-turn"><div class="card res-${c.res}"><span class="ic">${on.icon[c.res]}</span><small>${on.name[c.res]}</small></div>${c.got ? '<div class="back"></div>' : ''}</div>`;
        if (c.got) gain(c, el, i, list.length); else lose(c, el, i);
      });
    }

    function gain(c, el, i, n) {
      const w = innerWidth, room = Math.min(w, 560) / n, wait = i * GOT.apart;
      const mid = { x: w / 2 + (i - (n - 1) / 2) * room, y: innerHeight * 0.47, k: Math.min(1.1, (room - 16) / W) };
      const from = c.from || { x: mid.x, y: innerHeight + 130, k: mid.k * 0.6 };
      const turn = el.firstChild;
      turn.style.transform = 'rotateY(180deg)';
      el.animate([{ transform: put(from) }, { transform: put(mid) }], { duration: GOT.up, delay: wait, easing: OUT, fill: 'both' });
      turn.animate([{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(0)' }], { duration: GOT.turn, delay: wait + GOT.up - 80, easing: 'cubic-bezier(.45, 0, .3, 1)', fill: 'forwards' });
      at(wait + GOT.up + GOT.turn / 2, () => { say(c); on.buzz(25); });
      at(wait + GOT.up + GOT.turn + GOT.look, () => {
        const p = pile(c.res);
        if (!p) { land(c); return; }
        const to = middle(p.getBoundingClientRect());
        el.animate([
          { transform: put(mid) },
          { transform: put({ x: (mid.x * 2 + to.x) / 3, y: mid.y + (to.y - mid.y) * 0.5, k: (mid.k + to.k) / 2 }, to.x < mid.x ? -10 : 10), offset: 0.5 },
          { transform: put(to) },
        ], { duration: GOT.fly, easing: 'cubic-bezier(.5, 0, .6, 1)', fill: 'forwards' });
        if (cards.every((x) => x === c || x.done || cards.indexOf(x) < cards.indexOf(c))) scene.firstChild.animate([{ opacity: 1 }, { opacity: 0 }], { duration: GOT.fly, fill: 'forwards' });
        at(GOT.fly, () => { el.remove(); land(c); });
      });
    }

    function lose(c, el, i) {
      const p = pile(c.res);
      if (!p) { say(c); land(c); return; }
      const r = p.getBoundingClientRect(), a = middle(r), wait = i * 250;
      const by = (y, turn, k = 1) => put({ x: a.x, y: a.y + y, k: a.k * k }, turn);
      // two tugs that don't quite do it...
      el.animate([
        { transform: by(0, 0) }, { transform: by(-12, -4, 1.04), offset: 0.2 }, { transform: by(0, 0), offset: 0.42 },
        { transform: by(-20, 6, 1.06), offset: 0.66 }, { transform: by(0, 0) },
      ], { duration: LOST.tug, delay: wait, easing: 'ease-in-out', fill: 'both' });
      at(wait + LOST.tug * 0.2, () => on.buzz(12));
      at(wait + LOST.tug * 0.66, () => on.buzz(12));
      at(wait + LOST.tug, () => {
        // ...then it is out, big enough to see which it was, and gone
        land(c, true);
        say(c);
        on.buzz([30, 40, 60]);
        const out = { x: a.x + (innerWidth / 2 - a.x) * 0.35, y: r.bottom + 95, k: 0.8 };
        const whole = LOST.out + LOST.look + LOST.up;
        el.animate([
          { transform: by(0, 0), easing: OUT },
          { transform: put(out, -7), offset: LOST.out / whole, easing: 'ease-in-out' },
          { transform: put({ ...out, y: out.y + 14 }, 5), offset: (LOST.out + LOST.look) / whole, easing: IN },
          { transform: put({ x: out.x, y: -160, k: 0.8 }, 16) },
        ], { duration: whole, fill: 'forwards' });
        at(whole, () => { el.remove(); clear(c); });
      });
    }

    const say = (c) => { if (!c.said) { c.said = true; on.toast(c.text); } };
    // the pile takes its new number. flying: the card is out of it, but still on the screen
    function land(c, flying) {
      c.done = true;
      on.redraw();
      const p = pile(c.res);
      if (p) p.animate(c.got ? [{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }] : [{ transform: 'translateY(0)' }, { transform: 'translateY(7px)' }, { transform: 'translateY(0)' }], { duration: 260, easing: 'ease-out' });
      if (c.got) on.buzz(15);
      if (!flying) clear(c);
    }
    function clear(c) {
      c.gone = true;
      if (cards.every((x) => x.gone)) end();
    }
    function end() {
      timers.forEach(clearTimeout);
      timers = [];
      if (scene) scene.remove();
      scene = null;
      startedAt = 0;
      cards = [];
    }
    // straight to how it ends
    function finish() {
      cards.forEach(say);
      end();
      on.redraw();
    }

    return {
      add,
      // a new hand has come, with what was just stolen already in it or gone from it
      counted() { for (const c of cards) c.counted = true; if (cards.length && !on.live()) end(); },
      // what the hand on the screen has to add, kind by kind, to hide what hasn't happened there yet
      off() {
        const d = {};
        for (const c of cards) if (c.counted && !c.done) d[c.res] = (d[c.res] || 0) + (c.got ? -1 : 1);
        return d;
      },
    };
  }

  root.STOLEN = { create };
})(typeof self !== 'undefined' ? self : this);
