// node --test tests/   (the x86-64 emulator behind the asm runner: every pack function, each instruction family, flags, sizes, crashes)
const test = require('node:test');
const assert = require('node:assert');
global.window = global;
const X = require('../js/adapters/run/x86.js');
require('../js/core/packs/asm.js');
const pack = window.PS.PACKS.asm.functions;
const src = (id) => pack.find((f) => f.id === 'asm-' + id).lines.join('\n');

// runs one snippet (wrapped in a label and ret) and gives back the cpu
function exec(body, regs = {}) {
  const prog = X.parse('f:\n' + body + '\nret');
  const out = X.run(prog, { setup: (cpu) => { for (const [k, v] of Object.entries(regs)) cpu.setReg(X.REGS[k], BigInt(v)); } });
  assert.strictEqual(out.crash, null, out.crash && out.crash.message);
  return out.cpu;
}
const reg = (cpu, n) => cpu.getReg(X.REGS[n]);
const passes = (id, tests) => {
  const r = X.runTests(src(id), tests);
  assert.ok(r.ok, id + ': ' + JSON.stringify(r, (k, v) => (typeof v === 'bigint' ? v.toString() : v)));
};

// every function of js/core/packs/asm.js, on its sample and a few more inputs
const PACK_TESTS = {
  double: [{ regs: { rdi: 21 }, want: { rax: 42 } }, { regs: { rdi: -5 }, want: { rax: -10 } }, { regs: { rdi: 0 }, want: { rax: 0 } }],
  'packet-bytes': [{ regs: { rdi: 3 }, want: { rax: 192 } }, { regs: { rdi: 0 }, want: { rax: 0 } }, { regs: { rdi: 1000 }, want: { rax: 64000 } }],
  'packet-count': [{ regs: { rdi: 100, rsi: 32 }, want: { rax: 4 } }, { regs: { rdi: 64, rsi: 32 }, want: { rax: 2 } }, { regs: { rdi: 1, rsi: 64 }, want: { rax: 1 } }],
  checksum: [{ regs: { rdi: 'a', rsi: 4 }, mem: { a: { qwords: [1, 2, 3, 4] } }, want: { rax: 10 } },
    { regs: { rdi: 'a', rsi: 0 }, mem: { a: { qwords: [9] } }, want: { rax: 0 } },
    { regs: { rdi: 'a', rsi: 3 }, mem: { a: { qwords: [-1, 5, 100] } }, want: { rax: 104 } }],
  'copy-chunk': [{ regs: { rdi: 'dst', rsi: 'src', rdx: 4 }, mem: { dst: { bytes: [0, 0, 0, 0, 9] }, src: { bytes: [1, 2, 3, 4, 5] } }, want: { rax: 4, mem: { dst: { bytes: [1, 2, 3, 4, 9] } } } },
    { regs: { rdi: 'dst', rsi: 'src', rdx: 0 }, mem: { dst: { bytes: [7] }, src: { bytes: [1] } }, want: { rax: 0, mem: { dst: { bytes: [7] } } } }],
  'pack-pairs': [{ regs: { rdi: 'out', rsi: 'in', rdx: 4 }, mem: { out: { words: [0, 0] }, in: { bytes: [1, 2, 3, 4] } }, want: { rax: 2, mem: { out: { words: [0x0102, 0x0304] } } } },
    { regs: { rdi: 'out', rsi: 'in', rdx: 5 }, mem: { out: { words: [0, 0, 0] }, in: { bytes: [0xff, 0, 0xab, 0xcd, 7] } }, want: { rax: 2, mem: { out: { words: [0xff00, 0xabcd, 0] } } } }],
  flip: [{ regs: { rdi: 1 }, want: { rax: 0 } }, { regs: { rdi: 0 }, want: { rax: 1 } }, { regs: { rdi: '0xffffffff00000000' }, want: { rax: 1 } }],
  blink: [{ regs: { rdi: 9 }, want: { rax: 1 } }, { regs: { rdi: 7 }, want: { rax: 0 } }, { regs: { rdi: 16 }, want: { rax: 0 } }],
  'abs-drift': [{ regs: { rdi: -7 }, want: { rax: 7 } }, { regs: { rdi: 7 }, want: { rax: 7 } }, { regs: { rdi: 0 }, want: { rax: 0 } }],
  clamp: [{ regs: { rdi: 300, rsi: 0, rdx: 255 }, want: { rax: 255 } }, { regs: { rdi: -4, rsi: 0, rdx: 255 }, want: { rax: 0 } }, { regs: { rdi: 90, rsi: 0, rdx: 255 }, want: { rax: 90 } }],
  xorshift: [{ regs: { rdi: 1 }, want: { rax: 1082269761 } }, { regs: { rdi: 0 }, want: { rax: 0 } },
    // reference value from the same three shifts done with BigInt
    { regs: { rdi: 12345 }, want: { rax: (() => { const m = (1n << 64n) - 1n; let x = 12345n; x ^= (x << 13n) & m; x ^= x >> 7n; x ^= (x << 17n) & m; return x.toString(); })() } }],
  'draw-bar': [{ regs: { rdi: 'bar', rsi: 3, rdx: 8 }, mem: { bar: { size: 8 } }, want: { rax: 'bar', mem: { bar: { str: '###.....' } } } },
    { regs: { rdi: 'bar', rsi: 0, rdx: 2 }, mem: { bar: { size: 2 } }, want: { mem: { bar: { str: '..' } } } }],
  'is-odd': [{ regs: { rdi: 7 }, want: { rax: 1 } }, { regs: { rdi: 8 }, want: { rax: 0 } }, { regs: { rdi: -1 }, want: { rax: 1 } }],
  priority: [{ regs: { rdi: 2, rsi: 3 }, want: { rax: 11 } }, { regs: { rdi: 0, rsi: 0 }, want: { rax: 0 } }, { regs: { rdi: 5, rsi: 1 }, want: { rax: 21 } }],
  'count-bits': [{ regs: { rdi: 0b1011 }, want: { rax: 3 } }, { regs: { rdi: 0 }, want: { rax: 0 } }, { regs: { rdi: -1 }, want: { rax: 64 } }],
  djb2: [{ regs: { rdi: 's' }, mem: { s: { str: 'a' } }, want: { rax: 177670 } }, { regs: { rdi: 's' }, mem: { s: { str: '' } }, want: { rax: 5381 } },
    { regs: { rdi: 's' }, mem: { s: { str: 'hello' } }, want: { eax: (() => { let h = 5381; for (const c of 'hello') h = (Math.imul(h, 33) + c.charCodeAt(0)) >>> 0; return h; })() } }],
  'find-job': [{ regs: { rdi: 'q', rsi: 8, rdx: 3 }, mem: { q: { qwords: [4, 8, 15] } }, want: { rax: 1 } },
    { regs: { rdi: 'q', rsi: 99, rdx: 3 }, mem: { q: { qwords: [4, 8, 15] } }, want: { rax: -1 } },
    { regs: { rdi: 'q', rsi: 4, rdx: 0 }, mem: { q: { qwords: [4] } }, want: { rax: -1 } }],
  'drop-id': [{ regs: { rdi: 'q', rsi: 7, rdx: 4 }, mem: { q: { qwords: [2, 7, 3, 7] } }, want: { rax: 2, mem: { q: { qwords: [2, 3, 3, 7] } } } },
    { regs: { rdi: 'q', rsi: 1, rdx: 2 }, mem: { q: { qwords: [5, 6] } }, want: { rax: 2, mem: { q: { qwords: [5, 6] } } } }],
  'clear-slot': [{ regs: { rdi: 's' }, mem: { s: { qwords: [123, 9] } }, want: { mem: { s: { qwords: [0, 9] } } } }],
  'kill-flag': [{ regs: { rdi: 0b111, rsi: 1 }, want: { rax: 0b101 } }, { regs: { rdi: 0b100, rsi: 0 }, want: { rax: 0b100 } }, { regs: { rdi: -1, rsi: 63 }, want: { rax: '0x7fffffffffffffff' } }],
  'clear-buffer': [{ regs: { rdi: 'b', rsi: 5 }, mem: { b: { bytes: [1, 2, 3, 4, 5, 6] } }, want: { mem: { b: { bytes: [0, 0, 0, 0, 0, 6] } } } },
    { regs: { rdi: 'b', rsi: 0 }, mem: { b: { bytes: [1] } }, want: { mem: { b: { bytes: [1] } } } }],
  'ring-reset': [{ regs: { rdi: 'ring' }, mem: { ring: { qwords: [3, 5, 'buf', 4] }, buf: { bytes: [9, 9, 9, 9, 9] } }, want: { mem: { ring: { qwords: [0, 0, 'buf', 4] }, buf: { bytes: [0, 0, 0, 0, 9] } } } }],
  'wipe-unused': [{ regs: { rdi: 'b', rsi: 3, rdx: 8 }, mem: { b: { bytes: [1, 1, 1, 1, 1, 1, 1, 1, 1] } }, want: { mem: { b: { bytes: [1, 1, 1, 0, 0, 0, 0, 0, 1] } } } },
    { regs: { rdi: 'b', rsi: 8, rdx: 8 }, mem: { b: { bytes: [1, 1] } }, want: { mem: { b: { bytes: [1, 1] } } } }],
  'expire-slots': [{ regs: { rdi: 's', rsi: 4, rdx: 100 }, mem: { s: { qwords: [5, 0, 900, 40] } }, want: { rax: 2, mem: { s: { qwords: [0, 0, 900, 0] } } } },
    { regs: { rdi: 's', rsi: 0, rdx: 100 }, mem: { s: { qwords: [5] } }, want: { rax: 0, mem: { s: { qwords: [5] } } } }],
};

