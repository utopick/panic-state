# Learn mode

Learn mode teaches coding and prompting with the same caret and keys as a match. It opens from the title (the Learn button, or the L key), and it has three kinds of track. Nico's track, "Learn to code from zero", is for people and kids who know nothing yet, and it uses a small pseudocode that really runs. The Shopkeeper's track, "Learn to prompt", teaches how to ask an AI for code, and an offline rubric checks the prompts, so no AI is ever called. The language tracks (Python, JavaScript, Java, Go, C, Rust and x86-64 asm) each have four stages: Functions, A small program, A game, and Something bigger.

This page is for whoever writes lessons. It describes the file format exactly, and `node --test tests/` checks every track file against it, so a mistake shows up as a failing test that names the lesson.

## Where things are

The lessons are plain data, one file per track, in `js/core/learn/<track>.js`. The rules that read them are in `js/core/learn/check.js` (the lists of types and stages, the gap and prompt checks, which lessons are open, the stars, and `validate()`), the safety pre-check for free code is `js/core/learn/safety.js`, and the pseudocode interpreter is `js/core/pseudo.js`. All of these are pure and run in node. The screens are `js/ui/learn.js` with their look in `css/learn.css`, and the markup is the `s-learn` and `s-lesson` sections of `index.html`.

A new track file has to be added to `index.html` as a `<script>` after `js/core/learn/check.js`, and then `tools/build-sw.sh` must run so the offline cache lists it. The test loads every `.js` file in `js/core/learn/` on its own, so it checks a new file even before it is in the page.

## A track file

Every track file starts with the same line and then sets one track:

```js
var PS = window.PS = window.PS || {}; PS.LEARN = PS.LEARN || {}; PS.LEARN.tracks = PS.LEARN.tracks || {};
PS.LEARN.tracks.python = { ... };
```

| Field | What it is |
|---|---|
| `id` | The track id, and also its key in `PS.LEARN.tracks`. It is `nico`, `shopkeeper`, or a language id: `python`, `javascript`, `java`, `go`, `c`, `rust` or `asm`. The Learn screen lists them in that order (`ORDER` in check.js). |
| `host` | The character who teaches, a key of `CHARS` in `js/core/roster.js`. Their head and accent colour frame every lesson. Nico is the only host with story expressions, so only his face changes (neutral, cheer, panic, smug, victory). |
| `lang` | `pseudo` for Nico's track, `prompt` for the Shopkeeper's, and the track id for a language track. It decides how free code runs. |
| `indent` | Spaces per indentation step in this track's code. Tab crosses one step in typing lessons, and every line of code must be indented by a multiple of it. Python uses 4, JavaScript 2, and pseudocode 2. |
| `title` | The track's name on the Learn screen, such as "Learn to code from zero". |
| `blurb` | One or two plain sentences under the title. |
| `stages` | The list of stages, in order. |

A language track's stages must be called exactly "Functions", "A small program", "A game" and "Something bigger", in that order (`STAGES` in check.js). A track may have fewer than four while it is being written, but never other names. Nico's and the Shopkeeper's tracks name their stages freely.

## Stages

| Field | What it is |
|---|---|
| `id` | Lowercase letters, digits and dashes, unique in the track. Saved progress uses it, so never rename a stage that players have reached. |
| `title` | The name shown on the Learn screen and in the lesson header. |
| `lessons` | The lessons, in the order they are played. |
| `skip` | A skip test. Every stage of a language track needs one, and the other tracks may have one. |

A skip test is `{ pass, lessons }`, where `lessons` is a short list of `quiz`, `gap` or `type` lessons (the same format as below, with their own unique ids) and `pass` is how many must be right. Each question counts once, right or wrong, and a typing question counts as right with at most two wrong keys. Passing marks the stage as skipped, which opens every lesson in it and opens the next stage. Hints are hidden in a skip test.

## Unlock rules

The first stage is always open, and a stage opens when the stage before it is done or skipped. A stage is done when every lesson in it has at least one star. Inside an open stage, the first lesson is open and each other lesson opens when the one before it is done, unless the stage was skipped, in which case all of them are open. The Start button plays the first open lesson without a star, and the skip test button offers the first open stage that is not done and has a skip test.

## Lessons

Every lesson has these fields:

| Field | What it is |
|---|---|
| `id` | Lowercase letters, digits and dashes, unique in the whole track (skip tests included). Progress is saved under `<track>/<id>`, so never rename a lesson that has shipped. A prefix per track keeps them apart, such as `n-`, `s-`, `py-` and `js-`. |
| `type` | `type`, `gap`, `quiz`, `free` or `prompt`. |
| `title` | A short title in sentence case. |
| `say` | What the host says, as a text or a list of texts. Each text becomes its own paragraph, so write short, plain sentences, one idea each. A word between backticks is shown as code. |
| `hint` | Optional, a text or a list of texts, shown when the player asks (the Hint button or Alt+H). Using it costs a star. |
| `task` | Optional for most types and required for `free` and `prompt`: what to do, shown above the work area. |
| `inputs` | Optional, pseudocode only: the answers ASK receives when a `type` or `gap` program runs, as a list of texts. |
| `output` | Optional, pseudocode only: what a `type` or `gap` program says, one text per line. The test runs the program and checks it, and the player sees the output after finishing. |

