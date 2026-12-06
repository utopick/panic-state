/* Panic State campaign screen: the chapter list, the level squares and the character picker. */
(function () {
  'use strict';
  const PS = window.PS;
  PS.ui.campaign = function (app) {
    const { $, $$, esc } = app.dom, { CHARS, ROSTER, LNAME, CHAPTERS } = app.R;
    const { P } = app, audio = app.ports.audio;
    let chSel = 0;
    const doneOf = (ch) => P.done[ch.id] | 0; // levels completed (0-10)
    function render() {
      const list = $('#chapters'); list.innerHTML = '';
      CHAPTERS.forEach((ch, i) => {
        const b = document.createElement('button'); b.className = 'btn' + (i === chSel ? ' on' : '');
        b.textContent = ch.name; b.disabled = i >= P.unlocked;
        b.title = i >= P.unlocked ? 'Beat the previous boss to unlock' : ch.name;
        b.onclick = () => { chSel = i; audio.fx.ui(); render(); $('#ch-go').focus(); };
        list.append(b);
      });
      const ch = CHAPTERS[chSel], d = doneOf(ch), next = Math.min(10, d + 1);
      $('#ch-name').textContent = ch.name;
      $('#ch-sub').textContent = `${ch.lang === 'mixed' ? 'Mixed' : LNAME[ch.lang]}  /  Level ${String(next).padStart(2, '0')} of 10`;
      $('#ch-next').textContent = d >= 10 ? 'Chapter complete. Replay any level.' : next === 10 ? `Boss duel: ${CHARS[ch.boss].name}` : `Next assignment: ${ch.work}`;
      const lv = $('#levels'); lv.innerHTML = '';
      for (let n = 1; n <= 10; n++) {
        const b = document.createElement('button'); b.className = 'lvl' + (n <= d ? ' done' : '') + (n === next && d < 10 ? ' cur' : '') + (n === 10 ? ' boss' : '');
        b.textContent = n === 10 ? 'BOSS' : n; b.disabled = n > next; b.title = n === 10 ? 'Boss duel' : 'Assignment ' + n;
        b.onclick = () => app.match.startLevel(chSel, n);
        lv.append(b);
      }
      $('#ch-go').textContent = d >= 10 ? 'Replay boss' : d === 0 ? 'Start' : 'Continue';
      if (!PS.unlocks.open(app.unlocks(), P.char, P.outfit)) { P.char = 'mina'; P.outfit = 'original'; app.saveP(); } // locked again after a reset
      $('#ch-char').textContent = 'Character: ' + CHARS[P.char].name + (P.char === 'mina' && P.outfit === 'academy' ? ' (Academy)' : '');
    }
    $('#ch-go').onclick = () => { audio.init(); app.match.startLevel(chSel, Math.min(10, doneOf(CHAPTERS[chSel]) + 1)); };
    $('#camp-back').onclick = () => app.dom.show('title');
    $('#ch-char').onclick = () => {
      // hidden characters (js/core/unlocks.js) are left out until they are unlocked
      const u = app.unlocks(), open = (id, o) => PS.unlocks.open(u, id, o);
      const opts = ROSTER.filter((id) => open(id)).map((id) => `<button class="chip" style="--a:${CHARS[id].accent}" data-c="${id}">${esc(CHARS[id].name)}</button>`).join('')
        + (open('mina', 'academy') ? '<button class="chip" style="--a:#41E0BC" data-c="mina" data-o="academy">Mina · Academy</button>' : '');
      const m = app.dom.modal(`<h2>Your character</h2><div class="picker">${opts}</div><p class="ch-more">More characters unlock as you finish the campaign and the Learn tracks.</p><div class="row"><button class="btn" data-close>Back</button></div>`);
      $$('.chip', m).forEach((b) => (b.onclick = () => { P.char = b.dataset.c; P.outfit = b.dataset.o || 'original'; app.saveP(); app.dom.closeModal(); render(); $('#ch-char').focus(); }));
      $('[data-close]', m).onclick = () => { app.dom.closeModal(); $('#ch-char').focus(); };
      $('.chip', m).focus();
    };
    return { render, doneOf, select: (i) => { chSel = i; } };
  };
})();
