/* Panic State title screen: the main menu buttons (data-go), the help screen's Back button, and the title's
   decoration (the selector bar that follows focus and the drifting code glyphs; the rest is css/anim.css). */
(function () {
  'use strict';
  const PS = window.PS;
  PS.ui.title = function (app) {
    const { $, $$ } = app.dom, audio = app.ports.audio;
    $$('[data-go]').forEach((b) => b.addEventListener('click', () => { audio.init(); audio.fx.ui(); app.open(b.dataset.go); }));
    $('#help-back').onclick = () => app.dom.show('title');
    // closed modes (app.closed, the beta) stay in the menu, dimmed and marked as coming soon
    $$('[data-go]').forEach((b) => { if (app.closed(b.dataset.go)) { b.classList.add('soon'); b.dataset.soon = 'COMING SOON'; b.title = 'Coming soon: still being tested'; } });

    // the selector bar slides to the focused menu button
    const menu = $('#s-title .menu'), sel = $('.menu-sel', menu);
    menu.addEventListener('focusin', (e) => {
      if (!e.target.matches('.btn')) return;
      sel.style.transform = `translateY(${e.target.offsetTop}px)`; sel.style.height = e.target.offsetHeight + 'px';
    });

    // Faint code glyphs drifting down: ~30 characters drawn at 20 fps, and only while the title shows, the tab is
    // visible and motion is allowed, so a phone pays almost nothing.
    const screen = $('#s-title'), cv = $('.glyphs', screen), cx = cv.getContext('2d');
    const CH = '{}[]()<>;=+-*/&|!#$%01λ0x→::'.split(''), parts = [];
    let raf = 0, last = 0, w = 0, h = 0;
    const pick = () => CH[(Math.random() * CH.length) | 0];
    const spawn = (p, top) => Object.assign(p, { x: Math.random() * w, y: top ? -20 : Math.random() * h, v: 6 + Math.random() * 16,
      a: .1 + Math.random() * .25, s: 11 + ((Math.random() * 3) | 0) * 3, c: pick(), warm: Math.random() < .15 });
    function size() {
      const r = Math.min(2, devicePixelRatio || 1); w = cv.clientWidth; h = cv.clientHeight;
      cv.width = w * r; cv.height = h * r; cx.setTransform(r, 0, 0, r, 0, 0);
      while (parts.length < Math.min(40, (w * h) / 26000)) parts.push(spawn({}, false));
    }
    function frame(t) {
      raf = requestAnimationFrame(frame);
      if (t - last < 50) return;
      const dt = Math.min(.1, (t - last) / 1000); last = t;
      cx.clearRect(0, 0, w, h);
      for (const p of parts) {
        p.y += p.v * dt; if (p.y > h + 20) spawn(p, true);
        if (Math.random() < .01) p.c = pick();
        cx.font = `600 ${p.s}px ui-monospace, Menlo, monospace`; cx.globalAlpha = p.a;
        cx.fillStyle = p.warm ? '#f58c49' : '#41e0bc'; cx.fillText(p.c, p.x, p.y);
      }
    }
    function run() {
      const on = app.dom.screen === 'title' && !document.hidden && !app.reduced();
      if (on && !raf) { size(); last = performance.now(); raf = requestAnimationFrame(frame); }
      if (!on && raf) { cancelAnimationFrame(raf); raf = 0; }
    }
    document.addEventListener('ps:screen', (e) => { run(); if (e.detail !== 'title') screen.classList.add('seen'); });
    document.addEventListener('visibilitychange', run);
    addEventListener('resize', () => raf && size());
    return {};
  };
})();
