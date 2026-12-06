// node --test tests/   (the pseudocode interpreter of Nico's Learn track, js/core/pseudo.js)
const test = require('node:test');
const assert = require('node:assert');
const P = require('../js/core/pseudo.js');
const out = (src, inputs) => { const r = P.run(src, { inputs }); assert.ok(r.ok, r.error && `line ${r.error.line}: ${r.error.message}`); return r.output; };
const err = (src, inputs, o) => { const r = P.run(src, Object.assign({ inputs }, o)); assert.ok(!r.ok, 'should fail'); return r.error; };

test('SAY, SET, CONSTANT and ASK', () => {
  assert.deepStrictEqual(out('SAY "Hi"\nsay \'there\''), ['Hi', 'there']);
  assert.deepStrictEqual(out('SET score TO 2\nSET score TO score + 1\nSAY score'), ['3']);
  assert.deepStrictEqual(out('CONSTANT LIVES TO 3\nSAY LIVES'), ['3']);
  assert.deepStrictEqual(out('ASK name\nASK age\nSAY name + " " + (age + 1)', ['Nico', '11']), ['Nico 12']);
  assert.deepStrictEqual(out('# a comment\n// another\n\nSAY 1'), ['1']);
});

test('arithmetic, text joining and comparisons', () => {
  assert.deepStrictEqual(out('SAY 1 + 2 * 3\nSAY (1 + 2) * 3\nSAY 7 / 2\nSAY 7 MOD 3\nSAY -2 + 5\nSAY 0.1 + 0.2'), ['7', '9', '3.5', '1', '3', '0.3']);
  assert.deepStrictEqual(out('SAY "level " + 3\nSAY 3 > 2\nSAY 2 = 2 AND NOT (1 <> 1)\nSAY "a" < "b" OR FALSE'), ['level 3', 'TRUE', 'TRUE', 'TRUE']);
});

test('IF and ELSE, REPEAT, WHILE', () => {
  assert.deepStrictEqual(out('SET x TO 2\nIF x > 5 THEN\n  SAY "big"\nELSE\n  SAY "small"\nEND IF'), ['small']);
  assert.deepStrictEqual(out('IF TRUE\n  SAY "yes"\nEND'), ['yes']);
  assert.deepStrictEqual(out('REPEAT 3 TIMES\n  SAY "hop"\nEND'), ['hop', 'hop', 'hop']);
  assert.deepStrictEqual(out('SET n TO 3\nWHILE n > 0 DO\n  SAY n\n  SET n TO n - 1\nEND'), ['3', '2', '1']);
});

test('lists and FOR EACH', () => {
  assert.deepStrictEqual(out('SET bag TO ["a", "b"]\nADD "c" TO bag\nFOR EACH x IN bag\n  SAY x\nEND\nSAY LENGTH(bag)\nSAY bag[1]\nSET bag[2] TO "B"\nSAY bag\nSAY [] = []'), ['a', 'b', 'c', '3', 'a', '[a, B, c]', 'TRUE']);
  assert.deepStrictEqual(out('FOR EACH ch IN "hi"\n  SAY ch\nEND\nSAY LENGTH("hey")'), ['h', 'i', '3']);
});

test('DEFINE, CALL and RETURN', () => {
  assert.deepStrictEqual(out('DEFINE double(n)\n  RETURN n * 2\nEND\nSAY double(4)\nDEFINE hi\n  SAY "hi"\nEND\nCALL hi\nCALL hi()'), ['8', 'hi', 'hi']);
  assert.deepStrictEqual(out('SET score TO 0\nDEFINE win\n  SET score TO score + 1\nEND\nCALL win\nCALL win\nSAY score'), ['2'], 'a function changes a global it did not make itself');
  assert.deepStrictEqual(out('DEFINE f(n)\n  IF n < 2 THEN\n    RETURN 1\n  END\n  RETURN n * f(n - 1)\nEND\nSAY f(5)'), ['120']);
  assert.deepStrictEqual(out('DEFINE nothing\nEND\nSAY nothing()'), ['nothing']);
});

test('the step limit stops endless loops and deep recursion', () => {
  const e = err('WHILE TRUE\nEND');
  assert.strictEqual(e.line, 1); assert.match(e.message, /more than 5000 steps/);
  assert.match(err('REPEAT 100 TIMES\n  SAY 1\nEND', [], { maxSteps: 50 }).message, /more than 50 steps/);
  assert.match(err('DEFINE f(n)\n  RETURN f(n)\nEND\nSAY f(1)').message, /too many times/);
  assert.match(err('SET s TO "ab"\nREPEAT 20 TIMES\n  SET s TO s + s\nEND').message, /longer than/);
});

test('ASK takes only the answers the lesson gives', () => {
  assert.match(err('ASK a\nASK b', ['x']).message, /no more answers/);
  assert.deepStrictEqual(out('ASK a\nSAY a + 1', ['-2.5']), ['-1.5']);
});

test('errors say what went wrong and on which line', () => {
  const cases = [
    ['SAY 1\nprint "x"', 2, /Did you mean SAY/],
    ['SAY score', 1, /SET it before/],
    ['CONSTANT A TO 1\nSET A TO 2', 2, /CONSTANT, so it cannot change/],
    ['SAY 1\nIF 1 > 0\n  SAY 2', 2, /needs an END/],
    ['END', 1, /no IF, REPEAT/],
    ['SAY "oops', 1, /never ends/],
    ['SAY 1 / 0', 1, /divide by zero/],
    ['IF 3 THEN\nEND', 1, /yes-or-no/],
    ['SET l TO [1]\nSAY l[2]', 2, /no item 2/],
    ['SET TO TO 1', 1, /special words/],
    ['REPEAT 2 TIMES\nELSE\nEND', 2, /only belongs to an IF/],
    ['CALL nope', 1, /no DEFINE called nope/],
    ['DEFINE f(a)\nEND\nCALL f(1, 2)', 3, /needs 1 value/],
    ['RETURN 1', 1, /only works inside a DEFINE/],
    ['SAY "a" - 1', 1, /needs numbers/],
    ['IF TRUE\n  DEFINE f\n  END\nEND', 2, /left edge/],
  ];
  for (const [src, line, re] of cases) { const e = err(src); assert.strictEqual(e.line, line, src); assert.match(e.message, re, src); }
});

test('a program sees nothing outside its own variables', () => {
  for (const name of ['globalThis', 'window', 'process', 'constructor', '__proto__', 'require']) assert.match(err(`SAY ${name}`).message, /don't know what/);
  assert.match(err('SAY LENGTH.constructor').message, /symbol/);
  assert.match(err('CALL eval("1")').message, /no DEFINE called eval/);
});
