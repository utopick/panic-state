"""End-to-end check of the hidden debug menu (js/ui/debug.js) in headless Chrome. Serve the repo first
(python3 -m http.server 8091), then:
    python tests/e2e_debug.py [http://127.0.0.1:8091/] [screenshot-folder]
Needs selenium. The Chrome profile is a temp folder deleted at the end."""
import os, sys, time, json, shutil, tempfile
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.common.action_chains import ActionChains

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8091/'
SHOTS = sys.argv[2] if len(sys.argv) > 2 else None
profile = tempfile.mkdtemp(prefix='panic-e2e-debug-')
fails = []

def driver(w, h, mobile=False):
    o = webdriver.ChromeOptions()
    o.add_argument('--headless=new'); o.add_argument('--mute-audio'); o.add_argument(f'--user-data-dir={profile}/{w}')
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

def shortcut(d):
    ActionChains(d).key_down(Keys.CONTROL).key_down(Keys.SHIFT).send_keys('d').key_up(Keys.SHIFT).key_up(Keys.CONTROL).perform(); time.sleep(.3)

def is_open(d):
    return d.execute_script('const e = document.getElementById("dbg"); return !!e && !e.hidden')

def select_all(d, el):
    el.click(); d.execute_script('arguments[0].select()', el)

def set_input(d, path, value):
    el = d.find_element(By.CSS_SELECTOR, f'#dbg input[data-path="{path}"]')
    select_all(d, el); el.send_keys(str(value), Keys.TAB); time.sleep(.2)

def tab(d, name):
    d.find_element(By.CSS_SELECTOR, f'#dbg [data-tab={name}]').click(); time.sleep(.3)

def flood_hit(d):
    """Finish a Packet Flood function for the player through the engine and return the load it sent."""
    return d.execute_script('''const P = window.__panic, m = P.G.m, s = m.sides[0], lang = s.fn.lang, pack = PS.PACKS[lang];
      const f = pack.functions.find((f) => f.effect === 'flood');
      s.fn = Object.assign({ lang, indent: pack.indent }, f); s.li = f.lines.length - 1; s.col = f.lines[s.li].length; s.fnErr = 0;
      const n = m.events.length; P.E.key(m, 0, 'Enter');
      const hit = m.events.slice(n).find((e) => e.type === 'hit' && e.why === 'flood'); return hit ? hit.amount : null''')

def stored(d):
    return json.loads(d.execute_script('return localStorage.getItem("panic.debug") || "{}"'))

