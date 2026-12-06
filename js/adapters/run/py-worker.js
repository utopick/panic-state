/* The Python sandbox: a module Worker that loads Pyodide (vendor/pyodide/, never at game start, only for the first
   Python run) and runs the player's code with a restricted set of builtins, a checked syntax tree and an import
   allowlist. Once Pyodide is up, the worker's own ways out (network, storage, other workers, messages) are taken
   away too, so even code that got past the Python guard would find nothing to reach. js/adapters/run/runner.js reuses
   this worker between runs and kills it on a timeout. docs/RUNNERS.md explains the rules. */
const post = self.postMessage.bind(self);
let run = null;

// Python side of the sandbox. _run(job_json) -> result_json. The harness itself runs with full Python; only the
// player's code (and nothing they can reach from it) is restricted.
const SETUP = String.raw`
import ast, json, builtins, sys, types
import math, random, string, itertools, functools, collections, re, heapq, bisect
sys.setrecursionlimit(800)

ALLOWED = {m.__name__: m for m in (math, random, string, itertools, functools, collections, re, json, heapq, bisect)}
HIDE = {'string': {'Formatter'}}  # Formatter.get_field reads any attribute named in a string
SAFE_DUNDERS = {'__init__', '__name__', '__doc__', '__qualname__', '__str__', '__repr__', '__len__', '__iter__', '__next__',
  '__eq__', '__ne__', '__lt__', '__le__', '__gt__', '__ge__', '__hash__', '__bool__', '__contains__', '__getitem__',
  '__setitem__', '__delitem__', '__add__', '__sub__', '__mul__', '__truediv__', '__floordiv__', '__mod__', '__neg__',
  '__call__', '__enter__', '__exit__', '__post_init__'}
FRAME = {'gi_frame', 'gi_code', 'gi_yieldfrom', 'cr_frame', 'cr_code', 'cr_await', 'ag_frame', 'ag_code', 'ag_await',
  'f_back', 'f_globals', 'f_builtins', 'f_locals', 'f_code', 'tb_frame', 'tb_next', 'mro'}

def bad_attr(name):
    if name.startswith('__') and name.endswith('__'):
        return name not in SAFE_DUNDERS
    return name in FRAME

class Refused(Exception):
    def __init__(self, line, msg):
        super().__init__(msg)
        self.line = line

def refuse_import(name):
    return f"import {name} is not allowed here (you can import {', '.join(sorted(ALLOWED))})"

def check(tree):
    for node in ast.walk(tree):
        line = getattr(node, 'lineno', None)
        if isinstance(node, ast.Attribute) and bad_attr(node.attr):
            raise Refused(line, f"'.{node.attr}' is not allowed here")
        if isinstance(node, ast.Name) and node.id.startswith('__') and node.id.endswith('__') and node.id != '__name__':
            raise Refused(line, f"'{node.id}' is not allowed here")
        if isinstance(node, ast.MatchClass):
            for a in node.kwd_attrs:
                if bad_attr(a):
                    raise Refused(line, f"'{a}' is not allowed here")
        if isinstance(node, ast.Import):
            for a in node.names:
                if a.name not in ALLOWED:
                    raise Refused(line, refuse_import(a.name))
        if isinstance(node, ast.ImportFrom):
            if node.level or node.module not in ALLOWED:
                raise Refused(line, refuse_import(node.module or '.'))

def proxy(mod):
    hide = HIDE.get(mod.__name__, ())
    return types.SimpleNamespace(**{k: v for k, v in vars(mod).items()
        if not k.startswith('_') and not isinstance(v, types.ModuleType) and k not in hide})

def safe_import(name, globals=None, locals=None, fromlist=(), level=0):
    if level or name not in ALLOWED:
        raise ImportError(refuse_import(name))
    return proxy(ALLOWED[name])

def guard(name):
    if isinstance(name, str) and bad_attr(name):
        raise AttributeError(f"'{name}' is not allowed here")

def safe_getattr(o, name, *default):
    guard(name)
    return getattr(o, name, *default)

def safe_hasattr(o, name):
    guard(name)
    return hasattr(o, name)

def safe_setattr(o, name, v):
    guard(name)
    setattr(o, name, v)

def safe_delattr(o, name):
    guard(name)
    delattr(o, name)

REMOVED = {'open', 'exec', 'eval', 'compile', 'breakpoint', 'help', 'exit', 'quit', 'globals', 'locals', 'vars',
  'copyright', 'credits', 'license', '__loader__', '__spec__', '__import__', 'input', 'print', 'memoryview'}
SAFE = {k: v for k, v in vars(builtins).items() if k not in REMOVED}
SAFE.update(__import__=safe_import, getattr=safe_getattr, hasattr=safe_hasattr, setattr=safe_setattr, delattr=safe_delattr)

class Out:
    def __init__(self, cap):
        self.cap, self.text, self.cut = cap, '', False
    def write(self, s):
        if self.cut:
            return
        if len(self.text) + len(s) > self.cap:
            self.text += s[:self.cap - len(self.text)] + f"\n[output cut at {self.cap} characters]\n"
            self.cut = True
        else:
            self.text += s

def env(out, stdin):
    def p(*args, sep=' ', end='\n', file=None, flush=False):
        out.write((' ' if sep is None else str(sep)).join(str(a) for a in args) + ('\n' if end is None else str(end)))
    def inp(prompt=''):
        if prompt:
            out.write(str(prompt))
        if not stdin:
            raise EOFError('input() has no more lines')
        return stdin.pop(0)
    b = dict(SAFE)
    b.update(print=p, input=inp)
    return {'__builtins__': b, '__name__': '__main__'}

def err_text(e):
    line = None
    tb = e.__traceback__
    while tb is not None:
        if tb.tb_frame.f_code.co_filename == '<code>':
            line = tb.tb_lineno
        tb = tb.tb_next
    msg = f"{type(e).__name__}: {e}"
    return (f"line {line}: {msg}" if line else msg), line

def norm(v):
    try:
        return json.loads(json.dumps(v, allow_nan=False)), True
    except Exception:
        return repr(v), False

def eq(a, b):
    if isinstance(a, bool) or isinstance(b, bool):
        return type(a) is type(b) and a == b
    if isinstance(a, list) and isinstance(b, list):
        return len(a) == len(b) and all(eq(x, y) for x, y in zip(a, b))
    if isinstance(a, dict) and isinstance(b, dict):
        return a.keys() == b.keys() and all(eq(a[k], b[k]) for k in a)
    if isinstance(a, (int, float)) and isinstance(b, (int, float)):
        return a == b
    return type(a) is type(b) and a == b

def clean_lines(s):
    return '\n'.join(l.rstrip() for l in str(s).replace('\r', '').split('\n')).rstrip('\n')

def _run(job_json):
    job = json.loads(job_json)
    code, tests = job.get('code', ''), job.get('tests') or []
    out = Out(job.get('maxOutput') or 10000)
    try:
        tree = ast.parse(code, '<code>')
        check(tree)
        prog = compile(tree, '<code>', 'exec')
    except SyntaxError as e:
        return json.dumps({'error': f"line {e.lineno}: SyntaxError: {e.msg}", 'line': e.lineno, 'results': [], 'output': ''})
    except Refused as e:
        return json.dumps({'error': f"line {e.line}: {e}", 'line': e.line, 'results': [], 'output': ''})
    results, error, line = [], None, None
    fn_tests = [t for t in tests if 'call' in t]
    if fn_tests or not tests:
        g = env(out, [])
        try:
            exec(prog, g)
        except BaseException as e:
            error, line = err_text(e)
        for t in ([] if error else fn_tests):
            r = {'name': t.get('name'), 'pass': False, 'got': None, 'want': t.get('want')}
            try:
                got, plain = norm(eval(compile(t['call'], '<test>', 'eval'), g))
                r['got'], r['pass'] = got, plain and eq(got, t.get('want'))
            except BaseException as e:
                r['error'] = err_text(e)[0]
            results.append(r)
    for t in [t for t in tests if 'call' not in t]:
        start = len(out.text)
        r = {'name': t.get('name'), 'pass': False, 'got': '', 'want': t.get('wantOutput')}
        stdin = [] if t.get('stdin') is None else str(t.get('stdin')).split('\n')
        try:
            exec(prog, env(out, stdin))
        except BaseException as e:
            r['error'] = err_text(e)[0]
        r['got'] = out.text[start:]
        r['pass'] = 'error' not in r and clean_lines(r['got']) == clean_lines(t.get('wantOutput', ''))
        results.append(r)
    return json.dumps({'error': error, 'line': line, 'results': results, 'output': out.text})
`;

