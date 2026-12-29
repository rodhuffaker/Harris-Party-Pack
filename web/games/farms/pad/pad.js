// Game of Farms — a farmer's phone: your farm, your Deal cards and the bank.
// The die and End turn are here; everything else plays out on the TV. The TV only
// sends a result once it has finished showing it, so the phone never gets ahead of the board.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const enc = new TextEncoder(), dec = new TextDecoder();
  const { ICONS, money, kmoney, times } = BF_ART;

  let padAt = 0;
  const S = { ws: null, joined: false, rejected: false, lastMsg: 0, st: null, tab: 'farm', watching: false, wasMyTurn: false, armed: null, offerSeen: 0 };

  // ---- connection ------------------------------------------------------------------
  function connect() {
    if (S.rejected) return;
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?${PHONE.query('farms')}`);
    ws.binaryType = 'arraybuffer';
    S.ws = ws;
    ws.onopen = () => { S.lastMsg = performance.now(); };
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

  const trade = FARM_TRADE.create({ box: $('tab-trade'), send, buzz: (ms) => { if (navigator.vibrate) navigator.vibrate(ms); } });

  // ---- drawing ---------------------------------------------------------------------
  // the playbook behind the ? and the play-along tutorial (book.js)
  const book = BOOK.create({ message: () => S.st, tab: () => S.tab, own: () => (S.st && S.st.farms && S.st.you >= 0 ? S.st.farms[S.st.you].own : null) });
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
    $('game').classList.add('watch');
    $('me-name').textContent = 'Watching';
    $('me-dot').style.background = '#2b2118';
    S.tab = 'all';
    renderAct(st);
    renderTabs(st);
  }

  function renderGame(st) {
    show('game');
    $('game').classList.remove('watch');
    const me = st.farms[st.you];
    $('me-dot').style.background = me.color;
    $('act').style.setProperty('--dots', me.color);   // your die has your color's dots
    $('me-name').textContent = me.name;
    const sq = BF.SQUARES[me.pos];
    $('me-when').textContent = `· ${sq.kind === 'newyear' ? 'New Year' : sq.name}, year ${me.year}`;
    $('me-worth').textContent = money(me.worth);
    $('me-goal').textContent = ` of ${kmoney(st.target)}`;
    $('me-bar').style.width = `${Math.max(0, Math.min(100, (me.worth / st.target) * 100))}%`;
    $('me-bar').style.background = me.color;
    $('me-cash').textContent = money(me.cash);
    $('me-loan').textContent = money(me.loan);
    $('deal-n').textContent = st.hand.length ? `(${st.hand.length})` : '';
    const mine = st.turn === st.you;
    if (mine && !S.wasMyTurn && navigator.vibrate) navigator.vibrate(120);
    S.wasMyTurn = mine;
    // somebody wants to trade (or has answered with an offer of their own): show it, once
    const o = trade.incoming(st);
    if (o && o.id !== S.offerSeen) {
      S.offerSeen = o.id;
      S.tab = 'trade';
      closePad(true);
      if (navigator.vibrate) navigator.vibrate([80, 60, 80]);
    }
    $('trade-dot').classList.toggle('hidden', !o);
    renderAct(st);
    renderTabs(st);
  }

  function renderAct(st) {
    const mine = st.turn === st.you;
    const free = mine && !st.busy;
    // your turn starts with the die: its tray fills the screen under your money, and again when a
    // harvest needs its roll. Before the first roll it can be put away to buy, trade or bank.
    if (!mine || st.step !== 'office') S.away = false;
    else if (st.offer && (st.offer.from === st.you || st.offer.to === st.you)) S.away = true;
    const mayRoll = free && (st.step === 'office' || st.step === 'harvest');
    const rolling = mayRoll && !S.away;
    if (rolling && !S.rolling) $('game').scrollTop = 0;
    S.rolling = rolling;
    if (rolling || !thrown) {   // (a thrown die is left to fly off)
      $('tray').classList.toggle('hidden', !rolling);
      $('game').classList.toggle('rolling', rolling);
    }
    $('tray-back').classList.toggle('hidden', st.step === 'harvest');
    $('to-die').classList.toggle('hidden', !(mayRoll && S.away));
    const reap = rolling && st.step === 'harvest' ? st.reap : null;
    $('reap').classList.toggle('hidden', !reap);
    if (reap) {
      $('reap').innerHTML = `<div class="reap-top">${ICONS[reap.crop]}<span><b>${esc(reap.label)}</b><small>${reap.crop === 'cattle' ? `${reap.units} head` : `${reap.units * 10} acres`}` +
        `${reap.mod !== 1 ? `, pays ${times(reap.mod)}` : ''}</small></span></div>${FARM_PAYOUTS.strip(reap.pays)}`;
    }
    $('look').classList.toggle('hidden', !(free && st.can3d && st.step !== 'harvest'));
    // the touchpad only stays up while it can still be used
    if (!free || (!st.looking && performance.now() - padAt > 2000)) closePad(false);
    $('end').classList.toggle('hidden', !(free && st.step === 'after'));
    const who = st.farms[st.turn];
    let s;
    const o = st.offer;
    if (st.busy) s = 'One moment…';
    else if (o && o.to === st.you) s = `${st.farms[o.from].name} has an offer for you.`;
    else if (o && o.from === st.you) s = mine ? `Waiting for ${st.farms[o.to].name}. ${st.step === 'office' ? 'Rolling' : 'Ending your turn'} takes your offer back.` : `Waiting for ${st.farms[o.to].name}.`;
    else if (mine && st.step === 'office') s = 'Your turn! Buy, trade or visit the bank, then roll.';
    else if (mine && st.step === 'harvest') s = 'Roll to see what your harvest pays.';
    else if (mine) s = st.hand.length ? 'Buy a deal if you want one, then end your turn.' : 'All done? End your turn.';
    else s = who.cpu ? `${who.name} (CPU) is farming…` : `${who.name}’s turn.`;
    $('status').textContent = s;
    $('act').classList.toggle('mine', free);
  }

  function renderTabs(st) {
    for (const b of document.querySelectorAll('[data-tab]')) b.classList.toggle('on', b.dataset.tab === S.tab);
    for (const t of ['farm', 'deals', 'trade', 'bank', 'all']) $('tab-' + t).classList.toggle('hidden', t !== S.tab);
    document.querySelector('.tabs').classList.toggle('hidden', st.you < 0);
    if (S.tab === 'farm' && st.you >= 0) renderFarm(st);
    if (S.tab === 'deals' && st.you >= 0) renderDeals(st);
    if (S.tab === 'trade' && st.you >= 0) trade.draw(st);
    if (S.tab === 'bank' && st.you >= 0) renderBank(st);
    if (S.tab === 'all') $('tab-all').innerHTML = allList(st);
  }

  const NAMES = { hay: 'Hay', wheat: 'Wheat', corn: 'Corn', orchard: 'Apple orchard', cattle: 'Cattle', tractor: 'Tractor', harvester: 'Harvester' };
  function renderFarm(st) {
    const me = st.farms[st.you];
    const rows = [];
    for (const k of BF.FIELDS) {
      if (!me.own[k]) continue;
      rows.push(`<div class="own">${ICONS[k]}<span><b>${NAMES[k]}</b><small>${me.own[k] * 10} acres · worth ${money(me.own[k] * BF.CROPS[k].value)}</small></span></div>`);
    }
    if (me.own.cattle) rows.push(`<div class="own">${ICONS.cattle}<span><b>Cattle</b><small>${me.own.cattle} head · worth ${money(me.own.cattle * BF.CROPS.cattle.value)}</small></span></div>`);
    for (const k of Object.keys(BF.GEAR)) if (me.own[k]) rows.push(`<div class="own">${ICONS[k]}<span><b>${NAMES[k]}</b><small>worth ${money(BF.GEAR[k].value)}</small></span></div>`);
    const notes = [];
    for (const [c, x] of Object.entries(me.mods)) if (x !== 1) notes.push(`<li class="${x > 1 ? 'up' : 'down'}">Your next ${BF.CROPS[c].name.toLowerCase()} harvest pays <b>${{ 2: 'double', 4: 'four times as much', 0.5: 'half', 0.25: 'a quarter' }[x] || times(x)}</b>.</li>`);
    if (me.skip) notes.push('<li class="down">You miss your next turn.</li>');
    if (me.worth >= st.target && me.loan > 0) notes.unshift(`<li class="up">You’re past the goal! Pay off your ${money(me.loan)} loan to win.</li>`);
    if (!me.own.tractor && me.own.hay) notes.push(`<li>No tractor: each hay cutting costs ${money(BF.HIRE.hay.each)} a field to hire one, from the closest farmer who has one.</li>`);
    if (!me.own.harvester && (me.own.wheat || me.own.corn)) notes.push(`<li>No harvester: hiring one for your wheat and corn costs ${money(BF.HIRE.wheat.each)} a field, from the closest farmer who has one.</li>`);
    if (me.own.cattle) {
      const feeds = me.feeds;
      const from = me.ridges.length ? `your hay and ${me.ridges.map((r) => BF.RIDGES[r].name).join(' and ')}` : 'your hay';
      notes.push(`<li class="${me.own.cattle > feeds ? 'down' : ''}">${from[0].toUpperCase() + from.slice(1)} feed${me.ridges.length ? '' : 's'} ${feeds} head; you have ${me.own.cattle}.${me.own.cattle > feeds ? ' Rent a ridge on the Bank tab.' : ''}</li>`);
    }
    $('tab-farm').innerHTML = `<div class="owns">${rows.join('')}</div>${notes.length ? `<ul class="notes">${notes.join('')}</ul>` : ''}` +
      `<p class="dim small">Net worth = cash + land, cattle and machines − loan. You can’t win until your loan is paid off.</p>`;
  }

  const canAct = (st) => st.turn === st.you && !st.busy && st.step !== 'harvest';
  function renderDeals(st) {
    const mine = canAct(st);
    const cash = st.farms[st.you].cash;
    if (!st.hand.length) { $('tab-deals').innerHTML = '<p class="dim empty">No Deal cards yet. Land on a Deal square to get one.</p>'; return; }
    $('tab-deals').innerHTML = st.hand.map((d) => {
      const pics = Object.keys(d.gets).map((k) => ICONS[k]).join('');
      const why = !mine ? 'You can buy on your turn.' : d.why;
      const armed = S.armed === d.card;
      return `<div class="deal"><div class="deal-pics">${pics}</div><div class="deal-body"><b>${esc(d.title)}</b><small>${esc(d.text)}</small>` +
        `<div class="deal-price">${money(d.price)}</div>${FARM_PAYOUTS.brief(d.gets) ? `<small>${FARM_PAYOUTS.brief(d.gets)}</small>` : ''}` +
        `${why ? `<p class="why ${mine ? '' : 'later'}">${esc(why)}</p>` : ''}` +
        `<div class="deal-btns"><button class="big small-big" data-buy="${d.card}" data-cash="${d.price}" ${why || cash < d.price ? 'disabled' : ''}>Pay ${money(d.price)} cash</button>` +
        (d.least < d.price ? `<button class="seg" data-buy="${d.card}" data-cash="${d.least}" ${why ? 'disabled' : ''}>Pay ${money(d.least)}, borrow ${money(d.price - d.least)}</button>` : '') +
        `<button class="seg ${armed ? 'armed' : ''}" data-pass="${d.card}" ${st.busy ? 'disabled' : ''}>${armed ? 'Tap again to throw away' : 'Throw away'}</button></div></div></div>`;
    }).join('');
  }

  function renderBank(st) {
    const me = st.farms[st.you];
    const mine = canAct(st);
    $('bank-loan').textContent = money(me.loan);
    $('bank-limit').textContent = money(st.limit);
    $('bank-note').textContent = mine ? `You have ${money(me.cash)} cash.` : 'You can borrow or pay back on your turn.';
    for (const b of document.querySelectorAll('[data-borrow]')) b.disabled = !mine || me.loan + 1000 > st.limit;
    for (const b of document.querySelectorAll('[data-repay]')) b.disabled = !mine || !me.loan || me.cash <= 0;
    $('ridges').innerHTML = BF.RIDGES.map((r, i) => {
      const who = st.ridges[i];
      const yours = who === st.you;
      const btn = yours ? `<button class="seg" data-unrent="${i}" ${mine ? '' : 'disabled'}>Give back</button>`
        : who >= 0 ? `<span class="dim small">${esc(st.farms[who].name)}’s</span>`
        : `<button class="seg" data-rent="${i}" ${mine && me.cash >= r.rent ? '' : 'disabled'}>Rent</button>`;
      return `<div class="bank-row ridge ${yours ? 'yours' : ''}"><span><b>${esc(r.name)}</b><small>${r.head} head · ${money(r.rent)} a year</small></span>${btn}</div>`;
    }).join('');
    for (const b of document.querySelectorAll('[data-rent]')) b.onclick = () => send({ t: 'rent', ridge: +b.dataset.rent });
    for (const b of document.querySelectorAll('[data-unrent]')) b.onclick = () => send({ t: 'unrent', ridge: +b.dataset.unrent });
  }

  function allList(st) {
    const order = st.farms.map((f, i) => Object.assign({ seat: i }, f)).sort((a, b) => b.worth - a.worth);
    return `<div class="all-list">${order.map((f, i) => `<div class="farm-row ${f.seat === st.turn && st.phase === 'play' ? 'now' : ''}"><b class="rank">${i + 1}</b><span class="dot" style="background:${f.color}"></span>` +
      `<span class="nm">${esc(f.name)}${f.cpu ? ' <small>CPU</small>' : ''}</span><span class="w">${money(f.worth)}</span>` +
      `<div class="mini">${BF.FIELDS.filter((k) => f.own[k]).map((k) => `${ICONS[k]}${f.own[k] * 10}`).join(' ')}${f.own.cattle ? ` ${ICONS.cattle}${f.own.cattle}` : ''}${f.own.tractor ? ICONS.tractor : ''}${f.own.harvester ? ICONS.harvester : ''}</div></div>`).join('')}</div>`;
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
  $('payouts').onclick = () => { FARM_PAYOUTS.wire($('pay-chart'), S.st.farms[S.st.you].own); $('pay-sheet').classList.remove('hidden'); };
  $('pay-close').onclick = () => $('pay-sheet').classList.add('hidden');
  $('look').onclick = () => openPad();
  $('end').onclick = () => { send({ t: 'end' }); $('end').classList.add('hidden'); };
  $('just-watch').onclick = () => { S.watching = true; render(); };
  $('claim-list').addEventListener('click', (e) => {
    const b = e.target.closest('[data-seat]');
    if (b) send({ t: 'claim', seat: +b.dataset.seat });
  });
  for (const b of document.querySelectorAll('[data-tab]')) b.onclick = () => { S.tab = b.dataset.tab; S.armed = null; render(); };
  $('tab-deals').addEventListener('click', (e) => {
    const buy = e.target.closest('[data-buy]');
    if (buy && !buy.disabled) { send({ t: 'buy', card: +buy.dataset.buy, cash: +buy.dataset.cash }); buy.disabled = true; return; }
    const pass = e.target.closest('[data-pass]');
    if (!pass || pass.disabled) return;
    const c = +pass.dataset.pass;
    if (S.armed === c) { S.armed = null; send({ t: 'pass', card: c }); pass.disabled = true; return; }
    S.armed = c;
    render();
  });
  for (const b of document.querySelectorAll('[data-borrow]')) b.onclick = () => send({ t: 'borrow', n: +b.dataset.borrow });
  for (const b of document.querySelectorAll('[data-repay]')) b.onclick = () => {
    const me = S.st && S.st.farms[S.st.you];
    if (!me) return;
    send({ t: 'repay', n: b.dataset.repay === 'all' ? Math.min(me.cash, me.loan) : +b.dataset.repay });
  };
  $('msg-retry').onclick = () => { $('msg').classList.add('hidden'); S.rejected = false; connect(); };

  // ---- the die: drag it about, shake it, and flick it up off the top --------------------
  const tray = $('tray');
  const dieEl = $('die');
  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const pips = (n) => Array.from({ length: 9 }, (_, i) => `<i class="${PIPS[n].includes(i) ? 'on' : ''}"></i>`).join('');
  const face = (n) => { dieEl.children[0].innerHTML = pips(n); };
  const buzz = (ms) => { if (navigator.vibrate) navigator.vibrate(ms); };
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
    grab = { id: e.pointerId, cx: r.left + r.width / 2, cy: r.top + r.height * 0.54, pts: [{ x: e.clientX, y: e.clientY, t: performance.now() }], shakes: 0, lastDir: 0 };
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
  $('tray-back').onclick = () => { if (!thrown) { S.away = true; render(); } };
  $('to-die').onclick = () => { S.away = false; closePad(true); render(); };

  // ---- Look around: drag to turn the TV's board, pinch to zoom ------------------------------
  const pad = $('pad');
  const touches = new Map();
  let acc = { dx: 0, dy: 0, z: 1 }, pinch0 = 0, padTimer = 0;
  function openPad() {
    padAt = performance.now();
    send({ t: 'look', on: true });
    pad.classList.remove('hidden');
    clearInterval(padTimer);
    // a few small messages a second, not one per finger movement
    padTimer = setInterval(() => {
      if (!acc.dx && !acc.dy && acc.z === 1) return;
      send({ t: 'lk', dx: Math.round(acc.dx), dy: Math.round(acc.dy), z: +acc.z.toFixed(3) });
      acc = { dx: 0, dy: 0, z: 1 };
    }, 50);
  }
  function closePad(tell) {
    if (pad.classList.contains('hidden')) return;
    pad.classList.add('hidden');
    clearInterval(padTimer);
    touches.clear();
    if (tell) send({ t: 'look', on: false });
  }
  const spread = () => { const [a, b] = [...touches.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  pad.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    pad.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2) pinch0 = spread();
  });
  pad.addEventListener('pointermove', (e) => {
    const t = touches.get(e.pointerId);
    if (!t) return;
    if (touches.size === 1) { acc.dx += e.clientX - t.x; acc.dy += e.clientY - t.y; }
    t.x = e.clientX; t.y = e.clientY;
    if (touches.size === 2 && pinch0) { const d = spread(); acc.z *= d / pinch0; pinch0 = d; }
  });
  const lift = (e) => { touches.delete(e.pointerId); pinch0 = touches.size === 2 ? spread() : 0; };
  pad.addEventListener('pointerup', lift);
  pad.addEventListener('pointercancel', lift);
  // a mouse wheel zooms too (on a laptop)
  pad.addEventListener('wheel', (e) => { acc.z *= Math.exp(-e.deltaY * 0.002); }, { passive: true });
  $('pad-done').onclick = () => closePad(true);

  // a name from before (any game in the pack) joins straight away
  const saved = PHONE.name();
  if (saved) { $('name').value = saved; S.joined = true; connect(); $('join').classList.add('hidden'); $('wait').classList.remove('hidden'); }
})();
