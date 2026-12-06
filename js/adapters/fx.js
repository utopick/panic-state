/* Panic State effects: one full-screen canvas for sparks, bullet volleys and rings, plus big DOM text
   (chain cut-ins, hit counters, damage numbers) and screen shake. Nothing here touches the rules.
   fx.reduced must be set by the page (js/app.js); with reduced motion only the text appears, briefly. */
(function () {
  'use strict';
  const fx = { reduced: () => false };
  let cv, cx, parts = [], shots = [], live = false, last = 0;

  function init() {
    cv = document.createElement('canvas'); cv.id = 'fxc'; document.body.append(cv);
    cx = cv.getContext('2d'); size(); addEventListener('resize', size);
  }
  function size() { const r = devicePixelRatio || 1; cv.width = innerWidth * r; cv.height = innerHeight * r; cx.setTransform(r, 0, 0, r, 0, 0); }
  function wake() { if (!live) { live = true; last = performance.now(); requestAnimationFrame(step); } }
  const mid = (el) => { const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, b }; };

  // A short burst of sparks, e.g. under the caret on a correct key.
  fx.spark = function (x, y, color, n = 6, speed = 160) {
    if (fx.reduced()) return;
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, v = speed * (.4 + Math.random() * .8);
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: .35 + Math.random() * .25, t: 0, r: 1.5 + Math.random() * 2, color, g: 380 });
    }
    wake();
  };
  // A ring that grows and fades (cleanup, a crash).
  fx.ring = function (x, y, color, max = 120, life = .5) {
    if (fx.reduced()) return;
    parts.push({ ring: true, x, y, max, life, t: 0, color }); wake();
  };
  /* A volley of glowing bullets from one element to another, in a pattern:
     'stream' (aimed and tight), 'spiral' (curls in), 'wave' (snakes) or 'fan' (spreads, then homes).
     onHit runs once, when the first bullet lands. */
  fx.volley = function (fromEl, toEl, pattern, color, n, onHit) {
    if (fx.reduced() || !fromEl || !toEl) { if (onHit) setTimeout(onHit, 120); return; }
    const a = mid(fromEl), b = mid(toEl);
    let hit = false;
    for (let k = 0; k < n; k++) {
      shots.push({ x0: a.x, y0: a.y, x1: b.x + (Math.random() - .5) * b.b.width * .5, y1: b.y + (Math.random() - .5) * b.b.height * .5,
        t: -k * (pattern === 'stream' ? .035 : .05), dur: .42 + Math.random() * .1, k, n, pattern, color, trail: [],
        land() { if (!hit) { hit = true; if (onHit) onHit(); } fx.spark(this.x1, this.y1, color, 5, 220); } });
    }
    wake();
  };

  function path(s, u) { // position of shot s at progress u (0..1)
    const dx = s.x1 - s.x0, dy = s.y1 - s.y0, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
    const e = u * u * (3 - 2 * u);
    let off = 0;
    if (s.pattern === 'wave') off = Math.sin(u * Math.PI * 3 + s.k) * 46 * (1 - u);
    else if (s.pattern === 'spiral') { const ang = u * Math.PI * 4 + (s.k / s.n) * Math.PI * 2, r = 70 * (1 - u); return { x: s.x0 + dx * e + Math.cos(ang) * r, y: s.y0 + dy * e + Math.sin(ang) * r }; }
    else if (s.pattern === 'fan') off = ((s.k / Math.max(1, s.n - 1)) - .5) * 220 * Math.sin(u * Math.PI);
    else off = Math.sin(u * Math.PI) * ((s.k % 3) - 1) * 18;
    return { x: s.x0 + dx * e + nx * off, y: s.y0 + dy * e + ny * off };
  }

  function step(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    cx.clearRect(0, 0, cv.width, cv.height);
    cx.globalCompositeOperation = 'lighter';
    parts = parts.filter((p) => {
      p.t += dt; if (p.t >= p.life) return false;
      const f = 1 - p.t / p.life;
      if (p.ring) { cx.strokeStyle = p.color; cx.globalAlpha = f; cx.lineWidth = 3 * f + 1; cx.beginPath(); cx.arc(p.x, p.y, p.max * (1 - f * f), 0, 7); cx.stroke(); return true; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      cx.globalAlpha = f; cx.fillStyle = p.color; cx.beginPath(); cx.arc(p.x, p.y, p.r * (.5 + f * .5), 0, 7); cx.fill();
      return true;
    });
    shots = shots.filter((s) => {
      s.t += dt; if (s.t < 0) return true;
      const u = Math.min(1, s.t / s.dur), p = path(s, u);
      s.trail.push(p); if (s.trail.length > 7) s.trail.shift();
      s.trail.forEach((q, k) => { cx.globalAlpha = (k + 1) / s.trail.length * .45; cx.fillStyle = s.color; cx.beginPath(); cx.arc(q.x, q.y, 2 + k * .5, 0, 7); cx.fill(); });
      cx.globalAlpha = 1; cx.fillStyle = '#fff'; cx.shadowColor = s.color; cx.shadowBlur = 14;
      cx.beginPath(); cx.arc(p.x, p.y, 4.5, 0, 7); cx.fill(); cx.shadowBlur = 0;
      if (u >= 1) { s.land(); return false; }
      return true;
    });
    cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over';
    if (parts.length || shots.length) requestAnimationFrame(step); else { live = false; cx.clearRect(0, 0, cv.width, cv.height); }
  }

  // Shake an element; amp in px.
  fx.shake = function (el, amp = 8, ms = 260) {
    if (fx.reduced() || !el) return;
    el.animate(Array.from({ length: 6 }, (_, k) => ({ translate: k === 5 ? '0 0' : `${(Math.random() - .5) * amp * 2}px ${(Math.random() - .5) * amp * 2}px` })), { duration: ms, easing: 'linear' });
  };
  // Text that pops at a point and floats off, e.g. "+12" over a meter.
  fx.float = function (x, y, text, cls) {
    const d = document.createElement('div'); d.className = 'fxfloat ' + (cls || ''); d.textContent = text;
    d.style.left = x + 'px'; d.style.top = y + 'px'; document.body.append(d);
    setTimeout(() => d.remove(), fx.reduced() ? 700 : 900);
  };
  /* The chain cut-in: a slanted band across a pane with the chain count, the way a fighting game shouts a combo.
     Big chains slide in the character's face too. A text n with another word (HALCYON's 'ASM' 'PHASE') is always big. */
  fx.cutin = function (pane, n, label, accent, head, word = 'CHAIN') {
    if (!pane) return;
    pane.querySelectorAll('.cutin').forEach((c) => c.remove());
    const big = typeof n !== 'number' || n >= 4;
    const d = document.createElement('div'); d.className = 'cutin' + (big ? ' big' : '');
    d.style.setProperty('--ac', accent);
    d.innerHTML = `<div class="band">${big && head ? `<img class="face" src="${head}" alt="">` : ''}<b>${n}</b><span>${word}</span><em>${label}</em></div>`;
    pane.append(d); setTimeout(() => d.remove(), 1100);
  };

  /* The special (super move), Persona-style: a white flash that darkens the screen, diagonal speed lines, the
     character's full-body pose slamming in huge from their side, and a slanted banner with the move's name.
     o: {from:'left'|'right', name, who, accent, pose (url), flip}. Lasts ~1.4 s; reduced motion shows the banner only. */
  fx.special = function (o) {
    document.querySelectorAll('.spfx').forEach((e) => e.remove());
    const rm = fx.reduced(), d = document.createElement('div');
    d.className = `spfx from-${o.from}${rm ? ' still' : ''}`;
    d.style.setProperty('--ac', o.accent); d.style.setProperty('--n', Math.max(8, o.name.length));
    const esc = (t) => String(t).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const band = `<div class="sband"><small>${esc(o.who)} · SPECIAL</small><b>${esc(o.name)}</b></div>`;
    d.innerHTML = rm ? band : `<div class="sveil"></div><div class="slines"></div>${band}<div class="spose${o.flip ? ' flip' : ''}"><img src="${esc(o.pose)}" alt=""></div>`;
    document.body.append(d);
    setTimeout(() => d.remove(), rm ? 800 : 1450);
    return d;
  };

  /* Round-end banners, the fighting-game way: huge bold system-font text that types itself in with a block cursor over a
     slanted accent bar, a glitch flash, then a name and a sub line; after a beat it shrinks to a header so the result
     card under it stays readable. o: {text, kicker, name, sub, accent, kind: 'win'|'fail'|'time'|'draw'|'match',
     at (ms before it starts), start() (when it starts: the caller's sound), tick() (each typed letter), keep (no shrink)}.
     A new banner replaces the ones inside its host; fx.clearBanners() removes them all and cancels pending ones. */
  const pending = [];
  fx.banner = function (host, o) {
    if (!host) return;
    pending.push(setTimeout(() => {
      host.querySelectorAll('.psb').forEach((e) => e.remove()); // an arena banner replaces the pane ones too
      const rm = fx.reduced(), d = document.createElement('div'), esc = (t) => String(t).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
      d.className = `psb ${o.kind || 'win'}${rm ? ' still done' : ' glitch'}`; d.dataset.text = o.text;
      d.style.setProperty('--ac', o.accent || '#FF655B'); d.style.setProperty('--n', Math.max(6, o.text.length));
      d.innerHTML = `<div class="pbar"></div><div class="pin">${o.kicker ? `<small>${esc(o.kicker)}</small>` : ''}<b><span class="ptx"></span><i class="pcur"></i></b>`
        + (o.name ? `<div class="pname">${esc(o.name)}</div>` : '') + (o.sub ? `<div class="psub">${esc(o.sub)}</div>` : '') + '</div>';
      host.append(d);
      if (o.start) o.start();
      const tx = d.querySelector('.ptx'), settle = () => { if (!o.keep) pending.push(setTimeout(() => d.classList.add('set'), rm ? 900 : 750)); };
      if (rm) { tx.textContent = o.text; if (o.tick) o.tick(); settle(); return; }
      let k = 0;
      const type = () => {
        if (!d.isConnected) return;
        tx.textContent = o.text.slice(0, ++k); if (o.text[k - 1] !== ' ' && o.tick) o.tick();
        if (k < o.text.length) pending.push(setTimeout(type, o.text.length > 9 ? 45 : 65));
        else { d.classList.add('done'); settle(); }
      };
      pending.push(setTimeout(type, 120)); // the bar slams in first
    }, o.at || 0));
  };
  fx.clearBanners = function () { pending.splice(0).forEach(clearTimeout); document.querySelectorAll('.psb').forEach((e) => e.remove()); };

  fx.init = init;
  (window.PS = window.PS || {}).adapters = window.PS.adapters || {};
  window.PS.adapters.fx = fx;
})();
