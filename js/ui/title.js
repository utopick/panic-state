/* Panic State title screen: the main menu buttons (data-go) and the help screen's Back button. */
(function () {
  'use strict';
  const PS = window.PS;
  PS.ui.title = function (app) {
    const { $, $$ } = app.dom, audio = app.ports.audio;
    $$('[data-go]').forEach((b) => b.addEventListener('click', () => { audio.init(); audio.fx.ui(); app.open(b.dataset.go); }));
    $('#help-back').onclick = () => app.dom.show('title');
    return {};
  };
})();
