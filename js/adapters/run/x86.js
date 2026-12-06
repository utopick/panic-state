/* A small x86-64 emulator for the NASM Intel subset the game teaches (js/core/packs/asm.js and the Learn mode).
   It is pure: no DOM, no timers, so node tests it (tests/x86.test.js) and the Runner adapter calls it on the main thread.
   Nothing it runs is real machine code. Memory is one flat 64 KiB array, every access is bounds-checked, and a step
   limit stops endless loops, so a wrong program ends in a pretend crash {kind, line, message}, never a real one.
   docs/RUNNERS.md explains the memory layout and the test format. */
(function (root) {
  'use strict';

  const MASK = { 8: 0xffn, 16: 0xffffn, 32: 0xffffffffn, 64: 0xffffffffffffffffn };
  const BASE = 0x10000n, SIZE = 0x10000, TOP = BASE + BigInt(SIZE); // data from BASE up, the stack from TOP down
  const CODE = 0x400000n, DONE = 0x7ffff000dead0000n; // code addresses are CODE + instruction index; DONE ends a run
  const DATA0 = 0x100; // first buffer offset, so address BASE itself is never handed out

  // registers: name -> {i: slot 0-15, size, hi: true for ah/ch/dh/bh}
  const R64 = ['rax', 'rcx', 'rdx', 'rbx', 'rsp', 'rbp', 'rsi', 'rdi', 'r8', 'r9', 'r10', 'r11', 'r12', 'r13', 'r14', 'r15'];
  const REGS = {};
  R64.forEach((n, i) => { REGS[n] = { i, size: 64 }; });
  ['eax', 'ecx', 'edx', 'ebx', 'esp', 'ebp', 'esi', 'edi'].forEach((n, i) => { REGS[n] = { i, size: 32 }; });
  ['ax', 'cx', 'dx', 'bx', 'sp', 'bp', 'si', 'di'].forEach((n, i) => { REGS[n] = { i, size: 16 }; });
  ['al', 'cl', 'dl', 'bl', 'spl', 'bpl', 'sil', 'dil'].forEach((n, i) => { REGS[n] = { i, size: 8 }; });
  ['ah', 'ch', 'dh', 'bh'].forEach((n, i) => { REGS[n] = { i, size: 8, hi: true }; });
  for (let i = 8; i < 16; i++) { REGS['r' + i + 'd'] = { i, size: 32 }; REGS['r' + i + 'w'] = { i, size: 16 }; REGS['r' + i + 'b'] = { i, size: 8 }; }

  const SIZES = { byte: 8, word: 16, dword: 32, qword: 64 };
  const CC = {
    o: (f) => f.of, no: (f) => !f.of, b: (f) => f.cf, c: (f) => f.cf, nae: (f) => f.cf, ae: (f) => !f.cf, nb: (f) => !f.cf, nc: (f) => !f.cf,
    e: (f) => f.zf, z: (f) => f.zf, ne: (f) => !f.zf, nz: (f) => !f.zf, be: (f) => f.cf || f.zf, na: (f) => f.cf || f.zf,
    a: (f) => !f.cf && !f.zf, nbe: (f) => !f.cf && !f.zf, s: (f) => f.sf, ns: (f) => !f.sf,
    l: (f) => f.sf !== f.of, nge: (f) => f.sf !== f.of, ge: (f) => f.sf === f.of, nl: (f) => f.sf === f.of,
    le: (f) => f.zf || f.sf !== f.of, ng: (f) => f.zf || f.sf !== f.of, g: (f) => !f.zf && f.sf === f.of, nle: (f) => !f.zf && f.sf === f.of,
  };
  // real instructions a player might type that a sandbox must never run: they parse, and crash as illegal when reached
  const ILLEGAL = new Set(['syscall', 'sysenter', 'sysexit', 'sysret', 'int', 'int3', 'into', 'in', 'out', 'ins', 'outs', 'insb', 'outsb',
    'hlt', 'cli', 'sti', 'iret', 'iretq', 'ud2', 'lgdt', 'lidt', 'wrmsr', 'rdmsr', 'cpuid', 'rdtsc', 'invd', 'wbinvd']);
  const TWO = new Set(['mov', 'add', 'sub', 'and', 'or', 'xor', 'cmp', 'test', 'xchg', 'adc', 'sbb']);
  const ONE = new Set(['inc', 'dec', 'neg', 'not', 'mul', 'div', 'idiv']);
  const SHIFT = new Set(['shl', 'sal', 'shr', 'sar', 'rol', 'ror']);
  const BIT = new Set(['bt', 'btr', 'bts', 'btc']);
  const NOARG = new Set(['ret', 'nop', 'cqo', 'cdq', 'cwd', 'cdqe', 'cwde', 'cbw', 'leave', 'clc', 'stc', 'cmc']);
  const STRING = /^(stos|movs|lods)([bwdq])$/;
  const STR_SIZE = { b: 8, w: 16, d: 32, q: 64 };

  class AsmError extends Error { constructor(line, msg) { super(`line ${line}: ${msg}`); this.line = line; this.short = msg; } }

  const mask = (v, size) => v & MASK[size];
  const signed = (v, size) => BigInt.asIntN(size, v);
  const msb = (v, size) => ((v >> BigInt(size - 1)) & 1n) === 1n;
  const hex = (v) => '0x' + v.toString(16);

  // ---- parsing ----

  function stripComment(s) {
    let q = null;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (q) { if (c === q) q = null; } else if (c === "'" || c === '"' || c === '`') q = c; else if (c === ';') return s.slice(0, i);
    }
    return s;
  }

  function splitOps(s) {
    const out = []; let cur = '', depth = 0, q = null;
    for (const c of s) {
      if (q) { cur += c; if (c === q) q = null; continue; }
      if (c === "'" || c === '"' || c === '`') q = c;
      if (c === '[') depth++;
      if (c === ']') depth--;
      if (c === ',' && depth === 0) { out.push(cur.trim()); cur = ''; } else cur += c;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }

  function parseNum(s) {
    let m;
    if ((m = /^(['"`])(.*)\1$/.exec(s))) { // 'ab' packs little-endian, like NASM
      const t = m[2]; if (!t.length || t.length > 8) return null;
      let v = 0n; for (let i = t.length - 1; i >= 0; i--) v = (v << 8n) | BigInt(t.charCodeAt(i) & 0xff);
      return v;
    }
    const neg = s[0] === '-'; if (neg || s[0] === '+') s = s.slice(1).trim();
    s = s.replace(/_/g, '').toLowerCase();
    let v = null;
    if (/^0x[0-9a-f]+$/.test(s)) v = BigInt(s);
    else if (/^0b[01]+$/.test(s)) v = BigInt(s);
    else if (/^0o[0-7]+$/.test(s)) v = BigInt(s);
    else if (/^[0-9][0-9a-f]*h$/.test(s)) v = BigInt('0x' + s.slice(0, -1));
    else if (/^[0-9]+$/.test(s)) v = BigInt(s);
    if (v === null) return null;
    return neg ? -v : v;
  }

  function parseMem(inner, line) {
    const m = { t: 'mem', base: null, index: null, scale: 1n, disp: 0n };
    const s = inner.replace(/\s+/g, '');
    if (!s) throw new AsmError(line, 'empty memory address []');
    const terms = s.match(/[+-]?[^+-]+/g);
    if (terms.join('') !== s) throw new AsmError(line, `bad address [${inner}]`);
    for (const term of terms) {
      const neg = term[0] === '-', body = term.replace(/^[+-]/, '').toLowerCase();
      const parts = body.split('*');
      const reg = parts.find((p) => REGS[p]);
      if (reg) {
        const r = REGS[reg];
        if (r.size !== 64) throw new AsmError(line, `use a 64-bit register in an address, not ${reg}`);
        if (neg) throw new AsmError(line, `a register cannot be subtracted in an address`);
        if (parts.length === 1) {
          if (m.base === null) m.base = r.i; else if (m.index === null) m.index = r.i; else throw new AsmError(line, `too many registers in [${inner}]`);
        } else if (parts.length === 2) {
          const sc = parseNum(parts[0] === reg ? parts[1] : parts[0]);
          if (![1n, 2n, 4n, 8n].includes(sc)) throw new AsmError(line, `the scale must be 1, 2, 4 or 8 in [${inner}]`);
          if (m.index !== null) { if (m.base === null) { m.base = m.index; m.scale = 1n; } else throw new AsmError(line, `too many registers in [${inner}]`); }
          m.index = r.i; m.scale = sc;
        } else throw new AsmError(line, `bad address term ${term}`);
      } else {
        const n = parts.length === 1 ? parseNum(body) : parts.reduce((a, p) => (a === null || parseNum(p) === null ? null : a * parseNum(p)), 1n);
        if (n === null) throw new AsmError(line, `'${body}' is not a register or a number`);
        m.disp += neg ? -n : n;
      }
    }
    return m;
  }

  function parseOp(s, line) {
    let size = 0, t = s.trim(), m;
    if ((m = /^(byte|word|dword|qword)\s+(?:ptr\s+)?/i.exec(t))) { size = SIZES[m[1].toLowerCase()]; t = t.slice(m[0].length).trim(); }
    if (t[0] === '[') {
      if (t[t.length - 1] !== ']') throw new AsmError(line, `missing ] in ${s}`);
      const op = parseMem(t.slice(1, -1), line); op.size = size; return op;
    }
    const low = t.toLowerCase();
    if (REGS[low]) {
      const r = REGS[low];
      if (size && size !== r.size) throw new AsmError(line, `${low} is not a ${Object.keys(SIZES).find((k) => SIZES[k] === size)}`);
      return { t: 'reg', ...r, name: low };
    }
    const n = parseNum(t);
    if (n !== null) return { t: 'imm', v: n, size: 0 };
    if (/^\.?[A-Za-z_][\w.$?@]*$/.test(t)) return { t: 'label', name: t };
    throw new AsmError(line, `cannot read operand '${s}'`);
  }

  // checks the operand forms and works out the operation size, the way NASM would
  function check(ins) {
    const { op, args, line } = ins, n = args.length, [a, b, c] = args;
    const err = (msg) => { throw new AsmError(line, msg); };
    const want = (k) => { if (n !== k) err(`${op} takes ${k} operand${k === 1 ? '' : 's'}, not ${n}`); };
    const rm = (x) => x.t === 'reg' || x.t === 'mem';
    const noSize = () => err(`${op}: operation size not specified (write byte, word, dword or qword before the [ ])`);
    const pairSize = (d, s) => {
      if (d.t === 'mem' && s.t === 'mem') err(`${op} cannot take two memory operands`);
      if (!rm(d)) err(`${op}: the first operand must be a register or memory`);
      if (s.t === 'label') err(`${op}: a label cannot be used as a value here`);
      const size = d.size || s.size;
      if (!size) noSize();
      if (d.size && s.size && d.size !== s.size) err(`${op}: operand sizes do not match (${d.size} and ${s.size} bits)`);
      return size;
    };
    if (ILLEGAL.has(op)) { ins.kind = 'illegal'; return; }
    if (op === 'jmp' || op === 'call' || op === 'loop' || op === 'jrcxz' || op === 'jecxz' || (ins.cc && ins.base === 'j')) {
      want(1); if (a.t !== 'label') err(`${op} needs a label`); return;
    }
    if (NOARG.has(op)) { want(0); return; }
    if (STRING.test(op)) { want(0); ins.size = STR_SIZE[STRING.exec(op)[2]]; return; }
    if (ins.rep) err(`rep only works with stos, movs and lods here`);
    if (TWO.has(op)) {
      want(2); ins.size = pairSize(a, b);
      if (op === 'xchg' && (a.t === 'imm' || b.t === 'imm')) err('xchg needs two registers or a register and memory');
      return;
    }
    if (ONE.has(op)) { want(1); if (!rm(a)) err(`${op} needs a register or memory`); if (!a.size) noSize(); ins.size = a.size; return; }
    if (SHIFT.has(op)) {
      want(2); if (!rm(a)) err(`${op} needs a register or memory`); if (!a.size) noSize();
      if (!(b.t === 'imm' || (b.t === 'reg' && b.name === 'cl'))) err(`${op}: the count must be a number or cl`);
      ins.size = a.size; return;
    }
    if (BIT.has(op)) {
      want(2); if (!rm(a)) err(`${op} needs a register or memory`);
      if (!(b.t === 'imm' || b.t === 'reg')) err(`${op}: the bit number must be a number or a register`);
      ins.size = pairSize(a, b); if (ins.size === 8) err(`${op} does not take byte operands`); return;
    }
    if (op === 'movzx' || op === 'movsx' || op === 'movsxd') {
      want(2); if (a.t !== 'reg') err(`${op} needs a register first`); if (!rm(b)) err(`${op} needs a register or memory second`);
      if (!b.size) noSize();
      if (b.size >= a.size || (op === 'movsxd' ? b.size !== 32 : b.size > 16)) err(`${op} cannot widen ${b.size} bits to ${a.size}`);
      ins.size = a.size; return;
    }
    if (op === 'lea') { want(2); if (a.t !== 'reg' || a.size < 16) err('lea needs a 16, 32 or 64-bit register first'); if (b.t !== 'mem') err('lea needs an address [ ] second'); ins.size = a.size; return; }
    if (op === 'imul') {
      if (n === 1) { if (!rm(a)) err('imul needs a register or memory'); if (!a.size) noSize(); ins.size = a.size; return; }
      if (n < 2 || n > 3) err('imul takes 1, 2 or 3 operands');
      if (a.t !== 'reg' || a.size === 8) err('imul needs a 16, 32 or 64-bit register first');
      if (n === 2) ins.size = pairSize(a, b); else { if (!rm(b) || c.t !== 'imm') err('imul with 3 operands is: imul reg, reg/mem, number'); ins.size = pairSize(a, b); }
      return;
    }
    if (ins.cc && ins.base === 'cmov') { want(2); if (a.t !== 'reg' || a.size === 8) err(`${op} needs a 16, 32 or 64-bit register first`); if (!rm(b)) err(`${op} needs a register or memory second`); ins.size = pairSize(a, b); return; }
    if (ins.cc && ins.base === 'set') { want(1); if (!rm(a) || (a.size && a.size !== 8)) err(`${op} needs a byte register or byte memory`); ins.size = 8; return; }
    if (op === 'push' || op === 'pop') {
      want(1);
      if (a.t === 'label' || (op === 'pop' && a.t === 'imm')) err(`${op} needs a register${op === 'push' ? ', memory or number' : ' or memory'}`);
      if (a.size && a.size !== 64) err(`${op} works on 64-bit values here`); ins.size = 64; return;
    }
    err(`unknown instruction '${op}'`);
  }

  /** parse(src) -> {ins: [{op, args, line, size, ...}], labels: {name: index}}. Throws AsmError (with .line) on a mistake. */
  function parse(src) {
    const prog = { ins: [], labels: {}, first: null };
    const refs = [];
    let scope = '';
    String(src).split('\n').forEach((raw, k) => {
      const line = k + 1;
      let s = stripComment(raw).trim(), m;
      while ((m = /^(\.?[A-Za-z_$?@][\w.$?@]*)\s*:/.exec(s))) {
        let name = m[1];
        if (name[0] === '.') { if (!scope) throw new AsmError(line, `local label ${name} needs a function label above it`); name = scope + name; } else scope = name;
        if (name in prog.labels) throw new AsmError(line, `label '${m[1]}' is defined twice`);
        prog.labels[name] = prog.ins.length;
        if (prog.first === null && m[1][0] !== '.') prog.first = name;
        s = s.slice(m[0].length).trim();
      }
      if (!s) return;
      if (/^(global|extern|section|segment|bits|default|align)\b/i.test(s) || /^\[(bits|section|default)\b/i.test(s)) return;
      const sp = /^(\S+)\s*(.*)$/.exec(s);
      let op = sp[1].toLowerCase(), rest = sp[2], rep = false;
      if (op === 'rep') { rep = true; const t = /^(\S+)\s*(.*)$/.exec(rest); if (!t) throw new AsmError(line, 'rep needs an instruction after it'); op = t[1].toLowerCase(); rest = t[2]; }
      const ins = { op, line, rep, args: rest ? splitOps(rest).map((o) => parseOp(o, line)) : [] };
      const cc = /^(j|cmov|set)([a-z]+)$/.exec(op);
      if (cc && op !== 'jmp' && op !== 'jrcxz' && op !== 'jecxz' && CC[cc[2]]) { ins.base = cc[1]; ins.cc = CC[cc[2]]; }
      check(ins);
      for (const a of ins.args) if (a.t === 'label') { a.full = a.name[0] === '.' ? scope + a.name : a.name; refs.push(a); }
      prog.ins.push(ins);
    });
    for (const r of refs) {
      if (!(r.full in prog.labels)) {
        const ins = prog.ins.find((i) => i.args.includes(r));
        throw new AsmError(ins.line, `label '${r.name}' is not defined`);
      }
      r.target = prog.labels[r.full];
    }
    return prog;
  }

  // ---- running ----

  class Crash extends Error { constructor(kind, message) { super(message); this.kind = kind; } }

  function machine() {
    const mem = new Uint8Array(SIZE), view = new DataView(mem.buffer);
    const r = new Array(16).fill(0n), f = { zf: false, sf: false, cf: false, of: false };
    r[4] = TOP;
    const at = (addr, bytes, what) => {
      const a = mask(addr, 64);
      if (a < BASE || a + BigInt(bytes) > TOP) throw new Crash('segfault', `Segmentation fault: ${what} of ${bytes} byte${bytes > 1 ? 's' : ''} at ${hex(a)}, outside the program's memory`);
      return Number(a - BASE);
    };
    const load = (addr, size) => {
      const o = at(addr, size / 8, 'read');
      return size === 8 ? BigInt(mem[o]) : size === 16 ? BigInt(view.getUint16(o, true)) : size === 32 ? BigInt(view.getUint32(o, true)) : view.getBigUint64(o, true);
    };
    const store = (addr, size, v) => {
      const o = at(addr, size / 8, 'write'); v = mask(v, size);
      if (size === 8) mem[o] = Number(v); else if (size === 16) view.setUint16(o, Number(v), true); else if (size === 32) view.setUint32(o, Number(v), true); else view.setBigUint64(o, v, true);
    };
    const getReg = (x) => (x.hi ? (r[x.i] >> 8n) & 0xffn : mask(r[x.i], x.size));
    const setReg = (x, v) => {
      if (x.size === 64) r[x.i] = mask(v, 64);
      else if (x.size === 32) r[x.i] = mask(v, 32); // a 32-bit write clears the top half
      else if (x.hi) r[x.i] = (r[x.i] & ~0xff00n) | (mask(v, 8) << 8n);
      else r[x.i] = (r[x.i] & ~MASK[x.size]) | mask(v, x.size);
    };
    return { mem, view, r, f, load, store, getReg, setReg };
  }

  function addrOf(cpu, m) {
    let a = m.disp;
    if (m.base !== null) a += cpu.r[m.base];
    if (m.index !== null) a += cpu.r[m.index] * m.scale;
    return mask(a, 64);
  }
  const get = (cpu, x, size) => (x.t === 'reg' ? cpu.getReg(x) : x.t === 'mem' ? cpu.load(addrOf(cpu, x), size) : mask(x.v, size));
  const put = (cpu, x, size, v) => (x.t === 'reg' ? cpu.setReg(x, v) : cpu.store(addrOf(cpu, x), size, v));
  const sz = (cpu, v, size) => { cpu.f.zf = mask(v, size) === 0n; cpu.f.sf = msb(v, size); };
  const RAX = REGS.rax, RDX = REGS.rdx, RCX = REGS.rcx, RSI = REGS.rsi, RDI = REGS.rdi;
  const acc = (size) => (size === 8 ? [REGS.al, REGS.ah] : size === 16 ? [REGS.ax, REGS.dx] : size === 32 ? [REGS.eax, REGS.edx] : [RAX, RDX]);

  function addSub(cpu, a, b, size, sub, carryIn) {
    const m = MASK[size], full = sub ? a - b - carryIn : a + b + carryIn, res = mask(full, size);
    cpu.f.cf = sub ? full < 0n : full > m;
    cpu.f.of = sub ? msb(a, size) !== msb(b, size) && msb(res, size) !== msb(a, size) : msb(a, size) === msb(b, size) && msb(res, size) !== msb(a, size);
    sz(cpu, res, size);
    return res;
  }

  /** run(prog, {entry, regs, setup(cpu), maxSteps}) -> {cpu, crash: null|{kind, line, message}, steps} */
  function run(prog, opts = {}) {
    const cpu = machine(), maxSteps = opts.maxSteps || 300000;
    if (opts.setup) opts.setup(cpu);
    cpu.r[4] -= 8n; cpu.store(cpu.r[4], 64, DONE);
    const entry = opts.entry || prog.first;
    let ip = entry ? prog.labels[entry] : 0, steps = 0, line = null;
    if (ip === undefined) return { cpu, steps, crash: { kind: 'illegal', line: null, message: `there is no label '${entry}' to start from` } };
    const push = (v) => { cpu.r[4] = mask(cpu.r[4] - 8n, 64); cpu.store(cpu.r[4], 64, v); };
    const pop = () => { const v = cpu.load(cpu.r[4], 64); cpu.r[4] = mask(cpu.r[4] + 8n, 64); return v; };
    try {
      for (;;) {
        if (ip === null) return { cpu, steps, crash: null };
        if (ip < 0 || ip >= prog.ins.length) throw new Crash('segfault', 'Segmentation fault: the program ran past its last instruction (a missing ret?)');
        if (++steps > maxSteps) throw new Crash('timeout', `Stopped after ${maxSteps} steps: the program never reached ret (an endless loop?)`);
        const ins = prog.ins[ip], [a, b, c] = ins.args, size = ins.size, op = ins.op, f = cpu.f;
        line = ins.line;
        let next = ip + 1;
        if (ins.kind === 'illegal') throw new Crash('illegal', `Illegal instruction: ${op} is not allowed in the sandbox`);
        if (ins.cc) {
          if (ins.base === 'j') { if (ins.cc(f)) next = a.target; }
          else if (ins.base === 'set') put(cpu, a, 8, ins.cc(f) ? 1n : 0n);
          else { const v = get(cpu, b, size); if (ins.cc(f)) cpu.setReg(a, v); else if (size === 32) cpu.setReg(a, cpu.getReg(a)); }
        } else switch (op) {
          case 'mov': put(cpu, a, size, get(cpu, b, size)); break;
          case 'movzx': cpu.setReg(a, get(cpu, b, b.size)); break;
          case 'movsx': case 'movsxd': cpu.setReg(a, signed(get(cpu, b, b.size), b.size)); break;
          case 'lea': cpu.setReg(a, addrOf(cpu, b)); break;
          case 'xchg': { const x = get(cpu, a, size), y = get(cpu, b, size); put(cpu, a, size, y); put(cpu, b, size, x); break; }
          case 'add': case 'adc': put(cpu, a, size, addSub(cpu, get(cpu, a, size), get(cpu, b, size), size, false, op === 'adc' && f.cf ? 1n : 0n)); break;
          case 'sub': case 'sbb': put(cpu, a, size, addSub(cpu, get(cpu, a, size), get(cpu, b, size), size, true, op === 'sbb' && f.cf ? 1n : 0n)); break;
          case 'cmp': addSub(cpu, get(cpu, a, size), get(cpu, b, size), size, true, 0n); break;
          case 'inc': case 'dec': { const cf = f.cf; put(cpu, a, size, addSub(cpu, get(cpu, a, size), 1n, size, op === 'dec', 0n)); f.cf = cf; break; }
          case 'neg': { const v = get(cpu, a, size), res = mask(-v, size); f.cf = v !== 0n; f.of = v === 1n << BigInt(size - 1); sz(cpu, res, size); put(cpu, a, size, res); break; }
          case 'not': put(cpu, a, size, ~get(cpu, a, size)); break;
          case 'and': case 'or': case 'xor': case 'test': {
            const x = get(cpu, a, size), y = get(cpu, b, size), res = op === 'or' ? x | y : op === 'xor' ? x ^ y : x & y;
            f.cf = f.of = false; sz(cpu, res, size); if (op !== 'test') put(cpu, a, size, res); break;
          }
          case 'shl': case 'sal': case 'shr': case 'sar': case 'rol': case 'ror': {
            const cnt = get(cpu, b, 8) & (size === 64 ? 63n : 31n);
            if (cnt === 0n) break;
            const x = get(cpu, a, size), S = BigInt(size);
            let res;
            if (op === 'shl' || op === 'sal') { res = mask(x << cnt, size); f.cf = cnt <= S && ((x >> (S - cnt)) & 1n) === 1n; f.of = msb(res, size) !== f.cf; sz(cpu, res, size); }
            else if (op === 'shr') { res = x >> cnt; f.cf = ((x >> (cnt - 1n)) & 1n) === 1n; f.of = msb(x, size); sz(cpu, res, size); }
            else if (op === 'sar') { const s = signed(x, size); res = mask(s >> cnt, size); f.cf = ((s >> (cnt - 1n)) & 1n) === 1n; f.of = false; sz(cpu, res, size); }
            else { const k = cnt % S; res = op === 'rol' ? mask((x << k) | (x >> (S - k)), size) : mask((x >> k) | (x << (S - k)), size); f.cf = op === 'rol' ? (res & 1n) === 1n : msb(res, size); }
            put(cpu, a, size, res); break;
          }
          case 'imul': {
            if (!b) {
              const [lo, hi] = acc(size), p = signed(cpu.getReg(lo), size) * signed(get(cpu, a, size), size);
              if (size === 8) cpu.setReg(REGS.ax, p); else { cpu.setReg(lo, p); cpu.setReg(hi, p >> BigInt(size)); }
              f.cf = f.of = signed(mask(p, size), size) !== p; sz(cpu, p, size); break;
            }
            const p = signed(get(cpu, c ? b : a, size), size) * signed(c ? mask(c.v, size) : get(cpu, b, size), size);
            f.cf = f.of = signed(mask(p, size), size) !== p; sz(cpu, p, size); cpu.setReg(a, p); break;
          }
          case 'mul': {
            const [lo, hi] = acc(size), p = cpu.getReg(lo) * get(cpu, a, size);
            if (size === 8) cpu.setReg(REGS.ax, p); else { cpu.setReg(lo, p); cpu.setReg(hi, p >> BigInt(size)); }
            f.cf = f.of = p >> BigInt(size) !== 0n; sz(cpu, p, size); break;
          }
          case 'div': case 'idiv': {
            const [lo, hi] = acc(size), S = BigInt(size), d = get(cpu, a, size);
            if (d === 0n) throw new Crash('fpe', 'Floating point exception: division by zero');
            let n = size === 8 ? cpu.getReg(REGS.ax) : (cpu.getReg(hi) << S) | cpu.getReg(lo);
            let q, rem;
            if (op === 'div') { q = n / d; rem = n % d; if (q > MASK[size]) throw new Crash('fpe', 'Floating point exception: the quotient does not fit (is rdx zero before div?)'); }
            else { n = signed(n, size * 2); const sd = signed(d, size); q = n / sd; rem = n % sd; if (q !== signed(mask(q, size), size)) throw new Crash('fpe', 'Floating point exception: the quotient does not fit (use cqo before idiv)'); }
            if (size === 8) { cpu.setReg(REGS.al, q); cpu.setReg(REGS.ah, rem); } else { cpu.setReg(lo, q); cpu.setReg(hi, rem); }
            break;
          }
          case 'bt': case 'btr': case 'bts': case 'btc': {
            // shortcut: a register bit number is taken modulo the operand size even for memory, unlike a real CPU's bit strings
            const x = get(cpu, a, size), bit = get(cpu, b, size) & BigInt(size - 1), m = 1n << bit;
            f.cf = (x & m) !== 0n;
            if (op !== 'bt') put(cpu, a, size, op === 'btr' ? x & ~m : op === 'bts' ? x | m : x ^ m);
            break;
          }
          case 'cqo': cpu.setReg(RDX, msb(cpu.r[0], 64) ? MASK[64] : 0n); break;
          case 'cdq': cpu.setReg(REGS.edx, msb(cpu.r[0], 32) ? MASK[32] : 0n); break;
          case 'cwd': cpu.setReg(REGS.dx, msb(cpu.r[0], 16) ? MASK[16] : 0n); break;
          case 'cdqe': cpu.setReg(RAX, signed(cpu.getReg(REGS.eax), 32)); break;
          case 'cwde': cpu.setReg(REGS.eax, signed(cpu.getReg(REGS.ax), 16)); break;
          case 'cbw': cpu.setReg(REGS.ax, signed(cpu.getReg(REGS.al), 8)); break;
          case 'clc': f.cf = false; break;
          case 'stc': f.cf = true; break;
          case 'cmc': f.cf = !f.cf; break;
          case 'nop': break;
          case 'push': push(a.t === 'imm' ? mask(a.v, 64) : get(cpu, a, 64)); break;
          case 'pop': put(cpu, a, 64, pop()); break;
          case 'leave': cpu.r[4] = cpu.r[5]; cpu.r[5] = pop(); break;
          case 'jmp': next = a.target; break;
          case 'call': push(CODE + BigInt(ip + 1)); next = a.target; break;
          case 'loop': cpu.r[1] = mask(cpu.r[1] - 1n, 64); if (cpu.r[1] !== 0n) next = a.target; break;
          case 'jrcxz': if (cpu.r[1] === 0n) next = a.target; break;
          case 'jecxz': if (mask(cpu.r[1], 32) === 0n) next = a.target; break;
          case 'ret': {
            const to = pop();
            if (to === DONE) next = null;
            else if (to >= CODE && to < CODE + BigInt(prog.ins.length)) next = Number(to - CODE);
            else throw new Crash('segfault', `Segmentation fault: ret jumped to ${hex(to)}, which is not code (the stack was changed?)`);
            break;
          }
          default: {
            const sm = STRING.exec(op), bytes = BigInt(size / 8);
            if (ins.rep && cpu.r[1] === 0n) break;
            if (sm[1] === 'stos') { cpu.store(cpu.r[7], size, cpu.getReg(acc(size)[0])); cpu.r[7] = mask(cpu.r[7] + bytes, 64); }
            else if (sm[1] === 'movs') { cpu.store(cpu.r[7], size, cpu.load(cpu.r[6], size)); cpu.r[7] = mask(cpu.r[7] + bytes, 64); cpu.r[6] = mask(cpu.r[6] + bytes, 64); }
            else { cpu.setReg(acc(size)[0], cpu.load(cpu.r[6], size)); cpu.r[6] = mask(cpu.r[6] + bytes, 64); }
            if (ins.rep) { cpu.r[1] = mask(cpu.r[1] - 1n, 64); if (cpu.r[1] !== 0n) next = ip; } // one step per repetition
          }
        }
        ip = next;
      }
    } catch (e) {
      if (!(e instanceof Crash)) throw e;
      return { cpu, steps, crash: { kind: e.kind, line, message: e.message } };
    }
  }

  // ---- tests: buffers, registers and expected values ----

  const UNITS = { bytes: 8, words: 16, dwords: 32, qwords: 64 };
  const unitOf = (spec) => Object.keys(UNITS).find((k) => Array.isArray(spec[k])) || (typeof spec.str === 'string' ? 'str' : null);
  const specBytes = (spec) => { const u = unitOf(spec); const n = u === 'str' ? spec.str.length + 1 : u ? spec[u].length * UNITS[u] / 8 : 0; return Math.max(n, spec.size | 0); };

  // a value in a test: a number, a numeric string ("0xff", "-1", big ones), or the name of a buffer (its address)
  function value(v, addrs) {
    if (typeof v === 'string' && v in addrs) return addrs[v];
    if (typeof v === 'number') { if (!Number.isInteger(v)) throw new Error(`${v} is not a whole number`); return BigInt(v); }
    if (typeof v === 'bigint') return v;
    const n = parseNum(String(v)); if (n === null) throw new Error(`'${v}' is not a number or a buffer name`); return n;
  }

  function layout(mem) {
    const addrs = {}; let off = DATA0;
    for (const [name, spec] of Object.entries(mem || {})) {
      addrs[name] = BASE + BigInt(off);
      off += Math.ceil(specBytes(spec) / 16) * 16 + 16; // a 16-byte gap between buffers
      if (off > SIZE / 2) throw new Error('the test buffers are larger than the 32 KiB data area');
    }
    return addrs;
  }

  function readBuf(cpu, addr, spec) {
    const u = unitOf(spec);
    if (u === 'str') { let s = ''; for (let i = 0; i < spec.str.length; i++) s += String.fromCharCode(Number(cpu.load(addr + BigInt(i), 8))); return { str: s }; }
    const bits = UNITS[u], out = [];
    for (let i = 0; i < spec[u].length; i++) out.push(cpu.load(addr + BigInt(i * bits / 8), bits));
    return { [u]: out };
  }

  // how a 64-bit value is shown back: signed when the expected value was negative, as a Number when it is safe
  const show = (v, size, neg) => { const x = neg ? signed(v, size) : v; return x >= BigInt(Number.MIN_SAFE_INTEGER) && x <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(x) : x.toString(); };
  const isNeg = (w) => (typeof w === 'number' && w < 0) || (typeof w === 'string' && w.trim()[0] === '-');

  /** runTests(src, tests, opts) -> {ok, results: [{name, pass, got, want, crash?}], output, error, line?, crash}. Never throws. */
  function runTests(src, tests, opts = {}) {
    let prog;
    try { prog = parse(src); } catch (e) {
      if (!(e instanceof AsmError)) throw e;
      return { ok: false, results: [], output: '', error: e.message, line: e.line, crash: null };
    }
    const results = []; let crash = null, error = null;
    for (const t of tests || []) {
      const want = t.want || {}, name = t.name || 'test';
      try {
        const addrs = layout(t.mem);
        const out = run(prog, {
          entry: t.entry || opts.entry, maxSteps: opts.maxSteps,
          setup(cpu) {
            for (const [bn, spec] of Object.entries(t.mem || {})) {
              const u = unitOf(spec), at = addrs[bn];
              if (u === 'str') [...spec.str].forEach((ch, i) => cpu.store(at + BigInt(i), 8, BigInt(ch.charCodeAt(0) & 0xff)));
              else if (u) spec[u].forEach((v, i) => cpu.store(at + BigInt(i * UNITS[u] / 8), UNITS[u], value(v, addrs)));
            }
            for (const [rn, v] of Object.entries(t.regs || {})) { if (!REGS[rn]) throw new Error(`unknown register ${rn}`); cpu.setReg(REGS[rn], value(v, addrs)); }
          },
        });
        const got = {}; let pass = !out.crash;
        if (!out.crash) for (const [k, w] of Object.entries(want)) {
          if (k === 'mem') {
            got.mem = {};
            for (const [bn, spec] of Object.entries(w)) {
              if (!(bn in addrs)) throw new Error(`want.mem.${bn} is not a buffer of this test`);
              const g = readBuf(out.cpu, addrs[bn], spec), u = unitOf(spec);
              if (u === 'str') { got.mem[bn] = g; if (g.str !== spec.str) pass = false; continue; }
              got.mem[bn] = { [u]: g[u].map((v, i) => show(v, UNITS[u], isNeg(spec[u][i]))) };
              g[u].forEach((v, i) => { if (v !== mask(value(spec[u][i], addrs), UNITS[u])) pass = false; });
            }
          } else {
            const reg = REGS[k]; if (!reg) throw new Error(`unknown register ${k} in want`);
            const v = out.cpu.getReg(reg);
            got[k] = show(v, reg.size, isNeg(w));
            if (v !== mask(value(w, addrs), reg.size)) pass = false;
          }
        }
        results.push(out.crash ? { name, pass: false, got: null, want, crash: out.crash } : { name, pass, got, want });
        if (out.crash && !crash) crash = out.crash;
      } catch (e) { // a broken test (not the player's fault)
        results.push({ name, pass: false, got: null, want, error: e.message });
        if (!error) error = `test '${name}': ${e.message}`;
      }
    }
    return { ok: !crash && !error && results.every((r) => r.pass), results, output: '', error, crash };
  }

  const api = { parse, run, runTests, REGS, BASE, SIZE, AsmError };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { const PS = (root.PS = root.PS || {}); (PS.run = PS.run || {}).x86 = api; }
})(typeof window !== 'undefined' ? window : globalThis);
