// node --test tests/balance.test.js   (the headless balance simulator in tools/balance.js)
const test = require('node:test');
const assert = require('node:assert');
const B = require('../tools/balance.js');

const small = (extra) => B.run(Object.assign({ langs: ['c', 'python'], runs: 6, rounds: 1, seed: 7 }, extra));

test('a small run completes and fills the matrix', () => {
  const r = small();
  assert.strictEqual(r.matches, 6);
  assert.deepStrictEqual(r.ids, ['c', 'python']);
  assert.strictEqual(r.matrix[0][0], null);
  assert.ok(r.matrix[0][1] + r.matrix[1][0] <= 100);
  assert.ok(r.per.every((p) => p.functions > 0 && p.roundS > 0));
});

test('the same seed gives the same result', () => {
  const strip = (r) => JSON.stringify({ m: r.matrix, p: r.per });
  assert.strictEqual(strip(small()), strip(small()));
});

test('overrides change the outcome and are undone afterwards', () => {
  const flood = B.E.RULES.flood, cFlood = B.E.LANG.c.flood;
  const base = small({ runs: 20 }), boosted = small({ runs: 20, set: ['lang.c.flood=60'] });
  assert.notDeepStrictEqual(boosted.matrix, base.matrix);
  assert.ok(boosted.matrix[0][1] > base.matrix[0][1]);
  const viaJson = small({ runs: 20, override: { lang: { c: { flood: 60 } } } });
  assert.deepStrictEqual(viaJson.matrix, boosted.matrix);
  assert.strictEqual(B.E.RULES.flood, flood);
  assert.strictEqual(B.E.LANG.c.flood, cFlood);
});

test('command line options parse', () => {
  const o = B.parseArgs(['--runs', '5', '--langs', 'c,go', '--skill', '4,.02', '--set', 'rules.flood=14', '--hardcore', '--timer', 'off']);
  assert.deepStrictEqual([o.runs, o.langs, o.cps, o.err, o.set, o.hardcore, o.timer], [5, ['c', 'go'], 4, .02, ['rules.flood=14'], true, 'off']);
  assert.strictEqual(B.parseArgs(['--profiles']).chars, true);
  const t = B.parseArgs(['--tiers', '0,1/0,1,2', '--rate', '1.2']);
  assert.deepStrictEqual([t.tiers, t.rate], [[[0, 1], [0, 1, 2]], 1.2]);
  const undo = B.applyOverrides(null, ['rules.odKey=.4']); // a number typed without the leading 0 is not JSON
  assert.strictEqual(B.E.RULES.odKey, .4); undo();
});

test('a language ease override speeds up its typist and is undone', () => {
  const base = small({ runs: 20 }), fast = small({ runs: 20, set: ['lang.c.ease=2'] });
  assert.ok(fast.matrix[0][1] > base.matrix[0][1], `${fast.matrix[0][1]} > ${base.matrix[0][1]}`);
  assert.strictEqual(B.E.LANG.c.ease, .9);
});

test('--human plays a human profile against the rival at a skill, and --campaign plays the chapters', () => {
  const o = B.parseArgs(['--human', '2.6,.05', '--rival', 'hard', '--langs', 'c,python', '--runs', '4', '--seed', '3']);
  assert.deepStrictEqual([o.human, o.rival], [{ cps: 2.6, err: .05, rhythm: 'steady' }, 'hard']);
  assert.throws(() => B.parseArgs(['--campaign']), /--human/);
  const r = B.run(o);
  assert.strictEqual(r.matches, 8, 'runs per human language');
  assert.deepStrictEqual(r.rival, Object.assign({}, r.rival, B.rivalAI('hard')), 'the rival is the game\'s versus AI at that skill');
  assert.ok(r.human.functions > 0 && r.human.roundS > 0 && r.winRate >= 0 && r.winRate <= 100);
  const slow = B.run(Object.assign({}, o, { human: { cps: 1, err: .1, rhythm: 'steady' } })), fast = B.run(Object.assign({}, o, { human: { cps: 6, err: .01, rhythm: 'steady' } }));
  assert.ok(fast.winRate > slow.winRate, `a faster human wins more (${fast.winRate} > ${slow.winRate})`);
  assert.throws(() => B.run(Object.assign({}, o, { rival: 'nope' })), /unknown rival/);
  const c = B.run({ human: { cps: 3, err: .03, rhythm: 'steady' }, campaign: true, runs: 1, seed: 2 });
  assert.strictEqual(c.campaign.length, B.R.CHAPTERS.length);
  assert.ok(c.campaign.every((ch) => ch.levels.length === 9 && ch.boss.id === B.R.CHAPTERS.find((x) => x.id === ch.chapter).boss));
});
