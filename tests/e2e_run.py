"""End-to-end check of the Runner port (js/adapters/run/) in headless Chrome: the JavaScript sandbox, Python in
Pyodide and the asm emulator. Serve the repo first (python3 -m http.server 8146), then:
    python tests/e2e_run.py [http://127.0.0.1:8146/]
Needs selenium. The first Python run loads Pyodide (13 MB), so allow it some time. The Chrome profile is a temp
folder deleted at the end."""
import sys, time, json, shutil, tempfile
from selenium import webdriver

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8146/' + '?preview=1'  # Learn is closed in the beta without the preview switch
profile = tempfile.mkdtemp(prefix='panic-e2e-run-')
fails = []

def check(cond, msg):
    print(('ok   ' if cond else 'FAIL ') + msg)
    if not cond: fails.append(msg)

def errors(d):
    return [l['message'] for l in d.get_log('browser') if l['level'] == 'SEVERE' and 'favicon' not in l['message']]

def run(d, lang, code, tests, opts=None, wait=10):
    """Runs code through PS.ports.runner and returns its result."""
    d.set_script_timeout(wait)
    return d.execute_async_script('''const done = arguments[arguments.length - 1];
      const opts = Object.assign({}, arguments[3]); window.__progress = [];
      opts.onProgress = (p) => window.__progress.push(p.stage);
      PS.ports.runner.run(arguments[0], arguments[1], arguments[2], opts).then(done, (e) => done({ rejected: String(e) }));''',
      lang, code, tests, opts or {})

def short(r):
    return json.dumps(r)[:400]

