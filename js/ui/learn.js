/* Panic State Learn mode: the Learn screen (tracks, stages, lesson squares, skip tests) and the lesson screen (the host
   and their explanation, the task, hints, checking, stars and next). The lessons are data in js/core/learn/*.js and
   their rules are in js/core/learn/check.js (docs/LEARN.md). Typing lessons run on the match engine (js/core/engine.js),
   so the caret, Tab and auto-indent behave exactly as in a match; pseudocode runs in js/core/pseudo.js; free code in
   other languages goes through js/core/learn/safety.js and then the optional Runner port. */
(function () {
  'use strict';
  const PS = window.PS;
  PS.ui.learn = function (app) {
    const dom = app.dom, { $, $$, esc, coarse, show } = dom, { E, S } = app, { CHARS, LNAME } = app.R;
    const { audio, art, storage } = app.ports;
    const C = PS.LEARN.check, SAFE = PS.LEARN.safety, PSEUDO = PS.Pseudo, TRACKS = PS.LEARN.tracks || {};
    const L = storage.learn, save = () => storage.saveLearn();
    // who greets you on a language track that has no lessons yet
    const HOSTS = { python: 'vale', javascript: 'iris', java: 'morgan', go: 'noor', c: 'rafa', rust: 'halcyon', asm: 'halcyon' };
    const label = (id) => (id === 'nico' ? "Nico's track" : id === 'shopkeeper' ? "Shopkeeper's track" : LNAME[id]);
    const starText = (n, of = 3) => '★'.repeat(n) + '☆'.repeat(of - n);
    const sayHTML = (t) => [].concat(t).map((p) => `<p>${esc(p).replace(/`([^`]+)`/g, '<code>$1</code>')}</p>`).join('');
    let sel = 'nico';

    /* ---------- the Learn screen ---------- */
    function totals(t) {
      let got = 0, all = 0;
      for (const s of t.stages) for (const l of s.lessons) { all += 3; got += C.stars(L, t, l); }
      return { got, all };
    }
    function render() {
      const list = $('#tracks'); list.innerHTML = '';
      C.ORDER.forEach((id) => {
        const b = document.createElement('button'); b.className = 'btn' + (id === sel ? ' on' : '') + (TRACKS[id] ? '' : ' soon');
        b.textContent = label(id); b.title = TRACKS[id] ? TRACKS[id].title : `${label(id)}: lessons coming soon`;
        b.onclick = () => { sel = id; audio.fx.ui(); render(); const go = $('#tr-go'); if (!go.disabled) go.focus(); else b.focus(); };
        list.append(b);
      });
      const t = TRACKS[sel], host = t ? t.host : HOSTS[sel];
      $('#tr-head').src = art.url(host, 'head');
      $('.learn-card').style.setProperty('--a', CHARS[host].accent);
      $('#tr-name').textContent = t ? t.title : label(sel);
      const st = $('#tr-stages'); st.innerHTML = '';
      if (!t) {
        $('#tr-sub').textContent = `${CHARS[host].name} · coming soon`;
        $('#tr-blurb').textContent = `The ${label(sel)} lessons are still being written. The track will have four stages: ${C.STAGES.join(', ')}.`;
        $('#tr-go').disabled = true; $('#tr-go').textContent = 'Coming soon'; $('#tr-skip').hidden = true;
        return;
      }
      const { got, all } = totals(t);
      $('#tr-sub').textContent = `${CHARS[host].name} · ${got} of ${all} stars`;
      $('#tr-blurb').textContent = t.blurb;
      t.stages.forEach((s, si) => {
        const row = document.createElement('div'); row.className = 'lstage' + (C.stageOpen(L, t, si) ? '' : ' shut');
        const done = C.stageDone(L, t, si), sk = C.skipped(L, t, s);
        row.innerHTML = `<h4><span>${si + 1}. ${esc(s.title)}</span><small>${sk ? 'SKIPPED' : done ? 'DONE' : C.stageOpen(L, t, si) ? '' : 'LOCKED'}</small></h4><div class="levels"></div>`;
        const lv = $('.levels', row);
        s.lessons.forEach((l, li) => {
          const n = C.stars(L, t, l), open = C.lessonOpen(L, t, si, li), nx = C.nextLesson(L, t);
          const b = document.createElement('button');
          b.className = 'lvl' + (n ? ' done' : '') + (nx && nx.si === si && nx.li === li ? ' cur' : '');
          b.innerHTML = `${li + 1}<i>${n ? starText(n) : ''}</i>`; b.disabled = !open;
          b.title = `${l.title}${n ? ' · ' + starText(n) : ''}`;
          b.onclick = () => openLesson(t, si, li);
          lv.append(b);
        });
        st.append(row);
      });
      const nx = C.nextLesson(L, t);
      $('#tr-go').disabled = false;
      $('#tr-go').textContent = !nx ? 'Review' : got ? 'Continue' : 'Start';
      const sk = skipStage(t);
      $('#tr-skip').hidden = sk < 0;
      if (sk >= 0) $('#tr-skip').textContent = `Skip test: ${t.stages[sk].title}`;
    }
    // the first stage that is open, not done yet and has a skip test, or -1
    const skipStage = (t) => t.stages.findIndex((s, si) => s.skip && C.stageOpen(L, t, si) && !C.stageDone(L, t, si));
    $('#tr-go').onclick = () => { audio.init(); const t = TRACKS[sel], nx = C.nextLesson(L, t) || { si: 0, li: 0 }; openLesson(t, nx.si, nx.li); };
    $('#tr-skip').onclick = () => { audio.init(); const t = TRACKS[sel]; skipRun = { right: 0 }; openLesson(t, skipStage(t), 0, 'skip'); };
    $('#learn-back').onclick = () => show('title');

    /* ---------- the lesson screen ---------- */
    let T = null, si = 0, li = 0, X = null, mode = 'lesson', run = null, skipRun = null, streak = 0;
    const task = $('#ls-task'), fb = $('#ls-feedback'), kb = $('#lkb');
    const btn = { hint: $('#ls-hintb'), check: $('#ls-check'), next: $('#ls-next'), back: $('#ls-back') };
    const list = () => (mode === 'skip' ? T.stages[si].skip.lessons : T.stages[si].lessons);

    function face(name) {
      const h = $('#ls-host'), nico = T.host === 'nico';
      h.style.backgroundImage = `url("${nico ? art.expression('nico', name) : art.url(T.host, 'head')}")`;
      h.classList.toggle('full', nico);
      h.classList.remove('cheer', 'panic', 'smug', 'victory'); void h.offsetWidth; if (name !== 'neutral') h.classList.add(name);
      clearTimeout(face.t);
      if (name === 'panic') face.t = setTimeout(() => run && !run.solved && face('neutral'), 1600);
    }

    function openLesson(t, s, l, m = 'lesson') {
      T = t; si = s; li = l; mode = m; X = list()[li];
      run = { tries: 0, errors: 0, hinted: false, solved: false, busy: false };
      const host = CHARS[T.host];
      $('#s-lesson').style.setProperty('--a', host.accent);
      $('#ls-where').textContent = `${mode === 'skip' ? 'SKIP TEST' : 'LESSON'} ${li + 1} / ${list().length} · ${label(T.id)} · ${T.stages[si].title}`;
      $('#ls-stars').textContent = mode === 'skip' ? `${skipRun.right} RIGHT` : starText(C.stars(L, T, X));
      $('#ls-name').textContent = host.name;
      $('#ls-title').textContent = X.title;
      $('#ls-text').innerHTML = sayHTML(X.say);
      const hint = $('#ls-hint'); hint.hidden = true; hint.innerHTML = X.hint ? sayHTML(X.hint) : '';
      fb.innerHTML = ''; fb.className = 'ls-feedback';
      btn.hint.hidden = !X.hint || mode === 'skip'; btn.next.hidden = true;
      btn.check.hidden = X.type === 'type' || X.type === 'quiz'; btn.check.disabled = false;
      show('lesson'); face('neutral');
      ({ type: buildType, gap: buildGap, quiz: buildQuiz, free: buildFree, prompt: buildPrompt })[X.type]();
      $('#ls-foot').innerHTML = coarse ? '' : X.type === 'type' ? '<span><kbd>TAB</kbd> INDENT</span><span><kbd>ENTER</kbd> END LINE</span><span><kbd>ALT+H</kbd> HINT</span><span><kbd>ESC</kbd> BACK</span>'
        : X.type === 'quiz' ? '<span><kbd>1-4</kbd> ANSWER</span><span><kbd>ESC</kbd> BACK</span>'
        : `<span><kbd>${X.type === 'gap' ? 'ENTER' : 'CTRL+ENTER'}</kbd> CHECK</span><span><kbd>ALT+H</kbd> HINT</span><span><kbd>ESC</kbd> BACK</span>`;
    }
    const taskLine = () => (X.task ? `<p class="ls-ask">${esc(X.task)}</p>` : '');
    const codeBlock = (lines) => `<pre class="ls-pre">${esc(lines.join('\n'))}</pre>`;

    // type: one function for the engine, so the keys, Tab, auto-indent and wrong keys follow the match rules
    function buildType() {
      const packs = { learn: { indent: T.indent, functions: [{ id: X.id, title: X.title, effect: 'gc', lines: X.code, sample: '', purpose: '' }] } };
      const side = E.makeSide({ char: T.host, langs: ['learn'], packs, effects: ['gc'], autoIndent: S.autoIndent === 'on', perks: false, seed: 1 });
      run.m = E.makeMatch({ mode: 'assignment', sides: [side], rate: 0, assign: { quota: 1e9, timeMs: null } });
      E.tick(run.m, E.RULES.countdownMs); // no countdown in a lesson: the function starts at once
      run.side = side; run.lines = X.code;
      task.innerHTML = `${taskLine() || '<p class="ls-ask">Type the code exactly as shown.</p>'}<div class="code ls-code"></div>`;
      drawType(); focusKb();
    }
    function drawType(done) {
      const code = $('.ls-code', task); if (!code) return;
      const s = run.side, fn = { lines: run.lines, indent: T.indent };
      code.innerHTML = app.match.codeHTML(done ? { li: run.lines.length, col: 0 } : s, fn, true);
      const cur = $('.cur', code);
      if (cur) { const x = cur.offsetLeft - code.clientWidth * .7; code.scrollLeft = x > 0 ? x : 0; const y = cur.offsetTop - code.clientHeight * .6; code.scrollTop = y > 0 ? y : 0; }
    }
    function focusKb() { if (X && X.type === 'type' && !run.solved && $('#s-lesson').hidden === false) kb.focus({ preventScroll: true }); }
    let repeat = false, prev = '';
    function press(k) {
      if (!run || run.solved || X.type !== 'type') return;
      audio.init(); E.key(run.m, 0, k, repeat);
      let finished = false;
      for (const ev of run.m.events.splice(0)) {
        if (ev.type === 'key') audio.fx.key();
        if (ev.type === 'error') { audio.fx.err(); run.errors++; face('panic'); const c = $('.ls-code .cur', task); if (c) { c.classList.add('err'); setTimeout(() => c.classList.remove('err'), 160); } }
        if (ev.type === 'complete') finished = true;
      }
      if (finished) { drawType(true); kb.blur(); if (mode === 'skip') return answered(run.errors <= 2); return success(run.errors === 0, programOutput(run.lines)); }
      drawType();
    }
    kb.addEventListener('keydown', (e) => {
      repeat = e.repeat;
      if (e.key === 'Escape' || e.altKey || e.ctrlKey || e.metaKey || !run || run.solved) return;
      if (e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); press('Tab'); }
      else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); press('Enter'); }
      else if (e.key === 'Backspace') e.preventDefault(); // the caret never moves back, as in a match
    });
    kb.addEventListener('keyup', () => { repeat = false; });
    kb.addEventListener('input', () => { // characters arrive as input so every layout and soft keyboard works (match.js does the same)
      const v = kb.value;
      if (v.startsWith(prev)) for (const ch of v.slice(prev.length)) press(ch === '\n' ? 'Enter' : ch === '\t' ? 'Tab' : ch);
      prev = v;
      if (!kb.composing) { kb.value = ''; prev = ''; }
    });
    kb.addEventListener('compositionstart', () => (kb.composing = true));
    kb.addEventListener('compositionend', () => { kb.composing = false; setTimeout(() => { kb.value = ''; prev = ''; }, 0); });
    task.addEventListener('pointerdown', () => setTimeout(focusKb, 0));

    // gap: blanks become text boxes inside the code
    function buildGap() {
      let n = 0;
      const html = X.code.map((line) => line.split(C.GAP).map(esc).reduce((a, b) => {
        const w = Math.max(3, ...X.answers[n].map((s) => s.length)) + 1;
        return `${a}<input class="gap" data-i="${n++}" size="${w}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Blank ${n}">${b}`;
      })).join('\n');
      task.innerHTML = `${taskLine()}<pre class="ls-pre ls-gaps">${html}</pre>`;
      const first = $('.gap', task); if (first && !coarse) first.focus();
    }
    function checkGap() {
      const ins = $$('.gap', task), vals = ins.map((i) => i.value), res = C.checkGaps(X, vals);
      ins.forEach((i, k) => { i.classList.toggle('ok', res[k]); i.classList.toggle('bad', !res[k]); });
      if (mode === 'skip') return answered(res.every(Boolean));
      if (res.every(Boolean)) { ins.forEach((i) => (i.readOnly = true)); return success(run.tries === 0, programOutput(C.fill(X.code, vals))); }
      const wrong = res.filter((r) => !r).length;
      miss(wrong === res.length && res.length > 1 ? 'None of the blanks are right yet.' : `${wrong} blank${wrong === 1 ? ' is' : 's are'} not right yet. The red ${wrong === 1 ? 'one needs' : 'ones need'} another look.`);
      const bad = ins.find((i, k) => !res[k]); if (bad) bad.focus();
    }

    // quiz: big answer buttons, keys 1 to 4
    function buildQuiz() {
      task.innerHTML = `${X.code ? codeBlock(X.code) : ''}<p class="ls-ask">${esc(X.question)}</p><div class="ls-choices">${X.choices.map((c, i) => `<button class="btn ls-choice" data-n="${i}"><kbd>${i + 1}</kbd>${esc(c)}</button>`).join('')}</div>`;
      $$('.ls-choice', task).forEach((b) => (b.onclick = () => choose(+b.dataset.n)));
      if (!coarse) $('.ls-choice', task).focus();
    }
    function choose(n) {
      if (run.solved) return;
      const b = $(`.ls-choice[data-n="${n}"]`, task); if (!b || b.disabled) return;
      const right = n === X.answer;
      b.classList.add(right ? 'ok' : 'bad');
      if (mode === 'skip') { $$('.ls-choice', task).forEach((x) => (x.disabled = true)); return answered(right); }
      if (right) { $$('.ls-choice', task).forEach((x) => (x.disabled = true)); return success(run.tries === 0); }
      b.disabled = true; miss('Not that one. Read the question again and try another answer.');
    }

    // free: write code; pseudocode runs here, other languages go through the safety check and the Runner port
    function buildFree() {
      task.innerHTML = `${taskLine()}<textarea class="ls-editor" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Your code">${esc(X.code.join('\n'))}</textarea>`;
      const ed = $('.ls-editor', task);
      ed.addEventListener('keydown', editorKeys);
      if (!coarse) { ed.focus(); const end = ed.value.length; ed.setSelectionRange(end, end); }
    }
    function editorKeys(e) { // Tab indents and Enter keeps the indentation of the line above
      const ed = e.target;
      if (e.key === 'Tab' && !e.shiftKey && !e.altKey && !e.ctrlKey) { e.preventDefault(); ed.setRangeText(' '.repeat(T.indent), ed.selectionStart, ed.selectionEnd, 'end'); }
      else if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        const before = ed.value.slice(0, ed.selectionStart), lead = /[^\n]*$/.exec(before)[0].match(/^ */)[0];
        ed.setRangeText('\n' + lead, ed.selectionStart, ed.selectionEnd, 'end');
      }
    }
    async function checkFree() {
      const code = $('.ls-editor', task).value, need = C.needs(X, code);
      if (need.length) return miss(`This lesson is about ${need.join(' and ')}, so use ${need.length > 1 ? 'them' : 'it'} in your program.`);
      if (T.lang === 'pseudo') {
        const res = X.tests.map((t) => { const r = PSEUDO.run(code, { inputs: t.inputs }); return { t, r, pass: r.ok && r.output.join('\n') === t.output.join('\n') }; });
        const html = res.map(({ t, r, pass }, k) => `<li class="${pass ? 'ok' : 'bad'}"><b>Test ${k + 1}${t.inputs && t.inputs.length ? ` (answers: ${esc(t.inputs.join(', '))})` : ''}</b>${
          r.ok ? (pass ? ' said the right thing.' : `<br>It should say:<pre>${esc(t.output.join('\n'))}</pre>It said:<pre>${esc(r.output.join('\n') || '(nothing)')}</pre>`)
            : `<br>Line ${r.error.line}: ${esc(r.error.message)}`}</li>`).join('');
        if (res.every((x) => x.pass)) return success(run.tries === 0, res[0].r.output, `<ul class="ls-results">${html}</ul>`);
        return miss(res.some((x) => !x.r.ok) ? 'The program stopped with an error.' : 'Not quite. Compare what it said with what it should say.', `<ul class="ls-results">${html}</ul>`);
      }
      const safe = SAFE.check(T.lang, code);
      if (!safe.ok) return miss(safe.message);
      const runner = app.ports.runner;
      if (!runner || typeof runner.run !== 'function') { // the Runner port is optional: without it, free lessons can be skipped
        fb.className = 'ls-feedback warn'; fb.innerHTML = '<p>The code runner is not part of this copy of the game, so this lesson cannot check your code yet. You can skip it for now.</p>';
        btn.next.hidden = false; btn.next.textContent = 'Skip for now'; run.skipFree = true; return;
      }
      run.busy = true; btn.check.disabled = true; fb.className = 'ls-feedback'; fb.innerHTML = '<p>Running your code…</p>';
      let r;
      const progress = (p) => { if (run && run.busy) fb.innerHTML = `<p>Loading ${esc(LNAME[T.lang])}… ${Math.round(p.pct || 0)}%</p>`; }; // Python loads once, on its first run
      try { r = await runner.run(T.lang, code, X.tests, { onProgress: progress }); } catch (e) { r = { ok: false, results: [], error: String(e && e.message || e) }; }
      run.busy = false; btn.check.disabled = false;
      if (!r || dom.screen !== 'lesson') return;
      const show1 = (v) => (typeof v === 'string' ? v : v === undefined ? 'nothing' : JSON.stringify(v));
      const html = (r.results || []).map((x) => `<li class="${x.pass ? 'ok' : 'bad'}"><b>${esc(x.name)}</b>${x.pass ? '' : x.error ? `<br>${esc(x.error)}` : `<br>Expected <code>${esc(show1(x.want))}</code>, got <code>${esc(show1(x.got))}</code>`}</li>`).join('');
      const extra = (r.output ? `<pre>${esc(r.output)}</pre>` : '') + `<ul class="ls-results">${html}</ul>`;
      if (r.ok !== false && r.results && r.results.length && r.results.every((x) => x.pass)) return success(run.tries === 0, null, extra);
      const crash = r.crash && `Your program crashed (${r.crash.kind || 'crash'}${r.crash.line ? ', line ' + r.crash.line : ''}): ${r.crash.message || ''}`;
      miss(crash || (r.error ? `There is an error: ${r.error}` : 'Some tests did not pass yet.'), extra);
    }

    // prompt: a text box and an offline rubric
    function buildPrompt() {
      task.innerHTML = `${taskLine()}<textarea class="ls-editor ls-prompt" spellcheck="true" aria-label="Your prompt" placeholder="Write your prompt here"></textarea><p class="ls-count"></p>`;
      const ed = $('.ls-prompt', task), count = () => ($('.ls-count', task).textContent = `${C.words(ed.value)} words · aim for ${X.min} to ${X.max}`);
      ed.addEventListener('input', count); count();
      if (!coarse) ed.focus();
    }
    function checkPrompt() {
      const r = C.rubric(X, $('.ls-prompt', task).value);
      const html = r.items.map((i) => `<li class="${i.ok ? 'ok' : 'bad'}"><b>${esc(i.label)}</b>${i.ok ? '' : `<br>${esc(i.tip)}`}</li>`).join('')
        + (r.short ? `<li class="bad"><b>Too short</b><br>Write at least ${X.min} words, so the AI has enough to go on.</li>` : '')
        + (r.long ? `<li class="bad"><b>Too long</b><br>Keep it under ${X.max} words. A clear prompt is short.</li>` : '')
        + r.forbidden.map((t) => `<li class="bad"><b>Careful</b><br>${esc(t)}</li>`).join('');
      if (r.ok) return success(run.tries === 0, null, `<ul class="ls-results">${html}</ul>`);
      const n = r.items.filter((i) => !i.ok).length + (r.short || r.long ? 1 : 0) + r.forbidden.length;
      miss(`Good start. ${n === 1 ? 'One thing is' : n + ' things are'} still missing.`, `<ul class="ls-results">${html}</ul>`);
    }

    // the output of a pseudocode program the player typed or completed, shown after a success
    function programOutput(lines) {
      if (T.lang !== 'pseudo') return null;
      const r = PSEUDO.run(lines.join('\n'), { inputs: X.inputs });
      return r.ok ? r.output : null;
    }

    /* ---------- results ---------- */
    function check() {
      if (!run || run.solved || run.busy || $('#s-lesson').hidden) return;
      audio.init();
      if (X.type === 'gap') checkGap(); else if (X.type === 'free') checkFree(); else if (X.type === 'prompt') checkPrompt();
    }
    function miss(msg, extra = '') {
      run.tries++; streak = 0; audio.fx.err(); face('panic');
      fb.className = 'ls-feedback bad'; fb.innerHTML = `<p>${esc(msg)}</p>${extra}`;
      if (X.hint && run.tries >= 2 && $('#ls-hint').hidden) btn.hint.classList.add('on'); // a nudge towards the hint
    }
    function success(firstTry, output, extra = '') {
      run.solved = true;
      const k = C.key(T, X), stars = C.earn(firstTry, run.hinted), best = Math.max(stars, L.done[k] | 0), before = app.unlocks();
      L.done[k] = best; save();
      streak = firstTry ? streak + 1 : 0;
      const last = si === T.stages.length - 1 && li === T.stages[si].lessons.length - 1 && !C.nextLesson(L, T);
      face(last ? 'victory' : streak >= 3 ? 'smug' : 'cheer');
      audio.fx.done();
      const why = X.type === 'quiz' && X.why ? `<p>${esc(X.why)}</p>` : '';
      const out = output && output.length ? `<div class="ls-out"><b>OUTPUT</b><pre>${esc(output.join('\n'))}</pre></div>` : '';
      fb.className = 'ls-feedback ok';
      fb.innerHTML = `<p class="ls-win"><span>${starText(stars)}</span> ${last ? 'Track complete!' : firstTry ? 'Right first time!' : 'Done!'}</p>${why}${out}${extra}`;
      $('#ls-stars').textContent = starText(best);
      btn.check.hidden = true; btn.hint.hidden = true; btn.next.hidden = false; btn.next.textContent = last ? 'Finish' : 'Next';
      btn.next.focus({ preventScroll: true });
      app.celebrate(before, () => btn.next.focus({ preventScroll: true })); // the lesson that completes an unlock shows its card
    }
    // a skip test question: right or wrong, it counts once and moves on
    function answered(right) {
      run.solved = true; if (right) skipRun.right++;
      face(right ? 'cheer' : 'panic'); if (right) audio.fx.done(); else audio.fx.err();
      $('#ls-stars').textContent = `${skipRun.right} RIGHT`;
      const qs = list(), lastQ = li + 1 >= qs.length, stage = T.stages[si], need = stage.skip.pass;
      let msg = right ? 'Right.' : 'Not quite.';
      if (lastQ) {
        const passed = skipRun.right >= need;
        if (passed) { const before = app.unlocks(); L.skip[T.id + '/' + stage.id] = 1; save(); face(T.host === 'nico' ? 'victory' : 'cheer'); setTimeout(() => app.celebrate(before, () => btn.next.focus({ preventScroll: true }))); }
        msg += passed ? ` You got ${skipRun.right} of ${qs.length}, so you skip "${stage.title}".${T.stages[si + 1] ? ` "${T.stages[si + 1].title}" is open.` : ''}`
          : ` You got ${skipRun.right} of ${qs.length}, and you need ${need}. The lessons of "${stage.title}" will get you there.`;
      }
      fb.className = 'ls-feedback ' + (right ? 'ok' : 'bad'); fb.innerHTML = `<p>${esc(msg)}</p>`;
      btn.check.hidden = true; btn.next.hidden = false; btn.next.textContent = lastQ ? 'Done' : 'Next question';
      btn.next.focus({ preventScroll: true });
    }
    function next() {
      if (!run) return;
      if (run.skipFree && !run.solved) { const before = app.unlocks(); L.done[C.key(T, X)] = Math.max(1, L.done[C.key(T, X)] | 0); save(); run.solved = true; setTimeout(() => app.celebrate(before)); }
      if (!run.solved) return;
      audio.fx.ui();
      const qs = list();
      if (mode === 'skip') return li + 1 < qs.length ? openLesson(T, si, li + 1, 'skip') : back();
      if (li + 1 < qs.length) return openLesson(T, si, li + 1);
      if (si + 1 < T.stages.length && C.stageOpen(L, T, si + 1)) return openLesson(T, si + 1, 0);
      back();
    }
    function hint() {
      if (!X || !X.hint || mode === 'skip' || run.solved) return;
      $('#ls-hint').hidden = false; run.hinted = true; btn.hint.classList.remove('on'); audio.fx.ui();
      if (X.type === 'type') focusKb();
    }
    function back() { kb.blur(); run = null; sel = T.id; app.open('learn'); }

    btn.check.onclick = check; btn.next.onclick = next; btn.hint.onclick = hint; btn.back.onclick = back;
    $('#s-lesson').addEventListener('keydown', (e) => {
      if (dom.modalOpen()) return;
      const field = e.target.matches('input, textarea') && e.target !== kb;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); back(); return; }
      if (e.altKey && e.code === 'KeyH') { e.preventDefault(); hint(); return; }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (run && run.solved) next(); else check(); return; }
      if (e.key === 'Enter' && e.target.matches('.gap')) { e.preventDefault(); check(); return; }
      if (e.key === 'Enter' && run && (run.solved || run.skipFree) && !e.target.matches('button')) { e.preventDefault(); next(); return; }
      if (!field && X && X.type === 'quiz' && /^[1-4]$/.test(e.key)) { e.preventDefault(); choose(+e.key - 1); return; }
      if (!field && e.target !== kb && e.key.toLowerCase() === 'b' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); e.stopPropagation(); back(); }
    });

    return { render, openLesson, get state() { return { T, si, li, X, mode, run }; } };
  };
})();
