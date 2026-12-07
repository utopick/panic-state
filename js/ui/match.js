/* Panic State match view: starting versus rounds, assignments and boss duels, the two panes (code, plate, sprite,
   badges, brief), the load meters, effect cues, the game loop, keyboard input, pause and the results.
   The rules are in js/core/engine.js; this file only drives them and draws what they report. */
(function () {
  'use strict';
  const PS = window.PS;
  PS.ui.match = function (app) {
    const { $, $$, esc, coarse, show, modal, closeModal, modalOpen } = app.dom, dom = app.dom;
    const { E, PACKS, S, P } = app, { look, CHARS, CAMPAIGN_LANGS, LNAME, CHAPTERS, BOSS_AI, LEVELS, VS_TIERS, PERK_TEXT, PRESSURE, SKILL } = app.R;
    const { audio, art, storage } = app.ports, FX = app.ports.fx, reduced = app.reduced;

    /* ---------- game state ---------- */
    let G = null; // { kind:'versus'|'level', m, wins:[0,0], round, chapter, level, sides cfg, anim:[..] }
    const panes = $$('.pane'), meters = $$('.meter');
    const doneOf = (ch) => app.campaign.doneOf(ch), saveP = app.saveP;

    function sideCfg(char, outfit, langs, extra) { return Object.assign({ char, outfit, langs, look: look(char, outfit) }, extra); }

    function startVersus() {
      const sk = SKILL[S.skill].m, rival = P.vs.p[1], c = CHARS[rival];
      G = { kind: 'versus', wins: [0, 0], round: 1, rate: PRESSURE[S.pressure].vs,
        cfg: [sideCfg(P.vs.p[0], P.vs.o[0], [P.vs.l[0]], { alt: P.vs.a[0] }),
          sideCfg(rival, P.vs.o[1], [P.vs.l[1]], { alt: P.vs.a[1], ai: { cps: PS.tuning.VS_AI.cps * sk, err: PS.tuning.VS_AI.err / sk, rhythm: c.rhythm || 'steady' } })] };
      beginRound();
    }

    function levelSeed(ci, n) { return E.hash(CHAPTERS[ci].id + ':' + n); }
    function startLevel(ci, n) {
      const ch = CHAPTERS[ci], mixed = ch.lang === 'mixed';
      const order = mixed ? shuffle(CAMPAIGN_LANGS.slice(), E.rng(levelSeed(ci, n))) : [ch.lang];
      const player = sideCfg(P.char, P.outfit, order, {});
      G = { kind: 'level', chapter: ci, level: n, wins: [0, 0], round: 1, last: performance.now() };
      if (n === 10) {
        const [cps, err, rhythm] = BOSS_AI[ch.boss], sk = SKILL[S.skill].m;
        const bossLangs = mixed ? shuffle(CAMPAIGN_LANGS.slice(), E.rng(levelSeed(ci, 11))) : [ch.lang];
        G.rate = PRESSURE[S.pressure].vs;
        G.cfg = [player, sideCfg(ch.boss, 'original', bossLangs, { ai: { cps: cps * sk * (1 + ci * .02), err: err / sk, rhythm } })];
        const intro = () => dialogue(ch.boss, ch.bossLine, () => (n === 10 && !P.seenPerk?.[ch.id] ? lesson(ch, beginRound) : beginRound()));
        intro();
      } else {
        const L = LEVELS[n];
        const pack = mixed ? null : E.byEffect(PACKS[ch.lang]);
        const avg = (lang) => { const g = E.byEffect(PACKS[lang]); let s = 0, k = 0; for (const e of E.OFFENSIVE) for (const t of L.tiers) { s += E.cost(g[e][Math.min(t, g[e].length - 1)]); k++; } return s / k; };
        const cost = mixed ? order.reduce((a, l) => a + avg(l), 0) / order.length : avg(ch.lang);
        void pack;
        const cps = L.cps * (1 + ci * .03);
        const timeMs = L.practice ? null : Math.round(((L.quota * cost) / cps + 12) / 5) * 5000;
        const pr = PRESSURE[S.pressure];
        const rate = S.pressure === 'design' && !L.practice ? pr.as : L.rate * pr.as * (1 + ci * .04);
        G.rate = rate; G.assign = { quota: L.quota, timeMs }; G.tiers = L.tiers; G.perks = !!L.lesson;
        G.effects = shuffle(['flood', 'jitter', 'jobs', 'flood', 'gc', 'jitter', 'jobs', 'gc'], E.rng(levelSeed(ci, n)));
        G.cfg = [player];
        const go = () => (L.lesson ? lesson(ch, beginRound) : beginRound());
        if (n === 1) dialogue(ch.id === 'rogue' ? 'halcyon' : ch.boss, ch.intro + (L.practice ? ' This first one is untimed practice.' : ''), go); else go();
      }
    }
    function shuffle(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

    function dialogue(who, text, then) {
      const c = CHARS[who];
      const m = modal(`<div class="talk"><img src="${art.url(who, 'head')}" alt=""><div><b>${esc(c.name)}</b><p>${esc(text)}</p></div></div><div class="row"><button class="btn" id="dlg-ok">Continue</button></div>`, c.accent);
      $('#dlg-ok', m).onclick = () => { closeModal(); then(); };
      show('game'); prepPanes();
    }
    function lesson(ch, then) {
      const m = modal(`<h2>Language perk: ${esc(ch.lang === 'mixed' ? 'every language' : LNAME[ch.lang])}</h2><p>${esc(PERK_TEXT[ch.lang])}</p><p>From now on your language's perk and handicap are active, and the boss plays by the same rules.</p><div class="row"><button class="btn" id="dlg-ok">Got it</button></div>`);
      $('#dlg-ok', m).onclick = () => { P.seenPerk = P.seenPerk || {}; P.seenPerk[ch.id] = 1; saveP(); closeModal(); then(); };
    }

    function beginRound() {
      const seed = G.kind === 'level' ? levelSeed(G.chapter, G.level) + G.round : (Math.random() * 1e9) | 0;
      const auto = S.autoIndent === 'on';
      if (!G.assign) G.tiers = VS_TIERS[Math.min(G.round, VS_TIERS.length) - 1]; // versus and boss duels alike
      const sides = G.cfg.map((c, i) => E.makeSide({ char: c.char, langs: c.langs, packs: PACKS, ai: c.ai ? Object.assign({}, c.ai) : null,
        special: CHARS[c.char].special, autoIndent: c.ai ? false : auto, seed: seed + i * 7919, tiers: G.tiers, hardcore: S.mistakes === 'hardcore', effects: G.effects, phase: c.ai ? CHARS[c.char].phase : null, perks: G.kind === 'versus' || G.level === 10 || G.perks }));
      const mode = G.assign ? 'assignment' : G.kind === 'level' ? 'boss' : 'versus';
      G.m = E.makeMatch({ mode, sides, rate: G.rate, assign: G.assign, timeMs: S.timer === 'off' ? null : S.timer * 1000 });
      G.pose = G.cfg.map((c, i) => { // the special's full-body pose, in the side's colour alt when the art port can tint
        if (art.tinted && c.alt) art.tinted(c.look, 'pose', c.alt).then((u) => { if (G && G.pose) G.pose[i] = u; }, () => {});
        return art.url(c.look, 'pose');
      });
      G.freeze = 0; $('#g-super').hidden = true;
      G.anim = sides.map(() => ({ clip: 'normal', f: 0, t: 0, once: null, hold: false }));
      G.hits = [0, 0]; panes.forEach((p) => p.querySelectorAll('.hits, .cutin').forEach((e) => e.remove()));
      G.paused = false; G.last = performance.now(); G.over = false; G.stamp = false;
      show('game'); prepPanes(); renderAll(); focusKb();
      audio.music(G.assign ? 'battle' : `${G.kind === 'level' ? 'boss' : 'battle'}-${G.cfg[1].char}`); // the rival's song, like a stage in an arcade fighter
      if (!running) { running = true; requestAnimationFrame(loop); }
    }

    /* ---------- panes ---------- */
    function prepPanes() {
      if (!G) return;
      const arena = $('#arena'); arena.classList.remove('swap');
      const assign = !!G.assign;
      panes.forEach((p, i) => {
        p.classList.remove('won', 'lost', 'jitter');
        $('.result', p).hidden = true;
        const c = G.cfg[i];
        const showPane = !!c;
        $('.brief', panes[1]).hidden = !assign;
        if (!showPane) { ['.plate', '.fxnow', '.code', '.next', '.sprite', '.badges'].forEach((s) => ($(s, p).style.display = 'none')); $('.room', p).style.backgroundImage = `url(${art.url(CHAPTERS[G.chapter].boss, 'room')})`; return; }
        ['.plate', '.fxnow', '.code', '.next', '.sprite', '.badges'].forEach((s) => ($(s, p).style.display = ''));
        $('.room', p).style.backgroundImage = `url(${art.url(c.look, 'room')})`;
        // colour alt (campaign sides have none, so alt 0): the recoloured sheet arrives from the art port's cache
        const sp = $('.sprite', p); sp.classList.add('outline'); sp.style.setProperty('--ol', art.accent(c.char, c.alt));
        sp.style.backgroundImage = 'none'; art.tinted(c.look, 'sprites', c.alt).then((u) => { if (G && G.cfg[i] === c) sp.style.backgroundImage = `url(${u})`; });
        sp.classList.toggle('flip', (i === 0) === (CHARS[c.char].facing === 'left'));
      });
      $('#mbrief').hidden = !assign;
      meters.forEach((m, i) => { const tr = $('.track', m); if (!tr.children.length) for (let k = 0; k < 25; k++) { const s = document.createElement('i'); if (k === 20) s.className = 'thr'; tr.append(s); } });
      $('.mlabel', meters[0]).textContent = G.cfg[0] ? CHARS[G.cfg[0].char].name : '';
      $('.mlabel', meters[1]).textContent = assign ? 'TIME' : CHARS[G.cfg[1].char].name;
      const ch = G.kind === 'level' ? CHAPTERS[G.chapter] : null;
      $('#g-mode').textContent = !ch ? `VERSUS · ROUND ${G.round} · ${G.wins[0]}–${G.wins[1]}` : G.level === 10 ? `${ch.name} · BOSS · ROUND ${G.round} · ${G.wins[0]}–${G.wins[1]}` : `${ch.name} · ASSIGNMENT ${String(G.level).padStart(2, '0')} / 10`;
      $('#g-foot').innerHTML = coarse ? '' : '<span><kbd>TAB</kbd> INDENT</span><span><kbd>ENTER</kbd> END LINE</span><span><kbd>ESC</kbd> PAUSE</span>';
      fitCode();
    }

    function fitCode() {
      const base = { small: 14, normal: 17, large: 21 }[S.size] || 17;
      const p = panes[0], w = p.clientWidth - 30;
      const fit = w > 0 ? w / (47 * 0.61) : base;
      document.documentElement.style.setProperty('--code-fs', Math.max(10, Math.min(base, fit)).toFixed(1) + 'px');
    }

    function codeHTML(s, fn, live) {
      if (!fn) return '';
      const ind = fn.indent;
      return fn.lines.map((line, li) => {
        const lead = E.lead(line);
        let h = '';
        for (let k = 0; k < line.length; k++) {
          const ch = esc(line[k]);
          const cls = [];
          if (k < lead && k % ind === 0) cls.push('ind');
          if (live && (li < s.li || (li === s.li && k < s.col))) cls.push('ok');
          if (live && li === s.li && k === s.col) cls.push('cur');
          h += cls.length ? `<span class="${cls.join(' ')}">${ch}</span>` : ch;
        }
        const eol = live && li === s.li && s.col >= line.length;
        h += `<span class="eol${eol ? ' cur' : ''}">${eol ? '⏎' : li < s.li && live ? '' : ''}</span>`;
        return `<span class="ln">${h || ' '}</span>`;
      }).join('');
    }

    function renderPane(i) {
      const s = G.m.sides[i], c = G.cfg[i], p = panes[i]; if (!s) return;
      const fn = s.fn || s.next, live = !!s.fn;
      const L = LNAME[(s.fn || s.next).lang];
      $('.plate', p).innerHTML = `<span style="color:${CHARS[c.char].accent}">${esc(CHARS[c.char].name)}</span><small>/ ${esc(CHARS[c.char].os)} · ${esc(L)}${c.ai ? (G.level === 10 ? ' · BOSS' : ' · AI') : ''}</small>`;
      const eff = E.EFFECTS[fn.effect];
      $('.fxnow', p).innerHTML = `${esc(fn.title)} → <b>${esc(eff.name)}</b>`;
      $('.fxnow', p).title = eff.rule;
      const code = $('.code', p); code.innerHTML = codeHTML(s, fn, live);
      code.classList.toggle('preview', !live);
      const cur = $('.cur', code);
      if (cur) { const x = cur.offsetLeft - code.clientWidth * .7; code.scrollLeft = x > 0 ? x : 0; }
      const nx = s.fn ? s.next : null;
      $('.next', p).textContent = nx ? `Next ▸ ${nx.title} · ${E.EFFECTS[nx.effect].name}${s.langs.length > 1 ? ' · ' + LNAME[nx.lang] : ''}` : '';
    }

    function renderMeters() {
      const m = G.m;
      meters.forEach((el, i) => {
        let v, label;
        if (i === 1 && m.assign) {
          const a = m.assign; v = a.left == null ? 100 : (a.left / a.timeMs) * 100;
          label = a.left == null ? '∞' : clock(a.left);
        } else { const s = m.sides[i]; if (!s) return; v = s.load; label = Math.round(v) + '%'; }
        $('.val', el).textContent = label;
        const od = $('.od', el), s = m.sides[i];
        od.hidden = !!m.assign;
        if (s && !m.assign) { $('i', od).style.height = s.od + '%'; od.classList.toggle('full', s.od >= E.RULES.odMax); }
        const on = Math.round(v / 4), crit = !(i === 1 && m.assign) && v >= 80;
        $$('.track i', el).forEach((seg, k) => { seg.classList.toggle('on', k < on); seg.classList.toggle('crit', k < on && crit); });
      });
    }
    function renderTimer() {
      const m = G.m, t = $('#g-timer'), sec = m.left == null ? 0 : Math.ceil(m.left / 1000);
      t.hidden = m.left == null;
      const txt = m.timeMs > 99000 ? clock(m.left) : String(sec).padStart(2, '0'); // 4:59 for the long clocks
      if (t.textContent !== txt) t.textContent = txt;
      const lv = $('#g-level'), lt = `LV ${m.level}`; // the pressure level of a duel (engine tick)
      lv.hidden = !!m.assign;
      if (lv.textContent !== lt) lv.textContent = lt;
      t.classList.toggle('low', m.left != null && sec <= 10 && m.state === 'play');
      $('#g-super').hidden = !coarse || !!m.assign || G.over || m.sides[0].od < E.RULES.odMax;
    }
    const clock = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

    function renderBrief() {
      if (!G.m.assign) return;
      const a = G.m.assign, ch = CHAPTERS[G.chapter], br = $('.brief', panes[1]);
      const last = a.samples[a.samples.length - 1];
      const q = Array.from({ length: a.quota }, (_, k) => `<i class="${k < a.done ? 'done' : ''}"></i>`).join('');
      br.innerHTML = `<h3><span>Assignment ${String(G.level).padStart(2, '0')} / 10</span><span>${esc(ch.name)}</span></h3>
        <h2>${esc(ch.work)}</h2>
        <p>Finish ${a.quota} functions${a.timeMs ? ' before the clock runs out' : ''}. Cleanup functions do not count toward the quota, but they still cool your machine.</p>
        <div class="quota">${q}</div><p>${a.done} of ${a.quota} done</p>
        <div class="card">${last ? esc(`${last.title}()\n> ${last.sample}\n\n${last.purpose}`) : 'Sample output appears here.'}</div>
        <div class="clock">${a.left == null ? 'PRACTICE' : clock(a.left)}</div>${G.stamp ? '<div class="stamp">DEADLINE MISSED</div>' : ''}`;
      $('#mbrief').innerHTML = `<span>${a.done}/${a.quota}</span><span class="quota">${q}</span><span class="sample">${last ? esc('> ' + last.sample) : esc(ch.work)}</span><span>${a.left == null ? 'PRACTICE' : clock(a.left)}</span>`;
    }

    function renderBadges() {
      const t = G.m.t;
      G.m.sides.forEach((s, i) => {
        const p = panes[i], items = [], side = [];
        const j = s.timed.jitter, b = s.timed.jobs;
        const jit = j && j.until > t, jobs = b && b.until > t;
        p.classList.toggle('jitter', !!jit && G.m.state === 'play');
        if (jit) { items.push(`JITTER ${Math.ceil((j.until - t) / 1000)}s`); side.push(`◈ ${Math.ceil((j.until - t) / 1000)}`); }
        if (jobs) { items.push(`JOBS +3/s ${Math.ceil((b.until - t) / 1000)}s`); side.push(`⚙ ${Math.ceil((b.until - t) / 1000)}`); }
        if (s.shield) items.push('SHIELD −4');
        const html = items.map((x) => `<span class="badge">${x}</span>`).join('');
        if ($('.badges', p).innerHTML !== html) $('.badges', p).innerHTML = html;
        const sa = $('.side-alerts', meters[i]); const sh = side.map((x) => `<span class="alert">${x}</span>`).join('');
        if (sa.innerHTML !== sh) sa.innerHTML = sh;
      });
    }

    function renderAll() { G.m.sides.forEach((_, i) => renderPane(i)); renderMeters(); renderBrief(); renderBadges(); }

    /* ---------- sprites ---------- */
    const CLIPS = { normal: [0, 0, 103], anxious: [0, 4, 78], yeah: [1, 0, 120], ohno: [1, 4, 125], vkb: [2, 0, 160], dkb: [2, 4, 180] };
    function play(i, clip, hold) { const a = G.anim[i]; if (!a) return; a.once = clip; a.f = 0; a.t = 0; a.hold = !!hold; }
    function animate(dt) {
      G.anim.forEach((a, i) => {
        const s = G.m.sides[i], sp = $('.sprite', panes[i]);
        let clip, frame;
        if (a.once) {
          const c = CLIPS[a.once]; a.t += dt;
          if (!reduced()) while (a.t >= c[2]) { a.t -= c[2]; if (a.f < 3) a.f++; else if (!a.hold) { a.once = null; break; } }
          else if (a.t > 700 && !a.hold) a.once = null;
          clip = a.once || 'normal'; frame = a.once ? a.f : 0;
          if (reduced() && a.once) frame = a.hold ? 3 : 0;
        }
        if (!a.once) {
          clip = s.load >= 70 ? 'anxious' : 'normal';
          const typing = G.m.state === 'play' && G.m.t - s.lastKey < 260;
          if (typing && !reduced()) { a.t += dt; if (a.t >= CLIPS[clip][2]) { a.t = 0; a.f = (a.f + 1) % 4; } } else a.f = 0;
          frame = a.f;
        }
        const [row, col] = CLIPS[clip];
        const pos = `${((col + frame) / 7) * 100}% ${(row / 7) * 100}%`;
        if (sp.style.backgroundPosition !== pos) sp.style.backgroundPosition = pos;
      });
    }

    /* ---------- effects cues ---------- */
    function flash(i, cls, ms) { const el = meters[i]; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms); }
    function tilt(i) { if (reduced()) return; const sp = $('.sprite', panes[i]); sp.classList.add('tilt'); setTimeout(() => sp.classList.remove('tilt'), 350); }

    /* ---------- hit effects (js/adapters/fx.js draws them) ---------- */
    const FXC = { flood: ['stream', 14], combo: ['fan', 7], jitter: ['spiral', 12], jobs: ['wave', 10], blocked: ['stream', 4] };
    const CHAIN = ['', '', 'NICE', 'GREAT', 'FEVER', 'OVERDRIVE', 'BERSERK'];
    const seen = (el) => el && el.offsetParent !== null;
    const anchor = (i) => (seen(panes[i]) ? $('.code', panes[i]) : meters[i]);   // on a phone the rival's pane is hidden
    const accent = (i) => (G.cfg[i] ? CHARS[G.cfg[i].char].accent : '#FF655B');
    function caretXY(i) { const c = $('.code .cur', panes[i]); if (!seen(c)) return null; const b = c.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }
    function struck(i, amount, why) {        // what the target sees when a volley lands
      flash(i, 'hit', 380); play(i, 'ohno'); tilt(i); if (i === 0) audio.fx.hit(amount);
      FX.shake(seen(panes[i]) ? panes[i] : meters[i], Math.min(16, 4 + amount * .6));
      const b = meters[i].getBoundingClientRect(); FX.float(b.left + b.width / 2, b.top + b.height * .4, '+' + Math.round(amount), why === 'combo' ? 'combo' : 'dmg');
    }
    function volley(from, to, kind, then) {
      const [pat, n] = FXC[kind] || FXC.flood;
      if (audio.fx.shot) audio.fx.shot();
      FX.volley(anchor(from), seen(panes[to]) ? panes[to] : meters[to], pat, accent(from), n, then);
    }

    // Which key sound the press just made, read from where the caret landed: Enter starts a line, Tab and space thock.
    function keySound(s) {
      const ln = s.fn && s.fn.lines[s.li]; if (!ln) return 'key';
      const lead = ln.length - ln.trimStart().length;
      return s.col === 0 || (s.col <= lead && s.autoIndent) ? 'enter' : s.col <= lead || ln[s.col - 1] === ' ' ? 'space' : 'key';
    }
    function drain() {
      const m = G.m; let dirty = new Set();
      for (const ev of m.events.splice(0)) {
        const i = ev.side, human = i === 0;
        switch (ev.type) {
          case 'key': dirty.add(i); if (human) audio.fx[keySound(m.sides[0])]();
            G.hits[i]++; if (G.hits[i] % 10 === 0) hitCount(i);
            { const c = caretXY(i); if (c) FX.spark(c[0], c[1], accent(i), human ? 4 : 2, 120); } break;
          case 'error': dirty.add(i); if (human) audio.fx.err(); flashCaret(i);
            G.hits[i] = 0; hitCount(i); { const c = caretXY(i); if (c) FX.spark(c[0], c[1], '#FF655B', 8, 200); }
            FX.shake($('.code', panes[i]), 4, 160); break;
          case 'function': dirty.add(i); break;
          case 'complete': if (human) audio.fx.done(); if (ev.effect !== 'gc' && (m.mode !== 'assignment')) { play(i, 'yeah'); audio.fx.send(); } dirty.add(i);
            if (ev.clean && seen(panes[i])) { const b = $('.code', panes[i]).getBoundingClientRect(); FX.float(b.left + b.width / 2, b.top + 20, 'CLEAN', 'clean'); }
            if (m.mode === 'assignment' && ev.effect !== 'gc') volley(i, 1, 'flood');   // the work flies to the brief
            break;
          case 'combo': FX.cutin(panes[i], ev.n, CHAIN[Math.min(ev.n, CHAIN.length - 1)], accent(i), G.cfg[i] ? art.url(G.cfg[i].char, 'head') : '');
            if (audio.fx.combo) audio.fx.combo(ev.n); break;
          case 'phase': FX.cutin(seen(panes[i]) ? panes[i] : panes[0], 'ASM', `${CHARS[G.cfg[i].char].name} DROPS TO THE METAL`, accent(i), art.url(G.cfg[i].char, 'head'), 'PHASE');
            audio.fx.go(); dirty.add(i); break;
          case 'overdrive': if (human) { const b = meters[0].getBoundingClientRect(); FX.float(b.left + b.width / 2, b.bottom - 40, 'SUPER READY', 'clean'); audio.fx.go(); } break;
          case 'special': superMove(i, ev); break;
          case 'hit': if (ev.amount > 0) (m.hurt = m.hurt || [])[i] = true; // for PERFECT
            if (ev.why === 'special') break; // superMove lands it
            if (ev.why === 'jobs') { FX.shake(meters[i], 3, 120); break; }
            if (ev.why === 'jitter' || ev.why === 'blocked') { struck(i, ev.amount, ev.why); break; }
            volley(1 - i, i, ev.why, () => struck(i, ev.amount, ev.why)); break;
          case 'timed': volley(1 - i, i, ev.kind, () => { play(i, 'ohno'); tilt(i); FX.shake(panes[i], 10, 420); }); break;
          case 'blocked': if (i === 0 || i === 1) audio.fx.block(); break;
          case 'gc': flash(i, 'gc', 700); audio.fx.gc(); { const b = meters[i].getBoundingClientRect(); FX.ring(b.left + b.width / 2, b.top + b.height / 2, '#7CFFD4', 140, .6); FX.float(b.left + b.width / 2, b.top + b.height * .4, 'COOL', 'cool'); } break;
          case 'crash': audio.fx.crash(); { const el = anchor(i), b = el.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
            FX.ring(x, y, '#FF655B', 320, .8); FX.ring(x, y, '#fff', 200, .5); FX.spark(x, y, '#FF655B', 40, 520); FX.spark(x, y, '#FFD36B', 24, 380); FX.shake($('#arena'), 18, 600); } break;
          case 'go': audio.fx.go(); $('#count').hidden = true; dirty = new Set([0, 1]); break;
          case 'over': roundOver(ev.result); break;
        }
      }
      dirty.forEach((k) => G.m.sides[k] && renderPane(k));
      renderTimer();
    }
    /* The special: a super flash freezes the round for a beat, the pose slams in from the attacker's side with speed
       lines and the move's name, then a heavy mixed volley lands with a big number (js/adapters/fx.js draws it). */
    const SUPER_VOLLEY = [['stream', 18], ['fan', 12], ['spiral', 14], ['wave', 12]];
    function superMove(i, ev) {
      const to = 1 - i, phone = !seen(panes[to]) || !seen(panes[i]);
      const left = phone ? i === 0 : (panes[i].getBoundingClientRect().left < panes[to].getBoundingClientRect().left);
      const c = G.cfg[i], ac = art.accent ? art.accent(c.char, c.alt) : accent(i); // the colour alt's accent outlines the pose
      if (!reduced()) G.freeze = performance.now() + 250;
      if (audio.fx.special) audio.fx.special(); else if (audio.fx.combo) audio.fx.combo(6);
      FX.special({ from: left ? 'left' : 'right', name: ev.name, accent: ac, pose: G.pose[i],
        flip: left === (CHARS[c.char].facing === 'left'), who: CHARS[c.char].name });
      const b = meters[i].getBoundingClientRect(); FX.float(b.left + b.width / 2, b.top + b.height * .5, '−' + ev.clear, 'cool');
      const land = () => {
        if (!G) return;
        struck(to, ev.amount, 'special'); FX.shake($('#arena'), 22, 700);
        const t = (seen(panes[to]) ? panes[to] : meters[to]).getBoundingClientRect();
        FX.float(t.left + t.width / 2, t.top + t.height * .42, '+' + Math.round(ev.amount), 'superdmg');
        FX.ring(t.left + t.width / 2, t.top + t.height / 2, ac, 300, .7);
      };
      if (reduced()) { setTimeout(land, 300); return; }
      setTimeout(() => {
        if (!G) return;
        let first = true;
        SUPER_VOLLEY.forEach(([pat, n], k) => setTimeout(() => {
          if (!G) return;
          if (audio.fx.shot) audio.fx.shot();
          FX.volley(anchor(i), seen(panes[to]) ? panes[to] : meters[to], pat, k % 2 ? '#fff' : ac, n, () => { if (first) { first = false; land(); } });
        }, k * 90));
      }, 620);
    }
    function hitCount(i) {
      const p = panes[i]; let el = $('.hits', p);
      if (!el) { el = document.createElement('div'); el.className = 'hits'; p.append(el); }
      const n = G.hits[i]; el.classList.toggle('on', n >= 10);
      if (n >= 10) { el.innerHTML = `<b>${n}</b> HITS`; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
    }
    function flashCaret(i) { const c = $('.code .cur', panes[i]); if (c) { c.classList.add('err'); setTimeout(() => c.classList.remove('err'), 160); } }

    /* ---------- loop ---------- */
    let lastCount = -1, running = false;
    function loop(now) {
      if (!G || dom.screen !== 'game') { running = false; return; }
      if (!G.m) { requestAnimationFrame(loop); return; } // a dialogue before the match
      const dt = Math.min(100, now - G.last); G.last = now;
      if (!G.paused && !G.over && now >= G.freeze) { // a special's super flash holds the round still for a beat
        E.tick(G.m, dt);
        if (G.m.state === 'countdown') {
          const n = Math.ceil((E.RULES.countdownMs - G.m.t) / 1000);
          if (n !== lastCount) { lastCount = n; countdown(n); }
        } else lastCount = -1;
        drain();
        audio.tension = Math.max(0, (G.m.sides[0].load - 50) / 50);
      }
      { // the music speeds up a little in the last 20 seconds or when either machine is past 80% load
        const m = G.m, hot = !G.over && m.state !== 'countdown' && ((m.left != null && m.left <= 20000) || Math.max(...m.sides.map((x) => x.load)) >= 80);
        audio.speed = hot ? 1.08 : 1;
      }
      animate(dt);
      if (!G.over) { renderMeters(); renderTimer(); renderBadges(); if (G.m.assign && (now | 0) % 4 < 2) renderBrief(); }
      requestAnimationFrame(loop);
    }
    function countdown(n) {
      const c = $('#count'); c.hidden = false;
      const fx = G.m.sides.map((s, i) => `<p style="color:${i ? 'var(--amber)' : 'var(--teal)'}">${esc(CHARS[G.cfg[i].char].name)} opens with ${esc(E.EFFECTS[s.next.effect].name)}</p>`).join('');
      c.innerHTML = `<b>${n}</b>${fx}`;
      audio.fx.beep();
    }

    /* ---------- input ---------- */
    const kb = $('#kb');
    let repeatFlag = false, prevVal = '';
    function focusKb() { if (dom.screen === 'game' && !modalOpen()) { kb.focus({ preventScroll: true }); } }
    function fireSuper() { if (!G || G.paused || G.over || modalOpen()) return; audio.init(); if (E.special(G.m, 0)) drain(); }
    function press(k) { if (!G || G.paused || G.over || modalOpen()) return; audio.init(); E.key(G.m, 0, k, repeatFlag); drain(); }
    kb.addEventListener('keydown', (e) => {
      repeatFlag = e.repeat;
      // stopPropagation: the same key must not reach dom.js's menu keys, which would see the new pause menu and close it
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); togglePause(); return; }
      if (G && G.over && e.key === 'Enter') { e.preventDefault(); if (!e.repeat) continueAfter(); return; }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (!e.repeat) fireSuper(); return; }
      if (e.key === 'Tab') { e.preventDefault(); press('Tab'); return; }
      if (e.key === 'Enter') { e.preventDefault(); if (!e.repeat || true) press('Enter'); return; }
      if (e.key === 'Backspace') { e.preventDefault(); return; } // the caret never moves back
    });
    kb.addEventListener('keyup', () => { repeatFlag = false; });
    // a key pressed while the typing box does not have focus (just after a match starts, after a click elsewhere):
    // Escape still pauses, and anything else moves focus back so the key lands in the box
    document.addEventListener('keydown', (e) => {
      if (dom.screen !== 'game' || modalOpen() || e.target === kb || e.target.closest?.('#dbg')) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); togglePause(); return; }
      focusKb();
    }, true); // capture: runs before dom.js's menu keys, so the Escape that closes the pause menu cannot pause again
    // characters arrive through input events so every layout, Shift, AltGr and dead keys work, soft keyboards included
    kb.addEventListener('input', () => {
      const v = kb.value;
      if (v.startsWith(prevVal)) for (const ch of v.slice(prevVal.length)) press(ch === '\n' ? 'Enter' : ch === '\t' ? 'Tab' : ch);
      prevVal = v;
      if (!kb.composing) { kb.value = ''; prevVal = ''; }
    });
    kb.addEventListener('compositionstart', () => (kb.composing = true));
    kb.addEventListener('compositionend', () => { kb.composing = false; setTimeout(() => { kb.value = ''; prevVal = ''; }, 0); });
    kb.addEventListener('blur', () => setTimeout(() => { if (dom.screen === 'game' && !modalOpen() && G && !G.paused && !coarse && !document.activeElement?.closest('#dbg')) focusKb(); }, 0)); // #dbg: the debug menu (js/ui/debug.js)
    $('#arena').addEventListener('pointerdown', () => setTimeout(focusKb, 0));
    $('#s-game').addEventListener('click', (e) => { if (G && G.over && !e.target.closest('.btn')) continueAfter(); else focusKb(); });
    $('#g-super').addEventListener('pointerdown', (e) => e.preventDefault()); // keep the soft keyboard up
    $('#g-super').onclick = (e) => { e.stopPropagation(); fireSuper(); focusKb(); };
    $('#g-pause').onclick = (e) => { e.stopPropagation(); togglePause(); };
    document.addEventListener('visibilitychange', () => { if (document.hidden && G && dom.screen === 'game' && !G.over && !G.paused) togglePause(); });

    function togglePause() {
      if (!G || G.over) return;
      if (G.paused) { G.paused = false; closeModal(); G.last = performance.now(); focusKb(); return; }
      G.paused = true;
      const m = modal(`<h2>Paused</h2><div class="row"><button class="btn" id="p-res" data-close>Resume</button><button class="btn" id="p-retry">Restart</button><button class="btn warm" id="p-quit">Quit</button></div>`);
      $('#p-res', m).onclick = togglePause;
      $('#p-retry', m).onclick = () => { closeModal(); G.wins = [0, 0]; G.round = 1; beginRound(); };
      $('#p-quit', m).onclick = () => { closeModal(); quit(); };
    }
    function quit() { const k = G && G.kind; G = null; audio.music('menu'); kb.blur(); app.open(k === 'level' ? 'campaign' : k === 'versus' ? 'versus' : 'title'); }

    /* ---------- round and match end ---------- */
    function logMatch(result) {
      storage.appendLog({ at: new Date().toISOString(), mode: G.m.mode, layout: S.layout, pressure: S.pressure, mistakes: S.mistakes, chapter: G.chapter, level: G.level, result,
        sides: G.m.sides.map((s, i) => ({ char: G.cfg[i].char, langs: G.cfg[i].langs, ai: !!G.cfg[i].ai, peak: Math.round(s.stats.peak), errors: s.stats.errors, functions: s.stats.functions, clean: s.stats.clean, sent: s.stats.sent, blocked: s.stats.blocked, times: s.stats.times })) });
    }
    function statLine(s) {
      const secs = G.m.t / 1000, kps = secs ? (s.stats.keys / secs).toFixed(1) : '0';
      return `${s.stats.functions} functions · ${s.stats.errors} errors · peak ${Math.round(s.stats.peak)}% · ${kps} keys/s`;
    }

    function roundOver(r) {
      G.over = true; G.result = r; G.overAt = performance.now(); logMatch(r);
      renderMeters(); renderBadges(); renderTimer();
      panes.forEach((p) => p.classList.remove('jitter'));
      const m = G.m;
      if (m.mode === 'assignment') {
        const win = r.winner === 0;
        if (r.reason === 'deadline') { G.stamp = true; }
        renderBrief();
        play(0, win ? 'vkb' : 'dkb', true);
        showResult(0, win, win ? 'Assignment done' : r.reason === 'deadline' ? 'Deadline missed' : `${CHARS[G.cfg[0].char].name} crashed`);
        if (win) { audio.fx.win(); const ch = CHAPTERS[G.chapter]; P.done[ch.id] = Math.max(doneOf(ch), G.level); saveP(); }
        return;
      }
      if (r.winner != null) G.wins[r.winner]++;
      const matchDone = G.wins[0] >= 2 || G.wins[1] >= 2;
      [0, 1].forEach((i) => {
        const won = r.winner === i;
        play(i, won ? 'vkb' : r.winner == null || !won ? 'dkb' : 'vkb', true);
        showResult(i, won, won ? `${CHARS[G.cfg[i].char].name} wins` : null);
      });
      roundBanners(r, matchDone);
      $('#g-mode').textContent = (r.reason === 'time' ? (r.winner == null ? 'TIME · DRAW' : 'TIME') : r.winner == null ? 'DOUBLE CRASH · DRAW' : 'ROUND OVER') + ` · ${G.wins[0]}–${G.wins[1]}`;
      if (matchDone && G.kind === 'level' && G.wins[0] >= 2) {
        G.before = app.unlocks(); // beating the last boss unlocks HALCYON: continueAfter shows the card once
        const ch = CHAPTERS[G.chapter]; P.done[ch.id] = 10; P.unlocked = Math.max(P.unlocked, Math.min(7, G.chapter + 2)); if (G.chapter === 6) P.unlocked = 8; saveP();
      }
      $('#g-foot').innerHTML = `<span><kbd>ENTER</kbd> ${matchDone ? 'FINISH' : 'NEXT ROUND'}</span>`;
    }

    /* The round-end banners (js/adapters/fx.js): SYSTEM FAILURE on a crashed side, TIME UP across the arena, then WINNER
       with the fanfare over the winner's pane (on a phone, the one pane), or DRAW, or at the end of the match the big
       MATCH banner with the match fanfare. The human losing hears the lose sting instead. */
    function roundBanners(r, matchDone) {
      const w = r.winner, host = (i) => (seen(panes[i]) ? panes[i] : panes[0]), tick = () => audio.fx.type();
      const ac = (i) => { const c = G.cfg[i]; return art.accent ? art.accent(c.char, c.alt) : accent(i); }, name = (i) => CHARS[G.cfg[i].char].name;
      let at = 0;
      if (r.reason === 'time') { FX.banner($('#arena'), { kind: 'time', text: 'TIME UP', accent: '#FFD36B', tick, start: () => audio.fx.timeup() }); at = 1000; }
      else if (w != null && seen(panes[1 - w])) { FX.banner(panes[1 - w], { kind: 'fail', text: 'SYSTEM FAILURE', tick }); at = host(w) === panes[1 - w] || matchDone ? 1100 : 250; }
      if (w === 1) audio.fx.lose();
      const sound = (k) => () => { if (w === 0) audio.fx[k](); };
      if (w == null) FX.banner($('#arena'), { kind: 'draw', text: 'DRAW', accent: '#cbd6d3', tick, at });
      else if (matchDone) FX.banner($('#arena'), { kind: 'match', kicker: 'MATCH', text: `${name(w)} WINS`, sub: `${G.wins[w]}–${G.wins[1 - w]}`, accent: ac(w), tick, at, start: sound('match-fanfare') });
      else FX.banner(host(w), { kind: 'win', text: 'WINNER', name: name(w), accent: ac(w), tick, at, start: sound('fanfare'),
        sub: !(G.m.hurt || [])[w] ? 'PERFECT' : r.reason === 'time' ? 'TIME' : `ROUND ${G.round}` });
    }

    // On phones only your pane shows, so it carries the defeated machine's crash card (yours or the rival's).
    function showResult(i, won, title) {
      const p = panes[i], res = $('.result', p), s = G.m.sides[i], c = G.cfg[i];
      const phone = matchMedia('(max-width: 860px)').matches;
      p.classList.toggle('won', won); p.classList.toggle('lost', !won);
      let html = '';
      const crashOf = (k) => `<img class="crash" src="${art.url(G.cfg[k].char, 'crash')}" alt="${esc(CHARS[G.cfg[k].char].crash)}">`;
      if (G.m.mode === 'assignment') {
        html = `<h2>${esc(title)}</h2>${won ? '' : s.crashed ? crashOf(0) : ''}<div class="stats">${esc(statLine(s))}</div>`;
      } else if (G.m.result.reason === 'time') { // nobody crashed: the clock decided it on load
        const tag = `<div class="timeup">TIME</div>`;
        html = `${tag}<h2>${won ? esc(title) : G.m.result.winner == null ? 'Draw' : 'Higher load'}</h2><div class="stats">${esc(statLine(s))}</div>`;
      } else if (won) {
        html = `<h2>${esc(title)}</h2>${phone && i === 0 ? crashOf(1) : ''}<div class="stats">${esc(statLine(s))}</div>`;
      } else if (G.m.result.winner == null) {
        html = `${crashOf(i)}<h2>Draw</h2>`;
      } else html = `${crashOf(i)}<div class="stats">${esc(statLine(s))}</div>`;
      html += i === 0 || !phone ? `<div class="hint">${coarse ? 'TAP' : 'ENTER'} · CONTINUE</div>` : '';
      void c;
      res.innerHTML = html; res.hidden = false;
    }

    function continueAfter() {
      if (!G || !G.over || modalOpen() || performance.now() - G.overAt < 400) return; // the key that ended the round cannot skip it
      FX.clearBanners();
      const m = G.m, r = G.result;
      if (m.mode === 'assignment') {
        const win = r.winner === 0, ch = CHAPTERS[G.chapter], n = G.level;
        const md = modal(`<h2>${win ? 'Assignment complete' : 'Try again'}</h2><p>${esc(statLine(m.sides[0]))}</p><div class="row">${win ? `<button class="btn warm" id="r-next">${n === 9 ? 'Boss duel' : 'Next level'}</button>` : ''}<button class="btn" id="r-retry">Retry</button><button class="btn" id="r-menu" data-close>Campaign</button></div>`, win ? 'var(--teal)' : 'var(--amber)');
        if (win) $('#r-next', md).onclick = () => { closeModal(); startLevel(G.chapter, n + 1); };
        $('#r-retry', md).onclick = () => { closeModal(); startLevel(G.chapter, n); };
        $('#r-menu', md).onclick = () => { closeModal(); app.campaign.select(G.chapter); quit(); };
        void ch; return;
      }
      if (G.wins[0] < 2 && G.wins[1] < 2) { G.round++; beginRound(); return; }
      const won = G.wins[0] >= 2;
      if (G.kind === 'level' && G.before) { const b = G.before; G.before = null; if (app.celebrate(b, continueAfter)) return; }
      if (G.kind === 'level') {
        const ch = CHAPTERS[G.chapter], last = G.chapter === 6;
        const text = won ? (last ? 'HALCYON is down and the mainframe is yours. You can now play as HALCYON in Versus and the campaign.' : `${CHARS[ch.boss].name} is beaten. ${CHAPTERS[G.chapter + 1].name} is unlocked.`) : `${CHARS[ch.boss].name} wins the duel ${G.wins[1]}–${G.wins[0]}. Retry the same duel whenever you are ready.`;
        const md = modal(`<h2>${won ? 'Chapter complete' : 'Duel lost'}</h2><p>${esc(text)}</p><div class="row">${won && !last ? '<button class="btn warm" id="r-next">Next chapter</button>' : ''}<button class="btn" id="r-retry">${won ? 'Replay duel' : 'Retry duel'}</button><button class="btn" id="r-menu" data-close>Campaign</button></div>`);
        if (won && !last) $('#r-next', md).onclick = () => { closeModal(); app.campaign.select(G.chapter + 1); startLevel(G.chapter + 1, Math.min(10, doneOf(CHAPTERS[G.chapter + 1]) + 1)); };
        $('#r-retry', md).onclick = () => { closeModal(); startLevel(G.chapter, 10); };
        $('#r-menu', md).onclick = () => { closeModal(); app.campaign.select(won && !last ? G.chapter + 1 : G.chapter); quit(); };
        return;
      }
      const md = modal(`<h2>${won ? 'You win the match' : CHARS[G.cfg[1].char].name + ' wins the match'}</h2><p>${G.wins[0]}–${G.wins[1]}. ${esc(statLine(m.sides[0]))}</p><div class="row"><button class="btn warm" id="r-again">Rematch</button><button class="btn" id="r-menu" data-close>Change characters</button><button class="btn" id="r-title">Title</button></div>`);
      $('#r-again', md).onclick = () => { closeModal(); startVersus(); };
      $('#r-menu', md).onclick = () => { closeModal(); quit(); };
      $('#r-title', md).onclick = () => { closeModal(); G = null; audio.music('menu'); show('title'); };
    }

    /* ---------- viewport (soft keyboard) ---------- */
    function vh() {
      const v = window.visualViewport, h = v ? v.height : innerHeight;
      document.documentElement.style.setProperty('--vh', h + 'px');
      if (v) $('#app').style.top = v.offsetTop + 'px';
      fitCode();
      if (G && dom.screen === 'game') G.m.sides.forEach((_, i) => renderPane(i));
    }
    (window.visualViewport || window).addEventListener('resize', vh);
    if (window.visualViewport) visualViewport.addEventListener('scroll', vh);
    addEventListener('resize', vh);

    return { startVersus, startLevel, fitCode, vh, codeHTML, get G() { return G; } }; // codeHTML: Learn mode draws its typing lessons with it
  };
})();
