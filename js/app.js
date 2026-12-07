/* Panic State composition root: creates the adapters, fills PS.ports, builds the screens and shows the title.
   It is the last script on the page; docs/ARCHITECTURE.md explains the layers. */
(function () {
  'use strict';
  const PS = window.PS, dom = PS.ui.dom, R = PS.roster;

  const storage = PS.adapters.storage(R, dom.coarse);
  const S = storage.settings, P = storage.progress;
  const reduced = () => S.motion === 'on' || (S.motion === 'auto' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  PS.ports.fill({ storage, audio: PS.adapters.audio(S), art: PS.adapters.art, fx: PS.adapters.fx, runner: PS.adapters.runner() });
  const { audio, art, fx } = PS.ports;
  fx.reduced = reduced; fx.init();

  // Screen pictures come from the art port: CSS reads them as --art-<name>, made absolute so they resolve from any stylesheet.
  for (const n of art.screens) document.documentElement.style.setProperty('--art-' + n, `url("${new URL(art.screen(n), document.baseURI).href}")`);
  dom.$('.logo').src = art.screen('logo');

  const pv = new URLSearchParams(location.search).get('preview');
  try { if (pv === '1') localStorage.setItem('panic.preview', '1'); if (pv === '0') localStorage.setItem('panic.preview', '0'); } catch {}
  let preview = false; try { preview = localStorage.getItem('panic.preview') === '1'; } catch {}
  const app = {
    R, E: PS.Engine, PACKS: PS.PACKS, S, P, dom, ports: PS.ports, reduced,
    saveP: () => storage.saveProgress(),
    applySettings() {
      document.body.classList.toggle('rm', reduced());
      document.body.classList.toggle('hc', S.contrast === 'high');
      audio.vol();
      app.match.fitCode();
    },
    // which hidden characters are open now (js/core/unlocks.js), always worked out from the progress
    unlocks: () => PS.unlocks.unlocked(P, storage.learn, PS.LEARN.tracks),
    // after progress changed: a NEW CHALLENGER card for each unlock that `before` did not have and that was never shown,
    // one after another, then `then`. Returns whether a card opened.
    celebrate(before, then = () => {}) {
      const now = app.unlocks(), fresh = Object.keys(now).filter((k) => now[k] && !before[k] && !P.shown[k]);
      const any = fresh.length > 0;
      fresh.forEach((k) => (P.shown[k] = 1)); if (any) app.saveP();
      const next = () => {
        const k = fresh.shift(); if (!k) return then();
        const h = PS.unlocks.HIDDEN[k], c = R.CHARS[h.char], ac = c.accent, lk = R.look(h.char, h.outfit);
        const name = c.name + (h.outfit === 'academy' ? ' · Academy' : '');
        const m = dom.modal(`<div class="unlock" style="--a:${ac}"><p class="ul-tag">NEW CHALLENGER</p><div class="ul-pose"><img src="${art.url(lk, 'pose')}" alt=""></div>
          <h2>${dom.esc(name)}</h2><p>${h.outfit === 'academy' ? 'Mina\'s Academy outfit is now yours in Versus and the campaign.' : `${dom.esc(c.name)} is now playable in Versus and the campaign.`}</p>
          <div class="row"><button class="btn warm" data-close>Continue</button></div></div>`, ac);
        audio.fx.win();
        // the Enter that ended the lesson or match must not close the card at once
        const t0 = performance.now();
        dom.$('[data-close]', m).onclick = () => { if (performance.now() - t0 < 400) return; dom.closeModal(); next(); };
      };
      next();
      return any;
    },
    // Beta: the campaign and Learn stay closed until the owner has gone through them. ?preview=1 opens them on this
    // device (remembered), ?preview=0 closes them again.
    closed(id) { return (id === 'campaign' || id === 'learn') && !preview; },
    open(id) {
      if (app.closed(id)) { dom.toast(`${id === 'learn' ? 'Learn mode' : 'The campaign'} is coming soon. Versus is open now.`); return; }
      if (id === 'versus') app.versus.render();
      if (id === 'campaign') app.campaign.render();
      if (id === 'settings') app.settings.render();
      if (id === 'learn') app.learn.render();
      dom.show(id);
    },
  };
  for (const name of ['title', 'versus', 'campaign', 'settings', 'match', 'learn']) app[name] = PS.ui[name](app);
  app.debug = PS.ui.debug(app); // hidden balance menu (Ctrl+Shift+D, F9 or ?debug=1)

  // browsers only start audio after a user gesture
  const firstGesture = () => { audio.init(); if (dom.screen !== 'game') audio.music(dom.screen === 'versus' ? 'select' : 'menu'); removeEventListener('pointerdown', firstGesture); removeEventListener('keydown', firstGesture); };
  addEventListener('pointerdown', firstGesture); addEventListener('keydown', firstGesture);
  // the versus select has its own song; every other menu screen plays 'menu' (matches pick their own)
  document.addEventListener('ps:screen', (e) => { if (audio.ctx && e.detail !== 'game') audio.music(e.detail === 'versus' ? 'select' : 'menu'); });

  app.applySettings(); app.match.vh(); dom.show('title');
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
  const m = app.match; // for the end-to-end test
  window.__panic = { audioState: () => audio.ctx && audio.ctx.state, audioSpeed: () => audio.speed, E: app.E, get G() { return m.G; }, startLevel: m.startLevel, startVersus: m.startVersus, versus: app.versus, learn: app.learn, P, S, L: storage.learn, unlocks: app.unlocks, celebrate: app.celebrate };
})();
