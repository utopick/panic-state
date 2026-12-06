/* Panic State hidden characters: which ones are open, worked out from the saved progress every time (never stored), so
   resetting the campaign or Learn locks again what depended on it. Pure, so node loads it for the tests
   (module.exports or PS.unlocks). P is the campaign progress (js/adapters/storage.js), L the Learn progress and tracks
   the Learn track files (PS.LEARN.tracks); "done" follows js/core/learn/check.js stageDone. */
(function (root) {
  'use strict';
  const C = typeof module === 'object' && module.exports ? require('./learn/check.js') : root.PS.LEARN.check;
  // key -> the character and outfit it opens, and the hint shown on its blacked-out cell
  const HIDDEN = {
    halcyon: { char: 'halcyon', outfit: 'original', hint: 'Finish the campaign to unlock' },
    nico: { char: 'nico', outfit: 'original', hint: 'Finish any language track in Learn to unlock' },
    shopkeeper: { char: 'shopkeeper', outfit: 'original', hint: "Finish the Shopkeeper's track in Learn to unlock" },
    minaAcademy: { char: 'mina', outfit: 'academy', hint: 'Finish Functions in every language track in Learn to unlock (some are still being written)' },
  };
  // a stage with no lessons never counts, so a track that has no content yet stays not done
  const stageDone = (L, t, si) => !!t && !!t.stages[si] && t.stages[si].lessons.length > 0 && C.stageDone(L, t, si);
  const trackDone = (L, t) => !!t && t.stages.length > 0 && t.stages.every((_, si) => stageDone(L, t, si));

  function unlocked(P, L, tracks) {
    L = L || { done: {}, skip: {} }; tracks = tracks || {};
    return {
      halcyon: ((P && P.done && P.done.rogue) | 0) >= 10,
      nico: C.LANG_TRACKS.some((id) => trackDone(L, tracks[id])),
      shopkeeper: trackDone(L, tracks.shopkeeper),
      minaAcademy: C.LANG_TRACKS.every((id) => stageDone(L, tracks[id], 0)),
    };
  }
  // the HIDDEN key for a character and outfit, or null when it is always playable
  const keyOf = (id, outfit) => Object.keys(HIDDEN).find((k) => HIDDEN[k].char === id && HIDDEN[k].outfit === (outfit || 'original')) || null;
  const open = (u, id, outfit) => { const k = keyOf(id, outfit); return !k || !!u[k]; };

  const api = { HIDDEN, unlocked, keyOf, open, trackDone };
  if (typeof module === 'object' && module.exports) module.exports = api; else (root.PS = root.PS || {}).unlocks = api;
})(typeof window !== 'undefined' ? window : globalThis);
