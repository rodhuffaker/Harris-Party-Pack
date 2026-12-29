// Game of Farms — a farmer's phone, laid out like Settlers' (settlers/pad/pad.js). What you grow
// and your money stay at the top; the middle is the die, the action tiles, or the screen opened
// from one; End turn is at the bottom. Everything else plays out on the TV. The TV only sends a
// result once it has finished showing it, so the phone never gets ahead of the board.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const enc = new TextEncoder(), dec = new TextDecoder();
  const { ICONS, money, kmoney, times } = BF_ART;

  let lookAt = 0;
  const S = { ws: null, joined: false, rejected: false, lastMsg: 0, st: null, watching: false, wasMyTurn: false, offerSeen: 0,
    sheet: null,      // the screen open in the middle (SHEETS), or null: the tiles, or the die
    away: false,      // the die was put away to see the tiles
    view: null,       // the card opened up: { deal } or { ridge }
    armed: false, looking: false, rollKey: '' };

  // ---- connection ------------------------------------------------------------------
  function connect() {
    if (S.rejected) return;
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?${PHONE.query('farms')}`);
    ws.binaryType = 'arraybuffer';
    S.ws = ws;
    ws.onopen = () => { S.lastMsg = performance.now(); sameVersion(); };
    REMOTE.on(ws);
    ws.onmessage = (e) => {
      S.lastMsg = performance.now();
      $('offline').classList.add('hidden');
      let m;
      try { m = JSON.parse(typeof e.data === 'string' ? e.data : dec.decode(new Uint8Array(e.data))); } catch (err) { return; }
      onMessage(m);
    };
    ws.onclose = () => {
      if (S.ws !== ws) return;
      S.ws = null;
      if (S.joined && !S.rejected) $('offline').classList.remove('hidden');
      setTimeout(connect, 1500);
    };
  }
  // the pack was updated while this page was open: load the page again so the two match
  let version = null;
  function sameVersion() {
    fetch('/build.json', { cache: 'no-store' }).then((r) => (r.ok ? r.text() : null)).then((v) => {
      if (v && version && v !== version) location.reload();
      version = version || v;
    }).catch(() => { /* asked again the next time it connects */ });
  }
  const send = (obj) => { if (S.ws && S.ws.readyState === 1) S.ws.send(enc.encode(JSON.stringify(obj))); };

  setInterval(() => {
    if (!S.ws || S.ws.readyState !== 1) return;
    send({ t: 'hb' });
    if (performance.now() - S.lastMsg > 4500) S.ws.close();
  }, 1000);

  function onMessage(m) {
    if (m.t === 'state') { S.st = m; render(); return; }
    if (m.t === 'hb') return;
    if (PHONE.follow(m)) { S.rejected = true; return; }
    if (m.t === 'reject') {
      S.rejected = true;
      if (m.why === 'removed') showMsg(...PHONE.REMOVED);
      else showMsg('Can’t join', 'The game didn’t let this phone in.');
      $('msg-retry').textContent = m.why === 'removed' ? 'Join again' : 'Try again';
      if (S.ws) S.ws.close();
    }
  }

  function showMsg(title, text) {
    $('msg-title').textContent = title;
    $('msg-text').textContent = text;
    $('msg').classList.remove('hidden');
  }
  function show(name) {
    for (const s of ['join', 'wait', 'claim', 'game', 'over']) $(s).classList.toggle('hidden', s !== name);
  }
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const buzz = (ms) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* no buzz */ } };
  let toastT = 0;
  function toast(text) {
    const t = $('toast');
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('show'), 2600);
  }
  // put HTML in a place only when it changed, so pictures don't blink and scrolling stays put
  const fill = (el, html) => { if (el.kept === html) return false; el.innerHTML = html; el.kept = html; return true; };
  const nav = (title) => `<div class="nav"><button class="back-btn" data-open="home" aria-label="Back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4 7 12l8 8" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button><h2>${title}</h2></div>`;
  const pics = FARM_PICS.create(() => { if (S.st) render(); });
  const trade = FARM_TRADE.create({ box: $('mid'), foot: $('foot'), cards: $('hand'), nav, hand: () => drawHand(S.st), send, buzz, toast });

  // ---- drawing ---------------------------------------------------------------------
  // the playbook behind the ? and the play-along tutorial (book.js)
  const book = BOOK.create({ message: () => S.st, tab: () => (S.view ? (S.view.deal !== undefined ? 'deals' : 'bank') : S.sheet || 'home'), own: () => (S.st && S.st.farms && S.st.you >= 0 ? S.st.farms[S.st.you].own : null) });
  function render() { drawScreen(); book.draw(); }
  function drawScreen() {
    const st = S.st;
    if (!st) return;
    if (st.phase === 'lobby') { S.watching = false; renderLobby(st); return; }
    if (st.phase === 'over') { renderOver(st); return; }
    if (st.you < 0) {
      if (st.claim && st.claim.length && !S.watching) { renderClaim(st); return; }
      renderWatch(st);
      return;
    }
    renderGame(st);
  }

  function renderLobby(st) {
    show('wait');
    const me = st.you >= 0 ? st.players[st.you] : null;
    $('you-dot').style.background = me ? me.color : '#2b2118';
    $('you-line-text').innerHTML = me ? `You're in as <b>${esc(me.name)}</b>` : `All 6 farms are taken. You can watch, as <b>${esc(st.name)}</b>.`;
    $('rename-form').classList.toggle('hidden', !me);
    if (me && document.activeElement !== $('rename')) $('rename').value = me.name;
    const lead = st.players.find((p) => !p.cpu && p.online);
    $('who').innerHTML = st.players.map((p) => `<li class="${p.online ? '' : 'off'}"><span class="dot" style="background:${p.color}"></span>${esc(p.name)}${p.cpu ? ' <small>CPU</small>' : ''}${p === lead ? PHONE.CROWN : ''}</li>`).join('');
    $('goal-line').textContent = `Goal: a farm worth ${kmoney(st.target)}.`;
    const ready = st.players.filter((p) => p.online).length;
    $('start').classList.toggle('hidden', !st.leader);
    $('start').disabled = ready < st.min;
    $('wait-text').textContent = PHONE.waitText({ host: st.leader, hostName: st.hostName, online: ready, min: st.min });
  }

  function renderClaim(st) {
    show('claim');
    $('claim-list').innerHTML = st.claim.map((c) => `<button class="claim" data-seat="${c.seat}"><span class="dot" style="background:${c.color}"></span><b>${esc(c.name)}</b>` +
      `<small>${c.cpu ? 'CPU farm' : 'phone away'} · ${money(st.farms[c.seat].worth)}</small></button>`).join('');
  }

  function renderWatch(st) {
    show('game');
    for (const id of ['hand', 'goods', 'tray', 'touch', 'viewer', 'last-roll']) $(id).classList.add('hidden');
    $('body').classList.remove('rolling', 'touching');
    document.body.classList.remove('my-turn');
    $('me-name').textContent = 'Watching';
    $('me-when').textContent = '';
    $('me-dot').style.background = '#2b2118';
    $('status').textContent = `${st.farms[st.turn].name}’s turn`;
    $('mid').className = 'mid';
    fill($('mid'), allList(st));
    fill($('foot'), '');
  }

  function renderGame(st) {
    show('game');
    for (const id of ['hand', 'goods']) $(id).classList.remove('hidden');
    const me = st.farms[st.you], mine = st.turn === st.you;
    pics.load(me.color);
    $('game').style.setProperty('--me', me.color);
    $('body').style.setProperty('--dots', me.color);   // your die has your color's dots
    $('me-dot').style.background = me.color;
    $('me-name').textContent = me.name;
    const sq = BF.SQUARES[me.pos];
    $('me-when').textContent = `${sq.kind === 'newyear' ? 'New Year' : sq.name.replace(/^([A-Z][a-z]{2})\w*(?=, week)/, '$1')}, year ${me.year}`;
    // whose turn it is, and nothing more
    $('status').textContent = mine ? 'Your turn' : `${st.farms[st.turn].name}’s turn`;
    document.body.classList.toggle('my-turn', mine);
    if (mine && !S.wasMyTurn) { buzz([30, 60, 30]); goHome(); }
    S.wasMyTurn = mine;
    trade.take(st);
    // somebody wants to trade (or has answered with an offer of their own): show it, once
    const o = trade.incoming(st);
    if (o && o.id !== S.offerSeen) {
      S.offerSeen = o.id;
      S.sheet = 'trade';
      S.view = null;
      stopLooking(true);
      buzz([80, 60, 80]);
    }
    if (S.sheet === 'trade' && !canTrade(st)) S.sheet = null;
    drawRoll(st);
    drawGoods(st);
    drawMiddle(st);
    drawHand(st);
    drawViewer(st);
  }
  function goHome() { S.sheet = null; S.away = false; S.view = null; }

  // the last roll, by the ? until the next one lands
  let rolled = '';
  function drawRoll(st) {
    const box = $('last-roll'), r = st.lastRoll, key = r ? `${r.n} ${r.color} ${st.turn} ${st.step}` : '';
    box.classList.toggle('hidden', !r);
    if (key === rolled) return;
    const news = !r || !fill(box, `<span class="pips">${pips(r.n)}</span>`) ? false : !!rolled;
    rolled = key;
    if (!r) return;
    box.style.setProperty('--dots', r.color);
    box.setAttribute('aria-label', `Last roll: ${r.n}`);
    box.classList.toggle('new', news);
  }

  // what you grow, along the top. While a trade is laid out, what you give has left your farm.
  const GROW = { hay: 'Hay', wheat: 'Wheat', corn: 'Corn', orchard: 'Apples', cattle: 'Cattle' };
  function drawHand(st) {
    if (!$('hand').children.length) $('hand').innerHTML = Object.keys(GROW).map((k) => `<button type="button" class="card res-${k}" data-crop="${k}">${ICONS[k]}<b></b><small>${GROW[k]}</small></button>`).join('');
    const own = st.farms[st.you].own, left = S.sheet === 'trade' && !S.view ? trade.hand() : null;
    $('hand').classList.toggle('tap', !!left);
    for (const el of $('hand').children) {
      const k = el.dataset.crop, n = (left || own)[k], many = k === 'cattle' ? n : n * 10;
      el.querySelector('b').textContent = many;
      el.classList.toggle('none', !n);
      if (left) el.dataset.hold = `give:${k}:1`; else delete el.dataset.hold;
      el.tabIndex = left ? 0 : -1;
      el.setAttribute('aria-label', `${left ? 'Give ' : ''}${GROW[k]}: ${many} ${k === 'cattle' ? 'head' : 'acres'}`);
    }
  }
  function drawGoods(st) {
    const me = st.farms[st.you];
    fill($('goods'), `<div class="good"><small>Cash</small><b>${money(me.cash)}</b></div><div class="good"><small>Loan</small><b>${money(me.loan)}</b></div>` +
      `<div class="good"><small>Worth, of ${kmoney(st.target)}</small><b>${money(me.worth)}</b><i style="width:${Math.max(0, Math.min(100, (me.worth / st.target) * 100))}%;background:${me.color}"></i></div>`);
  }

  // ---- what can be done now ------------------------------------------------------------
  const canAct = (st) => st.turn === st.you && !st.busy && st.step !== 'harvest';
  const canTrade = (st) => (st.turn === st.you && st.step !== 'harvest') || (!!st.offer && (st.offer.to === st.you || st.offer.from === st.you));
  const canLook = (st) => canAct(st) && st.can3d;
  const mayRoll = (st) => st.turn === st.you && !st.busy && (st.step === 'office' || st.step === 'harvest');
  // why nothing can be done with a button right now
  const notNow = (st) => (st.turn !== st.you ? 'It’s not your turn.' : st.step === 'harvest' ? 'Roll for your harvest first.' : 'One moment.');

  // ---- the middle of the screen: the die, an opened screen, or the action tiles -------------
  const SHEETS = { deals: dealsScreen, bank: bankScreen, farm: farmScreen, all: (st) => nav('Everyone') + allList(st), pay: () => `${nav('Payouts')}<div class="pay-chart"></div>` };
  let middle = '';
  function drawMiddle(st) {
    const mid = $('mid'), foot = $('foot'), harvest = st.step === 'harvest';
    // every turn starts with the die, and so does the roll for a harvest, whatever was open
    const key = mayRoll(st) ? `${st.step} ${st.farms[st.you].pos} ${st.farms[st.you].year}` : st.turn === st.you ? S.rollKey : '';
    if (key !== S.rollKey) { S.rollKey = key; if (key) goHome(); }
    // the touchpad only stays up while it can still be used
    if (S.looking && (!canLook(st) || (!st.looking && performance.now() - lookAt > 2000))) stopLooking(false);
    const rolling = mayRoll(st) && !S.sheet && !S.away && !S.looking;
    if (rolling || !thrown) $('tray').classList.toggle('hidden', !rolling);   // (a thrown die is left to fly off)
    $('body').classList.toggle('rolling', rolling || thrown);
    $('touch').classList.toggle('hidden', !S.looking);
    $('body').classList.toggle('touching', S.looking);
    const shown = rolling || thrown ? 'roll' : S.sheet || 'home';
    mid.classList.toggle('home', shown === 'home');
    mid.classList.toggle('fit', shown === 'trade');   // trading fits without scrolling (trade.css)
    if (shown === 'trade') { mid.kept = null; trade.draw(); } else if (!thrown) {
      const html = shown === 'roll' ? (harvest ? reapBox(st) : beforeRoll(st)) : shown === 'home' ? homeScreen(st) : SHEETS[shown](st);
      if (fill(mid, html) && shown === 'pay') FARM_PAYOUTS.wire(mid.querySelector('.pay-chart'), st.farms[st.you].own);
      fill(foot, shown !== 'home' ? '' : mayRoll(st) ? '<button class="big" data-open="die">Back to the die</button>' : canAct(st) && st.step === 'after' ? '<button id="end" class="big">End turn</button>' : '');
    }
    if (shown !== middle) { middle = shown; mid.scrollTop = 0; }
  }

  const tile = (st, id, art, label, { n, off } = {}) => `<button class="tile${off ? ' off' : ''}" data-open="${id}"${off ? ' aria-disabled="true"' : ''}>${art}<b>${label}</b>${n ? `<span class="count">${n}</span>` : ''}</button>`;
  const pic = (st, name) => pics.html(name, st.farms[st.you].color);
  const MAIN = { deals: 'Deals', trade: 'Trade', bank: 'Bank' };
  const mainTiles = (st) => Object.entries(MAIN).map(([id, label]) => tile(st, id, pic(st, id), label, { n: id === 'deals' ? st.hand.length : id === 'trade' && trade.incoming(st) ? 1 : 0, off: id === 'trade' && !canTrade(st) })).join('');
  function homeScreen(st) {
    return `<div class="tiles">${mainTiles(st)}${tile(st, 'farm', pic(st, 'farm'), 'My farm')}${tile(st, 'all', pic(st, 'farmers'), 'Everyone')}${tile(st, 'pay', pic(st, 'payouts'), 'Payouts')}</div>` +
      (canLook(st) ? '<button class="small quiet look-btn" data-open="look">Look around</button>' : '');
  }
  // over the die: what can still be done before the roll
  const beforeRoll = (st) => `<div class="pre-roll">${mainTiles(st)}${tile(st, 'more', '<span class="dots"><i></i><i></i><i></i></span>', 'More')}</div>`;
  // or the harvest being rolled for, and what each number would pay
  function reapBox({ reap }) {
    if (!reap) return '';
    return `<div class="reap"><div class="reap-top">${ICONS[reap.crop]}<span><b>${esc(reap.label)}</b><small>${reap.crop === 'cattle' ? `${reap.units} head` : `${reap.units * 10} acres`}` +
      `${reap.mod !== 1 ? `, pays ${times(reap.mod)}` : ''}</small></span></div>${FARM_PAYOUTS.strip(reap.pays)}</div>`;
  }

  // ---- My farm ---------------------------------------------------------------------------
  const NAMES = { hay: 'Hay', wheat: 'Wheat', corn: 'Corn', orchard: 'Apple orchard', cattle: 'Cattle', tractor: 'Tractor', harvester: 'Harvester' };
  function farmScreen(st) {
    const me = st.farms[st.you];
    const own = (k, n, worth) => `<div class="tile piece">${pic(st, k)}<b>${NAMES[k]}</b><span class="facts"><span>${n}</span><span>${money(worth)}</span></span></div>`;
    const have = [...BF.FIELDS.filter((k) => me.own[k]).map((k) => own(k, `${me.own[k] * 10} acres`, me.own[k] * BF.CROPS[k].value)),
      me.own.cattle && own('cattle', `${me.own.cattle} head`, me.own.cattle * BF.CROPS.cattle.value),
      ...Object.keys(BF.GEAR).filter((k) => me.own[k]).map((k) => own(k, 'Worth', BF.GEAR[k].value))].filter(Boolean);
    const notes = [];
    for (const [c, x] of Object.entries(me.mods)) if (x !== 1) notes.push(`<li class="${x > 1 ? 'up' : 'down'}">Your next ${BF.CROPS[c].name.toLowerCase()} harvest pays <b>${{ 2: 'double', 4: 'four times as much', 0.5: 'half', 0.25: 'a quarter' }[x] || times(x)}</b>.</li>`);
    if (me.skip) notes.push('<li class="down">You miss your next turn.</li>');
    if (me.worth >= st.target && me.loan > 0) notes.unshift(`<li class="up">You’re past the goal! Pay off your ${money(me.loan)} loan to win.</li>`);
    if (!me.own.tractor && me.own.hay) notes.push(`<li>No tractor: each hay cutting costs ${money(BF.HIRE.hay.each)} a field to hire one, from the closest farmer who has one.</li>`);
    if (!me.own.harvester && (me.own.wheat || me.own.corn)) notes.push(`<li>No harvester: hiring one for your wheat and corn costs ${money(BF.HIRE.wheat.each)} a field, from the closest farmer who has one.</li>`);
    if (me.own.cattle) {
      const feeds = me.feeds;
      const from = me.ridges.length ? `your hay and ${me.ridges.map((r) => BF.RIDGES[r].name).join(' and ')}` : 'your hay';
      notes.push(`<li class="${me.own.cattle > feeds ? 'down' : ''}">${from[0].toUpperCase() + from.slice(1)} feed${me.ridges.length ? '' : 's'} ${feeds} head; you have ${me.own.cattle}.${me.own.cattle > feeds ? ' Rent a ridge at the Bank.' : ''}</li>`);
    }
    return `${nav('My farm')}<div class="grid">${have.join('')}</div>${notes.length ? `<ul class="notes">${notes.join('')}</ul>` : ''}` +
      '<p class="fine">Net worth = cash + land, cattle and machines − loan. You can’t win until your loan is paid off.</p>';
  }

  // ---- Deals: your cards, two to a row; tap one to read and buy it ---------------------------
  const dealCard = (st, d, words = '') => `<div class="dc">${pic(st, pics.deal(d.gets))}<div class="dc-name">${esc(d.title)}</div><div class="dc-price">${money(d.price)}</div>${words}</div>`;
  function dealsScreen(st) {
    return nav('Deals') + (st.hand.length ? `<div class="grid cards">${st.hand.map((d) => `<button class="dev${d.why ? ' off' : ''}" data-deal="${d.card}" aria-label="${esc(d.title)}, ${money(d.price)}: read it">${dealCard(st, d)}</button>`).join('')}</div>`
      : '<p class="empty">No Deal cards yet. Land on a Deal square to get one.</p>');
  }

  // ---- the bank: the loan, and the ridges -----------------------------------------------------
  function bankScreen(st) {
    const me = st.farms[st.you], mine = canAct(st);
    const b = (what, n, text, on) => `<button class="small quiet" data-${what}="${n}"${on ? '' : ' disabled'}>${text}</button>`;
    const borrow = (n) => b('borrow', n, money(n), mine && me.loan + 1000 <= st.limit), repay = (n) => b('repay', n, n === 'all' ? 'All I can' : money(n), mine && me.loan && me.cash > 0);
    return `${nav('Bank')}<div class="box"><p class="owed"><b>${money(me.loan)}</b><span class="dim">owed, limit ${money(st.limit)}</span></p><p class="dim">Costs 10% every New Year.</p>` +
      `<p class="label">Borrow</p><div class="row">${borrow(1000)}${borrow(5000)}</div><p class="label">Pay back</p><div class="row">${repay(1000)}${repay(5000)}${repay('all')}</div></div>` +
      `<p class="label">Ridges for grazing</p><div class="grid">${BF.RIDGES.map((r, i) => {
        const who = st.ridges[i], free = who < 0;
        return `<button class="tile piece${free || who === st.you ? '' : ' off'}" data-ridge="${i}">${pic(st, `ridge${i}`)}<b>${esc(r.name)}</b><span class="cost${free && me.cash >= r.rent ? '' : ' short'}">${money(r.rent)} a year</span>` +
          `<span class="facts"><span>Feeds ${r.head}</span><span>${free ? 'Free' : who === st.you ? 'Yours ✓' : `${esc(st.farms[who].name)}’s`}</span></span></button>`;
      }).join('')}</div>`;
  }

  // ---- a card opened up: big in the middle, with what you can do with it underneath ------------
  function openView(view, from) {
    S.view = view;
    S.armed = false;
    render();
    const el = $('viewer-card').firstElementChild;
    $('viewer-card').scrollTop = 0;
    if (!from || !el || !el.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const a = from.getBoundingClientRect(), b = el.getBoundingClientRect();
    el.animate([{ transform: `translate(${a.left + a.width / 2 - b.left - b.width / 2}px, ${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${a.width / b.width})` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2, .8, .3, 1)' });
  }
  function drawViewer(st) {
    const d = S.view && S.view.deal !== undefined ? st.hand.find((x) => x.card === S.view.deal) : null;
    if (S.view && S.view.deal !== undefined && !d) S.view = null;   // bought, or thrown away
    $('viewer').classList.toggle('hidden', !S.view);
    if (!S.view) return;
    const me = st.farms[st.you], mine = canAct(st), btn = (attrs, text, cls) => `<button class="${cls}" ${attrs}>${text}</button>`;
    if (d) {
      const brief = FARM_PAYOUTS.brief(d.gets), why = !mine ? notNow(st) : d.why;
      fill($('viewer-card'), dealCard(st, d, `<div class="dc-text"><p>${esc(d.text)}</p>${brief ? `<p>${brief}</p>` : ''}</div>`));
      const cash = me.cash >= d.price;
      fill($('viewer-foot'), (why ? `<p>${esc(why)}</p>` : (cash ? btn(`data-buy="${d.card}" data-cash="${d.price}"`, `Pay ${money(d.price)}`, 'big') : '') +
        (d.least < d.price ? btn(`data-buy="${d.card}" data-cash="${d.least}"`, `Pay ${money(d.least)}, borrow ${money(d.price - d.least)}`, cash ? 'big quiet' : 'big') : '')) +
        btn(`data-pass="${d.card}"${st.busy ? ' disabled' : ''}`, S.armed ? 'Tap again to throw away' : 'Throw away', `small ${S.armed ? 'armed' : 'quiet'}`));
      return;
    }
    const i = S.view.ridge, r = BF.RIDGES[i], who = st.ridges[i];
    fill($('viewer-card'), `<div class="dc">${pic(st, `ridge${i}`)}<div class="dc-name">${esc(r.name)}</div><div class="dc-price">${money(r.rent)} a year</div><div class="dc-text"><p>Feeds ${r.head} cattle. You pay now and again every New Year.</p></div></div>`);
    fill($('viewer-foot'), who >= 0 && who !== st.you ? `<p>${esc(st.farms[who].name)} is renting it.</p>` : !mine ? `<p>${notNow(st)}</p>`
      : who === st.you ? btn(`data-unrent="${i}"`, 'Give back', 'big quiet') : me.cash < r.rent ? '<p>You don’t have the cash for it.</p>' : btn(`data-rent="${i}"`, `Rent for ${money(r.rent)}`, 'big'));
  }

  function allList(st) {
    const order = st.farms.map((f, i) => Object.assign({ seat: i }, f)).sort((a, b) => b.worth - a.worth);
    return `<div class="all-list">${order.map((f, i) => `<div class="farm-row ${f.seat === st.turn && st.phase === 'play' ? 'now' : ''}"><b class="rank">${i + 1}</b><span class="dot" style="background:${f.color}"></span>` +
      `<span class="nm">${esc(f.name)}${f.cpu ? ' <small>CPU</small>' : ''}</span><span class="w">${money(f.worth)}</span>` +
      `<div class="mini">${BF.FIELDS.filter((k) => f.own[k]).map((k) => `<span>${ICONS[k]}${f.own[k] * 10}</span>`).join('')}${f.own.cattle ? `<span>${ICONS.cattle}${f.own.cattle}</span>` : ''}${f.own.tractor ? ICONS.tractor : ''}${f.own.harvester ? ICONS.harvester : ''}</div></div>`).join('')}</div>`;
  }

  function renderOver(st) {
    show('over');
    const w = st.farms[st.winner];
    $('over-title').textContent = st.winner === st.you ? 'You win!' : `${w.name} wins!`;
    $('over-list').innerHTML = allList(st);
    $('over-buttons').classList.toggle('hidden', !st.leader);
    $('over-wait').textContent = st.leader ? '' : `Waiting for ${st.hostName || 'the host'} to play again.`;
  }

  // ---- buttons ---------------------------------------------------------------------
  $('join-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const n = $('name').value.trim();
    if (!n) return;
    PHONE.setName(n);
    S.joined = true;
    connect();
    $('join').classList.add('hidden');
  });
  $('rename-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const n = $('rename').value.trim();
    if (!n) return;
    PHONE.setName(n);
    send({ t: 'name', name: n });
    $('rename').blur();
  });
  $('start').onclick = () => send({ t: 'start' });
  $('again').onclick = () => send({ t: 'again' });
  $('to-lobby').onclick = () => send({ t: 'lobby' });
  $('just-watch').onclick = () => { S.watching = true; render(); };
  $('claim-list').addEventListener('click', (e) => {
    const b = e.target.closest('[data-seat]');
    if (b) send({ t: 'claim', seat: +b.dataset.seat });
  });
  $('body').addEventListener('click', (e) => {
    const st = S.st, b = e.target.closest('button');
    if (!b || b.disabled || !st || st.you < 0) return;
    const d = b.dataset, me = st.farms[st.you];
    if (d.open) {
      if (thrown) return;
      if (d.open === 'trade' && !canTrade(st)) { toast(notNow(st)); return; }
      if (d.open === 'look') startLooking();
      else if (d.open === 'more') S.away = true;
      else if (d.open === 'die') S.away = false;
      else if (d.open === 'home') { if (S.looking) stopLooking(true); S.sheet = null; } else S.sheet = d.open;
      render();
    } else if (b.id === 'end') { send({ t: 'end' }); b.disabled = true; }
    else if (d.deal) openView({ deal: +d.deal }, b);
    else if (d.ridge) openView({ ridge: +d.ridge }, null);
    else if (d.buy) { send({ t: 'buy', card: +d.buy, cash: +d.cash }); b.disabled = true; buzz(15); }
    else if (d.pass) { if (S.armed) { S.armed = false; send({ t: 'pass', card: +d.pass }); b.disabled = true; } else { S.armed = true; render(); } }
    else if (d.rent) { send({ t: 'rent', ridge: +d.rent }); buzz(15); closeView(); }
    else if (d.unrent) { send({ t: 'unrent', ridge: +d.unrent }); closeView(); }
    else if (d.borrow) send({ t: 'borrow', n: +d.borrow });
    else if (d.repay) send({ t: 'repay', n: d.repay === 'all' ? Math.min(me.cash, me.loan) : +d.repay });
  });
  // the ✕, or a tap beside the card, puts it back
  const closeView = () => { S.view = null; render(); };
  $('viewer').addEventListener('click', (e) => { if (!e.target.closest('.dc') && !e.target.closest('.viewer-foot')) closeView(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.view) closeView(); });
  $('msg-retry').onclick = () => { $('msg').classList.add('hidden'); S.rejected = false; connect(); };

  // ---- the die: drag it about, shake it, and flick it up off the top --------------------
  const tray = $('tray');
  const dieEl = $('die');
  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  function pips(n) { return Array.from({ length: 9 }, (_, i) => `<i class="${PIPS[n].includes(i) ? 'on' : ''}"></i>`).join(''); }
  const face = (n) => { dieEl.children[0].innerHTML = pips(n); };
  face(5);
  let grab = null, thrown = false;
  function resetDie() {
    grab = null; thrown = false;
    tray.classList.remove('flying');
    dieEl.style.transform = 'rotate(-8deg)';
  }
  tray.addEventListener('pointerdown', (e) => {
    if (thrown || e.target.closest('button')) return;
    tray.setPointerCapture(e.pointerId);
    const r = tray.getBoundingClientRect();
    grab = { id: e.pointerId, cx: r.left + r.width / 2, cy: r.top + r.height * 0.55, pts: [{ x: e.clientX, y: e.clientY, t: performance.now() }], shakes: 0, lastDir: 0 };
    moveDie(e.clientX, e.clientY);
  });
  tray.addEventListener('pointermove', (e) => {
    if (!grab || e.pointerId !== grab.id) return;
    const t = performance.now();
    const prev = grab.pts[grab.pts.length - 1];
    grab.pts.push({ x: e.clientX, y: e.clientY, t });
    while (grab.pts.length > 2 && t - grab.pts[0].t > 90) grab.pts.shift();
    const dir = Math.sign(e.clientX - prev.x + e.clientY - prev.y);
    if (dir && dir !== grab.lastDir && Math.hypot(e.clientX - prev.x, e.clientY - prev.y) > 4) {
      grab.lastDir = dir; grab.shakes++;
      face(1 + Math.floor(Math.random() * 6));
      buzz(8);
    }
    moveDie(e.clientX, e.clientY);
  });
  function moveDie(x, y) { dieEl.style.transform = `translate(${x - grab.cx}px, ${y - grab.cy}px) rotate(${(grab.shakes * 37) % 360 - 8}deg)`; }
  tray.addEventListener('pointerup', (e) => {
    if (!grab || e.pointerId !== grab.id) return;
    const a = grab.pts[0], b = grab.pts[grab.pts.length - 1];
    const dt = Math.max(1, b.t - a.t);
    const vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt;
    const speed = Math.hypot(vx, vy);
    const g = grab;
    grab = null;
    // a quick flick upward throws it; anything else drops it back in the tray
    if (vy < -0.6 && speed > 0.7) throwDie(Math.min(1, speed / 3), Math.max(-1, Math.min(1, vx / speed)), b.x - g.cx);
    else resetDie();
  });
  tray.addEventListener('pointercancel', () => resetDie());
  function throwDie(power, angle, dx) {
    thrown = true;
    tray.classList.add('flying');
    dieEl.style.transform = `translate(${dx + angle * 240}px, -110vh) rotate(${520 + Math.random() * 200}deg)`;
    buzz(30);
    send({ t: 'roll', power, angle });
    setTimeout(() => { resetDie(); if (S.st) render(); }, 700);
  }
  $('tray-roll').onclick = () => { if (!thrown) throwDie(0.6, 0, 0); };

  // ---- Look around: a touchpad for the board, with the gestures of Settlers (touch.js there) ----
  TOUCH.create({ el: $('touchpad'), piece: $('touch-art'), send });
  function startLooking() {
    lookAt = performance.now();
    S.looking = true;
    send({ t: 'look', on: true });
  }
  function stopLooking(tell) {
    if (!S.looking) return;
    S.looking = false;
    if (tell) send({ t: 'look', on: false });
  }

  // a name from before (any game in the pack) joins straight away
  const saved = PHONE.name();
  if (saved) { $('name').value = saved; S.joined = true; connect(); $('join').classList.add('hidden'); $('wait').classList.remove('hidden'); }
})();