test('every function in the asm pack runs and gives its sample result', () => {
  assert.strictEqual(pack.length, 24);
  assert.deepStrictEqual(Object.keys(PACK_TESTS).sort(), pack.map((f) => f.id.slice(4)).sort());
  for (const [id, tests] of Object.entries(PACK_TESTS)) passes(id, tests.map((t, i) => ({ name: id + ' ' + i, ...t })));
});

test('a wrong answer fails with got and want side by side', () => {
  const r = X.runTests(src('double'), [{ name: 'd', regs: { rdi: 2 }, want: { rax: 5 } }]);
  assert.strictEqual(r.ok, false);
  assert.deepStrictEqual(r.results[0], { name: 'd', pass: false, got: { rax: 4 }, want: { rax: 5 } });
  assert.strictEqual(r.crash, null);
});

test('register sizes: 32-bit writes clear the top, 8 and 16-bit writes keep it, ah is bits 8-15', () => {
  let c = exec('mov rax, -1\nmov eax, 5', {}); assert.strictEqual(reg(c, 'rax'), 5n);
  c = exec('mov rax, -1\nmov ax, 5'); assert.strictEqual(reg(c, 'rax'), 0xffffffffffff0005n);
  c = exec('mov rax, -1\nmov al, 0'); assert.strictEqual(reg(c, 'rax'), 0xffffffffffffff00n);
  c = exec('mov rax, 0\nmov ah, 0x12\nmov al, 0x34'); assert.strictEqual(reg(c, 'ax'), 0x1234n);
  c = exec('mov r9, -1\nmov r9d, 1\nmov r10b, 7'); assert.strictEqual(reg(c, 'r9'), 1n); assert.strictEqual(reg(c, 'r10'), 7n);
  c = exec('mov sil, 0x80\nmovzx eax, sil\nmovsx rbx, sil'); assert.strictEqual(reg(c, 'rax'), 0x80n); assert.strictEqual(reg(c, 'rbx'), 0xffffffffffffff80n);
  c = exec('mov ecx, -2\nmovsxd rdx, ecx'); assert.strictEqual(reg(c, 'rdx'), (1n << 64n) - 2n);
  c = exec('mov rax, -1\nmov ecx, 0\ncmp ecx, 1\ncmovl eax, ecx'); assert.strictEqual(reg(c, 'rax'), 0n);
  c = exec('mov rax, -1\nmov ecx, 0\ncmp ecx, 0\ncmovl eax, ecx'); assert.strictEqual(reg(c, 'rax'), 0xffffffffn, 'a 32-bit cmov clears the top even when false');
});

