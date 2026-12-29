// Settlers — what Cities & Knights adds to the phone: the commodity cards, the city
// improvements, the knights, the progress cards and the things a player must settle before
// the game goes on (view.cities.task). pad.js decides when each of these shows.
(function (root) {
  'use strict';
  const { CITIES, PROGRESSCARDS: CARDS } = root;
  const { TRACKS, COST, COM } = CITIES;

  // io: { act, send, buzz, redraw, close: back to the main tiles, nav, art, chips, who, nameOf, resourceRow, total, esc }
  function create(io) {
    let choice = null;  // the card tapped while returning or taking one
    let taskKey = '';
    const el = (cls, html) => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html || ''; return e; };
    const button = (cls, html, fn, off) => {
      const b = document.createElement('button');
      b.className = cls; b.innerHTML = html; b.disabled = !!off;
      b.addEventListener('click', fn);
      return b;
    };
    const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

    // ---- the event die's faces, as on the board (js/view/dice.js) -------------------------------
    const EVENT_NAME = { ship: 'the barbarian ship', trade: 'trade', politics: 'politics', science: 'science' };
    const EVENT_FACE = {
      ship: ['#e8dfc8', '<path fill="#1c1c20" d="M62 18h5v66h-5z"/><path fill="#b3261e" d="M34 28q30 10 60 0-8 22 2 46-32-9-64 0 10-24 2-46z"/><path fill="#1c1c20" d="M14 66q4 22 18 22h64q14 0 18-26l5-4-3-8-12 8q-3 16-14 18H38Q24 76 22 62l-6-6z"/><path fill="#2f7fa3" d="M22 100q10-8 20 0t20 0 20 0 20 0 8 4v6H22z"/>'],
      trade: ['#d99b1c', '<circle cx="64" cy="64" r="38" fill="#fff3cf"/><circle cx="64" cy="64" r="29" fill="none" stroke="#a87410" stroke-width="6"/><path fill="#a87410" d="M64 44l17 10v20l-17 10-17-10V54z"/>'],
      politics: ['#2f6fd6', '<path fill="#fff3cf" d="M30 28h68v34q0 32-34 46-34-14-34-46z"/><path fill="#1f4f86" d="M38 36h52v26q0 26-26 37-26-11-26-37z"/><path fill="#ffcf6b" d="M64 46l14 8v17l-14 8-14-8V54z"/>'],
      science: ['#3f9a4b', '<path fill="#fff3cf" d="M105.8 59.9L105.8 68.1L94.6 73.3L92.2 79.1L96.5 90.6L90.6 96.5L79.1 92.2L73.3 94.6L68.1 105.8L59.9 105.8L54.7 94.6L48.9 92.2L37.4 96.5L31.5 90.6L35.8 79.1L33.4 73.3L22.2 68.1L22.2 59.9L33.4 54.7L35.8 48.9L31.5 37.4L37.4 31.5L48.9 35.8L54.7 33.4L59.9 22.2L68.1 22.2L73.3 33.4L79.1 35.8L90.6 31.5L96.5 37.4L92.2 48.9L94.6 54.7z"/><circle cx="64" cy="64" r="14" fill="#2f6b34"/>'],
    };
    const eventDie = (what) => `<span class="mini event" style="background:${EVENT_FACE[what][0]}"><svg viewBox="0 0 128 128" aria-hidden="true">${EVENT_FACE[what][1]}</svg></span>`;

    // ---- how close the barbarians are, and whether the knights would hold ---------------------
    function strip(v) {
      const c = v.cities;
      const pips = Array.from({ length: c.sail }, (_, i) => `<i class="${i < c.ship ? 'on' : ''}"></i>`).join('');
      return `<span class="good foe" aria-label="Barbarians: ${c.ship} of ${c.sail} steps"><em>Barbarians</em><em class="brief">⛵</em> <span class="sail">${pips}</span></span>` +
        `<span class="good ${c.defence >= c.barbarians ? 'safe' : 'risk'}" aria-label="Active knights ${c.defence}, barbarians ${c.barbarians}"><em>Knights</em><em class="brief">⚔</em> ${c.defence} <small>vs</small> ${c.barbarians}</span>`;
    }

    // ---- city improvements: three tracks, each a button for its next level ----------------------
    function gains(v, t) {
      const n = t.level + 1, seat = v.seat;
      if (n === 3) return CITIES.power(t.track, v.expansions);
      if (!v.expansions.metropolis) return '';
      if (n === 4) return t.metro === null || t.metro === seat ? 'Metropolis: 2 points' : `${io.esc(io.nameOf(t.metro))} holds the metropolis`;
      if (n === 5) return t.metro === seat ? 'Secures your metropolis' : 'Metropolis: 2 points';
      return '';
    }
    function upgrades(v) {
      return `<div class="tracks">${v.cities.tracks.map((t) => {
        const T = TRACKS[t.track], n = t.level + 1, full = t.level >= v.cities.top, more = full ? '' : gains(v, t);
        return `<button class="track track-${t.track}${t.on ? '' : ' off'}" data-improve="${t.track}"${t.on ? '' : ' aria-disabled="true"'}>` +
          `<span class="track-head"><b>${T.name}</b><span class="cost">${full ? '<span class="free">Complete</span>' : io.chips({ [T.com]: t.cost }, v.hand)}</span></span>` +
          `<span class="levels">${T.levels.slice(0, v.cities.top).map((_, i) => `<i class="${i < t.level ? 'on' : i === t.level ? 'next' : ''}"></i>`).join('')}</span>` +
          `<span class="track-next">${full ? T.levels[t.level - 1] : T.levels[t.level]}${t.metro === v.seat ? '<em>Metropolis</em>' : ''}</span>` +
          `<span class="track-gain">${full ? '' : [v.expansions.progress && `Draw cards on red 1–${n + 1}`, more].filter(Boolean).join('<br>')}</span></button>`;
      }).join('')}</div>`;
    }
    const upgradesScreen = (v) => `${io.nav('Upgrades')}${upgrades(v)}`;

    // ---- knights ----------------------------------------------------------------------------------
    const LABEL = { knight: 'Hire', activate: 'Activate', strengthen: 'Strengthen', moveKnight: 'Move', chase: 'Chase robber' };
    function knightsScreen(v) {
      const c = v.cities, up = c.knights.filter((k) => k.active).length;
      const facts = {
        knight: ['Strength 1', v.expansions.unlimited ? '' : `${v.pieces.knight1} left`], activate: [`${c.knights.length - up} resting`, ''],
        strengthen: ['+1 strength', ''], moveKnight: ['Uses the knight', ''], chase: ['Uses the knight', ''],
      };
      return `${io.nav('Knights')}<div class="grid">${Object.keys(LABEL).map((k) =>
        `<button class="tile piece${c.why[k] ? ' off' : ''}" data-man="${k}"${c.why[k] ? ' aria-disabled="true"' : ''}>${io.art(k)}<b>${LABEL[k]}</b>` +
        `<span class="cost">${io.chips(COST[k] || null, v.hand)}</span><span class="facts"><span>${facts[k][0]}</span><span>${facts[k][1]}</span></span></button>`).join('')}` +
        `<div class="men"><b>${c.strength}</b><span>active strength</span><small>${plural(c.knights.length, 'knight')}, ${up} active</small></div></div>`;
    }

    // ---- progress cards ------------------------------------------------------------------------------
    const list = (v) => CARDS.stacks(v.cities.prog.concat(v.cities.open));
    function cardsScreen(v) {
      const cards = list(v);
      return `${io.nav('Progress Cards')}${cards.length ? `<div class="grid cards">${cards.map((c) =>
        `<button class="dev" data-card="${c.card}" aria-label="${CARDS.CARDS[c.card].name}: read it">${CARDS.html(c.card, { n: c.n, ex: v.expansions })}</button>`).join('')}</div>`
        : `<div class="empty"><div class="backs">${CITIES.TRACK_IDS.map(CARDS.back).join('')}</div><p>You have no progress cards.</p></div>`}`;
    }

    // the choices a card asks for before it is played, under the opened card.
    // pick: what is chosen so far (null: nothing asked yet). done(action) plays it.
    const ASKS = ['spy', 'masterMerchant', 'deserter', 'merchantFleet', 'resourceMonopoly', 'tradeMonopoly', 'alchemist', 'commercialHarbor'];
    const onBoard = (card) => CITIES.BOARD_CARDS.includes(card);
    function ask(v, card, pick, foot, done, redraw) {
      const line = (t) => foot.appendChild(Object.assign(document.createElement('p'), { textContent: t }));
      const aim = v.cities.aim[card] || [];
      if (card === 'spy' || card === 'masterMerchant' || card === 'deserter') {
        line('Select a player.');
        const col = el('col');
        for (const x of aim) {
          const has = card === 'spy' ? plural(x.prog, 'progress card') : card === 'masterMerchant' ? plural(x.cards, 'card') : '';
          col.appendChild(button('big quiet', `${io.who(x.seat)} <small>${has}</small>`, () => done({ victim: x.seat })));
        }
        foot.appendChild(col);
      } else if (card === 'merchantFleet' || card === 'resourceMonopoly' || card === 'tradeMonopoly') {
        const all = Object.keys(v.hand);
        const kinds = card === 'merchantFleet' ? all : all.filter((r) => COM.includes(r) === (card === 'tradeMonopoly'));
        line(card === 'merchantFleet' ? 'Select the card to trade 2:1.' : card === 'tradeMonopoly' ? 'Select 1 commodity.' : 'Select 1 resource.');
        foot.appendChild(io.resourceRow(() => true, (r) => done({ kind: r }), kinds));
      } else if (card === 'alchemist') {
        const dice = pick.dice || (pick.dice = [1, 1]);
        dice.forEach((n, i) => {
          const row = el(`dice-row ${i ? '' : 'red'}`);
          for (let k = 1; k <= 6; k++) {
            const b = button(`die-pick${n === k ? ' on' : ''}`, io.pips(k), () => { dice[i] = k; redraw(); });
            b.setAttribute('aria-label', `${i ? 'White' : 'Red'} die: ${k}`);
            b.setAttribute('aria-pressed', n === k);
            row.appendChild(b);
          }
          foot.appendChild(row);
        });
        foot.appendChild(button('big', `Set the dice to ${dice[0] + dice[1]}`, () => done({ dice: dice.slice() })));
      } else if (card === 'commercialHarbor') {
        const cards = pick.cards || (pick.cards = {}), n = io.total(cards);
        line(`Select up to ${plural(aim.length, 'resource')} to offer.`);
        foot.appendChild(io.resourceRow((r) => n < aim.length && (cards[r] || 0) < v.hand[r], (r) => { cards[r] = (cards[r] || 0) + 1; redraw(); }, null, cards));
        foot.appendChild(button('big', n ? `Offer ${plural(n, 'card')}` : 'Offer', () => done({ cards: Object.assign({}, cards) }), !n));
      }
    }

    // ---- tasks ---------------------------------------------------------------------------------------------
    function taskBox(v) {
      const t = v.cities.task;
      const key = JSON.stringify([t.k, t.from, t.to, t.n]);
      if (key !== taskKey) { taskKey = key; choice = null; }
      const settle = (a) => { io.act(Object.assign({ t: 'task', k: t.k }, a)); io.buzz(20); taskKey = ''; };
      if (t.k === 'deck') {
        const box = el('box', '<h3>Draw 1 progress card</h3>');
        const row = el('decks');
        for (const d of t.decks) row.appendChild(button('deck', `${CARDS.back(d)}<b>${TRACKS[d].name}</b>`, () => settle({ deck: d })));
        box.appendChild(row);
        return box;
      }
      if (t.k === 'drop' || t.k === 'spy') {
        const mine = t.k === 'drop', cards = mine ? v.cities.prog : t.cards;
        const box = el('box', mine ? `<h3>Return 1 progress card</h3><p>You may hold ${CITIES.HOLD}.</p>` : `<h3>Take 1 of ${io.esc(io.nameOf(t.from))}’s cards</h3>`);
        const row = el('choose');
        for (const c of CARDS.stacks(cards)) {
          const b = button(`dev${choice === c.card ? ' on' : ''}`, CARDS.html(c.card, { n: c.n, ex: v.expansions }), () => { choice = c.card; io.redraw(); });
          b.setAttribute('aria-pressed', choice === c.card);
          row.appendChild(b);
        }
        box.appendChild(row);
        box.appendChild(button('big', mine ? 'Return this card' : 'Take this card', () => settle({ card: choice }), !cards.includes(choice)));
        return box;
      }
      if (t.k === 'harbor') {
        const box = el('box', `<h3>${io.esc(io.nameOf(t.to))} gives you 1 ${t.res}</h3><p>Give 1 commodity in return.</p>`);
        box.appendChild(io.resourceRow((r) => v.hand[r] > 0, (r) => settle({ com: r }), COM));
        return box;
      }
      return null;
    }
    // cards to give away or to take from someone (cardpick.js draws the picking), or null
    function pickJob(v) {
      const t = v.cities.task, loot = t.k === 'loot';
      if (!loot && t.k !== 'give') return null;
      const from = loot ? Object.fromEntries(Object.entries(t.hand).filter(([, n]) => n)) : v.hand;
      return {
        id: JSON.stringify([t.k, t.from, t.to, t.n, from]), n: t.n, from, hand: !loot, counts: loot,
        ask: loot ? 'Take' : `Give ${io.nameOf(t.to)}`, after: loot ? ` from ${io.nameOf(t.from)}` : '', button: loot ? 'Take these' : 'Give these',
        done: (cards) => io.act({ t: 'task', k: t.k, cards }),
      };
    }

    // what a placement on the board is called
    const PLACE = {
      wall: 'Build a city wall', knight: 'Place a knight', activate: 'Activate a knight', strengthen: 'Strengthen a knight', moveKnight: 'Move a knight', chase: 'Chase the robber',
      engineer: 'Build a city wall', medicine: 'Upgrade a settlement', smith: 'Strengthen up to 2 knights', intrigue: 'Displace a knight', merchant: 'Place the merchant', inventor: 'Swap 2 number tokens',
      diplomat: 'Remove a road', pillage: 'The barbarians pillage 1 of your cities', metropolis: 'Place the metropolis', retreat: 'Move your displaced knight', deserter: 'Place a knight',
    };

    return { eventDie, EVENT_NAME, strip, upgrades, upgradesScreen, knightsScreen, cardsScreen, list, ask, ASKS, onBoard, taskBox, pickJob, PLACE };
  }

  root.CITIESPAD = { create };
})(window);
