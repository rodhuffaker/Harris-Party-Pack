// Game of Farms — the playbook: every rule as short pages sorted into chapters (the ? on each
// phone), and the steps of the play-along tutorial, in parts that can be switched on their own.
// No page code: pad/book.js draws it all and js/tutor.js decides which step a player sees. The
// format follows Settlers' and Westbound's.
//
//   parts: [{ id, name,                          // name: its switch in Settings > Game of Farms tutorial
//     chapters: [{ id, title, pages: [{ id, title, html: (c) => '<p>…</p>' }] }],
//     tabs: { deals: 'page-id' },                // the page about one of the phone's screens
//     steps: [{ id, page, title, text, when, did, tabs, point, urgent, last }] }]
//
// A page's c: { target: what a farm must be worth (null before a game), icon(what): a picture,
// chart(): where the payout chart goes (pad/payouts.js) }.
//
// A step's title and text are words, or functions of c (see TUTOR.context for what c holds).
//   when(c)      the moment it is about
//   did(was, c)  the player just did it, so it needn't be said (again). Without one, "Got it" ends it.
//   tabs         the screens it may show on: 'home' (the buttons, or the die), 'deals', 'trade',
//                'bank', 'farm', 'all', 'pay' (any, if left out)
//   point        a CSS selector for what glows on the phone meanwhile
//   urgent       the game is waiting for it: goes first, on any tab
//   last         only when nothing else is left to say
//
// Numbers and dates come from the rules, so they can't drift apart. Nothing here may mention a
// tablet or a TV (Nathan's wish): it is "the board".
(function (root) {
  'use strict';
  const BF = root.BF || require('./rules.js');
  const { CROPS, GEAR, HIRE, RIDGES, SEASONS, SQUARES, TARGETS, START } = BF;

  const usd = (n) => `$${Math.round(n).toLocaleString('en-US')}`;
  const list = (a, and = 'and') => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} ${and} ${a[a.length - 1]}`);
  const goal = (c) => (c.target ? `<b>${usd(c.target)}</b>` : `the goal the host picked (${list([TARGETS.quick, TARGETS.standard, TARGETS.long].map(usd), 'or')})`);
  // "May, week 4 to June, week 2"
  const weeks = (s) => { const a = SQUARES[s.from].name, b = SQUARES[s.to].name; return a.split(',')[0] === b.split(',')[0] ? `${a} to ${b.split('week ')[1]}` : `${a} to ${b}`; };
  const fields = (n) => `${n * 10} acres`;
  const startLand = list(Object.entries(START.own).map(([k, n]) => `${fields(n)} of ${CROPS[k].name.toLowerCase()}`));
  const has = (c, k) => c.own[k] > 0;
  const deals = (c) => c.hand.length;
  // the harvest season they are standing in, if it pays them
  const inSeason = (c) => c.square.season !== undefined && has(c, c.square.crop);
  const canBuy = (c) => c.free && c.hand.some((d) => !d.why);
  const opened = (tab) => (was, c) => was.tab !== tab && c.tab === tab;

  const parts = [{
    id: 'base',
    name: 'Turns and harvests',
    tabs: { farm: 'calendar', all: 'goal', pay: 'chart' },
    chapters: [
      { id: 'start', title: 'Getting started', pages: [
        { id: 'goal', title: 'How to win', html: (c) => `
          <p>Be the first with a farm worth ${goal(c)}, and <b>no loan</b>.</p>
          <p>What your farm is worth is your cash, plus your land, cattle and machines, minus what you owe the bank.</p>
          <p>While you owe the bank anything, you can’t win, however much your farm is worth. Pay the whole loan back first.</p>
          <p>Everyone starts with ${startLand}, ${usd(START.cash)} in cash and a ${usd(START.loan)} loan.</p>` },
        { id: 'turn', title: 'Your turn', html: () => `
          <ol><li><b>Before you roll</b>, you can buy from your Deal cards, trade, or visit the bank.</li>
          <li><b>Roll the die.</b> Your truck drives that many weeks.</li>
          <li><b>Where it stops counts.</b> If a harvest is on there, you bring it in. Then you do what the square says.</li>
          <li>Buy, trade or bank again if you like, then <b>end your turn</b>.</li></ol>` },
        { id: 'phone', title: 'The buttons on your phone', html: () => `
          <p>What you grow is always along the top, in acres (cattle by the head). Under it are your cash, your loan and what your farm is worth.</p>
          <ul><li><b>Deals</b> holds your Deal cards. Tap one to read it and buy it.</li>
          <li><b>Trade</b> makes an offer to another farmer.</li>
          <li><b>Bank</b> is for borrowing, paying back and renting ridges.</li>
          <li><b>My farm</b> lists your land, cattle and machines, and anything that changes your next harvest.</li>
          <li><b>Everyone</b> compares all the farms.</li>
          <li><b>Payouts</b> shows what every harvest pays, for each roll.</li>
          <li><b>More</b>, over the die, shows all of these before you roll.</li>
          <li><b>Look around</b> moves the board: one finger turns it, two slide and zoom it, and a double tap tilts it.</li>
          <li><b>?</b> opens this playbook at any time, on anybody’s turn.</li></ul>` },
      ] },
      { id: 'harvests', title: 'Harvests', pages: [
        { id: 'harvest', title: 'Bringing in a harvest', html: () => `
          <p>The colored weeks on the board are harvest seasons. <b>Stop on one</b> while you grow that crop, and you harvest. Driving past pays nothing.</p>
          <ol><li><b>Roll the die</b> again. This roll sets how good the harvest is.</li>
          <li>The payout chart shows what your roll is worth. More acres pay more.</li>
          <li>You collect the money, then draw a <b>Bill</b> to pay.</li></ol>
          <p>Each season pays you once a year, even if you stop in it twice.</p>` },
        { id: 'chart', title: 'What each harvest pays', html: (c) => `
          <p>Tap a crop to see it for more acres. <b>Payouts</b> shows this too.</p>${c.chart()}` },
        { id: 'calendar', title: 'When each harvest comes in', html: (c) => `
          <table class="bk-table"><tr><th>Harvest</th><th>Weeks</th></tr>
          ${SEASONS.map((s) => `<tr><td>${c.icon(s.crop)} ${s.label}</td><td>${weeks(s)}</td></tr>`).join('')}</table>` },
        { id: 'bonus', title: 'Better and worse harvests', html: () => `
          <p>Some squares and Almanac cards change your <b>next</b> harvest of a crop: double, half, or something between.</p>
          <p>It waits until you bring that crop in, and then it is used up. <b>My farm</b> lists the ones you have.</p>` },
      ] },
      { id: 'board', title: 'The board', pages: [
        { id: 'year', title: 'One lap is one year', html: () => `
          <p>Each square is a week, and the corners are New Year, Spring Planting, the Fourth of July and the Harvest Moon.</p>
          <ul><li>🤝 <b>Deal</b> squares give you a Deal card.</li>
          <li>📖 <b>Almanac</b> squares draw a card of good or bad luck.</li>
          <li>The other squares say what they do. A few send your truck ahead, or make you miss a turn.</li></ul>` },
        { id: 'newyear', title: 'New Year', html: () => `
          <p>Every time you reach or pass New Year:</p>
          <ul><li>You collect <b>${usd(BF.WAGES)}</b> from your winter job.</li>
          <li>You pay <b>${BF.INTEREST}% interest</b> on your loan.</li>
          <li>You pay the rent for each ridge you have.</li>
          <li>Every harvest season can pay you again.</li></ul>` },
      ] },
    ],
    steps: [
      { id: 'welcome', page: 'goal', title: 'Welcome to your farm', urgent: true, when: () => true,
        text: (c) => `Grow it until it is worth ${usd(c.st.target)}, and pay off your whole loan. The first farmer to do both wins.` },
      { id: 'roll', page: 'turn', title: 'Your turn: roll the die', urgent: true, when: (c) => c.office, did: (was, c) => was.office && !c.office, point: '#tray',
        text: 'Shake the die, then flick it up. Your truck drives that many weeks, and each lap of the board is a year.' },
      { id: 'reap', page: 'chart', title: 'Harvest time: roll again', urgent: true, when: (c) => c.reaping, did: (was, c) => was.reaping && !c.reaping, point: '#tray',
        text: 'This roll decides how much your harvest pays. The list above the die shows what you get for each number.' },
      { id: 'after-harvest', page: 'harvest', title: 'You reached a harvest season', when: (c) => c.after && inSeason(c),
        text: 'Each season pays you once a year, and a Bill comes after it. Every 10 acres you add makes the next one bigger.' },
      { id: 'missed', page: 'harvest', title: 'A harvest you don’t grow', when: (c) => c.after && c.square.season !== undefined && !has(c, c.square.crop),
        text: (c) => `You stopped in the ${c.square.label.toLowerCase()}, but it only pays farmers who have ${c.square.crop === 'cattle' ? 'cattle' : `${CROPS[c.square.crop].name.toLowerCase()} land`}.` },
      { id: 'seasons', page: 'harvest', title: 'The colored weeks are harvests', when: (c) => c.after && c.square.season === undefined,
        text: 'Stop on one while you grow that crop, and it pays you. Driving past pays nothing.' },
      { id: 'chart', page: 'chart', title: 'What pays the most?', when: (c) => c.settled && !c.mine, tabs: ['home', 'farm', 'deals'], point: '[data-open="pay"]',
        text: 'Payouts shows what every crop pays for each roll. Check it before you decide what to buy.' },
      { id: 'bonus', page: 'bonus', title: 'Your next harvest has changed', when: (c) => c.settled && Object.values(c.me.mods).some((x) => x !== 1),
        text: 'Something on the board or in the Almanac made it better or worse. My farm shows which crop, until you bring it in.' },
      { id: 'newyear', page: 'newyear', title: 'A new year', when: (c) => c.settled && c.me.year > 1,
        text: `You collected ${usd(BF.WAGES)} from your winter job and paid ${BF.INTEREST}% interest on your loan. Every harvest can pay you again.` },
      { id: 'end', page: 'turn', title: 'Finished? End your turn', last: true, when: (c) => c.after, did: (was, c) => was.after && !c.mine, point: '#end',
        text: 'You can still buy, trade or visit the bank first.' },
      { id: 'waiting', page: 'phone', title: 'While you wait', last: true, when: (c) => c.settled && !c.mine,
        text: 'Look over your farm, or see how the others are doing under Everyone. Press ? at the top to look up any rule.' },
    ],
  }, {
    id: 'money',
    name: 'Buying and the bank',
    tabs: { deals: 'deals', bank: 'bank' },
    chapters: [
      { id: 'buying', title: 'Buying', pages: [
        { id: 'deals', title: 'Deal cards', html: () => `
          <p>Land, cattle and machines come from Deal cards. You get one on each Deal square, at the Harvest Moon, and from some Almanac cards.</p>
          <p>A card stays secret on your phone until you use it. Buy on your own turn, before or after you roll, or throw a card away whenever you like.</p>` },
        { id: 'planting', title: 'When you can plant', html: () => `
          <p>New <b>land</b> (hay, wheat, corn and orchards) can only be bought in winter: from <b>New Year</b> until your truck leaves the <b>${SQUARES[BF.PLANT_BY].name}</b> corner.</p>
          <p>After that the crops are in the ground, so keep the card for next year.</p>
          <p>Cattle, tractors and harvesters can be bought at any time of year.</p>` },
        { id: 'paying', title: 'Cash or a loan', html: () => `
          <p>If you have the cash, you can pay the whole price and borrow nothing.</p>
          <p>If not, put down at least <b>${BF.DOWN}%</b> in cash, and the bank lends you the rest. It lends up to ${usd(BF.LIMIT)} in all, so near that limit you have to put down more.</p>` },
        { id: 'values', title: 'What everything is worth', html: (c) => `
          <table class="bk-table"><tr><th>What</th><th>Counts as</th></tr>
          ${Object.entries(CROPS).map(([k, x]) => `<tr><td>${c.icon(k)} ${k === 'cattle' ? 'One cow' : `10 acres of ${x.name.toLowerCase()}`}</td><td>${usd(x.value)}</td></tr>`).join('')}
          ${Object.entries(GEAR).map(([k, x]) => `<tr><td>${c.icon(k)} ${x.name}</td><td>${usd(x.value)}</td></tr>`).join('')}</table>
          <p>Some Deal cards sell for less than this. Buying one of those makes your farm worth more at once.</p>` },
      ] },
      { id: 'banking', title: 'The bank', pages: [
        { id: 'bank', title: 'Your loan', html: () => `
          <ul><li>Borrow or pay back on your own turn, under <b>Bank</b>.</li>
          <li>You can owe up to <b>${usd(BF.LIMIT)}</b>.</li>
          <li>Every New Year costs you <b>${BF.INTEREST}%</b> of what you owe.</li>
          <li>You can’t win until the loan is <b>all paid back</b>.</li></ul>` },
        { id: 'broke', title: 'When you can’t pay', html: () => `
          <p>If a bill is more than your cash, the bank lends you the rest by itself.</p>
          <p>If it won’t lend any more, you sell to it at <b>half price</b>: cattle first, then hay, machines, wheat, corn and orchards.</p>` },
      ] },
    ],
    steps: [
      { id: 'deal', page: 'deals', title: 'You have a Deal card', when: (c) => c.settled && deals(c) > 0, did: opened('deals'), point: '[data-open="deals"]',
        text: 'It offers you land, cattle or a machine. Open Deals to see what it is and what it costs.' },
      { id: 'winter', page: 'planting', title: 'Land waits for winter', when: (c) => c.settled && !c.planting && c.hand.some((d) => BF.FIELDS.some((k) => d.gets[k])), tabs: ['home', 'farm', 'deals'],
        text: 'You can only buy new land from New Year through the Spring Planting corner. Keep the card until then. Cattle and machines can be bought any time.' },
      { id: 'buy', page: 'paying', title: 'You can buy a deal', when: canBuy, did: (was, c) => was.hand.length > c.hand.length, tabs: ['home', 'farm', 'deals'], point: '[data-open="deals"], [data-deal]:not(.off), [data-buy]',
        text: `Pay the whole price in cash if you have it. Or put down ${BF.DOWN}% and borrow the rest from the bank.` },
      { id: 'pay-to-win', page: 'goal', title: 'Pay off your loan to win', when: (c) => c.settled && c.me.worth >= c.st.target && c.me.loan > 0, point: '[data-open="bank"], [data-repay="all"]',
        text: 'Your farm is worth enough, but nobody can win while they owe the bank. Pay it all back on your turn.' },
      { id: 'loan', page: 'bank', title: 'Your loan costs you every year', when: (c) => c.free && c.me.loan > 0 && c.me.cash >= 1000, did: (was, c) => c.free && c.me.loan < was.me.loan, point: '[data-open="bank"], [data-repay]:not(:disabled)',
        text: `New Year takes ${BF.INTEREST}% of it, and you can’t win until it is gone. Pay some back under Bank when you have cash to spare.` },
      { id: 'short', page: 'broke', title: 'You are out of cash', when: (c) => c.settled && c.me.cash <= 0,
        text: 'The bank lends you what you can’t pay. At the most it will lend, you have to sell things at half price.' },
      { id: 'nearly', page: 'goal', title: 'You are close to winning', when: (c) => c.settled && c.me.worth >= c.st.target * 0.8 && c.me.worth < c.st.target,
        text: (c) => `Your farm needs to be worth ${usd(c.st.target)}${c.me.loan > 0 ? ', with your loan all paid back' : ''}.` },
    ],
  }, {
    id: 'herd',
    name: 'Machines, cattle and ridges',
    tabs: {},
    chapters: [
      { id: 'machines', title: 'Machines', pages: [
        { id: 'hire', title: 'Using a tractor or harvester', html: () => `
          <p>Hay needs a <b>tractor</b>. Wheat and corn need a <b>harvester</b>. Without your own, you pay to use one:</p>
          <ul><li>Hay: <b>${usd(HIRE.hay.each)}</b> for each 10 acres, at every cutting.</li>
          <li>Wheat or corn: <b>${usd(HIRE.wheat.each)}</b> for each 10 acres.</li></ul>
          <p>You pay the farmer with that machine whose truck is <b>closest</b> to yours. If nobody has one, the money goes to the bank.</p>
          <p>So your own machine saves you money, and it can earn some from the others too. You can have one of each.</p>` },
      ] },
      { id: 'cattle', title: 'Cattle', pages: [
        { id: 'cattle', title: 'Cattle and grazing', html: () => `
          <p>Cattle pay at the fall cattle sale, and they stay on your farm afterward.</p>
          <p>They need grazing. Each 10 acres of hay feeds <b>${BF.HAY_FEEDS} cattle</b>, and each ridge you rent feeds more.</p>
          <p>If you have more than you can feed, being snowed in or hit by a heat wave costs you $100 for each hungry one.</p>` },
        { id: 'ridges', title: 'Renting a ridge', html: () => `
          <p>Rent one under <b>Bank</b>, on your turn. Each can have only one farmer.</p>
          <table class="bk-table"><tr><th>Ridge</th><th>Feeds</th><th>Each year</th></tr>
          ${RIDGES.map((r) => `<tr><td>${r.name}</td><td>${r.head}</td><td>${usd(r.rent)}</td></tr>`).join('')}</table>
          <p>You pay when you take it and again every New Year. You can give it back on any of your turns. It adds nothing to what your farm is worth.</p>` },
      ] },
    ],
    steps: [
      { id: 'hire', page: 'hire', title: 'Machines save you money', when: (c) => c.settled && ((!has(c, 'tractor') && has(c, 'hay')) || (!has(c, 'harvester') && c.grain > 0)) && c.me.pos > 0, tabs: ['home', 'farm'],
        text: 'Without your own tractor or harvester, each harvest that needs one costs you. The closest farmer who has one gets paid.' },
      { id: 'machine', page: 'hire', title: 'You own a machine', when: (c) => c.settled && (has(c, 'tractor') || has(c, 'harvester')),
        text: 'You never pay to use one again. When you are the closest farmer who has it, others pay you to use yours.' },
      { id: 'cattle', page: 'cattle', title: 'Your first cattle', when: (c) => c.settled && has(c, 'cattle') && c.hungry <= 0,
        text: `They pay at the fall cattle sale. Each 10 acres of hay feeds ${BF.HAY_FEEDS} of them.` },
      { id: 'hungry', page: 'ridges', title: 'You can’t feed all your cattle', when: (c) => c.settled && has(c, 'cattle') && c.hungry > 0, did: (was, c) => c.me.ridges.length > was.me.ridges.length, point: '[data-open="bank"], [data-ridge]:not(.off), [data-rent]',
        text: 'Snow or a heat wave would cost you $100 for each hungry one. More hay feeds them, or rent a ridge under Bank.' },
      { id: 'rented', page: 'ridges', title: 'You rented a ridge', when: (c) => c.settled && c.me.ridges.length > 0,
        text: 'The rent is due again every New Year. Give it back on your turn when you don’t need it.' },
    ],
  }, {
    id: 'trade',
    name: 'Trading',
    tabs: { trade: 'trade-offer' },
    chapters: [
      { id: 'trading', title: 'Trading', pages: [
        { id: 'trade-offer', title: 'Making an offer', html: () => `
          <p>On your turn, before or after you roll, open <b>Trade</b>:</p>
          <ol><li>Pick a farmer.</li><li>Tap your own cards at the top to give them. Tap what you want under the table. Both of you have to give something.</li><li>Tap a card on the table to take it back. Hold any of them to go faster.</li><li>Send the offer.</li></ol>
          <p>You can trade cash, land, cattle, machines, Deal cards and ridges you rent. Loans can’t be traded, and nobody can have two of the same machine.</p>
          <p>Rolling the die or ending your turn takes your offer back.</p>` },
        { id: 'trade-answer', title: 'Answering an offer', html: () => `
          <p>An offer opens on your phone by itself. Accept it, say <b>No thanks</b>, or press <b>Counter-offer</b> to change it and send it back.</p>
          <p>Nobody can see your Deal cards, but you can add one to a counter-offer.</p>` },
      ] },
    ],
    steps: [
      { id: 'answer', page: 'trade-answer', title: 'Someone wants to trade', urgent: true, when: (c) => !!c.offer,
        text: 'Accept, say no thanks, or make a counter-offer. You never have to trade.' },
      { id: 'open-trade', page: 'trade-offer', title: 'Want something they have?', when: (c) => c.free && c.me.year > 1 && c.others.some((f) => f.online), did: opened('trade'), point: '[data-open="trade"]',
        text: 'On your turn you can offer another farmer a trade: cash, land, cattle, machines or Deal cards.' },
      { id: 'trade-table', page: 'trade-offer', title: 'Lay out your offer', when: (c) => c.free && !c.st.offer, tabs: ['trade'], did: (was, c) => !was.st.offer && !!c.st.offer && c.st.offer.from === c.st.you,
        text: 'Pick a farmer. Tap your own cards at the top to give them, and tap what you want under the table.' },
    ],
  }];

  const chapters = () => parts.flatMap((p) => p.chapters.map((ch) => Object.assign({ part: p.id }, ch)));
  const page = (id) => { const ch = chapters().find((x) => x.pages.some((q) => q.id === id)); return ch ? Object.assign({ chapter: ch.id }, ch.pages.find((q) => q.id === id)) : null; };
  const steps = () => parts.flatMap((p) => p.steps.map((s) => Object.assign({ part: p.id }, s)));
  const tabPage = (tab) => { const p = parts.find((x) => x.tabs[tab]); return p ? p.tabs[tab] : null; };

  const PLAYBOOK = { parts, chapters, page, steps, tabPage };
  if (typeof module === 'object' && module.exports) module.exports = PLAYBOOK;
  else root.PLAYBOOK = PLAYBOOK;
})(this);
