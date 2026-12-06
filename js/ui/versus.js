/* Panic State versus select, Guilty Gear style: a grid of portraits in the middle, your fighter big on the left and the
   rival on the right, a 30 second countdown, then a VS splash and the match. Fully keyboard driven (arrows, Enter or
   1-6 for a colour alt, Tab or L for the language, R random, Backspace or Escape to undo), and touch works too: tap a
   portrait to move there, tap it again to lock, and the colour, language and back buttons sit under the panels.
   Phase 0 picks you, phase 1 the rival (its cursor first roams to the last rival you chose), phase 2 is the splash. */
(function () {
  'use strict';
  const PS = window.PS;
  PS.ui.versus = function (app) {
    const { $, $$, esc, toast, coarse } = app.dom, { CHARS, ROSTER, ALTS, LANGS, LNAME, SKILL, look } = app.R;
    const { S, P } = app, audio = app.ports.audio, art = app.ports.art;
    // Mina's Academy outfit has its own cell, so every hidden unlock (js/core/unlocks.js) keeps a fixed slot; RANDOM stays last
    const CELLS = [...ROSTER, 'mina-academy', 'random'], COLS = 5, TIME = 30; // css/select.css .sel-grid has the same 5 columns
    const root = $('#s-versus'), grid = $('#roster'), timeEl = $('#sel-time'), sides = $$('.sel-side', root);
    // per side: cursor cell, colour alt, language and outfit being shown, and whether it is locked
    let ph = 0, cur = [0, 0], alt = [0, 0], lang = ['python', 'c'], outfit = ['original', 'original'], locked = [false, false];
    let deadline = 0, tick = 0, roaming = false, timeUp = false;

    const UL = PS.unlocks;
    let u = {}; // the unlocks, read again on every render
    const charOf = (cell) => (cell === 'mina-academy' ? 'mina' : cell), outfitOf = (cell) => (cell === 'mina-academy' ? 'academy' : 'original');
    const cellOf = (id, o) => CELLS.indexOf(id === 'mina' && o === 'academy' ? 'mina-academy' : id);
    const isLocked = (cell) => cell !== 'random' && !UL.open(u, charOf(cell), outfitOf(cell));
    const hintOf = (cell) => UL.HIDDEN[UL.keyOf(charOf(cell), outfitOf(cell))].hint;
    const pool = () => ROSTER.filter((id) => UL.open(u, id));
    const idOf = (side) => charOf(CELLS[cur[side]]);
    const play = (n) => { audio.init(); audio.fx[n](); };

    function render() {
      ph = 0; roaming = false; timeUp = false; locked = [false, false]; u = app.unlocks();
      // a saved pick that is locked now (a reset, or an old save) falls back to the defaults
      [0, 1].forEach((i) => { if (!UL.open(u, P.vs.p[i], P.vs.o[i])) { P.vs.p[i] = ['mina', 'rafa'][i]; P.vs.l[i] = ['python', 'c'][i]; P.vs.o[i] = 'original'; } });
      cur = [cellOf(P.vs.p[0], P.vs.o[0]), cellOf(P.vs.p[1], P.vs.o[1])];
      alt = [0, P.vs.a[1]]; lang = P.vs.l.slice(); outfit = P.vs.o.slice();
      grid.innerHTML = '';
      CELLS.forEach((id, i) => {
        const b = document.createElement('button'); b.className = 'cell'; b.dataset.i = i;
        if (id === 'random') { b.classList.add('rnd'); b.innerHTML = '<b>?</b><span>RANDOM</span>'; b.title = 'Random character'; }
        else if (isLocked(id)) { b.classList.add('locked'); b.innerHTML = `<img src="${art.url(look(charOf(id), outfitOf(id)), 'head')}" alt=""><span>???</span>`; b.title = hintOf(id); }
        else if (id === 'mina-academy') { b.innerHTML = `<img src="${art.url(id, 'head')}" alt=""><span>Academy</span>`; b.title = 'Mina (Academy)'; }
        else { b.innerHTML = `<img src="${art.url(id, 'head')}" alt=""><span>${esc(CHARS[id].name.replace('Dr. ', ''))}</span>`; b.title = CHARS[id].name; }
        if (id === 'random') b.style.gridColumn = 'span ' + (COLS - (i % COLS)); // RANDOM fills the rest of the last row
        b.style.setProperty('--a', id === 'random' || isLocked(id) ? 'var(--muted)' : CHARS[charOf(id)].accent);
        b.onclick = () => tap(i);
        grid.append(b);
      });
      $('#sel-vs').hidden = true; root.classList.remove('splash');
      deadline = performance.now() + TIME * 1000;
      clearInterval(tick); tick = setInterval(clock, 100); timeEl.textContent = TIME; timeEl.classList.remove('low');
      update();
    }

    function clock() {
      if (app.dom.screen !== 'versus' || ph === 2) return clearInterval(tick);
      const left = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
      timeEl.textContent = String(left).padStart(2, '0'); timeEl.classList.toggle('low', left <= 10);
      if (left > 0 || timeUp || ph === 2) return;
      timeUp = true; // time is up: whatever sits under the cursor is picked
      if (!roaming) lock(ph, alt[ph], true);
    }

    // the side card and big pose for one side
    function side(i) {
      const el = sides[i], cell = i === 0 || ph > 0 ? CELLS[cur[i]] : CELLS[cellOf(P.vs.p[1], P.vs.o[1])], id = charOf(cell);
      const show = id === 'random' || isLocked(cell) ? null : id, a = i === 0 || ph > 0 ? alt[i] : P.vs.a[1];
      el.classList.toggle('active', ph === i && !locked[i]); el.classList.toggle('locked', locked[i]);
      el.classList.toggle('waiting', i === 1 && ph === 0);
      $('.who', el).textContent = i === 0 ? '1P · YOU' : 'CPU · ' + SKILL[S.skill].label.toUpperCase();
      $('.state', el).textContent = locked[i] ? 'LOCKED' : i === 1 && ph === 0 ? 'RIVAL' : roaming && i === 1 ? 'CHOOSING…' : coarse ? 'TAP AGAIN TO LOCK' : 'SELECT';
      const pose = $('.sel-pose', el);
      pose.classList.toggle('dark', !show && id !== 'random');
      if (!show) {
        $('h2', el).textContent = id === 'random' ? 'RANDOM' : '???'; $('.os', el).textContent = id === 'random' ? '—' : hintOf(cell);
        $('.sel-lang', el).textContent = '—'; $('.sel-alts', el).innerHTML = ''; $('.sel-outfit', el).hidden = true;
        el.style.setProperty('--a', 'var(--muted)');
        if (id === 'random') { pose.style.visibility = 'hidden'; pose.dataset.want = ''; return; }
        // a hidden character: its full-body pose as a black silhouette
        pose.style.transform = (i === 0) === (CHARS[id].facing === 'left') ? 'scaleX(-1)' : '';
        if (pose.dataset.want !== cell) { pose.dataset.want = cell; pose.src = art.url(look(id, outfitOf(cell)), 'pose'); pose.style.visibility = ''; }
        return;
      }
      const c = CHARS[show], lk = look(show, (i === 0 || ph > 0 ? outfit : P.vs.o)[i]), ac = art.accent(show, a);
      el.style.setProperty('--a', ac);
      $('h2', el).textContent = c.name; $('.os', el).textContent = c.os + ' · ' + ALTS[a].name.toUpperCase();
      $('.sel-lang', el).textContent = LNAME[i === 0 || ph > 0 ? lang[i] : P.vs.l[1]];
      $('.sel-outfit', el).hidden = show !== 'mina'; $('.sel-outfit', el).textContent = ((i === 0 || ph > 0 ? outfit : P.vs.o)[i] === 'academy' ? 'ACADEMY' : 'ORIGINAL');
      $('.sel-alts', el).innerHTML = ALTS.map((A, k) => `<button class="sw${k === a ? ' on' : ''}" data-k="${k}" style="--s:${art.accent(show, k)}" title="${esc(A.name)} (key ${k + 1})">${k + 1}</button>`).join('');
      pose.style.transform = (i === 0) === (c.facing === 'left') ? 'scaleX(-1)' : '';
      const key = lk + '|' + a + '|' + i;
      if (pose.dataset.want === key) return;
      pose.dataset.want = key;
      art.tinted(lk, 'pose', a).then((u) => {
        if (pose.dataset.want !== key) return;
        pose.src = u; pose.style.visibility = ''; pose.classList.remove('in'); void pose.offsetWidth; pose.classList.add('in');
      });
    }

    function update() {
      $$('.cell', grid).forEach((b, i) => {
        b.classList.toggle('c0', cur[0] === i); b.classList.toggle('c1', ph > 0 && cur[1] === i);
        b.classList.toggle('l0', locked[0] && cur[0] === i); b.classList.toggle('l1', locked[1] && cur[1] === i);
      });
      side(0); side(1);
      $('#sel-random').textContent = ph === 0 ? 'Random rival' : 'Random';
      $('#sel-back').textContent = ph === 0 ? 'Back' : 'Undo';
      $('#sel-hints').innerHTML = (ph === 0
        ? ['←↑↓→ MOVE', 'ENTER LOCK', '1-6 COLOUR', 'TAB LANGUAGE', 'R RANDOM RIVAL', 'ESC BACK']
        : ['←↑↓→ RIVAL', 'ENTER LOCK', '1-6 COLOUR', 'TAB LANGUAGE', 'R RANDOM', 'ESC UNDO'])
        .map((h) => { const [k, ...t] = h.split(' '); return `<span><kbd>${k}</kbd> ${t.join(' ')}</span>`; }).join('');
    }

    function move(d) {
      if (ph > 1 || roaming) return;
      // up and down stay in their column; RANDOM, which spans the end of the last row, sits under every column it covers
      const n = CELLS.length, i = cur[ph], last = n - 1 - ((n - 1) % COLS); // last: first cell of the last row
      cur[ph] = d === 'ArrowLeft' ? (i + n - 1) % n : d === 'ArrowRight' ? (i + 1) % n
        : d === 'ArrowUp' ? (i >= COLS ? i - COLS : Math.min(last + i, n - 1))
        : i + COLS < n ? i + COLS : i < last ? n - 1 : i === n - 1 ? n - 1 - last : i % COLS;
      hover(); play('ui');
    }
    // the cursor landed on a new character: show its own language and the original outfit
    // (the outfit comes with the cell: Mina's Academy cell wears the academy outfit)
    function hover() { const id = idOf(ph); if (CHARS[id]) { lang[ph] = id === P.vs.p[ph] ? P.vs.l[ph] : CHARS[id].lang; outfit[ph] = outfitOf(CELLS[cur[ph]]); alt[ph] = 0; } update(); }

    function lock(s, a, auto) {
      if (s !== ph || roaming || ph > 1) return;
      let id = idOf(s);
      if (isLocked(CELLS[cur[s]])) { if (!auto) return toast(hintOf(CELLS[cur[s]])); id = P.vs.p[s]; outfit[s] = P.vs.o[s]; lang[s] = P.vs.l[s]; }
      if (id === 'random') { const p = pool(); id = p[Math.floor(Math.random() * p.length)]; lang[s] = CHARS[id].lang; outfit[s] = 'original'; }
      cur[s] = cellOf(id, outfit[s]);
      if (s === 1 && id === P.vs.p[0] && a === P.vs.a[0]) a = (a + 1) % ALTS.length; // mirror match: never the same colours
      alt[s] = a; locked[s] = true;
      P.vs.p[s] = id; P.vs.a[s] = a; P.vs.l[s] = lang[s]; P.vs.o[s] = outfit[s]; app.saveP();
      art.tinted(look(id, outfit[s]), 'sprites', a); // warm the cache so the match has the recoloured sheet ready
      play('done');
      if (s === 0) { ph = 1; update(); roam(P.vs.p[1]); } else { ph = 2; update(); setTimeout(splash, 350); }
    }

    // the rival cursor runs over a few cells before it settles on `target`, then locks if time is up (or `andLock`)
    function roam(target, andLock) {
      cur[1] = cur[0]; lang[1] = P.vs.l[1]; outfit[1] = P.vs.o[1]; alt[1] = P.vs.a[1];
      const end = target === P.vs.p[1] ? cellOf(target, P.vs.o[1]) : CELLS.indexOf(target), hops = app.reduced() ? 0 : 6;
      roaming = hops > 0; let k = 0;
      const step = () => {
        if (ph !== 1) return (roaming = false);
        if (k++ < hops) { cur[1] = Math.floor(Math.random() * CELLS.length); update(); play('ui'); return setTimeout(step, 90); }
        cur[1] = end; roaming = false;
        if (target !== P.vs.p[1]) { lang[1] = CHARS[target].lang; outfit[1] = 'original'; alt[1] = 0; }
        update();
        if (timeUp || andLock) lock(1, alt[1], true);
      };
      step();
    }

    function undo() {
      if (ph === 2) return;
      if (ph === 1 && !roaming) { ph = 0; locked = [false, false]; play('ui'); update(); return; }
      if (ph === 0) { clearInterval(tick); app.dom.show('title'); }
    }

    function random() {
      if (roaming || ph > 1) return;
      const p = pool();
      if (ph === 0) { // before you lock, R rerolls the rival you will face
        const c = p.filter((id) => id !== idOf(0)), id = c[Math.floor(Math.random() * c.length)];
        P.vs.p[1] = id; P.vs.l[1] = CHARS[id].lang; P.vs.o[1] = 'original'; P.vs.a[1] = 0; app.saveP(); play('ui'); update();
        return;
      }
      roam(p[Math.floor(Math.random() * p.length)], true);
    }

    function cycleLang(d = 1) {
      if (ph > 1 || roaming || !CHARS[idOf(ph)] || isLocked(CELLS[cur[ph]])) return;
      lang[ph] = LANGS[(LANGS.indexOf(lang[ph]) + d + LANGS.length) % LANGS.length]; play('ui'); update();
    }
    // O switches Mina between her two cells; the Academy one only once it is unlocked
    function cycleOutfit() {
      if (ph > 1 || roaming || idOf(ph) !== 'mina') return;
      const o = outfit[ph] === 'academy' ? 'original' : 'academy';
      if (!UL.open(u, 'mina', o)) return toast(UL.HIDDEN.minaAcademy.hint);
      outfit[ph] = o; cur[ph] = cellOf('mina', o); play('ui'); update();
    }

    function tap(i) {
      if (ph > 1 || roaming) return;
      audio.init();
      if (cur[ph] === i) return lock(ph, alt[ph]);
      cur[ph] = i; hover(); play('ui');
    }

    function splash() {
      if (app.dom.screen !== 'versus') return;
      const v = $('#sel-vs');
      [0, 1].forEach((i) => {
        const id = P.vs.p[i], el = $$('.vs-half', v)[i], img = $('img', el), c = CHARS[id];
        el.style.setProperty('--a', art.accent(id, P.vs.a[i]));
        $('h2', el).textContent = c.name; $('p', el).textContent = `${c.os} · ${LNAME[P.vs.l[i]]}`;
        img.style.transform = (i === 0) === (c.facing === 'left') ? 'scaleX(-1)' : '';
        img.src = $('.sel-pose', sides[i]).src;
      });
      v.hidden = false; root.classList.add('splash'); audio.fx.send();
      setTimeout(() => { if (app.dom.screen === 'versus' && ph === 2) app.match.startVersus(); }, app.reduced() ? 700 : 1900);
    }

    // keys go here first while this screen is up, so dom.js's menu keys never see them
    document.addEventListener('keydown', (e) => {
      if (app.dom.screen !== 'versus' || app.dom.modalOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key, low = k.toLowerCase();
      if (k.startsWith('Arrow')) move(k);
      else if (k === 'Enter' || k === ' ') lock(ph, alt[ph]);
      else if (/^[1-6]$/.test(k)) lock(ph, +k - 1);
      else if (k === 'Tab' || low === 'l') cycleLang(e.shiftKey ? -1 : 1);
      else if (low === 'r') random();
      else if (low === 'o') cycleOutfit();
      else if (k === 'Backspace' || k === 'Escape' || low === 'b') undo();
      else return;
      e.preventDefault(); e.stopImmediatePropagation();
    }, true);

    sides.forEach((el, i) => {
      $('.sel-lang', el).onclick = () => { if (ph === i) cycleLang(); };
      $('.sel-outfit', el).onclick = () => { if (ph === i) cycleOutfit(); };
      $('.sel-alts', el).onclick = (e) => { const b = e.target.closest('.sw'); if (b && ph === i && !roaming) { alt[i] = +b.dataset.k; play('ui'); update(); } };
    });
    $('#sel-back').onclick = undo;
    $('#sel-random').onclick = random;
    // for the end-to-end test: run the countdown out now
    return { render, hurry() { deadline = performance.now(); } };
  };
})();
