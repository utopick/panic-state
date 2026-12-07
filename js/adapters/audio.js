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
    let ctx, master, comp, sfx, bus, mus, verb, echo, tone, PW, timer = null, song = null, next = 0, step = 0, tension = 0, cur = false, speed = 1;
    let musFile, track = null; // recorded music: its own gain (tension's filter is for the synth only) and the playing source

    /* ---- recorded files from assets/audio/audio.json; an absent or broken manifest means synth only ---- */
    const FILES = { music: {}, sfx: {} }, bufs = {}, ready = {}, songs = {};
    // boss-noor -> battle-noor -> boss -> battle: a rival's song if there is one, else the general one
    const chain = (n) => { const m = /^(battle|boss)-([a-z]+)$/.exec(n || ''); return m ? [n, 'battle-' + m[2], m[1], 'battle'] : [n]; };
    const fileKey = (n) => chain(n).find((k) => FILES.music[k]);
    const manifest = typeof document === 'undefined' ? Promise.resolve() : fetch('assets/audio/audio.json').then((r) => (r.ok ? r.json() : {})).then((m) => {
      for (const kind of ['music', 'sfx']) for (const [name, e] of Object.entries((m && m[kind]) || {})) {
        const entry = typeof e === 'string' ? { file: e } : e;
        if (known(kind, name) && entry && typeof entry.file === 'string') FILES[kind][name] = entry;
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
      if (name !== cur && speed !== 1) { speed = 1; if (track && track.src.rate) track.src.rate(1); } // a new song starts at its own tempo (the match sets it again while a round is close)
      cur = name;
      init(); if (!ctx) return;
      manifest.then(() => cur === name && play(name));
    }
    function play(name) {
      const key = fileKey(name), entry = key && FILES.music[key], was = track && FILES.music[fileKey(track.name)];
      if (track && (track.name === name || (entry && was && was.file === entry.file))) { track.name = name; return; } // same file under another name keeps playing
      if (track) { track.src.stop(); track = null; }
      if (entry && !(entry.loopStart >= 0) && !(entry.loopEnd > 0)) {
        clearInterval(timer); timer = null; song = null;
        // a decoded 4-minute song would hold ~80 MB, so plain looping songs stream through a media element instead;
        // fetched whole into a blob first so the service worker can cache it (media Range requests do not cache)
        (songs[entry.file] = songs[entry.file] || fetch('assets/audio/' + entry.file).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); })
          .then((b) => URL.createObjectURL(b)).catch(() => null)).then((url) => {
          if (cur !== name || (track && track.name === name)) return;
          if (!url) { delete FILES.music[key]; return play(name); } // the file is missing or broken: use the synth
          const el = new Audio(url); el.loop = true; el.playbackRate = speed; ctx.createMediaElementSource(el).connect(musFile);
          el.play().catch(() => {});
          track = { name, src: { stop() { el.pause(); el.removeAttribute('src'); el.load(); }, rate(r) { el.playbackRate = r; } } };
        });
        return;
      }
      if (entry) {
        clearInterval(timer); timer = null; song = null;
        load(entry).then((b) => {
          if (cur !== name || (track && track.name === name)) return;
          if (!b) { delete FILES.music[key]; return play(name); } // the file is missing or broken: use the synth
          const src = ctx.createBufferSource(); src.buffer = b; src.loop = true;
          if (entry.loopStart >= 0) src.loopStart = entry.loopStart;
          if (entry.loopEnd > 0) src.loopEnd = entry.loopEnd;
          src.playbackRate.value = speed; src.connect(musFile); src.start(); track = { name, src: { stop: () => src.stop(), rate: (r) => src.playbackRate.setValueAtTime(r, ctx.currentTime) } };
        });
        return;
      }
      const syn = SONGS[name] || (name === 'select' ? SONGS.menu : SONGS[chain(name).find((k) => SONGS[k])]); // 'select' and the rivals' songs have no synth song of their own
      if (song === syn && timer) return;
      clearInterval(timer); timer = null; song = null;
      if (!name || !syn) return;
      song = syn; step = 0; next = ctx.currentTime + .08;
      echo.delayTime.setValueAtTime(3 * 60 / song.bpm / 4, ctx.currentTime); // dotted eighth
      timer = setInterval(() => {
        if (ctx.state !== 'running') return;
        const stepDur = 60 / song.bpm / 4 / speed;
        if (next < ctx.currentTime - .1) next = ctx.currentTime + .05; // after a suspend, do not replay the missed steps
        tone.frequency.setTargetAtTime(song.soft ? song.cut : song.cut + tension * 8000, ctx.currentTime, .3);
        while (next < ctx.currentTime + .15) { schedule(song, step, next); next += stepDur; step++; }
      }, 25);
    }

    /* ---- effects ---- */
    // Everything below plays on the sfx bus; `grit` is a hard tanh drive in front of it for the thuds and crunches.
    let grit = null;
    const now = () => ctx.currentTime, wob = (v) => 1 + (Math.random() - .5) * 2 * v; // wob(.08): ±8% per press
    function drive() {
      if (grit) return grit;
      grit = ctx.createWaveShaper(); const c = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) c[i] = Math.tanh(5 * (i / 511.5 - 1)) * .8;
      grit.curve = c; grit.connect(sfx); return grit;
    }
    function blip(f, d, type = 'square', g = .2, when = 0, slide, out = sfx) {
      if (!ctx) return;
      const t = now() + when, a = ctx.createGain(), o = osc(type, f, t, t + d + .02, a);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
      a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0001, t + d); a.connect(out);
      return o;
    }
    const hiss = (d, g, hp) => ctx && noise(now(), d, 'highpass', hp, .7, g, sfx);
    const burst = (when, d, type, f, q, g, out = sfx) => ctx && noise(now() + when, d, type, f, q, g, out);
    // a falling sine body, the low end of a key, a hit or an impact
    const thud = (when, f0, f1, d, g, out = sfx) => blip(f0, d, 'sine', g, when, f1, out);
    // a held chip note with an envelope and a little vibrato on long ones
    function note(n, when, len, type = 'p25', g = .1, out = sfx) {
      if (!ctx) return;
      const t = now() + when, a = gain(out); env(a, t, .004, g, .08, .7, .08, t + len);
      const o = osc(type, hz(n), t, t + len + .12, a);
      if (len > .3) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 6.5; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(20, t + .25); l.connect(lg); lg.connect(o.detune); l.start(t); l.stop(t + len + .12); }
    }
    const roll = (from, n, gap, g) => { for (let k = 0; k < n; k++) burst(from + k * gap, .06, 'highpass', 1100, .6, g * (.5 + k / n * .5)); };
    const cymbal = (when, d, g) => burst(when, d, 'highpass', 6000, .5, g);
    // a short fanfare phrase: [time in 16ths, note, length in 16ths]; harmony a third (or a sixth) below in the thin pulse
    function phrase(events, sx, g = .11, harm = -4) {
      for (const [at, n, l] of events) { note(n, at * sx, l * sx * .92, 'p25', g); if (harm) note(n + harm, at * sx, l * sx * .92, 'p12', g * .55); }
    }
    const FX = {
      // a mechanical keyboard: a bright click transient and a small body, a little different on every press
      key: () => { const r = wob(.08), v = .75 + Math.random() * .25; burst(0, .012, 'bandpass', 4300 * r, 1.1, .2 * v); thud(0, 520 * r, 210, .028, .1 * v); blip(2300 * r, .01, 'p12', .018 * v); },
      space: () => { const r = wob(.06), v = .8 + Math.random() * .2; burst(0, .02, 'lowpass', 2200 * r, .8, .16 * v); thud(0, 260 * r, 95, .07, .2 * v); }, // Tab and space: thock
      enter: () => { const r = wob(.05); burst(0, .016, 'bandpass', 3000 * r, 1, .22); thud(0, 190 * r, 58, .11, .3); burst(.045, .01, 'bandpass', 3600 * r, 1.2, .08); }, // heavier, with the key's return
      err: () => { const o = drive(); blip(62, .13, 'sawtooth', .16, 0, 48, o); blip(66, .13, 'square', .1, 0, 51, o); burst(0, .05, 'bandpass', 1500, 2, .14); burst(.06, .04, 'bandpass', 900, 3, .1); },
      done: () => { [83, 88, 95].forEach((n, i) => blip(hz(n), i === 2 ? .22 : .06, 'p25', .13, i * .045)); blip(hz(100), .18, 'p12', .05, .09); burst(.09, .12, 'highpass', 8000, .5, .05); },
      send: () => { blip(2600, .14, 'square', .1, 0, 110); blip(1300, .14, 'p12', .08, 0, 70); burst(0, .03, 'highpass', 3000, .7, .12); thud(0, 160, 60, .08, .18); },
      shot: () => { const r = wob(.06); blip(1900 * r, .055, 'p12', .05, 0, 500); burst(0, .015, 'highpass', 5000, .7, .04); },
      hit: (amount = 10) => { // a distorted thud and a short noise burst, heavier with the damage
        const k = Math.min(1.6, Math.max(.6, amount / 12)), o = drive();
        thud(0, 150, 36, .22 + k * .08, .5 * k, o); burst(0, .09 + k * .04, 'lowpass', 1400, .7, .22 * k); burst(0, .02, 'highpass', 3000, .7, .12 * k);
      },
      gc: () => blip(300, .25, 'p25', .1, 0, 1200), block: () => { blip(220, .05, 'square', .07); blip(180, .06, 'square', .07, .05); },
      crash: () => { // a boom, then the machine falls apart: a stepped falling square through the drive and a closing noise wash
        const o = drive(); thud(0, 120, 28, .7, .7, o); burst(0, 1.3, 'lowpass', 2600, 1.5, .32);
        [0, .09, .2, .34, .5, .68].forEach((w, i) => blip(420 / (1 + i * .55), .12, 'square', .12, w, 380 / (1 + i * .7), o));
        burst(.05, .5, 'bandpass', 700, 4, .18); cymbal(0, .9, .07);
      },
      special: () => { // a rising charge, then the impact lands
        const t = now(), a = gain(sfx), o = osc('sawtooth', 160, t, t + .6, a); o.frequency.exponentialRampToValueAtTime(1500, t + .55);
        a.gain.setValueAtTime(.001, t); a.gain.exponentialRampToValueAtTime(.09, t + .5); a.gain.exponentialRampToValueAtTime(.0001, t + .58);
        const b = gain(sfx), q = osc('p12', 320, t, t + .6, b); q.frequency.exponentialRampToValueAtTime(3000, t + .55); b.gain.setValueAtTime(.001, t); b.gain.exponentialRampToValueAtTime(.05, t + .5); b.gain.exponentialRampToValueAtTime(.0001, t + .58);
        for (let k = 0; k < 8; k++) burst(k * .065, .04, 'highpass', 2000 + k * 900, 1, .03 + k * .008);
        const d = drive(); thud(.58, 130, 30, .6, .75, d); burst(.58, .5, 'lowpass', 3000, .7, .3); cymbal(.58, .7, .09);
        [62, 69, 74].forEach((n) => note(n, .58, .35, 'p25', .07));
      },
      beep: () => blip(660, .1, 'square', .09), go: () => blip(1320, .25, 'p25', .12),
      win: () => [69, 72, 76, 81, 84, 88].forEach((n, i) => blip(hz(n), i === 5 ? .4 : .12, 'p25', .13, i * .08)),
      ui: () => blip(1200, .03, 'p12', .05),
      combo: (n = 2) => { // rising stinger, higher and brighter with the chain (capped at 6), on a punch
        const c = Math.min(Math.max(n, 2), 6), base = 72 + (c - 2) * 2;
        thud(0, 200, 50, .12, .25 + c * .03, drive()); burst(0, .04, 'highpass', 2500, .7, .1);
        [0, 4, 7, 12, 16].slice(0, c - 1).concat(c > 4 ? [19] : []).forEach((x, i) => blip(hz(base + x), .08, c > 4 ? 'p12' : 'p25', .12, i * .04));
        blip(hz(base + 24), .22, 'square', .07, (c - 1) * .04); if (c > 4) cymbal((c - 1) * .04, .3, .05);
      },
      // round end: a pickup, a climb and a held B flat major chord over a snare roll (~2 s), original
      fanfare: () => {
        const sx = .085;
        phrase([[0, 65, 1], [1, 65, 1], [2, 65, 1], [3, 70, 3], [6, 69, 1], [7, 70, 1], [8, 74, 2], [10, 77, 4], [14, 75, 1], [15, 74, 1]], sx);
        [70, 74, 77, 82].forEach((n) => note(n, 16 * sx, .75, n === 82 ? 'p25' : 'p12', n === 82 ? .1 : .06));
        note(46, 0, 3 * sx, 'triangle', .25); note(51, 3 * sx, 7 * sx, 'triangle', .25); note(53, 10 * sx, 6 * sx, 'triangle', .25); note(46, 16 * sx, .75, 'triangle', .3);
        roll(10 * sx, 6, sx, .16); thud(16 * sx, 150, 40, .3, .5); cymbal(16 * sx, .9, .1);
      },
      // match end: a bigger one, ~4 s: snare roll, the theme over I IV V, then bVI bVII I and a long final chord
      'match-fanfare': () => {
        const sx = .09; roll(0, 6, sx * .66, .18);
        phrase([[4, 70, 2], [6, 72, 1], [7, 74, 1], [8, 77, 3], [11, 75, 1], [12, 74, 2], [14, 72, 2],
          [16, 75, 2], [18, 77, 1], [19, 79, 1], [20, 82, 4], [24, 81, 2], [26, 79, 2],
          [28, 78, 3], [31, 80, 3], [34, 82, 10]], sx, .11, -5);
        [[4, 46], [8, 46], [12, 51], [16, 51], [20, 53], [24, 53], [28, 42], [31, 44], [34, 46]].forEach(([at, n], i, a) => note(n, at * sx, ((a[i + 1] ? a[i + 1][0] : 44) - at) * sx * .9, 'triangle', .26));
        [4, 8, 12, 16, 20, 24, 28, 31, 34].forEach((at) => thud(at * sx, 150, 40, .22, .4));
        [12, 20, 28].forEach((at) => burst(at * sx, .1, 'highpass', 1000, .6, .14));
        roll(28 * sx, 6, sx, .17); cymbal(4 * sx, .6, .07); cymbal(34 * sx, 1.4, .12);
        [70, 74, 77, 86].forEach((n) => note(n, 34 * sx, 1.05, 'p12', .05));
      },
      lose: () => { [70, 66, 63].forEach((n, i) => note(n, i * .16, .14, 'p25', .1)); note(58, .48, .55, 'p25', .1); note(34, .48, .6, 'triangle', .28); blip(hz(58), .5, 'p12', .04, .55, hz(52)); },
      timeup: () => { [0, .4].forEach((w, i) => { const d = i ? .55 : .3; blip(220, d, 'sawtooth', .12, w); blip(233, d, 'square', .08, w); thud(w, 90, 70, d, .2); }); },
      type: () => { const r = wob(.1); burst(0, .008, 'highpass', 6000 * r, .8, .14); blip(2800 * r, .012, 'p12', .03); },
    };
    // A recorded effect plays once decoded (until then the synth stands in); combo rises a little with the chain,
    // key presses vary their speed a little and hit is louder with the damage.
    function file(k, a) {
      const entry = FILES.sfx[k], b = entry && ctx && ready[entry.file];
      if (!b) { if (entry && ctx) load(entry); return false; }
      const src = ctx.createBufferSource(); src.buffer = b;
      if (k === 'combo') src.playbackRate.value = 1 + (Math.min(Math.max(a[0] || 2, 2), 6) - 2) * .06;
      if (k === 'key' || k === 'space' || k === 'enter' || k === 'type') src.playbackRate.value = wob(.04); // no two presses alike
      if (k === 'hit') { const g = ctx.createGain(); g.gain.value = Math.min(1.4, Math.max(.6, (a[0] || 12) / 12)); g.connect(sfx); src.connect(g); src.start(); return true; }
      src.connect(sfx); src.start(); return true;
    }
    const fx = new Proxy(FX, { get: (o, k) => (...a) => { if (ctx && ctx.state === 'suspended') ctx.resume(); if (!file(k, a)) (o[k] || (() => {}))(...a); } });
    const names = { music: [...Object.keys(SONGS), 'select'], sfx: Object.keys(FX) };
    // a rival's own song: 'battle-<character id>' (and 'boss-<id>' for their boss duel); each falls back along chain()
    function known(kind, name) { return names[kind].includes(name) || (kind === 'music' && /^(battle|boss)-[a-z]+$/.test(name)); }
    names.known = known;

    return { init, vol, fx, music, names, set tension(v) { tension = v; },
      // a little faster when a round is nearly decided, like the arcade fighters: songs keep their pitch, recorded loops with loop points shift a little
      set speed(v) { if (v === speed) return; speed = v; if (track && track.src.rate) track.src.rate(v); }, get speed() { return speed; }, get ctx() { return ctx; } };
  };
})();
