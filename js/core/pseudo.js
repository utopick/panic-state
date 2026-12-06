/* Panic State pseudocode: the tiny language Nico learns with in Learn mode (docs/LEARN.md describes it).
   It is parsed and run here, by hand, with no eval: a program only sees its own variables, ASK takes its answers
   from a list the lesson gives, and the run stops after a step limit, so a loop that never ends cannot freeze the page.
   Pure, so node loads it for the tests (module.exports or PS.Pseudo).

   run(src, {inputs, maxSteps}) -> {ok, output: [lines], error: null | {line, message}, steps} */
(function (root) {
  'use strict';
  const LIMITS = { steps: 5000, output: 500, text: 10000, list: 10000, depth: 50 };
  const WORDS = ['SAY', 'SET', 'TO', 'CONSTANT', 'ASK', 'IF', 'THEN', 'ELSE', 'END', 'REPEAT', 'TIMES', 'WHILE', 'DO', 'FOR', 'EACH',
    'IN', 'ADD', 'DEFINE', 'RETURN', 'CALL', 'AND', 'OR', 'NOT', 'MOD', 'TRUE', 'FALSE'];
  const BUILTINS = { LENGTH: 1 };
  // words from real languages that beginners type by habit, and the pseudocode word they meant
  const MEANT = { PRINT: 'SAY', ECHO: 'SAY', LET: 'SET', VAR: 'SET', CONST: 'CONSTANT', INPUT: 'ASK', FUNCTION: 'DEFINE', DEF: 'DEFINE', ENDIF: 'END' };

  class PErr extends Error { constructor(line, msg) { super(msg); this.line = line; } }
  class Ret { constructor(v) { this.v = v; } }
  const fail = (line, msg) => { throw new PErr(line, msg); };

  /* ---------- reading ---------- */
  const TOK = /\s*(?:(\d+(?:\.\d+)?)|("[^"]*"|'[^']*')|([A-Za-z_][A-Za-z0-9_]*)|(<=|>=|<>|!=|==|[-+*/()[\],=<>]))/y;
  function lex(src, line) {
    const out = []; let i = 0;
    while (src.slice(i).trim()) {
      TOK.lastIndex = i; const m = TOK.exec(src);
      if (!m) {
        const ch = src.slice(i).trim()[0];
        if (ch === '"' || ch === "'") fail(line, `This text starts with ${ch} but never ends. Put another ${ch} at the end of the text.`);
        fail(line, `I don't understand the symbol "${ch}" here.`);
      }
      i = TOK.lastIndex;
      if (m[1]) out.push({ t: 'num', v: Number(m[1]) });
      else if (m[2]) out.push({ t: 'str', v: m[2].slice(1, -1) });
      else if (m[3]) out.push({ t: 'id', v: m[3], u: m[3].toUpperCase() });
      else out.push({ t: 'op', v: m[4] });
    }
    return out;
  }

  function cursor(toks, line) {
    let i = 0;
    const c = {
      line, peek: () => toks[i], next: () => toks[i++], done: () => i >= toks.length,
      isWord: (w) => toks[i] && toks[i].t === 'id' && toks[i].u === w,
      isOp: (o) => toks[i] && toks[i].t === 'op' && toks[i].v === o,
      word(w, why) { if (!c.isWord(w)) fail(line, why || `I expected the word ${w} here.`); i++; },
      op(o, why) { if (!c.isOp(o)) fail(line, why || `I expected "${o}" here.`); i++; },
      name(what) {
        const t = toks[i];
        if (!t || t.t !== 'id') fail(line, `I expected a name for ${what} here.`);
        if (WORDS.includes(t.u)) fail(line, `${t.v} is one of the special words, so it cannot be used as a name.`);
        i++; return t.v;
      },
      end() { if (i < toks.length) fail(line, `I did not expect "${toks[i].v}" here. Is something extra at the end of the line?`); },
    };
    return c;
  }

  // expressions, lowest priority first: OR, AND, NOT, comparisons, + and -, * / and MOD, a minus sign, [index] and calls
  function expr(c) { return or(c); }
  function or(c) { let a = and(c); while (c.isWord('OR')) { c.next(); a = { k: 'bin', op: 'OR', a, b: and(c) }; } return a; }
  function and(c) { let a = not(c); while (c.isWord('AND')) { c.next(); a = { k: 'bin', op: 'AND', a, b: not(c) }; } return a; }
  function not(c) { if (c.isWord('NOT')) { c.next(); return { k: 'not', a: not(c) }; } return cmp(c); }
  const CMP = { '=': '=', '==': '=', '<>': '<>', '!=': '<>', '<': '<', '>': '>', '<=': '<=', '>=': '>=' };
  function cmp(c) {
    const a = sum(c), t = c.peek();
    if (t && t.t === 'op' && CMP[t.v]) { c.next(); return { k: 'bin', op: CMP[t.v], a, b: sum(c) }; }
    return a;
  }
  function sum(c) { let a = prod(c); while (c.isOp('+') || c.isOp('-')) { const op = c.next().v; a = { k: 'bin', op, a, b: prod(c) }; } return a; }
  function prod(c) {
    let a = unary(c);
    while (c.isOp('*') || c.isOp('/') || c.isWord('MOD')) { const t = c.next(); a = { k: 'bin', op: t.t === 'id' ? 'MOD' : t.v, a, b: unary(c) }; }
    return a;
  }
  function unary(c) { if (c.isOp('-')) { c.next(); return { k: 'neg', a: unary(c) }; } return post(c); }
  function post(c) {
    let a = prim(c);
    while (c.isOp('[')) { c.next(); const index = expr(c); c.op(']', 'A [ needs a ] to close it.'); a = { k: 'idx', a, index }; }
    return a;
  }
  function args(c) {
    const out = []; c.op('(');
    if (!c.isOp(')')) { do out.push(expr(c)); while (c.isOp(',') && c.next()); }
    c.op(')', 'A ( needs a ) to close it.'); return out;
  }
  function prim(c) {
    const t = c.peek();
    if (!t) fail(c.line, 'This line stops too early. Something is missing at the end.');
    if (t.t === 'num') { c.next(); return { k: 'val', v: t.v }; }
    if (t.t === 'str') { c.next(); return { k: 'val', v: t.v }; }
    if (t.t === 'op' && t.v === '(') { c.next(); const e = expr(c); c.op(')', 'A ( needs a ) to close it.'); return e; }
    if (t.t === 'op' && t.v === '[') {
      c.next(); const items = [];
      if (!c.isOp(']')) { do items.push(expr(c)); while (c.isOp(',') && c.next()); }
      c.op(']', 'A list that starts with [ needs a ] at the end.'); return { k: 'list', items };
    }
    if (t.t === 'id') {
      if (t.u === 'TRUE' || t.u === 'FALSE') { c.next(); return { k: 'val', v: t.u === 'TRUE' }; }
      const name = c.name('a value');
      if (c.isOp('(')) return { k: 'call', name, args: args(c) };
      return { k: 'var', name };
    }
    fail(c.line, `I did not expect "${t.v}" here.`);
  }

  /* ---------- statements ---------- */
  function parse(src) {
    const lines = [];
    String(src).split('\n').forEach((raw, n) => {
      const s = raw.trim();
      if (s && !s.startsWith('#') && !s.startsWith('//')) lines.push({ line: n + 1, toks: lex(s, n + 1) });
    });
    let p = 0;
    function block(open, depth) {
      const body = [];
      while (p < lines.length) {
        const L = lines[p], f = L.toks[0], w = f.t === 'id' ? f.u : '';
        if (w === 'END' || w === 'ELSE') {
          if (!open) fail(L.line, `This ${w} has no IF, REPEAT, WHILE, FOR EACH or DEFINE above it to belong to.`);
          if (w === 'ELSE' && L.toks.length > 1) fail(L.line, 'ELSE goes on a line of its own.');
          p++; return { body, stop: w, line: L.line };
        }
        p++; body.push(stmt(L, depth));
      }
      if (open) fail(open.line, `The ${open.word} on line ${open.line} needs an END line to close it.`);
      return { body };
    }
    function inner(s, word, depth) {
      const r = block({ line: s.line, word }, depth + 1);
      if (r.stop === 'ELSE') fail(r.line, `ELSE only belongs to an IF, not to ${word}.`);
      return r.body;
    }
    function stmt(L, depth) {
      const c = cursor(L.toks, L.line), f = c.next(), w = f.t === 'id' ? f.u : '', s = { line: L.line };
      switch (w) {
        case 'SAY': s.k = 'say'; s.e = expr(c); break;
        case 'SET':
          s.k = 'set'; s.name = c.name('the variable');
          if (c.isOp('[')) { c.next(); s.index = expr(c); c.op(']', 'A [ needs a ] to close it.'); }
          c.word('TO', 'SET needs the word TO, like SET score TO 0.'); s.e = expr(c); break;
        case 'CONSTANT': s.k = 'const'; s.name = c.name('the constant'); c.word('TO', 'CONSTANT needs the word TO, like CONSTANT LIVES TO 3.'); s.e = expr(c); break;
        case 'ASK': s.k = 'ask'; s.name = c.name('the answer'); break;
        case 'IF': {
          s.k = 'if'; s.cond = expr(c); if (c.isWord('THEN')) c.next(); c.end();
          const r = block({ line: L.line, word: 'IF' }, depth + 1); s.then = r.body; s.else = [];
          if (r.stop === 'ELSE') { const r2 = block({ line: L.line, word: 'IF' }, depth + 1); if (r2.stop === 'ELSE') fail(r2.line, 'An IF can only have one ELSE.'); s.else = r2.body; }
          return s;
        }
        case 'REPEAT': s.k = 'repeat'; s.n = expr(c); c.word('TIMES', 'REPEAT needs the word TIMES, like REPEAT 3 TIMES.'); c.end(); s.body = inner(s, 'REPEAT', depth); return s;
        case 'WHILE': s.k = 'while'; s.cond = expr(c); if (c.isWord('DO')) c.next(); c.end(); s.body = inner(s, 'WHILE', depth); return s;
        case 'FOR':
          c.word('EACH', 'Write FOR EACH, like FOR EACH fruit IN basket.'); s.k = 'each'; s.name = c.name('each item');
          c.word('IN', 'FOR EACH needs the word IN, like FOR EACH fruit IN basket.'); s.list = expr(c); c.end(); s.body = inner(s, 'FOR EACH', depth); return s;
        case 'ADD': s.k = 'add'; s.e = expr(c); c.word('TO', 'ADD needs the word TO, like ADD 5 TO scores.'); s.name = c.name('the list'); break;
        case 'DEFINE':
          if (depth) fail(L.line, 'DEFINE goes at the left edge of the program, not inside another block.');
          s.k = 'def'; s.name = c.name('the function'); s.params = [];
          if (c.isOp('(')) { c.next(); if (!c.isOp(')')) { do s.params.push(c.name('a value it gets')); while (c.isOp(',') && c.next()); } c.op(')', 'A ( needs a ) to close it.'); }
          c.end(); s.body = inner(s, 'DEFINE', depth); return s;
        case 'RETURN': s.k = 'ret'; s.e = c.done() ? null : expr(c); break;
        case 'CALL': s.k = 'call'; s.name = c.name('the function'); s.args = c.isOp('(') ? args(c) : []; break;
        default: {
          const word = f.t === 'id' ? f.v : f.v;
          if (MEANT[w]) fail(L.line, `"${word}" is not a pseudocode word. Did you mean ${MEANT[w]}?`);
          fail(L.line, `I don't know how to start a line with "${word}". Lines start with words like SAY, SET, ASK, IF or REPEAT.`);
        }
      }
      c.end(); return s;
    }
    return block(null, 0).body;
  }

  /* ---------- running ---------- */
  function fmt(v) {
    if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(parseFloat(v.toFixed(10)));
    if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
    if (Array.isArray(v)) return '[' + v.map(fmt).join(', ') + ']';
    if (v == null) return 'nothing';
    return String(v);
  }
  const kind = (v) => (typeof v === 'number' ? 'a number' : typeof v === 'string' ? 'text' : typeof v === 'boolean' ? 'TRUE or FALSE' : Array.isArray(v) ? 'a list' : 'nothing');

  function run(src, opts = {}) {
    const inputs = (opts.inputs || []).map(String), maxSteps = opts.maxSteps || LIMITS.steps;
    const out = []; let steps = 0;
    const step = (line) => { if (++steps > maxSteps) fail(line, `The program took more than ${maxSteps} steps, so I stopped it. Does every loop have a way to finish?`); };
    try {
      const prog = parse(src), fns = Object.create(null);
      for (const s of prog) if (s.k === 'def') { if (fns[s.name]) fail(s.line, `There are two DEFINEs called ${s.name}. Give one of them another name.`); fns[s.name] = s; }
      const globals = { vars: new Map(), consts: new Set(), up: null };
      const find = (fr, name) => { for (let f = fr; f; f = f.up) if (f.vars.has(name)) return f; return null; };
      function get(fr, name, line) {
        const f = find(fr, name); if (f) return f.vars.get(name);
        if (fns[name]) fail(line, `${name} is a DEFINE, so use it with brackets, like ${name}().`);
        fail(line, `I don't know what "${name}" is yet. SET it before you use it.`);
      }
      function put(fr, name, v, line) {
        const f = find(fr, name);
        if (f && f.consts.has(name)) fail(line, `${name} is a CONSTANT, so it cannot change.`);
        (f || fr).vars.set(name, v);
      }
      const num = (v, line, what) => { if (typeof v !== 'number') fail(line, `${what} needs numbers, but this is ${kind(v)}.`); return v; };
      const bool = (v, line, what) => { if (typeof v !== 'boolean') fail(line, `${what} needs a yes-or-no question, like score > 3, but this is ${kind(v)}.`); return v; };
      const text = (s, line) => { if (s.length > LIMITS.text) fail(line, `This text grew longer than ${LIMITS.text} letters, so I stopped the program.`); return s; };
      const same = (a, b) => (Array.isArray(a) || Array.isArray(b) ? fmt(a) === fmt(b) && Array.isArray(a) === Array.isArray(b) : a === b);

      function call(name, argv, fr, depth, line) {
        step(line);
        const u = name.toUpperCase();
        if (!fns[name] && BUILTINS[u] != null) {
          if (argv.length !== 1) fail(line, `${u} needs one value in its brackets.`);
          const v = argv[0]; if (typeof v !== 'string' && !Array.isArray(v)) fail(line, `${u} works on text or a list, but this is ${kind(v)}.`);
          return v.length;
        }
        const fn = fns[name];
        if (!fn) fail(line, `There is no DEFINE called ${name}.`);
        if (argv.length !== fn.params.length) fail(line, `${name} needs ${fn.params.length} value${fn.params.length === 1 ? '' : 's'}, but it got ${argv.length}.`);
        if (depth >= LIMITS.depth) fail(line, `${name} called itself too many times in a row, so I stopped the program.`);
        const fr2 = { vars: new Map(), consts: new Set(), up: globals };
        fn.params.forEach((p, i) => fr2.vars.set(p, argv[i]));
        try { exec(fn.body, fr2, depth + 1); } catch (e) { if (e instanceof Ret) return e.v; throw e; }
        return null;
      }

      function ev(n, fr, depth, line) {
        switch (n.k) {
          case 'val': return n.v;
          case 'var': return get(fr, n.name, line);
          case 'list': { const l = n.items.map((x) => ev(x, fr, depth, line)); return l; }
          case 'call': return call(n.name, n.args.map((x) => ev(x, fr, depth, line)), fr, depth, line);
          case 'neg': return -num(ev(n.a, fr, depth, line), line, 'A minus sign');
          case 'not': return !bool(ev(n.a, fr, depth, line), line, 'NOT');
          case 'idx': {
            const a = ev(n.a, fr, depth, line), i = ev(n.index, fr, depth, line);
            if (typeof a !== 'string' && !Array.isArray(a)) fail(line, `Only a list or text has items to pick with [ ], but this is ${kind(a)}.`);
            if (!Number.isInteger(i)) fail(line, 'The number inside [ ] must be a whole number.');
            if (i < 1 || i > a.length) fail(line, `This has ${a.length} item${a.length === 1 ? '' : 's'}, so there is no item ${i}. Items count from 1.`);
            return a[i - 1];
          }
          case 'bin': {
            if (n.op === 'AND') return bool(ev(n.a, fr, depth, line), line, 'AND') && bool(ev(n.b, fr, depth, line), line, 'AND');
            if (n.op === 'OR') return bool(ev(n.a, fr, depth, line), line, 'OR') || bool(ev(n.b, fr, depth, line), line, 'OR');
            const a = ev(n.a, fr, depth, line), b = ev(n.b, fr, depth, line);
            switch (n.op) {
              case '+':
                if (typeof a === 'string' || typeof b === 'string') {
                  if (Array.isArray(a) || Array.isArray(b)) fail(line, 'I cannot join a list onto text. Use ADD to put something in a list.');
                  return text(fmt(a) + fmt(b), line);
                }
                if (Array.isArray(a) && Array.isArray(b)) { if (a.length + b.length > LIMITS.list) fail(line, 'This list grew too long, so I stopped the program.'); return a.concat(b); }
                return num(a, line, '+') + num(b, line, '+');
              case '-': return num(a, line, '-') - num(b, line, '-');
              case '*': return num(a, line, '*') * num(b, line, '*');
              case '/': if (num(b, line, '/') === 0) fail(line, 'You cannot divide by zero.'); return num(a, line, '/') / b;
              case 'MOD': if (num(b, line, 'MOD') === 0) fail(line, 'MOD by zero has no answer.'); return num(a, line, 'MOD') % b;
              case '=': return same(a, b);
              case '<>': return !same(a, b);
              default: {
                if (!((typeof a === 'number' && typeof b === 'number') || (typeof a === 'string' && typeof b === 'string'))) fail(line, `${n.op} compares two numbers or two texts, but here it got ${kind(a)} and ${kind(b)}.`);
                return n.op === '<' ? a < b : n.op === '>' ? a > b : n.op === '<=' ? a <= b : a >= b;
              }
            }
          }
        }
      }

      function exec(body, fr, depth) {
        for (const s of body) {
          step(s.line);
          const E = (x) => ev(x, fr, depth, s.line);
          switch (s.k) {
            case 'say': out.push(fmt(E(s.e))); if (out.length > LIMITS.output) fail(s.line, `The program said more than ${LIMITS.output} lines, so I stopped it.`); break;
            case 'set':
              if (s.index) {
                const l = get(fr, s.name, s.line), i = E(s.index), v = E(s.e);
                if (!Array.isArray(l)) fail(s.line, `${s.name} is not a list, so it has no items to change.`);
                if (!Number.isInteger(i) || i < 1 || i > l.length) fail(s.line, `${s.name} has ${l.length} items, so there is no item ${fmt(i)}. Items count from 1.`);
                l[i - 1] = v;
              } else put(fr, s.name, E(s.e), s.line);
              break;
            case 'const':
              if (find(fr, s.name)) fail(s.line, `${s.name} already exists, so it cannot become a CONSTANT now.`);
              fr.vars.set(s.name, E(s.e)); fr.consts.add(s.name); break;
            case 'ask': {
              if (!inputs.length) fail(s.line, 'ASK wanted an answer, but there are no more answers to give.');
              const a = inputs.shift(); put(fr, s.name, /^-?\d+(\.\d+)?$/.test(a.trim()) ? Number(a) : a, s.line); break;
            }
            case 'if': exec(bool(E(s.cond), s.line, 'IF') ? s.then : s.else, fr, depth); break;
            case 'repeat': {
              const n = E(s.n);
              if (typeof n !== 'number' || !Number.isInteger(n) || n < 0) fail(s.line, `REPEAT needs a whole number of times, but this is ${fmt(n)}.`);
              for (let k = 0; k < n; k++) { if (k) step(s.line); exec(s.body, fr, depth); }
              break;
            }
            case 'while': while (bool(E(s.cond), s.line, 'WHILE')) { exec(s.body, fr, depth); step(s.line); } break;
            case 'each': {
              const l = E(s.list);
              if (typeof l !== 'string' && !Array.isArray(l)) fail(s.line, `FOR EACH needs a list or text, but this is ${kind(l)}.`);
              for (const item of [...l]) { put(fr, s.name, item, s.line); exec(s.body, fr, depth); step(s.line); }
              break;
            }
            case 'add': {
              const v = E(s.e), l = get(fr, s.name, s.line);
              if (!Array.isArray(l)) fail(s.line, `${s.name} is not a list. Make it one first, like SET ${s.name} TO [].`);
              if (l.length >= LIMITS.list) fail(s.line, 'This list grew too long, so I stopped the program.');
              l.push(v); break;
            }
            case 'def': break; // read before the run starts
            case 'ret': if (!depth) fail(s.line, 'RETURN only works inside a DEFINE.'); throw new Ret(s.e ? E(s.e) : null);
            case 'call': call(s.name, s.args.map(E), fr, depth, s.line); break;
          }
        }
      }
      exec(prog, globals, 0);
      return { ok: true, output: out, error: null, steps };
    } catch (e) {
      if (e instanceof PErr) return { ok: false, output: out, error: { line: e.line, message: e.message }, steps };
      if (e instanceof RangeError) return { ok: false, output: out, error: { line: 0, message: 'The program went too deep, so I stopped it.' }, steps };
      throw e;
    }
  }

  const api = { run, parse, fmt, LIMITS, WORDS };
  if (typeof module === 'object' && module.exports) module.exports = api; else (root.PS = root.PS || {}).Pseudo = api;
})(typeof window !== 'undefined' ? window : globalThis);
