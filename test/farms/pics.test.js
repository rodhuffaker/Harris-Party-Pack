// The pictures on the phone (pad/pics.js, made by tools/farms/phone-pictures.js).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const PICS = require('../../web/games/farms/pad/pics.js');
const FARMS = path.join(__dirname, '../../web/games/farms');

test('every picture the phone asks for is there, the farm in every color', () => {
  for (const f of [...PICS.ALL, ...PICS.COLORS.map((c) => `farm-${c.slice(1)}`)]) assert.ok(fs.existsSync(path.join(FARMS, 'pad/pics', `${f}.webp`)), f);
});
test('the colors are the ones the game gives out', () => {
  const said = fs.readFileSync(path.join(FARMS, 'js/tv.js'), 'utf8').match(/const COLORS = \[([^\]]*)\]/)[1];
  assert.deepEqual(said.match(/#\w+/g), PICS.COLORS);
});
