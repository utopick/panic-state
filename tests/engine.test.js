// node --test tests/   (rules from the design draft, pages 2, 3 and 5)
const test = require('node:test');
const assert = require('node:assert');
global.window = global;
for (const l of ['python', 'javascript', 'java', 'go', 'c', 'rust']) require(`../js/core/packs/${l}.js`);
const E = require('../js/core/engine.js');

const tiny = (lang, indent = 4) => ({
  lang, indent, functions: ['flood', 'jitter', 'jobs', 'gc'].map((effect) => ({
    id: `${lang}-${effect}`, title: effect, effect, purpose: '', sample: '',
    lines: ['def f():', ' '.repeat(indent) + 'x'],
  })),
});
const packs = () => ({ python: tiny('python'), javascript: tiny('javascript', 2), c: tiny('c'), java: tiny('java'), go: tiny('go'), rust: tiny('rust') });
function match(langA, langB, effectsA, o = {}) {
  const p = packs();
  const a = E.makeSide({ char: 'mina', langs: [langA], packs: p, effects: effectsA, seed: 1, ...o });
  const b = E.makeSide({ char: 'rafa', langs: [langB], packs: p, effects: ['flood'], seed: 2, hardcore: o.hardcore });
  const m = E.makeMatch({ mode: 'versus', sides: [a, b], rate: 0 });
  E.tick(m, E.RULES.countdownMs);
  return m;
}
const typeFnRaw = (m, i) => { for (const c of 'def f():') E.key(m, i, c); E.key(m, i, 'Enter'); E.key(m, i, 'Tab'); E.key(m, i, 'x'); E.key(m, i, 'Enter'); };

const typeFn = typeFnRaw;

test('every pack is well formed', () => {
  for (const [k, p] of Object.entries(window.PS.PACKS)) {
    const g = E.byEffect(p);
    for (const e of ['flood', 'jitter', 'jobs', 'gc']) assert.ok(g[e].length >= 3, `${k} ${e}`);
    for (const f of p.functions) for (const l of f.lines) {
      assert.ok(!l.includes('\t') && l.length <= 46 && /^[\x20-\x7e]*$/.test(l), `${f.id}: ${l}`);
    }
  }
});

test('a wrong key only breaks the streak, unless hardcore', () => {
  const m = match('python', 'c', ['flood']); const a = m.sides[0];
  a.cleanStreak = 3; E.key(m, 0, 'z');
  assert.strictEqual(a.load, 20); assert.strictEqual(a.cleanStreak, 0); assert.strictEqual(a.fnErr, 1); assert.strictEqual(a.col, 0);
});

test('hardcore: wrong key adds 2, keeps the caret, ignores repeats; C adds 3', () => {
  const m = match('python', 'c', ['flood'], { hardcore: true });
  const [a, b] = m.sides;
  E.key(m, 0, 'z'); assert.strictEqual(a.load, 22); assert.strictEqual(a.col, 0);
  E.key(m, 0, 'z', true); assert.strictEqual(a.load, 22);
  E.key(m, 0, 'd'); assert.strictEqual(a.col, 1);
  E.key(m, 1, 'z'); assert.strictEqual(b.load, 23);
});

test('hardcore python indentation error adds 1 extra; tab consumes one step', () => {
  const m = match('python', 'c', ['flood'], { hardcore: true });
  const a = m.sides[0];
  for (const c of 'def f():') E.key(m, 0, c);
  E.key(m, 0, 'Enter'); E.key(m, 0, 'x'); assert.strictEqual(a.load, 23);
  E.key(m, 0, 'Tab'); assert.strictEqual(a.col, 4);
});

test('completion clears 12 then flood adds 12 (Java 9, C 16)', () => {
  let m = match('c', 'c', ['flood']); typeFn(m, 0);
  assert.strictEqual(m.sides[0].load, 8); assert.strictEqual(m.sides[1].load, 36);
  m = match('java', 'c', ['flood']); typeFn(m, 0);
  assert.strictEqual(m.sides[0].load, 4); assert.strictEqual(m.sides[1].load, 29);
  m = match('python', 'c', ['flood']); typeFn(m, 0);
  assert.strictEqual(m.sides[0].load, 4, 'clean python clears 16');
});

