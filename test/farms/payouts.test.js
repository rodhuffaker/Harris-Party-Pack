// The payout chart. Run with: node --test test/*/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const BF = require('../../web/games/farms/js/rules.js');
const PAY = require('../../web/games/farms/pad/payouts.js');

test('the chart shows what a harvest really pays, for 10 to 60 acres and what you have', () => {
  const rows = PAY.rows('wheat', { wheat: 8 });
  assert.deepEqual(rows.map((r) => r.units), [1, 2, 3, 4, 5, 6, 8]);
  assert.deepEqual(rows[1].pays, [4000, 6000, 8000, 10000, 13000, 16000]);
  assert.deepEqual(rows.filter((r) => r.mine).map((r) => r.units), [8]);
  assert.deepEqual(PAY.rows('cattle', { cattle: 23 }).map((r) => r.units), [10, 20, 23, 30, 40, 50, 60]);
});

test('every crop has a page, and a deal says what it would earn', () => {
  for (const crop of Object.keys(BF.CROPS)) assert.ok(PAY.html({ crop, own: {} }).includes(BF.payout(crop, crop === 'cattle' ? 10 : 1, 6).toLocaleString('en-US')), crop);
  assert.equal(PAY.brief({ hay: 1 }), 'Hay pays $300 to $1,700, 4 times a year.');
  assert.equal(PAY.brief({ tractor: 1 }), '');
});
