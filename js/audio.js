/* Panic State sound: effects and an original funk / acid-jazz J-pop soundtrack, all synthesized with WebAudio.
   Three songs: 'menu' (laid-back swing), 'battle' (four-on-the-floor funk) and 'boss' (minor-key drive).
   PanicAudio(settings) returns { init, vol, fx, music(name|false), tension }. */
(function () {
  'use strict';
  const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);

  // Songs. Notes are MIDI numbers before `key` transposes them. Melody events: [step, note, length in 16ths].
  const SONGS = {
    battle: {
      bpm: 126, key: 4, swing: 0,
      // royal road: IVmaj7 V7 iii7 vi7, chorus IVmaj7 V7 vi7 vi7
      verse: [[53, 'maj7'], [55, '7'], [52, 'm7'], [57, 'm7']],
      chorus: [[53, 'maj7'], [55, '7'], [57, 'm7'], [57, 'm9']],
      leadA: [[[2, 76, 2], [4, 79, 1], [6, 81, 2], [9, 79, 1], [10, 76, 2], [14, 74, 2]],
        [[0, 74, 1], [2, 76, 1], [3, 79, 3], [6, 81, 1], [7, 83, 3], [11, 81, 1], [12, 79, 4]],
        [[2, 79, 1], [3, 81, 1], [4, 83, 2], [6, 86, 2], [9, 83, 1], [10, 81, 2], [12, 79, 2], [14, 76, 2]],
        [[0, 79, 3], [3, 76, 1], [4, 74, 2], [6, 72, 2], [8, 76, 6]]],
      leadB: [[[0, 84, 2], [2, 83, 1], [3, 81, 2], [5, 79, 1], [6, 81, 2], [8, 84, 2], [10, 86, 2], [12, 88, 4]],
        [[0, 86, 2], [2, 84, 1], [3, 83, 2], [5, 79, 1], [6, 83, 2], [8, 86, 4], [12, 83, 2], [14, 79, 2]],
        [[0, 81, 2], [2, 83, 1], [3, 84, 3], [6, 83, 1], [7, 81, 1], [8, 79, 2], [10, 76, 2], [12, 79, 2], [14, 81, 2]],
        [[0, 81, 8], [10, 79, 1], [11, 81, 1], [12, 84, 4]]],
      form: ['intro', 'A', 'A', 'B', 'B'],
    },
    boss: {
      bpm: 136, key: 2, swing: 0,
      // minor drive: VImaj7 VII v7 i7
      verse: [[56, 'maj7'], [58, '7'], [55, 'm7'], [60, 'm7']],
      chorus: [[56, 'maj7'], [58, '7'], [60, 'm9'], [60, 'm7']],
      leadA: [[[0, 75, 2], [2, 79, 1], [3, 80, 2], [6, 79, 1], [7, 75, 1], [8, 72, 2], [11, 75, 1], [12, 77, 4]],
        [[0, 77, 1], [1, 79, 1], [2, 82, 3], [6, 80, 1], [7, 79, 1], [8, 77, 2], [10, 74, 2], [12, 70, 4]],
        [[2, 74, 1], [3, 75, 1], [4, 77, 2], [6, 79, 2], [8, 82, 3], [11, 79, 1], [12, 77, 2], [14, 74, 2]],
        [[0, 75, 6], [7, 72, 1], [8, 74, 2], [10, 75, 2], [12, 79, 4]]],
      leadB: [[[0, 84, 3], [3, 82, 1], [4, 80, 2], [6, 79, 2], [8, 80, 2], [10, 82, 2], [12, 84, 4]],
        [[0, 82, 2], [2, 80, 1], [3, 79, 3], [6, 77, 2], [8, 79, 4], [12, 82, 2], [14, 86, 2]],
        [[0, 87, 4], [4, 86, 2], [6, 84, 2], [8, 82, 2], [10, 79, 2], [12, 84, 4]],
        [[0, 84, 8], [8, 79, 2], [10, 82, 2], [12, 84, 4]]],
      form: ['intro', 'A', 'A', 'B', 'B'],
    },
    menu: {
      bpm: 94, key: 5, swing: .18,
      // ii9 V9 Imaj7 vi7
      verse: [[50, 'm9'], [55, '9'], [48, 'maj7'], [57, 'm7']],
      chorus: [[53, 'maj7'], [52, 'm7'], [50, 'm9'], [55, '9']],
      leadA: [[[4, 74, 2], [6, 77, 2], [8, 81, 4], [13, 79, 3]],
        [[0, 77, 2], [2, 76, 2], [4, 74, 6], [12, 72, 2], [14, 74, 2]],
        [[2, 76, 2], [4, 79, 2], [6, 83, 4], [11, 81, 1], [12, 79, 4]],
        [[0, 81, 6], [8, 79, 2], [10, 76, 6]]],
      leadB: [[[0, 81, 3], [4, 84, 2], [6, 81, 2], [8, 79, 6]],
        [[0, 76, 2], [2, 79, 2], [4, 83, 4], [10, 81, 2], [12, 79, 4]],
        [[0, 77, 4], [4, 76, 2], [6, 74, 2], [8, 72, 4], [12, 74, 4]],
        [[0, 76, 8], [10, 74, 2], [12, 79, 4]]],
      form: ['intro', 'A', 'B', 'A', 'B'],
      soft: true,
    },
  };
  const CHORD = { maj7: [0, 4, 7, 11], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], m9: [0, 3, 10, 14], '9': [0, 4, 10, 14] };

  window.PanicAudio = function (S) {
    let ctx, master, comp, sfx, mus, verb, tone, timer = null, song = null, next = 0, step = 0, tension = 0, cur = false;

    function init() {
      if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
      comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3; comp.connect(ctx.destination);
      master = ctx.createGain(); master.connect(comp);
      sfx = ctx.createGain(); sfx.connect(master);
      tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 9000; tone.connect(master);
      mus = ctx.createGain(); mus.connect(tone);
      verb = ctx.createConvolver(); verb.buffer = impulse(2.2); const vg = ctx.createGain(); vg.gain.value = .32; verb.connect(vg); vg.connect(tone);
      vol();
      if (cur) music(cur);
    }
    function impulse(sec) {
      const n = ctx.sampleRate * sec, b = ctx.createBuffer(2, n, ctx.sampleRate);
      for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
      return b;
    }
    function vol() { if (!ctx) return; sfx.gain.value = S.sfx / 100 * .6; mus.gain.value = S.music / 100 * .5; }

    /* ---- voices ---- */
    function env(g, t, a, peak, d, sus, rel, end) {
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a);
      g.gain.exponentialRampToValueAtTime(Math.max(.0001, peak * sus), t + a + d);
      g.gain.setValueAtTime(Math.max(.0001, peak * sus), end); g.gain.exponentialRampToValueAtTime(.0001, end + rel);
    }
    function osc(type, f, t, stop, out) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(out); o.start(t); o.stop(stop); return o; }
    function noiseBuf() { if (noiseBuf.b) return noiseBuf.b; const n = ctx.sampleRate, b = ctx.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return (noiseBuf.b = b); }
    function noise(t, dur, type, freq, q, gain, out) {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noiseBuf(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
    }
    const V = {
      kick(t, g = 1) { const a = ctx.createGain(); a.connect(mus); const o = osc('sine', 150, t, t + .35, a); o.frequency.exponentialRampToValueAtTime(42, t + .12); a.gain.setValueAtTime(.9 * g, t); a.gain.exponentialRampToValueAtTime(.0001, t + .32); },
      clap(t, g = 1) { for (let i = 0; i < 3; i++) noise(t + i * .011, i === 2 ? .16 : .02, 'bandpass', 1300, 1.2, .5 * g, mus); noise(t, .2, 'bandpass', 1600, .8, .12 * g, verb); },
      rim(t, g = 1) { noise(t, .04, 'bandpass', 2400, 4, .35 * g, mus); },
      hat(t, open, g = 1) { noise(t, open ? .22 : .035, 'highpass', 7500, .7, (open ? .16 : .12) * g, mus); },
      bass(t, n, len, soft) { // finger/slap bass: saw through a plucked lowpass
        const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.Q.value = soft ? 2 : 7;
        f.frequency.setValueAtTime(soft ? 900 : 2600, t); f.frequency.exponentialRampToValueAtTime(soft ? 260 : 320, t + .12);
        f.connect(g); g.connect(mus); env(g, t, .004, soft ? .32 : .36, .1, .55, .05, t + len);
        osc('sawtooth', hz(n), t, t + len + .1, f); osc('sine', hz(n - 12), t, t + len + .1, g);
      },
      rhodes(t, notes, len, g = .09) { // electric piano: sine carrier, decaying FM bell, gentle tremolo
        const out = ctx.createGain(); out.connect(mus); const send = ctx.createGain(); send.gain.value = .5; out.connect(send); send.connect(verb);
        env(out, t, .006, g, .5, .45, .25, t + len);
        for (const n of notes) {
          const c = osc('sine', hz(n), t, t + len + .4, out), m = ctx.createOscillator(), mg = ctx.createGain();
          m.frequency.value = hz(n) * 1; mg.gain.setValueAtTime(hz(n) * 1.6, t); mg.gain.exponentialRampToValueAtTime(hz(n) * .05, t + .35);
          m.connect(mg); mg.connect(c.frequency); m.start(t); m.stop(t + len + .4);
        }
      },
      strings(t, notes, len, g = .035) {
        const f = ctx.createBiquadFilter(), out = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 2600; f.connect(out); out.connect(mus); out.connect(verb);
        env(out, t, .35, g, .2, .9, .5, t + len);
        for (const n of notes) for (const d of [-7, 7]) { const o = osc('sawtooth', hz(n), t, t + len + .6, f); o.detune.value = d; }
      },
      lead(t, n, len, soft) { // bright square lead with delayed vibrato, plus a sine an octave up for shine
        const f = ctx.createBiquadFilter(), out = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = soft ? 2200 : 4200; f.Q.value = 1;
        f.connect(out); out.connect(mus); const send = ctx.createGain(); send.gain.value = .6; out.connect(send); send.connect(verb);
        env(out, t, .012, soft ? .07 : .075, .1, .7, .12, t + len);
        const o = osc(soft ? 'triangle' : 'square', hz(n), t, t + len + .2, f), o2 = osc('sine', hz(n + 12), t, t + len + .2, f);
        const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5.5; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(len > .3 ? 9 : 0, t + Math.min(len, .35));
        lfo.connect(lg); lg.connect(o.detune); lg.connect(o2.detune); lfo.start(t); lfo.stop(t + len + .2);
      },
    };

    /* ---- sequencer: 16th steps scheduled ahead of time ---- */
    const BARS = { intro: 4, A: 4, B: 4 };
    function where(s, st) { // section, bar within section, step within bar
      const total = s.form.reduce((n, k) => n + BARS[k], 0);
      let bar = Math.floor(st / 16) % total, i = 0;
      while (bar >= BARS[s.form[i]]) { bar -= BARS[s.form[i]]; i++; }
      return { sec: s.form[i], bar, b: st % 16, first: Math.floor(st / 16) < total };
    }
    function schedule(s, st, t) {
      const { sec, bar, b } = where(s, st), k = s.key, soft = !!s.soft;
      const prog = sec === 'B' ? s.chorus : s.verse, [root, q] = prog[bar];
      const chord = CHORD[q].map((x) => root + k + 12 + x), stepDur = 60 / s.bpm / 4;
      const len = (n) => n * stepDur;
      // drums
      if (soft) {
        if (b % 8 === 0 && sec !== 'intro') V.kick(t, .55);
        if (b === 4 || b === 12) V.rim(t, .8);
        if (b % 2 === 0) V.hat(t, false, .6 + (b % 4 === 2 ? .3 : 0));
      } else {
        if (b % 4 === 0) V.kick(t);
        if (b === 4 || b === 12) V.clap(t);
        if (b % 4 === 2) V.hat(t, true);
        else if (b % 2 === 0 || tension > .55) V.hat(t, false, b % 2 ? .5 : .8);
        if (sec === 'B' && bar === 3 && b >= 12) V.clap(t, .55); // fill into the loop
      }
      // bass
      const r = root + k - 12;
      if (soft) {
        const walk = [0, 7, 10, 12]; if (b % 4 === 0) V.bass(t, r + walk[b / 4], len(3.6), true);
      } else {
        const BP = { 0: [0, 2], 3: [12, 1], 4: [0, 1], 6: [12, 1], 7: [7, 1], 8: [0, 2], 10: [12, 1], 11: [10, 1], 12: [0, 1], 14: [12, 1], 15: [7, 1] };
        if (BP[b] && !(sec === 'intro' && bar < 2 && b % 4)) V.bass(t, r + BP[b][0], len(BP[b][1]) * .9);
      }
      // electric piano comping (syncopated stabs, laid back for the menu)
      const COMP = soft ? { 0: 6, 10: 4 } : { 0: 2, 3: 2, 6: 1, 10: 2, 14: 2 };
      if (COMP[b] && !(sec === 'intro' && bar === 0 && !soft)) V.rhodes(t, chord, len(COMP[b]), soft ? .075 : .07);
      // strings on the chorus, and when the pressure is high
      if (b === 0 && (sec === 'B' || tension > .6)) V.strings(t, chord.map((n) => n + 12), len(16) * .95, sec === 'B' ? .03 : .02);
      // lead melody
      const phrase = sec === 'A' ? s.leadA : sec === 'B' ? s.leadB : null;
      if (phrase) for (const [at, n, l] of phrase[bar]) if (at === b) V.lead(t, n + k, len(l) * .92, soft);
    }
    function music(name) {
      cur = name;
      init(); if (!ctx) return;
      if (song === SONGS[name] && timer) return;
      clearInterval(timer); timer = null; song = null;
      if (!name || !SONGS[name]) return;
      song = SONGS[name]; step = 0; next = ctx.currentTime + .08;
      timer = setInterval(() => {
        if (ctx.state !== 'running') return;
        const stepDur = 60 / song.bpm / 4;
        if (next < ctx.currentTime - .1) next = ctx.currentTime + .05; // after a suspend, do not replay the missed steps
        tone.frequency.setTargetAtTime(song.soft ? 6000 : 4500 + tension * 7000, ctx.currentTime, .3);
        while (next < ctx.currentTime + .15) {
          const swing = step % 2 ? song.swing * stepDur : 0;
          schedule(song, step, next + swing);
          next += stepDur; step++;
        }
      }, 25);
    }

    /* ---- effects ---- */
    function blip(f, d, type = 'sine', g = .2, when = 0, slide) {
      if (!ctx) return;
      const t = ctx.currentTime + when, o = ctx.createOscillator(), a = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
      a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.connect(a); a.connect(sfx); o.start(t); o.stop(t + d + .02);
    }
    const hiss = (d, g, hp) => ctx && noise(ctx.currentTime, d, 'highpass', hp, .7, g, sfx);
    const FX = {
      key: () => hiss(.025, .12, 3500), err: () => blip(110, .12, 'square', .12),
      done: () => { blip(660, .12, 'triangle', .18); blip(990, .18, 'triangle', .16, .08); },
      send: () => blip(900, .3, 'sawtooth', .08, 0, 120), hit: () => { blip(90, .25, 'sine', .35); hiss(.08, .1, 600); },
      gc: () => blip(300, .3, 'sine', .14, 0, 900), block: () => blip(200, .1, 'square', .08),
      crash: () => { hiss(.8, .3, 200); blip(400, .9, 'sawtooth', .12, 0, 40); },
      beep: () => blip(660, .12, 'square', .1), go: () => blip(1320, .2, 'square', .1),
      win: () => [72, 76, 79, 84, 88].forEach((n, i) => blip(hz(n + 4), .3, 'triangle', .15, i * .09)),
      ui: () => blip(1200, .03, 'square', .04),
    };
    const fx = new Proxy(FX, { get: (o, k) => () => { if (ctx && ctx.state === 'suspended') ctx.resume(); (o[k] || (() => {}))(); } });

    return { init, vol, fx, music, set tension(v) { tension = v; }, get ctx() { return ctx; } };
  };
})();
