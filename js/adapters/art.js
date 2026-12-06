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
  // Story expressions each look has in assets/characters/<id>/expressions/ (none yet); any other name uses pose.webp.
  const EXPRESSIONS = {};
  const SCREENS = { arcade: 'arcade.webp', versus: 'versus.webp', academy: 'academy.webp', 'panic-state': 'panic-state.webp', logo: 'logo.png' };

  PS.adapters.art = {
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
