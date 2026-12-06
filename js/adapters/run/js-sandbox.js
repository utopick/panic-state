/* The JavaScript sandbox. workerMain() is the whole body of a throwaway Web Worker: js/adapters/run/runner.js turns it
   into a Blob with the job (code and tests) baked in, so the worker never receives a message it could be tricked by.
   Before the player's code runs it takes away every way out of the worker (network, storage, other workers, messages,
   code built from strings), freezes what is left, and then runs the tests and posts their results. The page kills the
   worker when the time is up. tests/run.test.js runs workerMain in a node vm; docs/RUNNERS.md explains the rules. */
(function (root) {
  'use strict';

  /* Runs inside the worker (and in tests/run.test.js inside a vm context). Must not use anything from outside its
     own body, since it is turned into text. g is the worker's global object, job = {code, tests, maxOutput}. */
  function workerMain(g, job) {
    'use strict';
    // keep what the harness needs before anything is taken away
    const post = g.postMessage.bind(g), F = Function, stringify = JSON.stringify, isArray = Array.isArray, keys = Object.keys;
    const freeze = Object.freeze, define = Object.defineProperty, protoOf = Object.getPrototypeOf, own = Object.prototype.hasOwnProperty;
    const setT = g.setTimeout && g.setTimeout.bind(g), setI = g.setInterval && g.setInterval.bind(g);
    const CAP = job.maxOutput || 10000;
    let out = '', cut = false, stdin = [];

    const write = (s) => {
      if (cut) return;
      if (out.length + s.length > CAP) { out += s.slice(0, CAP - out.length) + `\n[output cut at ${CAP} characters]\n`; cut = true; } else out += s;
    };
    const show = (v) => {
      if (typeof v === 'string') return v;
      try { const s = stringify(v); return s === undefined ? String(v) : s; } catch (e) { return String(v); }
    };
    const log = (...a) => write(a.map(show).join(' ') + '\n');
    const readline = () => (stdin.length ? stdin.shift() : null);
    // a value that survives postMessage: plain data as is, anything else as text
    const clean = (v) => {
      if (v === undefined || v === null || typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string') return v;
      try { const s = stringify(v); return s === undefined ? String(v) : JSON.parse(s); } catch (e) { return String(v); }
    };
    const equal = (a, b) => {
      if (typeof a === 'number' && typeof b === 'number') return a === b || (a !== a && b !== b);
      if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return a === b;
      if (isArray(a) !== isArray(b)) return false;
      if (isArray(a)) return a.length === b.length && a.every((x, i) => equal(x, b[i]));
      if (protoOf(a) !== Object.prototype && protoOf(a) !== null) return false;
      const ka = keys(a), kb = keys(b);
      return ka.length === kb.length && ka.every((k) => own.call(b, k) && equal(a[k], b[k]));
    };
    const where = (e) => { // Chrome numbers Function() bodies from line 3
      const m = /<anonymous>:(\d+):\d+/.exec(String(e && e.stack));
      return m && +m[1] > 2 ? +m[1] - 2 : null;
    };
    const errText = (e) => {
      const line = where(e), msg = e && e.name ? `${e.name}: ${e.message}` : 'Error: ' + show(e);
      return line ? `line ${line}: ${msg}` : msg;
    };
    const norm = (s) => String(s).replace(/\r/g, '').split('\n').map((l) => l.replace(/\s+$/, '')).join('\n').replace(/\n+$/, '');

    // static refusal of import(): it is syntax, so it cannot be deleted, and it could load code from the network
    if (/\bimport\b/.test(job.code)) { post({ type: 'done', error: 'import is not available in the sandbox: write everything in one piece of code', output: '' }); return; }

    // take away every way out of the worker, on the global object and up its prototype chain
    const BLOCKED = ['fetch', 'XMLHttpRequest', 'WebSocket', 'WebSocketStream', 'WebTransport', 'EventSource', 'importScripts',
      'indexedDB', 'IDBFactory', 'caches', 'CacheStorage', 'navigator', 'BroadcastChannel', 'Worker', 'SharedWorker', 'ServiceWorker',
      'MessageChannel', 'MessagePort', 'postMessage', 'onmessage', 'onmessageerror', 'addEventListener', 'removeEventListener',
      'dispatchEvent', 'close', 'localStorage', 'sessionStorage', 'cookieStore', 'Notification', 'fonts', 'FontFace',
      'webkitRequestFileSystem', 'webkitRequestFileSystemSync', 'webkitResolveLocalFileSystemURL', 'webkitResolveLocalFileSystemSyncURL',
      'FileSystemHandle', 'FileSystemDirectoryHandle', 'StorageManager', 'Request', 'Response', 'Headers', 'eval', 'Function',
      'location', 'origin', 'requestAnimationFrame', 'RTCPeerConnection', 'RTCDataChannel'];
    const lock = (n, v) => {
      for (let o = g; o; o = protoOf(o)) if (own.call(o, n)) try { delete o[n]; } catch (e) { /* stays shadowed below */ }
      try { define(g, n, { value: v, writable: false, configurable: false, enumerable: false }); } catch (e) { /* not configurable */ }
    };
    for (const n of BLOCKED) lock(n, undefined);
    // code from strings: every function constructor is unplugged, and timers only take functions
    const ctors = [function () {}, function* () {}, async function () {}, async function* () {}].map(protoOf);
    for (const p of ctors) try { define(p, 'constructor', { value: undefined, writable: false, configurable: false }); } catch (e) { /* already gone */ }
    const timer = (set) => (f, ms, ...a) => (typeof f === 'function' && set ? set(f, ms, ...a) : undefined);
    const api = { console: freeze({ log, info: log, warn: log, error: log, debug: log }), readline, prompt: readline,
      setTimeout: timer(setT), setInterval: timer(setI) };
    for (const k of keys(api)) lock(k, api[k]);
    // freeze what is left, so the player's code cannot change the harness's tools under it
    for (const o of [Object, Object.prototype, Array, Array.prototype, F.prototype, JSON, Math, Reflect, String.prototype,
      Number.prototype, Boolean.prototype, Symbol.prototype, RegExp.prototype, Promise, Promise.prototype, Map.prototype, Set.prototype, g, ...ctors]) {
      try { freeze(o); } catch (e) { /* some host objects refuse */ }
    }

    const compile = (calls) => F('"use strict";' + job.code + '\n;return [' + calls.map((c) => '() => (' + c + '\n)').join(',') + '];');
    const tests = isArray(job.tests) ? job.tests : [];
    const fnTests = tests.filter((t) => 'call' in t), progTests = tests.filter((t) => !('call' in t));

    (async () => {
      if (fnTests.length || !tests.length) {
        let fns;
        try { fns = compile(fnTests.map((t) => t.call))(); } catch (e) { post({ type: 'done', error: errText(e), output: out }); return; }
        for (let i = 0; i < fnTests.length; i++) {
          const t = fnTests[i], r = { name: t.name, pass: false, got: undefined, want: t.want };
          try {
            let got = fns[i]();
            if (got && typeof got.then === 'function') got = await got;
            r.got = clean(got); r.pass = equal(r.got, t.want);
          } catch (e) { r.error = errText(e); }
          post({ type: 'test', result: r, output: out });
        }
      }
      for (const t of progTests) {
        const start = out.length, r = { name: t.name, pass: false, got: '', want: t.wantOutput };
        stdin = String(t.stdin == null ? '' : t.stdin).split('\n');
        try { const p = compile([])(); if (p && typeof p.then === 'function') await p; } catch (e) { r.error = errText(e); }
        r.got = out.slice(start); r.pass = !r.error && norm(r.got) === norm(t.wantOutput);
        post({ type: 'test', result: r, output: out });
      }
      post({ type: 'done', output: out });
    })();
  }

  // the source of one worker: the harness plus its job, as text for a Blob
  const workerSource = (job) => `(${workerMain})(globalThis, ${JSON.stringify(job)});`;

  const api = { workerMain, workerSource };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { const PS = (root.PS = root.PS || {}); (PS.run = PS.run || {}).jsSandbox = api; }
})(typeof window !== 'undefined' ? window : globalThis);
