// node --test tests/   (rules from the design draft, pages 2, 3 and 5)
const test = require('node:test');
const assert = require('node:assert');
global.window = global;
for (const l of ['python', 'javascript', 'java', 'go', 'c', 'rust', 'asm', 'prompt']) require(`../js/core/packs/${l}.js`);
const E = require('../js/core/engine.js');

const tiny = (lang, indent = 4) => ({
  lang, indent, functions: ['flood', 'jitter', 'jobs', 'gc'].map((effect) => ({
    id: `${lang}-${effect}`, title: effect, effect, purpose: '', sample: '',
    lines: ['def f():', ' '.repeat(indent) + 'x'],
  })),
});
const packs = () => ({ python: tiny('python'), javascript: tiny('javascript', 2), c: tiny('c'), java: tiny('java'), go: tiny('go'), rust: tiny('rust'), asm: tiny('asm'), prompt: tiny('prompt', 2) });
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

test('completion clears 12 then flood adds 12 (Java 11, C 16)', () => {
  let m = match('c', 'c', ['flood']); typeFn(m, 0);
  assert.strictEqual(m.sides[0].load, 8); assert.strictEqual(m.sides[1].load, 36);
  m = match('java', 'c', ['flood']); typeFn(m, 0);
  assert.strictEqual(m.sides[0].load, 3); assert.strictEqual(m.sides[1].load, 31);
  m = match('python', 'c', ['flood']); typeFn(m, 0);
  assert.strictEqual(m.sides[0].load, 7, 'clean python clears 13');
});

