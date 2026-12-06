/* Panic State art adapter (the ArtPort in js/ports.js), the only file that knows where pictures live.
   Each character has a folder assets/characters/<id>/ with one file per slot, and an outfit has its own folder
   assets/characters/<id>/outfits/<outfit>/ holding only the slots it redraws. docs/ART.md describes every slot. */
(function () {
  'use strict';
  const PS = (window.PS = window.PS || {});
  PS.adapters = PS.adapters || {};

  const ROOT = 'assets/characters/';
  // Outfit looks (from roster.look()) and the slots their folder holds; any other slot uses the base character's file.
  const OUTFITS = { 'mina-academy': { char: 'mina', outfit: 'academy', slots: ['pose', 'sprites', 'head', 'room'] } };
  // Story expressions each look has in assets/characters/<id>/expressions/; any other name uses pose.webp.
  const EXPRESSIONS = { nico: ['neutral', 'cheer', 'panic', 'smug', 'victory', 'defeated'] };
  const SCREENS = { arcade: 'arcade.webp', versus: 'versus.webp', academy: 'academy.webp', 'panic-state': 'panic-state.webp', logo: 'logo.png' };

  /* ---------- colour alts (docs/ART.md, "Colour alts and outlines") ---------- */
  const SKIN = [5, 45, .12, .75, .18, .88]; // hue, saturation and lightness ranges left alone as skin
  const GREY = .14; // saturation under this is black, white or grey and is left alone
  function rgb2hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    if (!d) return [0, 0, l];
    const s = d / (1 - Math.abs(2 * l - 1));
    const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, Math.min(1, s), l];
  }
  function hsl2rgb(h, s, l) {
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
    const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
  }
  // one colour through an alt: turn the hue, scale the saturation, move the midtones
  function alter([h, s, l], alt) {
    return [(h + alt.shift + 360) % 360, Math.min(1, s * alt.sat), Math.max(0, Math.min(1, l + alt.light * l * (1 - l) * 2))];
  }
  // Recolours RGBA pixels in place (a Uint8ClampedArray from getImageData, or any part of one) and returns how many changed.
  function recolor(px, alt, skin = SKIN) {
    if (!alt || (!alt.shift && alt.sat === 1 && !alt.light)) return 0;
    const [h0, h1, s0, s1, l0, l1] = skin; let n = 0;
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] < 8) continue;
      const hsl = rgb2hsl(px[i], px[i + 1], px[i + 2]), [h, s, l] = hsl;
      if (s < GREY || l < .06 || l > .96) continue;
      if (h >= h0 && h <= h1 && s >= s0 && s <= s1 && l >= l0 && l <= l1) continue;
      const [r, g, b] = hsl2rgb(...alter(hsl, alt));
      px[i] = r; px[i + 1] = g; px[i + 2] = b; n++;
    }
    return n;
  }
  // a #rrggbb accent through an alt, kept bright enough to read as UI colour and outline
  function shade(hex, alt) {
    const n = parseInt(hex.slice(1), 16), [h, s, l] = alter(rgb2hsl(n >> 16, (n >> 8) & 255, n & 255), alt);
    return '#' + hsl2rgb(h, Math.max(s, .35), Math.max(l, .55)).map((v) => v.toString(16).padStart(2, '0')).join('');
  }
  const tints = new Map();
  const roster = () => PS.roster;
  const yieldUI = () => new Promise((r) => setTimeout(r, 0));
  async function tint(src, alt, skin) {
    const img = new Image(); img.src = src; await img.decode();
    const cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
    const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0);
    const data = cx.getImageData(0, 0, cv.width, cv.height), rows = 96, row = cv.width * 4;
    // a band of rows at a time, so a 2752 x 2112 sprite sheet never freezes the page
    for (let y = 0; y < cv.height; y += rows) { recolor(data.data.subarray(y * row, (y + rows) * row), alt, skin); await yieldUI(); }
    cx.putImageData(data, 0, 0);
    const blob = await new Promise((r) => cv.toBlob(r, 'image/webp', .9));
    return URL.createObjectURL(blob);
  }

  PS.adapters.art = {
    rgb2hsl, hsl2rgb, recolor, shade,
    // tinted(look, slot, alt): a promise of the url of that art in colour alt `alt` (0 = the file itself), made once and cached
    tinted(look, slot, alt) {
      const R = roster(), A = R.ALTS[alt | 0], url = this.url(look, slot);
      if (!A || !(alt | 0)) return Promise.resolve(url);
      const key = url + '|' + alt;
      if (!tints.has(key)) {
        const o = OUTFITS[look], c = R.CHARS[o ? o.char : look];
        tints.set(key, tint(url, A, (c && c.skin) || SKIN).catch((e) => (console.warn('tint', e), url)));
      }
      return tints.get(key);
    },
    // accent(id, alt): the character's accent colour in that alt, for the UI and the outline
    accent(id, alt) { const R = roster(); return (alt | 0) ? shade(R.CHARS[id].accent, R.ALTS[alt | 0]) : R.CHARS[id].accent; },
    url(look, slot) {
      const o = OUTFITS[look];
      if (o && o.slots.includes(slot)) return `${ROOT}${o.char}/outfits/${o.outfit}/${slot}.webp`;
      return `${ROOT}${o ? o.char : look}/${slot}.webp`;
    },
    screen: (name) => 'assets/screens/' + SCREENS[name],
    // planned, not used yet (docs/ROADMAP.md): story backgrounds, city map layers and story expressions
    scene: (id) => `assets/scenes/${id}.webp`,
    map: (name) => `assets/map/${name}.webp`,
    expression(look, name) {
      const o = OUTFITS[look], char = o ? o.char : look;
      return (EXPRESSIONS[look] || []).includes(name) ? `${ROOT}${char}/expressions/${name}.webp` : this.url(look, 'pose');
    },
    screens: Object.keys(SCREENS),
  };
})();
