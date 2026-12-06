// node --test tests/   (the JavaScript sandbox's harness, run in a node vm context that stands in for the Worker)
const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const S = require('../js/adapters/run/js-sandbox.js');

// runs one job the way a Worker would and collects what it posts
function sandbox(code, tests, extra = {}) {
  return new Promise((resolve) => {
    const posts = [];
    const g = { fetch() { return 'net'; }, importScripts() {}, XMLHttpRequest: function () {}, indexedDB: {}, navigator: { userAgent: 'x' }, setTimeout, ...extra };
    g.postMessage = (m) => { posts.push(m); if (m.type === 'done') resolve({ posts, done: m, results: posts.filter((p) => p.type === 'test').map((p) => p.result) }); };
    vm.runInContext(S.workerSource({ code, tests }), vm.createContext(g), { timeout: 2000 });
  });
}

test('function tests pass and fail with deep equality', async () => {
  const r = await sandbox('function add(a, b) { return a + b }\nconst pair = (a) => ({ a, list: [a, a] })\nconst bad = () => 1', [
    { name: 'add', call: 'add(2, 3)', want: 5 },
    { name: 'pair', call: 'pair(1)', want: { list: [1, 1], a: 1 } },
    { name: 'bad', call: 'bad()', want: 2 },
    { name: 'throws', call: 'nope()', want: 1 },
  ]);
  assert.deepStrictEqual(r.results.map((t) => t.pass), [true, true, false, false]);
  assert.strictEqual(r.results[2].got, 1);
  assert.match(r.results[3].error, /ReferenceError/);
  assert.strictEqual(r.done.error, undefined);
});

test('async results are awaited, output is captured and capped', async () => {
  let r = await sandbox('async function f() { console.log("hi", {a: 1}); return [1] }', [{ name: 'f', call: 'f()', want: [1] }]);
  assert.ok(r.results[0].pass); assert.strictEqual(r.done.output, 'hi {"a":1}\n');
  r = await sandbox('for (let i = 0; i < 5000; i++) console.log("0123456789")', []);
  assert.ok(r.done.output.length < 10100); assert.match(r.done.output, /output cut/);
});

test('whole programs read stdin and compare printed output', async () => {
  const code = 'const n = Number(readline()); for (let i = 1; i <= n; i++) console.log(i)';
  const r = await sandbox(code, [{ name: 'three', stdin: '3', wantOutput: '1\n2\n3\n' }, { name: 'two', stdin: '2', wantOutput: '1\n' }]);
  assert.deepStrictEqual(r.results.map((t) => t.pass), [true, false]);
  assert.strictEqual(r.results[1].got, '1\n2\n');
});

test('the ways out are gone before the code runs', async () => {
  const probe = ['fetch', 'importScripts', 'XMLHttpRequest', 'indexedDB', 'navigator', 'postMessage', 'eval', 'Function', 'localStorage']
    .map((n) => `typeof globalThis.${n} === 'undefined'`).join(' && ');
  const r = await sandbox(`const gone = () => ${probe}
    const ctor = () => [(function(){}).constructor, (async () => {}).constructor, (function*(){}).constructor].every((c) => c === undefined)
    const timer = () => setTimeout('1 + 1', 0) === undefined
    const frozen = () => { try { Array.prototype.map = null; return false } catch (e) { return true } }`, [
    { name: 'gone', call: 'gone()', want: true }, { name: 'ctor', call: 'ctor()', want: true },
    { name: 'timer', call: 'timer()', want: true }, { name: 'frozen', call: 'frozen()', want: true },
  ]);
  assert.deepStrictEqual(r.results.map((t) => [t.name, t.pass]), [['gone', true], ['ctor', true], ['timer', true], ['frozen', true]]);
});

test('import is refused, and syntax errors come back as an error', async () => {
  let r = await sandbox('import("https://example.com/x.js")', [{ name: 'x', call: '1', want: 1 }]);
  assert.match(r.done.error, /import is not available/); assert.strictEqual(r.results.length, 0);
  r = await sandbox('function (', [{ name: 'x', call: '1', want: 1 }]);
  assert.match(r.done.error, /SyntaxError/);
});