test('garbage collection clears 10 extra; go every third clean clears 7 more', () => {
  const m = match('go', 'c', ['gc']); const a = m.sides[0];
  a.load = 90; typeFn(m, 0); assert.strictEqual(a.load, 70);
  typeFn(m, 0); assert.strictEqual(a.load, 50);
  typeFn(m, 0); assert.strictEqual(a.load, 23);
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

test('rust shield takes 5 off the next hostile increment', () => {
  const m = match('c', 'rust', ['flood']); const b = m.sides[1];
  typeFn(m, 1); assert.strictEqual(b.load, 9); assert.ok(b.shield);
  typeFn(m, 0); assert.strictEqual(b.load, 20, 'C flood 16 - 5');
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

test('clean functions in a row chain: +3 per link up to +15, an error breaks it', () => {
  const m = match('c', 'c', ['gc']); const a = m.sides[0];
  a.load = 90; typeFn(m, 0); assert.strictEqual(a.load, 68, 'first clean gc: 12 + 10, no chain');
  const combo = () => m.events.filter((e) => e.type === 'combo').pop();
  a.load = 90; typeFn(m, 0); assert.strictEqual(combo().bonus, 3); assert.strictEqual(a.load, 68); assert.strictEqual(m.sides[1].load, 23, 'the chain hits the rival');
  for (let k = 0; k < 6; k++) typeFn(m, 0);
  assert.strictEqual(combo().n, 8); assert.strictEqual(combo().bonus, 15, 'capped');
  E.key(m, 0, '#'); assert.strictEqual(a.cleanStreak, 0);
  const f = match('c', 'c', ['flood']); typeFn(f, 0); typeFn(f, 0);
  assert.strictEqual(f.sides[1].load, 20 + 16 + 16 + 3, 'the 2nd clean flood carries the chain');
});

test('round timer: the lower load wins at time, within 0.5 is a draw, crashes come first', () => {
  const timed = (la, lb) => {
    const p = packs();
    const a = E.makeSide({ char: 'mina', langs: ['c'], packs: p, seed: 1 }), b = E.makeSide({ char: 'rafa', langs: ['c'], packs: p, seed: 2 });
    const m = E.makeMatch({ mode: 'versus', sides: [a, b], rate: 0, timeMs: 1000 });
    E.tick(m, E.RULES.countdownMs); assert.strictEqual(m.left, 1000, 'the countdown does not eat the clock');
    a.load = la; b.load = lb; return m;
  };
  let m = timed(40, 30); E.tick(m, 999); assert.strictEqual(m.result, null);
  E.tick(m, 1); assert.deepStrictEqual(m.result, { winner: 1, reason: 'time' });
  m = timed(30, 40); E.tick(m, 1000); assert.deepStrictEqual(m.result, { winner: 0, reason: 'time' });
  m = timed(30, 30.4); E.tick(m, 1000); assert.deepStrictEqual(m.result, { winner: null, reason: 'time' });
  m = timed(30, 99.95); m.rate = 3; E.tick(m, 1000); assert.strictEqual(m.result.reason, 'crash');
  const p = packs(), s = E.makeSide({ char: 'mina', langs: ['c'], packs: p, seed: 1 });
  m = E.makeMatch({ mode: 'assignment', sides: [s], rate: 0, timeMs: 1000, assign: { quota: 9, timeMs: null } });
  assert.strictEqual(m.left, null, 'assignments keep their own clock');
});

test('overdrive: keys, clean functions, chain links (capped) and hits fill it; full stops it', () => {
  const R = E.RULES, m = match('c', 'c', ['gc']); const [a, b] = m.sides;
  typeFn(m, 0); // 11 keys gain (the last Enter completes instead) and a clean function, no chain yet
  assert.ok(Math.abs(a.od - (11 * R.odKey + R.odClean)) < 1e-9, String(a.od));
  let before = a.od; typeFn(m, 0);
  assert.ok(Math.abs(a.od - before - (11 * R.odKey + R.odClean + Math.min(R.odLink * 2, R.odLinkCap))) < 1e-9, 'link 2 adds 8');
  a.cleanStreak = 9; before = a.od; typeFn(m, 0);
  assert.ok(Math.abs(a.od - before - (11 * R.odKey + R.odClean + R.odLinkCap)) < 1e-9, 'a long chain is capped');
  b.od = 0; E.key(m, 0, 'z'); assert.strictEqual(b.od, 0, 'a wrong key gives nothing');
  const f = match('c', 'c', ['flood']); f.sides[1].od = 0; typeFn(f, 0); assert.strictEqual(f.sides[1].od, R.odHit, 'a hit taken adds 3');
  a.od = 99.8; E.key(m, 0, E.expected(a)); assert.strictEqual(a.od, R.odMax);
  assert.strictEqual(m.events.filter((e) => e.type === 'overdrive').length, 1);
  E.key(m, 0, E.expected(a)); assert.strictEqual(m.events.filter((e) => e.type === 'overdrive').length, 1, 'said once');
  const p = packs(), s = E.makeSide({ char: 'mina', langs: ['c'], packs: p, seed: 1 });
  const as = E.makeMatch({ mode: 'assignment', sides: [s], rate: 0, assign: { quota: 9, timeMs: null } });
  E.tick(as, E.RULES.countdownMs); typeFn(as, 0); assert.strictEqual(s.od, 0, 'no bar in assignments');
});

test('special: only when full; 30 to the rival, 15 off yourself, clears your jitter and jobs', () => {
  const m = match('c', 'c', ['flood']); const [a, b] = m.sides;
  a.od = 99; assert.strictEqual(E.special(m, 0), false); assert.strictEqual(b.load, 20);
  a.od = 100; a.load = 50; b.load = 30;
  a.timed = { jitter: { until: m.t + 5000, start: m.t, next: m.t + 1000 } };
  assert.strictEqual(E.special(m, 0), true);
  assert.strictEqual(b.load, 60); assert.strictEqual(a.load, 35); assert.strictEqual(a.od, 0); assert.deepStrictEqual(a.timed, {});
  const ev = m.events.find((e) => e.type === 'special');
  assert.deepStrictEqual([ev.side, ev.name, ev.amount], [0, 'SPECIAL', 30]);
  assert.strictEqual(E.special(m, 0), false, 'the bar is empty again');
  const r = match('c', 'rust', ['flood']); r.sides[1].shield = true; r.sides[0].od = 100;
  E.special(r, 0); assert.strictEqual(r.sides[1].load, 20 + 30 - 5, 'a Rust shield blunts it'); assert.strictEqual(r.sides[1].shield, false);
});

test('an AI fires its special a short while after the bar fills', () => {
  const p = packs();
  const a = E.makeSide({ char: 'mina', langs: ['c'], packs: p, seed: 1 });
  const b = E.makeSide({ char: 'vale', langs: ['c'], packs: p, seed: 2, special: 'BLUE SCREEN OF DOOM', ai: { cps: 0.001, err: 0, rhythm: 'steady' } });
  const m = E.makeMatch({ mode: 'versus', sides: [a, b], rate: 0 });
  E.tick(m, E.RULES.countdownMs);
  b.od = 99.9; E.key(m, 1, E.expected(b));
  assert.ok(b.ai.superAt >= m.t + E.RULES.superDelay[0] && b.ai.superAt <= m.t + E.RULES.superDelay[1]);
  E.tick(m, E.RULES.superDelay[0] - 50); assert.strictEqual(b.od, 100, 'waits first');
  E.tick(m, E.RULES.superDelay[1]);
  const ev = m.events.find((e) => e.type === 'special');
  assert.ok(ev && ev.side === 1 && ev.name === 'BLUE SCREEN OF DOOM'); assert.strictEqual(b.od, 0); assert.strictEqual(a.load, 50);
});

test('asm: clears 19, floods for 18, a clean function adds 10 more Overdrive, a hardcore wrong key costs 4', () => {
  const R = E.RULES, m = match('asm', 'c', ['flood'], { hardcore: true }); const [a, b] = m.sides;
  a.load = 50; typeFn(m, 0);
  assert.strictEqual(a.load, 31); assert.strictEqual(b.load, 38);
  assert.ok(Math.abs(a.od - (11 * R.odKey + R.odClean + 10)) < 1e-9, String(a.od));
  E.key(m, 0, 'z'); assert.strictEqual(a.load, 35);
  const off = match('asm', 'c', ['flood'], { perks: false }); off.sides[0].load = 50; typeFn(off, 0);
  assert.strictEqual(off.sides[0].load, 38, 'without perks asm is plain');
});

test('prompt: clears 10 and floods for 9, with no bonus; a hardcore wrong key costs 1', () => {
  const m = match('prompt', 'c', ['flood'], { hardcore: true }); const [a, b] = m.sides;
  a.load = 50; typeFn(m, 0);
  assert.strictEqual(a.load, 40); assert.strictEqual(b.load, 29);
  E.key(m, 0, 'z'); assert.strictEqual(a.load, 41);
});

test('ease scales AI typing speed per language, and never a human', () => {
  assert.deepStrictEqual(['prompt', 'asm', 'c', 'java', 'python', 'javascript', 'go', 'rust'].map((l) => E.LANG[l].ease), [1.6, .7, .9, 1, 1, .95, 1, .9]);
  const keysIn = (lang) => {
    const p = packs();
    const s = E.makeSide({ char: 'mina', langs: [lang], packs: p, seed: 4, ai: { cps: 3, err: 0, rhythm: 'steady' } });
    const m = E.makeMatch({ mode: 'assignment', sides: [s], rate: 0, assign: { quota: 999, timeMs: null } });
    E.tick(m, E.RULES.countdownMs); for (let i = 0; i < 400; i++) E.tick(m, 50);
    return s.stats.keys;
  };
  const py = keysIn('python'), pr = keysIn('prompt'), asm = keysIn('asm');
  assert.ok(pr / py > 1.45 && pr / py < 1.75, `prompt ${pr} vs python ${py}`);
  assert.ok(asm / py > .62 && asm / py < .78, `asm ${asm} vs python ${py}`);
  const h = match('prompt', 'c', ['flood']); typeFn(h, 0); assert.strictEqual(h.sides[0].stats.functions, 1, 'a human finishes at their own pace');
});

test('phase: past its threshold a side switches language at the next function and says so once', () => {
  const p = packs();
  const a = E.makeSide({ char: 'mina', langs: ['c'], packs: p, seed: 1 });
  const b = E.makeSide({ char: 'halcyon', langs: ['rust', 'python'], packs: p, seed: 2, phase: { at: 70, langs: ['asm'] } });
  const m = E.makeMatch({ mode: 'boss', sides: [a, b], rate: 0 });
  E.tick(m, E.RULES.countdownMs);
  assert.strictEqual(b.fn.lang, 'rust');
  b.load = 69; E.tick(m, 1); typeFn(m, 1); assert.notStrictEqual(b.fn.lang, 'asm', 'not yet at 69');
  b.load = 75; E.tick(m, 1); typeFn(m, 1);
  assert.strictEqual(b.fn.lang, 'asm'); assert.strictEqual(b.next.lang, 'asm'); assert.strictEqual(b.lang, 'asm');
  b.load = 75; typeFn(m, 1); b.load = 10; typeFn(m, 1);
  assert.strictEqual(b.fn.lang, 'asm', 'stays in asm for the rest of the round');
  assert.deepStrictEqual(m.events.filter((e) => e.type === 'phase').map((e) => [e.side, e.langs]), [[1, ['asm']]]);
  const R = require('../js/core/roster.js');
  assert.deepStrictEqual(R.CHARS.halcyon.phase, { at: 70, langs: ['asm'] });
});