// the worker's ways out, taken away once Pyodide no longer needs them (same list as js-sandbox.js, minus what Pyodide uses)
const BLOCKED = ['fetch', 'XMLHttpRequest', 'WebSocket', 'WebSocketStream', 'WebTransport', 'EventSource', 'importScripts',
  'indexedDB', 'caches', 'navigator', 'BroadcastChannel', 'Worker', 'SharedWorker', 'MessageChannel', 'postMessage',
  'onmessage', 'addEventListener', 'removeEventListener', 'close', 'cookieStore', 'Notification', 'fonts', 'FontFace',
  'webkitRequestFileSystem', 'webkitRequestFileSystemSync', 'webkitResolveLocalFileSystemURL', 'RTCPeerConnection'];
function lockDown() {
  for (const n of BLOCKED) {
    for (let o = self; o; o = Object.getPrototypeOf(o)) if (Object.prototype.hasOwnProperty.call(o, n)) try { delete o[n]; } catch (e) { /* shadowed below */ }
    try { Object.defineProperty(self, n, { value: undefined, writable: false, configurable: false }); } catch (e) { /* not configurable */ }
  }
}

async function boot(base) {
  post({ type: 'progress', stage: 'download', pct: 0.1 });
  const { loadPyodide } = await import(base + 'pyodide.mjs');
  const py = await loadPyodide({ indexURL: base, stdout: () => {}, stderr: () => {} });
  post({ type: 'progress', stage: 'start', pct: 0.8 });
  py.runPython(SETUP);
  run = py.globals.get('_run');
  lockDown();
  post({ type: 'progress', stage: 'ready', pct: 1 });
}

self.addEventListener('message', async (e) => {
  const job = e.data;
  try {
    if (!run) await boot(job.base);
    post({ type: 'start' });
    post({ type: 'done', ...JSON.parse(run(JSON.stringify({ code: job.code, tests: job.tests, maxOutput: job.maxOutput }))) });
  } catch (err) { // Pyodide itself failed (it did not load, or a stack overflow broke it): the runner starts a new worker
    post({ type: 'done', fatal: true, error: 'Python stopped: ' + String((err && err.message) || err).slice(0, 500), results: [], output: '' });
  }
});
