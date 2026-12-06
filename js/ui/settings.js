/* Panic State settings screen: one button per setting that cycles its value, plus the match log and progress reset. */
(function () {
  'use strict';
  const PS = window.PS;
  const SETS = [
    ['motion', 'Reduced motion', { auto: 'Auto', on: 'On', off: 'Off' }],
    ['contrast', 'Code contrast', { normal: 'Normal', high: 'High' }],
    ['size', 'Code size', { small: 'Small', normal: 'Normal', large: 'Large' }],
    ['autoIndent', 'Skip indentation', { off: 'Off (Tab)', on: 'On' }],
    ['layout', 'Keyboard layout', { us: 'US ANSI', es: 'Spanish ISO', other: 'Other' }],
    ['pressure', 'Load pressure', { relaxed: 'Relaxed', standard: 'Standard', design: 'Design draft' }],
    ['mistakes', 'Wrong keys', { free: 'Only break the chain', hardcore: 'Hardcore: add load' }],
    ['skill', 'Rival skill', { easy: 'Easy', normal: 'Normal', hard: 'Hard' }],
    ['timer', 'Round timer', { 300: '5 min', 120: '2 min', off: 'Off' }],
    ['music', 'Music volume', null], ['sfx', 'Effects volume', null],
  ];
  PS.ui.settings = function (app) {
    const { $, esc, modal, closeModal, toast } = app.dom, { S, P } = app, { audio, storage } = app.ports;
    function render() {
      const rows = $('#set-rows'); rows.innerHTML = '';
      SETS.forEach(([k, label, vals]) => {
        const b = document.createElement('button'); b.className = 'btn set-row';
        const val = () => (vals ? vals[S[k]] : S[k] + '%');
        b.innerHTML = `${esc(label)} <span></span>`; $('span', b).textContent = val();
        const cycle = (d) => {
          if (vals) { const ks = Object.keys(vals); S[k] = ks[(ks.indexOf(S[k]) + d + ks.length) % ks.length]; }
          else S[k] = (S[k] + d * 10 + 110) % 110;
          storage.saveSettings(); $('span', b).textContent = val(); app.applySettings(); audio.init(); audio.fx.ui();
        };
        b.onclick = () => cycle(1); b.addEventListener('cycle', (e) => cycle(e.detail));
        rows.append(b);
      });
    }
    $('#set-back').onclick = () => app.dom.show('title');
    // Campaign and Learn progress reset apart; the hidden characters follow them (js/core/unlocks.js works them out)
    const confirmReset = (title, text, done) => {
      const m = modal(`<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="row"><button class="btn" data-close>Keep it</button><button class="btn warm" id="do-reset">Reset</button></div>`);
      $('[data-close]', m).onclick = closeModal;
      $('#do-reset', m).onclick = () => { done(); closeModal(); toast(title.replace('?', '') + ' done'); };
    };
    $('#set-reset').onclick = () => confirmReset('Reset campaign?', 'This clears your campaign levels, and HALCYON is locked again until you beat the campaign once more. Learn progress and settings stay.',
      () => { P.done = {}; P.unlocked = 1; app.saveP(); });
    $('#set-reset-learn').onclick = () => confirmReset('Reset Learn?', "This clears every lesson star and skip test in Learn, so Nico, the Shopkeeper and Mina's Academy outfit are locked again until you finish their tracks. The campaign and settings stay.",
      () => { storage.learn.done = {}; storage.learn.skip = {}; storage.saveLearn(); });
    $('#set-log').onclick = async () => {
      try { await navigator.clipboard.writeText(storage.logText()); toast('Match log copied'); } catch { toast('Could not copy the log'); }
    };
    return { render };
  };
})();
