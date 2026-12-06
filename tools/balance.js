#!/usr/bin/env node
/* Panic State balance simulator: AI-vs-AI matches with no browser, run through the real engine (js/core/engine.js).
   Usage and how to read the output: tools/balance.md. Also loadable as a module (tests/balance.test.js). */
'use strict';
const fs = require('fs');
const path = require('path');

global.window = global;
const ROOT = path.join(__dirname, '..');
const PACK_DIR = path.join(ROOT, 'js/core/packs');
for (const f of fs.readdirSync(PACK_DIR).filter((f) => f.endsWith('.js')).sort()) require(path.join(PACK_DIR, f));
const E = require(path.join(ROOT, 'js/core/engine.js'));
const R = require(path.join(ROOT, 'js/core/roster.js'));
const T = require(path.join(ROOT, 'js/core/tuning.js'));
const EFFECTS = ['flood', 'jitter', 'jobs', 'gc'];

// Only packs the engine can play: every effect present (a pack still being written is skipped, not fatal).
function playablePacks() {
  const out = {};
  for (const [k, p] of Object.entries((window.PS && window.PS.PACKS) || {})) {
    if (k.includes('#') || !p || !Array.isArray(p.functions)) continue;
    const g = E.byEffect(p);
    if (EFFECTS.every((e) => g[e].length)) out[k] = p;
  }
  return out;
}

/* ---------- overrides: merged into the engine and roster tables by js/core/tuning.js, undone by restore() ---------- */
// overrides: {rules:{...}, lang:{c:{flood:15}}, versus, skill, rhythm, boss} and/or ['rules.flood=14', ...]. Returns a restore function.
const applyOverrides = (json, sets) => T.apply({ E, R }, json, sets);

/* ---------- one round and one match ---------- */

function newAcc() { return { rounds: 0, ms: 0, functions: 0, clean: 0, sent: 0, blocked: 0, peak: 0, chainSum: 0, chains: 0, chain2: 0, chainMax: 0, specials: 0, timeouts: 0, levelSum: 0, idleMs: 0 }; }

function playRound(cfg, packs, o, seed, round) {
  const T_ = o.tiers || R.VS_TIERS, tiers = T_[Math.min(round, T_.length) - 1]; // as js/ui/match.js beginRound() for versus
  const sides = cfg.map((c, i) => E.makeSide({ char: c.char, langs: c.langs || [c.lang], packs, perks: c.perks, ai: Object.assign({}, c.ai),
    special: (R.CHARS[c.char] || {}).special, seed: seed + i * 7919, tiers, hardcore: o.hardcore,
    phase: (R.CHARS[c.char] || {}).phase || null })); // HALCYON's assembly phase, as js/ui/match.js gives every AI side
  const m = E.makeMatch({ mode: 'versus', sides, rate: o.rate, timeMs: o.timeMs }); // timeMs is ignored by an engine without a timer
  const run = sides.map(() => ({ chain: 0, specials: 0 }));
  const capMs = (o.timeMs || 600000) + E.RULES.countdownMs + 5000; // guard for an engine without a timer
  let t = 0;
  while (m.state !== 'over' && t < capMs) {
    E.tick(m, o.dt); t += o.dt;
    for (const ev of m.events) {
      if (ev.type === 'complete' && ev.clean) run[ev.side].chain = Math.max(run[ev.side].chain, ev.chain || 0);
      else if (ev.type === 'special') run[ev.side].specials++;
    }
    m.events.length = 0;
  }
  const result = m.result || { winner: null, reason: 'stalled' };
  return { result, ms: m.t, level: m.level, sides: sides.map((s, i) => ({ stats: s.stats, ...run[i] })) };
}

// Best of `rounds` (first to ceil(rounds/2) round wins; a drawn round does not count, capped at rounds*3 rounds).
function playMatch(a, b, packs, o, seed) {
  const need = Math.ceil(o.rounds / 2), wins = [0, 0], accs = [newAcc(), newAcc()];
  let round = 0;
  while (wins[0] < need && wins[1] < need && round < o.rounds * 3) {
    round++;
    const r = playRound([a, b], packs, o, E.hash(`${seed}:${round}`), round);
    if (r.result.winner != null) wins[r.result.winner]++;
    r.sides.forEach((s, i) => {
      const A = accs[i], st = s.stats;
      A.rounds++; A.ms += r.ms; A.functions += st.functions; A.clean += st.clean; A.blocked += st.blocked; A.peak += st.peak;
      A.sent += ['flood', 'jitter', 'jobs'].reduce((n, e) => n + (st.sent[e] || 0), 0);
      if (s.chain) { A.chainSum += s.chain; A.chains++; } if (s.chain >= 2) A.chain2++; A.chainMax = Math.max(A.chainMax, s.chain);
      A.specials += s.specials; if (r.result.reason === 'time') A.timeouts++; A.levelSum += r.level; A.idleMs += st.idleMs;
    });
  }
  return { winner: wins[0] > wins[1] ? 0 : wins[1] > wins[0] ? 1 : null, wins, accs, rounds: round };
}

