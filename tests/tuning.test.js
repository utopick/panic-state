// node --test tests/tuning.test.js   (js/core/tuning.js: the debug menu's presets, shared with tools/balance.js)
const test = require('node:test');
const assert = require('node:assert');
const E = require('../js/core/engine.js');
const R = require('../js/core/roster.js');
const TN = require('../js/core/tuning.js');
const T = { E, R };

const tuning = { rules: { flood: 14, superDelay: [600, 2000] }, lang: { c: { flood: 15 }, python: { ease: 1.2 } },
  versus: { cps: 3.4 }, skill: { hard: 1.3 }, rhythm: { mina: 'bursts' }, boss: { vale: { cps: 2.6, rhythm: 'uneven' } } };

test('apply, diff and reset round-trip', () => {
  const def = TN.snapshot(T);
  assert.ok('ease' in def.lang.c, 'perks are found by iterating LANG, new ones included');
  assert.deepStrictEqual(TN.validate(tuning, def), []);
  TN.apply(T, tuning);
  assert.strictEqual(E.RULES.flood, 14);
  assert.strictEqual(R.BOSS_AI.vale[0], 2.6);
  assert.strictEqual(R.BOSS_AI.vale[2], 'uneven');
  assert.strictEqual(R.SKILL.hard.m, 1.3);
  assert.strictEqual(R.CHARS.mina.rhythm, 'bursts');
  assert.strictEqual(TN.VS_AI.cps, 3.4);
  assert.deepStrictEqual(TN.diff(TN.snapshot(T), def), tuning);
  TN.reset(T, def);
  assert.deepStrictEqual(TN.snapshot(T), def);
  assert.deepStrictEqual(TN.diff(TN.snapshot(T), def), {});
});

test('the undo of apply restores everything, a new language included', () => {
  const def = TN.snapshot(T);
  const undo = TN.apply(T, { lang: { zz: { clear: 9 } } }, ['rules.flood=20', 'boss.mina.err=.05', 'rhythm.rafa=steady']);
  assert.strictEqual(E.LANG.zz.clear, 9);
  assert.strictEqual(E.RULES.flood, 20);
  undo();
  assert.ok(!('zz' in E.LANG));
  assert.deepStrictEqual(TN.snapshot(T), def);
});

test('validate refuses unknown keys, bad types and values out of range', () => {
  const def = TN.snapshot(T);
  const bad = (j) => TN.validate(j, def).length > 0;
  assert.ok(bad([]));
  assert.ok(bad({ rules: { nope: 1 } }));
  assert.ok(bad({ mystery: { flood: 1 } }));
  assert.ok(bad({ rules: { flood: -1 } }));
  assert.ok(bad({ rules: { flood: 1e6 } }));
  assert.ok(bad({ rules: { flood: '12' } }));
  assert.ok(bad({ rules: { superDelay: [1] } }));
  assert.ok(bad({ rhythm: { mina: 'fast' } }));
  assert.ok(bad({ boss: { nobody: { cps: 2 } } }));
  assert.ok(bad({ lang: { c: { nope: 2 } } }));
  assert.ok(!bad({ lang: { newlang: { clear: 11 } } }), 'a new language may use a known perk');
  assert.ok(!bad({}));
});

test('toSets gives simulator arguments for the same tuning', () => {
  const sets = TN.toSets({ rules: { flood: 14, superDelay: [600, 2000] }, rhythm: { mina: 'bursts' } });
  assert.deepStrictEqual(sets, ["--set 'rules.flood=14'", "--set 'rules.superDelay=[600,2000]'", "--set 'rhythm.mina=bursts'"]);
  const def = TN.snapshot(T);
  const undo = TN.apply(T, null, sets.map((s) => s.slice(7, -1)));
  assert.deepStrictEqual(TN.diff(TN.snapshot(T), def), { rules: { flood: 14, superDelay: [600, 2000] }, rhythm: { mina: 'bursts' } });
  undo();
});

test('the simulator takes the debug menu format, AI values included', () => {
  const B = require('../tools/balance.js');
  const o = { chars: ['vale', 'mina'], profiles: true, runs: 6, rounds: 1, seed: 3 };
  const base = B.run(o), slow = B.run(Object.assign({ override: { boss: { mina: { cps: .8 } } } }, o));
  assert.ok(slow.matrix[0][1] > base.matrix[0][1], `Vale beats a slowed Mina more often (${slow.matrix[0][1]} > ${base.matrix[0][1]})`);
  assert.strictEqual(R.BOSS_AI.mina[0], 2.85);
  const fast = B.run({ langs: ['c', 'python'], runs: 6, rounds: 1, seed: 3, override: { versus: { cps: 6 } } });
  assert.strictEqual(fast.options.skill.cps, 6, 'the equal typist follows versus.cps');
  assert.strictEqual(TN.VS_AI.cps, 2.6);
});