Code is always a list of lines, never one string with line breaks. Lines may not contain tabs, may not end in a space, may not be longer than 60 characters, and must be indented by a multiple of the track's `indent`.

### type

The player types `code` exactly, with the match's caret and rules (`js/core/engine.js` runs the lesson as a one-function assignment). Tab crosses one indentation step, Enter ends a line, a wrong key leaves the caret where it is, and with "Skip indentation" on in Settings the indentation is skipped. For pseudocode the program then runs and its output is shown.

```js
{ id: 'py-greet', type: 'type', title: 'Your first function',
  say: ['A function starts with def ...', 'The lines inside are indented by four spaces.'],
  code: ['def greet(name):', '    return "Hi, " + name'] }
```

### gap

`code` holds blanks, each written as `[___]` (an open bracket, three underscores and a close bracket), and `answers` holds one list of accepted answers per blank, in the order the blanks appear. Before comparing, both sides are trimmed and every run of spaces becomes one space, so `  return ` matches `return`, but case and other characters count. List every spelling you accept, for example `['CONSTANT', 'constant']`. Enter checks.

```js
{ id: 'py-area', type: 'gap', title: 'Giving a value back', say: '...',
  task: 'Fill the blank so area gives back the width times the height.',
  code: ['def area(w, h):', '    [___] w * h'],
  answers: [['return']] }
```

For pseudocode, the test fills every blank with its first answer and runs the program, so the first answer must make a working program (and match `output` if it is given).

### quiz

`question` is the question, `choices` holds two to four answers, and `answer` is the index of the right one, counting from 0. `code` is optional and is shown above the question, and `why` is optional and is shown after the right answer. Keys 1 to 4 choose. A wrong choice is greyed out and the player tries again.

### free

The player writes code in an editor that starts with `code` (use `['']` for an empty editor, and a starter such as `['def add(a, b):', '    ']` is fine). Tab inserts one indentation step and Enter keeps the indentation of the line above. Ctrl+Enter (Cmd+Enter on a Mac) checks. Free lessons exist only for `pseudo`, `javascript`, `python` and `asm` (`FREE_LANGS`), so Java, Go, C and Rust never get them. Every free lesson needs `task`, `tests` and `solution` (the lines of a correct answer, which the pseudocode test runs against its own tests). `need` is optional: a list of words the code must use, such as `['WHILE']`, so a lesson about a loop cannot be passed without one.

For pseudocode, each test is `{ inputs, output }`: the answers ASK receives (optional) and the lines the program must say, compared exactly.

```js
tests: [{ inputs: ['Nico'], output: ['Hi, Nico'] }, { inputs: ['Mina'], output: ['Hi, Mina'] }]
```

For JavaScript and Python, the code first goes through `js/core/learn/safety.js`, and then through the Runner port (`app.ports.runner.run(lang, code, tests)`), which runs it in a sandbox. The tests are passed to the runner unchanged. A function test is `{ name, call, want }`: `call` is an expression in the lesson's language that is evaluated after the player's code, and `want` is the value it must return, compared as plain data (numbers, text, true and false, lists and simple objects). A program test is `{ name, stdin, wantOutput }` instead: the code runs from the top with `stdin` as its input lines, and what it prints is compared with `wantOutput`. `docs/RUNNERS.md` describes both exactly.

```js
tests: [{ name: 'add(2, 3) is 5', call: 'add(2, 3)', want: 5 }]
```

For asm, a test is `{ name, regs, want }`, where `regs` sets registers before the code runs (such as `{ rdi: 2, rsi: 3 }`, following the System V calling convention) and `want` lists the registers expected afterwards (such as `{ rax: 5 }`). A test may also name buffers in `mem` and check them in `want.mem`, as `docs/RUNNERS.md` explains.

When the Runner port is missing, a free lesson in those languages says so and offers "Skip for now", which gives it one star so the track can go on.

### prompt

Only the Shopkeeper's track has prompt lessons. The player writes a prompt for `task`, and the check is offline: `rubric` is a list of items, each `{ label, any, tip }`, where `any` is a list of regular expressions written as strings (always case-insensitive, and remember that a backslash is written twice inside a JavaScript string, as in `'\\bfix\\b'`). An item passes when any of its patterns matches anywhere in the prompt. `label` says what the item checks ("Names the language") and `tip` says what to add when it fails ("Say which language you want the code in, such as Python or C."). `min` and `max` are the word counts the prompt must fall between. `forbid` is optional: a list of `{ any, tip }` that must not match, which the safety lesson uses to catch a pasted key. `example` is required: a prompt that passes, and the test checks that it really does, so a rubric that nobody could pass is caught at once.