/* ---------- a whole run ---------- */
function profile(char, o) {
  const c = R.CHARS[char] || {}, rhythm = c.rhythm || 'steady';
  if (o.profiles) { // the boss profile when the character is a boss, else the versus rival on Normal
    const b = R.BOSS_AI[char], sk = R.SKILL.normal.m; // as js/ui/match.js on Normal (without the boss's chapter bonus)
    return b ? { cps: b[0] * sk, err: b[1] / sk, rhythm: b[2] } : { cps: T.VS_AI.cps * sk, err: T.VS_AI.err / sk, rhythm };
  }
  return { cps: o.cps, err: o.err, rhythm: o.rhythm };
}

function entrants(o, packs) {
  const all = Object.keys(packs);
  const langs = o.langs ? o.langs.filter((l) => packs[l]) : all;
  if (o.langs && langs.length < o.langs.length) console.error(`skipped (no playable pack): ${o.langs.filter((l) => !packs[l]).join(', ')}`);
  if (!o.chars) return langs.map((l) => ({ id: l, lang: l, char: 'mina', ai: { cps: o.cps, err: o.err, rhythm: o.rhythm } }));
  const chars = o.chars === true ? R.ROSTER : o.chars;
  return chars.flatMap((ch) => {
    const ls = o.langs ? langs : [R.CHARS[ch] && R.CHARS[ch].lang].filter((l) => packs[l]);
    return ls.map((l) => ({ id: ls.length > 1 || o.langs ? `${ch}/${l}` : ch, lang: l, char: ch, ai: profile(ch, o) }));
  });
}

