"""End-to-end check in headless Chrome: menus, a versus round typed with real key events, an assignment,
the phone layout, and no console errors. Serve the repo first (python3 -m http.server 8091), then:
    python tests/e2e.py [http://127.0.0.1:8091/] [screenshot-folder]
Needs selenium (pip install selenium). The Chrome profile is a temp folder deleted at the end."""
import os, sys, time, shutil, tempfile
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8091/'
SHOTS = sys.argv[2] if len(sys.argv) > 2 else None
profile = tempfile.mkdtemp(prefix='panic-e2e-')
fails = []

def driver(w, h, mobile=False):
    o = webdriver.ChromeOptions()
    o.add_argument('--headless=new'); o.add_argument('--mute-audio'); o.add_argument('--autoplay-policy=no-user-gesture-required'); o.add_argument(f'--user-data-dir={profile}/{w}')
    o.add_argument(f'--window-size={w},{h}')
    if mobile:
        o.add_experimental_option('mobileEmulation', {'deviceMetrics': {'width': w, 'height': h, 'pixelRatio': 3, 'touch': True}})
    o.set_capability('goog:loggingPrefs', {'browser': 'ALL'})
    return webdriver.Chrome(options=o)

def check(cond, msg):
    print(('ok   ' if cond else 'FAIL ') + msg)
    if not cond: fails.append(msg)

def shot(d, name):
    if SHOTS: os.makedirs(SHOTS, exist_ok=True); d.save_screenshot(os.path.join(SHOTS, name + '.png'))

def errors(d):
    return [l['message'] for l in d.get_log('browser') if l['level'] == 'SEVERE' and 'favicon' not in l['message']]

def type_function(d, n=1):
    """Type n functions with real key events, reading the expected key from the engine."""
    kb = d.find_element(By.ID, 'kb')
    for _ in range(n):
        start = d.execute_script('return window.__panic.G.m.sides[0].stats.functions')
        for _ in range(900):
            k = d.execute_script('const G=window.__panic.G; if(!G||G.over) return null; return window.__panic.E.expected(G.m.sides[0])')
            if k is None: return
            kb.send_keys(Keys.TAB if k == 'Tab' else Keys.ENTER if k == 'Enter' else k)
            if d.execute_script('return window.__panic.G.m.sides[0].stats.functions') > start: break

