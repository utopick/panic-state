# Runners: running a player's code safely

The Learn mode lets players write real code and check it against tests. That code is untrusted, so it never runs on the page itself. It goes through the `Runner` port (`PS.ports.runner`, described in `js/ports.js`), which hands it to a sandbox made for each language and always answers with a plain result, never an exception. The owner's rule is that a player must never be able to run anything dangerous or cause a real crash, and that everything works offline after the first load.

The files are all in `js/adapters/run/`. `runner.js` is the adapter that `js/app.js` puts in the port, `js-sandbox.js` is the JavaScript sandbox, `py-worker.js` is the Python sandbox, and `x86.js` is the assembly emulator. Pyodide, the Python interpreter, is vendored in `vendor/pyodide/`.

## Calling it

```js
const r = await app.ports.runner.run('python', code, [
  { name: 'adds', call: 'add(2, 3)', want: 5 },
  { name: 'prints', stdin: '3', wantOutput: '1\n2\n3' },
], { timeout: 5000, onProgress: (p) => show(p.stage, p.pct) });
// r = { ok, results: [{ name, pass, got, want, error? }], output, error, crash }
```

The language is `'javascript'`, `'python'` or `'asm'`. `ok` is true only when there was no error, no crash and every test passed. `error` is a mistake in the code itself, such as a syntax error or a refused import, written as `line 3: ...` when the line is known (Python and asm also give it as `line`). `crash` is null, or `{kind, line, message}` where kind is `timeout`, `segfault`, `illegal`, `fpe` (a division by zero, which Linux reports as "Floating point exception") or `crash` (the sandbox itself died, for example out of memory). The game can show a crash as an in-game crash screen, and none of them is a real one.

The options are `timeout` in milliseconds (2 s for JavaScript and 5 s for Python by default), `maxOutput` in characters (10 000), `onProgress({stage, pct})` while Python loads for the first time (stages `download`, `start` and `ready`), and `maxSteps` (300 000) and `entry` (a label) for asm.

## Writing tests