function run(opts) {
  const o = Object.assign({ runs: 100, rounds: 3, seed: 1, dt: 50, rhythm: 'steady', pressure: 'standard', timer: E.RULES.roundMs / 1000, rival: 'normal' }, opts);
  if (!R.SKILL[o.rival]) throw new Error(`unknown rival ${o.rival} (${Object.keys(R.SKILL).join('|')})`);
  const pr = R.PRESSURE[o.pressure];
  if (!pr) throw new Error(`unknown pressure ${o.pressure} (${Object.keys(R.PRESSURE).join('|')})`);
  o.rate = o.rate != null ? o.rate : pr.vs; o.timeMs = o.timer === 'off' || !o.timer ? null : o.timer * 1000;
  const restore = applyOverrides(o.override, o.set);
  if (o.cps == null) o.cps = T.VS_AI.cps; // the equal typist is the Normal versus rival, overrides included
  if (o.err == null) o.err = T.VS_AI.err;
  try {
    if (o.human) {
      const packs = playablePacks(), t0 = process.hrtime.bigint();
      const res = o.campaign ? { campaign: runCampaign(o, packs) } : runHuman(o, packs);
      return Object.assign({ options: { runs: o.runs, rounds: o.rounds, seed: o.seed, pressure: o.pressure, rate: o.rate, hardcore: !!o.hardcore, timer: o.timer, dt: o.dt,
        tiers: o.tiers || R.VS_TIERS, human: o.human, rival: o.rival, override: o.override || null, set: o.set || [] }, seconds: +(Number(process.hrtime.bigint() - t0) / 1e9).toFixed(2) }, res);
    }
    const packs = playablePacks(), ents = entrants(o, packs);
    if (ents.length < 2) throw new Error('need at least two entrants');
    const ids = ents.map((e) => e.id), N = ids.length;
    const wins = ids.map(() => ids.map(() => 0)), games = ids.map(() => ids.map(() => 0)), draws = ids.map(() => 0);
    const acc = ids.map(() => newAcc());
    const t0 = process.hrtime.bigint();
    let matches = 0;
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      const pairSeed = E.hash(`${o.seed}:${ids[i]}:${ids[j]}`);
      for (let k = 0; k < o.runs; k++) {
        const flip = k % 2 === 1; // alternate sides so side 0's first move is no one's edge
        const [x, y] = flip ? [j, i] : [i, j];
        const r = playMatch(ents[x], ents[y], packs, o, E.hash(`${pairSeed}:${k}`));
        matches++; games[i][j]++; games[j][i]++;
        if (r.winner == null) { draws[i]++; draws[j]++; } else { const w = r.winner === 0 ? x : y; wins[w][w === x ? y : x]++; }
        [x, y].forEach((e, s) => { const A = acc[e], B = r.accs[s]; for (const key in A) A[key] = key === 'chainMax' ? Math.max(A[key], B[key]) : A[key] + B[key]; });
      }
    }
    const secs = Number(process.hrtime.bigint() - t0) / 1e9;
    const matrix = ids.map((_, i) => ids.map((_, j) => (i === j || !games[i][j] ? null : +(100 * wins[i][j] / games[i][j]).toFixed(1))));
    const per = ids.map((id, i) => {
      const A = acc[i], g = games[i].reduce((a, b) => a + b, 0), w = wins[i].reduce((a, b) => a + b, 0), rd = A.rounds || 1;
      return { id, lang: ents[i].lang, winRate: +(100 * w / g).toFixed(1), draws: draws[i], matches: g,
        roundS: +(A.ms / rd / 1000).toFixed(1), functions: +(A.functions / rd).toFixed(1), cleanPct: +(100 * A.clean / (A.functions || 1)).toFixed(1),
        sent: +(A.sent / rd).toFixed(1), blocked: +(A.blocked / rd).toFixed(2), peak: +(A.peak / rd).toFixed(1),
        chainAvg: +(A.chainSum / (A.chains || 1)).toFixed(1), chain2Pct: +(100 * A.chain2 / rd).toFixed(1), chainMax: A.chainMax, specials: +(A.specials / rd).toFixed(2), timeoutPct: +(100 * A.timeouts / rd).toFixed(1), idleS: +(A.idleMs / rd / 1000).toFixed(1) };
    });
    const ranked = per.slice().sort((a, b) => b.winRate - a.winRate);
    const equal = !o.profiles;
    ranked.forEach((p) => { p.flag = equal && (p.winRate < 40 || p.winRate > 60); });
    return { options: { runs: o.runs, rounds: o.rounds, seed: o.seed, pressure: o.pressure, rate: o.rate, hardcore: !!o.hardcore, timer: o.timer, dt: o.dt, tiers: o.tiers || R.VS_TIERS,
      skill: o.profiles ? 'profiles' : { cps: o.cps, err: o.err, rhythm: o.rhythm }, override: o.override || null, set: o.set || [] },
      engine: { timer: 'roundMs' in E.RULES, specials: typeof E.special === 'function', perks: Object.keys(E.LANG) },
      ids, matrix, per, ranked, summary: dominates(ranked, matrix, ids, equal), matches, seconds: +secs.toFixed(2), perSecond: Math.round(matches / secs) };
  } finally { restore(); }
}

function dominates(ranked, matrix, ids, equal) {
  const top = ranked[0], low = ranked[ranked.length - 1];
  let worst = null;
  matrix.forEach((row, i) => row.forEach((v, j) => { if (v != null && (!worst || v > worst.v)) worst = { v, a: ids[i], b: ids[j] }; }));
  const flagged = ranked.filter((p) => p.flag).map((p) => `${p.id} ${p.winRate}%`);
  return `${top.id} dominates (${top.winRate}% overall), ${low.id} trails (${low.winRate}%); the most lopsided pairing is ${worst.a} over ${worst.b} at ${worst.v}%.` +
    (equal ? (flagged.length ? ` Outside 40-60%: ${flagged.join(', ')}.` : ' Everything is inside 40-60%.') : '');
}

/* ---------- a human against the game's rival (--human), and the campaign (--human --campaign) ---------- */
// Per-round averages of one side's accumulator.
function avgs(A, matches) {
  const rd = A.rounds || 1;
  return { roundS: +(A.ms / rd / 1000).toFixed(1), matchS: +(A.ms / (matches || 1) / 1000).toFixed(1), functions: +(A.functions / rd).toFixed(1),
    cleanPct: +(100 * A.clean / (A.functions || 1)).toFixed(1), sent: +(A.sent / rd).toFixed(1), peak: +(A.peak / rd).toFixed(1),
    chain2Pct: +(100 * A.chain2 / rd).toFixed(1), specials: +(A.specials / rd).toFixed(2), timeoutPct: +(100 * A.timeouts / rd).toFixed(1),
    level: +(A.levelSum / rd).toFixed(1), idleS: +(A.idleMs / rd / 1000).toFixed(1) };
}
// The versus rival at a skill, as js/ui/match.js startVersus() builds it.
const rivalAI = (skill) => { const sk = R.SKILL[skill].m; return { cps: T.VS_AI.cps * sk, err: T.VS_AI.err / sk, rhythm: 'steady' }; };
const hitsToCrash = () => ({ floods: +((E.RULES.max - E.RULES.start) / E.RULES.flood).toFixed(1), specials: +((E.RULES.max - E.RULES.start) / E.RULES.superHit).toFixed(1) });

