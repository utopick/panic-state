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

/* ---------- overrides: merged into E.RULES and E.LANG, undone by restore() ---------- */
function parseValue(v) { try { return JSON.parse(v); } catch { return v; } }
function setPath(o, keys, v) {
  const head = keys[0].toLowerCase(), tbl = head === 'rules' ? E.RULES : head === 'lang' ? E.LANG : null;
  if (!tbl || keys.length < 2) throw new Error(`override must start with rules. or lang.: ${keys.join('.')}`);
  let t = tbl;
  for (const k of keys.slice(1, -1)) t = t[k] = t[k] && typeof t[k] === 'object' ? t[k] : {};
  o.push([t, keys[keys.length - 1], Object.prototype.hasOwnProperty.call(t, keys[keys.length - 1]), t[keys[keys.length - 1]]]);
  t[keys[keys.length - 1]] = v;
}
// overrides: {rules:{...}, lang:{c:{flood:15}}} and/or ['rules.flood=14', ...]. Returns a restore function.
function applyOverrides(json, sets) {
  const undo = [];
  const walk = (obj, keys) => {
    for (const [k, v] of Object.entries(obj)) {
      if (v && typeof v === 'object' && !Array.isArray(v)) walk(v, keys.concat(k)); else setPath(undo, keys.concat(k), v);
    }
  };
  if (json) walk(json, []);
  for (const s of sets || []) {
    const i = s.indexOf('=');
    if (i < 0) throw new Error(`--set needs key=value: ${s}`);
    setPath(undo, s.slice(0, i).split('.'), parseValue(s.slice(i + 1)));
  }
  return () => { for (const [t, k, had, v] of undo.reverse()) { if (had) t[k] = v; else delete t[k]; } };
}

/* ---------- one round and one match ---------- */
const TIERS = [[0, 1, 2], [1, 2, 3, 4], [2, 3, 4, 5]]; // as js/ui/match.js beginRound() for versus

function newAcc() { return { rounds: 0, ms: 0, functions: 0, clean: 0, sent: 0, blocked: 0, peak: 0, chainSum: 0, chains: 0, chainMax: 0, specials: 0, timeouts: 0 }; }

function playRound(cfg, packs, o, seed, round) {
  const tiers = TIERS[Math.min(round, 3) - 1];
  const sides = cfg.map((c, i) => E.makeSide({ char: c.char, langs: [c.lang], packs, ai: Object.assign({}, c.ai),
    special: (R.CHARS[c.char] || {}).special, seed: seed + i * 7919, tiers, hardcore: o.hardcore }));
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
  return { result, ms: m.t, sides: sides.map((s, i) => ({ stats: s.stats, ...run[i] })) };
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
      if (s.chain) { A.chainSum += s.chain; A.chains++; } A.chainMax = Math.max(A.chainMax, s.chain);
      A.specials += s.specials; if (r.result.reason === 'time') A.timeouts++;
    });
  }
  return { winner: wins[0] > wins[1] ? 0 : wins[1] > wins[0] ? 1 : null, wins, accs };
}

/* ---------- a whole run ---------- */
function profile(char, o) {
  const c = R.CHARS[char] || {}, rhythm = c.rhythm || 'steady';
  if (o.profiles) { // the boss profile when the character is a boss, else the versus rival on Normal
    const b = R.BOSS_AI[char];
    return b ? { cps: b[0], err: b[1], rhythm: b[2] } : { cps: 3.0, err: .035, rhythm };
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
  const o = Object.assign({ runs: 100, rounds: 3, seed: 1, dt: 50, cps: 3.0, err: .035, rhythm: 'steady', pressure: 'standard', timer: 99 }, opts);
  const pr = R.PRESSURE[o.pressure];
  if (!pr) throw new Error(`unknown pressure ${o.pressure} (${Object.keys(R.PRESSURE).join('|')})`);
  o.rate = pr.vs; o.timeMs = o.timer === 'off' || !o.timer ? null : o.timer * 1000;
  const restore = applyOverrides(o.override, o.set);
  try {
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
        chainAvg: +(A.chainSum / (A.chains || 1)).toFixed(1), chainMax: A.chainMax, specials: +(A.specials / rd).toFixed(2), timeoutPct: +(100 * A.timeouts / rd).toFixed(1) };
    });
    const ranked = per.slice().sort((a, b) => b.winRate - a.winRate);
    const equal = !o.profiles;
    ranked.forEach((p) => { p.flag = equal && (p.winRate < 40 || p.winRate > 60); });
    return { options: { runs: o.runs, rounds: o.rounds, seed: o.seed, pressure: o.pressure, hardcore: !!o.hardcore, timer: o.timer, dt: o.dt,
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

/* ---------- text output ---------- */
function table(head, rows) {
  const w = head.map((h, i) => Math.max(String(h).length, ...rows.map((r) => String(r[i]).length)));
  const line = (r) => r.map((c, i) => (i ? String(c).padStart(w[i]) : String(c).padEnd(w[i]))).join('  ');
  return [line(head), w.map((n) => '-'.repeat(n)).join('  '), ...rows.map(line)].join('\n');
}
function text(r) {
  const o = r.options, sk = typeof o.skill === 'string' ? o.skill : `cps ${o.skill.cps}, err ${o.skill.err}, ${o.skill.rhythm}`;
  const out = [];
  out.push(`Panic State balance: ${r.matches} matches (${o.runs} per pairing, best of ${o.rounds}), seed ${o.seed}, pressure ${o.pressure}${o.hardcore ? ', hardcore' : ''}, timer ${o.timer || 'off'}, skill ${sk}`);
  if (o.set.length || o.override) out.push(`overrides: ${[o.override ? JSON.stringify(o.override) : '', ...o.set].filter(Boolean).join(' ')}`);
  out.push(`engine: round timer ${r.engine.timer ? 'yes' : 'no'}, specials ${r.engine.specials ? 'yes' : 'no'}, perks for ${r.engine.perks.join(' ')}`, '');
  out.push('Win rate, row beats column (%)');
  out.push(table(['', ...r.ids], r.ids.map((id, i) => [id, ...r.matrix[i].map((v) => (v == null ? '--' : v.toFixed(1)))])), '');
  out.push('Per entrant, averages per round');
  out.push(table(['', 'win%', 'round s', 'fns', 'clean%', 'sent', 'blocked', 'peak', 'chain', 'max', 'specials', 'timeout%', ''],
    r.ranked.map((p) => [p.id, p.winRate.toFixed(1), p.roundS, p.functions, p.cleanPct, p.sent, p.blocked, p.peak, p.chainAvg, p.chainMax, p.specials, p.timeoutPct, p.flag ? '<- outside 40-60' : ''])), '');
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
      case '--pressure': o.pressure = v(); break;
      case '--hardcore': o.hardcore = true; break;
      case '--timer': { const t = v(); o.timer = t === 'off' ? 'off' : +t; break; }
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

module.exports = { run, text, parseArgs, applyOverrides, playablePacks, E };
