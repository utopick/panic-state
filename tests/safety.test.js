// node --test tests/   (the Learn mode safety pre-check, js/core/learn/safety.js)
const test = require('node:test');
const assert = require('node:assert');
const S = require('../js/core/learn/safety.js');
const ok = (lang, code) => assert.deepStrictEqual(S.check(lang, code), { ok: true }, code);
const no = (lang, code, word) => { const r = S.check(lang, code); assert.strictEqual(r.ok, false, code); assert.ok(r.message.length > 20); if (word) assert.strictEqual(r.word, word, code); return r; };

test('plain JavaScript passes', () => {
  ok('javascript', 'function add(a, b) {\n  return a + b;\n}');
  ok('javascript', 'const top = [3, 1, 2].sort((a, b) => a - b);\nconst o = { name: "x" };\no["name"];');
  ok('javascript', 'class Ship {\n  constructor(x) {\n    this.x = x;\n  }\n}');
});

test('JavaScript that reaches outside is refused, with the line', () => {
  for (const w of ['fetch', 'XMLHttpRequest', 'WebSocket', 'importScripts', 'eval', 'Function', 'indexedDB', 'localStorage', 'navigator', 'postMessage', 'self', 'globalThis', '__proto__'])
    no('javascript', `const x = 1;\n${w}("a");`, w);
  assert.strictEqual(no('javascript', 'let a = 1;\nlet b = 2;\nfetch("http://x")').line, 3);
  no('javascript', 'x = import("./a.js")', 'import');
  no('javascript', 'const F = [].constructor.constructor', 'constructor');
  no('javascript', 'x["constructor"]', 'constructor');
  no('javascript', '[]["con" + "structor"]');
  no('javascript', '\\u0065val("1")');
});

test('Python: blocked imports and builtins', () => {
  ok('python', 'import math\nfrom collections import Counter\ndef add(a, b):\n    return a + b');
  for (const m of ['os', 'sys', 'subprocess', 'socket', 'ctypes', 'shutil', 'pathlib', 'importlib', 'builtins', 'js', 'pyodide']) {
    no('python', `import ${m}`, 'import ' + m);
    no('python', `from ${m} import x`, 'import ' + m);
  }
  no('python', 'import math, os', 'import os');
  no('python', 'import os.path as p', 'import os');
  for (const w of ['open', 'exec', 'eval', '__import__', 'compile', 'getattr', '__subclasses__', '__builtins__']) no('python', `x = ${w}("a")`, w);
  assert.strictEqual(no('python', 'x = 1\n\nopen("f")').line, 3);
});

test('asm: only the emulator subset, never system calls', () => {
  ok('asm', 'add_two:      ; rdi + 2\n  mov rax, rdi\n  add rax, 2\n  ret');
  ok('asm', 'section .text\nglobal f\nf:\n  xor eax, eax\n.loop:\n  inc rax\n  cmp rax, 10\n  jl .loop\n  ret');
  for (const op of ['syscall', 'int', 'sysenter']) no('asm', `mov rax, 1\n${op} 0x80`, op);
  no('asm', '  hlt', 'hlt');
  no('asm', '  rdtsc', 'rdtsc');
  no('asm', 'x: wrmsr', 'wrmsr');
});

test('other languages, size limit and pseudocode', () => {
  no('c', 'int main(){}');
  no('javascript', 'x'.repeat(20001));
  ok('pseudo', 'SAY fetch');
});

test('asm: conditional jumps, moves and string instructions of the emulator pass', () => {
  ok('asm', 'f:\n  cmp rdi, 0\n  jge .p\n  cmovl rax, rdi\n  setne al\n  jnz .p\n  stosb\n.p:\n  leave\n  ret');
  no('asm', '  hlt', 'hlt'); no('asm', '  cpuid', 'cpuid');
});

test('huge numbers that could fill the memory are refused', () => {
  no('javascript', 'const a = new Array(100000000);');
  no('javascript', 'x.repeat(1e9)');
  no('python', 's = "x" * 10 ** 9');
  no('python', 'n = 2**40');
  ok('python', 'n = 2 ** 3\nm = 1234567\nf = 1.5e3');
});
