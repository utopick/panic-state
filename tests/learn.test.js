// node --test tests/   (Learn mode: every track file in js/core/learn/ is valid, and the rules for gaps, prompts and progress)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
global.window = global;
const dir = path.join(__dirname, '../js/core/learn');
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.js'))) require(path.join(dir, f));
const C = require('../js/core/learn/check.js');
const pseudo = require('../js/core/pseudo.js');
const R = require('../js/core/roster.js');
const tracks = window.PS.LEARN.tracks;

test('every track file in js/core/learn is valid (docs/LEARN.md)', () => {
  assert.ok(Object.keys(tracks).length >= 4);
  for (const [id, t] of Object.entries(tracks)) {
    assert.strictEqual(t.id, id);
    assert.deepStrictEqual(C.validate(t, { chars: R.CHARS, pseudo }), [], id);
  }
});

test('every language track uses the roster label and the fixed stage names', () => {
  for (const id of C.LANG_TRACKS) {
    assert.ok(R.LNAME[id], id);
    const t = tracks[id]; if (!t) continue;
    t.stages.forEach((s, i) => assert.strictEqual(s.title, C.STAGES[i]));
    for (const s of t.stages) for (const l of s.lessons) if (l.type === 'free') assert.ok(C.FREE_LANGS.includes(t.lang), `${id} has a free lesson`);
  }
});

test('the validator catches broken lessons', () => {
  const base = () => JSON.parse(JSON.stringify(tracks.python));
  const bad = (edit, re) => { const t = base(); edit(t); const p = C.validate(t, { chars: R.CHARS, pseudo }); assert.ok(p.some((x) => re.test(x)), `${re}: ${p}`); };
  bad((t) => { t.stages[0].lessons[1].answers = []; }, /answers must be one list/);
  bad((t) => { t.stages[0].lessons[0].code[1] = '  return x'; }, /indented by 2/);
  bad((t) => { t.stages[0].lessons[2].answer = 9; }, /answer must be the index/);
  bad((t) => { t.stages[0].lessons[3].id = t.stages[0].lessons[0].id; }, /used twice/);
  bad((t) => { t.stages[0].title = 'Loops'; }, /must be called "Functions"/);
  bad((t) => { delete t.stages[0].skip; }, /needs a skip test/);
  bad((t) => { t.host = 'nobody'; }, /not a character/);
  const java = Object.assign(base(), { id: 'java', lang: 'java' });
  assert.ok(C.validate(java).some((x) => /free lessons are only for/.test(x)), 'java never gets free lessons');
  const n = JSON.parse(JSON.stringify(tracks.nico));
  n.stages[0].lessons[0].output = ['Hello'];
  assert.ok(C.validate(n, { pseudo }).some((x) => /not the output given/.test(x)), 'pseudo output is checked');
  const s = JSON.parse(JSON.stringify(tracks.shopkeeper));
  s.stages[0].lessons[0].example = 'hello';
  assert.ok(C.validate(s).some((x) => /does not pass its own rubric/.test(x)), 'prompt examples must pass');
});

test('gap answers are compared with the whitespace normalised', () => {
  const l = { code: ['x = [___] + [___]'], answers: [['a b'], ['1']] };
  assert.deepStrictEqual(C.checkGaps(l, ['  a   b ', '2']), [true, false]);
  assert.deepStrictEqual(C.fill(l.code, ['a', 'b']), ['x = a + b']);
  assert.strictEqual(C.gapCount(['[___] [___]', '[___]']), 3);
});

test('a prompt rubric names what is missing', () => {
  const l = tracks.shopkeeper.stages[0].lessons[0];
  const r = C.rubric(l, 'Write a function that adds up the prices in the cart.');
  assert.strictEqual(r.ok, false);
  assert.deepStrictEqual(r.items.filter((i) => !i.ok).map((i) => i.label), ['Names the language']);
  assert.ok(C.rubric(l, l.example).ok);
  assert.ok(C.rubric(l, 'Write python sum').short);
  const sec = tracks.shopkeeper.stages[2].lessons.find((x) => x.id === 's-secrets');
  const leak = C.rubric(sec, 'My code fails to connect with error 401, my key is sk_live_51Hx9QeAbCdEfGh2026, how do I fix it?');
  assert.strictEqual(leak.ok, false); assert.strictEqual(leak.forbidden.length, 1);
});

test('free lessons can require words', () => {
  const l = { need: ['WHILE'] };
  assert.deepStrictEqual(C.needs(l, 'SAY 1'), ['WHILE']);
  assert.deepStrictEqual(C.needs(l, 'while x > 0'), []);
});

test('lessons open in order, and a passed skip test opens the next stage', () => {
  const t = { id: 't', stages: [{ id: 'a', lessons: [{ id: 'a1' }, { id: 'a2' }] }, { id: 'b', lessons: [{ id: 'b1' }] }] };
  const L = { done: {}, skip: {} };
  assert.ok(C.lessonOpen(L, t, 0, 0)); assert.ok(!C.lessonOpen(L, t, 0, 1)); assert.ok(!C.stageOpen(L, t, 1));
  assert.deepStrictEqual(C.nextLesson(L, t), { si: 0, li: 0 });
  L.done['t/a1'] = 1;
  assert.ok(C.lessonOpen(L, t, 0, 1)); assert.deepStrictEqual(C.nextLesson(L, t), { si: 0, li: 1 });
  const S = { done: {}, skip: { 't/a': 1 } };
  assert.ok(C.lessonOpen(S, t, 0, 1) && C.stageOpen(S, t, 1) && C.lessonOpen(S, t, 1, 0));
  L.done['t/a2'] = 2; L.done['t/b1'] = 3;
  assert.strictEqual(C.nextLesson(L, t), null);
  assert.deepStrictEqual([C.earn(true, false), C.earn(false, false), C.earn(false, true)], [3, 2, 1]);
});
