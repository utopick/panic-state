/* Panic State Learn mode rules: the fixed lists (lesson types, the language tracks and their four stages), the
   checks for gap and prompt lessons, which lessons and stages are open, the stars, and validate(), which checks a track
   file against the format in docs/LEARN.md. Pure, so node loads it for the tests (module.exports or PS.LEARN.check). */
(function (root) {
  'use strict';
  const TYPES = ['type', 'gap', 'quiz', 'free', 'prompt'];
  const LANG_TRACKS = ['python', 'javascript', 'java', 'go', 'c', 'rust', 'asm'];
  const ORDER = ['nico', 'shopkeeper'].concat(LANG_TRACKS); // the order of the tracks on the Learn screen
  const FREE_LANGS = ['pseudo', 'javascript', 'python', 'asm']; // only these may have free lessons (pseudo runs in js/core/pseudo.js)
  const STAGES = ['Functions', 'A small program', 'A game', 'Something bigger'];
  const GAP = '[___]';
  const MAX_LINE = 60;

  const norm = (s) => String(s).trim().replace(/\s+/g, ' ');
  const lines = (x) => (Array.isArray(x) ? x : String(x == null ? '' : x).split('\n'));
  const gapCount = (code) => lines(code).join('\n').split(GAP).length - 1;
  // checkGaps(lesson, values) -> one true/false per blank, comparing whitespace-normalised text with the accepted answers
  const checkGaps = (lesson, values) => lesson.answers.map((ok, i) => ok.some((a) => norm(a) === norm(values[i] || '')));
  // fill(code, values) -> the lines with every blank replaced in order
  function fill(code, values) { let i = 0; return lines(code).map((l) => l.split(GAP).reduce((a, b) => a + (values[i++] ?? '') + b)); }
  const words = (t) => (String(t).trim() ? String(t).trim().split(/\s+/).length : 0);
  const re = (src) => new RegExp(src, 'i');
  // needs(lesson, code) -> the words of lesson.need that the code does not use yet (a free lesson about WHILE needs WHILE)
  const needs = (l, code) => (l.need || []).filter((w) => !re('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(code));

  /* rubric(lesson, text) -> {ok, words, short, long, items: [{label, ok, tip}], forbidden: [tip]}. A rubric item passes when
     any of its patterns matches; the prompt passes when every item passes, its word count is inside min..max and no
     forbid pattern matches. */
  function rubric(lesson, text) {
    const n = words(text), min = lesson.min || 0, max = lesson.max || 1e9;
    const items = lesson.rubric.map((r) => ({ label: r.label, tip: r.tip, ok: r.any.some((p) => re(p).test(text)) }));
    const forbidden = (lesson.forbid || []).filter((f) => f.any.some((p) => re(p).test(text))).map((f) => f.tip);
    const short = n < min, long = n > max;
    return { ok: items.every((i) => i.ok) && !short && !long && !forbidden.length, words: n, short, long, items, forbidden };
  }

  /* ---------- progress: L is the saved learn data {done: {'track/lesson': stars}, skip: {'track/stage': 1}} ---------- */
  const key = (track, lesson) => track.id + '/' + lesson.id;
  const stars = (L, track, lesson) => (L.done[key(track, lesson)] | 0);
  const skipped = (L, track, stage) => !!L.skip[track.id + '/' + stage.id];
  const stageDone = (L, track, si) => skipped(L, track, track.stages[si]) || track.stages[si].lessons.every((l) => stars(L, track, l) > 0);
  const stageOpen = (L, track, si) => si === 0 || stageDone(L, track, si - 1);
  const lessonOpen = (L, track, si, li) => stageOpen(L, track, si) && (li === 0 || skipped(L, track, track.stages[si]) || stars(L, track, track.stages[si].lessons[li - 1]) > 0);
  // the first open lesson not done yet, or null when the whole track is done
  function nextLesson(L, track) {
    for (let si = 0; si < track.stages.length; si++) for (let li = 0; li < track.stages[si].lessons.length; li++)
      if (lessonOpen(L, track, si, li) && !stars(L, track, track.stages[si].lessons[li])) return { si, li };
    return null;
  }
  // 1 star for finishing, 1 more for getting it right the first time (for typing: no wrong key), 1 more without a hint
  const earn = (firstTry, hinted) => 1 + (firstTry ? 1 : 0) + (hinted ? 0 : 1);

  /* ---------- validate(track, {chars, pseudo}) -> a list of problems (empty when the file is fine) ---------- */
  function validate(t, ctx = {}) {
    const bad = [], str = (v) => typeof v === 'string' && v.trim().length > 0, strs = (v) => Array.isArray(v) && v.length > 0 && v.every((s) => typeof s === 'string');
    const say = (v) => str(v) || strs(v);
    if (!t || typeof t !== 'object') return ['the track is not an object'];
    const where = (s) => `${t.id}: ${s}`;
    if (!ORDER.includes(t.id)) bad.push(where(`id must be one of ${ORDER.join(', ')}`));
    if (!str(t.title) || !str(t.blurb)) bad.push(where('needs a title and a blurb'));
    if (ctx.chars && !ctx.chars[t.host]) bad.push(where(`host "${t.host}" is not a character in the roster`));
    const lang = t.lang, isLang = LANG_TRACKS.includes(t.id);
    if (isLang ? lang !== t.id : !['pseudo', 'prompt'].includes(lang)) bad.push(where('lang must be the track id for a language track, or pseudo or prompt'));
    if (!Number.isInteger(t.indent) || t.indent < 1) bad.push(where('indent must be a whole number of spaces'));
    if (!Array.isArray(t.stages) || !t.stages.length) { bad.push(where('needs at least one stage')); return bad; }
    const ids = new Set();
    const lesson = (l, w, inSkip) => {
      const at = (s) => bad.push(where(`${w} ${l && l.id}: ${s}`));
      if (!l || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(l.id || '')) return at('id must be lowercase letters, digits and dashes');
      if (ids.has(l.id)) at('id is used twice'); ids.add(l.id);
      if (!TYPES.includes(l.type)) return at(`type must be one of ${TYPES.join(', ')}`);
      if (inSkip && !['type', 'gap', 'quiz'].includes(l.type)) at('a skip test only holds type, gap and quiz lessons');
      if (!str(l.title) || !say(l.say)) at('needs a title and say');
      if (l.hint != null && !say(l.hint)) at('hint must be text or a list of texts');
      if (l.task != null && !str(l.task)) at('task must be text');
      if (l.need != null && !strs(l.need)) at('need must be a list of words');
      const code = (c, gaps) => {
        if (!strs(c)) return at('code must be a list of lines');
        c.forEach((x, i) => {
          if (/\t/.test(x)) at(`line ${i + 1} has a tab; use spaces`);
          if (/\s$/.test(x)) at(`line ${i + 1} ends with a space`);
          if (x.length > MAX_LINE) at(`line ${i + 1} is longer than ${MAX_LINE} characters`);
          const lead = x.length - x.trimStart().length; if (lead % t.indent) at(`line ${i + 1} is indented by ${lead}, not a multiple of ${t.indent}`);
          if (!gaps && x.includes(GAP)) at(`line ${i + 1} has a blank, but only gap lessons have blanks`);
        });
      };
      const prog = (c) => { // pseudo code shown to the player must run
        if (lang !== 'pseudo' || !ctx.pseudo) return;
        const r = ctx.pseudo.run(c.join('\n'), { inputs: l.inputs });
        if (!r.ok) at(`the program fails: line ${r.error.line}: ${r.error.message}`);
        if (l.output && r.ok && r.output.join('\n') !== lines(l.output).join('\n')) at(`the program says ${JSON.stringify(r.output)}, not the output given`);
      };
      if (l.inputs != null && !(Array.isArray(l.inputs) && l.inputs.every((s) => typeof s === 'string'))) at('inputs must be a list of texts');
      switch (l.type) {
        case 'type': code(l.code); if (!bad.length) prog(l.code); break;
        case 'gap': {
          code(l.code, true); const n = strs(l.code) ? gapCount(l.code) : 0;
          if (!n) at(`needs at least one blank, written ${GAP}`);
          if (!Array.isArray(l.answers) || l.answers.length !== n || !l.answers.every(strs)) at(`answers must be one list of accepted answers per blank (${n} blanks)`);
          else prog(fill(l.code, l.answers.map((a) => a[0])));
          break;
        }
        case 'quiz':
          if (!str(l.question)) at('needs a question');
          if (!strs(l.choices) || l.choices.length < 2 || l.choices.length > 4) at('needs two to four choices');
          else if (!Number.isInteger(l.answer) || l.answer < 0 || l.answer >= l.choices.length) at('answer must be the index of the right choice, from 0');
          if (l.code != null) code(l.code);
          break;
        case 'free':
          if (!FREE_LANGS.includes(lang)) { at(`free lessons are only for ${FREE_LANGS.join(', ')}`); break; }
          if (!str(l.task)) at('needs a task');
          if (!strs(l.code)) at('code must be the starting lines (use [""] for an empty editor)');
          if (!Array.isArray(l.tests) || !l.tests.length) { at('needs at least one test'); break; }
          if (lang === 'pseudo') {
            l.tests.forEach((x, i) => { if (!x || !strs(x.output) || (x.inputs != null && !Array.isArray(x.inputs))) at(`test ${i + 1} needs output (a list of lines) and optional inputs`); });
            if (!strs(l.solution)) at('needs a solution');
            else if (ctx.pseudo) l.tests.forEach((x, i) => { const r = ctx.pseudo.run(l.solution.join('\n'), { inputs: x.inputs }); if (!r.ok || r.output.join('\n') !== x.output.join('\n')) at(`the solution fails test ${i + 1}`); });
          } else {
            // the Runner's formats (docs/RUNNERS.md): {name, call, want} or {name, stdin, wantOutput}, and for asm {name, regs, mem?, want}
            l.tests.forEach((x, i) => {
              const fine = x && str(x.name) && (lang === 'asm' ? x.want && typeof x.want === 'object' && (x.regs == null || typeof x.regs === 'object')
                : (str(x.call) && 'want' in x) || (typeof x.wantOutput === 'string' && (x.stdin == null || typeof x.stdin === 'string')));
              if (!fine) at(`test ${i + 1} needs name and ${lang === 'asm' ? 'want (registers or mem), with optional regs' : 'call and want, or wantOutput and optional stdin'}`);
            });
            if (!strs(l.solution)) at('needs a solution');
          }
          break;
        case 'prompt': {
          if (lang !== 'prompt') { at('prompt lessons belong to the prompt track'); break; }
          if (!str(l.task)) at('needs a task');
          if (!Array.isArray(l.rubric) || !l.rubric.length) { at('needs a rubric'); break; }
          const pats = (p, what) => { if (!strs(p)) return at(`${what} needs any: a list of patterns`); for (const s of p) { try { re(s); } catch { at(`${what}: bad pattern ${s}`); } } };
          l.rubric.forEach((r, i) => { if (!r || !str(r.label) || !str(r.tip)) at(`rubric item ${i + 1} needs label and tip`); else pats(r.any, `rubric item ${i + 1}`); });
          (l.forbid || []).forEach((f, i) => { if (!f || !str(f.tip)) at(`forbid ${i + 1} needs a tip`); else pats(f.any, `forbid ${i + 1}`); });
          if (!(l.min >= 0 && l.max > l.min)) at('needs min and max word counts');
          if (!str(l.example)) at('needs an example prompt that passes');
          else if (!bad.length && !rubric(l, l.example).ok) at('the example prompt does not pass its own rubric');
          break;
        }
      }
    };
    t.stages.forEach((s, si) => {
      const w = `stage ${si + 1}`;
      if (!s || !/^[a-z0-9-]+$/.test(s.id || '') || !str(s.title)) { bad.push(where(`${w} needs an id and a title`)); return; }
      if (isLang && s.title !== STAGES[si]) bad.push(where(`${w} must be called "${STAGES[si]}"`));
      if (!Array.isArray(s.lessons) || !s.lessons.length) bad.push(where(`${w} needs lessons`));
      else s.lessons.forEach((l) => lesson(l, w));
      if (isLang && !s.skip) bad.push(where(`${w} needs a skip test`));
      if (s.skip) {
        if (!Array.isArray(s.skip.lessons) || !s.skip.lessons.length) bad.push(where(`${w} skip test needs lessons`));
        else { s.skip.lessons.forEach((l) => lesson(l, w + ' skip', true)); if (!Number.isInteger(s.skip.pass) || s.skip.pass < 1 || s.skip.pass > s.skip.lessons.length) bad.push(where(`${w} skip test needs pass, from 1 to the number of questions`)); }
      }
    });
    return bad;
  }

  const api = { TYPES, LANG_TRACKS, ORDER, FREE_LANGS, STAGES, GAP, norm, lines, gapCount, checkGaps, fill, words, rubric, needs,
    key, stars, skipped, stageDone, stageOpen, lessonOpen, nextLesson, earn, validate };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { const PS = (root.PS = root.PS || {}); PS.LEARN = PS.LEARN || {}; PS.LEARN.check = api; }
})(typeof window !== 'undefined' ? window : globalThis);
