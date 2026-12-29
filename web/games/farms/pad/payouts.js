// Game of Farms — the payout chart: what every crop pays for each number on the die, and for
// however many acres you have. FARM_PAYOUTS.html({ crop, own }) draws it anywhere (the phone's
// Payouts sheet, a playbook page): crop is a crop's name, or null to compare them all side by side;
// own is what a farmer has, to mark their row. FARM_PAYOUTS.wire(box, own) makes its tabs work.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const BF = node ? require('../js/rules.js') : root.BF;
  const ART = node ? require('../js/art.js') : root.BF_ART;
  const { ICONS, money } = ART;
  const CROPS = Object.keys(BF.CROPS);
  const DICE = [1, 2, 3, 4, 5, 6];
  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const die = (n) => `<span class="pips" role="img" aria-label="${n}">${DICE.concat(7, 8, 9).map((_, i) => `<i class="${PIPS[n].includes(i) ? 'on' : ''}"></i>`).join('')}</span>`;
  const plain = (n) => n.toLocaleString('en-US');

  const seasons = (crop) => BF.SEASONS.filter((s) => s.crop === crop);
  const timesAYear = (crop) => { const n = seasons(crop).length; return n === 1 ? 'once a year' : n === 2 ? 'twice a year' : `${n} times a year`; };
  // when a crop comes in: "Aug", "May to June", ...
  const when = (crop) => seasons(crop).map((s) => {
    const [a, b] = [s.from, s.to].map((i) => BF.SQUARES[i].month.slice(0, 3));
    return a === b ? a : `${a} to ${b}`;
  }).join(', ');
  // how big a lot the chart counts in: one field, or 10 head
  const lot = (crop) => (crop === 'cattle' ? 10 : 1);
  const size = (crop, units) => (crop === 'cattle' ? `${units} head` : `${units * 10} acres`);

  // the rows for one crop: 1 to 6 fields (or 10 to 60 head), and what the farmer has
  function rows(crop, own) {
    const list = [1, 2, 3, 4, 5, 6].map((n) => n * lot(crop));
    const mine = (own && own[crop]) || 0;
    if (mine && !list.includes(mine)) list.push(mine);
    return list.sort((a, b) => a - b).map((units) => ({ units, mine: units === mine, pays: DICE.map((d) => BF.payout(crop, units, d)) }));
  }

  const head = (first) => `<tr><th>${first}</th>${DICE.map((d) => `<th>${die(d)}</th>`).join('')}</tr>`;
  const line = (label, pays, mine) => `<tr class="${mine ? 'mine' : ''}"><th>${label}</th>${pays.map((n) => `<td>${plain(n)}</td>`).join('')}</tr>`;

  function html({ crop, own }) {
    const tabs = `<div class="pay-tabs"><button type="button" data-pay="" class="${crop ? '' : 'on'}">All</button>` +
      CROPS.map((c) => `<button type="button" data-pay="${c}" class="${c === crop ? 'on' : ''}" aria-label="${BF.CROPS[c].name}">${ICONS[c]}</button>`).join('') + '</div>';
    if (!crop) {
      return `${tabs}<h3>What 10 acres pays</h3><table class="pay">${head('')}` +
        CROPS.map((c) => line(`${ICONS[c]}<small>${c === 'cattle' ? '10 head' : BF.CROPS[c].name}</small>`, DICE.map((d) => BF.payout(c, lot(c), d)))).join('') + '</table>' +
        `<ul class="pay-facts">${CROPS.map((c) => `<li><b>${BF.CROPS[c].name}</b> ${timesAYear(c)}, worth ${money(BF.CROPS[c].value * lot(c))} for ${size(c, lot(c))}</li>`).join('')}</ul>`;
    }
    const hire = BF.HIRE[crop];
    const facts = [`Comes in ${timesAYear(crop)}: ${when(crop)}.`, `${size(crop, lot(crop))} ${crop === 'cattle' ? 'are' : 'is'} worth ${money(BF.CROPS[crop].value * lot(crop))}.`];
    if (hire) facts.push(`Without a ${hire.need}, hiring one costs ${money(hire.each)} for every 10 acres.`);
    return `${tabs}<h3>${BF.CROPS[crop].name}</h3><table class="pay">${head('')}${rows(crop, own).map((r) => line(`${size(crop, r.units)}${r.mine ? '<small>yours</small>' : ''}`, r.pays, r.mine)).join('')}</table>` +
      `<ul class="pay-facts">${facts.map((f) => `<li>${f}</li>`).join('')}</ul>`;
  }

  // draw the chart in box, with tabs that switch crops
  function wire(box, own, crop) {
    box.innerHTML = html({ crop: crop || null, own });
    box.onclick = (e) => { const b = e.target.closest('[data-pay]'); if (b) wire(box, own, b.dataset.pay); };
  }

  // one harvest, about to be rolled for: what each number would pay
  const strip = (pays) => `<div class="pay-strip">${pays.map((n, i) => `<span>${die(i + 1)}<b>${money(n)}</b></span>`).join('')}</div>`;
  // a deal's crops, in a line: "Hay pays $300 to $1,700, 4 times a year."
  const brief = (gets) => CROPS.filter((c) => gets[c]).map((c) => `${BF.CROPS[c].name} pays ${money(BF.payout(c, gets[c], 1))} to ${money(BF.payout(c, gets[c], 6))}, ${timesAYear(c)}.`).join(' ');

  const API = { html, wire, rows, strip, brief };
  if (node) module.exports = API;
  else root.FARM_PAYOUTS = API;
})(this);
