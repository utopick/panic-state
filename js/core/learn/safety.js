/* Panic State Learn mode safety pre-check. Before free code goes to the Runner port, check(lang, code) refuses code
   that reaches for things a lesson never needs: the network, storage, hidden code, the page or the operating system.
   This is a friendly first filter that explains the refusal; the real wall is the Runner's sandbox (a worker, Pyodide
   or the emulator), because no text check can catch every trick. Pure, so node tests it (module.exports or
   PS.LEARN.safety).

   check(lang, code) -> {ok: true} or {ok: false, line, word, message} */
(function (root) {
  'use strict';
  const MAX = 20000;
  const WHY = {
    net: 'it reaches out to the internet or to other pages, and lessons run offline in a sealed box',
    hidden: 'it runs code that is built from text, which is how harmful code sneaks in',
    store: 'it reads or writes saved data, and lessons must not touch what is stored on this device',
    out: 'it reaches outside the lesson\'s own sandbox',
    os: 'it talks to the operating system, which lessons are not allowed to do',
    priv: 'it is a privileged instruction that only an operating system may use',
  };
  const JS = {
    fetch: 'net', XMLHttpRequest: 'net', WebSocket: 'net', EventSource: 'net', importScripts: 'net', navigator: 'net', postMessage: 'net',
    eval: 'hidden', Function: 'hidden', ['__proto__']: 'hidden', setTimeout: 'hidden', setInterval: 'hidden', import: 'hidden', require: 'hidden', atob: 'hidden',
    indexedDB: 'store', localStorage: 'store', sessionStorage: 'store', caches: 'store',
    self: 'out', globalThis: 'out', window: 'out', document: 'out', process: 'out', Worker: 'out', SharedArrayBuffer: 'out', Atomics: 'out',
  };
  const PY_MODULES = ['os', 'sys', 'subprocess', 'socket', 'ctypes', 'shutil', 'pathlib', 'importlib', 'builtins', 'js', 'pyodide', 'pyodide_js',
    'micropip', 'io', 'signal', 'multiprocessing', 'threading', 'urllib', 'http', 'requests', 'pickle', 'marshal', 'gc', 'inspect', 'code', 'pty', 'tempfile', 'glob'];
  const PY_WORDS = { open: 'store', exec: 'hidden', eval: 'hidden', compile: 'hidden', __import__: 'hidden', globals: 'out', locals: 'out', vars: 'out',
    getattr: 'out', setattr: 'out', delattr: 'out', breakpoint: 'out', memoryview: 'out', __builtins__: 'out', __class__: 'out', __subclasses__: 'out',
    __bases__: 'out', __mro__: 'out', __globals__: 'out', __code__: 'out', __dict__: 'out', __getattribute__: 'out', __loader__: 'out', __spec__: 'out' };
  // the instructions the emulator runs (js/adapters/run/x86.js, Intel syntax); everything else is refused
  const ASM_OPS = ('mov movzx movsx movsxd lea add adc sub sbb imul mul idiv div inc dec neg and or xor not shl sal shr sar rol ror ' +
    'bt btr bts btc cmp test xchg jmp jrcxz jecxz call ret loop push pop nop cqo cdq cwd cdqe cwde cbw leave clc stc cmc').split(' ');
  const ASM_CC = /^(j|cmov|set)(n?[oszcpeab]|n?[lg]e?|n?[ab]e|pe|po|nae|nbe|nge|nle)$/, ASM_STRING = /^(stos|movs|lods)[bwdq]$/;
  const ASM_DIRECTIVES = ['section', 'global', 'bits', 'default', '.text', '.globl', '.global', '.intel_syntax'];
  const ASM_OS = ['syscall', 'sysenter', 'sysexit', 'sysret', 'int', 'int3', 'into', 'iret', 'iretq'];
  const ASM_PRIV = ['in', 'out', 'ins', 'outs', 'insb', 'outsb', 'hlt', 'cli', 'sti', 'ud2', 'lgdt', 'lidt', 'wrmsr', 'rdmsr', 'cpuid', 'rdtsc', 'invd', 'wbinvd'];

  const no = (line, word, why) => ({ ok: false, line, word, message: `Line ${line} uses ${word}, which is not allowed here, because ${WHY[why]}. Try solving it with plain code instead.` });
  const lineOf = (code, index) => code.slice(0, index).split('\n').length;

  function js(code) {
    for (const m of code.matchAll(/[A-Za-z_$][\w$]*/g)) if (Object.hasOwn(JS, m[0])) return no(lineOf(code, m.index), m[0], JS[m[0]]);
    let m = /(\.|\[\s*['"`])\s*constructor\b/.exec(code); // a class may have a constructor, but reaching one leads to Function
    if (m) return no(lineOf(code, m.index), 'constructor', 'hidden');
    m = /\\u|\\x/.exec(code);
    if (m) return { ok: false, line: lineOf(code, m.index), word: m[0], message: `Line ${lineOf(code, m.index)} uses a ${m[0]} escape. Escapes like that can hide a name, so write the letters out plainly.` };
    m = /\[[^\]\n]*['"`][^\]\n]*\+[^\]\n]*\]/.exec(code);
    if (m) return { ok: false, line: lineOf(code, m.index), word: m[0], message: `Line ${lineOf(code, m.index)} builds a name from pieces of text inside [ ]. That trick can reach hidden things, so use the name directly.` };
    return { ok: true };
  }

  function python(code) {
    const ls = code.split('\n');
    for (let i = 0; i < ls.length; i++) {
      const imp = /^\s*(?:from\s+([\w.]+)\s+import|import\s+([\w.\s,]+?)(?:\s+as\s+\w+)?\s*(?:#.*)?$)/.exec(ls[i]);
      if (imp) for (const mod of (imp[1] || imp[2]).split(',')) {
        const root0 = mod.trim().split(/[.\s]/)[0];
        if (PY_MODULES.includes(root0)) return no(i + 1, 'import ' + root0, ['js', 'pyodide', 'pyodide_js', 'micropip', 'urllib', 'http', 'requests', 'socket'].includes(root0) ? 'net' : 'os');
      }
      for (const m of ls[i].matchAll(/[A-Za-z_]\w*/g)) if (Object.hasOwn(PY_WORDS, m[0])) return no(i + 1, m[0], PY_WORDS[m[0]]);
    }
    return { ok: true };
  }

  function asm(code) {
    const ls = code.split('\n');
    for (let i = 0; i < ls.length; i++) {
      let s = ls[i].replace(/[;#].*$/, '').trim();
      s = s.replace(/^\.?[A-Za-z_][\w.]*:\s*/, ''); // a label
      if (!s) continue;
      const op = s.split(/[\s,]+/)[0].toLowerCase();
      if (ASM_DIRECTIVES.includes(op)) continue;
      if (ASM_OS.includes(op)) return no(i + 1, op, 'os');
      if (ASM_PRIV.includes(op)) return no(i + 1, op, 'priv');
      if (!ASM_OPS.includes(op) && !ASM_CC.test(op) && !ASM_STRING.test(op)) return { ok: false, line: i + 1, word: op, message: `Line ${i + 1} uses ${op}, which this emulator does not run. Lessons use a small, safe set of instructions such as mov, add, cmp, jmp and ret, and privileged or system instructions are never allowed.` };
    }
    return { ok: true };
  }

  // a huge number can fill the memory before the time limit stops the run (docs/RUNNERS.md), and no lesson needs one
  const HUGE = /(?<![\w.])(\d{8,}|\d+(\.\d+)?e\+?([7-9]|\d{2,}))(?![\w.])|\*\*\s*(\d{2,}|[7-9])(?![\w.])/i;
  function check(lang, code) {
    code = String(code == null ? '' : code);
    const big = (lang === 'javascript' || lang === 'python') && HUGE.exec(code);
    if (big) return { ok: false, line: lineOf(code, big.index), word: big[0], message: `Line ${lineOf(code, big.index)} uses a huge number, ${big[0].trim()}. Numbers that big can use up all the memory, and no lesson needs one, so try a smaller one.` };
    if (code.length > MAX) return { ok: false, line: 0, word: '', message: `This code is longer than ${MAX} characters, which is far more than any lesson needs.` };
    if (lang === 'javascript') return js(code);
    if (lang === 'python') return python(code);
    if (lang === 'asm') return asm(code);
    if (lang === 'pseudo') return { ok: true }; // pseudocode never leaves js/core/pseudo.js
    return { ok: false, line: 0, word: '', message: `Code in ${lang} cannot be run here.` };
  }

  const api = { check, ASM_OPS, PY_MODULES, JS_WORDS: Object.keys(JS), PY_WORDS: Object.keys(PY_WORDS) };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { const PS = (root.PS = root.PS || {}); PS.LEARN = PS.LEARN || {}; PS.LEARN.safety = api; }
})(typeof window !== 'undefined' ? window : globalThis);
