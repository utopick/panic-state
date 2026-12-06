# How the code is laid out

Panic State is plain HTML, CSS and JavaScript with no build step, and it follows a ports and adapters layout (also called hexagonal). The rules of the game sit in the middle and know nothing about the page. The screens talk to the outside world (saved data, sound, pictures, effects) only through small contracts called ports, and adapters fill those ports with the real thing. One file, `js/app.js`, wires it all together when the page loads.

```mermaid
flowchart LR
  subgraph core["js/core (pure rules, no DOM)"]
    engine["engine.js"]
    roster["roster.js"]
    packs["packs/*.js"]
    learn["learn/*.js, pseudo.js"]
  end
  subgraph ports["js/ports.js"]
    P["Storage, Audio, Art, Fx"]
  end
  subgraph adapters["js/adapters"]
    storage["storage.js<br>localStorage"]
    audio["audio.js<br>WebAudio, assets/audio"]
    art["art.js<br>assets/"]
    fx["fx.js<br>canvas"]
  end
  subgraph ui["js/ui"]
    dom["dom.js"]
    title["title.js"]
    versus["versus.js"]
    campaign["campaign.js"]
    settings["settings.js"]
    match["match.js"]
    learnui["learn.js"]
  end
  app["js/app.js<br>composition root"]
  ui --> core
  ui --> P
  storage -. fills .-> P
  audio -. fills .-> P
  art -. fills .-> P
  fx -. fills .-> P
  app --> adapters
  app --> P
  app --> ui
```

Everything hangs off one global object, `window.PS`. The core puts `PS.Engine`, `PS.roster` and `PS.PACKS` there, the adapters put their factories in `PS.adapters`, the screens put theirs in `PS.ui`, and `PS.ports` holds the filled ports. The end-to-end test also reads `window.__panic`, which `js/app.js` sets.

## Load order

There is no bundler, so `index.html` loads classic scripts in this order, and each file only uses what came before it (the screens look up each other through the app object at the moment they need one, so their order among themselves only matters for `dom.js`, which comes first):

1. `js/core/packs/*.js`, `js/core/engine.js`, `js/core/roster.js`, `js/core/tuning.js`, `js/core/pseudo.js`, then `js/core/learn/check.js`, `safety.js` and the track files, then `js/core/unlocks.js`
2. `js/ports.js`
3. `js/adapters/storage.js`, `audio.js`, `art.js`, `fx.js`
4. `js/ui/dom.js`, `title.js`, `versus.js`, `campaign.js`, `settings.js`, `match.js`, `learn.js`, `debug.js`
5. `js/app.js`

The stylesheets load in this order: `css/base.css`, `css/menus.css`, `css/match.css`, `css/fx.css`, `css/select.css` (the versus character select and its VS splash), `css/learn.css` (Learn mode), and last `css/anim.css`, which holds the menu animation (the title's logo, glyphs and selector, the screen wipe that `dom.show` starts, and the entrances of campaign, settings and help) and switches all of it off under `body.rm`. Each keeps its phone rules in media queries at its own end, next to the rules they change.

## The parts

The core is `js/core/`. `engine.js` holds the rules (load, effects, cooldowns, language perks, the computer typists), `roster.js` holds the characters, languages, chapters, levels and the settings tables, and `packs/*.js` hold the functions you type, 16 per language. None of it touches the page, so node loads it for the tests.

The ports are described in `js/ports.js` as JSDoc contracts. A port is a plain object with the methods listed there, and `PS.ports.fill()` refuses an adapter that lacks one. There is no clock port, because the match loop already passes time to the engine as frame deltas and the tests tick the engine directly.

The adapters in `js/adapters/` are the only code that touches localStorage (`storage.js`), WebAudio (`audio.js`), image paths (`art.js`) and the effects canvas (`fx.js`).

The screens in `js/ui/` each export a function that takes the app object and returns what other screens may call. `dom.js` holds the shared helpers (`$`, `esc`, `show`, `modal`, `toast`) and the menu keys. `match.js` is the largest, since it runs a whole match: the panes, meters, sprites, effect cues, the loop, input, pause and results.

Learn mode is `js/ui/learn.js`. Its lessons are pure data in `js/core/learn/<track>.js`, read by the rules in `js/core/learn/check.js`, and Nico's pseudocode runs in `js/core/pseudo.js`. Typing lessons drive the match engine directly, so the caret behaves exactly as in a match. Free code goes through the safety pre-check in `js/core/learn/safety.js` and then the optional Runner port. `docs/LEARN.md` describes the lesson format.

`js/app.js` loads the settings and progress, creates the adapters, fills the ports, builds the screens and shows the title.

The hidden debug menu for balancing is `js/ui/debug.js` with its look in `css/debug.css` (loaded last). It reads and writes the balance values through `js/core/tuning.js`, which `tools/balance.js` uses too, and it is explained in `tools/balance.md`.

## Where a change goes

- A rule, a number of the balance or an AI typist goes in `js/core/engine.js`, with a test in `tests/engine.test.js`.
- A character, chapter, level or the text of a language perk goes in `js/core/roster.js` (and new art, see `docs/ART.md`).
- A function to type goes in `js/core/packs/<language>.js`.
- A change to a menu goes in its file in `js/ui/` and its look in `css/menus.css` (the versus select has its own, `css/select.css`).
- A change to the match screen goes in `js/ui/match.js` and `css/match.css`, and a new hit effect in `js/adapters/fx.js` and `css/fx.css`.
- A lesson goes in `js/core/learn/<track>.js`, in the format of `docs/LEARN.md`, and `node --test tests/` checks it.
- Who is hidden and what unlocks them goes in `js/core/unlocks.js`, with a test in `tests/unlocks.test.js`. Unlocks are always worked out from the campaign and Learn progress, and only the cards already shown are saved (`P.shown`).
- Saved data goes through `js/adapters/storage.js`. Anything read back from storage is vetted there, so old saves keep loading.
- A synthesized sound or song goes in `js/adapters/audio.js`, and a recorded one only needs a file and a line in `assets/audio/audio.json` (see `docs/AUDIO.md`).
- A new kind of outside dependency gets a port in `js/ports.js`, an adapter in `js/adapters/`, and a line in `js/app.js`.

After adding, moving or renaming a file, run `tools/build-sw.sh` so the offline cache lists it.