test('arithmetic flags: carry, overflow, sign and zero', () => {
  const flags = (body) => { const f = exec(body).f; return [f.zf, f.sf, f.cf, f.of].map(Number).join(''); };
  assert.strictEqual(flags('mov eax, -1\nadd eax, 1'), '1010');
  assert.strictEqual(flags('mov al, 127\nadd al, 1'), '0101');
  assert.strictEqual(flags('mov rax, 0\nsub rax, 1'), '0110');
  assert.strictEqual(flags('mov rax, 5\ncmp rax, 5'), '1000');
  assert.strictEqual(flags('mov rax, 0x8000000000000000\nneg rax'), '0111');
  assert.strictEqual(flags('mov rax, 1\nshl rax, 63'), '0101');
  assert.strictEqual(flags('stc\nmov rax, -1\ninc rax'), '1010', 'inc keeps CF');
  assert.strictEqual(flags('mov rax, 3\ntest rax, 4'), '1000');
  assert.strictEqual(flags('mov rax, 0x4000000000000000\nimul rax, rax, 4'), '1011');
  assert.strictEqual(exec('mov rax, 5\nbt rax, 2').f.cf, true);
});

test('jumps, setcc, loops, the stack, call and ret', () => {
  let c = exec('mov rcx, 5\nxor eax, eax\n.l:\nadd rax, rcx\nloop .l'); assert.strictEqual(reg(c, 'rax'), 15n);
  c = exec('mov rax, -3\ncmp rax, 2\nsetl bl\nsetb cl\nsetg dl'); assert.deepStrictEqual(['bl', 'cl', 'dl'].map((n) => reg(c, n)), [1n, 0n, 0n]);
  c = exec('mov rax, 2\ncmp rax, 9\nja .big\nmov rbx, 1\njmp .end\n.big:\nmov rbx, 2\n.end:'); assert.strictEqual(reg(c, 'rbx'), 1n);
  c = exec('push 7\npush rdi\npop rax\npop rbx', { rdi: 3 }); assert.deepStrictEqual([reg(c, 'rax'), reg(c, 'rbx')], [3n, 7n]);
  const r = X.runTests('main:\n  mov rdi, 4\n  call sq\n  add rax, 1\n  ret\nsq:\n  mov rax, rdi\n  imul rax, rdi\n  ret', [{ name: 'call', want: { rax: 17 } }]);
  assert.ok(r.ok, JSON.stringify(r));
  c = exec('xor ecx, ecx\njrcxz .z\nmov eax, 1\n.z:'); assert.strictEqual(reg(c, 'rax'), 0n);
});

