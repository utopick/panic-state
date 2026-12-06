/* Panic State rules engine. No DOM: the page (js/ui/match.js) and the tests (tests/engine.test.js) both drive it.
   Time is match.t in milliseconds, advanced only by tick(), so pausing is just not ticking. */
(function (root) {
  'use strict';

  // Values from the design draft (page 3 and 5). PRESSURE scales the passive rate only.
  const RULES = {
    start: 10, max: 100, wrong: 2, clear: 12,
    flood: 12, jitterMs: 5000, jobsMs: 4000, jobsPerSec: 3, gcExtra: 10,
    cooldownMs: 6000, blocked: 4, countdownMs: 3000,
    chain: 3, chainMax: 5, // clean functions in a row: the 2nd adds 3 more, up to 15 at the 6th
    roundMs: 300000, drawWithin: .5, // round timer (versus and boss): lower load wins, closer than this is a draw
    // Pressure: the passive rate only builds while a side is idle (no correct key for idleMs), and in a duel it grows
    // with the level, which goes up by one every levelMs: rate × (1 + (level - 1) × levelUp)
    idleMs: 1200, levelMs: 20000, levelUp: 1,
    // Computer typists pause like people: readMs + readPerChar per character at the start of each function, errPauseMs after a typo
    readMs: 1200, readPerChar: 40, errPauseMs: 400,
    // Overdrive bar 0-100: what fills it, and the special it fires when full (Ctrl+Enter)
    odMax: 100, odKey: .5, odClean: 8, odLink: 4, odLinkCap: 16, odHit: 3,
    superHit: 25, superClear: 15, superDelay: [600, 1800], // AI waits this long (ms) after its bar fills
  };
  /* ease: how fast a typist gets through this language compared with plain code (default 1). It only scales AI typing
     speed in aiStep(), because a human types English faster than symbol-heavy code; human keys are never touched. */
  const LANG = {
    python:     { label: 'Python',     clear: 10, cleanBonus: 4, indentErr: 1, ease: 1 },
    javascript: { label: 'JavaScript', clear: 10, jitterHit: 5, ease: .95 },
    java:       { label: 'Java',       clear: 16, flood: 11, ease: 1 },
    go:         { label: 'Go',         clear: 11, every3: 7, ease: 1 },
    c:          { label: 'C',          clear: 11, flood: 14, wrong: 2.5, ease: .9 },
    rust:       { label: 'Rust',       clear: 12, shield: 5, ease: .9 },
    asm:        { label: 'x86-64 asm', clear: 19, flood: 18, odClean: 10, wrong: 4, ease: .7 },
    prompt:     { label: 'Prompt',     clear: 9, flood: 11, wrong: .75, ease: 2.2 },
  };
  const ease = (lang) => (LANG[lang] && LANG[lang].ease) || 1;
  const EFFECTS = {
    flood:  { name: 'Packet Flood',       rule: 'Adds 12 load to the rival.' },
    jitter: { name: 'Display Jitter',     rule: 'Five seconds of display interference on the rival.' },
    jobs:   { name: 'Background Jobs',    rule: 'Adds 3 load per second to the rival for four seconds.' },
    gc:     { name: 'Garbage Collection', rule: 'Clears 10 extra load from your own machine.' },
  };
  const OFFENSIVE = ['flood', 'jitter', 'jobs'];

  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(str) { let h = 2166136261; for (const c of String(str)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  const clamp = (v) => Math.max(0, Math.min(RULES.max, v));
  const lead = (line) => line.length - line.trimStart().length;

  // Functions of one pack grouped by effect and sorted short to long.
  function byEffect(pack) {
    const out = { flood: [], jitter: [], jobs: [], gc: [] };
    for (const f of pack.functions) if (out[f.effect]) out[f.effect].push(f);
    for (const k in out) out[k].sort((a, b) => cost(a) - cost(b));
    return out;
  }
  function cost(f) { return f.lines.reduce((n, l) => n + l.trim().length + 1 + (lead(l) ? 1 : 0), 0); }

  /* A side is one machine. opts: {char, langs:[lang...], packs, perks, ai, autoIndent, tiers, seed, effects, hardcore, special, phase}.
     special is the name of the character's special move (roster.js), only echoed in the 'special' event.
     phase: {at, langs} switches the side to those languages for the rest of the round once its load reaches `at`
     (HALCYON's assembly phase); it takes effect when the next function starts, even if the load has dropped again by then,
     and emits a 'phase' event.
     A wrong key always breaks the clean streak; only hardcore sides also take load for it. */
  function makeSide(opts) {
    const s = {
      char: opts.char, special: opts.special || 'SPECIAL', od: 0, langs: opts.langs, lang: opts.langs[0], packs: opts.packs, perks: opts.perks !== false,
      ai: opts.ai || null, phase: opts.phase || null, phaseDue: false, phased: false, autoIndent: !!opts.autoIndent, hardcore: !!opts.hardcore, tiers: opts.tiers || [0, 1, 2, 3],
      effects: opts.effects || null, // fixed effect cycle (assignments) or null for a seeded mix
      load: RULES.start, crashed: false, fn: null, next: null, li: 0, col: 0, fnErr: 0, fnStart: 0,
      cleanStreak: 0, goCount: 0, shield: false, timed: {}, cooldownUntil: -1, refreshed: {},
      r: rng(opts.seed || 1), used: new Set(), n: 0, lastKey: 0,
      stats: { functions: 0, clean: 0, errors: 0, keys: 0, peak: RULES.start, sent: {}, blocked: 0, times: [], idleMs: 0 },
    };
    if (s.ai) Object.assign(s.ai, { acc: 0, wait: 0, phase: 0, phaseT: 0, superAt: null, fn: null });
    s.next = pickFunction(s);
    return s;
  }

  function pickFunction(s) {
    const lang = s.langs[s.n % s.langs.length];
    const groups = s.packs[lang + '#g'] || (s.packs[lang + '#g'] = byEffect(s.packs[lang]));
    let effect;
    if (s.effects) effect = s.effects[s.n % s.effects.length];
    else { const all = ['flood', 'jitter', 'jobs', 'gc']; effect = all[Math.floor(s.r() * all.length)]; }
    const list = groups[effect];
    let pool = s.tiers.map((i) => list[Math.min(i, list.length - 1)]).filter((f) => !s.used.has(f.id));
    if (!pool.length) { for (const f of list) s.used.delete(f.id); pool = s.tiers.map((i) => list[Math.min(i, list.length - 1)]); }
    const f = pool[Math.floor(s.r() * pool.length)];
    s.used.add(f.id);
    s.n++;
    return Object.assign({ lang, indent: s.packs[lang].indent }, f);
  }

  function startFunction(m, s) {
    if (s.phaseDue && !s.phased) { // the queued function was picked in the old language: pick again
      s.phased = true; s.langs = s.phase.langs; s.n = 0; s.next = pickFunction(s);
      m.events.push({ type: 'phase', side: m.sides.indexOf(s), langs: s.langs });
    }
    s.fn = s.next; s.next = pickFunction(s);
    s.li = 0; s.col = s.autoIndent ? lead(s.fn.lines[0]) : 0; s.fnErr = 0; s.fnStart = m.t;
    s.lang = s.fn.lang;
    m.events.push({ type: 'function', side: m.sides.indexOf(s) });
  }

  /* mode: 'versus' | 'boss' | 'assignment'. assignment: {quota, timeMs|null}. rate: passive load per idle second per side
     at level 1 (m.level only rises in a duel).
     timeMs: the round timer of a versus or boss round (null or absent: no limit); m.left counts it down. */
  function makeMatch(o) {
    const timed = o.mode !== 'assignment' && o.timeMs > 0;
    const m = { mode: o.mode, sides: o.sides, rate: o.rate, t: 0, level: 1, state: 'countdown', events: [], result: null,
      timeMs: timed ? o.timeMs : null, left: timed ? o.timeMs : null,
      assign: o.assign ? { quota: o.assign.quota, done: 0, timeMs: o.assign.timeMs, left: o.assign.timeMs, samples: [] } : null };
    return m;
  }
  const opponent = (m, s) => (m.mode === 'assignment' ? null : m.sides.find((x) => x !== s));

  function perk(s, key) { const L = LANG[s.lang]; return s.perks && L ? L[key] : undefined; }

  // Load the rival sent. Rust's perk takes 5 off the first one after a clean completion.
  function hostile(m, s, amount, why) {
    if (s.shield) { amount = Math.max(0, amount - LANG.rust.shield); s.shield = false; m.events.push({ type: 'shield', side: m.sides.indexOf(s) }); }
    addLoad(s, amount);
    m.events.push({ type: 'hit', side: m.sides.indexOf(s), amount, why });
    gain(m, s, RULES.odHit); // comeback
    return amount;
  }

  // Overdrive: fills only in a duel, stops at full and says so once; an AI side then picks a moment to fire.
  function gain(m, s, v) {
    if (m.mode === 'assignment' || m.state !== 'play' || s.crashed || s.od >= RULES.odMax) return;
    s.od = Math.min(RULES.odMax, s.od + v);
    if (s.od < RULES.odMax) return;
    m.events.push({ type: 'overdrive', side: m.sides.indexOf(s) });
    if (s.ai) { const [a, b] = RULES.superDelay; s.ai.superAt = m.t + a + s.r() * (b - a); }
  }

  /* Fire side i's special (Ctrl+Enter, or the AI when its moment comes). Only with a full bar: 30 load to the rival
     through hostile() (so a Rust shield still blunts it), 15 off your own load, and your own jitter and jobs end. */
  function special(m, i) {
    const s = m.sides[i], opp = opponent(m, s);
    if (m.state !== 'play' || s.crashed || s.od < RULES.odMax || !opp || opp.crashed) return false;
    s.od = 0; if (s.ai) s.ai.superAt = null;
    const amount = hostile(m, opp, RULES.superHit, 'special');
    addLoad(s, -RULES.superClear); s.timed = {};
    m.events.push({ type: 'special', side: i, name: s.special, amount, clear: RULES.superClear });
    return true;
  }
  function addLoad(s, v) {
    s.load = clamp(s.load + v); if (s.load > s.stats.peak) s.stats.peak = s.load;
    if (s.phase && s.load >= s.phase.at) s.phaseDue = true; // remembered even if a completion cools it again before the next pick
  }

  function applyTimed(m, from, to, kind) {
    const t = m.t, other = kind === 'jitter' ? 'jobs' : 'jitter';
    const cur = to.timed[kind], oth = to.timed[other];
    const active = cur && cur.until > t, otherActive = oth && oth.until > t;
    const ms = kind === 'jitter' ? RULES.jitterMs : RULES.jobsMs;
    let ok = false, fresh = false;
    if (active && !to.refreshed[kind] && !otherActive) { cur.until = t + ms; to.refreshed[kind] = true; ok = true; }
    else if (!active && !otherActive && t >= to.cooldownUntil) {
      to.timed[kind] = { until: t + ms, start: t, next: t + 1000 };
      to.cooldownUntil = t + RULES.cooldownMs; to.refreshed = {}; ok = fresh = true;
    }
    const i = m.sides.indexOf(to);
    if (!ok) { from.stats.blocked++; m.events.push({ type: 'blocked', side: i, kind }); hostile(m, to, RULES.blocked, 'blocked'); return; }
    m.events.push({ type: 'timed', side: i, kind, until: to.timed[kind].until, fresh });
    if (kind === 'jitter' && fresh && perk(from, 'jitterHit')) hostile(m, to, perk(from, 'jitterHit'), 'jitter');
  }

  function complete(m, s) {
    const i = m.sides.indexOf(s), fn = s.fn, clean = s.fnErr === 0;
    let clear = perk(s, 'clear') || RULES.clear;
    if (clean && perk(s, 'cleanBonus')) clear += perk(s, 'cleanBonus');
    if (clean) { s.cleanStreak++; s.goCount++; if (perk(s, 'every3') && s.goCount % 3 === 0) clear += perk(s, 'every3'); }
    else { s.cleanStreak = 0; s.goCount = 0; }
    if (clean && perk(s, 'shield')) s.shield = true;
    addLoad(s, -clear);
    s.stats.functions++; if (clean) s.stats.clean++;
    s.stats.times.push({ id: fn.id, lang: fn.lang, ms: m.t - s.fnStart, errors: s.fnErr });
    s.stats.sent[fn.effect] = (s.stats.sent[fn.effect] || 0) + 1;
    m.events.push({ type: 'complete', side: i, effect: fn.effect, clean, clear, fn, chain: clean ? s.cleanStreak : 0 });
    if (clean) gain(m, s, RULES.odClean + (perk(s, 'odClean') || 0) + (s.cleanStreak >= 2 ? Math.min(RULES.odLink * s.cleanStreak, RULES.odLinkCap) : 0));
    const opp = opponent(m, s);
    if (clean && s.cleanStreak >= 2) { // the chain bonus hits the rival, or cools you when there is none
      const bonus = RULES.chain * Math.min(s.cleanStreak - 1, RULES.chainMax);
      m.events.push({ type: 'combo', side: i, n: s.cleanStreak, bonus });
      if (opp && !opp.crashed) hostile(m, opp, bonus, 'combo'); else addLoad(s, -bonus);
    }
    if (fn.effect === 'gc') { addLoad(s, -RULES.gcExtra); m.events.push({ type: 'gc', side: i }); }
    else if (opp && !opp.crashed) {
      if (fn.effect === 'flood') hostile(m, opp, perk(s, 'flood') || RULES.flood, 'flood');
      else applyTimed(m, s, opp, fn.effect);
    } else if (m.assign) { m.assign.done++; m.assign.samples.push({ title: fn.title, sample: fn.sample, purpose: fn.purpose }); }
    startFunction(m, s);
  }

  // What the side must press next: a character, 'Tab' (one indentation step) or 'Enter'.
  function expected(s) {
    const line = s.fn.lines[s.li];
    if (s.col >= line.length) return 'Enter';
    if (s.col < lead(line)) return 'Tab';
    return line[s.col];
  }

  /* One physical press. k: a single character, 'Tab' or 'Enter'. repeat: key auto-repeat (errors ignored). */
  function key(m, i, k, repeat) {
    const s = m.sides[i];
    if (m.state !== 'play' || s.crashed || !s.fn) return false;
    const line = s.fn.lines[s.li], ind = lead(line);
    let ok = false;
    if (k === 'Enter' || k === '\n') {
      if (s.col >= line.length) {
        ok = true;
        if (s.li + 1 >= s.fn.lines.length) { s.stats.keys++; s.lastKey = m.t; complete(m, s); return true; }
        s.li++; s.col = s.autoIndent ? lead(s.fn.lines[s.li]) : 0;
      }
    } else if (k === 'Tab' || k === '\t') {
      if (s.col < ind) { s.col = Math.min(ind, s.col + (s.fn.indent - (s.col % s.fn.indent))); ok = true; }
    } else if (s.col < line.length && line[s.col] === k) { s.col++; ok = true; }
    // per key over the language's ease, so a fast-to-type language (Prompt) does not fill the bar sooner per second
    if (ok) { s.stats.keys++; s.lastKey = m.t; m.events.push({ type: 'key', side: i }); gain(m, s, RULES.odKey / ease(s.lang)); return true; }
    if (repeat) return false;
    let pen = 0;
    if (s.hardcore) { pen = perk(s, 'wrong') || RULES.wrong; if (s.col < ind && perk(s, 'indentErr')) pen += perk(s, 'indentErr'); }
    addLoad(s, pen); s.fnErr++; s.stats.errors++; s.cleanStreak = 0; s.goCount = 0;
    m.events.push({ type: 'error', side: i, amount: pen });
    return false;
  }

  function wrongKey(s) { const pool = 'asdfjkl;eriouwnm,.()[]{}'; return pool[Math.floor(s.r() * pool.length)]; }

  // AI typist: steady, bursts (Iris) or uneven. ai: {cps, err, rhythm}.
  function aiStep(m, i, dt) {
    const s = m.sides[i], ai = s.ai;
    if (ai.superAt != null && m.t >= ai.superAt) special(m, i);
    if (ai.rhythm === 'bursts') {
      ai.phaseT += dt;
      const len = ai.phase ? 900 : 1600;
      if (ai.phaseT >= len) { ai.phaseT = 0; ai.phase = ai.phase ? 0 : 1; }
      if (ai.phase) { if (ai.acc < 0) ai.acc = Math.min(0, ai.acc + dt); return; } // pausing (still reading a new function)
    }
    ai.acc += dt;
    if (ai.fn !== s.fn && s.fn) { ai.fn = s.fn; ai.acc -= RULES.readMs + RULES.readPerChar * cost(s.fn) / ease(s.lang); } // reads it first
    let guard = 0;
    while (ai.acc >= ai.wait && guard++ < 20 && !s.crashed && m.state === 'play') {
      ai.acc -= ai.wait;
      const speed = (ai.rhythm === 'bursts' ? ai.cps * 1.55 : ai.cps) * ease(s.lang);
      const jitter = ai.rhythm === 'uneven' ? 0.55 + s.r() * 0.9 : 0.85 + s.r() * 0.3;
      ai.wait = (1000 / speed) * jitter;
      const want = expected(s);
      if (want === 'Enter' && s.li + 1 < s.fn.lines.length) ai.wait += 120; // reads the next line
      if (s.r() < ai.err && want !== 'Tab') { key(m, i, wrongKey(s) === want ? '~' : wrongKey(s), false); ai.wait += RULES.errPauseMs; }
      else key(m, i, want, false);
    }
  }

  /* Advance dt ms. Inputs that arrived since the last tick resolve together; crashes are checked after. */
  function tick(m, dt) {
    if (m.state === 'over') return;
    if (m.state === 'countdown') {
      m.t += dt;
      if (m.t >= RULES.countdownMs) { m.state = 'play'; m.t = 0; m.sides.forEach((s) => startFunction(m, s)); m.events.push({ type: 'go' }); }
      return;
    }
    m.t += dt;
    if (m.mode !== 'assignment') {
      const lv = 1 + Math.floor(m.t / RULES.levelMs);
      if (lv > m.level) { m.level = lv; m.events.push({ type: 'level', level: lv }); }
    }
    m.sides.forEach((s, i) => { if (s.ai && !s.crashed) aiStep(m, i, dt); });
    const rate = m.rate * (1 + (m.level - 1) * RULES.levelUp);
    for (const s of m.sides) {
      if (s.crashed) continue;
      const idle = m.t - s.lastKey > RULES.idleMs; // the passive load only builds while the side is not typing
      if (idle) s.stats.idleMs += dt;
      addLoad(s, idle ? (rate * dt) / 1000 : 0);
      const j = s.timed.jobs;
      while (j && j.next <= j.until && j.next <= m.t) { j.next += 1000; hostile(m, s, RULES.jobsPerSec, 'jobs'); }
    }
    const crashed = m.sides.filter((s) => !s.crashed && s.load >= RULES.max);
    crashed.forEach((s) => { s.crashed = true; m.events.push({ type: 'crash', side: m.sides.indexOf(s) }); });
    if (m.mode === 'assignment') {
      const a = m.assign, s = m.sides[0];
      if (s.crashed) return end(m, { winner: -1, reason: 'crash' });
      if (a.done >= a.quota) return end(m, { winner: 0, reason: 'quota' });
      if (a.left != null) { a.left -= dt; if (a.left <= 0) { a.left = 0; return end(m, { winner: -1, reason: 'deadline' }); } }
      return;
    }
    const down = m.sides.map((s) => s.crashed);
    if (down[0] && down[1]) return end(m, { winner: null, reason: 'double' });
    if (down[0] || down[1]) return end(m, { winner: down[0] ? 1 : 0, reason: 'crash' });
    if (m.left != null) {
      m.left = Math.max(0, m.left - dt);
      if (!m.left) { const d = m.sides[0].load - m.sides[1].load; return end(m, { winner: Math.abs(d) <= RULES.drawWithin ? null : d < 0 ? 0 : 1, reason: 'time' }); }
    }
  }
  function end(m, result) { m.state = 'over'; m.result = result; m.events.push({ type: 'over', result }); }

  const api = { RULES, LANG, EFFECTS, OFFENSIVE, rng, hash, lead, cost, byEffect, makeSide, makeMatch, key, special, tick, expected };
  if (typeof module === 'object' && module.exports) module.exports = api; else (root.PS = root.PS || {}).Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
