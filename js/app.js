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

  const app = {
    R, E: PS.Engine, PACKS: PS.PACKS, S, P, dom, ports: PS.ports, reduced,
    saveP: () => storage.saveProgress(),
    applySettings() {
      document.body.classList.toggle('rm', reduced());
      document.body.classList.toggle('hc', S.contrast === 'high');
      audio.vol();
      app.match.fitCode();
    },
    open(id) {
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
  const firstGesture = () => { audio.init(); if (dom.screen !== 'game') audio.music('menu'); removeEventListener('pointerdown', firstGesture); removeEventListener('keydown', firstGesture); };
  addEventListener('pointerdown', firstGesture); addEventListener('keydown', firstGesture);

  app.applySettings(); app.match.vh(); dom.show('title');
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
  const m = app.match; // for the end-to-end test
  window.__panic = { audioState: () => audio.ctx && audio.ctx.state, E: app.E, get G() { return m.G; }, startLevel: m.startLevel, startVersus: m.startVersus, versus: app.versus, learn: app.learn, P, S };
})();
