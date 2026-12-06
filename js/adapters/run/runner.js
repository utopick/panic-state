/* The Runner adapter: runs a player's code against tests, safely and offline. JavaScript goes to a throwaway Worker
   built from js-sandbox.js, Python to a reusable Pyodide Worker (py-worker.js) that is only started on the first
   Python run, and x86-64 assembly to the pure emulator in x86.js on this thread. Every run resolves to
   {ok, results: [{name, pass, got, want, error?}], output, error, crash}; it never rejects. docs/RUNNERS.md. */
(function (root) {
  'use strict';
  const PS = (root.PS = root.PS || {});

  PS.adapters = PS.adapters || {};
  PS.adapters.runner = function (cfg = {}) {
    const base = cfg.base || document.baseURI;
    const url = (p) => new URL(p, base).href;
    const done = (r) => ({ ok: false, results: [], output: '', error: null, crash: null, ...r });
    const finish = (r) => { r = done(r); r.ok = !r.error && !r.crash && r.results.every((t) => t.pass); return r; };
    const timeoutCrash = (ms) => ({ kind: 'timeout', line: null, message: `Stopped after ${ms / 1000} s: the code was still running (an endless loop?)` });

    function runJs(code, tests, opts) {
      const ms = opts.timeout || 2000;
      return new Promise((resolve) => {
        const src = PS.run.jsSandbox.workerSource({ code: String(code), tests, maxOutput: opts.maxOutput });
        const blob = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
        const w = new Worker(blob), results = [];
        let output = '', over = false;
        const end = (r) => {
          if (over) return; over = true;
          clearTimeout(timer); w.terminate(); URL.revokeObjectURL(blob);
          resolve(finish({ results, output, ...r }));
        };
        const timer = setTimeout(() => end({ crash: timeoutCrash(ms) }), ms);
        w.onmessage = (e) => {
          const m = e.data || {};
          if (typeof m.output === 'string') output = m.output;
          if (m.type === 'test') results.push(m.result);
          else if (m.type === 'done') end({ error: m.error || null });
        };
        w.onerror = (e) => { e.preventDefault(); end({ crash: { kind: 'crash', line: null, message: 'The sandbox stopped: ' + (e.message || 'out of memory?') } }); };
      });
    }

    // Python: one worker, reused while it behaves; a timeout or a fatal error throws it away (the next run reloads it)
    let py = null, queue = Promise.resolve();
    function runPython(code, tests, opts) {
      const ms = opts.timeout || 5000;
      const job = () => new Promise((resolve) => {
        if (!py) py = new Worker(url('js/adapters/run/py-worker.js'), { type: 'module' });
        const w = py;
        let timer = setTimeout(() => end({ error: 'Python could not be loaded (is this the first Python run while offline?)' }, true), opts.loadTimeout || 120000);
        const end = (r, kill) => {
          clearTimeout(timer); w.onmessage = w.onerror = null;
          if (kill) { w.terminate(); if (py === w) py = null; }
          resolve(finish(r));
        };
        w.onmessage = (e) => {
          const m = e.data || {};
          if (m.type === 'progress') { if (opts.onProgress) try { opts.onProgress({ stage: m.stage, pct: m.pct }); } catch (err) { /* the caller's problem */ } }
          else if (m.type === 'start') { clearTimeout(timer); timer = setTimeout(() => end({ crash: timeoutCrash(ms) }, true), ms); }
          else if (m.type === 'done') end({ results: m.results || [], output: m.output || '', error: m.error || null, line: m.line || undefined }, !!m.fatal);
        };
        w.onerror = (e) => { e.preventDefault(); end({ crash: { kind: 'crash', line: null, message: 'Python stopped: ' + (e.message || 'out of memory?') } }, true); };
        w.postMessage({ code: String(code), tests, maxOutput: opts.maxOutput, base: url('vendor/pyodide/') });
      });
      const p = queue.then(job); queue = p; // one Python run at a time
      return p;
    }

    function runAsm(code, tests, opts) {
      try {
        const r = PS.run.x86.runTests(String(code), tests, { maxSteps: opts.maxSteps, entry: opts.entry });
        return Promise.resolve(done(r));
      } catch (e) { return Promise.resolve(done({ error: 'The emulator failed: ' + e.message })); }
    }

    return {
      /** run(lang, code, tests, opts) -> Promise<{ok, results, output, error, crash}>; opts: timeout (ms), maxOutput
       *  (characters), onProgress({stage, pct}) for the first Python load, maxSteps and entry for asm. */
      run(lang, code, tests, opts = {}) {
        tests = Array.isArray(tests) ? tests : [];
        if (lang === 'javascript' || lang === 'js') return runJs(code, tests, opts);
        if (lang === 'python' || lang === 'py') return runPython(code, tests, opts);
        if (lang === 'asm') return runAsm(code, tests, opts);
        return Promise.resolve(done({ error: `There is no runner for ${lang}` }));
      },
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
