// Game of Farms — trading on a farmer's phone, laid out like Settlers' (settlers/pad/trade.js):
// what you give and what you get lie on a table as cards. A tap on your own cards at the top
// gives 10 acres (or 5 head), a tap under the table asks for something, a tap on the table takes
// it back, and holding on goes faster. An offer from someone else is answered here too. The rules
// are checked by the game (js/rules.js); this only offers what each farm really has.
(function (root) {
  'use strict';
  const { ICONS, money } = BF_ART;
  const NAMES = { hay: 'Hay', wheat: 'Wheat', corn: 'Corn', orchard: 'Apple orchard', cattle: 'Cattle', tractor: 'Tractor', harvester: 'Harvester' };
  const STEP = { cash: 500, cattle: 5 };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // the next amount up or down from n, on even steps, never past what there is
  function stepped(n, dir, step, max) {
    return dir > 0 ? Math.min(max, Math.floor(n / step) * step + step) : Math.max(0, Math.ceil(n / step) * step - step);
  }

  // io: { box and foot (where it draws), cards (the farm at the top, whose cards can be tapped), nav(title),
  //       hand() (draw that farm again), send(msg), buzz(ms), toast(text) }
  function create(io) {
    let st = null;
    let draft = null;     // the offer being laid out: { to, give, get, reply: the offer it answers, or 0 }
    let drawn = '';
    let keep = false;     // took my offer back (or turned theirs down): leave what I'd laid out, to try again

    const incoming = (s) => (s.offer && s.offer.to === s.you ? s.offer : null);
    const farm = (i) => st.farms[i];

    // what each side could put in: the most of each thing, and the ridges and Deal cards to pick from
    function limits(which) {
      const f = farm(which === 'give' ? st.you : draft.to);
      const other = farm(which === 'give' ? draft.to : st.you);
      const most = { cash: Math.max(0, Math.floor(f.cash / 100) * 100) };
      for (const k of BF.GOODS) most[k] = f.own[k];
      const blocked = Object.keys(BF.GEAR).filter((k) => f.own[k] && other.own[k]);
      for (const k of blocked) most[k] = 0;
      // you can't see anybody else's Deal cards, only the ones they have offered you
      const theirs = draft.reply && st.offer ? st.offer.give.deals : [];
      return { most, blocked, ridges: f.ridges, deals: which === 'give' ? st.hand.map((d) => d.card) : theirs };
    }

    // things may have changed since the last message: keep the draft to what's really there
    function tidy() {
      const mine = st.turn === st.you && st.step !== 'harvest';
      const o = incoming(st);
      if (draft && draft.reply && (!o || o.id !== draft.reply)) draft = null;
      if (draft && !draft.reply && !mine) draft = null;
      if (mine && !draft && !st.offer) {
        const to = st.farms.findIndex((f, i) => i !== st.you && f.online);
        if (to >= 0) draft = { to, give: BF.side(), get: BF.side(), reply: 0 };
      }
      if (!draft) return;
      for (const which of ['give', 'get']) {
        const l = limits(which), x = draft[which];
        for (const k of Object.keys(l.most)) x[k] = Math.min(x[k], l.most[k]);
        x.ridges = x.ridges.filter((r) => l.ridges.includes(r));
        x.deals = x.deals.filter((c) => l.deals.includes(c));
      }
    }

    // ---- drawing -----------------------------------------------------------------------------
    const SWAP = '<div class="tt-swap"><svg viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="17" fill="#a8322a"/><path d="M9 13h15m-4-4 4 4-4 4M25 22H10m4-4-4 4 4 4" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></div>';
    const emo = (x) => `<span class="emo">${x}</span>`;
    const PICTURE = { cash: emo('💵'), ridge: emo('⛰️'), deal: emo('🤝') };
    const ridge = (key) => (/^r\d/.test(key) ? +key.slice(1) : -1);
    const deal = (key) => (/^d\d/.test(key) ? +key.slice(1) : -1);
    const kind = (key) => (ridge(key) >= 0 ? 'ridge' : deal(key) >= 0 ? 'deal' : key);
    const icon = (key) => PICTURE[kind(key)] || ICONS[key];
    const name = (key) => (ridge(key) >= 0 ? BF.RIDGES[ridge(key)].name : deal(key) >= 0 ? BF.DEALS[deal(key)].title : key === 'cash' ? 'Cash' : NAMES[key]);
    const amount = (key, n) => (key === 'cash' ? money(n) : key === 'cattle' ? `${n}` : BF.FIELDS.includes(key) ? `${n * 10} ac` : '');
    const has = (x, key) => (ridge(key) >= 0 ? x.ridges.includes(ridge(key)) : deal(key) >= 0 ? x.deals.includes(deal(key)) : x[key] > 0);
    // everything on one side of an offer, in order
    const keys = (x) => ['cash', ...BF.FIELDS, 'cattle', ...Object.keys(BF.GEAR)].filter((k) => x[k] > 0).concat(x.ridges.map((r) => `r${r}`), x.deals.map((c) => `d${c}`));

    // what is on the table, card by card. Only what changed is touched, so a held finger keeps its card
    function lay(which, x, still) {
      const pile = io.box.querySelector(`[data-pile="${which}"]`), want = keys(x);
      for (const el of [...pile.children]) if (!want.includes(el.dataset.key)) el.remove();
      want.forEach((key, i) => {
        let el = pile.children[i];
        const text = amount(key, x[key]);
        if (!el || el.dataset.key !== key) {
          el = document.createElement(still ? 'div' : 'button');
          el.className = `tt-card res-${kind(key)}${text ? '' : ' named'}`;
          el.dataset.key = key;
          if (!still) { el.type = 'button'; el.dataset.hold = `${which}:${key}:-1`; el.setAttribute('aria-label', `Take back ${name(key)}`); }
          el.innerHTML = `${icon(key)}<span></span>`;
          pile.insertBefore(el, pile.children[i] || null);
        }
        el.lastChild.textContent = text || name(key).replace(/^.*: /, '');
      });
      io.box.querySelector(`[data-sum="${which}"]`).textContent = want.length ? sum(x) : '';
    }
    const table = () => `<div class="tt">${['give', 'get'].map((w) => `<div class="tt-half"><div class="tt-label">${w === 'give' ? 'You give' : 'You get'}</div><div class="tt-pile" data-pile="${w}"></div><small data-sum="${w}"></small></div>`).join('')}${SWAP}</div>`;
    // cash, machines, ridges and Deal cards, for one side
    function more(which) {
      const l = limits(which), out = [];
      const one = (key, text, off) => out.push(`<button type="button" ${key === 'cash' ? 'data-hold' : 'data-pick'}="${which}:${key}${key === 'cash' ? ':1' : ''}"${off ? ' disabled title="You each have one already"' : ''}>${icon(key)}<span>${text}</span></button>`);
      if (l.most.cash) one('cash', 'Cash');
      for (const k of Object.keys(BF.GEAR)) if (l.most[k] || l.blocked.includes(k)) one(k, NAMES[k], l.blocked.includes(k));
      for (const r of l.ridges) one(`r${r}`, esc(BF.RIDGES[r].name));
      for (const c of l.deals) one(`d${c}`, esc(BF.DEALS[c].title));
      return out.length ? `<div class="tt-more" data-more="${which}">${out.join('')}</div>` : '';
    }
    function editor() {
      const others = st.farms.map((f, i) => i).filter((i) => i !== st.you);
      const said = !draft.reply && st.said ? `<p class="tt-said">${esc(st.said)} turned down your offer.</p>` : '';
      const wants = `<div class="tt-wants">${[...BF.FIELDS, 'cattle'].map((k) => `<button type="button" class="tt-want res-${k}" data-hold="get:${k}:1" aria-label="Ask for ${NAMES[k]}">${ICONS[k]}<span></span></button>`).join('')}</div>`;
      const mine = more('give');
      return `${said}${table()}${mine ? `<div class="tt-label">You can add</div>${mine}` : ''}<div class="tt-label">What you want</div>${wants}${more('get')}` +
        (draft.reply ? '' : `<div class="tt-label">Trade with</div><div class="tt-with" style="--cols:${others.length}">${others.map((i) => `<button type="button" data-with="${i}" class="${i === draft.to ? 'on' : ''}" aria-pressed="${i === draft.to}" ${farm(i).online ? '' : 'disabled'}><span class="dot" style="background:${farm(i).color}"></span><span class="nm">${esc(farm(i).name)}</span></button>`).join('')}</div>`);
    }

    // land, cattle, machines and cash at their value; Deal cards and ridges are named, not priced
    function sum(x) {
      const w = BF.sideWorth(x), extra = [];
      if (x.deals.length) extra.push(x.deals.length > 1 ? `${x.deals.length} deals` : 'a deal');
      if (x.ridges.length) extra.push(x.ridges.length > 1 ? `${x.ridges.length} ridges` : 'a ridge');
      return `Worth ${w || !extra.length ? [money(w), ...extra].join(' + ') : extra.join(' + ')}`;
    }

    const answering = () => !!st.offer && st.offer.to === st.you && !(draft && draft.reply);
    const waiting = () => !!st.offer && st.offer.from === st.you;
    const editing = () => !!st && !!draft && !answering() && !waiting();
    const title = () => (answering() ? `${farm(st.offer.from).name}’s offer` : draft && draft.reply ? 'Counter-offer' : 'Trade');

    function html() {
      const o = st.offer;
      if (answering()) return `${table()}${o.why ? `<p class="tt-said">${esc(o.why)}</p>` : ''}`;
      if (waiting()) return `${table()}<p class="tt-wait">Waiting for ${esc(farm(o.to).name)}…</p>`;
      if (draft) return editor();
      return '<p class="empty">Nobody is around to trade with.</p>';
    }
    const btn = (what, text, cls = 'big') => `<button type="button" class="${cls}" data-do="${what}">${text}</button>`;
    function footHtml() {
      if (answering()) return `<div class="tt-foot">${btn('accept', 'Accept')}<div class="tt-two">${btn('counter', 'Counter-offer', 'big quiet')}${btn('decline', 'No thanks', 'big quiet')}</div></div>`;
      if (waiting()) return btn('withdraw', 'Take it back', 'big quiet');
      if (!draft) return '';
      return draft.reply ? `<div class="tt-foot tt-two">${btn('back', 'Back', 'big quiet')}${btn('send', 'Send')}</div>` : btn('send', 'Send offer');
    }

    const canSend = () => !st.busy && farm(draft.to).online && !BF.isEmpty(draft.give) && !BF.isEmpty(draft.get);

    // the cards and the numbers, filled in without redrawing (so a held button stays put)
    function paint() {
      const o = st.offer;
      if (answering()) { lay('give', o.get, true); lay('get', o.give, true); }
      else if (waiting()) { lay('give', o.give, true); lay('get', o.get, true); }
      else if (draft) {
        const l = { give: limits('give'), get: limits('get') };
        for (const w of ['give', 'get']) lay(w, draft[w]);
        for (const b of io.box.querySelectorAll('.tt-want, .tt-more [data-hold]')) {
          const [which, key] = b.dataset.hold.split(':'), left = l[which].most[key] - draft[which][key];
          b.classList.toggle('off', left <= 0);
          if (key !== 'cash') b.lastChild.textContent = l[which].most[key] ? left * (key === 'cattle' ? 1 : 10) : '';
          else b.lastChild.textContent = `${which === 'give' ? 'Your' : 'Their'} cash ${money(left)}`;
        }
        for (const b of io.box.querySelectorAll('[data-pick]')) { const [which, key] = b.dataset.pick.split(':'); b.setAttribute('aria-pressed', has(draft[which], key)); }
      }
      for (const b of io.foot.querySelectorAll('[data-do]')) b.disabled = b.dataset.do === 'send' ? !canSend() : b.dataset.do === 'accept' ? st.busy || !!(o && o.why) : !!st.busy;
      io.hand();
    }
    function toggle(x, key) {
      const list = ridge(key) >= 0 ? 'ridges' : deal(key) >= 0 ? 'deals' : null;
      if (!list) { x[key] = x[key] ? 0 : 1; return; }
      const i = +key.slice(1);
      x[list] = x[list].includes(i) ? x[list].filter((n) => n !== i) : x[list].concat(i);
    }

    // call with every new state, before drawing
    function take(state) {
      const had = st && st.offer;
      st = state;
      // the haggling is over: start the next offer from nothing
      if (had && !st.offer) { if (!keep && !st.said) draft = null; keep = false; }
      tidy();
    }
    function draw() {
      const h = io.nav(esc(title())) + html(), f = footHtml();
      if (h !== drawn || !io.box.querySelector('.trade')) {
        const slid = [...io.box.querySelectorAll('.tt-more')].map((x) => [x.dataset.more, x.scrollLeft]);
        io.box.innerHTML = `<div class="trade${answering() || waiting() ? ' asking' : ''}">${h}</div>`;
        drawn = h;
        for (const [w, x] of slid) { const el = io.box.querySelector(`[data-more="${w}"]`); if (el) el.scrollLeft = x; }
      }
      if (io.foot.kept !== f) { io.foot.innerHTML = f; io.foot.kept = f; }
      paint();
    }
    // the farm at the top while this panel is open: how much is left of each, or null when it's all there
    const hand = () => (editing() ? Object.fromEntries([...BF.FIELDS, 'cattle'].map((k) => [k, farm(st.you).own[k] - draft.give[k]])) : null);

    // ---- buttons ---------------------------------------------------------------------------------
    let held = 0;
    function letGo() { clearTimeout(held); held = 0; }
    function step(which, key, dir, times) {
      if (!draft || !editing()) { letGo(); return; }
      const x = draft[which];
      if (ridge(key) >= 0 || deal(key) >= 0 || BF.GEAR[key]) { letGo(); toggle(x, key); io.buzz(6); paint(); return; }
      const most = limits(which).most[key];
      // held down, cash goes faster and faster
      const by = (STEP[key] || 1) * (key === 'cash' && times > 14 ? 4 : 1);
      const n = stepped(x[key], dir, by, most);
      if (n === x[key]) { letGo(); if (!times && dir > 0) io.toast(which === 'give' ? `You have no more ${NAMES[key] ? NAMES[key].toLowerCase() : 'cash'}.` : `${farm(draft.to).name} has no more ${NAMES[key] ? NAMES[key].toLowerCase() : 'cash'}.`); return; }
      x[key] = n;
      io.buzz(6);
      paint();
    }
    function hold(e) {
      const b = e.target.closest('[data-hold]');
      if (!b || !editing()) return;
      const [which, key, dir] = b.dataset.hold.split(':');
      letGo();
      let times = 0;
      const again = () => { held = setTimeout(again, times ? 90 : 420); step(which, key, +dir, times++); };
      // (the row of extras slides under a finger: only a tap or a still finger counts there)
      if (e.pointerType === 'touch' && b.closest('.tt-more')) { held = setTimeout(again, 260); b.tapped = () => { if (!times) step(which, key, +dir, 0); }; return; }
      again();
    }
    for (const el of [io.box, io.cards]) {
      el.addEventListener('pointerdown', hold);
      el.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-hold]')) e.preventDefault(); });
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-hold]');
        if (!b || !editing()) return;
        // a finger or a mouse was dealt with on the way down; this is the keyboard, or a tap on the sliding row
        if (b.tapped) { b.tapped(); b.tapped = null; } else if (e.detail === 0) { const [which, key, dir] = b.dataset.hold.split(':'); step(which, key, +dir, 0); }
      });
    }
    for (const k of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(k, letGo);
    function press(e) {
      const b = e.target.closest('button');
      if (!b || b.disabled || !st) return;
      if (b.dataset.pick) { const [which, key] = b.dataset.pick.split(':'); toggle(draft[which], key); io.buzz(6); paint(); return; }
      if (b.dataset.with) {
        // somebody else: keep what you'd give, start again on what you'd get
        if (+b.dataset.with !== draft.to) { draft.to = +b.dataset.with; draft.get = BF.side(); tidy(); }
        draw();
        return;
      }
      const o = st.offer;
      switch (b.dataset.do) {
        case 'send':
          io.send(draft.reply ? { t: 'counter', id: draft.reply, give: draft.give, get: draft.get } : { t: 'offer', to: draft.to, give: draft.give, get: draft.get });
          b.disabled = true;
          io.buzz(15);
          break;
        case 'counter': draft = { to: o.from, give: BF.side(o.get), get: BF.side(o.give), reply: o.id }; draw(); break;
        case 'back': draft = null; draw(); break;
        case 'accept': case 'decline': case 'withdraw':
          keep = b.dataset.do !== 'accept';
          if (o) io.send({ t: b.dataset.do, id: o.id });
          b.disabled = true;
          break;
      }
    }
    io.box.addEventListener('click', press);
    io.foot.addEventListener('click', press);

    return { take, draw, incoming, hand };
  }

  const API = { create, stepped };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.FARM_TRADE = API;
})(typeof self !== 'undefined' ? self : this);
