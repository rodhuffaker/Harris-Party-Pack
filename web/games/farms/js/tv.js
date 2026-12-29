// Game of Farms — the TV. It runs the game (js/rules.js), draws the board and the farms,
// and plays each turn out step by step: the die, the truck driving square by square,
// every harvest and every card. Phones only hear about a result once the TV has shown it.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const { ICONS, MARKS, SEASON, money, kmoney, times, bundle } = BF_ART;
  const COLORS = ['#d8342a', '#2d63c8', '#e0a100', '#3f9a5a', '#8a4fd6', '#e5609b'];
  const CPU_NAMES = ['Clem', 'Dottie', 'Earl', 'Hattie', 'Otis', 'Mabel'];
  const MAX = 6, MIN = 2;
  const FAST = Math.max(1, +(new URLSearchParams(location.search).get('fast')) || 1);
  // how long each kind of moment stays on screen (ms)
  const D = {
    roll: 1300, step: 260, land: 420, newyear: 2600, harvest: 2900, card: 1900, cash: 700, sold: 1400, loan: 500,
    reap: 1500, herd: 600, mod: 300, deal: 1500, skipnext: 500, skipped: 1900, turn: 500, buy: 2400, repay: 400, none: 700, square: 2300, trade: 4200,
  };
  const STEP = 230;           // a truck cruising one square, in 3D (pulling away or up takes twice that)
  const CPU_ANSWER = 2200;    // a CPU looks an offer over before it answers
  const CPU_THINK = 1100;     // a CPU's pause before each move
  const AWAY_GRACE = 12000;   // a farmer whose phone is gone for this long gets their turn played for them
  const enc = new TextEncoder(), dec = new TextDecoder();
  const SQ = BF.SQUARES;

  const S = {
    ws: null, urls: [],
    players: [],    // seats: { id, name, num, online, seen, color, cpu }
    watchers: [],   // phones that aren't a farmer: { id, name, num, online, seen }
    phase: 'lobby', // lobby | play | over
    goal: 'standard',
    g: null,        // the game (rules.js)
    view: null,     // what the TV has shown so far, per seat: { cash, loan, own, pos, year, hand, mods }
    queue: [],      // events still to play
    busy: false,
    timer: 0, botTimer: 0, offerTimer: 0,
    said: null,     // who turned the last offer down: { to: whose offer it was, name }
    stage: null,    // what's on the stage (for phones): { k, ... }
    awaySince: 0,
    facing: 0,      // whose turn the screen is showing (a tablet turns to face them)
  };

  // Playing on: a TV, or a tablet lying flat in the middle of the table (js/tabletop.js), where
  // the board can turn to each player and lean toward them. All remembered on this screen.
  const recall = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const remember = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } };
  const SCREEN = 'hpp-farms-screen', TURN = 'hpp-farms-turn', TILT = 'hpp-farms-tilt';
  let tablet = recall(SCREEN) === 'tablet';
  let boardTurns = recall(TURN) !== 'off', boardTilts = recall(TILT) !== 'off';
  // Settings > Game of Farms tutorial: the parts of the play-along tutorial switched on for the phones
  const TUTOR = 'hpp-farms-tutorial';
  let tutor = {};
  try { tutor = JSON.parse(recall(TUTOR)) || {}; } catch (e) { /* nothing kept yet */ }
  let joined = 0;   // counts phones and CPUs in the order they sat down
  const sitDown = (p) => Object.assign(p, { edge: TABLETOP.freeEdge(S.players), pos: 0.5, joined: ++joined });

  // ---- connection ------------------------------------------------------------------
  function connect() {
    if (!/^https?:$/.test(location.protocol)) { $('join-warn').classList.remove('hidden'); return; }
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?role=game`);
    ws.binaryType = 'arraybuffer';
    S.ws = ws;
    TVREMOTE.on(ws); // before the game's own listener
    ws.onmessage = (e) => onMessage(e.data);
    ws.onclose = () => {
      if (S.ws !== ws) return;
      S.ws = null;
      for (const p of everyone()) { p.online = false; p.num = 0; }
      render();
      setTimeout(connect, 2000);
    };
    ws.onerror = () => { $('join-warn').classList.remove('hidden'); };
  }
  const humans = () => S.players.filter((p) => !p.cpu);
  const everyone = () => humans().concat(S.watchers);

  function send(p, obj) {
    if (!p.num || !S.ws || S.ws.readyState !== 1) return;
    const body = enc.encode(JSON.stringify(obj));
    const out = new Uint8Array(body.length + 1);
    out[0] = p.num;
    out.set(body, 1);
    S.ws.send(out);
  }

  function onMessage(data) {
    if (typeof data === 'string') {
      let m;
      try { m = JSON.parse(data); } catch (e) { return; }
      if (m.t === 'hello') { S.urls = m.urls || []; drawJoin(); }
      else if (m.t === 'join') join(m);
      else if (m.t === 'leave') leave(m.pad);
      return;
    }
    const u8 = new Uint8Array(data);
    const p = everyone().find((q) => q.num === u8[0]);
    if (!p) return;
    let m;
    try { m = JSON.parse(dec.decode(u8.subarray(1))); } catch (e) { return; }
    p.seen = performance.now();
    if (!p.online) { p.online = true; render(); sendTo(p); }
    fromPhone(p, m);
  }

  const cleanName = (n, fallback) => String(n || '').replace(/\s+/g, ' ').trim().slice(0, 16) || fallback;
  function freeColor() {
    const used = new Set(S.players.map((q) => q.color));
    return COLORS.find((c) => !used.has(c));
  }

  function join(m) {
    const elsewhere = PACK.wrongGame(m, 'farms');
    if (elsewhere) { send({ num: m.pad }, elsewhere); return; }
    // the same phone coming back (by its id): same farm, whatever happened meanwhile
    let p = m.id && everyone().find((q) => q.id === m.id);
    if (p) {
      p.num = m.pad; p.online = true; p.seen = performance.now();
    } else if (S.phase === 'lobby' && S.players.length < MAX) {
      p = { id: m.id || 'pad' + m.pad, name: cleanName(m.name, 'Farmer ' + (S.players.length + 1)), num: m.pad, online: true, seen: performance.now(), color: freeColor(), cpu: false };
      S.players.push(sitDown(p));
    } else if (S.phase === 'lobby' && S.players.some((q) => q.cpu)) {
      // a full table: a new phone takes a CPU's seat
      const cpu = S.players.find((q) => q.cpu);
      p = Object.assign(cpu, { id: m.id || 'pad' + m.pad, name: cleanName(m.name, cpu.name), num: m.pad, online: true, seen: performance.now(), cpu: false });
    } else {
      p = { id: m.id || 'pad' + m.pad, name: cleanName(m.name, 'Guest'), num: m.pad, online: true, seen: performance.now() };
      S.watchers.push(p);
    }
    render();
    broadcast();
  }

  function leave(num) {
    const p = everyone().find((q) => q.num === num);
    if (!p) return;
    p.online = false;
    p.num = 0;
    if (S.phase === 'lobby' || S.watchers.includes(p)) {
      setTimeout(() => {
        if (p.online) return;
        if (S.watchers.includes(p)) S.watchers.splice(S.watchers.indexOf(p), 1);
        else if (S.phase === 'lobby' && S.players.includes(p)) S.players.splice(S.players.indexOf(p), 1);
        render();
        broadcast();
      }, 8000);
    }
    render();
    broadcast();
  }

  const leader = () => S.players.filter((p) => !p.cpu && p.online).sort((a, b) => a.joined - b.joined)[0] || null;
  const seatOf = (p) => S.players.indexOf(p);

  function fromPhone(p, m) {
    const seat = seatOf(p);
    switch (m.t) {
      case 'hb': return;
      case 'name':
        if (S.phase !== 'lobby' || seat < 0) return;
        p.name = cleanName(m.name, p.name);
        render(); broadcast();
        return;
      case 'start': if (p === leader()) start(); return;
      case 'again': if (p === leader() && S.phase === 'over') playAgain(); return;
      case 'lobby': if (p === leader() && S.phase === 'over') backToLobby(); return;
      case 'claim': {
        // "Are you one of these?": a phone takes over a farm whose phone is gone, or a CPU's
        if (S.phase === 'lobby' || seat >= 0) return;
        const q = S.players[m.seat];
        if (!q || (!q.cpu && q.online)) return;
        S.watchers.splice(S.watchers.indexOf(p), 1);
        Object.assign(q, { id: p.id, name: q.cpu ? p.name : q.name, num: p.num, online: true, seen: p.seen, cpu: false });
        if (S.g) { S.g.players[m.seat].cpu = false; S.g.players[m.seat].name = q.name; }
        PACK.toast(`${q.name} is back at the farm`);
        render(); broadcast(); drive();
        return;
      }
    }
    if (S.phase !== 'play' || seat < 0 || S.busy) return;
    act(seat, m);
  }

  // ---- the lobby ---------------------------------------------------------------------
  function addCpu() {
    if (S.phase !== 'lobby' || S.players.length >= MAX) return;
    const used = new Set(S.players.map((q) => q.name));
    const name = CPU_NAMES.find((n) => !used.has(n)) || 'CPU';
    S.players.push(sitDown({ id: 'cpu-' + Math.random().toString(36).slice(2, 8), name, num: 0, online: true, seen: 0, color: freeColor(), cpu: true }));
    render(); broadcast();
  }

  function removePlayer(id) {
    if (S.phase !== 'lobby') return;
    const p = S.players.find((q) => q.id === id);
    if (!p) return;
    if (!p.cpu) send(p, { t: 'reject', why: 'removed' });
    S.players.splice(S.players.indexOf(p), 1);
    render(); broadcast();
  }

  function setGoal(k) {
    if (!BF.TARGETS[k] || S.phase !== 'lobby') return;
    S.goal = k;
    render(); broadcast();
  }

  // ---- the game ---------------------------------------------------------------------
  function start() {
    if (S.phase !== 'lobby') return;
    const ready = S.players.filter((p) => p.cpu || p.online);
    if (ready.length < MIN || !S.players.some((p) => !p.cpu)) return;
    // phones that dropped in the lobby give up their seat
    S.players = ready;
    // round a tablet, turns go clockwise from whoever sat down first
    if (tablet) S.players = TABLETOP.clockwise(ready, ready.slice().sort((a, b) => a.joined - b.joined)[0]);
    S.g = new BF.Game({ players: S.players.map((p) => ({ name: p.name, cpu: p.cpu })), target: BF.TARGETS[S.goal] });
    S.view = S.g.players.map(snap);
    S.phase = 'play';
    S.queue = [];
    S.busy = false;
    S.stage = { k: 'turn', seat: 0 };
    S.looking = false;
    S.said = null;
    S.facing = 0;
    lastBoard = '';
    FARM_SOUNDS.play('start');
    setup3d();
    render();
    broadcast();
    drive();
  }

  const snap = (p) => ({ cash: p.cash, loan: p.loan, own: Object.assign({}, p.own), pos: p.pos, year: p.year, hand: p.hand.slice(), mods: Object.assign({}, p.mods), skip: p.skip, ridges: p.ridges.slice(), done: seasonsHad(p) });
  // the harvests they've had this year, as far as the TV has shown them (not one still to be rolled for)
  const seasonsHad = (p) => { const d = Object.assign({}, p.done); if (S.g && S.g.phase === 'harvest' && S.g.turn === p.seat) delete d[SQ[p.pos].season]; return d; };

  function playAgain() { backToLobby(); start(); }

  function backToLobby() {
    clearTimeout(S.timer); clearTimeout(S.botTimer); clearTimeout(S.offerTimer);
    S.phase = 'lobby';
    S.g = null; S.view = null; S.queue = []; S.busy = false; S.stage = null;
    S.players = S.players.filter((p) => p.cpu || p.online);
    // watchers take any free seats
    while (S.players.length < MAX && S.watchers.some((w) => w.online)) {
      const w = S.watchers.find((q) => q.online);
      S.watchers.splice(S.watchers.indexOf(w), 1);
      S.players.push(sitDown(Object.assign(w, { color: freeColor(), cpu: false })));
    }
    $('over').classList.add('hidden');
    render(); broadcast();
  }

  // a farmer (or the CPU, or the TV on a missing phone's behalf) does something
  // true if it did something
  function act(seat, m) {
    const g = S.g;
    if (!g || S.busy) return false;
    if (TRADES.includes(m.t)) return haggle(seat, m);
    if (g.turn !== seat) {
      // besides answering an offer, throwing a deal away is all you can do on someone else's turn
      const ev = m.t === 'pass' ? g.pass(seat, m.card) : null;
      if (ev) play(ev);
      return !!ev;
    }
    let ev = null;
    switch (m.t) {
      case 'roll':
        // a flick on the phone: how hard and which way, for the die's flight on the TV
        S.throw = { power: Math.max(0, Math.min(1, +m.power || 0.6)), angle: Math.max(-1, Math.min(1, +m.angle || 0)) };
        stopLooking();
        S.said = null;
        ev = g.roll(seat);
        break;
      case 'end': stopLooking(); ev = g.end(seat); break;
      case 'look':
        // Look Around: the phone steers the camera (only between moves on your own turn)
        if (!V3 || tablet || g.phase === 'harvest') return false;
        S.looking = !!m.on;
        V3.lookAround(S.looking);
        if (!S.looking) V3.birdsEye();
        $('look-tag').classList.toggle('hidden', !S.looking);
        broadcast();
        return true;
      case 'lk':
        if (V3 && S.looking) V3.lookMove(+m.dx || 0, +m.dy || 0, +m.z || 0);
        return true;
      case 'buy': ev = g.buy(seat, m.card, m.cash === undefined ? undefined : +m.cash); break;
      case 'pass': ev = g.pass(seat, m.card); break;
      case 'borrow': ev = g.borrow(seat, +m.n || 0); break;
      case 'repay': ev = g.repay(seat, +m.n || 0); break;
      case 'rent': ev = g.rent(seat, +m.ridge); break;
      case 'unrent': ev = g.unrent(seat, +m.ridge); break;
    }
    if (ev) play(ev);
    return !!ev;
  }

  // ---- trading: an offer stays up on the board until somebody answers it or it's taken back ------
  const TRADES = ['offer', 'counter', 'accept', 'decline', 'withdraw'];
  function haggle(seat, m) {
    const g = S.g;
    const ev = m.t === 'offer' ? (S.players[+m.to] && (S.players[+m.to].cpu || S.players[+m.to].online) ? g.propose(seat, +m.to, m.give, m.get) : null)
      : m.t === 'counter' ? g.counter(seat, m.id, m.give, m.get)
      : m.t === 'accept' ? g.accept(seat, m.id)
      : m.t === 'decline' ? g.decline(seat, m.id) : g.withdraw(seat, m.id);
    if (!ev) { sendTo(S.players[seat]); return false; }   // (their phone may be behind: show it how things stand)
    clearTimeout(S.offerTimer);
    S.said = null;
    if (ev[0].k === 'trade') { stopLooking(); play(ev); return true; }
    if (ev[0].k === 'offer') {
      stage({ k: 'offer', seat, offer: ev[0].offer });
      FARM_SOUNDS.play('deal');
      const id = g.offer.id, to = g.offer.to;
      if (S.players[to].cpu) S.offerTimer = setTimeout(() => cpuAnswer(id, to), CPU_ANSWER / FAST);
    } else {
      const { from } = ev[0].offer;
      if (m.t === 'decline') S.said = { to: from, name: S.players[seat].name };
      stampStage(m.t === 'decline' ? 'No deal' : 'Taken back');
      const shown = S.stage;
      setTimeout(() => {
        if (S.stage !== shown || S.busy || S.phase !== 'play') return;
        if (V3) overhead(); else stage({ k: 'turn', seat: g.turn });
      }, 1600 / FAST);
    }
    broadcast();
    return true;
  }
  function cpuAnswer(id, seat) {
    const g = S.g;
    if (!g || S.phase !== 'play' || !g.offer || g.offer.id !== id || !S.players[seat].cpu) return;
    if (S.busy) { S.offerTimer = setTimeout(() => cpuAnswer(id, seat), 500 / FAST); return; }
    haggle(seat, BF_CPU.answer(g, seat));
  }

  // ---- playing events out on the screen -----------------------------------------------
  function play(ev) {
    S.queue.push(...ev);
    if (!S.busy) { S.busy = true; broadcast(); pump(); }
  }

  function pump() {
    clearTimeout(S.timer);
    const e = S.queue.shift();
    if (!e) {
      S.busy = false;
      S.sowing = false;
      // the screen has caught up with the game
      S.view = S.g.players.map(snap);
      renderFarms(); placeTokens(); sync3d();
      broadcast();
      if (S.g.phase === 'over') { finish(); return; }
      overhead();
      drive();
      return;
    }
    spring(e);
    const ms = show(e);
    S.timer = setTimeout(pump, ms / FAST);
  }

  // the truck has reached Spring Planting, or gone past it: once it stops, the farm is planted
  function spring(e) {
    if (e.k !== 'step' && e.k !== 'jump') return;
    const was = S.view[e.seat].pos, at = SQ.findIndex((q) => q.kind === 'corner');
    if (e.pos >= at && (was < at || was > e.pos)) S.sowing = true;
    if (!S.sowing || e.k === 'step' && !e.land) return;
    S.sowing = false;
    // (after New Year, if it went by that too)
    let i = 0;
    while (S.queue[i] && !['land', 'harvest', 'reap', 'card', 'turn'].includes(S.queue[i].k)) i++;
    S.queue.splice(S.queue.slice(0, i).some((q) => q.k === 'newyear') ? i : 0, 0, { k: 'sow', seat: e.seat });
  }

  // show one event; returns how long to leave it up
  function show(e) {
    const ms = flat(e);
    if (!V3) return ms;
    const ms3 = three(e);
    return ms3 === null || ms3 === undefined ? ms : ms3;
  }

  function flat(e) {
    const v = S.view[e.seat];
    if (e.k === 'roll') document.body.style.setProperty('--dots', S.players[e.seat].color);   // (every die drawn from here is theirs)
    switch (e.k) {
      case 'roll':
        stage({ k: 'roll', seat: e.seat, dice: e.dice });
        FARM_SOUNDS.play('dice');
        return D.roll;
      case 'reap':
        // a harvest, waiting for its farmer to roll for what it pays
        stage(Object.assign({}, e, { k: 'reap' }));
        return D.reap;
      case 'drive':
        return 0;
      case 'jump':
        v.pos = e.pos;
        placeTokens();
        return D.land * 2;
      case 'step':
        v.pos = e.pos;
        placeTokens();
        if (!V3) FARM_SOUNDS.play('square', e.land ? 1 : 0.4);   // (in 3D you hear the truck)
        return e.land ? D.land : D.step;
      case 'land': {
        const sq = SQ[e.pos];
        if (sq.text && sq.kind !== 'newyear') { stage({ k: 'square', seat: e.seat, pos: e.pos }); return D.square; }
        return 100;
      }
      case 'newyear':
        v.year = e.year;
        v.done = {};
        stage({ k: 'newyear', seat: e.seat, year: e.year, wages: e.wages, interest: e.interest });
        FARM_SOUNDS.play('newyear');
        renderYear();
        return D.newyear;
      case 'harvest':
        v.done[SQ[v.pos].season] = true;
        stage({ k: 'harvest', seat: e.seat, e });
        if (!V3) FARM_SOUNDS.play('reap');
        return D.harvest;
      case 'card':
        stage({ k: 'card', seat: e.seat, deck: e.deck, card: e.card });
        FARM_SOUNDS.play(e.deck === 'bills' ? 'paper' : 'card');
        return D.card;
      case 'none':
        stampStage('Not this time');
        return D.none;
      case 'cash':
        v.cash += e.n;
        floatOn(e.seat, (e.n > 0 ? '+' : '') + money(e.n), e.n > 0 ? 'good' : 'bad');
        if (!V3 || (e.n < 1000 && e.why !== 'harvest')) FARM_SOUNDS.play(e.n > 0 ? (e.n >= 2000 ? 'coins' : 'coin') : 'pay');
        renderFarms();
        return D.cash;
      case 'loan':
        v.loan += e.n; v.cash += e.n;
        floatOn(e.seat, `Borrowed ${money(e.n)}`, 'loan');
        renderFarms();
        return D.loan;
      case 'repay':
        v.loan -= e.n; v.cash -= e.n;
        floatOn(e.seat, `Paid back ${money(e.n)}`, 'good');
        renderFarms();
        return D.repay;
      case 'sold': {
        v.own[e.what] -= e.lot; v.cash += e.got;
        const what = e.what === 'cattle' ? `${e.lot} head of cattle` : e.what === 'tractor' || e.what === 'harvester' ? `the ${e.what}` : `10 acres of ${BF.CROPS[e.what].name.toLowerCase()}`;
        floatOn(e.seat, `Sold ${what} for ${money(e.got)}`, 'bad');
        FARM_SOUNDS.play('coins');
        renderFarms();
        return D.sold;
      }
      case 'rent':
        v.cash -= e.cost;
        v.ridges.push(e.ridge);
        stage({ k: 'rent', seat: e.seat, ridge: e.ridge, cost: e.cost });
        FARM_SOUNDS.play('pay');
        renderFarms();
        return D.buy;
      case 'unrent':
        v.ridges = v.ridges.filter((r) => r !== e.ridge);
        floatOn(e.seat, `Gave back ${BF.RIDGES[e.ridge].name}`, 'loan');
        renderFarms();
        return D.repay * 2;
      case 'herd':
        v.own.cattle += e.n;
        floatOn(e.seat, `${e.n > 0 ? '+' : '−'}${Math.abs(e.n)} cattle`, e.n > 0 ? 'good' : 'bad');
        renderFarms();
        return D.herd;
      case 'mod':
        for (let s = 0; s < S.view.length; s++) {
          if (!e.all && s !== e.seat) continue;
          for (const [c, x] of Object.entries(e.mod)) S.view[s].mods[c] = (S.view[s].mods[c] || 1) * x;
        }
        renderFarms();
        return D.mod;
      case 'deal':
        v.hand.push(e.card);
        floatOn(e.seat, '+1 Deal card', 'deal');
        FARM_SOUNDS.play('deal');
        renderFarms();
        return D.deal;
      case 'pass':
        v.hand.splice(v.hand.indexOf(e.card), 1);
        renderFarms();
        return 0;
      case 'buy': {
        const d = BF.DEALS[e.card];
        v.cash -= e.down; v.loan += e.borrowed;
        for (const [k, n] of Object.entries(d.gets)) v.own[k] += n;
        v.hand.splice(v.hand.indexOf(e.card), 1);
        stage({ k: 'buy', seat: e.seat, card: e.card, down: e.down, borrowed: e.borrowed });
        FARM_SOUNDS.play('buy');
        renderFarms();
        return D.buy;
      }
      case 'trade': {
        const w = S.view[e.with];
        BF.handOver(v, w, e.give);
        BF.handOver(w, v, e.get);
        stage({ k: 'trade', seat: e.seat, offer: { from: e.seat, to: e.with, give: e.give, get: e.get } });
        FARM_SOUNDS.play('trade');
        renderFarms();
        return D.trade;
      }
      case 'skipnext':
        v.skip = true;
        floatOn(e.seat, 'Misses next turn', 'bad');
        return D.skipnext;
      case 'skipped':
        v.skip = false;
        stage({ k: 'skipped', seat: e.seat });
        return D.skipped;
      case 'turn':
        stage({ k: 'turn', seat: e.seat });
        renderFarms(); renderYear();
        if (!S.players[e.seat].cpu) FARM_SOUNDS.play('turn');
        return D.turn;
      case 'win':
        return 600;
    }
    return 0;
  }

  // ---- whose move is it: CPUs play, and a missing phone's turn is played for it ----------
  function drive() {
    clearTimeout(S.botTimer);
    const g = S.g;
    if (!g || S.phase !== 'play' || S.busy || g.phase === 'over') return;
    const seat = g.turn;
    const p = S.players[seat];
    if (p.cpu) { S.botTimer = setTimeout(() => botMove(seat, true), CPU_THINK / FAST); return; }
    if (!p.online) {
      const wait = Math.max(500, AWAY_GRACE - (performance.now() - (S.awaySince || performance.now())));
      S.botTimer = setTimeout(() => { if (!S.players[seat].online) botMove(seat, false); else drive(); }, wait / FAST);
    }
  }

  // full: a CPU (buys and pays back too); otherwise just roll and end the turn
  function botMove(seat, full) {
    const g = S.g;
    if (!g || S.busy || g.turn !== seat || g.phase === 'over') return;
    const m = full ? BF_CPU.nextMove(g, seat) : null;
    if (m && act(seat, m)) return;
    act(seat, g.phase === 'after' ? { t: 'end' } : { t: 'roll', power: 0.4 + Math.random() * 0.6, angle: Math.random() * 1.2 - 0.6 });
  }

  function finish() {
    S.phase = 'over';
    clearTimeout(S.botTimer);
    const g = S.g;
    const w = S.players[g.winner];
    face(g.winner);
    $('win-name').textContent = `${w.name} wins!`;
    $('win-sub').textContent = `Their farm is worth ${money(BF.netWorth(g.players[g.winner]))}, past the ${kmoney(g.target)} goal, with no loan left to pay, in year ${g.players[g.winner].year}.`;
    const order = g.players.slice().sort((a, b) => BF.netWorth(b) - BF.netWorth(a));
    $('standings').innerHTML = order.map((q, i) => `<div class="stand ${q.seat === g.winner ? 'win' : ''}"><b>${i + 1}</b><span class="dot" style="background:${S.players[q.seat].color}"></span>` +
      `<span class="nm">${esc(S.players[q.seat].name)}</span><span class="nw">${money(BF.netWorth(q))}</span>${holdings(q.own, true)}</div>`).join('');
    PACK.endButtons($('end-buttons'), { again: playAgain, lobby: backToLobby });
    FARM_SOUNDS.play('win');
    setTimeout(() => { if (S.phase !== 'play') MUSIC.play('lobby'); }, 7500);   // the band gets to finish first
    render();
    broadcast();
    const first = $('end-buttons').querySelector('[data-first]');
    if (first) first.focus();
  }

  // ---- what each phone sees ---------------------------------------------------------------
  function farmFor(i) {
    const v = S.view[i];
    const p = S.players[i];
    return { name: p.name, color: p.color, cpu: p.cpu, online: p.cpu || p.online, cash: v.cash, loan: v.loan, own: v.own, pos: v.pos, year: v.year, worth: worth(v), deals: v.hand.length, mods: v.mods, skip: v.skip, ridges: v.ridges, feeds: feedsOf(v) };
  }
  const worth = (v) => v.cash + BF.assets(v) - v.loan;
  const feedsOf = (v) => v.own.hay * BF.HAY_FEEDS + v.ridges.reduce((n, r) => n + BF.RIDGES[r].head, 0);
  // who has each ridge, as far as the TV has shown it
  const ridgeRenters = () => BF.RIDGES.map((_, r) => S.view.findIndex((v) => v.ridges.includes(r)));

  function stateFor(p) {
    const seat = seatOf(p);
    const l = leader();
    const st = {
      t: 'state', phase: S.phase, you: seat, name: p.name,
      leader: p === l, hostName: l ? l.name : '',
      players: S.players.map((q) => ({ name: q.name, color: q.color, online: q.cpu || q.online, cpu: q.cpu })),
      goal: S.goal, target: BF.TARGETS[S.goal], min: MIN, max: MAX, tutor,
    };
    if (S.phase === 'lobby') return st;
    const g = S.g;
    st.busy = S.busy;
    st.turn = g.turn;
    st.looking = !!S.looking;
    st.can3d = !!V3 && !tablet;   // (a tablet's board is moved by hand)
    st.step = g.phase;           // office | harvest | after | over
    st.reap = !S.busy && g.reap ? { seat: g.reap.seat, crop: g.reap.crop, label: g.reap.label, units: g.reap.units, mod: g.reap.mod, pays: g.reap.pays } : null;
    st.farms = S.players.map((q, i) => farmFor(i));
    st.limit = BF.LIMIT;
    st.ridges = ridgeRenters();
    st.offer = g.offer ? Object.assign({}, g.offer, { why: g.stuck() }) : null;
    st.said = S.said && S.said.to === seat ? S.said.name : null;
    if (seat >= 0) {
      const me = g.players[seat];
      // your deals, as far as the TV has shown them
      st.hand = S.view[seat].hand.map((c) => {
        const d = BF.DEALS[c];
        return { card: c, title: d.title, text: d.text, price: d.price, down: BF.downPayment(d.price), least: BF.leastCash(me, d), gets: d.gets, why: S.busy ? null : BF.cantBuy(me, d) };
      });
    } else {
      // "Are you one of these?": farms whose phone is gone, and CPU farms
      st.claim = S.players.map((q, i) => ({ seat: i, name: q.name, color: q.color, cpu: q.cpu, open: q.cpu || !q.online })).filter((c) => c.open);
    }
    if (S.phase === 'over') st.winner = g.winner;
    return st;
  }

  const sendTo = (p) => send(p, stateFor(p));
  function broadcast() { for (const p of everyone()) if (p.online) sendTo(p); }

  setInterval(() => {
    const now = performance.now();
    let changed = false;
    for (const p of everyone()) {
      if (!p.num) continue;
      send(p, { t: 'hb' });
      const away = now - p.seen > 5000;
      if (away === p.online) { p.online = !away; changed = true; }
    }
    // the farmer whose turn it is has gone: start the clock on playing it for them
    if (S.phase === 'play' && S.g) {
      const p = S.players[S.g.turn];
      if (!p.cpu && !p.online) { if (!S.awaySince) { S.awaySince = now; drive(); } } else S.awaySince = 0;
    }
    if (changed) { render(); broadcast(); if (S.phase === 'play') drive(); }
  }, 1000);

  // ---- drawing -------------------------------------------------------------------------------
  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function render() {
    const l = leader();
    PACK.seats($('slots'), { players: S.players.map((p) => Object.assign({}, p, { name: p.cpu ? `${p.name} (CPU)` : p.name, online: p.cpu || p.online })), max: MAX, host: l && l.id, remove: removePlayer });
    $('count').textContent = `${S.players.length} / ${MAX}`;
    const ready = S.players.filter((p) => p.cpu || p.online).length;
    $('start').disabled = ready < MIN || !S.players.some((p) => !p.cpu && p.online);
    $('start-hint').textContent = !S.players.some((p) => !p.cpu) && S.players.length ? 'At least one farmer needs to join from a phone.' :
      PACK.lobbyHint({ online: ready, min: MIN, max: MAX, host: l && l.name });
    $('add-cpu').disabled = S.players.length >= MAX;
    for (const b of document.querySelectorAll('[data-goal]')) b.classList.toggle('on', b.dataset.goal === S.goal);
    for (const b of document.querySelectorAll('[data-screen]')) b.classList.toggle('on', (b.dataset.screen === 'tablet') === tablet);
    document.body.classList.toggle('tablet', tablet);
    document.body.classList.toggle('in-game', S.phase !== 'lobby');
    drawEdges();
    music();
    $('lobby').classList.toggle('hidden', S.phase !== 'lobby');
    $('play').classList.toggle('hidden', S.phase === 'lobby');
    $('over').classList.toggle('hidden', S.phase !== 'over');
    if (S.phase === 'lobby') return;
    if (!V3) drawBoard();
    renderFarms();
    renderYear();
    placeTokens();
  }

  // the board: 52 weeks around the edge, 14 squares a side, New Year at the top left, going clockwise
  let rects = [];
  let lastBoard = '';
  function layout() {
    const W = innerWidth, H = innerHeight;
    const m = Math.round(Math.min(W, H) * 0.012);
    const sw = (W - 2 * m) / 14;
    const rh = Math.min(sw * 0.9, H * 0.13);
    const sh = (H - 2 * m - 2 * rh) / 12;
    rects = SQ.map((_, i) => {
      if (i <= 13) return { x: m + i * sw, y: m, w: sw, h: rh };
      if (i <= 25) return { x: W - m - sw, y: m + rh + (i - 14) * sh, w: sw, h: sh, side: true };
      if (i <= 39) return { x: W - m - sw - (i - 26) * sw, y: H - m - rh, w: sw, h: rh };
      return { x: m, y: H - m - rh - (i - 39) * sh, w: sw, h: sh, side: true };
    });
    const mid = $('middle');
    Object.assign(mid.style, { left: `${m + sw}px`, top: `${m + rh}px`, width: `${W - 2 * m - 2 * sw}px`, height: `${H - 2 * m - 2 * rh}px` });
    document.documentElement.style.setProperty('--sq', `${Math.min(sw, rh)}px`);
    document.documentElement.style.setProperty('--sqh', `${sh}px`);
  }

  function drawBoard() {
    const key = `${innerWidth}x${innerHeight}`;
    if (key === lastBoard) return;
    lastBoard = key;
    layout();
    $('board').innerHTML = SQ.map((sq, i) => {
      const r = rects[i];
      const icon = `<span class="emo">${sq.icon || MARKS[sq.kind] || ''}</span>`;
      const month = sq.kind === 'newyear' || sq.kind === 'corner' ? sq.name : `${sq.month.slice(0, 3)} ${sq.name.slice(-1)}`;
      const band = sq.season !== undefined ? `<div class="band c-${sq.crop}">${esc(sq.label)}</div>` : '';
      return `<div class="sq ${SEASON(i)} k-${sq.kind}${r.side ? ' side' : ''}${band ? ' in-season' : ''}" data-i="${i}" style="left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px">` +
        `${band}<div class="words"><div class="mo">${esc(month)}</div><div class="lb">${esc(sq.short)}</div></div><div class="pic">${icon}</div></div>`;
    }).join('');
  }

  function placeTokens() {
    if (!S.view || !rects.length) return;
    const box = $('tokens');
    if (box.children.length !== S.players.length) {
      box.innerHTML = S.players.map((p, i) => `<div class="tok" data-s="${i}" style="--c:${p.color}"><svg viewBox="0 0 40 28" aria-hidden="true"><path d="M3 20v-7l4-1 4-7h12l3 7h9q2 0 2 2v6z" fill="var(--c)" stroke="#0007" stroke-width="1.5"/><path d="M13 7h8l2 5h-12z" fill="#cfeaff"/><circle cx="11" cy="21" r="4.2" fill="#222"/><circle cx="31" cy="21" r="4.2" fill="#222"/><circle cx="11" cy="21" r="1.6" fill="#ccc"/><circle cx="31" cy="21" r="1.6" fill="#ccc"/></svg></div>`).join('');
    }
    const at = {};
    S.view.forEach((v, i) => { (at[v.pos] = at[v.pos] || []).push(i); });
    const turn = S.g ? S.g.turn : -1;
    for (const el of box.children) {
      const i = +el.dataset.s;
      const v = S.view[i];
      const r = rects[v.pos];
      const here = at[v.pos];
      const k = here.indexOf(i), n = here.length;
      const size = Math.min(r.w, r.h) * 0.34;
      const cols = n > 3 ? 3 : n, rowsN = Math.ceil(n / cols);
      const cx = r.x + r.w * ((k % cols) + 0.5) / cols;
      const cy = r.y + r.h * 0.7 + ((Math.floor(k / cols) - (rowsN - 1) / 2) * size * 0.75);
      el.style.width = `${size * 1.4}px`;
      el.style.transform = `translate(${cx - size * 0.7}px, ${cy - size * 0.5}px)`;
      el.classList.toggle('now', i === turn);
    }
  }

  function renderYear() {
    if (!S.g || !S.view) return;
    const t = S.g.turn;
    $('year').innerHTML = `Year ${S.view[t].year} · Goal <b>${kmoney(S.g.target)}</b>`;
    $('year3').innerHTML = $('year').innerHTML;
  }

  // icons and counts for what a farm owns
  function holdings(own, small) {
    const out = [];
    for (const k of BF.FIELDS) if (own[k]) out.push(`<span class="hold">${ICONS[k]}<b>${own[k] * 10}</b><small>ac</small></span>`);
    if (own.cattle) out.push(`<span class="hold">${ICONS.cattle}<b>${own.cattle}</b><small>head</small></span>`);
    if (own.tractor) out.push(`<span class="hold">${ICONS.tractor}</span>`);
    if (own.harvester) out.push(`<span class="hold">${ICONS.harvester}</span>`);
    return `<span class="holds ${small ? 'small' : ''}">${out.join('')}</span>`;
  }

  function renderFarms() {
    if (!S.view || !S.g) return;
    const g = S.g;
    const el = $('farms');
    if (el.children.length !== S.players.length) {
      el.innerHTML = S.players.map((p, i) => `<div class="farm" data-s="${i}"><div class="f-top"><span class="dot"></span><span class="nm"></span><span class="tag"></span><span class="nw"></span></div>` +
        `<div class="bar"><i></i></div><div class="f-bot"><span class="money"></span><span class="hl"></span></div><div class="floats"></div></div>`).join('');
    }
    S.players.forEach((p, i) => {
      const v = S.view[i];
      el.children[i].onpointerdown = (e) => startDrag(e, p, el.children[i]);
      const row = el.children[i];
      const w = worth(v);
      row.classList.toggle('now', g.turn === i && g.phase !== 'over');
      row.classList.toggle('off', !p.cpu && !p.online);
      row.querySelector('.dot').style.background = p.color;
      row.querySelector('.nm').textContent = p.name;
      const tags = [];
      if (p.cpu) tags.push('CPU');
      else if (!p.online) tags.push('phone away');
      if (v.skip) tags.push('misses a turn');
      if (w >= g.target && v.loan > 0 && g.phase !== 'over') tags.push('loan to pay off');
      row.querySelector('.tag').textContent = tags.join(' · ');
      row.querySelector('.nw').textContent = money(w);
      const bar = row.querySelector('.bar i');
      bar.style.width = `${Math.max(0, Math.min(100, (w / g.target) * 100))}%`;
      bar.style.background = p.color;
      const mods = Object.entries(v.mods).filter(([, x]) => x !== 1).map(([c, x]) => `<span class="mod ${x > 1 ? 'up' : 'down'}">${BF.CROPS[c].name} ${times(x)}</span>`).join('');
      row.querySelector('.money').innerHTML = `Cash <b>${money(v.cash)}</b> · Loan <b>${money(v.loan)}</b>${v.hand.length ? ` · <span class="dealn">🤝${v.hand.length}</span>` : ''}`;
      row.querySelector('.hl').innerHTML = holdings(v.own) + mods;
    });
    placeEdges();
  }

  // ---- a tablet lying flat: names and scores on the edge where each farmer sits --------------
  let drag = null;   // a name being moved to another edge: { p, el, id, x0, y0, moved }
  // where an edge's people are, how its text is turned, and how wide a name there may be
  function drawEdges() {
    // Start has to be on the screen, whatever its size
    if (S.phase === 'lobby') {
      const card = document.querySelector('.lobby-right'), pad = getComputedStyle($('lobby'));
      card.style.zoom = '';
      const z = (innerHeight - parseFloat(pad.paddingTop) - parseFloat(pad.paddingBottom)) / card.offsetHeight;
      if (card.offsetHeight && z < 1) card.style.zoom = z;
    }
    const box = $('edges');
    const inLobby = S.phase === 'lobby';
    if (!tablet || !inLobby) box.innerHTML = '';
    else {
      for (const el of [...box.children]) if (!S.players.some((p) => p.id === el.dataset.id)) el.remove();
      for (const p of S.players) {
        let el = [...box.children].find((c) => c.dataset.id === p.id);
        if (!el) {
          el = document.createElement('div');
          el.className = 'edge-tag';
          el.dataset.id = p.id;
          el.innerHTML = '<span class="dot"></span><span class="nm"></span>';
          el.addEventListener('pointerdown', (e) => startDrag(e, S.players.find((q) => q.id === p.id), el));
          box.appendChild(el);
        }
        el.querySelector('.dot').style.background = p.color;
        el.querySelector('.nm').textContent = p.name;
        el.classList.toggle('off', !p.cpu && !p.online);
      }
    }
    placeEdges();
  }
  function placeEdges() {
    const flatOut = tablet && V3 && S.phase !== 'lobby';
    const spots = EDGES.spread(S.players.map((p, i) => ({ seat: i, edge: p.edge, pos: p.pos })));
    S.players.forEach((p, i) => {
      const el = S.phase === 'lobby' ? [...$('edges').children].find((c) => c.dataset.id === p.id) : $('farms').children[i];
      if (!el || (drag && drag.moved && drag.el === el)) return;
      if (S.phase !== 'lobby' && !flatOut) { el.style.transform = el.style.width = ''; return; }
      const { edge, pos } = spots[i], at = EDGES.point(edge, pos, innerWidth, innerHeight);
      el.style.transform = `translate(${at.x}px, ${at.y}px) rotate(${at.rot}deg) translate(-50%, -100%) translateY(-8px)`;
      const along = edge % 2 ? innerHeight : innerWidth, n = S.players.filter((q) => q.edge === edge).length;
      el.style.width = flatOut ? `${Math.min(Math.max(330, innerWidth * 0.29), along / (n + 1) - 14 + (n === 1 ? along / 4 : 0))}px` : '';
      if (flatOut) el.classList.toggle('narrow', parseFloat(el.style.width) < 260);
    });
    if (flatOut) clearOfNames();
  }
  function startDrag(e, p, el) {
    if (!tablet || !p) return;
    drag = { p, el, id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false };
    el.setPointerCapture(e.pointerId);
  }
  addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 10) return;
    drag.moved = true;
    drag.el.classList.add('dragging');
    const near = EDGES.nearest(e.clientX, e.clientY, innerWidth, innerHeight);
    drag.el.style.transform = `translate(${e.clientX}px, ${e.clientY}px) rotate(${EDGES.point(near.edge, 0.5, 1, 1).rot}deg) translate(-50%, -50%)`;
  });
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    d.el.classList.remove('dragging');
    if (d.moved && e.type === 'pointerup') Object.assign(d.p, EDGES.nearest(e.clientX, e.clientY, innerWidth, innerHeight));
    placeEdges();
    if (S.phase !== 'lobby') face(S.facing);
  };
  addEventListener('pointerup', endDrag);
  addEventListener('pointercancel', endDrag);

  // turn what's on the screen to the farmer whose turn it shows: a tablet's cards, banner and
  // camera. (--fw and --fh: how wide and high the screen is from where they sit)
  function face(seat) {
    S.facing = seat;
    const p = S.players[seat], edge = tablet && p ? p.edge : 0, side = edge % 2 === 1;
    const css = document.body.style;
    css.setProperty('--fw', `${side ? innerHeight : innerWidth}px`);
    css.setProperty('--fh', `${side ? innerWidth : innerHeight}px`);
    css.setProperty('--turned', `${EDGES.point(edge, 0.5, 1, 1).rot}deg`);
    document.body.classList.toggle('from-side', side);
    document.body.classList.toggle('at-right', edge === 3);
    clearOfNames();
    if (V3) V3.face(edge);
  }
  function clearOfNames() {
    const p = S.players[S.facing];
    if (!tablet || !V3 || !p) return;
    const deep = S.players.map((q, i) => (q.edge === p.edge && $('farms').children[i] ? $('farms').children[i].offsetHeight : 0));
    document.body.style.setProperty('--names', `${Math.max(...deep) + 8}px`);
  }
  // the names on the edges are about this thick: the whole board fits inside them
  const edgeRoom = () => Math.max(84, innerHeight * 0.095);
  function setScreen() {
    if (tablet && S.looking) stopLooking();
    if (V3 && S.phase !== 'lobby') {
      face(S.facing);
      V3.setTable({ on: tablet, turn: boardTurns, tilt: boardTilts, margin: edgeRoom(), onTilt(on) { boardTilts = on; remember(TILT, on ? 'on' : 'off'); } });
    }
    render();
    broadcast();
  }
  function playOn(what) {
    tablet = what === 'tablet';
    remember(SCREEN, what);
    setScreen();
  }

  function floatOn(seat, text, kind) {
    const row = $('farms').children[seat];
    if (!row) return;
    const f = document.createElement('div');
    f.className = `float ${kind}`;
    f.textContent = text;
    row.querySelector('.floats').appendChild(f);
    setTimeout(() => f.remove(), 2400);
  }

  // ---- the stage: the middle of the board, where each moment is shown ------------------------
  function dieFace(n) {
    const pips = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] }[n];
    return `<div class="die">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => `<i class="${pips.includes(k) ? 'on' : ''}"></i>`).join('')}</div>`;
  }

  function stage(s) {
    S.stage = s;
    if (s.k === 'reap') document.body.style.setProperty('--dots', S.players[s.seat].color);
    const el = $('stage');
    const p = S.players[s.seat];
    const who = `<div class="who"><span class="dot" style="background:${p.color}"></span>${esc(p.name)}</div>`;
    let html = '';
    switch (s.k) {
      case 'turn': {
        const v = S.view[s.seat];
        html = `<div class="card turn">${who}<p class="big-line">${p.cpu ? 'is thinking…' : 'Your turn! Roll on your phone.'}</p>` +
          `<p class="sub">${esc(SQ[v.pos].kind === 'newyear' ? 'New Year' : SQ[v.pos].name)}, year ${v.year}</p></div>`;
        break;
      }
      case 'roll':
        html = `<div class="card roll">${who}${s.dice.map((n) => `<div class="die-wrap rolling" data-n="${n}">${dieFace(1 + Math.floor(Math.random() * 6))}</div>`).join('')}</div>`;
        break;
      case 'square': {
        const sq = SQ[s.pos];
        html = `<div class="card square ${SEASON(s.pos)}">${who}<div class="sq-head"><span class="emo">${sq.icon || MARKS[sq.kind] || ''}</span>${esc(sq.name)}</div><p class="txt">${esc(sq.text)}</p></div>`;
        break;
      }
      case 'newyear':
        html = `<div class="card newyear">${who}<p class="big-line">Happy New Year!</p><p class="sub">Year ${s.year} on the farm</p>` +
          `<div class="lines"><div><span>Winter job</span><b class="good">+${money(s.wages)}</b></div><div><span>10% interest on the loan</span><b class="bad">${s.interest ? '−' + money(s.interest) : '$0'}</b></div></div></div>`;
        break;
      case 'reap':
        html = `<div class="card harvest reap">${who}<div class="hv-head">${ICONS[s.crop]}<div><p class="big-line">${esc(s.label)}</p><p class="sub">${s.crop === 'cattle' ? `${s.units} head` : `${s.units * 10} acres`}${s.mod !== 1 ? ` <span class="mod ${s.mod > 1 ? 'up' : 'down'}">${times(s.mod)}</span>` : ''}</p></div></div>` +
          `<div class="pays">${s.pays.map((n, i) => `<div>${dieFace(i + 1)}<b>${money(n)}</b></div>`).join('')}</div></div>`;
        break;
      case 'harvest': {
        const e = s.e;
        const unit = e.crop === 'cattle' ? `${e.units} head` : `${e.units * 10} acres`;
        const modTxt = e.mod !== 1 ? ` <span class="mod ${e.mod > 1 ? 'up' : 'down'}">${times(e.mod)}</span>` : '';
        html = `<div class="card harvest">${who}<div class="hv-head">${ICONS[e.crop]}<div><p class="big-line">${esc(e.label)}</p><p class="sub">${unit}</p></div>${dieFace(e.die)}</div>` +
          `<div class="lines"><div><span>${money(e.per)} ${e.crop === 'cattle' ? 'a head' : 'a field'} × ${e.units}${modTxt}</span><b class="good">+${money(e.gross)}</b></div>` +
          (e.hire ? `<div><span>Hired ${e.hireTo >= 0 ? `${esc(S.players[e.hireTo].name)}’s` : 'a'} ${BF.HIRE[e.crop].need}</span><b class="bad">−${money(e.hire)}</b></div>` : '') + '</div></div>';
        break;
      }
      case 'card': {
        const c = (s.deck === 'bills' ? BF.BILLS : BF.ALMANAC)[s.card];
        html = s.deck === 'bills'
          ? `<div class="card bill">${who}<div class="bill-head">Bill</div><p class="txt">${esc(c.text)}</p></div>`
          : `<div class="card almanac">${who}<div class="alm-head">Almanac</div><p class="txt">${esc(c.text)}</p></div>`;
        break;
      }
      case 'buy': {
        const d = BF.DEALS[s.card];
        const pics = Object.keys(d.gets).map((k) => ICONS[k]).join('');
        html = `<div class="card buy">${who}<p class="sub">bought</p><div class="buy-pics">${pics}</div><p class="big-line">${esc(d.title)}</p>` +
          `<div class="lines"><div><span>Price</span><b>${money(d.price)}</b></div><div><span>${s.borrowed ? 'Cash down' : 'Paid in cash'}</span><b class="bad">−${money(s.down)}</b></div>${s.borrowed ? `<div><span>Added to the loan</span><b>${money(s.borrowed)}</b></div>` : ''}</div></div>`;
        break;
      }
      case 'offer':
      case 'trade': {
        const { from, to, give, get } = s.offer;
        const name = (i) => `<span class="dot" style="background:${S.players[i].color}"></span>${esc(S.players[i].name)}`;
        const col = (i, x) => `<div style="--c:${S.players[i].color}"><p>${esc(S.players[i].name)} gives</p>${bundle(x)}</div>`;
        html = `<div class="card trade ${s.k === 'trade' ? 'done' : ''}"><div class="tr-head">${name(from)}<i>${s.k === 'trade' ? 'and' : 'to'}</i>${name(to)}</div>` +
          `<p class="big-line" style="text-align:center">${s.k === 'trade' ? 'It’s a deal!' : 'How about a trade?'}</p><div class="tr-cols">${col(from, give)}${col(to, get)}</div></div>`;
        break;
      }
      case 'rent': {
        const r = BF.RIDGES[s.ridge];
        html = `<div class="card buy">${who}<p class="sub">rented</p><div class="buy-pics">${ICONS.cattle}</div><p class="big-line">${esc(r.name)}</p>` +
          `<div class="lines"><div><span>Grazing for</span><b>${r.head} head</b></div><div><span>Rent, now and every New Year</span><b class="bad">−${money(s.cost)}</b></div></div></div>`;
        break;
      }
      case 'skipped':
        html = `<div class="card turn">${who}<p class="big-line">misses this turn.</p><p class="sub">Resting that bad back.</p></div>`;
        break;
    }
    el.innerHTML = html;
    for (const d of el.querySelectorAll('.die-wrap.rolling')) {
      // the die tumbles, then settles on the number the game already rolled
      let n = 0;
      const spin = setInterval(() => {
        n++;
        if (n >= 8) { clearInterval(spin); d.innerHTML = dieFace(+d.dataset.n); d.classList.remove('rolling'); d.classList.add('landed'); return; }
        d.innerHTML = dieFace(1 + Math.floor(Math.random() * 6));
      }, 90 / FAST);
    }
  }

  function stampStage(text) {
    const c = $('stage').querySelector('.card');
    if (c) c.insertAdjacentHTML('beforeend', `<div class="stamp">${esc(text)}</div>`);
  }

  // ---- the 3D board (js/view3d.js) ------------------------------------------------------
  let V3 = null;        // the 3D view, or null on a screen that can't draw it (the flat board then)
  let own3 = [];        // what each farm looked like last time it was drawn
  function setup3d() {
    if (!V3 && window.FARM3D_CREATE && !/flat/.test(location.search)) {
      try { V3 = window.FARM3D_CREATE($('world')); } catch (err) { V3 = null; }
    }
    document.body.classList.toggle('three', !!V3);
    for (const id of ['world', 'hud']) $(id).classList.toggle('hidden', !V3);
    for (const id of ['board', 'tokens']) $(id).classList.toggle('hidden', !!V3);
    if (!V3) return;
    $('middle').removeAttribute('style');
    V3.setPlayers(S.players.map((p) => ({ color: p.color, name: p.name })));
    own3 = [];
    sync3d();
    setScreen();
    overhead();
  }

  function sync3d() {
    if (!V3 || !S.view) return;
    const first = !own3.length;
    S.view.forEach((v, i) => {
      const k = JSON.stringify(v.own);
      if (own3[i] !== k) { V3.setFarm(i, v.own, false); own3[i] = k; }
      V3.setPos(i, v.pos);
      V3.season(i, { pos: v.pos, done: v.done }, first);
    });
    V3.setCleared(S.g.cleared);
    ridges3();
    $('year3').innerHTML = $('year').innerHTML;
  }
  // flags and grazing cattle on the ridges, in each renter's color
  function ridges3(grow) {
    V3.setRidges(ridgeRenters().map((seat) => (seat < 0 ? null : { color: S.players[seat].color, name: S.players[seat].name })), grow);
  }
  function farm3(seat, grow) {
    const v = S.view[seat];
    own3[seat] = JSON.stringify(v.own);
    V3.setFarm(seat, v.own, grow);
  }

  function banner(seat) {
    const p = S.players[seat];
    const b = $('banner');
    if (seat === null || !p) { b.classList.add('hidden'); return; }
    b.innerHTML = `<span class="dot" style="background:${p.color}"></span><b>${esc(p.name)}</b> ${p.cpu ? '<span>is thinking…</span>' : S.g.phase === 'harvest' ? '<span>Roll for the harvest</span>' : S.g.phase === 'office' ? '<span>Flick the die on your phone</span>' : '<span>Finishing up</span>'}`;
    b.classList.remove('hidden');
  }

  // between moves: the whole board from above, with nothing over it but whose turn it is
  function overhead() {
    if (!V3) return;
    if (!S.g.offer && !S.g.reap) $('stage').innerHTML = '';   // (an offer stays up until it's answered, and a harvest until it's rolled for)
    V3.hideDie();
    V3.birdsEye();
    banner(S.g.turn);
  }

  function stopLooking() {
    if (!S.looking) return;
    S.looking = false;
    if (V3) V3.lookAround(false);
    $('look-tag').classList.add('hidden');
  }

  const after = (ms, fn) => setTimeout(fn, ms / FAST);
  // (V3.fireworks lets one off every 0.38 s)
  const bangs = (n) => { for (let i = 0; i < n; i++) setTimeout(() => FARM_SOUNDS.play('pop', 0.6), i * 380 + 60); };
  // the crops on a farm grow with every week its truck drives (view/season.js)
  const year3 = (seat) => { const v = S.view[seat]; return { pos: v.pos, done: v.done }; };
  const sowSoon = () => S.sowing || S.queue.some((q) => q.k === 'sow');
  const LOUD = { plant: 0.8, reap: 0.8, bale: 0.9, pick: 0.9, moo: 0.9, coins: 0.7 };
  const hear = (what) => FARM_SOUNDS.play(what, LOUD[what]);
  function engine(w) { if (w.engine && FARM_SOUNDS.engine) FARM_SOUNDS.engine(w.busy, w.engine); }
  function doing(seat, text) {   // who's working, beside the picture
    banner(seat);
    $('banner').innerHTML = `<span class="dot" style="background:${S.players[seat].color}"></span><b>${esc(S.players[seat].name)}</b> <span>${esc(text)}</span>`;
  }
  function sow3(seat) {
    $('stage').innerHTML = '';
    const w = V3.sow(seat, year3(seat), { rate: FAST, hear });
    if (!w) return 0;
    doing(seat, 'Spring planting');
    engine(w);
    return w.ms * FAST + 500;
  }
  // the machines bring it in; then the coins land and the card says what it made
  function harvest3(e) {
    const card = S.stage;
    $('stage').innerHTML = '';
    const w = V3.harvest(e.seat, e.crop, year3(e.seat), { amount: e.gross, rate: FAST, hear });
    const pay = () => { if (S.stage !== card) return; stage(card); FARM_SOUNDS.play('coins'); };
    if (!w) { V3.plot(e.seat); pay(); return null; }
    doing(e.seat, e.label);
    engine(w);
    setTimeout(pay, w.money);
    return w.money * FAST + 3000;
  }
  function three(e) {
    if (e.k !== 'roll') V3.hideDie();   // (it never lies about in the next shot)
    $('year3').innerHTML = $('year').innerHTML;
    switch (e.k) {
      case 'roll': {
        $('stage').innerHTML = '';
        banner(null);
        const t = S.throw || { power: 0.6, angle: 0 };
        S.throw = null;
        V3.birdsEye(true);
        V3.roll({ dots: S.players[e.seat].color, dice: e.dice, power: t.power, angle: t.angle });
        after(DICEPATH.DUR * 1000, () => { $('stage').innerHTML = `<div class="rolled">${e.dice.map(dieFace).join('')}<b>${e.n}</b></div>`; FARM_SOUNDS.play('settle'); });
        return DICEPATH.DUR * 1000 + 1300;
      }
      case 'reap':
        V3.birdsEye(true);   // (rolled over the whole board, like every other roll)
        return null;
      case 'drive':
        S.rolling = false;
        return 0;
      case 'sow':
        return sow3(e.seat);
      case 'jump':
        // a square sends the truck ahead: it puts its foot down and drives straight there
        V3.followTruck(e.seat);
        V3.drive(e.seat, e.pos, 1700 / FAST, 'both');
        FARM_SOUNDS.engine(1.5 / FAST, 'truck');
        if (!sowSoon()) V3.season(e.seat, year3(e.seat));
        return 1900;
      case 'step': {
        if ($('stage').querySelector('.rolled') || $('stage').querySelector('.card')) $('stage').innerHTML = '';
        V3.hideDie();
        V3.followTruck(e.seat);
        // one smooth drive: pull away on the first square, cruise, and pull up where it stops
        const next = S.queue[0];
        const goesOn = next && next.k === 'step';
        const ease = !S.rolling ? (goesOn ? 'in' : 'both') : goesOn ? 'none' : 'out';
        S.rolling = goesOn;
        const ms = (ease === 'none' ? STEP : ease === 'both' ? STEP * 2.5 : STEP * 2);
        V3.drive(e.seat, e.pos, ms / FAST, ease);
        FARM_SOUNDS.engine((ms / 1000 + (goesOn ? 0.4 : -0.15)) / FAST, 'truck');   // (one engine all the way)
        if (!goesOn) after(ms, () => FARM_SOUNDS.play('square'));
        if (!sowSoon()) V3.season(e.seat, year3(e.seat));   // (the fields wait for the seeder)
        return ms + (goesOn ? 0 : 900);   // a moment to see where it landed
      }
      case 'land':
        banner(null);
        V3.followTruck(e.seat);   // (back to it, after a harvest or New Year)
        return null;
      case 'newyear':
        V3.season(e.seat, year3(e.seat));
        V3.wide();
        after(500, () => { V3.fireworks(); bangs(5); });
        return 3200;
      case 'harvest':
        return harvest3(e);
      case 'card': {
        const c = (e.deck === 'bills' ? BF.BILLS : BF.ALMANAC)[e.card];
        if (e.deck === 'almanac') {
          const kind = /hail/i.test(c.text) ? 'hail' : /rain|flood/i.test(c.text) ? 'rain' : /grasshopper|rootworm|raccoon/i.test(c.text) ? 'bugs' : null;
          if (kind) { if (c.all) V3.wide(); else V3.plot(e.seat); V3.weather(kind, c.all ? null : e.seat); FARM_SOUNDS.play(kind); }
        }
        return 2800;   // long enough to read before the board comes back
      }
      case 'cash':
        if (e.n < 1000 || e.why === 'harvest') return null;
        V3.coins(e.seat, e.n, { rate: FAST, hear: () => hear('coins') });
        return 1700;
      case 'buy':
        V3.plot(e.seat, true);
        after(900, () => { farm3(e.seat, true); if (BF.DEALS[e.card].gets.cattle) FARM_SOUNDS.play('moo'); });
        return 3200;
      case 'trade': {
        // over to one farm and then the other, as what each of them got arrives
        const got = (seat, x) => { farm3(seat, true); if (x.cash) V3.coins(seat, x.cash, { rate: FAST, hear: () => hear('coins') }); if (x.cattle || !x.cash) FARM_SOUNDS.play(x.cattle ? 'moo' : 'square'); };
        banner(null);
        V3.plot(e.seat);
        after(900, () => got(e.seat, e.get));
        after(2500, () => V3.plot(e.with));
        after(3300, () => { got(e.with, e.give); if (e.give.ridges.length || e.get.ridges.length) ridges3(true); });
        return 5100;
      }
      case 'sold':
        V3.plot(e.seat);
        farm3(e.seat, false);
        return null;
      case 'rent':
        V3.ridge(e.ridge, e.first && BF.RIDGES[e.ridge].head > 20);   // (the smallest fits in a closer shot)
        if (e.first) {
          // nobody has had it before: the forest comes down, and then the cattle move in
          // (the card waits for that, so nothing is in the way)
          const card = S.stage;
          $('stage').innerHTML = '';
          const ms = V3.CLEAR_MS;
          setTimeout(() => V3.clearRidge(e.ridge, (what) => FARM_SOUNDS.play(what, what === 'chop' ? 0.45 : 0.35)), 700);
          setTimeout(() => { if (S.stage !== card) return; ridges3(true); FARM_SOUNDS.play('moo'); }, 700 + ms);
          setTimeout(() => { if (S.stage === card) stage(card); }, 1500 + ms);
          return (3900 + ms) * FAST;   // (the show takes as long as it takes)
        }
        after(1000, () => { ridges3(true); FARM_SOUNDS.play('moo'); });
        return 3200;
      case 'unrent':
        V3.ridge(e.ridge);
        after(600, () => ridges3(false));
        return 1600;
      case 'herd':
        V3.plot(e.seat);
        after(400, () => { farm3(e.seat, e.n > 0); FARM_SOUNDS.play('moo'); });
        return 1400;
      case 'turn':
        face(e.seat);
        overhead();
        V3.birdsEye(true);
        return tablet ? 1300 : 1000;   // (a tablet's board is on its way round to them)
      case 'skipped':
        banner(null);
        return null;
      case 'win':
        V3.plot(e.seat, true);
        after(300, () => { V3.fireworks(undefined, 8); bangs(8); });
        return 2600;
    }
    return null;
  }

  // ---- music --------------------------------------------------------------------------------
  let scored = '';
  function music() {
    const want = S.phase === 'play' ? 'farm' : 'lobby';
    if (want === scored) return;
    scored = want;
    MUSIC.play(S.phase === 'over' ? '' : want);   // (finish() brings the lobby's back)
    FARM_SOUNDS.outside(want === 'farm');
  }

  // Settings > This game: stop here, or go to another game. The first press asks, the second does it.
  const leaving = document.createElement('div');
  leaving.className = 'pack-row';
  for (const [label, sure, go] of [
    ['Leave this game', 'Press again to end it for everyone', () => { PACK.toggleSettings(); backToLobby(); }],
    ['All games', 'Press again to leave this game', () => PACK.goHome()],
  ]) {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'pack-btn quiet', textContent: label });
    let asked = 0;
    b.onclick = () => {
      if (performance.now() < asked) { asked = 0; b.textContent = label; go(); return; }
      asked = performance.now() + 4000;
      b.textContent = sure;
      setTimeout(() => { b.textContent = label; }, 4000);
    };
    leaving.append(b);
  }

  MUSIC.onvolume = FARM_SOUNDS.refresh;
  PACK.bar(document.body, { music: true, rules: $('rules'), sounds: { on: () => FARM_SOUNDS.on, set(on) { FARM_SOUNDS.set(on); if (on) FARM_SOUNDS.play('coin'); } }, settings: [{ title: 'This game', el: leaving, when: () => S.phase === 'play' }, { title: 'Game of Farms', toggles: [{
    label: 'Playing on',
    choices: ['TV', 'Tablet'],
    live: true,
    get value() { return tablet ? 'Tablet' : 'TV'; },
    set(v) { playOn(v.toLowerCase()); },
  }, {
    label: 'On a tablet, turn the board to each player',
    live: true,
    get on() { return boardTurns; },
    set(on) { boardTurns = on; remember(TURN, on ? 'on' : 'off'); setScreen(); },
  }, {
    label: 'On a tablet, tilt the board toward each player',
    live: true,
    get on() { return boardTilts; },
    set(on) { boardTilts = on; remember(TILT, on ? 'on' : 'off'); setScreen(); },
  }] }, {
    title: 'Game of Farms tutorial',
    note: 'Shows players what to do on their own phones, step by step, as each part comes up. Pick the parts to explain. Players can change it for themselves behind the ? on their phone.',
    columns: true,
    all: 'Everything',
    toggles: PLAYBOOK.parts.map((p) => ({
      label: p.name,
      on: !!tutor[p.id],
      set(on) { tutor = Object.assign({}, tutor, { [p.id]: on }); remember(TUTOR, JSON.stringify(tutor)); broadcast(); },
    })),
  }] });

  function drawJoin() {
    const url = PACK.joinUrl(S.urls[0], 'farms');
    $('join-url').textContent = url || 'No network found';
    $('join-warn').classList.toggle('hidden', !!url);
    const canvas = $('qr');
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (!url) return;
    const qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    const n = qr.getModuleCount();
    const cell = Math.floor(canvas.width / (n + 4));
    const off = Math.floor((canvas.width - cell * n) / 2);
    ctx.fillStyle = '#2a1d12';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect(off + c * cell, off + r * cell, cell, cell);
  }

  window.addEventListener('resize', () => { if (S.phase !== 'lobby' && !V3) { lastBoard = ''; drawBoard(); placeTokens(); } });
  window.addEventListener('resize', () => { if (S.phase === 'lobby') drawEdges(); else if (tablet) setScreen(); });
  for (const b of document.querySelectorAll('[data-screen]')) b.onclick = () => playOn(b.dataset.screen);
  $('start').onclick = start;
  $('add-cpu').onclick = addCpu;
  for (const b of document.querySelectorAll('[data-goal]')) b.onclick = () => setGoal(b.dataset.goal);

  PACK.gameBack({ where: () => (S.phase === 'lobby' ? 'lobby' : S.phase === 'over' ? 'end' : 'game'), end: backToLobby });

  // for automated tests and debugging
  window.BF_TV = S;
  window.BF_TV_V3 = () => V3;
  window.BF_TV_DO = { start, addCpu, backToLobby, playAgain, act, render, broadcast, face, finish };

  drawJoin();
  render();
  connect();
  PACK.freshUrls(() => S.ws);
})();
