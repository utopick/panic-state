/* Panic State storage adapter (the StoragePort in js/ports.js): settings, progress and the match log in localStorage
   under panic.settings, panic.progress, panic.log and panic.debug. Everything read back is vetted, because old or hand-edited
   storage must not break the game. */
(function () {
  'use strict';
  const PS = (window.PS = window.PS || {});
  PS.adapters = PS.adapters || {};

  PS.adapters.storage = function ({ CHARS, LANGS, ALTS }, coarse) {
    const load = (k, d) => { try { return Object.assign(d, JSON.parse(localStorage.getItem(k)) || {}); } catch { return d; } };
    const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
    const S = load('panic.settings', { motion: 'auto', contrast: 'high', size: 'large', layout: 'us', autoIndent: coarse ? 'on' : 'off',
      pressure: 'standard', mistakes: 'free', skill: 'normal', timer: '99', music: 50, sfx: 70 });
    if (!['99', '60', 'off'].includes(S.timer)) S.timer = '99';
    const P = load('panic.progress', { done: {}, unlocked: 1, char: 'mina', outfit: 'original', vs: { p: ['mina', 'rafa'], l: ['python', 'c'], o: ['original', 'original'] } });
    if (!CHARS[P.char]) P.char = 'mina';
    if (!P.vs || !Array.isArray(P.vs.p)) P.vs = { p: ['mina', 'rafa'], l: ['python', 'c'], o: ['original', 'original'] };
    P.vs.p = P.vs.p.map((c, i) => (CHARS[c] ? c : ['mina', 'rafa'][i]));
    P.vs.l = (P.vs.l || []).map((l, i) => (LANGS.includes(l) ? l : ['python', 'c'][i]));
    P.vs.o = P.vs.o || ['original', 'original'];
    P.vs.a = [0, 1].map((i) => { const a = (P.vs.a || [])[i] | 0; return a >= 0 && a < ALTS.length ? a : 0; }); // colour alts
    P.unlocked = Math.max(1, Math.min(7, P.unlocked | 0));
    const readLog = () => { try { return JSON.parse(localStorage.getItem('panic.log')) || []; } catch { return []; } };
    return {
      settings: S, progress: P,
      saveSettings: () => save('panic.settings', S),
      saveProgress: () => save('panic.progress', P),
      appendLog(entry) { const log = readLog(); log.push(entry); save('panic.log', log.slice(-60)); },
      logText: () => localStorage.getItem('panic.log') || '[]',
      // the debug menu's state {on, preset} (js/ui/debug.js vets the preset with js/core/tuning.js before using it)
      loadDebug: () => load('panic.debug', { on: false, preset: {} }),
      saveDebug: (v) => save('panic.debug', v),
    };
  };
})();
