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
  for (const n of ['neutral', 'cheer', 'panic', 'smug', 'victory', 'defeated']) {
    const f = art.expression('nico', n); assert.strictEqual(f, `assets/characters/nico/expressions/${n}.webp`); assert.ok(fs.existsSync(path.join(root, f)), f);
  }
});

test('colour alts: recolor() turns clothes and leaves skin, greys and transparent pixels alone', () => {
  const { recolor, rgb2hsl, shade } = art, px = (...c) => new Uint8ClampedArray(c);
  const inverse = R.ALTS[1];
  const cloth = px(20, 90, 70, 255), skin = px(200, 150, 110, 255), grey = px(60, 62, 64, 255), clear = px(20, 90, 70, 0);
  for (const p of [skin, grey, clear]) { const before = [...p]; recolor(p, inverse); assert.deepStrictEqual([...p], before); }
  assert.strictEqual(recolor(cloth, inverse), 1);
  const [h0] = rgb2hsl(20, 90, 70), [h1, , l1] = rgb2hsl(cloth[0], cloth[1], cloth[2]);
  assert.ok(Math.abs(((h1 - h0 + 360) % 360) - 180) < 3, 'hue turned by 180');
  assert.ok(Math.abs(l1 - rgb2hsl(20, 90, 70)[2]) < .02, 'shading kept');
  const same = px(20, 90, 70, 255); assert.strictEqual(recolor(same, R.ALTS[0]), 0, 'alt 0 changes nothing');
  // a character's own skin range: Rafa's rust shirt is recoloured, his skin is not
  const shirt = px(110, 45, 25, 255), face = px(200, 140, 100, 255);
  recolor(shirt, inverse, R.CHARS.rafa.skin); recolor(face, inverse, R.CHARS.rafa.skin);
  assert.notDeepStrictEqual([...shirt], [110, 45, 25, 255]); assert.deepStrictEqual([...face], [200, 140, 100, 255]);
  assert.match(shade('#41E0BC', inverse), /^#[0-9a-f]{6}$/);
});

test('every alt has a name and numbers in range', () => {
  assert.strictEqual(R.ALTS.length, 6);
  for (const a of R.ALTS) assert.ok(a.name && Number.isFinite(a.shift) && a.sat >= 0 && a.light >= -1 && a.light <= 1);
});