try:
    o = webdriver.ChromeOptions()
    o.add_argument('--headless=new'); o.add_argument('--mute-audio'); o.add_argument(f'--user-data-dir={profile}/run')
    o.add_argument('--window-size=1200,900')
    o.set_capability('goog:loggingPrefs', {'browser': 'ALL'})
    d = webdriver.Chrome(options=o)
    d.get(URL); time.sleep(1)
    check(d.execute_script('return typeof PS.ports.runner.run') == 'function', 'the Runner port is filled')
    check(not d.execute_script('return performance.getEntriesByType("resource").some((e) => e.name.includes("pyodide"))'),
          'Pyodide is not loaded at game start')

    # JavaScript
    r = run(d, 'javascript', 'function add(a, b) { return a + b }', [
        {'name': 'adds', 'call': 'add(2, 3)', 'want': 5}, {'name': 'wrong', 'call': 'add(2, 2)', 'want': 5}])
    check([t['pass'] for t in r['results']] == [True, False] and r['ok'] is False and r['results'][1]['got'] == 4,
          'JS: a passing and a failing test ' + short(r))
    probe = '''function probe(name) { return typeof globalThis[name] }
      async function tryFetch() { try { await fetch('/index.html'); return 'reached' } catch (e) { return 'blocked' } }
      function tryImport() { try { importScripts('/js/app.js'); return 'reached' } catch (e) { return 'blocked' } }
      function tryStorage() { try { return typeof localStorage === 'undefined' ? 'blocked' : (localStorage.setItem('x', 1), 'reached') } catch (e) { return 'blocked' } }'''
    r = run(d, 'javascript', probe, [
        {'name': 'fetch', 'call': 'tryFetch()', 'want': 'blocked'}, {'name': 'importScripts', 'call': 'tryImport()', 'want': 'blocked'},
        {'name': 'localStorage', 'call': 'tryStorage()', 'want': 'blocked'}, {'name': 'XHR', 'call': 'probe("XMLHttpRequest")', 'want': 'undefined'},
        {'name': 'indexedDB', 'call': 'probe("indexedDB")', 'want': 'undefined'}, {'name': 'WebSocket', 'call': 'probe("WebSocket")', 'want': 'undefined'},
        {'name': 'navigator', 'call': 'probe("navigator")', 'want': 'undefined'}, {'name': 'postMessage', 'call': 'probe("postMessage")', 'want': 'undefined'},
        {'name': 'Worker', 'call': 'probe("Worker")', 'want': 'undefined'}, {'name': 'caches', 'call': 'probe("caches")', 'want': 'undefined'}])
    check(r['ok'], 'JS: fetch, importScripts, localStorage, XHR, indexedDB, WebSocket, navigator, postMessage, Worker and caches are unavailable ' + short([(t['name'], t['got']) for t in r['results']]))
    r = run(d, 'javascript', 'import("/js/app.js")', [{'name': 'x', 'call': '1', 'want': 1}])
    check(not r['ok'] and 'import' in (r['error'] or ''), 'JS: import() is refused')
    t0 = time.time()
    r = run(d, 'javascript', 'function spin() { for (;;) {} }', [{'name': 'loop', 'call': 'spin()', 'want': 1}], {'timeout': 1500})
    took = time.time() - t0
    check(r['crash'] and r['crash']['kind'] == 'timeout' and 1.2 < took < 4, f'JS: an endless loop times out ({took:.1f} s) ' + short(r))
    check(d.execute_script('let n = 0; for (let i = 0; i < 1e5; i++) n += i; return n') == 4999950000, 'the page stays responsive after the timeout')
    r = run(d, 'javascript', 'const n = Number(readline()); console.log(n * 2)', [{'name': 'double', 'stdin': '21', 'wantOutput': '42'}])
    check(r['ok'] and r['output'] == '42\n', 'JS: a whole program reads stdin and prints ' + short(r))

    # Python (the first run loads Pyodide)
    t0 = time.time()
    r = run(d, 'python', 'def add(a, b):\n    return a + b\n', [
        {'name': 'adds', 'call': 'add(2, 3)', 'want': 5}, {'name': 'lists', 'call': '[add(1, 1), add(2, 2)]', 'want': [2, 4]},
        {'name': 'wrong', 'call': 'add(1, 1)', 'want': 3}], {'timeout': 5000}, wait=180)
    first = time.time() - t0
    check([t['pass'] for t in r['results']] == [True, True, False], f'Python: function tests after loading Pyodide ({first:.1f} s) ' + short(r))
    check('ready' in d.execute_script('return window.__progress'), 'Python: onProgress reports the load')
    t0 = time.time()
    r = run(d, 'python', 'import math\nfrom collections import Counter\ndef f(s):\n    return [math.isqrt(16), Counter(s).most_common(1)[0][0]]\n',
            [{'name': 'f', 'call': 'f("abca")', 'want': [4, 'a']}])
    check(r['ok'] and time.time() - t0 < 3, 'Python: allowed imports work and the worker is reused (fast second run) ' + short(r))
    r = run(d, 'python', 'import os\n', [{'name': 'x', 'call': '1', 'want': 1}])
    check(not r['ok'] and 'not allowed' in (r['error'] or '') and r['error'].startswith('line 1'), 'Python: import os is refused ' + short(r))
    r = run(d, 'python', 'def f():\n    return open("/etc/passwd").read()\n', [{'name': 'x', 'call': 'f()', 'want': ''}])
    check(not r['ok'] and 'NameError' in (r['results'][0].get('error') or ''), 'Python: open() is refused ' + short(r))
    escapes = ['x = ().__class__.__base__.__subclasses__()', 'import js', 'from pyodide.ffi import to_js', 'eval("1")', 'exec("x = 1")',
               "__import__('os')", "getattr(1, '__class__')", 'g = (i for i in [1])\nf = g.gi_frame',
               "import string\nf = string.Formatter().get_field('0.__class__', [1], {})", 'import collections.abc', 'from . import x']
    bad = []
    for code in escapes:
        r = run(d, 'python', code + '\n', [{'name': 'x', 'call': '1', 'want': 1}])
        if r['ok']: bad.append(code)
    check(not bad, 'Python: escape attempts are refused ' + str(bad))
    r = run(d, 'python', 'def f(n):\n    return f(n + 1)\n', [{'name': 'deep', 'call': 'f(0)', 'want': 1}], wait=60)
    check('RecursionError' in (r['results'][0].get('error') or '') if r['results'] else False, 'Python: endless recursion is a RecursionError ' + short(r))
    r = run(d, 'python', 'n = int(input())\nfor i in range(n):\n    print(i + 1)\n', [{'name': 'count', 'stdin': '3', 'wantOutput': '1\n2\n3'}])
    check(r['ok'], 'Python: a whole program reads input() and prints ' + short(r))
    r = run(d, 'python', 'def f(:\n    pass\n', [{'name': 'x', 'call': '1', 'want': 1}])
    check(not r['ok'] and (r['error'] or '').startswith('line 1: SyntaxError'), 'Python: a syntax error names its line ' + short(r))
    r = run(d, 'python', 'def spin():\n    while True:\n        pass\n', [{'name': 'loop', 'call': 'spin()', 'want': 1}], {'timeout': 1500}, wait=60)
    check(r['crash'] and r['crash']['kind'] == 'timeout', 'Python: an endless loop times out ' + short(r))
    r = run(d, 'python', 'def add(a, b):\n    return a + b\n', [{'name': 'adds', 'call': 'add(2, 3)', 'want': 5}], wait=180)
    check(r['ok'], 'Python: works again after a timeout (a new worker) ' + short(r))

    # asm
    r = run(d, 'asm', 'double:\n    lea rax, [rdi + rdi]\n    ret', [{'name': 'double', 'regs': {'rdi': 21}, 'want': {'rax': 42}}])
    check(r['ok'] and r['results'][0]['got'] == {'rax': 42}, 'asm: a test passes ' + short(r))
    r = run(d, 'asm', 'peek:\n    mov rax, [rdi]\n    ret', [{'name': 'null', 'regs': {'rdi': 0}, 'want': {'rax': 0}}])
    check(not r['ok'] and r['crash'] and r['crash']['kind'] == 'segfault' and r['crash']['line'] == 2, 'asm: a null read is a pretend segfault ' + short(r))

    e = errors(d); check(not e, 'no console errors ' + str(e[:3]))
    d.quit()
finally:
    shutil.rmtree(profile, ignore_errors=True)
print('FAILED: %d' % len(fails) if fails else 'all passed')
sys.exit(1 if fails else 0)