test('garbage collection clears 10 extra; go every third clean clears 7 more', () => {
  const m = match('go', 'c', ['gc']); const a = m.sides[0];
  a.load = 90; typeFn(m, 0); assert.strictEqual(a.load, 69);
  typeFn(m, 0); assert.strictEqual(a.load, 48);
  typeFn(m, 0); assert.strictEqual(a.load, 20);
});

test('timed effects: refresh once, shared cooldown, blocked delivers 4', () => {
  const m = match('c', 'c', ['jobs', 'jobs', 'jobs', 'jitter']); const b = m.sides[1];
  const typeFn = (m, i) => { m.sides[i].cleanStreak = 0; typeFnRaw(m, i); };   // no chain bonus here
  typeFn(m, 0); assert.ok(b.timed.jobs); assert.strictEqual(b.load, 20);
  typeFn(m, 0); assert.strictEqual(b.load, 20, 'first refresh is free');
  typeFn(m, 0); assert.strictEqual(b.load, 24, 'second refresh blocked');
  typeFn(m, 0); assert.strictEqual(b.load, 28, 'jitter blocked while jobs runs');
  E.tick(m, 1000); assert.strictEqual(b.load, 31, 'jobs adds 3 per second');
  E.tick(m, 5000); assert.strictEqual(b.load, 40, 'four seconds, refreshed once');
});

test('rust shield takes 4 off the next hostile increment', () => {
  const m = match('c', 'rust', ['flood']); const b = m.sides[1];
  typeFn(m, 1); assert.strictEqual(b.load, 10); assert.ok(b.shield);
  typeFn(m, 0); assert.strictEqual(b.load, 22, 'C flood 16 - 4');
});

test('double crash draws; single crash wins', () => {
  let m = match('c', 'c', ['flood']); m.sides[0].load = 99.5; m.sides[1].load = 99.5; m.rate = 3;
  E.tick(m, 500); assert.deepStrictEqual(m.result, { winner: null, reason: 'double' });
  m = match('c', 'c', ['flood']); m.sides[1].load = 99.9; m.rate = 3;
  E.tick(m, 100); assert.strictEqual(m.result.winner, 0);
});

test('assignment: completion on the last tick counts; deadline otherwise', () => {
  const p = packs();
  const mk = () => {
    const s = E.makeSide({ char: 'mina', langs: ['python'], packs: p, effects: ['flood'], seed: 3 });
    const m = E.makeMatch({ mode: 'assignment', sides: [s], rate: 0, assign: { quota: 1, timeMs: 1000 } });
    E.tick(m, E.RULES.countdownMs); return m;
  };
  let m = mk(); E.tick(m, 900); typeFn(m, 0); E.tick(m, 200);
  assert.deepStrictEqual(m.result, { winner: 0, reason: 'quota' });
  m = mk(); E.tick(m, 1001); assert.strictEqual(m.result.reason, 'deadline');
});

test('an AI finishes real functions', () => {
  const s = E.makeSide({ char: 'vale', langs: ['python'], packs: window.PS.PACKS, ai: { cps: 8, err: 0.05, rhythm: 'bursts' }, seed: 9 });
  const m = E.makeMatch({ mode: 'assignment', sides: [s], rate: 0, assign: { quota: 3, timeMs: null } });
  for (let i = 0; i < 4000 && !m.result; i++) E.tick(m, 50);
  assert.strictEqual(m.result && m.result.reason, 'quota');
});

test('clean functions in a row chain: +2 per link up to +10, an error breaks it', () => {
  const m = match('c', 'c', ['gc']); const a = m.sides[0];
  a.load = 90; typeFn(m, 0); assert.strictEqual(a.load, 68, 'first clean gc: 12 + 10, no chain');
  const combo = () => m.events.filter((e) => e.type === 'combo').pop();
  a.load = 90; typeFn(m, 0); assert.strictEqual(combo().bonus, 2); assert.strictEqual(a.load, 68); assert.strictEqual(m.sides[1].load, 22, 'the chain hits the rival');
  for (let k = 0; k < 6; k++) typeFn(m, 0);
  assert.strictEqual(combo().n, 8); assert.strictEqual(combo().bonus, 10, 'capped');
  E.key(m, 0, '#'); assert.strictEqual(a.cleanStreak, 0);
  const f = match('c', 'c', ['flood']); typeFn(f, 0); typeFn(f, 0);
  assert.strictEqual(f.sides[1].load, 20 + 16 + 16 + 2, 'the 2nd clean flood carries the chain');
});
