/* Panic State sound: chiptune effects and an original dark synthwave / chiptune soundtrack, all synthesized with WebAudio.
   The voices are the ones an old console has, so 12.5% and 25% pulse waves, a triangle and a noise channel, with a low
   detuned saw pad underneath and a little bit-crush grit on the chip voices.
   There are three songs: 'menu' is slow and moody in E phrygian, 'battle' is a driving arcade loop in B flat minor and
   'boss' is heavier and faster in D harmonic minor, with diminished chords.
   PS.adapters.audio(settings) returns { init, vol, fx, music(name|false), tension, ctx }. Each sound effect is a call
   such as fx.hit() or fx.combo(n). Setting `tension` (0 to 1, the player's load) opens the filter, adds 16th hats, doubles the arpeggio an octave up and brings in the pad.
   Recorded files can replace any song or effect: assets/audio/audio.json maps names to files (docs/AUDIO.md), and a name
   with a file plays the file, otherwise the synth. `names` lists every song and effect name the manifest may use. */
(function () {
  'use strict';
  const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);

  // Songs. Chords are [bass-register root, quality]; `key` transposes everything. Melody events: [step, note, length in 16ths].
  // Patterns are 16 characters, one per 16th: drums 'x' hit, 'o' open hat; bass 'r' root, 'o' octave, 'f' fifth;
  // arp digits pick a chord tone counted upward across octaves. A '.' is a rest.
  const SONGS = {
    menu: {
      bpm: 104, key: 0, cut: 2600, duty: 'p25', arpDuty: 'p12', arpUp: 24, arpG: .045, pad: true, soft: true,
      A: [[40, 'm'], [41, 'maj7'], [38, 'm7'], [40, 'm']], // Em Fmaj7 Dm7 Em, E phrygian
      B: [[36, 'maj7'], [41, 'maj7'], [45, 'm7'], [35, 'dim']], // Cmaj7 Fmaj7 Am7 Bdim
      kick: 'x.........x.....', snare: '........x.......', hat: '..x...x...x...x.',
      bass: 'r.......o.....f.', arp: '0.1.2.3.4.3.2.1.',
      leadA: [[[0, 71, 6], [6, 72, 2], [8, 71, 4], [12, 67, 4]],
        [[0, 69, 6], [6, 65, 2], [8, 64, 8]],
        [[0, 74, 4], [4, 72, 2], [6, 69, 2], [8, 65, 4], [12, 69, 4]],
        [[0, 71, 12], [12, 64, 2], [14, 65, 2]]],
      leadB: [[[0, 76, 4], [4, 74, 2], [6, 72, 2], [8, 71, 6], [14, 72, 2]],
        [[0, 77, 6], [6, 76, 2], [8, 72, 4], [12, 69, 4]],
        [[0, 72, 3], [3, 71, 3], [6, 69, 2], [8, 76, 6], [14, 74, 2]],
        [[0, 74, 6], [6, 71, 2], [8, 65, 6], [14, 64, 2]]],
      form: ['intro', 'A', 'B', 'A', 'B'],
    },
    battle: {
      bpm: 156, key: 1, cut: 3800, duty: 'p25', arpDuty: 'p12', arpUp: 24, arpG: .04, fill: true,
      A: [[45, 'm'], [41, 'M'], [43, 'M'], [40, 'm']], // i VI VII v
      B: [[41, 'M'], [43, 'M'], [45, 'm'], [40, 'M']], // VI VII i V (harmonic minor turnaround)
      kick: 'x.....x.x.x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.',
      bass: 'r.o.r.o.r.o.r.ro', arp: '0132013201320132',
      leadA: [[[0, 76, 2], [2, 76, 1], [3, 81, 2], [5, 79, 1], [6, 76, 2], [8, 72, 2], [10, 74, 2], [12, 76, 4]],
        [[0, 77, 2], [2, 77, 1], [3, 81, 2], [5, 79, 1], [6, 77, 2], [8, 76, 2], [10, 72, 2], [12, 69, 4]],
        [[0, 74, 2], [2, 74, 1], [3, 79, 2], [5, 77, 1], [6, 74, 2], [8, 71, 2], [10, 74, 2], [12, 79, 4]],
        [[0, 76, 3], [3, 79, 3], [6, 83, 4], [10, 81, 2], [12, 79, 2], [14, 76, 2]]],
      leadB: [[[0, 84, 3], [3, 81, 3], [6, 77, 2], [8, 81, 2], [10, 84, 2], [12, 86, 4]],
        [[0, 86, 3], [3, 83, 3], [6, 79, 2], [8, 83, 2], [10, 86, 2], [12, 86, 2], [14, 84, 2]],
        [[0, 88, 4], [4, 84, 2], [6, 81, 2], [8, 84, 2], [10, 88, 2], [12, 84, 4]],
        [[0, 83, 2], [2, 80, 2], [4, 76, 2], [6, 80, 2], [8, 83, 4], [12, 80, 2], [14, 83, 2]]],
      form: ['intro', 'A', 'A', 'B', 'B'],
    },
    boss: {
      bpm: 170, key: -2, cut: 4200, duty: 'p12', arpDuty: 'p25', arpUp: 24, arpG: .035, fill: true, pad: true,
      A: [[40, 'm'], [39, 'dim7'], [36, 'M'], [35, '7']], // i vii°7 VI V7, harmonic minor
      B: [[45, 'm'], [42, 'dim7'], [43, 'aug'], [35, '7']], // iv ii°7 III+ V7
      kick: 'x.x...x.x.x...x.', snare: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx',
      bass: 'rrorrorrorrororo', arp: '0123432101234321',
      leadA: [[[0, 76, 1], [1, 76, 1], [2, 83, 2], [4, 76, 1], [5, 76, 1], [6, 84, 2], [8, 83, 2], [10, 79, 2], [12, 78, 2], [14, 79, 2]],
        [[0, 75, 2], [2, 78, 2], [4, 81, 2], [6, 84, 2], [8, 87, 4], [12, 84, 2], [14, 81, 2]],
        [[0, 79, 3], [3, 76, 3], [6, 72, 2], [8, 76, 2], [10, 79, 2], [12, 84, 4]],
        [[0, 83, 4], [4, 75, 2], [6, 78, 2], [8, 81, 2], [10, 78, 2], [12, 75, 2], [14, 71, 2]]],
      leadB: [[[0, 88, 2], [2, 84, 2], [4, 81, 2], [6, 84, 2], [8, 88, 2], [10, 84, 2], [12, 83, 2], [14, 81, 2]],
        [[0, 87, 3], [3, 84, 3], [6, 81, 2], [8, 78, 2], [10, 75, 2], [12, 78, 4]],
        [[0, 79, 2], [2, 83, 2], [4, 87, 2], [6, 91, 4], [10, 87, 2], [12, 83, 4]],
        [[0, 87, 6], [6, 83, 2], [8, 78, 2], [10, 75, 2], [12, 71, 4]]],
      form: ['intro', 'A', 'A', 'B', 'B'],
    },
  };
  const CHORD = { m: [0, 3, 7], M: [0, 4, 7], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], dim: [0, 3, 6], dim7: [0, 3, 6, 9], aug: [0, 4, 8], '7': [0, 4, 7, 10] };
  const BASS = { r: 0, o: 12, f: 7 };

  (window.PS = window.PS || {}).adapters = window.PS.adapters || {};
  window.PS.adapters.audio = function (S) {
    let ctx, master, comp, sfx, bus, mus, verb, echo, tone, PW, timer = null, song = null, next = 0, step = 0, tension = 0, cur = false;
    let musFile, track = null; // recorded music: its own gain (tension's filter is for the synth only) and the playing source

    /* ---- recorded files from assets/audio/audio.json; an absent or broken manifest means synth only ---- */
    const FILES = { music: {}, sfx: {} }, bufs = {}, ready = {};
    const manifest = typeof document === 'undefined' ? Promise.resolve() : fetch('assets/audio/audio.json').then((r) => (r.ok ? r.json() : {})).then((m) => {
      for (const kind of ['music', 'sfx']) for (const [name, e] of Object.entries((m && m[kind]) || {})) {
        const entry = typeof e === 'string' ? { file: e } : e;
        if (names[kind].includes(name) && entry && typeof entry.file === 'string') FILES[kind][name] = entry;
      }
    }).catch(() => {});
    // Decodes a file once; resolves to null if it cannot be fetched or decoded, so the synth takes over.
    const load = (entry) => (bufs[entry.file] = bufs[entry.file] || fetch('assets/audio/' + entry.file)
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then((b) => ctx.decodeAudioData(b)).then((b) => (ready[entry.file] = b)).catch(() => null));

    function init() {
      if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
      PW = { p12: pulse(.125), p25: pulse(.25) };
      comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3; comp.connect(ctx.destination);
      master = ctx.createGain(); master.connect(comp);
      sfx = ctx.createGain(); sfx.connect(master);
      tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.Q.value = 1.5; tone.frequency.value = 4000; tone.connect(master);
      mus = ctx.createGain(); mus.connect(tone);
      // chip voices go through `bus` and a soft clip quantized to 6 bits; the pad, echo and reverb skip it
      const crush = ctx.createWaveShaper(), c = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) c[i] = Math.round(Math.tanh(1.3 * (i / 511.5 - 1)) * 32) / 32;
      crush.curve = c; bus = ctx.createGain(); bus.connect(crush); crush.connect(mus);
      verb = ctx.createConvolver(); verb.buffer = impulse(1.6); const vg = ctx.createGain(); vg.gain.value = .2; verb.connect(vg); vg.connect(mus);
      echo = ctx.createDelay(1); const fb = ctx.createGain(), lp = ctx.createBiquadFilter(), eg = ctx.createGain();
      fb.gain.value = .38; lp.type = 'lowpass'; lp.frequency.value = 2000; eg.gain.value = .4;
      echo.connect(lp); lp.connect(fb); fb.connect(echo); lp.connect(eg); eg.connect(mus);
      musFile = ctx.createGain(); musFile.connect(master);
      vol();
      if (cur) music(cur);
      manifest.then(() => Object.values(FILES.sfx).forEach(load)); // decode the effects early so the first one is not late
    }
    function pulse(d) { // band-limited pulse with duty d, from its Fourier series
      const N = 48, re = new Float32Array(N), im = new Float32Array(N);
      for (let n = 1; n < N; n++) { re[n] = Math.sin(2 * Math.PI * n * d) / (n * Math.PI); im[n] = (1 - Math.cos(2 * Math.PI * n * d)) / (n * Math.PI); }
      return ctx.createPeriodicWave(re, im);
    }
    function impulse(sec) {
      const n = ctx.sampleRate * sec, b = ctx.createBuffer(2, n, ctx.sampleRate);
      for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 4); }
      return b;
    }
    function vol() { if (!ctx) return; sfx.gain.value = S.sfx / 100 * .6; mus.gain.value = musFile.gain.value = S.music / 100 * .5; }

    /* ---- voices ---- */
    function env(g, t, a, peak, d, sus, rel, end) {
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a);
      g.gain.exponentialRampToValueAtTime(Math.max(.0001, peak * sus), t + a + d);
      g.gain.setValueAtTime(Math.max(.0001, peak * sus), Math.max(end, t + a + d)); g.gain.exponentialRampToValueAtTime(.0001, Math.max(end, t + a + d) + rel);
    }
    function osc(type, f, t, stop, out) {
      const o = ctx.createOscillator(); if (PW[type]) o.setPeriodicWave(PW[type]); else o.type = type;
      o.frequency.setValueAtTime(f, t); o.connect(out); o.start(t); o.stop(stop); return o;
    }
    function gain(out, send, amt) { const g = ctx.createGain(); g.connect(out); if (send) { const s = ctx.createGain(); s.gain.value = amt; g.connect(s); s.connect(send); } return g; }
    function noiseBuf() { if (noiseBuf.b) return noiseBuf.b; const n = ctx.sampleRate, b = ctx.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return (noiseBuf.b = b); }
    function noise(t, dur, type, freq, q, g, out, gated) {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), a = ctx.createGain();
      s.buffer = noiseBuf(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      a.gain.setValueAtTime(g, t);
      if (gated) { a.gain.setValueAtTime(g * .7, t + dur * .6); a.gain.linearRampToValueAtTime(0, t + dur); } // NES-style hard gate
      else a.gain.exponentialRampToValueAtTime(.0001, t + dur);
      s.connect(f); f.connect(a); a.connect(out); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
    }
    const V = {
      kick(t, g = 1) { // triangle dropping in pitch, with a short square click on top
        const a = gain(bus), o = osc('triangle', 190, t, t + .3, a); o.frequency.exponentialRampToValueAtTime(42, t + .1);
        a.gain.setValueAtTime(.75 * g, t); a.gain.exponentialRampToValueAtTime(.0001, t + .26);
        const c = gain(bus), q = osc('square', 140, t, t + .04, c); q.frequency.exponentialRampToValueAtTime(50, t + .03);
        c.gain.setValueAtTime(.12 * g, t); c.gain.exponentialRampToValueAtTime(.0001, t + .035);
      },
      snare(t, g = 1) {
        noise(t, .11, 'highpass', 900, .6, .32 * g, bus, true);
        const a = gain(bus, verb, .3), o = osc('triangle', 210, t, t + .08, a); o.frequency.exponentialRampToValueAtTime(110, t + .06);
        a.gain.setValueAtTime(.3 * g, t); a.gain.exponentialRampToValueAtTime(.0001, t + .07);
      },
      hat(t, open, g = 1) { noise(t, open ? .13 : .028, 'highpass', 7500, .7, (open ? .1 : .09) * g, bus, true); },
      bass(t, n, len, g = .3) { // triangle with a filtered 25% pulse in unison for bite
        const a = gain(bus); env(a, t, .003, g, .06, .8, .03, t + len); osc('triangle', hz(n), t, t + len + .06, a);
        const f = ctx.createBiquadFilter(), b = gain(bus); f.type = 'lowpass'; f.frequency.value = 800; f.connect(b);
        env(b, t, .003, .07, .08, .6, .03, t + len); osc('p25', hz(n), t, t + len + .06, f);
      },
      arp(t, n, len, duty, g) { const a = gain(bus, echo, .4); env(a, t, .002, g, len * .7, .35, .02, t + len); osc(duty, hz(n), t, t + len + .05, a); },
      lead(t, n, len, duty, g = .085) { // pulse lead with delayed vibrato, sent to the echo
        const a = gain(bus, echo, .55); env(a, t, .004, g, .08, .7, .07, t + len);
        const o = osc(duty, hz(n), t, t + len + .1, a);
        if (len > .25) {
          const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 6;
          lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(18, t + Math.min(len, .3));
          lfo.connect(lg); lg.connect(o.detune); lfo.start(t); lfo.stop(t + len + .1);
        }
      },
      pad(t, notes, len, g = .014) { // detuned saws, dark and low in the mix
        const f = ctx.createBiquadFilter(), a = gain(mus, verb, .6); f.type = 'lowpass'; f.frequency.value = 700; f.Q.value = 2; f.connect(a);
        env(a, t, .4, g, .2, .85, .4, t + len);
        for (const n of notes) for (const d of [-11, 9]) osc('sawtooth', hz(n), t, t + len + .5, f).detune.value = d;
      },
    };

    /* ---- sequencer: 16th steps scheduled ahead of time ---- */
    function where(s, st) { // every section is 4 bars; the intro plays only the first time round
      const intro = s.form[0] === 'intro' ? 4 : 0, total = s.form.length * 4;
      let bar = Math.floor(st / 16); if (bar >= total) bar = intro + (bar - total) % (total - intro);
      return { sec: s.form[Math.floor(bar / 4)], bar: bar % 4, b: st % 16 };
    }
    function schedule(s, st, t) {
      const { sec, bar, b } = where(s, st), k = s.key, D = 60 / s.bpm / 4, hot = !s.soft && tension > .5;
      const [root, q] = (sec === 'B' ? s.B : s.A)[bar], ch = CHORD[q], intro = sec === 'intro';
      // drums
      if (s.kick[b] === 'x' && !(intro && bar < 2)) V.kick(t, s.soft ? .7 : 1);
      if (s.snare[b] === 'x' && !(intro && bar < 2)) V.snare(t, s.soft ? .5 : 1);
      if (s.fill && sec === 'B' && bar === 3 && b >= 12) V.snare(t, .4 + (b - 12) * .15);
      if (s.hat[b] !== '.') V.hat(t, s.hat[b] === 'o', s.soft ? .5 : b % 4 === 0 ? 1 : .65);
      else if (hot) V.hat(t, b % 4 === 2, .4);
      // bass: each note lasts until the next one
      if (s.bass[b] !== '.' && !(intro && bar === 0)) {
        let n = 1; while (n < 16 && s.bass[(b + n) % 16] === '.') n++;
        V.bass(t, root + k + BASS[s.bass[b]], n * D * .9, s.soft ? .26 : .3);
      }
      // arpeggio across the chord, an octave higher too when the pressure is up
      if (s.arp[b] !== '.') {
        const i = +s.arp[b], n = root + k + s.arpUp + ch[i % ch.length] + 12 * Math.floor(i / ch.length);
        const l = (s.soft ? 2 : 1) * D * .9;
        V.arp(t, n, l, s.arpDuty, s.arpG); if (hot) V.arp(t, n + 12, l, s.arpDuty, s.arpG * .5);
      }
      if (b === 0 && (s.pad || sec === 'B' || tension > .7)) V.pad(t, ch.map((x) => root + k + 12 + x), 16 * D);
      const phrase = sec === 'A' ? s.leadA : sec === 'B' ? s.leadB : null;
      if (phrase) for (const [at, n, l] of phrase[bar]) if (at === b) V.lead(t, n + k, l * D * .9, s.duty);
    }
    function music(name) {
      cur = name;
      init(); if (!ctx) return;
      manifest.then(() => cur === name && play(name));
    }
    function play(name) {
      const entry = FILES.music[name];
      if (track && track.name === name) return;
      if (track) { track.src.stop(); track = null; }
      if (entry) {
        clearInterval(timer); timer = null; song = null;
        load(entry).then((b) => {
          if (cur !== name || (track && track.name === name)) return;
          if (!b) { delete FILES.music[name]; return play(name); } // the file is missing or broken: use the synth
          const src = ctx.createBufferSource(); src.buffer = b; src.loop = true;
          if (entry.loopStart >= 0) src.loopStart = entry.loopStart;
          if (entry.loopEnd > 0) src.loopEnd = entry.loopEnd;
          src.connect(musFile); src.start(); track = { name, src };
        });
        return;
      }
      if (song === SONGS[name] && timer) return;
      clearInterval(timer); timer = null; song = null;
      if (!name || !SONGS[name]) return;
      song = SONGS[name]; step = 0; next = ctx.currentTime + .08;
      echo.delayTime.setValueAtTime(3 * 60 / song.bpm / 4, ctx.currentTime); // dotted eighth
      timer = setInterval(() => {
        if (ctx.state !== 'running') return;
        const stepDur = 60 / song.bpm / 4;
        if (next < ctx.currentTime - .1) next = ctx.currentTime + .05; // after a suspend, do not replay the missed steps
        tone.frequency.setTargetAtTime(song.soft ? song.cut : song.cut + tension * 8000, ctx.currentTime, .3);
        while (next < ctx.currentTime + .15) { schedule(song, step, next); next += stepDur; step++; }
      }, 25);
    }

    /* ---- effects ---- */
    function blip(f, d, type = 'square', g = .2, when = 0, slide) {
      if (!ctx) return;
      const t = ctx.currentTime + when, a = ctx.createGain(), o = osc(type, f, t, t + d + .02, a);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
      a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0001, t + d); a.connect(sfx);
    }
    const hiss = (d, g, hp) => ctx && noise(ctx.currentTime, d, 'highpass', hp, .7, g, sfx);
    const FX = {
      key: () => hiss(.02, .1, 5000), err: () => { blip(110, .07, 'square', .1); blip(92, .1, 'square', .1, .07); },
      done: () => { blip(988, .06, 'p25', .14); blip(1319, .2, 'p25', .14, .06); },
      send: () => blip(1200, .25, 'p12', .12, 0, 150), hit: () => { blip(160, .25, 'triangle', .4, 0, 40); hiss(.1, .14, 800); },
      gc: () => blip(300, .25, 'p25', .1, 0, 1200), block: () => { blip(220, .05, 'square', .07); blip(180, .06, 'square', .07, .05); },
      crash: () => { hiss(.9, .3, 200); blip(400, .9, 'square', .1, 0, 40); },
      beep: () => blip(660, .1, 'square', .09), go: () => blip(1320, .25, 'p25', .12),
      win: () => [69, 72, 76, 81, 84, 88].forEach((n, i) => blip(hz(n), i === 5 ? .4 : .12, 'p25', .13, i * .08)),
      ui: () => blip(1200, .03, 'p12', .05),
      shot: () => blip(1800, .05, 'p12', .04, 0, 600),
      combo: (n = 2) => { // rising stinger, higher and brighter with the chain, capped at 6
        const c = Math.min(Math.max(n, 2), 6), base = 72 + (c - 2) * 2;
        [0, 4, 7, 12, 16].slice(0, c - 1).concat(c > 4 ? [19] : []).forEach((x, i) => blip(hz(base + x), .07, c > 4 ? 'p12' : 'p25', .1, i * .045));
        blip(hz(base + 24), .18, 'square', .06, (c - 1) * .045);
      },
    };
    // A recorded effect plays once decoded (until then the synth stands in); combo rises a little with the chain.
    function file(k, a) {
      const entry = FILES.sfx[k], b = entry && ctx && ready[entry.file];
      if (!b) { if (entry && ctx) load(entry); return false; }
      const src = ctx.createBufferSource(); src.buffer = b;
      if (k === 'combo') src.playbackRate.value = 1 + (Math.min(Math.max(a[0] || 2, 2), 6) - 2) * .06;
      src.connect(sfx); src.start(); return true;
    }
    const fx = new Proxy(FX, { get: (o, k) => (...a) => { if (ctx && ctx.state === 'suspended') ctx.resume(); if (!file(k, a)) (o[k] || (() => {}))(...a); } });
    const names = { music: Object.keys(SONGS), sfx: Object.keys(FX) };

    return { init, vol, fx, music, names, set tension(v) { tension = v; }, get ctx() { return ctx; } };
  };
})();
