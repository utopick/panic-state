/* Panic State tuning: the balance values as one JSON-able object, and the pure functions that read, diff, check and
   apply it. The debug menu (js/ui/debug.js) and the simulator (tools/balance.js --override / --set) share this format:
     { rules: {flood: 14}, lang: {c: {flood: 15}}, versus: {cps: 3.2}, skill: {hard: 1.3},
       rhythm: {rafa: 'steady'}, boss: {vale: {cps: 2.5, err: .03, rhythm: 'steady'}} }
   rules and lang are the engine's RULES and LANG, versus is VS_AI below, skill is roster SKILL[k].m, rhythm is roster
   CHARS[c].rhythm and boss is roster BOSS_AI. Every function takes T = {E, R}: the engine and the roster. No DOM. */
(function (root) {
  'use strict';
  // The versus rival on Normal, before the skill multiplier (js/ui/match.js and tools/balance.js read it from here).
  const VS_AI = { cps: 3.75, err: .015 };
  const RHYTHMS = ['steady', 'bursts', 'uneven'];
  const BOSS_F = ['cps', 'err', 'rhythm'];

  const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
  const numArr = (v) => Array.isArray(v) && v.length > 0 && v.every(isNum);
  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const clone = (v) => JSON.parse(JSON.stringify(v));
  const map = (o, f) => Object.fromEntries(Object.keys(o).map((k) => [k, f(o[k], k)]));
  const pick = (o) => { const out = {}; for (const k in o) if (isNum(o[k]) || numArr(o[k])) out[k] = clone(o[k]); return out; };

  // Every tunable value as it is right now (numbers, number arrays and rhythm names only; labels and text are left out).
  function snapshot({ E, R }) {
    return {
      rules: pick(E.RULES),
      lang: map(E.LANG, pick),
      versus: pick(VS_AI),
      skill: map(R.SKILL, (s) => s.m),
      rhythm: map(R.CHARS, (c) => c.rhythm || 'steady'),
      boss: map(R.BOSS_AI, (b) => ({ cps: b[0], err: b[1], rhythm: b[2] })),
    };
  }

  // [object, key] that holds the value at keys (['rules','flood'], ['boss','vale','cps'], ...). A new lang entry is
  // created on the way (the simulator may try a perk for a language the engine lacks); its undo is recorded in undo.
  function slot({ E, R }, keys, undo) {
    const [sec, a, b] = keys, n = keys.length;
    const bad = () => { throw new Error('unknown key ' + keys.join('.')); };
    switch (sec) {
      case 'rules': if (n !== 2) bad(); return [E.RULES, a];
      case 'versus': if (n !== 2) bad(); return [VS_AI, a];
      case 'lang':
        if (n !== 3) bad();
        if (!isObj(E.LANG[a])) { undo.push([E.LANG, a, false, undefined]); E.LANG[a] = {}; }
        return [E.LANG[a], b];
      case 'skill': if (n !== 2 || !R.SKILL[a]) bad(); return [R.SKILL[a], 'm'];
      case 'rhythm': if (n !== 2 || !R.CHARS[a]) bad(); return [R.CHARS[a], 'rhythm'];
      case 'boss': if (n !== 3 || !R.BOSS_AI[a] || !BOSS_F.includes(b)) bad(); return [R.BOSS_AI[a], BOSS_F.indexOf(b)];
    }
    return bad();
  }

  // Leaves of a tuning object as [keys, value]; arrays are values, not branches.
  function leaves(obj, keys = [], out = []) {
    for (const [k, v] of Object.entries(obj)) if (isObj(v)) leaves(v, keys.concat(k), out); else out.push([keys.concat(k), v]);
    return out;
  }
  // numbers as people type them (.4 is not JSON), then JSON, else the plain string (a rhythm name)
  const parseValue = (v) => { if (v.trim() !== '' && Number.isFinite(+v)) return +v; try { return JSON.parse(v); } catch { return v; } };

  /* Writes a tuning object and/or 'a.b.c=value' strings into the live tables. Returns a function that undoes it all.
     It does not check values (validate() does): the simulator may try anything. */
  function apply(T, json, sets) {
    const undo = [];
    const put = (keys, v) => {
      keys = keys.slice(); keys[0] = String(keys[0]).toLowerCase();
      const [o, k] = slot(T, keys, undo);
      undo.push([o, k, Object.prototype.hasOwnProperty.call(o, k), o[k]]);
      o[k] = clone(v);
    };
    try {
      if (json) for (const [keys, v] of leaves(json)) put(keys, v);
      for (const s of sets || []) {
        const i = s.indexOf('=');
        if (i < 0) throw new Error(`--set needs key=value: ${s}`);
        put(s.slice(0, i).split('.'), parseValue(s.slice(i + 1)));
      }
    } catch (e) { restore(undo); throw e; }
    return () => restore(undo);
  }
  function restore(undo) { for (const [o, k, had, v] of undo.reverse()) { if (had) o[k] = v; else delete o[k]; } undo.length = 0; }

  /* Problems with an imported tuning, as sentences (empty when it is fine): only keys the defaults know (a lang entry
     may be a new language if its perk is one some language has), numbers from 0 to ten times the default (at least 10),
     arrays as long as the default's, and rhythms from RHYTHMS. */
  function validate(json, defaults) {
    if (!isObj(json)) return ['a tuning must be a JSON object such as {"rules": {"flood": 14}}'];
    const errs = [], perks = {};
    for (const l of Object.values(defaults.lang)) for (const [k, v] of Object.entries(l)) if (isNum(v)) perks[k] = Math.max(perks[k] || 0, v);
    for (const [keys, v] of leaves(json)) {
      const name = keys.join('.');
      let def = keys.reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), defaults);
      if (def === undefined && keys[0] === 'lang' && keys.length === 3 && /^[a-z][a-z0-9_-]*$/.test(keys[1]) && keys[2] in perks) def = perks[keys[2]];
      if (def === undefined || isObj(def)) { errs.push(`${name} is not a known value`); continue; }
      if (typeof def === 'string') { if (!RHYTHMS.includes(v)) errs.push(`${name} must be one of ${RHYTHMS.join(', ')}`); continue; }
      const ds = Array.isArray(def) ? def : [def], vs = Array.isArray(v) ? v : [v];
      if (Array.isArray(def) !== Array.isArray(v) || ds.length !== vs.length) { errs.push(`${name} must be ${Array.isArray(def) ? `a list of ${ds.length} numbers` : 'a number'}`); continue; }
      vs.forEach((x, i) => {
        const hi = Math.max(10, Math.abs(ds[i]) * 10);
        if (!isNum(x) || x < 0 || x > hi) errs.push(`${name} must be a number from 0 to ${hi}`);
      });
    }
    return errs;
  }

  // Only what differs from the defaults (whole arrays, new entries included).
  function diff(cur, def) {
    const out = {};
    for (const k in cur) {
      const c = cur[k], d = isObj(def) ? def[k] : undefined;
      if (isObj(c)) { const sub = diff(c, d); if (Object.keys(sub).length) out[k] = sub; }
      else if (JSON.stringify(c) !== JSON.stringify(d)) out[k] = clone(c);
    }
    return out;
  }

  // Back to the defaults: drops lang entries and perks the defaults lack, then writes every default value.
  function reset(T, defaults) {
    const L = T.E.LANG;
    for (const l of Object.keys(L)) {
      if (!defaults.lang[l]) { delete L[l]; continue; }
      for (const k of Object.keys(L[l])) if ((isNum(L[l][k]) || numArr(L[l][k])) && !(k in defaults.lang[l])) delete L[l][k];
    }
    apply(T, defaults);
  }

  // The same tuning as simulator arguments: --set 'rules.flood=14' ...
  const toSets = (json) => leaves(json).map(([keys, v]) => `--set '${keys.join('.')}=${typeof v === 'string' ? v : JSON.stringify(v)}'`);

  const api = { VS_AI, RHYTHMS, snapshot, apply, validate, diff, reset, toSets, leaves };
  if (typeof module === 'object' && module.exports) module.exports = api; else (root.PS = root.PS || {}).tuning = api;
})(typeof window !== 'undefined' ? window : globalThis);