test('mul, div, idiv, cqo and the shifts and rotates', () => {
  let c = exec('mov rax, 17\nxor edx, edx\nmov rcx, 5\ndiv rcx'); assert.deepStrictEqual([reg(c, 'rax'), reg(c, 'rdx')], [3n, 2n]);
  c = exec('mov rax, -17\ncqo\nmov rcx, 5\nidiv rcx'); assert.deepStrictEqual([reg(c, 'rax'), reg(c, 'rdx')].map((v) => BigInt.asIntN(64, v)), [-3n, -2n]);
  c = exec('mov rax, -1\nmov rcx, 2\nmul rcx'); assert.deepStrictEqual([reg(c, 'rax'), reg(c, 'rdx')], [(1n << 64n) - 2n, 1n]);
  c = exec('mov eax, 7\nmov ecx, 6\nimul ecx'); assert.strictEqual(reg(c, 'eax'), 42n);
  c = exec('mov rax, -16\nsar rax, 2\nmov rbx, -16\nshr rbx, 60\nmov cl, 4\nmov rdx, 1\nshl rdx, cl');
  assert.deepStrictEqual([BigInt.asIntN(64, reg(c, 'rax')), reg(c, 'rbx'), reg(c, 'rdx')], [-4n, 15n, 16n]);
  c = exec('mov al, 0x81\nrol al, 1\nmov bl, 1\nror bl, 1'); assert.deepStrictEqual([reg(c, 'al'), reg(c, 'bl')], [3n, 0x80n]);
  c = exec('mov rax, 0b1000\nbts rax, 0\nbtc rax, 3\nxchg rax, rbx\nnot rbx\nnot rbx'); assert.strictEqual(reg(c, 'rbx'), 1n);
});