try:
    d = driver(1600, 900)
    d.get(URL); time.sleep(1.2)
    check(not d.find_elements(By.ID, 'dbg') and not d.find_elements(By.ID, 'dbg-tag'), 'no debug menu or tag without the shortcut or flag')
    ActionChains(d).send_keys('d').perform(); ActionChains(d).key_down(Keys.CONTROL).send_keys('d').key_up(Keys.CONTROL).perform(); time.sleep(.2)
    check(not d.find_elements(By.ID, 'dbg'), 'D and Ctrl+D alone do not open it')
    shortcut(d)
    check(is_open(d), 'Ctrl+Shift+D opens the debug menu')
    perks = d.execute_script('return [...document.querySelectorAll("#dbg input[data-path]")].map(i => i.dataset.path)')
    check('lang.c.ease' in perks and 'rules.superDelay.1' in perks and 'boss.vale.cps' in perks and 'versus.cps' in perks and 'skill.hard' in perks,
          'rules, perks (ease too), boss, versus and skill values are listed')
    shot(d, 'debug-desktop-rules')
    set_input(d, 'rules.flood', 20)
    check(d.execute_script('return window.__panic.E.RULES.flood') == 20, 'changing rules.flood changes the engine value')
    d.find_element(By.CSS_SELECTOR, '#dbg .dbg-row:has([data-path="rules.flood"]) [data-step="1"]').click(); time.sleep(.1)
    check(d.execute_script('return window.__panic.E.RULES.flood') == 21, 'the + stepper adds one')
    d.find_element(By.CSS_SELECTOR, '#dbg .dbg-row:has([data-path="rules.flood"]) [data-step="-1"]').click(); time.sleep(.1)
    ActionChains(d).send_keys(Keys.ESCAPE).perform(); time.sleep(.2)
    check(not is_open(d), 'Escape closes it')
    check(d.find_element(By.ID, 'dbg-tag').is_displayed(), 'a TUNED tag shows while a tuning is active')

    d.execute_script('window.__panic.startVersus()'); time.sleep(3.6)
    check(flood_hit(d) == 20, 'a flood in a match uses the changed value')
    d.find_element(By.TAG_NAME, 'body').send_keys(Keys.F9); time.sleep(.3)
    check(is_open(d), 'F9 opens it mid-match')
    t0 = d.execute_script('return window.__panic.G.m.t'); time.sleep(.6)
    check(d.execute_script('return window.__panic.G.m.t') == t0, 'the match is paused while the menu is open')
    tab(d, 'match')
    load = d.find_element(By.ID, 'dbg-load1'); select_all(d, load); load.send_keys('77')
    d.find_element(By.CSS_SELECTOR, '#dbg [data-act=load][data-i="1"]').click(); time.sleep(.1)
    check(abs(d.execute_script('return window.__panic.G.m.sides[1].load') - 77) < .01, 'the match tab sets the rival load')
    d.find_element(By.CSS_SELECTOR, '#dbg [data-act=step]').click(); time.sleep(.3)
    check(d.execute_script('return window.__panic.G.m.t') == t0 + 50, 'STEP advances one 50 ms tick')
    shot(d, 'debug-desktop-match')
    tab(d, 'log')
    check('hit' in d.find_element(By.ID, 'dbg-log').text and 'YOU' in d.find_element(By.ID, 'dbg-stats').text, 'the log lists the flood hit and the stats show')
    shot(d, 'debug-desktop-log')
    tab(d, 'presets')
    shot(d, 'debug-desktop-presets')
    check(json.loads(d.find_element(By.ID, 'dbg-json').get_attribute('value')) == {'rules': {'flood': 20}}, 'the preset export is exactly the change')
    check(stored(d).get('preset') == {'rules': {'flood': 20}} and stored(d).get('on') is True, 'the preset is saved in panic.debug')
    check("--set 'rules.flood=20'" in d.find_element(By.ID, 'dbg').text, 'the simulator command line carries the change')
    d.find_element(By.CSS_SELECTOR, '#dbg [data-act=reset]').click(); time.sleep(.3)
    check(d.execute_script('return window.__panic.E.RULES.flood') == 12, 'Reset restores the default')
    check(json.loads(d.find_element(By.ID, 'dbg-json').get_attribute('value')) == {}, 'after Reset the export is empty')
    ta = d.find_element(By.ID, 'dbg-json'); select_all(d, ta); ta.send_keys('{"rules": {"nope": 3}}')
    d.find_element(By.CSS_SELECTOR, '#dbg [data-act=import]').click(); time.sleep(.2)
    check('not a known value' in d.find_element(By.ID, 'dbg-err').text, 'Import refuses unknown keys')
    ta = d.find_element(By.ID, 'dbg-json'); select_all(d, ta); ta.send_keys('{"rules": {"flood": 18}, "boss": {"vale": {"cps": 2.5}}}')
    d.find_element(By.CSS_SELECTOR, '#dbg [data-act=import]').click(); time.sleep(.2)
    check(d.execute_script('return [window.__panic.E.RULES.flood, PS.roster.BOSS_AI.vale[0]]') == [18, 2.5], 'Import applies a valid tuning')
    d.get(URL); time.sleep(1.2)
    check(d.execute_script('return window.__panic.E.RULES.flood') == 18 and not is_open(d), 'the tuning is applied on load while debug is on, the menu stays closed')
    shortcut(d); tab(d, 'presets')
    d.find_element(By.CSS_SELECTOR, '#dbg [data-act=off]').click(); time.sleep(.2)
    d.get(URL); time.sleep(1.2)
    check(d.execute_script('return window.__panic.E.RULES.flood') == 12 and not d.find_elements(By.ID, 'dbg-tag'), 'after DEBUG OFF the saved tuning is not applied')
    e = errors(d); check(not e, 'no console errors on desktop ' + str(e[:3]))
    d.quit()

    d = driver(390, 844, mobile=True)
    d.get(URL + '?debug=1'); time.sleep(1.2)
    check(is_open(d), '?debug=1 opens the menu on load')
    fit = d.execute_script('const e = document.getElementById("dbg"), r = e.getBoundingClientRect(); return [r.left >= 0, r.right <= innerWidth, e.scrollWidth <= e.clientWidth + 1]')
    check(fit == [True, True, True], 'the menu fits a phone ' + str(fit))
    shot(d, 'debug-phone-rules')
    d.find_element(By.CSS_SELECTOR, '#dbg [data-act=close]').click(); time.sleep(.2)
    d.execute_script('window.__panic.startVersus()'); time.sleep(3.6)
    d.execute_script('window.__panic.E.RULES && document.dispatchEvent(new KeyboardEvent("keydown", {key: "F9", bubbles: true}))'); time.sleep(.3)
    tab(d, 'match')
    shot(d, 'debug-phone-match')
    tab(d, 'presets')
    shot(d, 'debug-phone-presets')
    e = errors(d); check(not e, 'no console errors on phone ' + str(e[:3]))
    d.quit()
finally:
    shutil.rmtree(profile, ignore_errors=True)
print('FAILED: %d' % len(fails) if fails else 'all passed')
sys.exit(1 if fails else 0)
