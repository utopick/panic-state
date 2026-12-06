// node --test tests/   (the art adapter's paths and outfit fallback, and that every path it gives exists)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
global.window = global;
require('../js/adapters/art.js');
const R = require('../js/core/roster.js');
const art = window.PS.adapters.art, root = path.join(__dirname, '..');

test('an outfit uses its own files and falls back to the base character', () => {
  assert.strictEqual(art.url('mina-academy', 'pose'), 'assets/characters/mina/outfits/academy/pose.webp');
  assert.strictEqual(art.url('mina-academy', 'crash'), 'assets/characters/mina/crash.webp');
  assert.strictEqual(art.url(R.look('mina', 'original'), 'room'), 'assets/characters/mina/room.webp');
});

test('every slot of every look and every screen exists on disk', () => {
  const looks = [...R.ROSTER, R.look('mina', 'academy')];
  for (const l of looks) for (const slot of ['pose', 'sprites', 'head', 'crash', 'room']) assert.ok(fs.existsSync(path.join(root, art.url(l, slot))), l + ' ' + slot);
  for (const s of art.screens) assert.ok(fs.existsSync(path.join(root, art.screen(s))), s);
});

test('planned slots: scenes, map, and expressions that fall back to the pose', () => {
  assert.strictEqual(art.scene('cafe'), 'assets/scenes/cafe.webp');
  assert.strictEqual(art.map('ground'), 'assets/map/ground.webp');
  assert.strictEqual(art.expression('mina-academy', 'smile'), 'assets/characters/mina/outfits/academy/pose.webp');
  assert.strictEqual(art.expression('rafa', 'angry'), 'assets/characters/rafa/pose.webp');
});
