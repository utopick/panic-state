/* Panic State ports: what the screens (js/ui/) need from the outside world, written as contracts. A port is a plain
   object with the methods listed below. js/app.js creates the adapters (js/adapters/) and fills PS.ports with them,
   and the screens only ever reach the outside world through PS.ports, so an adapter can be swapped (a fake storage in a
   test, another sound engine, a new art folder) without touching the screens. The rules in js/core/ need no ports. */
(function () {
  'use strict';

  /**
   * @typedef {Object} StoragePort  Saved data. js/adapters/storage.js keeps it in localStorage.
   * @property {Object} settings  The settings object, loaded and vetted (motion, contrast, size, layout, autoIndent,
   *   pressure, mistakes, skill, music, sfx). Screens change it in place and then call saveSettings().
   * @property {Object} progress  Campaign progress and the last versus picks, loaded and vetted (done, unlocked, char,
   *   outfit, vs, seenPerk). Screens change it in place and then call saveProgress().
   * @property {Object} learn  Learn mode progress, vetted: {done: {'track/lesson': stars 1 to 3}, skip: {'track/stage': 1}}.
   *   js/ui/learn.js changes it in place and then calls saveLearn().
   * @property {function(): void} saveSettings
   * @property {function(): void} saveProgress
   * @property {function(): void} saveLearn
   * @property {function(Object): void} appendLog  Adds one finished round to the match log (the last 60 are kept).
   * @property {function(): string} logText  The match log as JSON text, for "Copy match log".
   * @property {function(): Object} loadDebug  The debug menu's saved state {on, preset} (js/ui/debug.js checks the preset).
   * @property {function(Object): void} saveDebug
   */

  /**
   * @typedef {Object} AudioPort  Music and sound effects. js/adapters/audio.js synthesizes them with WebAudio.
   * @property {function(): void} init  Starts the audio context; call it from a user gesture.
   * @property {function(): void} vol  Applies the music and effects volumes from the settings.
   * @property {function(string|false): void} music  Plays 'menu', 'battle' or 'boss', or stops with false.
   * @property {Object<string, function>} fx  Sound effects such as fx.key(), fx.hit() or fx.combo(n). Any name is safe
   *   to call: unknown ones are silent.
   * @property {number} tension  Write-only, 0 to 1 (the player's load); the battle music grows with it.
   * @property {AudioContext|undefined} ctx  Read-only, for the end-to-end test.
   * @property {{music: string[], sfx: string[]}} names  Every song and effect name; assets/audio/audio.json may give
   *   any of them a recorded file, and the rest stay synthesized.
   */

  /**
   * @typedef {Object} ArtPort  The only place that knows where images live. js/adapters/art.js reads assets/.
   * @property {function(string, string): string} url  url(look, slot) gives the file for a character look (a
   *   character id, or an outfit look such as 'mina-academy' from roster.look()) and a slot: 'pose', 'sprites',
   *   'head', 'crash' or 'room'. A slot an outfit does not draw falls back to the base character's file.
   * @property {function(string): string} screen  screen(name) gives a menu or arena picture: 'arcade', 'versus',
   *   'academy', 'panic-state' or 'logo'.
   * @property {function(string): string} scene  scene(id) gives a story background, assets/scenes/<id>.webp (planned).
   * @property {function(string): string} map  map(name) gives a city map tile or layer, assets/map/<name>.webp (planned).
   * @property {function(string, string): string} expression  expression(look, name) gives a story expression such as
   *   'smile' from the character's expressions/ folder, or the pose when that expression is not drawn (planned).
   * @property {function(string, string, number): Promise<string>} tinted  tinted(look, slot, alt) gives the url of that art
   *   in colour alt `alt` (roster ALTS; 0 is the file itself). The recolour runs once, in slices, and is cached.
   * @property {function(string, number): string} accent  accent(id, alt) gives the character's accent colour in that alt,
   *   for the UI and the .outline class.
   */

  /**
   * @typedef {Object} FxPort  Hit effects drawn over the page. js/adapters/fx.js uses a full-screen canvas plus DOM text.
   * @property {function(): void} init  Creates the canvas; call it once.
   * @property {function(): boolean} reduced  Set by the app: true when motion should be reduced.
   * @property {function(number, number, string, number=, number=): void} spark  spark(x, y, color, count, speed)
   * @property {function(Element, Element, string, string, number, function=): void} volley
   *   volley(fromEl, toEl, pattern, color, count, onLand): pattern is 'stream', 'fan', 'spiral' or 'wave'.
   * @property {function(number, number, string, number, number): void} ring  ring(x, y, color, radius, seconds)
   * @property {function(number, number, string, string): void} float  float(x, y, text, kind): kind is 'dmg',
   *   'combo', 'clean' or 'cool'.
   * @property {function(Element, number, number=): void} shake  shake(el, pixels, ms)
   * @property {function(Element, (number|string), string, string, string, string=): void} cutin  cutin(pane, n, label, color, headUrl, word = 'CHAIN'):
   *   the chain banner.
   */

  /**
   * @typedef {Object} RunnerPort  Runs a player's code against tests in a sandbox, offline. js/adapters/run/runner.js
   *   uses a throwaway Worker for JavaScript, Pyodide in a Worker for Python and an x86-64 emulator for asm
   *   (docs/RUNNERS.md has the rules and the test formats).
   * @property {function(string, string, Array<Object>, Object=): Promise<Object>} run  run(lang, code, tests, opts):
   *   lang is 'javascript', 'python' or 'asm'. tests are [{name, call: 'add(2, 3)', want: 5}] or
   *   [{name, stdin, wantOutput}] for JavaScript and Python, and [{name, regs: {rdi: 5}, mem, want: {rax: 7}}] for asm.
   *   opts: timeout (ms), maxOutput (characters), onProgress({stage, pct}) while Python loads the first time.
   *   Resolves to {ok, results: [{name, pass, got, want, error?}], output, error, crash}, where crash is null or
   *   {kind: 'segfault'|'illegal'|'timeout'|'fpe'|'crash', line, message}. It never rejects.
   */

  // Time is not a port: the engine is ticked by the match loop with requestAnimationFrame deltas, and tests tick it directly.
  const PS = (window.PS = window.PS || {});
  PS.ports = {
    /** @type {StoragePort} */ storage: null,
    /** @type {AudioPort} */ audio: null,
    /** @type {ArtPort} */ art: null,
    /** @type {FxPort} */ fx: null,
    /** @type {RunnerPort} */ runner: null,
    // Called once by js/app.js; refuses an adapter that lacks a method its port promises.
    fill(adapters) {
      const need = { storage: ['saveSettings', 'saveProgress', 'saveLearn', 'appendLog', 'logText', 'loadDebug', 'saveDebug'], audio: ['init', 'vol', 'music'],
        art: ['url', 'screen', 'scene', 'map', 'expression', 'tinted', 'accent'], fx: ['init', 'spark', 'volley', 'ring', 'float', 'shake', 'cutin'] };
      need.runner = ['run'];
      for (const [port, methods] of Object.entries(need)) {
        const a = adapters[port];
        const missing = methods.filter((m) => !a || typeof a[m] !== 'function');
        if (missing.length) throw new Error(`PS.ports.${port}: adapter lacks ${missing.join(', ')}`);
        this[port] = a;
      }
    },
  };
})();