/* Side 0 is the human profile (o.human: {cps, err, rhythm}), side 1 the versus rival at o.rival. The human plays through
   the engine's AI typist, which pauses to read each function and after each typo like a person (RULES.readMs, errPauseMs).
   Each human language plays `runs` matches, its rivals taking every language in turn. */
function runHuman(o, packs) {
  const langs = o.langs ? o.langs.filter((l) => packs[l]) : Object.keys(packs), rival = rivalAI(o.rival);
  const hum = newAcc(), riv = newAcc(), rows = [];
  let matches = 0, wins = 0, rounds = 0, roundWins = 0;
  for (const hl of langs) {
    let w = 0;
    for (let k = 0; k < o.runs; k++) {
      const rl = langs[k % langs.length];
      const r = playMatch({ lang: hl, char: 'mina', ai: o.human }, { lang: rl, char: 'mina', ai: rival }, packs, o, E.hash(`${o.seed}:h:${hl}:${k}`));
      matches++; rounds += r.rounds; roundWins += r.wins[0]; if (r.winner === 0) { w++; wins++; }
      [hum, riv].forEach((A, i) => { const B = r.accs[i]; for (const key in A) A[key] = key === 'chainMax' ? Math.max(A[key], B[key]) : A[key] + B[key]; });
    }
    rows.push({ lang: hl, winRate: +(100 * w / o.runs).toFixed(1) });
  }
  return { matches, winRate: +(100 * wins / matches).toFixed(1), roundWinRate: +(100 * roundWins / rounds).toFixed(1), rows,
    human: avgs(hum, matches), rival: Object.assign(avgs(riv, matches), rival), hits: hitsToCrash() };
}

