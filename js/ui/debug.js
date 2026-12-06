/* Panic State debug menu, for balancing. Hidden: Ctrl+Shift+D or F9 opens and closes it on any screen, and the URL flag
   ?debug=1 opens it on load. It changes the live tables through js/core/tuning.js (the same JSON as
   tools/balance.js --override), saves its changes as panic.debug through the storage port and applies them on load only
   while debug is on. In a match it pauses the engine while it is open (unless LIVE is ticked); it does that, the speed,
   the step and the locked load by wrapping PS.Engine.tick, key and special, which it only does once debug is on. */
(function () {
  'use strict';
  const PS = window.PS;
  PS.ui.debug = function (app) {
    const { E, R, dom } = app, { $, esc, toast } = dom, TN = PS.tuning, T = { E, R }, storage = app.ports.storage;
    const DEF = TN.snapshot(T); // taken before any saved tuning is applied
    const st = storage.loadDebug();
    if (!st.preset || typeof st.preset !== 'object' || Array.isArray(st.preset)) st.preset = {};
    const SECTION = { rules: 'RULES', lang: 'LANG', versus: 'VERSUS AI (Normal)', skill: 'SKILL MULTIPLIER', rhythm: 'AI RHYTHM', boss: 'BOSS AI' };
    let enabled = false, el = null, tab = 'rules', timer = 0;
    let live = false, hold = false, steps = 0, speed = 1, lock = null, filter = '', logFilter = '', hideKeys = true;
    const log = []; let acc = null, shownM = null; // acc: per-match load in and out, from the events

    /* ---------- on / off ---------- */
    function enable() {
      if (enabled) return;
      enabled = true;
      const errs = TN.validate(st.preset, DEF);
      if (errs.length) { console.warn('panic.debug preset ignored:', errs); st.preset = {}; } else TN.apply(T, st.preset);
      wrapEngine(); tag();
    }
    function save() { st.on = true; st.preset = TN.diff(TN.snapshot(T), DEF); storage.saveDebug(st); tag(); }
    function disable() {
      TN.reset(T, DEF); st.on = false; storage.saveDebug(st); // the preset stays saved for the next time debug is turned on
      enabled = false; live = hold = false; speed = 1; lock = null; close(); tag();
    }
    function tag() { // a small corner note while a tuning is active, so nobody forgets it is on
      let t = $('#dbg-tag');
      const on = enabled && Object.keys(st.preset).length > 0;
      if (!on) { if (t) t.remove(); return; }
      if (!t) { t = document.createElement('button'); t.id = 'dbg-tag'; t.textContent = 'TUNED'; t.title = 'Debug tuning is active (Ctrl+Shift+D)'; t.onclick = open; $('#app').append(t); }
    }

    /* ---------- engine hooks ---------- */
    const G = () => app.match.G;
    const paused = () => hold || (el && !el.hidden && !live);
    function wrapEngine() {
      if (E.tick.dbg) return;
      const tick = E.tick, key = E.key, special = E.special;
      const seen = (m, n) => { for (let k = n; k < m.events.length; k++) record(m, m.events[k]); };
      E.key = (m, ...a) => { const n = m.events.length, r = key(m, ...a); seen(m, n); return r; };
      E.special = (m, ...a) => { const n = m.events.length, r = special(m, ...a); seen(m, n); return r; };
      E.tick = (m, dt) => {
        if (!enabled) return tick(m, dt);
        if (paused()) { if (!steps) return; steps--; dt = 50; }
        const reps = Math.max(1, speed), d = speed < 1 ? dt * speed : dt;
        for (let k = 0; k < reps && m.state !== 'over'; k++) {
          const n = m.events.length, s = m.sides[0];
          if (lock != null) s.load = lock;
          tick(m, d);
          if (lock != null) unCrash(m, n);
          seen(m, n);
        }
      };
      E.tick.dbg = true;
    }
    // Invincible: side 0's load stays at the lock, and a crash it took this tick is taken back.
    function unCrash(m, n) {
      const s = m.sides[0]; s.load = lock;
      if (!s.crashed) return;
      s.crashed = false;
      m.events.splice(n, m.events.length - n, ...m.events.slice(n).filter((ev) => !(ev.type === 'crash' && ev.side === 0) && ev.type !== 'over'));
      if (m.state !== 'over') return;
      if (m.sides[1] && m.sides[1].crashed) { m.result = { winner: 0, reason: 'crash' }; m.events.push({ type: 'over', result: m.result }); }
      else { m.state = 'play'; m.result = null; }
    }
    function record(m, ev) {
      if (!acc || acc.m !== m) acc = { m, inn: [0, 0], out: [0, 0] };
      const i = ev.side;
      if (ev.type === 'hit' || ev.type === 'error') acc.inn[i] += ev.amount || 0;
      else if (ev.type === 'complete') acc.out[i] += ev.clear || 0;
      else if (ev.type === 'gc') acc.out[i] += E.RULES.gcExtra;
      else if (ev.type === 'special') acc.out[i] += ev.clear || 0;
      const extra = Object.entries(ev).filter(([k, v]) => !['type', 'side', 'fn', 'until'].includes(k) && v !== undefined)
        .map(([k, v]) => `${k}=${typeof v === 'number' ? +v.toFixed(2) : typeof v === 'object' ? JSON.stringify(v) : v}`).join(' ');
      log.push({ t: m.t, type: ev.type, side: i, extra });
      if (log.length > 600) log.splice(0, log.length - 600);
    }
    const push = (m, ev) => { m.events.push(ev); record(m, ev); };
    const clamp = (v) => Math.max(0, Math.min(E.RULES.max, v));

    /* ---------- the panel ---------- */
    function toggle() { if (el && !el.hidden) close(); else open(); }
    function open() {
      enable(); if (!st.on) { st.on = true; storage.saveDebug(st); }
      if (!el) build();
      el.hidden = false; render();
      clearInterval(timer); timer = setInterval(refresh, 250);
      const b = $('.dbg-tabs .on', el); if (b) b.focus();
    }
    function close() {
      if (!el || el.hidden) return;
      el.hidden = true; clearInterval(timer);
      if (dom.screen === 'game' && !dom.modalOpen() && G() && !dom.coarse) $('#kb').focus({ preventScroll: true });
    }
    function build() {
      el = document.createElement('div'); el.id = 'dbg'; el.className = 'frame'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Debug menu');
      el.innerHTML = `<div class="dbg-head"><b>DEBUG</b><div class="dbg-tabs">${['rules', 'match', 'log', 'presets'].map((t) => `<button class="btn mini" data-tab="${t}">${t.toUpperCase()}</button>`).join('')}</div>
        <label class="dbg-live" title="Keep the match running while this menu is open"><input type="checkbox" id="dbg-live"> LIVE</label><button class="btn mini warm" data-act="close" title="Close (Esc)">✕</button></div>
        <div class="dbg-body"></div>`;
      $('#app').append(el);
      el.addEventListener('click', onClick);
      el.addEventListener('change', onChange);
      el.addEventListener('input', (e) => {
        if (e.target.id === 'dbg-filter') { filter = e.target.value.toLowerCase(); applyFilter(); }
        if (e.target.id === 'dbg-logf') { logFilter = e.target.value.toLowerCase(); refresh(); }
      });
      $('#dbg-live', el).checked = live;
    }
    function render() {
      el.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
      $('.dbg-body', el).innerHTML = { rules: rulesHTML, match: matchHTML, log: logHTML, presets: presetsHTML }[tab]();
      if (tab === 'rules') applyFilter();
      refresh();
    }

    /* ---------- 1. rules ---------- */
    const decimals = (s) => (s < 1 ? String(s).split('.')[1].length : 0);
    const stepOf = (d) => { const a = Math.abs(d); return a >= 1000 ? 100 : Number.isInteger(d) ? 1 : a >= 1 ? .1 : a >= .1 ? .05 : .005; };
    const defAt = (keys) => keys.reduce((o, k) => (o == null ? undefined : o[k]), DEF);
    function numRow(path, label, v, d, changed) {
      const s = stepOf(d === undefined ? v : d);
      return `<div class="dbg-row${changed ? ' chg' : ''}" data-name="${esc(label.toLowerCase())}"><span title="default ${esc(String(d))}">${esc(label)}</span>
        <span class="dbg-num"><button class="btn mini" data-step="-1" aria-label="less">−</button><input type="number" inputmode="decimal" data-path="${esc(path)}" value="${v}" step="${s}" aria-label="${esc(label)}"><button class="btn mini" data-step="1" aria-label="more">+</button></span></div>`;
    }
    function rulesHTML() {
      const cur = TN.snapshot(T), out = ['<input id="dbg-filter" class="dbg-in" placeholder="filter, e.g. flood" value="' + esc(filter) + '" aria-label="Filter values">'];
      for (const [sec, body] of Object.entries(cur)) {
        out.push(`<h3>${SECTION[sec] || sec.toUpperCase()}</h3><div class="dbg-grid">`);
        for (const [keys, v] of TN.leaves(body, [sec])) {
          const label = keys.slice(1).join('.'), d = defAt(keys), path = keys.join('.');
          if (typeof v === 'string') {
            out.push(`<div class="dbg-row${v !== d ? ' chg' : ''}" data-name="${esc(label.toLowerCase())}"><span title="default ${esc(String(d))}">${esc(label)}</span><button class="btn mini" data-cycle="${esc(path)}">${esc(v)}</button></div>`);
          } else if (Array.isArray(v)) {
            v.forEach((x, k) => out.push(numRow(path + '.' + k, `${label}[${k}]`, x, d && d[k], !d || x !== d[k])));
          } else out.push(numRow(path, label, v, d, v !== d));
        }
        out.push('</div>');
      }
      return out.join('');
    }
    function applyFilter() { el.querySelectorAll('.dbg-row').forEach((r) => (r.hidden = !!filter && !(r.dataset.name.includes(filter) || r.parentElement.previousElementSibling.textContent.toLowerCase().includes(filter)))); }
    // Writes one value (an array element when the path ends in a number) after checking it like an import.
    function setValue(path, v) {
      const keys = path.split('.'); let val = v;
      if (/^\d+$/.test(keys[keys.length - 1])) { const k = +keys.pop(); val = keys.reduce((o, x) => o[x], TN.snapshot(T)).slice(); val[k] = v; }
      const obj = keys.reduceRight((acc2, k) => ({ [k]: acc2 }), val);
      const errs = TN.validate(obj, DEF);
      if (errs.length) { toast(errs[0]); return false; }
      TN.apply(T, obj); save(); return true;
    }

    /* ---------- 2. match ---------- */
    function matchHTML() {
      const g = G(); shownM = (g && g.m) || null;
      if (!shownM) return '<p>No match is running. Start one, then come back here.</p>';
      const m = g.m, duel = m.mode !== 'assignment';
      const side = (i) => {
        const s = m.sides[i], who = i ? 'RIVAL' : 'YOU';
        return `<div class="dbg-side"><h3>${who} · ${esc(R.CHARS[s.char] ? R.CHARS[s.char].name : s.char)}</h3>
          <div class="dbg-row"><span>load</span><span class="dbg-num"><input type="number" class="dbg-in" id="dbg-load${i}" value="${Math.round(s.load)}" step="5" aria-label="${who} load"><button class="btn mini" data-act="load" data-i="${i}">SET</button></span></div>
          <div class="dbg-btns"><button class="btn mini" data-act="odfill" data-i="${i}" ${duel ? '' : 'disabled'}>OD FULL</button><button class="btn mini" data-act="odempty" data-i="${i}">OD EMPTY</button>
          <button class="btn mini warm" data-act="crash" data-i="${i}">CRASH</button></div>
          <div class="dbg-btns">${['flood', 'jitter', 'jobs'].map((k) => `<button class="btn mini warm" data-act="fx" data-k="${k}" data-i="${i}" ${duel ? '' : 'disabled'} title="Hit ${who.toLowerCase()} with ${k}">${k.toUpperCase()}</button>`).join('')}
          <button class="btn mini" data-act="fx" data-k="gc" data-i="${i}" title="Garbage collection for ${who.toLowerCase()}">GC</button><button class="btn mini" data-act="fx" data-k="special" data-i="${i}" ${duel ? '' : 'disabled'} title="${who} fires the special">SPECIAL</button></div>
          ${i === 1 ? `<div class="dbg-row"><span>AI</span><span class="dbg-num"><button class="btn mini" data-act="ai">${s.ai ? 'ON' : 'OFF'}</button><input type="number" class="dbg-in" id="dbg-cps" value="${s.ai ? +s.ai.cps.toFixed(2) : ''}" step=".1" aria-label="AI keys per second"><button class="btn mini" data-act="cps">CPS</button></span></div>` : ''}
          ${i === 0 ? `<div class="dbg-row"><span>invincible</span><button class="btn mini${lock != null ? ' on' : ''}" data-act="lock" title="Lock your load where it is">${lock != null ? 'LOCKED ' + Math.round(lock) : 'OFF'}</button></div>` : ''}</div>`;
      };
      return `<div class="dbg-status" id="dbg-status"></div><div class="dbg-sides">${side(0)}${duel ? side(1) : ''}</div>
        <h3>ENGINE</h3><div class="dbg-row"><span>time left (s)</span><span class="dbg-num"><input type="number" class="dbg-in" id="dbg-left" value="${m.left != null ? Math.round(m.left / 1000) : ''}" ${m.left != null ? '' : 'disabled placeholder="no timer"'} aria-label="Round time left"><button class="btn mini" data-act="left" ${m.left != null ? '' : 'disabled'}>SET</button></span></div>
        <div class="dbg-btns"><button class="btn mini${hold ? ' on' : ''}" data-act="hold">${hold ? 'RUN' : 'PAUSE'}</button><button class="btn mini" data-act="step" title="One 50 ms tick while paused">STEP</button>
        ${[.5, 1, 2, 4].map((x) => `<button class="btn mini${speed === x ? ' on' : ''}" data-act="speed" data-x="${x}">×${x}</button>`).join('')}</div>`;
    }
    function matchAct(act, b) {
      const g = G(); if (!g || !g.m) return;
      const m = g.m, i = +b.dataset.i, s = m.sides[i], o = m.sides[1 - i], RU = E.RULES;
      switch (act) {
        case 'load': { const v = clamp(+$('#dbg-load' + i, el).value || 0); s.load = v; if (i === 0 && lock != null) lock = Math.min(v, RU.max - .01); break; }
        case 'odfill': s.od = RU.odMax; push(m, { type: 'overdrive', side: i }); if (s.ai) s.ai.superAt = m.t + RU.superDelay[0]; break;
        case 'odempty': s.od = 0; if (s.ai) s.ai.superAt = null; break;
        case 'crash': if (i === 0) lock = null; s.load = RU.max; if (paused()) toast('Crash lands on the next tick'); break;
        case 'fx': {
          const k = b.dataset.k;
          if (k === 'flood') { const p = o && o.perks && E.LANG[o.lang], amt = (p && p.flood) || RU.flood; s.load = clamp(s.load + amt); s.stats.peak = Math.max(s.stats.peak, s.load); push(m, { type: 'hit', side: i, amount: amt, why: 'flood' }); }
          else if (k === 'jitter' || k === 'jobs') { const until = m.t + (k === 'jitter' ? RU.jitterMs : RU.jobsMs); s.timed[k] = { until, start: m.t, next: m.t + 1000 }; push(m, { type: 'timed', side: i, kind: k, until, fresh: true }); }
          else if (k === 'gc') { s.load = clamp(s.load - RU.gcExtra); push(m, { type: 'gc', side: i }); }
          else if (k === 'special') { s.od = RU.odMax; if (!E.special(m, i)) toast('A special needs a running round'); }
          break;
        }
        case 'ai': { const r = m.sides[1]; if (r.ai) { r.dbgAi = r.ai; r.ai = null; } else r.ai = r.dbgAi || Object.assign({ acc: 0, wait: 0, phase: 0, phaseT: 0, superAt: null, rhythm: 'steady' }, TN.VS_AI); break; }
        case 'cps': { const r = m.sides[1], v = +$('#dbg-cps', el).value; if (!(v > 0 && v <= 30)) { toast('cps must be from 0 to 30'); return; } (r.ai || r.dbgAi || {}).cps = v; break; }
        case 'lock': lock = lock != null ? null : Math.min(m.sides[0].load, E.RULES.max - .01); break;
        case 'left': if (m.left != null) m.left = Math.max(0, +$('#dbg-left', el).value || 0) * 1000; break;
        case 'hold': hold = !hold; break;
        case 'step': if (!paused()) hold = true; steps++; break;
        case 'speed': speed = +b.dataset.x; break;
      }
      render();
    }

    /* ---------- 3. log ---------- */
    function logHTML() {
      return `<div class="dbg-row"><input id="dbg-logf" class="dbg-in" placeholder="filter, e.g. hit 1" value="${esc(logFilter)}" aria-label="Filter events">
        <label><input type="checkbox" id="dbg-keys" ${hideKeys ? 'checked' : ''}> hide keys</label><button class="btn mini" data-act="clearlog">CLEAR</button></div>
        <pre class="dbg-stats" id="dbg-stats"></pre><div class="dbg-log" id="dbg-log"></div>`;
    }
    function statsText() {
      const g = G(); if (!g || !g.m) return 'No match is running.';
      const m = g.m, secs = Math.max(m.t / 1000, .001);
      return m.sides.map((s, i) => {
        const a = acc && acc.m === m ? acc : { inn: [0, 0], out: [0, 0] }, st2 = s.stats;
        const inn = (a.inn[i] + m.rate * secs) / secs, out = a.out[i] / secs;
        return `${i ? 'RIVAL' : 'YOU  '} keys/s ${(st2.keys / secs).toFixed(2)}  fns ${st2.functions}  clean ${st2.functions ? Math.round(100 * st2.clean / st2.functions) : 0}%  chain ${s.cleanStreak}  load/s in ${inn.toFixed(2)} out ${out.toFixed(2)}  load ${s.load.toFixed(1)}`;
      }).join('\n');
    }

    /* ---------- 4. presets ---------- */
    function presetsHTML() {
      const d = st.preset, json = JSON.stringify(d, null, 2), sets = TN.toSets(d);
      return `<p>Only the values that differ from the defaults. The simulator takes this file as it is.</p>
        <textarea id="dbg-json" class="dbg-in" spellcheck="false" aria-label="Tuning JSON">${esc(json)}</textarea><p class="dbg-err" id="dbg-err"></p>
        <div class="dbg-btns"><button class="btn mini" data-act="copy">COPY</button><button class="btn mini" data-act="download">DOWNLOAD</button><button class="btn mini" data-act="import">IMPORT</button>
        <button class="btn mini warm" data-act="reset">RESET TO DEFAULTS</button><button class="btn mini warm" data-act="off" title="Back to the defaults and stop applying this tuning on load">DEBUG OFF</button></div>
        <h3>RUN IN SIMULATOR</h3><p>Save the file as panic-tuning.json in the repository folder, then:</p>
        <pre class="dbg-cmd">node tools/balance.js --matrix --runs 400 --override panic-tuning.json</pre>
        <p>or without a file:</p><pre class="dbg-cmd">${esc(['node tools/balance.js --matrix --runs 400', ...sets].join(' '))}</pre>`;
    }
    function presetAct(act) {
      const json = JSON.stringify(st.preset, null, 2), err = $('#dbg-err', el);
      if (act === 'copy') { (navigator.clipboard ? navigator.clipboard.writeText(json) : Promise.reject()).then(() => toast('Tuning copied'), () => { $('#dbg-json', el).select(); toast('Select and copy the text'); }); return; }
      if (act === 'download') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([json + '\n'], { type: 'application/json' })); a.download = 'panic-tuning.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); return; }
      if (act === 'import') {
        let obj; try { obj = JSON.parse($('#dbg-json', el).value || '{}'); } catch (e) { err.textContent = 'Not JSON: ' + e.message; return; }
        const errs = TN.validate(obj, DEF);
        if (errs.length) { err.textContent = errs.join('. ') + '.'; return; }
        TN.reset(T, DEF); TN.apply(T, obj); save(); toast('Tuning imported'); render(); return;
      }
      if (act === 'reset') { TN.reset(T, DEF); save(); toast('Defaults restored'); render(); return; }
      if (act === 'off') { disable(); toast('Debug off'); }
    }

    /* ---------- events ---------- */
    function onClick(e) {
      const b = e.target.closest('button'); if (!b || !el.contains(b)) return;
      if (b.dataset.tab) { tab = b.dataset.tab; render(); b.focus(); return; }
      if (b.dataset.step) {
        const inp = b.parentElement.querySelector('input'), s = +inp.step, v = +(+inp.value + s * +b.dataset.step).toFixed(decimals(s));
        if (setValue(inp.dataset.path, v)) { inp.value = v; b.closest('.dbg-row').classList.toggle('chg', v !== defAt(inp.dataset.path.split('.'))); }
        return;
      }
      if (b.dataset.cycle) { const RH = TN.RHYTHMS, v = RH[(RH.indexOf(b.textContent) + 1) % RH.length]; if (setValue(b.dataset.cycle, v)) { b.textContent = v; b.closest('.dbg-row').classList.toggle('chg', v !== defAt(b.dataset.cycle.split('.'))); } return; }
      const act = b.dataset.act;
      if (act === 'close') close();
      else if (act === 'clearlog') { log.length = 0; refresh(); }
      else if (['copy', 'download', 'import', 'reset', 'off'].includes(act)) presetAct(act);
      else if (act) matchAct(act, b);
    }
    function onChange(e) {
      const t = e.target;
      if (t.id === 'dbg-live') { live = t.checked; return; }
      if (t.id === 'dbg-keys') { hideKeys = t.checked; refresh(); return; }
      if (t.dataset.path) {
        const v = +t.value;
        if (t.value === '' || !setValue(t.dataset.path, v)) { t.value = defAt(t.dataset.path.split('.')) ?? ''; render(); return; }
        t.closest('.dbg-row').classList.toggle('chg', v !== defAt(t.dataset.path.split('.')));
      }
    }
    // The live parts, four times a second: the match status, the stats and the log.
    function refresh() {
      if (!el || el.hidden) return;
      const g = G(), stat = $('#dbg-status', el);
      if (tab === 'match' && ((g && g.m) || null) !== shownM) { render(); return; } // a match started or ended
      if (stat) {
        const m = g.m;
        stat.textContent = `${m.mode} · ${m.state}${paused() ? ' · PAUSED' : ''}${speed !== 1 ? ' · ×' + speed : ''} · t ${(m.t / 1000).toFixed(1)} s${m.left != null ? ' · left ' + Math.ceil(m.left / 1000) + ' s' : ''} · ` +
          m.sides.map((s, i) => `${i ? 'rival' : 'you'} load ${s.load.toFixed(1)} od ${Math.round(s.od)}${s.crashed ? ' CRASHED' : ''}`).join(' · ');
      }
      const ls = $('#dbg-log', el);
      if (ls) {
        $('#dbg-stats', el).textContent = statsText();
        const rows = [];
        for (let k = log.length - 1; k >= 0 && rows.length < 200; k--) {
          const r = log[k], line = `${(r.t / 1000).toFixed(2).padStart(7)}s  ${r.type.padEnd(9)} ${r.side == null ? '-' : r.side}  ${r.extra}`;
          if (hideKeys && r.type === 'key') continue;
          if (logFilter && !line.toLowerCase().includes(logFilter)) continue;
          rows.push(esc(line));
        }
        ls.innerHTML = rows.join('\n') || 'No events yet.';
      }
    }

    // capture: the shortcut works over every screen, the game's own keyboard included
    addEventListener('keydown', (e) => {
      if (e.key === 'F9' || (e.ctrlKey && e.shiftKey && !e.altKey && (e.code === 'KeyD' || e.key.toLowerCase() === 'd'))) { e.preventDefault(); e.stopPropagation(); toggle(); return; }
      if (!el || el.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
      if (el.contains(e.target)) e.stopPropagation(); // typing in the menu must not reach the menu keys (js/ui/dom.js) or the game
    }, true);
    const flag = new URLSearchParams(location.search).get('debug') === '1';
    if (flag || st.on) enable();
    if (flag) open();
    return { open, close, get enabled() { return enabled; } };
  };
})();
