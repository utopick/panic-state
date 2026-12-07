// node --test tests/   (assets/audio/audio.json parses and only names songs and effects the game knows)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
global.window = global;
const { CHARS } = require('../js/core/roster.js');
require('../js/adapters/audio.js');
const root = path.join(__dirname, '..');

test('the audio manifest parses and every name in it is a known song or effect', () => {
  const names = window.PS.adapters.audio({ music: 50, sfx: 70 }).names;
  assert.deepStrictEqual(names.music, ['menu', 'battle', 'boss', 'select']);
  for (const n of ['key', 'space', 'enter', 'err', 'done', 'send', 'shot', 'hit', 'crash', 'special', 'combo', 'fanfare', 'match-fanfare', 'lose', 'timeup', 'type'])
    assert.ok(names.sfx.includes(n), `effect "${n}" can be swapped by the manifest`);
  const doc = fs.readFileSync(path.join(root, 'docs/AUDIO.md'), 'utf8');
  for (const n of names.sfx) assert.ok(doc.includes('| `' + n + '` |'), `docs/AUDIO.md lists the effect "${n}"`);
  const m = JSON.parse(fs.readFileSync(path.join(root, 'assets/audio/audio.json'), 'utf8'));
  assert.deepStrictEqual(Object.keys(m).sort(), ['music', 'sfx']);
  for (const kind of ['music', 'sfx']) for (const [name, e] of Object.entries(m[kind])) {
    assert.ok(names.known(kind, name), `${kind} "${name}" is not a name the game plays`);
    const rival = /^(?:battle|boss)-([a-z]+)$/.exec(name);
    if (kind === 'music' && rival) assert.ok(CHARS[rival[1]], `music "${name}": ${rival[1]} is not a character`);
    const file = typeof e === 'string' ? e : e.file;
    assert.ok(fs.existsSync(path.join(root, 'assets/audio', file)), `${kind} "${name}": ${file} is missing`);
  }
});