test('memory: sizes, addressing modes, string instructions', () => {
  const r = X.runTests(
    'f:\n  mov dword [rdi + 4], -1\n  mov word [rdi], 0x1234\n  lea rax, [rdi + rsi*2 + 1]\n  mov rcx, 3\n  mov rsi, rdi\n  lea rdi, [rdi + 16]\n  rep movsb\n  ret',
    [{ name: 'm', regs: { rdi: 'b', rsi: 5 }, mem: { b: { bytes: new Array(24).fill(0) } },
      want: { mem: { b: { bytes: [0x34, 0x12, 0, 0, 255, 255, 255, 255, 0, 0, 0, 0, 0, 0, 0, 0, 0x34, 0x12, 0, 0] } } } }]);
  assert.ok(r.ok, JSON.stringify(r));
  const r2 = X.runTests('f:\n  lodsq\n  add rax, [rsi]\n  ret', [{ name: 'lods', regs: { rsi: 'q' }, mem: { q: { qwords: [40, 2] } }, want: { rax: 42 } }]);
  assert.ok(r2.ok, JSON.stringify(r2));
});

test('parse errors name the line', () => {
  const bad = (s, re) => { const r = X.runTests(s, [{ name: 't', want: {} }]); assert.strictEqual(r.ok, false); assert.match(r.error, re); assert.ok(r.line > 0); };
  bad('f:\n  mvo rax, 1\n  ret', /^line 2: unknown instruction 'mvo'/);
  bad('f:\n  mov [rdi], 0\n  ret', /^line 2: .*size not specified/);
  bad('f:\n  mov rax, ebx', /^line 2: .*sizes do not match/);
  bad('f:\n  mov [rdi], [rsi]', /two memory operands/);
  bad('f:\n  jmp .nowhere', /^line 2: label '.nowhere' is not defined/);
  bad('f:\n  mov rax, [eax]', /64-bit register/);
  bad('f:\n  mov rax, [rdi*3]', /scale/);
  bad('f:\nf:\n  ret', /defined twice/);
  bad('f:\n  mov rax, %', /cannot read/);
});

test('crashes are pretend crashes: segfault, illegal, timeout, divide error, bad ret', () => {
  const crash = (s, regs = {}) => { const r = X.runTests(s, [{ name: 'c', regs, want: { rax: 0 } }]); assert.strictEqual(r.ok, false); return r.crash; };
  let c = crash('f:\n  mov rax, [rdi]\n  ret', { rdi: 0 });
  assert.deepStrictEqual([c.kind, c.line], ['segfault', 2]); assert.match(c.message, /0x0/);
  c = crash('f:\n  mov qword [rdi + 8], 1\n  ret', { rdi: X.BASE + BigInt(X.SIZE) - 8n }); assert.strictEqual(c.kind, 'segfault');
  c = crash('f:\n  mov rax, 60\n  syscall\n  ret'); assert.deepStrictEqual([c.kind, c.line], ['illegal', 3]);
  for (const ins of ['int 0x80', 'hlt', 'sysenter', 'in al, dx', 'out dx, al']) assert.strictEqual(crash('f:\n  ' + ins + '\n  ret').kind, 'illegal', ins);
  c = crash('f:\n.l:\n  jmp .l'); assert.deepStrictEqual([c.kind, c.line], ['timeout', 3]);
  c = crash('f:\n  xor ecx, ecx\n  div rcx\n  ret'); assert.strictEqual(c.kind, 'fpe');
  c = crash('f:\n  mov rdx, 1\n  mov rcx, 1\n  div rcx\n  ret'); assert.strictEqual(c.kind, 'fpe');
  c = crash('f:\n  push 1234\n  ret'); assert.deepStrictEqual([c.kind, c.line], ['segfault', 3]);
  c = crash('f:\n  mov rax, 1'); assert.strictEqual(c.kind, 'segfault');
  c = crash('f:\n  mov rcx, -1\n  rep stosb\n  ret', { rdi: X.BASE + 0x100n }); assert.ok(['segfault', 'timeout'].includes(c.kind));
  c = crash('f:\n.l:\n  push rax\n  jmp .l'); assert.strictEqual(c.kind, 'segfault', 'a runaway stack runs out of memory');
});

test('numbers, chars, comments and directives', () => {
  const r = X.runTests("section .text\nglobal f\nf: mov rax, 'AB' ; a comment with ; and 'quotes'\n  add rax, 10h\n  add rax, 0b1\n  add rax, 1_000\n  ret",
    [{ name: 'n', want: { rax: 0x4241 + 16 + 1 + 1000 } }]);
  assert.ok(r.ok, JSON.stringify(r));
});