```js
{ id: 's-goal', type: 'prompt', title: 'Say what you want', say: '...',
  task: 'Ask the AI for a function that adds up the prices in a shopping cart.',
  rubric: [
    { label: 'Names the job', any: ['\\b(sum|total|add)'], tip: 'Say what the function does: it adds up the prices.' },
    { label: 'Names the language', any: ['python', 'javascript', '\\bc\\b'], tip: 'Say which language you want.' },
  ],
  min: 8, max: 80,
  example: 'Write a Python function that adds up the prices in a shopping cart and returns the total.' }
```

Keep patterns generous. The rubric is there to teach what a good prompt contains, not to catch the player out, so accept the usual ways of saying each thing.

## Stars

A lesson earns one star for finishing, a second for getting it right the first time (for typing, without a wrong key), and a third for finishing without the hint. The best result is kept. Progress is saved in localStorage under `panic.learn` through the storage adapter, as `{ done: { 'track/lesson': stars }, skip: { 'track/stage': 1 } }`, and anything malformed is dropped when it loads.

## The pseudocode

Nico's pseudocode is run by `js/core/pseudo.js`, by hand, with no `eval`. A program only sees its own variables, ASK only gets the answers the lesson gives, and a run stops after 5000 steps, 500 lines of output, text longer than 10000 letters, lists longer than 10000 items, or 50 calls deep, with a friendly message. Errors give the line number. Keywords may be written in any case, but names are case-sensitive. Blank lines and lines starting with `#` or `//` are ignored, and indentation is only for people to read.

| Statement | Example |
|---|---|
| SAY shows a value | `SAY "Hi, " + name` |
| SET makes or changes a variable | `SET score TO score + 1`, `SET bag[2] TO "axe"` |
| CONSTANT makes a value that cannot change | `CONSTANT LIVES TO 3` |
| ASK reads the next answer | `ASK name` (an answer that looks like a number becomes a number) |
| IF, ELSE and END | `IF score > 5 THEN` ... `ELSE` ... `END` (THEN is optional, and END may be followed by any words, such as `END IF`) |
| REPEAT | `REPEAT 3 TIMES` ... `END` |
| WHILE | `WHILE count > 0` ... `END` (DO is optional) |
| FOR EACH | `FOR EACH item IN bag` ... `END` (a list, or the letters of a text) |
| ADD puts a value at the end of a list | `ADD "potion" TO bag` |
| DEFINE, RETURN and CALL | `DEFINE double(n)` ... `RETURN n * 2` ... `END`, then `SAY double(4)` or `CALL cheer("Mina")` |

Values are numbers, texts in double or single quotes, TRUE and FALSE, and lists such as `[1, 2, 3]`. Lists and texts count their items from 1, as in `bag[1]`, and `LENGTH(x)` gives the number of items or letters. The operators are `+ - * /` and `MOD`, the comparisons `= <> < > <= >=` (also `==` and `!=`), and `AND`, `OR` and `NOT`. A `+` with text on either side joins them, so `"level " + 3` is `level 3`. IF and WHILE need TRUE or FALSE, so `IF score THEN` is an error that asks for a question such as `score > 3`. DEFINE goes at the left edge of the program, it can be called before or after the line that defines it, and inside it SET changes a variable that already exists outside, or else makes a new one of its own. Numbers show without trailing zeros (`7 / 2` says `3.5`), TRUE and FALSE show in capitals, lists show as `[a, b]`, and a function with no RETURN gives `nothing`.

## Safety

Free code in JavaScript, Python and asm only ever runs through the Runner port, and before that `js/core/learn/safety.js` refuses code that reaches for things no lesson needs, with a message that says why. In JavaScript that is the network (`fetch`, `XMLHttpRequest`, `WebSocket`, `importScripts`, `navigator`, `postMessage`), code built from text (`eval`, `Function`, reaching for `.constructor`, `setTimeout`, `import`, `require`, although a class may still have a constructor), saved data (`indexedDB`, `localStorage`, `caches`), the global object (`self`, `globalThis`, `window`, `document`), `\u` and `\x` escapes, names built from pieces of text inside `[ ]`, and huge numbers that could fill the memory before the time limit (in Python too). In Python it is imports of `os`, `sys`, `subprocess`, `socket`, `ctypes`, `shutil`, `pathlib`, `importlib`, `builtins`, `js`, `pyodide` and a few more, and the names `open`, `exec`, `eval`, `compile`, `__import__`, `getattr` and the dunder attributes that lead out of the sandbox. In asm only the emulator's instructions pass, and `syscall`, `int`, `sysenter` and the privileged instructions are refused by name. This check is a friendly first filter, and the sandbox behind the Runner port is the real wall, since no text check can catch every trick.

## Checking your work

Run `node --test tests/`. `tests/learn.test.js` validates every track file (each pseudocode program is run, each gap is filled and run, each free solution is run against its tests, and each prompt example is checked against its rubric), `tests/pseudo.test.js` covers the interpreter and `tests/safety.test.js` the pre-check. Then serve the folder and play the new lessons on a computer and at phone size (390 x 844), where the page must not scroll.
