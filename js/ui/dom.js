/* Panic State DOM helpers shared by every screen: queries, escaping, screen switching, the modal, the toast and the
   menu keys (arrows move focus, letter shortcuts press buttons, B or Escape goes back). */
(function () {
  'use strict';
  const PS = (window.PS = window.PS || {});
  PS.ui = PS.ui || {};
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const coarse = matchMedia('(pointer: coarse)').matches;
  const back = { versus: 'title', campaign: 'title', settings: 'title', help: 'title', learn: 'title' };

  const dom = { $, $$, esc, coarse, screen: 'title' };
  // The screen switches at once; the wipe (css/anim.css) is only decoration on top and never takes pointer events.
  dom.show = function (id) {
    const prev = dom.screen, el = $('#s-' + id), w = $('#wipe');
    $$('.screen').forEach((s) => { s.hidden = s !== el; s.classList.toggle('enter', s === el); });
    dom.screen = id;
    if (w && prev !== id && id !== 'game') { w.classList.remove('go'); void w.offsetWidth; w.classList.add('go'); }
    clearTimeout(dom.show.t); dom.show.t = setTimeout(() => el && el.classList.remove('enter'), 700);
    document.dispatchEvent(new CustomEvent('ps:screen', { detail: id }));
    if (id !== 'game') { const f = $('#s-' + id + ' .btn, #s-' + id + ' .chip'); if (f && !coarse) f.focus(); }
  };
  dom.toast = function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 1800);
  };
  dom.modal = function (html, a = 'var(--teal)') {
    const v = $('#veil'), m = $('#modal'); m.innerHTML = html; m.style.setProperty('--a', a); v.hidden = false;
    const f = $('.btn', m); if (f) f.focus();
    return m;
  };
  dom.closeModal = () => { $('#veil').hidden = true; };
  dom.modalOpen = () => !$('#veil').hidden;

  document.addEventListener('keydown', (e) => {
    const screen = dom.screen, modalOpen = dom.modalOpen();
    if (screen === 'game' && !modalOpen) return;
    if (e.target.matches && e.target.matches('input, textarea') && !modalOpen) return; // typing in a lesson (js/ui/learn.js handles its own keys)
    const root = modalOpen ? $('#modal') : $('#s-' + screen);
    const items = $$('.btn:not(:disabled), .chip, .lvl:not(:disabled)', root).filter((b) => b.offsetParent);
    const i = items.indexOf(document.activeElement);
    if (['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'].includes(e.key)) {
      if (screen === 'settings' && !modalOpen && document.activeElement.classList.contains('set-row') && /Left|Right/.test(e.key)) { document.activeElement.dispatchEvent(new CustomEvent('cycle', { detail: e.key === 'ArrowLeft' ? -1 : 1 })); e.preventDefault(); return; }
      const d = /Down|Right/.test(e.key) ? 1 : -1;
      const n = items[(i + d + items.length) % items.length]; if (n) { n.focus(); e.preventDefault(); }
      return;
    }
    if (e.key === 'Escape' || (e.key.toLowerCase() === 'b' && !e.ctrlKey && !e.metaKey)) {
      if (modalOpen) { const c = $('[data-close]', root); if (c) c.click(); return; }
      if (back[screen]) { dom.show(back[screen]); e.preventDefault(); }
      return;
    }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const b = $$('[data-key]', root).find((x) => x.dataset.key === e.key.toLowerCase() && x.offsetParent);
      if (b) { b.click(); e.preventDefault(); }
    }
  });

  PS.ui.dom = dom;
})();
