// node --test tests/   (hidden characters: js/core/unlocks.js, each rule, partial progress, empty tracks and resets)
const test = require('node:test');
const assert = require('node:assert');
const U = require('../js/core/unlocks.js');

// small made-up tracks in the shape of js/core/learn/*.js
const stage = (id, n) => ({ id, lessons: Array.from({ length: n }, (_, i) => ({ id: `${id}-${i}` })) });
const track = (id, sizes) => ({ id, stages: sizes.map((n, i) => stage('s' + i, n)) });
const LANGS = ['python', 'javascript', 'java', 'go', 'c', 'rust', 'asm'];
const all = () => Object.fromEntries(LANGS.map((id) => [id, track(id, [2, 1, 1, 1])]).concat([['shopkeeper', track('shopkeeper', [2, 1])], ['nico', track('nico', [1, 1])]]));
const L0 = () => ({ done: {}, skip: {} });
const finish = (L, t, upTo = t.stages.length) => { t.stages.slice(0, upTo).forEach((s) => s.lessons.forEach((l) => (L.done[t.id + '/' + l.id] = 1))); return L; };
const none = { halcyon: false, nico: false, shopkeeper: false, minaAcademy: false };

test('nothing is open on a new save', () => {
  assert.deepStrictEqual(U.unlocked({ done: {} }, L0(), all()), none);
  assert.deepStrictEqual(U.unlocked(undefined, undefined, undefined), none);
});

test('HALCYON opens when the Rogue AI boss is beaten, and locks again when the campaign is reset', () => {
  const P = { done: { rogue: 9 } };
  assert.strictEqual(U.unlocked(P, L0(), all()).halcyon, false);
  P.done.rogue = 10;
  assert.strictEqual(U.unlocked(P, L0(), all()).halcyon, true);
  P.done = {};
  assert.strictEqual(U.unlocked(P, L0(), all()).halcyon, false);
});

test('Nico opens with any whole language track, not with his own or the prompt track', () => {
  const T = all();
  assert.strictEqual(U.unlocked({}, finish(L0(), T.nico), T).nico, false);
  assert.strictEqual(U.unlocked({}, finish(L0(), T.shopkeeper), T).nico, false);
  assert.strictEqual(U.unlocked({}, finish(L0(), T.go, 3), T).nico, false, 'three of four stages');
  assert.strictEqual(U.unlocked({}, finish(L0(), T.go), T).nico, true);
  const L = finish(L0(), T.python, 3); L.skip['python/s3'] = 1; // the last stage passed by its skip test
  assert.strictEqual(U.unlocked({}, L, T).nico, true);
});

test('a lesson with no star or a missing track never counts', () => {
  const T = all(), L = finish(L0(), T.c); delete L.done['c/s0-1'];
  assert.strictEqual(U.unlocked({}, L, T).nico, false);
  assert.strictEqual(U.unlocked({}, L0(), {}).nico, false);
});

test('a track whose stages have no lessons is not done', () => {
  const T = all(); T.rust = track('rust', [0, 0, 0, 0]);
  assert.strictEqual(U.trackDone(L0(), T.rust), false);
  assert.strictEqual(U.unlocked({}, L0(), T).nico, false);
  assert.strictEqual(U.trackDone(L0(), { stages: [] }), false);
});

test('the Shopkeeper opens with every stage of the prompting track', () => {
  const T = all();
  assert.strictEqual(U.unlocked({}, finish(L0(), T.shopkeeper, 1), T).shopkeeper, false);
  assert.strictEqual(U.unlocked({}, finish(L0(), T.shopkeeper), T).shopkeeper, true);
});

test("Mina's Academy outfit needs Functions in every language track, so a track without lessons keeps it locked", () => {
  const T = all(), L = L0();
  LANGS.slice(0, 6).forEach((id) => finish(L, T[id], 1));
  assert.strictEqual(U.unlocked({}, L, T).minaAcademy, false, 'asm missing');
  L.skip['asm/s0'] = 1;
  assert.strictEqual(U.unlocked({}, L, T).minaAcademy, true, 'asm skipped');
  assert.strictEqual(U.unlocked({}, L, T).nico, false, 'one stage is not a whole track');
  const empty = { ...T }; delete empty.java;
  assert.strictEqual(U.unlocked({}, L, empty).minaAcademy, false, 'a track that does not exist yet');
  empty.java = track('java', [0, 0, 0, 0]);
  assert.strictEqual(U.unlocked({}, L, empty).minaAcademy, false, 'a track with no lessons');
});

test('resetting Learn locks Nico, the Shopkeeper and the Academy outfit but leaves HALCYON', () => {
  const T = all(), P = { done: { rogue: 10 } }, L = L0();
  for (const id of Object.keys(T)) finish(L, T[id]);
  assert.deepStrictEqual(U.unlocked(P, L, T), { halcyon: true, nico: true, shopkeeper: true, minaAcademy: true });
  L.done = {}; L.skip = {};
  assert.deepStrictEqual(U.unlocked(P, L, T), { ...none, halcyon: true });
});

test('open() maps characters and outfits to their rule', () => {
  const u = { ...none, nico: true };
  assert.strictEqual(U.open(u, 'mina'), true);
  assert.strictEqual(U.open(u, 'mina', 'academy'), false);
  assert.strictEqual(U.open(u, 'nico'), true);
  assert.strictEqual(U.open(u, 'halcyon'), false);
  assert.strictEqual(U.open(u, 'shopkeeper'), false);
  assert.strictEqual(U.keyOf('mina', 'academy'), 'minaAcademy');
  for (const k of Object.keys(U.HIDDEN)) assert.ok(U.HIDDEN[k].hint.length > 10, k);
});

test('the real tracks: every rule can be reached from their lessons, except where a language has no lessons yet', () => {
  global.window = global;
  const fs = require('node:fs'), path = require('node:path'), dir = path.join(__dirname, '../js/core/learn');
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.js'))) require(path.join(dir, f));
  const T = window.PS.LEARN.tracks, L = L0();
  for (const id of Object.keys(T)) finish(L, T[id]);
  const u = U.unlocked({ done: { rogue: 10 } }, L, T);
  assert.deepStrictEqual([u.halcyon, u.nico, u.shopkeeper], [true, true, true]);
  assert.strictEqual(u.minaAcademy, LANGS.every((id) => T[id]));
});