try:
    d = driver(1600, 900)
    d.get(URL); time.sleep(1.5)
    shot(d, 'desktop-title')
    check(d.find_element(By.ID, 's-title').is_displayed(), 'title screen shows')
    d.find_element(By.CSS_SELECTOR, '[data-go=campaign]').click(); time.sleep(.3)
    check(len(d.find_elements(By.CSS_SELECTOR, '#chapters .btn')) == 7, 'campaign lists 7 chapters')
    d.find_element(By.ID, 'ch-char').click(); time.sleep(.2)
    check(len(d.find_elements(By.CSS_SELECTOR, '#modal .chip')) == 11, 'the character picker opens')
    d.find_element(By.CSS_SELECTOR, '#modal [data-close]').click(); d.find_element(By.ID, 'camp-back').click()
    d.find_element(By.CSS_SELECTOR, '[data-go=settings]').click(); time.sleep(.2)
    check(len(d.find_elements(By.CSS_SELECTOR, '#set-rows .set-row')) == 10, 'settings lists 10 rows')
    d.find_element(By.ID, 'set-back').click(); time.sleep(.2)
    d.find_element(By.CSS_SELECTOR, '[data-go=versus]').click(); time.sleep(.5)
    shot(d, 'desktop-versus-select')
    check(len(d.find_elements(By.CSS_SELECTOR, '#roster .chip')) == 11, 'roster has 11 chips')
    d.find_element(By.ID, 'vs-start').click(); time.sleep(3.6)
    check(d.execute_script('return window.__panic.G.m.state') == 'play', 'round starts after the countdown')
    load0 = d.execute_script('return window.__panic.G.m.sides[0].load')
    d.find_element(By.ID, 'kb').send_keys('#')
    check(d.execute_script('return window.__panic.G.m.sides[0].load') < load0 + 1, 'a wrong key adds no load (not hardcore)')
    type_function(d, 1)
    check(d.execute_script('return window.__panic.G.m.sides[0].stats.functions') >= 1, 'a function typed with key events completes')
    d.execute_script('window.__cuts = 0; const F = PS.ports.fx, c = F.cutin; F.cutin = function () { window.__cuts++; return c.apply(this, arguments); }')
    d.execute_script('window.__panic.G.m.sides[0].load = 20; window.__panic.G.m.sides[1].load = 20')
    type_function(d, 2)
    check(d.execute_script('return window.__cuts') >= 1, 'two clean functions in a row show a chain cut-in')
    check(d.find_element(By.ID, 'fxc').value_of_css_property('pointer-events') == 'none', 'the effects canvas never takes a click')
    shot(d, 'desktop-versus-play')
    check(d.execute_script('return window.__panic.audioState()') == 'running', 'the soundtrack plays')
    d.execute_script('window.__panic.G.m.sides[1].load = 99.9')
    time.sleep(.6)
    check(d.execute_script('return window.__panic.G.over') is True, 'the rival crashes at 100')
    shot(d, 'desktop-round-over')
    d.find_element(By.ID, 'kb').send_keys(Keys.ENTER); time.sleep(.5)
    check(d.execute_script('return window.__panic.G.round') == 2, 'Enter starts round 2')
    d.execute_script('window.__panic.startLevel(0, 4)'); time.sleep(.4)
    shot(d, 'desktop-assignment-intro')
    time.sleep(3.5)
    type_function(d, 1)
    shot(d, 'desktop-assignment')
    check(d.execute_script('return window.__panic.G.m.mode') == 'assignment', 'assignment level runs')
    d.execute_script('window.__panic.startLevel(0, 10)'); time.sleep(.4)
    d.find_element(By.ID, 'dlg-ok').click(); time.sleep(.3)
    btn = d.find_elements(By.ID, 'dlg-ok')
    if btn and btn[0].is_displayed(): btn[0].click()
    time.sleep(4)
    shot(d, 'desktop-boss')
    check(d.execute_script('return window.__panic.G.m.sides[1].stats.keys') > 0, 'the boss types')
    e = errors(d); check(not e, 'no console errors on desktop ' + str(e[:3]))
    d.quit()

    d = driver(390, 844, mobile=True)
    d.get(URL); time.sleep(1.5)
    shot(d, 'phone-title')
    d.execute_script('document.querySelector("[data-go=versus]").click()'); time.sleep(.4)
    shot(d, 'phone-versus-select')
    d.execute_script('document.getElementById("vs-start").click()'); time.sleep(3.6)
    vis = d.execute_script('return [...document.querySelectorAll(".pane")].map(p => p.offsetParent !== null)')
    check(vis == [True, False], 'phone shows only your pane')
    m = d.execute_script('return [...document.querySelectorAll(".meter")].map(m => m.getBoundingClientRect().left)')
    p = d.execute_script('return document.querySelector(".pane").getBoundingClientRect().left')
    check(m[0] < p < m[1], 'your bar is left of your pane, the rival bar right')
    type_function(d, 1)
    shot(d, 'phone-play')
    d.execute_script('window.__panic.G.m.sides[0].load = 99.9'); time.sleep(.6)
    shot(d, 'phone-round-over')
    d.execute_script('window.__panic.startLevel(0, 4)'); time.sleep(.3)
    d.execute_script('document.getElementById("dlg-ok") && document.getElementById("dlg-ok").click()'); time.sleep(3.6)
    shot(d, 'phone-assignment')
    e = errors(d); check(not e, 'no console errors on phone ' + str(e[:3]))
    d.quit()
finally:
    shutil.rmtree(profile, ignore_errors=True)
print('FAILED: %d' % len(fails) if fails else 'all passed')
sys.exit(1 if fails else 0)