function shuffle(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const levelSeed = (ci, n) => E.hash(R.CHAPTERS[ci].id + ':' + n);

/* Every chapter's assignments 1-9 and its boss, played by the human profile. Levels, rates, deadlines and bosses are
   built as in js/ui/match.js startLevel() (keep the two in step). runs: tries per level and boss matches per chapter. */
function runCampaign(o, packs) {
  const pr = R.PRESSURE[o.pressure], sk = R.SKILL[o.rival].m;
  return R.CHAPTERS.map((ch, ci) => {
    const mixed = ch.lang === 'mixed', row = { chapter: ch.id, levels: [], boss: null };
    for (let n = 1; n <= 9; n++) {
      const L = R.LEVELS[n], order = mixed ? shuffle(R.CAMPAIGN_LANGS.slice(), E.rng(levelSeed(ci, n))) : [ch.lang];
      const avg = (lang) => { const g = E.byEffect(packs[lang]); let s = 0, k = 0; for (const e of E.OFFENSIVE) for (const t of L.tiers) { s += E.cost(g[e][Math.min(t, g[e].length - 1)]); k++; } return s / k; };
      const cost = order.reduce((a, l) => a + avg(l), 0) / order.length, cps = L.cps * (1 + ci * .03);
      const timeMs = L.practice ? null : Math.round(((L.quota * cost) / cps + 12) / 5) * 5000;
      const rate = o.pressure === 'design' && !L.practice ? pr.as : L.rate * pr.as * (1 + ci * .04);
      let pass = 0, left = 0, peak = 0;
      for (let k = 0; k < o.runs; k++) {
        const effects = shuffle(['flood', 'jitter', 'jobs', 'flood', 'gc', 'jitter', 'jobs', 'gc'], E.rng(levelSeed(ci, n)));
        const s = E.makeSide({ char: 'mina', langs: order, packs, ai: Object.assign({}, o.human), tiers: L.tiers, effects, perks: !!L.lesson,
          seed: E.hash(`${o.seed}:c:${ci}:${n}:${k}`), hardcore: o.hardcore });
        const m = E.makeMatch({ mode: 'assignment', sides: [s], rate, assign: { quota: L.quota, timeMs } });
        for (let t = 0; m.state !== 'over' && t < 900000; t += o.dt) E.tick(m, o.dt);
        if (m.result && m.result.winner === 0) { pass++; if (timeMs) left += m.assign.left / timeMs; }
        peak += s.stats.peak;
      }
      row.levels.push({ n, pass: +(100 * pass / o.runs).toFixed(1), leftPct: +(100 * left / (pass || 1)).toFixed(1), peak: +(peak / o.runs).toFixed(1), timeS: timeMs && timeMs / 1000, rate: +rate.toFixed(2) });
    }
    const [cps, err, rhythm] = R.BOSS_AI[ch.boss];
    const bossLangs = mixed ? shuffle(R.CAMPAIGN_LANGS.slice(), E.rng(levelSeed(ci, 11))) : [ch.lang];
    const player = { char: 'mina', lang: ch.lang, langs: mixed ? shuffle(R.CAMPAIGN_LANGS.slice(), E.rng(levelSeed(ci, 10))) : [ch.lang], ai: o.human, perks: true };
    const boss = { char: ch.boss, lang: bossLangs[0], langs: bossLangs, ai: { cps: cps * sk * (1 + ci * .02), err: err / sk, rhythm }, perks: true };
    const ob = o; // a boss duel uses the versus tiers, as js/ui/match.js beginRound()
    let w = 0; const acc = newAcc();
    for (let k = 0; k < o.runs; k++) {
      const r = playMatch(player, boss, packs, ob, E.hash(`${o.seed}:b:${ci}:${k}`));
      if (r.winner === 0) w++;
      for (const key in acc) acc[key] = key === 'chainMax' ? Math.max(acc[key], r.accs[0][key]) : acc[key] + r.accs[0][key];
    }
    row.boss = Object.assign({ id: ch.boss, winRate: +(100 * w / o.runs).toFixed(1) }, avgs(acc, o.runs));
    return row;
  });
}

/* ---------- text output ---------- */
function table(head, rows) {
  const w = head.map((h, i) => Math.max(String(h).length, ...rows.map((r) => String(r[i]).length)));
  const line = (r) => r.map((c, i) => (i ? String(c).padStart(w[i]) : String(c).padEnd(w[i]))).join('  ');
  return [line(head), w.map((n) => '-'.repeat(n)).join('  '), ...rows.map(line)].join('\n');
}
function humanText(r) {
  const o = r.options, h = o.human, out = [`Panic State, a human (${h.cps} keys/s, ${h.err} errors, ${h.rhythm}) against the ${o.rival} rival, seed ${o.seed}, ${o.runs} runs, pressure ${o.pressure}${o.hardcore ? ', hardcore' : ''}, timer ${o.timer || 'off'}`];
  if (o.set.length || o.override) out.push(`overrides: ${[o.override ? JSON.stringify(o.override) : '', ...o.set].filter(Boolean).join(' ')}`);
  if (r.campaign) {
    out.push('', 'Assignments: pass % / share of the clock left when passed (%), then the boss (best of 3)');
    out.push(table(['', ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `L${n}`), 'boss', 'win%', 'round s', 'fns'],
      r.campaign.map((c) => [c.chapter, ...c.levels.map((l) => `${l.pass}/${l.leftPct}`), c.boss.id, c.boss.winRate, c.boss.roundS, c.boss.functions])));
  } else {
    out.push('', `Human wins ${r.winRate}% of matches and ${r.roundWinRate}% of rounds. By the human's language: ${r.rows.map((x) => `${x.lang} ${x.winRate}`).join(', ')}.`);
    out.push(table(['per round', 'fns', 'clean%', 'sent', 'specials', 'peak', 'idle s', 'round s', 'match s', 'level', 'timeout%'],
      [['human', r.human], [`rival ${r.rival.cps.toFixed(2)}/${r.rival.err.toFixed(3)}`, r.rival]].map(([n, a]) => [n, a.functions, a.cleanPct, a.sent, a.specials, a.peak, a.idleS, a.roundS, a.matchS, a.level, a.timeoutPct])));
    out.push(`A fresh machine crashes after ${r.hits.floods} plain floods or ${r.hits.specials} specials.`);
  }
  out.push(`${r.seconds} s.`);
  return out.join('\n');
}
function text(r) {
  if (r.options.human) return humanText(r);
  const o = r.options, sk = typeof o.skill === 'string' ? o.skill : `cps ${o.skill.cps}, err ${o.skill.err}, ${o.skill.rhythm}`;
  const out = [];
  out.push(`Panic State balance: ${r.matches} matches (${o.runs} per pairing, best of ${o.rounds}), seed ${o.seed}, pressure ${o.pressure}${o.rate != null ? ` (rate ${o.rate})` : ''}${o.hardcore ? ', hardcore' : ''}, timer ${o.timer || 'off'}, skill ${sk}`);
  if (o.set.length || o.override) out.push(`overrides: ${[o.override ? JSON.stringify(o.override) : '', ...o.set].filter(Boolean).join(' ')}`);
  out.push(`engine: round timer ${r.engine.timer ? 'yes' : 'no'}, specials ${r.engine.specials ? 'yes' : 'no'}, perks for ${r.engine.perks.join(' ')}`, '');
  out.push('Win rate, row beats column (%)');
  out.push(table(['', ...r.ids], r.ids.map((id, i) => [id, ...r.matrix[i].map((v) => (v == null ? '--' : v.toFixed(1)))])), '');
  out.push('Per entrant, averages per round');
  out.push(table(['', 'win%', 'round s', 'fns', 'clean%', 'sent', 'blocked', 'peak', 'chain', 'chain2%', 'max', 'specials', 'timeout%', ''],
    r.ranked.map((p) => [p.id, p.winRate.toFixed(1), p.roundS, p.functions, p.cleanPct, p.sent, p.blocked, p.peak, p.chainAvg, p.chain2Pct, p.chainMax, p.specials, p.timeoutPct, p.flag ? '<- outside 40-60' : ''])), '');
  out.push(r.summary);
  out.push(`${r.matches} matches in ${r.seconds} s, ${r.perSecond} matches per second (${r.perSecond * 60} per minute).`);
  return out.join('\n');
}

