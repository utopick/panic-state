/* Panic State versus select: the two character panels, the roster chips and the Fight button. */
(function () {
  'use strict';
  const PS = window.PS;
  PS.ui.versus = function (app) {
    const { $, $$, toast } = app.dom, { CHARS, ROSTER, LANGS, LNAME, SKILL, look } = app.R;
    const { S, P } = app, audio = app.ports.audio, art = app.ports.art;
    let editing = 0;
    function render() {
      const unlocked = P.unlocked > 7 || P.done.rogue >= 10;
      const r = $('#roster'); r.innerHTML = '';
      ROSTER.forEach((id) => {
        const locked = id === 'shopkeeper' && !unlocked;
        const b = document.createElement('button'); b.className = 'chip' + (locked ? ' locked' : '');
        b.style.setProperty('--a', CHARS[id].accent); b.textContent = locked ? '???' : CHARS[id].name.replace('Dr. ', '');
        b.title = locked ? 'Finish the campaign to unlock' : CHARS[id].name;
        b.classList.toggle('sel', P.vs.p[editing] === id); b.classList.toggle('sel2', P.vs.p[1 - editing] === id);
        b.onclick = () => {
          if (locked) return toast('Finish the campaign to unlock this one');
          audio.init(); audio.fx.ui();
          P.vs.p[editing] = id; P.vs.l[editing] = CHARS[id].lang; P.vs.o[editing] = 'original';
          if (editing === 0) editing = 1; else editing = 0;
          app.saveP(); render(); $$('#roster .chip')[ROSTER.indexOf(id)].focus();
        };
        r.append(b);
      });
      $$('.vs-panel').forEach((el, i) => {
        const id = P.vs.p[i], c = CHARS[id];
        el.classList.toggle('editing', editing === i);
        $('.pose', el).src = art.url(look(id, P.vs.o[i]), 'pose');
        $('.pose', el).style.transform = (i === 0) === (c.facing === 'left') ? 'scaleX(-1)' : '';
        $('h2', el).textContent = c.name; $('.os', el).textContent = c.os;
        $('.lang', el).textContent = LNAME[P.vs.l[i]];
        $('.lang', el).title = 'Change language';
        $('.who', el).textContent = (i === 0 ? 'YOU' : 'AI RIVAL · ' + SKILL[S.skill].label) + (editing === i ? ' · PICKING' : '');
        const ob = $('.outfit', el); ob.hidden = id !== 'mina'; ob.textContent = 'Outfit: ' + (P.vs.o[i] === 'academy' ? 'Academy' : 'Original');
      });
    }
    $$('.vs-panel').forEach((el, i) => {
      el.addEventListener('click', (e) => { if (!e.target.closest('.btn')) { editing = i; render(); } });
      $('.lang', el).addEventListener('click', () => { P.vs.l[i] = LANGS[(LANGS.indexOf(P.vs.l[i]) + 1) % LANGS.length]; app.saveP(); audio.fx.ui(); render(); $('.lang', el).focus(); });
      $('.outfit', el).addEventListener('click', () => { P.vs.o[i] = P.vs.o[i] === 'academy' ? 'original' : 'academy'; app.saveP(); render(); $('.outfit', el).focus(); });
    });
    $('#vs-back').onclick = () => app.dom.show('title');
    $('#vs-random').onclick = () => {
      const pool = ROSTER.filter((id) => id !== 'shopkeeper' && id !== P.vs.p[0]);
      const id = pool[Math.floor(Math.random() * pool.length)]; P.vs.p[1] = id; P.vs.l[1] = CHARS[id].lang; app.saveP(); render();
    };
    $('#vs-start').onclick = () => { audio.init(); app.match.startVersus(); };
    return { render };
  };
})();
