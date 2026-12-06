"""End-to-end check in headless Chrome: menus, a versus round typed with real key events, an assignment,
the phone layout, and no console errors. Serve the repo first (python3 -m http.server 8091), then:
    python tests/e2e.py [http://127.0.0.1:8091/] [screenshot-folder]
Needs selenium (pip install selenium). The Chrome profile is a temp folder deleted at the end."""
import os, sys, time, shutil, tempfile
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.common.action_chains import ActionChains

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
    check(len(d.find_elements(By.CSS_SELECTOR, '#modal .chip')) == 12, 'the character picker opens')
    d.find_element(By.CSS_SELECTOR, '#modal [data-close]').click(); d.find_element(By.ID, 'camp-back').click()
    d.find_element(By.CSS_SELECTOR, '[data-go=settings]').click(); time.sleep(.2)
    check(len(d.find_elements(By.CSS_SELECTOR, '#set-rows .set-row')) == 11, 'settings lists 11 rows')
    d.find_element(By.ID, 'set-back').click()
    # while the wipe runs over the title, every menu button is already the element under its own centre and takes focus
    hits = d.execute_script('''const w = document.getElementById("wipe"), out = [w.classList.contains("go"), getComputedStyle(w).pointerEvents];
      for (const b of document.querySelectorAll("#s-title .menu .btn")) { const r = b.getBoundingClientRect();
        b.focus(); out.push(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === b && document.activeElement === b); }
      return out''')
    check(hits[1] == 'none', 'the screen wipe never takes pointer events')
    check(len(hits) == 6 and all(hits[2:]), 'title buttons are clickable and focusable during the wipe ' + str(hits))
    time.sleep(.2)
    d.find_element(By.CSS_SELECTOR, '[data-go=versus]').click(); time.sleep(.8)
    shot(d, 'desktop-versus-select')
    check(len(d.find_elements(By.CSS_SELECTOR, '#roster .cell')) == 13, 'the select grid has 12 characters and RANDOM')
    check(d.execute_script('return [...document.querySelectorAll("#roster .cell.locked")].map(c => c.textContent)') == ['???'], 'the shopkeeper shows as ??? until the campaign is done')
    keys = lambda *k: ActionChains(d).send_keys(*k).perform()
    keys(Keys.ARROW_RIGHT); time.sleep(.2)
    check(d.execute_script('return document.querySelector("#roster .cell.c0").title') == 'Rafa', 'an arrow moves your cursor')
    keys(Keys.ARROW_LEFT); time.sleep(.2)
    keys(Keys.ENTER); time.sleep(1.2)
    vs = d.execute_script('return window.__panic.P.vs')
    check(vs['p'][0] == 'mina' and vs['a'][0] == 0 and d.find_elements(By.CSS_SELECTOR, '#roster .cell.l0'), 'arrows and Enter lock your character in its original colours')
    keys(Keys.ESCAPE); time.sleep(.2)
    check(not d.find_elements(By.CSS_SELECTOR, '#roster .cell.l0'), 'Escape unlocks it again')
    keys('3'); time.sleep(1.2)  # lock Mina in colour alt 2, then the rival cursor roams to the last rival (Rafa)
    vs = d.execute_script('return window.__panic.P.vs')
    check(vs['p'][0] == 'mina' and vs['a'][0] == 2, 'key 3 locks your character in alt 2 ' + str(vs))
    shot(d, 'desktop-versus-rival')
    keys(Keys.ENTER); time.sleep(.6)
    check(d.execute_script('return window.__panic.P.vs.p[1]') == 'rafa', 'Enter locks the rival you picked last time')
    shot(d, 'desktop-vs-splash')
    time.sleep(2.2)
    check(d.execute_script('return document.querySelector(".pane .sprite").style.backgroundImage').startswith('url("blob:'), 'the match uses the recoloured sprite sheet')
    time.sleep(3.6)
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
    t0 = d.execute_script('return document.getElementById("g-timer").textContent')
    time.sleep(1.1)
    t1 = d.execute_script('return document.getElementById("g-timer").textContent')
    check(d.find_element(By.ID, 'g-timer').is_displayed() and t0.isdigit() and int(t1) < int(t0) <= 99, f'the round timer shows and counts down ({t0} -> {t1})')
    d.execute_script('window.__sp = []; const F = PS.ports.fx, f = F.special; F.special = function (o) { window.__sp.push(o.name); return f.apply(this, arguments); };'
                     'const G = window.__panic.G; G.m.sides[0].load = 20; G.m.sides[1].load = 20; G.m.sides[0].od = 50; G.m.sides[1].od = 0')
    kb = d.find_element(By.ID, 'kb')
    ActionChains(d).key_down(Keys.CONTROL).send_keys_to_element(kb, Keys.ENTER).key_up(Keys.CONTROL).perform(); time.sleep(.2)
    check(d.execute_script('return window.__sp.length') == 0, 'Ctrl+Enter does nothing while the bar is not full')
    d.execute_script('window.__panic.G.m.sides[0].od = 100'); time.sleep(.1)
    check(d.find_element(By.CSS_SELECTOR, '.meter[data-m="0"] .od').get_attribute('class').split().count('full') == 1, 'a full Overdrive bar glows')
    ActionChains(d).key_down(Keys.CONTROL).send_keys_to_element(kb, Keys.ENTER).key_up(Keys.CONTROL).perform(); time.sleep(.45)
    check(d.execute_script('return window.__sp[0] === PS.roster.CHARS[window.__panic.G.cfg[0].char].special') and len(d.find_elements(By.CSS_SELECTOR, '.spfx .sband')) == 1, 'Ctrl+Enter with a full bar fires the special and its banner')
    shot(d, 'desktop-special')
    check(d.execute_script('const s = window.__panic.G.m.sides; return s[0].od === 0 && s[1].load >= 44'), 'the special empties the bar and hits the rival')
    time.sleep(1.3)
    check(d.execute_script('return window.__panic.audioState()') == 'running', 'the soundtrack plays')
    d.execute_script('window.__panic.G.m.sides[1].load = 99.9')
    time.sleep(.6)
    check(d.execute_script('return window.__panic.G.over') is True, 'the rival crashes at 100')
    shot(d, 'desktop-round-over')
    d.find_element(By.ID, 'kb').send_keys(Keys.ENTER); time.sleep(.5)
    check(d.execute_script('return window.__panic.G.round') == 2, 'Enter starts round 2')
    time.sleep(3.4)
    d.execute_script('const m = window.__panic.G.m; m.sides[0].load = 30; m.sides[1].load = 50; m.left = 40'); time.sleep(.4)
    check(d.execute_script('const G = window.__panic.G; return G.over && G.result.reason === "time" && G.result.winner === 0'), 'the clock runs out and the lower load wins the round')
    check(d.find_elements(By.CSS_SELECTOR, '.pane .timeup') and d.find_element(By.CSS_SELECTOR, '.pane .timeup').is_displayed(), 'the round over shows TIME')
    shot(d, 'desktop-time-over')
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

    # Nico in versus, typing prompts, against HALCYON, who drops to assembly past 70% load
    d.get(URL); time.sleep(1.2)
    d.find_element(By.CSS_SELECTOR, '[data-go=versus]').click(); time.sleep(.8)
    cell = lambda name: d.execute_script(f'return [...document.querySelectorAll("#roster .cell")].findIndex(c => c.title === "{name}")')
    nico = cell('Nico')
    check(nico >= 0, 'Nico is in the select grid')
    d.execute_script(f'document.querySelectorAll("#roster .cell")[{nico}].click()'); time.sleep(.3)
    shot(d, 'desktop-select-nico')
    d.execute_script(f'document.querySelectorAll("#roster .cell")[{nico}].click()'); time.sleep(1.2)
    vs = d.execute_script('return window.__panic.P.vs')
    check(vs['p'][0] == 'nico' and vs['l'][0] == 'prompt', 'Nico locks with his Prompt language ' + str(vs))
    hal = cell('HALCYON')
    for _ in range(2): d.execute_script(f'document.querySelectorAll("#roster .cell")[{hal}].click()'); time.sleep(.3)
    check(d.execute_script('return window.__panic.P.vs.p[1]') == 'halcyon', 'HALCYON locks as the rival')
    time.sleep(2.2 + 3.6)
    check(d.execute_script('const G = window.__panic.G; return G.m.state === "play" && G.m.sides[0].fn.lang === "prompt"'), 'a match in Prompt starts')
    type_function(d, 1)
    check(d.execute_script('return window.__panic.G.m.sides[0].stats.functions') >= 1, 'a prompt function completes')
    shot(d, 'desktop-nico-prompt')
    d.execute_script('window.__cutw = []; const F = PS.ports.fx, c = F.cutin; F.cutin = function (p, n, l, a, h, w) { window.__cutw.push(w); return c.apply(this, arguments); };'
                     'const s = window.__panic.G.m.sides; s[0].load = 20; s[1].load = 75; s[1].ai.cps = 15')
    for _ in range(40):
        time.sleep(.25); d.execute_script('window.__panic.G.m.sides[0].load = 20')
        if d.execute_script('return window.__cutw.includes("PHASE")'): break
    check(d.execute_script('const s = window.__panic.G.m.sides[1]; return s.fn.lang === "asm" && window.__cutw.includes("PHASE")'), 'HALCYON drops to assembly past 70% with a banner')
    time.sleep(.25)
    shot(d, 'desktop-halcyon-phase')
    e = errors(d); check(not e, 'no console errors in the Nico match ' + str(e[:3]))
    d.quit()

    d = driver(390, 844, mobile=True)
    d.get(URL); time.sleep(1.5)
    shot(d, 'phone-title')
    d.execute_script('document.querySelector("[data-go=versus]").click()'); time.sleep(.6)
    shot(d, 'phone-versus-select')
    fit = d.execute_script('const s = document.getElementById("s-versus"), r = [...s.querySelectorAll(".cell, .sbtn")].map(e => e.getBoundingClientRect().bottom); return [s.scrollHeight <= innerHeight, Math.max(...r) <= innerHeight]')
    check(fit == [True, True], 'the phone select fits without scrolling ' + str(fit))
    d.execute_script('document.querySelectorAll("#roster .cell")[1].click()'); time.sleep(.2)
    d.execute_script('window.__panic.versus.hurry()'); time.sleep(1.4)
    vs = d.execute_script('return window.__panic.P.vs')
    check(vs['p'] == ['rafa', 'rafa'], 'when the countdown runs out the characters under the cursors are picked ' + str(vs['p']))
    check(vs['a'] == [0, 1], 'a mirror match gives the rival another colour ' + str(vs['a']))
    time.sleep(2.2 + 3.6)
    vis = d.execute_script('return [...document.querySelectorAll(".pane")].map(p => p.offsetParent !== null)')
    check(vis == [True, False], 'phone shows only your pane')
    m = d.execute_script('return [...document.querySelectorAll(".meter")].map(m => m.getBoundingClientRect().left)')
    p = d.execute_script('return document.querySelector(".pane").getBoundingClientRect().left')
    check(m[0] < p < m[1], 'your bar is left of your pane, the rival bar right')
    type_function(d, 1)
    shot(d, 'phone-play')
    check(d.find_element(By.ID, 'g-timer').is_displayed(), 'the round timer shows on a phone')
    hb = d.execute_script('const h = document.querySelector("#s-game .rail.head"); return [h.scrollWidth, h.clientWidth]')
    check(hb[0] <= hb[1] + 1, f'the phone header fits ({hb})')
    d.execute_script('window.__panic.G.m.sides[0].od = 100; window.__panic.G.m.sides[1].load = 20'); time.sleep(.2)
    check(d.find_element(By.ID, 'g-super').is_displayed(), 'a full bar shows the SUPER button on a phone')
    shot(d, 'phone-super-ready')
    d.execute_script('document.getElementById("g-super").click()'); time.sleep(.45)
    check(len(d.find_elements(By.CSS_SELECTOR, '.spfx .sband')) == 1, 'the SUPER button fires the special')
    shot(d, 'phone-special')
    time.sleep(1.3)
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