/* ---------- command line ---------- */
function parseArgs(argv) {
  const o = { set: [] }, list = (v) => v.split(',').map((s) => s.trim()).filter(Boolean);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i], v = () => { if (i + 1 >= argv.length) throw new Error(`${a} needs a value`); return argv[++i]; };
    switch (a) {
      case '--runs': o.runs = +v(); break;
      case '--rounds': o.rounds = +v(); break;
      case '--langs': o.langs = list(v()); break;
      case '--chars': o.chars = argv[i + 1] && !argv[i + 1].startsWith('--') ? list(v()) : true; break;
      case '--matrix': o.chars = undefined; o.profiles = false; break;
      case '--skill': { const [c, e, r] = list(v()); o.cps = +c; if (e != null) o.err = +e; if (r) o.rhythm = r; break; }
      case '--profiles': o.profiles = true; break;
      case '--human': { const [c, e, r] = list(v()); o.human = { cps: +c, err: e != null ? +e : .05, rhythm: r || 'steady' }; break; }
      case '--rival': o.rival = v(); break;
      case '--campaign': o.campaign = true; break;
      case '--pressure': o.pressure = v(); break;
      case '--hardcore': o.hardcore = true; break;
      case '--timer': { const t = v(); o.timer = t === 'off' ? 'off' : +t; break; }
      case '--rate': o.rate = +v(); break; // passive load per second, instead of the pressure's
      case '--tiers': o.tiers = v().split('/').map((t) => list(t).map(Number)); break; // 0,1,2/1,2,3/2,3,4: round 1/2/3
      case '--seed': o.seed = +v(); break;
      case '--dt': o.dt = +v(); break;
      case '--json': o.json = true; break;
      case '--out': o.out = v(); break;
      case '--override': o.override = JSON.parse(fs.readFileSync(v(), 'utf8')); break;
      case '--set': o.set.push(v()); break;
      case '-h': case '--help': o.help = true; break;
      default: throw new Error(`unknown option ${a} (see tools/balance.md)`);
    }
  }
  if (o.profiles && !o.chars) o.chars = true; // profiles belong to characters
  if (o.campaign && !o.human) throw new Error('--campaign needs --human cps,err');
  return o;
}

if (require.main === module) {
  let o;
  try { o = parseArgs(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(2); }
  if (o.help) { console.log(fs.readFileSync(path.join(__dirname, 'balance.md'), 'utf8')); process.exit(0); }
  const r = run(o);
  if (o.out) fs.writeFileSync(o.out, JSON.stringify(r, null, 2));
  console.log(o.json ? JSON.stringify(r, null, 2) : text(r));
}

module.exports = { run, text, rivalAI, parseArgs, applyOverrides, playablePacks, E, R, T };
