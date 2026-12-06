/* Panic State: screens, input, rendering and sound. Rules live in engine.js.
   Storage: panic.settings, panic.progress, panic.log (localStorage). */
(function () {
  'use strict';
  const E = window.Engine, PACKS = window.PACKS;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- data ---------- */
  const CHARS = {
    mina:  { name: 'Mina', os: 'Linux', facing: 'right', lang: 'python', crash: 'KERNEL PANIC', accent: '#41E0BC' },
    rafa:  { name: 'Rafa', os: 'AmigaOS', facing: 'left', lang: 'c', crash: 'GURU MEDITATION', accent: '#F58C49', rhythm: 'uneven' },
    vale:  { name: 'Dr. Vale', os: 'Windows', facing: 'right', lang: 'python', crash: 'BLUE SCREEN', accent: '#639BFF' },
    iris:  { name: 'Iris', os: 'macOS', facing: 'right', lang: 'javascript', crash: 'SYSTEM RESTART', accent: '#FA6BA9', rhythm: 'bursts' },
    morgan:{ name: 'Morgan', os: 'Solaris', facing: 'right', lang: 'java', crash: 'SYSTEM PANIC', accent: '#E7BD52' },
    noor:  { name: 'Noor', os: 'OpenBSD', facing: 'right', lang: 'go', crash: 'KERNEL PANIC', accent: '#AF8AFF', rhythm: 'uneven' },
    halcyon:{ name: 'HALCYON', os: 'Research OS', facing: 'right', lang: 'rust', crash: 'WATCHDOG HALT', accent: '#C5EA6B' },
    alma:  { name: 'Alma', os: 'Haiku', facing: 'right', lang: 'c', crash: 'KERNEL DEBUGGER', accent: '#FF706A' },
    dev:   { name: 'Dev', os: 'FreeBSD', facing: 'right', lang: 'go', crash: 'KERNEL TRAP', accent: '#59C9F0' },
    mei:   { name: 'Mei', os: 'BeOS', facing: 'right', lang: 'javascript', crash: 'KERNEL DEBUG LAND', accent: '#8FE0A2' },
    shopkeeper: { name: 'Shopkeeper', os: 'DOS', facing: 'right', lang: 'c', crash: 'SYSTEM HALTED', accent: '#D0A9ED' },
  };
  const ROSTER = Object.keys(CHARS);
  const LANGS = ['python', 'javascript', 'java', 'go', 'c', 'rust'];
  const LNAME = { python: 'Python', javascript: 'JavaScript', java: 'Java', go: 'Go', c: 'C', rust: 'Rust' };
  // look id (art) for a character with an outfit
  const look = (id, outfit) => (id === 'mina' && outfit === 'academy' ? 'mina-academy' : id);

  const CHAPTERS = [
    { id: 'academy', name: 'Academy', lang: 'python', boss: 'vale', work: 'Grade lists, quizzes and roster reports.',
      intro: 'Welcome to the Academy. Your assignments are small Python helpers for grades and rosters. Finish each quota before the bell, and keep your machine cool while you do it.',
      bossLine: 'You have finished every assignment. Now let us see whether you can keep up with the one who wrote them. I type steadily, and I do not stop.' },
    { id: 'startup', name: 'Startup', lang: 'javascript', boss: 'iris', work: 'Shopping carts, events and interface state.',
      intro: 'The startup ships every day. Carts, events and interface state, all in JavaScript, all due yesterday.',
      bossLine: 'I build in bursts and I rest between them. If you can survive the bursts, the pauses are yours.' },
    { id: 'corporate', name: 'Corporate', lang: 'java', boss: 'morgan', work: 'Invoices, records and validation rules.',
      intro: 'Corporate runs on invoices and records. The Java is long and careful, and the deadlines are not negotiable.',
      bossLine: 'Precision beats speed. I will make very few mistakes, so you cannot afford many.' },
    { id: 'freelance', name: 'Freelance', lang: 'go', boss: 'noor', work: 'File manifests and offline log analysis.',
      intro: 'Freelance work means file manifests and offline logs, written in Go, paid by the job.',
      bossLine: 'This contract is mine. I type fast and I do not mind a few typos along the way.' },
    { id: 'legacy', name: 'Legacy Systems', lang: 'c', boss: 'rafa', work: 'Fixed-size buffers and device readings.',
      intro: 'Legacy systems are C, fixed buffers and device registers. Every wrong key costs more down here.',
      bossLine: 'I keep these machines alive with a soldering iron and patience. Let us see how yours holds up.' },
    { id: 'lab', name: 'Research Lab', lang: 'rust', boss: 'mina', work: 'Validate local records and simulator inputs.',
      intro: 'The research lab validates every record before the simulator touches it. Rust keeps the data honest.',
      bossLine: 'You made it this far. I will not hold back, and neither should you.' },
    { id: 'rogue', name: 'Rogue AI', lang: 'mixed', boss: 'halcyon', work: 'Rebuild checkpoints using languages from prior chapters.',
      intro: 'HALCYON has taken the mainframe. Rebuild its checkpoints in every language you have learned, one function at a time.',
      bossLine: 'PHASE CHANGE IMMINENT. I SWITCH LANGUAGES BETWEEN FUNCTIONS. YOU WILL NOT ADAPT IN TIME.' },
  ];
  const BOSS_AI = { vale: [2.4, .03, 'steady'], iris: [2.8, .04, 'bursts'], morgan: [2.9, .015, 'steady'], noor: [3.2, .05, 'uneven'],
    rafa: [3.3, .04, 'uneven'], mina: [3.6, .03, 'steady'], halcyon: [3.9, .02, 'steady'] };
  // levels 1-9 of every chapter; time is computed from the functions so it scales with length
  const LEVELS = [null,
    { quota: 2, tiers: [0], rate: 0, cps: 0, practice: true },
    { quota: 2, tiers: [0], rate: .4, cps: 1.6 },
    { quota: 3, tiers: [0, 1], rate: .5, cps: 1.8 },
    { quota: 4, tiers: [0, 1], rate: .55, cps: 2.0 },
    { quota: 4, tiers: [0, 1, 2], rate: .6, cps: 2.1 },
    { quota: 5, tiers: [0, 1, 2], rate: .65, cps: 2.2 },
    { quota: 5, tiers: [1, 2], rate: .7, cps: 2.35 },
    { quota: 6, tiers: [1, 2, 3], rate: .75, cps: 2.5 },
    { quota: 6, tiers: [1, 2, 3], rate: .8, cps: 2.6, lesson: true },
  ];
  const PERK_TEXT = {
    python: 'Python clears 4 extra load on a clean function, but a wrong key inside the indentation adds 1 extra.',
    javascript: 'JavaScript: a full Display Jitter also deals 4 load at once, but each completion clears only 10.',
    java: 'Java clears 16 load per completion, but its Packet Flood only adds 9.',
    go: 'Go clears 7 extra load on every third clean function in a row, but completions clear 11.',
    c: 'C floods hit for 16 load, but every wrong key costs 3.',
    rust: 'Rust: after a clean function, the next hostile load you take is 4 smaller. Completions clear 10.',
    mixed: 'Every language keeps its own perk. Watch the label of the next function to know which one is coming.',
  };

  /* ---------- storage ---------- */
  const load = (k, d) => { try { return Object.assign(d, JSON.parse(localStorage.getItem(k)) || {}); } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
  const coarse = matchMedia('(pointer: coarse)').matches;
  const S = load('panic.settings', { motion: 'auto', contrast: 'normal', size: 'normal', layout: 'us', autoIndent: coarse ? 'on' : 'off',
    pressure: 'standard', skill: 'normal', music: 50, sfx: 70 });
  const P = load('panic.progress', { done: {}, unlocked: 1, char: 'mina', outfit: 'original', vs: { p: ['mina', 'rafa'], l: ['python', 'c'], o: ['original', 'original'] } });
  // vet stored values (old or hand-edited storage must not break the game)
  if (!CHARS[P.char]) P.char = 'mina';
  if (!P.vs || !Array.isArray(P.vs.p)) P.vs = { p: ['mina', 'rafa'], l: ['python', 'c'], o: ['original', 'original'] };
  P.vs.p = P.vs.p.map((c, i) => (CHARS[c] ? c : ['mina', 'rafa'][i]));
  P.vs.l = (P.vs.l || []).map((l, i) => (LANGS.includes(l) ? l : ['python', 'c'][i]));
  P.vs.o = P.vs.o || ['original', 'original'];
  P.unlocked = Math.max(1, Math.min(7, P.unlocked | 0));
  const saveP = () => save('panic.progress', P);
  const PRESSURE = { relaxed: { vs: .6, as: .7, label: 'Relaxed' }, standard: { vs: 1, as: 1, label: 'Standard' }, design: { vs: 3, as: 2, label: 'Design draft' } };
  const SKILL = { easy: { m: .75, label: 'Easy' }, normal: { m: 1, label: 'Normal' }, hard: { m: 1.25, label: 'Hard' } };

  const reduced = () => S.motion === 'on' || (S.motion === 'auto' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  function applySettings() {
    document.body.classList.toggle('rm', reduced());
    document.body.classList.toggle('hc', S.contrast === 'high');
    Audio.vol();
    fitCode();
  }

  /* ---------- sound (WebAudio, synthesized) ---------- */
  const Audio = (() => {
    let ctx, master, sfx, mus, timer, step = 0;
    function init() {
      if (ctx) return;
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
      master = ctx.createGain(); master.connect(ctx.destination);
      sfx = ctx.createGain(); sfx.connect(master); mus = ctx.createGain(); mus.connect(master);
      vol();
    }
    function vol() { if (!ctx) return; sfx.gain.value = S.sfx / 100 * .6; mus.gain.value = S.music / 100 * .22; }
    function tone(f, d, type = 'sine', g = .2, to = sfx, when = 0, slide) {
      if (!ctx) return;
      const t = ctx.currentTime + when, o = ctx.createOscillator(), a = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
      a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.connect(a); a.connect(to); o.start(t); o.stop(t + d + .02);
    }
    function noise(d, g = .2, hp = 2000, when = 0) {
      if (!ctx) return;
      const t = ctx.currentTime + when, n = ctx.sampleRate * d, b = ctx.createBuffer(1, n, ctx.sampleRate), ch = b.getChannelData(0);
      for (let i = 0; i < n; i++) ch[i] = Math.random() * 2 - 1;
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), a = ctx.createGain();
      f.type = 'highpass'; f.frequency.value = hp; s.buffer = b;
      a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0001, t + d);
      s.connect(f); f.connect(a); a.connect(sfx); s.start(t);
    }
    const fx = {
      key: () => noise(.025, .12, 3500), err: () => tone(110, .12, 'square', .12),
      done: () => { tone(660, .12, 'triangle', .18); tone(990, .18, 'triangle', .16, sfx, .08); },
      send: () => tone(900, .3, 'sawtooth', .08, sfx, 0, 120), hit: () => { tone(90, .25, 'sine', .35); noise(.08, .1, 600); },
      gc: () => tone(300, .3, 'sine', .14, sfx, 0, 900), block: () => tone(200, .1, 'square', .08),
      crash: () => { noise(.8, .3, 200); tone(400, .9, 'sawtooth', .12, sfx, 0, 40); },
      beep: (hi) => tone(hi ? 1320 : 660, .12, 'square', .1), win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, .25, 'triangle', .15, sfx, i * .12)),
      ui: () => tone(1200, .03, 'square', .04),
    };
    // music: a small minor-key loop; tension raises the hats and filter with the higher load
    const BASS = [45, 45, 52, 45, 48, 48, 43, 43], ARP = [69, 72, 76, 72, 69, 72, 74, 71];
    let tension = 0;
    function music(on) {
      init(); if (!ctx) return;
      clearInterval(timer); timer = null;
      if (!on) return;
      let next = ctx.currentTime + .1; const spb = 60 / 92 / 2;
      timer = setInterval(() => {
        while (next < ctx.currentTime + .25) {
          const b = step % 16, bar = Math.floor(step / 16) % 8, mid = (n) => 440 * Math.pow(2, (n - 69) / 12);
          const when = next - ctx.currentTime;
          if (b % 4 === 0) tone(mid(BASS[bar]), spb * 3.6, 'triangle', .5, mus, when);
          if (b % 2 === 0) tone(mid(ARP[(b / 2 + bar) % 8] + 12 * (b > 7 ? 0 : 0)), spb * .9, 'sine', .12 + tension * .1, mus, when);
          if (tension > .3 && b % 2 === 1) { const t = ctx.currentTime + when; const s = ctx.createOscillator(), g = ctx.createGain(); s.type = 'square'; s.frequency.value = 7000; g.gain.setValueAtTime(.02 * tension, t); g.gain.exponentialRampToValueAtTime(.0001, t + .03); s.connect(g); g.connect(mus); s.start(t); s.stop(t + .05); }
          next += spb; step++;
        }
      }, 60);
    }
    return { init, vol, fx: new Proxy(fx, { get: (o, k) => () => { if (ctx && ctx.state === 'suspended') ctx.resume(); (o[k] || (() => {}))(); } }), music, set tension(v) { tension = v; }, get ctx() { return ctx; } };
  })();

  /* ---------- screens and menus ---------- */
  let screen = 'title';
  function show(id) {
    $$('.screen').forEach((s) => (s.hidden = s.id !== 's-' + id));
    screen = id;
    if (id !== 'game') { const f = $('#s-' + id + ' .btn, #s-' + id + ' .chip'); if (f && !coarse) f.focus(); }
  }
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 1800);
  }
  const back = { versus: 'title', campaign: 'title', settings: 'title', help: 'title' };
  $$('[data-go]').forEach((b) => b.addEventListener('click', () => { Audio.init(); Audio.fx.ui(); open(b.dataset.go); }));
  function open(id) {
    if (id === 'versus') renderVersus();
    if (id === 'campaign') renderCampaign();
    if (id === 'settings') renderSettings();
    show(id);
  }

  function modal(html, a = 'var(--teal)') {
    const v = $('#veil'), m = $('#modal'); m.innerHTML = html; m.style.setProperty('--a', a); v.hidden = false;
    const f = $('.btn', m); if (f) f.focus();
    return m;
  }
  const closeModal = () => { $('#veil').hidden = true; };
  const modalOpen = () => !$('#veil').hidden;

  /* menu keys: arrows move focus, letter shortcuts, B / Escape go back */
  document.addEventListener('keydown', (e) => {
    if (screen === 'game' && !modalOpen()) return;
    const root = modalOpen() ? $('#modal') : $('#s-' + screen);
    const items = $$('.btn:not(:disabled), .chip, .lvl:not(:disabled)', root).filter((b) => b.offsetParent);
    const i = items.indexOf(document.activeElement);
    if (['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'].includes(e.key)) {
      if (screen === 'settings' && !modalOpen() && document.activeElement.classList.contains('set-row') && /Left|Right/.test(e.key)) { document.activeElement.dispatchEvent(new CustomEvent('cycle', { detail: e.key === 'ArrowLeft' ? -1 : 1 })); e.preventDefault(); return; }
      const d = /Down|Right/.test(e.key) ? 1 : -1;
      const n = items[(i + d + items.length) % items.length]; if (n) { n.focus(); e.preventDefault(); }
      return;
    }
    if (e.key === 'Escape' || (e.key.toLowerCase() === 'b' && !e.ctrlKey && !e.metaKey)) {
      if (modalOpen()) { const c = $('[data-close]', root); if (c) c.click(); return; }
      if (back[screen]) { show(back[screen]); e.preventDefault(); }
      return;
    }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const b = $$('[data-key]', root).find((x) => x.dataset.key === e.key.toLowerCase() && x.offsetParent);
      if (b) { b.click(); e.preventDefault(); }
    }
  });

  /* ---------- versus select ---------- */
  let editing = 0;
  function renderVersus() {
    const unlocked = P.unlocked > 7 || P.done.rogue >= 10;
    const r = $('#roster'); r.innerHTML = '';
    ROSTER.forEach((id) => {
      const locked = id === 'shopkeeper' && !unlocked;
      const b = document.createElement('button'); b.className = 'chip' + (locked ? ' locked' : '');
      b.style.setProperty('--a', CHARS[id].accent); b.textContent = locked ? '???' : CHARS[id].name.replace('Dr. ', '');
      b.title = locked ? 'Finish the campaign to unlock' : CHARS[id].name;
      b.classList.toggle('sel', P.vs.p[editing] === id); b.classList.toggle('sel2', P.vs.p[1 - editing] === id);
      b.onclick = () => {
        if (locked) return toast('Finish the campaign to unlock this one');
        Audio.init(); Audio.fx.ui();
        P.vs.p[editing] = id; P.vs.l[editing] = CHARS[id].lang; P.vs.o[editing] = 'original';
        if (editing === 0) editing = 1; else editing = 0;
        saveP(); renderVersus(); $$('#roster .chip')[ROSTER.indexOf(id)].focus();
      };
      r.append(b);
    });
    $$('.vs-panel').forEach((el, i) => {
      const id = P.vs.p[i], c = CHARS[id];
      el.classList.toggle('editing', editing === i);
      $('.pose', el).src = `assets/poses/${look(id, P.vs.o[i])}.webp`;
      $('.pose', el).style.transform = (i === 0) === (c.facing === 'left') ? 'scaleX(-1)' : '';
      $('h2', el).textContent = c.name; $('.os', el).textContent = c.os;
      $('.lang', el).textContent = LNAME[P.vs.l[i]];
      $('.lang', el).title = 'Change language';
      $('.who', el).textContent = (i === 0 ? 'YOU' : 'AI RIVAL · ' + SKILL[S.skill].label) + (editing === i ? ' · PICKING' : '');
      const ob = $('.outfit', el); ob.hidden = id !== 'mina'; ob.textContent = 'Outfit: ' + (P.vs.o[i] === 'academy' ? 'Academy' : 'Original');
    });
  }
  $$('.vs-panel').forEach((el, i) => {
    el.addEventListener('click', (e) => { if (!e.target.closest('.btn')) { editing = i; renderVersus(); } });
    $('.lang', el).addEventListener('click', () => { P.vs.l[i] = LANGS[(LANGS.indexOf(P.vs.l[i]) + 1) % LANGS.length]; saveP(); Audio.fx.ui(); renderVersus(); $('.lang', el).focus(); });
    $('.outfit', el).addEventListener('click', () => { P.vs.o[i] = P.vs.o[i] === 'academy' ? 'original' : 'academy'; saveP(); renderVersus(); $('.outfit', el).focus(); });
  });
  $('#vs-back').onclick = () => show('title');
  $('#vs-random').onclick = () => {
    const pool = ROSTER.filter((id) => id !== 'shopkeeper' && id !== P.vs.p[0]);
    const id = pool[Math.floor(Math.random() * pool.length)]; P.vs.p[1] = id; P.vs.l[1] = CHARS[id].lang; saveP(); renderVersus();
  };
  $('#vs-start').onclick = () => { Audio.init(); startVersus(); };

  /* ---------- campaign ---------- */
  let chSel = 0;
  const doneOf = (ch) => P.done[ch.id] | 0; // levels completed (0-10)
  function renderCampaign() {
    const list = $('#chapters'); list.innerHTML = '';
    CHAPTERS.forEach((ch, i) => {
      const b = document.createElement('button'); b.className = 'btn' + (i === chSel ? ' on' : '');
      b.textContent = ch.name; b.disabled = i >= P.unlocked;
      b.title = i >= P.unlocked ? 'Beat the previous boss to unlock' : ch.name;
      b.onclick = () => { chSel = i; Audio.fx.ui(); renderCampaign(); $('#ch-go').focus(); };
      list.append(b);
    });
    const ch = CHAPTERS[chSel], d = doneOf(ch), next = Math.min(10, d + 1);
    $('#ch-name').textContent = ch.name;
    $('#ch-sub').textContent = `${ch.lang === 'mixed' ? 'Mixed' : LNAME[ch.lang]}  /  Level ${String(next).padStart(2, '0')} of 10`;
    $('#ch-next').textContent = d >= 10 ? 'Chapter complete. Replay any level.' : next === 10 ? `Boss duel: ${CHARS[ch.boss].name}` : `Next assignment: ${ch.work}`;
    const lv = $('#levels'); lv.innerHTML = '';
    for (let n = 1; n <= 10; n++) {
      const b = document.createElement('button'); b.className = 'lvl' + (n <= d ? ' done' : '') + (n === next && d < 10 ? ' cur' : '') + (n === 10 ? ' boss' : '');
      b.textContent = n === 10 ? 'BOSS' : n; b.disabled = n > next; b.title = n === 10 ? 'Boss duel' : 'Assignment ' + n;
      b.onclick = () => startLevel(chSel, n);
      lv.append(b);
    }
    $('#ch-go').textContent = d >= 10 ? 'Replay boss' : d === 0 ? 'Start' : 'Continue';
    $('#ch-char').textContent = 'Character: ' + CHARS[P.char].name + (P.char === 'mina' && P.outfit === 'academy' ? ' (Academy)' : '');
  }
  $('#ch-go').onclick = () => { Audio.init(); startLevel(chSel, Math.min(10, doneOf(CHAPTERS[chSel]) + 1)); };
  $('#camp-back').onclick = () => show('title');
  $('#ch-char').onclick = () => {
    const unlocked = P.done.rogue >= 10;
    const opts = ROSTER.filter((id) => id !== 'shopkeeper' || unlocked).map((id) => `<button class="chip" style="--a:${CHARS[id].accent}" data-c="${id}">${esc(CHARS[id].name)}</button>`).join('');
    const m = modal(`<h2>Your character</h2><div class="picker">${opts}<button class="chip" style="--a:#41E0BC" data-c="mina" data-o="academy">Mina · Academy</button></div><div class="row"><button class="btn" data-close>Back</button></div>`);
    $$('.chip', m).forEach((b) => (b.onclick = () => { P.char = b.dataset.c; P.outfit = b.dataset.o || 'original'; saveP(); closeModal(); renderCampaign(); $('#ch-char').focus(); }));
    $('[data-close]', m).onclick = () => { closeModal(); $('#ch-char').focus(); };
    $('.chip', m).focus();
  };

  /* ---------- settings ---------- */
  const SETS = [
    ['motion', 'Reduced motion', { auto: 'Auto', on: 'On', off: 'Off' }],
    ['contrast', 'Code contrast', { normal: 'Normal', high: 'High' }],
    ['size', 'Code size', { small: 'Small', normal: 'Normal', large: 'Large' }],
    ['autoIndent', 'Skip indentation', { off: 'Off (Tab)', on: 'On' }],
    ['layout', 'Keyboard layout', { us: 'US ANSI', es: 'Spanish ISO', other: 'Other' }],
    ['pressure', 'Load pressure', { relaxed: 'Relaxed', standard: 'Standard', design: 'Design draft' }],
    ['skill', 'Rival skill', { easy: 'Easy', normal: 'Normal', hard: 'Hard' }],
    ['music', 'Music volume', null], ['sfx', 'Effects volume', null],
  ];
  function renderSettings() {
    const rows = $('#set-rows'); rows.innerHTML = '';
    SETS.forEach(([k, label, vals]) => {
      const b = document.createElement('button'); b.className = 'btn set-row';
      const val = () => (vals ? vals[S[k]] : S[k] + '%');
      b.innerHTML = `${esc(label)} <span></span>`; $('span', b).textContent = val();
      const cycle = (d) => {
        if (vals) { const ks = Object.keys(vals); S[k] = ks[(ks.indexOf(S[k]) + d + ks.length) % ks.length]; }
        else S[k] = (S[k] + d * 10 + 110) % 110;
        save('panic.settings', S); $('span', b).textContent = val(); applySettings(); Audio.init(); Audio.fx.ui();
      };
      b.onclick = () => cycle(1); b.addEventListener('cycle', (e) => cycle(e.detail));
      rows.append(b);
    });
  }
  $('#set-back').onclick = () => show('title');
  $('#set-reset').onclick = () => {
    const m = modal('<h2>Reset progress?</h2><p>This clears your campaign levels and unlocks. Settings stay.</p><div class="row"><button class="btn" data-close>Keep it</button><button class="btn warm" id="do-reset">Reset</button></div>');
    $('[data-close]', m).onclick = closeModal;
    $('#do-reset', m).onclick = () => { P.done = {}; P.unlocked = 1; saveP(); closeModal(); toast('Progress reset'); };
  };
  $('#set-log').onclick = async () => {
    const log = localStorage.getItem('panic.log') || '[]';
    try { await navigator.clipboard.writeText(log); toast('Match log copied'); } catch { toast('Could not copy the log'); }
  };
  $('#help-back').onclick = () => show('title');

  /* ---------- game state ---------- */
  let G = null; // { kind:'versus'|'level', m, wins:[0,0], round, chapter, level, sides cfg, anim:[..] }
  const panes = $$('.pane'), meters = $$('.meter');

  function sideCfg(char, outfit, langs, extra) { return Object.assign({ char, outfit, langs, look: look(char, outfit) }, extra); }

  function startVersus() {
    const sk = SKILL[S.skill].m, rival = P.vs.p[1], c = CHARS[rival];
    G = { kind: 'versus', wins: [0, 0], round: 1, rate: PRESSURE[S.pressure].vs,
      cfg: [sideCfg(P.vs.p[0], P.vs.o[0], [P.vs.l[0]], {}),
        sideCfg(rival, P.vs.o[1], [P.vs.l[1]], { ai: { cps: 3.0 * sk, err: .035 / sk, rhythm: c.rhythm || 'steady' } })] };
    beginRound();
  }

  function levelSeed(ci, n) { return E.hash(CHAPTERS[ci].id + ':' + n); }
  function startLevel(ci, n) {
    const ch = CHAPTERS[ci], mixed = ch.lang === 'mixed';
    const order = mixed ? shuffle(LANGS.slice(), E.rng(levelSeed(ci, n))) : [ch.lang];
    const player = sideCfg(P.char, P.outfit, order, {});
    G = { kind: 'level', chapter: ci, level: n, wins: [0, 0], round: 1, last: performance.now() };
    if (n === 10) {
      const [cps, err, rhythm] = BOSS_AI[ch.boss], sk = SKILL[S.skill].m;
      const bossLangs = mixed ? shuffle(LANGS.slice(), E.rng(levelSeed(ci, 11))) : [ch.lang];
      G.rate = PRESSURE[S.pressure].vs;
      G.cfg = [player, sideCfg(ch.boss, 'original', bossLangs, { ai: { cps: cps * sk * (1 + ci * .02), err: err / sk, rhythm } })];
      const intro = () => dialogue(ch.boss, ch.bossLine, () => (n === 10 && !P.seenPerk?.[ch.id] ? lesson(ch, beginRound) : beginRound()));
      intro();
    } else {
      const L = LEVELS[n];
      const pack = mixed ? null : E.byEffect(PACKS[ch.lang]);
      const avg = (lang) => { const g = E.byEffect(PACKS[lang]); let s = 0, k = 0; for (const e of E.OFFENSIVE) for (const t of L.tiers) { s += E.cost(g[e][Math.min(t, g[e].length - 1)]); k++; } return s / k; };
      const cost = mixed ? order.reduce((a, l) => a + avg(l), 0) / order.length : avg(ch.lang);
      void pack;
      const cps = L.cps * (1 + ci * .03);
      const timeMs = L.practice ? null : Math.round(((L.quota * cost) / cps + 12) / 5) * 5000;
      const pr = PRESSURE[S.pressure];
      const rate = S.pressure === 'design' && !L.practice ? pr.as : L.rate * pr.as * (1 + ci * .04);
      G.rate = rate; G.assign = { quota: L.quota, timeMs }; G.tiers = L.tiers; G.perks = !!L.lesson;
      G.effects = shuffle(['flood', 'jitter', 'jobs', 'flood', 'gc', 'jitter', 'jobs', 'gc'], E.rng(levelSeed(ci, n)));
      G.cfg = [player];
      const go = () => (L.lesson ? lesson(ch, beginRound) : beginRound());
      if (n === 1) dialogue(ch.id === 'rogue' ? 'halcyon' : ch.boss, ch.intro + (L.practice ? ' This first one is untimed practice.' : ''), go); else go();
    }
  }
  function shuffle(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function dialogue(who, text, then) {
    const c = CHARS[who];
    const m = modal(`<div class="talk"><img src="assets/head/${who}.webp" alt=""><div><b>${esc(c.name)}</b><p>${esc(text)}</p></div></div><div class="row"><button class="btn" id="dlg-ok">Continue</button></div>`, c.accent);
    $('#dlg-ok', m).onclick = () => { closeModal(); then(); };
    show('game'); prepPanes();
  }
  function lesson(ch, then) {
    const m = modal(`<h2>Language perk: ${esc(ch.lang === 'mixed' ? 'every language' : LNAME[ch.lang])}</h2><p>${esc(PERK_TEXT[ch.lang])}</p><p>From now on your language's perk and handicap are active, and the boss plays by the same rules.</p><div class="row"><button class="btn" id="dlg-ok">Got it</button></div>`);
    $('#dlg-ok', m).onclick = () => { P.seenPerk = P.seenPerk || {}; P.seenPerk[ch.id] = 1; saveP(); closeModal(); then(); };
  }

  function beginRound() {
    const seed = G.kind === 'level' ? levelSeed(G.chapter, G.level) + G.round : (Math.random() * 1e9) | 0;
    const auto = S.autoIndent === 'on';
    const sides = G.cfg.map((c, i) => E.makeSide({ char: c.char, langs: c.langs, packs: PACKS, ai: c.ai ? Object.assign({}, c.ai) : null,
      autoIndent: c.ai ? false : auto, seed: seed + i * 7919, tiers: G.tiers, effects: G.effects, perks: G.kind === 'versus' || G.level === 10 || G.perks }));
    const mode = G.assign ? 'assignment' : G.kind === 'level' ? 'boss' : 'versus';
    G.m = E.makeMatch({ mode, sides, rate: G.rate, assign: G.assign });
    G.anim = sides.map(() => ({ clip: 'normal', f: 0, t: 0, once: null, hold: false }));
    G.paused = false; G.last = performance.now(); G.over = false; G.stamp = false;
    show('game'); prepPanes(); renderAll(); focusKb();
    Audio.music(true);
    if (!running) { running = true; requestAnimationFrame(loop); }
  }

  /* ---------- panes ---------- */
  function prepPanes() {
    if (!G) return;
    const arena = $('#arena'); arena.classList.remove('swap');
    const assign = !!G.assign;
    panes.forEach((p, i) => {
      p.classList.remove('won', 'lost', 'jitter');
      $('.result', p).hidden = true;
      const c = G.cfg[i];
      const showPane = !!c;
      $('.brief', panes[1]).hidden = !assign;
      if (!showPane) { ['.plate', '.fxnow', '.code', '.next', '.sprite', '.badges'].forEach((s) => ($(s, p).style.display = 'none')); $('.room', p).style.backgroundImage = `url(assets/rooms/${CHAPTERS[G.chapter].boss}.webp)`; return; }
      ['.plate', '.fxnow', '.code', '.next', '.sprite', '.badges'].forEach((s) => ($(s, p).style.display = ''));
      $('.room', p).style.backgroundImage = `url(assets/rooms/${c.look}.webp)`;
      const sp = $('.sprite', p); sp.style.backgroundImage = `url(assets/atlas/${c.look}.webp)`;
      sp.classList.toggle('flip', (i === 0) === (CHARS[c.char].facing === 'left'));
    });
    $('#mbrief').hidden = !assign;
    meters.forEach((m, i) => { const tr = $('.track', m); if (!tr.children.length) for (let k = 0; k < 25; k++) { const s = document.createElement('i'); if (k === 20) s.className = 'thr'; tr.append(s); } });
    $('.mlabel', meters[0]).textContent = G.cfg[0] ? CHARS[G.cfg[0].char].name : '';
    $('.mlabel', meters[1]).textContent = assign ? 'TIME' : CHARS[G.cfg[1].char].name;
    const ch = G.kind === 'level' ? CHAPTERS[G.chapter] : null;
    $('#g-mode').textContent = !ch ? `VERSUS · ROUND ${G.round} · ${G.wins[0]}–${G.wins[1]}` : G.level === 10 ? `${ch.name} · BOSS · ROUND ${G.round} · ${G.wins[0]}–${G.wins[1]}` : `${ch.name} · ASSIGNMENT ${String(G.level).padStart(2, '0')} / 10`;
    $('#g-foot').innerHTML = coarse ? '' : '<span><kbd>TAB</kbd> INDENT</span><span><kbd>ENTER</kbd> END LINE</span><span><kbd>ESC</kbd> PAUSE</span>';
    fitCode();
  }

  function fitCode() {
    const base = { small: 14, normal: 17, large: 21 }[S.size] || 17;
    const p = panes[0], w = p.clientWidth - 30;
    const fit = w > 0 ? w / (47 * 0.61) : base;
    document.documentElement.style.setProperty('--code-fs', Math.max(10, Math.min(base, fit)).toFixed(1) + 'px');
  }

  function codeHTML(s, fn, live) {
    if (!fn) return '';
    const ind = fn.indent;
    return fn.lines.map((line, li) => {
      const lead = E.lead(line);
      let h = '';
      for (let k = 0; k < line.length; k++) {
        const ch = esc(line[k]);
        const cls = [];
        if (k < lead && k % ind === 0) cls.push('ind');
        if (live && (li < s.li || (li === s.li && k < s.col))) cls.push('ok');
        if (live && li === s.li && k === s.col) cls.push('cur');
        h += cls.length ? `<span class="${cls.join(' ')}">${ch}</span>` : ch;
      }
      const eol = live && li === s.li && s.col >= line.length;
      h += `<span class="eol${eol ? ' cur' : ''}">${eol ? '⏎' : li < s.li && live ? '' : ''}</span>`;
      return `<span class="ln">${h || ' '}</span>`;
    }).join('');
  }

  function renderPane(i) {
    const s = G.m.sides[i], c = G.cfg[i], p = panes[i]; if (!s) return;
    const fn = s.fn || s.next, live = !!s.fn;
    const L = LNAME[(s.fn || s.next).lang];
    $('.plate', p).innerHTML = `<span style="color:${CHARS[c.char].accent}">${esc(CHARS[c.char].name)}</span><small>/ ${esc(CHARS[c.char].os)} · ${esc(L)}${c.ai ? (G.level === 10 ? ' · BOSS' : ' · AI') : ''}</small>`;
    const eff = E.EFFECTS[fn.effect];
    $('.fxnow', p).innerHTML = `${esc(fn.title)} → <b>${esc(eff.name)}</b>`;
    $('.fxnow', p).title = eff.rule;
    const code = $('.code', p); code.innerHTML = codeHTML(s, fn, live);
    code.classList.toggle('preview', !live);
    const cur = $('.cur', code);
    if (cur) { const x = cur.offsetLeft - code.clientWidth * .7; code.scrollLeft = x > 0 ? x : 0; }
    const nx = s.fn ? s.next : null;
    $('.next', p).textContent = nx ? `Next ▸ ${nx.title} · ${E.EFFECTS[nx.effect].name}${s.langs.length > 1 ? ' · ' + LNAME[nx.lang] : ''}` : '';
  }

  function renderMeters() {
    const m = G.m;
    meters.forEach((el, i) => {
      let v, label;
      if (i === 1 && m.assign) {
        const a = m.assign; v = a.left == null ? 100 : (a.left / a.timeMs) * 100;
        label = a.left == null ? '∞' : clock(a.left);
      } else { const s = m.sides[i]; if (!s) return; v = s.load; label = Math.round(v) + '%'; }
      $('.val', el).textContent = label;
      const on = Math.round(v / 4), crit = !(i === 1 && m.assign) && v >= 80;
      $$('.track i', el).forEach((seg, k) => { seg.classList.toggle('on', k < on); seg.classList.toggle('crit', k < on && crit); });
    });
  }
  const clock = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  function renderBrief() {
    if (!G.m.assign) return;
    const a = G.m.assign, ch = CHAPTERS[G.chapter], br = $('.brief', panes[1]);
    const last = a.samples[a.samples.length - 1];
    const q = Array.from({ length: a.quota }, (_, k) => `<i class="${k < a.done ? 'done' : ''}"></i>`).join('');
    br.innerHTML = `<h3><span>Assignment ${String(G.level).padStart(2, '0')} / 10</span><span>${esc(ch.name)}</span></h3>
      <h2>${esc(ch.work)}</h2>
      <p>Finish ${a.quota} functions${a.timeMs ? ' before the clock runs out' : ''}. Cleanup functions do not count toward the quota, but they still cool your machine.</p>
      <div class="quota">${q}</div><p>${a.done} of ${a.quota} done</p>
      <div class="card">${last ? esc(`${last.title}()\n> ${last.sample}\n\n${last.purpose}`) : 'Sample output appears here.'}</div>
      <div class="clock">${a.left == null ? 'PRACTICE' : clock(a.left)}</div>${G.stamp ? '<div class="stamp">DEADLINE MISSED</div>' : ''}`;
    $('#mbrief').innerHTML = `<span>${a.done}/${a.quota}</span><span class="quota">${q}</span><span class="sample">${last ? esc('> ' + last.sample) : esc(ch.work)}</span><span>${a.left == null ? 'PRACTICE' : clock(a.left)}</span>`;
  }

  function renderBadges() {
    const t = G.m.t;
    G.m.sides.forEach((s, i) => {
      const p = panes[i], items = [], side = [];
      const j = s.timed.jitter, b = s.timed.jobs;
      const jit = j && j.until > t, jobs = b && b.until > t;
      p.classList.toggle('jitter', !!jit && G.m.state === 'play');
      if (jit) { items.push(`JITTER ${Math.ceil((j.until - t) / 1000)}s`); side.push(`◈ ${Math.ceil((j.until - t) / 1000)}`); }
      if (jobs) { items.push(`JOBS +3/s ${Math.ceil((b.until - t) / 1000)}s`); side.push(`⚙ ${Math.ceil((b.until - t) / 1000)}`); }
      if (s.shield) items.push('SHIELD −4');
      const html = items.map((x) => `<span class="badge">${x}</span>`).join('');
      if ($('.badges', p).innerHTML !== html) $('.badges', p).innerHTML = html;
      const sa = $('.side-alerts', meters[i]); const sh = side.map((x) => `<span class="alert">${x}</span>`).join('');
      if (sa.innerHTML !== sh) sa.innerHTML = sh;
    });
  }

  function renderAll() { G.m.sides.forEach((_, i) => renderPane(i)); renderMeters(); renderBrief(); renderBadges(); }

  /* ---------- sprites ---------- */
  const CLIPS = { normal: [0, 0, 103], anxious: [0, 4, 78], yeah: [1, 0, 120], ohno: [1, 4, 125], vkb: [2, 0, 160], dkb: [2, 4, 180] };
  function play(i, clip, hold) { const a = G.anim[i]; if (!a) return; a.once = clip; a.f = 0; a.t = 0; a.hold = !!hold; }
  function animate(dt) {
    G.anim.forEach((a, i) => {
      const s = G.m.sides[i], sp = $('.sprite', panes[i]);
      let clip, frame;
      if (a.once) {
        const c = CLIPS[a.once]; a.t += dt;
        if (!reduced()) while (a.t >= c[2]) { a.t -= c[2]; if (a.f < 3) a.f++; else if (!a.hold) { a.once = null; break; } }
        else if (a.t > 700 && !a.hold) a.once = null;
        clip = a.once || 'normal'; frame = a.once ? a.f : 0;
        if (reduced() && a.once) frame = a.hold ? 3 : 0;
      }
      if (!a.once) {
        clip = s.load >= 70 ? 'anxious' : 'normal';
        const typing = G.m.state === 'play' && G.m.t - s.lastKey < 260;
        if (typing && !reduced()) { a.t += dt; if (a.t >= CLIPS[clip][2]) { a.t = 0; a.f = (a.f + 1) % 4; } } else a.f = 0;
        frame = a.f;
      }
      const [row, col] = CLIPS[clip];
      const pos = `${((col + frame) / 7) * 100}% ${(row / 7) * 100}%`;
      if (sp.style.backgroundPosition !== pos) sp.style.backgroundPosition = pos;
    });
  }

  /* ---------- effects cues ---------- */
  function burst(from, to) {
    if (reduced()) { flash(to, 'hit', 500); return; }
    const a = meters[from].getBoundingClientRect(), b = meters[to].getBoundingClientRect();
    const d = document.createElement('div'); d.className = 'burst';
    d.style.left = a.left + a.width / 2 - 9 + 'px'; d.style.top = a.top + a.height * .3 + 'px'; document.body.append(d);
    requestAnimationFrame(() => requestAnimationFrame(() => { d.style.left = b.left + b.width / 2 - 9 + 'px'; d.style.top = b.top + b.height * .6 + 'px'; d.style.opacity = '.2'; }));
    setTimeout(() => { d.remove(); flash(to, 'hit', 400); }, 470);
  }
  function flash(i, cls, ms) { const el = meters[i]; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms); }
  function tilt(i) { if (reduced()) return; const sp = $('.sprite', panes[i]); sp.classList.add('tilt'); setTimeout(() => sp.classList.remove('tilt'), 350); }

  function drain() {
    const m = G.m; let dirty = new Set();
    for (const ev of m.events.splice(0)) {
      const i = ev.side, human = i === 0;
      switch (ev.type) {
        case 'key': dirty.add(i); if (human) Audio.fx.key(); break;
        case 'error': dirty.add(i); if (human) Audio.fx.err(); flashCaret(i); break;
        case 'function': dirty.add(i); break;
        case 'complete': if (human) Audio.fx.done(); if (ev.effect !== 'gc' && (m.mode !== 'assignment')) { play(i, 'yeah'); Audio.fx.send(); } dirty.add(i); break;
        case 'hit': if (ev.why === 'flood') burst(1 - i, i); else if (ev.why !== 'jobs') flash(i, 'hit', 300);
          if (ev.why !== 'jobs') { play(i, 'ohno'); tilt(i); if (i === 0) Audio.fx.hit(); } break;
        case 'timed': if (ev.fresh || true) { play(i, 'ohno'); tilt(i); } break;
        case 'blocked': if (i === 0 || i === 1) Audio.fx.block(); break;
        case 'gc': flash(i, 'gc', 700); Audio.fx.gc(); break;
        case 'crash': Audio.fx.crash(); break;
        case 'go': Audio.fx.beep(true); $('#count').hidden = true; dirty = new Set([0, 1]); break;
        case 'over': roundOver(ev.result); break;
      }
    }
    dirty.forEach((k) => G.m.sides[k] && renderPane(k));
  }
  function flashCaret(i) { const c = $('.code .cur', panes[i]); if (c) { c.classList.add('err'); setTimeout(() => c.classList.remove('err'), 160); } }

  /* ---------- loop ---------- */
  let lastCount = -1, running = false;
  function loop(now) {
    if (!G || screen !== 'game') { running = false; return; }
    if (!G.m) { requestAnimationFrame(loop); return; } // a dialogue before the match
    const dt = Math.min(100, now - G.last); G.last = now;
    if (!G.paused && !G.over) {
      E.tick(G.m, dt);
      if (G.m.state === 'countdown') {
        const n = Math.ceil((E.RULES.countdownMs - G.m.t) / 1000);
        if (n !== lastCount) { lastCount = n; countdown(n); }
      } else lastCount = -1;
      drain();
      Audio.tension = Math.max(0, (G.m.sides[0].load - 50) / 50);
    }
    animate(dt);
    if (!G.over) { renderMeters(); renderBadges(); if (G.m.assign && (now | 0) % 4 < 2) renderBrief(); }
    requestAnimationFrame(loop);
  }
  function countdown(n) {
    const c = $('#count'); c.hidden = false;
    const fx = G.m.sides.map((s, i) => `<p style="color:${i ? 'var(--amber)' : 'var(--teal)'}">${esc(CHARS[G.cfg[i].char].name)} opens with ${esc(E.EFFECTS[s.next.effect].name)}</p>`).join('');
    c.innerHTML = `<b>${n}</b>${fx}`;
    Audio.fx.beep(false);
  }

  /* ---------- input ---------- */
  const kb = $('#kb');
  let repeatFlag = false, prevVal = '';
  function focusKb() { if (screen === 'game' && !modalOpen()) { kb.focus({ preventScroll: true }); } }
  function press(k) { if (!G || G.paused || G.over || modalOpen()) return; Audio.init(); E.key(G.m, 0, k, repeatFlag); drain(); }
  kb.addEventListener('keydown', (e) => {
    repeatFlag = e.repeat;
    if (e.key === 'Escape') { e.preventDefault(); togglePause(); return; }
    if (G && G.over && e.key === 'Enter') { e.preventDefault(); if (!e.repeat) continueAfter(); return; }
    if (e.key === 'Tab') { e.preventDefault(); press('Tab'); return; }
    if (e.key === 'Enter') { e.preventDefault(); if (!e.repeat || true) press('Enter'); return; }
    if (e.key === 'Backspace') { e.preventDefault(); return; } // the caret never moves back
  });
  kb.addEventListener('keyup', () => { repeatFlag = false; });
  // characters arrive through input events so every layout, Shift, AltGr and dead keys work, soft keyboards included
  kb.addEventListener('input', () => {
    const v = kb.value;
    if (v.startsWith(prevVal)) for (const ch of v.slice(prevVal.length)) press(ch === '\n' ? 'Enter' : ch === '\t' ? 'Tab' : ch);
    prevVal = v;
    if (!kb.composing) { kb.value = ''; prevVal = ''; }
  });
  kb.addEventListener('compositionstart', () => (kb.composing = true));
  kb.addEventListener('compositionend', () => { kb.composing = false; setTimeout(() => { kb.value = ''; prevVal = ''; }, 0); });
  kb.addEventListener('blur', () => setTimeout(() => { if (screen === 'game' && !modalOpen() && G && !G.paused && !coarse) focusKb(); }, 0));
  $('#arena').addEventListener('pointerdown', () => setTimeout(focusKb, 0));
  $('#s-game').addEventListener('click', (e) => { if (G && G.over && !e.target.closest('.btn')) continueAfter(); else focusKb(); });
  $('#g-pause').onclick = (e) => { e.stopPropagation(); togglePause(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden && G && screen === 'game' && !G.over && !G.paused) togglePause(); });

  function togglePause() {
    if (!G || G.over) return;
    if (G.paused) { G.paused = false; closeModal(); G.last = performance.now(); focusKb(); return; }
    G.paused = true;
    const m = modal(`<h2>Paused</h2><div class="row"><button class="btn" id="p-res" data-close>Resume</button><button class="btn" id="p-retry">Restart</button><button class="btn warm" id="p-quit">Quit</button></div>`);
    $('#p-res', m).onclick = togglePause;
    $('#p-retry', m).onclick = () => { closeModal(); G.wins = [0, 0]; G.round = 1; beginRound(); };
    $('#p-quit', m).onclick = () => { closeModal(); quit(); };
  }
  function quit() { const k = G && G.kind; G = null; Audio.music(false); kb.blur(); open(k === 'level' ? 'campaign' : k === 'versus' ? 'versus' : 'title'); }

  /* ---------- round and match end ---------- */
  function logMatch(result) {
    let log; try { log = JSON.parse(localStorage.getItem('panic.log')) || []; } catch { log = []; }
    log.push({ at: new Date().toISOString(), mode: G.m.mode, layout: S.layout, pressure: S.pressure, chapter: G.chapter, level: G.level, result,
      sides: G.m.sides.map((s, i) => ({ char: G.cfg[i].char, langs: G.cfg[i].langs, ai: !!G.cfg[i].ai, peak: Math.round(s.stats.peak), errors: s.stats.errors, functions: s.stats.functions, clean: s.stats.clean, sent: s.stats.sent, blocked: s.stats.blocked, times: s.stats.times })) });
    save('panic.log', log.slice(-60));
  }
  function statLine(s) {
    const secs = G.m.t / 1000, kps = secs ? (s.stats.keys / secs).toFixed(1) : '0';
    return `${s.stats.functions} functions · ${s.stats.errors} errors · peak ${Math.round(s.stats.peak)}% · ${kps} keys/s`;
  }

  function roundOver(r) {
    G.over = true; G.result = r; logMatch(r);
    renderMeters(); renderBadges();
    panes.forEach((p) => p.classList.remove('jitter'));
    const m = G.m;
    if (m.mode === 'assignment') {
      const win = r.winner === 0;
      if (r.reason === 'deadline') { G.stamp = true; }
      renderBrief();
      play(0, win ? 'vkb' : 'dkb', true);
      showResult(0, win, win ? 'Assignment done' : r.reason === 'deadline' ? 'Deadline missed' : `${CHARS[G.cfg[0].char].name} crashed`);
      if (win) { Audio.fx.win(); const ch = CHAPTERS[G.chapter]; P.done[ch.id] = Math.max(doneOf(ch), G.level); saveP(); }
      return;
    }
    if (r.winner != null) G.wins[r.winner]++;
    const matchDone = G.wins[0] >= 2 || G.wins[1] >= 2;
    [0, 1].forEach((i) => {
      const won = r.winner === i;
      play(i, won ? 'vkb' : r.winner == null || !won ? 'dkb' : 'vkb', true);
      showResult(i, won, won ? `${CHARS[G.cfg[i].char].name} wins` : null);
    });
    if (r.winner === 1 && !matchMedia('(max-width: 860px)').matches) $('#arena').classList.add('swap'); // the survivor moves to the left half
    if (r.winner === 0) Audio.fx.win();
    $('#g-mode').textContent = (r.winner == null ? 'DOUBLE CRASH · DRAW' : 'ROUND OVER') + ` · ${G.wins[0]}–${G.wins[1]}`;
    if (matchDone && G.kind === 'level' && G.wins[0] >= 2) {
      const ch = CHAPTERS[G.chapter]; P.done[ch.id] = 10; P.unlocked = Math.max(P.unlocked, Math.min(7, G.chapter + 2)); if (G.chapter === 6) P.unlocked = 8; saveP();
    }
    $('#g-foot').innerHTML = `<span><kbd>ENTER</kbd> ${matchDone ? 'FINISH' : 'NEXT ROUND'}</span>`;
  }

  // On phones only your pane shows, so it carries the defeated machine's crash card (yours or the rival's).
  function showResult(i, won, title) {
    const p = panes[i], res = $('.result', p), s = G.m.sides[i], c = G.cfg[i];
    const phone = matchMedia('(max-width: 860px)').matches;
    p.classList.toggle('won', won); p.classList.toggle('lost', !won);
    let html = '';
    const crashOf = (k) => `<img class="crash" src="assets/crash/${G.cfg[k].char === 'mina' ? 'mina' : G.cfg[k].char}.webp" alt="${esc(CHARS[G.cfg[k].char].crash)}">`;
    if (G.m.mode === 'assignment') {
      html = `<h2>${esc(title)}</h2>${won ? '' : s.crashed ? crashOf(0) : ''}<div class="stats">${esc(statLine(s))}</div>`;
    } else if (won) {
      html = `<h2>${esc(title)}</h2>${phone && i === 0 ? crashOf(1) : ''}<div class="stats">${esc(statLine(s))}</div>`;
    } else if (G.m.result.winner == null) {
      html = `${crashOf(i)}<h2>Draw</h2>`;
    } else html = `${crashOf(i)}<div class="stats">${esc(statLine(s))}</div>`;
    html += i === 0 || !phone ? `<div class="hint">${coarse ? 'TAP' : 'ENTER'} · CONTINUE</div>` : '';
    void c;
    res.innerHTML = html; res.hidden = false;
  }

  function continueAfter() {
    if (!G || !G.over || modalOpen()) return;
    const m = G.m, r = G.result;
    if (m.mode === 'assignment') {
      const win = r.winner === 0, ch = CHAPTERS[G.chapter], n = G.level;
      const md = modal(`<h2>${win ? 'Assignment complete' : 'Try again'}</h2><p>${esc(statLine(m.sides[0]))}</p><div class="row">${win ? `<button class="btn warm" id="r-next">${n === 9 ? 'Boss duel' : 'Next level'}</button>` : ''}<button class="btn" id="r-retry">Retry</button><button class="btn" id="r-menu" data-close>Campaign</button></div>`, win ? 'var(--teal)' : 'var(--amber)');
      if (win) $('#r-next', md).onclick = () => { closeModal(); startLevel(G.chapter, n + 1); };
      $('#r-retry', md).onclick = () => { closeModal(); startLevel(G.chapter, n); };
      $('#r-menu', md).onclick = () => { closeModal(); chSel = G.chapter; quit(); };
      void ch; return;
    }
    if (G.wins[0] < 2 && G.wins[1] < 2) { G.round++; beginRound(); return; }
    const won = G.wins[0] >= 2;
    if (G.kind === 'level') {
      const ch = CHAPTERS[G.chapter], last = G.chapter === 6;
      const text = won ? (last ? 'HALCYON is down and the mainframe is yours. The Cibercafé Shopkeeper is now unlocked in Versus.' : `${CHARS[ch.boss].name} is beaten. ${CHAPTERS[G.chapter + 1].name} is unlocked.`) : `${CHARS[ch.boss].name} wins the duel ${G.wins[1]}–${G.wins[0]}. Retry the same duel whenever you are ready.`;
      const md = modal(`<h2>${won ? 'Chapter complete' : 'Duel lost'}</h2><p>${esc(text)}</p><div class="row">${won && !last ? '<button class="btn warm" id="r-next">Next chapter</button>' : ''}<button class="btn" id="r-retry">${won ? 'Replay duel' : 'Retry duel'}</button><button class="btn" id="r-menu" data-close>Campaign</button></div>`);
      if (won && !last) $('#r-next', md).onclick = () => { closeModal(); chSel = G.chapter + 1; startLevel(G.chapter + 1, Math.min(10, doneOf(CHAPTERS[G.chapter + 1]) + 1)); };
      $('#r-retry', md).onclick = () => { closeModal(); startLevel(G.chapter, 10); };
      $('#r-menu', md).onclick = () => { closeModal(); chSel = won && !last ? G.chapter + 1 : G.chapter; quit(); };
      return;
    }
    const md = modal(`<h2>${won ? 'You win the match' : CHARS[G.cfg[1].char].name + ' wins the match'}</h2><p>${G.wins[0]}–${G.wins[1]}. ${esc(statLine(m.sides[0]))}</p><div class="row"><button class="btn warm" id="r-again">Rematch</button><button class="btn" id="r-menu" data-close>Change characters</button><button class="btn" id="r-title">Title</button></div>`);
    $('#r-again', md).onclick = () => { closeModal(); startVersus(); };
    $('#r-menu', md).onclick = () => { closeModal(); quit(); };
    $('#r-title', md).onclick = () => { closeModal(); G = null; Audio.music(false); show('title'); };
  }

  /* ---------- viewport (soft keyboard) ---------- */
  function vh() {
    const v = window.visualViewport, h = v ? v.height : innerHeight;
    document.documentElement.style.setProperty('--vh', h + 'px');
    if (v) $('#app').style.top = v.offsetTop + 'px';
    fitCode();
    if (G && screen === 'game') G.m.sides.forEach((_, i) => renderPane(i));
  }
  (window.visualViewport || window).addEventListener('resize', vh);
  if (window.visualViewport) visualViewport.addEventListener('scroll', vh);
  addEventListener('resize', vh);

  /* ---------- start ---------- */
  applySettings(); vh(); show('title');
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
  window.__panic = { E, get G() { return G; }, startLevel, startVersus, P, S }; // for the end-to-end test
})();