For JavaScript and Python a test is either a function call or a whole program. A call test is `{name, call, want}`: `call` is an expression written by the game (it is trusted, so it is pasted next to the player's code), and the value it returns is compared with `want` by deep equality on JSON values, so lists, objects, strings, numbers, booleans and null all work. A Python tuple counts as a list and dictionary keys become strings, the way JSON sees them, but `True` never equals `1`. A program test is `{name, stdin, wantOutput}`: the code runs from the top with `stdin` as its input lines (`input()` in Python, `readline()` or `prompt()` in JavaScript), and what it prints is compared with `wantOutput`, ignoring spaces at the ends of lines and blank lines at the end. With no tests at all the code just runs once and you get its output.

For asm a test follows the System V calling convention that the asm pack uses: arguments in `rdi`, `rsi`, `rdx`, `rcx`, `r8`, `r9`, and the result in `rax`.

```js
{ name: 'sum', regs: { rdi: 'a', rsi: 4 }, mem: { a: { qwords: [1, 2, 3, 4] } }, want: { rax: 10 } }
{ name: 'bar', regs: { rdi: 'bar', rsi: 3, rdx: 8 }, mem: { bar: { size: 8 } }, want: { mem: { bar: { str: '###.....' } } } }
```

`mem` names the buffers the test needs. Each one is `{bytes: []}`, `{words: []}`, `{dwords: []}`, `{qwords: []}` or `{str: '...'}` (a string gets a zero byte at its end), and `size` reserves more zeroed bytes. Wherever a value goes (a register, an entry of a list), the name of a buffer stands for its address, so a struct can point at another buffer, as in `ring: { qwords: [0, 0, 'buf', 8] }`. Numbers may be negative, and values too big for JavaScript numbers can be written as strings such as `'0xffffffffffffffff'`. `want` lists registers (any size, compared at that size, so `eax` checks only the low 32 bits) and buffers, and `got` comes back in the same shape. A value is shown signed when the expected value was negative.

## JavaScript

Each run gets its own Worker made from a Blob. The job (code and tests) is written into the Worker's source, so the Worker never listens for messages that could be faked. Before the player's code runs, the harness keeps private copies of what it needs and then removes, from the global object and every prototype above it, `fetch`, `XMLHttpRequest`, `WebSocket`, `WebTransport`, `EventSource`, `importScripts`, `indexedDB`, `caches`, `navigator`, `BroadcastChannel`, `Worker`, `SharedWorker`, `MessageChannel`, `postMessage` and the message listeners, `close`, storage, notifications, fonts (which can load URLs) and the old file system calls. Code built from strings is also cut off, because it could rebuild what was removed: `eval` and `Function` are gone, the `constructor` of every kind of function is unplugged, and `setTimeout` and `setInterval` take only functions. `import()` is syntax and cannot be deleted, so code containing the word `import` is refused before it runs. Then the global object and the built-in prototypes are frozen, the code runs in strict mode, `console.log` writes into the captured output, and each test result is posted as soon as it is known.

The page kills the Worker with `terminate()` when the time is up, which stops endless loops and runaway recursion (deep recursion also ends sooner as a `RangeError`). Results posted before the timeout are kept. Output is cut at `maxOutput`. One thing the browser gives no control over is memory: a program that allocates gigabytes in under two seconds can make the browser kill the Worker, which comes back as a `crash`, and in the worst case it can take the tab down with it. The static check that the Learn mode does before running code is the place to catch that.

## Python

Python runs in Pyodide 314.0.8 (CPython 3.14 compiled to WebAssembly, licence MPL-2.0, in `vendor/pyodide/LICENSE`). It was taken from the official npm package `pyodide@314.0.8`, whose sha512 integrity matched the registry (`sha512-74Wq1kXOC+CCEzAfxuRAO701nAcCMLjf8NrwvWpu8S41dVMXwXmLQ05dYB+F4e46AdnGo0oq7YHSVUpHsoarLQ==`), and only the core files are kept: `pyodide.mjs`, `pyodide.asm.mjs`, `pyodide.asm.wasm`, `python_stdlib.zip` and `pyodide-lock.json`, 13.5 MB together. No extra packages are included.

Nothing is loaded at game start. The first Python run starts a module Worker (`py-worker.js`), which loads Pyodide and reports its progress through `onProgress`. Later runs reuse the same Worker, so they start at once. When a run times out or Pyodide breaks, the Worker is thrown away and the next run loads a new one, which costs a second or two once the files are cached. Python runs one at a time.

The player's code never sees real Python. It is parsed first, and the syntax tree is refused if it reads a double-underscore attribute other than ordinary method names such as `__init__` (so no `__class__`, `__subclasses__`, `__globals__`, `__dict__` or `__builtins__`), a frame or code attribute such as `gi_frame` or `f_back`, or a double-underscore name. Imports are limited to `math`, `random`, `string`, `itertools`, `functools`, `collections`, `re`, `json`, `heapq` and `bisect`, and even those arrive as copies holding only their public, non-module names (so `json.codecs.sys` does not exist) and, in `string`, without `Formatter`, whose `get_field` reads any attribute named in a string. The code runs with its own globals and a reduced set of builtins: `open`, `exec`, `eval`, `compile`, `globals`, `locals`, `vars`, `breakpoint`, `help`, `exit`, `quit` and `memoryview` are gone, `getattr`, `setattr`, `hasattr` and `delattr` refuse the same names as the syntax check, `print` writes into the captured output and `input()` reads the test's `stdin`. So `os`, `sys`, `subprocess`, `socket`, `ctypes`, `shutil`, `pathlib`, `importlib`, `js` and `pyodide` cannot be imported.

There is a second wall behind the first. Once Pyodide has loaded, the Worker removes its own network, storage, messaging and worker APIs, the same list as the JavaScript sandbox, so even code that found a way past the Python checks would reach a JavaScript world with nowhere to go. Pyodide's files live in an in-memory file system, so there are no real files to read either. The one gap is that this Worker keeps `eval` and `Function` and cannot refuse `import()`, because Pyodide itself may need them, so the Python checks are the real guard there.

## asm

`x86.js` is a small x86-64 emulator that reads the NASM Intel syntax the game teaches. It is pure JavaScript with no timers or DOM, so it runs on the page's thread and node tests it directly. It knows the 64, 32, 16 and 8-bit registers (with `ah` to `dh` and `r8b` to `r15b`) and their rules (a 32-bit write clears the top half, an 8 or 16-bit write keeps the rest, a 32-bit `cmov` clears the top even when it does not move), addresses of the form `[base + index*scale + disp]` with `byte`, `word`, `dword` and `qword`, numbers in decimal, hex (`0x1f` or `1fh`), binary and characters (`'#'`), labels and local `.labels`, and `section`, `global` and `bits` lines, which it ignores. The instructions are `mov`, `movzx`, `movsx`, `movsxd`, `lea`, `xchg`, `add`, `adc`, `sub`, `sbb`, `cmp`, `inc`, `dec`, `neg`, `not`, `and`, `or`, `xor`, `test`, `shl`, `sal`, `shr`, `sar`, `rol`, `ror`, `imul` (one, two and three operands), `mul`, `div`, `idiv`, `cqo`, `cdq`, `cwd`, `cdqe`, `cwde`, `cbw`, `bt`, `btr`, `bts`, `btc`, `jmp`, every `jcc`, `cmovcc` and `setcc`, `loop`, `jrcxz`, `push`, `pop`, `call`, `ret`, `leave`, `nop`, `clc`, `stc`, `cmc`, and `stos`, `movs` and `lods` in every size with `rep`. The flags are ZF, SF, CF and OF (no parity or auxiliary flag). A mistake in the code, such as an unknown instruction, a missing size, mismatched sizes or a missing label, is reported before anything runs, with its line number.

Memory is one flat 64 KiB array starting at address `0x10000`. Buffers are laid out from its start with a 16-byte gap between them, and the stack grows down from its end, starting with a return address that ends the run when the function returns. Every read and write is checked, so touching an address outside it (a null pointer, a pointer past the end) ends the run with a `segfault` that names the line and the address. `syscall`, `int`, `sysenter`, `in`, `out`, `hlt` and other system instructions parse but end the run as `illegal` when reached. A `ret` to an address that is not code, running past the last instruction or a runaway stack is a `segfault`, a division by zero or an overflowing quotient is `fpe`, and more than `maxSteps` steps (each `rep` repetition counts as one) is a `timeout`. One known simplification is that `bt` and its relatives take a register bit number modulo the operand size even on memory, where a real processor would reach further along the bit string.

## Offline

The service worker (`sw.js`, written by `tools/build-sw.sh`) precaches the game, including the runners. It does not precache `vendor/`, because Pyodide is 13.5 MB and most players never open Learn Python. Instead its fetch handler keeps a copy of every `vendor/` file the first time one is fetched, in a cache of its own named after the vendored Pyodide (`panic-vendor-<checksum of pyodide.mjs>`), which survives game updates. So JavaScript and asm work offline from the first visit, and Python works offline after the first Python run made online.

## Updating Pyodide

Download the new npm package (`curl -LO https://registry.npmjs.org/pyodide/-/pyodide-<version>.tgz`), check its sha512 against the `integrity` field at `https://registry.npmjs.org/pyodide/<version>`, copy the five core files listed above and the `LICENSE` from the matching tag of the GitHub repo into `vendor/pyodide/`, update the version and integrity in this file, and run `tools/build-sw.sh` so the vendor cache gets a new name. Then run `tests/e2e_run.py`.

## Tests

`tests/x86.test.js` checks the emulator: every function of the asm pack against its `sample` and a few more inputs, each instruction family, the flags, the register sizes, the parse errors and every kind of crash. `tests/run.test.js` runs the JavaScript harness in a node `vm` context. `tests/e2e_run.py` checks all three runners in headless Chrome, including that the sandbox has no `fetch`, `importScripts` or `localStorage`, that an endless loop times out while the page stays responsive, that Python refuses `import os`, `open()` and several escape tricks, and that asm reports a segfault. To run it, serve the repo with `python3 -m http.server 8146` and run `python tests/e2e_run.py http://127.0.0.1:8146/`.
